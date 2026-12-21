import * as THREE from 'three';
import {
  getBillboardSlideAtTime,
  getBreakingNewsTickerText,
  CURRENT_GAME_VERSION,
} from '../game/mylifeMedia';

export interface LiveScreenController {
  texture: THREE.CanvasTexture;
  material: THREE.ShaderMaterial;
  update: (elapsed: number, nightFactor: number) => void;
  dispose: () => void;
}

/**
 * Custom LED Broadcast Screen shader for Plaza Billboards, Home TV, and
 * MyLife TV Studio wall monitor. Adds subtle scanlines, diagonal glass glint,
 * LED edge vignette, and adaptive day/night luminance.
 */
export function createBroadcastScreenMaterial(
  texture: THREE.CanvasTexture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uNightFactor: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uNightFactor;
      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        vec3 col = tex.rgb;

        // Subtle LED horizontal scanline micro-grid
        float scan = 0.96 + 0.04 * sin(vUv.y * 190.0);
        // Subtle animated glass sheen sweeping diagonally
        float sheenPos = fract(uTime * 0.11);
        float sheenBand = exp(-pow((vUv.x * 0.8 + vUv.y * 0.45 - sheenPos * 1.6 + 0.2) * 8.0, 2.0));
        col *= scan;
        col += vec3(1.0, 0.99, 0.95) * sheenBand * 0.09;

        // Slight inner bezel vignette so edges feel mounted into LED casing
        vec2 edge = abs(vUv - 0.5) * 2.0;
        float vig = 1.0 - smoothstep(0.84, 1.0, max(edge.x, edge.y)) * 0.24;
        col *= vig;

        // Brighten cleanly at night so plaza billboards glow vividly
        float boost = mix(1.02, 1.18, uNightFactor);
        col *= boost;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const words = text.split(' ');
  let line = '';
  let drawn = 0;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      drawn++;
      if (drawn >= maxLines) {
        ctx.fillText(`${line}…`, x, y);
        return;
      }
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

function renderBroadcastFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  billboardIndex: number,
  tickerText: string,
  secondsPerSlide: number,
  compactMode = false,
) {
  const slide = getBillboardSlideAtTime(elapsed, billboardIndex, secondsPerSlide);
  const tickerH = Math.round(h * 0.145);
  const contentH = h - tickerH;
  const s = w / 1024;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, contentH);
  if (slide.kind === 'ad') {
    grad.addColorStop(0, slide.ad.bgStart);
    grad.addColorStop(1, slide.ad.bgEnd);
  } else {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e1b4b');
    grad.addColorStop(1, '#7f1d1d');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, contentH);

  // Decorative diagonal graphic stripes for broadcast energy
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = -2; i < 6; i++) {
    const sx = i * 210 * s + ((elapsed * 14 * s) % (210 * s));
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 68 * s, 0);
    ctx.lineTo(sx - 68 * s, contentH);
    ctx.lineTo(sx - 136 * s, contentH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Top-right MyLife TV live broadcast bug
  const bugW = Math.round(218 * s);
  const bugH = Math.round(44 * s);
  const bugX = w - bugW - Math.round(26 * s);
  const bugY = Math.round(22 * s);
  drawRoundedRect(ctx, bugX, bugY, bugW, bugH, 10 * s);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.stroke();

  // Red LIVE square dot
  ctx.fillStyle = Math.floor(elapsed * 2) % 2 === 0 ? '#ef4444' : '#f87171';
  ctx.beginPath();
  ctx.arc(bugX + 20 * s, bugY + bugH / 2, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(18 * s)}px system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('MYLIFE TV · LIVE', bugX + 36 * s, bugY + bugH / 2 + 1 * s);

  if (slide.kind === 'ad') {
    const ad = slide.ad;
    // Left icon medallion
    const cx = Math.round(150 * s);
    const cy = Math.round(contentH * 0.5);
    const r = Math.round(92 * s);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.lineWidth = Math.max(2, 5 * s);
    ctx.strokeStyle = ad.accent;
    ctx.stroke();

    ctx.font = `${Math.round(92 * s)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.icon, cx, cy + 4 * s);

    // Category pill tag
    const tx = Math.round(284 * s);
    ctx.textAlign = 'left';
    ctx.fillStyle = ad.accent;
    ctx.font = `800 ${Math.round(20 * s)}px system-ui, sans-serif`;
    ctx.fillText(`${ad.category}  •  DAILY AD`, tx, Math.round(80 * s));

    // Brand name huge
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round((compactMode ? 68 : 74) * s)}px system-ui, sans-serif`;
    ctx.fillText(ad.brand.toUpperCase(), tx, Math.round(148 * s));

    // Headline
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(34 * s)}px system-ui, sans-serif`;
    wrapText(ctx, ad.headline, tx, Math.round(218 * s), w - tx - 42 * s, 42 * s, 2);

    // Tagline (skip on tiny compact frames if crowded)
    if (!compactMode) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.font = `600 ${Math.round(22 * s)}px system-ui, sans-serif`;
      wrapText(ctx, ad.tagline, tx, Math.round(290 * s), w - tx - 46 * s, 30 * s, 2);
    }

    // Promo ribbon + location note
    const ribbonY = Math.round(contentH - 76 * s);
    const promoW = Math.min(390 * s, ctx.measureText(ad.promo).width + 64 * s + 160 * s);
    drawRoundedRect(ctx, tx, ribbonY, Math.max(260 * s, promoW), 48 * s, 10 * s);
    ctx.fillStyle = ad.accent;
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(22 * s)}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.promo, tx + 20 * s, ribbonY + 25 * s);

    if (!compactMode) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(18 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(`📍 ${ad.locationNote}`, w - 34 * s, ribbonY + 25 * s);
    }
  } else {
    const n = slide.news;
    const tx = Math.round(48 * s);

    // Red BREAKING NEWS badge
    drawRoundedRect(ctx, tx, Math.round(26 * s), Math.round(290 * s), Math.round(48 * s), 8 * s);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(24 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(n.isBreaking ? '⚡ BREAKING NEWS' : `★ ${n.category} NEWS`, tx + 18 * s, Math.round(50 * s));

    // Version tag
    ctx.fillStyle = '#fde047';
    ctx.font = `800 ${Math.round(22 * s)}px system-ui, sans-serif`;
    ctx.fillText(`${n.version}  ·  ${n.date}`, tx + Math.round(312 * s), Math.round(50 * s));

    // Big headline
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round((compactMode ? 48 : 50) * s)}px system-ui, sans-serif`;
    wrapText(ctx, n.headline, tx, Math.round(142 * s), w - tx * 2, 58 * s, 2);

    // Summary line
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 ${Math.round(24 * s)}px system-ui, sans-serif`;
    wrapText(ctx, n.summary, tx, Math.round(272 * s), w - tx * 2, 34 * s, compactMode ? 2 : 3);

    // Bottom channel tag
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `800 ${Math.round(18 * s)}px system-ui, sans-serif`;
    ctx.fillText(`MAHIGO PLAZA CHANGELOG ${CURRENT_GAME_VERSION}  •  WATCH FULL SHOW ON MYLIFE TV`, tx, Math.round(contentH - 34 * s));
  }

  // Slide progress bar at bottom of content area
  const progress = ((elapsed % secondsPerSlide) + secondsPerSlide) % secondsPerSlide / secondsPerSlide;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, contentH - Math.max(3, 5 * s), w, Math.max(3, 5 * s));
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, contentH - Math.max(3, 5 * s), w * progress, Math.max(3, 5 * s));

  // Bottom red BREAKING NEWS crawling ticker tape
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, contentH, w, tickerH);

  // Left fixed label on ticker
  const labelW = Math.round(212 * s);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, contentH, labelW, tickerH);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = `900 ${Math.round(22 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BREAKING NEWS', labelW / 2, contentH + tickerH / 2 + 1 * s);

  // Clipped scrolling ticker text
  ctx.save();
  ctx.beginPath();
  ctx.rect(labelW + 8 * s, contentH, w - labelW - 16 * s, tickerH);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(24 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const measured = ctx.measureText(tickerText).width + 180 * s;
  const scrollX = labelW + 18 * s - ((elapsed * 115 * s + billboardIndex * 360 * s) % measured);
  ctx.fillText(tickerText, scrollX, contentH + tickerH / 2 + 1 * s);
  ctx.fillText(tickerText, scrollX + measured, contentH + tickerH / 2 + 1 * s);
  ctx.restore();
}

export function createLiveBillboardController(
  renderer: THREE.WebGLRenderer,
  billboardIndex: number,
): LiveScreenController {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const tickerText = getBreakingNewsTickerText();

  renderBroadcastFrame(ctx, canvas.width, canvas.height, billboardIndex * 2.5, billboardIndex, tickerText, 6, false);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;

  const material = createBroadcastScreenMaterial(texture);
  let lastDraw = -999;

  return {
    texture,
    material,
    update(elapsed: number, nightFactor: number) {
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uNightFactor.value = nightFactor;
      if (elapsed - lastDraw >= 0.16) {
        lastDraw = elapsed;
        renderBroadcastFrame(ctx, canvas.width, canvas.height, elapsed, billboardIndex, tickerText, 6, false);
        texture.needsUpdate = true;
      }
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

export function createHomeTvController(
  renderer: THREE.WebGLRenderer,
): LiveScreenController {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tickerText = getBreakingNewsTickerText();

  renderBroadcastFrame(ctx, canvas.width, canvas.height, 0, 1, tickerText, 5.5, true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;

  const material = createBroadcastScreenMaterial(texture);
  let lastDraw = -999;

  return {
    texture,
    material,
    update(elapsed: number, nightFactor: number) {
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uNightFactor.value = nightFactor;
      if (elapsed - lastDraw >= 0.18) {
        lastDraw = elapsed;
        renderBroadcastFrame(ctx, canvas.width, canvas.height, elapsed, 1, tickerText, 5.5, true);
        texture.needsUpdate = true;
      }
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
