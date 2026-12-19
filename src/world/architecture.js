import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATS, glowTex } from './materials.js';
import { makePlaqueTexture } from '../textures.js';
import { localizePlaque } from '../i18n.js';
import {
  TERRACES, VILLAGE, PAVILION, ZIGZAG, BRIDGE, bridgeDeckPoint, STAIR_PATH,
  ISLETS, EAST_ISLET_TERRACE, WEST_ISLET_TERRACE, LAKE
} from './layout.js';
import { isletTopHeight, terrainHeight } from './terrain.js';
import { clamp, lerp, smoothstep, mulberry32 } from './noise.js';

// ===========================================================================
// Small geometry utilities
// ===========================================================================
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();

function boxGeo(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
}

function cylGeo(rt, rb, h, seg, x = 0, y = 0, z = 0, rot = null, thetaStart = 0, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, thetaStart);
  if (rot) g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rot[0], rot[1], rot[2])));
  g.translate(x, y, z);
  return g;
}

function placeGeo(g, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  return g;
}

function boxBetween(p1, p2, w, h) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const g = new THREE.BoxGeometry(w, h, len);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return g;
}

function mergedMesh(geos, material, opts = {}) {
  if (!geos.length) return null;
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (geos.length > 1) geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  return mesh;
}

function addMerged(group, geos, material, opts) {
  const mesh = mergedMesh(geos, material, opts);
  if (mesh) group.add(mesh);
  return mesh;
}

const plaqueCache = new Map();
let plaqueEdition = 'zh';
function getPlaque(text, width) {
  const label = localizePlaque(text);
  const key = plaqueEdition + '|' + label + '|' + width;
  if (!plaqueCache.has(key)) {
    const tex = makePlaqueTexture(label, plaqueEdition);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
    const geo = new THREE.PlaneGeometry(width, width * 0.375);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.isPlaque = true;
    plaqueCache.set(key, mesh);
  }
  return plaqueCache.get(key).clone();
}

// ===========================================================================
// Lanterns — instanced bodies + one additive glow-points cloud
// ===========================================================================
export class LanternSystem {
  constructor() {
    this.items = [];
    this.group = new THREE.Group();
    this.group.name = 'lanterns';
    this.bodyMesh = null;
    this.haloPoints = null;
    this.haloMat = null;
  }

  add(x, y, z, size = 1.2, opts = {}) {
    this.items.push({
      x, y, z, size,
      body: opts.body !== false,
      halo: opts.halo !== false,
      haloSize: opts.haloSize ?? size * 6.2,
      haloAlpha: opts.haloAlpha ?? 1,
      color: opts.color ?? [1.0, 0.62, 0.3]
    });
  }

