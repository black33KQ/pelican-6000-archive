// S05 · 构图数据（1500×1000 本地版块坐标，y 向下）。
//
// 这是"画稿"：峰、脊、台、云、瀑、树、桥、行旅的位置全部写成可读的点列。
// 所有点列 Object.freeze；抖动在落笔时由固定种子生成，数据本身不含随机。
//
// 主峰读法：基座 560–1080（宽 520），峰顶 78（高 722），五道由峰顶向下发散的
// 折线把石体分成五个面；横石台只做短段，不做通栏黑带。左右各有一座前山，
// 把主峰托起来，也给骑手一条可以"走进去"的山径。
import {GROUND_Y} from '../../kit/constants.js';
import {groundYAt} from './terrain.js';

const F = (arr) => Object.freeze(arr.map(([x, y]) => Object.freeze({x, y})));
const rev = (a) => a.slice().reverse();

// ---------------------------------------------------------------------------
// 主峰
// ---------------------------------------------------------------------------
/** 峰顶（左→右）：宽而碎的矾头脊，不是尖锥。 */
export const SUMMIT = F([
  [560, 200], [570, 168], [590, 150], [615, 138], [645, 128], [675, 120],
  [705, 114], [735, 110], [765, 108], [795, 110], [825, 114], [855, 122],
  [885, 132], [915, 146], [940, 164], [960, 186],
]);

/** 左壁：三道大断崖，崖间有外凸的石嘴；不是一条等距楼梯。 */
export const LEFT_FLANK = F([
  [560, 200], [580, 226], [594, 265], [560, 300], [572, 370], [536, 405],
  [548, 480], [510, 515], [522, 590], [484, 625], [496, 700], [458, 735],
  [470, 800], [430, 824], [378, 824],
]);

/** 右壁：陡崖，两级大断崖；比左壁更直、更险。 */
export const RIGHT_FLANK = F([
  [960, 186], [972, 214], [946, 250], [942, 320], [964, 350], [958, 420],
  [982, 450], [976, 520], [1000, 550], [994, 620], [1018, 650], [1012, 720],
  [1036, 750], [1030, 800], [1050, 824], [1128, 820],
]);

/** 山脚：一条没入云的乱石基座，让主峰不是被一刀切断。 */
export const BASE = F([
  [1128, 820], [1072, 845], [1002, 830], [934, 850], [866, 832], [798, 852],
  [730, 836], [662, 850], [594, 834], [526, 848], [458, 832], [378, 824],
]);

/** 主峰轮廓（顺时针）。 */
export const PEAK = Object.freeze([
  ...SUMMIT,
  ...RIGHT_FLANK.slice(1),
  ...BASE.slice(1),
  ...rev(LEFT_FLANK).slice(1, -1),
]);

/** 四道内部折线：从峰顶向山脚发散，把巨块切成五个石面。 */
export const RIDGE_L = F([
  [700, 108], [694, 170], [702, 230], [688, 290], [696, 350], [682, 410],
  [690, 470], [676, 530], [684, 590], [670, 650], [678, 710], [664, 770],
  [672, 810],
]);
export const RIDGE_C = F([
  [768, 94], [764, 150], [772, 220], [758, 290], [766, 360], [752, 430],
  [760, 500], [746, 570], [754, 640], [740, 710], [748, 770], [744, 812],
]);
export const RIDGE_R = F([
  [846, 114], [852, 180], [844, 250], [854, 320], [846, 390], [856, 460],
  [848, 530], [858, 600], [850, 670], [860, 740], [852, 790], [856, 816],
]);
export const RIDGE_R2 = F([
  [898, 176], [908, 240], [902, 306], [914, 372], [906, 438], [918, 504],
  [910, 570], [922, 636], [914, 702], [926, 768], [920, 806], [924, 818],
]);

/** 两条自上而下折线之间的石面（按 y 采样，避免手点重复）。 */
function xAtY(line, y) {
  let p = line[0];
  for (let k = 1; k < line.length; k++) {
    if (line[k].y >= y) {
      const a = line[k - 1];
      const b = line[k];
      const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
      const u = t < 0 ? 0 : t > 1 ? 1 : t;
      return a.x + (b.x - a.x) * u;
    }
    p = line[k];
  }
  return p.x;
}
function faceBand(left, right, y0, y1, steps = 14) {
  const top = [];
  const bottom = [];
  for (let i = 0; i <= steps; i++) {
    const y = y0 + (y1 - y0) * (i / steps);
    top.push({x: xAtY(left, y), y});
    bottom.push({x: xAtY(right, y), y});
  }
  return Object.freeze([...top, ...bottom.reverse()]);
}

