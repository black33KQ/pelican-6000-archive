// S05 · 本场笔墨工具：在 F5 水墨工具包之上补山水画需要的几件事。
//
//   roughen       沿法线加确定性抖动：折线读成毛边，而不是 CAD 线
//   ridgeLine     山脊线：提按、两端渐隐
//   washFace      皴面：先铺淡墨，再压水线，边缘化开
//   mossAlong     点苔：沿脊线成组，近大远小
//   brokenStroke  断续墨线：一笔画不完的山脊
//   flick         一根短披麻/干笔
//   veil          纸色径向渐变（云气/高光），不用 filter
//
// 全部纯函数；随机只走 hashUnit(seed, i, j)。
import {
  clamp, smoothPath, polyPath, pointInPoly, bboxOf, catmullRom, resample, normalsOf,
} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {washPoly} from '../../kit/ink/wash.js';
import {INK_FIVE, withAlpha, mixHex} from '../../kit/ink/palette.js';

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
export const easeInOut = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

export function pathPoly(g, pts, close = true) {
  if (polyPath(g, pts, close)) g.closePath();
}

export function pathSmooth(g, pts, close = true) {
  smoothPath(g, pts, close);
}

/** 沿法线加确定性抖动：毛边。 */
export function roughen(pts, amp, seed, freq = 1) {
  const dense = resample(catmullRom(pts, 4, false), 3.2, false);
  const nrm = normalsOf(dense);
  return dense.map((p, i) => {
    const u = i / Math.max(1, dense.length - 1);
    const n = (hashUnit(seed, i, 1) - 0.5) * 2 + (hashUnit(seed, i >> 1, 7) - 0.5);
    const k = Math.sin(u * Math.PI) * 0.35 + 0.65;
    return {x: p.x + nrm[i].x * n * amp * k * freq, y: p.y + nrm[i].y * n * amp * k * freq};
  });
}

/** 折线按弧长取子段（0..1）。 */
export function subline(pts, t0, t1) {
  if (!pts || pts.length < 2) return [];
  const dense = resample(pts, 2.6, false);
  const a = Math.round(clamp01(t0) * (dense.length - 1));
  const b = Math.round(clamp01(t1) * (dense.length - 1));
  return dense.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** 山脊线：提按分明、两端渐隐。 */
export function ridgeLine(g, pts, o = {}) {
  if (!pts || pts.length < 2) return;
  const {
    w = 3, color = INK_FIVE.nong.hex, alpha = 0.8, seed = 'ridge',
    dry = 0.22, taperIn = 0.05, taperOut = 0.45, jitter = 0.16, belly = 0.18,
  } = o;
  stroke(g, pts, {
    width: [w, w * (1 + belly), w * 0.55],
    color,
    alpha,
    seed,
    taperIn,
    taperOut,
    belly,
    dry,
    wet: 0.12,
    jitter,
    smooth: true,
    spline: 5,
    step: 2.2,
  });
}

/** 皴面：淡墨 + 方向 + 边缘水线。 */
export function washFace(g, pts, o = {}) {
  if (!pts || pts.length < 4) return;
  const {
    color = INK_FIVE.zhong.hex, alpha = 0.2, seed = 'face',
    mottleCount = 16, tide = 0.4, granulation = 0.3, direction = 1, airFade = 0,
    airColor = '#EFE4C8', airFrom = 0.55,
  } = o;
  washPoly(g, pts, {
    color,
    alpha,
    seed,
    mottleCount,
    tide,
    granulation,
    direction,
    airFade,
    airColor,
    airFrom,
  });
}

/** 点苔：沿脊线成组落点。 */
export function mossAlong(g, pts, o = {}) {
  if (!pts || pts.length < 2) return 0;
  const {
    count = 8, r = 2.2, color = INK_FIVE.nong.hex, alpha = 0.7,
    seed = 'moss', spread = 4, side = 0,
  } = o;
  const dense = resample(pts, 4, false);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const k = Math.min(dense.length - 1, Math.floor(t * (dense.length - 1)));
    const p = dense[k];
    const q = dense[Math.min(dense.length - 1, k + 1)] ?? p;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = (hashUnit(seed, i, 1) - 0.5) * spread * 2 + side * spread;
    const along = (hashUnit(seed, i, 2) - 0.5) * 6;
    const x = p.x - (dy / len) * off + (dx / len) * along;
    const y = p.y + (dx / len) * off + (dy / len) * along;
    const rr = r * (0.55 + 0.9 * hashUnit(seed, i, 3));
    const clump = 1 + Math.floor(hashUnit(seed, i, 4) * 3);
    for (let c = 0; c < clump; c++) {
      dot(g, x + (hashUnit(seed, i * 7 + c, 5) - 0.5) * rr * 1.6,
        y + (hashUnit(seed, i * 7 + c, 6) - 0.5) * rr * 1.2,
        rr * (0.45 + 0.55 * hashUnit(seed, i * 7 + c, 7)), {
          color,
          alpha: alpha * (0.55 + 0.45 * hashUnit(seed, i * 7 + c, 8)),
          seed: seed + i + ':' + c,
          wet: 0.25,
          ring: 0.2,
        });
      n++;
    }
  }
  return n;
}

