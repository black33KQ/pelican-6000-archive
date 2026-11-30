// S17 · tiny pixel raster engine for the low-colour GIF sprite.
//
// The rider is not the neutral rig with a colour swapped: every filled shape is
// rasterised onto a 5-unit grid, outlined cell-by-cell, and shaded with a 4x4
// ordered (Bayer) dither. Pure geometry only — all randomness in the artwork is
// deterministic hashing done by the callers.
import {BAYER4, clamp01, ditherRamp} from './palette.js';

export const PX = 5;
const STRIDE = 1024;
const OFFSET = 400;

export const keyOf = (gx, gy) => (gy + OFFSET) * STRIDE + (gx + OFFSET);
export const cellX = (key) => (key % STRIDE) - OFFSET;
export const cellY = (key) => Math.floor(key / STRIDE) - OFFSET;

const EMPTY = Object.freeze({keys: new Set(), minGx: 0, maxGx: 0, minGy: 0, maxGy: 0});

function finitePoint(p) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

/** Even-odd scanline raster of one or more polygons at cell-center resolution. */
export function maskOfPolygons(polygonList, cell = PX) {
  const polys = [];
  for (const poly of Array.isArray(polygonList) ? polygonList : [polygonList]) {
    if (!Array.isArray(poly)) continue;
    const pts = poly.filter(finitePoint).map((p) => ({x: p.x, y: p.y}));
    if (pts.length >= 3) polys.push(pts);
  }
  if (!polys.length) return EMPTY;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const edges = [];
  for (const pts of polys) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
      if (a.y !== b.y) edges.push({a, b});
    }
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return EMPTY;

  const minGy = Math.floor(minY / cell);
  const maxGy = Math.ceil(maxY / cell);
  const keys = new Set();
  let minGx = Infinity;
  let maxGx = -Infinity;
  for (let gy = minGy; gy <= maxGy; gy++) {
    const y = (gy + 0.5) * cell;
    if (y < minY || y > maxY) continue;
    const xs = [];
    for (const e of edges) {
      const ay = e.a.y;
      const by = e.b.y;
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        const x = e.a.x + ((y - ay) * (e.b.x - e.a.x)) / (by - ay);
        if (Number.isFinite(x)) xs.push(x);
      }
    }
    if (xs.length < 2) continue;
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = xs[i];
      const x1 = xs[i + 1];
      let gx0 = Math.ceil(x0 / cell - 0.5 - 1e-9);
      let gx1 = Math.floor(x1 / cell - 0.5 + 1e-9);
      if (gx1 < gx0) continue;
      gx0 = Math.max(gx0, -OFFSET + 1);
      gx1 = Math.min(gx1, STRIDE - OFFSET - 2);
      if (gx1 < gx0) continue;
      if (gx0 < minGx) minGx = gx0;
      if (gx1 > maxGx) maxGx = gx1;
      for (let gx = gx0; gx <= gx1; gx++) keys.add(keyOf(gx, gy));
    }
  }
  if (!keys.size) return EMPTY;
  return {keys, minGx, maxGx, minGy, maxGy};
}

export function circlePoly(cx, cy, r, segments = 24) {
  const pts = [];
  const n = Math.max(8, Math.floor(segments));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return pts;
}

export function maskOfCircle(cx, cy, r, cell = PX) {
  return maskOfPolygons([circlePoly(cx, cy, r, 20)], cell);
}

export function maskOfRing(cx, cy, rOuter, rInner, cell = PX) {
  return maskOfPolygons(
    [circlePoly(cx, cy, rOuter, 24), circlePoly(cx, cy, Math.max(0.1, rInner), 22)],
    cell,
  );
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const l2 = vx * vx + vy * vy;
  if (l2 < 1e-9) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * vx + (py - ay) * vy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

/** Rasterised thick segment (capsule). */
export function maskOfCapsule(a, b, radius, cell = PX) {
  if (!finitePoint(a) || !finitePoint(b)) return EMPTY;
  const r = Math.max(cell * 0.4, radius);
  const minX = Math.min(a.x, b.x) - r - cell;
  const maxX = Math.max(a.x, b.x) + r + cell;
  const minY = Math.min(a.y, b.y) - r - cell;
  const maxY = Math.max(a.y, b.y) + r + cell;
  const gx0 = Math.floor(minX / cell);
  const gx1 = Math.ceil(maxX / cell);
  const gy0 = Math.floor(minY / cell);
  const gy1 = Math.ceil(maxY / cell);
  const keys = new Set();
  for (let gy = gy0; gy <= gy1; gy++) {
    const y = (gy + 0.5) * cell;
    for (let gx = gx0; gx <= gx1; gx++) {
      const x = (gx + 0.5) * cell;
      if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= r + cell * 0.3) keys.add(keyOf(gx, gy));
    }
  }
  return {keys, minGx: gx0, maxGx: gx1, minGy: gy0, maxGy: gy1};
}

/** Ribbon polygon from a centreline + per-point full widths. */
export function ribbonPolygon(path, widths) {
  const pts = [];
  const ws = [];
  for (let i = 0; i < (path?.length ?? 0); i++) {
    const p = path[i];
    if (!finitePoint(p)) continue;
    pts.push(p);
    ws.push(Math.max(1, Number.isFinite(widths?.[i]) ? widths[i] : 4));
  }
  if (pts.length < 2) return [];
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const h = ws[i] / 2;
    left.push({x: pts[i].x + nx * h, y: pts[i].y + ny * h});
    right.push({x: pts[i].x - nx * h, y: pts[i].y - ny * h});
  }
  return [...left, ...right.reverse()];
}

