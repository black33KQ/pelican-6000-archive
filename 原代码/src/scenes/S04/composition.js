// S04 · 唐代白描 —— 构图数据（全部 Object.freeze 的常量，不含时间）。
//
// 读法是一张横的手卷，从左到右：
//   x 190–380   一株玉兰（辛夷）+ 太湖石：唐画仕女最常见的搭配，也是本幅唯一的"花木"
//   x 600–1060  唐代仕女行列：三主二侍，脚都落在地线 840 上
//   x 1206–1340 幡竿 + 横桁 + 长幡：「唐代白描」竖写在幡身上
//   y 120–470   天空：三只仙鹤、两团卷云（其余全部留白——白描的"白"）
//   y 840       标准地线（GROUND_Y）；线下是河堤与四排水波
//
// 玉兰先花后叶：所以画里只有枝与花，没有一片叶子——这既合植物，也合白描"少即是多"。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {INK, SEED} from './palette.js';

const P = (arr) => Object.freeze(arr.map(([x, y]) => Object.freeze({x, y})));

/**
 * 石案（低矮的石台）：白描里最省笔墨、又能压住地线的道具。
 * slab = 台面两端 x；legs = 两条腿的 x；h = 台面厚。
 */
export const STONE = Object.freeze({
  x0: 392,
  x1: 486,
  y: GROUND_Y,
  h: 9,
  legTop: GROUND_Y - 26,
  legs: Object.freeze([408, 468]),
  seed: SEED.rock + ':bench',
});

/**
 * 落花：六片，从画面右侧吹来（上一格的花），本格只是"路过"。
 * travel 是被风吹开的距离；len/w 是花瓣大小。
 */
export const PETALS = Object.freeze([
  Object.freeze({x: 690, y: 392, len: 13, w: 8, a: 0.5, phase: 0.3, travel: 78, seed: SEED.water + ':p1'}),
  Object.freeze({x: 812, y: 322, len: 10, w: 6, a: -0.7, phase: 1.4, travel: 96, seed: SEED.water + ':p2'}),
  Object.freeze({x: 596, y: 268, len: 11, w: 7, a: 1.1, phase: 2.6, travel: 64, seed: SEED.water + ':p3'}),
  Object.freeze({x: 1046, y: 430, len: 12, w: 7, a: -0.3, phase: 3.7, travel: 110, seed: SEED.water + ':p4'}),
  Object.freeze({x: 902, y: 206, len: 9, w: 5.5, a: 0.9, phase: 4.8, travel: 88, seed: SEED.water + ':p5'}),
  Object.freeze({x: 1168, y: 356, len: 10, w: 6, a: -1.2, phase: 5.5, travel: 120, seed: SEED.water + ':p6'}),
]);

/** 太湖石：一块瘦长的石头压在玉兰根上，三处"透"。 */
export const ROCK = Object.freeze({
  x: 236,
  y: GROUND_Y,
  w: 112,
  h: 268,
  seed: SEED.rock,
  holes: Object.freeze([
    Object.freeze({x: 208, y: 700, rx: 12, ry: 19}),
    Object.freeze({x: 252, y: 648, rx: 8, ry: 12}),
    Object.freeze({x: 262, y: 748, rx: 6, ry: 8}),
    Object.freeze({x: 214, y: 790, rx: 7, ry: 10}),
  ]),
});

/**
 * 仕女行列。h = 身高（版块单位）；prop = 手里拿什么；phase = 飘带相位。
 * turnDelay 是"转头"相对骑手经过该处的位置延迟（单位：版块单位）。
 * 三位主仕女 + 两位侍女：侍女个子小一档，站在稍后（脚线抬高 4–6 单位）。
 */
export const LADIES = Object.freeze([
  Object.freeze({
    id: 'L1', x: 608, h: 330, y: GROUND_Y, prop: 'parasol', phase: 0.15,
    lean: 0, turnDir: 1, turnDelay: 54, sash: 1.0, seed: SEED.ladies + ':l1', maid: false,
  }),
  Object.freeze({
    id: 'L2', x: 742, h: 322, y: GROUND_Y, prop: 'branch', phase: 1.35,
    lean: 0, turnDir: 1, turnDelay: 26, sash: 0.94, seed: SEED.ladies + ':l2', maid: false,
  }),
  Object.freeze({
    id: 'L3', x: 876, h: 338, y: GROUND_Y, prop: 'fan', phase: 2.55,
    lean: 0, turnDir: 1, turnDelay: -8, sash: 1.06, seed: SEED.ladies + ':l3', maid: false,
  }),
  Object.freeze({
    id: 'M1', x: 986, h: 208, y: GROUND_Y - 4, prop: 'box', phase: 3.5,
    lean: 0, turnDir: 1, turnDelay: -40, sash: 0.8, seed: SEED.ladies + ':m1', maid: true,
  }),
  Object.freeze({
    id: 'M2', x: 1038, h: 202, y: GROUND_Y - 6, prop: 'fanSmall', phase: 4.4,
    lean: 0, turnDir: 1, turnDelay: -58, sash: 0.76, seed: SEED.ladies + ':m2', maid: true,
  }),
]);

