// S05 · 山：远山、主峰、左右前山、路后缓坡。
//
// 北宋巨碑山水的读法：先"石分三面"，再"皴"。
// 主峰不是一个填满雨点的灰块，而是：
//   五道由峰顶向山脚发散的折线（石骨）→ 五个石面（受光/半受光/阴面/断崖）
//   → 短段横石台（把巨块切层）→ 阴面密雨点、断崖斧劈、土坡披麻
//   → 脊线浓墨 + 点苔 + 矾头 + 顶上小松。
// 横石台只做短段、错位，不做通栏黑带；石面用"面"的明暗，不靠竖线排成栅栏。
import {INK_FIVE, MINERAL, withAlpha, mixHex} from '../../kit/ink/palette.js';
import {rainDropCun, axeCutCun, hempCun} from '../../kit/ink/cun.js';
import {stroke, dot, contour} from '../../kit/ink/brush.js';
import {washPoly, gradientWash, softFill} from '../../kit/ink/wash.js';
import {hashUnit, fbm2} from '../../kit/ink/prng.js';
import {smoothPath, blobPoints, bboxOf, clamp, lerp, pointInPoly} from '../../kit/ink/geometry.js';
import {SILK, INK, MIN, SEED} from './palette.js';
import {
  PEAK, SUMMIT, LEFT_FLANK, RIGHT_FLANK, BASE, RIDGE_L, RIDGE_C, RIDGE_R, RIDGE_R2,
  FACE_LEFT_OUT, FACE_LEFT_IN, FACE_CENTER, FACE_RIGHT_IN, FACE_RIGHT_OUT,
  LEDGES, BOULDERS, BACK_PEAKS, SHOULDER_L, SHOULDER_R, FAR_A, FAR_B, FAR_C, MID_RIDGE,
  SUMMIT_TREES,
} from './composition.js';
import {
  TAU, clamp01, roughen, subline, ridgeLine, washFace, mossAlong, flick,
  brokenStroke, veil, peakWide, PEAK_WIDE, hashUnit as hu,
} from './inkx.js';
import {drawPineMini, drawGrass} from './trees.js';

const PAPER = SILK.bright;
const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;
const QING = MINERAL.huaqing;
const ZHE = MINERAL.zheshi;

const rev = (a) => a.slice().reverse();
const P = (arr) => arr.map(([x, y]) => ({x, y}));

/** 硬边填色。 */
function flatFill(g, pts, hex, alpha) {
  g.save();
  smoothPath(g, pts, true);
  g.fillStyle = withAlpha(hex, alpha);
  g.fill();
  g.restore();
}

function clipTo(g, pts) {
  g.save();
  smoothPath(g, pts, true);
  g.clip();
}

/** 在一条自上而下的折线上，按 y 取 x。 */
function xOnLineAtY(line, y) {
  let p = line[0];
  for (let k = 1; k < line.length; k++) {
    if (line[k].y >= y) {
      const a = line[k - 1];
      const b = line[k];
      const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
      return a.x + (b.x - a.x) * clamp(t, 0, 1);
    }
    p = line[k];
  }
  return p.x;
}

/** 在两条折线之间取一段"石面"，做局部明暗（不是又一条通栏带）。 */
function faceSegment(leftLine, rightLine, y0, y1, steps = 5) {
  const sample = (line) => {
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const y = y0 + (y1 - y0) * (i / steps);
      // 折线是自上而下的，按 y 线性插值
      let p = line[0];
      for (let k = 1; k < line.length; k++) {
        if (line[k].y >= y) {
          const a = line[k - 1];
          const b = line[k];
          const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
          p = {x: a.x + (b.x - a.x) * clamp(t, 0, 1), y};
          break;
        }
        p = line[k];
      }
      out.push(p);
    }
    return out;
  };
  return [...sample(leftLine), ...rev(sample(rightLine))];
}

// ---------------------------------------------------------------------------
// 天
// ---------------------------------------------------------------------------
export function paintSky(g) {
  gradientWash(g, {x: 0, y: 0, w: 1500, h: 620}, {
    stops: [
      {at: 0, color: QING, alpha: 0.06},
      {at: 0.45, color: QING, alpha: 0.028},
      {at: 1, color: SILK.bright, alpha: 0},
    ],
  });
  veil(g, 300, 130, 420, 230, 0.28, PAPER);
  veil(g, 610, 90, 300, 220, 0.22, PAPER);
  veil(g, 1180, 200, 330, 260, 0.16, '#E8DFC6');
  veil(g, 760, 760, 520, 140, 0.09, '#DCD2B4');
  // 一轮淡赭的冬日在主峰右后方：宋画的天空不是空的。
  g.save();
  const sun = g.createRadialGradient(1190, 196, 8, 1190, 196, 118);
  sun.addColorStop(0, withAlpha('#D9B77A', 0.20));
  sun.addColorStop(0.55, withAlpha('#D9B77A', 0.10));
  sun.addColorStop(1, withAlpha('#D9B77A', 0));
  g.fillStyle = sun;
  g.beginPath();
  g.arc(1190, 196, 118, 0, TAU);
  g.fill();
  g.restore();
  // 天上两条极淡的云脚
  veil(g, 1060, 118, 260, 20, 0.14, PAPER);
  veil(g, 1240, 330, 220, 16, 0.10, PAPER);
}

// ---------------------------------------------------------------------------
// 远山
// ---------------------------------------------------------------------------
function paintFarRange(g, poly, {alpha, ridgeAlpha, seed, treeAlpha = 0, color = INK_D}) {
  washPoly(g, poly, {
    color, alpha, seed, mottleCount: 9, tide: 0, granulation: 0.14, direction: 1,
    airFade: 0.24, airColor: PAPER, airFrom: 0.35,
  });
  const ridge = poly.slice(0, Math.max(2, poly.length - 2));
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const p = ridge[Math.min(ridge.length - 1, Math.round(t * (ridge.length - 1)))];
    veil(g, p.x + (hashUnit(seed, i, 1) - 0.5) * 40, p.y + 28 + hashUnit(seed, i, 2) * 18,
      80 + hashUnit(seed, i, 3) * 60, 24 + hashUnit(seed, i, 4) * 12, alpha * 1.3, PAPER);
  }
  brokenStroke(g, ridge, {
    w: 2.0, color: INK_Z, alpha: ridgeAlpha, seed: seed + ':r',
    runs: 7, skip: 0.28, dry: 0.5, jitter: 0.32,
  });
  if (treeAlpha > 0) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const p = ridge[Math.min(ridge.length - 1, Math.round(t * (ridge.length - 1)))];
      const x = p.x + (hashUnit(seed, i, 11) - 0.5) * 22;
      const y = p.y - 1 - hashUnit(seed, i, 12) * 4;
      flick(g, {x, y: y + 5}, {x: x + (hashUnit(seed, i, 13) - 0.5) * 2, y: y - 4 - hashUnit(seed, i, 14) * 4}, {
        w: 1.3, color: INK_Z, alpha: treeAlpha, seed: seed + 't' + i, dry: 0.36,
      });
    }
  }
}

export function paintFarRanges(g) {
  paintFarRange(g, FAR_A, {alpha: 0.06, ridgeAlpha: 0.12, seed: SEED.farA, color: INK_D});
  paintFarRange(g, FAR_B, {alpha: 0.085, ridgeAlpha: 0.18, seed: SEED.farB, treeAlpha: 0.16, color: INK_Z});
  paintFarRange(g, FAR_C, {alpha: 0.065, ridgeAlpha: 0.15, seed: SEED.farC, treeAlpha: 0.11, color: INK_D});
}

