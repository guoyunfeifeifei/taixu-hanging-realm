import './video.css';

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { THEMES } from './world/themes.js';
import { ISLETS } from './world/layout.js';
import { createMainIsland, createIslet, createDistantIslands } from './world/terrain.js';
import { makeCloudTextures, makeGrainDataUrl } from './textures.js';
import { SkySystem } from './world/sky.js';
import { WaterSystem, getFallMist } from './world/water.js';
import { LanternSystem, createArchitecture, stairSample } from './world/architecture.js';
import { createVegetation } from './world/vegetation.js';
import { LifeSystem } from './world/life.js';
import { applyMaterialTheme } from './world/materials.js';
import { renderSoundtrack } from './video-audio.js';

// ---------------------------------------------------------------------------
// Film constants & timeline
// ---------------------------------------------------------------------------
const FPS = 24;
const DURATION = 28.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 672
const W = 1920, H = 1080;
const LOGIN = 'guoyun' + 'fei'.repeat(3);
const SITE_BASE = LOGIN + '.github.io/taixu-hanging-realm';
const LANG = (document.documentElement.lang || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
const IS_ZH = LANG === 'zh';
const SITE_URL = SITE_BASE + (IS_ZH ? '/zh.html' : '');
const CUT_FADE = 0.22; // seconds each side of a cut

const COPY = {
  en: {
    ltNumFmt: (index) => 'SHOT ' + index,
    loader: {
      clouds: 'Gathering clouds...',
      peaks: 'Raising the peaks...',
      water: 'Drawing water and sky-falls...',
      palaces: 'Building the palaces...',
      trees: 'Planting pines and peach trees...',
      life: 'Setting travelers and cranes in motion...'
    },
    shots: {
      s01: { type: 'EXTREME WIDE', moodLabel: 'DAWN' },
      s02: { type: 'MEDIUM', moodLabel: 'CELADON', title: 'The Cloud Stair', line: 'Stone steps climb a thousand feet; travelers pass like seeds of dust.' },
      s03: { type: 'MEDIUM', moodLabel: 'CELADON', title: 'Mirror Lake', line: 'A cascade falls from the palace; a pavilion floats on the mirror.' },
      s04: { type: 'CLOSE', moodLabel: 'DUSK', title: 'Peach Blossom Village', line: 'Petals drift past lantern light while the old tree keeps its years.' },
      s05: { type: 'EXTREME CLOSE-UP', moodLabel: 'DUSK', title: 'A Grain of Dust', line: 'One lantern, a few stone steps, and a mountain that does not notice.' },
      s06: { type: 'MEDIUM WIDE', moodLabel: 'DUSK', title: 'Bridge to Penglai', line: 'A stone span crosses the blue void; lanterns wake one by one.' },
      s07: { type: 'WIDE', moodLabel: 'MOONLIT', title: 'Sea of Clouds', line: 'Three floating isles, a thousand lanterns, one piece of jade in the dark.' },
      s08: { type: 'END CARD', moodLabel: 'MOONLIT' }
    }
  },
  zh: {
    ltNumFmt: (index) => '第 ' + index + ' 镜',
    loader: {
      clouds: '聚云成海…',
      peaks: '拔起群峰…',
      water: '引水成瀑…',
      palaces: '起宫阙楼台…',
      trees: '植松种桃…',
      life: '点染行人仙鹤…'
    },
    shots: {
      s01: { type: '大远景', moodLabel: '晨曦' },
      s02: { type: '中景', moodLabel: '青岚', title: '云梯问天', line: '石阶盘千仞，行人一芥微。' },
      s03: { type: '中景', moodLabel: '青岚', title: '天池镜影', line: '水底流霞色，亭浮明镜中。' },
      s04: { type: '近景', moodLabel: '暮金', title: '桃源人家', line: '阡陌桑竹里，桃夭不知年。' },
      s05: { type: '特写', moodLabel: '暮金', title: '一芥行人', line: '一盏灯，几级石阶，一座不曾留意的山。' },
      s06: { type: '中远景', moodLabel: '暮金', title: '蓬莱飞阁', line: '一桥横碧落，飞阁出云来。' },
      s07: { type: '远景', moodLabel: '月夜', title: '云海俯瞰', line: '忽闻海上有仙山，山在虚无缥缈间。' },
      s08: { type: '片尾', moodLabel: '月夜' }
    }
  }
};
const T = COPY[LANG];

const SHOTS = [
  { id: 's01', index: '01', theme: 'dawn', start: 0.0, end: 4.5,
    cam: { p0: [260, 380, 1860], p1: [100, 268, 1400], t0: [-14, 166, -22], t1: [4, 232, -38], f0: 37, f1: 44 } },
  { id: 's02', index: '02', theme: 'qinglan', start: 4.5, end: 8.25,
    cam: { p0: [-394, 202, 316], p1: [-326, 176, 252], t0: [-152, 184, 24], t1: [-132, 190, 2], f0: 42, f1: 39 } },
  { id: 's03', index: '03', theme: 'qinglan', start: 8.25, end: 12.0,
    cam: { p0: [182, 150, 364], p1: [66, 122, 300], t0: [-68, 124, 44], t1: [-84, 134, 34], f0: 48, f1: 46 } },
  { id: 's04', index: '04', theme: 'dusk', start: 12.0, end: 15.5,
    cam: { p0: [140, 174, 364], p1: [204, 152, 322], t0: [322, 116, 140], t1: [344, 106, 146], f0: 45, f1: 39 } },
  { id: 's05', index: '05', theme: 'dusk', start: 15.5, end: 18.5, walker: true },
  { id: 's06', index: '06', theme: 'dusk', start: 18.5, end: 22.0,
    cam: { p0: [548, 184, 302], p1: [676, 218, 300], t0: [758, 172, 20], t1: [806, 174, -4], f0: 41, f1: 38.5 } },
  { id: 's07', index: '07', theme: 'moon', start: 22.0, end: 25.0,
    cam: { p0: [430, 832, 1768], p1: [520, 724, 1610], t0: [0, 160, -24], t1: [0, 150, -10], f0: 44, f1: 42 } },
  { id: 's08', index: '08', theme: 'moon', start: 25.0, end: 28.0, endCard: true,
    cam: { p0: [520, 724, 1610], p1: [560, 688, 1556], t0: [0, 150, -10], t1: [0, 152, -8], f0: 42, f1: 42 } }
].map((shot) => ({ ...shot, ...T.shots[shot.id] }));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
const $ = (id) => document.getElementById(id);
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => r()));
const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');

