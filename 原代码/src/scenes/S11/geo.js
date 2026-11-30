// S11 · drawing / geometry helpers.
//
// Everything here is a pure function of its arguments. No module-level mutable
// state, no clocks, no randomness: the determinism scan is strict.
import {clamp, clamp01, lerp, smoothstep01, mix, withAlpha} from '../kit/curve.js';

export {clamp, clamp01, lerp, smoothstep01, mix, withAlpha};

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const add = (a, b) => ({x: a.x + b.x, y: a.y + b.y});
export const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
export const mul = (a, s) => ({x: a.x * s, y: a.y * s});
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const lenOf = (a) => Math.hypot(a.x, a.y);
export const distOf = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const unitOf = (a) => {
  const l = Math.hypot(a.x, a.y) || 1;
  return {x: a.x / l, y: a.y / l};
};
export const normalOf = (a) => ({x: -a.y, y: a.x});
export const rotPt = (p, ang) => ({
  x: p.x * Math.cos(ang) - p.y * Math.sin(ang),
  y: p.x * Math.sin(ang) + p.y * Math.cos(ang),
});
export const polar = (c, ang, r) => ({x: c.x + Math.cos(ang) * r, y: c.y + Math.sin(ang) * r});

export function atLine(pts, t) {
  if (!pts || pts.length === 0) return {x: 0, y: 0};
  if (pts.length === 1) return {...pts[0]};
  const u = clamp01(t) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(u));
  return {x: lerp(pts[i].x, pts[i + 1].x, u - i), y: lerp(pts[i].y, pts[i + 1].y, u - i)};
}

/** One quadratic / cubic Bezier sampler. */
export function bez2(p0, p1, p2, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = 1 - t;
    out.push({
      x: s * s * p0.x + 2 * s * t * p1.x + t * t * p2.x,
      y: s * s * p0.y + 2 * s * t * p1.y + t * t * p2.y,
    });
  }
  return out;
}

export function bez3(p0, p1, p2, p3, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = 1 - t;
    out.push({
      x: s * s * s * p0.x + 3 * s * s * t * p1.x + 3 * s * t * t * p2.x + t * t * t * p3.x,
      y: s * s * s * p0.y + 3 * s * s * t * p1.y + 3 * s * t * t * p2.y + t * t * t * p3.y,
    });
  }
  return out;
}

/** Catmull-Rom through the points, open. */
export function smoothOpen(pts, perSegment = 6, tension = 0.5) {
  if (!pts || pts.length < 2) return pts ? [...pts] : [];
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? perSegment : perSegment;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: tension * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: tension * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push(pts[n - 1]);
  return out;
}

/** Catmull-Rom through the points, closed. */
export function smoothClosed(pts, perSegment = 6, tension = 0.5) {
  if (!pts || pts.length < 3) return pts ? [...pts] : [];
  const n = pts.length;
  const out = [];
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
        x: tension * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: tension * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Canvas primitives
// ---------------------------------------------------------------------------

export function fill(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fill();
  g.restore();
}

export function fillSmooth(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3) return;
  fill(g, smoothClosed(pts, 5), color, alpha);
}

export function rect(g, x, y, w, h, color, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

export function line(g, x1, y1, x2, y2, w, color, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

export function segs(g, items, w, color, alpha = 1) {
  if (!items || items.length === 0) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  for (const s of items) {
    if (!s) continue;
    if (s.length >= 4) {
      g.moveTo(s[0], s[1]);
      g.lineTo(s[2], s[3]);
    } else if (s.a && s.b) {
      g.moveTo(s.a.x, s.a.y);
      g.lineTo(s.b.x, s.b.y);
    }
  }
  g.stroke();
  g.restore();
}

export function polyline(g, pts, w, color, alpha = 1, close = false) {
  if (!pts || pts.length < 2) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.stroke();
  g.restore();
}

export function curve(g, pts, w, color, alpha = 1, close = false) {
  if (!pts || pts.length < 2) return;
  if (pts.length === 2) {
    polyline(g, pts, w, color, alpha, close);
    return;
  }
  const path = close ? smoothClosed(pts, 6) : smoothOpen(pts, 6);
  polyline(g, path, w, color, alpha, close);
  return path;
}

export function circlePts(x, y, r, n = 32) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push({x: x + Math.cos(a) * r, y: y + Math.sin(a) * r});
  }
  return pts;
}

export function ellipsePts(x, y, rx, ry, rot = 0, n = 24) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    pts.push({x: x + px * c - py * s, y: y + px * s + py * c});
  }
  return pts;
}

