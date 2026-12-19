import * as THREE from 'three';
import {
  ISLAND, islandBoundary, LAKE, PADS, PEAKS, STREAM_PATH, STAIR_PATH,
  ISLETS, isletBoundary, DISTANT_ISLANDS, STREAM_END
} from './layout.js';
import { noise2, fbm2, ridge2, smoothstep, lerp, clamp } from './noise.js';

// ---------------------------------------------------------------------------
// Path projection helpers
// ---------------------------------------------------------------------------
function buildPathLookup(points) {
  const segs = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1e-6;
    segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, ay: a.y, by: b.y, dx, dz, len2, as: a.s, bs: b.s });
    minX = Math.min(minX, a.x, b.x); maxX = Math.max(maxX, a.x, b.x);
    minZ = Math.min(minZ, a.z, b.z); maxZ = Math.max(maxZ, a.z, b.z);
  }
  return { segs, minX, maxX, minZ, maxZ };
}

const streamLookup = buildPathLookup(STREAM_PATH);
const stairLookup = buildPathLookup(STAIR_PATH);

function projectOnPath(lookup, x, z, fallback) {
  let best = fallback;
  let bestD = Infinity;
  for (let i = 0; i < lookup.segs.length; i++) {
    const sg = lookup.segs[i];
    let t = ((x - sg.ax) * sg.dx + (z - sg.az) * sg.dz) / sg.len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = sg.ax + sg.dx * t, pz = sg.az + sg.dz * t;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < bestD) {
      bestD = d2;
      best.dist = Math.sqrt(d2);
      best.x = px; best.z = pz;
      best.y = sg.ay + (sg.by - sg.ay) * t;
      best.s = sg.as + (sg.bs - sg.as) * t;
      best.tx = sg.dx; best.tz = sg.dz;
    }
  }
  return best;
}

export function streamInfo(x, z) {
  const st = { dist: 999, y: 0, s: 0, x: 0, z: 0, tx: 0, tz: 1 };
  if (x < streamLookup.minX - 24 || x > streamLookup.maxX + 24 || z < streamLookup.minZ - 24 || z > streamLookup.maxZ + 24) return st;
  return projectOnPath(streamLookup, x, z, st);
}

export function stairInfo(x, z) {
  const st = { dist: 999, y: 0, s: 0, x: 0, z: 0, tx: 0, tz: 1 };
  if (x < stairLookup.minX - 24 || x > stairLookup.maxX + 24 || z < stairLookup.minZ - 24 || z > stairLookup.maxZ + 24) return st;
  return projectOnPath(stairLookup, x, z, st);
}

// ---------------------------------------------------------------------------
// Height field
// ---------------------------------------------------------------------------
function smax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

function baseHeight(x, z) {
  return ISLAND.topBase
    + 8.5 * fbm2(x * 0.004 + 3.1, z * 0.004 - 1.4, 3, 11)
    + 11.0 * fbm2(x * 0.0105 + 17.3, z * 0.0105 + 5.2, 3, 23);
}

const _peakTmp = { h: 0 };

function peaksHeight(x, z) {
  const base = baseHeight(x, z);
  let h = base;
  for (let i = 0; i < PEAKS.length; i++) {
    const p = PEAKS[i];
    const dx = x - p.x, dz = z - p.z;
    const rMax = p.r * 1.22;
    if (Math.abs(dx) > rMax || Math.abs(dz) > rMax) continue;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const ang = Math.atan2(dz, dx);
    const warp = 1
      + 0.105 * Math.sin(3 * ang + p.seed * 1.7)
      + 0.055 * Math.sin(6 * ang + p.seed * 2.9)
      + 0.075 * noise2(Math.cos(ang) * 2.1 + p.seed, Math.sin(ang) * 2.1 - p.seed, 71);
    const q = dist / (p.r * warp);
    if (q >= 1) continue;
    let shape = 1 - smoothstep(p.topStart ?? 0.38, 1.0, q);
    shape = Math.pow(shape, 1.12) * (1.05 - 0.08 * q);
    const cand = base + p.h * shape;
    h = smax(h, cand, 13);
  }
  // Ridged rock detail — grows with elevation above the plateau.
  const rise = Math.max(0, h - base);
  const big = smoothstep(20, 270, rise);
  if (big > 0) {
    const r1 = ridge2(x * 0.0155 + 3.1, z * 0.0155 - 8.3, 3, 41) - 0.44;
    const r2 = ridge2(x * 0.034 - 5.7, z * 0.034 + 2.2, 3, 57) - 0.43;
    const r3 = ridge2(x * 0.07 + 1.3, z * 0.07 - 4.4, 2, 67) - 0.45;
    h += (6 + 70 * big) * r1 + (2 + 26 * big) * r2 + (1 + 9 * big) * r3;
    h += 6.5 * fbm2(x * 0.028, z * 0.028, 2, 51) * smoothstep(8, 70, rise);
  }
  _peakTmp.h = h;
  return h;
}