const el = {
  head: $('film-head'), foot: $('film-foot'), slateShot: $('slate-shot'), slateType: $('slate-type'), slateMood: $('slate-mood'),
  titleCard: $('title-card'), lower: $('lower-third'), ltNum: $('lt-num'), ltType: $('lt-type'), ltMood: $('lt-mood'),
  ltTitle: $('lt-title'), ltLine: $('lt-line'),
  endCard: $('end-card'), progressFill: $('film-progress-fill'), timeCur: $('film-time-cur'), black: $('black-fade'),
  grain: $('film-grain'), boot: $('boot'), bootNote: $('boot-note'), endUrl: $('end-url')
};

// ---------------------------------------------------------------------------
// World setup
// ---------------------------------------------------------------------------
let renderer, scene, camera, composer, bloomPass, gradePass;
let sky, water, lanterns, vegetation, life;
let hemiLight, keyLight, rimLight;
const pointLights = [];
let currentThemeId = null;
let ready = false;
let posterMode = false;
let lastT = 0;
let lastShotId = 's01';
const _center = new THREE.Vector3(0, 110, -20);

function setBoot(note) { if (el.bootNote) el.bootNote.textContent = note; }

function makeGradePass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(l), col, 1.14);
        col = (col - 0.5) * 1.055 + 0.5;
        col += vec3(-0.012, 0.003, 0.02) * (1.0 - smoothstep(0.0, 0.45, l));
        col += vec3(0.02, 0.008, -0.012) * smoothstep(0.55, 1.0, l);
        vec2 q = (vUv - 0.5) * vec2(1.1, 1.0);
        col *= 1.0 - smoothstep(0.46, 0.86, length(q)) * 0.1;
        float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        col += g * 0.012;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  });
}

function applyTheme(id) {
  if (!THEMES[id] || id === currentThemeId) return;
  currentThemeId = id;
  const t = THEMES[id];
  applyMaterialTheme(t);
  scene.background.set(t.sky.abyss);
  scene.fog.color.set(t.fog.color);
  scene.fog.density = t.fog.density;
  const L = t.lights;
  hemiLight.color.set(L.hemiSky); hemiLight.groundColor.set(L.hemiGround); hemiLight.intensity = L.hemiIntensity;
  const kd = new THREE.Vector3().fromArray(L.keyDir).normalize();
  keyLight.position.copy(_center).addScaledVector(kd, 1450);
  keyLight.target.position.set(0, 140, -60);
  keyLight.color.set(L.keyColor); keyLight.intensity = L.keyIntensity;
  const sd = new THREE.Vector3().fromArray(t.sky.sunDir).normalize();
  rimLight.position.copy(_center).addScaledVector(sd, 1500);
  rimLight.target.position.set(0, 140, -50);
  rimLight.color.set(L.rimColor); rimLight.intensity = L.rimIntensity;
  for (const pl of pointLights) pl.intensity = L.pointIntensity;
  renderer.toneMappingExposure = t.air.exposure;
  bloomPass.strength = t.air.bloomStrength;
  bloomPass.radius = t.air.bloomRadius;
  bloomPass.threshold = t.air.bloomThreshold;
  sky.setTheme(t);
  water.applyTheme(t);
  lanterns.applyTheme(t);
  life.applyTheme(t);
}

