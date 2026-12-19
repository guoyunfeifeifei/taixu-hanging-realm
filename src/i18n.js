// Bilingual edition dictionary. The page language (<html lang>) selects the copy.
export const EDITION = (document.documentElement.lang || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en';
export const IS_EN = EDITION === 'en';

const VIEW_EN = {
  hero: {
    index: 'I', label: 'The Hanging Realm', en: 'A WORLD ADRIFT',
    verse: 'A jade realm hung in the nine skies, ten thousand peaks rising into the blue.',
    caption: 'A vast blue-green world adrift above the clouds. Sky Pillar Peak, the Celestial Palace, Peach Blossom Village and Penglai Pagoda sit together in one view.'
  },
  stairs: {
    index: 'II', label: 'The Cloud Stair', en: 'PILGRIMS ON THE HEIGHT',
    verse: 'Stone steps climb a thousand feet; travelers pass like seeds of dust.',
    caption: 'From the Southern Gate of Heaven, the stair winds around the west shore of Mirror Lake and up to the palace. Pilgrims barely taller than a grain of rice take one step at a time into the sky.'
  },
  lake: {
    index: 'III', label: 'Mirror Lake', en: 'PAVILION ON WATER',
    verse: 'Ripples carry the changing light; a pavilion floats on a mirror.',
    caption: 'Mirror Lake holds the clouds and passing light. A zigzag bridge leads to Moon Pavilion, a small boat drifts below, and a cascade falls from the palace terrace into the water.'
  },
  village: {
    index: 'IV', label: 'Peach Blossom Village', en: 'PEACH BLOSSOM SPRING',
    verse: 'Among mulberry lanes and bamboo, peach blossoms forget the years.',
    caption: 'Fields, ponds, mulberry and bamboo. A giant peach tree shades the houses while petals drift out across the lake and hills.'
  },
  pagoda: {
    index: 'V', label: 'Penglai Pagoda', en: 'TOWER ABOVE THE ABYSS',
    verse: 'A bridge spans the blue void; a flying pavilion rises from the clouds.',
    caption: 'A stone bridge links the main island to Penglai East Islet, where a nine-tier octagonal pagoda hangs above the cloud abyss and a waterfall pours from the rim.'
  },
  abyss: {
    index: 'VI', label: 'Sea of Clouds', en: 'ISLES IN THE MIST',
    verse: 'They say a fairy mountain lies beyond the sea, somewhere in the mist.',
    caption: 'From a higher seat: three floating isles and sky-falls pouring into cloud. The whole immortal mountain is one piece of floating jade above the sea of clouds.'
  }
};

const THEME_EN = {
  dawn: { label: 'Dawn', tagline: 'The sun climbs and gilds ten thousand peaks.' },
  qinglan: { label: 'Celadon', tagline: 'Layers of blue-green beneath a pale sky.' },
  dusk: { label: 'Dusk', tagline: 'Sunset melts into gold as evening clouds gather.' },
  moon: { label: 'Moonlit', tagline: 'A bright moon over the peaks, lanterns like stars.' }
};

const PLAQUES_EN = {
  '南天门': 'GATE OF HEAVEN',
  '承露殿': 'HALL OF RECEIVING DEW',
  '紫宸殿': 'HALL OF PURPLE STARS',
  '天阙宫': 'CELESTIAL PALACE',
  '映月亭': 'MOON PAVILION',
  '桃源居': 'PEACH BLOSSOM HOUSE',
  '瀛洲台': 'YINGZHOU TERRACE'
};

const STRINGS = {
  en: {
    loader: {
      start: 'Unrolling the landscape...',
      sky: 'Gathering clouds into mountains and seas...',
      land: 'Raising ten thousand peaks into the sky...',
      water: 'Drawing lake water and sky-falls...',
      arch: 'Building palaces, bridges and a nine-tier pagoda...',
      trees: 'Planting ten thousand pines and one giant peach tree...',
      life: 'Setting out travelers, cranes and falling petals...',
      ready: 'The clouds part...',
      fail: 'The scene failed to unfold: '
    },
    toast: {
      theme: (label, tagline) => label + ': ' + tagline,
      tourOn: 'Touring all six views automatically',
      tourOff: 'Tour stopped',
      soundOn: 'Sound on: mountain wind, water and guqin-like strings',
      soundOff: 'Sound off',
      soundFail: 'Sound could not start'
    },
    titles: {
      soundOn: 'Sound: mountain wind, water and guqin-like strings (M)',
      soundOff: 'Turn sound off (M)',
      tourOn: 'Tour all six views automatically (P)',
      tourOff: 'Stop the tour (P)',
      hide: 'Hide interface (H)',
      show: 'Show interface (H)'
    },
    ariaTheme: (label) => label + ' lighting'
  },
  zh: {
    loader: {
      start: '正在铺展青绿长卷…',
      sky: '裁云为山，聚气成海…',
      land: '拔地千仞，悬玉九霄…',
      water: '引天池之水，垂三岛悬瀑…',
      arch: '起宫阙，架飞桥，立九重浮屠…',
      trees: '种桃千树，植松万壑…',
      life: '点染游人、仙鹤与落英…',
      ready: '云开见境…',
      fail: '展开失败：'
    },
    toast: {
      theme: (label, tagline) => label + ' · ' + tagline,
      tourOn: '云游六景 · 自动巡游中',
      tourOff: '已停止巡游',
      soundOn: '云音已起 · 山风流水伴古琴',
      soundOff: '云音已歇',
      soundFail: '云音未能开启'
    },
    titles: {
      soundOn: '云音：山风、流水与古琴 (M)',
      soundOff: '关闭云音 (M)',
      tourOn: '自动巡游六景 (P)',
      tourOff: '停止巡游 (P)',
      hide: '隐去界面 (H)',
      show: '显示界面 (H)'
    },
    ariaTheme: (label) => label + '天光'
  }
};

export const STR = STRINGS[EDITION];

export function localizeView(v) {
  if (!IS_EN) return v;
  return { ...v, ...VIEW_EN[v.id] };
}

export function themeText(theme) {
  if (!IS_EN) return { label: theme.label, tagline: theme.tagline };
  return THEME_EN[theme.id];
}

export function localizePlaque(text) {
  return IS_EN ? (PLAQUES_EN[text] || text) : text;
}
