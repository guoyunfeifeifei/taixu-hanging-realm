import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import './style.css';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { THEMES, THEME_ORDER } from './world/themes.js';
import { VIEWS, VIEW_MAP, ISLETS } from './world/layout.js';
import { createMainIsland, createIslet, createDistantIslands } from './world/terrain.js';
import { makeCloudTextures, makeGrainDataUrl } from './textures.js';
import { SkySystem } from './world/sky.js';
import { WaterSystem, getFallMist } from './world/water.js';
import { LanternSystem, createArchitecture } from './world/architecture.js';
import { createVegetation } from './world/vegetation.js';
import { LifeSystem } from './world/life.js';
import { applyMaterialTheme } from './world/materials.js';
import { AudioEngine } from './audio.js';
import { EDITION, STR, localizeView, themeText } from './i18n.js';

// ---------------------------------------------------------------------------
// URL params & helpers
// ---------------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const $ = (sel) => document.querySelector(sel);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

const state = {
  ready: false,
  time: parseFloat(params.get('t') || '0') || 0,
  paused: params.has('t'),
  view: VIEW_MAP[params.get('view')] ? params.get('view') : 'hero',
  theme: THEMES[params.get('theme')] ? params.get('theme') : 'dawn',
  tour: false,
  tourTimer: 0,
  audio: false
};

let renderer, scene, camera, controls, composer, bloomPass, gradePass;
let sky, water, lanterns, architecture, vegetation, life, audio;
let hemiLight, keyLight, rimLight;
const pointLights = [];
let currentTheme = THEMES[state.theme];
let tween = null;
const _targetCenter = new THREE.Vector3(0, 110, -20);

function setLoaderNote(text) {
  const el = $('#loader-note');
  if (el) el.textContent = text;
}

let toastTimer = 0;
function showToast(text) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
}

