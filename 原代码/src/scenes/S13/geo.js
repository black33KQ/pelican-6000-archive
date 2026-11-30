// S13 · 呐喊 —— 纯数学、地形、流场与动画包络（无时钟、无随机、无跨帧状态）
//
// 所有"波浪"都是 localT / dist / localX 的解析函数：
//   * groundYAt：桥面缓拱（接缝区严格 840 / 斜率 0）；
//   * flowAngle：天空两条漩涡的切向流场；
//   * screamAt / figurePanicAt：第 2–3 小节的尖叫包络与路人反应包络；
//   * wobbleWeight：接缝区归零的轮廓抖动权重。
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH, SEAM_MARGIN} from '../../kit/constants.js';
import {C, PLAN} from './palette.js';

export const TAU = Math.PI * 2;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (a, n) => ((a % n) + n) % n;

export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

export function smootherstep01(x) {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/** C1 台形包络：0 -> 1（b..c 平台）-> 0。 */
export function bump(t, a, b, c, d) {
  if (!(t > a && t < d)) return 0;
  if (t < b) return smoothstep01((t - a) / (b - a));
  if (t <= c) return 1;
  return 1 - smoothstep01((t - c) / (d - c));
}

// ---------------------------------------------------------------------------
// 颜色
// ---------------------------------------------------------------------------
export function hexToRgb(hex) {
  let h = String(hex).trim();
  if (h[0] === '#') h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

export function mix(a, b, t) {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  const u = clamp01(t);
  const s = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * u).toString(16).padStart(2, '0');
  return '#' + s(0) + s(1) + s(2);
}

// ---------------------------------------------------------------------------
// 地形（桥面）
// ---------------------------------------------------------------------------
/** 骑行桥面：中段 12 单位缓拱，接缝区严格 840；sin^2 两端一阶导为 0。 */
export function groundYAt(localX) {
  const {from, to, rise} = PLAN.hill;
  if (!(localX > from && localX < to)) return GROUND_Y;
  const u = (localX - from) / (to - from);
  const s = Math.sin(Math.PI * u);
  return GROUND_Y - rise * s * s;
}

/** 地面解析斜率（dy/dx）；只用于摆路面笔触。 */
export function groundSlopeAt(localX) {
  const {from, to, rise} = PLAN.hill;
  if (!(localX > from && localX < to)) return 0;
  const u = (localX - from) / (to - from);
  return (-rise * 2 * Math.sin(Math.PI * u) * Math.cos(Math.PI * u) * Math.PI) / (to - from);
}

/** 桥栏顶杆高度（线性斜向；画在背景里，不是道路）。 */
export function railY(x) {
  const {x0, y0, x1, y1} = PLAN.rail;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

export const RAIL_ANGLE = Math.atan2(PLAN.rail.y1 - PLAN.rail.y0, PLAN.rail.x1 - PLAN.rail.x0);

/** 远山/岸线：一条不规则的蓝绿剪影，收在 520–558。 */
export function hillTopY(x) {
  return 541 + 11 * Math.sin(x / 252 + 1.15) + 5.2 * Math.sin(x / 86 - 0.5) + 2.6 * Math.sin(x / 31 + 2.4);
}

// ---------------------------------------------------------------------------
// 流场（天空 / 水）
// ---------------------------------------------------------------------------
/**
 * 天空流场：整体向右缓漂，两个漩涡各自加切向项。
 * 漩涡 A 顺时针、漩涡 B 逆时针，笔触沿这个角度排布就会自然卷成"眼睛"。
 */
export function skyFlowAngle(x, y, phase = 0) {
  let vx = 1;
  let vy = 0.16 * Math.sin(x / 290 + phase * 0.37) + 0.08 * Math.sin(x / 97 - phase * 0.21);
  const A = PLAN.vortexA;
  const dxa = x - A.x;
  const dya = y - A.y;
  const da = Math.hypot(dxa, dya) || 1;
  const wa = Math.exp(-(da * da) / (A.r * A.r * 2.1));
  vx += (-dya / da) * wa * 2.35;
  vy += (dxa / da) * wa * 2.35;
  const B = PLAN.vortexB;
  const dxb = x - B.x;
  const dyb = y - B.y;
  const db = Math.hypot(dxb, dyb) || 1;
  const wb = Math.exp(-(db * db) / (B.r * B.r * 2.1));
  vx += (dyb / db) * wb * 1.85;
  vy += (-dxb / db) * wb * 1.85;
  return Math.atan2(vy, vx);
}

/** 水面流场：整体横流 + 两个缓涡。 */
export function waterFlowAngle(x, y, phase = 0) {
  let vx = 1;
  let vy = 0.10 * Math.sin(x / 210 + phase * 0.5);
  for (const [cx, cy, r, s] of [[640, 706, 210, 1], [1130, 688, 170, -1]]) {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const w = Math.exp(-(d * d) / (r * r * 1.8));
    vx += (-dy / d) * w * 1.2 * s;
    vy += (dx / d) * w * 1.2 * s;
  }
  return Math.atan2(vy, vx);
}

// ---------------------------------------------------------------------------
// 动画包络
// ---------------------------------------------------------------------------
/** 尖叫：localT 1.55 起势，2.35–5.30 保持，6.45 归零；峰值在 4.0 强拍。 */
export function screamAt(localT) {
  return bump(localT, 1.55, 2.35, 5.3, 6.45);
}

/** 镜头：2–3 小节推近；6.4 前归零。 */
export function cameraWeightAt(localT) {
  return bump(localT, 1.4, 2.6, 5.0, 6.4);
}

/** 路人"被吓到"包络：0.38 的底噪（notice）+ 骑手逼近项 + 尖叫项。 */
export function figurePanicAt(localT, riderLocalX) {
  const scream = screamAt(localT);
  const base = smoothstep01((localT - 1.95) / 1.15) * (1 - smoothstep01((localT - 7.15) / 0.75));
  const d = Math.abs((Number.isFinite(riderLocalX) ? riderLocalX : 0) - PLAN.figure.x);
  const near = 1 - smoothstep01((d - 110) / 400);
  return clamp01(base * (0.36 + 0.64 * near) * (0.35 + 0.65 * scream));
}

/** 骑手轮廓抖动权重：接缝区严格 0，中段平滑到 1。 */
export function wobbleWeight(localX) {
  const x = Number.isFinite(localX) ? localX : PANEL_WIDTH / 2;
  const left = smoothstep01((x - SEAM_MARGIN - 20) / 170);
  const right = 1 - smoothstep01((x - (PANEL_WIDTH - SEAM_MARGIN - 180)) / 170);
  return clamp01(left * right);
}

/** 木牌摆动角（弧度）。 */
export function signSwayAt(localT, scream) {
  return PLAN.sign.tilt + 0.026 * Math.sin(localT * 1.55) + 0.018 * scream * Math.sin(localT * 8.4 + 0.7);
}

// ---------------------------------------------------------------------------
// 点 / 曲线工具
// ---------------------------------------------------------------------------
export const polarPoint = (cx, cy, r, a) => ({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});

export function rotateAround(p, pivot, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = p.x - pivot.x;
  const dy = p.y - pivot.y;
  return {x: pivot.x + dx * c - dy * s, y: pivot.y + dx * s + dy * c};
}

export function lerpPoint(a, b, t) {
  return {x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)};
}

export function quadAt(p0, pc, p1, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * pc.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * pc.y + t * t * p1.y,
  };
}