export const FACE_LEFT_OUT = faceBand(LEFT_FLANK, RIDGE_L, 210, 820, 14);
export const FACE_LEFT_IN = faceBand(RIDGE_L, RIDGE_C, 150, 820, 14);
export const FACE_CENTER = faceBand(RIDGE_C, RIDGE_R, 110, 820, 14);
export const FACE_RIGHT_IN = faceBand(RIDGE_R, RIDGE_R2, 160, 818, 14);
export const FACE_RIGHT_OUT = faceBand(RIDGE_R2, RIGHT_FLANK, 220, 818, 14);

/** 横石台：短段、错位、略倾斜；只做层理线，不做通栏黑带。 */
export const LEDGES = Object.freeze([
  Object.freeze({id: 'L1a', pts: F([[632, 242], [656, 236], [684, 240], [712, 234], [740, 238], [762, 232]])}),
  Object.freeze({id: 'L1b', pts: F([[780, 246], [806, 252], [832, 246], [858, 252], [880, 246]])}),
  Object.freeze({id: 'L2a', pts: F([[602, 338], [628, 330], [656, 336], [686, 328], [714, 334], [744, 326], [772, 332]])}),
  Object.freeze({id: 'L2b', pts: F([[800, 344], [826, 352], [852, 346], [880, 354], [904, 348]])}),
  Object.freeze({id: 'L3a', pts: F([[572, 432], [600, 424], [630, 430], [660, 422], [690, 428], [720, 420], [750, 426], [782, 420]])}),
  Object.freeze({id: 'L3b', pts: F([[812, 440], [840, 448], [868, 442], [896, 450], [924, 444], [952, 450]])}),
  Object.freeze({id: 'L4a', pts: F([[548, 528], [578, 520], [608, 526], [638, 518], [668, 524], [698, 516], [728, 522], [760, 516]])}),
  Object.freeze({id: 'L4b', pts: F([[820, 536], [850, 544], [880, 538], [910, 546], [940, 540], [970, 546]])}),
  Object.freeze({id: 'L5a', pts: F([[528, 622], [558, 614], [588, 620], [618, 612], [648, 618], [678, 610], [708, 616], [740, 610]])}),
  Object.freeze({id: 'L5b', pts: F([[830, 632], [860, 640], [890, 634], [920, 642], [950, 636], [982, 642]])}),
  Object.freeze({id: 'L6a', pts: F([[508, 712], [538, 704], [568, 710], [598, 702], [628, 708], [658, 700], [688, 706], [720, 700]])}),
  Object.freeze({id: 'L6b', pts: F([[850, 720], [880, 728], [910, 722], [940, 730], [970, 724], [1000, 730]])}),
]);

/** 峰顶矾头：八块有棱角的圆石，压住峰顶，不让人读成一条折线。 */
export const BOULDERS = Object.freeze([
  Object.freeze({x: 600, y: 168, rx: 22, ry: 15, rot: -0.14, seed: 'b1'}),
  Object.freeze({x: 632, y: 146, rx: 24, ry: 17, rot: 0.08, seed: 'b2'}),
  Object.freeze({x: 668, y: 130, rx: 27, ry: 19, rot: -0.06, seed: 'b3'}),
  Object.freeze({x: 706, y: 118, rx: 29, ry: 20, rot: 0.04, seed: 'b4'}),
  Object.freeze({x: 746, y: 110, rx: 31, ry: 21, rot: 0.12, seed: 'b5'}),
  Object.freeze({x: 786, y: 112, rx: 29, ry: 20, rot: 0.18, seed: 'b6'}),
  Object.freeze({x: 824, y: 120, rx: 26, ry: 18, rot: 0.14, seed: 'b7'}),
  Object.freeze({x: 860, y: 132, rx: 22, ry: 15, rot: 0.10, seed: 'b8'}),
  Object.freeze({x: 896, y: 150, rx: 18, ry: 12, rot: 0.06, seed: 'b11'}),
  Object.freeze({x: 612, y: 300, rx: 15, ry: 10, rot: 0.2, seed: 'b9'}),
  Object.freeze({x: 1000, y: 470, rx: 18, ry: 12, rot: -0.1, seed: 'b10'}),
]);




