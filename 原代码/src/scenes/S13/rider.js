// S13 · 呐喊 —— 表现主义流体笔触的鹈鹕与自行车
//
// 不调用中性木偶、不重解 solvePose：逐关节读取舞台传入的 pose（已经是本画幅
// 坐标），只按本画风重画。所有轮廓都是 2–3 遍抖动的锥形笔触；抖动权重在左右
// 接缝区归零，保证跨框时车轮/车架/身体骨架与相邻版块严格对齐。
//
// 画风要点：
//   * 轮圈是带正弦扰动的厚环，12 根辐条按 wheel.angle 旋转；
//   * 车架 = 深蓝紫管 + 橘色脊线 + 硫黄接头；
//   * 鹈鹕 = 硫黄奶油身体 + 深紫粗轮廓 + 短排线厚涂；
//   * 尖叫时下喙绕喙根张开、喉囊下坠、口腔露出，冠羽/尾羽/翅膀被声浪掀起。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, SEED} from './palette.js';
import {
  TAU, clamp, clamp01, lerp, lerpPoint, rotateAround, wavyRingPoints,
  screamAt, wobbleWeight, tracePolyline,
} from './geo.js';
import {
  paintAt, paintArc, paintCurve, paintDot, paintStroke, fillPoly, strokePoly,
  hatchPoly, roughOutline, dryBrushLine,
} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/rider/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function jitterPoints(pts, amp, seed, phase = 0) {
  if (!Array.isArray(pts) || pts.length === 0) return [];
  if (!(amp > 0.001)) return pts.map((p) => ({x: p.x, y: p.y}));
  return pts.map((p, i) => ({
    x: p.x + (H(seed + '/x', i, 0) - 0.5) * 2 * amp + Math.sin(phase + i * 0.7) * amp * 0.28,
    y: p.y + (H(seed + '/y', i, 1) - 0.5) * 2 * amp + Math.cos(phase + i * 0.6) * amp * 0.28,
  }));
}

function fillWobble(g, pts, color, alpha, amp, seed, phase) {
  fillPoly(g, jitterPoints(pts, amp, seed, phase), color, alpha);
}

/** 从中心线 + 半宽生成一条带状多边形（颈、腿、喙）。 */
function ribbonPolyline(pts, widths) {
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const w = (widths[Math.min(widths.length - 1, i)] ?? 10) * 0.5;
    left.push({x: pts[i].x + nx * w, y: pts[i].y + ny * w});
    right.push({x: pts[i].x - nx * w, y: pts[i].y - ny * w});
  }
  return [...left, ...right.reverse()];
}

function constantTube(g, a, b, width, color, hi, alpha) {
  if (!a || !b) return;
  paintStroke(g, a.x, a.y, b.x, b.y, width, color, alpha);
  if (hi) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    paintStroke(g, a.x - nx * width * 0.20, a.y - ny * width * 0.20,
      b.x - nx * width * 0.20, b.y - ny * width * 0.20, Math.max(0.7, width * 0.22), hi, alpha * 0.7);
  }
}

/** 车身/头/翼共用的"先填、再排线、再抖动轮廓"三明治。 */
function paintedMass(g, pts, {
  fill, colors, seed, step = 9, angle = 0, alpha = 0.42, hatchAngleJitter = 0.5,
  length = [10, 26], width = [2, 5], toneFn, outline = C.contour, outlineW = 2.6,
  amp = 0, phase = 0, contourPasses = 2,
} = {}) {
  if (!Array.isArray(pts) || pts.length < 3) return;
  fillWobble(g, pts, fill, 1, amp, seed + '/fill', phase);
  if (colors && colors.length) {
    hatchPoly(g, pts, {
      colors, seed: seed + '/hatch', step, angle, angleJitter: hatchAngleJitter,
      length, width, alpha, toneFn: toneFn ?? (() => 0.55), jitter: 0.34,
      curve: 2.4,
    });
  }
  roughOutline(g, jitterPoints(pts, amp, seed + '/line', phase), {
    color: outline, width: outlineW, alpha: 0.88, seed: seed + '/out', amp: 0.8 + amp * 0.5,
    step: 2, passes: contourPasses, taper: 0.75,
  });
}

function paintFeatherItem(g, f, color, hi, alpha, widthScale = 1) {
  if (!f || !f.base || !f.tip) return;
  const dx = f.tip.x - f.base.x;
  const dy = f.tip.y - f.base.y;
  const l = Math.hypot(dx, dy) || 1;
  const a = Math.atan2(dy, dx);
  const bend = f.ctrl ? ((f.ctrl.x - (f.base.x + f.tip.x) / 2) * -dy + (f.ctrl.y - (f.base.y + f.tip.y) / 2) * dx) / l : 0;
  paintAt(g, f.base.x, f.base.y, a, l, bend, (f.width ?? 4) * widthScale, color, hi, alpha);
}

// ---------------------------------------------------------------------------
// 尖叫声场：从喙尖扩散的波纹
// ---------------------------------------------------------------------------
function drawScreamField(g, pose, localT, scream) {
  if (scream < 0.02) return;
  const tip = pose.pelican?.beakDetail?.tip;
  if (!tip) return;
  g.save();
  // 声波只走空气/水面，不压到木桥面上。
  g.beginPath();
  g.rect(-6, -6, 1512, 846);
  g.clip();
  const rings = 9;
  for (let i = 0; i < rings; i++) {
    const r = localT * 154 - i * 66 + 24;
    if (r < 26 || r > 980) continue;
    const fade = clamp01(1 - r / 1050);
    const alpha = scream * fade * (0.30 + 0.18 * (i % 3));
    const col = i % 3 === 0 ? C.cream : i % 3 === 1 ? C.sky9 : C.reflect1;
    const pts = wavyRingPoints(tip.x + r * 0.06, tip.y - r * 0.02, r, {
      n: 46, amp: 3 + 6 * scream, phase: localT * 1.1 + i * 0.6, harmonic: 3 + (i % 3),
    }).map((p) => ({x: p.x, y: tip.y + (p.y - (tip.y - r * 0.02)) * 0.78}));
    strokePoly(g, pts, 1.7 + 2.1 * scream, col, alpha, true);
    if (i % 3 === 0) {
      const dark = pts.map((p) => ({x: p.x + 1.6, y: p.y + 1.8}));
      strokePoly(g, dark, 0.9, C.violet0, alpha * 0.55, true);
    }
  }
  // 三条从喙尖向右上/右前方扫出的"声刃"。
  for (let k = 0; k < 3; k++) {
    const a = -0.42 + k * 0.34 + 0.08 * Math.sin(localT * 3 + k);
    const len = 120 + 95 * scream + k * 24;
    paintAt(g, tip.x + 8, tip.y - 4, a, len, (k - 1) * 6, 1.5 + 2.4 * scream,
      k === 0 ? C.cream : C.sky9, null, scream * 0.28);
  }
  // 喙尖的亮点
  paintDot(g, tip.x - 2, tip.y - 3, 2.6 + 2.8 * scream, C.cream, scream * 0.5);
  g.restore();
}