/** 一根短披麻 / 干笔。 */
export function flick(g, a, b, o = {}) {
  const {w = 1.6, color = INK_FIVE.nong.hex, alpha = 0.6, seed = 'flick', dry = 0.3, curve = 0} = o;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  stroke(g, [a, {x: mx - (dy / len) * curve, y: my + (dx / len) * curve}, b], {
    width: [w, w * 0.85, w * 0.25],
    color,
    alpha,
    seed,
    taperIn: 0.04,
    taperOut: 0.55,
    dry,
    wet: 0.1,
    jitter: 0.18,
    smooth: true,
  });
}

/** 纸色径向渐变（云气/高光）。 */
export function veil(g, x, y, rx, ry, alpha, color = '#EFE4C8', rot = 0) {
  if (alpha <= 0.002 || rx <= 0 || ry <= 0) return;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  grad.addColorStop(0, withAlpha(color, alpha));
  grad.addColorStop(0.55, withAlpha(color, alpha * 0.62));
  grad.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** 断续墨线：一条山脊被切成几段，段间留缝。 */
export function brokenStroke(g, pts, o = {}) {
  const {
    w = 3, color = INK_FIVE.nong.hex, alpha = 0.75, seed = 'bs',
    runs = 7, skip = 0.16, dry = 0.25, jitter = 0.18,
  } = o;
  const dense = resample(pts, 2.4, false);
  if (dense.length < 2) return;
  const per = Math.ceil(dense.length / runs);
  for (let r = 0; r < runs; r++) {
    if (hashUnit(seed, r, 1) < skip) continue;
    const a = r * per;
    const seg = dense.slice(Math.max(0, a - 1), Math.min(dense.length, a + per + 1));
    if (seg.length < 2) continue;
    stroke(g, seg, {
      width: [w * (0.7 + 0.5 * hashUnit(seed, r, 2)), w, w * 0.4],
      color,
      alpha: alpha * (0.6 + 0.4 * hashUnit(seed, r, 3)),
      seed: seed + r,
      taperIn: 0.06,
      taperOut: 0.34,
      dry,
      wet: 0.14,
      jitter,
      smooth: true,
      spline: 5,
    });
  }
}

/** 圆上的点列（闭合轮廓用）。 */
export function circlePts(cx, cy, r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

/** 主峰的横向放大：北宋巨碑是"宽"的，不是一根石柱。
 *  只对峰体/峰上瀑布使用；地面、桥、树、人不缩放。 */
export const PEAK_WIDE = Object.freeze({cx: 820, k: 1.05});
export function peakWide(g) {
  g.translate(PEAK_WIDE.cx, 0);
  g.scale(PEAK_WIDE.k, 1);
  g.translate(-PEAK_WIDE.cx, 0);
}

/** 多边形内一点。 */
export const inside = (pts, x, y) => pointInPoly(pts, x, y);

export const warmOf = (hex, t) => mixHex(hex, '#A85C33', t);
export const coolOf = (hex, t) => mixHex(hex, '#33465C', t);

export {hashUnit, bboxOf, clamp, withAlpha};

export default {
  TAU, clamp01, lerp, easeOut, easeInOut, pathPoly, pathSmooth, roughen, subline,
  ridgeLine, washFace, mossAlong, flick, veil, brokenStroke, circlePts, inside,
  peakWide, PEAK_WIDE, warmOf, coolOf,
};