// ---------------------------------------------------------------------------
// 主峰
// ---------------------------------------------------------------------------
const LEDGE_PINES = Object.freeze([
  Object.freeze({ledge: 0, i: 2, h: 15}), Object.freeze({ledge: 0, i: 4, h: 12}),
  Object.freeze({ledge: 1, i: 1, h: 13}), Object.freeze({ledge: 1, i: 3, h: 16}),
  Object.freeze({ledge: 2, i: 1, h: 16}), Object.freeze({ledge: 2, i: 4, h: 13}),
  Object.freeze({ledge: 3, i: 2, h: 14}), Object.freeze({ledge: 3, i: 4, h: 17}),
  Object.freeze({ledge: 4, i: 2, h: 17}), Object.freeze({ledge: 4, i: 4, h: 14}),
  Object.freeze({ledge: 5, i: 1, h: 15}), Object.freeze({ledge: 5, i: 3, h: 12}),
  Object.freeze({ledge: 6, i: 3, h: 18}), Object.freeze({ledge: 6, i: 5, h: 14}),
  Object.freeze({ledge: 7, i: 2, h: 15}), Object.freeze({ledge: 7, i: 4, h: 18}),
  Object.freeze({ledge: 8, i: 2, h: 20}), Object.freeze({ledge: 8, i: 4, h: 16}),
  Object.freeze({ledge: 9, i: 1, h: 16}), Object.freeze({ledge: 9, i: 3, h: 19}),
]);

/** 主峰两侧的后山：比远山实、比主峰虚，用一层淡墨 + 一道脊线撑住山脉。 */
export function paintBackPeaks(g) {
  for (const p of BACK_PEAKS) {
    const box = bboxOf(p.pts);
    flatFill(g, p.pts, mixHex(PAPER, INK_Z, 0.19), 1);
    washPoly(g, p.pts, {
      color: QING, alpha: 0.04, seed: SEED.farB + ':bpq' + p.id, mottleCount: 8, tide: 0,
    });
    washPoly(g, p.pts, {
      color: ZHE, alpha: 0.035, seed: SEED.farB + ':bpz' + p.id, mottleCount: 8, tide: 0.06,
      airFade: 0.12, airColor: PAPER, airFrom: 0.5,
    });
    clipTo(g, p.pts);
    // 背光的一侧
    const lit = p.id === 'bpL' ? 0.42 : 0.38;
    washFace(g, P([[box.x + box.w * lit, box.y], [box.x + box.w + 20, box.y],
      [box.x + box.w + 20, box.y + box.h + 20], [box.x + box.w * lit, box.y + box.h + 20]]), {
      color: INK_N, alpha: 0.10, seed: SEED.farB + ':bps' + p.id, mottleCount: 5, tide: 0.14,
    });
    rainDropCun(g, p.pts, {
      color: INK_N, alpha: 0.20, scale: 11, seed: SEED.farB + ':bpc' + p.id,
      angle: 1.52, spread: 0.22, density: 0.32, cluster: 0.30, clusterCell: 54,
    });
    axeCutCun(g, p.pts, {
      color: INK_N, alpha: 0.14, scale: 22, length: 1.1, seed: SEED.farB + ':bpa' + p.id,
      angle: 1.2, spread: 0.16, density: 0.24, edge: 0.3, cluster: 0.36, clusterCell: 76,
    });
    // 内侧一道脊线：让后山不是一块平坡。
    const inner = p.pts.slice(2, 10).map((q, i) => ({
      x: q.x + (p.id === 'bpL' ? 26 : -26) + (i % 2) * 5,
      y: q.y + 26 + i * 5,
    }));
    stroke(g, inner, {
      width: [1.6, 2.4, 0.6], color: INK_N, alpha: 0.24,
      seed: SEED.farB + ':bpi' + p.id, taperIn: 0.1, taperOut: 0.6,
      dry: 0.48, jitter: 0.2, smooth: false,
    });
    g.restore();
    brokenStroke(g, p.pts.slice(0, 10), {
      w: 3.2, color: INK_N, alpha: 0.46, seed: SEED.farB + ':bpr' + p.id,
      runs: 8, skip: 0.16, dry: 0.4, jitter: 0.22,
    });
    // 山脊小树
    for (let i = 0; i < 10; i++) {
      const q = p.pts[1 + i];
      if (q) drawPineMini(g, {x: q.x + 3, y: q.y + 2, h: 12 + (i % 4) * 4, seed: SEED.farB + ':bpt' + p.id + i}, {alpha: 0.42, color: INK_N});
    }
    mossAlong(g, p.pts.slice(0, 10), {
      count: 9, r: 2.0, color: INK_N, alpha: 0.36,
      seed: SEED.farB + ':bpm' + p.id, spread: 2.4, side: 1,
    });
  }
}

/** 侧壁石檐：底边贴壁、尖端外探；只勾外沿，所以它和山体是一块。 */
function paintSpur(g, spec) {
  const pts = spec.pts;
  const right = spec.side > 0;
  const tone = right ? INK_J : PAPER;
  const baseAlpha = right ? 0.34 : 0.42;
  flatFill(g, pts, tone, baseAlpha);
  clipTo(g, pts);
  washFace(g, pts, {
    color: right ? INK_J : INK_D, alpha: right ? 0.16 : 0.06,
    seed: SEED.peak + ':spw' + spec.id, mottleCount: 4, tide: 0.2, direction: right ? 1 : -1,
  });
  rainDropCun(g, pts, {
    color: INK_J, alpha: right ? 0.40 : 0.12, scale: 8, seed: SEED.peakCun + ':sp' + spec.id,
    angle: 1.55, spread: 0.18, density: right ? 0.36 : 0.16, cluster: 0.24, clusterCell: 24,
  });
  axeCutCun(g, pts, {
    color: INK_J, alpha: right ? 0.34 : 0.14, scale: 16, length: 0.9, seed: SEED.peakCun + ':spaxe' + spec.id,
    angle: 1.16, spread: 0.1, density: 0.4, edge: 0.4, cluster: 0.2, clusterCell: 26,
  });
  g.restore();
  // 只勾外沿：从底边前端到尖端，再到后端。
  stroke(g, [pts[0], pts[1]], {
    width: [1.8, 2.6, 0.8], color: INK_J, alpha: 0.72,
    seed: SEED.peak + ':spo1' + spec.id, taperIn: 0.05, taperOut: 0.4, dry: 0.28, jitter: 0.16, smooth: true,
  });
  stroke(g, [pts[1], pts[2]], {
    width: [0.8, 2.2, 1.6], color: INK_J, alpha: 0.64,
    seed: SEED.peak + ':spo2' + spec.id, taperIn: 0.3, taperOut: 0.1, dry: 0.3, jitter: 0.16, smooth: true,
  });
  // 上缘一道纸白：石檐的受光面。
  stroke(g, [
    {x: pts[0].x, y: pts[0].y - 2},
    {x: pts[1].x, y: pts[1].y - 3},
  ], {
    width: [1.6, 0.5], color: PAPER, alpha: 0.28,
    seed: SEED.peak + ':sphi' + spec.id, taperIn: 0.1, taperOut: 0.6, dry: 0.3,
  });
  // 檐下的影
  stroke(g, [
    {x: pts[1].x, y: pts[1].y + 2},
    {x: pts[2].x, y: pts[2].y + 5},
  ], {
    width: [2.2, 0.8], color: INK_J, alpha: 0.30,
    seed: SEED.peak + ':spsh' + spec.id, taperIn: 0.1, taperOut: 0.5, dry: 0.4,
  });
  mossAlong(g, [pts[1], pts[0]], {
    count: 2, r: 1.6, color: INK_J, alpha: 0.55,
    seed: SEED.peakMoss + ':sp' + spec.id, spread: 1.6, side: 1,
  });
}

