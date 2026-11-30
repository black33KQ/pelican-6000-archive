// S01 · 矿物颜料笔触工具箱。
//
// 岩画不是"矢量描边"：颜料有厚度、边缘毛糙、局部剥落、渗进石面。
// 这里的每个函数只做一件事，并且完全确定：随机量一律来自固定字符串种子
// 的无状态哈希（src/kit/prng.js），同一参数永远同一结果。
import {hashSigned, hashUnit} from '../../kit/prng.js';

export const TAU = Math.PI * 2;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

/** 0 → 1 → 0 的平滑窗，端点一阶光滑。 */
export function window01(x, a, b) {
  if (!(b > a)) return 0;
  return Math.sin(Math.PI * clamp01((x - a) / (b - a))) ** 2;
}

export function pointLen(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lerpPoint(a, b, t) {
  return {x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)};
}

/** 折线按弧长重采样成 n 个点，让关节变成有手感的长笔。 */
export function resamplePoints(pts, n = 12) {
  if (!pts || pts.length < 2) return pts ? pts.slice() : [];
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pointLen(pts[i - 1], pts[i]));
  const total = acc[acc.length - 1] || 1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = (total * i) / (n - 1);
    let k = 1;
    while (k < acc.length - 1 && acc[k] < d) k++;
    const span = acc[k] - acc[k - 1] || 1;
    out.push(lerpPoint(pts[k - 1], pts[k], clamp01((d - acc[k - 1]) / span)));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

/** 经中点的二次曲线闭合路径：把多边形折线变成有机形。 */
export function smoothClosed(g, pts) {
  const n = pts.length;
  if (n < 3) return;
  const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
  const m0 = mid(pts[n - 1], pts[0]);
  g.beginPath();
  g.moveTo(m0.x, m0.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    g.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  g.closePath();
}

/** 开放折线的平滑路径。 */
export function smoothOpen(g, pts) {
  const n = pts.length;
  if (n < 2) return;
  if (n === 2) {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    g.lineTo(pts[1].x, pts[1].y);
    return;
  }
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < n - 1; i++) {
    const m = {x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2};
    g.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  g.lineTo(pts[n - 1].x, pts[n - 1].y);
}

/** 不规则椭圆：抖动半径的闭合形，像手指抹出来的一团颜料。 */
export function freeBlob(g, cx, cy, rx, ry, rot, seed, wobble = 0.16, n = 18) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + wobble * hashSigned(seed, i, 11);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    pts.push({x: cx + x * c - y * s, y: cy + x * s + y * c});
  }
  smoothClosed(g, pts);
}

/** 变宽笔触路径（锥形笔）：宽度从 w0 线性到 w1，边缘带抖动。 */
export function taperedPath(g, pts, w0, w1, seed = 'stroke', jitter = 0.22) {
  const list = pts && pts.length ? pts : [{x: 0, y: 0}, {x: 1, y: 0}];
  const n = list.length;
  if (n < 2) return;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 1 : i / (n - 1);
    const w = lerp(w0, w1, t);
    const p0 = list[Math.max(0, i - 1)];
    const p1 = list[Math.min(n - 1, i + 1)];
    let dx = p1.x - p0.x;
    let dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;
    const j = jitter * hashSigned(seed, i, 3);
    const hw = Math.max(0.18, w * 0.5 * (1 + j));
    left.push({x: list[i].x + nx * hw, y: list[i].y + ny * hw});
    right.push({x: list[i].x - nx * hw, y: list[i].y - ny * hw});
  }
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

/** 变宽带路径：每个点给一个宽度（用于颈部、尾羽、动物腿）。 */
export function bandPath(g, pts, widths, seed = 'band', jitter = 0.14) {
  const list = pts && pts.length ? pts : [{x: 0, y: 0}, {x: 1, y: 0}];
  const n = list.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const w = widths[Math.min(widths.length - 1, i)] || 1;
    const p0 = list[Math.max(0, i - 1)];
    const p1 = list[Math.min(n - 1, i + 1)];
    let dx = p1.x - p0.x;
    let dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const j = jitter * hashSigned(seed, i, 7);
    const hw = Math.max(0.2, w * 0.5 * (1 + j));
    left.push({x: list[i].x - dy * hw, y: list[i].y + dx * hw});
    right.push({x: list[i].x + dy * hw, y: list[i].y - dx * hw});
  }
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

