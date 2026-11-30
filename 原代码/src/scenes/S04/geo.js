// S04 · 唐代白描 —— 数学、风场、笔触包装。
//
// 这一层只做三件事：
//   1. 把"风"写成一个解析函数（localT × localX → 0..1），全块共用一份；
//   2. 把 F5 的笔（`stroke` / `contour` / `circle`）包成本块的四级墨口径；
//   3. 给出吴带当风用的"飘带"积分器（沿弧长逐段转角，天然长成圆转长弧）。
// 全部是纯函数：同样输入、任意顺序调用，出同样的点列与同样的画。
import {stroke, contour, brushCircle as inkCircle, brushArc, dot} from '../../kit/ink/index.js';
import {clamp, smoothstep, catmullRom, polyPath, pointInPoly} from '../../kit/ink/geometry.js';
import {INK, WIND, PANEL} from './palette.js';

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export {clamp, smoothstep, catmullRom, polyPath, pointInPoly};
export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : clamp01((v - a) / (b - a)));
export const easeInOut = (t) => smoothstep(clamp01(t));
export const easeOut = (t) => {
  const u = clamp01(t);
  return 1 - (1 - u) * (1 - u);
};
export const wrap01 = (v) => ((v % 1) + 1) % 1;

/**
 * 风强（0..1 之外仍有值，最终 0.2..1.0）。
 * 时间用升/降两段 smoothstep 拼出"平台"（两段在平台内都为 1，导数都为 0，C1 连续），
 * 空间用 0.5 s 的风锋延迟，让左边竹梢先动、右边幡旗后动。
 */
export function windAt(localT, x = 0) {
  const u = localT - (clamp(x, -120, PANEL.width + 120) / PANEL.width) * WIND.lagSeconds;
  const rise = smoothstep((u - WIND.riseStart) / WIND.riseLen);
  const fall = 1 - smoothstep((u - WIND.fallStart) / WIND.fallLen);
  return WIND.ambient + (WIND.peak - WIND.ambient) * Math.max(0, Math.min(rise, fall));
}

/** 归一化风强 0..1（相对 AMBIENT..PEAK），给"风力插值"用。 */
export function gust01(localT, x = 0) {
  return clamp01((windAt(localT, x) - WIND.ambient) / (WIND.peak - WIND.ambient));
}

/** 单点绕心旋转（弧度，顺时针正，与 canvas 一致）。 */
export function rot(p, cx, cy, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = p.x - cx;
  const dy = p.y - cy;
  return {x: cx + dx * c - dy * s, y: cy + dx * s + dy * c};
}

/** 整条折线绕心旋转。 */
export function rotAll(pts, cx, cy, a) {
  if (!a) return pts;
  return pts.map((p) => rot(p, cx, cy, a));
}

/** 平移 / 缩放（以原点为中心）折线。 */
export function moveAll(pts, dx, dy) {
  return pts.map((p) => ({x: p.x + dx, y: p.y + dy}));
}

export function scaleAll(pts, sx, sy, ox = 0, oy = 0) {
  return pts.map((p) => ({x: ox + (p.x - ox) * sx, y: oy + (p.y - oy) * sy}));
}

/** 整条折线绕心旋转后再按包围盒缩放（给"转头"这类局部动作使用）。 */
export function transformAll(pts, {cx = 0, cy = 0, angle = 0, sx = 1, sy = 1, dx = 0, dy = 0}) {
  return pts.map((p) => {
    const q = rot(p, cx, cy, angle);
    return {x: cx + (q.x - cx) * sx + dx, y: cy + (q.y - cy) * sy + dy};
  });
}

/** 折线按 y 做水平剪切：竹、柳这类"越往上越弯"的东西用它。 */
export function shearByY(pts, {x0 = 0, y0 = 0, k = 0} = {}) {
  return pts.map((p) => ({x: p.x - (p.y - y0) * k + x0 * 0, y: p.y}));
}

