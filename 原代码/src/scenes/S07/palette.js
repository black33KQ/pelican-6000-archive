// S07 · 玛雅抄本 / Maya Codex — 色盘、版面坐标、拍点、种子。
//
// 纯数据 + 纯常量：不读时间、不读随机、不碰 DOM。
//
// 与邻版的分工：
//   S06 = 绢本淡彩界画（铁线、平涂矿物色、明度上轻下重），一整套"宋";
//   S07 = 树皮纸 + 石灰涂层的抄本（粗匀墨线、朱红格栏、象形字格），一整套"玛雅"。
// 两块都是"纸上有画"，所以 S07 必须把纸换成树皮纸、把线换成手绘粗线、
// 把"留白"换成"字格填满的栏"，否则在接缝处会被读成同一张画。

import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';

export {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT};

/** 树皮纸（amatl / amate）：暖米、发干、有纤维；不是宣纸的白，也不是牛皮纸的黄。 */
export const PAPER = Object.freeze({
  base: '#E5D5B4',
  bright: '#F2E7CB',
  warm: '#EBDCBB',
  mid: '#DCCAA4',
  deep: '#CBB58C',
  shadow: '#B79E74',
  fibre: '#C0A67B',
  fibreHi: '#F7EFD9',
});

/** 石灰涂层（stucco）：白垩、发粉、半透，脱落处露出纸底。 */
export const LIME = Object.freeze({
  white: '#F3EBD7',
  chalk: '#FAF4E2',
  grey: '#DED2B6',
  stain: '#A98A5E',
});

/** 赤铁红 / 朱砂：唯一的"结构色"。格栏、字格框、数字、题名都用它。 */
export const RED = Object.freeze({
  base: '#A93226',
  light: '#C15A42',
  pale: '#D08672',
  deep: '#78200F',
  rust: '#8C3A28',
});

/** 玛雅青（azul maya）：字格底、天空、玉石、羽。 */
export const BLUE = Object.freeze({
  base: '#2C7885',
  light: '#6FA7B0',
  pale: '#A8C8CB',
  deep: '#17505B',
  ink: '#123C45',
});

/** 金赭：山体、木、喙、皮肤、轮缘。 */
export const OCHRE = Object.freeze({
  base: '#C08B3E',
  light: '#DDB268',
  pale: '#E8CB96',
  deep: '#8A5E24',
  dark: '#6B4517',
});

/** 炭黑：所有轮廓。抄本的黑是"灯烟黑"，偏暖。 */
export const INK = Object.freeze({
  base: '#221C18',
  soft: '#3D332B',
  pale: '#5A4A3C',
  ghost: '#7A6A58',
});

/** 玉：耳珰、项饰、羽冠。小面积点睛。 */
export const JADE = Object.freeze({
  base: '#4B7A5F',
  light: '#7BA487',
  deep: '#2E5440',
});

/** 皮肤：神祇的赭红肤色（抄本的"红人"）。 */
export const SKIN = Object.freeze({
  base: '#D9A882',
  light: '#E8C4A2',
  deep: '#B77A55',
  red: '#C06A46',
});

/**
 * 版面（面板单位，1500 × 1000）。
 *
 *   y  18–982   朱红外框（内衬炭黑细线）
 *   y  36–104   天带
 *   y 110–352   上栏（字格 / 历法轮 / 大数字 / 主字格 / 小字块）
 *   y 358–500   中栏天空（散星）
 *   y 500–840   中栏地景（神祇 / 圣山 / 植物）
 *   y ground–974 地栏
 */
