// F5 ink kit - path geometry helpers for brush strokes and washes.
//
// Pure maths + Canvas 2D path builders. Nothing here touches styles, time or
// randomness except through explicit seeds.
import {hashUnit, noise1} from './prng.js';

export const TAU = Math.PI * 2;

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const pt = (x, y) => ({x, y});

/** Drop consecutive duplicates / non-finite points. */
export function cleanPoints(points) {
  const out = [];
  if (!Array.isArray(points)) return out;
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 1e-6 && Math.abs(last.y - p.y) < 1e-6) continue;
    out.push({x: p.x, y: p.y});
  }
  return out;
}

/** Cumulative arc length (length === points.length). */
export function cumulative(points, closed = false) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + dist(points[i - 1], points[i]));
  if (closed && points.length > 1) cum.push(cum[cum.length - 1] + dist(points[points.length - 1], points[0]));
  return cum;
}

/** Catmull-Rom smoothing. Returns a dense polyline (no corners). */
export function catmullRom(points, samples = 6, closed = false) {
  const p = cleanPoints(points);
  if (p.length < 3) return resample(p, 2, closed);
  const out = [];
  const n = p.length;
  const get = (i) => {
    if (closed) return p[(i + n) % n];
    if (i < 0) return {x: 2 * p[0].x - p[1].x, y: 2 * p[0].y - p[1].y};
    if (i >= n) return {x: 2 * p[n - 1].x - p[n - 2].x, y: 2 * p[n - 1].y - p[n - 2].y};
    return p[i];
  };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < samples; s++) {
      const t = s / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  if (closed) out.push({x: out[0].x, y: out[0].y});
  else out.push({x: p[n - 1].x, y: p[n - 1].y});
  return out;
}

/** Resample a polyline at (roughly) fixed arc-length steps. */
export function resample(points, step = 3, closed = false) {
  const p = cleanPoints(points);
  if (p.length < 2) return p;
  const cum = cumulative(p, closed);
  const total = cum[cum.length - 1];
  const count = Math.max(2, Math.ceil(total / Math.max(0.25, step)));
  const out = [];
  let seg = 1;
  for (let i = 0; i <= count; i++) {
    const target = (total * i) / count;
    while (seg < p.length - 1 && cum[seg] < target) seg++;
    const span = cum[seg] - cum[seg - 1] || 1;
    const u = clamp((target - cum[seg - 1]) / span);
    out.push({
      x: lerp(p[seg - 1].x, p[seg].x, u),
      y: lerp(p[seg - 1].y, p[seg].y, u),
    });
  }
  return out;
}

/** Sub-polyline between normalised arc-length t0..t1. */
export function sliceByT(points, t0 = 0, t1 = 1, steps = 10) {
  const p = cleanPoints(points);
  if (p.length < 2) return p;
  const cum = cumulative(p);
  const total = cum[cum.length - 1] || 1;
  const a = clamp(t0) * total;
  const b = clamp(t1) * total;
  const at = (s) => {
    const q = clamp(s, 0, total);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < q) i++;
    const span = cum[i] - cum[i - 1] || 1;
    const u = (q - cum[i - 1]) / span;
    return {x: lerp(p[i - 1].x, p[i].x, u), y: lerp(p[i - 1].y, p[i].y, u)};
  };
  const out = [];
  const n = Math.max(2, steps);
  for (let k = 0; k <= n; k++) out.push(at(a + ((b - a) * k) / n));
  return out;
}

/** Unit normals (rotate tangent +90deg). */
export function normalsOf(points, closed = false) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    out.push({x: nx / len, y: ny / len});
  }
  if (closed && n > 2) {
    const a = points[n - 1];
    const b = points[1];
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    out[0] = {x: nx / len, y: ny / len};
  }
  return out;
}

/** Shift a polyline along its normals by a scalar or per-point offset. */
export function offsetPolyline(points, offset) {
  const nrm = normalsOf(points);
  return points.map((p, i) => {
    const d = typeof offset === 'function' ? offset(i / Math.max(1, points.length - 1), i) : offset;
    return {x: p.x + nrm[i].x * d, y: p.y + nrm[i].y * d};
  });
}

/** Hand-tremor wobble: deterministic smooth displacement along the normals. */
export function wobble(points, amplitude, seed = 'wobble', freq = 1) {
  const nrm = normalsOf(points);
  return points.map((p, i) => {
    const d = (noise1(seed, (i / Math.max(1, points.length - 1)) * 6 * freq) - 0.5) * 2 * amplitude;
    return {x: p.x + nrm[i].x * d, y: p.y + nrm[i].y * d};
  });
}