// ---------------------------------------------------------------------------
// 车轮
// ---------------------------------------------------------------------------
function paintWheel(g, wheel, lt, near, localX, scream) {
  if (!wheel) return;
  const {x, y, r, angle} = wheel;
  const ww = wobbleWeight(localX);
  const phase = angle;
  const ring = wavyRingPoints(x, y, r - 5, {
    n: 44, amp: 1.2 * ww + 0.35 * scream, phase: phase * 0.25, harmonic: 3,
  });
  // 外胎：厚环 + 抖动外缘
  g.globalAlpha = 0.99;
  g.strokeStyle = near ? C.tyre : C.frame0;
  g.lineWidth = 11.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (tracePolyline(g, ring, true)) g.stroke();
  g.globalAlpha = 1;
  strokePoly(g, ring, 1.2, C.contour, 0.8, true);
  // 胎侧短笔 36 段
  for (let i = 0; i < 36; i++) {
    const a = phase + (i / 36) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    paintAt(g, x + ca * (r - 1.2), y + sa * (r - 1.2), a + Math.PI / 2,
      (TAU * (r - 2)) / 36 * 1.05, 0.4, 1.6 + 1.2 * (i % 3),
      i % 5 === 0 ? C.tyreHi : C.tyre, null, 0.38 + 0.22 * (i % 3));
  }
  // 轮圈 + 亮边
  paintArc(g, x, y, r - 11.5, 0, TAU, 2.2, near ? C.rim : C.frame1, 0.92);
  paintArc(g, x, y, r - 10.0, 0, TAU, 0.9, near ? C.rimHi : C.frame2, 0.58);
  for (let i = 0; i < 18; i++) {
    const a = phase * 0.55 + (i / 18) * TAU;
    paintArc(g, x, y, r - 10.8, a, a + 0.10, 1.5, i % 2 ? C.rimHi : C.rim, 0.42);
  }
  // 12 根辐条：轻微弯曲，随 wheel.angle 旋转
  for (let i = 0; i < 12; i++) {
    const a = phase + (i / 12) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r0 = 5;
    const r1 = r - 13.5;
    const bx = (H('spoke-b', i, 0) - 0.5) * 2.2 * ww;
    const by = (H('spoke-b', i, 1) - 0.5) * 2.2 * ww;
    const mx = x + ca * (r0 + r1) * 0.5 + (-sa) * (bx + 1.2);
    const my = y + sa * (r0 + r1) * 0.5 + ca * (by + 1.2);
    paintCurve(g, {x: x + ca * r0, y: y + sa * r0}, {x: mx, y: my}, {x: x + ca * r1, y: y + sa * r1},
      i % 3 === 0 ? 1.3 : 0.9, i % 3 === 0 ? C.rimHi : C.spoke, 0.50 + 0.18 * (i % 2));
  }
  // 轮缘的两道螺旋流光：相位与天空漩涡同源（dist）。
  const sp = phase * 0.8 + lt * 0.55;
  if (near) {
    paintArc(g, x, y, r * 0.80, sp, sp + 3.4, 1.8, C.sky9, 0.24 + 0.16 * scream);
    paintArc(g, x, y, r * 0.58, -sp * 0.8 + 1.2, -sp * 0.8 + 4.2, 1.2, C.pouch2, 0.22 + 0.12 * scream);
  }
  // 花鼓：一小段螺旋 + 铜点
  paintArc(g, x, y, 5.2, phase, phase + 4.4, 2.0, C.hub, 0.9);
  paintDot(g, x, y, 3.1, C.hub, 0.95);
  paintDot(g, x - 0.6, y - 0.6, 1.2, C.hubHi, 0.95);
}

// ---------------------------------------------------------------------------
// 车架 / 传动 / 鞍 / 车把
// ---------------------------------------------------------------------------
function paintTube(g, tube, localX, ww) {
  if (!tube || !tube.a || !tube.b) return;
  const {a, b} = tube;
  const w = Math.max(3.2, (tube.w ?? 5) * 1.25);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  // 抖动中线：接缝区严格直管。
  const amp = 0.8 * ww;
  const mx = (a.x + b.x) / 2 + nx * (H('tube-bend', Math.round(a.x + a.y), 0) - 0.5) * 2 * amp;
  const my = (a.y + b.y) / 2 + ny * (H('tube-bend', Math.round(a.x + a.y), 1) - 0.5) * 2 * amp;
  g.globalAlpha = 0.98;
  g.strokeStyle = C.frame0;
  g.lineWidth = w + 2.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.quadraticCurveTo(mx, my, b.x, b.y);
  g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = C.frame1;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.quadraticCurveTo(mx, my, b.x, b.y);
  g.stroke();
  // 橘色脊线：沿管的一侧
  g.strokeStyle = C.frameHi;
  g.lineWidth = Math.max(0.7, w * 0.11);
  g.globalAlpha = 0.6;
  g.beginPath();
  g.moveTo(a.x - nx * w * 0.24, a.y - ny * w * 0.24);
  g.quadraticCurveTo(mx - nx * w * 0.24, my - ny * w * 0.24, b.x - nx * w * 0.24, b.y - ny * w * 0.24);
  g.stroke();
  g.globalAlpha = 1;
  // 末端铜接头
  paintDot(g, a.x, a.y, w * 0.30, C.brass, 0.9);
  paintDot(g, a.x - 0.4, a.y - 0.4, w * 0.12, C.hubHi, 0.8);
}

