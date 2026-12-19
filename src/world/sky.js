import * as THREE from 'three';
import { mulberry32 } from './noise.js';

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
  float fbm5(vec2 p) {
    float a = 0.5, s = 0.0, n = 0.0;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
      s += a * vnoise(p);
      n += a;
      p = m * p + vec2(11.7, 3.1);
      a *= 0.5;
    }
    return s / n;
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
// Sky dome (always centred on the camera)
// ---------------------------------------------------------------------------
function createSkyDome() {
  const geo = new THREE.SphereGeometry(1, 48, 32);
  const uniforms = {
    uTop: { value: new THREE.Color('#153662') },
    uMid: { value: new THREE.Color('#5a84b2') },
    uHorizon: { value: new THREE.Color('#ffd1a1') },
    uAbyss: { value: new THREE.Color('#1a2f57') },
    uSunColor: { value: new THREE.Color('#fff3d2') },
    uSunGlow: { value: new THREE.Color('#ffb067') },
    uSunDir: { value: new THREE.Vector3(0.54, 0.115, -0.83).normalize() },
    uCloudHigh: { value: new THREE.Color('#ffd9c4') },
    uCloudShadow: { value: new THREE.Color('#6f7fae') },
    uSunSize: { value: 0.052 },
    uSunHalo: { value: 1.05 },
    uMoon: { value: 0 },
    uTime: { value: 0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uTop, uMid, uHorizon, uAbyss, uSunColor, uSunGlow, uSunDir, uCloudHigh, uCloudShadow;
      uniform float uSunSize, uSunHalo, uMoon, uTime;
      varying vec3 vDir;
      ${GLSL_NOISE}
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.3, h));
        col = mix(col, uTop, smoothstep(0.24, 0.88, h));
        col = mix(col, uAbyss, smoothstep(0.03, -0.42, h));

        vec3 sdir = normalize(uSunDir);
        float sd = clamp(dot(dir, sdir), -1.0, 1.0);
        float ang = acos(sd);
        float az = 1.0 - smoothstep(0.0, 0.5, abs(h));
        col += uSunGlow * (exp(-ang * 2.4) * 0.13 + exp(-ang * 8.5) * 0.16) * uSunHalo * (0.55 + 0.45 * az);
        // low warm band hugging the horizon
        col += uSunGlow * exp(-ang * 1.7) * az * 0.08 * uSunHalo;

        // high cirrus streaks
        if (h > -0.02) {
          vec2 sp = dir.xz / (dir.y + 0.17);
          vec2 p = sp * vec2(1.05, 1.8) + vec2(uTime * 0.006, uTime * 0.0022);
          float warp = fbm3(p * 0.55 + 3.1);
          float c1 = fbm5(p * 1.25 + warp * 0.9);
          float c2 = fbm3(p * 3.0 + vec2(8.3, -warp * 2.0));
          float cover = smoothstep(0.5, 0.76, c1 * 0.72 + c2 * 0.28);
          cover *= smoothstep(-0.01, 0.13, h) * (1.0 - smoothstep(0.48, 0.94, h));
          float lit = smoothstep(0.32, 0.8, c2 + 0.1);
          vec3 cc = mix(uCloudShadow, uCloudHigh, lit);
          cc += uSunGlow * exp(-ang * 2.8) * 0.45 * uSunHalo;
          float alpha = cover * mix(0.5, 0.26, uMoon);
          col = mix(col, cc, alpha);
        }

        // sun / moon disc
        float ang2 = max(ang, 1e-4);
        float disc = 1.0 - smoothstep(uSunSize * 0.86, uSunSize, ang2);
        vec3 discCol = uSunColor * mix(4.4, 2.6, uMoon);
        if (uMoon > 0.5) {
          vec2 mp = dir.xz / (abs(dir.y) + 0.35);
          float maria = fbm3(mp * 6.5 + 2.3);
          discCol *= mix(0.74, 1.06, smoothstep(0.36, 0.64, maria));
        }
        col += uSunGlow * (1.0 - smoothstep(uSunSize * 0.95, uSunSize * 1.9, ang2)) * 0.2 * uSunHalo;
        col = mix(col, discCol, disc);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  mesh.name = 'sky-dome';
  return mesh;
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------
function createStars() {
  const N = 1600;
  const rng = mulberry32(4242);
  const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const y = Math.pow(rng(), 0.72) * 0.98 + 0.015;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(a) * r;
    size[i] = 1.1 + Math.pow(rng(), 4.5) * 3.6;
    phase[i] = rng() * Math.PI * 2;
    speed[i] = 0.5 + rng() * 2.0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  const uniforms = { uTime: { value: 0 }, uOpacity: { value: 0.15 }, uPixelRatio: { value: 1 }, uColor: { value: new THREE.Color('#eaf1ff') } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSize, aPhase, aSpeed;
      uniform float uTime, uPixelRatio;
      varying float vTw;
      void main() {
        vTw = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase * 5.0);
        gl_PointSize = aSize * uPixelRatio;
        vec4 mv = viewMatrix * vec4(position * 100.0 + cameraPosition, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vTw;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        float a = smoothstep(0.5, 0.04, d);
        a = a * a;
        gl_FragColor = vec4(uColor * (1.2 + 0.8 * vTw), a * uOpacity * vTw);
      }
    `
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -95;
  pts.name = 'stars';
  return pts;
}

// ---------------------------------------------------------------------------
// Sea of clouds — two scrolling fbm sheets below the islands
// ---------------------------------------------------------------------------
function createCloudSea() {
  const group = new THREE.Group();
  group.name = 'cloud-sea';
  const makeSheet = (y, deep) => {
    const geo = new THREE.PlaneGeometry(16000, 16000, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const uniforms = {
      uTime: { value: 0 },
      uLight: { value: new THREE.Color('#ffe3c8') },
      uDark: { value: new THREE.Color('#8d8cba') },
      uDeep: { value: new THREE.Color('#31456f') },
      uSpec: { value: new THREE.Color('#fff4dd') },
      uFog: { value: new THREE.Color('#d6b6ac') },
      uFogDensity: { value: 0.00037 },
      uOpacity: { value: deep ? 0.96 : 0.95 },
      uSeed: { value: deep ? 17.3 : 3.7 },
      uIsDeep: { value: deep ? 1 : 0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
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
        uniform float uTime, uFogDensity, uOpacity, uSeed, uIsDeep;
        uniform vec3 uLight, uDark, uDeep, uSpec, uFog;
        varying vec3 vWorld;
        ${GLSL_NOISE}
        void main() {
          vec2 uv = vWorld.xz * 0.00185 + vec2(uSeed, uSeed * 0.37);
          float t = uTime * 0.013;
          vec2 flow = vec2(t * 0.6, t * 0.22);
          vec2 q = uv + flow;
          vec2 w = vec2(fbm3(q * 0.8 + 1.7), fbm3(q * 0.8 + 8.3)) - 0.5;
          vec2 qq = q + w * 0.55;
          float n = fbm5(qq * 1.25);
          float n2 = fbm3(qq * 3.2 + 4.1 + flow * 0.5);
          float raw = n * 0.72 + n2 * 0.28;
          // fake directional lighting from a slight shift in the domain
          float nl = fbm3((qq + vec2(0.065, 0.032)) * 1.25);
          float lit = clamp(0.5 + (n - nl) * 6.2 + (n2 - 0.5) * 0.22, 0.0, 1.0);

          vec3 col;
          float alpha;
          if (uIsDeep > 0.5) {
            col = mix(uDeep, uDark, lit * 0.8);
            col = mix(col, uLight, smoothstep(0.55, 0.9, raw) * 0.2);
            alpha = 0.9;
          } else {
            vec3 trough = mix(uDeep, uDark, 0.74);
            vec3 high = mix(uDark, uLight, smoothstep(0.02, 0.7, lit + (raw - 0.5) * 0.65));
            float cov = smoothstep(0.26, 0.48, raw);
            col = mix(trough, high, cov);
            col = mix(col, uSpec, smoothstep(0.5, 0.86, n2 * 0.55 + n * 0.45) * cov * 0.55);
            col *= 0.92 + 0.15 * n2;
            alpha = mix(0.42, 0.99, cov);
          }
          float dist = length(vWorld - cameraPosition);
          float fog = 1.0 - exp(-pow(dist * uFogDensity, 2.0) * 1.45);
          col = mix(col, uFog, clamp(fog, 0.0, 1.0) * 0.88);
          alpha = mix(alpha, 1.0, smoothstep(1400.0, 4200.0, dist));
          alpha *= 1.0 - smoothstep(6200.0, 7700.0, dist);
          gl_FragColor = vec4(col, alpha * uOpacity);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y;
    mesh.renderOrder = deep ? -94 : -92;
    mesh.frustumCulled = false;
    return mesh;
  };
  group.add(makeSheet(-262, true));
  group.add(makeSheet(-166, false));
  return group;
}

// ---------------------------------------------------------------------------
// Soft cloud billboards (one instanced draw per texture)
// ---------------------------------------------------------------------------
function createCloudField(instances, texture) {
  const n = instances.length;
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('uv', base.attributes.uv);
  const aOffset = new Float32Array(n * 3), aScale = new Float32Array(n * 2), aRot = new Float32Array(n);
  const aAlpha = new Float32Array(n), aMotion = new Float32Array(n * 4), aTint = new Float32Array(n * 3);
  instances.forEach((c, i) => {
    aOffset.set([c.x, c.y, c.z], i * 3);
    aScale.set([c.sx, c.sy], i * 2);
    aRot[i] = c.rot || 0;
    aAlpha[i] = c.alpha ?? 0.7;
    const m = c.motion || [24, 5, 0.06, i * 1.7];
    aMotion.set(m, i * 4);
    const tint = c.tint || [1, 1, 1];
    aTint.set(tint, i * 3);
  });
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(aOffset, 3));
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(aScale, 2));
  geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(aRot, 1));
  geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(aAlpha, 1));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(aMotion, 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 3));
  geo.instanceCount = n;

  const uniforms = {
    uMap: { value: texture }, uColor: { value: new THREE.Color('#ffe6d4') },
    uShade: { value: new THREE.Color('#b3a6c4') }, uFogColor: { value: new THREE.Color('#d6b6ac') },
    uFogDensity: { value: 0.00037 }, uOpacity: { value: 0.86 }, uTime: { value: 0 },
    uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute vec3 aOffset, aTint;
      attribute vec2 aScale;
      attribute float aRot, aAlpha;
      attribute vec4 aMotion;
      uniform vec3 uRight, uUp;
      uniform float uTime;
      varying vec2 vUv;
      varying float vAlpha, vDist;
      varying vec3 vTint;
      void main() {
        vec2 p = position.xy;
        float c = cos(aRot), s = sin(aRot);
        vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
        vec3 off = aOffset;
        off.x += sin(uTime * aMotion.z + aMotion.w) * aMotion.x;
        off.y += cos(uTime * aMotion.z * 0.77 + aMotion.w * 1.9) * aMotion.y;
        vec3 wp = off + uRight * rp.x * aScale.x + uUp * rp.y * aScale.y;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = length(mv.xyz);
        vUv = uv; vAlpha = aAlpha; vTint = aTint;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uMap;
      uniform vec3 uColor, uShade, uFogColor;
      uniform float uOpacity, uFogDensity;
      varying vec2 vUv;
      varying float vAlpha, vDist;
      varying vec3 vTint;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float edge = smoothstep(0.0, 0.1, vUv.x) * smoothstep(0.0, 0.1, 1.0 - vUv.x)
                   * smoothstep(0.0, 0.16, vUv.y) * smoothstep(0.0, 0.16, 1.0 - vUv.y);
        float a = t.a * edge * vAlpha * uOpacity;
        if (a < 0.006) discard;
        // texture RGB stores soft directional luminance; tint with sunlit colour & cool belly
        float lum = clamp(t.r * 0.94 + 0.08 * (vUv.y - 0.5), 0.0, 1.0);
        vec3 col = mix(uShade, uColor, smoothstep(0.16, 0.84, lum)) * vTint;
        col = mix(col, uColor * 1.05, smoothstep(0.74, 1.0, vUv.y) * 0.32);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}

// ---------------------------------------------------------------------------
// Deterministic layout of every cloud puff in the sky
// ---------------------------------------------------------------------------
export function buildCloudInstances(extra = []) {
  const rng = mulberry32(9091);
  const groups = { cumulus: [], wisp: [], mist: [] };
  const add = (tex, x, y, z, sx, sy, alpha, rot = 0, tint = [1, 1, 1], motion = null) => {
    if (!groups[tex]) groups[tex] = [];
    groups[tex].push({
      x, y, z, sx, sy, alpha, rot, tint,
      motion: motion || [(14 + rng() * 26), (2.0 + rng() * 3.5), 0.03 + rng() * 0.04, rng() * 6.28]
    });
  };
  const pale = () => [0.95 + rng() * 0.07, 0.94 + rng() * 0.08, 0.96 + rng() * 0.08];
  const puff = (x, y, z, w, alpha, hMul = 0.52, tint = null, motion = null) =>
    add('cumulus', x, y, z, w, w * hMul, alpha, (rng() - 0.5) * 0.16, tint || pale(), motion);

  // A billowing cluster: 3-5 overlapping puffs form one soft cumulus mass.
  function cluster(x, y, z, w, alpha, count = 4, spread = 0.95, tint = null) {
    alpha *= 0.86;
    for (let i = 0; i < count; i++) {
      const a = rng() * 6.28;
      const r = i === 0 ? 0 : w * spread * (0.25 + rng() * 0.42);
      const ww = w * (i === 0 ? 0.92 + rng() * 0.2 : 0.58 + rng() * 0.4);
      puff(
        x + Math.cos(a) * r, y + (i === 0 ? 0 : (rng() - 0.42) * w * 0.25), z + Math.sin(a) * r * 0.55,
        ww, alpha * (i === 0 ? 1 : 0.78 + rng() * 0.2), 0.5 + rng() * 0.14, tint
      );
    }
  }
  // A line of clusters forming a cloud bank.
  function bank(cx, cy, cz, len, nClusters, wMin, wMax, alpha, jitter = 30) {
    const ph = rng() * 6.28;
    for (let k = 0; k < nClusters; k++) {
      const u = nClusters === 1 ? 0.5 : k / (nClusters - 1);
      const off = (u - 0.5) * len + (rng() - 0.5) * 24;
      const w = wMin + Math.sin(u * Math.PI) * (wMax - wMin) * 0.7 + rng() * 0.25 * (wMax - wMin);
      const x = cx + off;
      const z = cz + Math.sin(u * Math.PI * 1.5 + ph) * jitter + (rng() - 0.5) * 18;
      const y = cy + Math.sin(u * Math.PI * 2.1 + ph) * (jitter * 0.35) + (rng() - 0.5) * 22;
      cluster(x, y, z, w, alpha * (0.86 + rng() * 0.2), 3 + (rng() < 0.45 ? 1 : 0), 0.72);
    }
  }

  // 1. Foreground cloud sea — dense billows filling the lower view around the island
  for (let i = 0; i < 18; i++) {
    const x = -1080 + rng() * 2160;
    const z = 430 + rng() * 1080;
    const y = -188 + rng() * 34;
    cluster(x, y, z, 190 + rng() * 190, 0.9, 4, 0.85);
  }
  // side drifts left and right of the island
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (760 + rng() * 1050);
    const z = -80 + rng() * 760;
    const y = -182 + rng() * 40;
    cluster(x, y, z, 220 + rng() * 220, 0.86 + rng() * 0.12, 4, 0.9);
  }
  // mid-distance sea banks
  for (let i = 0; i < 18; i++) {
    const x = -2500 + rng() * 5000;
    const z = -1900 + rng() * 1900;
    const y = -186 + rng() * 46;
    cluster(x, y, z, 280 + rng() * 280, 0.84 + rng() * 0.12, 4, 0.92);
  }
  // 2. Horizon cloud range (catches sunrise light)
  for (let i = 0; i < 22; i++) {
    const x = -4400 + (i / 21) * 8800 + (rng() - 0.5) * 220;
    const z = -3850 + rng() * 1300;
    const y = -105 + rng() * 100;
    cluster(x, y, z, 340 + rng() * 300, 0.84 + rng() * 0.12, 4, 0.95);
  }
  // 3. Wreath of cumulus hugging the island's underside rim (front half; waterfall gap kept clear)
  for (let c = 0; c < 12; c++) {
    const theta = 0.08 + (c / 11) * (Math.PI - 0.16) + (rng() - 0.5) * 0.04;
    if (theta > 0.86 && theta < 1.24) continue; // waterfall window
    const k = 1.035 + rng() * 0.13;
    const x = Math.cos(theta) * 668 * k;
    const z = -12 + Math.sin(theta) * 478 * k;
    const y = -74 + rng() * 32;
    cluster(x, y, z, 130 + rng() * 95, 0.86 + rng() * 0.1, 3, 0.85);
  }
  // 4. Soft clouds beneath the satellite islets
  for (const isl of [{ cx: 850, cz: -16, cy: -26, span: 135 }, { cx: -822, cz: -12, cy: -8, span: 130 }]) {
    for (let c = 0; c < 4; c++) {
      const th = 0.25 + (c / 3) * (Math.PI - 0.5);
      const x = isl.cx + Math.cos(th) * isl.span * (0.85 + rng() * 0.2);
      const z = isl.cz + Math.sin(th) * isl.span * 0.8 + 14;
      const y = isl.cy + (rng() - 0.5) * 26;
      cluster(x, y, z, 105 + rng() * 80, 0.82 + rng() * 0.12, 3, 0.85);
    }
  }
  // 5. Billowing cloud banks wrapping the mountain waists
  //    cx, cy, cz, len, clusters, wMin, wMax, alpha
  bank(-338, 294, -150, 250, 3, 112, 168, 0.66);
  bank(470, 300, -142, 240, 3, 108, 160, 0.62);
  bank(132, 238, -126, 120, 2, 82, 122, 0.5);
  bank(-594, 226, -138, 150, 2, 96, 136, 0.56);
  bank(664, 198, -96, 140, 2, 90, 130, 0.48);
  bank(-32, 150, 40, 120, 2, 74, 108, 0.5);
  bank(294, 152, 30, 90, 2, 64, 92, 0.42);
  bank(-256, 130, 208, 100, 2, 66, 96, 0.44);
  bank(866, 92, 10, 210, 3, 92, 138, 0.62);
  bank(-828, 128, 2, 190, 3, 90, 134, 0.6);
  // far cloud rivers between the distant floating ranges
  bank(480, 322, -800, 480, 4, 170, 250, 0.72, 40);
  bank(-360, 262, -960, 520, 4, 175, 255, 0.7, 40);
  bank(-1040, 204, -1060, 360, 3, 155, 220, 0.62, 34);
  bank(1100, 252, -920, 340, 3, 155, 220, 0.62, 34);
  bank(-90, 250, -1520, 460, 4, 175, 250, 0.66, 40);
  // 6. A couple of long translucent veils high in the air
  add('wisp', 140, 376, -480, 430, 80, 0.24, -0.02, [1, 1, 1], [22, 3, 0.03, 1.2]);
  add('wisp', -560, 404, -620, 400, 72, 0.22, 0.03, [1, 1, 1], [20, 3, 0.03, 2.4]);
  add('wisp', 560, 388, -700, 460, 78, 0.22, -0.03, [1, 1, 1], [24, 3, 0.028, 3.3]);

  // 7. Extra puffs (waterfall mist, callers)
  for (const e of extra) add(e.tex || 'mist', e.x, e.y, e.z, e.sx, e.sy, e.alpha ?? 0.6, e.rot || 0, e.tint || [1, 1, 1], e.motion);
  return groups;
}

// ---------------------------------------------------------------------------
// Sky system
// ---------------------------------------------------------------------------
export class SkySystem {
  constructor(scene, textures, extraPuffs = []) {
    this.scene = scene;
    this.textures = textures;
    this.dome = createSkyDome();
    this.stars = createStars();
    this.sea = createCloudSea();
    this.cloudMeshes = [];
    scene.add(this.dome, this.stars, this.sea);

    const rng = mulberry32(777);
    // small extra sea puffs around the bottom of the falls + caller-supplied mist
    const extra = [...extraPuffs];
    for (const [x, y, z, s] of [
      [-360, -170, 470, 380], [140, -178, 520, 420], [700, -180, 300, 360]
    ]) {
      extra.push({ tex: 'mist', x, y, z, sx: s, sy: s * 0.42, alpha: 0.72, rot: (rng() - 0.5) * 0.2, motion: [22 + rng() * 20, 4, 0.05, rng() * 6.28] });
    }
    this.groups = buildCloudInstances(extra);
    this.clouds = new THREE.Group();
    this.clouds.name = 'cloud-puffs';
    this.clouds.add(
      createCloudField(this.groups.cumulus, textures.cumulus),
      createCloudField(this.groups.wisp, textures.wisp),
      createCloudField(this.groups.mist, textures.mist)
    );
    scene.add(this.clouds);
    this.cloudMeshes = this.clouds.children;
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
  }

  setTheme(theme) {
    const d = this.dome.material.uniforms;
    const s = theme.sky;
    d.uTop.value.set(s.top); d.uMid.value.set(s.mid); d.uHorizon.value.set(s.horizon); d.uAbyss.value.set(s.abyss);
    d.uSunColor.value.set(s.sunColor); d.uSunGlow.value.set(s.sunGlow);
    d.uSunDir.value.set(...s.sunDir).normalize();
    d.uCloudHigh.value.set(s.cloudHigh); d.uCloudShadow.value.set(s.cloudShadow);
    d.uSunSize.value = s.sunSize; d.uSunHalo.value = s.sunHalo; d.uMoon.value = s.moon;

    this.stars.material.uniforms.uOpacity.value = theme.fx.star;
    this.stars.material.uniforms.uColor.value.set(theme.id === 'moon' ? '#dfe9ff' : '#ffe9d1');

    this.sea.children.forEach((sheet, idx) => {
      const u = sheet.material.uniforms;
      u.uTime.value = 0;
      u.uLight.value.set(theme.clouds.seaLight);
      u.uDark.value.set(theme.clouds.seaDark);
      u.uDeep.value.set(theme.clouds.seaDeep);
      u.uSpec.value.set(theme.clouds.seaSpec);
      u.uFog.value.set(theme.fog.color);
      u.uFogDensity.value = theme.fog.density;
    });

    for (const mesh of this.cloudMeshes) {
      const u = mesh.material.uniforms;
      u.uColor.value.set(theme.clouds.puff);
      u.uShade.value.set(theme.clouds.puffShade);
      u.uFogColor.value.set(theme.fog.color);
      u.uFogDensity.value = theme.fog.density;
      u.uOpacity.value = theme.clouds.opacity;
    }
  }

  update(time, camera) {
    this.dome.position.copy(camera.position);
    this.stars.position.copy(camera.position);
    this.dome.material.uniforms.uTime.value = time;
    this.stars.material.uniforms.uTime.value = time;
    this.stars.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    for (const sheet of this.sea.children) sheet.material.uniforms.uTime.value = time;
    this._right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    this._up.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    for (const mesh of this.cloudMeshes) {
      const u = mesh.material.uniforms;
      u.uTime.value = time;
      u.uRight.value.copy(this._right);
      u.uUp.value.copy(this._up);
    }
  }
}