/** 探出轮廓的石嘴：先压暗、再勾棱、再点苔。它让左右壁不再是两条直线。 */
function paintCrag(g, spec) {
  const pts = spec.pts;
  flatFill(g, pts, INK_Z, 0.32);
  washPoly(g, pts, {
    color: ZHE, alpha: 0.05, seed: SEED.peak + ':cragw' + spec.id, mottleCount: 4, tide: 0,
  });
  clipTo(g, pts);
  washFace(g, pts, {
    color: spec.side > 0 ? INK_J : INK_N, alpha: 0.16,
    seed: SEED.peak + ':crags' + spec.id, mottleCount: 6, tide: 0.2, direction: spec.side,
  });
  rainDropCun(g, pts, {
    color: INK_J, alpha: 0.34, scale: 9, seed: SEED.peakCun + ':crag' + spec.id,
    angle: 1.55, spread: 0.18, density: 0.28, cluster: 0.3, clusterCell: 40,
  });
  axeCutCun(g, pts, {
    color: INK_J, alpha: 0.30, scale: 18, length: 1.0, seed: SEED.peakCun + ':cragaxe' + spec.id,
    angle: 1.2, spread: 0.12, density: 0.34, edge: 0.4, cluster: 0.26, clusterCell: 42,
  });
  g.restore();
  brokenStroke(g, roughen([...pts, pts[0]], 1.0, SEED.peak + ':crago' + spec.id), {
    w: 3.4, color: INK_J, alpha: 0.82, seed: SEED.peak + ':crago2' + spec.id,
    runs: 6, skip: 0.02, dry: 0.24, jitter: 0.12,
  });
  stroke(g, pts.slice(0, Math.ceil(pts.length * 0.5)).map((p) => ({x: p.x - 2, y: p.y - 3})), {
    width: [1.2, 1.8, 0.5], color: PAPER, alpha: 0.26,
    seed: SEED.peak + ':craghi' + spec.id, taperIn: 0.1, taperOut: 0.5, dry: 0.3, smooth: true,
  });
  mossAlong(g, pts.slice(0, Math.ceil(pts.length * 0.6)), {
    count: 5, r: 1.8, color: INK_J, alpha: 0.6,
    seed: SEED.peakMoss + ':crag' + spec.id, spread: 2.2, side: 1,
  });
}

/** 峰顶石角：双峰之间的两只角，矾头坐在它们脚下。 */
function paintHorn(g, spec) {
  const pts = spec.pts;
  flatFill(g, pts, INK_Z, 0.40);
  clipTo(g, pts);
  washFace(g, pts, {
    color: INK_J, alpha: 0.18, seed: SEED.peak + ':horn' + spec.id,
    mottleCount: 5, tide: 0.2, direction: 1,
  });
  rainDropCun(g, pts, {
    color: INK_J, alpha: 0.40, scale: 8.5, seed: SEED.peakCun + ':horn' + spec.id,
    angle: 1.55, spread: 0.15, density: 0.34, cluster: 0.24, clusterCell: 34,
  });
  axeCutCun(g, pts, {
    color: INK_N, alpha: 0.26, scale: 15, length: 0.9, seed: SEED.peakCun + ':hornaxe' + spec.id,
    angle: 1.16, spread: 0.1, density: 0.3, edge: 0.4, cluster: 0.24, clusterCell: 38,
  });
  g.restore();
  brokenStroke(g, roughen([...pts, pts[0]], 0.9, SEED.peak + ':horno' + spec.id), {
    w: 4.0, color: INK_J, alpha: 0.9, seed: SEED.peak + ':horno2' + spec.id,
    runs: 5, skip: 0.01, dry: 0.16, jitter: 0.08,
  });
  stroke(g, pts.slice(0, 4).map((p) => ({x: p.x - 2, y: p.y})), {
    width: [1.4, 2.0, 0.5], color: PAPER, alpha: 0.32,
    seed: SEED.peak + ':hornhi' + spec.id, taperIn: 0.1, taperOut: 0.5, dry: 0.28, smooth: true,
  });
  mossAlong(g, pts.slice(0, 5), {
    count: 4, r: 1.8, color: INK_J, alpha: 0.66,
    seed: SEED.peakMoss + ':horn' + spec.id, spread: 2.0, side: 1,
  });
  drawPineMini(g, {x: pts[3].x, y: pts[3].y + 2, h: 14, seed: spec.id + 'pine'}, {alpha: 0.68, color: INK_N});
}

const ROCK_PLATES = Object.freeze([
  // 左面：五块由下往上叠的石板，受光面亮、底边压暗。
  Object.freeze({tone: 'light', seed: 'pl1',
    pts: [[500, 700], [570, 680], [650, 710], [655, 790], [560, 810], [500, 780]],
    edge: [[500, 780], [560, 810], [655, 790]], hi: [[500, 700], [570, 680], [650, 710]]}),
  Object.freeze({tone: 'light', seed: 'pl2',
    pts: [[510, 570], [580, 545], [655, 575], [660, 650], [570, 675], [510, 645]],
    edge: [[510, 645], [570, 675], [660, 650]], hi: [[510, 570], [580, 545], [655, 575]]}),
  Object.freeze({tone: 'light', seed: 'pl3',
    pts: [[520, 440], [590, 415], [665, 445], [670, 520], [580, 545], [520, 515]],
    edge: [[520, 515], [580, 545], [670, 520]], hi: [[520, 440], [590, 415], [665, 445]]}),
  Object.freeze({tone: 'light', seed: 'pl4',
    pts: [[535, 310], [605, 285], [680, 315], [685, 390], [595, 415], [535, 385]],
    edge: [[535, 385], [595, 415], [685, 390]], hi: [[535, 310], [605, 285], [680, 315]]}),
  Object.freeze({tone: 'light', seed: 'pl5',
    pts: [[555, 190], [620, 170], [695, 200], [700, 270], [610, 295], [555, 265]],
    edge: [[555, 265], [610, 295], [700, 270]], hi: [[555, 190], [620, 170], [695, 200]]}),
  // 右面：四块高而窄的断崖，暗面里留纸白顶棱。
  Object.freeze({tone: 'dark', seed: 'pr1',
    pts: [[890, 560], [955, 535], [1025, 565], [1035, 640], [955, 665], [890, 635]],
    edge: [[890, 635], [955, 665], [1035, 640]], hi: [[890, 560], [955, 535], [1025, 565]]}),
  Object.freeze({tone: 'dark', seed: 'pr2',
    pts: [[885, 430], [955, 405], [1025, 435], [1035, 510], [955, 535], [885, 505]],
    edge: [[885, 505], [955, 535], [1035, 510]], hi: [[885, 430], [955, 405], [1025, 435]]}),
  Object.freeze({tone: 'dark', seed: 'pr3',
    pts: [[880, 300], [950, 275], [1020, 305], [1030, 380], [950, 405], [880, 375]],
    edge: [[880, 375], [950, 405], [1030, 380]], hi: [[880, 300], [950, 275], [1020, 305]]}),
  Object.freeze({tone: 'dark', seed: 'pr4',
    pts: [[895, 690], [965, 665], [1040, 695], [1050, 770], [965, 795], [895, 765]],
    edge: [[895, 765], [965, 795], [1050, 770]], hi: [[895, 690], [965, 665], [1040, 695]]}),
]);

