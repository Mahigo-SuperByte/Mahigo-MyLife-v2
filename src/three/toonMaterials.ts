import * as THREE from 'three';

let sharedToonGradient: THREE.DataTexture | null = null;

/**
 * 4-step cel-shading gradient map for crisp Nintendo Switch-style Toon lighting.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (sharedToonGradient) return sharedToonGradient;
  const bands = new Uint8Array([92, 152, 212, 255]);
  const tex = new THREE.DataTexture(bands, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGradient = tex;
  return tex;
}

export const MYLIFE_RENDERER_TONE_MAPPING = THREE.ACESFilmicToneMapping;
export const MYLIFE_RENDERER_TONE_EXPOSURE = 1.1;

export const MYLIFE_WORLD_LIGHT_PRESET = {
  hemiSkyColor: 0xdbeafe,
  hemiGroundColor: 0x86efac,
  hemiIntensity: 0.95,
  keyColor: 0xfff4d6,
  keyIntensity: 1.55,
  rimColor: 0x93c5fd,
  rimIntensity: 0.55,
} as const;

export function createToonMaterial(
  color: THREE.ColorRepresentation,
  options: {
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    map?: THREE.Texture;
    side?: THREE.Side;
  } = {},
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: options.map ? 0xffffff : color,
    gradientMap: getToonGradientMap(),
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    map: options.map ?? null,
    side: options.side ?? THREE.FrontSide,
  });
}

let sharedAzureCoinFaceTex: THREE.CanvasTexture | null = null;

/**
 * Generates a high-contrast Azure Coin face texture:
 * vibrant azure gradient coin disc with a light blue inner bevel ring
 * and a bold White "M" letter with a crisp light blue outline.
 */
export function createAzureCoinFaceTexture(
  renderer?: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  if (sharedAzureCoinFaceTex) {
    if (renderer) {
      sharedAzureCoinFaceTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    }
    return sharedAzureCoinFaceTex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Vibrant Azure disc gradient
    const bgGrad = ctx.createRadialGradient(cx - 26, cy - 30, 14, cx, cy, 128);
    bgGrad.addColorStop(0, '#38bdf8');
    bgGrad.addColorStop(0.55, '#0284c7');
    bgGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Light blue embossed ring
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Soft pale inner ring highlight
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle glossy crescent shine
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 92, -Math.PI * 0.86, -Math.PI * 0.14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Bold centered White "M" with Light Blue outline
    ctx.font = '900 132px Outfit, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Soft azure drop shadow for depth
    ctx.fillStyle = 'rgba(7, 89, 133, 0.55)';
    ctx.fillText('M', cx + 4, cy + 12);

    // Light blue outline stroke (#7dd3fc)
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 18;
    ctx.strokeText('M', cx, cy + 6);

    // Crisp inner cyan-blue outline ring (#38bdf8)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    ctx.strokeText('M', cx, cy + 6);

    // Pure white fill for "M"
    ctx.fillStyle = '#ffffff';
    ctx.fillText('M', cx, cy + 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer) {
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  tex.needsUpdate = true;
  sharedAzureCoinFaceTex = tex;
  return tex;
}

/**
 * Ambient World Toon Sky Shader: blends crisp zenith sky, warm horizon band,
 * drifting cel-shaded clouds, and subtle sun halo.
 */
export function createAmbientToonSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#0284c7') },
      uMidColor: { value: new THREE.Color('#38bdf8') },
      uHorizonColor: { value: new THREE.Color('#dbeafe') },
      uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.4).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.35, 0.75, -0.42).normalize() },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Quantized Toon sky bands with smooth transition
        float band1 = smoothstep(0.0, 0.26, h);
        float band2 = smoothstep(0.24, 0.76, h);
        vec3 sky = mix(uHorizonColor, uMidColor, band1);
        sky = mix(sky, uTopColor, band2);

        // Atmospheric horizon glow + warm sun-direction scattering
        float sunDot = dot(dir, uSunDir);
        float horizonGlow = pow(1.0 - h, 4.0);
        float scatterAmt = pow(max(sunDot, 0.0), 5.0) * (1.0 - uNightFactor);
        vec3 warmScatter = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.56, 0.32), smoothstep(0.45, 0.05, uSunDir.y));
        sky += warmScatter * (scatterAmt * 0.28 * horizonGlow + scatterAmt * 0.12);
        sky += mix(vec3(0.82, 0.92, 1.0), vec3(0.08, 0.16, 0.30), uNightFactor) * horizonGlow * 0.18;

        // Cel-shaded drifting cumulus clouds with sunlit crown & soft shadow underside
        if (dir.y > 0.04) {
          vec2 uv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.014, uTime * 0.007);
          float n1 = noise(uv * 2.1);
          float n2 = noise(uv * 4.4 + vec2(uTime * 0.006, -uTime * 0.004));
          float n3 = noise(uv * 8.5);
          float c = n1 * 0.56 + n2 * 0.30 + n3 * 0.14;
          float cloudMask = smoothstep(0.57, 0.62, c) * smoothstep(0.04, 0.20, dir.y);
          float cloudTop = smoothstep(0.66, 0.72, c);
          float sunEdge = smoothstep(0.4, 0.95, sunDot) * (1.0 - uNightFactor);
          vec3 cloudShadow = mix(vec3(0.80, 0.89, 0.98), vec3(0.12, 0.18, 0.30), uNightFactor);
          vec3 cloudBright = mix(vec3(1.0, 0.99, 0.97), vec3(0.24, 0.32, 0.48), uNightFactor);
          cloudBright = mix(cloudBright, warmScatter, sunEdge * 0.45);
          vec3 cloudCol = mix(cloudShadow, cloudBright, cloudTop);
          sky = mix(sky, cloudCol, cloudMask * (0.90 - uNightFactor * 0.42));
        }

        // Night stars cosmos (crisp circular stars + subtle galactic band)
        if (uNightFactor > 0.3 && dir.y > 0.07) {
          float az = atan(dir.x, dir.z);
          float el = asin(clamp(dir.y, -1.0, 1.0));
          float ringScale = max(0.35, cos(el));
          vec2 starUv = vec2(az * ringScale, el) * 32.0;
          vec2 cell = floor(starUv);
          vec2 local = fract(starUv) - 0.5;
          float rnd = hash21(cell);
          float rndX = hash21(cell + 13.7) - 0.5;
          float rndY = hash21(cell + 41.3) - 0.5;
          vec2 offset = vec2(rndX, rndY) * 0.55;
          float dist = length(local - offset);
          float star = smoothstep(0.16, 0.03, dist) * step(0.90, rnd) * smoothstep(0.07, 0.24, dir.y);
          float twinkle = 0.62 + 0.38 * sin(uTime * 2.6 + rnd * 46.0);
          float nightAlpha = smoothstep(0.30, 0.72, uNightFactor);
          float bandGlow = exp(-pow((dir.x * 0.6 + dir.z * 0.4 - dir.y * 0.3) * 3.0, 2.0)) * 0.08;
          vec3 starTint = mix(vec3(0.86, 0.94, 1.0), vec3(1.0, 0.93, 0.78), step(0.96, rnd));
          sky += starTint * (star * twinkle * nightAlpha);
          sky += vec3(0.32, 0.45, 0.72) * bandGlow * nightAlpha;
        }

        // Crisp Toon sun disc (active during day / sunset / dawn / sunrise)
        float sunDisc = step(0.9962, sunDot);
        float sunHalo = smoothstep(0.970, 0.9962, sunDot) * 0.38;
        sky += vec3(1.0, 0.96, 0.80) * ((sunDisc + sunHalo) * (1.0 - uNightFactor));

        // Crisp Toon moon disc (active during night / midnight)
        if (uNightFactor > 0.1) {
          float moonDot = dot(dir, uMoonDir);
          float moonDisc = step(0.9970, moonDot);
          float moonHalo = smoothstep(0.980, 0.9970, moonDot) * 0.38;
          sky += vec3(0.88, 0.94, 1.0) * ((moonDisc + moonHalo) * uNightFactor);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { mesh, material };
}