// ---------------------------------------------------------------------------
// Build world
// ---------------------------------------------------------------------------
async function init() {
  // Chinese fonts are only fetched on the Chinese page; the English page ships Latin fonts only.
  if (EDITION === 'zh') {
    await Promise.all([
      import('@fontsource/noto-serif-sc/400.css'),
      import('@fontsource/noto-serif-sc/600.css'),
      import('@fontsource/ma-shan-zheng/400.css')
    ]).catch(() => {});
  }
  const fontLoads = [
    document.fonts.load('600 44px "Cormorant Garamond"', 'CELESTIAL PALACE GATE OF HEAVEN'),
    document.fonts.load('italic 500 20px "Cormorant Garamond"', 'The Hanging Realm')
  ];
  if (EDITION === 'zh') {
    fontLoads.push(
      document.fonts.load('400 64px "Ma Shan Zheng"', '太虚悬境天阙宫南天门映月亭承露殿紫宸殿桃源居瀛洲台蓬莱东屿'),
      document.fonts.load('600 24px "Noto Serif SC"', '太虚悬境')
    );
  }
  await Promise.all(fontLoads).catch(() => {});
  setLoaderNote(STR.loader.start);
  await nextFrame();

  const canvas = $('#scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  const lowQ = params.get('quality') === 'low' || isCoarse || window.innerWidth < 720;
  const dprCap = lowQ ? 1.35 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = currentTheme.air.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(currentTheme.sky.abyss);
  scene.fog = new THREE.FogExp2(currentTheme.fog.color, currentTheme.fog.density);

  camera = new THREE.PerspectiveCamera(VIEW_MAP[state.view].fov, window.innerWidth / window.innerHeight, 0.6, 15000);

  // ---- lights
  hemiLight = new THREE.HemisphereLight('#b9d4ff', '#f0bd9e', 1.1);
  scene.add(hemiLight);
  keyLight = new THREE.DirectionalLight('#ffd6af', 3.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(lowQ ? 2048 : 4096, lowQ ? 2048 : 4096);
  keyLight.shadow.camera.near = 200;
  keyLight.shadow.camera.far = 3200;
  const sc = keyLight.shadow.camera;
  sc.left = -1080; sc.right = 1080; sc.top = 900; sc.bottom = -760;
  sc.updateProjectionMatrix();
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 1.1;
  keyLight.target.position.set(0, 140, -60);
  scene.add(keyLight, keyLight.target);
  rimLight = new THREE.DirectionalLight('#ffc27e', 1.3);
  rimLight.target.position.set(0, 160, -40);
  scene.add(rimLight, rimLight.target);
  const pLightDefs = [
    [-86, 252, -16, 300], [290, 102, 132, 240], [878, 172, -2, 280], [-98, 66, 140, 150]
  ];
  for (const [x, y, z, dist] of pLightDefs) {
    const pl = new THREE.PointLight('#ffae62', 1000, dist, 2.0);
    pl.position.set(x, y, z);
    scene.add(pl);
    pointLights.push(pl);
  }

  // ---- sky, cloud sea, mist (constructed before terrain so water mist is registered)
  const cloudTextures = makeCloudTextures();
  const fallMist = getFallMist();
  setLoaderNote(STR.loader.sky);
  await nextFrame();
  sky = new SkySystem(scene, cloudTextures, fallMist);

  // ---- main island, satellite islets, distant ranges
  setLoaderNote(STR.loader.land);
  await nextFrame();
  scene.add(createMainIsland());
  scene.add(createIslet(ISLETS.east, { rings: 38, sectors: 108, vRings: 20 }));
  scene.add(createIslet(ISLETS.west, { rings: 36, sectors: 104, vRings: 20 }));
  scene.add(createDistantIslands());

  // ---- water
  setLoaderNote(STR.loader.water);
  await nextFrame();
  water = new WaterSystem(scene);

  // ---- architecture
  setLoaderNote(STR.loader.arch);
  await nextFrame();
  lanterns = new LanternSystem();
  architecture = createArchitecture(scene, lanterns, EDITION);

  // ---- vegetation
  setLoaderNote(STR.loader.trees);
  await nextFrame();
  vegetation = createVegetation(scene);

  // collect lanterns from architecture & the giant peach tree
  lanterns.collect(architecture);
  lanterns.collect(vegetation.group);
  scene.add(lanterns.finalize());

  // ---- life
  setLoaderNote(STR.loader.life);
  await nextFrame();
  life = new LifeSystem(scene);

  // ---- post-processing
  composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = lowQ ? 0 : 4;
  composer.renderTarget2.samples = lowQ ? 0 : 4;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), currentTheme.air.bloomStrength, currentTheme.air.bloomRadius, currentTheme.air.bloomThreshold);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  // gentle cinematic finishing: teal shadows, warm highlights, subtle vignette & grain
  gradePass = new ShaderPass({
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
        col = mix(vec3(l), col, 1.13);
        col = (col - 0.5) * 1.055 + 0.5;
        col += vec3(-0.012, 0.003, 0.02) * (1.0 - smoothstep(0.0, 0.45, l));
        col += vec3(0.02, 0.008, -0.012) * smoothstep(0.55, 1.0, l);
        vec2 q = (vUv - 0.5) * vec2(1.12, 1.0);
        float vig = smoothstep(0.4, 0.82, length(q));
        col *= 1.0 - vig * 0.15;
        float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        col += g * 0.014;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  });
  composer.addPass(gradePass);

  // ---- controls
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.46;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.7;
  controls.screenSpacePanning = true;
  controls.minDistance = 32;
  controls.maxDistance = 3200;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI * 0.78;
  controls.autoRotate = params.get('spin') === '1';
  controls.autoRotateSpeed = 0.22;
  controls.addEventListener('start', () => {
    if (state.tour) toggleTour(false);
  });

  // grain overlay
  const grain = $('#grain');
  if (grain) grain.style.backgroundImage = `url(${makeGrainDataUrl()})`;

  // ---- UI wiring
  buildUI();
  applyTheme(state.theme, true);
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);

  // initial camera (resolveViewPose adapts framing for portrait / narrow screens)
  const v = VIEW_MAP[state.view];
  const allowIntro = params.get('intro') !== '0' && !params.has('view') && !params.get('t') && !prefersReduced;
  if (allowIntro) {
    const hp = resolveViewPose(VIEW_MAP.hero);
    controls.target.copy(hp.target);
    camera.position.copy(hp.pos).sub(hp.target).multiplyScalar(1.55).add(hp.target);
    camera.position.y += 190;
    camera.fov = 46; camera.updateProjectionMatrix();
  } else {
    const pose = resolveViewPose(v);
    camera.position.copy(pose.pos);
    controls.target.copy(pose.target);
    camera.fov = pose.fov; camera.updateProjectionMatrix();
  }
  controls.update();
  updateCopy(v, true);
  updateViewButtons();

  if (params.get('ui') === '0') { document.body.classList.add('ui-hidden'); document.body.classList.add('clean-capture'); }
  if (state.paused) updateTimeLabel?.();

  // first frame (compile)
  setLoaderNote(STR.loader.ready);
  await nextFrame();
  sky.update(state.time, camera);
  water.update(state.time, 0.016);
  life.update(state.time, camera, renderer);
  lanterns.update(state.time, camera, renderer);
  composer.render();
  await nextFrame();
  state.ready = true;
  audio = new AudioEngine();

  // reveal
  $('#loader').classList.add('done');
  document.body.classList.add('ready');
  if (allowIntro) {
    startView(state.view, { instant: false, duration: 5200, intro: true });
  }
  lastNow = performance.now();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// UI construction & updates
