// S18 · shared Canvas 2D path / shape helpers.
//
// Pure drawing helpers only. They receive an already-clipped context in panel
// coordinates and never touch world state. Every helper that saves restores.
import {
  TAU, clamp01, rgba, mix, hashUnit,
} from './palette.js';

/** Build a polyline path (no beginPath side effects outside the call). */
export function tracePoly(g, pts, closed = false) {
  if (!pts || pts.length === 0) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

/** Catmull-Rom spline through closed points, converted to cubic Béziers. */
export function traceSmoothClosed(g, pts) {
  if (!pts || pts.length < 3) return;
  const n = pts.length;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    g.bezierCurveTo(c1x, c1y, c2x, c2y, p2.x, p2.y);
  }
  g.closePath();
}

/** Catmull-Rom spline through open points. */
export function traceSmoothOpen(g, pts) {
  if (!pts || pts.length < 2) return;
  if (pts.length === 2) {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    g.lineTo(pts[1].x, pts[1].y);
    return;
  }
  const n = pts.length;
  const at = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    g.bezierCurveTo(
      p1.x + (p2.x - p0.x) / 6,
      p1.y + (p2.y - p0.y) / 6,
      p2.x - (p3.x - p1.x) / 6,
      p2.y - (p3.y - p1.y) / 6,
      p2.x,
      p2.y,
    );
  }
}

export function solidPoly(g, pts, fill, alpha = 1) {
  if (!pts || pts.length < 3) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  tracePoly(g, pts, true);
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

export function solidSmooth(g, pts, fill, alpha = 1) {
  if (!pts || pts.length < 3) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  traceSmoothClosed(g, pts);
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

export function strokeSmooth(g, pts, stroke, width, alpha = 1, closed = true) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  if (closed) traceSmoothClosed(g, pts);
  else traceSmoothOpen(g, pts);
  g.strokeStyle = stroke;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}

export function line(g, a, b, color, width = 1, alpha = 1, dash = null) {
  if (!a || !b) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

/** Wide low-alpha glow pass followed by a bright core. */
export function neonLine(g, a, b, color, width = 1.4, glow = 0.0, alpha = 1) {
  if (!a || !b) return;
  if (glow > 0) {
    g.save();
    g.globalAlpha = clamp01(alpha * 0.22);
    g.strokeStyle = color;
    g.lineWidth = width + glow;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
    g.restore();
  }
  line(g, a, b, color, width, alpha);
}

/** Ribbon polygon around a polyline with per-point half-widths. */
export function ribbon(pts, widths) {
  if (!pts || pts.length < 2) return [];
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = widths[i] ?? widths[widths.length - 1] ?? 2;
    left.push({x: p.x - dy * w, y: p.y + dx * w});
    right.push({x: p.x + dy * w, y: p.y - dx * w});
  }
  return [...left, ...right.reverse()];
}

export function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.min(Math.abs(r), Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

/** Classic 2 px bevel box: light top/left, dark bottom/right. */
export function bevelBox(g, x, y, w, h, {
  fill = '#C4C4CC', light = '#FFFFFF', dark = '#5E5E6A', bevel = 2, alpha = 1,
} = {}) {
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.fillStyle = light;
  g.fillRect(x, y, w, bevel);
  g.fillRect(x, y, bevel, h);
  g.fillStyle = dark;
  g.fillRect(x, y + h - bevel, w, bevel);
  g.fillRect(x + w - bevel, y, bevel, h);
  g.restore();
}

/** Inset bevel (sunken field) used by the Win95 progress bar. */
export function insetBox(g, x, y, w, h, {
  fill = '#FFFFFF', light = '#5E5E6A', dark = '#FFFFFF', bevel = 1, alpha = 1,
} = {}) {
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.fillStyle = light;
  g.fillRect(x, y, w, bevel);
  g.fillRect(x, y, bevel, h);
  g.fillStyle = dark;
  g.fillRect(x, y + h - bevel, w, bevel);
  g.fillRect(x + w - bevel, y, bevel, h);
  g.restore();
}

export function text(g, str, x, y, {
  font = '600 20px sans-serif', fill = '#FFFFFF', align = 'left', baseline = 'alphabetic',
  alpha = 1, shadow = null, shadowBlur = 0,
} = {}) {
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (shadow) {
    g.shadowColor = shadow;
    g.shadowBlur = shadowBlur;
  }
  g.fillText(str, x, y);
  g.restore();
}

export function star4(g, x, y, r, color, alpha = 1, rot = 0) {
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * TAU;
    const rr = i % 2 === 0 ? r : r * 0.24;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/** Soft radial glow. r0/r1 are radii; alpha is the centre alpha. */
export function radialGlow(g, cx, cy, r0, r1, color, alpha = 0.4) {
  if (!(r1 > r0) || !(r1 > 0)) return;
  g.save();
  const grad = g.createRadialGradient(cx, cy, Math.max(0, r0), cx, cy, r1);
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(0.55, rgba(color, alpha * 0.34));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, r1, 0, TAU);
  g.fill();
  g.restore();
}

/** A deterministic set of marble veins (cubic Béziers) inside a bbox. */
export function makeVeins(seed, bbox, count = 5) {
  const {x0, y0, x1, y1} = bbox;
  const w = x1 - x0;
  const h = y1 - y0;
  const veins = [];
  for (let i = 0; i < count; i++) {
    const a = {
      x: x0 + hashUnit(seed, i, 1) * w,
      y: y0 + hashUnit(seed, i, 2) * h,
    };
    const len = (0.18 + hashUnit(seed, i, 3) * 0.42) * Math.max(w, h);
    const ang = -0.85 + hashUnit(seed, i, 4) * 1.7;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const b = {x: a.x + dx, y: a.y + dy};
    const c1 = {
      x: a.x + dx * 0.28 + (hashUnit(seed, i, 5) - 0.5) * h * 0.24,
      y: a.y + dy * 0.28 + (hashUnit(seed, i, 6) - 0.5) * h * 0.24,
    };
    const c2 = {
      x: a.x + dx * 0.72 + (hashUnit(seed, i, 7) - 0.5) * h * 0.2,
      y: a.y + dy * 0.72 + (hashUnit(seed, i, 8) - 0.5) * h * 0.2,
    };
    veins.push({
      a, c1, c2, b,
      width: 0.45 + hashUnit(seed, i, 9) * 1.1,
      alpha: 0.1 + hashUnit(seed, i, 10) * 0.2,
      color: hashUnit(seed, i, 11) > 0.72 ? '#8E7692' : '#B9A1BD',
    });
  }
  return veins;
}

export function drawVeins(g, veins, alphaScale = 1) {
  for (const v of veins) {
    g.save();
    g.globalAlpha = clamp01(v.alpha * alphaScale);
    g.strokeStyle = v.color;
    g.lineWidth = v.width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(v.a.x, v.a.y);
    g.bezierCurveTo(v.c1.x, v.c1.y, v.c2.x, v.c2.y, v.b.x, v.b.y);
    g.stroke();
    g.restore();
  }
}

/** Dark drop shadow ellipse under a wheel. */
export function contactPool(g, x, y, rx, ry, color = '#12041F', alpha = 0.45) {
  if (!(rx > 0) || !(ry > 0)) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** Colour interpolation used by faceted low-poly props. */
export const facet = (a, b, t) => mix(a, b, clamp01(t));

export default {
  tracePoly, traceSmoothClosed, traceSmoothOpen, solidPoly, solidSmooth, strokeSmooth,
  line, neonLine, ribbon, roundRectPath, bevelBox, insetBox, text, star4, radialGlow,
  makeVeins, drawVeins, contactPool, facet,
};
