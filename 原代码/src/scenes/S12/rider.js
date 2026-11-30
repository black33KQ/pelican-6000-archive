// S12 · 星月夜 —— 厚涂笔触风格的鹈鹕与自行车
//
// v2 重建。上一版的鹈鹕是"白色椭圆 + 蓝色色块 + 橙色大三角"，身体、翼、颈、
// 喙、囊都是平涂；这一版改成真正的"短笔堆形"：
//   * 每个体块先铺一层暗底形（剪影），再在剪影内部用 5–7 档冷象牙/群青/珊瑚
//     短笔按羽毛走向铺满（clip + 笔触场），最后压轮廓短笔与亮脊；
//   * 颈、喙、囊、翼、尾、腿、蹼足分别用各自的走向与色阶，不再共用一块平色；
//   * 车轮用 40 笔胎侧、16 根辐条、八角星花鼓，再叠三条"星涡流光"弧，
//     弧的相位直接吃 wheel.angle（与夜空大涡同一个 dist 相位源）；
//   * 车架每根管 = 深群青底 + 钴蓝管身 + 柠檬黄脊线 + 黄铜接头。
//
// 【不是给默认木偶换色】本文件不调用中性骑手、不重解 solvePose：
// 它逐关节读取舞台传入的 pose（已经是本画幅坐标），只按本画风重画。
import {hashUnit} from '../../kit/ink/prng.js';
import {C} from './palette.js';
import {
  TAU, clamp, clamp01, lerp, bboxOf, principalAngle, clipPoly,
} from './geo.js';
import {paintAt, paintDot, paintArc, fillPoly, strokeSeg} from './strokes.js';

const H = (salt, i, k) => hashUnit('s12/rider/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function limbQuad(g, a, b, wa, wb, color, alpha) {
  if (!a || !b) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(a.x + nx * wa, a.y + ny * wa);
  g.lineTo(b.x + nx * wb, b.y + ny * wb);
  g.lineTo(b.x - nx * wb, b.y - ny * wb);
  g.lineTo(a.x - nx * wa, a.y - ny * wa);
  g.closePath();
  g.fill();
}

function brushSeg(g, a, b, w, color, hi, alpha, bend) {
  if (!a || !b) return;
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  paintAt(g, mx, my, Math.atan2(dy, dx), l, bend ?? 0, w, color, hi, alpha);
}

function paintFeather(g, f, w, color, hi, alpha) {
  if (!f || !f.base || !f.tip) return;
  const mx = (f.base.x + f.tip.x) * 0.5;
  const my = (f.base.y + f.tip.y) * 0.5;
  const dx = f.tip.x - f.base.x;
  const dy = f.tip.y - f.base.y;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const b = f.ctrl ? (f.ctrl.x - mx) * nx + (f.ctrl.y - my) * ny : 0;
  paintAt(g, mx, my, Math.atan2(dy, dx), l, b, w, color, hi, alpha);
}

/** 围绕包围盒中心缩放一组点（让身体/翅膀更饱满，但不改关节）。 */
function scalePoly(pts, k) {
  const bb = bboxOf(pts);
  return pts.map((p) => ({x: bb.cx + (p.x - bb.cx) * k, y: bb.cy + (p.y - bb.cy) * k}));
}

function brushOutline(g, pts, count, w, color, hi, alpha, step = 3) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const n = pts.length;
  for (let i = 0; i < count; i++) {
    const k = Math.min(n - 1, Math.round((i / Math.max(1, count - 1)) * (n - 1)));
    const a = pts[Math.max(0, k - step)];
    const b = pts[Math.min(n - 1, k + step)];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    paintAt(g, pts[k].x, pts[k].y, ang, 7 + (i % 3) * 3, (i % 2 - 0.5) * 3, w, color, hi, alpha);
  }
}

/**
 * 在一个剪影内部铺满短笔（clip + 网格 + 色阶）。
 * toneFn(u,v) 返回 0..1，0 = 最暗，1 = 最亮。
 */