/** 左右前山：两条低矮的乱石山脊，把主峰托起来，也给骑手一条可以"走进去"的山径。 */
export const SHOULDER_L = F([
  [40, 840], [80, 800], [120, 770], [160, 745], [200, 725], [240, 710],
  [280, 700], [320, 690], [350, 670], [380, 650], [400, 645], [420, 660],
  [440, 680], [460, 700], [480, 725], [510, 755], [545, 785], [580, 815],
  [610, 830],
]);
export const SHOULDER_R = F([
  [880, 830], [910, 800], [940, 775], [970, 755], [1000, 740], [1030, 730],
  [1060, 720], [1090, 712], [1120, 700], [1150, 690], [1180, 682], [1210, 692],
  [1240, 710], [1270, 735], [1300, 765], [1330, 795], [1360, 820], [1390, 835],
  [1410, 840],
]);

/** 主峰两侧的后山：把单一巨峰放进一条山脉里，而不是让它孤零零地立着。 */
export const BACK_PEAKS = Object.freeze([
  Object.freeze({id: 'bpL', seed: 'backL', pts: F([
    [150, 810], [200, 730], [250, 656], [300, 594], [350, 544], [400, 506],
    [440, 486], [474, 500], [506, 534], [540, 590], [576, 660], [612, 740],
    [648, 810],
  ])}),
  Object.freeze({id: 'bpR', seed: 'backR', pts: F([
    [900, 810], [946, 742], [992, 678], [1038, 624], [1084, 586], [1128, 566],
    [1170, 580], [1212, 614], [1254, 664], [1296, 724], [1338, 790], [1360, 820],
  ])}),
]);


/** 远山：三道，越远越薄；不皴、不树，只留脊线。 */
export const FAR_A = F([
  [-40, 620], [10, 520], [56, 436], [104, 372], [152, 342], [200, 362],
  [246, 410], [292, 466], [338, 522], [380, 566], [380, 690], [-40, 690],
]);
export const FAR_B = F([
  [250, 680], [330, 626], [400, 592], [470, 600], [550, 630], [640, 660],
  [730, 670], [820, 660], [900, 630], [980, 600], [1060, 610], [1130, 640],
  [1200, 672], [1280, 700], [1360, 726], [1540, 738], [1540, 800], [250, 800],
]);
export const FAR_C = F([
  [1080, 620], [1128, 530], [1172, 452], [1218, 390], [1264, 362], [1310, 384],
  [1354, 432], [1398, 486], [1440, 542], [1540, 590], [1540, 700], [1080, 700],
]);

/** 路后缓坡：顶线在路面上方 15–50 单位，云气最重的一层。 */
export const MID_RIDGE = F([
  [-40, 812], [80, 790], [160, 772], [240, 758], [320, 748], [400, 742],
  [480, 748], [560, 758], [640, 770], [720, 778], [800, 780], [880, 772],
  [960, 760], [1040, 748], [1120, 742], [1200, 746], [1280, 756], [1360, 770],
  [1440, 786], [1540, 800], [1540, 1000], [-40, 1000],
]);

/** 小寺：左前山石台上的三间小殿。 */
export const TEMPLE = Object.freeze({
  x: 408,
  y: 542,
  w: 88,
  h: 44,
  roof: 18,
  pillars: 4,
  seed: 'temple',
});

/** 盘山小径：从路边折上左肩，点景行旅站在第二折。 */
export const ZIGZAG = F([
  [410, 800], [438, 775], [478, 758], [512, 734], [494, 708], [460, 690],
  [438, 666], [466, 648], [506, 632], [538, 612], [572, 594], [612, 578],
]);

/** 远行者（小径上）：脚在径上，h = 身高。 */
export const FAR_FIGURES = Object.freeze([
  Object.freeze({x: 512, y: 734, h: 38, seed: 'ff1', kind: 'porter'}),
  Object.freeze({x: 538, y: 612, h: 32, seed: 'ff2', kind: 'monk'}),
]);

/** 主路边的行旅 + 驴：只有鹈鹕四分之一高。 */
export const TRAVELER = Object.freeze({
  x: 920,
  y: groundYAt(920),
  h: 96,
  seed: 'trav',
  facing: -1,
});
export const MULE = Object.freeze({
  x: 1004,
  y: groundYAt(1004),
  h: 76,
  seed: 'mule',
  facing: -1,
});