// ---------------------------------------------------------------------------
// Paint
// ---------------------------------------------------------------------------

/**
 * 一次"上色"：设置混合模式与透明度后执行 fn，结束后恢复。
 * 赭石默认 multiply（颜料吃进石头），高岭白用 source-over（覆盖性）。
 */
export function withPaint(g, {color, alpha = 1, blend = 'multiply'}, fn) {
  g.save();
  g.globalCompositeOperation = blend;
  g.globalAlpha = g.globalAlpha * alpha;
  g.fillStyle = color;
  g.strokeStyle = color;
  fn(g);
  g.restore();
}

/** 填不规则色块（带一层略大的渗色底）。 */
export function daub(g, cx, cy, rx, ry, rot, seed, opts = {}) {
  const {color = '#A5442A', alpha = 0.8, blend = 'multiply', wobble = 0.16, n = 18, bleed = 0.5} = opts;
  if (bleed > 0) {
    withPaint(g, {color, alpha: alpha * 0.22, blend}, (c) => {
      freeBlob(c, cx, cy, rx * (1 + bleed * 0.12), ry * (1 + bleed * 0.12), rot, seed + '/b', wobble * 1.5, n);
      c.fill();
    });
  }
  withPaint(g, {color, alpha, blend}, (c) => {
    freeBlob(c, cx, cy, rx, ry, rot, seed, wobble, n);
    c.fill();
  });
}

/** 粗笔：一条变宽色带，可选一条更窄的深色笔芯。 */
export function brushStroke(g, pts, opts = {}) {
  const {w0 = 4, w1 = w0, color = '#A5442A', alpha = 0.85, blend = 'multiply', seed = 'brush', jitter = 0.24, core = 0, coreColor = null} = opts;
  if (!pts || pts.length < 2) return;
  const line = resamplePoints(pts, Math.max(2, Math.min(28, Math.ceil(pts.length * 1.25))));
  withPaint(g, {color, alpha, blend}, (c) => {
    taperedPath(c, line, w0, w1, seed, jitter);
    c.fill();
  });
  if (core > 0) {
    withPaint(g, {color: coreColor || color, alpha: alpha * 0.55, blend}, (c) => {
      taperedPath(c, line, Math.max(0.4, w0 * core), Math.max(0.4, w1 * core), seed + '/c', jitter * 0.6);
      c.fill();
    });
  }
}

/** 两点手绘直线：中点故意偏一点，像用刷子一笔拉过去。 */
export function brushLine(g, a, b, opts = {}) {
  const seed = opts.seed || 'line';
  const bow = (opts.bow ?? 0.16) * (opts.w0 || opts.w || 4);
  const pts = [
    a,
    {x: (a.x + b.x) / 2 + hashSigned(seed, 1, 5) * bow, y: (a.y + b.y) / 2 + hashSigned(seed, 2, 5) * bow},
    b,
  ];
  brushStroke(g, pts, opts);
}

/** 小圆点（颜料点、眼、蹄印）。 */
export function dot(g, x, y, r, color, alpha = 1, blend = 'multiply') {
  withPaint(g, {color, alpha, blend}, (c) => {
    c.beginPath();
    c.arc(x, y, Math.max(0.12, r), 0, TAU);
    c.fill();
  });
}

/** 带抖动的手绘圆环。 */
export function wobbleRing(g, cx, cy, r, width, color, alpha, blend, seed, wobble = 0.02, n = 52) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + wobble * hashSigned(seed, i, 4);
    pts.push({x: cx + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k});
  }
  brushStroke(g, pts, {w0: width, w1: width, color, alpha, blend, seed, jitter: 0.1});
}

