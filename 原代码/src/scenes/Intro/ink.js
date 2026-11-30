// Intro · 铜版 / 活字共用的 Canvas 2D 笔法。
//
// 全部函数：显式设置样式、成对 save/restore、不依赖外部状态、不产生非有限值。
// 线条语言刻意做成"铜版"：细、干、略有断口与压力不匀；排线成组成片，而不是描边。
import {TAU, clamp01, lerp, normalOf, ribbonSides} from './mathx.js';
import {hashUnit, hashSigned} from '../../kit/prng.js';

/** Trace a polyline / closed polygon. */
export function polyPath(g, pts, closed = false) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
  return true;
}

export function fillPoly(g, pts, color, alpha = 1, blend = 'source-over') {
  if (!pts || pts.length < 3) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.globalCompositeOperation = blend;
  if (polyPath(g, pts, true)) g.fill();
  g.restore();
}

export function strokePoly(g, pts, opts = {}) {
  const {
    color = '#000', alpha = 1, width = 1, closed = false, blend = 'source-over',
    cap = 'round', join = 'round',
  } = opts;
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.05, width);
  g.lineCap = cap;
  g.lineJoin = join;
  g.globalCompositeOperation = blend;
  if (polyPath(g, pts, closed)) g.stroke();
  g.restore();
}

/**
 * Tapered stroke as a filled ribbon (canvas has no variable-width stroke).
 * Width goes w0 -> w1 along the polyline.
 */
export function taperStroke(g, pts, opts = {}) {
  const {
    w0 = 2, w1 = 0.6, color = '#000', alpha = 1, blend = 'source-over',
  } = opts;
  if (!pts || pts.length < 2) return;
  const n = pts.length;
  const widths = new Array(n);
  for (let i = 0; i < n; i++) widths[i] = Math.max(0.05, lerp(w0, w1, n === 1 ? 0 : i / (n - 1)));
  taperAlong(g, pts, widths, color, alpha, blend);
}

/** Tapered ribbon with explicit per-point widths. */
export function taperAlong(g, pts, widths, color, alpha = 1, blend = 'source-over') {
  if (!pts || pts.length < 2 || !widths || widths.length !== pts.length) return;
  const {left, right} = ribbonSides(pts, widths);
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.globalCompositeOperation = blend;
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * A hand-bitten copper line: 1-3 short segments, per-segment pressure and
 * small breaks so long lines never look vector-perfect.
 */
export function etchLine(g, a, b, opts = {}) {
  const {
    color = '#3B3128', alpha = 0.5, width = 1, seed = 'etch', bow = 0,
    breakChance = 0.28, jitter = 0.5,
  } = opts;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!(len > 0.01)) return;
  const nx = -dy / len;
  const ny = dx / len;
  const segs = len > 90 ? 3 : len > 34 ? 2 : 1;
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.globalCompositeOperation = 'source-over';
  for (let s = 0; s < segs; s++) {
    if (segs > 1 && hashUnit(seed + '/gap', s, 1) < breakChance) continue;
    const u0 = s / segs + (segs > 1 ? 0.02 : 0);
    const u1 = (s + 1) / segs - (segs > 1 ? 0.02 : 0);
    const p0 = {x: lerp(a.x, b.x, u0), y: lerp(a.y, b.y, u0)};
    const p1 = {x: lerp(a.x, b.x, u1), y: lerp(a.y, b.y, u1)};
    const j0 = hashSigned(seed + '/j0', s, 2) * jitter;
    const j1 = hashSigned(seed + '/j1', s, 3) * jitter;
    const c = {
      x: (p0.x + p1.x) / 2 + nx * bow + nx * hashSigned(seed + '/c', s, 4) * jitter,
      y: (p0.y + p1.y) / 2 + ny * bow + ny * hashSigned(seed + '/c', s, 5) * jitter,
    };
    g.globalAlpha = alpha * (0.62 + 0.38 * hashUnit(seed + '/a', s, 6));
    g.lineWidth = Math.max(0.05, width * (0.72 + 0.5 * hashUnit(seed + '/w', s, 7)));
    g.beginPath();
    g.moveTo(p0.x + nx * j0, p0.y + ny * j0);
    g.quadraticCurveTo(c.x, c.y, p1.x + nx * j1, p1.y + ny * j1);
    g.stroke();
  }
  g.restore();
}

/** Straight parallel hatching clipped to a polygon. */
export function hatchPoly(g, pts, opts = {}) {
  const {
    angle = 0.6, step = 5, width = 0.8, color = '#3B3128', alpha = 0.28,
    seed = 'hatch', breakChance = 0.2, jitterAlpha = 0.5,
  } = opts;
  if (!pts || pts.length < 3 || step <= 0.2) return;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + 6;
  g.save();
  if (!polyPath(g, pts, true)) { g.restore(); return; }
  g.clip();
  g.translate(cx, cy);
  g.rotate(angle);
  g.strokeStyle = color;
  g.lineCap = 'butt';
  g.globalCompositeOperation = 'source-over';
  g.lineWidth = Math.max(0.05, width);
  let i = 0;
  for (let y = -R; y <= R; y += step, i++) {
    if (breakChance > 0 && hashUnit(seed + '/row', i, 1) < breakChance * 0.35) continue;
    g.globalAlpha = alpha * (1 - jitterAlpha * 0.5 + jitterAlpha * hashUnit(seed + '/rowa', i, 2));
    g.beginPath();
    g.moveTo(-R, y);
    g.lineTo(R, y);
    g.stroke();
  }
  g.restore();
}

