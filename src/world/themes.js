// Four curated moods. Every value feeds lights, sky, clouds, water, emissives and UI.
export const THEMES = {
  dawn: {
    id: 'dawn',
    label: '晨曦',
    en: 'DAWN',
    tagline: '金乌初升，万峰披霞',
    sky: {
      top: '#103566', mid: '#3f78ae', horizon: '#ffb272', abyss: '#122a58',
      sunColor: '#fff3d2', sunGlow: '#ff9550', sunDir: [0.47, 0.25, -0.85], sunSize: 0.042, sunHalo: 0.46,
      cloudHigh: '#ffcfae', cloudShadow: '#59699e', moon: 0
    },
    fog: { color: '#b58b90', density: 0.000165 },
    clouds: {
      puff: '#ffe7d1', puffShade: '#9a88ba', seaLight: '#ffe0c2', seaDark: '#8d88bc', seaDeep: '#2f4378',
      seaSpec: '#fff0d4', band: 0.3, opacity: 0.84
    },
    lights: {
      keyColor: '#ffd0a0', keyIntensity: 2.85, keyDir: [-0.5, 0.72, 0.52],
      hemiSky: '#a8c8ff', hemiGround: '#e7aa88', hemiIntensity: 0.72,
      rimColor: '#ffad66', rimIntensity: 1.05, pointIntensity: 900,
      sunColor: '#ffbf8a', sunIntensity: 1.8
    },
    water: {
      deep: '#0d4962', shallow: '#2c968a', skyTint: '#ffc08a', spec: '#ffeccb',
      fall: '#b4eae2', fallFoam: '#fff4e0', fallTint: '#7fcdd6', stream: '#389c95'
    },
    air: { exposure: 0.96, bloomStrength: 0.34, bloomRadius: 0.62, bloomThreshold: 0.88 },
    fx: { window: 1.2, lantern: 1.6, halo: 0.46, star: 0.12, firefly: 0.22, petal: 1.0, moon: 0 },
    ui: { accent: '#ffcf94', accent2: '#ff9e6b', glow: 'rgba(255, 186, 120, 0.3)' }
  },
  qinglan: {
    id: 'qinglan',
    label: '青岚',
    en: 'CELADON',
    tagline: '青绿千重，云淡风轻',
    sky: {
      top: '#17527f', mid: '#5b9cbd', horizon: '#cfe9df', abyss: '#19456e',
      sunColor: '#fff6da', sunGlow: '#ffe2a2', sunDir: [0.42, 0.38, -0.82], sunSize: 0.042, sunHalo: 0.5,
      cloudHigh: '#f7fbf4', cloudShadow: '#6c93ae', moon: 0
    },
    fog: { color: '#a6cdd0', density: 0.000145 },
    clouds: {
      puff: '#f7fbf5', puffShade: '#8aa9bd', seaLight: '#f1f7ee', seaDark: '#7ba1b8', seaDeep: '#35668a',
      seaSpec: '#ffffff', band: 0.3, opacity: 0.86
    },
    lights: {
      keyColor: '#fff0d2', keyIntensity: 2.75, keyDir: [-0.42, 0.8, 0.5],
      hemiSky: '#c4e2ff', hemiGround: '#a9c8ae', hemiIntensity: 0.92,
      rimColor: '#cdeeff', rimIntensity: 0.62, pointIntensity: 250,
      sunColor: '#fff2d4', sunIntensity: 1.7
    },
    water: {
      deep: '#0c4a66', shallow: '#31a596', skyTint: '#c6e6de', spec: '#ffffff',
      fall: '#c2f1eb', fallFoam: '#ffffff', fallTint: '#86d4da', stream: '#3ba69c'
    },
    air: { exposure: 0.96, bloomStrength: 0.32, bloomRadius: 0.64, bloomThreshold: 0.88 },
    fx: { window: 0.4, lantern: 0.7, halo: 0.14, star: 0.0, firefly: 0.05, petal: 0.95, moon: 0 },
    ui: { accent: '#b8f0e2', accent2: '#7fd4c0', glow: 'rgba(120, 218, 200, 0.26)' }
  },
  dusk: {
    id: 'dusk',
    label: '暮金',
    en: 'DUSK',
    tagline: '落日熔金，暮云合璧',
    sky: {
      top: '#12103c', mid: '#63316b', horizon: '#ff9d58', abyss: '#1d1644',
      sunColor: '#ffd899', sunGlow: '#ff6f3d', sunDir: [0.49, 0.17, -0.85], sunSize: 0.058, sunHalo: 0.72,
      cloudHigh: '#ffc59b', cloudShadow: '#68427c', moon: 0
    },
    fog: { color: '#a76c7c', density: 0.000185 },
    clouds: {
      puff: '#ffcba4', puffShade: '#7a4d84', seaLight: '#ffb684', seaDark: '#6e4580', seaDeep: '#201c53',
      seaSpec: '#ffe6b4', band: 0.32, opacity: 0.86
    },
    lights: {
      keyColor: '#ffb076', keyIntensity: 2.5, keyDir: [-0.55, 0.64, 0.56],
      hemiSky: '#9484d4', hemiGround: '#e58f6e', hemiIntensity: 0.74,
      rimColor: '#ff8656', rimIntensity: 1.15, pointIntensity: 2100,
      sunColor: '#ffb070', sunIntensity: 2.0
    },
    water: {
      deep: '#1c285a', shallow: '#4d66a0', skyTint: '#ffae70', spec: '#ffe6ad',
      fall: '#f0cbc8', fallFoam: '#fff0da', fallTint: '#d6a0bb', stream: '#6f8bb8'
    },
    air: { exposure: 0.99, bloomStrength: 0.46, bloomRadius: 0.74, bloomThreshold: 0.83 },
    fx: { window: 2.0, lantern: 2.6, halo: 0.76, star: 0.34, firefly: 0.62, petal: 0.9, moon: 0 },
    ui: { accent: '#ffc184', accent2: '#ff7f63', glow: 'rgba(255, 126, 86, 0.3)' }
  },
  moon: {
    id: 'moon',
    label: '月夜',
    en: 'MOONLIT',
    tagline: '明月照山，灯火如星',
    sky: {
      top: '#03071b', mid: '#0d1f48', horizon: '#2d4f83', abyss: '#071027',
      sunColor: '#eef2ff', sunGlow: '#7ea8ff', sunDir: [0.44, 0.34, -0.83], sunSize: 0.045, sunHalo: 0.66,
      cloudHigh: '#b9cbf0', cloudShadow: '#2b4275', moon: 1
    },
    fog: { color: '#15294c', density: 0.000155 },
    clouds: {
      puff: '#b4c6ea', puffShade: '#40588e', seaLight: '#9bb3df', seaDark: '#2a4375', seaDeep: '#091536',
      seaSpec: '#e6efff', band: 0.28, opacity: 0.82
    },
    lights: {
      keyColor: '#a6c0ff', keyIntensity: 1.6, keyDir: [-0.45, 0.76, 0.46],
      hemiSky: '#5576b8', hemiGround: '#192748', hemiIntensity: 0.74,
      rimColor: '#c8dcff', rimIntensity: 0.95, pointIntensity: 3200,
      sunColor: '#a9c2ff', sunIntensity: 1.2
    },
    water: {
      deep: '#081f3f', shallow: '#1c4570', skyTint: '#88a6e0', spec: '#f0f5ff',
      fall: '#a3c2ec', fallFoam: '#e4edff', fallTint: '#7699d4', stream: '#4674a9'
    },
    air: { exposure: 1.0, bloomStrength: 0.74, bloomRadius: 0.8, bloomThreshold: 0.76 },
    fx: { window: 3.2, lantern: 3.4, halo: 0.96, star: 0.95, firefly: 1.0, petal: 0.72, moon: 1 },
    ui: { accent: '#c8d8ff', accent2: '#8faef5', glow: 'rgba(130, 170, 255, 0.3)' }
  }
};

export const THEME_ORDER = ['dawn', 'qinglan', 'dusk', 'moon'];