/** 圆弧上的点（从 a0 到 a1，含端点）。 */
export function arcPoints(cx, cy, r, a0, a1, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return pts;
}

/** 在给定包围盒内撒点（颜料飞溅、岩面颗粒）。 */
export function scatter(g, seed, count, box, rMin, rMax, color, alpha, blend = 'multiply') {
  withPaint(g, {color, alpha, blend}, (c) => {
    for (let i = 0; i < count; i++) {
      const x = box.x0 + (box.x1 - box.x0) * hashUnit(seed + '/x', i, 1);
      const y = box.y0 + (box.y1 - box.y0) * hashUnit(seed + '/y', i, 2);
      const r = rMin + (rMax - rMin) * hashUnit(seed + '/r', i, 3);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  });
}

/** 剥落/露底：在已填充色块内点浅岩色小斑（调用方负责裁剪）。 */
export function chips(g, seed, count, box, color, alpha, rMin = 0.5, rMax = 1.4) {
  scatter(g, seed + '/chips', count, box, rMin, rMax, color, alpha, 'source-over');
}

/** 手印（正面五指 + 掌 + 腕）。 */
export function handprint(g, cx, cy, s, rot, color, alpha, seed, blend = 'multiply') {
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  withPaint(g, {color, alpha, blend}, (c) => {
    freeBlob(c, 0, 6 * s, 15.5 * s, 17 * s, 0, seed + '/palm', 0.14, 16);
    c.fill();
    const fingers = [
      {a: -1.92, l: 26, w: 6.2},
      {a: -1.42, l: 32, w: 6.8},
      {a: -1.05, l: 34, w: 6.6},
      {a: -0.66, l: 30, w: 6.0},
      {a: -0.16, l: 22, w: 5.2},
    ];
    for (let i = 0; i < fingers.length; i++) {
      const f = fingers[i];
      const bx = Math.cos(f.a) * 13 * s;
      const by = 6 * s + Math.sin(f.a) * 13 * s;
      const tx = Math.cos(f.a + 0.08) * (13 + f.l) * s;
      const ty = 6 * s + Math.sin(f.a + 0.08) * (13 + f.l) * s;
      brushStroke(c, [{x: bx, y: by}, {x: (bx + tx) / 2, y: (by + ty) / 2 + 1.6 * s}, {x: tx, y: ty}], {
        w0: f.w * s, w1: f.w * 0.55 * s, color, alpha, blend, seed: seed + '/f' + i, jitter: 0.3,
      });
    }
    brushStroke(c, [{x: 0, y: 18 * s}, {x: 0, y: 27 * s}], {
      w0: 9 * s, w1: 7 * s, color, alpha: alpha * 0.8, blend, seed: seed + '/wrist', jitter: 0.2,
    });
  });
  g.restore();
}

/** 两骨 IK：返回肘点；target 为手/腕位置。 */
export function twoBone(root, target, l1, l2, side = -1) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const raw = Math.hypot(dx, dy) || 1;
  const d = clamp(raw, Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.5);
  const a = Math.atan2(dy, dx);
  const cosA = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1);
  const bend = Math.acos(cosA);
  const ex = root.x + Math.cos(a + side * bend) * l1;
  const ey = root.y + Math.sin(a + side * bend) * l1;
  const hand = {x: root.x + Math.cos(a) * d, y: root.y + Math.sin(a) * d};
  return {elbow: {x: ex, y: ey}, hand, reach: d, angle: a};
}

/** 平滑数字，夹在 0..1。 */
export const ease = smoothstep01;

export default {
  TAU, clamp, clamp01, lerp, smoothstep01, window01, pointLen, lerpPoint, resamplePoints,
  smoothClosed, smoothOpen, freeBlob, taperedPath, bandPath, withPaint, daub, brushStroke,
  brushLine, dot, wobbleRing, arcPoints, scatter, chips, handprint, twoBone,
};
