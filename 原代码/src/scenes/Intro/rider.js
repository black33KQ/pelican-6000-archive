// Intro · 图一里的鹈鹕骑手：铜版线描 → 手工着色 → 活过来。
//
// 全部关节严格取自舞台传入的 pose（已是版块坐标，含双轮接地拟合），
// 不调用中性木偶、不做任何整体位移/缩放/换肤。线条语言是"铜版"：
// 细而干的轮廓、成组排线、少量手工着色（车架酒红、喙腿赭黄、喉囊珊瑚）。
//
// localT 0–1.15  : 纯线描（作图纸辅助线 + 印偏重影 + 密集排线）
// localT 1.15–2.5: 着色一层层染上去，排线退去，辅助线消失
// localT 3.0 之后: 尘点、速度线、羽毛轻颤、眨眼——它活了
import {COLOR, SEED, BEAT} from './palette.js';
import {
  TAU, clamp01, clamp, lerp, smoothstep01, pulseAt, rgba, ribbonSides,
} from './mathx.js';
import {
  polyPath, fillPoly, strokePoly, taperStroke, taperAlong, etchLine, hatchPoly,
  stipple, dot, ring, softBlob, paperHalo,
} from './ink.js';
import {hashUnit, hashSigned} from '../../kit/prng.js';

const INK = COLOR.ink.black;
const INK_SOFT = COLOR.ink.soft;
const PAPER = COLOR.paper.hi;
const W = COLOR.wash;

// ---------------------------------------------------------------------------
// Time envelopes
// ---------------------------------------------------------------------------
export function activationAt(localT) {
  return smoothstep01((localT - 1.15) / 1.35);
}

function blinkAt(localT) {
  let k = 0;
  for (const c of BEAT.blink) {
    const d = Math.abs(localT - c);
    if (d < BEAT.blinkHalf) k = Math.max(k, 1 - d / BEAT.blinkHalf);
  }
  return k;
}

// ---------------------------------------------------------------------------
// Small geometry helpers
// ---------------------------------------------------------------------------
function ptsOf(v) {
  return Array.isArray(v) ? v.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)) : [];
}

function closedPath(g, pts) {
  return polyPath(g, pts, true);
}

function inkContour(g, pts, width, alpha, echo = 0) {
  if (!pts || pts.length < 2) return;
  strokePoly(g, pts, {color: INK, alpha, width});
  if (echo > 0.05) {
    strokePoly(g, pts.map((p) => ({x: p.x + echo, y: p.y + echo * 0.7})), {
      color: INK, alpha: alpha * 0.26, width: width * 0.8,
    });
  }
}

function washFill(g, pts, color, alpha, echo = 0) {
  if (!pts || pts.length < 3) return;
  if (echo > 0.05) fillPoly(g, pts.map((p) => ({x: p.x - echo * 0.5, y: p.y - echo * 0.4})), color, alpha * 0.45);
  fillPoly(g, pts, color, alpha);
}

function shadeIn(g, pts, seed, alpha, step = 3.6, angle = 0.75) {
  if (!pts || pts.length < 3 || alpha <= 0.01) return;
  hatchPoly(g, pts, {
    angle, step, width: 0.55, color: INK, alpha, seed, breakChance: 0.22,
  });
}

