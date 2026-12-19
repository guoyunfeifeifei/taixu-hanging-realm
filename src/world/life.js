import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATS, glowTex } from './materials.js';
import {
  PEOPLE, STAIR_PATH, TERRACES, ISLETS, EAST_ISLET_TERRACE, WEST_ISLET_TERRACE,
  bridgeDeckPoint, VILLAGE, LAKE, PAVILION, isletBoundary
} from './layout.js';
import { terrainHeight, isletTopHeight, isletEdgeInfo } from './terrain.js';
import { stairSample } from './architecture.js';
import { mulberry32, clamp, lerp, smoothstep } from './noise.js';

// ===========================================================================
// Shared helpers
// ===========================================================================
function tubeBetween(p0, p1, r0, r1, radial = 6) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return g;
}

// Where does a person stand at world (x,z)?
function resolveSurface(x, z) {
  // palace terraces
  for (const t of TERRACES) {
    if (Math.abs(x - t.x) <= t.w / 2 && Math.abs(z - t.z) <= t.d / 2) return t.y;
  }
  // lake pavilion floor
  const dl = Math.hypot(x - PAVILION.x, z - PAVILION.z);
  if (dl < 8.6) return 53.9;
  // satellite terraces
  if (Math.hypot(x - EAST_ISLET_TERRACE.x, z - EAST_ISLET_TERRACE.z) < EAST_ISLET_TERRACE.r - 1.2) return EAST_ISLET_TERRACE.y;
  if (Math.hypot(x - WEST_ISLET_TERRACE.x, z - WEST_ISLET_TERRACE.z) < WEST_ISLET_TERRACE.r - 1.2) return WEST_ISLET_TERRACE.y;
  // islets
  for (const cfg of [ISLETS.east, ISLETS.west]) {
    const dx = (x - cfg.cx) / cfg.rx, dz = (z - cfg.cz) / cfg.rz;
    const th = Math.atan2(dz, dx);
    const rr = Math.sqrt(dx * dx + dz * dz) / isletBoundary(cfg, th);
    if (rr < 0.99) return isletTopHeight(cfg, x, z);
  }
  return terrainHeight(x, z);
}

