// S19 · palette, layout and copy for the fictional vertical-feed app "一瞥".
// Pure data only: no drawing, no clock, no randomness.
//
// Everything on the plate is original. The app name, the eye mark, the channel
// tab, the action-rail glyphs, the comment cards and the creator card were all
// invented for this section; no real platform name, icon or layout is copied.

export const C = Object.freeze({
  // Room / matte
  void: '#04040A',
  roomTop: '#090615',
  roomMid: '#120A22',
  roomLow: '#1E0C2E',
  matteCore: '#020106',
  matteEdge: 'rgba(6,3,14,0.55)',

  // Neon primaries
  pink: '#FF3E9A',
  pinkHi: '#FF9CCB',
  pinkDeep: '#8E0F52',
  cyan: '#4FE8FF',
  cyanHi: '#C9FBFF',
  cyanDeep: '#0B5C74',
  gold: '#FFC24A',
  goldHi: '#FFE6A8',
  mint: '#8CFFD9',
  violet: '#B58CFF',

  // UI
  ink: '#07060E',
  glass: 'rgba(16,10,26,0.72)',
  glassHi: 'rgba(46,24,66,0.66)',
  hair: 'rgba(246,238,248,0.14)',
  hairSoft: 'rgba(246,238,248,0.07)',
  text: '#F6EEF8',
  textDim: 'rgba(246,238,248,0.62)',
  textFaint: 'rgba(246,238,248,0.38)',
  scrim: 'rgba(4,2,10,0.62)',

  // Screen grade
  gradeA: 'rgba(255,62,154,0.055)',
  gradeB: 'rgba(79,232,255,0.045)',

  // Rider
  bodyHi: '#FFFDFC',
  body: '#FFF1F4',
  bodyMid: '#F2D2E2',
  bodyShade: '#C193B4',
  bodyDeep: '#82507E',
  rimPink: '#FF4FA6',
  rimPinkHi: '#FFB4DA',
  rimCyan: '#4FE8FF',
  rimCyanHi: '#D8FDFF',
  bill: '#FFB03A',
  billHi: '#FFE3A8',
  billDeep: '#CE6B12',
  billHook: '#6E2A0C',
  pouch: '#FF7C6E',
  pouchHi: '#FFB8A8',
  pouchDeep: '#C1433F',
  leg: '#FFB45A',
  legHi: '#FFDCA8',
  legFar: '#C97C46',
  legFarHi: '#E8A66E',
  claw: '#3A2418',
  bikeInk: '#180A24',
  tire: '#120A1E',
  tireHi: '#46325E',
  rim: '#7BE9FF',
  rimMetal: '#BFF6FF',
  spoke: '#5FCADF',
  frame: '#FF3E8F',
  frameMid: '#B443C9',
  frameDeep: '#5A2BD8',
  frameDark: '#3A0B2A',
  saddle: '#2B1536',
  saddleHi: '#6C3C86',
  grip: '#1C0E26',
  gripHi: '#5C3A70',
  eye: '#160A12',
  iris: '#FFC24A',
  glint: '#FFFFFF',
});

/** Panel layout in section units (1500 x 1000, ground 840). */
export const L = Object.freeze({
  W: 1500,
  H: 1000,
  groundY: 840,

  // 9:16 screen and the phone body around it (12 u bezel, 42 u corner).
  screen: Object.freeze({x: 480, y: 20, w: 540, h: 960, r: 26}),
  body: Object.freeze({x: 468, y: 8, w: 564, h: 984, r: 42}),
  matteL: 468,
  matteR: 1032,

  // In-screen chrome
  statusY: 56,
  appBarTop: 56,
  appBarBottom: 112,
  railX: 976,
  captionX: 502,
  progressY: 966,

  // Out-of-screen information surfaces
  comment: Object.freeze({x: 58, w: 300, h: 62, r: 14}),
  creator: Object.freeze({x: 1104, y: 96, w: 362, h: 100, r: 18}),
  ghostRailX: 1218,

  horizonY: 700,
});

/** All visible copy. Chinese only; no platform names, no English taglines. */
export const T = Object.freeze({
  appName: '一瞥',
  channel: '竖屏短视频',

  handle: '@鹈鹕骑手',
  caption: '把晚风骑成一条河',
  tags: Object.freeze(['# 夜骑', '# 城市漫游']),
  music: '原声 · 一瞥',
  quality: '超清',
  follow: '+ 关注',
  followed: '已关注',
  shareLabel: '分享',

  creatorName: '鹈鹕骑手',
  creatorSub: '在路上 · 12.6万粉丝',

  comments: Object.freeze([
    Object.freeze({name: '海盐汽水', body: '这也太顺了吧'}),
    Object.freeze({name: '阿七', body: '慢一点更好看'}),
    Object.freeze({name: '橘子汽水', body: '滤镜求同款'}),
    Object.freeze({name: '晚风收集者', body: '这一站真好看'}),
    Object.freeze({name: '木木', body: '跟着骑就对了'}),
    Object.freeze({name: '三分甜', body: '这一路太美了'}),
    Object.freeze({name: '路过的人', body: '循环第十遍'}),
  ]),
  danmaku: Object.freeze([
    '这镜头绝了',
    '晚风好甜',
    '鹈鹕也会骑车',
    '再看一遍',
    '这一段慢放',
    '城市夜骑',
  ]),
});

/** Family stacks. Only installed system faces; no bundled font files. */
export const FONT = Object.freeze({
  zh: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif',
  num: '"Segoe UI", "Noto Sans SC", "Microsoft YaHei", sans-serif',
});

export const font = (size, weight = 500, family = FONT.zh) => weight + ' ' + size + 'px ' + family;

/** Length of a Chinese string in units at a given size (no measureText). */
export const zhWidth = (str, size, tracking = 0) =>
  Array.from(str).length * size + Math.max(0, Array.from(str).length - 1) * tracking;