// ---------------------------------------------------------------------------
// Construction / registration (only while dormant)
// ---------------------------------------------------------------------------
function drawConstruction(g, pose, a) {
  const k = (1 - a) ** 1.2;
  if (k <= 0.02) return;
  const alpha = 0.16 * k;
  const rear = pose.bike.rearWheel;
  const front = pose.bike.frontWheel;
  for (const w of [rear, front]) {
    if (!w) continue;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = INK_SOFT;
    g.lineWidth = 0.55;
    g.beginPath();
    g.arc(w.x, w.y, w.r + 8, 0, TAU);
    g.stroke();
    g.restore();
    // 十字
    g.save();
    g.globalAlpha = alpha * 0.9;
    g.strokeStyle = INK_SOFT;
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(w.x - w.r - 12, w.y);
    g.lineTo(w.x + w.r + 12, w.y);
    g.moveTo(w.x, w.y - w.r - 12);
    g.lineTo(w.x, w.y + w.r + 12);
    g.stroke();
    g.restore();
  }
  // 车把中心到地面的铅垂构造线 + 一句话的"作图纸"横线
  const bb = pose.bike.bottomBracket;
  if (bb) {
    g.save();
    g.globalAlpha = alpha * 0.6;
    g.strokeStyle = INK_SOFT;
    g.lineWidth = 0.45;
    g.beginPath();
    g.moveTo(bb.x, bb.y - 40);
    g.lineTo(bb.x, pose.origin.y + 4);
    g.stroke();
    g.restore();
  }
  // 座垫上的一条水平辅助
  if (pose.bike.seat) {
    g.save();
    g.globalAlpha = alpha * 0.5;
    g.strokeStyle = INK_SOFT;
    g.lineWidth = 0.45;
    g.beginPath();
    g.moveTo(pose.bike.seat.x - 40, pose.bike.seat.y + 6);
    g.lineTo(pose.bike.seat.x + 50, pose.bike.seat.y + 6);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Dust, speed lines
// ---------------------------------------------------------------------------
function drawDust(g, pose, ctx, a) {
  const rear = pose.bike.rearWheel;
  if (!rear) return;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 3;
  const speed = clamp01(Number.isFinite(ctx?.speedRatio) ? ctx.speedRatio : 0.5);
  const strength = clamp01(speed * 1.25) * (0.25 + 0.75 * a);
  const groundY = rear.y + rear.r;
  // 尘团：从轮后向后飘、变大、变淡
  for (let i = 0; i < 7; i++) {
    const age = ((localT * 0.78 + i * 0.137) % 1 + 1) % 1;
    const ahead = (i / 7) * 1.1;
    const x = rear.x - 12 - age * (26 + 44 * speed) - ahead * 6;
    const y = groundY - 2 - age * (4 + 14 * speed);
    const r = 2.4 + age * (5 + 9 * speed);
    const alpha = (0.17 * (1 - age) ** 1.4 * strength);
    if (alpha <= 0.005) continue;
    softBlob(g, x, y, r * 1.35, r * 0.62, -0.1, INK_SOFT, alpha);
  }
  // 飞起的墨屑
  for (let i = 0; i < 5; i++) {
    const age = ((localT * 1.35 + i * 0.21) % 1 + 1) % 1;
    const x = rear.x - 10 - age * 34;
    const y = groundY - 4 - age * 20 - hashUnit(SEED.dust + '/y', i, 1) * 10;
    dot(g, x, y, 0.55 + 0.7 * (1 - age), INK, 0.24 * (1 - age) * strength);
  }
  // 接地影
  for (const wheel of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    if (!wheel) continue;
    softBlob(g, wheel.x, wheel.y + wheel.r + 1.1, wheel.r * 0.6, 2.2, 0, INK, 0.16 + 0.08 * a);
  }
  // 速度线（只在醒来之后，且越过 3 s）
  const sp = clamp01((localT - 3.0) / 0.6) * clamp01(speed * 1.4);
  if (sp > 0.02) {
    for (let i = 0; i < 4; i++) {
      const y = groundY - 42 - i * 34 - hashUnit(SEED.dust + '/sy', i, 2) * 8;
      const len = 18 + hashUnit(SEED.dust + '/sl', i, 3) * 34;
      const x = rear.x - 26 - hashUnit(SEED.dust + '/sx', i, 4) * 16;
      taperStroke(g, [{x, y}, {x: x - len * 0.6, y: y + 0.8}, {x: x - len, y: y + 1.6}], {
        w0: 1.5, w1: 0.25, color: INK, alpha: 0.16 * sp,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------
function drawWheel(g, w, a, seed) {
  if (!w) return;
  const r = w.r;
  const inkA = 0.62 + 0.24 * a;
  // 轮外一圈很淡的压痕
  ring(g, w.x, w.y, r + 1.4, 1.2, INK, 0.08, 'multiply');
  // 胎
  ring(g, w.x, w.y, r - 1.8, 3.6, INK, inkA);
  ring(g, w.x, w.y, r - 4.6, 0.9, INK, inkA * 0.55);
  // 轮圈
  ring(g, w.x, w.y, r - 7.4, 1.25, INK, inkA * 0.8);
  ring(g, w.x, w.y, r - 9.2, 0.55, INK, inkA * 0.45);
  // 胎面小齿
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * TAU;
    const x0 = w.x + Math.cos(ang) * (r - 2.6);
    const y0 = w.y + Math.sin(ang) * (r - 2.6);
    const x1 = w.x + Math.cos(ang) * (r - 0.5);
    const y1 = w.y + Math.sin(ang) * (r - 0.5);
    etchLine(g, {x: x0, y: y0}, {x: x1, y: y1}, {
      color: INK, alpha: 0.2 * (0.6 + 0.4 * a), width: 0.55, seed: seed + '/tread' + i, jitter: 0.05, breakChance: 0.2,
    });
  }
  // 辐条
  for (let i = 0; i < 12; i++) {
    const ang = (w.angle || 0) + (i / 12) * TAU;
    const x0 = w.x + Math.cos(ang) * 6.2;
    const y0 = w.y + Math.sin(ang) * 6.2;
    const x1 = w.x + Math.cos(ang) * (r - 9.6);
    const y1 = w.y + Math.sin(ang) * (r - 9.6);
    taperStroke(g, [{x: x0, y: y0}, {x: (x0 + x1) / 2, y: (y0 + y1) / 2}, {x: x1, y: y1}], {
      w0: 1.35, w1: 0.4, color: INK, alpha: 0.44 + 0.16 * a,
    });
  }
  // 花鼓
  dot(g, w.x, w.y, 5.4, INK, 0.8);
  dot(g, w.x - 0.6, w.y - 0.6, 2.1, PAPER, 0.9);
  ring(g, w.x, w.y, 6.4, 0.6, INK, 0.5);
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
function drawFrame(g, pose, a) {
  const bike = pose.bike;
  const frameA = a * 0.9;
  // 酒红车架：先铺一层比墨线更宽的色，再压墨线
  for (const t of bike.tubes || []) {
    if (!t || !t.a || !t.b) continue;
    const w = Math.max(2.2, (t.w || 4) * 1.25 + 0.8);
    if (frameA > 0.02) {
      taperStroke(g, [t.a, t.b], {w0: w + 3.4, w1: w * 0.9 + 3.4, color: W.frame, alpha: 0.82 * frameA});
    }
    taperStroke(g, [t.a, t.b], {w0: w, w1: w * 0.86, color: INK, alpha: 0.66 + 0.2 * a});
    // 圆管高光
    const n = {x: -(t.b.y - t.a.y), y: t.b.x - t.a.x};
    const len = Math.hypot(n.x, n.y) || 1;
    const off = 1.2;
    taperStroke(g, [
      {x: t.a.x + (n.x / len) * off, y: t.a.y + (n.y / len) * off},
      {x: t.b.x + (n.x / len) * off, y: t.b.y + (n.y / len) * off},
    ], {w0: 0.9, w1: 0.7, color: PAPER, alpha: 0.32});
  }
  // 接头（套管）
  for (const [p, rr] of [[bike.bottomBracket, 3.6], [bike.seatCluster, 3.2], [bike.headTube, 3.0], [bike.headTubeTop, 2.8]]) {
    if (!p) continue;
    dot(g, p.x, p.y, rr, INK, 0.72);
    dot(g, p.x - 0.6, p.y - 0.6, rr * 0.34, PAPER, 0.55);
  }
  // 前叉
  if (bike.forkPath) {
    if (frameA > 0.02) taperStroke(g, bike.forkPath, {w0: 6.4, w1: 3.0, color: W.frame, alpha: 0.6 * frameA});
    taperStroke(g, bike.forkPath, {w0: 4.2, w1: 2.2, color: INK, alpha: 0.72});
  }
  // 车把
  if (bike.barPath) {
    if (frameA > 0.02) taperStroke(g, bike.barPath, {w0: 7.4, w1: 4.6, color: W.frameDeep, alpha: 0.55 * frameA});
    taperStroke(g, bike.barPath, {w0: 3.6, w1: 2.2, color: INK, alpha: 0.78});
    // 把套
    if (bike.gripEnd && bike.handlebarGrip) {
      taperStroke(g, [bike.handlebarGrip, bike.gripEnd], {w0: 5.6, w1: 4.2, color: INK, alpha: 0.82});
      dot(g, bike.gripEnd.x, bike.gripEnd.y, 2.4, INK, 0.6);
    }
  }
  // 座垫
  if (bike.saddleRear && bike.saddleNose) {
    const s = bike;
    const seatPoly = [
      {x: s.saddleRear.x, y: s.saddleRear.y},
      {x: s.saddleRear.x + 6, y: s.saddleRear.y - 6},
      {x: s.saddleTop.x, y: s.saddleTop.y - 7},
      {x: s.saddleNose.x, y: s.saddleNose.y},
      {x: s.saddleNose.x - 2, y: s.saddleNose.y + 6},
      {x: s.saddleTop.x, y: s.saddleTop.y + 3},
      {x: s.saddleRear.x + 2, y: s.saddleRear.y + 6},
    ];
    if (frameA > 0.02) fillPoly(g, seatPoly, W.frameDeep, 0.55 * frameA);
    fillPoly(g, seatPoly, INK, 0.1);
    strokePoly(g, seatPoly, {color: INK, alpha: 0.76, width: 1.5, closed: true});
    shadeIn(g, [
      {x: s.saddleRear.x, y: s.saddleRear.y}, {x: s.saddleNose.x, y: s.saddleNose.y},
      {x: s.saddleNose.x, y: s.saddleNose.y + 5}, {x: s.saddleRear.x, y: s.saddleRear.y + 6},
    ], SEED.rider + '/saddle', 0.12 * (0.4 + 0.6 * a), 2.4, 0.35);
  }
  // 链盘
  if (bike.chainring) {
    const cr = bike.chainring;
    ring(g, cr.x, cr.y, cr.r, 1.6, INK, 0.68);
    ring(g, cr.x, cr.y, cr.r - 3, 0.6, INK, 0.34);
    for (let i = 0; i < 14; i++) {
      const ang = (cr.angle || 0) + (i / 14) * TAU;
      dot(g, cr.x + Math.cos(ang) * (cr.r + 1.2), cr.y + Math.sin(ang) * (cr.r + 1.2), 0.9, INK, 0.5);
    }
    dot(g, cr.x, cr.y, 2.4, INK, 0.7);
  }
  // 链条
  if (bike.chain && bike.chain.points && bike.chain.points.length) {
    const cp = bike.chain.points;
    for (let i = 0; i < cp.length; i += 2) {
      dot(g, cp[i].x, cp[i].y, 0.85, INK, 0.5);
    }
    if (bike.chain.top && bike.chain.top.length === 2) {
      inkLineLocal(g, bike.chain.top[0], bike.chain.top[1], 0.45, 0.55, 0.2);
    }
    if (bike.chain.bottom && bike.chain.bottom.length === 2) {
      inkLineLocal(g, bike.chain.bottom[0], bike.chain.bottom[1], 0.45, 0.55, 0.2);
    }
  }
  // 近侧曲柄与踏板（远侧由 drawEtchedRider 在车架之前画）
  drawCrank(g, bike.crankArmNear, bike.pedalPlatformNear, a, true);
}

function inkLineLocal(g, a, b, alpha, width, bow) {
  etchLine(g, a, b, {
    color: INK, alpha, width, seed: SEED.rider + '/l' + Math.round(a.x) + Math.round(b.x), bow, jitter: 0.3, breakChance: 0.2,
  });
}

function drawCrank(g, arm, platform, a, near) {
  if (!arm || !arm.a || !arm.b) return;
  const alpha = near ? 0.78 : 0.46;
  taperStroke(g, [arm.a, arm.b], {w0: near ? 3.6 : 2.8, w1: near ? 2.6 : 2.0, color: INK, alpha});
  if (platform) {
    // 踏板面
    strokePoly(g, [platform.topA, platform.topB], {color: INK, alpha: alpha + 0.08, width: near ? 2.2 : 1.6});
    const y = platform.y;
    strokePoly(g, [
      {x: platform.x - platform.halfLen * 0.8, y: y + 1.2},
      {x: platform.x + platform.halfLen * 0.8, y: y + 1.2},
    ], {color: INK, alpha: 0.34, width: 0.7});
    // 踏板侧齿
    for (let i = -1; i <= 1; i++) {
      dot(g, platform.x + i * 3.4, y + 3.2, 0.7, INK, 0.3);
    }
  }
}

// ---------------------------------------------------------------------------
// Saddle bag (back half only; never crosses the seam plane)
// ---------------------------------------------------------------------------
function drawSaddleBag(g, pose, a) {
  const seat = pose.bike.seat;
  if (!seat) return;
  const cx = seat.x - 27;
  const cy = seat.y + 12;
  const w = 40;
  const h = 26;
  const pts = [];
  const n = 18;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    pts.push({
      x: cx + Math.cos(ang) * w * 0.5 * (1 + 0.06 * Math.sin(ang * 3)),
      y: cy + Math.sin(ang) * h * 0.5,
    });
  }
  g.save();
  // 帆布包
  fillPoly(g, pts, W.ochre, 0.34 + 0.4 * a);
  fillPoly(g, pts, INK, 0.06);
  strokePoly(g, pts, {color: INK, alpha: 0.66, width: 1.25, closed: true});
  // 上面的卷毯：两条同心弧 + 绑带
  const rollY = cy - h * 0.5 - 3.5;
  g.save();
  g.globalAlpha = 0.4 + 0.3 * a;
  g.fillStyle = W.rose;
  g.beginPath();
  g.ellipse(cx, rollY, w * 0.42, 5.2, 0, 0, TAU);
  g.fill();
  g.restore();
  strokePoly(g, [
    {x: cx - w * 0.42, y: rollY}, {x: cx, y: rollY - 4.6}, {x: cx + w * 0.42, y: rollY},
  ], {color: INK, alpha: 0.5, width: 0.9});
  for (let i = -1; i <= 1; i += 2) {
    strokePoly(g, [{x: cx + i * 9, y: rollY - 4}, {x: cx + i * 9.5, y: rollY + 4}], {
      color: INK, alpha: 0.5, width: 1.0,
    });
  }
  // 包盖
  strokePoly(g, [
    {x: cx - w * 0.46, y: cy - h * 0.18}, {x: cx - w * 0.2, y: cy - h * 0.34},
    {x: cx + w * 0.16, y: cy - h * 0.32}, {x: cx + w * 0.46, y: cy - h * 0.12},
  ], {color: INK, alpha: 0.55, width: 1.05});
  // 两条皮带 + 扣
  for (let i = -1; i <= 1; i += 2) {
    strokePoly(g, [
      {x: cx + i * 8, y: cy - h * 0.4}, {x: cx + i * 8.5, y: cy + h * 0.42},
    ], {color: INK, alpha: 0.5, width: 1.05});
    dot(g, cx + i * 8.2, cy + h * 0.22, 1.2, INK, 0.55);
  }
  // 一点垂下的带子
  taperStroke(g, [
    {x: cx + 7, y: cy + h * 0.42}, {x: cx + 9, y: cy + h * 0.62}, {x: cx + 7.5, y: cy + h * 0.72},
  ], {w0: 1.4, w1: 0.6, color: INK, alpha: 0.4});
  shadeIn(g, pts, SEED.rider + '/bag', 0.15, 3.2, 1.1);
  g.restore();
}

// ---------------------------------------------------------------------------
// Pelican
// ---------------------------------------------------------------------------
function drawTail(g, pel, a) {
  for (const f of pel.tail?.feathers || []) {
    if (!f.base || !f.ctrl || !f.tip) continue;
    taperStroke(g, [f.base, f.ctrl, f.tip], {
      w0: (f.width || 5) * 0.9, w1: 0.5, color: INK, alpha: 0.42 + 0.2 * a,
    });
    if (a > 0.15) {
      taperStroke(g, [f.base, f.ctrl, f.tip], {
        w0: (f.width || 5) * 0.45, w1: 0.2, color: W.creamDeep, alpha: 0.35 * a,
      });
    }
  }
}

function drawFarSide(g, pel, a) {
  if (!pel) return;
  // 远翅：更淡、更简
  const wf = pel.wingFar;
  if (wf && wf.outline) {
    fillPoly(g, wf.outline, W.creamDeep, 0.3 * a);
    strokePoly(g, wf.outline, {color: INK, alpha: 0.3 + 0.1 * a, width: 1.1, closed: true});
    for (const f of wf.primaries || []) {
      taperStroke(g, [f.base, f.ctrl, f.tip], {w0: (f.width || 4) * 0.9, w1: 0.3, color: INK, alpha: 0.26});
    }
  }
  // 远腿
  const leg = pel.legFar;
  if (leg && leg.hip && leg.knee && leg.ankle) {
    if (a > 0.1) {
      taperStroke(g, [leg.hip, leg.knee, leg.ankle], {w0: 6.2, w1: 3.4, color: W.ochreDeep, alpha: 0.4 * a});
    }
    taperStroke(g, [leg.hip, leg.knee, leg.ankle], {w0: 4.2, w1: 2.4, color: INK, alpha: 0.42});
    if (leg.foot && leg.foot.outline) {
      fillPoly(g, leg.foot.outline, W.ochre, 0.3 * a);
      strokePoly(g, leg.foot.outline, {color: INK, alpha: 0.34, width: 0.9, closed: true});
    }
  }
}

function drawBody(g, pel, a) {
  const body = pel.body;
  if (!body) return;
  const pts = body.smooth && body.smooth.length ? body.smooth : body.outline;
  const bx = pel.hip.x;
  const by = pel.hip.y;
  // 身体：奶油白填色（睡着时也有纸白底，否则排线会从鸟身里穿过去）
  washFill(g, pts, W.cream, 0.18 + 0.68 * a);
  if (a > 0.02) {
    g.save();
    if (closedPath(g, pts)) g.clip();
    // 腹部暗面（靠近车座/腿的一侧）
    softBlob(g, bx - 2, by + 26, 92, 48, -0.12, W.eyeshade, 0.18 + 0.26 * a);
    // 肩后暗面（近翅根下面）
    softBlob(g, pel.shoulder.x + 2, pel.shoulder.y + 34, 64, 34, -0.32, W.creamDeep, 0.16 + 0.2 * a);
    // 背脊受光
    softBlob(g, bx + 6, by - 52, 72, 30, -0.25, '#FFF6E0', 0.3 + 0.2 * a);
    // 腹部短排线：只压最低处的暗面，几笔就够（不横穿整只鸟）
    for (let i = 0; i < 3; i++) {
      const yy = by + 18 + i * 7.5;
      const cx = bx - 14 + i * 6;
      const half = 22 + i * 5;
      strokePoly(g, [
        {x: cx - half, y: yy},
        {x: cx, y: yy + 3.2},
        {x: cx + half * 0.8, y: yy + 0.8},
      ], {color: INK, alpha: (0.075 * (1 - a) + 0.035) * (0.7 + 0.3 * hashUnit(SEED.rider + '/bh', i, 1)), width: 0.55});
    }
    g.restore();
  }
  // 轮廓（铜版线略粗一点，跨缝时更稳）
  inkContour(g, pts, 1.95, 0.64 + 0.2 * a, (1 - a) * 0.7);
  // 背线
  if (body.backLine) {
    taperStroke(g, body.backLine, {w0: 2.6, w1: 0.9, color: INK, alpha: 0.58 + 0.18 * a});
    if (a > 0.15) {
      taperStroke(g, body.backLine.map((p) => ({x: p.x, y: p.y - 2.2})), {
        w0: 1.4, w1: 0.4, color: PAPER, alpha: 0.32 * a,
      });
    }
  }
  // 覆羽 / 肩羽：稀疏长笔（不画成条纹衬衫）
  for (let r = 0; r < (body.featherRows || []).length; r += 2) {
    const row = body.featherRows[r];
    for (let i = 0; i < (row.items || []).length; i += 2) {
      const f = row.items[i];
      if (!f.base || !f.ctrl || !f.tip) continue;
      taperStroke(g, [f.base, f.ctrl, f.tip], {
        w0: (f.width || 5) * 0.72, w1: 0.25, color: INK, alpha: 0.09 + 0.06 * a,
      });
    }
  }
  for (const s of body.scapulars || []) {
    if (!s.base) continue;
    taperStroke(g, [s.base, s.ctrl, s.tip], {w0: (s.width || 5) * 0.7, w1: 0.25, color: INK, alpha: 0.11});
  }
  // 胸前一道受光
  if (a > 0.12) {
    taperStroke(g, [
      {x: pel.shoulder.x - 24, y: pel.shoulder.y + 20},
      {x: pel.shoulder.x - 12, y: pel.shoulder.y + 42},
      {x: pel.hip.x + 4, y: pel.hip.y + 24},
    ], {w0: 8, w1: 1.5, color: PAPER, alpha: 0.4 * a});
  }
}

function drawNeck(g, pel, a) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || !nd.widths) return;
  const {left, right} = ribbonSides(nd.path, nd.widths);
  const band = left.concat(right.slice().reverse());
  washFill(g, band, W.cream, 0.22 + 0.64 * a);
  strokePoly(g, left, {color: INK, alpha: 0.6 + 0.18 * a, width: 1.45});
  strokePoly(g, right, {color: INK, alpha: 0.46 + 0.16 * a, width: 1.15});
  // 颈背阴影：沿背线内侧压一道，给出圆管的体积
  g.save();
  if (polyPath(g, band, true)) {
    g.clip();
    for (let i = 0; i < 9; i++) {
      const idx = Math.min(nd.path.length - 1, 1 + i * 2);
      const p = nd.path[idx];
      const w = nd.widths[Math.min(nd.widths.length - 1, idx)];
      strokePoly(g, [
        {x: p.x - w * 0.18, y: p.y - w * 0.5},
        {x: p.x - w * 0.4, y: p.y + w * 0.42},
      ], {color: INK, alpha: 0.12 + 0.07 * a, width: 0.9});
    }
    g.restore();
  }
  // 颈前受光
  if (a > 0.1) {
    strokePoly(g, nd.path.map((p, i) => {
      const w = nd.widths[Math.min(nd.widths.length - 1, i)];
      return {x: p.x + w * 0.22, y: p.y};
    }), {color: PAPER, alpha: 0.3 * a, width: 1.6});
  }
  // 颈羽
  for (const cv of nd.coverts || []) {
    taperStroke(g, [cv.base, cv.ctrl, cv.tip], {w0: cv.width || 3, w1: 0.25, color: INK, alpha: 0.24});
  }
}

function drawHead(g, pel, a, localT) {
  const hd = pel.headDetail;
  if (!hd) return;
  const pts = hd.smooth && hd.smooth.length ? hd.smooth : hd.outline;
  washFill(g, pts, W.cream, 0.24 + 0.66 * a);
  if (a > 0.02) {
    g.save();
    if (closedPath(g, pts)) {
      g.clip();
      softBlob(g, pel.head.x - 2, pel.head.y + 13, 26, 12, 0.15, W.eyeshade, 0.2 + 0.2 * a);
      g.restore();
    }
  }
  inkContour(g, pts, 1.5, 0.64 + 0.18 * a);
  const eye = hd.eye;
  if (!eye) return;
  const blink = blinkAt(localT);
  if (blink > 0.4) {
    // 闭眼：一道很轻的弧 + 两点睫毛
    strokePoly(g, [
      {x: eye.x - eye.r * 0.9, y: eye.y + 0.4},
      {x: eye.x, y: eye.y + eye.r * 0.6},
      {x: eye.x + eye.r * 0.9, y: eye.y},
    ], {color: INK, alpha: 0.6, width: 1.1});
    dot(g, eye.x + 1, eye.y + eye.r * 0.9, 0.7, INK, 0.35);
    return;
  }
  dot(g, eye.x, eye.y, eye.r * 1.3, W.cream, 0.75);
  ring(g, eye.x, eye.y, eye.r * 1.12, 0.55, INK, 0.42);
  dot(g, eye.x + 0.8, eye.y + 0.3, eye.r * 0.74, INK, 0.88);
  dot(g, eye.x - 0.8, eye.y - 1.3, eye.r * 0.22, PAPER, 0.9);
  // 眼周的暖影（着色后）
  if (a > 0.2) {
    dot(g, eye.x + 2.4, eye.y + eye.r * 1.5, 2.4, W.rose, 0.2 * a);
  }
}

function drawBeak(g, pel, a) {
  const bd = pel.beakDetail;
  if (!bd) return;
  const pouch = bd.pouch;
  // 喉囊（造型上略微垂一点，让"鹈鹕"一眼可读；关节位置不变）
  const pouchPts = pouch && pouch.outline
    ? pouch.outline.map((p) => ({x: p.x, y: pouch.y + (p.y - pouch.y) * 1.16}))
    : null;
  if (pouchPts) {
    washFill(g, pouchPts, W.rose, 0.18 + 0.56 * a);
    strokePoly(g, pouchPts, {color: W.roseDeep, alpha: 0.46 + 0.2 * a, width: 1.25, closed: true});
    // 袋内折痕
    g.save();
    if (polyPath(g, pouchPts, true)) {
      g.clip();
      for (let i = 0; i < 4; i++) {
        const y0 = pouch.y - pouch.ry * 0.4 + i * pouch.ry * 0.28;
        strokePoly(g, [
          {x: pouch.x - pouch.rx * 0.5, y: y0},
          {x: pouch.x, y: y0 + 2.2},
          {x: pouch.x + pouch.rx * 0.5, y: y0 + 0.8},
        ], {color: INK, alpha: 0.16, width: 0.7});
      }
      stipple(g, {
        x0: pouch.x - pouch.rx * 0.5, x1: pouch.x + pouch.rx * 0.5,
        y0: pouch.y - pouch.ry * 0.3, y1: pouch.y + pouch.ry * 0.6,
      }, {count: 22, r: 0.55, color: INK, alpha: 0.14, seed: SEED.rider + '/pouch'});
      g.restore();
    }
  }
  // 上喙
  if (bd.topOutline) {
    washFill(g, bd.topOutline, W.ochre, 0.04 + 0.64 * a);
    strokePoly(g, bd.topOutline, {color: INK, alpha: 0.66 + 0.18 * a, width: 1.35, closed: true});
  }
  if (bd.ridge) {
    taperStroke(g, bd.ridge, {w0: 2.0, w1: 0.7, color: INK, alpha: 0.52});
  }
  if (bd.gape) {
    strokePoly(g, bd.gape, {color: INK, alpha: 0.4, width: 0.8});
  }
  if (bd.hookTip) {
    dot(g, bd.hookTip.x, bd.hookTip.y, 1.7, INK, 0.8);
  }
  // 喙脊受光
  if (bd.ridge && a > 0.1) {
    taperStroke(g, bd.ridge.slice(1, Math.max(2, bd.ridge.length - 2)), {
      w0: 0.9, w1: 0.4, color: PAPER, alpha: 0.4 * a,
    });
  }
}

function flutter(tip, i, localT, a) {
  const k = (0.4 + 0.6 * a) * 1.4;
  return {
    x: tip.x + Math.sin(localT * 6.2 + i * 1.7) * k,
    y: tip.y + Math.cos(localT * 5.1 + i * 1.3) * k * 0.7,
  };
}

function drawCrest(g, pel, a, localT) {
  const crest = pel.crest;
  if (!crest) return;
  for (let i = 0; i < (crest.plumes || []).length; i++) {
    const p = crest.plumes[i];
    const tip = flutter(p.tip, i, localT, a);
    taperStroke(g, [p.base, p.ctrl, tip], {
      w0: (p.width || 4) * 0.9, w1: 0.4, color: INK, alpha: 0.5 + 0.2 * a,
    });
    if (a > 0.2) {
      taperStroke(g, [p.base, {x: (p.base.x + p.ctrl.x) / 2, y: (p.base.y + p.ctrl.y) / 2}, tip], {
        w0: 1.5, w1: 0.3, color: W.rose, alpha: 0.28 * a,
      });
    }
  }
}

function drawWing(g, wing, a, near, localT) {
  if (!wing || !wing.outline) return;
  const fillA = near ? 0.2 + 0.62 * a : 0.1 + 0.4 * a;
  washFill(g, wing.outline, near ? '#E7CFA4' : W.creamDeep, fillA);
  if (near) {
    g.save();
    if (closedPath(g, wing.outline)) {
      g.clip();
      softBlob(g, wing.wrist.x - 44, wing.wrist.y + 26, 82, 32, -0.3, W.ochre, 0.1 + 0.16 * a);
      softBlob(g, wing.shoulder.x + 6, wing.shoulder.y + 10, 42, 20, -0.4, W.creamDeep, 0.16);
      // 羽根投在身上的影：沿翼下缘一道，让翅膀"离开"身体
      strokePoly(g, wing.trailing || [], {color: INK, alpha: 0.16, width: 4.2});
      g.restore();
    }
  }
  inkContour(g, wing.outline, near ? 1.4 : 1.0, (near ? 0.58 : 0.34) + 0.15 * a);
  // 前缘 / 后缘
  if (wing.leading) {
    taperStroke(g, wing.leading, {w0: near ? 2.9 : 1.6, w1: 0.7, color: INK, alpha: near ? 0.68 : 0.3});
  }
  if (wing.trailing) {
    taperStroke(g, wing.trailing, {w0: near ? 1.7 : 1.2, w1: 0.5, color: INK, alpha: near ? 0.42 : 0.24});
  }
  // 覆羽
  for (const cv of wing.coverts || []) {
    if (!cv.base) continue;
    taperStroke(g, [cv.base, cv.ctrl, cv.tip], {
      w0: (cv.width || 4) * 0.8, w1: 0.3, color: INK, alpha: near ? 0.24 : 0.14,
    });
  }
  // 初级飞羽
  for (let i = 0; i < (wing.primaries || []).length; i++) {
    const f = wing.primaries[i];
    const tip = flutter(f.tip, i + 3, localT, a * 0.5);
    const out = {x: f.base.x + (tip.x - f.base.x) * (near ? 1.22 : 1.05), y: f.base.y + (tip.y - f.base.y) * (near ? 1.22 : 1.05)};
    taperStroke(g, [f.base, f.ctrl, out], {
      w0: (f.width || 4) * (near ? 1.15 : 0.8), w1: 0.25, color: INK, alpha: near ? 0.56 : 0.26,
    });
  }
  // 抓握的指羽（压在车把上）
  for (const f of wing.gripFeathers || []) {
    if (!f.base) continue;
    taperStroke(g, [f.base, f.ctrl, f.tip], {
      w0: (f.width || 4) * 1.35, w1: 0.4, color: INK, alpha: near ? 0.72 : 0.3,
    });
  }
  dot(g, wing.wrist.x, wing.wrist.y, near ? 2.6 : 1.8, INK, near ? 0.4 : 0.22);
}

function drawNearLeg(g, leg, a) {
  if (!leg || !leg.hip) return;
  if (a > 0.08) {
    taperStroke(g, [leg.hip, leg.knee, leg.ankle], {w0: 10.6, w1: 6.0, color: W.ochreDeep, alpha: 0.5 * a});
  }
  taperStroke(g, [leg.hip, leg.knee, leg.ankle], {
    w0: 7.6, w1: 4.2, color: INK, alpha: 0.56 + 0.16 * a,
  });
  if (a > 0.1) {
    taperStroke(g, [leg.hip, leg.knee, leg.ankle], {
      w0: 4.8, w1: 2.4, color: W.ochre, alpha: 0.56 * a,
    });
  }
  dot(g, leg.knee.x, leg.knee.y, 2.4, INK, 0.5);
  dot(g, leg.ankle.x, leg.ankle.y, 2.0, INK, 0.45);
  const foot = leg.foot;
  if (foot && foot.outline) {
    washFill(g, foot.outline, W.ochre, 0.2 + 0.55 * a);
    strokePoly(g, foot.outline, {color: INK, alpha: 0.62, width: 1.2, closed: true});
    // 趾 / 爪
    for (const [toe, claw] of [[foot.toeA, foot.clawA], [foot.toeB, foot.clawB], [foot.toeC, foot.clawC]]) {
      if (!toe) continue;
      taperStroke(g, [toe, claw || toe], {w0: 1.7, w1: 0.5, color: INK, alpha: 0.6});
    }
  }
}

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------
export function drawEtchedRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return 'Intro';
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 3;
  const a = activationAt(localT);
  const pel = pose.pelican;

  // 被擦拭过的版画留白：让活人从排线里浮出来
  const hip = pel.hip || {x: pose.origin?.x || 0, y: -180};
  paperHalo(g, hip.x + 8, hip.y - 70, 232, PAPER, 0.2 + 0.24 * a);
  // 3.0 s 的"点亮"：一圈很淡的暖光，只在一拍内
  const ign = pulseAt(localT, 3.02, 0.3);
  if (ign > 0.01) {
    softBlob(g, hip.x + 10, hip.y - 40, 150, 118, 0, W.rose, 0.07 * ign);
  }

  drawConstruction(g, pose, a);
  drawDust(g, pose, ctx, a);

  drawFarSide(g, pel, a);
  drawCrank(g, pose.bike.crankArmFar, pose.bike.pedalPlatformFar, a, false);

  drawWheel(g, pose.bike.rearWheel, a, 'rear');
  drawWheel(g, pose.bike.frontWheel, a, 'front');

  drawFrame(g, pose, a);
  drawSaddleBag(g, pose, a);
  drawTail(g, pel, a);
  drawBody(g, pel, a);
  drawNeck(g, pel, a);
  drawHead(g, pel, a, localT);
  drawBeak(g, pel, a);
  drawCrest(g, pel, a, localT);
  drawWing(g, pel.wingNear, a, true, localT);
  drawNearLeg(g, pel.legNear, a);

  return 'Intro';
}

export default drawEtchedRider;
