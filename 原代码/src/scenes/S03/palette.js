// S03 · 汉画像石拓片 / Han stone-relief rubbing — 色、种子、版式、拍点。
//
// 纯数据：不读时间、不读随机、不碰 DOM。绘制模块共用同一份口径，保证墨层与
// 石层画的是同一块石头的两次显影（几何一致，只有材质笔不同）。
//
// 明度阶梯（遮住文字也读得出的「乌金拓」）：
//   墨地 #0A0908 → 阳刻石面 #241E18 → 石面受光 #2E2721 → 刻壁纸白 #D9CEB9
//   破洞里的生石 #C6B9A0 → 凸面 #D8CCB2 → 阴刻深槽 #6B5A45
// 只有右下角那方收藏印是红的：它盖在纸上，不是刻在石头上。
import {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT} from '../../kit/constants.js';

export {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT};

/** 墨层（拓片负形）。 */
export const INK = Object.freeze({
  field: '#0A0908',
  field2: '#121010',
  face: '#393129',
  faceHi: '#4A4038',
  faceFar: '#1C1712',
  pit: '#040303',
  paper: '#DCD1BC',
  paperHi: '#EFE6D2',
  paperDim: '#B2A68E',
  dust: '#8C7B63',
  rub: '#3A332C',
});

/** 石层（破洞里露出的生石，正形）。 */
export const STONE = Object.freeze({
  field: '#9C8B6B',
  field2: '#A8977A',
  face: '#E9DDC0',
  faceHi: '#FAF3E0',
  faceFar: '#D3C5A6',
  pit: '#3A2C1D',
  paper: '#3B2C1A',
  paperHi: '#5C4A33',
  paperDim: '#65523A',
  shadow: '#4F3D27',
  dust: '#F5EDDA',
  rub: '#9E8F72',
});

/** 两套材质笔：字段同名，绘制代码只认字段，不认材质。 */
export const MATERIALS = Object.freeze({
  ink: Object.freeze({id: 'ink', ...INK}),
  stone: Object.freeze({id: 'stone', ...STONE}),
});

/** 主角的石层：比背景石略亮一点，让洞里重叠的两层分得开。 */
export const HERO_STONE = Object.freeze({
  ...STONE, id: 'stone', face: '#F6EED8', faceHi: '#FFFAEA', faceFar: '#DCCFB0',
});

export const ACCENT = '#C8B48A';
export const VERMILION = '#9C3A2E';

export const SEED = Object.freeze({
  inkField: 'S03/tear/ink-field/v1',
  stoneField: 'S03/tear/stone-field/v1',
  edge: 'S03/tear/edge',
  flap: 'S03/tear/flap',
  chips: 'S03/tear/chips',
  border: 'S03/tear/border',
  cloud: 'S03/tear/cloud',
  sun: 'S03/tear/sun',
  moon: 'S03/tear/moon',
  ground: 'S03/tear/ground',
  damage: 'S03/tear/damage',
  grain: 'S03/tear/grain',
  rub: 'S03/tear/rub',
  gate: 'S03/fig/gate',
  footman: 'S03/fig/footman',
  dog: 'S03/fig/dog',
  horse: 'S03/fig/horse',
  cart: 'S03/fig/cart',
  host: 'S03/fig/host',
  tiger: 'S03/fig/tiger',
  bird: 'S03/fig/bird',
  bell: 'S03/bell',
  title: 'S03/title',
  seal: 'S03/seal',
  rig: 'S03/rider/rig',
});

/**
 * 石面版式（版块本地单位）。上格 = 天，中格 = 人间车马，下格 = 地纹与石框。
 * 破洞只落在中格与上格下缘，不切断上下石框、不进左右 120 单位接缝区。
 */
export const LAYOUT = Object.freeze({
  edgeTop: 8,
  edgeBottom: 992,
  bandTop: Object.freeze({y0: 14, y1: 66}),
  sky: Object.freeze({y0: 66, y1: 346}),
  rope: Object.freeze({y0: 346, y1: 364}),
  human: Object.freeze({y0: 364, y1: GROUND_Y}),
  earth: Object.freeze({y0: GROUND_Y, y1: 906}),
  bandBottom: Object.freeze({y0: 906, y1: 952}),
  foot: Object.freeze({y0: 952, y1: 992}),
  moon: Object.freeze({x: 170, y: 148, r: 32}),
  sun: Object.freeze({x: 1300, y: 148, r: 38}),
});

