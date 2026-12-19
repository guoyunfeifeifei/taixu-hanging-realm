import * as THREE from 'three';
import { LAKE, STREAM_PATH, ISLETS, STREAM_END, ZIGZAG, PAVILION } from './layout.js';
import { isletEdgeInfo, lakeDistance } from './terrain.js';
import { MATS, glowTex } from './materials.js';
import { mulberry32, clamp, lerp } from './noise.js';

const GLSL_NOISE = /* glsl */`
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm3(vec2 p) {
    float a = 0.5, s = 0.0, n = 0.0;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 3; i++) {
      s += a * vnoise(p);
      n += a;
      p = m * p + vec2(7.7, 1.3);
      a *= 0.5;
    }
    return s / n;
  }
`;

// ---------------------------------------------------------------------------
// Lake
// ---------------------------------------------------------------------------
function createLake() {
  const geo = new THREE.CircleGeometry(1, 128);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#1c5268') },
    uShallow: { value: new THREE.Color('#3f9b92') },
    uSkyHorizon: { value: new THREE.Color('#ffd1a1') },
    uSkyTop: { value: new THREE.Color('#153662') },
    uSunDir: { value: new THREE.Vector3(0.54, 0.115, -0.83).normalize() },
    uSunColor: { value: new THREE.Color('#ffb067') },
    uSpec: { value: new THREE.Color('#fff1d4') },
    uFogColor: { value: new THREE.Color('#d6b6ac') },
    uFogDensity: { value: 0.00037 },
    uCenter: { value: new THREE.Vector2(LAKE.x, LAKE.z) },
    uRadii: { value: new THREE.Vector2(LAKE.rx, LAKE.rz) },
    uMoon: { value: 0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime, uFogDensity, uMoon;
      uniform vec3 uDeep, uShallow, uSkyHorizon, uSkyTop, uSunDir, uSunColor, uSpec, uFogColor;
      uniform vec2 uCenter, uRadii;
      varying vec3 vWorld;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        float w1 = fbm3(p * 0.03 + 2.1);
        float w2 = fbm3(p * 0.036 + 7.3);
        float ph1 = dot(p, vec2(0.065, 0.03)) + t * 0.5 + w1 * 2.6;
        float ph2 = dot(p, vec2(-0.035, 0.08)) - t * 0.42 + w2 * 2.4;
        vec2 rip = vec2(0.065, 0.03) * cos(ph1) * 0.62 + vec2(-0.035, 0.08) * cos(ph2) * 0.68;
        float n0 = fbm3(p * 0.11 + vec2(t * 0.045, -t * 0.03));
        float nx = fbm3((p + vec2(1.1, 0.0)) * 0.11 + vec2(t * 0.045, -t * 0.03));
        float nz = fbm3((p + vec2(0.0, 1.1)) * 0.11 + vec2(t * 0.045, -t * 0.03));
        rip += vec2(n0 - nx, n0 - nz) * 0.95;
        vec3 n = normalize(vec3(rip.x * 0.42, 1.0, rip.y * 0.42));

        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(n, V), 0.0);
        float fres = mix(0.09, 0.78, pow(1.0 - ndv, 2.8));

        vec3 R = reflect(-V, n);
        float ry = clamp(R.y * 1.4 + 0.08, 0.0, 1.0);
        vec3 skyRef = mix(uSkyHorizon, uSkyTop, smoothstep(0.02, 0.55, ry));
        skyRef = mix(skyRef, uSkyTop * 1.3 + uSkyHorizon * 0.2, 0.22 * smoothstep(0.22, 0.9, ry));
        vec3 sdir = normalize(uSunDir);
        float sd = max(dot(R, sdir), 0.0);
        skyRef += uSunColor * pow(sd, 4.0) * 0.45 * (0.45 + 0.55 * uMoon);

        vec2 rel = (p - uCenter) / uRadii;
        float shore = length(rel);
        vec3 body = mix(uDeep, uShallow, smoothstep(0.3, 1.04, shore));
        body *= 0.9 + 0.22 * (n0 - 0.5) + 0.04 * sin(ph1);
        float north = smoothstep(0.15, -0.72, rel.y);
        body = mix(body, body * 0.35 + vec3(0.02, 0.1, 0.1), north * smoothstep(0.3, 0.92, shore) * 0.58);

        vec3 col = mix(body, skyRef, fres);
        col = mix(col, vec3(0.05, 0.13, 0.11) * (0.7 + 0.5 * w1), north * smoothstep(0.55, 0.98, shore) * 0.24);

        float glint = pow(sd, 140.0);
        col += uSpec * glint * (1.5 + 2.0 * uMoon);
        float shim = smoothstep(0.6, 0.86, fbm3(vec2(p.x * 0.12 + t * 0.18, p.y * 0.34 - t * 0.08)));
        col += uSpec * shim * pow(sd, 16.0) * 0.36;
        float sp = smoothstep(0.82, 0.95, fbm3(p * 0.5 + vec2(t * 0.35, -t * 0.22)));
        col += uSpec * sp * pow(sd, 26.0) * 0.3;

        float dist = length(vWorld - cameraPosition);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0) * 0.58);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(LAKE.x, LAKE.waterY, LAKE.z);
  mesh.scale.set(LAKE.rx, 1, LAKE.rz);
  mesh.renderOrder = 1;
  mesh.name = 'lake';
  return { mesh, uniforms };
}