/** 采样地线（同源：舞台读的是同一个 groundYAt）。 */
export function groundSamples(groundYAt, {from = -40, to = PANEL.width + 40, step = 10} = {}) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundYAt(x)});
  return pts;
}

// ---------------------------------------------------------------------------
// 笔（F5 包装）：四级墨 + 提按（press knots）+ 飞白
// ---------------------------------------------------------------------------

/** 兰叶描：起笔顿、行笔提、收笔出锋。 */
export const PRESS_LANCE = Object.freeze([
  {t: 0, k: 0.46},
  {t: 0.09, k: 1.12},
  {t: 0.34, k: 0.94},
  {t: 0.72, k: 1.02},
  {t: 1, k: 0.3},
]);

/** 铁线描：等宽、不颤（车轮、界尺、幡竿）。 */
export const PRESS_IRON = Object.freeze([
  {t: 0, k: 1.02},
  {t: 0.5, k: 0.96},
  {t: 1, k: 1.02},
]);

/** 顿挫描：两头重、中段轻，像写字的一横（地线、横桁）。 */
export const PRESS_BAR = Object.freeze([
  {t: 0, k: 0.72},
  {t: 0.05, k: 1.18},
  {t: 0.5, k: 0.86},
  {t: 0.95, k: 1.12},
  {t: 1, k: 0.66},
]);

/** 游丝描：极细、匀、只在收笔处轻收（鹈鹕的轮廓线）。 */
export const PRESS_SILK = Object.freeze([
  {t: 0, k: 0.7},
  {t: 0.12, k: 1.0},
  {t: 0.85, k: 0.92},
  {t: 1, k: 0.5},
]);

/**
 * 一笔墨线。
 * @param {CanvasRenderingContext2D} g
 * @param {Array<{x:number,y:number}>} pts
 * @param {object} o {w, tone, a, seed, press, dry, wet, taper, taperOut, jitter, wobble, step, spline}
 */
export function line(g, pts, o = {}) {
  if (!pts || pts.length < 2) return null;
  const w = o.w ?? 2;
  const taper = o.taper ?? 0.05;
  return stroke(g, pts, {
    width: w,
    color: o.tone ?? INK.nong,
    alpha: o.a ?? 1,
    seed: o.seed ?? 's04:line',
    press: o.press ?? null,
    dry: o.dry ?? 0,
    wet: o.wet ?? 0,
    taperIn: o.taperIn ?? taper,
    taperOut: o.taperOut ?? (o.to ?? taper * 2.2),
    jitter: o.jitter ?? 0.06,
    wobble: o.wobble ?? 0,
    belly: o.belly ?? 0.06,
    minScale: o.minScale ?? 0.3,
    step: o.step ?? 2.6,
    spline: o.spline ?? 5,
  });
}

/** 闭合轮廓（衣纹外廓、石块、云头）。 */
export function outline(g, pts, o = {}) {
  if (!pts || pts.length < 3) return null;
  return contour(g, pts, {
    width: o.w ?? 1.8,
    color: o.tone ?? INK.nong,
    alpha: o.a ?? 1,
    seed: o.seed ?? 's04:outline',
    jitter: o.jitter ?? 0.05,
    minScale: o.minScale ?? 0.62,
  });
}

/** 一圈钢线（车轮、铃、扇面）。 */
export function ring(g, cx, cy, r, o = {}) {
  return inkCircle(g, cx, cy, r, {
    width: o.w ?? 1.8,
    color: o.tone ?? INK.nong,
    alpha: o.a ?? 1,
    seed: o.seed ?? 's04:ring',
    rough: o.rough ?? 0.01,
    jitter: o.jitter ?? 0.04,
  });
}

/** 一段弧（云头、眉、扇缘）。 */
export function arc(g, cx, cy, r, a0, a1, o = {}) {
  return brushArc(g, cx, cy, r, a0, a1, {
    width: o.w ?? 1.4,
    color: o.tone ?? INK.nong,
    alpha: o.a ?? 1,
    seed: o.seed ?? 's04:arc',
    jitter: o.jitter ?? 0.05,
    steps: o.steps,
  });
}