/** 碑额六字（阴刻隶书）。48 单位 ≈ 45 px，远超 20 单位下限。 */
export const TITLE = Object.freeze({
  textZh: '汉画像石拓片',
  textEn: 'Han Stone Relief Rubbing',
  eraZh: '约 100',
  eraEn: 'c. 100 CE',
  x: 750,
  baseline: 172,
  size: 52,
  step: 56,
  // LiSu（隶书）本机 C:/Windows/Fonts/SIMLI.TTF，Windows 自带；仅本机制作使用、不随项目分发。
  fontZh: '"LiSu", "STLiti", "隶书", "KaiTi", "STKaiti", "Noto Serif SC", serif',
  seal: Object.freeze({x: 1354, y: 856, size: 36, chars: '石', rotate: -0.018}),
});

/** 角色锚点（版块本地坐标；ground = 脚/蹄的接地点）。 */
export const FIG = Object.freeze({
  gate: Object.freeze({x: 1180, ground: GROUND_Y, w: 200, h: 400}),
  footman: Object.freeze({x: 336, ground: GROUND_Y, h: 202, halberdX: 322}),
  dog: Object.freeze({x: 446, ground: GROUND_Y}),
  horse: Object.freeze({x: 600, ground: GROUND_Y}), // 后蹄接地点；马嘴在 x≈700
  cartHorse: Object.freeze({x: 1040, ground: GROUND_Y, s: 0.9}),
  cart: Object.freeze({x: 902, ground: GROUND_Y}),   // 车箱前缘
  host: Object.freeze({x: 1140, ground: GROUND_Y}),
  tiger: Object.freeze({x: 420, ground: 306}),
  birdPerch: Object.freeze({x: 1280, y: 466}),
});

/**
 * 破洞：一条从石面撕开的纵向口子。折点按顺时针（从上缘左侧起），
 * 全部为手绘折点；绘制时只做 1 单位的确定性抖动，不做圆滑，保持纸的脆裂感。
 * 左缘在车轮高度（y 780–860）落在 x≈704–726：localT=4 时把鹈鹕切在臀部。
 */
export const TEAR = Object.freeze([
  Object.freeze({x: 735, y: 308}), Object.freeze({x: 800, y: 282}), Object.freeze({x: 860, y: 300}),
  Object.freeze({x: 900, y: 270}), Object.freeze({x: 980, y: 286}), Object.freeze({x: 1040, y: 272}),
  Object.freeze({x: 1100, y: 300}), Object.freeze({x: 1130, y: 340}), Object.freeze({x: 1098, y: 420}),
  Object.freeze({x: 1122, y: 470}), Object.freeze({x: 1084, y: 540}), Object.freeze({x: 1108, y: 600}),
  Object.freeze({x: 1070, y: 660}), Object.freeze({x: 1096, y: 720}), Object.freeze({x: 1058, y: 780}),
  Object.freeze({x: 1082, y: 830}), Object.freeze({x: 1046, y: 876}), Object.freeze({x: 980, y: 892}),
  Object.freeze({x: 916, y: 874}), Object.freeze({x: 850, y: 890}), Object.freeze({x: 790, y: 872}),
  Object.freeze({x: 740, y: 884}), Object.freeze({x: 736, y: 856}), Object.freeze({x: 746, y: 800}),
  Object.freeze({x: 728, y: 742}), Object.freeze({x: 740, y: 690}), Object.freeze({x: 726, y: 640}),
  Object.freeze({x: 742, y: 585}), Object.freeze({x: 704, y: 530}), Object.freeze({x: 722, y: 478}),
  Object.freeze({x: 708, y: 430}), Object.freeze({x: 726, y: 382}), Object.freeze({x: 714, y: 340}),
  Object.freeze({x: 690, y: 322}), Object.freeze({x: 703, y: 316}),
]);

/** 翻起的纸角（右下偏左的撕口边上）：三角片，按 localT 颤。 */
export const FLAP = Object.freeze({
  root: Object.freeze({x: 740, y: 826}),
  a: Object.freeze({x: 790, y: 862}),
  b: Object.freeze({x: 752, y: 892}),
  tip: Object.freeze({x: 826, y: 868}),
});

/**
 * 拍点（localT，秒）。石头角色 12 fps 步进；鹈鹕/朱雀/纸角/石屑连续。
 * 4.00 是第 3 小节强拍 = 车铃 + 定格 0.35 s。
 */
export const BEATS = Object.freeze({
  footTurn: 1.0,
  dogEar: 1.0,
  dogBark1: 1.5,
  dogBark2: 2.0,
  hostBow: 2.2,
  driverTurn: 2.0,
  horseEar: 1.6,
  horseHead: 2.5,
  riderTurn: 2.5,
  horseRear: 3.5,
  bell: 4.0,
  bellGap: 0.32,
  freezeEnd: 4.35,
  birdOff: 4.05,
  birdLand: 5.2,
  dogTurn: 6.35,
  settle: 6.6,
  seal: 6.8,
  flapQuiver: 7.5,
  stepFps: 12,
});

export default {INK, STONE, MATERIALS, ACCENT, VERMILION, SEED, LAYOUT, TITLE, FIG, TEAR, FLAP, BEATS};
