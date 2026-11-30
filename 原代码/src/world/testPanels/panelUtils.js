// Small deterministic helpers shared by the three F1 test panels.
import {GROUND_Y, PANEL_WIDTH, SCENE_DURATION} from '../../kit/constants.js';

export const clampLocalT = (localT) => Math.max(0, Math.min(SCENE_DURATION, localT));

export function text(g, str, x, y, opts = {}) {
  const {
    font = '16px Consolas, monospace',
    fill = '#fff',
    stroke = null,
    lineWidth = 2,
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    glow = 0,
  } = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (glow > 0) {
    g.shadowColor = stroke ?? fill;
    g.shadowBlur = glow;
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lineWidth;
    g.strokeText(str, x, y);
  }
  g.fillStyle = fill;
  g.fillText(str, x, y);
  g.restore();
}

export function panelPlate(g, {x, y, w, h, fill, stroke, lineWidth = 2, radius = 0, alpha = 1, glow = 0}) {
  g.save();
  g.globalAlpha *= alpha;
  if (glow > 0) {
    g.shadowColor = stroke;
    g.shadowBlur = glow;
  }
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, radius);
  else g.rect(x, y, w, h);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lineWidth;
    g.stroke();
  }
  g.restore();
}

export function cornerCross(g, x, y, size, color, alpha = 0.5, width = 1.5) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x - size, y);
  g.lineTo(x + size, y);
  g.moveTo(x, y - size);
  g.lineTo(x, y + size);
  g.stroke();
  g.restore();
}

export function dashedVLine(g, x, y1, y2, color, alpha = 0.3, width = 1.5, dash = [8, 8]) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x, y1);
  g.lineTo(x, y2);
  g.stroke();
  g.restore();
}

export function hLine(g, x1, x2, y, color, width = 1, alpha = 1, dash = null) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.setLineDash(dash ?? []);
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2, y);
  g.stroke();
  g.restore();
}

export function groundPolyline(g, groundYAt, {from = -40, to = PANEL_WIDTH + 40, step = 10} = {}) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundYAt(x)});
  return pts;
}

export function strokeGround(g, groundYAt, {color, width = 4, alpha = 1, glow = 0, offset = 0, step = 10}) {
  const pts = groundPolyline(g, groundYAt, {step});
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  if (glow > 0) {
    g.shadowColor = color;
    g.shadowBlur = glow;
  }
  g.beginPath();
  pts.forEach((p, i) => {
    const y = p.y + offset;
    if (i === 0) g.moveTo(p.x, y);
    else g.lineTo(p.x, y);
  });
  g.stroke();
  g.restore();
}

/** Smooth hill: +height (canvas up) over [start,end], exactly GROUND_Y outside. */
export function makeHillGround(start, end, height) {
  return (x) => {
    if (x <= start || x >= end) return GROUND_Y;
    const t = (x - start) / (end - start);
    return GROUND_Y - height * Math.sin(Math.PI * t) ** 2;
  };
}

/** Smooth dip: +depth (canvas down) over [start,end], exactly GROUND_Y outside. */
export function makeDipGround(start, end, depth) {
  return (x) => {
    if (x <= start || x >= end) return GROUND_Y;
    const t = (x - start) / (end - start);
    return GROUND_Y + depth * Math.sin(Math.PI * t) ** 2;
  };
}

/** Standard camera override every F1 test panel uses. */
export const STANDARD_CAMERA = Object.freeze({
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
});

export const standardCameraAt = () => STANDARD_CAMERA;
