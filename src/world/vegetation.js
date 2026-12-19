import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATS } from './materials.js';
import {
  ISLAND, ISLETS, VILLAGE, islandEdgePoint, isletBoundary, isletEdgePoint, LAKE, PAVILION
} from './layout.js';
import {
  terrainHeight, terrainGradient, isClearGround, lakeDistance, padInfo, streamInfo, stairInfo, islandFactor,
  isletTopHeight, isletEdgeInfo
} from './terrain.js';
import { mulberry32, clamp, lerp, smoothstep, fbm2 } from './noise.js';

function tubeBetween(p0, p1, r0, r1, radial = 6) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return g;
}

function mergeAll(geos) {
  // PolyhedronGeometry (icosahedron) is non-indexed while cylinders are indexed;
  // normalise everything to non-indexed before merging.
  const converted = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(converted, false);
  const seen = new Set();
  for (const g of [...converted, ...geos]) { if (!seen.has(g)) { seen.add(g); g.dispose(); } }
  return merged;
}

function makeMesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Giant peach tree — the heart of 桃源
// ---------------------------------------------------------------------------
function createGiantPeachTree(x, z, baseY) {
  const group = new THREE.Group();
  group.name = 'giant-peach-tree';
  group.position.set(x, baseY, z);
  const rng = mulberry32(8881);
  const wood = [];
  const clusters = [];

  function grow(start, dir, len, r0, r1, depth) {
    const pts = [start.clone()];
    const cur = start.clone();
    const d = dir.clone().normalize();
    const SEG = 3;
    for (let k = 1; k <= SEG; k++) {
      const bend = depth === 0 ? 0.05 : 0.14;
      d.x += (rng() - 0.5) * bend * 2;
      d.z += (rng() - 0.5) * bend * 2;
      d.y += (depth === 0 ? 0.03 : (rng() - 0.35) * 0.16);
      d.normalize();
      cur.addScaledVector(d, len / SEG);
      pts.push(cur.clone());
    }
    for (let k = 0; k < SEG; k++) {
      const ra = lerp(r0, r1, k / SEG), rb = lerp(r0, r1, (k + 1) / SEG);
      wood.push(tubeBetween(pts[k], pts[k + 1], ra, rb, depth === 0 ? 9 : depth === 1 ? 7 : 5));
    }
    const tip = pts[SEG];
    if (depth >= 3) {
      clusters.push({ p: tip.clone(), s: 1.0 });
      return;
    }
    if (depth === 2) {
      clusters.push({ p: tip.clone(), s: 0.85 });
      if (rng() < 0.45) clusters.push({ p: pts[1].clone().lerp(tip, 0.6), s: 0.66 });
    }
    if (depth === 1 && rng() < 0.5) clusters.push({ p: tip.clone(), s: 0.62 });

    const nb = depth === 0 ? 5 : depth === 1 ? (rng() < 0.45 ? 2 : 3) : 2;
    const azBase = rng() * Math.PI * 2;
    for (let i = 0; i < nb; i++) {
      const az = azBase + (i / nb) * Math.PI * 2 + (rng() - 0.5) * 0.7;
      const tilt = depth === 0 ? 0.58 + rng() * 0.34 : 0.42 + rng() * 0.5;
      const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const nd = new THREE.Vector3()
        .addScaledVector(d, depth === 0 ? 0.22 : 0.42)
        .addScaledVector(out, Math.sin(tilt))
        .add(new THREE.Vector3(0, Math.cos(tilt), 0))
        .normalize();
      let sp = tip.clone();
      if (depth >= 1) sp.lerp(pts[SEG - 1], rng() * 0.35);
      const L = (depth === 0 ? 35 + rng() * 8 : depth === 1 ? 20 + rng() * 8 : 10 + rng() * 5) * (0.9 + rng() * 0.2);
      const nr0 = depth === 0 ? r1 * 0.76 : depth === 1 ? r1 * 0.72 : r1 * 0.68;
      grow(sp, nd, L, nr0, Math.max(0.07, r1 * 0.3), depth + 1);
    }
  }

  // trunk rising from a flared root collar
  grow(new THREE.Vector3(0, -1.5, 0), new THREE.Vector3(0.06, 1, 0.02), 25, 4.6, 2.95, 0);
  // root buttresses
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const p0 = new THREE.Vector3(Math.cos(a) * 1.4, 2.2, Math.sin(a) * 1.4);
    const p1 = new THREE.Vector3(Math.cos(a) * 5.2, 0.6, Math.sin(a) * 5.2);
    const p2 = new THREE.Vector3(Math.cos(a) * 8.6, -2.2, Math.sin(a) * 8.6);
    wood.push(tubeBetween(p0, p1, 2.1, 1.35, 6), tubeBetween(p1, p2, 1.35, 0.4, 5));
  }
  group.add(makeMesh(mergeAll(wood), MATS.trunkRed));

  // blossoms: clusters of faceted pink clouds
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const bGeo = new THREE.IcosahedronGeometry(1, 1);
  const lGeo = new THREE.IcosahedronGeometry(1, 0);
  const blobs = [];
  const leafBlobs = [];
  for (const c of clusters) {
    const n = 2 + (rng() < 0.55 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const off = new THREE.Vector3((rng() - 0.5) * 9, (rng() - 0.35) * 6, (rng() - 0.5) * 9).multiplyScalar(c.s);
      const base = 4.6 + rng() * 3.2;
      blobs.push({
        p: c.p.clone().add(off),
        s: [base * c.s * (0.95 + rng() * 0.3), base * c.s * (0.62 + rng() * 0.22), base * c.s * (0.95 + rng() * 0.3)],
        rot: [rng() * 0.6, rng() * 6.28, rng() * 0.6]
      });
    }
    if (rng() < 0.55) {
      const base = 2.6 + rng() * 2.4;
      leafBlobs.push({
        p: c.p.clone().add(new THREE.Vector3((rng() - 0.5) * 8, -2.5 - rng() * 3, (rng() - 0.5) * 8)),
        s: [base, base * 0.6, base], rot: [rng() * 6.28, rng() * 6.28, 0]
      });
    }
  }
  // a few extra puffs to round out the crown
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2, r = 12 + rng() * 30;
    blobs.push({
      p: new THREE.Vector3(Math.cos(a) * r, 66 + rng() * 20, Math.sin(a) * r),
      s: [4.8 + rng() * 3, 3.3 + rng() * 2, 4.8 + rng() * 3],
      rot: [rng(), rng() * 6.28, rng()]
    });
  }

  const blossom = new THREE.InstancedMesh(bGeo, bMat, blobs.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = ['#ffd9e3', '#ffc1d3', '#ffabc5', '#f590b0', '#ffb7cf', '#eb7da3', '#ffe6ee'];
  blobs.forEach((b, i) => {
    dummy.position.copy(b.p);
    dummy.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    dummy.scale.set(b.s[0], b.s[1], b.s[2]);
    dummy.updateMatrix();
    blossom.setMatrixAt(i, dummy.matrix);
    col.set(palette[Math.floor(rng() * palette.length)]);
    blossom.setColorAt(i, col);
  });
  blossom.instanceMatrix.needsUpdate = true;
  if (blossom.instanceColor) blossom.instanceColor.needsUpdate = true;
  blossom.castShadow = true; blossom.receiveShadow = true;
  blossom.frustumCulled = false;
  group.add(blossom);

  const leaves = new THREE.InstancedMesh(lGeo, leafMat, leafBlobs.length);
  leafBlobs.forEach((b, i) => {
    dummy.position.copy(b.p); dummy.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    dummy.scale.set(b.s[0], b.s[1], b.s[2]); dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.33 + rng() * 0.06, 0.34 + rng() * 0.16, 0.26 + rng() * 0.12);
    leaves.setColorAt(i, col);
  });
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.castShadow = true; leaves.frustumCulled = false;
  group.add(leaves);

  // red wishing ribbons & hanging lanterns
  const ribbonGeos = [];
  const lans = [];
  for (let i = 0; i < 18; i++) {
    const c = clusters[Math.floor(rng() * clusters.length)];
    const a = rng() * 6.28;
    const r = 5 + rng() * 16;
    const px = c.p.x * 0.82 + Math.cos(a) * r, py = c.p.y - 5 - rng() * 7, pz = c.p.z * 0.82 + Math.sin(a) * r;
    const w = 0.42 + rng() * 0.25, h = 2.4 + rng() * 2.6;
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateY(rng() * 6.28);
    g.rotateZ((rng() - 0.5) * 0.2);
    g.translate(px, py, pz);
    ribbonGeos.push(g);
    if (i < 9) lans.push({ x: c.p.x * 0.74, y: Math.max(24, c.p.y - 10 - rng() * 4), z: c.p.z * 0.74, size: 1.35 });
  }
  const ribbons = new THREE.Mesh(mergeAll(ribbonGeos), MATS.clothRed);
  ribbons.castShadow = false;
  group.add(ribbons);
  group.userData.lanterns = lans;
  group.userData.height = 94;
  return group;
}