/** 松树：base 为树根，h 为高度，lean 为倾斜（正=向右）。 */
export const PINES = Object.freeze([
  Object.freeze({x: 300, y: 816, h: 186, lean: 0.12, seed: 'pL1', far: false, big: true}),
  Object.freeze({x: 372, y: 812, h: 108, lean: -0.18, seed: 'pL2', far: false, big: false}),
  Object.freeze({x: 242, y: 824, h: 78, lean: 0.24, seed: 'pL3', far: true, big: false}),
  Object.freeze({x: 450, y: 818, h: 92, lean: -0.08, seed: 'pL4', far: false, big: false}),
  Object.freeze({x: 1280, y: 816, h: 208, lean: -0.30, seed: 'pR1', far: false, big: true}),
  Object.freeze({x: 1204, y: 820, h: 96, lean: 0.18, seed: 'pR2', far: false, big: false}),
  Object.freeze({x: 1152, y: 824, h: 76, lean: -0.12, seed: 'pR3', far: true, big: false}),
  Object.freeze({x: 1380, y: 824, h: 62, lean: 0.08, seed: 'pR4', far: true, big: false}),
]);


/** 峰顶/石台上的小松：贴脊而生，10–22 单位。 */
export const SUMMIT_TREES = Object.freeze([
  Object.freeze({x: 700, y: 150, h: 17, seed: 's1'}),
  Object.freeze({x: 750, y: 108, h: 20, seed: 's2'}),
  Object.freeze({x: 800, y: 84, h: 16, seed: 's3'}),
  Object.freeze({x: 850, y: 92, h: 19, seed: 's4'}),
  Object.freeze({x: 896, y: 124, h: 15, seed: 's5'}),
  Object.freeze({x: 664, y: 260, h: 16, seed: 's6'}),
  Object.freeze({x: 932, y: 392, h: 18, seed: 's7'}),
]);

/** 飞瀑：主瀑在右内壁，次瀑在右肩；桥下另有一线细瀑。 */
export const FALLS = Object.freeze([
  Object.freeze({
    id: 'main', xTop: 902, yTop: 318, xBottom: 918, yBottom: 660, wTop: 7, wBottom: 22,
    pool: Object.freeze({x: 924, y: 664, rx: 36, ry: 10}), seed: 'fall1',
  }),
  Object.freeze({
    id: 'bridge', xTop: 956, yTop: 802, xBottom: 960, yBottom: 912, wTop: 5, wBottom: 9,
    pool: Object.freeze({x: 960, y: 912, rx: 22, ry: 6}), seed: 'fall3',
  }),
]);


/** 云气腰带：三组，基准位置 + 漂移速度（单位/秒）。 */
export const MIST_BANDS = Object.freeze([
  Object.freeze({y: 584, a: 0.42, lobes: Object.freeze([
    Object.freeze({x: 120, rx: 230, ry: 40, drift: 3.2, phase: 0.2}),
    Object.freeze({x: 330, rx: 260, ry: 42, drift: 2.5, phase: 1.5}),
    Object.freeze({x: 560, rx: 250, ry: 38, drift: 3.8, phase: 2.6}),
    Object.freeze({x: 790, rx: 230, ry: 36, drift: 2.2, phase: 3.8}),
    Object.freeze({x: 1010, rx: 240, ry: 40, drift: 3.5, phase: 4.7}),
    Object.freeze({x: 1240, rx: 230, ry: 42, drift: 2.8, phase: 5.4}),
    Object.freeze({x: 1450, rx: 220, ry: 40, drift: 3.0, phase: 0.9}),
  ])}),
  Object.freeze({y: 652, a: 0.5, lobes: Object.freeze([
    Object.freeze({x: 200, rx: 250, ry: 34, drift: 2.0, phase: 1.1}),
    Object.freeze({x: 480, rx: 270, ry: 36, drift: 2.7, phase: 2.8}),
    Object.freeze({x: 760, rx: 250, ry: 32, drift: 1.8, phase: 4.0}),
    Object.freeze({x: 1030, rx: 260, ry: 36, drift: 2.4, phase: 5.1}),
    Object.freeze({x: 1300, rx: 250, ry: 34, drift: 2.1, phase: 0.4}),
  ])}),
  Object.freeze({y: 724, a: 0.34, lobes: Object.freeze([
    Object.freeze({x: 60, rx: 190, ry: 26, drift: 1.5, phase: 0.7}),
    Object.freeze({x: 380, rx: 230, ry: 28, drift: 2.1, phase: 2.3}),
    Object.freeze({x: 700, rx: 210, ry: 24, drift: 1.7, phase: 3.9}),
    Object.freeze({x: 1000, rx: 220, ry: 26, drift: 1.9, phase: 5.0}),
    Object.freeze({x: 1320, rx: 210, ry: 28, drift: 1.6, phase: 0.1}),
  ])}),
]);