const ZH_PLAQUE_TEXT = '南天门承露殿紫宸殿天阙宫映月亭瀛洲台';
const ZH_FONT_TEXT = IS_ZH
  ? [document.body.innerText, JSON.stringify(T), ZH_PLAQUE_TEXT, '第镜太虚悬境0123456789/:·. ', SITE_URL].join(' ').replace(/\s+/g, ' ').trim()
  : '';

async function loadFonts() {
  if (IS_ZH) {
    await Promise.all([
      import('@fontsource/noto-serif-sc/400.css'),
      import('@fontsource/noto-serif-sc/600.css'),
      import('@fontsource/ma-shan-zheng/400.css')
    ]).catch(() => {});
    await Promise.all([
      document.fonts.load('400 58px "Ma Shan Zheng"', ZH_FONT_TEXT),
      document.fonts.load('600 24px "Noto Serif SC"', ZH_FONT_TEXT),
      document.fonts.load('400 24px "Noto Serif SC"', ZH_FONT_TEXT)
    ]).catch(() => {});
  } else {
    await Promise.all([
      import('@fontsource/cormorant-garamond/latin-500.css'),
      import('@fontsource/cormorant-garamond/latin-600.css'),
      import('@fontsource/cormorant-garamond/latin-500-italic.css')
    ]).catch(() => {});
    await Promise.all([
      document.fonts.load('600 44px "Cormorant Garamond"', 'CELESTIAL PALACE GATE OF HEAVEN'),
      document.fonts.load('italic 500 28px "Cormorant Garamond"', 'A world adrift above the clouds'),
      document.fonts.load('600 20px "Cormorant Garamond"', 'EXTREME WIDE CELADON MOONLIT')
    ]).catch(() => {});
  }
  await document.fonts.ready.catch(() => {});
}

async function buildWorld() {
  await loadFonts();

  const canvas = $('film-canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = THEMES.dawn.air.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(THEMES.dawn.sky.abyss);
  scene.fog = new THREE.FogExp2(THEMES.dawn.fog.color, THEMES.dawn.fog.density);
  camera = new THREE.PerspectiveCamera(44, W / H, 0.6, 15000);

  hemiLight = new THREE.HemisphereLight('#b9d4ff', '#f0bd9e', 1.0);
  scene.add(hemiLight);
  keyLight = new THREE.DirectionalLight('#ffd6af', 2.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(4096, 4096);
  keyLight.shadow.camera.near = 200;
  keyLight.shadow.camera.far = 3200;
  const sc = keyLight.shadow.camera;
  sc.left = -1080; sc.right = 1080; sc.top = 900; sc.bottom = -760;
  sc.updateProjectionMatrix();
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 1.1;
  keyLight.target.position.set(0, 140, -60);
  scene.add(keyLight, keyLight.target);
  rimLight = new THREE.DirectionalLight('#ffc27e', 1.2);
  rimLight.target.position.set(0, 160, -40);
  scene.add(rimLight, rimLight.target);
  for (const [x, y, z, dist] of [[-86, 252, -16, 300], [290, 102, 132, 240], [878, 172, -2, 280], [-98, 66, 140, 150]]) {
    const pl = new THREE.PointLight('#ffae62', 1000, dist, 2.0);
    pl.position.set(x, y, z);
    scene.add(pl);
    pointLights.push(pl);
  }

  setBoot(T.loader.clouds);
  const cloudTextures = makeCloudTextures();
  const fallMist = getFallMist();
  sky = new SkySystem(scene, cloudTextures, fallMist);

  setBoot(T.loader.peaks);
  await nextPaint();
  scene.add(createMainIsland());
  scene.add(createIslet(ISLETS.east, { rings: 38, sectors: 108, vRings: 20 }));
  scene.add(createIslet(ISLETS.west, { rings: 36, sectors: 104, vRings: 20 }));
  scene.add(createDistantIslands());

  setBoot(T.loader.water);
  await nextPaint();
  water = new WaterSystem(scene);

  setBoot(T.loader.palaces);
  await nextPaint();
  lanterns = new LanternSystem();
  const architecture = createArchitecture(scene, lanterns, LANG);

  setBoot(T.loader.trees);
  await nextPaint();
  vegetation = createVegetation(scene);

  lanterns.collect(architecture);
  lanterns.collect(vegetation.group);
  scene.add(lanterns.finalize());

  setBoot(T.loader.life);
  await nextPaint();
  life = new LifeSystem(scene);

  composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = 4;
  composer.renderTarget2.samples = 4;
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), THEMES.dawn.air.bloomStrength, THEMES.dawn.air.bloomRadius, THEMES.dawn.air.bloomThreshold);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  gradePass = makeGradePass();
  composer.addPass(gradePass);

  try { el.grain.style.backgroundImage = 'url(' + makeGrainDataUrl() + ')'; } catch (e) {}
  el.endUrl.textContent = SITE_URL;
}