export function paintPeak(g) {
  g.save();
  peakWide(g);

  // 0. 石身：先立一块不透明的中调石体。宋人不是不画墨，是把墨放在结构上；
  //    但也不能把山画成一张半透明玻璃纸。
  flatFill(g, PEAK, mixHex(PAPER, INK_Z, 0.18), 1);
  washPoly(g, PEAK, {
    color: ZHE, alpha: 0.035, seed: SEED.peak + ':warm0', mottleCount: 10, tide: 0,
    airFade: 0.12, airColor: PAPER, airFrom: 0.5,
  });

  clipTo(g, PEAK);

  // 1. 石分五面：受光面只比纸暗一点，阴面压到中墨；两端不要一个近白、一个近黑。
  flatFill(g, FACE_LEFT_OUT, PAPER, 0.45);
  flatFill(g, FACE_LEFT_IN, PAPER, 0.18);
  flatFill(g, FACE_CENTER, INK_N, 0.10);
  flatFill(g, FACE_RIGHT_IN, INK_Z, 0.25);
  flatFill(g, FACE_RIGHT_OUT, INK_J, 0.34);

  // 1.1 大块软晕：跨过折线，让石面不是五块硬贴片。
  softFill(g, P([[388, 240], [520, 190], [640, 220], [700, 340], [660, 500],
    [570, 660], [470, 780], [400, 700], [380, 480]]), {
    color: PAPER, alpha: 0.02, seed: SEED.peak + ':softL', tide: 0.16,
  });
  softFill(g, P([[820, 150], [960, 170], [1080, 300], [1120, 500], [1060, 700],
    [940, 810], [840, 770], [790, 560], [780, 340]]), {
    color: INK_J, alpha: 0.10, seed: SEED.peak + ':softR', tide: 0.14,
  });
  softFill(g, P([[600, 520], [720, 470], [840, 500], [940, 580], [980, 700],
    [900, 800], [760, 820], [620, 780], [560, 660]]), {
    color: PAPER, alpha: 0.03, seed: SEED.peak + ':softM', tide: 0.18,
  });

  // 1.2 每个石面的水线、赭石与花青：设色极淡，只分冷暖。
  washFace(g, FACE_LEFT_OUT, {color: INK_D, alpha: 0.015, seed: SEED.peak + ':f0', mottleCount: 3, tide: 0.08});
  washFace(g, FACE_LEFT_IN, {color: INK_D, alpha: 0.03, seed: SEED.peak + ':f1', mottleCount: 4, tide: 0.1});
  washFace(g, FACE_CENTER, {color: INK_Z, alpha: 0.05, seed: SEED.peak + ':f2', mottleCount: 5, tide: 0.12});
  washFace(g, FACE_RIGHT_IN, {color: INK_Z, alpha: 0.08, seed: SEED.peak + ':f3', mottleCount: 6, tide: 0.14});
  washFace(g, FACE_RIGHT_OUT, {color: INK_J, alpha: 0.10, seed: SEED.peak + ':f4', mottleCount: 6, tide: 0.14});
  softFill(g, FACE_LEFT_OUT, {color: ZHE, alpha: 0.02, seed: SEED.peak + ':z0', tide: 0.1});
  softFill(g, FACE_LEFT_IN, {color: ZHE, alpha: 0.015, seed: SEED.peak + ':z1', tide: 0.1});
  softFill(g, FACE_RIGHT_OUT, {color: QING, alpha: 0.05, seed: SEED.peak + ':q0', tide: 0.1});
  softFill(g, FACE_RIGHT_IN, {color: QING, alpha: 0.03, seed: SEED.peak + ':q1', tide: 0.1});

  // 1.3 折面：沿着内部折线再压几块不规则的深浅，山才有"转身"。
  softFill(g, P([[700, 170], [760, 150], [790, 300], [770, 520], [740, 720], [700, 800], [690, 520]]), {
    color: INK_N, alpha: 0.05, seed: SEED.peak + ':foldC', tide: 0.12,
  });
  softFill(g, P([[860, 160], [940, 200], [980, 380], [960, 580], [920, 760], [870, 800], [840, 560]]), {
    color: INK_J, alpha: 0.07, seed: SEED.peak + ':foldR', tide: 0.12,
  });
  softFill(g, P([[430, 520], [520, 470], [610, 520], [650, 650], [590, 780], [470, 810], [420, 700]]), {
    color: INK_N, alpha: 0.045, seed: SEED.peak + ':foldL', tide: 0.12,
  });

  // 1.4 石层：把每个石面横切成四到五层，层间用极淡的明暗和一道暗边分开。
  //     不是通栏横带：每层的 y 都错开，遇到折线就断。
  const strataFaces = [
    {left: LEFT_FLANK, right: RIDGE_L, ys: [200, 330, 470, 610, 740, 820], tag: ':stL'},
    {left: RIDGE_L, right: RIDGE_C, ys: [180, 300, 430, 560, 690, 820], tag: ':stLI'},
    {left: RIDGE_C, right: RIDGE_R, ys: [160, 280, 410, 540, 680, 820], tag: ':stC'},
    {left: RIDGE_R, right: RIDGE_R2, ys: [220, 360, 500, 640, 760, 818], tag: ':stRI'},
    {left: RIDGE_R2, right: RIGHT_FLANK, ys: [260, 400, 540, 680, 780, 818], tag: ':stRO'},
  ];
  for (const f of strataFaces) {
    for (let k = 0; k < f.ys.length - 1; k++) {
      const y0 = f.ys[k];
      const y1 = f.ys[k + 1];
      if (y1 - y0 < 40) continue;
      const poly = faceSegment(f.left, f.right, y0, y1, 6);
      const dark = k % 2 === 0;
      softFill(g, poly, {
        color: dark ? INK_N : PAPER,
        alpha: dark ? 0.07 : 0.05,
        seed: SEED.peak + f.tag + k, tide: 0.10,
      });
      // 层底：一道断开的暗边，让层理有厚度。
      const bottom = [];
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        const x = lerp(xOnLineAtY(f.left, y1), xOnLineAtY(f.right, y1), u);
        bottom.push({x, y: y1 + 1});
      }
      stroke(g, bottom, {
        width: [3.6, 5.2, 1.2], color: INK_J, alpha: 0.64,
        seed: SEED.peak + f.tag + 'b' + k, taperIn: 0.08, taperOut: 0.45,
        dry: 0.46, jitter: 0.2, smooth: false,
      });
      // 层顶：一道纸白，像受光的石棱。
      const top = bottom.map((p) => ({x: p.x, y: p.y - 3}));
      stroke(g, top, {
        width: [1.8, 2.8, 0.6], color: PAPER, alpha: 0.40,
        seed: SEED.peak + f.tag + 't' + k, taperIn: 0.1, taperOut: 0.6,
        dry: 0.35, smooth: false,
      });
    }
  }

  // 1.5 斜向大气：左上受光、右下入阴；不是一条均匀竖向渐变。
  g.save();
  smoothPath(g, PEAK, true);
  const massGrad = g.createLinearGradient(460, 120, 1060, 820);
  massGrad.addColorStop(0, withAlpha(PAPER, 0.08));
  massGrad.addColorStop(0.48, withAlpha(INK_Z, 0.02));
  massGrad.addColorStop(0.78, withAlpha(INK_J, 0.06));
  massGrad.addColorStop(1, withAlpha(INK_J, 0.08));
  g.fillStyle = massGrad;
  g.fill();
  g.restore();

  // 1.6 大石板块：给山头几块真正有厚度的岩板，远看才有"石分三面"。
  for (const plate of ROCK_PLATES) {
    const poly = P(plate.pts);
    const light = plate.tone === 'light';
    softFill(g, poly, {
      color: light ? PAPER : INK_N,
      alpha: light ? 0.13 : 0.10,
      seed: SEED.peak + ':plate' + plate.seed, tide: 0.16,
    });
    stroke(g, P(plate.edge), {
      width: [3.8, 5.2, 1.2], color: INK_J, alpha: light ? 0.66 : 0.48,
      seed: SEED.peak + ':plateE' + plate.seed, taperIn: 0.06, taperOut: 0.5,
      dry: 0.4, jitter: 0.2, smooth: false,
    });
    stroke(g, P(plate.hi), {
      width: [1.8, 2.8, 0.5], color: PAPER, alpha: light ? 0.42 : 0.34,
      seed: SEED.peak + ':plateH' + plate.seed, taperIn: 0.1, taperOut: 0.6,
      dry: 0.35, smooth: false,
    });
    // 板内三道短皴，避免石板是一块纯色。
    for (let k = 0; k < 3; k++) {
      const p = poly[(k * 2 + 1) % poly.length];
      stroke(g, [
        {x: p.x + 4, y: p.y + 8},
        {x: p.x + 10 + k * 3, y: p.y + 30 + k * 12},
      ], {
        width: [1.4, 0.4], color: light ? INK_D : INK_J, alpha: light ? 0.18 : 0.26,
        seed: SEED.peak + ':plateC' + plate.seed + k, taperIn: 0.1, taperOut: 0.7,
        dry: 0.4, smooth: false,
      });
    }
  }

  // 1.7 低频水痕：用 fbm 铺一层大块斑，破掉平涂的塑料感。
  const mbox = bboxOf(PEAK);
  for (let i = 0; i < 190; i++) {
    const x = mbox.x + mbox.w * hashUnit(SEED.peak, i, 301);
    const y = mbox.y + mbox.h * hashUnit(SEED.peak, i, 302);
    if (!pointInPoly(PEAK, x, y)) continue;
    const n = fbm2(SEED.peak + ':mottle', x / 140, y / 140, 3, 0.56, 2.05);
    const light = n > 0.5;
    const r = 22 + Math.abs(n - 0.5) * 120;
    veil(g, x, y, r, r * 0.68, 0.025 + Math.abs(n - 0.5) * 0.16, light ? PAPER : INK_N);
  }

  // 2. 皴：阴面密、阳面疏。短笔、小笔，不是一条条长雨帘。
  rainDropCun(g, FACE_RIGHT_OUT, {
    color: INK_J, alpha: 0.40, scale: 10, seed: SEED.peakCun + ':ro1',
    angle: 1.48, spread: 0.28, density: 0.62, cluster: 0.08, clusterCell: 30, wet: 0.14,
  });
  rainDropCun(g, FACE_RIGHT_OUT, {
    color: INK_N, alpha: 0.24, scale: 16, seed: SEED.peakCun + ':ro2',
    angle: 1.55, spread: 0.24, density: 0.46, cluster: 0.16, clusterCell: 48, wet: 0.12,
  });
  axeCutCun(g, FACE_RIGHT_OUT, {
    color: INK_J, alpha: 0.34, scale: 24, length: 1.3, seed: SEED.peakCun + ':axe1',
    angle: 1.18, spread: 0.14, density: 0.52, edge: 0.38, cluster: 0.18, clusterCell: 44,
  });
  rainDropCun(g, FACE_RIGHT_IN, {
    color: INK_N, alpha: 0.32, scale: 9.5, seed: SEED.peakCun + ':ri1',
    angle: 1.5, spread: 0.26, density: 0.52, cluster: 0.12, clusterCell: 34, wet: 0.14,
  });
  axeCutCun(g, FACE_RIGHT_IN, {
    color: INK_N, alpha: 0.22, scale: 15, length: 1.2, seed: SEED.peakCun + ':axe2',
    angle: 1.16, spread: 0.14, density: 0.42, edge: 0.3, cluster: 0.2, clusterCell: 48,
  });
  rainDropCun(g, FACE_CENTER, {
    color: INK_N, alpha: 0.24, scale: 10, seed: SEED.peakCun + ':ce',
    angle: 1.5, spread: 0.26, density: 0.32, cluster: 0.22, clusterCell: 50, wet: 0.16,
  });
  hempCun(g, FACE_LEFT_IN, {
    color: INK_D, alpha: 0.22, scale: 20, angle: 1.44, density: 0.34,
    length: 2.0, sway: 0.46, seed: SEED.peakCun + ':hemp1',
  });
  hempCun(g, FACE_LEFT_OUT, {
    color: INK_D, alpha: 0.08, scale: 15, angle: 1.42, density: 0.14,
    length: 1.7, sway: 0.4, seed: SEED.peakCun + ':hemp2',
  });
  rainDropCun(g, FACE_LEFT_OUT, {
    color: INK_D, alpha: 0.14, scale: 10, seed: SEED.peakCun + ':lo',
    angle: 1.48, spread: 0.28, density: 0.16, cluster: 0.30, clusterCell: 60, wet: 0.2,
  });

  // 2.1 亮笔：在阴面擦出受光的石棱，黑里要透气。
  for (let i = 0; i < 8; i++) {
    const x0 = 860 + hashUnit(SEED.peak, i, 101) * 110;
    const y0 = 210 + i * 58;
    const x1 = x0 + 20 + hashUnit(SEED.peak, i, 102) * 26;
    const y1 = y0 + 60 + hashUnit(SEED.peak, i, 103) * 70;
    stroke(g, [
      {x: x0, y: y0},
      {x: (x0 + x1) * 0.5 - 5, y: (y0 + y1) * 0.5},
      {x: x1, y: y1},
    ], {
      width: [1.4, 3.0, 0.6], color: PAPER, alpha: 0.08 + hashUnit(SEED.peak, i, 104) * 0.07,
      seed: SEED.peak + ':dryhi' + i, taperIn: 0.05, taperOut: 0.6,
      dry: 0.62, jitter: 0.24, smooth: false,
    });
  }

  // 2.2 大笔触：在石面上留下看得见的笔痕，不是只有细点。
  //     竖笔、斜笔、干笔；位置由固定种子在峰体内取样。
  const peakBox = bboxOf(PEAK);
  let markCount = 0;
  for (let i = 0; i < 120 && markCount < 64; i++) {
    const x = peakBox.x + peakBox.w * hashUnit(SEED.peak, i, 201);
    const y = peakBox.y + peakBox.h * hashUnit(SEED.peak, i, 202);
    if (!pointInPoly(PEAK, x, y)) continue;
    const u = hashUnit(SEED.peak, i, 203);
    const vertical = u < 0.68;
    const ang = vertical ? 1.42 + hashUnit(SEED.peak, i, 204) * 0.26 : 0.75 + hashUnit(SEED.peak, i, 205) * 0.7;
    const len = 22 + hashUnit(SEED.peak, i, 206) * 64;
    const w = 2.2 + hashUnit(SEED.peak, i, 207) * 3.6;
    const light = hashUnit(SEED.peak, i, 208) < 0.30;
    stroke(g, [
      {x, y},
      {x: x + Math.cos(ang) * len * 0.45 + (hashUnit(SEED.peak, i, 209) - 0.5) * 8, y: y + Math.sin(ang) * len * 0.5},
      {x: x + Math.cos(ang) * len, y: y + Math.sin(ang) * len},
    ], {
      width: [w, w * 1.15, 0.5],
      color: light ? PAPER : (u < 0.4 ? INK_J : INK_N),
      alpha: light ? 0.10 + hashUnit(SEED.peak, i, 210) * 0.08 : 0.12 + hashUnit(SEED.peak, i, 210) * 0.14,
      seed: SEED.peak + ':mark' + i,
      taperIn: 0.05, taperOut: 0.7, dry: 0.46, jitter: 0.22, smooth: false,
    });
    markCount++;
  }

  // 3. 石骨：四道主折线，先压暗，再在受光侧留一道纸白。线要毛，不能像玻璃缝。
  const folds = [
    {line: RIDGE_L, w: 4.6, a: 0.56, seed: ':fL'},
    {line: RIDGE_C, w: 5.0, a: 0.58, seed: ':fC'},
    {line: RIDGE_R, w: 4.8, a: 0.56, seed: ':fR'},
    {line: RIDGE_R2, w: 4.2, a: 0.52, seed: ':fR2'},
  ];
  for (let i = 0; i < folds.length; i++) {
    const f = folds[i];
    const path = f.line.map((p) => ({x: p.x + (hashUnit(SEED.peak, i, 51) - 0.5) * 4, y: p.y}));
    stroke(g, path, {
      width: [f.w * 0.7, f.w, f.w * 0.35], color: INK_J, alpha: f.a,
      seed: SEED.peak + f.seed, taperIn: 0.04, taperOut: 0.5, dry: 0.42, jitter: 0.18,
      wobble: 1.8, smooth: false,
    });
    stroke(g, path.map((p) => ({x: p.x - 4.0, y: p.y})), {
      width: [2.8, 4.0, 0.8], color: PAPER, alpha: 0.36, seed: SEED.peak + f.seed + ':hi',
      taperIn: 0.1, taperOut: 0.6, dry: 0.4, smooth: false,
    });
  }

  // 3.1 次级折：短折，断在石台处。
  for (let i = 0; i < 6; i++) {
    const y0 = 240 + hashUnit(SEED.peak, i, 61) * 200;
    const y1 = y0 + 100 + hashUnit(SEED.peak, i, 62) * 130;
    const x0 = 620 + hashUnit(SEED.peak, i, 63) * 300;
    const x1 = x0 + 24 + hashUnit(SEED.peak, i, 64) * 60;
    stroke(g, [
      {x: x0, y: y0},
      {x: x0 + (x1 - x0) * 0.35, y: y0 + (y1 - y0) * 0.45},
      {x: x1, y: y1},
    ], {
      width: [1.6, 2.4, 0.5], color: INK_N, alpha: 0.24,
      seed: SEED.peak + ':sub' + i, taperIn: 0.05, taperOut: 0.55, dry: 0.46,
      jitter: 0.24, smooth: false,
    });
  }

  // 4. 横石台：层理线。上缘纸白、下缘重墨，两端断开；不填整条横带。
  for (const L of LEDGES) {
    const pts = L.pts;
    stroke(g, pts, {
      width: [2.6, 3.8, 1.0], color: INK_J, alpha: 0.56,
      seed: SEED.peak + ':ledge' + L.id, taperIn: 0.08, taperOut: 0.45,
      dry: 0.4, jitter: 0.22, smooth: false,
    });
    stroke(g, pts.map((p) => ({x: p.x, y: p.y - 2.4})), {
      width: [1.0, 1.6, 0.4], color: PAPER, alpha: 0.24,
      seed: SEED.peak + ':ledgehi' + L.id, taperIn: 0.1, taperOut: 0.6,
      dry: 0.35, smooth: false,
    });
    // 层理下方的薄影，让石台有厚度，但不是一条黑杠。
    if (hashUnit(SEED.peak, L.id.length, L.id.charCodeAt(0)) > 0.35) {
      const under = pts.map((p) => ({x: p.x, y: p.y + 6}));
      stroke(g, under, {
        width: [2.6, 4.0, 0.8], color: INK_N, alpha: 0.24,
        seed: SEED.peak + ':ledgeu' + L.id, taperIn: 0.15, taperOut: 0.7,
        dry: 0.55, smooth: false,
      });
    }
    mossAlong(g, pts, {
      count: 2, r: 1.5, color: INK_J, alpha: 0.48,
      seed: SEED.peakMoss + L.id, spread: 1.8, side: 1,
    });
  }

  // 4.1 崖面投影：每个外凸的石阶下压一道影，让锯齿读成石檐，而不是剪纸边。
  for (const [flank, side, tag] of [[LEFT_FLANK, 1, ':shL'], [RIGHT_FLANK, -1, ':shR']]) {
    for (let i = 1; i < flank.length - 2; i++) {
      const p0 = flank[i];
      const p1 = flank[i + 1];
      const out = side > 0 ? p1.x < p0.x - 8 : p1.x > p0.x + 8;
      if (!out || p1.y <= p0.y) continue;
      const depth = 24 + Math.min(34, (p1.y - p0.y) * 0.45);
      washPoly(g, [
        {x: p0.x, y: p0.y + 2},
        {x: p1.x, y: p1.y + 2},
        {x: p1.x + side * depth * 1.5, y: p1.y + depth},
        {x: p0.x + side * depth * 0.9, y: p0.y + depth * 1.2},
      ], {
        color: INK_J, alpha: 0.24, seed: SEED.peak + tag + i, mottleCount: 3,
        tide: 0.04, airFade: 0.55, airColor: PAPER,
      });
      stroke(g, [p0, p1], {
        width: [1.8, 2.6, 0.6], color: PAPER, alpha: 0.24,
        seed: SEED.peak + tag + 'hi' + i, taperIn: 0.06, taperOut: 0.5,
        dry: 0.38, smooth: false,
      });
    }
  }

  // 4.2 竖向石柱：在外凸的转角下压一道窄影，把崖面分成柱状，不是一块布。
  for (const [flank, side, tag] of [[LEFT_FLANK, 1, ':colL'], [RIGHT_FLANK, -1, ':colR']]) {
    for (let i = 2; i < flank.length - 2; i += 2) {
      const p = flank[i];
      const len = 90 + hashUnit(SEED.peak, i, 121) * 90;
      const w = 12 + hashUnit(SEED.peak, i, 122) * 16;
      washPoly(g, [
        {x: p.x + side * 2, y: p.y + 4},
        {x: p.x + side * w, y: p.y + 16},
        {x: p.x + side * w * 0.55, y: p.y + len},
        {x: p.x + side * 2, y: p.y + len + 12},
      ], {
        color: INK_N, alpha: 0.07, seed: SEED.peak + tag + i, mottleCount: 2,
        tide: 0.02, airFade: 0.7, airColor: PAPER,
      });
    }
  }

  // 5. 焦墨裂隙：把墨"钉"进石头里，也把大面切开。
  const crevices = [
    {x: 724, y0: 330, y1: 560}, {x: 812, y0: 420, y1: 640},
    {x: 866, y0: 260, y1: 470}, {x: 952, y0: 520, y1: 720},
    {x: 1008, y0: 330, y1: 520}, {x: 660, y0: 520, y1: 700},
  ];
  for (let i = 0; i < crevices.length; i++) {
    const c = crevices[i];
    stroke(g, [
      {x: c.x, y: c.y0},
      {x: c.x + 4 + hashUnit(SEED.peak, i, 94) * 6, y: (c.y0 + c.y1) * 0.5},
      {x: c.x - 2, y: c.y1},
    ], {
      width: [3.0, 5.0, 0.8], color: INK_J, alpha: 0.48,
      seed: SEED.peak + ':crev' + i, taperIn: 0.04, taperOut: 0.65,
      dry: 0.44, jitter: 0.22, smooth: false,
    });
    stroke(g, [
      {x: c.x - 3, y: c.y0 + 6},
      {x: c.x + 1, y: (c.y0 + c.y1) * 0.5},
    ], {
      width: [1.0, 0.3], color: PAPER, alpha: 0.18,
      seed: SEED.peak + ':crevhi' + i, taperIn: 0.1, taperOut: 0.7,
    });
  }

  // 6. 山腰云气：把巨块横向断开，避免"一根柱子"。
  veil(g, 700, 560, 240, 26, 0.13, PAPER);
  veil(g, 850, 620, 260, 30, 0.15, PAPER);
  veil(g, 560, 700, 240, 32, 0.14, PAPER);
  // 山脚没入云：这是主峰"从云里长出来"的关键，不是贴在地上的三角形。
  veil(g, 620, 790, 320, 44, 0.24, PAPER);
  veil(g, 900, 800, 300, 40, 0.22, PAPER);
  veil(g, 760, 830, 400, 36, 0.20, PAPER);

  // 7. 台阶外角：点苔 + 小树。
  for (const [flank, seedName, side] of [[LEFT_FLANK, ':stepL', -1], [RIGHT_FLANK, ':stepR', 1]]) {
    for (let k = 3; k < flank.length - 2; k += 2) {
      const a = flank[k];
      const b = flank[k + 1];
      mossAlong(g, [a, b], {
        count: 1, r: 1.7, color: INK_J, alpha: 0.5,
        seed: SEED.peakMoss + seedName + k, spread: 1.6, side,
      });
      if (k % 4 === 1) {
        drawPineMini(g, {
          x: a.x + side * 5, y: a.y + 2,
          h: 14 + hashUnit(SEED.peak, k, 111) * 10,
          seed: SEED.peak + seedName + 'p' + k,
        }, {alpha: 0.56, color: INK_N});
      }
    }
  }

  g.restore(); // 解除裁形

  // 8. 轮廓：先一条宽而淡的墨晕定势，再压实线，最后断笔压毛边。
  stroke(g, SUMMIT, {
    width: [10, 13, 5], color: INK_N, alpha: 0.10, seed: SEED.peak + ':sumhalo',
    taperIn: 0.02, taperOut: 0.2, dry: 0.2, jitter: 0.2, smooth: false,
  });
  stroke(g, RIGHT_FLANK, {
    width: [12, 16, 6], color: INK_J, alpha: 0.10, seed: SEED.peak + ':rfhalo',
    taperIn: 0.02, taperOut: 0.2, dry: 0.2, jitter: 0.2, smooth: false,
  });
  stroke(g, LEFT_FLANK, {
    width: [9, 12, 4], color: INK_N, alpha: 0.09, seed: SEED.peak + ':lfhalo',
    taperIn: 0.02, taperOut: 0.2, dry: 0.2, jitter: 0.2, smooth: false,
  });
  const sumPath = SUMMIT.map((p) => ({x: p.x + (hashUnit(SEED.peak, 1, 2) - 0.5) * 2, y: p.y}));
  stroke(g, sumPath, {
    width: [6.4, 8.6, 3.0], color: INK_J, alpha: 0.98, seed: SEED.peak + ':sum',
    taperIn: 0.02, taperOut: 0.12, dry: 0.42, wet: 0.06, jitter: 0.2, smooth: false,
  });
  stroke(g, RIGHT_FLANK, {
    width: [7.0, 9.4, 3.2], color: INK_J, alpha: 1, seed: SEED.peak + ':rf',
    taperIn: 0.02, taperOut: 0.1, dry: 0.40, wet: 0.06, jitter: 0.2, smooth: false,
  });
  stroke(g, LEFT_FLANK, {
    width: [5.2, 7.2, 2.6], color: INK_N, alpha: 0.94, seed: SEED.peak + ':lf',
    taperIn: 0.02, taperOut: 0.14, dry: 0.44, wet: 0.06, jitter: 0.2, smooth: false,
  });
  // 断笔重勾，压出毛边与顿挫。
  for (let i = 0; i < 4; i++) {
    const seg = SUMMIT.slice(i * 5, i * 5 + 8);
    if (seg.length > 3) {
      stroke(g, seg, {
        width: [3.2, 4.6, 1.0], color: INK_J, alpha: 0.55,
        seed: SEED.peak + ':sumr' + i, taperIn: 0.05, taperOut: 0.5,
        dry: 0.25, jitter: 0.16, smooth: false,
      });
    }
  }
  for (let i = 0; i < 4; i++) {
    const seg = RIGHT_FLANK.slice(i * 5, i * 5 + 7);
    if (seg.length > 3) {
      stroke(g, seg, {
        width: [3.4, 5.0, 1.2], color: INK_J, alpha: 0.52,
        seed: SEED.peak + ':rfr' + i, taperIn: 0.05, taperOut: 0.5,
        dry: 0.28, jitter: 0.2, smooth: false,
      });
    }
  }
  stroke(g, SUMMIT.map((p) => ({x: p.x - 2.0, y: p.y - 3})), {
    width: [1.2, 1.8, 0.6], color: PAPER, alpha: 0.24, seed: SEED.peak + ':sumhi',
    taperIn: 0.1, taperOut: 0.5, dry: 0.35, smooth: false,
  });

  // 9. 峰顶矾头：有棱角的圆石，压住峰顶。先暗底，再勾棱，再点苔。
  for (let bi = 0; bi < BOULDERS.length; bi++) {
    const b = BOULDERS[bi];
    const poly = blobPoints({
      x: b.x, y: b.y, rx: b.rx * 1.05, ry: b.ry * 0.92, rot: b.rot,
      seed: SEED.peak + ':bl' + b.seed, points: 9, rough: 0.18,
    });
    washPoly(g, poly, {
      color: INK_Z, alpha: 0.30, seed: SEED.peak + ':bw' + b.seed, mottleCount: 3,
      tide: 0.06, airFade: 0.18, airColor: PAPER,
    });
    softFill(g, poly, {color: INK_N, alpha: 0.30, seed: SEED.peak + ':bf' + b.seed, tide: 0.18});
    // 受光只在左上一条窄边，不做整块高光。
    const hi = poly.filter((p, i) => i < Math.ceil(poly.length * 0.42)).map((p) => ({
      x: b.x + (p.x - b.x) * 0.84 - 2, y: b.y + (p.y - b.y) * 0.84 - 3,
    }));
    stroke(g, hi, {
      width: [2.0, 1.6, 0.5], color: PAPER, alpha: 0.22,
      seed: SEED.peak + ':bhi' + b.seed, taperIn: 0.1, taperOut: 0.5, dry: 0.3, smooth: false,
    });
    contour(g, poly, {
      width: 2.8, color: INK_J, alpha: 0.92, seed: SEED.peak + ':bo' + b.seed,
      taperIn: 0, taperOut: 0, dry: 0.28, jitter: 0.18, minScale: 0.75,
    });
    for (let k = 0; k < 2; k++) {
      const a = hashUnit(SEED.peak, bi, 81 + k) * Math.PI;
      const px = b.x + Math.cos(a) * b.rx * 0.3;
      const py = b.y + Math.sin(a) * b.ry * 0.3;
      stroke(g, [
        {x: px, y: py},
        {x: px + Math.cos(a + 0.5) * b.rx * 0.5, y: py + Math.sin(a + 0.5) * b.ry * 0.7},
      ], {
        width: [1.0, 0.3], color: INK_J, alpha: 0.30,
        seed: SEED.peak + ':bc' + b.seed + ':' + k, taperIn: 0.1, taperOut: 0.7,
      });
    }
    mossAlong(g, poly.slice(0, Math.ceil(poly.length * 0.5)), {
      count: 2, r: 1.5, color: INK_J, alpha: 0.58,
      seed: SEED.peakMoss + ':b' + b.seed, spread: 1.8, side: 1,
    });
  }

  // 10. 点苔：成组，不撒胡椒面。
  mossAlong(g, SUMMIT, {
    count: 16, r: 2.4, color: INK_J, alpha: 0.68,
    seed: SEED.peakMoss + ':s', spread: 3.0, side: 1,
  });
  mossAlong(g, RIDGE_C, {
    count: 9, r: 2.2, color: INK_J, alpha: 0.54,
    seed: SEED.peakMoss + ':c', spread: 3.2, side: 0,
  });
  mossAlong(g, RIDGE_L, {
    count: 7, r: 1.9, color: INK_N, alpha: 0.48,
    seed: SEED.peakMoss + ':l', spread: 2.8, side: 1,
  });
  mossAlong(g, RIDGE_R, {
    count: 8, r: 2.0, color: INK_J, alpha: 0.52,
    seed: SEED.peakMoss + ':r', spread: 2.8, side: -1,
  });

  // 11. 峰顶与石台的小松。
  for (const t of SUMMIT_TREES) {
    drawPineMini(g, {x: t.x, y: t.y + 2, h: t.h * 1.35, seed: t.seed}, {alpha: 0.68, color: INK_N});
  }
  for (const p of LEDGE_PINES) {
    const L = LEDGES[p.ledge];
    const base = L && L.pts ? (L.pts[p.i] ?? L.pts[2]) : null;
    if (base) drawPineMini(g, {x: base.x + 8, y: base.y + 2, h: p.h * 1.25, seed: L.id + 'p' + p.i}, {alpha: 0.52, color: INK_N});
  }

  // 12. 山脚没入云：一条真正的白云带，把主峰和前景分开；不是一层薄雾。
  for (let i = 0; i < 9; i++) {
    const x = 330 + i * 104 + (hashUnit(SEED.mist, i, 21) - 0.5) * 40;
    const y = 762 + (i % 2) * 18 + (hashUnit(SEED.mist, i, 22) - 0.5) * 12;
    veil(g, x, y, 190 + hashUnit(SEED.mist, i, 23) * 70, 38 + hashUnit(SEED.mist, i, 24) * 16,
      0.55 + hashUnit(SEED.mist, i, 25) * 0.16, PAPER);
  }
  for (let i = 0; i < 6; i++) {
    const x = 470 + i * 130;
    veil(g, x, 722 + (i % 2) * 12, 150, 26, 0.28, PAPER);
  }
  veil(g, 760, 822, 520, 46, 0.36, PAPER);
  g.restore();
}

