// S12 · 星月夜 / The Starry Night —— 色板、种子与版面常量
//
// 全部颜色都是"颜料"而不是"光"：没有渐变、没有发光滤镜，靠同一色系的
// 4–5 个明度档位 + 亮笔脊线 + 暗笔沟槽来造厚涂。任何一处需要"更亮"，
// 都是换一档更浅的颜料，或者在受光侧压一道更细的亮笔。
//
// v2（重建版）把夜空从"深蓝底 + 亮虚线"改成"亮一档的群青织体"：
// 基础色整体上调，增加钴蓝/天蓝/奶油白三档，让漩涡的亮带真的亮起来；
// 山、村、路增加橄榄绿与赭黄，避开只有蓝紫的单调。
export const SEED = 's12-starry-night';

/** 主色板（对象冻结；各模块只读）。 */
export const C = Object.freeze({
  // 夜空：普鲁士蓝 → 群青 → 钴蓝
  night0: '#0B1636',
  night1: '#111F46',
  night2: '#16264F',
  night3: '#1B2D5C',
  ultra0: '#20356D',
  ultra1: '#27417E',
  ultra2: '#2E4D8E',
  ultra3: '#3A5DA0',
  cobalt0: '#4670AE',
  cobalt1: '#537FBC',
  cobalt2: '#6B95C9',
  sky1: '#88ADD4',
  sky2: '#A6C4DF',
  sky3: '#C4D8E9',
  pale: '#DBE7EF',
  chalk: '#F2F0DC',
  cream: '#E9E2C6',

  // 星与月
  starCore: '#FFF9DC',
  starLight: '#FFEAA6',
  starMid: '#F7D06A',
  starDeep: '#E8A23F',
  starRim: '#C8762C',
  starGlow: '#F3B64A',
  starGreen: '#D8CE7A',

  // 山（比夜空亮一档，才能读出剪影）
  ridgeFar: '#3E5B82',
  ridgeFarHi: '#6C8CAE',
  ridgeFarLo: '#2B4266',
  ridgeNear: '#2A3F5E',
  ridgeNearHi: '#456286',
  ridgeEdge: '#9DB6D0',
  ridgeOlive: '#4B5A4C',
  ridgeOliveHi: '#6E7C5E',

  // 村庄（墙比山亮、屋顶比夜更暗）
  wall0: '#5B7188',
  wall1: '#486078',
  wall2: '#6D8399',
  wall3: '#3B5069',
  roof0: '#1B2438',
  roof1: '#232E46',
  roof2: '#151D30',
  roofHi: '#4A5B76',
  door: '#3A2A24',
  windowDark: '#0E1626',
  windowLit: '#F8C85E',
  windowHot: '#FFE6A0',
  windowDeep: '#E09A3C',

  // 丝柏（黑绿 → 灰绿 → 橄榄黄）
  cyp0: '#08110B',
  cyp1: '#0F1E13',
  cyp2: '#172B1B',
  cyp3: '#234029',
  cyp4: '#33573A',
  cyp5: '#4D7549',
  cyp6: '#73945E',
  cypHi: '#A3B87A',
  cypWarm: '#6B5A32',
  cypBark: '#4A3A24',

  // 夜路
  road0: '#333C60',
  road1: '#414C73',
  road2: '#525D86',
  road3: '#6B7499',
  roadHi: '#8F95B4',
  roadWarm: '#6B5B39',
  verge0: '#4A4433',
  verge1: '#6B5B39',
  verge2: '#8A7647',
  verge3: '#A08A55',
  grass0: '#2B3A26',
  grass1: '#41562F',
  grass2: '#5A6B3A',

  // 鹈鹕
  pBody0: '#D8CBAA',
  pBody1: '#EADFC2',
  pBody2: '#F8EFD6',
  pBody3: '#FFF9E6',
  pShade0: '#9AA7BD',
  pShade1: '#7E8BA4',
  pShade2: '#63718C',
  pInk: '#20305F',
  pLemon: '#F0D36A',

  // 喙 / 囊
  beak0: '#B45F24',
  beak1: '#D97A2F',
  beak2: '#EE9A46',
  beak3: '#F6B95F',
  beakHi: '#FFD98E',
  beakHook: '#8C4A1F',
  pouch0: '#A84433',
  pouch1: '#D96F4D',
  pouch2: '#E9926B',
  pouchHi: '#F8BD94',

  // 单车
  frame0: '#1B2E57',
  frame1: '#2E4F8A',
  frame2: '#4A74B4',
  frameHi: '#F2D77B',
  tyre: '#0E1018',
  tyreHi: '#2A2F42',
  rim: '#D6CDA5',
  rimHi: '#F0E8C8',
  brass: '#C9A227',
  brassHi: '#EDD17C',
  saddle0: '#5E3322',
  saddle1: '#8E4D33',
  grip: '#6E4028',
  chain: '#232736',

  // 碑石
  stone0: '#2F3549',
  stone1: '#454D63',
  stone2: '#5C657D',
  stone3: '#7F889E',
  stone4: '#A3AABD',
  moss0: '#3D4A32',
  moss1: '#5C6B42',
  mossHi: '#7C8A56',
  ink: '#161E34',
  paintText: '#F4E8C6',
  poppy: '#C8482E',
  poppyHi: '#E2703F',

  // 收尾罩染
  glaze: '#131E44',
});

