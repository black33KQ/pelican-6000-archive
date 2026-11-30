// S16 · tiny pixel raster toolkit.
//
// Everything except the one Chinese banner is drawn as hard-edged cells on the
// 5-unit grid: masks are integer cell sets, fills are merged cell runs, and the
// only canvas primitives used are fillRect / fillText. No arc, no curve, no
// gradient, no shadow blur, no image smoothing.
import {PX, C, clamp} from './palette.js';

const ORIGIN = 512;
const ROWSPAN = 4096;

const cellKey = (x, y) => (x + ORIGIN) * ROWSPAN + (y + ORIGIN);

export function makeMask() {
  return {
    cells: new Set(),
    rows: new Map(),
    x0: Infinity,
    y0: Infinity,
    x1: -Infinity,
    y1: -Infinity,
  };
}

function addCell(m, x, y) {
  const k = cellKey(x, y);
  if (m.cells.has(k)) return;
  m.cells.add(k);
  let row = m.rows.get(y);
  if (!row) {
    row = [];
    m.rows.set(y, row);
  }
  row.push(x);
  if (x < m.x0) m.x0 = x;
  if (x > m.x1) m.x1 = x;
  if (y < m.y0) m.y0 = y;
  if (y > m.y1) m.y1 = y;
}

export function finalizeMask(m) {
  for (const row of m.rows.values()) row.sort((a, b) => a - b);
  return m;
}

export function maskRectUnits(x0, y0, x1, y1) {
  const m = makeMask();
  const cx0 = Math.round(x0 / PX);
  const cx1 = Math.round(x1 / PX);
  const cy0 = Math.round(y0 / PX);
  const cy1 = Math.round(y1 / PX);
  for (let y = cy0; y < cy1; y++) for (let x = cx0; x < cx1; x++) addCell(m, x, y);
  return finalizeMask(m);
}

/** Scanline-fill a closed polygon given in panel units. */
export function maskPolygonUnits(pts) {
  const m = makeMask();
  if (!pts || pts.length < 3) return finalizeMask(m);
  const vx = [];
  const vy = [];
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    vx.push(p.x / PX);
    vy.push(p.y / PX);
  }
  const n = vx.length;
  if (n < 3) return finalizeMask(m);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const v of vy) {
    if (v < minY) minY = v;
    if (v > maxY) maxY = v;
  }
  const yStart = Math.floor(minY);
  const yEnd = Math.ceil(maxY) - 1;
  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const y1 = vy[i];
      const y2 = vy[j];
      if ((y1 > yc) === (y2 > yc)) continue;
      const x1 = vx[i];
      const x2 = vx[j];
      const x = x1 + ((yc - y1) * (x2 - x1)) / (y2 - y1);
      if (Number.isFinite(x)) xs.push(x);
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.ceil(xs[k] - 0.5);
      const b = Math.floor(xs[k + 1] - 0.5);
      for (let x = a; x <= b; x++) addCell(m, x, y);
    }
  }
  return finalizeMask(m);
}

export function maskEllipseUnits(cx, cy, rx, ry) {
  const m = makeMask();
  if (!(rx > 0 && ry > 0)) return finalizeMask(m);
  const c = cx / PX;
  const d = cy / PX;
  const a = rx / PX;
  const b = ry / PX;
  const yStart = Math.floor(d - b);
  const yEnd = Math.ceil(d + b) - 1;
  for (let y = yStart; y <= yEnd; y++) {
    const dy = y + 0.5 - d;
    const q = 1 - (dy * dy) / (b * b);
    if (q <= 0) continue;
    const half = a * Math.sqrt(q);
    const xa = Math.ceil(c - half - 0.5);
    const xb = Math.floor(c + half - 0.5);
    for (let x = xa; x <= xb; x++) addCell(m, x, y);
  }
  return finalizeMask(m);
}

export function maskAnnulusUnits(cx, cy, rOuter, rInner) {
  const m = makeMask();
  if (!(rOuter > rInner && rInner >= 0)) return finalizeMask(m);
  const c = cx / PX;
  const d = cy / PX;
  const ro = rOuter / PX;
  const ri = rInner / PX;
  const yStart = Math.floor(d - ro);
  const yEnd = Math.ceil(d + ro) - 1;
  for (let y = yStart; y <= yEnd; y++) {
    const dy = y + 0.5 - d;
    const qo = 1 - (dy * dy) / (ro * ro);
    if (qo <= 0) continue;
    const ho = ro * Math.sqrt(qo);
    const qi = ri > 0 ? 1 - (dy * dy) / (ri * ri) : -1;
    const hi = qi > 0 ? ri * Math.sqrt(qi) : 0;
    for (let x = Math.ceil(c - ho - 0.5); x <= Math.floor(c - hi - 0.5); x++) addCell(m, x, y);
    for (let x = Math.ceil(c + hi - 0.5); x <= Math.floor(c + ho - 0.5); x++) addCell(m, x, y);
  }
  return finalizeMask(m);
}

/** Thick pixel line between two panel-unit points; width in cells. */
export function maskLineUnits(a, b, width) {
  const m = makeMask();
  if (!a || !b || !(width > 0)) return finalizeMask(m);
  const ax = a.x / PX;
  const ay = a.y / PX;
  const bx = b.x / PX;
  const by = b.y / PX;
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
  const off = Math.floor((width - 1) * 0.5);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = Math.round(ax + (bx - ax) * u);
    const y = Math.round(ay + (by - ay) * u);
    for (let dx = -off; dx < width - off; dx++) {
      for (let dy = -off; dy < width - off; dy++) addCell(m, x + dx, y + dy);
    }
  }
  return finalizeMask(m);
}