// ---------------------------------------------------------------------------
// Camera choreography
// ---------------------------------------------------------------------------
function walkerPos(t) {
  // Mirrors the pilgrim animation in src/world/life.js (PEOPLE stair walker i = 9, beige robe with lantern).
  const offset = 0.58, speed = 0.003, side = 1.2;
  const phase = offset * 6.283 + t * speed * 6.283 * 0.62;
  const s = 0.045 + 0.9 * (0.5 - 0.5 * Math.cos(phase));
  return stairSample(s, side);
}

function computePose(shot, t, u) {
  if (shot.walker) {
    // Camera stands inside the stair corridor, slightly downhill of the pilgrim, gliding closer.
    const q = walkerPos(t);
    const back = lerp(8.6, 6.8, u), lat = lerp(-1.1, -0.85, u), up = lerp(1.5, 1.25, u);
    const aimFwd = lerp(7.0, 5.4, u), aimLat = lerp(1.8, 2.0, u), aimUp = lerp(1.8, 1.7, u);
    return {
      pos: new THREE.Vector3(q.x - q.dx * back + q.rx * lat, q.y + up, q.z - q.dz * back + q.rz * lat),
      target: new THREE.Vector3(q.x + q.dx * aimFwd + q.rx * aimLat, q.y + aimUp, q.z + q.dz * aimFwd + q.rz * aimLat),
      fov: lerp(38, 35, u)
    };
  }
  const c = shot.cam;
  return {
    pos: new THREE.Vector3(lerp(c.p0[0], c.p1[0], u), lerp(c.p0[1], c.p1[1], u), lerp(c.p0[2], c.p1[2], u)),
    target: new THREE.Vector3(lerp(c.t0[0], c.t1[0], u), lerp(c.t0[1], c.t1[1], u), lerp(c.t0[2], c.t1[2], u)),
    fov: lerp(c.f0, c.f1, u)
  };
}

function shotAt(t) {
  for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i].end || i === SHOTS.length - 1) return SHOTS[i];
  return SHOTS[SHOTS.length - 1];
}