// ---------------------------------------------------------------------------
// Giant cloud pines
// ---------------------------------------------------------------------------
function createGiantPine(opts) {
  const { x, z, y, height = 44, leanX = 0, leanZ = 0, seed = 1 } = opts;
  const rng = mulberry32(seed * 1771 + 13);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const wood = [];
  const dark = [], light = [];

  const pts = [];
  const SEG = 6;
  for (let k = 0; k <= SEG; k++) {
    const t = k / SEG;
    const sway = Math.sin(t * 3.4 + seed) * height * 0.035;
    pts.push(new THREE.Vector3(
      leanX * Math.pow(t, 1.55) + sway,
      -1.5 + (height + 1.5) * t,
      leanZ * Math.pow(t, 1.55) + Math.cos(t * 2.8 + seed * 1.7) * height * 0.03
    ));
  }
  for (let k = 0; k < SEG; k++) {
    wood.push(tubeBetween(pts[k], pts[k + 1], lerp(height * 0.075, height * 0.02, k / SEG), lerp(height * 0.075, height * 0.02, (k + 1) / SEG), 7));
  }

  function addPad(center, rx, ry, rz, n = 4, isLight = false) {
    for (let i = 0; i < n; i++) {
      const g = new THREE.IcosahedronGeometry(1, 1);
      const a = (i / n) * Math.PI * 2 + rng() * 1.2;
      const rr = i === 0 ? 0 : rx * (0.45 + rng() * 0.25);
      g.scale(rx * (0.62 + rng() * 0.3), ry * (0.8 + rng() * 0.35), rz * (0.62 + rng() * 0.3));
      g.rotateY(rng() * 0.9);
      g.translate(center.x + Math.cos(a) * rr, center.y + (rng() - 0.5) * ry * 0.5, center.z + Math.sin(a) * rr * (rz / rx));
      (isLight ? light : dark).push(g);
    }
  }

  // tiers of horizontal branches with flat cloud-like needle pads
  const tiers = 5;
  for (let ti = 0; ti < tiers; ti++) {
    const t = 0.42 + (ti / (tiers - 1)) * 0.5;
    const k = Math.min(SEG - 1, Math.floor(t * SEG));
    const f = t * SEG - k;
    const base = pts[k].clone().lerp(pts[k + 1], f);
    const nBr = ti === tiers - 1 ? 1 : 2 + (rng() < 0.45 ? 1 : 0);
    for (let b = 0; b < nBr; b++) {
      const side = (b + ti) % 2 === 0 ? 1 : -1;
      const spread = (0.85 + rng() * 0.55) * (1 - 0.36 * (t - 0.42));
      const ang = (ti === tiers - 1 ? rng() * 6.28 : side * (0.5 + rng() * 0.9)) + seed * 0.6;
      const dir = new THREE.Vector3(Math.cos(ang), 0.04, Math.sin(ang));
      const len = height * (0.36 - 0.14 * (t - 0.42)) * spread;
      const end = base.clone().addScaledVector(dir, len);
      end.y += height * 0.035;
      const mid = base.clone().lerp(end, 0.5); mid.y -= len * 0.05;
      wood.push(tubeBetween(base, mid, height * 0.022, height * 0.014, 5), tubeBetween(mid, end, height * 0.014, height * 0.006, 5));
      const padR = len * 0.62;
      addPad(end, padR, height * 0.062, padR * 0.82, 4, (ti + b) % 2 === 0);
      if (rng() < 0.6) addPad(mid.clone().lerp(end, 0.35).add(new THREE.Vector3(0, height * 0.028, 0)), padR * 0.72, height * 0.05, padR * 0.6, 3, (ti + b) % 2 !== 0);
    }
  }
  // crown
  addPad(pts[SEG].clone().add(new THREE.Vector3(0, 1.5, 0)), height * 0.17, height * 0.075, height * 0.15, 4, true);
  addPad(pts[SEG].clone().add(new THREE.Vector3(0, -height * 0.05, 0)), height * 0.23, height * 0.065, height * 0.2, 4, false);

  group.add(makeMesh(mergeAll(wood), MATS.trunk));
  if (dark.length) group.add(makeMesh(mergeAll(dark), MATS.pine));
  if (light.length) group.add(makeMesh(mergeAll(light), MATS.pineLight));
  group.userData.height = height;
  return group;
}

