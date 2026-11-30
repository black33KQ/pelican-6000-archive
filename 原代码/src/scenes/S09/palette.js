// S09 · 八大山人写意 / Bada Shanren xieyi — 纸、墨、朱砂、版式与拍点的唯一来源。
//
// 这一块是「反 S05」的：S05 是暖赭绢本 + 赭石/花青 + 泥金；S09 是冷白生宣 +
// 纯墨 + 一点朱砂。全幅除两方印之外不出现第二种彩色（设计简报 §3）。
//
// 所有常量 Object.freeze；运行期不写回（静态扫描要求没有 module-scope 可变绑定）。
import {INK_FIVE, MINERAL, PAPER_TONES} from '../../kit/ink/palette.js';

/** 五阶墨：本块只用这五个值，不做自由取色。 */
export const INK = Object.freeze({
  jiao: INK_FIVE.jiao.hex, // #0A0807
  nong: INK_FIVE.nong.hex, // #17120F
  zhong: INK_FIVE.zhong.hex, // #2E251D
  dan: INK_FIVE.dan.hex, // #6B5C4A
  qing: INK_FIVE.qing.hex, // #A89A85
});

/**
 * 生宣：冷白微暖。
 * base 同时用于「白眼窝 / 鱼腹 / 鸟颊 / 莲蓬子 / 石面受光」——
 * 用 0.90–0.96 的不透明度，让底下的纸纹仍透出来，避免出现白色贴纸。
 */
export const PAPER = Object.freeze({
  tone: '#F2ECDE',
  base: '#F8F3E6',
  bright: '#FCF9EF',
  warm: '#ECE5D6',
  shadow: '#E2DAC9',
});

/** 唯一的彩色：印泥。 */
export const SEAL_RED = MINERAL.zhusha;

/** 旧渍 / 折痕：只在纸面，不参与造型。 */
export const AGE = Object.freeze({
  stain: '#8A7A5E',
  fold: '#6E5F49',
});

/** 固定种子：一个部件一个 branch，绝不共享序列（F5 §3.3）。 */
export const SEED = Object.freeze({
  paper: 's09-shengxuan-1690',
  age: 's09-paper-age',
  fold: 's09-paper-fold',
  ground: 's09-ground',
  shore: 's09-shore',
  grass: 's09-grass',
  reeds: 's09-reeds',
  rock: 's09-rock',
  rockMoss: 's09-rock-moss',
  branch: 's09-branch',
  branchLeaf: 's09-branch-leaf',
  leaf: 's09-lotus-leaf',
  leafVein: 's09-lotus-vein',
  stem: 's09-lotus-stem',
  pod: 's09-lotus-pod',
  birdBody: 's09-bird-body',
  birdHead: 's09-bird-head',
  birdEye: 's09-bird-eye',
  fish: 's09-fish',
  fishEye: 's09-fish-eye',
  drop: 's09-drop',
  ripple: 's09-ripple',
  bubble: 's09-bubble',
  title: 's09-title',
  sealMain: 's09-seal-mountain',
  sealCorner: 's09-seal-water',
  dust: 's09-seal-dust',
  rider: 's09-rider',
  riderEye: 's09-rider-eye',
});

/**
 * 题跋：右上留白处竖排六字「八大山人写意」，下压一方朱文「山」印。
 * 字号 46/45/44/45/36/34（1080p 下约 32–43 px），故意错落欹侧，
 * 模拟八大山人题款「八大山人」四字连写、下面再添「写意」的行气。
 * 纵向 110–420，骑手头顶最低 ≈ 460，全程不被遮挡；右缘 1361 < SEAM_MARGIN 起点 1380。
 */
export const TITLE = Object.freeze({
  textZh: '八大山人写意',
  chars: Object.freeze(['八', '大', '山', '人', '写', '意']),
  x: 1332,
  ys: Object.freeze([128, 176, 224, 272, 320, 362]),
  sizes: Object.freeze([46, 45, 44, 45, 36, 34]),
  xs: Object.freeze([-1.6, 1.2, -0.9, 1.7, -1.0, 0.8]),
  rots: Object.freeze([-0.035, 0.018, -0.026, 0.03, -0.018, 0.012]),
  alphas: Object.freeze([0.95, 0.93, 0.94, 0.92, 0.9, 0.88]),
  font: '"STXingkai", "华文行楷", "STKaiti", "KaiTi", "Noto Serif SC", "Songti SC", serif',
  seal: Object.freeze({
    x: 1308, y: 396, size: 36, chars: '山', mode: 'zhu',
    rotate: -0.026, worn: 0.3, alpha: 0.9,
  }),
  cornerSeal: Object.freeze({
    // 6.0 s 落印的地方：画面随骑手右移，印若落在画幅最左角会立刻出画；
    // 放在地线以下的左下留白（520, 908），6.0–8.0 s 一直在画面里，随画幅慢慢滑走。
    x: 520, y: 908, size: 46, chars: '水', mode: 'bai',
    rotate: 0.022, worn: 0.4, alpha: 0.9,
  }),
});

/** 版块本地坐标里的关键避让带（供自检与文档引用）。 */
export const LAYOUT = Object.freeze({
  groundY: 840,
  riderTop: 458, // 骑手头顶最低处（含冠羽）
  titleBottom: 434, // 题跋 + 印的最低点
  birdHeadTop: 208,
  rockTop: 314,
  leafTop: 256,
  fishTop: 398,
  titleRight: 1361,
});

/**
 * 拍点（localT / 秒）。所有动画都从这几个常量推，不写魔法数。
 * 120 BPM：1 拍 = 0.5 s，1 小节 = 2.0 s。
 */
export const BEATS = Object.freeze({
  bar1: 0.0,
  bar2: 2.0,
  bar3: 4.0,
  bar4: 6.0,
  end: 8.0,
  // 第 2 小节
  fishTurnStart: 2.15,
  fishTurnEnd: 3.0,
  birdTurnStart: 2.35,
  birdTurnEnd: 3.25,
  dropGather: 2.5,
  dropFall: 2.72,
  dropLand: 3.05,
  // 第 3 小节
  stare: 4.0, // 三只白眼顶沿锁定
  stareHold: 0.28,
  release: 4.28,
  bubbleStart: 4.3,
  bubblePop: 4.92,
  birdSnub: 4.6,
  birdReturn: 5.6,
  crestLift: 5.0,
  // 第 4 小节
  sealStamp: 6.0,
  fishHome: 6.5,
  birdTuck: 7.0,
  leafRest: 7.5,
});

/** 各角色的「看向」目标：只用于瞳孔沿上沿滑动，不改变头骨。 */
export const GAZE = Object.freeze({
  fishHome: Object.freeze({x: 0.12, y: -0.9}),
  fishStare: Object.freeze({x: 0.42, y: -0.62}),
  birdHome: Object.freeze({x: -0.25, y: -0.9}),
  birdStare: Object.freeze({x: 0.2, y: -0.85}),
  riderHome: Object.freeze({x: 0.18, y: -0.9}),
  riderStare: Object.freeze({x: -0.38, y: -0.8}),
});

export default Object.freeze({INK, PAPER, SEAL_RED, AGE, SEED, TITLE, LAYOUT, BEATS, GAZE});