export const PAGE = Object.freeze({
  w: PANEL_WIDTH,
  h: PANEL_HEIGHT,
  inset: 18,          // 外框
  hair: 27,           // 内衬黑线
  skyTop: 36,
  skyBottom: 100,
  ruleA: 107,         // 横栏线（上栏上边）
  ruleB: 355,         // 横栏线（上栏下边）
  ruleC: 966,         // 地栏底
  borderBottom: 974,

  // 左竖排字格柱（题名「玛雅抄本」）
  titleCol: {x: 50, y: 108, w: 102, h: 90, gap: 0},

  // 历法轮
  wheel: {cx: 306, cy: 231, r: 98, rim: 14},

  // 大数字字格（点横计数）
  tally: {x: 428, y: 118, w: 272, h: 226},

  // 上栏主字格（5 枚）
  glyphRow: {x: 728, y: 118, w: 138, h: 150, gap: 8, count: 5},

  // 小字块（上栏下缘）
  textBlock: {x: 728, y: 284, w: 722, h: 60},

  // 中栏"天文/历法"登记带：一道极淡的青晕（上深下浅，像抄本里给字加的地色），
  // 长纪年、日期格、边栏小字都落在这一条上。
  skyReg: {x: 392, y: 344, w: 1048, h: 130},

  // 长纪年（Initial Series）：5 格，每格"数字在上、周期符在下"
  longCount: {x: 396, y: 356, cell: 84, gap: 12, count: 5, numH: 32, signH: 24},

  // 日期格（两枚一组，读作"日符 + 系数"）
  dateCarts: {x: 1096, y: 378, w: 84, h: 88, gap: 10},

  // 右缘小字柱（三枚小字，贴着右边栏）
  marginCol: {x: 1384, y: 368, w: 52, h: 30, gap: 4, count: 3},
  // 画面中段偏右的竖字柱（三枚小字），收住骑手与右坡之间的空纸
  glyphCol: {x: 1002, y: 498, w: 78, h: 56, gap: 6, count: 3},

  // 地栏
  earthTop: GROUND_Y,
  earthBottom: 966,

  // 圣山（画上去的 witz；路面由 terrain.js 的 groundYAt 给出）
  witz: {left: 392, right: 1118, top: 780},
  // 路边小祠：坐在 810 那一级台地上（比峰顶低一级，读作"路边的龛"），
  // 峰顶留给骑手，小祠立面在 freeze 帧里不被车架切碎。
  shrine: {cx: 510, base: 812, w: 96, h: 158},

  // 右坡地上的石碑（stela）：面刻三枚字格 + 顶上一枚日盘
  stela: {cx: 1275, base: 840, w: 58, h: 198},

  // 左座姿神祇
  lord: {x: 236, base: 838, scale: 1},
});

/** 拍点（localT，秒）。全部动画由这些常数驱动，避免魔法数散落。 */
export const BEATS = Object.freeze({
  enter: 0.0,
  titleIn: 0.42,      // 题名开始显影
  titleSettled: 1.15, // 题名显影完成
  firstStep: 2.22,    // 第一级坡
  summit: 4.0,        // freezeLocalT：山顶小祠前
  carry: 5.02,        // 四点进位成一横（第 5 圈）
  descend: 5.02,
  campTop: 6.42,      // 镜头回落
  exitPage: 7.55,
});

/** 固定种子。每层、每个部件各一支，互不挪用。 */
export const SEED = Object.freeze({
  paper: 'S07/paper/v1',
  lime: 'S07/lime/v1',
  crease: 'S07/crease/v1',
  rule: 'S07/rule/v1',
  sky: 'S07/sky/v1',
  title: 'S07/title/v1',
  wheel: 'S07/wheel/v1',
  tally: 'S07/tally/v1',
  glyphRow: 'S07/glyphRow/v1',
  textBlock: 'S07/textBlock/v1',
  skyReg: 'S07/skyReg/v1',
  longCount: 'S07/longCount/v1',
  dateCarts: 'S07/dateCarts/v1',
  marginCol: 'S07/marginCol/v1',
  glyphCol: 'S07/glyphCol/v1',
  witz: 'S07/witz/v1',
  shrine: 'S07/shrine/v1',
  stela: 'S07/stela/v1',
  lord: 'S07/lord/v1',
  plants: 'S07/plants/v1',
  monkey: 'S07/monkey/v1',
  earth: 'S07/earth/v1',
  prints: 'S07/prints/v1',
  rider: 'S07/rider/v1',
  bike: 'S07/bike/v1',
  dust: 'S07/dust/v1',
});

/**
 * 第 7 个接缝处的踏板相位（常数，不是运行时读出来的）。
 * seamX(7) = 7 * PITCH - GUTTER / 2 = 10565；dist = 10565 - 300 = 10265；
 * 10265 / 188.75 = 54.3841059602649
 * 于是 "本页第几圈" = pedalPhase - 该常数，恒在 0..8。
 */
export const PAGE_PHASE0 = 54.3841059602649;

export default {PAPER, LIME, RED, BLUE, OCHRE, INK, JADE, SKIN, PAGE, BEATS, SEED, PAGE_PHASE0};