function paintBike(g, pose, localT, localX, scream) {
  const bike = pose.bike;
  if (!bike) return;
  const ww = wobbleWeight(localX);
  paintWheel(g, bike.rearWheel, localT, true, localX, scream);
  paintWheel(g, bike.frontWheel, localT, true, localX, scream);

  // 后飞轮 / 链条
  if (bike.cog) {
    paintArc(g, bike.cog.x, bike.cog.y, bike.cog.r + 1.2, 0, TAU, 2.4, C.chain, 0.85);
    for (let i = 0; i < 9; i++) {
      const a = bike.cog.angle + (i / 9) * TAU;
      paintAt(g, bike.cog.x + Math.cos(a) * (bike.cog.r + 1.4), bike.cog.y + Math.sin(a) * (bike.cog.r + 1.4),
        a, 2.4, 0, 1.3, C.rim, null, 0.7);
    }
  }
  if (bike.chain && Array.isArray(bike.chain.points) && bike.chain.points.length > 2) {
    strokePoly(g, bike.chain.points, 1.7, C.chain, 0.88, true);
    strokePoly(g, bike.chain.points.map((p) => ({x: p.x, y: p.y - 0.8})), 0.6, C.rim, 0.35, true);
  }
  // 牙盘
  if (bike.chainring) {
    const cr = bike.chainring;
    paintArc(g, cr.x, cr.y, cr.r, 0, TAU, 2.8, C.chain, 0.9);
    paintArc(g, cr.x, cr.y, cr.r - 3.2, 0, TAU, 1.0, C.rimHi, 0.45);
    for (let i = 0; i < cr.teeth; i++) {
      const a = cr.angle + (i / cr.teeth) * TAU;
      paintAt(g, cr.x + Math.cos(a) * (cr.r + 1.2), cr.y + Math.sin(a) * (cr.r + 1.2), a, 2.4, 0, 1.2,
        C.rim, null, 0.62);
    }
  }

  // 车架管
  const tubes = Array.isArray(bike.tubes) ? bike.tubes : [];
  for (const t of tubes) paintTube(g, t, localX, ww);

  // 座管 / 鞍
  if (bike.saddleRear && bike.saddleNose) {
    const sr = bike.saddleRear;
    const sn = bike.saddleNose;
    const saddle = [
      {x: sr.x - 2, y: sr.y + 4}, {x: sr.x + 6, y: sr.y - 2}, {x: (sr.x + sn.x) / 2, y: sr.y - 5},
      {x: sn.x - 2, y: sn.y + 2}, {x: sn.x + 3, y: sn.y + 7}, {x: (sr.x + sn.x) / 2, y: sn.y + 10},
      {x: sr.x + 2, y: sr.y + 10},
    ];
    fillPoly(g, saddle, C.saddle, 0.98);
    hatchPoly(g, saddle, {colors: [C.saddle, C.saddle, C.saddleHi], seed: SEED + '/saddle', step: 5,
      angle: 0.08, length: [4, 12], width: [1, 2.4], alpha: 0.4, toneFn: () => 0.55});
    strokePoly(g, saddle, 1.6, C.contour, 0.85, true);
    paintAt(g, sr.x + 6, sr.y + 1, 0.05, sn.x - sr.x - 4, 0.8, 1.4, C.saddleHi, null, 0.6);
  }

  // 车把
  if (Array.isArray(bike.barPath) && bike.barPath.length > 2) {
    g.globalAlpha = 0.98;
    g.strokeStyle = C.frame0;
    g.lineWidth = 7.0;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (tracePolyline(g, bike.barPath, false)) g.stroke();
    g.globalAlpha = 1;
    g.strokeStyle = C.frame2;
    g.lineWidth = 4.4;
    if (tracePolyline(g, bike.barPath, false)) g.stroke();
    const hiPts = bike.barPath.map((p) => ({x: p.x, y: p.y - 1.2}));
    strokePoly(g, hiPts, 1.1, C.frameHi, 0.55, false);
  }
  if (bike.grip && bike.gripEnd) {
    constantTube(g, bike.grip, bike.gripEnd, 7.2, C.saddle, C.saddleHi, 0.95);
    paintDot(g, bike.gripEnd.x, bike.gripEnd.y, 3.0, C.brass, 0.85);
  }

  // 前叉
  if (Array.isArray(bike.forkPath) && bike.forkPath.length > 2) {
    g.globalAlpha = 0.96;
    g.strokeStyle = C.frame0;
    g.lineWidth = 6.4;
    g.lineCap = 'round';
    if (tracePolyline(g, bike.forkPath, false)) g.stroke();
    g.strokeStyle = C.frame2;
    g.lineWidth = 3.8;
    if (tracePolyline(g, bike.forkPath, false)) g.stroke();
    g.globalAlpha = 1;
    const p0 = bike.forkPath[bike.forkPath.length - 1];
    paintDot(g, p0.x, p0.y, 3.2, C.brass, 0.8);
  }

  // 远侧曲柄 / 踏板（在近侧下面）
  if (bike.crankArmFar && bike.pedalPlatformFar) {
    constantTube(g, bike.crankArmFar.a, bike.crankArmFar.b, 5.2, C.frame0, C.rim, 0.9);
    const pf = bike.pedalPlatformFar;
    paintStroke(g, pf.topA.x, pf.topA.y, pf.topB.x, pf.topB.y, 4.2, C.frame0, 0.92);
    paintStroke(g, pf.topA.x, pf.topA.y - 1.4, pf.topB.x, pf.topB.y - 1.4, 1.2, C.frameHi, 0.55);
  }
  // 近侧曲柄 / 踏板
  if (bike.crankArmNear && bike.pedalPlatformNear) {
    constantTube(g, bike.crankArmNear.a, bike.crankArmNear.b, 5.8, C.frame1, C.frameHi, 0.98);
    paintDot(g, bike.crankArmNear.a.x, bike.crankArmNear.a.y, 3.2, C.brass, 0.9);
    const pn = bike.pedalPlatformNear;
    paintStroke(g, pn.topA.x, pn.topA.y, pn.topB.x, pn.topB.y, 5.0, C.frame0, 0.98);
    paintStroke(g, pn.topA.x, pn.topA.y - 1.6, pn.topB.x, pn.topB.y - 1.6, 1.5, C.frameHi, 0.6);
    paintDot(g, pn.topA.x, pn.topA.y, 1.0, C.brass, 0.6);
  }
}

// ---------------------------------------------------------------------------
// 身体 / 尾
// ---------------------------------------------------------------------------
function paintTail(g, p, ww, scream) {
  if (!p.tail || !Array.isArray(p.tail.feathers)) return;
  for (let i = 0; i < p.tail.feathers.length; i++) {
    const f = p.tail.feathers[i];
    paintFeatherItem(g, f, i % 2 ? C.body1 : C.body2, C.bodyHi, 0.9, 1.3);
    const tip = f.tip;
    paintAt(g, lerp(f.base.x, tip.x, 0.72), lerp(f.base.y, tip.y, 0.72),
      Math.atan2(tip.y - f.base.y, tip.x - f.base.x), 10, 1.2, 1.6, C.crestHi, null, 0.38);
  }
  // 尾羽的深色根部和几笔被声浪掀起的长羽
  paintDot(g, p.tail.root.x, p.tail.root.y, 6.5, C.body3, 0.6);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + 0.15 + i * 0.18 + 0.08 * Math.sin(scream * 5 + i);
    paintAt(g, p.tail.root.x, p.tail.root.y, a, 40 + 18 * scream, 3, 2.2, C.crest, null, 0.35 + 0.25 * scream);
  }
}