/** Polygon ribbon with per-point half widths (panel units). */
export function ribbonPolygon(path, widths) {
  if (!path || path.length < 2) return [];
  const left = [];
  const right = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    let nx = next.x - prev.x;
    let ny = next.y - prev.y;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const w = (widths[i] ?? widths[0] ?? 2) * 0.5;
    left.push({x: p.x - ny * w, y: p.y + nx * w});
    right.push({x: p.x + ny * w, y: p.y - nx * w});
  }
  return left.concat(right.reverse());
}

function drawRun(g, x, y, len, color, ox, oy, px) {
  g.fillStyle = color;
  g.fillRect((x + ox) * px, (y + oy) * px, len * px, px);
}

/** External 1-cell outline of a mask. */
export function paintOutline(g, mask, color, ox = 0, oy = 0, px = PX) {
  g.fillStyle = color;
  for (const [y, xs] of mask.rows) {
    let i = 0;
    while (i < xs.length) {
      let j = i;
      while (j + 1 < xs.length && xs[j + 1] === xs[j] + 1) j++;
      const a = xs[i];
      const b = xs[j];
      g.fillRect((a - 1 + ox) * px, (y - 1 + oy) * px, (b - a + 3) * px, px);
      g.fillRect((a - 1 + ox) * px, (y + 1 + oy) * px, (b - a + 3) * px, px);
      g.fillRect((a - 1 + ox) * px, (y + oy) * px, px, px);
      g.fillRect((b + 1 + ox) * px, (y + oy) * px, px, px);
      i = j + 1;
    }
  }
}

/**
 * Paint a cell mask. shade(col, row) may return a colour or null (fallback fill).
 * The optional out-of-line edge is painted first, so the sprite keeps its size.
 */
export function paintMask(g, mask, {fill = C.cream, edge = null, shade = null, ox = 0, oy = 0, alpha = 1} = {}) {
  if (!mask || mask.cells.size === 0) return;
  g.save();
  g.globalAlpha = alpha;
  if (edge) paintOutline(g, mask, edge, ox, oy);
  for (const [y, xs] of mask.rows) {
    let i = 0;
    while (i < xs.length) {
      const color = shade ? shade(xs[i], y) ?? fill : fill;
      let j = i;
      while (
        j + 1 < xs.length &&
        xs[j + 1] === xs[j] + 1 &&
        (shade ? shade(xs[j + 1], y) ?? fill : fill) === color
      ) j++;
      drawRun(g, xs[i], y, j - i + 1, color, ox, oy, PX);
      i = j + 1;
    }
  }
  g.restore();
}

export function drawPixelLine(g, a, b, width, color, {edge = C.ink, ox = 0, oy = 0} = {}) {
  const m = maskLineUnits(a, b, width);
  paintMask(g, m, {fill: color, edge, ox, oy});
}

export function drawDitherRect(g, x, y, w, h, cA, cB, phase = 0) {
  g.save();
  g.fillStyle = cA;
  g.fillRect(x, y, w, h);
  g.fillStyle = cB;
  for (let j = 0; j < h / PX; j++) {
    for (let i = 0; i < w / PX; i++) {
      if ((i + j + phase) % 2 === 0) g.fillRect(x + i * PX, y + j * PX, PX, PX);
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font (original, hand-written). Used for SCORE / COIN / 1UP / +100.
// ---------------------------------------------------------------------------
export const GLYPHS = Object.freeze({
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
});

export function textMask(text, scale = 1) {
  const m = makeMask();
  const s = Math.max(1, Math.round(scale));
  const src = String(text ?? '').toUpperCase();
  let cursor = 0;
  for (const ch of src) {
    const glyph = GLYPHS[ch];
    if (glyph) {
      for (let gy = 0; gy < 7; gy++) {
        const row = glyph[gy];
        for (let gx = 0; gx < 5; gx++) {
          if (row[gx] !== '1') continue;
          for (let dy = 0; dy < s; dy++) {
            for (let dx = 0; dx < s; dx++) addCell(m, cursor + gx * s + dx, gy * s + dy);
          }
        }
      }
    }
    cursor += 6 * s;
  }
  return finalizeMask(m);
}

export function textWidthUnits(text, scale = 1) {
  const n = String(text ?? '').length;
  return Math.max(0, n * 6 - 1) * Math.max(1, Math.round(scale)) * PX;
}

export function drawPixelText(g, text, x, y, {scale = 1, color = C.cream, shadow = C.ink, shadowCells = 1} = {}) {
  const m = textMask(text, scale);
  if (m.cells.size === 0) return;
  const ox = Math.round(x / PX);
  const oy = Math.round(y / PX);
  if (shadow) paintMask(g, m, {fill: shadow, ox: ox + shadowCells, oy: oy + shadowCells});
  paintMask(g, m, {fill: color, ox, oy});
}

// ---------------------------------------------------------------------------
// Snapping helpers. The panel is authored in whole cells, so every visible edge
// is a multiple of PX; this is what makes the sprite read as 8-bit instead of
// as a smooth vector that merely has a low frame-rate.
// ---------------------------------------------------------------------------
export const snap = (v) => Math.round(v / PX) * PX;
export const snapUp = (v) => Math.ceil(v / PX) * PX;
export const snapDown = (v) => Math.floor(v / PX) * PX;

export function snapPoint(p) {
  return {x: snap(p.x), y: snap(p.y)};
}

export function pointInCell(p, ox, oy) {
  return {x: Math.round((p.x - ox) / PX), y: Math.round((p.y - oy) / PX)};
}

/** A/B safe finite number. */
export const safe = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

export function clampCell(v, lo, hi) {
  return clamp(Math.round(v), lo, hi);
}

export default paintMask;