export function maskOfRibbon(path, widths, cell = PX) {
  return maskOfPolygons([ribbonPolygon(path, widths)], cell);
}

/** 8-neighbour outside boundary (a one-cell ink outline). */
export function boundaryOf(mask, cell = PX) {
  const out = new Set();
  if (!mask || !mask.keys) return out;
  for (const key of mask.keys) {
    const gx = cellX(key);
    const gy = cellY(key);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nk = keyOf(gx + dx, gy + dy);
        if (!mask.keys.has(nk)) out.add(nk);
      }
    }
  }
  return out;
}

/** Top-left lit cells inside a mask (rim light). */
export function rimOf(mask) {
  const out = new Set();
  if (!mask || !mask.keys) return out;
  for (const key of mask.keys) {
    const gx = cellX(key);
    const gy = cellY(key);
    if (!mask.keys.has(keyOf(gx - 1, gy)) || !mask.keys.has(keyOf(gx, gy - 1))) out.add(key);
  }
  return out;
}

/**
 * Paint a cell set, batching fills by colour.
 * colorAt(gx, gy) -> CSS colour string or null.
 */
export function paintMask(g, mask, colorAt, cell = PX, opts = {}) {
  const {alpha = 1, pad = 0.4} = opts;
  if (!mask || !mask.keys || !mask.keys.size) return;
  const groups = new Map();
  for (const key of mask.keys) {
    const gx = cellX(key);
    const gy = cellY(key);
    const color = colorAt(gx, gy);
    if (!color) continue;
    let arr = groups.get(color);
    if (!arr) {
      arr = [];
      groups.set(color, arr);
    }
    arr.push(gx * cell, gy * cell);
  }
  g.save();
  g.globalAlpha *= alpha;
  for (const [color, coords] of groups) {
    g.fillStyle = color;
    for (let i = 0; i < coords.length; i += 2) {
      g.fillRect(coords[i], coords[i + 1], cell + pad, cell + pad);
    }
  }
  g.restore();
}

export function paintCells(g, cells, color, cell = PX, opts = {}) {
  if (!cells || !cells.size) return;
  const {alpha = 1, pad = 0.4} = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  for (const key of cells) {
    g.fillRect(cellX(key) * cell, cellY(key) * cell, cell + pad, cell + pad);
  }
  g.restore();
}

/** Draw a shape: ink outline, filled body, optional lit rim. */
export function drawShape(g, polygonList, opts = {}) {
  const {
    cell = PX,
    outline = null,
    fill = null,
    colorAt = null,
    rim = null,
    rimAlpha = 0.65,
    outlineAlpha = 1,
    fillAlpha = 1,
  } = opts;
  const mask = maskOfPolygons(polygonList, cell);
  if (!mask.keys.size) return mask;
  if (outline) paintCells(g, boundaryOf(mask, cell), outline, cell, {alpha: outlineAlpha});
  if (fill) paintCells(g, mask, fill, cell, {alpha: fillAlpha});
  else if (colorAt) paintMask(g, mask, colorAt, cell, {alpha: fillAlpha});
  if (rim) paintCells(g, rimOf(mask), rim, cell, {alpha: rimAlpha});
  return mask;
}

/** Capsule with a one-cell ink outline and optional highlight. */
export function drawCapsule(g, a, b, radius, opts = {}) {
  const {
    cell = PX,
    outline = null,
    fill = null,
    hilite = null,
    hiliteOffset = {x: -1, y: -1.5},
    hiliteR = 1.2,
  } = opts;
  const r = Math.max(cell * 0.35, radius);
  const mask = maskOfCapsule(a, b, r, cell);
  if (!mask.keys.size) return mask;
  if (outline) paintCells(g, boundaryOf(mask, cell), outline, cell);
  if (fill) paintCells(g, mask, fill, cell);
  if (hilite) {
    const hm = maskOfCapsule(
      {x: a.x + hiliteOffset.x, y: a.y + hiliteOffset.y},
      {x: b.x + hiliteOffset.x, y: b.y + hiliteOffset.y},
      Math.min(hiliteR, r * 0.5),
      cell,
    );
    paintMask(g, hm, () => hilite, cell, {alpha: 0.85});
  }
  return mask;
}

/** Dither amount from a bbox: 0 at the lit top-left, 1 at the shaded bottom-right. */
export function shadeAmount(gx, gy, minGx, maxGx, minGy, maxGy) {
  const nx = maxGx > minGx ? (gx - minGx) / (maxGx - minGx) : 0.5;
  const ny = maxGy > minGy ? (gy - minGy) / (maxGy - minGy) : 0.5;
  return clamp01(0.08 + 0.78 * (0.52 * nx + 0.48 * ny));
}

/** 3-stop Bayer ramp helper. */
export function ramp(gx, gy, amount, base, alt, deep) {
  return ditherRamp(gx, gy, amount, base, alt, deep);
}

/** Deterministic 4x4 Bayer index for scanlines / debug strips. */
export function bayerCell(gx, gy) {
  const x = ((Math.floor(gx) % 4) + 4) % 4;
  const y = ((Math.floor(gy) % 4) + 4) % 4;
  return BAYER4[y][x];
}

export default maskOfPolygons;