// ---------------------------------------------------------------------------
function buildUI() {
  const ts = $('#theme-switch');
  ts.innerHTML = '';
  for (const id of THEME_ORDER) {
    const t = THEMES[id];
    const tx = themeText(t);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-btn';
    btn.dataset.theme = id;
    btn.title = tx.tagline;
    btn.setAttribute('aria-label', STR.ariaTheme(tx.label));
    btn.innerHTML = `<span class="swatch" style="background:${t.sky.sunGlow}"></span><span>${tx.label}</span>`;
    btn.addEventListener('click', () => { applyTheme(id, false); });
    ts.appendChild(btn);
  }
  const nav = $('#views');
  nav.innerHTML = '';
  for (const raw of VIEWS) {
    const v = localizeView(raw);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'view-btn';
    btn.dataset.view = v.id;
    btn.innerHTML = `<span class="num">${v.index}</span><span class="lbl">${v.label}</span>`;
    btn.addEventListener('click', () => {
      stopTour(false);
      startView(v.id, { instant: false, duration: 2400 });
    });
    nav.appendChild(btn);
  }
  $('#btn-audio').addEventListener('click', toggleAudio);
  $('#btn-tour').addEventListener('click', () => toggleTour());
  $('#btn-hide').addEventListener('click', () => setUiHidden(true));
  $('#btn-show').addEventListener('click', () => setUiHidden(false));
  $('#btn-hide').title = STR.titles.hide;
  $('#btn-show').title = STR.titles.show;
  $('#btn-show').setAttribute('aria-label', STR.titles.show);
}

function updateViewButtons() {
  document.querySelectorAll('.view-btn').forEach((b) => {
    const on = b.dataset.view === state.view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'true' : 'false');
  });
  const active = document.querySelector('.view-btn.active');
  if (active && active.scrollIntoView) {
    try { active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
  }
}

function updateCopy(v, silent = false) {
  const wrap = $('.view-copy');
  if (!wrap) return;
  const lv = localizeView(v);
  const set = () => {
    $('#view-index').textContent = lv.index;
    $('#view-en').textContent = lv.en;
    $('#view-title').textContent = lv.label;
    $('#view-verse').textContent = lv.verse;
    $('#view-desc').textContent = lv.caption;
  };
  if (silent) { set(); return; }
  wrap.classList.remove('swap');
  void wrap.offsetWidth;
  set();
  wrap.classList.add('swap');
}