function paintField(g, pts, o) {
  if (!Array.isArray(pts) || pts.length < 3) return;
  fillPoly(g, pts, o.base, o.baseAlpha ?? 0.99);
  g.save();
  clipPoly(g, pts);
  const bb = bboxOf(pts);
  const ang = typeof o.angle === 'number' ? o.angle : principalAngle(pts);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const hx = Math.max(1, bb.w / 2);
  const hy = Math.max(1, bb.h / 2);
  const step = o.step ?? 6;
  let i = 0;
  for (let yy = bb.y - step; yy <= bb.y + bb.h + step; yy += step) {
    for (let xx = bb.x - step; xx <= bb.x + bb.w + step; xx += step) {
      const jx = xx + (H(o.salt, i, 0) - 0.5) * step * 1.5;
      const jy = yy + (H(o.salt, i, 1) - 0.5) * step * 1.5;
      const u = ((jx - bb.cx) * ca + (jy - bb.cy) * sa) / hx;
      const v = (-(jx - bb.cx) * sa + (jy - bb.cy) * ca) / hy;
      let tone = o.tone(u, v, jx, jy, bb);
      tone = clamp01(tone + (H(o.salt, i, 2) - 0.5) * (o.jitter ?? 0.34));
      const idx = clamp(Math.round(tone * (o.colors.length - 1)), 0, o.colors.length - 1);
      const a = ang + (o.bend ?? 0) * Math.sin(u * 2.6 + v * 2.1) +
        (H(o.salt, i, 3) - 0.5) * (o.angleJitter ?? 0.32);
      const l = o.len[0] + (o.len[1] - o.len[0]) * H(o.salt, i, 4);
      const w = o.width[0] + (o.width[1] - o.width[0]) * H(o.salt, i, 5);
      paintAt(g, jx, jy, a, l, (H(o.salt, i, 6) - 0.5) * (o.curve ?? 4), w,
        o.colors[idx], o.ridge ? o.ridge[idx] : null,
        (o.alpha ?? 0.8) * (0.72 + 0.28 * H(o.salt, i, 7)));
      i++;
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 车轮
// ---------------------------------------------------------------------------
function paintWheel(g, wheel, lt, near) {
  if (!wheel) return;
  const {x, y, r, angle} = wheel;
  const inner = r - 10;
  // 外胎：实心环
  g.globalAlpha = 0.98;
  g.fillStyle = C.tyre;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.arc(x, y, inner, 0, TAU, true);
  g.fill();
  // 胎侧 40 笔
  for (let i = 0; i < 40; i++) {
    const t = angle + (i / 40) * TAU;
    const ca = Math.cos(t);
    const sa = Math.sin(t);
    paintAt(g, x + ca * (r - 2.4), y + sa * (r - 2.4), t + Math.PI / 2,
      (TAU * (r - 2.4)) / 40 * 1.1, 0.6, 2.2 + (i % 3) * 0.5,
      i % 4 === 0 ? C.tyreHi : i % 4 === 1 ? '#1B2030' : C.tyre,
      i % 7 === 0 ? '#3A4054' : null, 0.62 + 0.2 * (i % 3));
  }
  // 上缘的一道冷光
  for (let i = 0; i < 12; i++) {
    const t = 3.55 + i * 0.12;
    paintArc(g, x, y, r - 2, t, t + 0.09, 2.2, '#3A4054', 0.5);
  }
  // 轮圈：双线 + 20 段亮笔
  paintArc(g, x, y, r - 11.2, 0, TAU, 1.5, C.rim, 0.9);
  paintArc(g, x, y, r - 9.4, 0, TAU, 0.8, C.rimHi, 0.5);
  for (let i = 0; i < 20; i++) {
    const t = angle * 0.6 + (i / 20) * TAU;
    paintArc(g, x, y, r - 10.4, t, t + 0.10, 1.7, i % 2 ? C.rimHi : C.rim, 0.6);
  }
  // 16 根辐条
  for (let i = 0; i < 16; i++) {
    const t = angle + (i / 16) * TAU;
    const ca = Math.cos(t);
    const sa = Math.sin(t);
    const r1 = r - 13;
    paintAt(g, x + ca * (6 + r1) * 0.5, y + sa * (6 + r1) * 0.5, t, r1 - 6, 0.5,
      i % 4 === 0 ? 1.55 : 1.0,
      i % 4 === 0 ? C.rimHi : i % 4 === 1 ? C.sky2 : C.rim,
      null, i % 4 === 0 ? 0.8 : 0.55);
  }
  // 星涡流光：三条与夜空大涡同向的弧（相位吃 wheel.angle）
  const sp = angle * 0.9 + lt * 0.35;
  paintArc(g, x, y, r * 0.56, sp, sp + 4.1, 2.8, C.cobalt1, 0.34);
  paintArc(g, x, y, r * 0.72, -sp * 0.7 + 1.1, -sp * 0.7 + 4.7, 2.0, C.sky3, 0.30);
  paintArc(g, x, y, r * 0.88, sp * 1.25 + 2.2, sp * 1.25 + 3.5, 1.5, C.starLight, 0.26);
  // 轮缘上的黄色星点
  for (let i = 0; i < 5; i++) {
    const t = 2.1 + i * 1.15 + angle * 0.2;
    paintDot(g, x + Math.cos(t) * (r - 5), y + Math.sin(t) * (r - 5), 1.5, C.starLight, 0.6);
  }
  // 花鼓：八角小星
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU + angle;
    paintAt(g, x + Math.cos(t) * 3.4, y + Math.sin(t) * 3.4, t, 7.2, 0, 2.1,
      i % 2 === 0 ? C.starLight : C.brass, null, 0.9);
  }
  paintDot(g, x, y, 3.2, C.brassHi, 0.95);
  paintDot(g, x, y, 1.4, C.starCore, 0.95);
  if (!near) {
    paintDot(g, x, y, 5.5, C.frame0, 0.15);
  }
}

// ---------------------------------------------------------------------------
// 车架 / 传动 / 鞍
// ---------------------------------------------------------------------------
function paintTube(g, a, b, w) {
  if (!a || !b) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / l;
  const ny = dx / l;
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  limbQuad(g, a, b, w * 0.58, w * 0.58, C.frame1, 0.99);
  // 暗侧
  paintAt(g, mx + nx * w * 0.26, my + ny * w * 0.26, ang, l * 0.99, 0, w * 0.24, C.frame0, null, 0.65);
  // 亮侧 + 柠檬黄脊线
  paintAt(g, mx - nx * w * 0.22, my - ny * w * 0.22, ang, l * 0.99, 0, w * 0.42, C.frame2,
    C.frameHi, 0.85);
  // 高光的一小段（只在中段）
  paintAt(g, mx - nx * w * 0.16, my - ny * w * 0.16, ang, l * 0.5, 0, w * 0.16, C.frameHi, null, 0.55);
}

function paintBike(g, bike, lt) {
  if (!bike) return;
  paintWheel(g, bike.rearWheel, lt, false);
  paintWheel(g, bike.frontWheel, lt, false);

  // 后飞轮
  if (bike.cog) {
    paintArc(g, bike.cog.x, bike.cog.y, bike.cog.r, 0, TAU, 2.2, C.frame0, 0.9);
    for (let i = 0; i < 8; i++) {
      const t = bike.cog.angle + (i / 8) * TAU;
      paintAt(g, bike.cog.x + Math.cos(t) * bike.cog.r, bike.cog.y + Math.sin(t) * bike.cog.r,
        t, 3.0, 0, 1.5, C.rim, null, 0.7);
    }
  }
  // 车架
  const tubes = bike.tubes ?? [];
  for (const t of tubes) paintTube(g, t.a, t.b, Math.max(4.4, (t.w ?? 5) * 1.35));
  // 接头：黄铜点
  for (const j of [bike.bottomBracket, bike.seatCluster, bike.headTubeTop, bike.headTube, bike.stemClamp]) {
    if (!j) continue;
    paintDot(g, j.x, j.y, 2.6, C.brass, 0.95);
    paintDot(g, j.x - 0.6, j.y - 0.6, 1.1, C.brassHi, 0.95);
  }
  // 车把
  const bar = bike.barPath ?? [];
  for (let i = 1; i < bar.length; i++) {
    limbQuad(g, bar[i - 1], bar[i], 2.6, 2.6, i >= bar.length - 2 ? C.grip : C.frame1, 0.99);
    brushSeg(g, bar[i - 1], bar[i], 1.2, C.frame2, C.frameHi, 0.8, (i % 2 - 0.5) * 2);
  }
  if (bike.barApex) {
    paintDot(g, bike.barApex.x + 3, bike.barApex.y - 3, 2.0, C.brass, 0.9);
    paintDot(g, bike.barApex.x + 3.2, bike.barApex.y - 3.4, 0.8, C.starCore, 0.95);
  }
  // 车灯：挂在头管上方的一枚黄铜小灯（夜骑的点题）
  if (bike.headTubeTop) {
    const lx = bike.headTubeTop.x + 7;
    const ly = bike.headTubeTop.y - 12;
    limbQuad(g, {x: lx - 1, y: ly + 4}, {x: lx, y: ly - 4}, 3.4, 3.0, C.brass, 0.95);
    paintDot(g, lx, ly, 4.8, C.brassHi, 0.9);
    paintDot(g, lx, ly, 2.4, C.windowLit, 0.95);
    paintDot(g, lx, ly, 8, C.windowDeep, 0.1);
    paintAt(g, lx - 2, ly - 6, -1.2, 5, 0, 1.2, C.brass, null, 0.8);
  }
  // 鞍
  const sp = bike.seatPath ?? [];
  for (let i = 1; i < sp.length; i++) {
    limbQuad(g, sp[i - 1], sp[i], i === 1 ? 5.2 : 4.2, i === 1 ? 4.6 : 2.8, C.saddle0, 0.99);
    brushSeg(g, {x: sp[i - 1].x, y: sp[i - 1].y - 2.4}, {x: sp[i].x, y: sp[i].y - 2.4},
      2.4, C.saddle1, C.brassHi, 0.6, 1.4);
  }
  if (bike.saddleNose) paintDot(g, bike.saddleNose.x, bike.saddleNose.y - 2, 1.6, C.brass, 0.8);
  // 牙盘 + 齿点
  const ring = bike.chainring;
  if (ring) {
    paintArc(g, ring.x, ring.y, ring.r, 0, TAU, 2.6, C.brass, 0.92);
    paintArc(g, ring.x, ring.y, ring.r - 3, 0, TAU, 1.0, C.frame0, 0.6);
    for (let i = 0; i < 10; i++) {
      const t = ring.angle + (i / 10) * TAU;
      paintAt(g, ring.x + Math.cos(t) * ring.r, ring.y + Math.sin(t) * ring.r, t, 3.4, 0, 1.8,
        C.brassHi, null, 0.85);
    }
    paintDot(g, ring.x, ring.y, 4.0, C.brass, 0.8);
  }
  // 曲柄 / 脚踏
  const cn = bike.crankArmNear;
  const cf = bike.crankArmFar;
  if (cf) limbQuad(g, cf.a, cf.b, 1.8, 1.8, C.frame0, 0.85);
  if (cn) {
    limbQuad(g, cn.a, cn.b, 2.4, 2.4, C.frame2, 0.99);
    brushSeg(g, cn.a, cn.b, 1.1, C.frameHi, null, 0.6, 0);
  }
  for (const p of [bike.pedalPlatformFar, bike.pedalPlatformNear]) {
    if (!p) continue;
    limbQuad(g, p.topA, p.topB, 2.6, 2.6, C.tyre, 0.95);
    brushSeg(g, p.topA, p.topB, 1.0, C.rim, null, 0.8, 0);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      paintAt(g, lerp(p.topA.x, p.topB.x, u), lerp(p.topA.y, p.topB.y, u) - 1.2,
        0, 2.2, 0, 1.0, C.rimHi, null, 0.55);
    }
  }
  // 链条：沿 chain.points 的短笔链
  const ch = bike.chain;
  if (ch && Array.isArray(ch.points)) {
    for (let i = 1; i < ch.points.length; i += 1) {
      const a = ch.points[i - 1];
      const b = ch.points[i];
      paintAt(g, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, Math.atan2(b.y - a.y, b.x - a.x),
        Math.hypot(b.x - a.x, b.y - a.y) * 0.8, 0, 1.3,
        i % 3 === 0 ? C.brass : C.chain, null, 0.8);
    }
  }
  // 前叉
  const fork = bike.forkPath ?? [];
  for (let i = 1; i < fork.length; i++) {
    paintTube(g, fork[i - 1], fork[i], 5.0);
  }
  // 最后再压一层轮上的星涡流光（让轮子"包住"车架）
  for (const wh of [bike.rearWheel, bike.frontWheel]) {
    if (!wh) continue;
    const sp = wh.angle * 0.9 + lt * 0.35;
    paintArc(g, wh.x, wh.y, wh.r * 0.64, sp + 2.5, sp + 5.4, 1.5, C.sky3, 0.45);
    paintArc(g, wh.x, wh.y, wh.r * 0.8, -sp * 0.6, -sp * 0.6 + 2.0, 1.1, C.starLight, 0.28);
  }
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function paintBody(g, p) {
  const body = p.body;
  if (!body) return;
  const pts = scalePoly(body.smooth ?? body.outline, 1.10);
  const bb = bboxOf(pts);
  paintField(g, pts, {
    salt: 'body',
    base: C.pBody0,
    angle: p.torso ? p.torso.angle : principalAngle(pts),
    step: 6.4,
    len: [12, 26],
    width: [2.8, 5.2],
    curve: 4.5,
    bend: 0.20,
    angleJitter: 0.26,
    jitter: 0.30,
    colors: [C.pShade2, C.pShade1, C.pShade0, C.pBody0, C.pBody1, C.pBody2],
    ridge: [null, null, null, null, C.pBody2, C.pBody3],
    tone: (u, v, x, y, box) => 0.30 + 0.52 * ((box.cy - y) / Math.max(1, box.h)) + 0.22 * ((x - box.cx) / Math.max(1, box.w)),
  });
  // 肩背的群青披羽：先整块压一层蓝灰，再压短笔；让白身体不是一只白球
  g.save();
  clipPoly(g, pts);
  g.globalAlpha = 0.88;
  g.fillStyle = C.ultra2;
  g.beginPath();
  g.ellipse(bb.cx - bb.w * 0.02, bb.cy - bb.h * 0.20, bb.w * 0.46, bb.h * 0.24, -0.18, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  for (let i = 0; i < 24; i++) {
    const th = (i / 24) * TAU;
    const rr = Math.sqrt(H('mantlefill', i, 0)) * 0.9;
    const x = bb.cx + Math.cos(th) * bb.w * 0.44 * rr;
    const y = bb.cy - bb.h * 0.20 + Math.sin(th) * bb.h * 0.23 * rr;
    const tone = H('mantlefill', i, 1);
    paintAt(g, x, y, p.torso.angle + 0.2 + (H('mantlefill', i, 2) - 0.5) * 0.3,
      10 + 16 * H('mantlefill', i, 3), 1.4, 2.6 + 2.2 * H('mantlefill', i, 4),
      tone > 0.7 ? C.cobalt0 : tone > 0.35 ? C.ultra3 : C.ultra2,
      tone > 0.75 ? C.cobalt2 : null, 0.55 + 0.25 * H('mantlefill', i, 5));
  }
  g.restore();
  // 胸腹：在身体前下方加一团饱满的胸羽（鹈鹕不是一只扁鸭子）
  const bcx = bb.cx + bb.w * 0.17;
  const bcy = bb.cy + bb.h * 0.28;
  const brx = bb.w * 0.28;
  const bry = bb.h * 0.24;
  g.save();
  g.beginPath();
  g.ellipse(bcx, bcy, brx, bry, 0.12, 0, TAU);
  g.fillStyle = C.pBody1;
  g.fill();
  g.clip();
  for (let i = 0; i < 28; i++) {
    const th = (i / 28) * TAU;
    const rr = Math.sqrt(H('breast', i, 0)) * 0.94;
    const x = bcx + Math.cos(th) * brx * rr;
    const y = bcy + Math.sin(th) * bry * rr;
    const tone = H('breast', i, 1);
    paintAt(g, x, y, p.torso.angle + (H('breast', i, 2) - 0.5) * 0.35,
      10 + 16 * H('breast', i, 3), 2.2, 2.8 + 2.6 * H('breast', i, 4),
      tone > 0.68 ? C.pBody3 : tone > 0.34 ? C.pBody2 : tone > 0.14 ? C.pBody1 : C.pShade0,
      tone > 0.7 ? C.chalk : null, 0.6 + 0.25 * H('breast', i, 5));
  }
  // 胸下的冷影
  for (let i = 0; i < 6; i++) {
    paintAt(g, bcx - brx * 0.4 + i * brx * 0.16, bcy + bry * 0.7, 0.25, 12, 2, 3.0, C.pShade1, null, 0.35);
  }
  g.restore();
  // 胸羽的边缘：几笔亮象牙的扇贝
  for (let i = 0; i < 7; i++) {
    const th = -0.4 + (i / 6) * 1.6;
    paintAt(g, bcx + Math.cos(th) * brx * 0.92, bcy + Math.sin(th) * bry * 0.92,
      th + 1.5, 8, 2, 2.4, i % 2 === 0 ? C.pBody2 : C.pBody3, null, 0.55);
  }
  // 扇贝羽：三排，朝后下方
  const rows = body.featherRows ?? [];
  for (let r = 0; r < rows.length; r++) {
    const items = rows[r].items ?? [];
    for (let i = 0; i < items.length; i++) {
      const f = items[i];
      paintFeather(g, f, Math.max(2.6, (f.width ?? 5) * 0.86),
        (i + r) % 3 === 0 ? C.pBody1 : C.pBody2,
        (i + r) % 4 === 0 ? C.pBody3 : null, 0.62);
      // 羽根下的暗影
      paintFeather(g, {base: f.base, tip: {x: lerp(f.base.x, f.tip.x, 0.6), y: lerp(f.base.y, f.tip.y, 0.6) + 2.0}, ctrl: f.ctrl},
        Math.max(1.4, (f.width ?? 5) * 0.34), C.pShade1, null, 0.38);
    }
  }
  // 肩部披羽：群青，梵高式的冷色块
  const sc = body.scapulars ?? [];
  for (let i = 0; i < sc.length; i++) {
    paintFeather(g, sc[i], Math.max(3.0, (sc[i].width ?? 5) * 0.95),
      i % 2 === 0 ? C.ultra2 : C.ultra3,
      i % 2 === 0 ? C.cobalt2 : C.cobalt1, 0.88);
    const f = sc[i];
    paintAt(g, lerp(f.base.x, f.tip.x, 0.35), lerp(f.base.y, f.tip.y, 0.35),
      Math.atan2(f.tip.y - f.base.y, f.tip.x - f.base.x) + 0.3, 8, 1.4, 1.6, C.pLemon, null, 0.45);
  }
  // 背脊的群青披羽：白鹈鹕的肩背本来就有一层蓝灰披羽
  const bl = body.backLine ?? [];
  for (let i = 2; i < bl.length - 2; i += 3) {
    const q = bl[i];
    const q2 = bl[Math.min(bl.length - 1, i + 2)];
    brushSeg(g, q, q2, 4.2 + 1.8 * H('mantle', i, 0),
      i % 2 === 0 ? C.ultra2 : C.ultra3, i % 3 === 0 ? C.cobalt1 : null, 0.78, 1.8);
    paintAt(g, q.x, q.y + 1.4, Math.atan2(q2.y - q.y, q2.x - q.x) + 0.5,
      9 + 8 * H('mantle', i, 1), 1.4, 1.8, C.pLemon, null, 0.34);
  }
  // 背脊亮线
  for (let i = 1; i < bl.length - 1; i += 2) {
    brushSeg(g, bl[i], bl[i + 1], 2.6, i % 4 === 0 ? C.pBody3 : C.pBody2, C.chalk, 0.55, 2.0);
  }
  // 胸腹的冷影扇贝
  const outline = body.smooth ?? body.outline ?? [];
  for (let i = 0; i < 16; i++) {
    const k = Math.round((0.08 + 0.84 * (i / 15)) * (outline.length - 1));
    const q = outline[k];
    const q2 = outline[Math.min(outline.length - 1, k + 2)];
    paintAt(g, q.x, q.y - 2, Math.atan2(q2.y - q.y, q2.x - q.x) + 0.2,
      9 + (i % 3) * 4, 1.8, 3.2, i % 2 === 0 ? C.pShade1 : C.pBody1, null, 0.55);
  }
  // 轮廓：一圈钴蓝短笔
  brushOutline(g, pts, 36, 3.0, C.pInk, C.ultra0, 0.72, 3);
  // 胸口亮笔
  if (p.shoulder) {
    paintAt(g, p.shoulder.x + 9, p.shoulder.y + 34, 1.2, 28, 4, 4.4, C.pBody3, C.chalk, 0.65);
    paintAt(g, p.shoulder.x + 3, p.shoulder.y + 54, 1.35, 22, 3, 3.6, C.pBody2, null, 0.5);
  }
}

function paintNeck(g, p) {
  const nd = p.neckDetail;
  if (!nd || !Array.isArray(nd.path)) return;
  const path = nd.path;
  const widths = nd.widths ?? [];
  const left = [];
  const right = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (widths[i] ?? 18) * 0.64;
    left.push({x: path[i].x + nx * w, y: path[i].y + ny * w});
    right.push({x: path[i].x - nx * w, y: path[i].y - ny * w});
  }
  fillPoly(g, left.concat(right.reverse()), C.pBody0, 0.99);
  // 沿颈的四排短笔：后侧冷影、前侧亮象牙
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1];
    const b = path[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (widths[i] ?? 18) * 0.58;
    const q = path[i];
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) / 1.5 * w * 0.78;
      const side = k < 2 ? -1 : 1;
      paintAt(g, q.x + nx * off, q.y + ny * off, ang + (H('neck', i, k) - 0.5) * 0.24,
        7 + 11 * H('neck', i, k + 10), 1.4, 2.6 + 2.0 * H('neck', i, k + 20),
        side < 0 ? (k === 0 ? C.pShade1 : C.pShade0) : (k === 3 ? C.pBody3 : C.pBody2),
        side > 0 && H('neck', i, k) > 0.62 ? C.chalk : null,
        0.58 + 0.28 * H('neck', i, k + 30));
    }
  }
  // 颈的两条连续边：后侧群青冷影，前侧暖象牙
  for (let i = 3; i < path.length - 3; i += 2) {
    const a = path[i - 1];
    const b = path[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (widths[i] ?? 18) * 0.60;
    paintAt(g, path[i].x - nx * w * 0.82, path[i].y - ny * w * 0.82, ang, 10, 1.0, 2.8,
      i % 4 === 0 ? C.ultra1 : C.pShade1, null, 0.42);
    paintAt(g, path[i].x + nx * w * 0.80, path[i].y + ny * w * 0.80, ang, 9, 0.8, 2.2,
      C.pBody3, i % 4 === 0 ? C.chalk : null, 0.52);
  }
  // 颈的明暗：后侧一条长冷影，前侧一条长亮脊（不是四排均匀条纹）
  for (let i = 3; i < path.length - 3; i += 3) {
    const a = path[i - 1];
    const b = path[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (widths[i] ?? 18) * 0.58;
    paintAt(g, path[i].x - nx * w * 0.55, path[i].y - ny * w * 0.55, ang,
      10 + 6 * H('nsh', i, 0), 1.4, 2.8, C.pShade1, null, 0.42);
    paintAt(g, path[i].x + nx * w * 0.52, path[i].y + ny * w * 0.52, ang,
      9 + 6 * H('nsh', i, 1), 1.2, 2.4, C.pBody3, C.chalk, 0.5);
  }
  // 颈根的一小片橙褐羽
  const base = path[Math.min(path.length - 1, 4)];
  for (let i = 0; i < 5; i++) {
    paintAt(g, base.x + (H('nb', i, 0) - 0.5) * 16, base.y + (H('nb', i, 1) - 0.5) * 10,
      -0.4 + i * 0.2, 7 + 5 * H('nb', i, 2), 1.4, 2.2, i % 2 ? C.beak2 : C.pBody1, null, 0.55);
  }
  // 轮廓
  for (let i = 2; i < path.length - 2; i += 2) {
    const a = path[i - 1];
    const b = path[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (widths[i] ?? 18) * 0.52;
    paintAt(g, path[i].x - nx * w, path[i].y - ny * w, ang, 8 + (i % 3) * 3, 1.2, 2.4,
      C.pInk, null, 0.55);
    if (i % 4 === 0) paintAt(g, path[i].x + nx * w * 0.9, path[i].y + ny * w * 0.9, ang, 7, 1, 1.8, C.pBody3, null, 0.5);
  }
}

function paintHead(g, p) {
  const hd = p.headDetail;
  if (!hd) return;
  const pts = hd.smooth ?? hd.outline ?? [];
  paintField(g, pts, {
    salt: 'head',
    base: C.pBody2,
    angle: -0.62,
    step: 4.2,
    len: [5, 12],
    width: [2.0, 4.0],
    curve: 2.4,
    bend: 0.2,
    jitter: 0.3,
    colors: [C.pShade1, C.pShade0, C.pBody1, C.pBody2, C.pBody3],
    ridge: [null, null, null, C.pBody3, C.chalk],
    tone: (u, v, x, y, box) => 0.45 + 0.48 * ((box.cy - y) / Math.max(1, box.h)) + 0.15 * ((x - box.cx) / Math.max(1, box.w)),
  });
  brushOutline(g, pts, 20, 2.6, C.pInk, null, 0.64, 3);
  // 冠羽：四根浅羽 + 一点柠檬黄
  const crest = p.crest;
  if (crest && Array.isArray(crest.plumes)) {
    for (let i = 0; i < crest.plumes.length; i++) {
      paintFeather(g, crest.plumes[i], 3.0, i % 2 === 0 ? C.pBody3 : C.starLight, C.chalk, 0.82);
    }
    for (let i = 0; i < 3; i++) {
      paintAt(g, crest.root.x - 3 + i * 4, crest.root.y - 4 - i * 2, -1.25 + i * 0.18,
        8 + 4 * i, 1.4, 2.4, i === 1 ? C.starLight : C.pBody3, C.chalk, 0.62);
    }
  }
  // 眼：深蓝核 + 琥珀环 + 白高光 + 眼后一笔橙
  const eye = hd.eye;
  if (eye) {
    paintDot(g, eye.x, eye.y, (eye.r ?? 4.6) * 1.45, C.starLight, 0.28);
    paintDot(g, eye.x, eye.y, eye.r ?? 4.6, C.night0, 1);
    paintDot(g, eye.x, eye.y, (eye.r ?? 4.6) * 0.62, '#3B2A22', 0.9);
    paintDot(g, eye.x + 1.1, eye.y - 1.2, (eye.r ?? 4.6) * 0.3, C.starCore, 1);
    paintAt(g, eye.x + 5.2, eye.y + 2.4, 0.55, 8, 1, 2.2, C.beak2, C.beakHi, 0.78);
    paintAt(g, eye.x + 2.5, eye.y - 5.8, -0.3, 7, 1, 1.6, C.pBody1, null, 0.6);
  }
  // 后脑的三根冠羽：短而弯，不是黄色星芒
  if (p.head) {
    const hx = p.head.x;
    const hy = p.head.y;
    for (let k = 0; k < 3; k++) {
      paintAt(g, hx - 13 + k * 3.5, hy - 13 - k * 2.2, -1.05 - k * 0.18,
        10 + 4 * k, 2.0, 2.6, k === 1 ? C.starLight : C.pBody3, C.chalk, 0.7);
    }
    paintAt(g, hx - 11, hy - 7, -1.3, 9, 1.6, 2.0, C.pLemon, null, 0.45);
  }
  // 喙基的橙色裸皮
  if (p.beak) {
    paintAt(g, p.beak.x - 2, p.beak.y + 2, 0.2, 8, 2, 2.8, C.beak1, C.beak3, 0.7);
  }
}

function paintBeak(g, p) {
  const bd = p.beakDetail;
  if (!bd) return;
  const top = bd.topOutline ?? [];
  const gape = bd.gape ?? [];
  const axis = bd.tip && bd.center ? Math.atan2(bd.tip.y - bd.center.y, bd.tip.x - bd.center.x) : 0;
  if (top.length > 2 && gape.length > 2) {
    const poly = top.concat(gape.slice().reverse());
    paintField(g, poly, {
      salt: 'beak',
      base: C.beak2,
      angle: axis,
      step: 4.2,
      len: [10, 24],
      width: [2.2, 4.6],
      curve: 2.0,
      bend: 0.08,
      jitter: 0.24,
      colors: [C.beak1, C.beak2, C.beak3, C.beakHi, C.starLight],
      ridge: [null, C.beakHi, C.beakHi, C.starLight, C.starCore],
      tone: (u, v, x, y, box) => 0.42 + 0.52 * ((box.cy - y) / Math.max(1, box.h)),
    });
  }
  // 喙脊：由粗到细的亮笔
  const ridge = bd.ridge ?? top;
  for (let i = 1; i < ridge.length - 1; i += 2) {
    const a = ridge[i - 1];
    const b = ridge[i + 1];
    const u = i / (ridge.length - 1);
    brushSeg(g, a, b, 5.2 * (1 - u * 0.6), u > 0.45 ? C.beakHi : C.beak2, u < 0.85 ? C.starLight : null, 0.9, 0.7);
  }
  // 喙缘 / 喙尖的钩
  for (let i = 1; i < gape.length - 1; i += 2) {
    brushSeg(g, gape[i - 1], gape[i + 1], 2.0, C.beak1, null, 0.55, 0.4);
  }
  if (bd.hookTip && bd.tip) {
    brushSeg(g, {x: bd.tip.x - 4, y: bd.tip.y - 2}, bd.hookTip, 6.0, C.beakHook, C.beak2, 0.96, 1.6);
    paintAt(g, bd.tip.x - 1, bd.tip.y + 4.5, 1.35, 9, 3.2, 4.2, C.beakHook, C.beak1, 0.9);
    paintAt(g, bd.tip.x - 3.5, bd.tip.y + 1.2, 1.5, 7, 2.0, 2.0, C.beak0, null, 0.65);
    paintDot(g, bd.tip.x + 1, bd.tip.y + 1, 1.8, C.beak0, 0.8);
  }
  // 喉囊：珊瑚色，宽大下垂
  const pouch = bd.pouch ?? p.pouch;
  if (pouch && Array.isArray(pouch.outline)) {
    const po = pouch.outline;
    paintField(g, po, {
      salt: 'pouch',
      base: C.pouch1,
      angle: 0.12,
      step: 4.8,
      len: [7, 17],
      width: [2.4, 5.0],
      curve: 3.0,
      bend: 0.28,
      jitter: 0.34,
      colors: [C.pouch0, C.pouch0, C.pouch1, C.pouch2],
      ridge: [null, null, C.pouchHi, C.pouchHi],
      tone: (u, v, x, y, box) => 0.32 + 0.42 * ((box.cy - y) / Math.max(1, box.h)) - 0.16 * (u * 0.5 + 0.5),
    });
    // 囊的深褶：三笔
    const rx = pouch.rx ?? 20;
    const ry = pouch.ry ?? 16;
    for (let k = 0; k < 4; k++) {
      paintAt(g, pouch.x - rx * 0.35 + k * rx * 0.22, pouch.y + ry * (0.2 + k * 0.12),
        0.18 + k * 0.05, rx * (0.7 - k * 0.1), 4, 2.6 + k * 0.4, C.pouch0, null, 0.55);
    }
    // 囊口亮线
    for (let i = 1; i < gape.length - 1; i += 2) {
      brushSeg(g, gape[i - 1], gape[i + 1], 1.5, C.pouchHi, null, 0.8, 0);
    }
    // 囊的几笔高光
    paintAt(g, pouch.x - rx * 0.2, pouch.y - ry * 0.15, 0.55, 12, 3, 2.2, C.pouchHi, C.starLight, 0.55);
    paintDot(g, pouch.x + rx * 0.4, pouch.y - ry * 0.1, 1.8, C.pouchHi, 0.5);
  }
  // 上喙与喉囊的分界：深橙一线 + 上缘暖白，这是"鹈鹕"读得出来的关键
  if (gape.length > 2) {
    for (let i = 1; i < gape.length - 1; i += 1) {
      const a = gape[i - 1];
      const b = gape[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      paintAt(g, mx, my + 0.6, ang, Math.hypot(b.x - a.x, b.y - a.y) + 1.2, 0.8, 2.6, C.beak0, null, 0.82);
      paintAt(g, mx, my - 0.9, ang, Math.hypot(b.x - a.x, b.y - a.y), 0.6, 1.1, C.starLight, null, 0.62);
    }
    // 下喙的暗边 + 暖金细线
    for (let i = 1; i < gape.length - 1; i += 2) {
      brushSeg(g, {x: gape[i].x, y: gape[i].y + 2.2}, {x: gape[i + 1].x, y: gape[i + 1].y + 2.2},
        1.4, C.pouch0, null, 0.55, 0.6);
      brushSeg(g, {x: gape[i].x, y: gape[i].y + 1.1}, {x: gape[i + 1].x, y: gape[i + 1].y + 1.1},
        0.9, C.beak3, null, 0.62, 0.4);
    }
  }
  // 鼻孔与喙基的暖色裸皮
  if (p.beak) {
    paintDot(g, p.beak.x + 7, p.beak.y - 1.5, 1.2, C.beakHook, 0.75);
    paintAt(g, p.beak.x + 4, p.beak.y + 1, 0.1, 7, 1.4, 2.4, C.beak3, C.beakHi, 0.65);
  }
}

function paintWing(g, w, far, p) {
  if (!w || !Array.isArray(w.outline)) return;
  const pts = scalePoly(w.outline, far ? 1.0 : 1.10);
  const bb = bboxOf(pts);
  const axis = principalAngle(pts);
  paintField(g, pts, {
    salt: far ? 'wingFar' : 'wingNear',
    base: far ? C.night3 : C.ultra0,
    angle: axis,
    step: far ? 7.0 : 4.9,
    len: far ? [9, 18] : [11, 24],
    width: far ? [2.4, 4.2] : [3.0, 5.6],
    curve: 4.0,
    bend: 0.24,
    angleJitter: 0.3,
    jitter: 0.32,
    colors: far
      ? [C.night3, C.ultra0, C.ultra1, C.ultra2]
      : [C.night3, C.ultra0, C.ultra1, C.ultra2, C.cobalt0],
    ridge: far ? [null, null, null, null] : [null, null, C.cobalt2, C.sky1, C.sky2],
    tone: (u, v, x, y, box) => 0.28 + 0.55 * ((box.cy - y) / Math.max(1, box.h)) + 0.12 * (u * 0.5 + 0.5),
  });
  // 覆羽：两排，羽尖亮
  const cov = w.coverts ?? [];
  for (let i = 0; i < cov.length; i++) {
    paintFeather(g, cov[i], Math.max(2.4, (cov[i].width ?? 5) * 0.78),
      far ? C.ultra1 : i % 2 === 0 ? C.cobalt0 : C.cobalt1,
      far ? null : (i % 3 === 0 ? C.sky2 : null), far ? 0.5 : 0.62);
  }
  // 初级飞羽：5 根长羽，每根 3 笔
  const prim = w.primaries ?? [];
  for (let i = 0; i < prim.length; i++) {
    const f = prim[i];
    const baseW = Math.max(4.2, (f.width ?? 5) * 1.32);
    // 初级飞羽：深群青底 + 钴蓝羽面 + 白蓝羽轴，羽尖略长出去
    const tipOut = {x: lerp(f.base.x, f.tip.x, 1.22), y: lerp(f.base.y, f.tip.y, 1.22)};
    paintFeather(g, {base: f.base, ctrl: f.ctrl, tip: tipOut}, baseW,
      far ? C.night3 : C.ultra0, null, far ? 0.9 : 0.98);
    paintFeather(g, {base: f.base, ctrl: f.ctrl, tip: tipOut}, baseW * 0.70,
      far ? C.ultra0 : C.ultra2, far ? null : C.cobalt2, far ? 0.6 : 0.94);
    if (!far) {
      paintAt(g, tipOut.x, tipOut.y, Math.atan2(tipOut.y - f.base.y, tipOut.x - f.base.x) + 0.1,
        6, 1.2, 3.0, C.pBody2, C.pale, 0.55);
    }
    const q0 = {x: lerp(f.base.x, f.tip.x, 0.14), y: lerp(f.base.y, f.tip.y, 0.14)};
    const q1 = {x: lerp(f.base.x, tipOut.x, 0.94), y: lerp(f.base.y, tipOut.y, 0.94)};
    brushSeg(g, q0, q1, Math.max(1.2, baseW * 0.22), far ? C.ultra2 : C.sky2, null, far ? 0.4 : 0.72, 1.3);
    // 羽尖一笔冷白
    if (!far) {
      paintAt(g, lerp(f.base.x, tipOut.x, 0.9), lerp(f.base.y, tipOut.y, 0.9),
        Math.atan2(tipOut.y - f.base.y, tipOut.x - f.base.x), 5, 0.6, 2.2, C.pale, null, 0.55);
    }
  }
  // 翼尖的延长：从腕部向把套方向张开五根长羽，让"翅膀握把"读得出来
  if (!far && w.wrist && w.grip) {
    const wx = w.wrist.x;
    const wy = w.wrist.y;
    const gx = w.grip.x;
    const gy = w.grip.y;
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2;
      const tip = {x: gx + u * 10 + 2, y: gy + u * 6 + 3 + i * 1.2};
      const base = {x: wx + u * 6, y: wy + u * 4};
      paintAt(g, (base.x + tip.x) / 2, (base.y + tip.y) / 2,
        Math.atan2(tip.y - base.y, tip.x - base.x), Math.hypot(tip.x - base.x, tip.y - base.y),
        1.2, 5.4 - Math.abs(u) * 1.2,
        i % 2 === 0 ? C.ultra0 : C.ultra1, i % 3 === 0 ? C.cobalt2 : null, 0.78);
      paintAt(g, lerp(base.x, tip.x, 0.55), lerp(base.y, tip.y, 0.55),
        Math.atan2(tip.y - base.y, tip.x - base.x), 8, 0.8, 1.5, C.sky2, null, 0.5);
    }
  }
  // 前缘：一道象牙白亮笔 + 一道钴蓝衬线，把翅膀从白身体上切出来
  const lead = w.leading ?? [];
  for (let i = 1; i < lead.length - 1; i += 1) {
    brushSeg(g, lead[i], lead[i + 1], far ? 1.8 : 4.0, far ? C.pShade1 : C.pBody3,
      far ? null : C.chalk, far ? 0.4 : 0.82, 1.4);
    if (!far) {
      brushSeg(g, {x: lead[i].x, y: lead[i].y + 2.4}, {x: lead[i + 1].x, y: lead[i + 1].y + 2.4},
        2.0, C.cobalt1, null, 0.55, 1.0);
    }
  }
  // 翼与身体的接缝：一道冷影，让翅膀"压"在身体上
  if (!far) {
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      const x = lerp(bb.x + bb.w * 0.15, bb.x + bb.w * 0.75, u);
      const y = lerp(bb.y + bb.h * 0.55, bb.y + bb.h * 0.88, u);
      paintAt(g, x, y, axis + 0.4, 14, 2.4, 3.0, C.ultra0, null, 0.35);
    }
  }
  // 腕部：三笔柠檬黄（抓住把套）
  if (!far && w.wrist && w.grip) {
    for (let i = 0; i < 4; i++) {
      paintAt(g, lerp(w.wrist.x, w.grip.x, 0.12 + i * 0.24), lerp(w.wrist.y, w.grip.y, 0.12 + i * 0.24),
        Math.atan2(w.grip.y - w.wrist.y, w.grip.x - w.wrist.x), 6, 1, 2.0,
        i % 2 === 0 ? C.pLemon : C.beak3, null, 0.7);
    }
  }
  // 轮廓：深群青短笔，把翼从披羽上切出来
  brushOutline(g, pts, far ? 10 : 26, far ? 2.0 : 2.8, far ? C.ultra1 : C.pInk, far ? null : C.ultra0, far ? 0.4 : 0.6, 3);
  // 近翼上的一点厚涂脊线
  if (!far) {
    for (let i = 0; i < 8; i++) {
      const x = bb.x + bb.w * (0.2 + 0.6 * H('wridge', i, 0));
      const y = bb.y + bb.h * (0.2 + 0.55 * H('wridge', i, 1));
      paintAt(g, x, y, axis + (H('wridge', i, 2) - 0.5) * 0.4, 10 + 10 * H('wridge', i, 3), 2, 1.8,
        i % 2 === 0 ? C.cobalt2 : C.sky1, C.pale, 0.45);
    }
  }
}

function paintLeg(g, leg, far) {
  if (!leg) return;
  const dark = far ? '#8A5730' : '#C97A3C';
  const mid = far ? '#A3653A' : C.beak1;
  const hi = far ? null : C.beakHi;
  if (leg.hip && leg.knee) {
    limbQuad(g, leg.hip, leg.knee, 4.6, 3.4, dark, far ? 0.88 : 0.99);
    for (let i = 0; i < 4; i++) {
      const u = 0.15 + i * 0.2;
      const x = lerp(leg.hip.x, leg.knee.x, u);
      const y = lerp(leg.hip.y, leg.knee.y, u);
      paintAt(g, x, y, Math.atan2(leg.knee.y - leg.hip.y, leg.knee.x - leg.hip.x) + 0.08,
        7 + (i % 2) * 3, 1.2, 2.2, mid, i === 1 ? hi : null, 0.6);
    }
    if (!far) paintAt(g, leg.hip.x + 2, leg.hip.y + 3, 1.1, 10, 2, 2.0, C.pBody1, null, 0.4);
  }
  if (leg.hip && leg.knee && !far) {
    // 大腿根的一圈羽毛：把腿"接"进身体，而不是一根插进去的棍
    for (let i = 0; i < 7; i++) {
      const u = 0.08 + 0.3 * H('thigh', i, 0);
      paintAt(g, lerp(leg.hip.x, leg.knee.x, u) + (H('thigh', i, 1) - 0.5) * 10,
        lerp(leg.hip.y, leg.knee.y, u) + (H('thigh', i, 2) - 0.5) * 8,
        Math.atan2(leg.knee.y - leg.hip.y, leg.knee.x - leg.hip.x) + 0.5,
        10 + 12 * H('thigh', i, 3), 2, 2.4 + 2.0 * H('thigh', i, 4),
        i % 2 === 0 ? C.pBody2 : C.pShade1, i % 3 === 0 ? C.pBody3 : null, 0.55);
    }
  }
  if (leg.knee && leg.ankle) {
    limbQuad(g, leg.knee, leg.ankle, 3.0, 2.4, dark, far ? 0.88 : 0.99);
    // 跗关节（hock）的一笔亮，让腿有转折
    const hx = lerp(leg.knee.x, leg.ankle.x, 0.58);
    const hy = lerp(leg.knee.y, leg.ankle.y, 0.58);
    paintDot(g, hx, hy, far ? 1.6 : 2.1, far ? '#6A4528' : C.beak3, far ? 0.6 : 0.85);
    for (let i = 0; i < 4; i++) {
      const u = 0.12 + i * 0.24;
      paintAt(g, lerp(leg.knee.x, leg.ankle.x, u), lerp(leg.knee.y, leg.ankle.y, u),
        Math.atan2(leg.ankle.y - leg.knee.y, leg.ankle.x - leg.knee.x), 6 + (i % 2) * 3, 0.8, 1.8,
        mid, i === 2 ? hi : null, 0.55);
    }
  }
  if (leg.knee) {
    paintDot(g, leg.knee.x, leg.knee.y, 2.7, far ? C.pouch0 : C.beak2, 0.95);
    paintDot(g, leg.knee.x - 0.5, leg.knee.y - 0.6, 1.1, far ? null : C.beakHi, far ? 0 : 0.85);
  }
  const foot = leg.foot;
  if (foot) {
    const k = far ? 1.14 : 1.36;
    if (Array.isArray(foot.outline) && foot.outline.length > 3) {
      const fc = bboxOf(foot.outline);
      const scaled = foot.outline.map((q) => ({
        x: fc.cx + (q.x - fc.cx) * k,
        y: fc.cy + (q.y - fc.cy) * k,
      }));
      // 蹼足底形 + 蹼膜
      fillPoly(g, scaled, mid, far ? 0.84 : 0.99);
      if (foot.heel && foot.toeA && foot.toeB && foot.toeC) {
        fillPoly(g, [foot.heel, foot.toeA, foot.toeB, foot.toeC], mid, 0.55);
      }
      g.save();
      clipPoly(g, scaled);
      for (let i = 0; i < 7; i++) {
        const q = scaled[Math.round((i / 7) * (scaled.length - 1))];
        if (q) paintAt(g, q.x, q.y, -0.3 + i * 0.16, 7 + (i % 2) * 3, 1, 1.9, i % 2 ? dark : mid, null, 0.55);
      }
      g.restore();
      // 蹼缘的一圈暖亮
      for (let i = 1; i < scaled.length - 1; i += 2) {
        paintAt(g, scaled[i].x, scaled[i].y, Math.atan2(scaled[i + 1].y - scaled[i].y, scaled[i + 1].x - scaled[i].x),
          5, 0.8, 1.2, C.beakHi, null, 0.45);
      }
    }
    for (const [a, b] of [[foot.heel, foot.toeA], [foot.ball, foot.toeB], [foot.ball, foot.toeC]]) {
      if (a && b) {
        const ext = {x: b.x + (b.x - a.x) * 0.18, y: b.y + (b.y - a.y) * 0.18};
        brushSeg(g, a, ext, 2.2, C.beak0, far ? null : C.beak3, 0.72, 0.6);
      }
    }
    for (const c of [foot.clawA, foot.clawB, foot.clawC]) {
      if (c) {
        paintDot(g, c.x, c.y, 1.3, C.night0, 0.9);
        paintDot(g, c.x - 0.3, c.y - 0.4, 0.5, C.beakHi, 0.6);
      }
    }
  }
}

function paintTail(g, p) {
  const tail = p.tail;
  if (!tail || !Array.isArray(tail.feathers)) return;
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    const w = Math.max(3.2, (f.width ?? 8) * 0.8);
    paintFeather(g, f, w, i % 2 === 0 ? C.pShade1 : C.pBody1, null, 0.85);
    paintFeather(g, f, w * 0.55, i % 2 === 0 ? C.pBody2 : C.pBody3, null, 0.75);
    // 羽尖一笔暖乳白
    const tip0 = {x: lerp(f.base.x, f.tip.x, 0.8), y: lerp(f.base.y, f.tip.y, 0.8)};
    brushSeg(g, tip0, f.tip, 2.0, C.pBody3, C.chalk, 0.6, 0.8);
  }
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
export function drawStarryRider(g, pose, ctx) {
  if (!pose || !pose.pelican || !pose.bike) return;
  const p = pose.pelican;
  const bike = pose.bike;
  const lt = num(ctx && ctx.localT, 0);

  // 地面投影：两轮之间的一块暗色，把骑手压在夜路上
  if (bike.rearWheel && bike.frontWheel) {
    const gy = (bike.rearWheel.y + bike.rearWheel.r + bike.frontWheel.y + bike.frontWheel.r) / 2;
    const gx = (bike.rearWheel.x + bike.frontWheel.x) / 2;
    g.save();
    g.globalAlpha = 0.30;
    g.fillStyle = C.night0;
    g.beginPath();
    g.ellipse(gx, gy + 3.5, 104, 10, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 0.22;
    g.fillStyle = C.ultra0;
    g.beginPath();
    g.ellipse(gx - 36, gy + 4, 52, 5.5, 0, 0, TAU);
    g.fill();
    g.restore();
    for (let i = 0; i < 9; i++) {
      paintAt(g, gx - 84 + 168 * H('shadow', i, 0), gy + 3 + 7 * H('shadow', i, 1),
        0.01 + (H('shadow', i, 2) - 0.5) * 0.08, 20 + 34 * H('shadow', i, 3), 1.2,
        2.2 + 2.2 * H('shadow', i, 4), i % 2 ? C.night0 : C.ultra0, null, 0.3);
    }
  }

  paintLeg(g, p.legFar, true);
  paintWing(g, p.wingFar, true, p);
  paintTail(g, p);

  paintBike(g, bike, lt);

  paintBody(g, p);
  paintNeck(g, p);
  paintHead(g, p);
  paintBeak(g, p);

  paintLeg(g, p.legNear, false);
  paintWing(g, p.wingNear, false, p);

  // 月光轮廓：右侧（朝月）的暖白边光，让鹈鹕从蓝夜里"浮"出来
  const nd = p.neckDetail;
  if (nd && Array.isArray(nd.path)) {
    for (let i = 5; i < nd.path.length - 2; i += 4) {
      const a = nd.path[i - 1];
      const b = nd.path[i + 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const w = (nd.widths[i] ?? 18) * 0.56;
      paintAt(g, nd.path[i].x + nx * w, nd.path[i].y + ny * w, ang, 8, 1, 1.6,
        C.starLight, null, 0.34);
    }
  }
  const hd = p.headDetail;
  if (hd && Array.isArray(hd.smooth)) {
    for (let k = 0; k < 5; k++) {
      const q = hd.smooth[Math.round((0.25 + 0.5 * (k / 4)) * (hd.smooth.length - 1))];
      if (q) paintAt(g, q.x + 1.2, q.y, -0.7 + k * 0.35, 7, 1.2, 1.8, C.starLight, null, 0.4);
    }
  }
  if (Array.isArray(p.body?.backLine)) {
    for (let k = 2; k < p.body.backLine.length - 2; k += 6) {
      const q = p.body.backLine[k];
      paintAt(g, q.x, q.y - 1.2, -0.5 + (k % 3) * 0.2, 10, 1.4, 2.0, C.starLight, null, 0.3);
    }
  }
  // 最后两笔统一罩染：肩后的一小道冷光和轮下的一点暖反光
  paintAt(g, p.shoulder.x - 8, p.shoulder.y + 28, 1.6, 30, 3, 5.0, C.ultra1, null, 0.18);
  paintAt(g, p.hip.x + 4, p.hip.y + 18, 0.2, 26, 3, 4.2, C.pBody3, null, 0.16);
  g.globalAlpha = 1;
}

export default drawStarryRider;