// ---------------------------------------------------------------------------
// Scatter geometry builders
// ---------------------------------------------------------------------------
function makeConiferGeo() {
  const parts = [];
  const c1 = new THREE.ConeGeometry(0.34, 0.56, 7, 1); c1.translate(0, 0.54, 0); parts.push(c1);
  const c2 = new THREE.ConeGeometry(0.26, 0.46, 7, 1); c2.translate(0.025, 0.82, -0.01); parts.push(c2);
  const c3 = new THREE.ConeGeometry(0.17, 0.36, 6, 1); c3.translate(-0.02, 1.04, 0.02); parts.push(c3);
  return mergeAll(parts);
}
function makeBroadleafGeo() {
  const parts = [];
  const mk = (sx, sy, sz, x, y, z, ry) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    g.scale(sx, sy, sz); g.rotateY(ry); g.translate(x, y, z); parts.push(g);
  };
  mk(0.36, 0.27, 0.34, 0, 0.74, 0, 0.3);
  mk(0.27, 0.22, 0.25, 0.19, 0.62, 0.07, 1.1);
  mk(0.25, 0.21, 0.24, -0.17, 0.65, -0.08, 2.0);
  mk(0.2, 0.18, 0.2, 0.02, 0.83, -0.13, 0.7);
  return mergeAll(parts);
}
function makePeachCanopyGeo() {
  const parts = [];
  const mk = (sx, sy, sz, x, y, z, ry) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    g.scale(sx, sy, sz); g.rotateY(ry); g.translate(x, y, z); parts.push(g);
  };
  mk(0.38, 0.27, 0.35, 0, 0.77, 0, 0.2);
  mk(0.28, 0.22, 0.26, 0.2, 0.66, 0.08, 0.9);
  mk(0.26, 0.21, 0.25, -0.19, 0.7, -0.07, 1.9);
  mk(0.22, 0.18, 0.22, 0.02, 0.87, 0.1, 2.4);
  mk(0.2, 0.16, 0.2, -0.04, 0.58, 0.2, 0.5);
  return mergeAll(parts);
}
function makeBambooGeo() {
  const parts = [];
  const rng = mulberry32(555);
  for (let i = 0; i < 5; i++) {
    const h = 0.76 + rng() * 0.24;
    const bx = (rng() - 0.5) * 0.34, bz = (rng() - 0.5) * 0.34;
    const stalk = new THREE.CylinderGeometry(0.026, 0.036, h, 5);
    stalk.rotateZ((rng() - 0.5) * 0.2); stalk.rotateX((rng() - 0.5) * 0.2);
    stalk.translate(bx, h / 2, bz);
    parts.push(stalk);
    for (let k = 0; k < 3; k++) {
      const leaf = new THREE.IcosahedronGeometry(1, 0);
      leaf.scale(0.15 + rng() * 0.08, 0.035, 0.055 + rng() * 0.03);
      leaf.rotateZ((rng() - 0.5) * 0.8);
      leaf.rotateY(rng() * 6.28);
      leaf.translate(bx + (rng() - 0.5) * 0.22, h * (0.62 + k * 0.14), bz + (rng() - 0.5) * 0.22);
      parts.push(leaf);
    }
  }
  return mergeAll(parts);
}

