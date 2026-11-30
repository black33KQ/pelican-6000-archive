// Intro · 序章 / 图一 —— 色盘、版式、文案与种子。
//
// 只存数据，不含绘制逻辑。所有颜色都是这一页"本来就有的"：
// 暖纸、活字暖黑、朱印朱墨、铜版插图的单色排线，以及骑手身上唯一的一组手工着色。
// 版式单位 = 版块本地单位（1500×1000，GROUND_Y=840）。字体只写族名，不打包。

export const COLOR = Object.freeze({
  paper: Object.freeze({
    hi: '#F8F1E0',
    base: '#F0E7D1',
    mid: '#E9DCC2',
    low: '#DFD1B3',
    edge: '#CDBD9C',
    gutter: '#8E7A5C',
    fox: '#A9713F',
    foxDeep: '#8A5530',
    stain: '#B8935F',
    fiber: '#C9B892',
  }),
  ink: Object.freeze({
    black: '#2A241D',
    deep: '#1F1A15',
    soft: '#4A3E31',
    faint: '#6E5E4B',
    hair: '#8A7861',
    ghost: '#B2A28A',
  }),
  red: Object.freeze({
    seal: '#A8442B',
    deep: '#843020',
    light: '#C0603F',
    pale: '#C98A72',
  }),
  wash: Object.freeze({
    cream: '#F4EAD2',
    creamDeep: '#E2D0AC',
    ochre: '#C9984C',
    ochreDeep: '#A8762F',
    ochrePale: '#DCBB79',
    rose: '#C57E63',
    roseDeep: '#A65C45',
    shade: '#8F7A5E',
    frame: '#A0442C',
    frameDeep: '#7A2E1E',
    frameLight: '#BE6045',
    eyeshade: '#D8C4A0',
  }),
});

/** 一页书的版式。 */
export const LAYOUT = Object.freeze({
  marginL: 96,
  marginR: 96,
  marginRRight: 1404,
  headY: 82,
  ruleY: 100,
  rule2Y: 103,
  seal: Object.freeze({x: 96, y: 142, w: 38, h: 38, rot: -0.024}),
  stamp: Object.freeze({cx: 1332, cy: 150, r: 36}),
  title: Object.freeze({cx: 750, baseline: 232, size: 84, tracking: 5}),
  headpiece: Object.freeze({cx: 750, cy: 271, half: 150}),
  quote1: Object.freeze({cx: 750, baseline: 340, size: 42, tracking: 1.5}),
  quote2: Object.freeze({cx: 750, baseline: 396, size: 42, tracking: 1.5}),
  source: Object.freeze({cx: 750, baseline: 438, size: 21, tracking: 1}),
  marginalia: Object.freeze({x: 1442, top: 548, size: 19, step: 27}),
  plateTop: 470,
  plateMarkY: 468,
  horizon: 700,
  ground: 840,
  plateBottom: 890,
  caption: Object.freeze({cx: 750, baseline: 912, size: 25, tracking: 1.6}),
  footnote: Object.freeze({x: 96, baseline: 947, size: 18.5, tracking: 0.3}),
  imprint: Object.freeze({y: 974, size: 16.5, tracking: 1.2}),
});

/** 画面上的全部文字（唯一"时代标识"是图注里的「鹈鹕骑行图」）。 */
export const TEXT = Object.freeze({
  titleZh: '鹈鹕骑行图',
  runningLeft: '鹈鹕骑行艺术通史',
  runningRight: '第一卷 · 图画篇',
  title: '鹈鹕骑行艺术通史',
  quote1: '人类自古以来就痴迷于画鹈鹕骑自行车。',
  quote2: '——早在自行车被发明之前。',
  source: '——《鹈鹕骑行艺术通史》，卷一',
  caption: '图一　鹈鹕骑行图（摹本）',
  footnote: '1　摹本年代不详，或为后人伪托。',
  imprintLeft: '石鹭书局 · 影印本',
  imprintRight: '第一版',
  folio: '1',
  marginalia: '按：此图无考',
  seal: '序',
  stamp: '鹈',
});

export const FONT = Object.freeze({
  serif: '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",serif',
  latin: '"Georgia","Times New Roman","Cambria",serif',
});

/** 字体构造器（mock 只解析 px 与 weight，族名写全即可）。 */
export const fontOf = (size, weight = 400, family = FONT.serif) => weight + ' ' + size + 'px ' + family;

/** 固定种子：同一 t 永远同一页。 */
export const SEED = Object.freeze({
  paperBase: 'Intro/paper/base/v1',
  laid: 'Intro/paper/laid/v1',
  chain: 'Intro/paper/chain/v1',
  fiber: 'Intro/paper/fiber/v1',
  foxing: 'Intro/paper/foxing/v1',
  stain: 'Intro/paper/stain/v1',
  edge: 'Intro/paper/edge/v1',
  grain: 'Intro/paper/grain/v1',
  plate: 'Intro/plate/ink/v1',
  sky: 'Intro/plate/sky/v1',
  cloud: 'Intro/plate/cloud/v1',
  hills: 'Intro/plate/hills/v1',
  town: 'Intro/plate/town/v1',
  trees: 'Intro/plate/trees/v1',
  water: 'Intro/plate/water/v1',
  road: 'Intro/plate/road/v1',
  verge: 'Intro/plate/verge/v1',
  sheep: 'Intro/plate/sheep/v1',
  windmill: 'Intro/plate/windmill/v1',
  bird: 'Intro/plate/bird/v1',
  rocks: 'Intro/plate/rocks/v1',
  type: 'Intro/type/v1',
  seal: 'Intro/ornament/seal/v1',
  stamp: 'Intro/ornament/stamp/v1',
  headpiece: 'Intro/ornament/headpiece/v1',
  rider: 'Intro/rider/v1',
  dust: 'Intro/rider/dust/v1',
});

/** 拍点与动画窗口：全部是 localT（秒）。 */
export const BEAT = Object.freeze({
  lampOn: 0.0,
  lampFull: 0.55,
  quote1: 1.0,
  quote2: 3.0,
  source: 3.08,
  press: 0.22,
  colorFrom: 1.15,
  colorTo: 2.5,
  ignite: 3.0,
  windmillFrom: 2.2,
  birdFrom: 2.2,
  blink: Object.freeze([1.06, 3.02, 4.35]),
  blinkHalf: 0.055,
  freeze: 2.0,
});

export default {COLOR, LAYOUT, TEXT, FONT, fontOf, SEED, BEAT};
