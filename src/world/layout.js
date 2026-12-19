import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 太虚悬境 — world layout. One source of truth for terrain, placement & camera.
// Units are metres: a person is ~2.3 units tall, the main peak rises ~750.
// ---------------------------------------------------------------------------

export const ISLAND = {
  cx: 0, cz: -12, rx: 668, rz: 478,
  waterY: 50.2, topBase: 55, depth: 400
};

export function islandBoundary(theta) {
  return 1
    + 0.085 * Math.sin(3 * theta + 0.5)
    + 0.055 * Math.sin(5 * theta - 1.1)
    + 0.03 * Math.sin(9 * theta + 2.0)
    + 0.018 * Math.sin(13 * theta + 0.2);
}

export function islandEdgePoint(theta, k = 1) {
  const b = islandBoundary(theta) * k;
  return {
    x: ISLAND.cx + Math.cos(theta) * ISLAND.rx * b,
    z: ISLAND.cz + Math.sin(theta) * ISLAND.rz * b
  };
}

export const LAKE = {
  x: -85, z: 142, rx: 178, rz: 84, basinRx: 164, basinRz: 78, waterY: 50.2,
  pavilionIslet: { x: -98, z: 138, r: 13 }
};

// Flattened shelves carved into the mountain for architecture & gathering places.
export const PADS = [
  { id: 'templeLower', x: -86, z: 26, rx: 68, rz: 22, y: 198, flat: 0.84, fall: 1.1 },
  { id: 'templeMid', x: -86, z: -6, rx: 62, rz: 20, y: 214, flat: 0.84, fall: 1.1 },
  { id: 'templeUpper', x: -86, z: -38, rx: 58, rz: 21, y: 230, flat: 0.84, fall: 1.1 },
  { id: 'gate', x: -100, z: 360, rx: 56, rz: 35, y: 64, flat: 0.82, fall: 1.1 },
  { id: 'village', x: 300, z: 138, rx: 116, rz: 78, y: 78, flat: 0.84, fall: 1.1 },
  { id: 'bridge', x: 630, z: 34, rx: 36, rz: 38, y: 62, flat: 0.8, fall: 1.12 }
];

// Karst peaks: x, z, height above the plateau, foot radius.
export const PEAKS = [
  // 天柱 main massif (left of centre)
  { x: -82, z: -218, h: 700, r: 146, seed: 1.1 },
  { x: -150, z: -262, h: 648, r: 56, seed: 51.2 },
  { x: 6, z: -292, h: 642, r: 52, seed: 52.4 },
  { x: -252, z: -206, h: 524, r: 47, seed: 53.1 },
  { x: -30, z: -168, h: 462, r: 44, seed: 54.6 },
  { x: -40, z: -332, h: 585, r: 80, seed: 2.7 },
  { x: -200, z: -132, h: 502, r: 124, seed: 3.3 },
  { x: -178, z: -262, h: 560, r: 70, seed: 4.8 },
  { x: 34, z: -248, h: 545, r: 134, seed: 5.2 },
  { x: 48, z: -360, h: 515, r: 74, seed: 6.9 },
  { x: -66, z: -326, h: 476, r: 126, seed: 7.7 },
  { x: -312, z: -188, h: 452, r: 122, seed: 8.1 },
  { x: -110, z: -20, h: 145, r: 105, seed: 9.4, topStart: 0.5 },   // broad temple bluff above the lake
  { x: -168, z: 36, h: 112, r: 50, seed: 61.2, topStart: 0.42 },   // buttress west of the palace
  { x: -16, z: 30, h: 100, r: 46, seed: 62.8, topStart: 0.42 },    // buttress east of the palace
  { x: -92, z: -96, h: 170, r: 110, seed: 9.9 },                   // saddle climbing into 天柱峰
  // right massif
  { x: 352, z: -198, h: 545, r: 134, seed: 12.2 },
  { x: 396, z: -236, h: 520, r: 49, seed: 55.3 },
  { x: 462, z: -160, h: 452, r: 44, seed: 56.7 },
  { x: 318, z: -352, h: 442, r: 43, seed: 57.9 },
  { x: 430, z: -276, h: 498, r: 74, seed: 13.6 },
  { x: 498, z: -128, h: 405, r: 116, seed: 14.1 },
  { x: 286, z: -308, h: 466, r: 128, seed: 15.9 },
  { x: 578, z: -242, h: 350, r: 102, seed: 16.4 },
  { x: 458, z: -22, h: 168, r: 92, seed: 17.2 },
  // left wing
  { x: -526, z: -88, h: 420, r: 124, seed: 21.3 },
  { x: -444, z: -238, h: 438, r: 128, seed: 22.5 },
  { x: -402, z: -318, h: 394, r: 116, seed: 23.7 },
  { x: -592, z: 62, h: 250, r: 102, seed: 24.6 },
  { x: -392, z: 82, h: 122, r: 78, seed: 25.8 },
  // back ridge
  { x: -286, z: -416, h: 408, r: 130, seed: 31.4 },
  { x: 86, z: -426, h: 400, r: 134, seed: 32.7 },
  { x: 140, z: -352, h: 410, r: 124, seed: 33.1 },
  // front low hills
  { x: 466, z: 182, h: 112, r: 104, seed: 41.2 },
  { x: -438, z: 236, h: 104, r: 104, seed: 42.9 },
  { x: 84, z: 304, h: 44, r: 112, seed: 43.5 }
];