// ---------------------------------------------------------------------------
// Stream ribbon
// ---------------------------------------------------------------------------
function createStream() {
  const N = STREAM_PATH.length;
  const verts = [], uvs = [], idx = [];
  const cumulative = [0];
  for (let i = 1; i < N; i++) {
    const a = STREAM_PATH[i - 1], b = STREAM_PATH[i];
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const total = cumulative[N - 1];
  const samples = [];
  for (let i = 0; i < N; i++) {
    const p = STREAM_PATH[i];
    const pa = STREAM_PATH[Math.max(0, i - 1)], pb = STREAM_PATH[Math.min(N - 1, i + 1)];
    let tx = pb.x - pa.x, tz = pb.z - pa.z;
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const nx = -tz, nz = tx;
    const halfW = 3.35 + 2.2 * p.s;
    for (let j = 0; j <= 1; j++) {
      const sgn = j === 0 ? -1 : 1;
      verts.push(p.x + nx * halfW * sgn, p.y + 0.16 - Math.abs(sgn) * 0.02, p.z + nz * halfW * sgn);
      uvs.push(j, cumulative[i] / total);
    }
    samples.push({ x: p.x, z: p.z, y: p.y, tx, tz, nx, nz, s: p.s });
  }
  for (let i = 0; i < N - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uniforms = {
    uTime: { value: 0 },
    uStream: { value: new THREE.Color('#4aa6a0') },
    uFoam: { value: new THREE.Color('#fff6e6') },
    uSpec: { value: new THREE.Color('#fff1d4') },
    uFogColor: { value: new THREE.Color('#d6b6ac') },
    uFogDensity: { value: 0.00037 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime, uFogDensity;
      uniform vec3 uStream, uFoam, uSpec, uFogColor;
      varying vec2 vUv; varying vec3 vWorld;
      ${GLSL_NOISE}
      void main() {
        float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
        vec2 q = vec2(vUv.x * 4.2, vUv.y * 56.0 - uTime * 1.25);
        float n = fbm3(q);
        float n2 = fbm3(q * 2.3 + 4.0 - vec2(0.0, uTime * 0.6));
        float streak = smoothstep(0.46, 0.78, n * 0.62 + n2 * 0.38);
        // white water along both banks & at the lip
        float bank = smoothstep(0.55, 0.95, abs(vUv.x * 2.0 - 1.0));
        vec3 col = mix(uStream, uFoam, clamp(0.22 + 0.62 * streak + bank * 0.35, 0.0, 1.0));
        col += uSpec * pow(streak, 3.0) * 0.22;
        float alpha = smoothstep(0.0, 0.26, edge);
        // fade gently where it meets the lake
        alpha *= smoothstep(0.0, 0.035, vUv.y);
        float dist = length(vWorld - cameraPosition);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0) * 0.75);
        gl_FragColor = vec4(col, alpha * 0.96);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.name = 'stream';
  return { mesh, uniforms };
}

// ---------------------------------------------------------------------------
// Waterfalls
// ---------------------------------------------------------------------------
function ellipseNormal(theta, rx, rz) {
  let dx = Math.cos(theta) * rz, dz = Math.sin(theta) * rx;
  const l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

function buildFallSpecs() {
  const specs = [];
  // 1. the stream leaps off the front rim (sheet faces outward from the island)
  {
    const end = STREAM_PATH[STREAM_PATH.length - 1];
    const n = ellipseNormal(1.038, 668, 478);
    specs.push({
      id: 'stream', x: end.x - n.x * 2.0, y: end.y + 0.08, z: end.z - n.z * 2.0,
      ox: n.x, oz: n.z, length: 600, w0: 12.5, w1: 58, bulge: 48, sway: 8.0, seed: 1.7,
      layers: 3, mist: 1.0
    });
  }
  // 2. east islet fall — front-right shoulder
  {
    const cfg = ISLETS.east;
    const theta = 1.02;
    const e = isletEdgeInfo(cfg, theta);
    const n = ellipseNormal(theta, cfg.rx, cfg.rz);
    specs.push({
      id: 'east', x: e.x - n.x * 3.5, y: e.y + 2.2, z: e.z - n.z * 3.5,
      ox: n.x, oz: n.z, length: 570, w0: 8.0, w1: 38, bulge: 28, sway: 6.0, seed: 4.2,
      layers: 3, mist: 0.82
    });
  }
  // 3. west islet fall — front-right shoulder
  {
    const cfg = ISLETS.west;
    const theta = 0.94;
    const e = isletEdgeInfo(cfg, theta);
    const n = ellipseNormal(theta, cfg.rx, cfg.rz);
    specs.push({
      id: 'west', x: e.x - n.x * 3.5, y: e.y + 2.2, z: e.z - n.z * 3.5,
      ox: n.x, oz: n.z, length: 600, w0: 8.0, w1: 38, bulge: 28, sway: 6.5, seed: 7.8,
      layers: 3, mist: 0.82
    });
  }
  // 4. palace cascade — from 承露殿 terrace down the bluff into the lake
  specs.push({
    id: 'palace', x: -86, y: 199.4, z: 43.4, ox: 0, oz: 1,
    length: 152, w0: 6.4, w1: 16.5, bulge: 32, sway: 1.6, seed: 11.3,
    layers: 2, mist: 0.6, fadeStart: 0.92, fadeAmt: 0.45, fadeTop: 0.0
  });
  return specs;
}

const FALL_SPECS = buildFallSpecs();

function fallCenter(spec, t) {
  const h = spec.bulge * Math.pow(t, 0.66);
  return {
    x: spec.x + spec.ox * h + (-spec.oz) * Math.sin(t * Math.PI * 1.15 + spec.seed) * spec.sway * Math.pow(t, 0.9),
    y: spec.y - spec.length * Math.pow(t, 1.07),
    z: spec.z + spec.oz * h + (spec.ox) * Math.sin(t * Math.PI * 1.15 + spec.seed) * spec.sway * Math.pow(t, 0.9)
  };
}

function createFallGeometry(spec, layer) {
  const NT = 34, NU = 10;
  const depthOff = [0, 4.0, -2.8][layer];
  const widthMul = [1.0, 0.64, 1.26][layer];
  const wave = (layer - 1) * 2.4;
  const verts = [], uvs = [], idx = [];
  const px = -spec.oz, pz = spec.ox;
  for (let i = 0; i <= NT; i++) {
    const t = i / NT;
    const h = spec.bulge * Math.pow(t, 0.66) + depthOff;
    const y = spec.y - spec.length * Math.pow(t, 1.07);
    const w = lerp(spec.w0, spec.w1, Math.pow(t, 0.72)) * widthMul;
    const lat = Math.sin(t * Math.PI * 1.15 + spec.seed + layer * 1.15) * spec.sway * Math.pow(t, 0.9) + wave * t;
    for (let j = 0; j <= NU; j++) {
      const u = j / NU;
      const across = (u - 0.5) * w;
      // slight sheet billow so the fall is not a flat card
      const billow = Math.cos((u - 0.5) * Math.PI) * (3.2 * Math.pow(t, 0.9)) * (layer === 2 ? -1 : 1);
      const hh = h + billow;
      verts.push(
        spec.x + spec.ox * hh + px * (lat + across),
        y,
        spec.z + spec.oz * hh + pz * (lat + across)
      );
      uvs.push(u, t);
    }
  }
  const row = NU + 1;
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < NU; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

function createFallMaterial(spec, layer) {
  const uniforms = {
    uTime: { value: 0 },
    uFall: { value: new THREE.Color('#bfeee9') },
    uFoam: { value: new THREE.Color('#fff6e6') },
    uTint: { value: new THREE.Color('#8fd3dc') },
    uSpec: { value: new THREE.Color('#ffffff') },
    uFogColor: { value: new THREE.Color('#d6b6ac') },
    uFogDensity: { value: 0.00037 },
    uSeed: { value: spec.seed * 3.1 + layer * 4.7 },
    uOpacity: { value: [0.96, 0.78, 0.52][layer] },
    uLayer: { value: layer },
    uFadeStart: { value: spec.fadeStart ?? 0.78 },
    uFadeAmt: { value: spec.fadeAmt ?? (layer > 0.5 ? 0.96 : 0.82) }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime, uOpacity, uSeed, uLayer, uFogDensity, uFadeStart, uFadeAmt;
      uniform vec3 uFall, uFoam, uTint, uSpec, uFogColor;
      varying vec2 vUv; varying vec3 vWorld;
      ${GLSL_NOISE}
      void main() {
        float u = vUv.x, t = vUv.y;
        float across = abs(u * 2.0 - 1.0);
        // falling streaks — stretched noise scrolling downward
        float s1 = fbm3(vec2(u * 6.0 + uSeed, t * 4.2 - uTime * 0.52 + uSeed));
        float s2 = fbm3(vec2(u * 17.0 - uSeed, t * 8.5 - uTime * 1.05));
        float streak = s1 * 0.6 + s2 * 0.4;
        float strands = smoothstep(0.34, 0.64, streak + 0.16 * sin(u * 23.0 + uSeed * 2.0));
        float dens = mix(0.74, 1.0, smoothstep(0.0, 0.2, t)) * mix(0.85, 1.0, uLayer == 0.0 ? 0.6 : 0.9);
        float edge = 1.0 - smoothstep(0.68, 1.0, across);
        // ragged outer edge
        edge *= smoothstep(0.0, 0.25, edge + (s2 - 0.5) * 0.35);
        float alpha = edge * mix(0.6, 0.97, strands) * dens * uOpacity;
        // fade top lip & lower mist plunge
        alpha *= smoothstep(0.0, uLayer > 1.5 ? 0.07 : 0.015, t);
        alpha *= 1.0 - smoothstep(uFadeStart, 1.0, t) * uFadeAmt;

        vec3 col = mix(uFall, uFoam, smoothstep(0.42, 0.74, streak));
        col = mix(col, uTint, 0.32 * smoothstep(0.58, 0.2, streak));
        col += uSpec * pow(streak, 4.0) * 0.55;
        // brighter foam at the crest
        col = mix(col, uFoam, (1.0 - smoothstep(0.0, 0.05, t)) * 0.55);

        float dist = length(vWorld - cameraPosition);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0) * 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  return mat;
}

function createWaterfalls() {
  const group = new THREE.Group();
  group.name = 'waterfalls';
  const materials = [];
  for (const spec of FALL_SPECS) {
    for (let layer = 0; layer < spec.layers; layer++) {
      const geo = createFallGeometry(spec, layer);
      const mat = createFallMaterial(spec, layer);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4 + layer;
      mesh.name = 'fall-' + spec.id + '-' + layer;
      group.add(mesh);
      materials.push({ mat, spec, layer });
    }
    // foam lip at the crest
    const lip = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6e6').multiplyScalar(1.15), transparent: true, opacity: 0.85 })
    );
    lip.scale.set(spec.w0 * 0.55, 1.5, spec.w0 * 0.42);
    lip.position.set(spec.x + spec.ox * 1.5, spec.y + 0.3, spec.z + spec.oz * 1.5);
    lip.rotation.y = Math.atan2(spec.ox, spec.oz);
    lip.name = 'fall-lip';
    group.add(lip);
  }
  return { group, materials };
}

export function getFallMist() {
  const extras = [];
  const rng = mulberry32(5150);
  for (const spec of FALL_SPECS) {
    const table = spec.id === 'palace'
      ? [[0.86, 0.42, 100, 0.44], [0.95, 0.44, 150, 0.52], [0.995, 0.42, 195, 0.55]]
      : [[0.26, 0.46, 150, 0.52], [0.34, 0.48, 220, 0.62], [0.44, 0.5, 300, 0.68],
         [0.55, 0.5, 360, 0.64], [0.66, 0.46, 400, 0.52], [0.5, 0.42, 230, 0.4]];
    for (const [t, hMul, w, alpha] of table) {
      const c = fallCenter(spec, Math.min(1, t + rng() * 0.04));
      const sx = w * spec.mist;
      extras.push({
        tex: 'cumulus',
        x: c.x + (rng() - 0.5) * 22, y: c.y - 6, z: c.z + (rng() - 0.5) * 10,
        sx: sx, sy: sx * hMul, alpha: alpha * (0.85 + rng() * 0.22),
        rot: (rng() - 0.5) * 0.16,
        tint: [1, 1, 1],
        motion: [10 + rng() * 14, 3.5, 0.05 + rng() * 0.04, rng() * 6.28]
      });
    }
    // small froth at the lip
    const c0 = fallCenter(spec, 0.015);
    const fw = spec.w0 * 3.6;
    extras.push({
      tex: 'mist', x: c0.x, y: c0.y - 3, z: c0.z,
      sx: fw, sy: fw * 0.55, alpha: 0.5, rot: rng() * 0.1,
      motion: [5, 2, 0.16, rng() * 6.28]
    });
  }
  return extras;
}

// ---------------------------------------------------------------------------
// Boats
// ---------------------------------------------------------------------------
function buildHullGeometry() {
  const STATIONS = 15, ACROSS = 11, L = 15;
  const verts = [], idx = [];
  for (let i = 0; i <= STATIONS; i++) {
    const fx = i / STATIONS * 2 - 1; // -1..1
    const x = fx * L * 0.5;
    const taper = Math.pow(Math.max(0, Math.cos(fx * Math.PI * 0.5)), 0.55);
    const halfBeam = 2.15 * taper + 0.12;
    const yTop = 1.15 + 1.15 * Math.pow(Math.abs(fx), 2.4);
    const keel = 0.95 * Math.pow(Math.max(0.05, 1 - Math.abs(fx) * 0.86), 0.6);
    for (let j = 0; j <= ACROSS; j++) {
      const u = j / ACROSS * 2 - 1;
      const z = u * halfBeam;
      const y = yTop - (1 - Math.pow(Math.abs(u), 1.75)) * (yTop + keel);
      verts.push(x, y, z);
    }
  }
  const row = ACROSS + 1;
  for (let i = 0; i < STATIONS; i++) {
    for (let j = 0; j < ACROSS; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const hullMat = new THREE.MeshStandardMaterial({ color: '#5f4130', roughness: 0.82, side: THREE.DoubleSide });
const canopyMat = new THREE.MeshStandardMaterial({ color: '#b09a6d', roughness: 0.9, side: THREE.DoubleSide });
const boatLanternMat = new THREE.MeshStandardMaterial({ color: '#c4261c', emissive: '#ff6a2a', emissiveIntensity: 2.0, roughness: 0.6 });

function createBoat() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(buildHullGeometry(), hullMat);
  hull.castShadow = true;
  g.add(hull);
  // woven canopy arch
  const canopyGeo = new THREE.CylinderGeometry(1.72, 1.72, 5.6, 14, 1, true, 0, Math.PI);
  canopyGeo.rotateZ(Math.PI / 2);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(-0.4, 1.05, 0);
  canopy.scale.set(1, 0.92, 1.1);
  g.add(canopy);
  // canopy ribs
  for (const rx of [-2.4, -0.8, 0.8, 2.2]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.07, 4, 12, Math.PI), MATS.woodDark);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(rx - 0.4, 1.05, 0);
    rib.scale.set(1.1, 0.92, 1);
    g.add(rib);
  }
  // boatman at the stern with bamboo hat
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.52, 2.0, 7), MATS.clothBlue);
  robe.position.set(4.9, 2.55, 0.15); robe.rotation.z = -0.1; g.add(robe);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshStandardMaterial({ color: '#d9b18a', roughness: 0.8 }));
  head.position.set(4.95, 3.72, 0.15); g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.52, 10), MATS.clothCream);
  hat.position.set(4.95, 4.12, 0.15); g.add(hat);
  // punting pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6.2, 5), MATS.woodMid);
  pole.position.set(5.25, 2.5, -0.5); pole.rotation.set(0.55, 0, -0.25); g.add(pole);
  // lantern at the bow
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), boatLanternMat);
  lan.scale.y = 1.2; lan.position.set(5.9, 2.6, 0); g.add(lan);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 5), MATS.woodDark);
  post.position.set(5.9, 1.9, 0); g.add(post);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffa050, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  halo.scale.set(5.5, 5.5, 1);
  halo.position.set(5.9, 2.65, 0);
  g.add(halo);
  g.scale.setScalar(1.0);
  return g;
}

