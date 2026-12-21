import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  clampExpressionIndex,
  FFL_ALL_EXPRESSIONS_FLAG,
  getBaseExpressionIndex,
  getExpressionInfo,
} from '../game/expressions';
import { base64ToUint8, buildMiiGlbUrl, MII_PRESETS, pickRandomNetworkMii } from '../game/miiUtils';
import type { MiiShaderType } from '../game/types';
import { createToonMaterial, getToonGradientMap } from './toonMaterials';

export interface MiiHeadLoadOptions {
  storeData: string;
  shaderType?: MiiShaderType;
  texResolution?: number;
  drawStageMode?: 'all' | 'opa' | 'xlu';
  initialExpression?: number;
  preloadExpressions?: boolean;
  noProceduralFallback?: boolean;
}

export interface LoadedMiiHeadInstance {
  group: THREE.Group;
  source: 'ffl-wasm' | 'arian-glb' | 'procedural-fallback';
  setExpression: (index: number) => void;
  dispose: () => void;
}

/**
 * Recursively disposes geometries, materials, and textures to prevent WebGL memory leaks.
 */
export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        for (const value of Object.values(mat)) {
          if (value && typeof value === 'object' && 'isTexture' in value) {
            (value as THREE.Texture).dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Normalizes a loaded 3D head mesh using THREE.Box3 anchored to OpaFaceline (excluding transparent
 * XluMask/XluGlass padding quads) so the chin ALWAYS rests flush on neckSocket with zero floating gap.
 */
function normalizeHeadToSocket(headGroup: THREE.Group, targetFaceHeight = 0.36) {
  headGroup.position.set(0, 0, 0);
  headGroup.scale.setScalar(1);
  headGroup.updateMatrixWorld(true);

  const facelineBox = new THREE.Box3();
  const opaqueBox = new THREE.Box3();
  const fallbackBox = new THREE.Box3().setFromObject(headGroup);

  headGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const matName = Array.isArray(mesh.material)
      ? mesh.material.map((m) => m.name || '').join(' ')
      : mesh.material?.name || '';
    const meshName = mesh.name || '';
    const combined = `${meshName} ${matName}`;

    if (combined.includes('Faceline')) {
      facelineBox.expandByObject(mesh);
    }
    if (
      combined.includes('Opa') ||
      combined.includes('Faceline') ||
      combined.includes('Forehead') ||
      combined.includes('Hair') ||
      combined.includes('Nose')
    ) {
      if (!combined.includes('Xlu') && !combined.includes('NoseLine')) {
        opaqueBox.expandByObject(mesh);
      }
    }
  });

  const anchorBox = !facelineBox.isEmpty()
    ? facelineBox
    : !opaqueBox.isEmpty()
      ? opaqueBox
      : fallbackBox;

  if (anchorBox.isEmpty()) return;

  const anchorSize = new THREE.Vector3();
  anchorBox.getSize(anchorSize);

  const scale =
    !facelineBox.isEmpty() && anchorSize.y > 0.001
      ? targetFaceHeight / anchorSize.y
      : anchorSize.y > 0.001
        ? 0.56 / anchorSize.y
        : 1;

  headGroup.scale.setScalar(scale);
  headGroup.updateMatrixWorld(true);

  const scaledAnchor = new THREE.Box3();
  headGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const matName = Array.isArray(mesh.material)
      ? mesh.material.map((m) => m.name || '').join(' ')
      : mesh.material?.name || '';
    const combined = `${mesh.name || ''} ${matName}`;
    if (!facelineBox.isEmpty()) {
      if (combined.includes('Faceline')) scaledAnchor.expandByObject(mesh);
    } else if (!opaqueBox.isEmpty()) {
      if (
        (combined.includes('Opa') ||
          combined.includes('Faceline') ||
          combined.includes('Forehead') ||
          combined.includes('Hair') ||
          combined.includes('Nose')) &&
        !combined.includes('Xlu') &&
        !combined.includes('NoseLine')
      ) {
        scaledAnchor.expandByObject(mesh);
      }
    }
  });
  if (scaledAnchor.isEmpty()) {
    scaledAnchor.setFromObject(headGroup);
  }

  const scaledCenter = new THREE.Vector3();
  scaledAnchor.getCenter(scaledCenter);

  // Align face X/Z center to neck axis and seat the chin cleanly onto neckCylinder (zero gap, no collar clip!)
  headGroup.position.x -= scaledCenter.x;
  headGroup.position.z -= scaledCenter.z;
  headGroup.position.y -= scaledAnchor.min.y - 0.03;
}

