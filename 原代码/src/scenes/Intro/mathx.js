// Intro · 纯数学与颜色小工具。
//
// 无状态、无时钟、无随机会话：随机只来自固定种子的 hashUnit / makePrng。
// 这些函数被所有绘制模块共用，保证同一 localT 得到同一页。

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const clamp01 = (v) => clamp(v, 0, 1);

export const lerp = (a, b, t) => a + (b - a) * t;

/** Classic C1 smoothstep on [0,1]; clamps outside. */
export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

export function smootherstep01(x) {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export function easeOutCubic(x) {
  const u = clamp01(x);
  return 1 - (1 - u) ** 3;
}

export function easeInOutCubic(x) {
  const u = clamp01(x);
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
}

/** cos^2 pulse centred on `center`, zero outside +-halfWidth. */
export function pulseAt(t, center, halfWidth = 0.25) {
  const d = t - center;
  if (Math.abs(d) > halfWidth) return 0;
  const c = Math.cos((Math.PI * d) / (2 * halfWidth));
  return c * c;
}

/** 0 -> 1 ramp that starts at `start` and lasts `dur` (C1). */
export function rampFrom(t, start, dur) {
  return smoothstep01((t - start) / dur);
}

/** 1 inside [a,b], soft edges of width `soft`. */
export function window01(t, a, b, soft = 0.2) {
  const up = smoothstep01((t - a) / soft);
  const down = 1 - smoothstep01((t - (b - soft)) / soft);
  return clamp01(up * down);
}

/** Quadratic Bezier point. */
export function qbez(p0, p1, p2, u) {
  const v = 1 - u;
  return {
    x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x,
    y: v * v * p0.y + 2 * v * u * p1.y + u * u * p2.y,
  };
}

/** Catmull-Rom-ish resample of a polyline (used only for smooth hatching). */
export function resample(pts, count) {
  if (!pts || pts.length < 2) return pts ? pts.slice() : [];
  const out = [];
  const n = pts.length;
  for (let i = 0; i < count; i++) {
    const f = (i / (count - 1)) * (n - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(n - 1, i0 + 1);
    const u = f - i0;
    out.push({
      x: lerp(pts[i0].x, pts[i1].x, u),
      y: lerp(pts[i0].y, pts[i1].y, u),
    });
  }
  return out;
}

/** Bounding box of a point list. */
export function boundsOf(pts) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts || []) {
    if (!p) continue;
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  if (!Number.isFinite(x0)) return {x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0, cx: 0, cy: 0};
  return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}

/** #RRGGBB -> "rgba(r,g,b,a)". Deterministic, no canvas needed. */
export function rgba(hex, alpha = 1) {
  const h = String(hex).replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(alpha, 0, 1) + ')';
}

/** Mix two #RRGGBB colours; t=0 -> a, t=1 -> b. */
export function mixHex(a, b, t) {
  const pa = String(a).replace('#', '');
  const pb = String(b).replace('#', '');
  const u = clamp01(t);
  const ch = (i) =>
    Math.round(parseInt(pa.slice(i, i + 2), 16) * (1 - u) + parseInt(pb.slice(i, i + 2), 16) * u);
  const hex2 = (v) => String(v).padStart(2, '0');
  return '#' + hex2(ch(0)) + hex2(ch(2)) + hex2(ch(4));
}

/** Normal of segment a->b (unit). */
export function normalOf(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {x: -dy / len, y: dx / len, len};
}

/**
 * Offset a polyline by +-width/2 along its local normal, returning the two
 * sides (used for tapered feathers, necks and tube highlights).
 */
export function ribbonSides(pts, widths) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const nrm = normalOf(a, b);
    const w = (typeof widths === 'function' ? widths[i / (n - 1), i] : widths[i]) * 0.5;
    left.push({x: pts[i].x + nrm.x * w, y: pts[i].y + nrm.y * w});
    right.push({x: pts[i].x - nrm.x * w, y: pts[i].y - nrm.y * w});
  }
  return {left, right};
}

/** A soft vignette weight for the etched plate: 1 in the middle, 0 at edges. */
export function plateVignette(x, y) {
  const left = smoothstep01((x + 10) / 130);
  const right = smoothstep01((1510 - x) / 150);
  const top = smoothstep01((y - 452) / 70);
  const bottom = smoothstep01((905 - y) / 45);
  return clamp01(left * right * top * bottom);
}

export default {
  TAU, clamp, clamp01, lerp, smoothstep01, smootherstep01, easeOutCubic, easeInOutCubic,
  pulseAt, rampFrom, window01, qbez, resample, boundsOf, rgba, mixHex, normalOf, ribbonSides,
  plateVignette,
};
