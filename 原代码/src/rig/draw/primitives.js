// Canvas 2D drawing primitives shared by every neutral/style layer.
// Style layers get a pose in panel coordinates and only paint: no math that
// moves joints, no time, no randomness.
import {TAU, perp, norm, sub, add, mul, dist} from '../mathx.js';

export function trace(g, pts, closed = true) {
  if (!pts || pts.length === 0) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

export function fillPts(g, pts, {fill = null, stroke = null, lw = 1, closed = true, alpha = 1} = {}) {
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

export function strokePts(g, pts, {stroke, lw = 1, closed = false, alpha = 1, dash = null} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  trace(g, pts, closed);
  g.stroke();
  g.restore();
}

export function circle(g, c, r, {fill = null, stroke = null, lw = 1, alpha = 1} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(c.x, c.y, r, 0, TAU);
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

export function line(g, a, b, {stroke, lw = 1, alpha = 1, cap = 'round'} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  g.lineCap = cap;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

export function linearGrad(g, p0, p1, stops) {
  const grd = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  for (const [t, c] of stops) grd.addColorStop(t, c);
  return grd;
}

export function radialGrad(g, c, r, stops, r0 = 0) {
  const grd = g.createRadialGradient(c.x, c.y, r0, c.x, c.y, Math.max(r, 0.01));
  for (const [t, col] of stops) grd.addColorStop(t, col);
  return grd;
}

/** Closed polygon around a polyline with per-point half widths. */
export function ribbonPath(g, pts, widths, {roundCaps = true} = {}) {
  const n = pts.length;
  if (n < 2) return;
  const tg = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    tg.push(norm(sub(b, a)));
  }
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const nr = perp(tg[i]);
    left.push({x: pts[i].x + nr.x * widths[i], y: pts[i].y + nr.y * widths[i]});
    right.push({x: pts[i].x - nr.x * widths[i], y: pts[i].y - nr.y * widths[i]});
  }
  g.beginPath();
  if (roundCaps) {
    const a0 = Math.atan2(left[0].y - pts[0].y, left[0].x - pts[0].x);
    g.arc(pts[0].x, pts[0].y, widths[0], a0, a0 + Math.PI, true);
    g.lineTo(left[0].x, left[0].y);
  } else {
    g.moveTo(left[0].x, left[0].y);
  }
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  if (roundCaps) {
    const a1 = Math.atan2(right[n - 1].y - pts[n - 1].y, right[n - 1].x - pts[n - 1].x);
    g.arc(pts[n - 1].x, pts[n - 1].y, widths[n - 1], a1, a1 + Math.PI, true);
    g.lineTo(right[n - 1].x, right[n - 1].y);
  } else {
    g.lineTo(right[n - 1].x, right[n - 1].y);
  }
  for (let i = n - 2; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

/** Left/right offset polylines of a tapered ribbon (open, no end caps). */
export function ribbonSides(pts, widths) {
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
    const nr = perp(tg[i]);
    left.push({x: pts[i].x + nr.x * widths[i], y: pts[i].y + nr.y * widths[i]});
    right.push({x: pts[i].x - nr.x * widths[i], y: pts[i].y - nr.y * widths[i]});
  }
  return {left, right};
}

/**
 * One row of overlapping feather "tiles" along a line: solid fills plus a soft
 * lower edge. Reads as layered coverts without turning into a colouring book.
 */
export function featherTileRow(g, {from, to, count, size, tone, edge, alpha = 1, bulge = 0, tilt = 0}) {
  const d = norm(sub(to, from));
  const n = {x: -d.y, y: d.x};
  const sgn = n.y > 0 ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const c = {
      x: lerp2(from.x, to.x, t) + n.x * bulge * Math.sin(Math.PI * t) * sgn,
      y: lerp2(from.y, to.y, t) + n.y * bulge * Math.sin(Math.PI * t) * sgn,
    };
    const r = size * (0.86 + 0.14 * Math.sin(Math.PI * t));
    const ang = Math.atan2(d.y, d.x) + tilt;
    g.save();
    g.globalAlpha *= alpha;
    g.beginPath();
    g.ellipse(c.x, c.y, r, r * 0.78, ang, 0, TAU);
    g.fillStyle = tone;
    g.fill();
    g.beginPath();
    g.ellipse(c.x, c.y, r, r * 0.78, ang, 0.15, Math.PI - 0.15);
    g.strokeStyle = edge;
    g.lineWidth = Math.max(0.6, r * 0.13);
    g.stroke();
    g.restore();
  }
}

const lerp2 = (a, b, t) => a + (b - a) * t;

/** Pointed feather leaf: base -> ctrl -> tip, width at the middle. */
export function leafPath(g, {base, ctrl, tip, width}) {
  const d = norm(sub(tip, base));
  const n = perp(d);
  const w = Math.max(width, 0.2);
  g.beginPath();
  g.moveTo(base.x, base.y);
  g.quadraticCurveTo(ctrl.x + n.x * w, ctrl.y + n.y * w, tip.x, tip.y);
  g.quadraticCurveTo(ctrl.x - n.x * w * 0.75, ctrl.y - n.y * w * 0.75, base.x, base.y);
  g.closePath();
}

/** Feather with a rounded tip (tail / covert feathers). */
export function roundedLeafPath(g, {base, ctrl, tip, width}) {
  const d = norm(sub(tip, base));
  const n = perp(d);
  const w = Math.max(width, 0.2);
  const capC = {x: tip.x - d.x * w * 0.55, y: tip.y - d.y * w * 0.55};
  g.beginPath();
  g.moveTo(base.x, base.y);
  g.quadraticCurveTo(ctrl.x + n.x * w, ctrl.y + n.y * w, capC.x + n.x * w * 0.72, capC.y + n.y * w * 0.72);
  g.quadraticCurveTo(tip.x + n.x * w * 0.1, tip.y + n.y * w * 0.1, tip.x - d.x * 0.5, tip.y - d.y * 0.5);
  g.quadraticCurveTo(tip.x - n.x * w * 0.1, tip.y - n.y * w * 0.1, capC.x - n.x * w * 0.72, capC.y - n.y * w * 0.72);
  g.quadraticCurveTo(ctrl.x - n.x * w * 0.8, ctrl.y - n.y * w * 0.8, base.x, base.y);
  g.closePath();
}

/** Rounded scallop (a single feather edge) between two angles. */
export function scallopPath(g, c, r, a0, a1, bulge = 0.35) {
  const p0 = {x: c.x + Math.cos(a0) * r, y: c.y + Math.sin(a0) * r};
  const p1 = {x: c.x + Math.cos(a1) * r, y: c.y + Math.sin(a1) * r};
  const am = (a0 + a1) / 2;
  const cm = {x: c.x + Math.cos(am) * r * (1 + bulge), y: c.y + Math.sin(am) * r * (1 + bulge)};
  g.beginPath();
  g.moveTo(p0.x, p0.y);
  g.quadraticCurveTo(cm.x, cm.y, p1.x, p1.y);
}

/** Fill a shape twice: a darker offset copy (soft depth) then the bright body. */
export function fillWithRim(g, pts, {fill, rim, rimWidth = 1.4, ink, lw = 1.6, closed = true}) {
  if (rim) {
    g.save();
    trace(g, pts, closed);
    g.strokeStyle = rim;
    g.lineWidth = rimWidth;
    g.globalAlpha = 0.85;
    g.stroke();
    g.restore();
  }
  fillPts(g, pts, {fill, stroke: ink, lw, closed});
}

export function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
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

/** Offset soft shadow of any path builder (layer separation without blur cost). */
export function castShadow(g, pathFn, {dx = 0, dy = 0, color = '#3A2E22', alpha = 0.14} = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.translate(dx, dy);
  pathFn(g);
  g.fill();
  g.restore();
}

/** Bounding box of a point list. */
export function bbox(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (!p || !Number.isFinite(p.x)) continue;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2};
}

/** Blend two hex colours (0 = a, 1 = b). */
export function mix(a, b, t) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const gg = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bb = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return '#' + [r, gg, bb].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function parseHex(c) {
  const s = c.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

export function withAlpha(hex, a) {
  const [r, g2, b] = parseHex(hex);
  return 'rgba(' + r + ',' + g2 + ',' + b + ',' + a + ')';
}
