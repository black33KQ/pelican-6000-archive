// Pure maths / path helpers for the Outro. No canvas state escapes the caller:
// every function either returns numbers or draws inside its own save/restore.
export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));

export function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Smooth 0..1 ramp between two local times (zero slope at both ends). */
export function ramp(t, a, b) {
  if (!(b > a)) return t >= b ? 1 : 0;
  return smoothstep01((t - a) / (b - a));
}

/** Fade in over [a, a+fi], hold, fade out over [b-fo, b]. */
export function window01(t, a, b, fi = 0.2, fo = 0.2) {
  if (t <= a || t >= b) return 0;
  const inW = fi > 0 ? smoothstep01((t - a) / fi) : 1;
  const outW = fo > 0 ? smoothstep01((b - t) / fo) : 1;
  return Math.min(inW, outW);
}

/** Deterministic 0..1 hash (integer mix, no wall clock, no Math.random). */
export function hash01(i, salt = 0) {
  let h = (i | 0) * 374761393 + (salt | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = (h ^ (h >>> 16)) | 0;
  return (h >>> 0) / 4294967296;
}

export const hashRange = (i, salt, a, b) => a + (b - a) * hash01(i, salt);

/** '#rrggbb' -> {r,g,b}. Accepts '#rgb' too. */
export function hexRgb(hex) {
  const s = String(hex).replace('#', '');
  const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return {r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255};
}

export function rgba(hex, alpha) {
  const {r, g, b} = hexRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp01(alpha).toFixed(4) + ')';
}

export function mixHex(a, b, t) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  const m = clamp01(t);
  const to = (v) => Math.round(v).toString(16).padStart(2, '0');
  return '#' + to(lerp(A.r, B.r, m)) + to(lerp(A.g, B.g, m)) + to(lerp(A.b, B.b, m));
}

export function pathPoly(g, pts, closed = false) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
  return true;
}

/** Catmull-Rom through the points, emitted as cubic beziers (closed or open). */
export function pathSmooth(g, pts, closed = false) {
  const n = pts?.length ?? 0;
  if (n < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  const at = (i) => pts[(i + n) % n];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = closed ? at(i - 1) : pts[Math.max(0, i - 1)];
    const p1 = at(i);
    const p2 = closed ? at(i + 1) : pts[Math.min(n - 1, i + 1)];
    const p3 = closed ? at(i + 2) : pts[Math.min(n - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    g.bezierCurveTo(c1x, c1y, c2x, c2y, p2.x, p2.y);
  }
  if (closed) g.closePath();
  return true;
}

export function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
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

/** Left/right sides of a stroked polyline whose width varies per sample. */
export function ribbonSides(pts, widths) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = Math.max(0, widths[i]) / 2;
    left.push({x: pts[i].x - dy * w, y: pts[i].y + dx * w});
    right.push({x: pts[i].x + dy * w, y: pts[i].y - dx * w});
  }
  return {left, right};
}

/** A filled tapered limb from a pose path + widths (same shape as ribbonSides). */
export function fillRibbon(g, pts, widths) {
  if (!pts || pts.length < 2) return false;
  const {left, right} = ribbonSides(pts, widths);
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
  g.fill();
  return true;
}

export function strokeLine(g, a, b, color, width, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.05, width);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

export function fillCircle(g, c, r, color, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(c.x, c.y, Math.max(0, r), 0, TAU);
  g.fill();
  g.restore();
}

/** Canvas text with manual tracking; returns the drawn width in units. */
export function drawTracked(g, str, x, y, opts = {}) {
  const {
    font,
    fill,
    align = 'left',
    tracking = 0,
    alpha = 1,
    shadowColor = null,
    shadowBlur = 0,
    shadowX = 0,
    shadowY = 0,
    baseline = 'alphabetic',
  } = opts;
  const chars = Array.from(String(str));
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = 'left';
  g.textBaseline = baseline;
  if (shadowColor) {
    g.shadowColor = shadowColor;
    g.shadowBlur = shadowBlur;
    g.shadowOffsetX = shadowX;
    g.shadowOffsetY = shadowY;
  }
  // Measure with the final font already applied, otherwise tracking is computed
  // against the previous 10 px default and the glyphs overlap.
  const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((s, w) => s + w, 0) + tracking * Math.max(0, chars.length - 1);
  let cx = x;
  if (align === 'center') cx = x - total / 2;
  else if (align === 'right') cx = x - total;
  for (let i = 0; i < chars.length; i++) {
    g.fillText(chars[i], cx, y);
    cx += widths[i] + tracking;
  }
  g.restore();
  return total;
}

/** Measure without drawing (same tracking rules as drawTracked). */
export function measureTracked(g, str, font, tracking = 0) {
  g.save();
  g.font = font;
  const chars = Array.from(String(str));
  const widths = chars.map((ch) => g.measureText(ch).width);
  g.restore();
  return widths.reduce((s, w) => s + w, 0) + tracking * Math.max(0, chars.length - 1);
}

/** Rich text runs: [{text, font, fill, tracking}]. Returns total width. */
export function drawRuns(g, runs, x, y, opts = {}) {
  const {align = 'center', alpha = 1, shadowColor = null, shadowBlur = 0} = opts;
  const widths = runs.map((r) => measureTracked(g, r.text, r.font, r.tracking ?? 0));
  const total = widths.reduce((s, w) => s + w, 0);
  let cx = x;
  if (align === 'center') cx = x - total / 2;
  else if (align === 'right') cx = x - total;
  for (let i = 0; i < runs.length; i++) {
    drawTracked(g, runs[i].text, cx, y, {
      font: runs[i].font,
      fill: runs[i].fill,
      tracking: runs[i].tracking ?? 0,
      alpha,
      shadowColor,
      shadowBlur,
    });
    cx += widths[i];
  }
  return total;
}
