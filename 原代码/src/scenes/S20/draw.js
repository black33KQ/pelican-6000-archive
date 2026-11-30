// Canvas helpers for S20. All functions are pure draws; none of them read
// time, randomness or module state.
import {TAU, clamp01, lerp} from './mathx.js';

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

/** Tab shape: rounded top corners, square bottom. */
export function tabPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h);
  g.closePath();
}

export function trace(g, pts, closed = true) {
  if (!pts || pts.length === 0) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

export function fillPts(g, pts, {fill = null, stroke = null, lw = 1, closed = true, alpha = 1} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha *= alpha;
  trace(g, pts, closed);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

export function strokePts(g, pts, {stroke, lw = 1, closed = false, alpha = 1, dash = null, cap = 'round', join = 'round'} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(0.05, lw);
  g.lineCap = cap;
  g.lineJoin = join;
  if (dash) g.setLineDash(dash);
  trace(g, pts, closed);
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
  const rr = Math.max(0.01, r);
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(c.x, c.y, rr, 0, TAU);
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

export function linearGrad(g, p0, p1, stops) {
  const grd = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  for (const [t, c] of stops) grd.addColorStop(clamp01(t), c);
  return grd;
}

export function radialGrad(g, c, r, stops, r0 = 0) {
  const grd = g.createRadialGradient(c.x, c.y, Math.max(0, r0), c.x, c.y, Math.max(0.01, r));
  for (const [t, col] of stops) grd.addColorStop(clamp01(t), col);
  return grd;
}

/** Capsule between two points (a rounded line segment). */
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

export function ribbonPath(g, pts, widths, {closedCaps = true} = {}) {
  const n = pts.length;
  if (n < 2) return;
  const sides = ribbonSides(pts, widths);
  const {left, right} = sides;
  g.beginPath();
  if (closedCaps) {
    const a0 = Math.atan2(left[0].y - pts[0].y, left[0].x - pts[0].x);
    g.arc(pts[0].x, pts[0].y, Math.max(0.01, widths[0]), a0, a0 + Math.PI, true);
    g.lineTo(left[0].x, left[0].y);
  } else {
    g.moveTo(left[0].x, left[0].y);
  }
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  if (closedCaps) {
    const a1 = Math.atan2(right[n - 1].y - pts[n - 1].y, right[n - 1].x - pts[n - 1].x);
    g.arc(pts[n - 1].x, pts[n - 1].y, Math.max(0.01, widths[n - 1]), a1, a1 + Math.PI, true);
    g.lineTo(right[n - 1].x, right[n - 1].y);
  } else {
    g.lineTo(right[n - 1].x, right[n - 1].y);
  }
  for (let i = n - 2; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

export function leafPath(g, {base, ctrl, tip, width}) {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w = Math.max(0.2, width);
  g.beginPath();
  g.moveTo(base.x, base.y);
  g.quadraticCurveTo(ctrl.x + nx * w, ctrl.y + ny * w, tip.x, tip.y);
  g.quadraticCurveTo(ctrl.x - nx * w * 0.72, ctrl.y - ny * w * 0.72, base.x, base.y);
  g.closePath();
}

export function roundedLeafPath(g, {base, ctrl, tip, width}) {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ux = dx / len;
  const uy = dy / len;
  const w = Math.max(0.2, width);
  const cx = tip.x - ux * w * 0.55;
  const cy = tip.y - uy * w * 0.55;
  g.beginPath();
  g.moveTo(base.x, base.y);
  g.quadraticCurveTo(ctrl.x + nx * w, ctrl.y + ny * w, cx + nx * w * 0.72, cy + ny * w * 0.72);
  g.quadraticCurveTo(tip.x + nx * w * 0.1, tip.y + ny * w * 0.1, tip.x, tip.y);
  g.quadraticCurveTo(tip.x - nx * w * 0.1, tip.y - ny * w * 0.1, cx - nx * w * 0.72, cy - ny * w * 0.72);
  g.quadraticCurveTo(ctrl.x - nx * w * 0.8, ctrl.y - ny * w * 0.8, base.x, base.y);
  g.closePath();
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

/** Soft elliptical contact shadow. */
export function groundShadow(g, c, rx, ry, color, alpha) {
  g.save();
  g.translate(c.x, c.y);
  g.scale(1, Math.max(0.08, ry / Math.max(0.01, rx)));
  g.fillStyle = radialGrad(g, {x: 0, y: 0}, Math.max(0.01, rx), [
    [0, color],
    [0.55, color],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(0, 0, Math.max(0.01, rx), 0, TAU);
  g.fill();
  g.restore();
}

/** A check mark revealed by a left-to-right clip (progress 0..1). */
export function drawCheck(g, x, y, size, color, progress, lw = 1.8) {
  const p = clamp01(progress);
  if (p <= 0) return;
  g.save();
  g.beginPath();
  g.rect(x - size, y - size, size * 2.2 * p, size * 2.2);
  g.clip();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x - size * 0.62, y + size * 0.02);
  g.lineTo(x - size * 0.16, y + size * 0.46);
  g.lineTo(x + size * 0.66, y - size * 0.5);
  g.stroke();
  g.restore();
}

/** Chevron used for breadcrumbs, tree rows and path direction marks. */
export function chevron(g, x, y, size, dir, color, lw = 1.4, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (dir === 'right') {
    g.moveTo(x - size * 0.45, y - size * 0.8);
    g.lineTo(x + size * 0.35, y);
    g.lineTo(x - size * 0.45, y + size * 0.8);
  } else if (dir === 'down') {
    g.moveTo(x - size * 0.8, y - size * 0.4);
    g.lineTo(x, y + size * 0.4);
    g.lineTo(x + size * 0.8, y - size * 0.4);
  } else if (dir === 'up') {
    g.moveTo(x - size * 0.8, y + size * 0.4);
    g.lineTo(x, y - size * 0.4);
    g.lineTo(x + size * 0.8, y + size * 0.4);
  }
  g.stroke();
  g.restore();
}

/** Point on a quadratic Bezier (2 control points). */
export function quadPoint(a, c, b, t) {
  const u = 1 - t;
  return {x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y};
}

export function smoothPoly(pts, per = 4) {
  if (!pts || pts.length < 2) return pts ?? [];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const tang = {x: b.x - a.x, y: b.y - a.y};
    for (let s = 0; s < per; s++) {
      const t = s / per;
      const u = 1 - t;
      out.push({x: a.x + tang.x * t, y: a.y + tang.y * t});
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