// Star-shaped floating islets: wide at the shoulders like the main island.
export const ISLETS = {
  east: {
    id: 'east', cx: 862, cz: -18, rx: 112, rz: 100, topY: 126, depth: 260,
    seed: 2.4, wobble: 0.07, title: '蓬莱东屿',
    peaks: [{ x: 58, z: -42, h: 18, r: 34 }, { x: -52, z: -56, h: 20, r: 28 }]
  },
  west: {
    id: 'west', cx: -822, cz: -14, rx: 110, rz: 98, topY: 158, depth: 280,
    seed: 5.7, wobble: 0.08, title: '瀛洲西屿',
    peaks: [{ x: 45, z: -42, h: 34, r: 36 }, { x: -32, z: 46, h: 18, r: 28 }]
  }
};

export function isletBoundary(cfg, theta) {
  const wobble = cfg.wobble ?? 0.065;
  return 1 + wobble * (
    Math.sin(3 * theta + cfg.seed) * 0.56 +
    Math.sin(5 * theta + cfg.seed * 2.1) * 0.3 +
    Math.sin(8 * theta - cfg.seed * 0.7) * 0.14
  );
}

export function isletEdgePoint(cfg, theta, k = 1) {
  const b = isletBoundary(cfg, theta) * k;
  return {
    x: cfg.cx + Math.cos(theta) * cfg.rx * b,
    z: cfg.cz + Math.sin(theta) * cfg.rz * b
  };
}

// Distant floating ranges for depth — intentionally oversized, swallowed by mist.
export const DISTANT_ISLANDS = [
  { cx: -1120, cz: -1560, rx: 138, rz: 108, topY: 300, depth: 260, seed: 12.3, peaks: [{ x: -58, z: 6, h: 330, r: 78 }, { x: 14, z: 12, h: 460, r: 88 }, { x: 76, z: -12, h: 300, r: 68 }, { x: -8, z: -38, h: 280, r: 60 }] },
  { cx: -240, cz: -2380, rx: 240, rz: 180, topY: 440, depth: 420, seed: 24.9, peaks: [{ x: -110, z: 20, h: 460, r: 118 }, { x: -18, z: 14, h: 610, r: 132 }, { x: 95, z: -18, h: 480, r: 110 }, { x: 180, z: 12, h: 320, r: 80 }] },
  { cx: -1980, cz: -1180, rx: 140, rz: 110, topY: 260, depth: 280, seed: 37.5, peaks: [{ x: -48, z: -6, h: 300, r: 76 }, { x: 16, z: 8, h: 400, r: 86 }, { x: 78, z: -10, h: 260, r: 62 }] },
  { cx: 2350, cz: -520, rx: 130, rz: 104, topY: 240, depth: 250, seed: 31.2, peaks: [{ x: -40, z: 0, h: 260, r: 70 }, { x: 24, z: 10, h: 360, r: 80 }, { x: 78, z: -12, h: 230, r: 58 }] }
];