  collect(root) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const list = o.userData && o.userData.lanterns;
      if (!list) return;
      for (const l of list) {
        const p = o.localToWorld(new THREE.Vector3(l.x, l.y, l.z));
        this.add(p.x, p.y, p.z, l.size ?? 1.2, l);
      }
    });
  }

  finalize() {
    const items = this.items;
    const bodies = items.filter((i) => i.body);
    // body: ellipsoid red lantern
    const bodyGeo = new THREE.SphereGeometry(1, 10, 8);
    bodyGeo.scale(0.44, 0.5, 0.44);
    const bodyMesh = new THREE.InstancedMesh(bodyGeo, MATS.lantern, Math.max(1, bodies.length));
    // caps + cord + tassel merged into one geometry
    const capParts = [
      cylGeo(0.2, 0.25, 0.13, 8, 0, 0.5, 0),
      cylGeo(0.25, 0.2, 0.13, 8, 0, -0.5, 0),
      cylGeo(0.03, 0.03, 0.36, 4, 0, 0.72, 0),
      cylGeo(0.06, 0.1, 0.44, 5, 0, -0.77, 0)
    ];
    const capGeo = mergeGeometries(capParts, false);
    capParts.forEach((g) => g.dispose());
    const capMesh = new THREE.InstancedMesh(capGeo, MATS.lanternCap, Math.max(1, bodies.length));
    const dummy = new THREE.Object3D();
    bodies.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, (i * 1.37) % 6.28, 0);
      dummy.scale.setScalar(it.size);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, dummy.matrix);
      capMesh.setMatrixAt(i, dummy.matrix);
    });
    bodyMesh.count = bodies.length;
    capMesh.count = bodies.length;
    bodyMesh.instanceMatrix.needsUpdate = true;
    capMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.frustumCulled = false; capMesh.frustumCulled = false;
    bodyMesh.castShadow = false; capMesh.castShadow = false;
    this.bodyMesh = bodyMesh;
    this.group.add(bodyMesh, capMesh);

    // halos
    const halos = items.filter((i) => i.halo);
    const n = halos.length;
    const pos = new Float32Array(n * 3), aSize = new Float32Array(n), aAlpha = new Float32Array(n);
    const aPhase = new Float32Array(n), aColor = new Float32Array(n * 3);
    halos.forEach((it, i) => {
      pos.set([it.x, it.y, it.z], i * 3);
      aSize[i] = it.haloSize;
      aAlpha[i] = it.haloAlpha;
      aPhase[i] = (i * 0.618) % 1 * 6.28;
      aColor.set(it.color, i * 3);
    });
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    hg.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    hg.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1));
    hg.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    hg.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
    this.haloMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPxScale: { value: 800 }, uOpacity: { value: 0.5 } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aSize, aAlpha, aPhase;
        attribute vec3 aColor;
        uniform float uTime, uPxScale;
        varying float vAlpha, vFlick;
        varying vec3 vColor;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vColor = aColor;
          vAlpha = aAlpha;
          vFlick = 0.86 + 0.14 * sin(uTime * (1.3 + aPhase * 0.08) + aPhase * 3.0) + 0.05 * sin(uTime * 6.7 + aPhase * 9.0);
          gl_PointSize = clamp(aSize * uPxScale / max(-mv.z, 2.0), 1.0, 900.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform float uOpacity;
        varying float vAlpha, vFlick;
        varying vec3 vColor;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q) * 2.0;
          float a = exp(-d * d * 4.8) * (1.0 - smoothstep(0.78, 1.0, d));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor * (1.25 + 0.5 * (1.0 - d)), a * vAlpha * uOpacity * vFlick);
        }
      `
    });
    this.haloPoints = new THREE.Points(hg, this.haloMat);
    this.haloPoints.frustumCulled = false;
    this.haloPoints.renderOrder = 20;
    this.group.add(this.haloPoints);
    return this.group;
  }

  applyTheme(theme) {
    if (this.haloMat) this.haloMat.uniforms.uOpacity.value = theme.fx.halo * 1.0;
  }

  update(time, camera, renderer) {
    if (!this.haloMat) return;
    const projY = camera.projectionMatrix.elements[5];
    const hPx = renderer.domElement.height;
    this.haloMat.uniforms.uPxScale.value = projY * hPx * 0.5;
    this.haloMat.uniforms.uTime.value = time;
  }
}

// ===========================================================================
// Roofs
// ===========================================================================
function createHipRoof(opts) {
  const {
    width, depth, height, eave = 2.6, upturn = 2.0, material = MATS.roofGold,
    trimMaterial = MATS.trimGold, tileU = 2.1, tileV = 2.6, trimScale = 1, ornaments = true
  } = opts;
  const group = new THREE.Group();
  const eHW = width / 2 + eave, eHD = depth / 2 + eave;
  const rHW = Math.max(eHW - eHD * 0.95, eHW * 0.36);
  const shapeX = (v) => rHW + (eHW - rHW) * Math.pow(v, 0.92);
  const shapeZ = (v) => eHD * Math.pow(v, 0.9);
  const profY = (v) => height * (1 - Math.pow(v, 1.42));
  const lift = (v, a) => upturn * Math.pow(v, 3.05) * Math.pow(Math.abs(a), 6);

  const verts = [], uvs = [], idx = [];
  function addGrid(nu, nv, fn) {
    const base = verts.length / 3;
    for (let i = 0; i <= nv; i++) {
      for (let j = 0; j <= nu; j++) {
        const p = fn(j / nu, i / nv);
        verts.push(p.x, p.y, p.z); uvs.push(p.u, p.v);
      }
    }
    for (let i = 0; i < nv; i++) {
      for (let j = 0; j < nu; j++) {
        const a = base + i * (nu + 1) + j, b = a + 1, d = a + nu + 1, e = d + 1;
        idx.push(a, b, d, b, e, d);
      }
    }
  }
  const NU = 8, NV = 8;
  // front (+z) & back (-z)
  for (const sz of [1, -1]) {
    addGrid(NU, NV, (u, v) => {
      const a = u * 2 - 1;
      return {
        x: a * shapeX(v), y: profY(v) + lift(v, a), z: sz * shapeZ(v),
        u: (u * 0.5 + 0.5) * eHW / tileU + (sz < 0 ? 0.37 : 0), v: v * eHD / tileV
      };
    });
  }
  // right (+x) & left (-x)
  for (const sx of [1, -1]) {
    addGrid(NU, NV, (u, v) => {
      const a = u * 2 - 1;
      return {
        x: sx * shapeX(v), y: profY(v) + lift(v, a), z: a * shapeZ(v),
        u: (u * 0.5 + 0.5) * eHD / tileU + 0.61, v: v * eHW / tileV
      };
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, material);
  roof.castShadow = true; roof.receiveShadow = true;
  group.add(roof);

  // golden eave outline + hip ridges + main ridge, merged
  const trimGeos = [];
  const trimR = clamp(Math.min(eHW, eHD) * 0.03, 0.12, 0.34) * trimScale;
  {
    const perimeter = [];
    const K = 10;
    const cornerLift = (s) => upturn * Math.pow(Math.abs(s), 6);
    for (let k = 0; k < K; k++) { const u = -1 + 2 * k / K; perimeter.push(new THREE.Vector3(u * eHW, cornerLift(u), eHD)); }
    for (let k = 0; k < K; k++) { const s = 1 - 2 * k / K; perimeter.push(new THREE.Vector3(eHW, cornerLift(s), s * eHD)); }
    for (let k = 0; k < K; k++) { const u = 1 - 2 * k / K; perimeter.push(new THREE.Vector3(u * eHW, cornerLift(u), -eHD)); }
    for (let k = 0; k < K; k++) { const s = -1 + 2 * k / K; perimeter.push(new THREE.Vector3(-eHW, cornerLift(s), s * eHD)); }
    const loop = new THREE.CatmullRomCurve3(perimeter, true, 'catmullrom', 0.3);
    trimGeos.push(new THREE.TubeGeometry(loop, 88, trimR, 5, true));
  }
  // hip ridges
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 9; k++) {
      const v = 0.03 + 0.97 * (k / 9);
      pts.push(new THREE.Vector3(sx * shapeX(v), profY(v) + lift(v, 1) + 0.12, sz * shapeZ(v)));
    }
    trimGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, trimR * 0.72, 4, false));
  }
  // main ridge beam
  if (rHW > 0.35) {
    trimGeos.push(cylGeo(trimR * 1.25, trimR * 1.25, rHW * 2 + trimR * 3.4, 6, 0, height + trimR * 0.72, 0, [0, 0, Math.PI / 2]));
    if (ornaments) {
      for (const sx of [1, -1]) {
        const size = clamp(height * 0.34, 0.7, 2.2) * Math.max(0.7, trimScale);
        const pts = [
          new THREE.Vector3(sx * (rHW + trimR * 2.0), height + trimR * 0.9, 0),
          new THREE.Vector3(sx * (rHW + trimR * 2.3 + 0.25 * size), height + trimR * 0.9 + 0.55 * size, 0),
          new THREE.Vector3(sx * (rHW + trimR * 1.4 + 0.15 * size), height + trimR * 0.9 + 1.05 * size, 0),
          new THREE.Vector3(sx * (rHW + trimR * 1.0), height + trimR * 0.9 + 1.25 * size, 0)
        ];
        trimGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, trimR * 0.8, 4, false));
      }
    }
  } else {
    // pyramidal roof jewel
    const pearl = new THREE.SphereGeometry(trimR * 1.5, 8, 6);
    pearl.translate(0, height + trimR * 1.1, 0);
    trimGeos.push(pearl);
  }
  addMerged(group, trimGeos, trimMaterial);
  group.userData = { eaveHW: eHW, eaveHD: eHD, ridgeHalf: rHW };
  return group;
}

function createOctagonalRoof(opts) {
  const {
    rInner, rOuter, height, upturn = 2.2, material = MATS.roofTeal, trimMaterial = MATS.trimGold,
    trimScale = 1, rings = 9, segsPerSide = 6
  } = opts;
  const group = new THREE.Group();
  const PI = Math.PI, CORNER = PI / 8, STEP = PI / 4;
  const AP = Math.cos(CORNER);
  const rFactor = (th) => {
    let phi = ((th + CORNER) % STEP + STEP) % STEP - CORNER;
    return AP / Math.cos(phi);
  };
  const cornerFactor = (th) => {
    let phi = ((th + CORNER) % STEP + STEP) % STEP - CORNER;
    return Math.pow(Math.abs(phi) / CORNER, 5);
  };
  const SEG = 8 * segsPerSide;
  const verts = [], uvs = [], idx = [];
  const rAt = (w) => rInner + (rOuter - rInner) * Math.pow(w, 0.94);
  const yAt = (w, th) => height * (1 - Math.pow(w, 1.4)) + upturn * Math.pow(w, 3.1) * cornerFactor(th);
  for (let i = 0; i <= rings; i++) {
    const w = i / rings;
    for (let j = 0; j <= SEG; j++) {
      const th = (j / SEG) * PI * 2;
      const r = rAt(w) * rFactor(th);
      verts.push(Math.cos(th) * r, yAt(w, th), Math.sin(th) * r);
      uvs.push((j / SEG) * 11.5, w * 2.3);
    }
  }
  const row = SEG + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < SEG; j++) {
      const a = i * row + j, b = a + 1, d = (i + 1) * row + j, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, material);
  roof.castShadow = true; roof.receiveShadow = true;
  group.add(roof);

  // trim
  const trimR = clamp(rOuter * 0.022, 0.12, 0.32) * trimScale;
  const trimGeos = [];
  const eavePts = [];
  for (let j = 0; j < SEG; j++) {
    const th = (j / SEG) * PI * 2;
    const r = rOuter * rFactor(th);
    eavePts.push(new THREE.Vector3(Math.cos(th) * r, yAt(1, th), Math.sin(th) * r));
  }
  trimGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(eavePts, true, 'catmullrom', 0.3), 96, trimR, 5, true));
  for (let k = 0; k < 8; k++) {
    const th = CORNER + k * STEP;
    const pts = [];
    for (let q = 1; q <= 8; q++) {
      const w = q / 8;
      pts.push(new THREE.Vector3(Math.cos(th) * rAt(w), yAt(w, th) + 0.12, Math.sin(th) * rAt(w)));
    }
    trimGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, trimR * 0.72, 4, false));
    const tip = new THREE.SphereGeometry(trimR * 1.35, 6, 5);
    tip.translate(Math.cos(th) * rOuter, yAt(1, th) + trimR * 0.5, Math.sin(th) * rOuter);
    trimGeos.push(tip);
  }
  addMerged(group, trimGeos, trimMaterial);
  return group;
}

// ===========================================================================
// Windows & doors (merged glow + lattice frame)
// ===========================================================================
function windowPiece(w, h, divX = 2, divY = 3, frameW = 0.22) {
  const glow = new THREE.PlaneGeometry(Math.max(0.2, w - frameW * 1.9), Math.max(0.2, h - frameW * 1.9));
  const frames = [];
  const fd = 0.16;
  frames.push(boxGeo(frameW, h, fd, 0, 0, 0.04));
  frames.push(boxGeo(frameW, h, fd, w / 2 - frameW / 2, 0, 0.04));
  frames.push(boxGeo(frameW, h, fd, -w / 2 + frameW / 2, 0, 0.04));
  frames.push(boxGeo(w, frameW, fd, 0, h / 2 - frameW / 2, 0.04));
  frames.push(boxGeo(w, frameW, fd, 0, -h / 2 + frameW / 2, 0.04));
  for (let i = 1; i < divX; i++) frames.push(boxGeo(frameW * 0.5, h - frameW, fd * 0.85, -w / 2 + (i * w) / divX, 0, 0.07));
  for (let j = 1; j < divY; j++) frames.push(boxGeo(w - frameW, frameW * 0.5, fd * 0.85, 0, -h / 2 + (j * h) / divY, 0.07));
  return { glow, frames };
}

// ===========================================================================
// Halls (palaces, village houses)
// ===========================================================================
function createHall(opts) {
  const {
    w = 26, d = 14, h = 12, roofHeight = 7.5, roofMat = MATS.roofGold,
    columnMat = MATS.columnRed, wallMat = MATS.plaster, platformMat = MATS.stone,
    platformH = 3.0, eave = 2.8, upturn = 2.2, plaque = '', plaqueWidth = null,
    lanterns = 4, lanternSize = 1.35, trimMat = MATS.trimGold, ornament = true,
    plain = false, stepCount = 4, bracketMat = MATS.columnDeep, baseHeight = null
  } = opts;
  const g = new THREE.Group();
  const yLans = [];

  // ---- platform & steps
  const pGeos = [];
  const platBase = baseHeight ?? 0;
  const ph = platformH - platBase;
  pGeos.push(boxGeo(w + 5.2, ph, d + 4.6, 0, platBase + ph / 2, 0));
  pGeos.push(boxGeo(w + 6.0, 0.42, d + 5.4, 0, platformH - 0.2, 0));
  if (platformH - platBase > 2.3) pGeos.push(boxGeo(w + 7.0, 0.55, d + 6.4, 0, platBase + 0.28, 0));
  const sw = Math.min(w * 0.42, 10.5);
  const stepH = platformH / stepCount;
  const stepD = 0.86;
  const frontEdge = (d + 4.6) / 2 + 0.42;
  for (let k = 0; k < stepCount - 1; k++) {
    const topY = platformH - (k + 1) * stepH;
    pGeos.push(boxGeo(sw, topY, stepD * 1.12, 0, topY / 2, frontEdge + stepD * (k + 0.5)));
  }
  addMerged(g, pGeos, platformMat);

  // ---- body & walls
  const baseY = platformH;
  const wallW = w - 2.6, wallD = d - 2.2;
  const wallCenterZ = -0.35;
  const wallFront = wallCenterZ + wallD / 2;
  const wallBack = wallCenterZ - wallD / 2;
  const plaster = new THREE.Mesh(new THREE.BoxGeometry(wallW, h * 0.84, wallD), wallMat);
  plaster.position.set(0, baseY + h * 0.42, wallCenterZ);
  plaster.castShadow = true; plaster.receiveShadow = true;
  g.add(plaster);

  // lower wooden wainscot band on walls
  const bandGeos = [];
  bandGeos.push(boxGeo(wallW + 0.16, 1.0, wallD + 0.16, 0, baseY + 0.55, wallCenterZ));
  const band = new THREE.Mesh(mergeGeometries(bandGeos, false), MATS.woodDark);
  g.add(band);

  // columns
  const colGeos = [];
  const rCol = clamp(w * 0.021, 0.34, 0.66);
  const zCol = d / 2 - 0.38;
  const nx = clamp(Math.round(w / 4.6) + 1, 4, 8);
  const xEdge = w / 2 - 0.62;
  for (let i = 0; i < nx; i++) {
    const x = -xEdge + (2 * xEdge * i) / (nx - 1);
    for (const z of [zCol, -zCol]) {
      colGeos.push(cylGeo(rCol * 0.9, rCol, h, 8, x, baseY + h / 2, z));
    }
  }
  for (const sx of [-1, 1]) {
    for (const z of [-d * 0.17, d * 0.17]) {
      colGeos.push(cylGeo(rCol * 0.9, rCol, h, 8, sx * xEdge, baseY + h / 2, z));
    }
  }
  addMerged(g, colGeos, columnMat);

  // bracket band & beams
  const darkParts = [];
  darkParts.push(boxGeo(w + 0.7, 0.95, d + 0.65, 0, baseY + h - 0.48, 0));
  if (!plain) {
    const n = Math.max(5, Math.round(w / 3.0));
    for (let i = 0; i <= n; i++) {
      const x = -(w / 2 - 0.3) + ((w - 0.6) * i) / n;
      for (const sz of [1, -1]) {
        darkParts.push(boxGeo(0.55, 0.5, 0.9, x, baseY + h - 1.05, sz * (d / 2 - 0.15)));
        darkParts.push(boxGeo(0.38, 0.4, 0.55, x, baseY + h - 1.48, sz * (d / 2 - 0.55)));
      }
    }
    const ns = Math.max(3, Math.round(d / 3.4));
    for (let i = 0; i <= ns; i++) {
      const z = -(d / 2 - 0.5) + ((d - 1.0) * i) / ns;
      for (const sx of [1, -1]) darkParts.push(boxGeo(0.55, 0.8, 0.5, sx * (w / 2 - 0.12), baseY + h - 1.05, z));
    }
  }
  addMerged(g, darkParts, bracketMat);
  // gold accent line under brackets
  const accentGeos = [
    boxGeo(w + 1.0, 0.16, 0.22, 0, baseY + h - 0.86, d / 2 + 0.32),
    boxGeo(w + 1.0, 0.16, 0.22, 0, baseY + h - 0.86, -d / 2 - 0.32),
    boxGeo(0.22, 0.16, d + 0.8, w / 2 + 0.32, baseY + h - 0.86, 0),
    boxGeo(0.22, 0.16, d + 0.8, -w / 2 - 0.32, baseY + h - 0.86, 0)
  ];
  addMerged(g, accentGeos, trimMat);

  // ---- door & windows
  const glowGeos = [], frameGeos = [];
  const doorW = Math.min(w * 0.24, 5.8), doorH = Math.min(h * 0.6, 6.6);
  {
    const piece = windowPiece(doorW, doorH, 2, 4, Math.max(0.24, rCol * 0.48));
    placeGeo(piece.glow, 0, baseY + doorH / 2 + 0.15, wallFront + 0.06);
    glowGeos.push(piece.glow);
    for (const fg of piece.frames) { placeGeo(fg, 0, baseY + doorH / 2 + 0.15, wallFront + 0.06); frameGeos.push(fg); }
    // door posts
    frameGeos.push(boxGeo(0.42, doorH + 0.5, 0.45, -doorW / 2 - 0.15, baseY + doorH / 2 + 0.2, wallFront + 0.18));
    frameGeos.push(boxGeo(0.42, doorH + 0.5, 0.45, doorW / 2 + 0.15, baseY + doorH / 2 + 0.2, wallFront + 0.18));
    frameGeos.push(boxGeo(doorW + 0.8, 0.42, 0.5, 0, baseY + doorH + 0.42, wallFront + 0.18));
  }
  // front flanking windows
  {
    const sideW = Math.min(w * 0.14, 3.0), sideH = Math.min(h * 0.36, 3.6);
    const xs = w > 20 ? [-w * 0.33, w * 0.33, -w * 0.16, w * 0.16] : [-w * 0.32, w * 0.32];
    for (const x of xs) {
      if (Math.abs(x) < doorW * 0.78) continue;
      const piece = windowPiece(sideW, sideH, 2, 3, 0.2);
      placeGeo(piece.glow, x, baseY + h * 0.42, wallFront + 0.05);
      glowGeos.push(piece.glow);
      for (const fg of piece.frames) { placeGeo(fg, x, baseY + h * 0.42, wallFront + 0.05); frameGeos.push(fg); }
    }
  }
  // side windows
  {
    const winH = Math.min(h * 0.34, 3.3), winW = Math.min(d * 0.26, 2.8);
    for (const sx of [-1, 1]) {
      for (const z of [-d * 0.21, d * 0.21]) {
        const piece = windowPiece(winW, winH, 2, 3, 0.2);
        const x = sx * (wallW / 2 + 0.05), y = baseY + h * 0.42, zz = z + wallCenterZ;
        placeGeo(piece.glow, x, y, zz, sx * Math.PI / 2);
        glowGeos.push(piece.glow);
        for (const fg of piece.frames) { placeGeo(fg, x, y, zz, sx * Math.PI / 2); frameGeos.push(fg); }
      }
    }
  }
  // back windows
  if (!plain) {
    const piece = windowPiece(doorW * 0.9, doorH * 0.75, 2, 3, 0.22);
    placeGeo(piece.glow, 0, baseY + h * 0.42, wallBack - 0.05, Math.PI);
    glowGeos.push(piece.glow);
    for (const fg of piece.frames) { placeGeo(fg, 0, baseY + h * 0.42, wallBack - 0.05, Math.PI); frameGeos.push(fg); }
  }
  addMerged(g, glowGeos, MATS.window, { cast: false, receive: false });
  addMerged(g, frameGeos, MATS.woodDark);

  // ---- roof
  const roof = createHipRoof({
    width: w + 0.8, depth: d + 0.8, height: roofHeight, eave, upturn,
    material: roofMat, trimMaterial: trimMat, ornaments: ornament, trimScale: plain ? 0.8 : 1
  });
  const eaveY = baseY + h + 0.32;
  roof.position.y = eaveY;
  g.add(roof);

  // ---- plaque
  if (plaque) {
    const pw = (plaqueWidth ?? clamp(w * 0.3, 5.2, 9.6)) * (plaqueEdition === 'en' ? 1.22 : 1);
    const pq = getPlaque(plaque, pw);
    pq.position.set(0, baseY + h - 1.1, d / 2 + 0.82);
    pq.rotation.x = -0.05;
    g.add(pq);
  }

  // ---- hanging lanterns (front, optionally back)
  const count = lanterns;
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? 0 : lerp(-w * 0.36, w * 0.36, i / (count - 1));
    yLans.push({ x, y: eaveY - 1.0 - lanternSize * 0.55, z: d / 2 + eave - 0.25, size: lanternSize });
  }
  if (!plain) {
    for (const sx of [-1, 1]) yLans.push({ x: sx * (w * 0.2), y: eaveY - 1.0 - lanternSize * 0.5, z: -(d / 2 + eave - 0.3), size: lanternSize * 0.9 });
  }
  g.userData.lanterns = yLans;
  g.userData.eaveY = eaveY;
  return g;
}

// ===========================================================================
// Octagonal pavilions
// ===========================================================================
function createPavilion(opts) {
  const {
    radius = 6.0, height = 8.0, doubleEave = true, roofMat = MATS.roofTeal, plaque = '',
    plaqueWidth = 5.6, stairCount = 3, lanternCount = 4
  } = opts;
  const g = new THREE.Group();
  const lans = [];
  const PI = Math.PI, T0 = PI / 8;

  // plinth (octagon)
  const plinthH = 1.6;
  const pGeos = [
    cylGeo(radius + 2.2, radius + 2.5, plinthH, 8, 0, plinthH / 2, 0, null, T0),
    cylGeo(radius + 2.75, radius + 2.75, 0.3, 8, 0, 0.15, 0, null, T0)
  ];
  // front steps (+z)
  const stepW = Math.min(radius * 0.95, 5.6);
  for (let k = 0; k < stairCount; k++) {
    const topY = plinthH * (1 - (k + 1) / (stairCount + 0.6));
    const z = (radius + 2.55) + 0.55 + k * 0.85;
    if (topY > 0.05) pGeos.push(boxGeo(stepW, topY, 0.9, 0, topY / 2, z));
  }
  addMerged(g, pGeos, MATS.stone);

  const baseY = plinthH;
  const colR = radius * 0.92;
  // columns on 8 corners
  const colGeos = [];
  for (let k = 0; k < 8; k++) {
    const a = T0 + k * PI / 4;
    colGeos.push(cylGeo(0.36, 0.44, height, 8, Math.cos(a) * colR, baseY + height / 2, Math.sin(a) * colR));
  }
  addMerged(g, colGeos, MATS.columnRed);

  // ring beams between columns
  const beamGeos = [];
  for (let k = 0; k < 8; k++) {
    const a0 = T0 + k * PI / 4, a1 = T0 + (k + 1) * PI / 4;
    const p0 = new THREE.Vector3(Math.cos(a0) * colR, baseY + height - 0.45, Math.sin(a0) * colR);
    const p1 = new THREE.Vector3(Math.cos(a1) * colR, baseY + height - 0.45, Math.sin(a1) * colR);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const ang = Math.atan2(dir.x, dir.z);
    beamGeos.push(boxGeo(0.55, 0.75, len + 0.5, (p0.x + p1.x) / 2, p0.y, (p0.z + p1.z) / 2, 0, ang, 0));
    // low balustrade except the +z entrance face (between corners a=3π/8 and 5π/8)
    if (k !== 1) {
      const q0 = new THREE.Vector3(Math.cos(a0) * colR, baseY + 1.05, Math.sin(a0) * colR);
      const q1 = new THREE.Vector3(Math.cos(a1) * colR, baseY + 1.05, Math.sin(a1) * colR);
      const bAng = Math.atan2(q1.x - q0.x, q1.z - q0.z);
      beamGeos.push(boxGeo(0.42, 0.32, len - 0.7, (q0.x + q1.x) / 2, baseY + 1.05, (q0.z + q1.z) / 2, 0, bAng, 0));
      beamGeos.push(boxGeo(0.18, 0.95, len - 0.8, (q0.x + q1.x) / 2, baseY + 0.55, (q0.z + q1.z) / 2, 0, bAng, 0));
    }
  }
  addMerged(g, beamGeos, MATS.woodMid);
  // gold beam accents
  const goldRing = [];
  for (let k = 0; k < 8; k++) {
    const a = T0 + k * PI / 4;
    goldRing.push(boxGeo(0.62, 0.16, 0.62, Math.cos(a) * colR, baseY + height - 0.02, Math.sin(a) * colR));
  }
  addMerged(g, goldRing, MATS.trimGold);

  // inner floor (wood)
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.84, radius * 0.84, 0.16, 8, 1, false, T0), MATS.woodMid);
  floor.position.y = baseY + 0.02;
  g.add(floor);

  let eaveY, roofTopY;
  const glowGeos = [];
  if (doubleEave) {
    eaveY = baseY + height;
    const roof1 = createOctagonalRoof({ rInner: radius * 0.72, rOuter: radius + 3.4, height: 2.8, upturn: 2.5, material: roofMat });
    roof1.position.y = eaveY;
    g.add(roof1);
    const top1 = eaveY + 2.8;
    const drumH = 3.4;
    const drum = new THREE.Mesh(cylGeo(radius * 0.5, radius * 0.58, drumH, 8, 0, 0, 0, null, T0), MATS.woodDark);
    drum.position.y = top1 + drumH / 2 - 0.55;
    g.add(drum);
    // drum windows (4 faces)
    const drumR = radius * 0.57 * Math.cos(PI / 8) + 0.06;
    for (let k = 0; k < 4; k++) {
      const a = k * PI / 2 + PI / 2;
      const ww = radius * 0.42, wh = drumH * 0.58;
      const pl = new THREE.PlaneGeometry(ww, wh);
      const px = Math.cos(a) * drumR, pz = Math.sin(a) * drumR, py = top1 + drumH / 2 - 0.55;
      placeGeo(pl, px, py, pz, PI / 2 - a);
      glowGeos.push(pl);
    }
    const eaveY2 = top1 + drumH - 0.8;
    const roof2 = createOctagonalRoof({ rInner: radius * 0.22, rOuter: radius + 2.5, height: 4.7, upturn: 2.9, material: roofMat });
    roof2.position.y = eaveY2;
    g.add(roof2);
    roofTopY = eaveY2 + 4.7;
  } else {
    eaveY = baseY + height;
    const roof = createOctagonalRoof({ rInner: radius * 0.2, rOuter: radius + 3.1, height: 4.7, upturn: 2.7, material: roofMat });
    roof.position.y = eaveY;
    g.add(roof);
    roofTopY = eaveY + 4.7;
  }
  if (glowGeos.length) addMerged(g, glowGeos, MATS.window, { cast: false, receive: false });

  // finial
  const finGeos = [];
  finGeos.push(cylGeo(0.75, 1.05, 0.7, 8, 0, roofTopY + 0.3, 0));
  finGeos.push(cylGeo(0.16, 0.22, 2.7, 6, 0, roofTopY + 1.9, 0));
  finGeos.push(new THREE.SphereGeometry(0.62, 8, 6).translate(0, roofTopY + 1.05, 0));
  finGeos.push(new THREE.ConeGeometry(0.34, 1.1, 6).translate(0, roofTopY + 3.5, 0));
  addMerged(g, finGeos, MATS.trimGold);

  if (plaque) {
    const pq = getPlaque(plaque, plaqueWidth * (plaqueEdition === 'en' ? 1.28 : 1));
    pq.position.set(0, baseY + height - 1.55, radius * 0.84 + 0.5);
    pq.rotation.x = -0.05;
    g.add(pq);
  }

  // eave lanterns at diagonal corners
  if (lanternCount > 0) {
    for (let k = 0; k < lanternCount; k++) {
      const a = PI / 4 + (k / lanternCount) * PI * 2;
      const r = radius + 2.25;
      lans.push({ x: Math.cos(a) * r, y: eaveY - 1.35, z: Math.sin(a) * r, size: 1.15 });
    }
  }
  g.userData.lanterns = lans;
  g.userData.eaveY = eaveY;
  g.userData.topY = roofTopY;
  if (doubleEave) {
    lans.push({ x: 0, y: roofTopY + 3.6, z: 0, body: false, haloSize: radius * 3.2, haloAlpha: 0.55, color: [1.0, 0.86, 0.68] });
  }
  return g;
}

// ===========================================================================
// Nine-tier octagonal pagoda
// ===========================================================================
function createPagoda() {
  const g = new THREE.Group();
  const lans = [];
  const PI = Math.PI, T0 = PI / 8, AP = Math.cos(PI / 8);
  const N = 9;

  // plinth (two octagonal tiers)
  const plinth = [];
  plinth.push(cylGeo(20.5, 22.5, 3.2, 8, 0, 1.6, 0, null, T0));
  plinth.push(cylGeo(17.6, 18.6, 2.2, 8, 0, 4.1, 0, null, T0));
  addMerged(g, plinth, MATS.stone);
  // front steps (+z)
  const stepGeos = [];
  for (let k = 0; k < 5; k++) {
    const topY = 5.0 - k * 1.0;
    stepGeos.push(boxGeo(8.8, topY, 1.25, 0, topY / 2, 22.4 + k * 1.12));
  }
  addMerged(g, stepGeos, MATS.stoneWarm);

  // balustrade around plinth (skip +z entry & allow three gaps)
  const balGeos = [];
  const ringPts = [];
  for (let k = 0; k < 8; k++) {
    const a0 = T0 + k * PI / 4, a1 = T0 + (k + 1) * PI / 4;
    const r = 20.2;
    const p0 = new THREE.Vector2(Math.cos(a0) * r, Math.sin(a0) * r);
    const p1 = new THREE.Vector2(Math.cos(a1) * r, Math.sin(a1) * r);
    ringPts.push(p0);
    const isEntry = k === 1; // face centered at +z (between 3π/8 and 5π/8)
    if (isEntry) continue;
    const dir = new THREE.Vector3(p1.x - p0.x, 0, p1.y - p0.y);
    const len = dir.length();
    const ang = Math.atan2(dir.x, dir.z);
    const mx = (p0.x + p1.x) / 2, mz = (p0.y + p1.y) / 2;
    balGeos.push(boxGeo(0.4, 2.3, 0.4, p0.x, 3.2 + 1.15, p0.y));
    balGeos.push(boxGeo(0.44, 0.32, len, mx, 3.2 + 2.2, mz, 0, ang, 0));
    balGeos.push(boxGeo(0.3, 0.28, len * 0.8, mx, 3.2 + 1.4, mz, 0, ang, 0));
    balGeos.push(boxGeo(0.34, 0.5, len * 0.82, mx, 3.2 + 0.25, mz, 0, ang, 0));
  }
  addMerged(g, balGeos, MATS.stone);

  const radiusAt = (i) => lerp(13.3, 5.2, Math.pow(i / (N - 1), 0.88));
  const heightAt = (i) => lerp(9.6, 6.5, i / (N - 1));
  const glowGeos = [], frameGeos = [], darkGeos = [];
  let yCur = 5.0;
  let topY = yCur;

  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const rb = radiusAt(i);
    const rNext = i < N - 1 ? radiusAt(i + 1) : rb * 0.9;
    const rt = i < N - 1 ? rNext * 1.06 : rb * 0.82;
    const h = heightAt(i);
    // body
    const body = new THREE.Mesh(cylGeo(rt, rb, h, 8, 0, 0, 0, null, T0), i % 2 === 0 ? MATS.plasterWhite : MATS.plaster);
    body.position.y = yCur + h / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    // corner columns
    const cg = [];
    const rColAvg = (rb + rt) * 0.5 + 0.12;
    for (let k = 0; k < 8; k++) {
      const a = T0 + k * PI / 4;
      cg.push(cylGeo(0.3, lerp(0.46, 0.3, t), h, 6, Math.cos(a) * rColAvg, yCur + h / 2, Math.sin(a) * rColAvg));
    }
    addMerged(g, cg, MATS.columnRed);
    // windows on all 8 faces
    const rFace = (rb + rt) * 0.5 * AP + 0.05;
    const ww = rb * 0.58, wh = h * 0.5;
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4;
      const cx = Math.cos(a) * rFace, cz = Math.sin(a) * rFace;
      const cy = yCur + h * 0.5;
      const piece = windowPiece(ww, wh, 2, 3, Math.max(0.14, 0.2 * (1 - t * 0.35)));
      placeGeo(piece.glow, cx, cy, cz, PI / 2 - a);
      glowGeos.push(piece.glow);
      for (const fg of piece.frames) { placeGeo(fg, cx, cy, cz, PI / 2 - a); frameGeos.push(fg); }
    }
    // lintel bands
    darkGeos.push(cylGeo(rt + 0.35, rt + 0.35, 0.55, 8, 0, yCur + h - 0.2, 0, null, T0));
    // balcony skirt
    darkGeos.push(cylGeo(rb + 1.25, rb + 1.45, 0.6, 8, 0, yCur + h - 0.1, 0, null, T0));

    // roof
    const roofH = lerp(3.1, 2.25, t);
    const rOuter = rb + lerp(5.6, 3.4, t);
    const rInner = i < N - 1 ? radiusAt(i + 1) * 1.08 + 0.25 : 0.75;
    const eaveY = yCur + h - 0.35;
    const roof = createOctagonalRoof({
      rInner, rOuter, height: roofH, upturn: lerp(2.7, 1.95, t),
      material: MATS.roofTeal, trimMaterial: MATS.trimGold, rings: 8, segsPerSide: 5
    });
    roof.position.y = eaveY;
    g.add(roof);
    topY = eaveY + roofH;
    // eave lanterns on lower tiers
    if (i < 4) {
      for (let k = 0; k < 4; k++) {
        const a = PI / 4 + k * PI / 2;
        const rr = rOuter * 0.98;
        lans.push({ x: Math.cos(a) * rr, y: eaveY - 1.2, z: Math.sin(a) * rr, size: lerp(1.45, 1.1, t) });
      }
    }
    yCur = topY - 0.9;
  }

  addMerged(g, glowGeos, MATS.window, { cast: false, receive: false });
  addMerged(g, frameGeos, MATS.woodDark);
  addMerged(g, darkGeos, MATS.columnDeep);

  // ---- finial: lotus seat, pole, rings, glowing pearl, spire
  const fin = [];
  fin.push(cylGeo(2.55, 3.0, 0.8, 8, 0, topY + 0.35, 0, null, T0));
  fin.push(cylGeo(1.75, 2.25, 0.7, 8, 0, topY + 1.0, 0, null, T0));
  fin.push(cylGeo(0.28, 0.38, 11.2, 8, 0, topY + 6.4, 0));
  for (let i = 0; i < 7; i++) {
    const rr = 2.05 - i * 0.15;
    const ring = new THREE.TorusGeometry(rr, 0.24, 5, 12);
    ring.rotateX(PI / 2);
    ring.translate(0, topY + 2.05 + i * 1.05, 0);
    fin.push(ring);
  }
  fin.push(new THREE.ConeGeometry(0.85, 4.2, 8).translate(0, topY + 14.4, 0));
  addMerged(g, fin, MATS.gold);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), MATS.pearl);
  pearl.position.set(0, topY + 11.75, 0);
  g.add(pearl);
  lans.push({ x: 0, y: topY + 11.75, z: 0, body: false, haloSize: 32, haloAlpha: 0.9, color: [1.0, 0.88, 0.7] });
  g.userData.lanterns = lans;
  g.userData.topY = topY + 16.5;
  return g;
}

// ===========================================================================
// South gate (南天门)
// ===========================================================================
function createGate() {
  const g = new THREE.Group();
  const lans = [];
  // platform
  const plat = [
    boxGeo(46, 2.8, 19, 0, 1.4, 0),
    boxGeo(50, 0.6, 23, 0, 0.3, 0),
    boxGeo(49, 0.34, 21, 0, 2.72, 0)
  ];
  for (let k = 0; k < 3; k++) {
    const topY = 2.5 - k * 0.8;
    plat.push(boxGeo(17, topY, 1.0, 0, topY / 2, 9.6 + k * 0.95));
    plat.push(boxGeo(17, topY, 1.0, 0, topY / 2, -9.6 - k * 0.95));
  }
  addMerged(g, plat, MATS.stone);

  const baseY = 2.9;
  const xs = [-16.5, -7.4, 7.4, 16.5];
  const heights = [20.5, 27.5, 27.5, 20.5];
  const colGeos = [];
  xs.forEach((x, i) => {
    colGeos.push(cylGeo(1.05, 1.25, heights[i], 10, x, baseY + 8.5 + heights[i] / 2 - 8.5, 0));
    // stone drums
    colGeos.push(cylGeo(1.9, 2.25, 1.8, 10, x, baseY + 0.9, 0));
    colGeos.push(cylGeo(2.0, 1.8, 0.8, 10, x, baseY + 2.2, 0));
  });
  addMerged(g, colGeos, MATS.columnRed);

  // beams & bracket blocks
  const beamGeos = [];
  // center bay beams
  beamGeos.push(boxGeo(16.8, 1.35, 2.2, 0, baseY + 22.2, 0));
  beamGeos.push(boxGeo(15.4, 1.0, 1.9, 0, baseY + 18.6, 0));
  // side bays beams
  for (const sx of [-1, 1]) {
    beamGeos.push(boxGeo(10.4, 1.15, 2.0, sx * 11.95, baseY + 17.2, 0));
    beamGeos.push(boxGeo(9.6, 0.85, 1.8, sx * 11.95, baseY + 14.2, 0));
  }
  // top plates
  beamGeos.push(boxGeo(18.4, 0.6, 2.8, 0, baseY + 23.55, 0));
  for (const sx of [-1, 1]) beamGeos.push(boxGeo(11.4, 0.55, 2.6, sx * 11.95, baseY + 18.35, 0));
  // brackets
  for (let i = 0; i < 7; i++) {
    const x = -6.6 + i * 2.2;
    beamGeos.push(boxGeo(0.7, 0.65, 2.9, x, baseY + 24.0, 0));
    beamGeos.push(boxGeo(0.45, 0.5, 2.2, x, baseY + 23.0, 0));
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = sx * 11.95 - 4.2 + i * 2.8;
    beamGeos.push(boxGeo(0.6, 0.55, 2.5, x, baseY + 18.8, 0));
  }
  addMerged(g, beamGeos, MATS.columnDeep);

  // gold accents on beams
  const goldGeos = [
    boxGeo(16.6, 0.24, 0.2, 0, baseY + 21.2, 1.22),
    boxGeo(15.2, 0.2, 0.18, 0, baseY + 17.8, 1.08)
  ];
  for (const sx of [-1, 1]) {
    goldGeos.push(boxGeo(10.2, 0.2, 0.18, sx * 11.95, baseY + 16.3, 1.12));
    goldGeos.push(boxGeo(0.24, 6.6, 0.14, sx * (16.5 - 0.6), baseY + 10.5, 1.1));
  }
  goldGeos.push(boxGeo(0.24, 7.6, 0.14, -6.9, baseY + 12.0, 1.1));
  goldGeos.push(boxGeo(0.24, 7.6, 0.14, 6.9, baseY + 12.0, 1.1));
  addMerged(g, goldGeos, MATS.trimGold);

  // roofs
  const roofC = createHipRoof({ width: 14.8, depth: 5.0, height: 4.9, eave: 3.0, upturn: 2.7, material: MATS.roofGold, trimMaterial: MATS.trimGold });
  roofC.position.set(0, baseY + 24.1, 0);
  g.add(roofC);
  for (const sx of [-1, 1]) {
    const roofS = createHipRoof({ width: 8.8, depth: 4.2, height: 3.7, eave: 2.6, upturn: 2.3, material: MATS.roofGold, trimMaterial: MATS.trimGold });
    roofS.position.set(sx * 11.95, baseY + 18.7, 0);
    g.add(roofS);
  }

  // plaque
  const pq = getPlaque('南天门', plaqueEdition === 'en' ? 11.2 : 8.2);
  pq.position.set(0, baseY + 20.2, 1.46);
  pq.rotation.x = -0.04;
  g.add(pq);

  // lanterns
  for (const sx of [-1, 1]) {
    for (const x of [sx * 3.4, sx * 6.0]) lans.push({ x, y: baseY + 22.8, z: 1.9, size: 1.75 });
    lans.push({ x: sx * 11.9, y: baseY + 17.0, z: 1.6, size: 1.45 });
  }
  g.userData.lanterns = lans;
  return g;
}

// ===========================================================================
// Terraces, balustrades & steps
// ===========================================================================
function addBalustrade(geos, x, z, y, halfW, halfD, gaps = {}) {
  // gaps: { front: halfWidth, back: halfWidth }
  const postH = 2.6, postW = 0.44, inset = 0.75;
  const railH = 0.24;
  function run(ax, az, bx, bz, gapHalf = 0, gapCenter = 0.5) {
    // straight run from A to B; if gapHalf>0 leaves an opening around fraction gapCenter
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const segments = [];
    if (gapHalf > 0) {
      const gc = len * gapCenter;
      segments.push([0, Math.max(0, gc - gapHalf)]);
      segments.push([Math.min(len, gc + gapHalf), len]);
    } else segments.push([0, len]);
    for (const [s0, s1] of segments) {
      const L = s1 - s0;
      if (L < 0.8) continue;
      const n = Math.max(1, Math.round(L / 4.0));
      for (let i = 0; i <= n; i++) {
        const t = s0 + (L * i) / n;
        geos.push(boxGeo(postW, postH, postW, ax + ux * t, y + postH / 2, az + uz * t));
        // little cap
        geos.push(boxGeo(postW * 1.35, 0.22, postW * 1.35, ax + ux * t, y + postH + 0.11, az + uz * t));
      }
      const mid = (s0 + s1) / 2;
      const ang = Math.atan2(dx, dz);
      geos.push(boxGeo(postW * 0.85, railH, L, ax + ux * mid, y + postH - 0.45, az + uz * mid, 0, ang, 0));
      geos.push(boxGeo(postW * 0.7, 0.18, L, ax + ux * mid, y + postH * 0.58, az + uz * mid, 0, ang, 0));
    }
  }
  const x0 = x - halfW + inset, x1 = x + halfW - inset, z0 = z - halfD + inset, z1 = z + halfD - inset;
  run(x0, z1, x1, z1, gaps.front ?? 0, 0.5);   // front (+z)
  run(x0, z0, x1, z0, gaps.back ?? 0, 0.5);    // back (-z)
  run(x0, z0, x0, z1, 0);                      // left
  run(x1, z0, x1, z1, 0);                      // right
}

function createTemple(lanterns) {
  const group = new THREE.Group();
  group.name = 'temple';
  const geos = [];
  const balGeos = [];
  for (const t of TERRACES) {
    const h = t.y - t.baseY - 0.45;
    geos.push(boxGeo(t.w, h, t.d, t.x, t.baseY + h / 2, t.z));
    geos.push(boxGeo(t.w + 1.8, 0.45, t.d + 1.8, t.x, t.y - 0.225, t.z));
    // small plinth lip
    geos.push(boxGeo(t.w + 2.8, 0.6, t.d + 2.8, t.x, t.baseY + 0.3, t.z));
    addBalustrade(balGeos, t.x, t.z, t.y, t.w / 2 + 0.3, t.d / 2 + 0.3, { front: 7.2, back: 7.2 });
  }
  addMerged(group, geos, MATS.stoneWarm);
  addMerged(group, balGeos, MATS.stone);

  // Steps between terraces
  const stepGeos = [];
  function addSteps(zStart, zEnd, yStart, yEnd, width, count) {
    for (let i = 1; i <= count; i++) {
      const top = lerp(yStart, yEnd, i / count);
      const z = lerp(zStart, zEnd, (i - 0.5) / count);
      const depth = Math.abs(zEnd - zStart) / count * 1.32;
      const base = yStart - 0.6;
      stepGeos.push(boxGeo(width, top - base, depth, -86, (top + base) / 2, z));
    }
  }
  addSteps(15.6, 6.6, 199.0, 215.0, 12.4, 9);
  addSteps(-16.6, -27.4, 215.0, 231.0, 11.6, 9);
  addMerged(group, stepGeos, MATS.stone);

  // Halls
  const lower = createHall({
    w: 24, d: 12, h: 11.0, roofHeight: 7.2, roofMat: MATS.roofGold, plaque: '承露殿',
    lanterns: 4, lanternSize: 1.35, platformH: 3.0, eave: 2.7, upturn: 2.35
  });
  lower.position.set(-86, 199.0, 29);
  group.add(lower);

  const mid = createHall({
    w: 28, d: 14, h: 12.5, roofHeight: 8.0, roofMat: MATS.roofGold, plaque: '紫宸殿',
    lanterns: 6, lanternSize: 1.4, platformH: 3.2, eave: 2.9, upturn: 2.5
  });
  mid.position.set(-86, 215.0, -6);
  group.add(mid);

  const upper = createHall({
    w: 34, d: 16, h: 15.0, roofHeight: 10.2, roofMat: MATS.roofGold, plaque: '天阙宫', plaqueWidth: 10.5,
    lanterns: 6, lanternSize: 1.6, platformH: 3.6, eave: 3.3, upturn: 3.0, stepCount: 5
  });
  upper.position.set(-86, 231.0, -43);
  group.add(upper);

  // flanking twin pavilions on the upper terrace
  for (const sx of [-1, 1]) {
    const pv = createPavilion({
      radius: 4.5, height: 7.0, doubleEave: true, roofMat: MATS.roofTeal,
      plaqueWidth: 4.2, lanternCount: 4
    });
    pv.position.set(-86 + sx * 29, 231.0, -36);
    group.add(pv);
  }

  group.userData.lanterns = [];
  return group;
}

// ===========================================================================
// Stairway (云梯)
// ===========================================================================
const STAIR_INFO = (() => {
  const pts = STAIR_PATH;
  let horiz = 0;
  for (let i = 1; i < pts.length; i++) horiz += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return { horiz, rise: pts[pts.length - 1].y - pts[0].y };
})();

export function stairSample(s, side = 0) {
  const pts = STAIR_PATH;
  const N = pts.length;
  const f = clamp(s, 0.0001, 0.9999) * (N - 1);
  const i = Math.floor(f), k = f - i;
  const a = pts[i], b = pts[Math.min(N - 1, i + 1)];
  const ta = pts[Math.max(0, i - 1)], tb = pts[Math.min(N - 1, i + 2)];
  let dx = tb.x - ta.x, dz = tb.z - ta.z;
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const rx = -dz, rz = dx;
  return {
    x: lerp(a.x, b.x, k) + rx * side,
    y: lerp(a.y, b.y, k),
    z: lerp(a.z, b.z, k) + rz * side,
    yaw: Math.atan2(dx, dz), dx, dz, rx, rz
  };
}

function createStairway() {
  const group = new THREE.Group();
  group.name = 'cloud-stair';
  const lans = [];
  const { horiz, rise } = STAIR_INFO;
  const N = Math.round(rise / 0.4);
  const W = 8.4;
  const dummy = new THREE.Object3D();
  const stepGeo = new THREE.BoxGeometry(1, 1, 1);
  const steps = new THREE.InstancedMesh(stepGeo, MATS.stone, N);
  steps.castShadow = true; steps.receiveShadow = true;
  const stepDepth = (horiz / N) * 1.3;
  for (let i = 0; i < N; i++) {
    const s = (i + 0.5) / N;
    const p = stairSample(s);
    dummy.position.set(p.x, p.y - 0.82, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(W, 1.66, stepDepth);
    dummy.updateMatrix();
    steps.setMatrixAt(i, dummy.matrix);
  }
  steps.instanceMatrix.needsUpdate = true;
  steps.frustumCulled = false;
  group.add(steps);

  // balustrades
  const railGeos = [];
  const postEvery = 8;
  for (const side of [-1, 1]) {
    let prev = null;
    for (let i = 0; i <= N; i += postEvery) {
      const s = Math.min(0.9998, i / N);
      const p = stairSample(s, side * (W / 2 - 0.28));
      railGeos.push(boxGeo(0.46, 2.7, 0.46, p.x, p.y + 1.35, p.z, 0, p.yaw, 0));
      railGeos.push(boxGeo(0.64, 0.22, 0.64, p.x, p.y + 2.8, p.z, 0, p.yaw, 0));
      const top = new THREE.Vector3(p.x, p.y + 2.45, p.z);
      const mid = new THREE.Vector3(p.x, p.y + 1.15, p.z);
      if (prev) {
        railGeos.push(boxBetween(prev.top, top, 0.24, 0.24));
        railGeos.push(boxBetween(prev.mid, mid, 0.18, 0.18));
      }
      prev = { top, mid };
    }
  }
  addMerged(group, railGeos, MATS.stoneWarm);

  // lantern posts alternating sides
  const postGeos = [];
  const lanternSpots = [0.045, 0.15, 0.26, 0.37, 0.48, 0.59, 0.7, 0.81, 0.91, 0.972];
  lanternSpots.forEach((s, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const p = stairSample(s, side * 5.6);
    const hPost = 5.4;
    postGeos.push(boxGeo(0.4, hPost, 0.4, p.x, p.y + hPost / 2, p.z, 0, p.yaw, 0));
    // arm toward the stair
    const armLen = 1.5;
    const ax = p.x + p.rx * (-side) * armLen * 0.5, az = p.z + p.rz * (-side) * armLen * 0.5;
    const armAng = Math.atan2(-side * p.rx, -side * p.rz);
    postGeos.push(boxGeo(0.24, 0.24, armLen, ax, p.y + hPost - 0.12, az, 0, armAng, 0));
    lans.push({ x: p.x + p.rx * (-side) * (armLen - 0.2), y: p.y + hPost - 1.25, z: p.z + p.rz * (-side) * (armLen - 0.2), size: 1.5 });
  });
  addMerged(group, postGeos, MATS.columnDeep);
  group.userData.lanterns = lans;
  return group;
}

// ===========================================================================
// Bridges
// ===========================================================================
function createMainBridge() {
  const group = new THREE.Group();
  group.name = 'sky-bridge';
  const lans = [];
  const N = 42;
  const W = BRIDGE.width;
  const slabGeos = [], railGeos = [];
  const up = new THREE.Vector3(0, 1, 0);
  // main-side landing apron
  const apron = mergedMesh([
    boxGeo(26, 2.6, 23, 638, 61.8, 38),
    boxGeo(28, 0.4, 25, 638, 63.05, 38)
  ], MATS.stoneWarm);
  group.add(apron);

  const frames = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = bridgeDeckPoint(t);
    const p0 = bridgeDeckPoint(Math.max(0, t - 0.004));
    const p1 = bridgeDeckPoint(Math.min(1, t + 0.004));
    const fwd = new THREE.Vector3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z).normalize();
    const X = new THREE.Vector3().crossVectors(up, fwd).normalize();
    const Y = new THREE.Vector3().crossVectors(fwd, X).normalize();
    frames.push({ p: new THREE.Vector3(p.x, p.y, p.z), X, Y, Z: fwd, yaw: p.yaw });
  }
  for (let i = 0; i < N; i++) {
    const a = frames[i], b = frames[i + 1];
    const mid = new THREE.Vector3().addVectors(a.p, b.p).multiplyScalar(0.5);
    const fwd = new THREE.Vector3().subVectors(b.p, a.p);
    const len = fwd.length();
    const Zn = fwd.clone().normalize();
    const X = new THREE.Vector3().crossVectors(up, Zn).normalize();
    const Y = new THREE.Vector3().crossVectors(Zn, X).normalize();
    const m = new THREE.Matrix4().makeBasis(X, Y, Zn);
    // slab
    const slab = new THREE.BoxGeometry(W, 0.85, len * 1.08);
    m.setPosition(mid.clone().addScaledVector(Y, -0.42));
    slab.applyMatrix4(m);
    slabGeos.push(slab);
    // side fascia
    for (const sx of [-1, 1]) {
      const f = new THREE.BoxGeometry(0.7, 1.5, len * 1.08);
      const mm = new THREE.Matrix4().makeBasis(X, Y, Zn);
      mm.setPosition(mid.clone().addScaledVector(Y, -0.9).addScaledVector(X, sx * (W / 2 - 0.1)));
      f.applyMatrix4(mm);
      slabGeos.push(f);
    }
  }
  addMerged(group, slabGeos, MATS.stone);

  // railings
  for (const side of [-1, 1]) {
    let prevTop = null, prevMid = null;
    const postStep = 2;
    for (let i = 0; i <= N; i += postStep) {
      const t = i / N;
      const f = frames[i];
      const off = side * (W / 2 - 0.36);
      const base = f.p.clone().addScaledVector(f.X, off);
      // post upright in world Y
      railGeos.push(boxGeo(0.44, 2.8, 0.44, base.x, base.y + 1.4, base.z, 0, f.yaw, 0));
      railGeos.push(boxGeo(0.64, 0.22, 0.64, base.x, base.y + 2.91, base.z, 0, f.yaw, 0));
      const top = base.clone(); top.y += 2.5;
      const midR = base.clone(); midR.y += 1.15;
      if (prevTop) {
        railGeos.push(boxBetween(prevTop, top, 0.24, 0.26));
        railGeos.push(boxBetween(prevMid, midR, 0.18, 0.2));
      }
      prevTop = top; prevMid = midR;
    }
  }
  addMerged(group, railGeos, MATS.stoneWarm);

  // lanterns along the bridge
  const postGeos = [];
  for (let i = 1; i < N; i += 5) {
    const side = (i / 5) % 2 === 0 ? -1 : 1;
    const f = frames[i];
    const off = side * (W / 2 - 0.15);
    const base = f.p.clone().addScaledVector(f.X, off);
    const h = 4.4;
    postGeos.push(boxGeo(0.34, h, 0.34, base.x, base.y + h / 2, base.z, 0, f.yaw, 0));
    const inX = f.X.clone().multiplyScalar(-side * 1.4);
    postGeos.push(boxGeo(1.4, 0.22, 0.22, base.x + inX.x * 0.5, base.y + h - 0.1, base.z + inX.z * 0.5, 0, f.yaw, 0));
    lans.push({ x: base.x + inX.x, y: base.y + h - 1.15, z: base.z + inX.z, size: 1.5 });
  }
  addMerged(group, postGeos, MATS.columnDeep);
  // second (east) landing
  const eastLand = mergedMesh([
    boxGeo(24, 5.0, 22, 770, 126.5, 12),
    boxGeo(26, 0.45, 24, 770, 128.95, 12)
  ], MATS.stoneWarm);
  group.add(eastLand);
  group.userData.lanterns = lans;
  return group;
}

function createZigzagBridge() {
  const group = new THREE.Group();
  group.name = 'zigzag-bridge';
  const lans = [];
  const geos = [], railGeos = [], posts = [];
  const pts = ZIGZAG.points, W = ZIGZAG.width, deckY = ZIGZAG.y;
  const postGeos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const ux = dx / len, uz = dz / len;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    // deck slabs (slight overlap at bends)
    geos.push(boxGeo(W, 0.62, len + W * 0.86, mx, deckY - 0.31, mz, 0, ang, 0));
    // pier at start
    posts.push(cylGeo(1.1, 1.5, 22, 7, ax, deckY - 11.4, az));
    // railings both sides
    for (const side of [-1, 1]) {
      const nx = -uz * side, nz = ux * side;
      const off = W / 2 - 0.22;
      const sx = ax + nx * off, sz = az + nz * off;
      const ex = bx + nx * off, ez = bz + nz * off;
      // skip inner rail at a bend? keep for simplicity, corner posts overlap naturally
      const n = Math.max(1, Math.round(len / 2.4));
      for (let k = 0; k <= n; k++) {
        const x = lerp(sx, ex, k / n), z = lerp(sz, ez, k / n);
        railGeos.push(boxGeo(0.34, 2.0, 0.34, x, deckY + 1.0, z, 0, ang, 0));
        railGeos.push(boxGeo(0.48, 0.16, 0.48, x, deckY + 2.06, z, 0, ang, 0));
      }
      railGeos.push(boxGeo(0.22, 0.2, len, (sx + ex) / 2, deckY + 1.82, (sz + ez) / 2, 0, ang, 0));
      railGeos.push(boxGeo(0.16, 0.16, len, (sx + ex) / 2, deckY + 0.95, (sz + ez) / 2, 0, ang, 0));
    }
  }
  posts.push(cylGeo(1.3, 1.7, 22, 7, pts[pts.length - 1][0], deckY - 11.4, pts[pts.length - 1][1]));
  addMerged(group, geos, MATS.stone);
  addMerged(group, railGeos, MATS.stoneWarm);
  addMerged(group, posts, MATS.stoneBlue);
  // lantern poles at bends
  const spots = [1, 2, 3];
  for (const idx of spots) {
    const [x, z] = pts[idx];
    const side = idx % 2 === 0 ? 1 : -1;
    postGeos.push(boxGeo(0.28, 4.4, 0.28, x, deckY + 2.2, z));
    postGeos.push(boxGeo(0.9, 0.2, 0.2, x + side * 0.4, deckY + 4.35, z));
    lans.push({ x: x + side * 0.85, y: deckY + 3.2, z, size: 1.25 });
  }
  addMerged(group, postGeos, MATS.columnDeep);
  group.userData.lanterns = lans;
  return group;
}

// ===========================================================================
// Lake islet + pavilion
// ===========================================================================
function createLakePavilion() {
  const group = new THREE.Group();
  group.name = 'lake-pavilion';
  const cfg = { cx: PAVILION.x, cz: PAVILION.z, rx: 12.5, rz: 12.5, topY: 52.7, depth: 0, seed: 9.2, wobble: 0.1 };
  // flat-shaded rock base poking out of the lake
  const rockGeos = [];
  const r1 = new THREE.DodecahedronGeometry(13.2, 1);
  r1.scale(1.12, 0.42, 1.04); r1.translate(PAVILION.x, 46.0, PAVILION.z);
  const r2 = new THREE.DodecahedronGeometry(8.2, 0);
  r2.scale(1.0, 0.62, 1.1); r2.rotateY(0.8); r2.translate(PAVILION.x + 8.5, 48.0, PAVILION.z - 5);
  const r3 = new THREE.DodecahedronGeometry(6.6, 0);
  r3.scale(1.0, 0.6, 1.0); r3.rotateY(2.1); r3.translate(PAVILION.x - 8.2, 47.6, PAVILION.z + 5.5);
  addMerged(group, [r1, r2, r3], MATS.rock);
  // octagonal stone floor
  const floor = new THREE.Mesh(cylGeo(10.4, 11.2, 1.8, 8, 0, 0, 0, null, Math.PI / 8), MATS.stone);
  floor.position.set(PAVILION.x, 52.2 - 0.9, PAVILION.z);
  floor.receiveShadow = true; floor.castShadow = true;
  group.add(floor);
  // small step from zigzag bridge end
  const step = new THREE.Mesh(boxGeo(5.4, 0.55, 3.4, -86.8, 51.5, 135.2), MATS.stoneWarm);
  group.add(step);
  const pv = createPavilion({
    radius: 6.3, height: 7.8, doubleEave: true, roofMat: MATS.roofTeal,
    plaque: '映月亭', plaqueWidth: 5.4, stairCount: 3, lanternCount: 4
  });
  pv.position.set(PAVILION.x, 52.2, PAVILION.z);
  pv.rotation.y = 1.78;
  group.add(pv);
  group.userData.lanterns = [];
  return group;
}

// ===========================================================================
// Village houses, fields & fences
// ===========================================================================
function createVillage(lanterns) {
  const group = new THREE.Group();
  group.name = 'village';
  const padY = VILLAGE.pad.y;
  for (const h of VILLAGE.houses) {
    if (h.kind === 'pavilion') {
      const pv = createPavilion({
        radius: 4.2, height: 5.8, doubleEave: false, roofMat: MATS.roofInk,
        plaque: '', stairCount: 2, lanternCount: 4
      });
      pv.position.set(h.x, padY, h.z);
      pv.rotation.y = h.rot;
      group.add(pv);
    } else if (h.kind === 'hall') {
      const hall = createHall({
        w: h.w, d: h.d, h: h.h, roofHeight: 6.4, roofMat: MATS.roofGray, columnMat: MATS.columnRed,
        wallMat: MATS.plasterWhite, platformMat: MATS.stoneWarm, platformH: 2.2, eave: 2.2, upturn: 1.9,
        plaque: h.plaque || '', lanterns: 4, lanternSize: 1.2, trimMat: MATS.trimCopper, plaqueWidth: 6.4
      });
      hall.position.set(h.x, padY, h.z);
      hall.rotation.y = h.rot;
      group.add(hall);
    } else {
      const hall = createHall({
        w: h.w, d: h.d, h: h.h, roofHeight: 5.0, roofMat: h.w > 16 ? MATS.roofGray : MATS.roofInk,
        columnMat: MATS.woodMid, wallMat: MATS.plasterWhite, platformMat: MATS.stoneWarm,
        platformH: 1.5, eave: 1.9, upturn: 1.7, plaque: '', lanterns: 2, lanternSize: 1.05,
        trimMat: MATS.trimCopper, bracketMat: MATS.woodDark, plain: true, stepCount: 3
      });
      hall.position.set(h.x, padY, h.z);
      hall.rotation.y = h.rot;
      group.add(hall);
    }
  }

  // low courtyard walls / fences around the main house
  const fenceGeos = [];
  function fence(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const n = Math.round(len / 3.4);
    for (let i = 0; i <= n; i++) {
      fenceGeos.push(cylGeo(0.11, 0.14, 1.9, 5, lerp(ax, bx, i / n), 0.95, lerp(az, bz, i / n)));
    }
    fenceGeos.push(boxGeo(0.12, 0.13, len, (ax + bx) / 2, 1.55, (az + bz) / 2, 0, ang, 0));
    fenceGeos.push(boxGeo(0.12, 0.13, len, (ax + bx) / 2, 0.95, (az + bz) / 2, 0, ang, 0));
  }
  // coordinates are world xz, y relative handled by translating mesh to padY
  fence(252, 144, 252, 172); fence(252, 172, 282, 172); fence(252, 144, 262, 144);
  fence(314, 176, 314, 203); fence(346, 176, 346, 200); fence(314, 200, 330, 200);
  const fences = mergedMesh(fenceGeos, MATS.bamboo);
  fences.position.y = padY;
  group.add(fences);

  // crop fields (instanced rows)
  const rng = mulberry32(6060);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (const f of VILLAGE.fields) {
    const soil = new THREE.Mesh(boxGeo(f.w + 1.2, 0.35, f.d + 1.2, f.x, padY + 0.12, f.z, 0, f.rot, 0), new THREE.MeshStandardMaterial({ color: '#5e4c37', roughness: 1 }));
    soil.receiveShadow = true;
    group.add(soil);
    const rows = Math.floor(f.d / 1.5), perRow = Math.floor(f.w / 1.15);
    const mat = f.kind === 'rapeseed' ? MATS.cropGold : MATS.cropGreen;
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, rows * perRow);
    inst.castShadow = true; inst.receiveShadow = true;
    let idx = 0;
    const cosR = Math.cos(f.rot), sinR = Math.sin(f.rot);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < perRow; c++) {
        const lx = -f.w / 2 + 0.7 + c * (f.w - 1.2) / (perRow - 1);
        const lz = -f.d / 2 + 0.85 + r * (f.d - 1.6) / Math.max(1, rows - 1);
        const wx = f.x + lx * cosR + lz * sinR;
        const wz = f.z - lx * sinR + lz * cosR;
        if (f.kind === 'rapeseed') {
          const s = 0.62 + rng() * 0.28;
          dummy.position.set(wx, padY + 0.42 + s * 0.72, wz);
          dummy.rotation.set(0, rng() * 6.28, 0);
          dummy.scale.set(s * 0.92, s * 1.35, s * 0.92);
          col.setHSL(0.135 + rng() * 0.025, 0.72 + rng() * 0.12, 0.52 + rng() * 0.1);
        } else {
          const s = 0.72 + rng() * 0.24;
          dummy.position.set(wx, padY + 0.45 + s * 0.42, wz);
          dummy.rotation.set(0, rng() * 6.28, 0);
          dummy.scale.set(s * 1.05, s * 0.72, s * 1.05);
          col.setHSL(0.28 + rng() * 0.04, 0.38 + rng() * 0.14, 0.38 + rng() * 0.1);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        inst.setColorAt(idx, col);
        idx++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }
  return group;
}

// ===========================================================================
// Pagoda islet complex & west islet pavilion
// ===========================================================================
function createEastIsletComplex(lanterns) {
  const group = new THREE.Group();
  group.name = 'east-islet-complex';
  const T = EAST_ISLET_TERRACE;
  // octagonal terrace
  const geos = [];
  geos.push(cylGeo(T.r + 1.2, T.r + 3.2, 9.0, 8, T.x, T.y - 4.5, T.z, null, Math.PI / 8));
  geos.push(cylGeo(T.r + 2.0, T.r + 2.0, 0.6, 8, T.x, T.y - 2.2, T.z, null, Math.PI / 8));
  addMerged(group, geos, MATS.stoneWarm);
  // balustrade ring around terrace
  const balGeos = [];
  const R = T.r - 1.4, PI = Math.PI, T0 = PI / 8;
  for (let k = 0; k < 8; k++) {
    const a0 = T0 + k * PI / 4, a1 = T0 + (k + 1) * PI / 4;
    const p0 = new THREE.Vector2(T.x + Math.cos(a0) * R, T.z + Math.sin(a0) * R);
    const p1 = new THREE.Vector2(T.x + Math.cos(a1) * R, T.z + Math.sin(a1) * R);
    // skip two faces near the SW landing: find face direction angle (mid)
    const midA = ((a0 + a1) / 2 + PI * 2) % (PI * 2);
    // Landing lies to the west-southwest (~ -1.28 rad from center in xz: atan2(z,x) ≈ 0.29? world dir (-106, +32) -> angle 2.85 rad)
    // entry faces centered at PI/2 - ? Let's just skip faces whose midpoint is within 0.5 rad of direction to landing.
    const dirLanding = Math.atan2(28, -84) + PI * 2; // direction from terrace centre to landing
    if (Math.abs(((midA - dirLanding + PI * 3) % (PI * 2)) - PI) < 0.5) continue;
    const len = p0.distanceTo(p1);
    const ang = Math.atan2(p1.x - p0.x, p1.y - p0.y);
    const mx = (p0.x + p1.x) / 2, mz = (p0.y + p1.y) / 2;
    balGeos.push(boxGeo(0.46, 2.7, 0.46, p0.x, T.y + 1.35, p0.y));
    balGeos.push(boxGeo(0.66, 0.22, 0.66, p0.x, T.y + 2.81, p0.y));
    balGeos.push(boxGeo(0.38, 0.25, len, mx, T.y + 2.4, mz, 0, ang, 0));
    balGeos.push(boxGeo(0.24, 0.2, len, mx, T.y + 1.15, mz, 0, ang, 0));
  }
  // entry posts
  addMerged(group, balGeos, MATS.stone);
  // Pagoda facing the landing
  const pag = createPagoda();
  pag.position.set(T.x, T.y, T.z);
  pag.rotation.y = Math.atan2(-84, 28);
  pag.scale.setScalar(1.1);
  group.add(pag);

  // walkway slabs from the landing to the pagoda stair foot
  const walkGeos = [];
  const A = new THREE.Vector3(778, 129.0, 10), B = new THREE.Vector3(833.5, T.y, -8.0);
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const t0 = (i + 0.5) / segs;
    const p = new THREE.Vector3().lerpVectors(A, B, t0);
    const dx = B.x - A.x, dz = B.z - A.z;
    const ang = Math.atan2(dx, dz);
    const len = Math.hypot(dx, dz) / segs * 1.14;
    walkGeos.push(boxGeo(7.2, 2.2, len, p.x, p.y - 1.05, p.z, 0, ang, 0));
  }
  addMerged(group, walkGeos, MATS.stoneWarm);
  // walkway rails
  const wr = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const p = new THREE.Vector3().lerpVectors(A, B, t);
    const dx = (B.x - A.x), dz = (B.z - A.z), l = Math.hypot(dx, dz);
    const nx = -dz / l, nz = dx / l;
    for (const s of [-1, 1]) {
      wr.push(boxGeo(0.34, 2.0, 0.34, p.x + nx * 3.2 * s, p.y + 1.0, p.z + nz * 3.2 * s));
    }
  }
  addMerged(group, wr, MATS.stone);
  return group;
}

function createWestIsletComplex(lanterns) {
  const group = new THREE.Group();
  group.name = 'west-islet-complex';
  const T = WEST_ISLET_TERRACE;
  const geos = [];
  geos.push(cylGeo(T.r + 1.0, T.r + 2.8, 8.0, 8, T.x, T.y - 4.0, T.z, null, Math.PI / 8));
  addMerged(group, geos, MATS.stoneWarm);
  // balustrade ring
  const PI = Math.PI, T0 = PI / 8, R = T.r - 1.2;
  const bal = [];
  for (let k = 0; k < 8; k++) {
    const a0 = T0 + k * PI / 4, a1 = T0 + (k + 1) * PI / 4;
    if (k === 1) continue; // +z entrance
    const p0 = new THREE.Vector2(T.x + Math.cos(a0) * R, T.z + Math.sin(a0) * R);
    const p1 = new THREE.Vector2(T.x + Math.cos(a1) * R, T.z + Math.sin(a1) * R);
    const len = p0.distanceTo(p1);
    const ang = Math.atan2(p1.x - p0.x, p1.y - p0.y);
    const mx = (p0.x + p1.x) / 2, mz = (p0.y + p1.y) / 2;
    bal.push(boxGeo(0.42, 2.4, 0.42, p0.x, T.y + 1.2, p0.y));
    bal.push(boxGeo(0.6, 0.2, 0.6, p0.x, T.y + 2.5, p0.y));
    bal.push(boxGeo(0.34, 0.24, len, mx, T.y + 2.15, mz, 0, ang, 0));
    bal.push(boxGeo(0.22, 0.18, len, mx, T.y + 1.05, mz, 0, ang, 0));
  }
  addMerged(group, bal, MATS.stone);
  const pv = createPavilion({
    radius: 7.0, height: 9.0, doubleEave: true, roofMat: MATS.roofTeal,
    plaque: '瀛洲台', plaqueWidth: 6.2, stairCount: 4, lanternCount: 4
  });
  pv.position.set(T.x, T.y, T.z);
  pv.rotation.y = 0.12;
  group.add(pv);
  // stone approach steps toward the south edge
  const steps = [];
  for (let k = 0; k < 5; k++) {
    const top = T.y - (k + 1) * 0.9;
    steps.push(boxGeo(7.2, 1.4, 1.25, T.x + 0.8, top - 0.7, T.z + T.r + 2.2 + k * 1.1));
  }
  addMerged(group, steps, MATS.stoneWarm);
  return group;
}

// ===========================================================================
// Public builder
// ===========================================================================
export function createArchitecture(scene, lanterns, lang = 'zh') {
  plaqueEdition = lang === 'en' ? 'en' : 'zh';
  const root = new THREE.Group();
  root.name = 'architecture';

  // 1. temple complex
  root.add(createTemple(lanterns));
  // 2. gate
  const gate = createGate();
  gate.position.set(-100, 64.0, 358);
  root.add(gate);
  // 3. cloud stair
  root.add(createStairway());
  // 4. lake pavilion + zigzag bridge
  root.add(createLakePavilion());
  root.add(createZigzagBridge());
  // 5. sky bridge + east pagoda islet
  root.add(createMainBridge());
  root.add(createEastIsletComplex(lanterns));
  // 6. west islet
  root.add(createWestIsletComplex(lanterns));
  // 7. peach village
  root.add(createVillage(lanterns));

  scene.add(root);
  return root;
}
