// S01 · 撒哈拉岩画 — 色盘、版式与拍点。
//
// 只存数据，不含绘制逻辑；绘制模块共用同一份口径。
// 所有随机种子都是固定字符串，画面只由 localT / localX / pose 决定。
import {GROUND_Y} from '../../kit/constants.js';

export {GROUND_Y};

/** 砂岩本体（不是颜料）。 */
export const ROCK = Object.freeze({
  baseTop: '#D3B58A',
  baseMid: '#BF9265',
  baseLow: '#A87951',
  baseBottom: '#8D6342',
  bandDark: '#7E5A3C',
  bandLight: '#E2C79D',
  crack: '#4B3324',
  crackHigh: '#EAD6B6',
  varnish: '#463326',
  calcite: '#E9D6B6',
  shadow: '#5E3F2A',
  pit: '#6E5038',
  quartz: '#EFDFC2',
  dust: '#C7A47A',
  sand: '#C9A77C',
  sandDark: '#A98159',
  soot: '#3B2A1E',
});

/** 矿物颜料。alpha 只在绘制处给。 */
export const PIG = Object.freeze({
  red: '#A5442A',
  redDeep: '#7A2C1A',
  redLight: '#C0663F',
  yellow: '#C99443',
  yellowLight: '#DCAD5C',
  ochre: '#B87A45',
  ochreBrown: '#8A5A38',
  white: '#F1E5CC',
  whiteDeep: '#D8C8AA',
  kaolin: '#EAD9BA',
  charcoal: '#2E2620',
  charcoalSoft: '#4A3E33',
  umber: '#5B3A28',
  fresh: '#B94B2C',
  wet: '#D07A4C',
});

/** 题记：空岩面上的五个赭石字（无框、无英文、无年代、无编号）。 */
export const TITLE = Object.freeze({
  textZh: '撒哈拉岩画',
  x0: 76,
  baseline: 238,
  step: 71,
  size: 61,
  sizeJitter: 3.4,
  yJitter: 5.2,
  tilt: 0.02,
  shear: 0.05,
  alpha: 0.82,
  fontZh: '"STKaiti", "KaiTi", "Noto Serif SC", "Source Han Serif SC", serif',
});

/** 全片拍点在本场内部的映射（localT 秒）。 */
export const BEATS = Object.freeze({
  firstEar: 0.6,
  herderLook: 1.2,
  bullHead: 2.1,
  herderStaff: 2.2,
  birdLaunch: 2.6,
  painterNotice: 3.4,
  freeze: 4.0,
  sketchStart: 3.2,
  rearWheel: 4.35,
  frame: 4.95,
  bodyPaint: 5.35,
  eyeDot: 5.58,
  handprint: 5.82,
  sitBack: 6.05,
  compare: 6.55,
  salute: 7.1,
  settle: 7.45,
});

/** 画面内位置（版块本地坐标）。 */
export const LAYOUT = Object.freeze({
  sun: Object.freeze({x: 700, y: 230, r: 82}),
  title: Object.freeze({}),
  giraffe: Object.freeze({x: 86, ground: GROUND_Y, h: 424, len: 134}),
  ostrich: Object.freeze({x: 1268, ground: GROUND_Y, h: 204}),
  glyph: Object.freeze({
    rear: Object.freeze({x: 962, y: 600, r: 44}),
    front: Object.freeze({x: 1078, y: 600, r: 42}),
    bb: Object.freeze({x: 1016, y: 624}),
    seat: Object.freeze({x: 996, y: 534}),
    headTube: Object.freeze({x: 1052, y: 540}),
    bar: Object.freeze({x: 1066, y: 514}),
    body: Object.freeze({x: 1000, y: 498, rx: 37, ry: 29}),
    neck: Object.freeze({x: 1030, y: 474}),
    head: Object.freeze({x: 1062, y: 452, r: 15}),
    beakTip: Object.freeze({x: 1128, y: 462}),
    hand: Object.freeze({x: 1142, y: 650}),
  }),
  painter: Object.freeze({x: 1155, foot: GROUND_Y, hip: 792, shoulder: 708, head: 662, headR: 22, lean: -55}),
  herd: Object.freeze([
    Object.freeze({id: 'cowA', x: 250, len: 168, h: 118, tone: 'white', dots: 6, horn: 0.46, rank: 2}),
    Object.freeze({id: 'cowB', x: 320, len: 176, h: 124, tone: 'red', dots: 0, horn: 0.5, rank: 1}),
    Object.freeze({id: 'bull', x: 430, len: 222, h: 166, tone: 'red', dots: 0, horn: 0.72, rank: 0, bull: true}),
    Object.freeze({id: 'cowFront', x: 318, len: 154, h: 112, tone: 'white', dots: 5, horn: 0.44, rank: 3}),
    Object.freeze({id: 'calf', x: 366, len: 104, h: 80, tone: 'ochre', dots: 2, horn: 0.2, rank: 4}),
    Object.freeze({id: 'cowC', x: 142, len: 150, h: 104, tone: 'red', dots: 0, horn: 0.42, rank: 5}),
  ]),
  herder: Object.freeze({x: 206, h: 196, tone: 'white'}),
  handprints: Object.freeze([
    Object.freeze({x: 96, y: 592, s: 1.25, rot: -0.22, alpha: 0.46, seed: 'hp/left1'}),
    Object.freeze({x: 158, y: 636, s: 0.86, rot: 0.18, alpha: 0.36, seed: 'hp/left2'}),
    Object.freeze({x: 72, y: 704, s: 0.72, rot: 0.42, alpha: 0.28, seed: 'hp/left3'}),
    Object.freeze({x: 926, y: 512, s: 0.92, rot: -0.12, alpha: 0.34, seed: 'hp/mid'}),
    Object.freeze({x: 898, y: 436, s: 0.72, rot: 0.24, alpha: 0.28, seed: 'hp/upper1'}),
    Object.freeze({x: 948, y: 464, s: 0.6, rot: -0.34, alpha: 0.24, seed: 'hp/upper2'}),
  ]),
  dancers: Object.freeze({x: 790, y: 392, n: 5, gap: 31, h: 62}),
  ghost: Object.freeze({x: 1352, y: 260, h: 310}),
  bird: Object.freeze({from: Object.freeze({x: 328, y: 684}), ctrl: Object.freeze({x: 618, y: 330}), to: Object.freeze({x: 700, y: 146})}),
});

/** 固定种子。 */
export const SEED = Object.freeze({
  rock: 'S01/rock/v3',
  strata: 'S01/rock/strata/v3',
  cracks: 'S01/rock/cracks/v3',
  pits: 'S01/rock/pits/v3',
  varnish: 'S01/rock/varnish/v3',
  calcite: 'S01/rock/calcite/v3',
  ground: 'S01/ground/v3',
  staticArt: 'S01/static-art/v3',
  herd: 'S01/herd/v3',
  herder: 'S01/herder/v3',
  bird: 'S01/bird/v3',
  painter: 'S01/painter/v3',
  glyph: 'S01/glyph/v3',
  rider: 'S01/rider/v3',
  title: 'S01/title/v3',
  dust: 'S01/dust/v3',
});

export default {ROCK, PIG, TITLE, BEATS, LAYOUT, SEED};