function updateThemeButtons() {
  document.querySelectorAll('.theme-btn').forEach((b) => {
    const on = b.dataset.theme === state.theme;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function updateTourButton() {
  const b = $('#btn-tour');
  if (!b) return;
  b.setAttribute('aria-pressed', state.tour ? 'true' : 'false');
  b.title = state.tour ? STR.titles.tourOff : STR.titles.tourOn;
}

function updateAudioButton() {
  const b = $('#btn-audio');
  if (!b) return;
  b.setAttribute('aria-pressed', state.audio ? 'true' : 'false');
  b.title = state.audio ? STR.titles.soundOff : STR.titles.soundOn;
}

function setUiHidden(hidden) {
  document.body.classList.toggle('ui-hidden', hidden);
}

function updateTimeLabel() {}

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------
function applyTheme(id, silent = false) {
  if (!THEMES[id]) return;
  state.theme = id;
  currentTheme = THEMES[id];
  const t = currentTheme;
  applyMaterialTheme(t);

  // DOM accent
  const root = document.documentElement;
  root.style.setProperty('--accent', t.ui.accent);
  root.style.setProperty('--accent-2', t.ui.accent2);
  root.style.setProperty('--accent-glow', t.ui.glow);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.sky.abyss;
  updateThemeButtons();

  if (!scene) return;
  scene.background.set(t.sky.abyss);
  scene.fog.color.set(t.fog.color);
  scene.fog.density = t.fog.density;

  // lights
  const L = t.lights;
  hemiLight.color.set(L.hemiSky); hemiLight.groundColor.set(L.hemiGround); hemiLight.intensity = L.hemiIntensity;
  const kd = new THREE.Vector3().fromArray(L.keyDir).normalize();
  keyLight.position.copy(_targetCenter).addScaledVector(kd, 1450);
  keyLight.target.position.set(0, 140, -60);
  keyLight.color.set(L.keyColor); keyLight.intensity = L.keyIntensity;
  const sd = new THREE.Vector3().fromArray(t.sky.sunDir).normalize();
  rimLight.position.copy(_targetCenter).addScaledVector(sd, 1500);
  rimLight.target.position.set(0, 140, -50);
  rimLight.color.set(L.rimColor); rimLight.intensity = L.rimIntensity;
  for (const pl of pointLights) pl.intensity = L.pointIntensity;

  renderer.toneMappingExposure = t.air.exposure;
  if (bloomPass) {
    bloomPass.strength = t.air.bloomStrength;
    bloomPass.radius = t.air.bloomRadius;
    bloomPass.threshold = t.air.bloomThreshold;
  }
  sky.applyTheme ? sky.applyTheme(t) : sky.setTheme(t);
  water.applyTheme(t);
  lanterns.applyTheme(t);
  life.applyTheme(t);
  if (!silent) { const tx = themeText(t); showToast(STR.toast.theme(tx.label, tx.tagline)); }
}

// ---------------------------------------------------------------------------
// Camera choreography
// ---------------------------------------------------------------------------
function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// Adapt a view's camera for portrait / narrow viewports so the world still fits the frame.
function resolveViewPose(v) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const base = v.mobileScale ?? 1.45;
  const k = aspect >= 1.12 ? 0 : Math.min(1, Math.max(0, (1.12 - aspect) / 0.66));
  const scale = 1 + (base - 1) * k;
  const target = new THREE.Vector3().fromArray(v.target);
  const pos = new THREE.Vector3().fromArray(v.pos).sub(target).multiplyScalar(scale).add(target);
  return { pos, target, fov: v.fov };
}

function startView(id, { instant = false, duration = 2400, intro = false } = {}) {
  const v = VIEW_MAP[id];
  if (!v) return;
  const changed = state.view !== id;
  state.view = id;
  updateCopy(v, !changed && !intro ? true : false);
  updateViewButtons();
  const pose = resolveViewPose(v);
  if (instant) {
    tween = null;
    camera.position.copy(pose.pos);
    controls.target.copy(pose.target);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.update();
    return;
  }
  const fromPos = camera.position.clone();
  const toPos = pose.pos.clone();
  const mid = fromPos.clone().add(toPos).multiplyScalar(0.5);
  // lift the middle of the flight for a graceful crane move that avoids the peaks
  const dist = fromPos.distanceTo(toPos);
  mid.y += Math.min(260, 70 + dist * 0.12);
  // pull slightly toward the viewer-side of the scene
  mid.z += Math.min(150, dist * 0.05);
  tween = {
    elapsed: 0, duration,
    fromPos, toPos, mid,
    fromTarget: controls.target.clone(),
    toTarget: pose.target.clone(),
    fromFov: camera.fov, toFov: pose.fov
  };
  controls.enabled = false;
}

function updateTween(dt) {
  if (!tween) return;
  tween.elapsed += dt * 1000;
  const raw = Math.min(1, tween.elapsed / tween.duration);
  const t = easeInOutCubic(raw);
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
  camera.position.set(
    a * tween.fromPos.x + b * tween.mid.x + c * tween.toPos.x,
    a * tween.fromPos.y + b * tween.mid.y + c * tween.toPos.y,
    a * tween.fromPos.z + b * tween.mid.z + c * tween.toPos.z
  );
  controls.target.lerpVectors(tween.fromTarget, tween.toTarget, t);
  camera.fov = tween.fromFov + (tween.toFov - tween.fromFov) * t;
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  if (raw >= 1) {
    tween = null;
    controls.enabled = true;
    controls.update();
  }
}

function stopTour(show = true) {
  if (!state.tour) return;
  state.tour = false;
  updateTourButton();
  if (show) showToast(STR.toast.tourOff);
}

function toggleTour(force) {
  const next = typeof force === 'boolean' ? force : !state.tour;
  if (next === state.tour) return;
  state.tour = next;
  state.tourTimer = 0;
  updateTourButton();
  if (next) {
    const idx = VIEWS.findIndex((v) => v.id === state.view);
    const nv = VIEWS[(idx + 1) % VIEWS.length];
    startView(nv.id, { instant: false, duration: 2800 });
    showToast(STR.toast.tourOn);
  } else {
    showToast(STR.toast.tourOff);
  }
}

async function toggleAudio() {
  if (!audio) return;
  if (!state.audio) {
    try {
      await audio.start();
      state.audio = true;
      showToast(STR.toast.soundOn);
    } catch (e) {
      console.warn('audio failed', e);
      showToast(STR.toast.soundFail);
    }
  } else {
    audio.stop();
    state.audio = false;
    showToast(STR.toast.soundOff);
  }
  updateAudioButton();
}

function onKeyDown(e) {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'h') { setUiHidden(!document.body.classList.contains('ui-hidden')); }
  else if (k === 'p') { toggleTour(); }
  else if (k === 'm') { toggleAudio(); }
  else if (k === 'escape') { stopTour(); }
  else if (k >= '1' && k <= '6') {
    const v = VIEWS[parseInt(k, 10) - 1];
    if (v) { stopTour(false); startView(v.id, { instant: false, duration: 2300 }); }
  }
}

// ---------------------------------------------------------------------------
// Resize & loop
// ---------------------------------------------------------------------------
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  const lowQ = params.get('quality') === 'low' || isCoarse || w < 720;
  const dpr = Math.min(window.devicePixelRatio || 1, lowQ ? 1.35 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  if (state.ready && !tween && controls) {
    const pose = resolveViewPose(VIEW_MAP[state.view]);
    camera.position.copy(pose.pos);
    controls.target.copy(pose.target);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    controls.update();
  }
}

let lastNow = 0;
let elapsedReal = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.06, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  elapsedReal += dt;
  if (!state.paused) state.time += dt;
  const t = state.time;

  // camera tween & tour
  updateTween(dt);
  if (state.tour && !tween) {
    state.tourTimer += dt;
    if (state.tourTimer > 8.4) {
      state.tourTimer = 0;
      const idx = VIEWS.findIndex((v) => v.id === state.view);
      const nv = VIEWS[(idx + 1) % VIEWS.length];
      startView(nv.id, { instant: false, duration: 3000 });
    }
  }
  if (controls.enabled) controls.update();

  // world updates
  sky.update(t, camera);
  water.update(t, dt);
  vegetation.update(t);
  life.update(t, camera, renderer);
  lanterns.update(t, camera, renderer);

  composer.render();
}

