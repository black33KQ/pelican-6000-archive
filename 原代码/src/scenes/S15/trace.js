// Electron-beam stroke helpers: jitter, batched polylines, layered phosphor glow.
// Pure functions of their arguments; every save() has a matching restore().
import {TAU, clamp01} from './mathx.js';

/** The whole vector trace trembles with the scope sweep, not the graticule. */
export function jitterAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return {
    dx: 0.90 * Math.sin(TAU * 3.7 * t + 1.2) + 0.35 * Math.sin(TAU * 11.3 * t + 0.4),
    dy: 0.60 * Math.sin(TAU * 4.3 * t + 2.1) + 0.25 * Math.sin(TAU * 13.0 * t),
    tilt: 0.0012 * Math.sin(TAU * 2.6 * t + 0.9),
    flicker:
      1 +
      0.028 * Math.sin(TAU * 2.3 * t + 0.7) +
      0.015 * Math.sin(TAU * 17.0 * t + 0.2),
  };
}

/** A polyline is {pts:[{x,y}], closed?:boolean}; this is a tiny constructor. */
export function L(pts, closed = false) {
  return {pts: pts || [], closed: !!closed};
}

function pathLine(g, line) {
  const pts = line.pts;
  if (!pts || pts.length < 2) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (line.closed) g.closePath();
}

/**
 * Draw a batch of polylines with four additive phosphor layers.
 * style: {color, width, alpha, hot, ghost, flicker}
 */
export function beamLines(g, lines, style = {}) {
  if (!lines || !lines.length) return 0;
  const color = style.color ?? '#78FF9E';
  const width = style.width ?? 1.6;
  const alpha = style.alpha ?? 1;
  const flicker = style.flicker ?? 1;
  const hot = style.hot ?? null;
  const ghost = !!style.ghost;
  const passes = ghost
    ? [
        {w: width * 4.6, a: 0.055, blur: 14},
        {w: width * 1.35, a: 0.52, blur: 4},
      ]
    : [
        {w: width * 6.6, a: 0.065, blur: 28},
        {w: width * 2.8, a: 0.27, blur: 12},
        {w: width * 1.05, a: 0.92, blur: 0.6},
        ...(hot ? [{w: width * 0.42, a: 0.88, blur: 1.5, color: hot}] : []),
      ];
  let ops = 0;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const pass of passes) {
    g.globalAlpha = clamp01(alpha * pass.a * flicker);
    g.strokeStyle = pass.color ?? color;
    g.lineWidth = Math.max(0.25, pass.w);
    g.shadowColor = pass.color ?? color;
    g.shadowBlur = pass.blur;
    g.beginPath();
    for (const line of lines) pathLine(g, line);
    g.stroke();
    ops++;
  }
  g.restore();
  return ops;
}

/** Bright beam spots (joints, hubs, eye). */
export function beamDots(g, dots, style = {}) {
  if (!dots || !dots.length) return 0;
  const color = style.color ?? '#F2FFE6';
  const r = style.r ?? 1.8;
  const alpha = style.alpha ?? 1;
  const flicker = style.flicker ?? 1;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.shadowColor = color;
  g.shadowBlur = style.blur ?? 10;
  g.fillStyle = color;
  g.globalAlpha = clamp01(alpha * 0.42 * flicker);
  g.beginPath();
  for (const p of dots) {
    g.moveTo(p.x + r * 2.6, p.y);
    g.arc(p.x, p.y, r * 2.6, 0, TAU);
  }
  g.fill();
  g.shadowBlur = style.blur ?? 10;
  g.globalAlpha = clamp01(alpha * flicker);
  g.fillStyle = style.hot ?? '#FFFFFF';
  g.beginPath();
  for (const p of dots) {
    g.moveTo(p.x + r, p.y);
    g.arc(p.x, p.y, r, 0, TAU);
  }
  g.fill();
  g.restore();
  return 2;
}

/** A thin decorative line (no hot core) for burn-in / calibration traces. */
export function faintLine(g, pts, {color = '#2E7A4C', width = 1, alpha = 0.3, blur = 0} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = color;
  g.lineWidth = width;
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.restore();
}

export function clampAlpha(v) {
  return clamp01(v);
}
