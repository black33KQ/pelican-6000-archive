// S19 · Canvas 2D primitives. Every helper is a pure draw: no time, no
// randomness, no module state. Coordinates are section units (1 u ~ 0.94 px).
import {TAU, clamp01} from './mathx.js';
import {FONT, font} from './palette.js';

/** Append a rounded rectangle to the current path (caller owns beginPath). */
export function roundRectSub(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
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

export function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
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

export function roundRect(g, x, y, w, h, r, {fill = null, stroke = null, lw = 1, alpha = 1} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  roundRectPath(g, x, y, w, h, r);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(0.05, lw);
    g.stroke();
  }
  g.restore();
}

export function trace(g, pts, closed = true) {
  g.beginPath();
  if (!pts || pts.length === 0) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

/** Smooth polyline (quadratic midpoint smoothing) — used for organic outlines. */
export function smoothTrace(g, pts, closed = true) {
  const n = pts ? pts.length : 0;
  if (n < 2) return;
  g.beginPath();
  if (closed) {
    const a = pts[n - 1];
    const b = pts[0];
    g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      g.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
    g.closePath();
    return;
  }
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < n - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  g.lineTo(pts[n - 1].x, pts[n - 1].y);
}

export function fillPts(g, pts, {fill = null, stroke = null, lw = 1, closed = true, alpha = 1, smooth = false} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha *= alpha;
  if (smooth) smoothTrace(g, pts, closed);
  else trace(g, pts, closed);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(0.05, lw);
    g.stroke();
  }
  g.restore();
}

export function strokePts(g, pts, {stroke, lw = 1, closed = false, alpha = 1, dash = null, smooth = false, cap = 'round', join = 'round'} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(0.05, lw);
  g.lineCap = cap;
  g.lineJoin = join;
  if (dash) g.setLineDash(dash);
  if (smooth) smoothTrace(g, pts, closed);
  else trace(g, pts, closed);
  g.stroke();
  g.restore();
}

export function line(g, a, b, {stroke, lw = 1, alpha = 1, cap = 'round', dash = null} = {}) {
  if (!a || !b) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(0.05, lw);
  g.lineCap = cap;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

export function circle(g, c, r, {fill = null, stroke = null, lw = 1, alpha = 1} = {}) {
  if (!c) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(c.x, c.y, Math.max(0.01, r), 0, TAU);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(0.05, lw);
    g.stroke();
  }
  g.restore();
}

export function arc(g, c, r, a0, a1, {stroke, lw = 1, alpha = 1, cap = 'round', dash = null} = {}) {
  if (!c) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(0.05, lw);
  g.lineCap = cap;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.arc(c.x, c.y, Math.max(0.01, r), a0, a1);
  g.stroke();
  g.restore();
}

export function linGrad(g, x0, y0, x1, y1, stops) {
  const grd = g.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops) grd.addColorStop(clamp01(s[0]), s[1]);
  return grd;
}

export function radGrad(g, cx, cy, r0, r1, stops) {
  const grd = g.createRadialGradient(cx, cy, Math.max(0, r0), cx, cy, Math.max(0.01, r1));
  for (const s of stops) grd.addColorStop(clamp01(s[0]), s[1]);
  return grd;
}

/** Capsule between two points (one rounded line segment). */
export function capsule(g, a, b, w, {fill, stroke = null, lw = 1, alpha = 1} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = 'round';
  g.lineWidth = Math.max(0.05, w);
  g.strokeStyle = fill;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  if (stroke) {
    g.lineWidth = Math.max(0.05, lw);
    g.strokeStyle = stroke;
    g.stroke();
  }
  g.restore();
}

/** Text with an optional soft under-stroke (keeps white type readable on video). */
export function text(g, str, x, y, opts = {}) {
  const {
    size = 18, weight = 500, family = FONT.zh, fill = '#F6EEF8',
    align = 'left', baseline = 'alphabetic', alpha = 1,
    stroke = null, lw = 3, shadow = null, tracking = null,
  } = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font(size, weight, family);
  g.textAlign = align;
  g.textBaseline = baseline;
  if (tracking !== null) g.letterSpacing = tracking + 'px';
  if (shadow) {
    g.fillStyle = shadow;
    g.fillText(str, x + Math.max(0.6, size * 0.05), y + Math.max(0.6, size * 0.06));
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(0.5, lw);
    g.lineJoin = 'round';
    g.strokeText(str, x, y);
  }
  g.fillStyle = fill;
  g.fillText(str, x, y);
  if (tracking !== null) g.letterSpacing = '0px';
  g.restore();
  return str;
}

/** Soft radial light blob with explicit colour stops. */
export function glow(g, cx, cy, r, stops, alpha = 0.2) {
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = radGrad(g, cx, cy, 0, r, stops);
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.restore();
}

export function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.74);
  g.bezierCurveTo(cx - s * 1.18, cy - s * 0.06, cx - s * 0.64, cy - s * 1.0, cx, cy - s * 0.4);
  g.bezierCurveTo(cx + s * 0.64, cy - s * 1.0, cx + s * 1.18, cy - s * 0.06, cx, cy + s * 0.74);
  g.closePath();
}

