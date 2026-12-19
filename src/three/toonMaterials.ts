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
        float band1 = smoothstep(0.02, 0.28, h);
        float band2 = smoothstep(0.26, 0.72, h);
        vec3 sky = mix(uHorizonColor, uMidColor, band1);
        sky = mix(sky, uTopColor, band2);

        // Cel-shaded drifting clouds (fade during deep night)
        if (dir.y > 0.05) {
          vec2 uv = dir.xz / (dir.y + 0.22) * 1.4 + vec2(uTime * 0.015, uTime * 0.008);
          float c = noise(uv * 2.0) * 0.65 + noise(uv * 4.2) * 0.35;
          float cloudMask = step(0.62, c) * smoothstep(0.05, 0.2, dir.y);
          float cloudHighlight = step(0.71, c);
          vec3 cloudCol = mix(vec3(0.90, 0.96, 1.0), vec3(1.0), cloudHighlight);
          vec3 cloudTint = mix(cloudCol, vec3(0.15, 0.22, 0.35), uNightFactor);
          sky = mix(sky, cloudTint, cloudMask * (0.88 - uNightFactor * 0.45));
        }

        // Night stars cosmos (crisp circular stars on spherical sky coordinates)
        if (uNightFactor > 0.35 && dir.y > 0.08) {
          float az = atan(dir.x, dir.z);
          float el = asin(clamp(dir.y, -1.0, 1.0));
          float ringScale = max(0.35, cos(el));
          vec2 starUv = vec2(az * ringScale, el) * 28.0;
          vec2 cell = floor(starUv);
          vec2 local = fract(starUv) - 0.5;
          float rnd = hash21(cell);
          float rndX = hash21(cell + 13.7) - 0.5;
          float rndY = hash21(cell + 41.3) - 0.5;
          vec2 offset = vec2(rndX, rndY) * 0.55;
          float dist = length(local - offset);
          float star = smoothstep(0.16, 0.04, dist) * step(0.92, rnd) * smoothstep(0.08, 0.25, dir.y);
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + rnd * 40.0);
          float nightAlpha = smoothstep(0.35, 0.75, uNightFactor);
          sky += vec3(0.92, 0.96, 1.0) * (star * twinkle * nightAlpha);
        }

        // Crisp Toon sun disc (active during day / sunset / dawn / sunrise)
        float sunDot = dot(dir, uSunDir);
        float sunDisc = step(0.9965, sunDot);
        float sunHalo = smoothstep(0.975, 0.9965, sunDot) * 0.32;
        sky += vec3(1.0, 0.96, 0.82) * ((sunDisc + sunHalo) * (1.0 - uNightFactor));

        // Crisp Toon moon disc (active during night / midnight)
        if (uNightFactor > 0.1) {
          float moonDot = dot(dir, uMoonDir);
          float moonDisc = step(0.9972, moonDot);
          float moonHalo = smoothstep(0.982, 0.9972, moonDot) * 0.35;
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
 * Custom Toon Water Shader for the Mahigo Internationals Central Fountain.
 */
export function createToonWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color('#0ea5e9') },
      uFoamColor: { value: new THREE.Color('#e0f2fe') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 4.0 + uTime * 2.6) * 0.03 + cos(pos.y * 4.0 + uTime * 2.1) * 0.03;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);
        float ripple = sin(dist * 34.0 - uTime * 4.2);
        float foam = step(0.72, ripple) * (1.0 - smoothstep(0.32, 0.5, dist));
        vec3 col = mix(uBaseColor, uFoamColor, foam);
        gl_FragColor = vec4(col, 0.9);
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