// ---------------------------------------------------------------------------
// Water: the sky lake spills through a winding stream and over the front rim.
// ---------------------------------------------------------------------------
export const STREAM_LEVEL = (s) => 50.2 - 17.4 * Math.pow(s, 1.12);
export const streamHalfWidth = (s) => 3.1 + 2.0 * s;

const streamEnd = islandEdgePoint(1.038, 0.992);
const STREAM_CTRL = [
  [16, 146], [58, 148], [98, 160], [124, 188], [142, 224], [158, 256],
  [182, 286], [214, 312], [258, 338], [streamEnd.x, streamEnd.z]
];

function sampleCurve2D(ctrl, n) {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const pts = curve.getSpacedPoints(n);
  return pts.map((p, i) => ({ x: p.x, z: p.z, s: i / n }));
}

export const STREAM_PATH = sampleCurve2D(STREAM_CTRL, 56).map((p) => ({ ...p, y: STREAM_LEVEL(p.s) }));
export const STREAM_END = { ...STREAM_PATH[STREAM_PATH.length - 1] };

// ---------------------------------------------------------------------------
// The cloud stair: from the south gate, around the west shore, up to the temple.
// ---------------------------------------------------------------------------
// [x, y, z] control points: from the south gate, around the west lake shore, up to the temple
const STAIR_CTRL = [
  [-100, 66, 336], [-150, 74, 312], [-196, 84, 282], [-238, 96, 250],
  [-272, 110, 212], [-296, 125, 172], [-304, 141, 130], [-298, 156, 90],
  [-278, 171, 54], [-240, 184, 26], [-190, 193, 18], [-138, 197, 30]
];

function sampleCurve3D(ctrl, n) {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.5);
  const pts = curve.getSpacedPoints(n);
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = lens[lens.length - 1];
  return pts.map((p, i) => ({ x: p.x, y: p.y, z: p.z, s: lens[i] / total }));
}

export const STAIR_PATH = sampleCurve3D(STAIR_CTRL, 120);

// ---------------------------------------------------------------------------
// Paintable zones — used to keep trees, blossom and rocks off paths & roofs.
// ---------------------------------------------------------------------------
export const VILLAGE = {
  pad: { x: 300, z: 138, y: 78 },
  houses: [
    { x: 292, z: 128, rot: 0.04, w: 26, d: 15, h: 11, kind: 'hall', plaque: '桃源居' },
    { x: 238, z: 163, rot: 0.42, w: 17, d: 11, h: 8, kind: 'house' },
    { x: 330, z: 184, rot: -0.2, w: 19, d: 11, h: 8.5, kind: 'house' },
    { x: 252, z: 102, rot: 0.78, w: 15, d: 10, h: 7.5, kind: 'house' },
    { x: 208, z: 120, rot: 1.1, w: 14, d: 9, h: 7, kind: 'pavilion' }
  ],
  giantTree: { x: 368, z: 150, scale: 1.0 },
  fields: [
    { x: 218, z: 188, w: 30, d: 14, rot: 0.24, kind: 'rapeseed' },
    { x: 270, z: 196, w: 34, d: 11, rot: 0.12, kind: 'tea' }
  ]
};

export const PAVILION = { x: -98, z: 138, padY: 52.4, isletR: 13 };