/**
 * Contour hatching for hills / water margins: parallel offset copies of a top
 * curve, clipped to the shape. The lines follow the silhouette like a burin.
 */
export function contourHatch(g, topPts, opts = {}) {
  const {
    step = 6, count = 12, color = '#3B3128', alpha = 0.24, width = 0.75,
    seed = 'contour', bottom = 880, jitter = 0.6, breakChance = 0.22,
  } = opts;
  if (!topPts || topPts.length < 2) return;
  const clip = topPts.concat([
    {x: topPts[topPts.length - 1].x, y: bottom},
    {x: topPts[0].x, y: bottom},
  ]);
  g.save();
  if (!polyPath(g, clip, true)) { g.restore(); return; }
  g.clip();
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.globalCompositeOperation = 'source-over';
  for (let k = 1; k <= count; k++) {
    if (count > 3 && hashUnit(seed + '/row', k, 1) < breakChance) continue;
    g.globalAlpha = alpha * (0.55 + 0.45 * hashUnit(seed + '/rowa', k, 2));
    g.lineWidth = Math.max(0.05, width * (0.8 + 0.35 * hashUnit(seed + '/roww', k, 3)));
    g.beginPath();
    for (let i = 0; i < topPts.length; i++) {
      const p = topPts[i];
      const dy = k * step * (0.85 + 0.3 * hashUnit(seed + '/rowj', k, 4)) +
        Math.sin(i * 0.35 + k) * jitter;
      const x = p.x;
      const y = p.y + dy;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}

/** Stipple dots inside a rectangular region (engraved shadow grain). */
export function stipple(g, region, opts = {}) {
  const {
    count = 40, r = 0.8, color = '#3B3128', alpha = 0.3, seed = 'stip', rJitter = 0.7,
  } = opts;
  const x0 = Math.min(region.x0, region.x1);
  const x1 = Math.max(region.x0, region.x1);
  const y0 = Math.min(region.y0, region.y1);
  const y1 = Math.max(region.y0, region.y1);
  g.save();
  g.fillStyle = color;
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < count; i++) {
    const x = lerp(x0, x1, hashUnit(seed + '/x', i, 1));
    const y = lerp(y0, y1, hashUnit(seed + '/y', i, 2));
    g.globalAlpha = alpha * (0.5 + 0.5 * hashUnit(seed + '/a', i, 3));
    g.beginPath();
    g.arc(x, y, Math.max(0.1, r * (1 - rJitter * 0.5 + rJitter * hashUnit(seed + '/r', i, 4))), 0, TAU);
    g.fill();
  }
  g.restore();
}

export function dot(g, x, y, r, color, alpha = 1, blend = 'source-over') {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(r > 0)) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.globalCompositeOperation = blend;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.restore();
}

export function ring(g, cx, cy, r, width, color, alpha = 1, blend = 'source-over', a0 = 0, a1 = TAU) {
  if (!(r > 0) || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.05, width);
  g.globalCompositeOperation = blend;
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.stroke();
  g.restore();
}

export function softBlob(g, cx, cy, rx, ry, rot, color, alpha = 1, blend = 'source-over') {
  if (!(rx > 0) || !(ry > 0)) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.globalCompositeOperation = blend;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, rot, 0, TAU);
  g.fill();
  g.restore();
}

/** A gently bowed line, used for ruts, distant water and cloud contours. */
export function bowedLine(g, x0, x1, y, amp, waves, phase, opts = {}) {
  const {color = '#3B3128', alpha = 0.3, width = 0.8, step = 9, blend = 'source-over'} = opts;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.05, width);
  g.lineCap = 'round';
  g.globalCompositeOperation = blend;
  g.beginPath();
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    const yv = y + Math.sin((x / Math.max(1, x1 - x0)) * Math.PI * waves * 2 + phase) * amp;
    if (x === x0) g.moveTo(x, yv);
    else g.lineTo(x, yv);
  }
  g.stroke();
  g.restore();
}

/** A soft radial "wiped plate" halo, used behind the living figure. */
export function paperHalo(g, cx, cy, r, color, alpha = 1) {
  if (!(r > 0)) return;
  g.save();
  const rad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  rad.addColorStop(0, 'rgba(248,241,224,' + clamp01(alpha) + ')');
  rad.addColorStop(0.55, 'rgba(246,238,217,' + clamp01(alpha * 0.6) + ')');
  rad.addColorStop(1, 'rgba(244,234,210,0)');
  g.fillStyle = rad;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.restore();
}

export default {
  polyPath, fillPoly, strokePoly, taperStroke, taperAlong, etchLine, hatchPoly,
  contourHatch, stipple, dot, ring, softBlob, bowedLine, paperHalo,
};