export function arcPts(cx, cy, r, a0, a1, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return pts;
}

export function disc(g, x, y, r, color, alpha = 1) {
  if (!(r > 0)) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.restore();
}

export function ring(g, x, y, r, w, color, alpha = 1, n = 40) {
  if (!(r > 0)) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
  g.restore();
}

/** A tapered woodblock ribbon: width breathes along the path like a carved line. */
export function carvedLine(g, pts, w, color, alpha = 1, seed = 0, taper = true) {
  if (!pts || pts.length < 2) return;
  const path = pts.length > 2 ? smoothOpen(pts, 3) : pts;
  const n = path.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const d = unitOf(sub(b, a));
    const nrm = normalOf(d);
    const u = n === 1 ? 0.5 : i / (n - 1);
    let width = w * (0.64 + 0.36 * (0.5 + 0.5 * Math.sin(i * 1.31 + seed * 1.7)));
    width *= 1 + 0.13 * Math.sin(i * 0.43 + seed);
    if (taper && w > 1.2) {
      const end = Math.min(1, Math.min(u, 1 - u) / 0.12);
      width *= 0.55 + 0.45 * smoothstep01(end);
    }
    left.push(add(path[i], mul(nrm, width * 0.5)));
    right.push(sub(path[i], mul(nrm, width * 0.5)));
  }
  const poly = left.concat(right.slice().reverse());
  fill(g, poly, color, alpha);
}

export function carvedClosed(g, pts, w, color, alpha = 1, seed = 0) {
  if (!pts || pts.length < 3) return;
  const path = smoothClosed(pts, 4);
  carvedLine(g, path.concat([path[0]]), w, color, alpha, seed, false);
}

/** Flat fill + carved keyblock outline. */
export function inkShape(g, pts, fillColor, inkColor, w = 1.2, alpha = 1, smooth = false) {
  if (!pts || pts.length < 3) return;
  const shape = smooth ? smoothClosed(pts, 5) : pts;
  fill(g, shape, fillColor, alpha);
  carvedClosed(g, shape, w, inkColor, Math.min(1, alpha * 1.05), 0.7);
}

/** A leaf / petal shape from base to tip. */
export function leafPts(base, tip, width, bend = 0.25) {
  const d = sub(tip, base);
  const n = normalOf(d);
  const mid = {x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2};
  const c1 = add(mid, mul(n, width + bend * width));
  const c2 = sub(mid, mul(n, width - bend * width));
  return bez2(base, c1, tip, 8).concat(bez2(tip, c2, base, 8).slice(1, -1));
}

/** Cherry petal with a notched tip. */
export function petalPts(cx, cy, r, ang, seed = 0) {
  const pts = [];
  const notch = 0.22 + 0.08 * Math.sin(seed * 3.1);
  for (let i = 0; i < 18; i++) {
    const u = i / 18;
    const a = ang + (u - 0.5) * Math.PI * 1.15;
    const wob = 1 + 0.12 * Math.sin(u * 9 + seed);
    const base = {x: cx + Math.cos(a) * r * wob, y: cy + Math.sin(a) * r * wob};
    pts.push(base);
  }
  const tip = {x: cx + Math.cos(ang) * r * (1 - notch), y: cy + Math.sin(ang) * r * (1 - notch)};
  pts.push(tip);
  return pts;
}

export function text(g, str, x, y, size, color, align = 'left', baseline = 'alphabetic', weight = 600, family = '"Noto Serif SC", serif') {
  g.save();
  g.font = weight + ' ' + size + 'px ' + family;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(str, x, y);
  g.restore();
}

/** A tiny irregular polygon around (x,y) — pebbles, moss, stains. */
export function blobPts(x, y, rx, ry, seed, n = 12) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const wob = 1 + 0.18 * Math.sin(i * 2.7 + seed) + 0.1 * Math.sin(i * 5.3 + seed * 2.1);
    pts.push({x: x + Math.cos(a) * rx * wob, y: y + Math.sin(a) * ry * wob});
  }
  return pts;
}

export default {
  TAU, DEG, clamp, clamp01, lerp, smoothstep01, mix, withAlpha,
  add, sub, mul, dot, lenOf, distOf, unitOf, normalOf, rotPt, polar,
  atLine, bez2, bez3, smoothOpen, smoothClosed,
  fill, fillSmooth, rect, line, segs, polyline, curve,
  circlePts, ellipsePts, arcPts, disc, ring, carvedLine, carvedClosed,
  inkShape, leafPts, petalPts, text, blobPts,
};