// Palace terraces on the mountain shelf (world-space slabs).
export const TERRACES = [
  { id: 'lower', x: -86, z: 27, w: 94, d: 29, y: 199.0, baseY: 184 },
  { id: 'mid', x: -86, z: -5, w: 86, d: 27, y: 215.0, baseY: 200 },
  { id: 'upper', x: -86, z: -42, w: 78, d: 34, y: 231.0, baseY: 214 }
];
export const EAST_ISLET_TERRACE = { x: 862, z: -18, r: 30, y: 132.0 };
export const WEST_ISLET_TERRACE = { x: -822, z: -12, r: 21, y: 163.2 };

// Bridge between the main island and 蓬莱东屿.
export const BRIDGE = {
  start: new THREE.Vector3(644, 63.0, 46),
  control: new THREE.Vector3(692, 42, 38),
  end: new THREE.Vector3(758, 128.5, 14),
  width: 9.4,
  arch: 38
};

// Shared sampling of the bridge deck (used by the bridge mesh and tiny walkers).
export function bridgeDeckPoint(t, side = 0) {
  const u = 1 - t;
  const x = u * u * BRIDGE.start.x + 2 * u * t * BRIDGE.control.x + t * t * BRIDGE.end.x;
  const z = u * u * BRIDGE.start.z + 2 * u * t * BRIDGE.control.z + t * t * BRIDGE.end.z;
  const y = BRIDGE.start.y + (BRIDGE.end.y - BRIDGE.start.y) * (t * t * (3 - 2 * t)) + BRIDGE.arch * Math.sin(Math.PI * t);
  const e = 0.004;
  const u2 = 1 - Math.min(1, t + e), t2 = Math.min(1, t + e);
  const x2 = u2 * u2 * BRIDGE.start.x + 2 * u2 * t2 * BRIDGE.control.x + t2 * t2 * BRIDGE.end.x;
  const z2 = u2 * u2 * BRIDGE.start.z + 2 * u2 * t2 * BRIDGE.control.z + t2 * t2 * BRIDGE.end.z;
  let dx = x2 - x, dz = z2 - z;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  // right-hand side of travel (toward +z when travelling +x)
  const rx = dz, rz = -dx;
  return { x: x + rx * side, y, z: z + rz * side, yaw: Math.atan2(dx, dz), dx, dz };
}

// Zigzag bridge from the north shore of the lake to 映月亭.
export const ZIGZAG = {
  y: 51.25,
  width: 4.4,
  points: [
    [-24, 67], [-44, 94], [-18, 112], [-50, 124], [-85.5, 135.4]
  ]
};