/**
 * Upgraded Custom Toon Water Shader for the Mahigo Plaza Central Fountain:
 * dual intersecting ripples, Fresnel edge sparkle, and shimmering caustic foam.
 */
export function createToonWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color('#0284c7') },
      uDeepColor: { value: new THREE.Color('#0369a1') },
      uFoamColor: { value: new THREE.Color('#e0f2fe') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 4.2 + uTime * 2.7) * 0.028;
        float w2 = cos(pos.y * 4.6 - uTime * 2.2) * 0.026;
        pos.z += w1 + w2;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);

        // Dual intersecting wave ripples
        float r1 = sin(dist * 36.0 - uTime * 4.2);
        float r2 = sin((centered.x * 26.0 + centered.y * 18.0) + uTime * 2.8) * 0.5 +
                   cos((centered.x * -19.0 + centered.y * 24.0) - uTime * 2.3) * 0.5;
        float foam = step(0.68, r1) * (1.0 - smoothstep(0.30, 0.50, dist));
        float rimFoam = smoothstep(0.41, 0.48, dist) * (0.65 + 0.35 * sin(uTime * 3.0 + atan(centered.y, centered.x) * 8.0));
        float caustic = smoothstep(0.62, 0.90, r2) * (1.0 - smoothstep(0.20, 0.49, dist));

        // Depth tint + bright sky Fresnel sheen
        vec3 col = mix(uDeepColor, uBaseColor, smoothstep(0.06, 0.44, dist));
        col = mix(col, vec3(0.49, 0.83, 0.99), caustic * 0.55);
        col = mix(col, uFoamColor, max(foam * 0.95, rimFoam * 0.8));

        float fresnel = pow(1.0 - max(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0), 3.0);
        col += vec3(0.85, 0.96, 1.0) * fresnel * 0.35;

        // Crisp specular sun sparkle
        float sparkle = step(0.955, sin(centered.x * 75.0 + uTime * 3.4) * cos(centered.y * 75.0 - uTime * 2.9));
        col += vec3(1.0) * sparkle * 0.55;

        gl_FragColor = vec4(col, 0.91);
      }
    `,
  });
}

export function createPlazaTileTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7edf4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle checkerboard paving stones
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = alt ? '#eef4fa' : '#dce6f2';
      ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }

  ctx.strokeStyle = 'rgba(100, 128, 160, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

export function createHardwoodTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4a373';
  ctx.fillRect(0, 0, 256, 256);

  const plankColors = ['#d8aa7a', '#ca9664', '#dfb688', '#c6905e'];
  for (let row = 0; row < 8; row++) {
    ctx.fillStyle = plankColors[row % plankColors.length];
    ctx.fillRect(0, row * 32 + 1, 256, 30);
    ctx.fillStyle = 'rgba(92, 58, 28, 0.25)';
    ctx.fillRect(0, row * 32, 256, 2);
    const seamX = ((row * 97) % 200) + 28;
    ctx.fillRect(seamX, row * 32, 2, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}