export function heart(g, cx, cy, s, {fill = null, stroke = null, lw = 1, alpha = 1} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  heartPath(g, cx, cy, s);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(0.05, lw);
    g.stroke();
  }
  g.restore();
}

export function sparkPath(g, cx, cy, r, thin = 0.26) {
  const t = r * thin;
  g.beginPath();
  g.moveTo(cx, cy - r);
  g.quadraticCurveTo(cx + t, cy - t, cx + r, cy);
  g.quadraticCurveTo(cx + t, cy + t, cx, cy + r);
  g.quadraticCurveTo(cx - t, cy + t, cx - r, cy);
  g.quadraticCurveTo(cx - t, cy - t, cx, cy - r);
  g.closePath();
}

export function eyePath(g, cx, cy, w, h) {
  g.beginPath();
  g.moveTo(cx - w, cy);
  g.quadraticCurveTo(cx, cy - h, cx + w, cy);
  g.quadraticCurveTo(cx, cy + h, cx - w, cy);
  g.closePath();
}

export function bubblePath(g, cx, cy, w, h, tail = true) {
  roundRectPath(g, cx - w / 2, cy - h / 2, w, h, h * 0.36);
  if (tail) {
    g.moveTo(cx - w * 0.14, cy + h / 2 - 1);
    g.lineTo(cx - w * 0.02, cy + h / 2 + h * 0.3);
    g.lineTo(cx + w * 0.12, cy + h / 2 - 1);
  }
}

export function bookmarkPath(g, cx, cy, w, h) {
  g.beginPath();
  g.moveTo(cx - w / 2, cy - h / 2);
  g.lineTo(cx + w / 2, cy - h / 2);
  g.lineTo(cx + w / 2, cy + h / 2);
  g.lineTo(cx, cy + h * 0.22);
  g.lineTo(cx - w / 2, cy + h / 2);
  g.closePath();
}

export function shareArrowPath(g, cx, cy, w, h) {
  g.beginPath();
  g.moveTo(cx + w * 0.1, cy - h * 0.52);
  g.lineTo(cx + w * 0.62, cy - h * 0.02);
  g.lineTo(cx + w * 0.1, cy + h * 0.48);
  g.lineTo(cx + w * 0.1, cy + h * 0.16);
  g.quadraticCurveTo(cx - w * 0.5, cy + h * 0.1, cx - w * 0.62, cy + h * 0.5);
  g.quadraticCurveTo(cx - w * 0.4, cy - h * 0.2, cx + w * 0.1, cy - h * 0.18);
  g.closePath();
}

export function chevron(g, x, y, size, dir, color, lw = 1.6, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (dir === 'up') {
    g.moveTo(x - size, y + size * 0.42);
    g.lineTo(x, y - size * 0.42);
    g.lineTo(x + size, y + size * 0.42);
  } else if (dir === 'down') {
    g.moveTo(x - size, y - size * 0.42);
    g.lineTo(x, y + size * 0.42);
    g.lineTo(x + size, y - size * 0.42);
  } else if (dir === 'right') {
    g.moveTo(x - size * 0.42, y - size);
    g.lineTo(x + size * 0.42, y);
    g.lineTo(x - size * 0.42, y + size);
  } else {
    g.moveTo(x + size * 0.42, y - size);
    g.lineTo(x - size * 0.42, y);
    g.lineTo(x + size * 0.42, y + size);
  }
  g.stroke();
  g.restore();
}

export function bbox(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts ?? []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) return {minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0, cx: 0, cy: 0};
  return {minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2};
}

export function ribbonSides(pts, widths) {
  const n = pts.length;
  const tg = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    tg.push({x: dx / len, y: dy / len});
  }
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const nx = -tg[i].y;
    const ny = tg[i].x;
    left.push({x: pts[i].x + nx * widths[i], y: pts[i].y + ny * widths[i]});
    right.push({x: pts[i].x - nx * widths[i], y: pts[i].y - ny * widths[i]});
  }
  return {left, right, tangents: tg};
}

export function ribbonPath(g, pts, widths) {
  const n = pts.length;
  if (n < 2) return;
  const {left, right} = ribbonSides(pts, widths);
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

export function leafPath(g, f) {
  const dx = f.tip.x - f.base.x;
  const dy = f.tip.y - f.base.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w = Math.max(0.2, f.width);
  g.beginPath();
  g.moveTo(f.base.x, f.base.y);
  g.quadraticCurveTo(f.ctrl.x + nx * w, f.ctrl.y + ny * w, f.tip.x, f.tip.y);
  g.quadraticCurveTo(f.ctrl.x - nx * w * 0.72, f.ctrl.y - ny * w * 0.72, f.base.x, f.base.y);
  g.closePath();
}

export function quadPoint(a, c, b, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

/** Soft elliptical pool of light on the floor. */
export function floorPool(g, c, rx, ry, color, alpha) {
  g.save();
  g.translate(c.x, c.y);
  g.scale(1, Math.max(0.05, ry / Math.max(0.01, rx)));
  g.globalAlpha *= alpha;
  g.fillStyle = radGrad(g, 0, 0, 0, Math.max(0.01, rx), [
    [0, color],
    [0.45, color],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.beginPath();
  g.arc(0, 0, Math.max(0.01, rx), 0, TAU);
  g.fill();
  g.restore();
}

export default {text, circle, line, arc};