// ---------------------------------------------------------------------------
// Lotus pads & blossoms
// ---------------------------------------------------------------------------
function createLotus() {
  const group = new THREE.Group();
  group.name = 'lotus';
  const rng = mulberry32(31415);
  const padGeo = new THREE.CircleGeometry(1, 14);
  padGeo.rotateX(-Math.PI / 2);
  // notch: shift centre vertices? simple ellipse pads read fine at scene scale
  const pads = new THREE.InstancedMesh(padGeo, MATS.lotusLeaf, 64);
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), MATS.lotusFlower, 24);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const zig = ZIGZAG.points;
  const nearZig = (x, z) => {
    for (let i = 0; i < zig.length - 1; i++) {
      const ax = zig[i][0], az = zig[i][1], bx = zig[i + 1][0], bz = zig[i + 1][1];
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < 6.5) return true;
    }
    return false;
  };
  let np = 0;
  let guard = 0;
  while (np < 64 && guard++ < 4000) {
    const a = rng() * Math.PI * 2;
    const rr = 0.52 + Math.sqrt(rng()) * 0.42;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rr * 0.94;
    const z = LAKE.z + Math.sin(a) * LAKE.rz * rr * 0.94;
    const ld = lakeDistance(x, z);
    if (ld < 0.56 || ld > 0.99) continue;
    if (Math.hypot(x - PAVILION.x, z - PAVILION.z) < 24) continue;
    if (nearZig(x, z)) continue;
    // keep the boats' lane mostly clear (south-central)
    if (Math.abs(z - 174) < 9 && x > -115 && x < 15) continue;
    const s = 0.9 + rng() * 1.5;
    dummy.position.set(x, LAKE.waterY + 0.12, z);
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * 6.28, (rng() - 0.5) * 0.08);
    dummy.scale.set(s * (0.85 + rng() * 0.35), 1, s);
    dummy.updateMatrix();
    pads.setMatrixAt(np, dummy.matrix);
    col.setHSL(0.36 + rng() * 0.06, 0.3 + rng() * 0.15, 0.34 + rng() * 0.12);
    pads.setColorAt(np, col);
    if (np < 24 && rng() > 0.52) {
      const fs = 0.42 + rng() * 0.38;
      dummy.position.set(x + s * 0.35, LAKE.waterY + 0.62, z - s * 0.2);
      dummy.rotation.set(0, rng() * 6.28, 0);
      dummy.scale.set(fs, fs * 0.95, fs);
      dummy.updateMatrix();
      flowers.setMatrixAt(np, dummy.matrix);
      flowers.setColorAt(np, col.setHSL(0.94, 0.55 + rng() * 0.2, 0.74 + rng() * 0.08));
    }
    np++;
  }
  pads.count = np;
  pads.instanceMatrix.needsUpdate = true;
  if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
  flowers.count = Math.min(np, 24);
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  group.add(pads, flowers);
  return group;
}