// Tiny humans, in robes & straw hats, placed on paths and courts.
// walk: optional path id followed during animation.
export const PEOPLE = [
  // Gate & south road
  { pos: [-88, 381], yaw: 3.05, scale: 1.02, robe: '#f1e6d0', acc: '#b93a2a' },
  { pos: [-101, 384], yaw: 3.2, scale: 0.94, robe: '#2d4c6b', acc: '#e8c27a', lantern: 1 },
  { pos: [-70, 344], yaw: 2.5, scale: 0.98, robe: '#c74832', acc: '#f6e4c2' },
  { pos: [-36, 326], yaw: 2.85, scale: 0.9, robe: '#e9dcc0', acc: '#3b6b66' },
  // Stair pilgrims (walk points sampled along STAIR_PATH by t)
  { stairT: 0.06, stairSide: -1.6, yaw: 0, scale: 1.0, robe: '#f0e4ce', acc: '#b93a2a', walk: 'stair', speed: 0.0042, offset: 0.06 },
  { stairT: 0.09, stairSide: -0.3, yaw: 0, scale: 0.92, robe: '#d7b278', acc: '#334b61', walk: 'stair', speed: 0.0042, offset: 0.09 },
  { stairT: 0.26, stairSide: 1.8, yaw: 0, scale: 1.04, robe: '#3d5d7c', acc: '#f0d49a', lantern: 1, walk: 'stair', speed: 0.0034, offset: 0.23 },
  { stairT: 0.42, stairSide: -2.0, yaw: 0, scale: 0.96, robe: '#fbefd9', acc: '#c24a30', walk: 'stair', speed: 0.0036, offset: 0.44 },
  { stairT: 0.44, stairSide: -0.5, yaw: 0, scale: 0.88, robe: '#b93a2a', acc: '#fbefd9', walk: 'stair', speed: 0.0036, offset: 0.46 },
  { stairT: 0.61, stairSide: 1.2, yaw: 0, scale: 1.02, robe: '#e8d9ba', acc: '#497773', lantern: 1, walk: 'stair', speed: 0.003, offset: 0.58 },
  { stairT: 0.78, stairSide: -1.4, yaw: 0, scale: 0.95, robe: '#8a4a3a', acc: '#f4e3c4', walk: 'stair', speed: 0.003, offset: 0.80 },
  { stairT: 0.9, stairSide: 0.8, yaw: 0, scale: 1.0, robe: '#f3e8d2', acc: '#3c5874', lantern: 1, walk: 'stair', speed: 0.0027, offset: 0.9 },
  // Temple courts
  { pos: [-58, 30], yaw: 4.0, scale: 1.0, robe: '#e9c46a', acc: '#8b2d24' },
  { pos: [-102, 12], yaw: 3.3, scale: 0.95, robe: '#f7ecd7', acc: '#2f5168', lantern: 1 },
  { pos: [-112, -18], yaw: 2.2, scale: 1.02, robe: '#c24a30', acc: '#f4e6c8' },
  { pos: [-66, -46], yaw: 3.6, scale: 0.9, robe: '#4c6d7c', acc: '#f1d28f' },
  // Lake pavilion & shore
  { pos: [-98, 140.5], yaw: 1.2, scale: 0.98, robe: '#f6ead2', acc: '#b44836', lantern: 1 },
  { pos: [-105, 141.5], yaw: 2.7, scale: 0.9, robe: '#7b3e4d', acc: '#f2ddb4' },
  { pos: [-92, 143], yaw: -1.3, scale: 0.94, robe: '#e8d7b6', acc: '#385f77' },
  { pos: [-30, 64], yaw: 1.9, scale: 1.0, robe: '#f4e8d0', acc: '#c04a31', lantern: 1 },
  // Village
  { pos: [278, 152], yaw: 2.9, scale: 0.96, robe: '#d9c39a', acc: '#456b70' },
  { pos: [286, 149], yaw: 3.15, scale: 0.86, robe: '#f3e6cc', acc: '#b23c2a' },
  { pos: [316, 152], yaw: 2.2, scale: 0.92, robe: '#486f8a', acc: '#f2d597' },
  { pos: [332, 160], yaw: 1.2, scale: 0.88, robe: '#f6ead1', acc: '#b94833', lantern: 1 },
  { pos: [352, 162], yaw: 1.7, scale: 0.9, robe: '#c9543d', acc: '#f6e4c0' },
  { pos: [262, 180], yaw: 0.4, scale: 0.94, robe: '#efe2c7', acc: '#3e6176' },
  { pos: [252, 188], yaw: 0.8, scale: 0.82, robe: '#e3cfa4', acc: '#a63a2c' },
  { pos: [236, 140], yaw: 2.4, scale: 0.94, robe: '#f0e3ca', acc: '#476c78', lantern: 1 },
  // Pagoda islet
  { pos: [826, 33], yaw: 3.6, scale: 1.0, robe: '#f5e9d2', acc: '#b23c2a' },
  { pos: [876, 42], yaw: 3.9, scale: 0.92, robe: '#395a75', acc: '#f0d49a', lantern: 1 },
  { pos: [898, 72], yaw: 4.4, scale: 0.96, robe: '#c24b33', acc: '#f8ebd1' },
  // West islet
  { pos: [-802, 26], yaw: 0.5, scale: 1.0, robe: '#f4e7cf', acc: '#3c6078', lantern: 1 },
  { pos: [-840, 18], yaw: 0.2, scale: 0.92, robe: '#d8c298', acc: '#a73c2c' },
  // Bridge walkers follow the arch bridge (u in 0..1, side offset)
  { bridgeU: 0.2, bridgeSide: -1.5, scale: 0.98, robe: '#f3e7cf', acc: '#b23b2a', walk: 'bridge', speed: 0.007, offset: 0.18, dir: 1 },
  { bridgeU: 0.24, bridgeSide: 1.1, scale: 0.9, robe: '#3c607a', acc: '#f2d99f', walk: 'bridge', speed: 0.007, offset: 0.22, dir: 1, lantern: 1 },
  { bridgeU: 0.62, bridgeSide: -0.8, scale: 1.0, robe: '#d5a36b', acc: '#f6e7ca', walk: 'bridge', speed: 0.0056, offset: 0.62, dir: -1, lantern: 1 },
  { bridgeU: 0.78, bridgeSide: 1.3, scale: 0.9, robe: '#f1e4cc', acc: '#b13c2a', walk: 'bridge', speed: 0.005, offset: 0.78, dir: 1 }
];

