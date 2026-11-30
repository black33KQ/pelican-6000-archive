// S13 · 呐喊 / The Scream —— 固定色板与版块几何计划（纯常量，无副作用）
//
// 只使用 1893 年作品已经进入公有领域的风格语言：血红/硫黄的撕裂天空、靛紫峡湾、
// 斜向桥栏、长颅呐喊者。所有形状都由本项目代码重画，不复制任何现存画面。
// 1 单位 = 版块本地单位（1500×1000，GROUND_Y 840）。

export const PLAN = Object.freeze({
  width: 1500,
  height: 1000,
  ground: 840,
  horizon: 560,

  // 桥面缓拱：中段 12 单位抬升，sin² 两端 C1；[0,120] / [1380,1500] 必然 840。
  hill: Object.freeze({from: 180, to: 1320, rise: 12}),

  // 斜向木桥栏：背景透视，不是骑行道路。(-40,790) -> (1540,480)。
  rail: Object.freeze({
    x0: -40, y0: 790, x1: 1540, y1: 480,
    gap: 34, postStep: 116, postDrop: 78,
  }),

  // 悬挂木牌（本块唯一的文字）。
  sign: Object.freeze({x: 300, w: 202, h: 134, lift: 88, tilt: -0.075}),

  // 两个漩涡：右上一大、左上一小（与骑手/呐喊者形成三角）。
  vortexA: Object.freeze({x: 1020, y: 258, r: 172}),
  vortexB: Object.freeze({x: 412, y: 212, r: 104}),

  // 经典呐喊者（被鹈鹕的叫声吓到的路人）。
  figure: Object.freeze({x: 1180, feetY: 840, height: 348}),

  // 两个背身小人：一个礼帽、一个披肩，制造“只有呐喊者在反应”的对比。
  walkers: Object.freeze([
    Object.freeze({x: 1284, y: 836, scale: 0.40, hat: true}),
    Object.freeze({x: 1332, y: 824, scale: 0.35, hat: false}),
  ]),

  // 峡湾里的汽船 / 白帆。
  boat: Object.freeze({x: 560, y: 662}),
  sail: Object.freeze({x: 1268, y: 640}),
});

export const SEED = 's13/scream/20261127';

export const C = Object.freeze({
  // 天空：从深酒红到浅硫黄
  sky0: '#2B0914',
  sky1: '#3A0E1A',
  sky2: '#5E1220',
  sky3: '#8A1A22',
  sky4: '#B52422',
  sky5: '#D94A1E',
  sky6: '#E8792A',
  sky7: '#F0A63C',
  sky8: '#EBD15C',
  sky9: '#F4E38D',
  violet0: '#2E1B4A',
  violet1: '#47306B',
  violet2: '#5B3A78',
  teal0: '#203F4A',
  teal1: '#2B5A6B',
  greenGrey: '#39463E',
  cream: '#F6E8C4',

  // 峡湾
  water0: '#121638',
  water1: '#171C46',
  water2: '#232A5D',
  water3: '#33306B',
  water4: '#1D4A5E',
  waterHi: '#4C6A8A',
  reflect0: '#8A2A32',
  reflect1: '#C24A2D',
  reflect2: '#E5A03C',
  reflect3: '#F0C878',

  // 山 / 远镇
  hill0: '#1A2430',
  hill1: '#243442',
  hill2: '#2E4346',
  town: '#1A2028',
  window: '#E5A03C',
  tree: '#101A1C',

  // 桥栏与桥面
  rail0: '#1C1220',
  rail1: '#3B2434',
  rail2: '#57303A',
  railHi: '#C25A32',
  railGlow: '#E8924A',
  deck0: '#160F1A',
  deck1: '#2A1B2A',
  deck2: '#3A2433',
  deck3: '#4A2C36',
  deckHi: '#7A4235',
  deckWarm: '#9A5A3C',
  nail: '#0B080D',
  nailHi: '#8A6A58',

  // 呐喊者
  figBody0: '#141228',
  figBody1: '#1E2142',
  figBody2: '#2A2C55',
  figBodyHi: '#3E3E6E',
  figShadow: '#0A0912',
  face0: '#C2AE7C',
  face1: '#D6C492',
  face2: '#8E7C52',
  faceHi: '#EADCB0',
  socket: '#2A2418',
  mouthIn: '#170A0C',
  tongueFig: '#8A2A2A',
  aura0: '#8A2A22',
  aura1: '#D96A2E',
  aura2: '#F0C060',

  // 鹈鹕
  body0: '#F3D98C',
  body1: '#E4C06E',
  body2: '#C79A52',
  body3: '#9A7244',
  body4: '#6E5236',
  bodyHi: '#FFF3C9',
  contour: '#241A3A',
  contourSoft: '#4A3358',
  bill0: '#E9A23B',
  bill1: '#C2681E',
  bill2: '#F4C46A',
  billDark: '#6A3214',
  pouch0: '#F0803C',
  pouch1: '#C84A2A',
  pouch2: '#F8B070',
  pouch3: '#8A2A1E',
  mouth: '#5A0E14',
  mouthHi: '#8A1A22',
  tongue: '#D84A44',
  eyeWhite: '#F7EBD0',
  iris: '#7A2A22',
  pupil: '#17101C',
  legNear: '#B85832',
  legFar: '#7A3A28',
  footNear: '#8E3A24',
  footFar: '#5E2A1E',
  crest: '#E8A23C',
  crestHi: '#F8D27A',

  // 自行车
  frame0: '#232046',
  frame1: '#2B2A55',
  frame2: '#4A447E',
  frameHi: '#E29A3A',
  tyre: '#181428',
  tyreHi: '#3A3156',
  rim: '#6E6A92',
  rimHi: '#D9C88A',
  spoke: '#8A84A8',
  hub: '#C99A48',
  hubHi: '#F0D48A',
  brass: '#C99A48',
  saddle: '#5A2E2A',
  saddleHi: '#8A4A38',
  chain: '#5A5470',

  // 文字木牌
  board0: '#1E1420',
  board1: '#2E1E2C',
  boardHi: '#6A4436',
  boardEdge: '#8A5A3E',
  paint0: '#EAD9A8',
  paint1: '#F7EDC8',
  paintShadow: '#5A3A26',
  seal: '#9E2A24',
  sealHi: '#C24A38',
});

export default C;