// ---------------------------------------------------------------------------
// 左右前山
// ---------------------------------------------------------------------------
function paintShoulder(g, poly, {seed, side = 1}) {
  const box = bboxOf(poly);
  // 前山比主峰淡一阶：它是"托"主峰的，不是第二座主峰。
  flatFill(g, poly, mixHex(PAPER, INK_Z, 0.22), 1);
  washFace(g, poly, {color: INK_Z, alpha: 0.04, seed: seed + ':w', mottleCount: 8, tide: 0.18, direction: 1});
  washFace(g, poly, {color: QING, alpha: 0.025, seed: seed + ':q', mottleCount: 5, tide: 0});
  washFace(g, poly, {color: ZHE, alpha: 0.05, seed: seed + ':z', mottleCount: 6, tide: 0});
  clipTo(g, poly);
  // 只压底边一层薄影，不做半个方框的硬明暗。
  const shade = side > 0
    ? P([[box.x + box.w * 0.30, box.y + box.h * 0.55], [box.x + box.w + 20, box.y + box.h * 0.55],
      [box.x + box.w + 20, box.y + box.h + 20], [box.x + box.w * 0.30, box.y + box.h + 20]])
    : P([[box.x - 20, box.y + box.h * 0.55], [box.x + box.w * 0.70, box.y + box.h * 0.55],
      [box.x + box.w * 0.70, box.y + box.h + 20], [box.x - 20, box.y + box.h + 20]]);
  washFace(g, shade, {color: INK_N, alpha: 0.10, seed: seed + ':sh', mottleCount: 5, tide: 0.16});
  axeCutCun(g, poly, {
    color: INK_N, alpha: 0.22, scale: 22, length: 1.2, seed: seed + ':axe',
    angle: 1.15, spread: 0.18, density: 0.24, edge: 0.4, cluster: 0.34, clusterCell: 72,
  });
  hempCun(g, poly, {
    color: INK_D, alpha: 0.16, scale: 19, angle: 1.44, density: 0.26,
    length: 1.7, sway: 0.4, seed: seed + ':hemp',
  });
  rainDropCun(g, poly, {
    color: INK_N, alpha: 0.18, scale: 9.5, seed: seed + ':rd',
    angle: 1.5, spread: 0.28, density: 0.26, cluster: 0.34, clusterCell: 58,
  });
  // 前山岩层：短折、错位，断在坡面。
  for (let i = 0; i < 3; i++) {
    const y = box.y + box.h * (0.45 + i * 0.14);
    const x0 = box.x + box.w * (0.16 + i * 0.07);
    const x1 = box.x + box.w * (0.62 - i * 0.04);
    stroke(g, [{x: x0, y}, {x: (x0 + x1) * 0.5, y: y + 4}, {x: x1, y: y + 1}], {
      width: [1.8, 2.6, 0.4], color: INK_J, alpha: 0.26, seed: seed + ':strata' + i,
      taperIn: 0.08, taperOut: 0.5, dry: 0.46, jitter: 0.22, smooth: false,
    });
  }
  // 坡面上的几块卧石：不规则，不是三角形石檐。
  for (let i = 0; i < 4; i++) {
    const x = box.x + box.w * (0.18 + i * 0.18);
    const y = box.y + box.h * (0.50 + (i % 2) * 0.12);
    const poly2 = blobPoints({x, y, rx: 12 + i * 3, ry: 7 + i, seed: seed + ':rock' + i, points: 9, rough: 0.24});
    softFill(g, poly2, {color: INK_Z, alpha: 0.16, seed: seed + ':rf' + i, tide: 0.2});
    contour(g, poly2, {width: 1.6, color: INK_N, alpha: 0.40, seed: seed + ':ro' + i, dry: 0.4, jitter: 0.24});
    stroke(g, [poly2[0], poly2[Math.floor(poly2.length * 0.4)]], {
      width: [0.9, 0.3], color: PAPER, alpha: 0.22, seed: seed + ':rh' + i,
      taperIn: 0.1, taperOut: 0.7,
    });
  }
  // 坡脚压一层很淡的暗，把山脊托起来。
  g.restore();
  // 轮廓：断续毛边。
  stroke(g, poly, {
    width: [2.8, 4.0, 1.1], color: INK_N, alpha: 0.62, seed: seed + ':o',
    taperIn: 0.02, taperOut: 0.25, dry: 0.38, jitter: 0.18, smooth: false,
  });
  for (let i = 0; i < 4; i++) {
    const seg = poly.slice(1 + i * 3, 1 + i * 3 + 5);
    if (seg.length > 2) {
      stroke(g, seg, {
        width: [3.0, 4.2, 0.9], color: INK_J, alpha: 0.44,
        seed: seed + ':o2' + i, taperIn: 0.06, taperOut: 0.5,
        dry: 0.4, jitter: 0.22, smooth: false,
      });
    }
  }
  mossAlong(g, poly.slice(0, Math.ceil(poly.length * 0.7)), {
    count: 8, r: 1.8, color: INK_N, alpha: 0.42,
    seed: seed + ':m', spread: 2.6, side: 1,
  });
  for (let i = 0; i < 5; i++) {
    const p = poly[1 + i * 3] ?? poly[1];
    if (!p) continue;
    drawGrass(g, p.x + 4, p.y + 2, 8 + (i % 3) * 3, seed + ':rg' + i, {alpha: 0.22, color: INK_N});
  }
}