/** 天空笔触的 6 档色系（0 最深，5 最亮）。 */
export const SKY_TONES = Object.freeze([
  Object.freeze([C.night1, C.night2, C.ultra0]),
  Object.freeze([C.ultra0, C.ultra1, C.ultra2]),
  Object.freeze([C.ultra2, C.ultra3, C.cobalt0]),
  Object.freeze([C.cobalt0, C.cobalt1, C.cobalt2]),
  Object.freeze([C.cobalt2, C.sky1, C.sky2]),
  Object.freeze([C.sky1, C.sky2, C.sky3]),
]);

/** 天空亮笔（脊线）色系：比本体再亮一档，尾档用奶油白。 */
export const SKY_HILITE = Object.freeze([
  C.ultra3,
  C.cobalt0,
  C.cobalt2,
  C.sky1,
  C.sky2,
  C.pale,
  C.chalk,
]);

/** 丝柏的 6 档。 */
export const CYP_TONES = Object.freeze([
  Object.freeze([C.cyp0, C.cyp1, C.cyp2]),
  Object.freeze([C.cyp1, C.cyp2, C.cyp3]),
  Object.freeze([C.cyp2, C.cyp3, C.cyp4]),
  Object.freeze([C.cyp3, C.cyp4, C.cyp5]),
  Object.freeze([C.cyp4, C.cyp5, C.cyp6]),
]);

/** 夜路的 4 档。 */
export const ROAD_TONES = Object.freeze([
  Object.freeze([C.road0, C.road1, C.road2]),
  Object.freeze([C.road1, C.road2, C.road3]),
  Object.freeze([C.road2, C.road3, C.roadHi]),
]);

/** 版面几何（与 CONTRACT 常量一致，这里只写本块自己的东西）。 */
export const PLAN = Object.freeze({
  width: 1500,
  height: 1000,
  ground: 840,
  // 中段路拱：x ∈ (250, 1340) 抬升 20 单位，两端 C1 归零
  hill: Object.freeze({from: 250, to: 1340, rise: 20}),
  // 两个主涡（大涡略偏左，小涡在左上，和《星月夜》的构图一致）
  vortexA: Object.freeze({x: 596, y: 306, r: 322}),
  vortexB: Object.freeze({x: 246, y: 198, r: 186}),
  moon: Object.freeze({x: 1318, y: 164, r: 28}),
  cypress: Object.freeze({baseX: 1182, baseY: 838, tipY: 42, halfWidth: 62}),
  church: Object.freeze({x: 934, baseY: 764, towerTop: 648, spireTop: 572}),
  milestone: Object.freeze({x: 212, y: 846, w: 102, h: 218, tilt: -0.045}),
  village: Object.freeze({from: 548, to: 1310, baseY: 764}),
});

/** 字体：本机 Noto Serif SC（SIL OFL 1.1），只按 family 名引用。 */
export const FONT_ZH = '"Noto Serif SC", "Source Han Serif SC", "Songti SC", serif';

/** 十颗星（月亮在 PLAN.moon 里单独处理）。 */
export const STARS = Object.freeze([
  Object.freeze({x: 196, y: 116, r: 12, a: 0.0}),
  Object.freeze({x: 356, y: 306, r: 10, a: 1.3}),
  Object.freeze({x: 738, y: 92, r: 14, a: 2.1}),
  Object.freeze({x: 928, y: 178, r: 16, a: 3.4}),
  Object.freeze({x: 1082, y: 86, r: 10, a: 4.2}),
  Object.freeze({x: 1288, y: 332, r: 12, a: 5.1}),
  Object.freeze({x: 1452, y: 146, r: 13, a: 0.7}),
  Object.freeze({x: 128, y: 402, r: 9, a: 2.7}),
  Object.freeze({x: 884, y: 424, r: 9, a: 4.8}),
  Object.freeze({x: 438, y: 522, r: 8, a: 3.9}),
]);

export default {C, SEED, PLAN, STARS};