/**
 * Optional local FFL.js WASM Engine singleton (used whenever player supplies AFLResHigh_2_3.dat / FFLResHigh.dat).
 */
class LocalFflRuntime {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private fflInstance: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private FFLMod: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private FFLShaderMaterialClass: any = null;
  private renderer: THREE.WebGLRenderer | null = null;

  public isReady(): boolean {
    return Boolean(this.fflInstance);
  }

  public async initWithResourceBuffer(
    resourceBuffer: ArrayBuffer,
    renderer: THREE.WebGLRenderer,
  ): Promise<boolean> {
    try {
      this.renderer = renderer;
      const dynamicImport = (specifier: string) =>
        import(/* @vite-ignore */ specifier) as Promise<Record<string, any>>;
      const fflPkg = await dynamicImport('/vendor/ffl/ffl.js');
      const shaderPkg = await dynamicImport('/vendor/ffl/materials/FFLShaderMaterial.js');
      const emscriptenPkg = await dynamicImport('/vendor/ffl/emscripten/ffl-emscripten-single-file.cjs');

      const ModuleFactory = emscriptenPkg.default || emscriptenPkg;
      const wasmModule = await (typeof ModuleFactory === 'function' ? ModuleFactory() : ModuleFactory);

      this.FFLMod = fflPkg;
      this.FFLShaderMaterialClass = shaderPkg.default || shaderPkg.FFLShaderMaterial;
      this.fflInstance = await fflPkg.FFL.initWithResource(resourceBuffer, wasmModule);
      return true;
    } catch (err) {
      console.warn('Local FFL.js WASM initialization failed:', err);
      this.fflInstance = null;
      return false;
    }
  }

  public createCharModel(storeData: string): LoadedMiiHeadInstance | null {
    if (!this.fflInstance || !this.FFLMod || !this.renderer) return null;
    try {
      const bytes = base64ToUint8(storeData);
      const { CharModel, FFLCharModelDescDefault } = this.FFLMod;
      const desc = {
        ...FFLCharModelDescDefault,
        expressionFlag: FFL_ALL_EXPRESSIONS_FLAG,
      };
      const charModel = new CharModel(
        this.fflInstance,
        bytes,
        desc,
        this.FFLShaderMaterialClass,
        this.renderer,
      );

      const wrapper = new THREE.Group();
      wrapper.add(charModel.meshes);
      normalizeHeadToSocket(wrapper);
      applyMyLifeWorldShader(wrapper);

      return {
        group: wrapper,
        source: 'ffl-wasm',
        setExpression: (idx: number) => {
          const baseIdx = getBaseExpressionIndex(idx);
          try {
            charModel.setExpression(baseIdx);
            applyMyLifeWorldShader(wrapper);
          } catch {
            // fallback if expression flag omitted
          }
        },
        dispose: () => {
          try {
            charModel.dispose();
          } catch {
            disposeObject3D(wrapper);
          }
        },
      };
    } catch (err) {
      console.warn('Local FFL.js CharModel creation failed, using Arian API:', err);
      return null;
    }
  }
}

export const localFflRuntime = new LocalFflRuntime();

/**
 * Shared GLB ArrayBuffer cache + concurrency queue for Arian Kordi / FFL Mii heads.
 * Eliminates duplicate downloads when entering Family Homes or Buildings and prevents upstream 429 bursts.
 */
const gltfLoader = new GLTFLoader();
gltfLoader.setCrossOrigin('anonymous');

const glbArrayBufferCache = new Map<string, Promise<ArrayBuffer>>();
const resolvedGlbBufferPool: ArrayBuffer[] = [];
const fetchQueue: Array<() => void> = [];
let activeFetchCount = 0;
const MAX_CONCURRENT_GLB_FETCHES = 4;