// ---------------------------------------------------------------------------
// Deterministic hooks for tests, stills & capture
// ---------------------------------------------------------------------------
window.__app = {
  view(id, opts = {}) {
    if (!VIEW_MAP[id]) return state.view;
    stopTour(false);
    startView(id, { instant: opts.instant !== false, duration: opts.duration ?? 2400 });
    return state.view;
  },
  theme(id) {
    if (!THEMES[id]) return state.theme;
    applyTheme(id, true);
    return state.theme;
  },
  setTime(t) { state.time = Number(t) || 0; state.paused = true; return state.time; },
  seekFrame(i, fps = 24) { state.time = i / fps; state.paused = true; return state.time; },
  resume() { state.paused = false; lastNow = performance.now(); return state.time; },
  pause() { state.paused = true; return state.time; },
  views() { return VIEWS.map((v) => v.id); },
  themes() { return THEME_ORDER.slice(); },
  state() {
    return {
      ready: state.ready, edition: EDITION, view: state.view, theme: state.theme, time: state.time, paused: state.paused,
      tour: state.tour, audio: state.audio, uiHidden: document.body.classList.contains('ui-hidden'),
      camera: camera ? camera.position.toArray() : null,
      target: controls ? controls.target.toArray() : null,
      fov: camera ? camera.fov : null,
      calls: renderer ? renderer.info.render.calls : 0,
      triangles: renderer ? renderer.info.render.triangles : 0
    };
  },
  pick(ndcX, ndcY) {
    if (!scene || !camera) return [];
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    return rc.intersectObjects(scene.children, true).filter((h) => h.object.isMesh && h.object.name !== 'sky-dome' && h.object.name !== 'stars').slice(0, 12).map((h) => {
      const chain = []; let p = h.object; while (p && chain.length < 5) { chain.push(p.name || p.type); p = p.parent; }
      return { chain: chain.join('<'), dist: +h.distance.toFixed(1), point: h.point.toArray().map((v) => +v.toFixed(1)), mat: h.object.material && h.object.material.color ? '#' + h.object.material.color.getHexString() : '' };
    });
  },
  get renderer() { return renderer; },
  get scene() { return scene; },
  get camera() { return camera; },
  get controls() { return controls; },
  get bloom() { return bloomPass; },
  get lights() { return { hemiLight, keyLight, rimLight, pointLights }; }
};

// expose app for debugging console
init().catch((err) => {
  console.error(err);
  setLoaderNote(STR.loader.fail + (err && err.message ? err.message : String(err)));
});
