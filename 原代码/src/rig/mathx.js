// Small, dependency-free vector / curve / IK helpers for the F2 rig.
// Pure functions only: no canvas, no time, no randomness.

export const TAU = Math.PI * 2;

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => (b - a === 0 ? 0 : (x - a) / (b - a));

export function smoothstep(edge0, edge1, x) {
  const t = clamp01(invLerp(edge0, edge1, x));
  return t * t * (3 - 2 * t);
}

export function smoothstep01(x) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export const add = (a, b) => ({x: a.x + b.x, y: a.y + b.y});
export const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
export const mul = (a, s) => ({x: a.x * s, y: a.y * s});
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const len = (a) => Math.hypot(a.x, a.y);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function norm(a) {
  const l = len(a);
  return l > 1e-12 ? {x: a.x / l, y: a.y / l} : {x: 1, y: 0};
}

export const perp = (a) => ({x: -a.y, y: a.x});
export const rot = (a, ang) => ({
  x: a.x * Math.cos(ang) - a.y * Math.sin(ang),
  y: a.x * Math.sin(ang) + a.y * Math.cos(ang),
});
export const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
export const polar = (c, ang, r) => ({x: c.x + Math.cos(ang) * r, y: c.y + Math.sin(ang) * r});
export const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const round = (x, p = 1e6) => Math.round(x * p) / p;
export const mod = (x, m) => ((x % m) + m) % m;

/** Cubic Bezier point. */
export function bezier3(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Sample a cubic Bezier into n+1 points. */
export function sampleBezier3(p0, p1, p2, p3, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(bezier3(p0, p1, p2, p3, i / n));
  return out;
}

/** Catmull-Rom through points (closed by default) -> dense polyline. */
export function sampleCatmullRom(points, {closed = true, perSegment = 8, alpha = 0.5} = {}) {
  const n = points.length;
  if (n < 2) return points.map((p) => ({x: p.x, y: p.y}));
  const at = (i) => {
    if (closed) return points[mod(i, n)];
    return points[clamp(i, 0, n - 1)];
  };
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment;
      out.push(catmullRomPoint(p0, p1, p2, p3, t, alpha));
    }
  }
  if (!closed) out.push({x: at(n - 1).x, y: at(n - 1).y});
  else out.push({x: out[0].x, y: out[0].y});
  return out;
}

function catmullRomPoint(p0, p1, p2, p3, t, alpha) {
  // Centripetal Catmull-Rom (alpha = 0.5) is stable for uneven spacing.
  const d1 = Math.pow(Math.max(dist(p0, p1), 1e-6), alpha);
  const d2 = Math.pow(Math.max(dist(p1, p2), 1e-6), alpha);
  const d3 = Math.pow(Math.max(dist(p2, p3), 1e-6), alpha);
  const t0 = 0;
  const t1 = t0 + d1;
  const t2 = t1 + d2;
  const t3 = t2 + d3;
  const tt = lerp(t1, t2, t);
  const lerpP = (a, b, ta, tb) => {
    const w = (tt - ta) / (tb - ta || 1e-6);
    return {x: lerp(a.x, b.x, w), y: lerp(a.y, b.y, w)};
  };
  const A1 = lerpP(p0, p1, t0, t1);
  const A2 = lerpP(p1, p2, t1, t2);
  const A3 = lerpP(p2, p3, t2, t3);
  const B1 = lerpP(A1, A2, t0, t2);
  const B2 = lerpP(A2, A3, t1, t3);
  return lerpP(B1, B2, t1, t2);
}

/** Unit tangents along a polyline (central differences, clamped ends). */
export function tangents(points, closed = false) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = closed ? points[mod(i - 1, n)] : points[clamp(i - 1, 0, n - 1)];
    const b = closed ? points[mod(i + 1, n)] : points[clamp(i + 1, 0, n - 1)];
    out.push(norm(sub(b, a)));
  }
  return out;
}