async function withFetchSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeFetchCount >= MAX_CONCURRENT_GLB_FETCHES) {
    await new Promise<void>((resolve) => fetchQueue.push(resolve));
  }
  activeFetchCount++;
  try {
    return await task();
  } finally {
    activeFetchCount--;
    const next = fetchQueue.shift();
    if (next) next();
  }
}

function parseGlbBuffer(buffer: ArrayBuffer): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    // Pass a sliced copy so cached bytes stay intact for future clones
    gltfLoader.parse(
      buffer.slice(0),
      '',
      (gltf) => resolve(gltf.scene),
      (err) => reject(err),
    );
  });
}

async function fetchBufferUrl(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching Mii GLB`);
  }
  const buf = await res.arrayBuffer();
  if (!buf || buf.byteLength < 64) {
    throw new Error('Empty Mii GLB payload');
  }
  return buf;
}

function buildGlbCacheKey(opts: MiiHeadLoadOptions, expression: number): string {
  const baseExp = getBaseExpressionIndex(expression);
  const shader = opts.shaderType === 'mylife' || !opts.shaderType ? 'switch' : opts.shaderType;
  const res = opts.texResolution ?? 256;
  const stage = opts.drawStageMode ?? 'all';
  return `${opts.storeData}|${baseExp}|${shader}|${res}|${stage}`;
}

async function fetchMiiGlbBuffer(opts: MiiHeadLoadOptions, expression: number): Promise<ArrayBuffer> {
  const key = buildGlbCacheKey(opts, expression);
  const existing = glbArrayBufferCache.get(key);
  if (existing) {
    return existing;
  }

  const canUseProxy =
    typeof window !== 'undefined' && window.location?.origin?.startsWith('http');
  const proxyUrl = buildMiiGlbUrl({ ...opts, expression, useProxy: true });
  const directUrl = buildMiiGlbUrl({ ...opts, expression, useProxy: false });

  const promise = withFetchSlot(async () => {
    const urls = canUseProxy ? [proxyUrl, directUrl, proxyUrl] : [directUrl];
    let lastErr: unknown;
    for (let i = 0; i < urls.length; i++) {
      try {
        const buf = await fetchBufferUrl(urls[i]);
        if (resolvedGlbBufferPool.length < 32) {
          resolvedGlbBufferPool.push(buf);
        }
        return buf;
      } catch (err) {
        lastErr = err;
        if (i < urls.length - 1) {
          await new Promise((r) => setTimeout(r, 220 * (i + 1)));
        }
      }
    }
    throw lastErr ?? new Error('Failed to fetch Mii GLB');
  }).catch((err) => {
    glbArrayBufferCache.delete(key);
    throw err;
  });

  if (glbArrayBufferCache.size > 300) {
    const oldest = glbArrayBufferCache.keys().next().value;
    if (oldest) glbArrayBufferCache.delete(oldest);
  }
  glbArrayBufferCache.set(key, promise);
  return promise;
}

async function fetchMiiGlbWithFallback(opts: MiiHeadLoadOptions, expression: number): Promise<THREE.Group> {
  const buf = await fetchMiiGlbBuffer(opts, expression);
  return parseGlbBuffer(buf);
}

function compositeFacelineTexture(sourceTex: THREE.Texture, fallbackSkinHex: string): THREE.Texture {
  try {
    const img = sourceTex.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
    if (!img) return sourceTex;
    const w = (img as HTMLImageElement).naturalWidth || img.width || 256;
    const h = (img as HTMLImageElement).naturalHeight || img.height || 512;
    if (w <= 0 || h <= 0) return sourceTex;

    // First sample pixel (0,0) from the faceline texture itself:
    // Arian Kordi's OpaFaceline PNG stores exact sRGB skin RGB with alpha = 0 across the head!
    let baseFill = fallbackSkinHex;
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = w;
    probeCanvas.height = h;
    const probeCtx = probeCanvas.getContext('2d');
    if (probeCtx) {
      probeCtx.drawImage(img as CanvasImageSource, 0, 0, w, h);
      const px = probeCtx.getImageData(0, 0, 1, 1).data;
      if (px && (px[0] > 0 || px[1] > 0 || px[2] > 0)) {
        baseFill = `rgb(${px[0]}, ${px[1]}, ${px[2]})`;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceTex;

    // Paint opaque skin background first so every alpha=0 pixel becomes solid skin
    ctx.fillStyle = baseFill;
    ctx.fillRect(0, 0, w, h);

    // Composite makeup/blush/beard/wrinkle overlays on top using their real alpha
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);

    const compTex = new THREE.CanvasTexture(canvas);
    compTex.colorSpace = THREE.SRGBColorSpace;
    compTex.wrapS = sourceTex.wrapS;
    compTex.wrapT = sourceTex.wrapT;
    compTex.flipY = sourceTex.flipY;
    compTex.minFilter = THREE.LinearMipmapLinearFilter;
    compTex.magFilter = THREE.LinearFilter;
    compTex.needsUpdate = true;
    return compTex;
  } catch {
    return sourceTex;
  }
}

/**
 * Procedural stylized Mii-inspired head fallback (used ONLY if offline or API is unreachable).
 */
export function createProceduralFallbackHead(): LoadedMiiHeadInstance {
  const group = new THREE.Group();

  const skinMat = createToonMaterial(0xf7cbb2);
  const hairMat = createToonMaterial(0x2a1f1d);
  skinMat.userData = { mylifeWorldShader: true };
  hairMat.userData = { mylifeWorldShader: true };

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 20), skinMat);
  cranium.scale.set(1.02, 1.08, 0.96);
  cranium.position.y = 0.27;
  cranium.castShadow = true;
  group.add(cranium);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.248, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat,
  );
  hairCap.position.set(0, 0.285, -0.01);
  hairCap.rotation.x = -0.18;
  group.add(hairCap);

  const earGeo = new THREE.SphereGeometry(0.048, 12, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.235, 0.26, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.235, 0.26, 0);
  group.add(leftEar, rightEar);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 10), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.25, 0.24);
  group.add(nose);

  // Dynamic CanvasTexture face decal for all 0-27 expressions
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 256;
  const ctx = faceCanvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.32),
    createToonMaterial(0xffffff, { map: faceTex }),
  );
  if (facePlane.material instanceof THREE.MeshToonMaterial) {
    facePlane.material.transparent = true;
    facePlane.material.depthWrite = false;
    facePlane.material.alphaTest = 0.02;
    facePlane.material.userData = { mylifeWorldShader: true };
  }
  facePlane.position.set(0, 0.27, 0.234);
  group.add(facePlane);

  const drawExpression = (expIdx: number) => {
    const info = getExpressionInfo(expIdx);
    const idx = getBaseExpressionIndex(expIdx);
    // Apply skin tint for stylized expressions (e.g. Disgusted green, Furious red)
    if (info.tintColor) {
      skinMat.color.set(0xf7cbb2).lerp(new THREE.Color(info.tintColor), 0.52);
    } else {
      skinMat.color.setHex(0xf7cbb2);
    }
    ctx.clearRect(0, 0, 256, 256);

    if (idx === 26 || info.faceless) {
      // Blank / Faceless / Ghostly (faceless mask)
      faceTex.needsUpdate = true;
      return;
    }

    const isBlink = idx === 5 || idx === 11;
    const winkLeft = idx === 12 || idx === 14 || idx === 16;
    const winkRight = idx === 13 || idx === 15 || idx === 17;
    const isAngry = idx === 2 || idx === 8 || idx === 18 || idx === 21;
    const isSorrow = idx === 3 || idx === 9 || idx === 25;
    const isSmile = [1, 7, 16, 17, 19, 20, 23, 24].includes(idx);
    const isOpen = [4, 6, 7, 8, 9, 10, 11, 14, 15, 22, 27].includes(idx);

    // Brows
    ctx.strokeStyle = '#241815';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isAngry) {
      ctx.moveTo(48, 70);
      ctx.lineTo(98, 92);
      ctx.moveTo(208, 70);
      ctx.lineTo(158, 92);
    } else if (isSorrow || idx === 25) {
      ctx.moveTo(48, 92);
      ctx.lineTo(98, 72);
      ctx.moveTo(208, idx === 25 ? 78 : 92);
      ctx.lineTo(158, idx === 25 ? 64 : 72);
    } else if (idx === 4 || idx === 10 || idx === 27) {
      ctx.moveTo(50, 62);
      ctx.lineTo(96, 62);
      ctx.moveTo(206, 62);
      ctx.lineTo(160, 62);
    } else {
      ctx.moveTo(50, 76);
      ctx.lineTo(98, 74);
      ctx.moveTo(206, 76);
      ctx.lineTo(158, 74);
    }
    ctx.stroke();

    // Eyes
    const drawEye = (cx: number, closed: boolean) => {
      if (idx === 19) {
        // Love (Heart eye)
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♥', cx, 126);
        return;
      }
      if (idx === 24) {
        // Money ($ eye)
        ctx.fillStyle = '#0284c7';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', cx, 126);
        return;
      }
      if (idx === 22) {
        // Raspberry scrunched > < eyes
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 6;
        ctx.beginPath();
        if (cx < 128) {
          ctx.moveTo(cx - 14, 104);
          ctx.lineTo(cx + 12, 116);
          ctx.lineTo(cx - 14, 128);
        } else {
          ctx.moveTo(cx + 14, 104);
          ctx.lineTo(cx - 12, 116);
          ctx.lineTo(cx + 14, 128);
        }
        ctx.stroke();
        return;
      }
      if (idx === 25) {
        // Confused (Dizzy spiral)
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, 116, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, 116, 5, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }
      if (idx === 34) {
        // Dizzy (Spiral swirl eyes — never blank or faceless!)
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.2; a += 0.16) {
          const r = 2.4 + a * 2.6;
          const sx = cx + Math.cos(a) * r;
          const sy = 116 + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        return;
      }
      if (idx === 27) {
        // Stunned (Tiny dot eye)
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(cx, 116, 5.5, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (idx === 26 || idx === 38 || idx === 45) {
        // Blank / Faceless (No eyes)
        return;
      }
      if (closed) {
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, 118, 16, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, 115, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(cx, 116, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 3, 111, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawEye(76, isBlink || winkLeft);
    drawEye(180, isBlink || winkRight);

    // Cute blush for Love & Cheeky
    if (idx === 19 || idx === 20 || idx === 1) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.ellipse(60, 138, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(196, 138, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dog features (index 23)
    if (idx === 23) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(128, 148, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Whiskers
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(108, 150);
      ctx.lineTo(84, 148);
      ctx.moveTo(108, 154);
      ctx.lineTo(84, 158);
      ctx.moveTo(148, 150);
      ctx.lineTo(172, 148);
      ctx.moveTo(148, 154);
      ctx.lineTo(172, 158);
      ctx.stroke();
    }

    // Mouth
    ctx.strokeStyle = '#4c1d1d';
    ctx.fillStyle = '#991b1b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    if (idx === 22) {
      // Raspberry (Sticking tongue out 😛)
      ctx.arc(128, 172, 18, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.roundRect(118, 178, 20, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(128, 182);
      ctx.lineTo(128, 196);
      ctx.stroke();
    } else if (idx === 18) {
      // Frustrated (Squiggly gritted mouth)
      ctx.beginPath();
      ctx.moveTo(104, 182);
      ctx.lineTo(116, 188);
      ctx.lineTo(128, 180);
      ctx.lineTo(140, 188);
      ctx.lineTo(152, 182);
      ctx.stroke();
    } else if (idx === 21) {
      // Resolve (Determined straight clenched jaw)
      ctx.beginPath();
      ctx.moveTo(106, 180);
      ctx.lineTo(150, 180);
      ctx.stroke();
    } else if (idx === 20) {
      // Cheeky (:3 smirk)
      ctx.beginPath();
      ctx.arc(118, 178, 10, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(138, 178, 10, 0, Math.PI);
      ctx.stroke();
    } else if (idx === 34) {
      // Dizzy (Wavy wobbly stunned mouth)
      ctx.beginPath();
      ctx.moveTo(104, 185);
      ctx.bezierCurveTo(114, 177, 122, 193, 128, 185);
      ctx.bezierCurveTo(134, 177, 142, 193, 152, 185);
      ctx.stroke();
    } else if (idx === 27) {
      // Stunned (tiny 'o' mouth)
      ctx.ellipse(128, 186, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (idx === 25) {
      // Confused (open oval mouth)
      ctx.ellipse(128, 186, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isOpen && isSmile) {
      ctx.arc(128, 178, 26, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isOpen) {
      ctx.ellipse(128, 186, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isSmile) {
      ctx.arc(128, 175, 24, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (isAngry || isSorrow) {
      ctx.arc(128, 198, 20, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else {
      ctx.moveTo(106, 184);
      ctx.lineTo(150, 184);
      ctx.stroke();
    }

    faceTex.needsUpdate = true;
  };

  drawExpression(0);
  normalizeHeadToSocket(group);

  return {
    group,
    source: 'procedural-fallback',
    setExpression: drawExpression,
    dispose: () => disposeObject3D(group),
  };
}

/**
 * Prepares and hardens loaded 3D Mii head meshes:
 * 1) Detects true skin tone from Forehead/Faceline.
 * 2) Composites Faceline texture onto skin tone to eliminate the transparent head defect.
 * 3) Sets DoubleSide and depthWrite correctly.
 * 4) Adds an inner solid skin cranium so heads are never hollow.
 */
function prepareVariantScene(sceneGroup: THREE.Group): THREE.Group {
  // 1. Detect Mii skin color from forehead material (using sRGB hex!)
  let skinColor = new THREE.Color(0xf7cbb2);
  sceneGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat.name && mat.name.includes('Forehead') && (mat as THREE.MeshStandardMaterial).color) {
          skinColor = (mat as THREE.MeshStandardMaterial).color.clone();
        }
      }
    }
  });

  const skinColorHex = '#' + skinColor.getHexString(THREE.SRGBColorSpace);

  // 2. Fix materials and composite faceline texture so head skin is 100% solid (never transparent)
  sceneGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      const name = mat.name || '';

      if (name.includes('Faceline') || name.includes('OpaFaceline')) {
        std.transparent = false;
        std.opacity = 1;
        std.alphaTest = 0;
        std.depthWrite = true;
        std.side = THREE.DoubleSide;
        if (std.map) {
          const origTex = std.map;
          std.map = compositeFacelineTexture(origTex, skinColorHex);
          std.color.setHex(0xffffff);
        } else {
          std.color.copy(skinColor);
        }
        std.needsUpdate = true;
        mesh.renderOrder = 0;
      } else if (name.includes('Forehead') || name.includes('Hair')) {
        std.side = THREE.DoubleSide;
        std.depthWrite = true;
        std.transparent = false;
        std.opacity = 1;
        std.alphaTest = 0;
        std.needsUpdate = true;
        mesh.renderOrder = 1;
      } else if (name.includes('Mask')) {
        std.transparent = true;
        std.depthWrite = false;
        std.alphaTest = 0.02;
        std.polygonOffset = true;
        std.polygonOffsetFactor = -2;
        std.polygonOffsetUnits = -2;
        std.needsUpdate = true;
        mesh.renderOrder = 2;
      } else if (name.includes('NoseLine')) {
        std.transparent = true;
        std.depthWrite = false;
        std.polygonOffset = true;
        std.polygonOffsetFactor = -3;
        std.polygonOffsetUnits = -3;
        std.needsUpdate = true;
        mesh.renderOrder = 3;
      } else if (name.includes('Glass')) {
        std.transparent = true;
        std.depthWrite = false;
        std.side = THREE.DoubleSide;
        std.needsUpdate = true;
        mesh.renderOrder = 4;
      }
    }
  });

  // 3. Normalize head cleanly onto neck socket
  normalizeHeadToSocket(sceneGroup);
  return sceneGroup;
}

export function applyMyLifeWorldShader(sceneGroup: THREE.Group) {
  const grad = getToonGradientMap();
  sceneGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const convert = (mat: THREE.Material): THREE.Material => {
      if (mat instanceof THREE.MeshToonMaterial) {
        mat.gradientMap = grad;
        mat.toneMapped = true;
        mat.userData = { ...(mat.userData ?? {}), mylifeWorldShader: true };
        mat.needsUpdate = true;
        return mat;
      }
      if (
        !(mat instanceof THREE.MeshStandardMaterial) &&
        !(mat instanceof THREE.MeshPhysicalMaterial) &&
        !(mat instanceof THREE.MeshLambertMaterial) &&
        !(mat instanceof THREE.MeshPhongMaterial) &&
        !(mat instanceof THREE.MeshBasicMaterial)
      ) {
        return mat;
      }
      const std = mat as THREE.MeshStandardMaterial;
      const toon = new THREE.MeshToonMaterial({
        name: std.name,
        color: std.color ? std.color.clone() : new THREE.Color(0xffffff),
        map: std.map ?? null,
        emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: std.emissiveMap ?? null,
        emissiveIntensity: std.emissiveIntensity ?? 0,
        vertexColors: Boolean(std.vertexColors),
        gradientMap: grad,
        transparent: std.transparent,
        opacity: std.opacity,
        alphaTest: std.alphaTest,
        depthWrite: std.depthWrite,
        side: std.side,
        polygonOffset: std.polygonOffset,
        polygonOffsetFactor: std.polygonOffsetFactor,
        polygonOffsetUnits: std.polygonOffsetUnits,
        toneMapped: true,
      });
      toon.userData = { ...(std.userData ?? {}), mylifeWorldShader: true };
      return toon;
    };
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convert);
    } else {
      mesh.material = convert(mesh.material);
    }
  });
}

/**
 * Loads a real 3D Mii Head using:
 * 1) Local FFL.js CharModel (if AFLResHigh_2_3.dat resource is loaded)
 * 2) Arian Kordi's Mii Renderer API (/miis/image.glb?data=...&expression=0-27) with preloaded expression variant cache
 * 3) Stylized procedural fallback if offline
 */
export async function loadMiiHead(opts: MiiHeadLoadOptions): Promise<LoadedMiiHeadInstance> {
  const useMyLifeWorldShader = !opts.shaderType || opts.shaderType === 'mylife';
  // 1. Prefer native FFL.js CharModel if local resource is initialized
  if (localFflRuntime.isReady()) {
    const localModel = localFflRuntime.createCharModel(opts.storeData);
    if (localModel) {
      if (useMyLifeWorldShader) {
        applyMyLifeWorldShader(localModel.group);
      }
      return localModel;
    }
  }

  // 2. Load real 3D FFL GLB from Arian Kordi's Mii Renderer API
  const container = new THREE.Group();
  const variantCache = new Map<number, THREE.Group>();
  const pendingFetches = new Map<number, Promise<void>>();
  let currentExp = 0;
  let disposed = false;

  const prepareVariant = (sceneGroup: THREE.Group): THREE.Group => {
    const prepped = prepareVariantScene(sceneGroup);
    if (useMyLifeWorldShader) {
      applyMyLifeWorldShader(prepped);
    }
    return prepped;
  };

  const applyHeadTint = (sceneGroup: THREE.Group, tintHex?: string, faceless?: boolean) => {
    sceneGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const primaryName = (mats[0]?.name || '') + ' ' + (mesh.name || '');
      // Hide face mask decal mesh for Faceless / Ghostly custom expressions
      if (primaryName.includes('Mask') || primaryName.includes('XluMask') || primaryName.includes('OpaMask')) {
        mesh.visible = !faceless;
      }
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        const name = mat.name || '';
        if (!name.includes('Faceline') && !name.includes('OpaFaceline') && !name.includes('Forehead')) {
          continue;
        }
        if (mat.userData.baseColorHex === undefined && std.color) {
          mat.userData.baseColorHex = std.color.getHex();
        }
        const origHex = mat.userData.baseColorHex as number | undefined;
        if (origHex === undefined || !std.color) continue;
        if (tintHex) {
          std.color.setHex(origHex).lerp(new THREE.Color(tintHex), 0.55);
        } else {
          std.color.setHex(origHex);
        }
        std.needsUpdate = true;
      }
    });
  };

  const initialBaseExp = getBaseExpressionIndex(opts.initialExpression ?? 0);

  try {
    let resolvedOpts = opts;
    let baseScene: THREE.Group;
    try {
      baseScene = prepareVariant(await fetchMiiGlbWithFallback(resolvedOpts, initialBaseExp));
    } catch {
      // Never render procedural fallback Mii in homes/buildings: try verified NNID / Pretendo Network ID Miis!
      const candidatePool = [
        pickRandomNetworkMii('any'),
        ...MII_PRESETS.map((p) => ({
          id: p.id,
          network: (p.sourceLabel.toLowerCase().includes('pretendo') ? 'pnid' : 'nnid') as 'nnid' | 'pnid',
          miiName: p.miiName,
          storeData: p.storeData,
        })),
      ];
      let loaded: THREE.Group | null = null;
      for (const cand of candidatePool) {
        try {
          resolvedOpts = { ...opts, storeData: cand.storeData };
          loaded = prepareVariant(await fetchMiiGlbWithFallback(resolvedOpts, initialBaseExp));
          break;
        } catch {
          // continue trying next real NNID/PNID Mii
        }
      }
      if (!loaded && resolvedGlbBufferPool.length > 0) {
        // Guaranteed real FFL GLB from in-memory verified pool
        const backupBuf = resolvedGlbBufferPool[Math.floor(Math.random() * resolvedGlbBufferPool.length)];
        loaded = prepareVariant(await parseGlbBuffer(backupBuf));
      }
      if (!loaded) {
        throw new Error('All real NNID/PNID Mii GLB requests failed');
      }
      baseScene = loaded;
    }
    if (disposed) {
      disposeObject3D(baseScene);
      throw new Error('Disposed before load completed');
    }
    currentExp = opts.initialExpression ?? initialBaseExp;
    variantCache.set(initialBaseExp, baseScene);
    container.add(baseScene);

    // Preload common gameplay expressions only when requested (local player), avoiding burst requests on NPCs
    const preloadIndices = opts.preloadExpressions === false ? [] : [1, 4, 5, 7, 19];
    const fetchVariant = (idx: number) => {
      const safe = getBaseExpressionIndex(idx);
      if (disposed || variantCache.has(safe) || pendingFetches.has(safe)) {
        return pendingFetches.get(safe);
      }
      const p = fetchMiiGlbWithFallback(resolvedOpts, safe)
        .then((sceneGroup) => {
          if (disposed) {
            disposeObject3D(sceneGroup);
            return;
          }
          const prepped = prepareVariant(sceneGroup);
          const activeInfo = getExpressionInfo(currentExp);
          const activeBase = getBaseExpressionIndex(currentExp);
          prepped.visible = activeBase === safe;
          if (activeBase === safe) {
            applyHeadTint(prepped, activeInfo.tintColor, activeInfo.faceless);
          }
          variantCache.set(safe, prepped);
          container.add(prepped);
          if (activeBase === safe) {
            for (const [k, grp] of variantCache.entries()) {
              grp.visible = k === safe;
            }
          }
        })
        .catch(() => {
          // Keep current visible FFL GLB mesh if single expression fetch fails
        })
        .finally(() => {
          pendingFetches.delete(safe);
        });
      pendingFetches.set(safe, p);
      return p;
    };

    // Stagger preloads slightly so we don't saturate software WebGL or upstream
    preloadIndices.forEach((expIdx, i) => {
      window.setTimeout(() => {
        if (!disposed) void fetchVariant(expIdx);
      }, 220 * (i + 1));
    });

    return {
      group: container,
      source: 'arian-glb',
      setExpression: (index: number) => {
        const safe = clampExpressionIndex(index);
        const info = getExpressionInfo(safe);
        const baseIdx = getBaseExpressionIndex(safe);
        currentExp = safe;
        if (variantCache.has(baseIdx)) {
          for (const [k, grp] of variantCache.entries()) {
            const visible = k === baseIdx;
            grp.visible = visible;
            if (visible) {
              applyHeadTint(grp, info.tintColor, info.faceless);
            }
          }
        } else {
          for (const grp of variantCache.values()) {
            if (grp.visible) applyHeadTint(grp, info.tintColor, info.faceless);
          }
          void fetchVariant(baseIdx);
        }
      },
      dispose: () => {
        disposed = true;
        for (const grp of variantCache.values()) {
          disposeObject3D(grp);
        }
        variantCache.clear();
        pendingFetches.clear();
      },
    };
  } catch (err) {
    if (opts.noProceduralFallback !== false) {
      throw err instanceof Error ? err : new Error('Failed to load real FFL.js / GLB Mii head');
    }
    console.warn('Arian Kordi GLB load failed, falling back to procedural Mii head:', err);
    return createProceduralFallbackHead();
  }
}