/** 卷云：三团，位置 + 半径 + 相位（越远越淡）。 */
export const CLOUDS = Object.freeze([
  Object.freeze({x: 452, y: 236, r: 34, alpha: 0.42, phase: 0.3, curls: 3, seed: SEED.cloud + ':a'}),
  Object.freeze({x: 1150, y: 172, r: 25, alpha: 0.3, phase: 1.9, curls: 3, seed: SEED.cloud + ':b'}),
  Object.freeze({x: 726, y: 124, r: 18, alpha: 0.2, phase: 3.2, curls: 2, seed: SEED.cloud + ':c'}),
]);

/**
 * 仙鹤：k1 是"被超车"的那只（低、靠中、会侧身抬升）；k2/k3 在高处滑翔。
 */
export const CRANES = Object.freeze([
  Object.freeze({x: 962, y: 352, s: 1.0, phase: 0.4, seed: SEED.crane + ':a', veer: 1.0}),
  Object.freeze({x: 686, y: 196, s: 0.84, phase: 2.1, seed: SEED.crane + ':b', veer: 0.25}),
  Object.freeze({x: 1052, y: 164, s: 0.72, phase: 3.6, seed: SEED.crane + ':c', veer: 0.15}),
]);

/** 长幡：竿、横桁、幡身、燕尾、飘带。题字四字竖排在幡身上（见 banner.js）。 */
export const BANNER = Object.freeze({
  poleX: 1322,
  poleTop: 168,
  poleBase: GROUND_Y,
  crossY: 186,
  crossX0: 1206,
  crossX1: 1342,
  bodyX0: 1240,
  bodyX1: 1306,
  bodyTop: 196,
  bodyBottom: 470,
  tailBottom: 548,
  textCx: 1273,
  textTop: 234,
  textStep: 60,
  ties: Object.freeze([[1249, 186], [1297, 186]]),
  tails: Object.freeze([0.06, 0.38, 0.7]),
  seed: SEED.banner,
});

/** 水波四排：越往下越疏、越淡（近处的水反而淡，这是白描的取舍）。 */
export const WATER_ROWS = Object.freeze([
  Object.freeze({y: 872, amp: 1.8, waves: 5.4, a: 0.42, w: 1.3, phase: 0.2}),
  Object.freeze({y: 896, amp: 2.3, waves: 4.6, a: 0.34, w: 1.15, phase: 1.1}),
  Object.freeze({y: 922, amp: 2.9, waves: 3.8, a: 0.27, w: 1.0, phase: 2.2}),
  Object.freeze({y: 952, amp: 3.5, waves: 3.0, a: 0.2, w: 0.9, phase: 3.1}),
  Object.freeze({y: 984, amp: 4.0, waves: 2.4, a: 0.14, w: 0.8, phase: 4.2}),
]);

/** 汀草：贴地的小丛，接缝区也只放这个。 */
export const TUFTS = Object.freeze([
  Object.freeze({x: 58, h: 13, seed: SEED.grass + ':1'}),
  Object.freeze({x: 112, h: 9, seed: SEED.grass + ':2'}),
  Object.freeze({x: 404, h: 12, seed: SEED.grass + ':3'}),
  Object.freeze({x: 556, h: 15, seed: SEED.grass + ':4'}),
  Object.freeze({x: 668, h: 10, seed: SEED.grass + ':5'}),
  Object.freeze({x: 936, h: 14, seed: SEED.grass + ':6'}),
  Object.freeze({x: 1112, h: 11, seed: SEED.grass + ':7'}),
  Object.freeze({x: 1196, h: 16, seed: SEED.grass + ':8'}),
  Object.freeze({x: 1382, h: 12, seed: SEED.grass + ':9'}),
  Object.freeze({x: 1444, h: 9, seed: SEED.grass + ':10'}),
]);

/** 苔点：地线两侧压角，避免长线"飘"。 */
export const MOSS = Object.freeze([
  Object.freeze({x: 344, y: GROUND_Y - 3, r: 3.2, seed: SEED.soil + ':m1'}),
  Object.freeze({x: 352, y: GROUND_Y + 4, r: 2.4, seed: SEED.soil + ':m2'}),
  Object.freeze({x: 1148, y: GROUND_Y - 4, r: 3.6, seed: SEED.soil + ':m3'}),
  Object.freeze({x: 1158, y: GROUND_Y + 3, r: 2.2, seed: SEED.soil + ':m4'}),
  Object.freeze({x: 566, y: GROUND_Y - 3, r: 2.6, seed: SEED.soil + ':m5'}),
]);

/** 骑手读数带（人物不与鹈鹕抢中轴）。 */
export const RIDER_BAND = Object.freeze({top: 470, bottom: GROUND_Y});

export const COMPOSITION = Object.freeze({
  STONE, ROCK, LADIES, CLOUDS, CRANES, BANNER, WATER_ROWS, TUFTS, MOSS, PETALS, RIDER_BAND,
  groundY: GROUND_Y,
  width: PANEL_WIDTH,
});

export default COMPOSITION;