// ===========================================================================
// Tiny people (instanced robes, heads, hats, sashes, lanterns)
// ===========================================================================
class PeopleSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'tiny-people';
    const N = PEOPLE.length;
    const rng = mulberry32(8080);

    const robeGeo = new THREE.CylinderGeometry(0.2, 0.46, 1.34, 7);
    robeGeo.translate(0, 0.67, 0);
    const sashGeo = new THREE.CylinderGeometry(0.27, 0.31, 0.14, 7);
    sashGeo.translate(0, 0.95, 0);
    const headGeo = new THREE.SphereGeometry(0.22, 8, 6);
    headGeo.translate(0, 1.5, 0);
    const hatGeo = new THREE.ConeGeometry(0.55, 0.32, 9);
    hatGeo.translate(0, 1.77, 0);
    const hairGeo = new THREE.SphereGeometry(0.2, 7, 5);
    hairGeo.scale(1.05, 0.75, 1.05);
    hairGeo.translate(0, 1.68, 0);

    const robeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d8ab85', roughness: 0.82 });
    const hatMat = new THREE.MeshStandardMaterial({ color: '#d6bd86', roughness: 0.88, flatShading: true });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#241f1d', roughness: 0.9 });

    const mk = (geo, mat, count) => {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
      m.castShadow = true; m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.robes = mk(robeGeo, robeMat, N);
    this.sashes = mk(sashGeo, sashMat, N);
    this.heads = mk(headGeo, skinMat, N);
    this.hats = mk(hatGeo, hatMat, N);
    this.hairs = mk(hairGeo, hairMat, N);

    this.people = PEOPLE.map((p, i) => {
      const hasHat = (p.hat ?? true) && i % 5 !== 3;
      return {
        ...p,
        i, hasHat,
        phase: rng() * 6.28,
        height: 1.3 * (p.scale ?? 1),
        robeColor: new THREE.Color(p.robe || '#efe2c8'),
        accColor: new THREE.Color(p.acc || '#b23c2a')
      };
    });
    this.people.forEach((p, i) => {
      this.robes.setColorAt(i, p.robeColor);
      this.sashes.setColorAt(i, p.accColor);
    });
    if (this.robes.instanceColor) this.robes.instanceColor.needsUpdate = true;
    if (this.sashes.instanceColor) this.sashes.instanceColor.needsUpdate = true;

    // carried lanterns
    this.carriers = this.people.filter((p) => p.lantern);
    const M = this.carriers.length;
    const lanGeo = new THREE.SphereGeometry(0.3, 8, 6);
    lanGeo.scale(1, 1.15, 1);
    this.lanternMesh = mk(lanGeo, MATS.lantern, M);
    this.lanternStickGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.5, 4);
    this.lanternStickGeo.translate(0.52, 1.35, 0.26);
    this.lanternStick = mk(this.lanternStickGeo, MATS.woodDark, M);
    this.lanternStick.castShadow = false;
    this.haloPositions = new Float32Array(M * 3);
    this.haloGeo = new THREE.BufferGeometry();
    this.haloGeo.setAttribute('position', new THREE.BufferAttribute(this.haloPositions, 3));
    this.haloMat = new THREE.ShaderMaterial({
      uniforms: { uPxScale: { value: 800 }, uOpacity: { value: 0.5 }, uTime: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uPxScale, uTime;
        varying float vF;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(10.5 * uPxScale / max(-mv.z, 4.0), 1.0, 140.0);
          vF = 0.85 + 0.15 * sin(uTime * 2.1 + position.x * 0.7);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform float uOpacity;
        varying float vF;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 4.6) * (1.0 - smoothstep(0.8, 1.0, d));
          gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * 1.5, a * uOpacity * vF);
        }
      `
    });
    this.haloPoints = new THREE.Points(this.haloGeo, this.haloMat);
    this.haloPoints.frustumCulled = false;
    this.haloPoints.renderOrder = 21;
    this.group.add(this.haloPoints);

    this.dummy = new THREE.Object3D();
    this.tmp = new THREE.Object3D();
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    scene.add(this.group);
  }

  applyTheme(theme) {
    this.haloMat.uniforms.uOpacity.value = theme.fx.halo * 1.0;
  }

  update(time, camera, renderer) {
    const dummy = this.dummy, tmp = this.tmp;
    const projY = camera.projectionMatrix.elements[5];
    this.haloMat.uniforms.uPxScale.value = projY * renderer.domElement.height * 0.5;
    this.haloMat.uniforms.uTime.value = time;
    let carrierIdx = 0;

    for (const p of this.people) {
      let x, y, z, yaw;
      let bob = 0;
      if (p.walk === 'stair') {
        const phase = p.offset * 6.283 + time * p.speed * 6.283 * 0.62;
        const s = 0.045 + 0.9 * (0.5 - 0.5 * Math.cos(phase));
        const goingUp = Math.sin(phase) > 0;
        const q = stairSample(s, p.stairSide ?? 0);
        x = q.x; y = q.y + 0.02; z = q.z;
        yaw = q.yaw + (goingUp ? 0 : Math.PI);
        bob = Math.abs(Math.sin(time * 5.2 + p.phase)) * 0.05;
      } else if (p.walk === 'bridge') {
        const phase = p.offset * 6.283 + time * p.speed * 6.283 * 0.62;
        const t = 0.055 + 0.89 * (0.5 - 0.5 * Math.cos(phase));
        const forward = Math.sin(phase) > 0;
        const q = bridgeDeckPoint(t, p.bridgeSide ?? 0);
        x = q.x; y = q.y + 0.02; z = q.z;
        yaw = q.yaw + (forward ? 0 : Math.PI);
        bob = Math.abs(Math.sin(time * 5.0 + p.phase)) * 0.05;
      } else {
        x = p.pos[0]; z = p.pos[1];
        y = resolveSurface(x, z) + 0.02;
        yaw = (p.yaw ?? 0) + Math.sin(time * 0.45 + p.phase) * 0.05;
      }
      const k = p.height;
      dummy.position.set(x, y + bob, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(k);
      dummy.updateMatrix();
      const i = p.i;
      this.robes.setMatrixAt(i, dummy.matrix);
      this.sashes.setMatrixAt(i, dummy.matrix);
      this.heads.setMatrixAt(i, dummy.matrix);
      if (p.hasHat) {
        this.hats.setMatrixAt(i, dummy.matrix);
        this.hairs.setMatrixAt(i, this.zero);
      } else {
        this.hats.setMatrixAt(i, this.zero);
        this.hairs.setMatrixAt(i, dummy.matrix);
      }
      if (p.lantern) {
        // lantern held out in front-right, swaying slightly
        tmp.position.set(0.52, 1.06 + Math.sin(time * 2.0 + p.phase) * 0.04, 0.3);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(k);
        tmp.updateMatrix();
        tmp.matrix.premultiply(dummy.matrix);
        this.lanternMesh.setMatrixAt(carrierIdx, tmp.matrix);
        this.lanternStick.setMatrixAt(carrierIdx, dummy.matrix);
        const v = new THREE.Vector3(0.52, 1.06, 0.3).applyMatrix4(dummy.matrix);
        this.haloPositions[carrierIdx * 3] = v.x;
        this.haloPositions[carrierIdx * 3 + 1] = v.y;
        this.haloPositions[carrierIdx * 3 + 2] = v.z;
        carrierIdx++;
      }
    }
    for (const m of [this.robes, this.sashes, this.heads, this.hats, this.hairs, this.lanternMesh, this.lanternStick]) {
      m.count = m === this.lanternMesh || m === this.lanternStick ? carrierIdx : this.people.length;
      m.instanceMatrix.needsUpdate = true;
    }
    this.haloGeo.attributes.position.needsUpdate = true;
  }
}

// ===========================================================================
// Red-crowned cranes
// ===========================================================================
let CRANE_GEOS = null;
function getCraneGeos() {
  if (CRANE_GEOS) return CRANE_GEOS;
  // white body + long neck + head
  const white = [];
  const body = new THREE.SphereGeometry(1, 9, 7);
  body.scale(2.2, 0.92, 0.86);
  white.push(body);
  white.push(tubeBetween(new THREE.Vector3(1.7, 0.28, 0), new THREE.Vector3(3.4, 0.72, 0), 0.3, 0.18, 6));
  white.push(tubeBetween(new THREE.Vector3(3.4, 0.72, 0), new THREE.Vector3(4.85, 0.82, 0), 0.18, 0.13, 6));
  const head = new THREE.SphereGeometry(0.3, 7, 5);
  head.scale(1.35, 1, 1); head.translate(5.0, 0.85, 0);
  white.push(head);
  const whiteGeo = mergeGeometries(white, false);
  white.forEach((g) => g.dispose());

  // black: tail feathers + trailing legs + wing tip
  const black = [];
  const tail = new THREE.ConeGeometry(0.55, 1.9, 6);
  tail.rotateZ(Math.PI / 2); tail.scale(1, 0.5, 1.25); tail.translate(-3.0, 0.05, 0);
  black.push(tail);
  black.push(tubeBetween(new THREE.Vector3(-1.1, -0.28, 0.24), new THREE.Vector3(-4.7, -0.42, 0.3), 0.06, 0.04, 4));
  black.push(tubeBetween(new THREE.Vector3(-1.1, -0.28, -0.24), new THREE.Vector3(-4.7, -0.42, -0.3), 0.06, 0.04, 4));
  const blackGeo = mergeGeometries(black, false);
  black.forEach((g) => g.dispose());

  // crown
  const crown = new THREE.SphereGeometry(0.24, 6, 5);
  crown.scale(1.2, 0.8, 1); crown.translate(5.06, 1.12, 0);
  // beak
  const beak = new THREE.ConeGeometry(0.14, 1.3, 6);
  beak.rotateZ(-Math.PI / 2); beak.translate(5.9, 0.8, 0);

  // wings — flat planforms spanning +Z from pivot at z=0
  function triGeo(tris) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
    g.computeVertexNormals();
    return g;
  }
  const wingWhite = triGeo([
    // root-to-mid panel
    0.75, 0.06, 0.0, -0.75, 0.06, 0.0, 0.62, 0.16, 2.3,
    -0.75, 0.06, 0.0, -0.8, 0.1, 2.2, 0.62, 0.16, 2.3,
    // mid panel
    0.62, 0.16, 2.3, -0.8, 0.1, 2.2, 0.22, 0.12, 3.7,
    -0.8, 0.1, 2.2, -0.78, 0.06, 3.6, 0.22, 0.12, 3.7
  ]);
  const wingBlack = triGeo([
    0.22, 0.12, 3.7, -0.78, 0.06, 3.6, -0.25, 0.1, 5.0,
    -0.78, 0.06, 3.6, -1.02, 0.02, 4.75, -0.25, 0.1, 5.0
  ]);
  CRANE_GEOS = { whiteGeo, blackGeo, crown, beak, wingWhite, wingBlack };
  return CRANE_GEOS;
}

const CRANE_CFGS = [
  // great flock wheeling around 天柱峰
  { cx: -120, cz: -225, rx: 300, rz: 185, y: 468, phase: 1.18, speed: 0.042, dir: 1, scale: 1.22, wob: 16, flap: 5.2, f: 0.0 },
  { cx: -120, cz: -225, rx: 322, rz: 200, y: 492, phase: 1.33, speed: 0.042, dir: 1, scale: 1.05, wob: 14, flap: 5.6, f: 1.1 },
  { cx: -120, cz: -225, rx: 286, rz: 170, y: 456, phase: 1.45, speed: 0.042, dir: 1, scale: 1.0, wob: 18, flap: 5.0, f: 2.4 },
  { cx: -120, cz: -225, rx: 340, rz: 212, y: 506, phase: 1.62, speed: 0.042, dir: 1, scale: 1.12, wob: 15, flap: 5.4, f: 3.3 },
  { cx: -120, cz: -225, rx: 306, rz: 190, y: 445, phase: 1.78, speed: 0.042, dir: 1, scale: 0.94, wob: 17, flap: 5.8, f: 4.1 },
  { cx: -120, cz: -225, rx: 270, rz: 165, y: 478, phase: 2.02, speed: 0.042, dir: 1, scale: 0.9, wob: 13, flap: 5.1, f: 5.2 },
  { cx: -120, cz: -225, rx: 350, rz: 218, y: 522, phase: 0.86, speed: 0.042, dir: 1, scale: 1.15, wob: 16, flap: 5.5, f: 0.6 },
  // circling the palace
  { cx: -82, cz: -70, rx: 138, rz: 86, y: 312, phase: 0.55, speed: 0.05, dir: 1, scale: 0.82, wob: 8, flap: 6.2, f: 1.4 },
  { cx: -82, cz: -70, rx: 122, rz: 78, y: 332, phase: 1.45, speed: 0.05, dir: 1, scale: 0.76, wob: 7, flap: 6.0, f: 2.8 },
  { cx: -82, cz: -70, rx: 150, rz: 94, y: 296, phase: 2.46, speed: 0.05, dir: -1, scale: 0.8, wob: 8, flap: 6.4, f: 4.0 },
  // pagoda islet
  { cx: 872, cz: -12, rx: 128, rz: 94, y: 206, phase: 1.1, speed: 0.052, dir: 1, scale: 0.84, wob: 8, flap: 5.8, f: 0.3 },
  { cx: 872, cz: -12, rx: 143, rz: 104, y: 236, phase: 1.5, speed: 0.052, dir: 1, scale: 0.78, wob: 9, flap: 6.1, f: 1.9 },
  { cx: 872, cz: -12, rx: 116, rz: 86, y: 190, phase: 2.3, speed: 0.052, dir: -1, scale: 0.74, wob: 7, flap: 5.6, f: 3.2 },
  // lake pair
  { cx: -90, cz: 142, rx: 114, rz: 50, y: 98, phase: 0.8, speed: 0.062, dir: 1, scale: 0.68, wob: 4, flap: 6.8, f: 1.2 },
  { cx: -90, cz: 142, rx: 128, rz: 58, y: 108, phase: 2.2, speed: 0.062, dir: 1, scale: 0.62, wob: 4, flap: 6.6, f: 2.7 },
  // wanderer high over the back ridge
  { cx: 120, cz: -430, rx: 560, rz: 280, y: 560, phase: 1.2, speed: 0.028, dir: -1, scale: 1.5, wob: 22, flap: 4.2, f: 0.5 }
];

class CraneFlock {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'cranes';
    const geos = getCraneGeos();
    this.birds = CRANE_CFGS.map((cfg) => {
      const g = new THREE.Group();
      const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; g.add(m); return m; };
      add(geos.whiteGeo, MATS.craneWhite);
      add(geos.blackGeo, MATS.craneBlack);
      add(geos.crown, MATS.craneRed);
      add(geos.beak, MATS.craneBeak);
      const wingL = new THREE.Group();
      wingL.position.set(0.25, 0.36, 0.55);
      wingL.add(new THREE.Mesh(geos.wingWhite, MATS.craneWhite), new THREE.Mesh(geos.wingBlack, MATS.craneBlack));
      const wingR = new THREE.Group();
      wingR.position.set(0.25, 0.36, -0.55);
      wingR.scale.z = -1;
      wingR.add(new THREE.Mesh(geos.wingWhite, MATS.craneWhite), new THREE.Mesh(geos.wingBlack, MATS.craneBlack));
      g.add(wingL, wingR);
      g.scale.setScalar(cfg.scale * 1.35);
      this.group.add(g);
      return { cfg, g, wingL, wingR };
    });
    scene.add(this.group);
  }
  update(time) {
    for (const b of this.birds) {
      const c = b.cfg;
      const a = c.phase + time * c.speed * c.dir;
      const x = c.cx + Math.cos(a) * c.rx;
      const z = c.cz + Math.sin(a) * c.rz;
      const y = c.y + Math.sin(a * 2.0 + c.f) * c.wob;
      const dx = -Math.sin(a) * c.rx * c.dir;
      const dz = Math.cos(a) * c.rz * c.dir;
      const yaw = Math.atan2(-dz, dx);
      b.g.position.set(x, y, z);
      b.g.rotation.set(0, yaw, c.dir * 0.16 + Math.sin(a * 1.5 + c.f) * 0.06, 'YXZ');
      // flap cycle with occasional glide
      const glide = 0.5 + 0.5 * Math.sin(time * 0.33 + c.f * 2.1);
      const amp = 0.16 + 0.44 * smoothstep(0.25, 0.7, glide);
      const flap = Math.sin(time * c.flap + c.f * 1.7) * amp + 0.12;
      b.wingL.rotation.x = -flap;
      b.wingR.rotation.x = flap;
    }
  }
}

// ===========================================================================
// Drifting peach petals
// ===========================================================================
class PetalSystem {
  constructor(scene) {
    const N = 460;
    const rng = mulberry32(7071);
    const base = new Float32Array(N * 3), params = new Float32Array(N * 4), fall = new Float32Array(N * 3);
    const gt = VILLAGE.giantTree;
    for (let i = 0; i < N; i++) {
      let x, y, z;
      if (i < N * 0.62) {
        // around the giant peach tree
        const a = rng() * 6.28, r = Math.sqrt(rng()) * 62;
        x = gt.x + Math.cos(a) * r * 1.12;
        z = gt.z + Math.sin(a) * r;
        y = 78 + 38 + rng() * 46;
      } else if (i < N * 0.86) {
        // village lanes
        x = 190 + rng() * 240; z = 70 + rng() * 160; y = 82 + rng() * 24;
      } else if (i < N * 0.95) {
        // east islet & west islet peach
        const cfg = i < N * 0.905 ? ISLETS.east : ISLETS.west;
        const px = cfg.cx - (cfg.id === 'east' ? 56 : 32), pz = cfg.cz - (cfg.id === 'east' ? 38 : 0) + 38;
        x = px + (rng() - 0.5) * 34; z = pz + (rng() - 0.5) * 34; y = cfg.topY + 14 + rng() * 22;
      } else {
        // lake shore
        x = -70 + rng() * 160; z = 40 + rng() * 80; y = 62 + rng() * 20;
      }
      base.set([x, y, z], i * 3);
      const side = rng() < 0.5 ? -1 : 1;
      params.set([rng(), 0.022 + rng() * 0.03, -18 - rng() * 55, side * (6 + rng() * 28)], i * 4);
      fall.set([24 + rng() * 34, 4 + rng() * 9, 1.5 + rng() * 1.5], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
    geo.setAttribute('aFall', new THREE.BufferAttribute(fall, 3));
    this.uniforms = {
      uTime: { value: 0 }, uPxScale: { value: 800 }, uOpacity: { value: 1 },
      uColorA: { value: new THREE.Color('#ffe2ea') }, uColorB: { value: new THREE.Color('#ff9fbe') }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
      vertexShader: /* glsl */`
        attribute vec4 aParams;
        attribute vec3 aFall;
        uniform float uTime, uPxScale;
        varying float vAlpha, vRot, vSeed;
        void main() {
          float t = fract(aParams.x + uTime * aParams.y);
          vec3 p = position;
          float sway = smoothstep(0.0, 0.2, t);
          p.x += aParams.z * t + sin(t * 12.0 + aParams.x * 17.0) * aFall.y * sway;
          p.z += aParams.w * t + cos(t * 9.5 + aParams.x * 11.0) * aFall.y * 0.8 * sway;
          p.y -= aFall.x * t;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(aFall.z * uPxScale / max(-mv.z, 6.0), 1.0, 56.0);
          vAlpha = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.84, 1.0, t));
          vRot = aParams.x * 20.0 + uTime * (0.8 + aParams.y * 28.0);
          vSeed = aParams.x;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform float uOpacity;
        uniform vec3 uColorA, uColorB;
        varying float vAlpha, vRot, vSeed;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          // petal: one end round, one end slightly pinched
          q.x += q.y * q.y * 0.55 * (vSeed - 0.5);
          float d = length(q * vec2(1.0, 1.75));
          float a = smoothstep(0.5, 0.2, d);
          if (a < 0.02) discard;
          vec3 col = mix(uColorB, uColorA, smoothstep(0.0, 0.4, 0.5 - d) + 0.3 * vSeed);
          gl_FragColor = vec4(col, a * vAlpha * uOpacity * 0.92);
        }
      `
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    this.points.name = 'peach-petals';
    scene.add(this.points);
  }
  applyTheme(theme) {
    this.uniforms.uOpacity.value = theme.fx.petal;
    if (theme.id === 'moon') {
      this.uniforms.uColorA.value.set('#cdd7f4'); this.uniforms.uColorB.value.set('#a7b6e4');
    } else {
      this.uniforms.uColorA.value.set('#ffcfe0'); this.uniforms.uColorB.value.set('#ff6fa6');
    }
  }
  update(time, camera, renderer) {
    this.uniforms.uTime.value = time;
    this.uniforms.uPxScale.value = camera.projectionMatrix.elements[5] * renderer.domElement.height * 0.5;
  }
}

// ===========================================================================
// Fireflies / spirit motes
// ===========================================================================
class FireflySystem {
  constructor(scene) {
    const N = 170;
    const rng = mulberry32(4848);
    const base = new Float32Array(N * 3), phase = new Float32Array(N), amp = new Float32Array(N * 3), size = new Float32Array(N);
    const zones = [
      [300, 88, 138, 90, 16, 70],      // village
      [-70, 62, 140, 110, 10, 40],     // lake
      [-86, 245, -30, 75, 14, 60],     // temple
      [875, 145, -15, 80, 18, 70],     // pagoda
      [-840, 170, -10, 60, 14, 50]     // west islet
    ];
    for (let i = 0; i < N; i++) {
      const z = zones[i % zones.length];
      const a = rng() * 6.28, r = Math.sqrt(rng());
      base.set([z[0] + Math.cos(a) * r * z[3], z[1] + rng() * z[4], z[2] + Math.sin(a) * r * z[3]], i * 3);
      phase[i] = rng() * 6.28;
      amp.set([3 + rng() * 7, 2 + rng() * 5, 3 + rng() * 7], i * 3);
      size[i] = 2.4 + rng() * 3.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aAmp', new THREE.BufferAttribute(amp, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.uniforms = { uTime: { value: 0 }, uPxScale: { value: 800 }, uOpacity: { value: 0.5 }, uColorA: { value: new THREE.Color('#ffe38a') }, uColorB: { value: new THREE.Color('#c9ff9e') } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aPhase, aSize;
        attribute vec3 aAmp;
        uniform float uTime, uPxScale;
        varying float vBlink, vSeed;
        void main() {
          vec3 p = position;
          float sp = 0.35 + fract(aPhase * 0.37) * 0.5;
          p.x += sin(uTime * sp + aPhase * 1.7) * aAmp.x + sin(uTime * sp * 2.3 + aPhase) * aAmp.x * 0.35;
          p.y += sin(uTime * sp * 0.8 + aPhase * 2.1) * aAmp.y;
          p.z += cos(uTime * sp * 0.9 + aPhase * 1.3) * aAmp.z;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(aSize * uPxScale / max(-mv.z, 6.0), 1.5, 48.0);
          vBlink = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (1.1 + fract(aPhase) * 1.4) + aPhase * 5.0), 2.2);
          vSeed = fract(aPhase * 0.618);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform float uOpacity;
        uniform vec3 uColorA, uColorB;
        varying float vBlink, vSeed;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.75, 1.0, d));
          a += exp(-d * d * 24.0) * 0.9;
          vec3 col = mix(uColorA, uColorB, vSeed);
          gl_FragColor = vec4(col * (1.4 + vBlink), a * vBlink * uOpacity);
        }
      `
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 16;
    this.points.name = 'fireflies';
    scene.add(this.points);
  }
  applyTheme(theme) {
    this.uniforms.uOpacity.value = theme.fx.firefly * 1.1;
  }
  update(time, camera, renderer) {
    this.uniforms.uTime.value = time;
    this.uniforms.uPxScale.value = camera.projectionMatrix.elements[5] * renderer.domElement.height * 0.5;
  }
}

// ===========================================================================
// Public life system
// ===========================================================================
export class LifeSystem {
  constructor(scene) {
    this.people = new PeopleSystem(scene);
    this.cranes = new CraneFlock(scene);
    this.petals = new PetalSystem(scene);
    this.fireflies = new FireflySystem(scene);
  }
  applyTheme(theme) {
    this.people.applyTheme(theme);
    this.petals.applyTheme(theme);
    this.fireflies.applyTheme(theme);
  }
  update(time, camera, renderer) {
    this.people.update(time, camera, renderer);
    this.cranes.update(time);
    this.petals.update(time, camera, renderer);
    this.fireflies.update(time, camera, renderer);
  }
}