function paintBody(g, p, lt, ww, scream) {
  const body = p.body;
  if (!body || !Array.isArray(body.smooth)) return;
  const amp = 3.3 * ww;
  // 以髋部为中心把身体放大 4%：鹈鹕是"坐"在车上的，不是一只平摊的鸭子。
  const bc = p.hip;
  const bodyPts = body.smooth.map((q) => ({x: bc.x + (q.x - bc.x) * 1.10, y: bc.y + (q.y - bc.y) * 1.10}));
  paintedMass(g, bodyPts, {
    fill: C.body1,
    colors: [C.body3, C.body2, C.body1, C.body0, C.bodyHi],
    seed: 'body', step: 5.8, angle: -0.18, alpha: 0.54,
    length: [10, 27], width: [1.8, 5.4],
    toneFn: (u, v) => 0.72 - 0.44 * v + 0.10 * Math.sin(u * 8 + lt) + 0.10 * (1 - Math.abs(u - 0.5) * 2),
    outline: C.contour, outlineW: 3.4, amp, phase: lt * 0.6, contourPasses: 2,
  });
  // 胸腹的暖白高光（硫黄奶油）
  if (Array.isArray(body.backLine)) {
    strokePoly(g, body.backLine, 2.0, C.contour, 0.5, false);
    const hi = body.backLine.map((q) => ({x: q.x, y: q.y - 2.0}));
    dryBrushLine(g, hi, {color: C.bodyHi, width: 1.2, alpha: 0.32, seed: 'back-dry', every: 5});
  }
  // 羽毛行
  if (Array.isArray(body.featherRows)) {
    for (let r = 0; r < body.featherRows.length; r++) {
      const row = body.featherRows[r];
      if (!row || !Array.isArray(row.items)) continue;
      for (let i = 0; i < row.items.length; i++) {
        const f = row.items[i];
        paintFeatherItem(g, f, C.body4, null, 0.38, 1.35);
        paintFeatherItem(g, f, r === 0 ? C.body2 : r === 1 ? C.body2 : C.body3, C.bodyHi, 0.9, 1.22);
        if (f.tip) {
          const ang = Math.atan2(f.tip.y - f.base.y, f.tip.x - f.base.x);
          paintAt(g, f.tip.x - Math.cos(ang) * 4, f.tip.y - Math.sin(ang) * 4, ang, 12, 0.6, 2.6,
            C.bodyHi, null, 0.75);
        }
      }
    }
  }
  if (Array.isArray(body.scapulars)) {
    for (let i = 0; i < body.scapulars.length; i++) {
      paintFeatherItem(g, body.scapulars[i], C.body4, null, 0.32, 1.15);
      paintFeatherItem(g, body.scapulars[i], C.body2, C.bodyHi, 0.78, 0.95);
    }
  }
  // 腹下的紫色反光 / 鞍上的接触阴影
  paintAt(g, p.hip.x + 2, p.hip.y + 10, 0.05, 52, 3, 5.0, C.violet1, null, 0.2);
  paintAt(g, p.hip.x + 34, p.hip.y + 4, -0.05, 34, 2, 3.6, C.body3, null, 0.25);
  // 胸腹分界：一条从颈根到腹底的粗曲线，让身体不是一团棉花。
  if (p.neckDetail?.from && p.hip) {
    const from = p.neckDetail.from;
    paintCurve(g, {x: from.x + 2, y: from.y + 10}, {x: from.x + 22, y: from.y + 40}, {x: p.hip.x + 20, y: p.hip.y + 6},
      2.2, C.body3, 0.42);
    paintCurve(g, {x: from.x + 5, y: from.y + 12}, {x: from.x + 25, y: from.y + 42}, {x: p.hip.x + 23, y: p.hip.y + 8},
      0.9, C.bodyHi, 0.4);
  }
  // 腹底压暗：把奶油色从黄天空里"托"出来
  for (let i = 0; i < body.smooth.length; i += 3) {
    const q = body.smooth[i];
    if (q.y > p.hip.y - 4) {
      paintAt(g, q.x, q.y - 1.2, 0.02, 12, 1.2, 2.4, C.body4, null, 0.26);
    }
  }
  // 下腹与体侧的冷蓝紫阴影：给奶油色身体"体积"，并与暖天空分开。
  for (let i = 0; i < bodyPts.length; i += 2) {
    const q = bodyPts[i];
    if (q.y > bc.y + 4) {
      paintAt(g, q.x + 2, q.y + 2, 1.2 + (i % 3) * 0.4, 14 + 6 * (i % 2), 2, 3.0,
        i % 2 ? C.violet1 : C.teal1, null, 0.22);
    }
  }
  // 背脊上的冷青边光（与血红天空形成互补色）
  if (Array.isArray(body.backLine)) {
    for (let i = 4; i < body.backLine.length - 3; i += 5) {
      const q = body.backLine[i];
      paintAt(g, q.x, q.y - 2.4, -0.55 + 0.2 * Math.sin(i), 11, 1.2, 1.3, C.teal1, null, 0.32);
    }
  }
}

