import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clampExpressionIndex } from '../game/expressions';
import { base64ToUint8, buildMiiGlbUrl } from '../game/miiUtils';
import type { MiiShaderType } from '../game/types';

export interface MiiHeadLoadOptions {
  storeData: string;
  shaderType?: MiiShaderType;
  texResolution?: number;
  drawStageMode?: 'all' | 'opa' | 'xlu';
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
 * Normalizes a loaded 3D head mesh using THREE.Box3 so its chin/neck base rests cleanly at (0, 0, 0)
 * and its height matches ~0.58 world units for clean attachment to neckSocket.
 */
function normalizeHeadToSocket(headGroup: THREE.Group, targetHeight = 0.58) {
  headGroup.position.set(0, 0, 0);
  headGroup.scale.setScalar(1);
  headGroup.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(headGroup);
  if (box.isEmpty()) return;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  headGroup.scale.setScalar(scale);
  headGroup.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(headGroup);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  // Align X/Z center to 0 and bottom of chin/neck to Y = 0
  headGroup.position.x -= scaledCenter.x;
  headGroup.position.z -= scaledCenter.z;
  headGroup.position.y -= scaledBox.min.y - 0.02;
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
      const fflPkg = (await import('../vendor/ffl/ffl.js')) as Record<string, any>;
      const shaderPkg = (await import('../vendor/ffl/materials/FFLShaderMaterial.js')) as Record<string, any>;
      const emscriptenPkg = (await import('../vendor/ffl/emscripten/ffl-emscripten-single-file.cjs')) as Record<string, any>;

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
        expressionFlag: this.FFLMod.makeExpressionFlag([
          0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
          19, 20, 21, 22, 23, 24, 25, 26, 27,
        ]),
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

      return {
        group: wrapper,
        source: 'ffl-wasm',
        setExpression: (idx: number) => {
          const safe = clampExpressionIndex(idx);
          try {
            charModel.setExpression(safe);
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
 * Shared GLB cache for Arian Kordi Mii Renderer API expressions (0-27).
 */
const gltfLoader = new GLTFLoader();
gltfLoader.setCrossOrigin('anonymous');

async function fetchGlbScene(url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => reject(err),
    );
  });
}

async function fetchMiiGlbWithFallback(opts: MiiHeadLoadOptions, expression: number): Promise<THREE.Group> {
  const directUrl = buildMiiGlbUrl({ ...opts, expression, useProxy: false });
  try {
    return await fetchGlbScene(directUrl);
  } catch {
    // Fallback to server-side proxy in case client CORS blocks upstream
    const proxyUrl = buildMiiGlbUrl({ ...opts, expression, useProxy: true });
    return await fetchGlbScene(proxyUrl);
  }
}

/**
 * Procedural stylized Mii-inspired head fallback (used ONLY if offline or API is unreachable).
 */
export function createProceduralFallbackHead(): LoadedMiiHeadInstance {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf7cbb2 });
  const hairMat = new THREE.MeshToonMaterial({ color: 0x2a1f1d });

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
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true }),
  );
  facePlane.position.set(0, 0.27, 0.234);
  group.add(facePlane);

  const drawExpression = (expIdx: number) => {
    const idx = clampExpressionIndex(expIdx);
    ctx.clearRect(0, 0, 256, 256);

    const isBlink = idx === 5 || idx === 11;
    const winkLeft = idx === 12 || idx === 14 || idx === 16;
    const winkRight = idx === 13 || idx === 15 || idx === 17;
    const isAngry = idx === 2 || idx === 8 || idx === 18 || idx === 21;
    const isSorrow = idx === 3 || idx === 9 || idx === 25;
    const isSmile = idx === 1 || idx === 7 || idx === 16 || idx === 17 || idx === 19 || idx === 20;
    const isOpen = [4, 6, 7, 8, 9, 10, 11, 14, 15, 22, 27].includes(idx);

    // Brows
    ctx.strokeStyle = '#241815';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isAngry) {
      ctx.moveTo(48, 72);
      ctx.lineTo(98, 90);
      ctx.moveTo(208, 72);
      ctx.lineTo(158, 90);
    } else if (isSorrow) {
      ctx.moveTo(48, 90);
      ctx.lineTo(98, 74);
      ctx.moveTo(208, 90);
      ctx.lineTo(158, 74);
    } else {
      ctx.moveTo(50, 78);
      ctx.lineTo(98, 76);
      ctx.moveTo(206, 78);
      ctx.lineTo(158, 76);
    }
    ctx.stroke();

    // Eyes
    const drawEye = (cx: number, closed: boolean, isHeart: boolean, isMoney: boolean) => {
      if (isHeart) {
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♥', cx, 126);
        return;
      }
      if (isMoney) {
        ctx.fillStyle = '#0ea5e9';
        ctx.font = 'bold 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', cx, 126);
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

    drawEye(76, isBlink || winkLeft, idx === 19, idx === 24);
    drawEye(180, isBlink || winkRight, idx === 19, idx === 24);

    // Mouth
    ctx.strokeStyle = '#4c1d1d';
    ctx.fillStyle = '#991b1b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    if (isOpen && isSmile) {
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
 * Loads a real 3D Mii Head using:
 * 1) Local FFL.js CharModel (if AFLResHigh_2_3.dat resource is loaded)
 * 2) Arian Kordi's Mii Renderer API (/miis/image.glb?data=...&expression=0-27) with preloaded expression variant cache
 * 3) Stylized procedural fallback if offline
 */
export async function loadMiiHead(opts: MiiHeadLoadOptions): Promise<LoadedMiiHeadInstance> {
  // 1. Prefer native FFL.js CharModel if local resource is initialized
  if (localFflRuntime.isReady()) {
    const localModel = localFflRuntime.createCharModel(opts.storeData);
    if (localModel) {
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
    sceneGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    normalizeHeadToSocket(sceneGroup);
    return sceneGroup;
  };

  try {
    const baseScene = prepareVariant(await fetchMiiGlbWithFallback(opts, 0));
    if (disposed) {
      disposeObject3D(baseScene);
      throw new Error('Disposed before load completed');
    }
    variantCache.set(0, baseScene);
    container.add(baseScene);

    // Preload common gameplay expressions (Smile, Surprise, Blink, Smile Open Mouth, Love) in background
    const preloadIndices = [1, 4, 5, 7, 19];
    const fetchVariant = (idx: number) => {
      const safe = clampExpressionIndex(idx);
      if (disposed || variantCache.has(safe) || pendingFetches.has(safe)) {
        return pendingFetches.get(safe);
      }
      const p = fetchMiiGlbWithFallback(opts, safe)
        .then((sceneGroup) => {
          if (disposed) {
            disposeObject3D(sceneGroup);
            return;
          }
          const prepped = prepareVariant(sceneGroup);
          prepped.visible = currentExp === safe;
          variantCache.set(safe, prepped);
          container.add(prepped);
          if (currentExp === safe) {
            for (const [k, grp] of variantCache.entries()) {
              grp.visible = k === safe;
            }
          }
        })
        .catch(() => {
          // Silently keep current visible mesh if single expression fetch fails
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
      }, 150 * (i + 1));
    });

    return {
      group: container,
      source: 'arian-glb',
      setExpression: (index: number) => {
        const safe = clampExpressionIndex(index);
        currentExp = safe;
        if (variantCache.has(safe)) {
          for (const [k, grp] of variantCache.entries()) {
            grp.visible = k === safe;
          }
        } else {
          void fetchVariant(safe);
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
    console.warn('Arian Kordi GLB load failed, falling back to procedural Mii head:', err);
    return createProceduralFallbackHead();
  }
}