// Normalised distance from the lake centre: < 1 inside the carved basin.
export function lakeDistance(x, z) {
  const dx = (x - LAKE.x) / LAKE.basinRx;
  const dz = (z - LAKE.z) / LAKE.basinRz;
  const ang = Math.atan2(dz, dx);
  const wob = 1 + 0.055 * Math.sin(3 * ang + 1.3) + 0.03 * Math.sin(5 * ang - 0.4) + 0.018 * Math.sin(8 * ang + 2.1);
  return Math.sqrt(dx * dx + dz * dz) / wob;
}

export function padInfo(x, z) {
  let best = { w: 0, id: '', d: 99 };
  for (let i = 0; i < PADS.length; i++) {
    const p = PADS[i];
    const dx = (x - p.x) / p.rx, dz = (z - p.z) / p.rz;
    let d = Math.sqrt(dx * dx + dz * dz);
    const flat = p.flat ?? 0.84, fall = p.fall ?? 1.1;
    if (d < fall + 0.08) {
      const ang = Math.atan2(dz, dx);
      d *= 1 + 0.028 * Math.sin(3 * ang + p.x * 0.001) + 0.018 * Math.sin(5 * ang + p.z * 0.001);
      const w = 1 - smoothstep(flat, fall, d);
      if (w > best.w) best = { w, id: p.id, d, pad: p };
    }
  }
  return best;
}

export function terrainHeight(x, z) {
  let h = peaksHeight(x, z);

  // 1. Lake basin
  const ld = lakeDistance(x, z);
  if (ld < 1.18) {
    const bed = 31.5 + 2.2 * noise2(x * 0.045, z * 0.045, 8) + 4.5 * smoothstep(0.35, 0.8, ld);
    const w = 1 - smoothstep(0.76, 1.13, ld);
    h = lerp(h, bed, w);
  }

  // 2. Stream channel
  const si = streamInfo(x, z);
  if (si.dist < 16) {
    const w = 3.1 + 2.0 * si.s;
    const target = si.y - 2.0;
    const blend = 1 - smoothstep(w, w + 7.5, si.dist);
    h = lerp(h, target, blend);
  }

  // 3. Flattened shelves for architecture
  const pi = padInfo(x, z);
  if (pi.w > 0) h = lerp(h, pi.pad.y, pi.w);

  // 4. Stair corridor
  const ti = stairInfo(x, z);
  if (ti.dist < 15.5) {
    const blend = 1 - smoothstep(5.2, 15.0, ti.dist);
    h = lerp(h, ti.y - 1.6, blend);
  }

  return h;
}

export function naturalHeight(x, z) { return peaksHeight(x, z); }

export function terrainGradient(x, z, e = 2.2) {
  const hx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const hz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return { hx, hz, g: Math.sqrt(hx * hx + hz * hz) };
}

export function islandFactor(x, z) {
  const dx = (x - ISLAND.cx) / ISLAND.rx;
  const dz = (z - ISLAND.cz) / ISLAND.rz;
  const theta = Math.atan2(dz, dx);
  const b = islandBoundary(theta);
  return Math.sqrt(dx * dx + dz * dz) / b;
}