// ---------------------------------------------------------------------------
// 颈 / 头 / 喙
// ---------------------------------------------------------------------------
function paintNeck(g, p, lt, ww, scream) {
  const nd = p.neckDetail;
  if (!nd || !Array.isArray(nd.path) || nd.path.length < 3) return;
  const amp = 1.9 * ww;
  const shaped = ribbonPolyline(nd.path, nd.widths.map((w) => w * 1.24));
  paintedMass(g, shaped, {
    fill: C.body0,
    colors: [C.body2, C.body1, C.body0, C.bodyHi],
    seed: 'neck', step: 6.2, angle: 0.9, alpha: 0.36,
    length: [8, 20], width: [1.4, 3.8],
    toneFn: (u, v) => 0.30 + 0.48 * (1 - Math.abs(u - 0.5) * 2) + 0.10 * v,
    outline: C.contour, outlineW: 2.8, amp, phase: lt * 0.8, contourPasses: 2,
  });
  // 喉部/颈根的三道褶
  for (let k = 0; k < 3; k++) {
    const q = nd.path[Math.min(nd.path.length - 1, 3 + k * 3)];
    if (!q) continue;
    paintCurve(g, {x: q.x - 10, y: q.y + 2}, {x: q.x + 2, y: q.y + 10 + k * 3}, {x: q.x + 13, y: q.y + 4},
      1.2, k % 2 ? C.body3 : C.pouch1, 0.32);
  }
  // 颈部 S 形亮脊
  for (let i = 3; i < nd.path.length - 2; i += 3) {
    const a = nd.path[i - 1];
    const b = nd.path[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (nd.widths[i] ?? 16) * 0.52;
    paintAt(g, nd.path[i].x + nx * w, nd.path[i].y + ny * w, ang, 9, 1.2, 1.5,
      C.bodyHi, null, 0.36);
  }
  // 颈根羽领：把颈与身体的接缝"盖"起来，视觉上缩短长脖子。
  if (nd.from) {
    for (let k = 0; k < 9; k++) {
      const a = 0.25 + (k / 8) * 2.5;
      paintAt(g, nd.from.x - 2 + (k - 4) * 1.5, nd.from.y + 4, a, 20 + 16 * H('ruff-l', k, 0),
        3.5, 4.2 + 2.0 * H('ruff-w', k, 1), k % 3 === 0 ? C.body3 : k % 3 === 1 ? C.body2 : C.body1,
        C.bodyHi, 0.55);
    }
  }
  // 第二圈颈羽：更高一点，做出鹈鹕厚实的颈胸
  if (nd.path[5]) {
    const q = nd.path[5];
    for (let k = 0; k < 7; k++) {
      const a = 0.55 + (k / 6) * 1.8;
      paintAt(g, q.x - 4 + (k - 3) * 1.2, q.y + 3, a, 16 + 10 * H('ruff2-l', k, 0), 2.5,
        3.2 + 1.6 * H('ruff2-w', k, 1), k % 2 ? C.body2 : C.body1, C.bodyHi, 0.5);
    }
  }
  // 颈根部的 5 根羽
  if (Array.isArray(nd.coverts)) {
    for (const c of nd.coverts) {
      paintFeatherItem(g, c, C.body2, C.crestHi, 0.55, 0.8);
    }
  }
  // 尖叫时颈部向前伸的几笔张力线
  if (scream > 0.2) {
    for (let k = 0; k < 3; k++) {
      const q = nd.path[nd.path.length - 2 - k];
      paintAt(g, q.x + 2, q.y, 0.35 + k * 0.12, 10 + 8 * scream, 1.2, 1.1, C.crestHi, null, 0.35 * scream);
    }
  }
}

function paintHead(g, p, lt, ww, scream) {
  const hd = p.headDetail;
  if (!hd || !Array.isArray(hd.smooth)) return;
  const amp = 1.7 * ww;
  const headCenter = p.head ?? {x: 0, y: 0};
  const headPts = hd.smooth.map((q) => ({x: headCenter.x + (q.x - headCenter.x) * 1.20, y: headCenter.y + (q.y - headCenter.y) * 1.20}));
  paintedMass(g, headPts, {
    fill: C.body0,
    colors: [C.body2, C.body1, C.body0, C.bodyHi],
    seed: 'head', step: 5.8, angle: -0.2, alpha: 0.38,
    length: [6, 18], width: [1.4, 3.8],
    toneFn: (u, v) => 0.62 - 0.28 * v + 0.12 * Math.sin(u * 10),
    outline: C.contour, outlineW: 2.6, amp, phase: lt * 0.9, contourPasses: 2,
  });
  // 眼睛：惊愕的大眼白 + 小瞳孔
  if (hd.eye) {
    const e = hd.eye;
    const rr = Math.max(7.2, e.r * 1.95);
    paintDot(g, e.x, e.y, rr + 1.4, C.contour, 0.95);
    paintDot(g, e.x, e.y, rr, C.eyeWhite, 1);
    paintDot(g, e.x + 1.0, e.y + 0.6, rr * 0.45, C.iris, 0.95);
    paintDot(g, e.x + 1.0, e.y + 0.8, rr * 0.24, C.pupil, 1);
    paintDot(g, e.x - rr * 0.30, e.y - rr * 0.32, rr * 0.20, C.bodyHi, 0.95);
    // 眉骨 + 眼下褶
    paintAt(g, e.x - 7, e.y - rr - 3.2, -0.12, 16, -2.2, 1.4, C.contour, null, 0.7);
    paintAt(g, e.x + 5, e.y + rr + 2.0, 0.15, 10, 1.4, 1.1, C.body3, null, 0.5);
  }
  // 冠羽：4 根火苗
  if (p.crest && Array.isArray(p.crest.plumes)) {
    for (let i = 0; i < p.crest.plumes.length; i++) {
      const f = p.crest.plumes[i];
      paintFeatherItem(g, f, i % 2 ? C.crest : C.body1, C.crestHi, 0.9, 1.25);
    }
    for (let i = 0; i < 2; i++) {
      const r = p.crest.root;
      paintAt(g, r.x, r.y, -2.2 + i * 0.32 + 0.1 * Math.sin(lt * 3 + i), 26 + 16 * scream,
        3, 2.2, C.crest, null, 0.5);
    }
  }
  // 头顶/脸颊的短羽笔
  for (let i = 0; i < 7; i++) {
    const a = -2.4 + i * 0.36;
    const q = p.head;
    paintAt(g, q.x + Math.cos(a) * 20, q.y + Math.sin(a) * 20, a + 0.6, 8 + 5 * (i % 3), 1.2, 1.4,
      i % 2 ? C.body2 : C.bodyHi, null, 0.42);
  }
}

function paintBeak(g, p, lt, ww, scream) {
  const bd = p.beakDetail;
  const base = p.beak;
  if (!bd || !base || !Array.isArray(bd.ridge) || !Array.isArray(bd.gape)) return;
  const pivot = {x: base.x, y: base.y};
  // 上喙抬起、下颌下坠：张开的嘴里露出深红口腔，但上喙仍是一块清楚的橙色刀片。
  const up = 0.03 + 0.04 * scream;
  const down = 0.04 + 0.10 * scream;
  const scaleBeak = (q) => ({x: pivot.x + (q.x - pivot.x) * 1.02, y: pivot.y + (q.y - pivot.y) * 1.18});
  const ridge0 = bd.ridge.map(scaleBeak);
  const gape0 = bd.gape.map(scaleBeak);
  const inner0 = ridge0.map((r, i) => lerpPoint(r, gape0[Math.min(gape0.length - 1, i)] ?? r, 0.98));
  const upperRidge = ridge0.map((q) => rotateAround(q, pivot, -up));
  const upperInner = inner0.map((q) => rotateAround(q, pivot, -up));
  const lowerGape = gape0.map((q) => rotateAround(q, pivot, down));
  const lowerTip = bd.tip ? rotateAround(scaleBeak(bd.tip), pivot, down) : lowerGape[lowerGape.length - 1];
  const lowerHook = bd.hookTip ? rotateAround(scaleBeak(bd.hookTip), pivot, down) : lowerTip;
  const upperHook = bd.hookTip ? rotateAround(scaleBeak(bd.hookTip), pivot, -up) : upperRidge[upperRidge.length - 1];
  const mouthPoly = [{x: pivot.x, y: pivot.y}, ...upperInner, ...lowerGape.slice().reverse()];
  const upperPoly = [...upperRidge, upperHook, ...upperInner.slice().reverse()];

  // 喉囊：整块旋转 + 下垂，比之前更大、更接近鹈鹕的"大袋子"。
  if (bd.pouch && Array.isArray(bd.pouch.outline)) {
    const outline = bd.pouch.outline.map((q) => {
      const r = rotateAround(scaleBeak(q), pivot, down * 0.95);
      return {
        x: pivot.x + (r.x - pivot.x) * 1.08,
        y: r.y + (12 + 20 * scream) * (q.y > pivot.y ? 1 : 0.4),
      };
    });
    const amp = 1.7 * ww + 0.9 * scream;
    // 大袋子的圆底：先铺一个温暖的椭圆，再叠细节褶皱，保证远看是一只"鹈鹕袋"。
    const pc = rotateAround(scaleBeak({x: p.pouch.x, y: p.pouch.y}), pivot, down * 0.95);
    const bagX = pc.x;
    const bagY = pc.y + (12 + 20 * scream) * 0.75;
    g.globalAlpha = 0.95;
    g.fillStyle = C.pouch0;
    g.beginPath();
    g.ellipse(bagX, bagY, p.pouch.rx * 1.10, p.pouch.ry * 1.02, p.pouch.angle + down, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    g.globalAlpha = 0.75;
    g.strokeStyle = C.contourSoft;
    g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(bagX, bagY, p.pouch.rx * 1.10, p.pouch.ry * 1.02, p.pouch.angle + down, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
    paintAt(g, bagX - 8, bagY - 12, 2.3, 26, 3, 7, C.pouch2, null, 0.38);
    // 袋面上的几道弧形褶，别让大袋子变成光滑气球
    for (let k = 0; k < 5; k++) {
      const wob = Math.sin(k * 1.7 + lt * 1.3) * 3;
      paintCurve(g, {x: bagX - p.pouch.rx * 0.8, y: bagY - p.pouch.ry * 0.2 + k * 5 + wob},
        {x: bagX + wob, y: bagY + p.pouch.ry * (0.55 + k * 0.08)},
        {x: bagX + p.pouch.rx * 0.85, y: bagY - p.pouch.ry * 0.1 + k * 4 - wob},
        1.2, k % 2 ? C.pouch3 : C.pouch1, 0.32);
    }
    // 喉囊与头颈的连接带：避免囊看起来像一块贴上去的红布。
    const throat = bd.pouch.throat ?? {x: pivot.x + 6, y: pivot.y + 16};
    const deep = bd.pouch.deepest ?? lowerTip;
    paintAt(g, throat.x, throat.y, Math.atan2(deep.y - throat.y, deep.x - throat.x), 26, 2, 22,
      C.pouch0, null, 0.9);
    paintedMass(g, outline, {
      fill: C.pouch0,
      colors: [C.pouch1, C.pouch0, C.pouch0, C.pouch2],
      seed: 'pouch', step: 5.8, angle: 0.18, alpha: 0.42,
      length: [8, 24], width: [1.4, 4.4],
      toneFn: (u, v) => 0.26 + 0.56 * v + 0.10 * Math.sin(u * 12),
      outline: C.contourSoft, outlineW: 2.7, amp, phase: lt * 1.2, contourPasses: 2,
    });
    // 囊面五道褶皱（从喉部放射到囊底）
    for (let k = 0; k < 5; k++) {
      const s = 0.16 + k * 0.16;
      const a0 = bd.pouch.throat ?? {x: pivot.x + 8, y: pivot.y + 18};
      const p0 = rotateAround(lerpPoint(a0, bd.pouch.deepest ?? lowerTip, s * 0.55), pivot, down * 0.95);
      const p1 = rotateAround(lerpPoint(a0, lowerTip, s), pivot, down * 0.95);
      paintCurve(g, p0, {x: p0.x + 22, y: p1.y + 7 + 4 * k}, p1, 1.3, C.pouch3, 0.38);
    }
    // 囊口的暖黄亮边（从喉到喙尖）
    const rim = lowerGape.map((q) => ({x: q.x, y: q.y + 1.2}));
    strokePoly(g, rim, 1.7, C.bill2, 0.65 + 0.2 * scream, false);
    // 囊底的一点冷紫反光
    paintAt(g, pivot.x + (deep.x - pivot.x) * 0.7, pivot.y + (deep.y - pivot.y) * 0.9 + 10,
      0.1, 26, 3, 2.2, C.violet1, null, 0.18);
  }

  // 口腔：上喙抬起 + 下颌下坠形成的深红楔形。
  fillPoly(g, mouthPoly, C.mouth, 1);
  const innerDark = mouthPoly.map((q) => lerpPoint(q, {x: (pivot.x + lowerTip.x) / 2, y: (pivot.y + lowerTip.y) / 2}, 0.3));
  fillPoly(g, innerDark, C.mouthHi, 0.3);
  // 舌头：沿下颌内缘的一条波形
  const tonguePts = lowerGape.slice(2, -1).map((q) => ({
    x: q.x - 1.5, y: q.y - 4.5 - 2.2 * Math.sin(q.x * 0.08 + lt * 3),
  }));
  if (tonguePts.length > 2) {
    strokePoly(g, tonguePts, 4.6 + 2.0 * scream, C.tongue, 0.9, false);
    strokePoly(g, tonguePts.map((q) => ({x: q.x, y: q.y - 1.6})), 1.3, C.pouch2, 0.45, false);
  }

  // 下喙：沿 lowerGape 的窄条
  const downward = rotateAround({x: 0, y: 5.6}, {x: 0, y: 0}, base.angle ?? 0.1);
  const lowerBottom = lowerGape.map((q) => ({x: q.x + downward.x * 0.2, y: q.y + downward.y}));
  const lowerPoly = [...lowerGape, ...lowerBottom.slice().reverse()];
  fillPoly(g, lowerPoly, C.bill1, 0.98);
  strokePoly(g, lowerGape, 1.8, C.billDark, 0.72, false);
  strokePoly(g, lowerBottom, 1.1, C.billDark, 0.5, false);
  paintDot(g, lowerHook.x, lowerHook.y, 2.3, C.billDark, 0.8);

  // 上喙：一块宽的橙色刀片，从喙根一直伸到钩尖。
  // 先给上喙加一层"上表面"，让它在侧面也有厚度，不至于只剩一条金线。
  const topPlate = [...upperRidge.map((q, i) => ({x: q.x, y: q.y - (i < 3 ? 3.4 : 1.8)})), ...upperRidge.slice().reverse()];
  fillPoly(g, topPlate, C.bill1, 0.95);
  fillPoly(g, upperPoly, C.bill0, 1);
  hatchPoly(g, upperPoly, {
    colors: [C.bill1, C.bill0, C.bill0, C.bill2], seed: 'bill', step: 5.6,
    angle: (base.angle ?? 0.1) - 0.02, length: [10, 34], width: [1.4, 4.2], alpha: 0.40,
    toneFn: (u, v) => 0.28 + 0.48 * (1 - v) + 0.10 * Math.sin(u * 12),
  });
  strokePoly(g, upperPoly, 2.4, C.billDark, 0.85, true);
  strokePoly(g, topPlate, 1.4, C.billDark, 0.55, true);
  strokePoly(g, upperRidge, 2.6, C.bill2, 0.9, false);
  strokePoly(g, upperRidge.map((q) => ({x: q.x, y: q.y - 1.2})), 0.9, C.cream, 0.55, false);
  // 上喙底面的一条暗边（让橙色刀片有厚度）
  strokePoly(g, upperInner, 1.3, C.billDark, 0.55, false);
  // 喙根的法兰（黄色皮膜）+ 与头连接处的暗线
  if (upperInner[2] && lowerGape[2]) {
    fillPoly(g, [{x: pivot.x - 2, y: pivot.y - 2}, upperInner[2], lowerGape[2]], C.bill2, 0.55);
  }
  paintStroke(g, pivot.x - 6, pivot.y + 2, pivot.x + 8, pivot.y - 3, 2.6, C.contour, 0.8);
  // 鼻孔 / 喙脊的几道刻线
  paintDot(g, upperRidge[2]?.x ?? pivot.x + 20, (upperRidge[2]?.y ?? pivot.y) - 1.8, 1.2, C.billDark, 0.75);
  for (let k = 1; k < 4; k++) {
    const q = upperRidge[Math.min(upperRidge.length - 1, k + 1)];
    paintAt(g, q.x, q.y - 1.8, (base.angle ?? 0.1) + 0.50, 7, 1, 1.1, C.billDark, null, 0.35);
  }
  // 喙尖高光
  if (bd.tip) paintDot(g, upperHook.x - 3, upperHook.y - 2.0, 1.5, C.cream, 0.65);
  // 尖叫时喙根的两道张力线
  if (scream > 0.15) {
    for (let k = 0; k < 2; k++) {
      paintAt(g, pivot.x - 2, pivot.y - 9 - k * 6, (base.angle ?? 0.1) - 0.5, 13 + 8 * scream, 1, 1.2,
        C.crestHi, null, 0.45 * scream);
    }
  }
}

// ---------------------------------------------------------------------------
// 翅膀 / 腿
// ---------------------------------------------------------------------------
function paintWing(g, w, far, p, lt, ww, scream) {
  if (!w) return;
  const amp = 1.8 * ww;
  if (!far && w.shoulder) {
    for (let k = 0; k < 4; k++) {
      paintAt(g, w.shoulder.x - 12 + k * 8, w.shoulder.y + 14 + k * 2, 0.55, 22, 2, 2.6, C.body4, null, 0.22);
    }
  }
  const fill = far ? C.body4 : C.body3;
  const colors = far
    ? [C.body4, C.body3, C.body2, C.body1]
    : [C.body4, C.body3, C.body2, C.body1, C.bodyHi];
  const sho = w.shoulder ?? {x: 0, y: 0};
  const wingPts = w.outline.map((q) => ({x: sho.x + (q.x - sho.x) * 1.22 + 2, y: sho.y + (q.y - sho.y) * 1.22 - 2}));
  // 翼下冷影：把翅膀从身体上"抬"起来
  fillWobble(g, wingPts.map((q) => ({x: q.x + 3, y: q.y + 6})), far ? C.figBody1 : C.violet1, 0.28, 1.8 * ww, 'wing-shadow', lt);
  paintedMass(g, wingPts, {
    fill,
    colors,
    seed: far ? 'wing-far' : 'wing-near', step: 5.6, angle: 0.42, alpha: 0.50,
    length: [8, 26], width: [1.4, 4.2],
    toneFn: (u, v) => (far ? 0.26 : 0.46) - 0.24 * v + 0.12 * Math.sin(u * 11),
    outline: C.contour, outlineW: 3.6, amp, phase: lt * 0.9, contourPasses: 2,
  });
  // 前缘粗线
  if (Array.isArray(w.leading)) strokePoly(g, w.leading, far ? 2.4 : 3.6, C.contour, 0.8, false);
  if (Array.isArray(w.leading)) {
    const hi = w.leading.map((q) => ({x: q.x, y: q.y - 1.4}));
    strokePoly(g, hi, far ? 0.8 : 1.2, C.bodyHi, 0.4, false);
  }
  if (Array.isArray(w.trailing)) strokePoly(g, w.trailing, 1.8, far ? C.body4 : C.body3, 0.62, false);
  // 初级飞羽
  if (Array.isArray(w.primaries)) {
    for (let i = 0; i < w.primaries.length; i++) {
      paintFeatherItem(g, w.primaries[i], far ? C.body3 : C.body2, far ? null : C.bodyHi, 0.86, 1.05);
      if (!far && w.primaries[i].tip) {
        paintAt(g, w.primaries[i].tip.x, w.primaries[i].tip.y, 0.2 + i * 0.08, 7, 1, 1.8,
          i % 2 ? C.crest : C.pouch2, null, 0.7);
      }
    }
  }
  if (Array.isArray(w.gripFeathers)) {
    for (const f of w.gripFeathers) paintFeatherItem(g, f, far ? C.body3 : C.body2, C.bodyHi, 0.9, 1.0);
  }
  if (Array.isArray(w.coverts)) {
    for (let i = 0; i < w.coverts.length; i++) {
      const f = w.coverts[i];
      paintFeatherItem(g, f, C.body4, null, 0.45, 1.15);
      paintFeatherItem(g, f, far ? C.body2 : C.body1, C.bodyHi, 0.82, 1.15);
    }
  }
  // 三根加长的初级飞羽：从腕部伸到握把之外，明确"翅膀扶着车把"。
  if (!far && w.wrist) {
    for (let k = 0; k < 3; k++) {
      const a = 0.28 + k * 0.18;
      paintAt(g, w.wrist.x - 2 + k * 2, w.wrist.y + 3 + k * 1.5, a, 34 + k * 5, 2.2, 4.2,
        k % 2 ? C.body2 : C.body1, C.crestHi, 0.9);
      paintAt(g, w.wrist.x + Math.cos(a) * 26, w.wrist.y + Math.sin(a) * 26, a, 10, 1, 1.6,
        C.crest, null, 0.6);
    }
  }
  // 翼尖压在车把上的高光
  if (w.grip) {
    paintDot(g, w.grip.x, w.grip.y, 4.2, far ? C.body3 : C.body2, 0.8);
    paintDot(g, w.grip.x - 2, w.grip.y - 4.5, 6.4, C.body1, 0.9);
    paintAt(g, w.grip.x - 3, w.grip.y - 4, 0.18, 11, 1.4, 1.4, C.crestHi, null, 0.45);
    // 翼尖包住车把：三根短"手指"压过握把
    for (let k = 0; k < 3; k++) {
      paintAt(g, w.grip.x - 1.5 + k * 1.2, w.grip.y - 3.2, 0.18 + k * 0.16,
        8.5, 1.0, 2.3, far ? C.body4 : C.body3, null, 0.85);
      paintAt(g, w.grip.x - 0.8 + k * 1.2, w.grip.y - 3.8, 0.18 + k * 0.16,
        5.2, 0.8, 0.9, C.contour, null, 0.6);
    }
  }
  // 尖叫时翅膀张开的几笔
  if (scream > 0.25) {
    const sh = w.shoulder;
    if (sh) {
      for (let k = 0; k < 3; k++) {
        paintAt(g, sh.x, sh.y, -1.7 + k * 0.5, 20 + 10 * scream, 3, 1.8, C.crest, null, 0.28 * scream);
      }
    }
  }
}

function paintFoot(g, leg, far) {
  if (!leg || !leg.foot) return;
  const f = leg.foot;
  const col = far ? C.footFar : C.footNear;
  const hi = far ? C.legFar : C.legNear;
  if (Array.isArray(f.outline)) {
    const c = f.ankleBase ?? {x: 0, y: 0};
    const outline = f.outline.map((q) => ({x: c.x + (q.x - c.x) * 1.38, y: c.y + (q.y - c.y) * 1.38 + 0.8}));
    paintedMass(g, outline, {
      fill: col,
      colors: [C.footFar, col, hi],
      seed: far ? 'foot-far' : 'foot-near', step: 4.2, angle: 0.1, alpha: 0.42,
      length: [4, 10], width: [1, 2.4], toneFn: () => 0.5,
      outline: C.contour, outlineW: 1.8, amp: 0, contourPasses: 1,
    });
  }
  // 蹼的 3 道趾骨 + 爪子
  paintStroke(g, f.ankleBase.x, f.ankleBase.y, f.toeA.x, f.toeA.y, 1.2, C.contour, 0.55);
  paintStroke(g, f.ankleBase.x, f.ankleBase.y, f.toeB.x, f.toeB.y, 1.0, C.contour, 0.45);
  paintStroke(g, f.ankleBase.x, f.ankleBase.y, f.toeC.x, f.toeC.y, 1.0, C.contour, 0.4);
  if (f.clawA) {
    paintDot(g, f.clawA.x, f.clawA.y, 1.3, C.contour, 0.9);
    paintAt(g, f.clawA.x, f.clawA.y, 0.12, 4.0, 0, 1.2, C.contour, null, 0.8);
  }
  if (f.clawB) {
    paintDot(g, f.clawB.x, f.clawB.y, 1.1, C.contour, 0.8);
    paintAt(g, f.clawB.x, f.clawB.y, 0.0, 3.4, 0, 1.0, C.contour, null, 0.7);
  }
}

function paintLeg(g, leg, far, lt, ww) {
  if (!leg) return;
  const col = far ? C.legFar : C.legNear;
  const hi = far ? C.footFar : C.footNear;
  const amp = 1.2 * ww;
  // 大腿（深紫描边 + 暖赭主体）
  const thA = Math.atan2(leg.knee.y - leg.hip.y, leg.knee.x - leg.hip.x);
  const thL = Math.hypot(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y) * 1.02;
  paintAt(g, leg.hip.x, leg.hip.y, thA, thL, 1.4, (far ? 10.5 : 14.5) + 3.4, C.contour, null, 0.82);
  paintAt(g, leg.hip.x, leg.hip.y, thA, thL, 1.2, far ? 10.5 : 14.5, col, far ? null : C.crestHi, 0.98);
  // 小腿
  const shA = Math.atan2(leg.ankle.y - leg.knee.y, leg.ankle.x - leg.knee.x);
  const shL = Math.hypot(leg.ankle.x - leg.knee.x, leg.ankle.y - leg.knee.y) * 1.02;
  paintAt(g, leg.knee.x, leg.knee.y, shA, shL, 0.9, (far ? 7.2 : 9.6) + 2.8, C.contour, null, 0.78);
  paintAt(g, leg.knee.x, leg.knee.y, shA, shL, 0.8, far ? 7.2 : 9.6, col, far ? null : C.body3, 0.98);
  // 关节：一圈深色腱鞘 + 亮骨点，让"腿"不会读成车架管
  paintArc(g, leg.knee.x, leg.knee.y, far ? 5.6 : 7.0, 0, TAU, 2.0, C.contour, 0.75);
  paintDot(g, leg.knee.x, leg.knee.y, far ? 4.2 : 5.2, col, 0.95);
  paintDot(g, leg.knee.x - 0.8, leg.knee.y - 0.8, far ? 1.4 : 1.8, hi, 0.8);
  // 髋部的几根大腿羽
  if (!far) {
    for (let k = 0; k < 4; k++) {
      paintAt(g, leg.hip.x - 4 + k * 5, leg.hip.y + 4, 0.9 + k * 0.18, 12 + 4 * (k % 2), 1, 1.8,
        k % 2 ? C.body2 : C.body3, null, 0.55);
    }
  }
  // 腿上的两笔鳞片
  paintAt(g, lerp(leg.knee.x, leg.ankle.x, 0.45), lerp(leg.knee.y, leg.ankle.y, 0.45), 0.3, 8, 1,
    1.2, C.contour, null, 0.35);
  paintFoot(g, leg, far);
  // 尖叫时腿部绷紧的两笔
  if (!far && amp > 0.2) {
    paintAt(g, leg.hip.x, leg.hip.y + 4, 0.5, 10, 1, 1.0, C.crestHi, null, 0.2);
  }
}

// ---------------------------------------------------------------------------
// 轮廓外的光晕 / 最后罩染
// ---------------------------------------------------------------------------
function paintAura(g, p, lt, scream) {
  if (scream < 0.12) return;
  const pts = [
    {x: p.head.x + 10, y: p.head.y - 8}, {x: p.shoulder.x + 22, y: p.shoulder.y - 10},
    {x: p.hip.x + 42, y: p.hip.y - 20}, {x: p.hip.x + 20, y: p.hip.y + 24},
    {x: p.shoulder.x + 30, y: p.shoulder.y + 20}, {x: p.head.x + 20, y: p.head.y + 30},
  ];
  for (let k = 0; k < 5; k++) {
    const off = 4 + k * 7;
    const ring = pts.map((q, i) => ({x: q.x + off * Math.sin(i * 1.7 + lt), y: q.y + off * 0.4 * Math.cos(i * 1.2 + lt)}));
    strokePoly(g, ring, 1.2, k % 2 ? C.crestHi : C.aura2, 0.10 + 0.10 * scream, true);
  }
  // 身体右下的一小块冷紫反光，避免鹈鹕从背景里"浮"出来
  paintAt(g, p.hip.x + 8, p.hip.y + 22, 0.2, 40, 3, 3.2, C.violet1, null, 0.16);
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
export function drawExpressionistRider(g, pose, ctx) {
  if (!pose || !pose.pelican || !pose.bike) return;
  const p = pose.pelican;
  const lt = num(ctx?.localT, 0);
  const localX = num(ctx?.localX, pose.origin?.x ?? 750);
  const scream = screamAt(lt);
  const ww = wobbleWeight(localX);

  // ① 尖叫声场（在骑手后面，穿过天空与桥栏）
  drawScreamField(g, pose, lt, scream);

  // ② 地面湿影
  const bike = pose.bike;
  if (bike.rearWheel && bike.frontWheel) {
    const gx = (bike.rearWheel.x + bike.frontWheel.x) / 2;
    const gy = Math.max(bike.rearWheel.y + bike.rearWheel.r, bike.frontWheel.y + bike.frontWheel.r) + 1.5;
    g.save();
    g.globalAlpha = 0.38;
    g.fillStyle = C.figShadow;
    g.beginPath();
    g.ellipse(gx, gy, 96 + 8 * scream, 8.5 + 2 * scream, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    for (let i = 0; i < 13; i++) {
      paintAt(g, gx - 82 + i * 13.5, gy + 1.2 + 2.2 * H('shadow-y', i, 0),
        (H('shadow-a', i, 1) - 0.5) * 0.10, 16 + 30 * H('shadow-l', i, 2), 0.8,
        1.8 + 2.0 * H('shadow-w', i, 3), i % 3 === 0 ? C.violet1 : C.figShadow, null, 0.24);
    }
    g.restore();
  }

  // ③ 远侧翅膀 / 腿
  paintWing(g, p.wingFar, true, p, lt, ww, scream);
  paintLeg(g, p.legFar, true, lt, ww);

  // ④ 自行车
  paintBike(g, pose, lt, localX, scream);

  // ⑤ 尾羽 / 身体 / 颈 / 头 / 喙
  paintTail(g, p, ww, scream);
  paintBody(g, p, lt, ww, scream);
  paintNeck(g, p, lt, ww, scream);
  paintHead(g, p, lt, ww, scream);
  paintBeak(g, p, lt, ww, scream);

  // ⑥ 近侧腿 / 翅膀
  paintLeg(g, p.legNear, false, lt, ww);
  paintWing(g, p.wingNear, false, p, lt, ww, scream);

  // ⑦ 光晕 / 罩染
  paintAura(g, p, lt, scream);
  g.globalAlpha = 1;
}

export default drawExpressionistRider;