// ---------------------------------------------------------------------------
// Overlay update: pure function of film time.
// ---------------------------------------------------------------------------
function fmtTime(t) {
  const s = Math.max(0, Math.min(28, Math.round(t)));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function updateOverlay(t, shot) {
  if (posterMode) {
    el.head.style.opacity = '0'; el.foot.style.opacity = '0'; el.black.style.opacity = '0';
    el.lower.style.opacity = '0'; el.endCard.style.opacity = '0';
    el.titleCard.style.opacity = '1'; el.titleCard.style.transform = 'translateY(-50%)';
    return;
  }

  const chromeOp = smooth(0.45, 1.05, t) * (1 - smooth(24.82, 25.12, t));
  el.head.style.opacity = String(chromeOp);
  el.foot.style.opacity = String(chromeOp);
  el.slateShot.textContent = shot.index + ' / 07';
  el.slateType.textContent = shot.type;
  el.slateMood.textContent = shot.moodLabel;
  el.progressFill.style.width = (clamp(t / DURATION) * 100).toFixed(3) + '%';
  el.timeCur.textContent = fmtTime(Math.floor(t));

  // opening title card (shot 01)
  let titleOp = 0, titleY = 0;
  if (shot.id === 's01') {
    const uIn = easeOutCubic(clamp((t - 0.7) / 0.85));
    const uOut = 1 - easeInOutSine(clamp((t - 3.68) / 0.6));
    titleOp = uIn * uOut;
    titleY = (1 - uIn) * 26 - (1 - uOut) * 10;
  }
  el.titleCard.style.opacity = titleOp.toFixed(4);
  el.titleCard.style.transform = 'translateY(calc(-50% + ' + titleY.toFixed(2) + 'px))';

  // lower third (shots 02-07)
  let lowerOp = 0, lowerY = 0;
  if (!shot.endCard && shot.id !== 's01') {
    const tau = t - shot.start;
    const dur = shot.end - shot.start;
    const uIn = easeOutCubic(clamp((tau - 0.3) / 0.55));
    const uOut = 1 - easeInOutSine(clamp((tau - (dur - 0.5)) / 0.4));
    lowerOp = uIn * uOut;
    lowerY = (1 - uIn) * 20;
    if (lowerOp > 0.0005) {
      el.ltNum.textContent = T.ltNumFmt(shot.index);
      el.ltType.textContent = shot.type;
      el.ltMood.textContent = shot.moodLabel;
      el.ltTitle.textContent = shot.title;
      el.ltLine.textContent = shot.line;
    }
  }
  el.lower.style.opacity = lowerOp.toFixed(4);
  el.lower.style.transform = 'translateY(' + lowerY.toFixed(2) + 'px)';

  // end card (shot 08): full-bleed layer fades in place so its box never leaves the frame
  let endOp = 0;
  if (shot.endCard) endOp = easeOutCubic(clamp((t - 25.28) / 0.85));
  el.endCard.style.transform = 'none';
  el.endCard.style.opacity = endOp.toFixed(4);

  // fade from/to black and through each cut
  let black = 0;
  if (t < 0.75) black = Math.max(black, 1 - easeInOutSine(clamp(t / 0.75)));
  for (let i = 1; i < SHOTS.length; i++) {
    const d = Math.abs(t - SHOTS[i].start);
    if (d < CUT_FADE) black = Math.max(black, 1 - easeInOutSine(clamp(d / CUT_FADE)));
  }
  if (t > 27.22) black = Math.max(black, easeInOutSine(clamp((t - 27.22) / 0.72)));
  el.black.style.opacity = black.toFixed(4);
}

// ---------------------------------------------------------------------------
// Render a film time (seconds)
// ---------------------------------------------------------------------------
function renderAt(t) {
  t = Math.max(0, Math.min(DURATION - 0.0001, t));
  const shot = shotAt(t);
  lastT = t; lastShotId = shot.id;
  const u = clamp((t - shot.start) / (shot.end - shot.start));
  const eased = easeInOutSine(u);

  if (shot.theme !== currentThemeId) applyTheme(shot.theme);
  const pose = computePose(shot, t, eased);
  camera.position.copy(pose.pos);
  camera.fov = pose.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(pose.target);
  camera.updateMatrixWorld(true);

  sky.update(t, camera);
  water.update(t, 1 / FPS);
  vegetation.update(t);
  life.update(t, camera, renderer);
  lanterns.update(t, camera, renderer);

  composer.render();
  updateOverlay(t, shot);
}

// ---------------------------------------------------------------------------
// Public capture API
// ---------------------------------------------------------------------------
window.__VIDEO_APP = {
  FPS, DURATION, TOTAL_FRAMES, W, H, SITE_URL, edition: LANG, lang: LANG,
  get ready() { return ready; },
  shots: SHOTS.map((s) => ({ id: s.id, index: s.index, type: s.type, theme: s.theme, start: s.start, end: s.end, title: s.title || null })),
  setTime(t) { const v = Number(t) || 0; renderAt(v); return lastT; },
  setFrame(i) { const t = (Number(i) || 0) / FPS; renderAt(t); return lastT; },
  stills(shotId, u = 0.5) {
    const shot = SHOTS.find((s) => s.id === shotId) || SHOTS[0];
    const t = shot.start + (shot.end - shot.start) * u;
    renderAt(t);
    return lastT;
  },
  setPoster(on) { posterMode = !!on; renderAt(lastT || 3.15); },
  async renderSoundtrack() { return renderSoundtrack(); },
  state() {
    return { ready, time: lastT, shot: lastShotId, theme: currentThemeId, poster: posterMode, camera: camera ? camera.position.toArray() : null };
  }
};

async function boot() {
  try {
    await buildWorld();
    posterMode = params.has('poster');
    const initialT = posterMode ? 3.15 : (params.has('t') ? Number(params.get('t')) : 0);
    applyTheme('dawn');
    renderAt(initialT);
    renderAt(initialT);
    ready = true;
    el.boot.classList.add('hidden');
    if (!CAPTURE && !posterMode) {
      let cur = initialT;
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        cur += dt; if (cur >= DURATION) cur = 0;
        renderAt(cur);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  } catch (err) {
    console.error(err);
    setBoot('Film setup failed: ' + (err && err.message ? err.message : String(err)));
  }
}

boot();