export const VIEWS = [
  {
    id: 'hero', label: '天阙远眺', index: '壹', en: 'THE HANGING REALM',
    pos: [82, 247, 1290], target: [4, 228, -40], fov: 48, mobileScale: 2.25,
    verse: '九霄悬玉界，万仞立青冥。',
    caption: '一座悬于云海之上的青绿江山：天柱峰、天阙宫、桃源村与蓬莱塔，尽收一眸。'
  },
  {
    id: 'stairs', label: '云梯问天', index: '贰', en: 'THE CLOUD STAIR',
    pos: [-356, 176, 276], target: [-146, 184, 12], fov: 41, mobileScale: 1.35,
    verse: '石阶盘千仞，行人一芥微。',
    caption: '自南天门起，石阶绕天池西岸蜿蜒而上。香客如芥，一步一登天。'
  },
  {
    id: 'lake', label: '天池镜影', index: '叁', en: 'MIRROR LAKE',
    pos: [150, 134, 344], target: [-72, 116, 46], fov: 50, mobileScale: 1.45,
    verse: '水底流霞色，亭浮明镜中。',
    caption: '天池映着流云与霞光。九曲桥通向湖心映月亭，宫阙飞瀑自承露殿前落入湖中。'
  },
  {
    id: 'village', label: '桃源人家', index: '肆', en: 'PEACH BLOSSOM VILLAGE',
    pos: [120, 170, 355], target: [316, 118, 138], fov: 45, mobileScale: 1.5,
    verse: '阡陌桑竹里，桃夭不知年。',
    caption: '良田、美池、桑竹之属。巨型桃树庇佑着炊烟人家，花瓣随风散入湖山。'
  },
  {
    id: 'pagoda', label: '蓬莱飞阁', index: '伍', en: 'PENGLAI PAGODA',
    pos: [652, 226, 318], target: [826, 180, -6], fov: 42, mobileScale: 1.5,
    verse: '一桥横碧落，飞阁出云来。',
    caption: '空中石桥连通蓬莱东屿，八角九重塔悬于万丈云渊之上，飞瀑自屿边垂落。'
  },
  {
    id: 'abyss', label: '云海俯瞰', index: '陆', en: 'SEA OF CLOUDS',
    pos: [470, 800, 1690], target: [0, 175, -20], fov: 43, mobileScale: 2.2,
    verse: '忽闻海上有仙山，山在虚无缥缈间。',
    caption: '换一个高度看：三岛悬空、万瀑垂云。整座仙山不过是云海之上的一枚浮玉。'
  }
];

export const VIEW_MAP = Object.fromEntries(VIEWS.map((v) => [v.id, v]));

// Points of interest used by clouds, birds & waterfalls.
export const FALLS = {
  stream: { theta: 1.038, x: STREAM_END.x, y: STREAM_END.y, z: STREAM_END.z, length: 520, w0: 5.0, w1: 34, name: '悬瀑' }
};