/** Build a variable-width ribbon path (flat ends; the painter adds round caps). */
export function ribbonPath(g, points, halfWidth, opts = {}) {
  const pts = cleanPoints(points);
  const n = pts.length;
  if (n < 2) return false;
  const closed = opts.closed === true;
  const nrm = normalsOf(pts, closed);
  const hw = (i) => Math.max(0.05, typeof halfWidth === 'function' ? halfWidth(i / (n - 1), i) : Array.isArray(halfWidth) ? halfWidth[Math.min(n - 1, i)] : halfWidth);
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const h = hw(i);
    L.push({x: pts[i].x + nrm[i].x * h, y: pts[i].y + nrm[i].y * h});
    R.push({x: pts[i].x - nrm[i].x * h, y: pts[i].y - nrm[i].y * h});
  }
  g.beginPath();
  g.moveTo(L[0].x, L[0].y);
  for (let i = 1; i < n; i++) g.lineTo(L[i].x, L[i].y);
  if (closed) {
    // Walk back along the inside and close the ring.
    for (let i = n - 1; i >= 0; i--) g.lineTo(R[i].x, R[i].y);
    g.closePath();
    return true;
  }
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i].x, R[i].y);
  g.closePath();
  return true;
}

/** Polygon path (straight segments). */
export function polyPath(g, points, close = true) {
  const p = cleanPoints(points);
  if (p.length < 2) return false;
  g.beginPath();
  g.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y);
  if (close) g.closePath();
  return true;
}

/** Smooth closed path through points using midpoint quadratics. */
export function smoothPath(g, points, close = true) {
  const p = cleanPoints(points);
  if (p.length < 3) return polyPath(g, p, close);
  const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
  g.beginPath();
  const start = close ? mid(p[p.length - 1], p[0]) : p[0];
  g.moveTo(start.x, start.y);
  const last = close ? p.length : p.length - 1;
  for (let i = 0; i < last; i++) {
    const current = p[i];
    const next = p[(i + 1) % p.length];
    const m = mid(current, next);
    g.quadraticCurveTo(current.x, current.y, m.x, m.y);
  }
  if (close) g.closePath();
  return true;
}

/** Irregular closed blob points (deterministic radial noise). */
export function blobPoints({x = 0, y = 0, rx = 10, ry = 10, rot = 0, seed = 'blob', points = 20, rough = 0.14, squash = 0} = {}) {
  const out = [];
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU;
    const k = 1 + (hashUnit(seed, i, 3) - 0.5) * 2 * rough + Math.sin(a * 2 + hashUnit(seed, 5) * TAU) * rough * 0.5;
    const lx = Math.cos(a) * rx * k;
    const ly = Math.sin(a) * ry * k * (1 - squash * Math.cos(a));
    out.push({x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos});
  }
  return out;
}

/** Add a soft irregular blob path to g. */
export function blobPath(g, opts) {
  const pts = blobPoints(opts);
  smoothPath(g, pts, true);
  return pts;
}

/** Ray-cast point-in-polygon. */
export function pointInPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}

/** Bounding box of a point list. */
export function bboxOf(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (!p) continue;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {x: minX, y: minY, w: maxX - minX, h: maxY - minY, minX, minY, maxX, maxY};
}

/** Points along an arc. */
export function arcPoints(cx, cy, r, a0, a1, steps = 12) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

/** Signed area (positive = clockwise in screen space). */
export function polyArea(points) {
  let s = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    s += (points[j].x + points[i].x) * (points[j].y - points[i].y);
  }
  return s / 2;
}

/** Taper multipliers: soft at both ends, belly in the middle. */
export function taperProfile(n, {inFrac = 0.14, outFrac = 0.28, belly = 0.12, min = 0.18} = {}) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const a = inFrac > 0 ? smoothstep(t / inFrac) : 1;
    const b = outFrac > 0 ? smoothstep((1 - t) / outFrac) : 1;
    const shape = Math.max(min, Math.min(a, b));
    out[i] = shape * (1 + belly * Math.sin(Math.PI * t));
  }
  return out;
}

/** Piecewise-linear press profile: knots [{t, k}] with k = width multiplier. */
export function pressAt(press, t) {
  if (!press || !press.length) return 1;
  if (t <= press[0].t) return press[0].k;
  for (let i = 1; i < press.length; i++) {
    if (t <= press[i].t) {
      const a = press[i - 1];
      const b = press[i];
      const u = (t - a.t) / (b.t - a.t || 1);
      return a.k + (b.k - a.k) * smoothstep(u);
    }
  }
  return press[press.length - 1].k;
}