// True if (x,z) is clear of trees / props (paths, lake, pads, fields).
export function isClearGround(x, z, opts = {}) {
  const {
    padClear = 0.92, lakeClear = 1.13, streamClear = 10.5, stairClear = 9.0, margin = 0
  } = opts;
  if (Math.abs(x) > 700 || Math.abs(z) > 520) return false;
  if (islandFactor(x, z) > 0.972) return false;
  if (lakeDistance(x, z) < lakeClear) return false;
  if (padInfo(x, z).w > 0.02) return false;
  if (streamInfo(x, z).dist < streamClear + margin) return false;
  if (stairInfo(x, z).dist < stairClear + margin) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Mineral palette — 青绿山水 inspired (azurite, malachite, ochre, moss)
// ---------------------------------------------------------------------------
const PAL = {
  deep: new THREE.Color('#184c5f'), azurite: new THREE.Color('#2f87a4'),
  malachite: new THREE.Color('#29a17f'), emerald: new THREE.Color('#1f8867'),
  mossA: new THREE.Color('#3d8f59'), mossB: new THREE.Color('#7fb85f'),
  mossGold: new THREE.Color('#b6b35e'), ochre: new THREE.Color('#cf9d55'),
  cream: new THREE.Color('#f0d391'), pale: new THREE.Color('#a9d0c4'),
  ink: new THREE.Color('#0a2a36'),
  underDeep: new THREE.Color('#08132a'), underSlate: new THREE.Color('#182f4b'),
  underBlue: new THREE.Color('#174459'), underOchre: new THREE.Color('#5e5260'),
  underVein: new THREE.Color('#2c8b8f'),
  sand: new THREE.Color('#c2ae86'), pathGravel: new THREE.Color('#988b73')
};
const _cA = new THREE.Color(), _cB = new THREE.Color(), _cOut = new THREE.Color();

export function terrainColor(x, z, y, g, target = _cOut) {
  const n1 = 0.5 + 0.5 * fbm2(x * 0.0065 + 13.2, z * 0.0065 - 4.1, 3, 17);
  const n2 = 0.5 + 0.5 * fbm2(x * 0.021 - 2.0, z * 0.021 + 8.0, 3, 29);
  const n3 = 0.5 + 0.5 * noise2(x * 0.055 + 3.1, y * 0.045 + z * 0.02, 37);
  const steep = clamp(g * 0.68, 0, 1);
  const flat = 1 - smoothstep(0.22, 0.72, g);
  const high = smoothstep(280, 660, y);
  const low = 1 - smoothstep(58, 130, y);
  const warp = fbm2(x * 0.012 + 5.1, z * 0.012 - 2.3, 2, 71) * 2.8;
  const band = 0.5 + 0.5 * Math.sin(y * 0.062 + warp + x * 0.0022);
  const bandSharp = smoothstep(0.6, 0.76, band);

  // 1) Azurite ↔ malachite rock; vertical mineral bands shift the hue
  const hueShift = 0.5 + 0.5 * Math.sin(y * 0.042 + warp * 1.4 + n1 * 3.2);
  target.copy(PAL.azurite).lerp(PAL.malachite, smoothstep(0.24, 0.78, hueShift * 0.55 + n2 * 0.45));
  target.lerp(PAL.deep, 0.3 * (1 - n1) + 0.1 * steep);
  // mineral zones: ochre cliff feet, a vivid azurite belt, then emerald heights
  const foot = (1 - smoothstep(66, 168, y)) * (0.22 + 0.48 * steep);
  _cA.copy(PAL.ochre).lerp(PAL.cream, 0.2 + 0.35 * n2);
  target.lerp(_cA, foot * 0.46);
  const belt = smoothstep(140, 260, y) * (1 - smoothstep(430, 640, y));
  target.lerp(PAL.azurite, belt * 0.22 * (0.5 + 0.5 * n1));
  // 2) warm ochre / gold strata
  _cA.copy(PAL.ochre).lerp(PAL.cream, smoothstep(0.45, 0.9, n2));
  target.lerp(_cA, bandSharp * (0.07 + 0.11 * steep));
  // 3) hanging gardens & mossy ledges on cliffs
  const vegNoise = 0.5 + 0.5 * fbm2(x * 0.036 + 8.3, z * 0.036 - y * 0.003, 3, 91);
  const cliffVeg = smoothstep(0.5, 0.74, vegNoise + (n3 - 0.5) * 0.18) * (0.6 + 0.25 * n2);
  _cB.copy(PAL.mossA).lerp(PAL.mossB, smoothstep(0.2, 0.8, n2)).lerp(PAL.mossGold, smoothstep(0.55, 0.95, n1) * 0.28);
  const ground = clamp(flat * 0.96 + cliffVeg * (1 - flat) * (1 - 0.35 * high), 0, 1);
  target.lerp(_cB, ground);
  target.lerp(PAL.mossGold, flat * smoothstep(0.55, 0.9, n1) * 0.24);
  // 4) high peaks: pale azurite-green with a dusting of warm gold
  _cA.copy(PAL.pale).lerp(PAL.cream, 0.18 + 0.25 * band);
  target.lerp(_cA, high * (0.17 + 0.25 * (1 - ground)) * (0.62 + 0.38 * band));
  // 5) fracture shadows & thin mineral contour lines
  const crev = smoothstep(0.44, 0.82, ridge2(x * 0.03 + 2.2, y * 0.022 + z * 0.012, 2, 61));
  target.lerp(PAL.ink, (1 - crev) * (0.1 + 0.2 * steep));
  const line = Math.pow(0.5 + 0.5 * Math.sin(y * 0.135 + warp * 1.6), 12);
  target.lerp(PAL.ink, line * 0.2 * steep);
  // 6) lush lowlands
  target.lerp(PAL.emerald, low * ground * 0.2);

  // warm gravel near the cloud stair
  const ti = stairInfo(x, z);
  if (ti.dist < 8) target.lerp(PAL.pathGravel, 0.34 * (1 - ti.dist / 8));
  return target;
}

export function undersideColor(x, y, z, target = _cOut) {
  const n1 = 0.5 + 0.5 * fbm2(x * 0.008 + 2.7, z * 0.008 - 9.1, 3, 77);
  const n2 = 0.5 + 0.5 * fbm2(x * 0.024 - 3.3, y * 0.02 + 4.4, 2, 88);
  target.copy(PAL.underDeep).lerp(PAL.underSlate, smoothstep(0.15, 0.85, n1));
  const band = 0.5 + 0.5 * Math.sin(y * 0.048 + n1 * 5.0 + x * 0.008);
  target.lerp(PAL.underOchre, smoothstep(0.66, 0.86, band) * 0.2);
  target.lerp(PAL.underBlue, smoothstep(0.35, 0.9, n2) * 0.42);
  const vein = smoothstep(0.62, 0.84, 0.5 + 0.5 * Math.sin(x * 0.02 + y * 0.032 + n2 * 3.0));
  target.lerp(PAL.underVein, vein * 0.24 * (1 - smoothstep(-120, -330, y)));
  target.lerp(PAL.underDeep, smoothstep(-80, -380, y) * 0.5);
  return target;
}

// ---------------------------------------------------------------------------
// Underside shape helper — returns a point on the hanging rock root.
// ---------------------------------------------------------------------------
function undersidePoint(theta, v, edgeRadius, edgeY, cfg) {
  const b = edgeRadius;
  const tipX = cfg.tipX ?? 0, tipZ = cfg.tipZ ?? 0;
  const seed = cfg.seed ?? 3.1;
  const rough = smoothstep(0, 0.09, v);
  const lobe = 1 + rough * (
    0.12 * Math.sin(5 * theta + seed + v * 2.6) +
    0.075 * Math.sin(9 * theta - v * 4.2 + seed * 1.3) +
    0.11 * fbm2(Math.cos(theta) * 2.1 + seed, Math.sin(theta) * 2.1 + v * 3.1, 2, 91)
  );
  const taper = Math.pow(Math.max(0, 1 - v), 0.6);
  const depth = (edgeY - cfg.bottomY);
  // steep cliff skirt, then teardrop taper
  const drop = depth * (0.2 * smoothstep(0, 0.1, v) + 0.8 * Math.pow(v, 1.12));
  const px = cfg.cx + Math.cos(theta) * b * taper * lobe;
  const pz = cfg.cz + Math.sin(theta) * b * taper * lobe;
  const cX = cfg.cx + tipX, cZ = cfg.cz + tipZ;
  const pull = smoothstep(0.55, 1.0, v);
  return {
    x: lerp(px, cX, pull * 0.9) + (cfg.cx + Math.cos(theta) * b * taper - cX) * 0.0,
    y: edgeY - drop + rough * (
      14 * Math.sin(4 * theta + v * 9 + seed) * Math.sin(Math.PI * Math.min(1, v * 1.6)) +
      26 * (fbm2(Math.cos(theta) * 3.2 + 4, Math.sin(theta) * 3.2 + v * 5.3, 2, seed * 7) - 0.1) * Math.sin(Math.PI * v)
    ),
    z: lerp(pz, cZ, pull * 0.9)
  };
}

function buildUnderside(opts) {
  const { thetaSegs, vRings, edgeAt, cfg } = opts;
  const verts = [], cols = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= vRings; i++) {
    const v = i / vRings;
    for (let j = 0; j <= thetaSegs; j++) {
      const theta = (j / thetaSegs) * Math.PI * 2;
      const edge = edgeAt(theta);
      const p = undersidePoint(theta, v, edge.radius, edge.y, cfg);
      verts.push(p.x, p.y, p.z);
      undersideColor(p.x, p.y, p.z, c);
      // Darken the raw rim just below the lip for definition
      if (v < 0.07) c.multiplyScalar(0.86 + 0.14 * v / 0.07);
      cols.push(c.r, c.g, c.b);
    }
  }
  const row = thetaSegs + 1;
  for (let i = 0; i < vRings; i++) {
    for (let j = 0; j < thetaSegs; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      // outward-facing (below / outside)
      idx.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const rockMaterialOptions = { vertexColors: true, roughness: 0.94, metalness: 0.0 };

// Terrain material with procedural rock strata, fissures and mottling injected into
// MeshStandardMaterial, so cliffs stay crisp even in close-up views.
function makeTerrainDetailMaterial(extra = {}) {
  const mat = new THREE.MeshStandardMaterial({ ...rockMaterialOptions, ...extra });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrPos;\nvarying vec3 vTerrNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTerrNrm = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTerrPos;
        varying vec3 vTerrNrm;
        float terrHash(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float terrNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(terrHash(i), terrHash(i + vec2(1.0, 0.0)), f.x), mix(terrHash(i + vec2(0.0, 1.0)), terrHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float terrFbm(vec2 p) {
          float a = 0.5, s = 0.0, n = 0.0;
          for (int i = 0; i < 4; i++) { s += a * terrNoise(p); n += a; p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
          return s / n;
        }
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float steep = 1.0 - smoothstep(0.3, 0.8, abs(vTerrNrm.y));
          float yW = vTerrPos.y;
          float warpA = terrFbm(vTerrPos.xz * 0.026 + 3.7) * 5.2;
          // broken, uneven mineral strata (not continuous stripes)
          float s1 = 0.5 + 0.5 * sin(yW * 0.27 + warpA + terrFbm(vec2(yW * 0.06, vTerrPos.x * 0.028)) * 2.8);
          float broken = terrFbm(vTerrPos.xz * 0.035 + vec2(yW * 0.02));
          float band = smoothstep(0.58, 0.84, s1) * (0.35 + 0.65 * smoothstep(0.35, 0.68, broken));
          float fine = terrFbm(vTerrPos.xz * 0.19 + vec2(yW * 0.33));
          vec3 warm = diffuseColor.rgb * vec3(1.36, 1.17, 0.8) + vec3(0.03, 0.022, 0.006);
          diffuseColor.rgb = mix(diffuseColor.rgb, warm, band * steep * (0.1 + 0.18 * fine));
          // patchy dark gullies, broken by noise
          float rid = 1.0 - abs(2.0 * terrFbm(vTerrPos.xz * 0.05 + vec2(yW * 0.02, 0.0) + warpA * 0.05) - 1.0);
          float crack = smoothstep(0.8, 0.95, rid) * steep * smoothstep(0.42, 0.7, terrFbm(vTerrPos.xz * 0.045 + 5.1));
          diffuseColor.rgb *= 1.0 - crack * 0.22;
          // gentle mottling / lichen
          float grain = terrFbm(vTerrPos.xz * 0.17 + yW * 0.13);
          diffuseColor.rgb *= 0.9 + 0.2 * grain;
          // warm dusting on sunlit ledges
          vec3 golden = diffuseColor.rgb * vec3(1.28, 1.16, 0.86) + vec3(0.028, 0.022, 0.006);
          diffuseColor.rgb = mix(diffuseColor.rgb, golden, band * (1.0 - steep * 0.6) * 0.35);
        }
      `);
  };
  mat.customProgramCacheKey = () => 'taixu-terrain-detail-v1';
  return mat;
}

// ---------------------------------------------------------------------------
// Main floating island
// ---------------------------------------------------------------------------
export function createMainIsland() {
  const group = new THREE.Group();
  group.name = 'main-island';
  const RINGS = 164, SECTORS = 312;
  const { cx, cz, rx, rz } = ISLAND;

  // --- top surface
  const verts = [], cols = [], idx = [];
  const c = new THREE.Color();
  // centre vertex
  {
    const h = terrainHeight(cx, cz);
    const gr = terrainGradient(cx, cz);
    verts.push(cx, h, cz);
    terrainColor(cx, cz, h, gr.g, c);
    cols.push(c.r, c.g, c.b);
  }
  for (let i = 1; i <= RINGS; i++) {
    const s = i / RINGS;
    for (let j = 0; j < SECTORS; j++) {
      const theta = (j / SECTORS) * Math.PI * 2;
      const b = islandBoundary(theta);
      const x = cx + Math.cos(theta) * rx * b * s;
      const z = cz + Math.sin(theta) * rz * b * s;
      const y = terrainHeight(x, z);
      const gr = terrainGradient(x, z);
      verts.push(x, y, z);
      terrainColor(x, z, y, gr.g, c);
      cols.push(c.r, c.g, c.b);
    }
  }
  // centre fan (CCW seen from above)
  for (let j = 0; j < SECTORS; j++) {
    const a = 1 + j, b = 1 + ((j + 1) % SECTORS);
    idx.push(0, b, a);
  }
  // rings: inner_j, inner_j+1, outer_j → upward normals
  for (let i = 1; i < RINGS; i++) {
    const r0 = 1 + (i - 1) * SECTORS;
    const r1 = 1 + i * SECTORS;
    for (let j = 0; j < SECTORS; j++) {
      const j2 = (j + 1) % SECTORS;
      const a = r0 + j, b = r0 + j2, d = r1 + j, e = r1 + j2;
      idx.push(a, b, d, b, e, d);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  topGeo.setIndex(idx);
  topGeo.computeVertexNormals();
  const mat = makeTerrainDetailMaterial();
  const top = new THREE.Mesh(topGeo, mat);
  top.castShadow = true; top.receiveShadow = true;
  top.name = 'island-top';
  group.add(top);

  // --- underside: a shorter, craggier inverted mountain root so the cloud sea stays visible
  const edgeCache = new Map();
  const edgeAt = (theta) => {
    const key = Math.round(theta * 10000);
    if (edgeCache.has(key)) return edgeCache.get(key);
    const b = islandBoundary(theta);
    const x = cx + Math.cos(theta) * rx * b;
    const z = cz + Math.sin(theta) * rz * b;
    const val = { x, z, y: terrainHeight(x, z) - 0.4, radius: rx, b, theta };
    edgeCache.set(key, val);
    return val;
  };
  const cfgU = { cx, cz, bottomY: -238, seed: 6.4, tipX: 26, tipZ: -20 };
  const underSample = (theta, v) => {
    const edge = edgeAt(theta);
    const rough = smoothstep(0, 0.09, v);
    const env = Math.sin(Math.PI * Math.min(1, v * 1.25));
    const lobe = 1 + rough * (
      0.15 * Math.sin(5 * theta + 6.4 + v * 2.2) +
      0.085 * Math.sin(9 * theta - v * 3.6 + 8.3) +
      0.14 * fbm2(Math.cos(theta) * 2.2 + 6.4, Math.sin(theta) * 2.2 + v * 2.6, 2, 91)
    );
    const taper = Math.pow(Math.max(0, 1 - v), 1.0);
    const pull = smoothstep(0.24, 1.0, v);
    const radius = edge.b * taper * lobe;
    const px = cx + Math.cos(theta) * rx * radius;
    const pz = cz + Math.sin(theta) * rz * radius;
    const tx = cx + cfgU.tipX, tz = cz + cfgU.tipZ;
    let x = lerp(px, tx, pull * 0.93);
    let z = lerp(pz, tz, pull * 0.93);
    const depth = edge.y - cfgU.bottomY;
    const drop = depth * (0.17 * smoothstep(0, 0.1, v) + 0.83 * Math.pow(v, 1.05));
    let y = edge.y - drop;
    y += rough * env * (
      11 * Math.sin(4 * theta + v * 8 + 1.1) +
      26 * (fbm2(Math.cos(theta) * 3.4 + 4.4, Math.sin(theta) * 3.4 + v * 4.6, 2, 44) - 0.06)
    );
    const flute = 1 + 0.085 * Math.sin(11 * theta + v * 2.0) * env + 0.055 * Math.sin(17 * theta - v * 3.2) * env;
    x = cx + (x - cx) * flute;
    z = cz + (z - cz) * flute;
    // never let the root poke through valleys of the top surface
    if (v > 0.008) {
      const topH = terrainHeight(x, z);
      const limit = lerp(edge.y, topH - 5, smoothstep(0.0, 0.07, v));
      if (y > limit) y = limit;
    }
    return { x, y, z, edge };
  };
  const underVerts = [], underCols = [], underIdx = [];
  const U_SECT = 200, U_V = 30;
  for (let i = 0; i <= U_V; i++) {
    const v = i / U_V;
    for (let j = 0; j <= U_SECT; j++) {
      const theta = (j / U_SECT) * Math.PI * 2;
      const p = underSample(theta, v);
      underVerts.push(p.x, p.y, p.z);
      undersideColor(p.x, p.y, p.z, c);
      if (v < 0.06) c.multiplyScalar(0.84 + 0.16 * (v / 0.06));
      underCols.push(c.r, c.g, c.b);
    }
  }
  const urow = U_SECT + 1;
  for (let i = 0; i < U_V; i++) {
    for (let j = 0; j < U_SECT; j++) {
      const a = i * urow + j, b = a + 1, d = (i + 1) * urow + j, e = d + 1;
      underIdx.push(a, b, d, b, e, d);
    }
  }
  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(underVerts, 3));
  underGeo.setAttribute('color', new THREE.Float32BufferAttribute(underCols, 3));
  underGeo.setIndex(underIdx);
  underGeo.computeVertexNormals();
  const under = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ ...rockMaterialOptions, roughness: 0.97 }));
  under.castShadow = false; under.receiveShadow = false;
  under.name = 'island-underside';
  group.add(under);

  // --- hanging stone spires under the island root
  const spireMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  const spikes = [
    { theta: 1.18, v: 0.42, radius: 30, length: 96, seed: 2 },
    { theta: 1.5, v: 0.38, radius: 22, length: 76, seed: 5 },
    { theta: 1.95, v: 0.46, radius: 28, length: 86, seed: 8 },
    { theta: 2.5, v: 0.42, radius: 22, length: 68, seed: 11 },
    { theta: 0.62, v: 0.4, radius: 28, length: 98, seed: 14 },
    { theta: 0.3, v: 0.44, radius: 21, length: 74, seed: 17 },
    { theta: 5.45, v: 0.42, radius: 25, length: 88, seed: 20 },
    { theta: 4.9, v: 0.38, radius: 20, length: 66, seed: 23 },
    { theta: 3.15, v: 0.5, radius: 32, length: 92, seed: 26 }
  ];
  for (const sp of spikes) {
    const p = underSample(sp.theta, sp.v);
    const geo = makeSpireGeometry(sp.radius, sp.length, sp.seed);
    const mesh = new THREE.Mesh(geo, spireMat);
    mesh.position.set(p.x, p.y + 8, p.z);
    group.add(mesh);
  }

  return group;
}

function makeSpireGeometry(radius, length, seed) {
  const sides = 9, rings = 7;
  const verts = [], cols = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = radius * Math.pow(1 - t, 0.82) * (1 + 0.18 * Math.sin(sides * 0.7 + seed));
    const y = -length * t;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const n = 1 + 0.22 * Math.sin(3 * a + seed) + 0.12 * Math.sin(5 * a - seed * 2.1);
      const x = Math.cos(a) * r * n, z = Math.sin(a) * r * n;
      verts.push(x, y + 8 * Math.sin(t * 5 + seed) * t, z);
      undersideColor(x + seed * 10, y - 140, z - seed * 4, c);
      c.lerp(new THREE.Color('#5d7d86'), 0.18 * (1 - t));
      cols.push(c.r, c.g, c.b);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Satellite islets & distant floating ranges
// ---------------------------------------------------------------------------
export function isletTopHeight(cfg, x, z) {
  const dx = (x - cfg.cx) / cfg.rx, dz = (z - cfg.cz) / cfg.rz;
  const theta = Math.atan2(dz, dx);
  const b = isletBoundary(cfg, theta);
  const rr = clamp(Math.sqrt(dx * dx + dz * dz) / b, 0, 1);
  const inner = 1 - rr;
  let h = cfg.topY - 9 + 11.5 * smoothstep(0, 0.42, inner);
  h += 3.2 * (0.5 + 0.5 * fbm2(x * 0.022 + cfg.seed, z * 0.022 - cfg.seed, 2, 37)) * smoothstep(0.12, 0.55, inner);
  if (cfg.peaks) {
    for (const p of cfg.peaks) {
      const ddx = x - (cfg.cx + p.x), ddz = z - (cfg.cz + p.z);
      const q = Math.sqrt(ddx * ddx + ddz * ddz) / p.r;
      if (q < 1) h = smax(h, cfg.topY + p.h * (1 - smoothstep(p.topStart ?? 0.3, 1, q)), 11);
    }
  }
  return h;
}

export function isletEdgeInfo(cfg, theta) {
  const b = isletBoundary(cfg, theta);
  const x = cfg.cx + Math.cos(theta) * cfg.rx * b;
  const z = cfg.cz + Math.sin(theta) * cfg.rz * b;
  return { x, z, y: isletTopHeight(cfg, x, z) - 0.3, b };
}

export function createIslet(cfg, options = {}) {
  const { rings = 30, sectors = 96, vRings = 18, colors = true } = options;
  const group = new THREE.Group();
  group.name = 'islet-' + cfg.id;

  // top
  const verts = [], cols = [], idx = [];
  const c = new THREE.Color();
  {
    const h = isletTopHeight(cfg, cfg.cx, cfg.cz);
    verts.push(cfg.cx, h, cfg.cz);
    terrainColor(cfg.cx, cfg.cz, h, 0.05, c);
    cols.push(c.r, c.g, c.b);
  }
  for (let i = 1; i <= rings; i++) {
    const s = i / rings;
    for (let j = 0; j < sectors; j++) {
      const theta = (j / sectors) * Math.PI * 2;
      const b = isletBoundary(cfg, theta);
      const x = cfg.cx + Math.cos(theta) * cfg.rx * b * s;
      const z = cfg.cz + Math.sin(theta) * cfg.rz * b * s;
      const h = isletTopHeight(cfg, x, z);
      const e = 1.6;
      const hx = (isletTopHeight(cfg, x + e, z) - isletTopHeight(cfg, x - e, z)) / (2 * e);
      const hz = (isletTopHeight(cfg, x, z + e) - isletTopHeight(cfg, x, z - e)) / (2 * e);
      const g = Math.sqrt(hx * hx + hz * hz);
      verts.push(x, h, z);
      terrainColor(x, z, h, g, c);
      if (cfg.peaks) c.lerp(new THREE.Color('#aebfae'), 0.18);
      cols.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < sectors; j++) idx.push(0, 1 + ((j + 1) % sectors), 1 + j);
  for (let i = 1; i < rings; i++) {
    const r0 = 1 + (i - 1) * sectors, r1 = 1 + i * sectors;
    for (let j = 0; j < sectors; j++) {
      const j2 = (j + 1) % sectors;
      const a = r0 + j, b = r0 + j2, d = r1 + j, e = r1 + j2;
      idx.push(a, b, d, b, e, d);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  topGeo.setIndex(idx);
  topGeo.computeVertexNormals();
  const mat = makeTerrainDetailMaterial({ roughness: 0.95 });
  const top = new THREE.Mesh(topGeo, mat);
  top.castShadow = true; top.receiveShadow = true;
  group.add(top);

  // underside directly
  const edgeCache = new Map();
  const edgeAt = (theta) => {
    const key = Math.round(theta * 20000);
    if (!edgeCache.has(key)) {
      const e = isletEdgeInfo(cfg, theta);
      edgeAt._list.push(e);
      edgeCache.set(key, e);
    }
    return edgeCache.get(key);
  };
  edgeAt._list = [];
  const underCfg = { cx: cfg.cx, cz: cfg.cz, bottomY: cfg.topY - cfg.depth, seed: cfg.seed + 2.2, tipX: (cfg.tipX ?? 0), tipZ: (cfg.tipZ ?? 0) };
  const uVerts = [], uCols = [], uIdx = [];
  for (let i = 0; i <= vRings; i++) {
    const v = i / vRings;
    for (let j = 0; j <= sectors; j++) {
      const theta = (j / sectors) * Math.PI * 2;
      const key = Math.round(theta * 20000);
      let edge = edgeCache.get(key);
      if (!edge) { edge = isletEdgeInfo(cfg, theta); edgeCache.set(key, edge); }
      const rough = smoothstep(0, 0.09, v);
      const lobe = 1 + rough * (
        0.13 * Math.sin(5 * theta + underCfg.seed + v * 2.6) +
        0.08 * Math.sin(9 * theta - v * 4.2 + underCfg.seed * 1.3) +
        0.11 * fbm2(Math.cos(theta) * 2.1 + underCfg.seed, Math.sin(theta) * 2.1 + v * 3.1, 2, 91)
      );
      const taper = Math.pow(Math.max(0, 1 - v), 0.6);
      const pull = smoothstep(0.52, 1.0, v);
      const ex = cfg.cx + Math.cos(theta) * cfg.rx * edge.b;
      const ez = cfg.cz + Math.sin(theta) * cfg.rz * edge.b;
      const px = cfg.cx + Math.cos(theta) * cfg.rx * edge.b * taper * lobe;
      const pz = cfg.cz + Math.sin(theta) * cfg.rz * edge.b * taper * lobe;
      const x = lerp(px, cfg.cx + underCfg.tipX, pull * 0.9);
      const z = lerp(pz, cfg.cz + underCfg.tipZ, pull * 0.9);
      const drop = (edge.y - underCfg.bottomY) * (0.22 * smoothstep(0, 0.11, v) + 0.78 * Math.pow(v, 1.12));
      let y = edge.y - drop;
      y += rough * 16 * (fbm2(Math.cos(theta) * 3.2 + 4, Math.sin(theta) * 3.2 + v * 5.3, 2, underCfg.seed * 7) - 0.1) * Math.sin(Math.PI * v);
      uVerts.push(x, y, z);
      undersideColor(x, y, z, c);
      if (v < 0.06) c.multiplyScalar(0.84 + 0.16 * (v / 0.06));
      uCols.push(c.r, c.g, c.b);
    }
  }
  const row = sectors + 1;
  for (let i = 0; i < vRings; i++) {
    for (let j = 0; j < sectors; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      uIdx.push(a, b, d, b, e, d);
    }
  }
  const uGeo = new THREE.BufferGeometry();
  uGeo.setAttribute('position', new THREE.Float32BufferAttribute(uVerts, 3));
  uGeo.setAttribute('color', new THREE.Float32BufferAttribute(uCols, 3));
  uGeo.setIndex(uIdx);
  uGeo.computeVertexNormals();
  const under = new THREE.Mesh(uGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 }));
  under.castShadow = true;
  group.add(under);
  group.userData.cfg = cfg;
  return group;
}

export function createDistantIslands() {
  const group = new THREE.Group();
  group.name = 'distant-islands';
  for (const cfg of DISTANT_ISLANDS) {
    const isl = createIslet({ ...cfg, id: 'far' + cfg.seed, tipX: 18, tipZ: -12 }, { rings: 18, sectors: 56, vRings: 10 });
    isl.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    group.add(isl);
  }
  return group;
}

export { STREAM_END };