export function paintShoulders(g) {
  paintShoulder(g, SHOULDER_L, {seed: SEED.shoulderL, side: -1});
  paintShoulder(g, SHOULDER_R, {seed: SEED.shoulderR, side: 1});
}

// ---------------------------------------------------------------------------
// 路后缓坡
// ---------------------------------------------------------------------------
export function paintMidGround(g) {
  flatFill(g, MID_RIDGE, INK_Z, 0.17);
  washPoly(g, MID_RIDGE, {
    color: ZHE, alpha: 0.08, seed: SEED.mid + ':z', mottleCount: 18, tide: 0.2,
    airFade: 0.18, airColor: PAPER, airFrom: 0.45,
  });
  washPoly(g, MID_RIDGE, {
    color: QING, alpha: 0.05, seed: SEED.mid + ':q', mottleCount: 12, tide: 0.1,
  });
  clipTo(g, MID_RIDGE);
  hempCun(g, MID_RIDGE, {
    color: INK_D, alpha: 0.22, scale: 22, angle: 1.35, density: 0.32,
    length: 1.7, seed: SEED.mid + ':hemp',
  });
  axeCutCun(g, MID_RIDGE, {
    color: INK_N, alpha: 0.18, scale: 26, length: 1.1, seed: SEED.mid + ':axe',
    angle: 1.25, spread: 0.18, density: 0.22, edge: 0.35, cluster: 0.40, clusterCell: 90,
  });
  g.restore();
  const ridge = MID_RIDGE.slice(0, 20);
  brokenStroke(g, ridge, {
    w: 2.6, color: INK_Z, alpha: 0.42, seed: SEED.mid + ':ridge',
    runs: 12, skip: 0.08, dry: 0.4, jitter: 0.2,
  });
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26;
    const p = ridge[Math.min(ridge.length - 1, Math.round(t * (ridge.length - 1)))];
    const x = p.x + (hashUnit(SEED.pineFar, i, 1) - 0.5) * 36;
    const y = p.y + 2;
    if (x < 130 || x > 1370) continue;
    const h = 10 + hashUnit(SEED.pineFar, i, 2) * 13;
    drawPineMini(g, {x, y, h, seed: SEED.pineFar + i}, {alpha: 0.34 + hashUnit(SEED.pineFar, i, 3) * 0.16, color: INK_N});
  }
  mossAlong(g, ridge, {
    count: 16, r: 2.2, color: INK_N, alpha: 0.36,
    seed: SEED.mid + ':moss', spread: 5, side: 1,
  });
}