/** 山雀：从右松起飞，沿三条二次曲线掠过云带。 */
export const BIRDS = Object.freeze([
  Object.freeze({x: 1200, y: 690, cx: 1120, cy: 560, tx: 940, ty: 360, delay: 0.00, s: 1.00, phase: 0.2}),
  Object.freeze({x: 1210, y: 700, cx: 1180, cy: 570, tx: 1040, ty: 390, delay: 0.06, s: 0.92, phase: 1.4}),
  Object.freeze({x: 1190, y: 682, cx: 1090, cy: 520, tx: 880, ty: 310, delay: 0.11, s: 0.86, phase: 2.6}),
  Object.freeze({x: 1218, y: 708, cx: 1220, cy: 540, tx: 1160, ty: 280, delay: 0.17, s: 0.78, phase: 0.8}),
  Object.freeze({x: 1180, y: 676, cx: 1040, cy: 540, tx: 820, ty: 410, delay: 0.22, s: 0.82, phase: 3.3}),
  Object.freeze({x: 1204, y: 696, cx: 1010, cy: 610, tx: 760, ty: 460, delay: 0.28, s: 0.70, phase: 4.1}),
]);

/** 桥下溪涧：一条横的水带，桥洞下最暗，向右接瀑脚。 */
export const CREEK_POINTS = F([
  [440, 916], [520, 912], [600, 914], [680, 918], [760, 920], [840, 918],
  [920, 914], [1000, 910], [1060, 908],
]);

/** 前景：低矮的草石与落花，接缝区只留草（不高于 30 单位）。 */
export const TUFTS = Object.freeze([
  Object.freeze({x: 36, y: GROUND_Y, h: 13, seed: 'g1'}),
  Object.freeze({x: 92, y: GROUND_Y, h: 9, seed: 'g2'}),
  Object.freeze({x: 142, y: GROUND_Y, h: 12, seed: 'g3'}),
  Object.freeze({x: 292, y: 840, h: 14, seed: 'g4'}),
  Object.freeze({x: 420, y: 838, h: 11, seed: 'g5'}),
  Object.freeze({x: 552, y: 835, h: 15, seed: 'g6'}),
  Object.freeze({x: 706, y: 832, h: 12, seed: 'g7'}),
  Object.freeze({x: 872, y: 836, h: 14, seed: 'g8'}),
  Object.freeze({x: 1050, y: 840, h: 11, seed: 'g9'}),
  Object.freeze({x: 1188, y: 840, h: 15, seed: 'g10'}),
  Object.freeze({x: 1324, y: 840, h: 10, seed: 'g11'}),
  Object.freeze({x: 1402, y: 840, h: 13, seed: 'g12'}),
  Object.freeze({x: 1462, y: 840, h: 9, seed: 'g13'}),
]);

export const LEAVES = Object.freeze([
  Object.freeze({x: 610, y: 470, r: 4.2, phase: 0.3, drift: 58, seed: 'lf1'}),
  Object.freeze({x: 760, y: 520, r: 3.4, phase: 1.7, drift: 72, seed: 'lf2'}),
  Object.freeze({x: 930, y: 440, r: 3.8, phase: 3.1, drift: 64, seed: 'lf3'}),
  Object.freeze({x: 1100, y: 500, r: 3.0, phase: 4.4, drift: 80, seed: 'lf4'}),
  Object.freeze({x: 840, y: 610, r: 3.6, phase: 5.2, drift: 54, seed: 'lf5'}),
]);

/** 固定构图常数。 */
export const COMPOSITION = Object.freeze({
  PEAK, SUMMIT, LEFT_FLANK, RIGHT_FLANK, RIDGE_L, RIDGE_C, RIDGE_R, RIDGE_R2,
  FACE_LEFT_OUT, FACE_LEFT_IN, FACE_CENTER, FACE_RIGHT_IN, FACE_RIGHT_OUT,
  LEDGES, BOULDERS, BASE, BACK_PEAKS, SHOULDER_L, SHOULDER_R, FAR_A, FAR_B, FAR_C, MID_RIDGE,
  TEMPLE, ZIGZAG, FAR_FIGURES, TRAVELER, MULE, PINES, SUMMIT_TREES,
  FALLS, MIST_BANDS, BIRDS, CREEK_POINTS, TUFTS, LEAVES,
});

export default COMPOSITION;