// ---------------------------------------------------------------------------
// Public water system
// ---------------------------------------------------------------------------
export class WaterSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'water-system';
    const lake = createLake();
    this.lake = lake;
    const stream = createStream();
    this.stream = stream;
    const falls = createWaterfalls();
    this.falls = falls;
    this.group.add(lake.mesh, stream.mesh, falls.group);
    this.group.add(createLotus());

    // boats
    this.boatA = createBoat();
    this.boatB = createBoat();
    this.boatB.rotation.y = 0.7;
    this.group.add(this.boatA, this.boatB);

    this.boatHaloMats = [];
    scene.add(this.group);
  }

  applyTheme(theme) {
    const w = theme.water;
    const lu = this.lake.uniforms;
    lu.uDeep.value.set(w.deep); lu.uShallow.value.set(w.shallow);
    lu.uSkyHorizon.value.set(theme.sky.horizon); lu.uSkyTop.value.set(theme.sky.top);
    lu.uSunDir.value.set(...theme.sky.sunDir).normalize();
    lu.uSunColor.value.set(theme.sky.sunGlow); lu.uSpec.value.set(w.spec);
    lu.uFogColor.value.set(theme.fog.color); lu.uFogDensity.value = theme.fog.density;
    lu.uMoon.value = theme.sky.moon;

    const su = this.stream.uniforms;
    su.uStream.value.set(w.stream); su.uFoam.value.set(w.fallFoam); su.uSpec.value.set(w.spec);
    su.uFogColor.value.set(theme.fog.color); su.uFogDensity.value = theme.fog.density;

    for (const { mat } of this.falls.materials) {
      const u = mat.uniforms;
      u.uFall.value.set(w.fall); u.uFoam.value.set(w.fallFoam); u.uTint.value.set(w.fallTint);
      u.uSpec.value.set(w.spec); u.uFogColor.value.set(theme.fog.color); u.uFogDensity.value = theme.fog.density;
    }
    boatLanternMat.emissiveIntensity = 0.8 + theme.fx.lantern * 0.9;
  }

  update(time, dt) {
    this.lake.uniforms.uTime.value = time;
    this.stream.uniforms.uTime.value = time;
    for (const { mat, spec, layer } of this.falls.materials) {
      mat.uniforms.uTime.value = time * (0.85 + layer * 0.1) + spec.seed;
    }
    // boat A rows a slow loop on the southern lake
    const a = time * 0.032 + 2.2;
    const cx = -55, cz = 174, rx = 66, rz = 18;
    const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
    const dx = -Math.sin(a) * rx, dz = Math.cos(a) * rz;
    this.boatA.position.set(x, LAKE.waterY + 0.08 + Math.sin(time * 1.1) * 0.07, z);
    this.boatA.rotation.y = Math.atan2(-dz, dx) + Math.PI * 0.0;
    this.boatA.rotation.z = Math.sin(time * 0.9 + 1.0) * 0.025;
    this.boatA.rotation.x = Math.sin(time * 0.7) * 0.015;
    // boat B moored near the eastern shallows
    this.boatB.position.set(12, LAKE.waterY + 0.08 + Math.sin(time * 1.3 + 0.7) * 0.06, 184);
    this.boatB.rotation.y = 0.55 + Math.sin(time * 0.3) * 0.05;
    this.boatB.rotation.z = Math.sin(time * 1.0 + 0.4) * 0.03;
  }
}