/** 主峰基座与缓坡之间的静态云脚。 */
export function paintBaseMist(g) {
  // 一条横贯全幅的云带：山脚必须被云吃掉，不能坐在土上。
  for (let i = 0; i < 8; i++) {
    veil(g, 80 + i * 190, 700 + (i % 2) * 10, 220, 34, 0.12, PAPER);
  }
  veil(g, 750, 690, 520, 44, 0.13, PAPER);
  for (let i = 0; i < 9; i++) {
    const x = 360 + i * 104 + (hashUnit(SEED.mist, i, 1) - 0.5) * 46;
    const y = 690 + (hashUnit(SEED.mist, i, 2) - 0.5) * 34;
    veil(g, x, y, 90 + hashUnit(SEED.mist, i, 3) * 54, 22 + hashUnit(SEED.mist, i, 4) * 12,
      0.12 + hashUnit(SEED.mist, i, 5) * 0.08, PAPER);
  }
  for (let i = 0; i < 6; i++) {
    veil(g, 320 + i * 168, 596 + (i % 2) * 16, 84, 18, 0.16, PAPER);
  }
}

export function paintSummitTrees(g) {
  for (const t of SUMMIT_TREES) {
    drawPineMini(g, {x: t.x, y: t.y + 2, h: t.h, seed: t.seed + ':top'}, {alpha: 0.74, color: INK_N});
  }
}

export default {paintSky, paintFarRanges, paintPeak, paintShoulders, paintMidGround, paintBaseMist, paintSummitTrees};