export function cubicAt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y};
}

/** 采样折线（等弧长近似）。 */
export function samplePolyline(pts, count) {
  if (!Array.isArray(pts) || pts.length === 0) return [];
  if (pts.length === 1) return [{x: pts[0].x, y: pts[0].y}];
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push({a: pts[i - 1], b: pts[i], len});
    total += len;
  }
  if (total < 1e-6) return [{x: pts[0].x, y: pts[0].y}];
  const out = [];
  for (let i = 0; i < count; i++) {
    let d = (i / Math.max(1, count - 1)) * total;
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k];
      if (d <= s.len || k === segs.length - 1) {
        const u = s.len < 1e-9 ? 0 : clamp01(d / s.len);
        out.push({x: lerp(s.a.x, s.b.x, u), y: lerp(s.a.y, s.b.y, u)});
        break;
      }
      d -= s.len;
    }
  }
  return out;
}

/** 一组点的包围盒。 */
export function bboxOf(pts) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return {x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}

/** 生成一个抖动的闭合环（漩涡、轮圈、声波都用它）。 */
export function wavyRingPoints(cx, cy, r, {n = 48, amp = 0, phase = 0, harmonic = 3} = {}) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r + amp * Math.sin(a * harmonic + phase) + amp * 0.45 * Math.sin(a * (harmonic + 2) - phase * 1.7);
    pts.push({x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr});
  }
  return pts;
}

/** 闭合平滑路径（Catmull-Rom 采样后的折线；不做二次求值，省 ops）。 */
export function smoothClosed(pts, perSegment = 5) {
  if (!Array.isArray(pts) || pts.length < 3) return Array.isArray(pts) ? pts.slice() : [];
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}

/** 闭合（非平滑）折线路径。 */
export function tracePolyline(g, pts, closed = false) {
  if (!Array.isArray(pts) || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
  return true;
}

export const PANEL = Object.freeze({width: PANEL_WIDTH, height: PANEL_HEIGHT, ground: GROUND_Y});

// 让 lint / tree-shaking 知道 C 是本模块色板的引用（不在数学里用）。
export const WATER_COLORS = Object.freeze([C.water0, C.water1, C.water2, C.water3]);