// ---------------------------------------------------------------------------
// Main vegetation builder
// ---------------------------------------------------------------------------
export function createVegetation(scene) {
  const root = new THREE.Group();
  root.name = 'vegetation';
  const rng = mulberry32(20261219);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const conifers = [];   // {x,y,z,s,rot,color}
  const broad = [];
  const peaches = [];
  const bushes = [];
  const trunks = [];
  const manualTrees = []; // exclusion {x,z,r}

  // ---- landmark giant peach tree
  const gt = VILLAGE.giantTree;
  const giantTree = createGiantPeachTree(gt.x, VILLAGE.pad.y, gt.z);
  giantTree.position.set(gt.x, VILLAGE.pad.y - 0.4, gt.z);
  giantTree.scale.setScalar(1.16);
  root.add(giantTree);
  manualTrees.push({ x: gt.x, z: gt.z, r: 34 });

  // ---- landmark pines (main island)
  const pineSpecs = [
    { x: -236, z: 40, height: 30, leanX: 6.5, leanZ: -2, seed: 3 },
    { x: 64, z: 46, height: 26, leanX: -5, leanZ: 3, seed: 7 },
    { x: -462, z: 124, height: 30, leanX: 4, leanZ: 2, seed: 11 },
    { x: 528, z: 230, height: 27, leanX: -4, leanZ: -2, seed: 15 }
  ];
  for (const sp of pineSpecs) {
    const base = terrainHeight(sp.x, sp.z);
    const pine = createGiantPine({ ...sp, y: base - 0.3 });
    root.add(pine);
    manualTrees.push({ x: sp.x, z: sp.z, r: 12 });
  }
  // west islet giant pine leaning toward the main island
  {
    const cfg = ISLETS.west;
    const px = cfg.cx + 28, pz = cfg.cz + 24;
    const base = isletTopHeight(cfg, px, pz);
    root.add(createGiantPine({ x: px, z: pz, y: base - 0.3, height: 56, leanX: 15, leanZ: -3, seed: 21 }));
    manualTrees.push({ x: px, z: pz, r: 7 });
  }
  // east islet giant pine
  {
    const cfg = ISLETS.east;
    const px = cfg.cx + 52, pz = cfg.cz + 32;
    const base = isletTopHeight(cfg, px, pz);
    root.add(createGiantPine({ x: px, z: pz, y: base - 0.3, height: 38, leanX: -9, leanZ: 3, seed: 29 }));
    manualTrees.push({ x: px, z: pz, r: 7 });
  }

  // ---- helper: add tree into lists
  const addConifer = (x, y, z, s, palette) => {
    conifers.push({ x, y, z, s, rot: rng() * 6.28, color: palette[Math.floor(rng() * palette.length)] });
    trunks.push({ x, y, z, s, color: 1 });
  };
  const addBroad = (x, y, z, s) => {
    broad.push({
      x, y, z, s, rot: rng() * 6.28,
      color: new THREE.Color().setHSL(0.27 + rng() * 0.09, 0.34 + rng() * 0.22, 0.3 + rng() * 0.16)
    });
    trunks.push({ x, y, z, s, color: 1 });
  };
  const addPeach = (x, y, z, s) => {
    const palette = ['#ffd2de', '#ffb9cf', '#ffa5c2', '#f48db0', '#ffc5d6', '#ec7fa4'];
    peaches.push({ x, y, z, s, rot: rng() * 6.28, color: palette[Math.floor(rng() * palette.length)] });
    trunks.push({ x, y, z, s, color: 1 });
  };
  const coniferPalette = () => {
    const pal = [];
    for (let i = 0; i < 5; i++) pal.push(new THREE.Color().setHSL(0.4 + rng() * 0.09, 0.34 + rng() * 0.18, 0.22 + rng() * 0.13));
    return pal;
  };

  // ---- manual peach trees inside / around the village
  for (const [mx, mz, ms] of [[224, 132, 5.6], [270, 112, 6.4], [324, 160, 5.8], [346, 128, 6.6], [300, 172, 4.8], [196, 164, 5.2]]) {
    addPeach(mx, VILLAGE.pad.y - 0.2, mz, ms);
  }
  // east & west islet feature peaches
  {
    const cfg = ISLETS.east;
    const px = cfg.cx - 56, pz = cfg.cz - 38;
    addPeach(px, isletTopHeight(cfg, px, pz) - 0.2, pz, 13.5);
    manualTrees.push({ x: px, z: pz, r: 7 });
    // a couple of smaller ones around
    addPeach(cfg.cx - 78, isletTopHeight(cfg, cfg.cx - 78, cfg.cz + 18) - 0.2, cfg.cz + 18, 6.5);
  }
  {
    const cfg = ISLETS.west;
    const px = cfg.cx - 32, pz = cfg.cz + 38;
    addPeach(px, isletTopHeight(cfg, px, pz) - 0.2, pz, 12.0);
    manualTrees.push({ x: px, z: pz, r: 7 });
    addPeach(cfg.cx + 54, isletTopHeight(cfg, cfg.cx + 54, cfg.cz + 58) - 0.2, cfg.cz + 58, 6.0);
  }

  // ---- dense forest on the main island
  let tries = 0;
  let count = 0;
  const maxTrees = 2500;
  while (count < maxTrees && tries < 36000) {
    tries++;
    const x = -690 + rng() * 1380;
    const z = -505 + rng() * 1000;
    if (islandFactor(x, z) > 0.968) continue;
    if (!isClearGround(x, z, { streamClear: 10.5, stairClear: 8.6, lakeClear: 1.06 })) continue;
    // keep lake shore promenade open (between village and lake)
    const ld = lakeDistance(x, z);
    if (ld > 1.0 && ld < 1.06 && z < 120 && x > -60) continue;
    const y = terrainHeight(x, z);
    const gr = terrainGradient(x, z);
    if (gr.g > 1.15) continue;
    if (y > 520) continue;
    // manual landmark exclusion
    let blocked = false;
    for (const mt of manualTrees) { if (Math.hypot(x - mt.x, z - mt.z) < mt.r) { blocked = true; break; } }
    if (blocked) continue;
    // density from clustered noise, elevation and steepness
    let p = 0.36 + 0.64 * smoothstep(-0.25, 0.4, fbm2(x * 0.009 + 7, z * 0.009 - 2, 2, 73));
    p *= 1 - 0.62 * smoothstep(230, 430, y);
    p *= 1 - 0.72 * smoothstep(0.62, 1.1, gr.g);
    // open meadows around lake & village outskirts (not empty, just sparser)
    if (x > -30 && x < 150 && z > 160 && z < 330) p *= 0.62;
    if (rng() > p) continue;
    const s = 3.4 + Math.pow(rng(), 1.5) * 4.4;
    const yy = y - 0.28 * s;
    if (rng() < 0.6) addConifer(x, yy, z, s * (0.9 + rng() * 0.35), coniferPalette());
    else addBroad(x, yy, z, s * (0.9 + rng() * 0.28));
    count++;
  }

  // ---- cliff-clinging pines on the karst faces (small, wind-bent silhouettes)
  tries = 0; count = 0;
  while (count < 760 && tries < 30000) {
    tries++;
    const x = -690 + rng() * 1380;
    const z = -505 + rng() * 1000;
    if (islandFactor(x, z) > 0.962) continue;
    if (!isClearGround(x, z, { streamClear: 11, stairClear: 9.5, lakeClear: 1.06 })) continue;
    const y = terrainHeight(x, z);
    if (y < 150 || y > 590) continue;
    const gr = terrainGradient(x, z);
    if (gr.g < 0.95 || gr.g > 2.7) continue;
    let blocked = false;
    for (const mt of manualTrees) { if (Math.hypot(x - mt.x, z - mt.z) < mt.r) { blocked = true; break; } }
    if (blocked) continue;
    const veg = 0.5 + 0.5 * fbm2(x * 0.04 + 3, z * 0.04 - 7, 2, 97);
    if (rng() > 0.25 + 0.55 * veg) continue;
    const s = 2.3 + Math.pow(rng(), 1.3) * 2.8;
    addConifer(x, y - 0.55 * s, z, s, coniferPalette());
    count++;
  }

  // ---- peach groves around the village, lake & lower slopes
  tries = 0; count = 0;
  while (count < 170 && tries < 24000) {
    tries++;
    const x = -320 + rng() * 820;
    const z = -40 + rng() * 390;
    if (islandFactor(x, z) > 0.958) continue;
    if (!isClearGround(x, z, { streamClear: 10.0, stairClear: 9.5, lakeClear: 1.035 })) continue;
    const dv = Math.hypot(x - VILLAGE.pad.x, z - VILLAGE.pad.z);
    const ld = lakeDistance(x, z);
    const ds = Math.hypot(x + 190, z - 110);
    let p = 0.08;
    if (dv < 175 && dv > 85) p = 0.95;
    else if (dv < 230) p = 0.38;
    if (ld > 1.06 && ld < 1.45) p = Math.max(p, 0.6);
    if (x > -260 && x < 80 && z > 40 && z < 330) p = Math.max(p, 0.32);
    if (ds < 150) p = Math.max(p, 0.3);
    if (rng() > p) continue;
    const y = terrainHeight(x, z);
    if (y > 205) continue;
    const gr = terrainGradient(x, z);
    if (gr.g > 0.85) continue;
    let blocked = false;
    for (const mt of manualTrees) { if (Math.hypot(x - mt.x, z - mt.z) < mt.r) { blocked = true; break; } }
    if (blocked) continue;
    // skip near buildings (village pad) is already handled, but also avoid too close to houses' fringes
    addPeach(x, y - 0.28 * 4, z, 4.4 + rng() * 3.8);
    count++;
  }

  // ---- bushes / shrubs scattered everywhere
  tries = 0; count = 0;
  while (count < 420 && tries < 9000) {
    tries++;
    const x = -680 + rng() * 1360;
    const z = -500 + rng() * 990;
    if (islandFactor(x, z) > 0.972) continue;
    if (!isClearGround(x, z, { streamClear: 8.0, stairClear: 8.0, lakeClear: 1.02 })) continue;
    const y = terrainHeight(x, z);
    const gr = terrainGradient(x, z);
    if (gr.g > 0.95 || y > 360) continue;
    const s = 1.1 + rng() * 1.6;
    broad.push({
      x, y: y - 0.15, z, s, rot: rng() * 6.28, bush: true,
      color: new THREE.Color().setHSL(0.25 + rng() * 0.1, 0.35 + rng() * 0.2, 0.3 + rng() * 0.16)
    });
    count++;
  }

  // ---- trees on the two satellite islets
  function isletClear(cfg, x, z) {
    if (cfg.id === 'east') {
      if (Math.hypot(x - 862, z + 18) < 38) return false;
      if (x > 750 && x < 786 && z > -2 && z < 26) return false;
      // walkway corridor
      const ax = 778, az = 10, bx = 833.5, bz = -8.0;
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < 9) return false;
      // waterfall lip (theta ~1.27)
      const e = isletEdgeInfo(cfg, 1.27);
      if (Math.hypot(x - e.x, z - e.z) < 16) return false;
    } else {
      if (Math.hypot(x - (-822), z + 12) < 28) return false;
      if (Math.abs(x - (-821)) < 8 && z > 0 && z < 30) return false;
      const e = isletEdgeInfo(cfg, 1.1);
      if (Math.hypot(x - e.x, z - e.z) < 15) return false;
    }
    for (const mt of manualTrees) { if (Math.hypot(x - mt.x, z - mt.z) < mt.r) return false; }
    return true;
  }
  for (const cfg of [ISLETS.east, ISLETS.west]) {
    let placed = 0, tr = 0;
    while (placed < 46 && tr < 1500) {
      tr++;
      const a = rng() * Math.PI * 2;
      const rr = Math.sqrt(rng()) * 0.9;
      const b = isletBoundary(cfg, a);
      const x = cfg.cx + Math.cos(a) * cfg.rx * b * rr;
      const z = cfg.cz + Math.sin(a) * cfg.rz * b * rr;
      if (!isletClear(cfg, x, z)) continue;
      const y = isletTopHeight(cfg, x, z);
      const e = 1.4;
      const hx = (isletTopHeight(cfg, x + e, z) - isletTopHeight(cfg, x - e, z)) / (2 * e);
      const hz = (isletTopHeight(cfg, x, z + e) - isletTopHeight(cfg, x, z - e)) / (2 * e);
      if (Math.hypot(hx, hz) > 0.8) continue;
      const s = 3.0 + rng() * 3.4;
      const kind = rng();
      if (kind < 0.34) addPeach(x, y - 0.25 * s, z, 4.4 + rng() * 2.8);
      else if (kind < 0.75) addConifer(x, y - 0.25 * s, z, s * 0.95, coniferPalette());
      else addBroad(x, y - 0.25 * s, z, s * 0.9);
      placed++;
    }
  }

  // -------------------------------------------------------------------------
  // Build instanced meshes
  // -------------------------------------------------------------------------
  const colorMat = (opts) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true, ...opts });
  const coniferMat = colorMat();
  const broadMat = colorMat();
  const peachMat = colorMat({ roughness: 0.9 });

  if (conifers.length) {
    const mesh = new THREE.InstancedMesh(makeConiferGeo(), coniferMat, conifers.length);
    conifers.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(t.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
  }
  if (broad.length) {
    const mesh = new THREE.InstancedMesh(makeBroadleafGeo(), broadMat, broad.length);
    broad.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(t.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
  }
  if (peaches.length) {
    const mesh = new THREE.InstancedMesh(makePeachCanopyGeo(), peachMat, peaches.length);
    peaches.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(t.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
  }
  if (trunks.length) {
    const trunkGeo = new THREE.CylinderGeometry(0.045, 0.085, 0.58, 5);
    trunkGeo.translate(0, 0.29, 0);
    const mesh = new THREE.InstancedMesh(trunkGeo, MATS.trunk, trunks.length);
    trunks.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.rot || 0, 0);
      dummy.scale.set(t.s * 1.15, t.s, t.s * 1.15); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
  }

  // ---- bamboo clusters near the village and lake
  const bambooSpots = [];
  let btries = 0;
  while (bambooSpots.length < 30 && btries < 3500) {
    btries++;
    const x = 100 + rng() * 430;
    const z = 30 + rng() * 340;
    if (islandFactor(x, z) > 0.955) continue;
    if (!isClearGround(x, z, { streamClear: 11, stairClear: 11, lakeClear: 1.06 })) continue;
    const dv = Math.hypot(x - 300, z - 138);
    const ld = lakeDistance(x, z);
    if (!((dv > 86 && dv < 190) || (ld > 1.07 && ld < 1.22 && x > 0))) continue;
    const y = terrainHeight(x, z);
    const gr = terrainGradient(x, z);
    if (gr.g > 0.7 || y > 120) continue;
    let ok = true;
    for (const p of bambooSpots) if (Math.hypot(x - p.x, z - p.z) < 9) { ok = false; break; }
    if (!ok) continue;
    bambooSpots.push({ x, y, z, s: 6.5 + rng() * 4.5, rot: rng() * 6.28 });
  }
  if (bambooSpots.length) {
    const bambooMat = colorMat({ roughness: 0.9 });
    const mesh = new THREE.InstancedMesh(makeBambooGeo(), bambooMat, bambooSpots.length);
    bambooSpots.forEach((b, i) => {
      dummy.position.set(b.x, b.y - 0.2, b.z); dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.s, b.s, b.s); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.setHSL(0.3 + rng() * 0.07, 0.34 + rng() * 0.18, 0.34 + rng() * 0.14));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
  }

  // ---- drifting debris rocks around the floating world
  const floating = createFloatingRocks(rng);
  root.add(floating.group);

  scene.add(root);
  return {
    group: root,
    update(time) { floating.update(time); }
  };
}

// ---------------------------------------------------------------------------
// Floating rock shards
// ---------------------------------------------------------------------------
function createFloatingRocks(rng) {
  const group = new THREE.Group();
  group.name = 'floating-rocks';
  const N = 38;
  const rocks = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, flatShading: true });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const mossGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, N);
  const mossMesh = new THREE.InstancedMesh(mossGeo, mossMat, N);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let placed = 0, tries = 0;
  while (placed < N && tries < 800) {
    tries++;
    const theta = rng() * Math.PI * 2;
    const k = 1.045 + rng() * 0.27;
    const e = islandEdgePoint(theta, k);
    let x = e.x, z = e.z;
    // skip if near satellite islets or below the waterfall lip
    if (Math.hypot(x - 862, z + 18) < 195 || Math.hypot(x - (-822), z + 14) < 185) continue;
    if (Math.hypot(x - 318, z - 420) < 55) continue;
    const size = 3.4 + Math.pow(rng(), 1.7) * 7.4;
    const below = rng() < 0.3;
    const y = below ? -30 - rng() * 110 : 30 + rng() * 250;
    const mossy = rng() < 0.72;
    rocks.push({
      x, y, z, size,
      scale: [0.85 + rng() * 0.5, 0.65 + rng() * 0.45, 0.82 + rng() * 0.5],
      phase: rng() * 6.28, speed: 0.35 + rng() * 0.5, amp: 1.6 + rng() * 3.2,
      rot: [rng() * 6.28, rng() * 6.28, rng() * 6.28],
      rotSpeed: [(rng() - 0.5) * 0.04, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.03],
      mossy, mossScale: [0.6 + rng() * 0.25, 0.22 + rng() * 0.15, 0.58 + rng() * 0.25],
      rockColor: new THREE.Color().setHSL(0.55 + rng() * 0.06, 0.14 + rng() * 0.1, 0.3 + rng() * 0.12),
      mossColor: new THREE.Color().setHSL(0.3 + rng() * 0.07, 0.32 + rng() * 0.15, 0.35 + rng() * 0.1)
    });
    placed++;
  }
  rockMesh.count = rocks.length; mossMesh.count = rocks.length;
  const update = (time) => {
    rocks.forEach((r, i) => {
      const y = r.y + Math.sin(time * r.speed + r.phase) * r.amp;
      dummy.position.set(r.x, y, r.z);
      dummy.rotation.set(
        r.rot[0] + time * r.rotSpeed[0], r.rot[1] + time * r.rotSpeed[1], r.rot[2] + time * r.rotSpeed[2]
      );
      dummy.scale.set(r.size * r.scale[0], r.size * r.scale[1], r.size * r.scale[2]);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      if (r.mossy) {
        dummy.position.set(r.x, y + r.size * r.scale[1] * 0.72, r.z);
        dummy.rotation.set(0, r.phase, 0);
        dummy.scale.set(r.size * r.mossScale[0], r.size * r.mossScale[1], r.size * r.mossScale[2]);
        dummy.updateMatrix();
        mossMesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.scale.set(0.0001, 0.0001, 0.0001); dummy.updateMatrix();
        mossMesh.setMatrixAt(i, dummy.matrix);
      }
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    mossMesh.instanceMatrix.needsUpdate = true;
  };
  rocks.forEach((r, i) => {
    rockMesh.setColorAt(i, r.rockColor);
    mossMesh.setColorAt(i, r.mossColor);
  });
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  if (mossMesh.instanceColor) mossMesh.instanceColor.needsUpdate = true;
  rockMesh.castShadow = true; mossMesh.castShadow = false;
  rockMesh.frustumCulled = false; mossMesh.frustumCulled = false;
  group.add(rockMesh, mossMesh);
  update(0);
  return { group, update };
}