/** Resample a polyline to a fixed number of evenly spaced points. */
export function resample(points, n) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + dist(points[i - 1], points[i]));
  const total = cum[cum.length - 1];
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1e-9;
    const t = clamp01((target - cum[j]) / seg);
    out.push({
      x: lerp(points[j].x, points[j + 1].x, t),
      y: lerp(points[j].y, points[j + 1].y, t),
    });
  }
  return out;
}

/**
 * Two-bone IK. The joint is placed on one side of the a->target chord.
 * The chain is clamped just short of full extension so it never snaps straight.
 * Returns {joint, reach, applied, h, fullyExtended}.
 */
export function twoBoneIK(a, target, l1, l2, side = 1, eps = 1e-4) {
  const v = sub(target, a);
  const raw = len(v);
  const maxD = l1 + l2 - eps;
  const minD = Math.abs(l1 - l2) + eps;
  const d = clamp(raw, minD, maxD);
  const u = raw > 1e-9 ? {x: v.x / raw, y: v.y / raw} : {x: 0, y: 1};
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const n = {x: -u.y, y: u.x};
  return {
    joint: {x: a.x + u.x * along + n.x * h * side, y: a.y + u.y * along + n.y * h * side},
    reach: raw,
    applied: d,
    h,
    fullyExtended: raw >= maxD,
  };
}

/** Normal pointing to the body's rear (a limb's trailing edge) for a direction. */
export function backNormal(dir) {
  const n = {x: -dir.y, y: dir.x};
  return n.x < 0 ? n : {x: -n.x, y: -n.y};
}

/** Outer tangent lines between two circles (used for the bicycle chain). */
export function outerTangents(c1, r1, c2, r2) {
  const d = dist(c1, c2);
  if (d <= Math.abs(r1 - r2) + 1e-9) return null;
  const base = Math.atan2(c2.y - c1.y, c2.x - c1.x);
  const phi = Math.acos(clamp((r1 - r2) / d, -1, 1));
  const t1 = {x: c1.x + r1 * Math.cos(base + phi), y: c1.y + r1 * Math.sin(base + phi)};
  const t2 = {x: c2.x + r2 * Math.cos(base + phi), y: c2.y + r2 * Math.sin(base + phi)};
  const b1 = {x: c1.x + r1 * Math.cos(base - phi), y: c1.y + r1 * Math.sin(base - phi)};
  const b2 = {x: c2.x + r2 * Math.cos(base - phi), y: c2.y + r2 * Math.sin(base - phi)};
  return {top: [t1, t2], bottom: [b1, b2]};
}

/** Offset a polyline both ways by per-point half widths (open ends, no caps). */
export function offsetPolyline(pts, widths) {
  const n = pts.length;
  const tg = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    tg.push(norm(sub(b, a)));
  }
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const nr = {x: -tg[i].y, y: tg[i].x};
    left.push({x: pts[i].x + nr.x * widths[i], y: pts[i].y + nr.y * widths[i]});
    right.push({x: pts[i].x - nr.x * widths[i], y: pts[i].y - nr.y * widths[i]});
  }
  return {left, right};
}

/** Uniformly sample an arc. */
export function arcPoints(c, r, a0, a1, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(polar(c, lerp(a0, a1, i / n), r));
  return out;
}

/** Offset a polyline on both sides: used for tapered ribbons (necks, limbs). */
export function ribbonOutline(points, widths) {
  const n = points.length;
  const tg = tangents(points, false);
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const nr = {x: -tg[i].y, y: tg[i].x};
    const w = widths[i];
    left.push({x: points[i].x + nr.x * w, y: points[i].y + nr.y * w});
    right.push({x: points[i].x - nr.x * w, y: points[i].y - nr.y * w});
  }
  return {left, right, outline: [...left, ...right.slice().reverse()]};
}

/** Smooth width profile helper: p in [0,1]. */
export function widthProfile(p, w0, w1, bulge = 0) {
  const base = lerp(w0, w1, smoothstep01(p));
  return base + bulge * Math.sin(Math.PI * p);
}

export const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