/** 一点（苔点、眼睛、花钿）。 */
export function dab(g, x, y, r, o = {}) {
  return dot(g, x, y, r, {
    color: o.tone ?? INK.nong,
    alpha: o.a ?? 1,
    seed: o.seed ?? 's04:dab',
    squash: o.squash ?? 0.82,
    rot: o.rot ?? 0,
    ring: o.ring ?? 0.4,
    wet: o.wet ?? 0,
    rough: o.rough ?? 0.16,
  });
}

/** 实心块（发髻、幞头）：白描里唯一允许"面"的地方。 */
export function solid(g, pts, o = {}) {
  if (!pts || pts.length < 3) return;
  g.save();
  g.globalAlpha *= o.a ?? 1;
  g.fillStyle = o.tone ?? INK.nong;
  polyPath(g, pts, true);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// 吴带当风：飘带
// ---------------------------------------------------------------------------

/**
 * 一条飘带的点列。
 *
 * 做法是"沿弧长逐段转角"，不是抛物线：起点从垂落角 `angDown` 出发，随 `wind` 转到
 * 抛出的 `angBack`；沿途叠加一个向尖端增长的转角和一条行波，于是这条带子天然是
 * 一条圆转的长弧，尖端还会轻轻回勾——这就是"吴带当风"的 S 形，不是一根直线。
 *
 * @param {object} o
 *   x,y 起点；len 弧长；wind 0..1；angDown/angBack 起止角（弧度，0=+x，π/2=向下）
 *   curl 总转角（负=向上勾）；waves 行波数；amp 行波振幅（弧度）；phase 相位；n 分段
 */
export function streamer(o = {}) {
  const n = o.n ?? 16;
  const len = o.len ?? 120;
  const w = clamp01(o.wind ?? 1);
  const angDown = o.angDown ?? 1.72;
  const angBack = o.angBack ?? 3.16;
  const a0 = angDown + (angBack - angDown) * w;
  const curl = o.curl ?? -0.5;
  const waves = o.waves ?? 1.1;
  const amp = o.amp ?? 0.26;
  const phase = o.phase ?? 0;
  const step = len / n;
  const pts = [{x: o.x ?? 0, y: o.y ?? 0}];
  let px = o.x ?? 0;
  let py = o.y ?? 0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const a = a0 + curl * t * t + Math.sin(t * waves * TAU + phase) * amp * (0.28 + 0.72 * w) * t;
    px += Math.cos(a) * step;
    py += Math.sin(a) * step;
    pts.push({x: px, y: py});
  }
  return pts;
}

/** 折线长度（给飘带末端定位、给飞白断笔用）。 */
export function polyLen(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return s;
}

/** 折线在 t（0..1，按弧长）处的点与切角。 */
export function alongAt(pts, t) {
  const total = polyLen(pts);
  const target = total * clamp01(t);
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (s + d >= target || i === pts.length - 1) {
      const u = d > 0 ? (target - s) / d : 0;
      return {
        x: lerp(pts[i - 1].x, pts[i].x, u),
        y: lerp(pts[i - 1].y, pts[i].y, u),
        a: Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x),
      };
    }
    s += d;
  }
  return {x: pts[0].x, y: pts[0].y, a: 0};
}

/** 只取折线的一段（飞白尾巴、断笔）。 */
export function slice(pts, t0, t1) {
  const n = pts.length;
  const i0 = Math.max(0, Math.min(n - 1, Math.round(t0 * (n - 1))));
  const i1 = Math.max(i0 + 1, Math.min(n - 1, Math.round(t1 * (n - 1))));
  return pts.slice(i0, i1 + 1);
}

/** 两条折线首尾相接（画一条从 A 点起、拐过 B 点的长线）。 */
export function join(...lists) {
  const out = [];
  for (const list of lists) {
    if (!list || !list.length) continue;
    for (const p of list) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.02) out.push(p);
    }
  }
  return out;
}

export default {windAt, gust01, line, outline, ring, arc, dab, solid, streamer, groundSamples};
