import * as THREE from 'three';
import { mulberry32, noise2, fbm2, clamp } from './world/noise.js';

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d') };
}

// ---------------------------------------------------------------------------
// Soft cloud sprites (white RGB + alpha; tinted in the cloud shader)
// ---------------------------------------------------------------------------
function makeCloudCanvas(kind, seed) {
  const W = 512, H = 256;
  const { c, ctx } = canvas2d(W, H);
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const sd = seed * 1.37 + 3.1;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      let alpha = 0, lum = 0.8;
      const edge = ss(0.0, 0.1, u) * ss(0.0, 0.1, 1 - u) * ss(0.0, 0.14, v) * ss(0.0, 0.14, 1 - v);
      if (kind === 'cumulus') {
        // domain-warped cauliflower mass: billowy edges + flat-ish belly
        const wx = noise2(u * 3.1 + sd, v * 3.1, 501 + seed) * 0.13;
        const wy = noise2(u * 3.1, v * 3.1 + sd, 511 + seed) * 0.11;
        const uu = u + wx, vv = v + wy;
        const dx = (uu - 0.5) / 0.41, dy = (vv - 0.55) / 0.3;
        const d = Math.sqrt(dx * dx + dy * dy);
        const n = fbm2(u * 6.2 + sd, v * 6.2 + sd * 0.7, 4, 301 + seed, 2.1, 0.54);   // -1..1
        const n2 = fbm2(u * 14.5 + sd * 2, v * 14.5 + 2, 3, 311 + seed, 2.0, 0.5);   // -1..1
        const mask = 1 - ss(0.62, 1.05, d + n * 0.3 + n2 * 0.1);
        const baseCut = 1 - ss(0.78, 0.94, v + n2 * 0.045);
        // bumpy billows: threshold noise inside the mask
        const billow = ss(0.04, 0.62, mask + n * 0.3 + n2 * 0.14);
        alpha = billow * baseCut * edge * 0.84;
        // light from above: bright crowns, violet-shaded bellies & creases
        const crown = ss(0.2, 0.86, mask);
        const light = Math.min(1, Math.max(0, 0.1 + (0.98 - v) * 0.72 + n * 0.3 + n2 * 0.2 + crown * 0.28));
        lum = 0.24 + 0.76 * light;
      } else if (kind === 'wisp') {
        const warp = noise2(u * 3.6 + sd, sd * 1.3, 321) * 0.085;
        const yc = 0.5 + warp + 0.06 * Math.sin(u * 5.0 + sd) - 0.03 * Math.sin(u * 11.0 + sd * 2.0);
        const w1 = 0.075 + 0.035 * Math.sin(u * 7 + sd);
        const b1 = Math.exp(-Math.pow((v - yc) / Math.max(0.035, w1), 2));
        const b2 = Math.exp(-Math.pow((v - yc - 0.14) / (0.055 + 0.02 * Math.cos(u * 6)), 2)) * 0.55;
        const band = Math.max(b1, b2);
        const n = fbm2(u * 3.4 + sd, v * 11.0 + sd * 0.5, 4, 331 + seed, 2.15, 0.55) * 0.5 + 0.5;
        const n2 = fbm2(u * 7.0 - sd, v * 18.0 + 3.0, 3, 341 + seed, 2.0, 0.5) * 0.5 + 0.5;
        const filament = ss(0.42, 0.74, n * 0.58 + n2 * 0.24 + band * 0.28) * band;
        const env = Math.pow(Math.sin(Math.PI * u), 1.15);
        alpha = filament * env * edge * 0.78;
        lum = 0.72 + 0.28 * clamp(band * 0.7 + n2 * 0.3, 0, 1);
      } else {
        const dx = (u - 0.5) / 0.34, dy = (v - 0.53) / 0.26;
        const n = fbm2(u * 4.5 + sd, v * 4.5 + sd, 3, 351 + seed, 2.0, 0.5) * 0.5 + 0.5;
        const env = Math.exp(-(dx * dx * 2.6 + dy * dy * 2.8));
        alpha = env * (0.42 + 0.55 * n) * edge * 0.8;
        lum = 0.72 + 0.28 * (1 - v) * (0.6 + 0.4 * n);
      }
      alpha = Math.max(0, Math.min(1, alpha));
      if (alpha < 0.01) alpha = 0;
      const rgb = Math.round(Math.max(0, Math.min(1, lum)) * 255);
      const i = (y * W + x) * 4;
      data[i] = rgb; data[i + 1] = rgb; data[i + 2] = rgb; data[i + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function makeCloudTextures() {
  const make = (kind, seed) => {
    const tex = new THREE.CanvasTexture(makeCloudCanvas(kind, seed));
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
  return {
    cumulus: make('cumulus', 11),
    wisp: make('wisp', 23),
    mist: make('mist', 37)
  };
}

// ---------------------------------------------------------------------------
// Glazed roof tiles — light grayscale ribs, tinted by the material colour.
// ---------------------------------------------------------------------------
export function makeRoofTileTexture() {
  const W = 128, H = 128;
  const { c, ctx } = canvas2d(W, H);
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const col = x / W * 8; // 8 half-round tile ridges across
      const ridge = Math.pow(Math.abs(Math.cos(col * Math.PI)), 0.55);
      const row = (y / H) * 7;
      const lap = Math.pow(Math.abs(Math.cos(row * Math.PI)), 0.35);
      const shade = 0.68 + 0.32 * ridge * (0.74 + 0.26 * lap);
      const v = Math.round(255 * Math.min(1, shade + 0.08));
      const i = (y * W + x) * 4;
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Soft round glow sprite (used for lantern halos, finial aureoles)
export function makeGlowTexture() {
  const S = 128;
  const { c, ctx } = canvas2d(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.3)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Gold-on-indigo name plaque
export function makePlaqueTexture(text, lang = 'zh') {
  const W = 256, H = 96;
  const { c, ctx } = canvas2d(W, H);
  ctx.fillStyle = '#14212b';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1c3440');
  grad.addColorStop(1, '#0d1820');
  ctx.fillStyle = grad;
  ctx.fillRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = '#d9ae62';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = 'rgba(255, 226, 160, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.fillStyle = '#f4d58b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let label = text;
  let size = 58;
  if (lang === 'en') {
    label = String(text).toUpperCase();
    const family = '"Cormorant Garamond", "Noto Serif SC", serif';
    size = 44;
    for (; size > 15; size -= 1) {
      ctx.font = `600 ${size}px ${family}`;
      if (ctx.measureText(label).width <= W - 30) break;
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.font = `600 ${size}px ${family}`;
  } else {
    size = label.length <= 3 ? 58 : label.length === 4 ? 48 : 40;
    ctx.font = `${size}px "Ma Shan Zheng", "Noto Serif SC", serif`;
  }
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  ctx.fillText(label, W / 2, H / 2 + (lang === 'en' ? 4 : 3));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Water-normal-ish ripple texture is procedural in shaders; no bitmap needed.

// Paper-like grain for the CSS grain overlay (tiny inline data URL).
export function makeGrainDataUrl() {
  const S = 96;
  const { c, ctx } = canvas2d(S, S);
  const img = ctx.createImageData(S, S);
  const rng = mulberry32(7);
  for (let i = 0; i < S * S; i++) {
    const v = 120 + Math.floor(rng() * 90);
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = Math.floor(rng() * 42);
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
