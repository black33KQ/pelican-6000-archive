// F5 ink kit - 皴法 (texture strokes for mountains and rocks).
//
// Implemented: 雨点皴 (raindrop / Mi-dot), 斧劈皴 (axe-cut), 披麻皴 (hemp-fibre),
// plus 点苔 (moss dots) and a 顿挫 rock outline. Strokes are seeded on a jittered
// lattice and clipped to the rock polygon, so the same rock always knits the same
// way no matter when it is drawn.
import {hashUnit, fbm2} from './prng.js';
import {INK_FIVE, withAlpha} from './palette.js';
import {stroke, dot} from './brush.js';
import {TAU, clamp, cleanPoints, pointInPoly, bboxOf, smoothPath} from './geometry.js';

export const CUN_KINDS = Object.freeze({
  rainDrop: '雨点皴',
  axeCut: '斧劈皴',
  hemp: '披麻皴',
});

function clipShape(g, pts) {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.clip();
}

/** Jittered lattice of candidate points inside a polygon. */
function lattice(poly, box, step, seed) {
  const pts = [];
  let row = 0;
  for (let y = box.y + step * 0.5; y < box.y + box.h; y += step * 0.92) {
    let col = 0;
    for (let x = box.x + step * 0.5; x < box.x + box.w; x += step) {
      const jx = x + (hashUnit(seed, row, col * 2) - 0.5) * step * 0.85;
      const jy = y + (hashUnit(seed, row, col * 2 + 1) - 0.5) * step * 0.85;
      if (pointInPoly(poly, jx, jy)) pts.push({x: jx, y: jy, row, col});
      col++;
    }
    row++;
  }
  return pts;
}

/**
 * Low-frequency mask so 皴 strokes gather in masses instead of covering the rock
 * like wallpaper. Pure function of (seed, position).
 */
function clusterAt(seed, x, y, cell) {
  return fbm2(seed + ':cl', x / cell, y / cell, 3, 0.55, 2.05);
}

/**
 * 雨点皴: short, heavy-headed vertical dabs clustered along the slope.
 * Thick at the top (the loaded tip), thinning as it lifts.
 */
export function rainDropCun(g, poly, opts = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return 0;
  const box = bboxOf(pts);
  const {
    color = INK_FIVE.zhong.hex, alpha = 0.5, scale = 16, seed = 'raindrop',
    angle = Math.PI / 2, spread = 0.22, density = 1, wet = 0.1, cluster = 0.42, clusterCell = 0,
  } = opts;
  const cells = lattice(pts, box, scale, seed);
  const cellSize = clusterCell > 0 ? clusterCell : scale * 6;
  g.save();
  clipShape(g, pts);
  let n = 0;
  for (const cell of cells) {
    const s = seed + ':' + cell.row + ':' + cell.col;
    if (hashUnit(s, 1, 1) > density) continue;
    if (cluster > 0 && clusterAt(seed, cell.x, cell.y, cellSize) < cluster) continue;
    const len = scale * (0.5 + 0.85 * hashUnit(s, 2, 1));
    const a = angle + (hashUnit(s, 3, 1) - 0.5) * 2 * spread;
    // Dabs thin out towards the upper edge of the mass (the lit ridge).
    const lit = 1 - clamp((cell.y - box.y) / Math.max(1, box.h));
    const wHi = scale * (0.19 + 0.13 * hashUnit(s, 4, 1)) * (0.55 + lit * 0.9);
    const bend = (hashUnit(s, 5, 1) - 0.5) * len * 0.35;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const tip = {x: cell.x + dx * len, y: cell.y + dy * len};
    const mid = {x: (cell.x + tip.x) / 2 - dy * bend, y: (cell.y + tip.y) / 2 + dx * bend};
    stroke(g, [{x: cell.x, y: cell.y}, mid, tip], {
      width: [wHi * 1.15, wHi, wHi * 0.4],
      color,
      alpha: alpha * (0.45 + 0.55 * hashUnit(s, 6, 1)),
      seed: s,
      taperIn: 0.04,
      taperOut: 0.32,
      belly: 0.04,
      smooth: true,
      spline: 4,
      wet,
      jitter: 0.12,
      wobble: 0.15,
    });
    n++;
  }
  g.restore();
  return n;
}

/**
 * 斧劈皴: broad, angular wedge strokes with one crisp chisel edge - the classic
 * Northern-Song cliff treatment. Each wedge is a filled triangle whose base sits
 * uphill and whose tip cuts downhill, plus a darker edge along one side.
 */
export function axeCutCun(g, poly, opts = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return 0;
  const box = bboxOf(pts);
  const {
    color = INK_FIVE.nong.hex, alpha = 0.4, scale = 26, seed = 'axe',
    angle = 0.95, spread = 0.16, density = 0.9, edge = 0.55, cluster = 0.34, clusterCell = 0, length = 1,
  } = opts;
  const cells = lattice(pts, box, scale * 0.86, seed);
  const cellSize = clusterCell > 0 ? clusterCell : scale * 5;
  g.save();
  clipShape(g, pts);
  let n = 0;
  for (const cell of cells) {
    const s = seed + ':' + cell.row + ':' + cell.col;
    if (hashUnit(s, 1, 1) > density) continue;
    if (cluster > 0 && clusterAt(seed, cell.x, cell.y, cellSize) < cluster) continue;
    const a = angle + (hashUnit(s, 2, 1) - 0.5) * 2 * spread;
    const len = scale * length * (0.7 + 0.8 * hashUnit(s, 3, 1));
    const wide = scale * (0.22 + 0.22 * hashUnit(s, 4, 1));
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    const base = {x: cell.x, y: cell.y};
    const tip = {x: base.x + dx * len, y: base.y + dy * len};
    const shoulder = {x: base.x + nx * wide, y: base.y + ny * wide};
    const belly = {x: base.x + dx * len * 0.55 + nx * wide * 0.62, y: base.y + dy * len * 0.55 + ny * wide * 0.62};
    const aFill = alpha * (0.35 + 0.65 * hashUnit(s, 5, 1));
    g.save();
    g.globalAlpha = clamp(aFill, 0, 1);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(base.x, base.y);
    g.quadraticCurveTo(belly.x, belly.y, tip.x, tip.y);
    g.lineTo(shoulder.x, shoulder.y);
    g.closePath();
    g.fill();
    g.restore();
    if (edge > 0) {
      // 斧劈: the dark mark is the CHISEL EDGE on one side of the wedge. Stroking
      // both sides turns every mark into a chevron and the cliff reads as arrows.
      stroke(g, [shoulder, {x: (shoulder.x + tip.x) / 2, y: (shoulder.y + tip.y) / 2}, tip], {
        width: [wide * 0.3, wide * 0.2, wide * 0.06],
        color,
        alpha: alpha * edge * (0.5 + 0.5 * hashUnit(s, 6, 1)),
        seed: s + ':e',
        smooth: true,
        taperIn: 0.04,
        taperOut: 0.55,
        dry: 0.3,
      });
    }
    n++;
  }
  g.restore();
  return n;
}

/**
 * 披麻皴: long parallel hemp-fibre lines running down the slope with a slight
 * sway - soft southern hills rather than hard cliffs.
 */
export function hempCun(g, poly, opts = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return 0;
  const box = bboxOf(pts);
  const {
    color = INK_FIVE.zhong.hex, alpha = 0.32, scale = 14, seed = 'hemp',
    angle = Math.PI / 2, spread = 0.1, density = 0.85, sway = 0.5, length = 2.4, cluster = 0.3, clusterCell = 0,
  } = opts;
  const cells = lattice(pts, box, scale, seed);
  const cellSize = clusterCell > 0 ? clusterCell : scale * 7;
  g.save();
  clipShape(g, pts);
  let n = 0;
  for (const cell of cells) {
    const s = seed + ':' + cell.row + ':' + cell.col;
    if (hashUnit(s, 1, 1) > density) continue;
    if (cluster > 0 && clusterAt(seed, cell.x, cell.y, cellSize) < cluster) continue;
    const a = angle + (hashUnit(s, 2, 1) - 0.5) * 2 * spread;
    const len = scale * length * (0.6 + 0.8 * hashUnit(s, 3, 1));
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    const line = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bend = Math.sin(t * Math.PI * (1 + hashUnit(s, 4, 1))) * scale * sway * (hashUnit(s, 5, 1) - 0.3);
      line.push({x: cell.x + dx * len * t + nx * bend, y: cell.y + dy * len * t + ny * bend});
    }
    stroke(g, line, {
      width: [scale * 0.16, scale * 0.13, scale * 0.05],
      color,
      alpha: alpha * (0.35 + 0.65 * hashUnit(s, 6, 1)),
      seed: s,
      taperIn: 0.2,
      taperOut: 0.55,
      dry: 0.15,
      wet: 0.1,
      jitter: 0.16,
    });
    n++;
  }
  g.restore();
  return n;
}

/**
 * Dispatch any 皴法 by name.
 * @param {CanvasRenderingContext2D} g
 * @param {Array<{x,y}>} poly rock / mountain silhouette
 * @param {{kind: string}} opts
 */
export function cun(g, poly, opts = {}) {
  switch (opts.kind) {
    case 'rainDrop':
      return rainDropCun(g, poly, opts);
    case 'axeCut':
      return axeCutCun(g, poly, opts);
    case 'hemp':
      return hempCun(g, poly, opts);
    default:
      throw new Error('cun: unknown kind ' + opts.kind);
  }
}

/**
 * Rock / mountain outline: one confident contour with 顿挫, plus a lighter
 * retraced segment so the edge reads as brush-loaded rather than vectored.
 */
export function rockOutline(g, poly, opts = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  const {
    color = INK_FIVE.jiao.hex, alpha = 0.85, width = 2.6, seed = 'rock',
    retrace = 0.55, dry = 0.25,
  } = opts;
  stroke(g, pts, {
    width,
    color,
    alpha,
    seed,
    closed: false,
    taperIn: 0.02,
    taperOut: 0.35,
    press: [
      {t: 0, k: 1.0},
      {t: 0.18, k: 1.22},
      {t: 0.34, k: 0.82},
      {t: 0.52, k: 1.12},
      {t: 0.74, k: 0.9},
      {t: 1, k: 1.0},
    ],
    dry,
    wet: 0.22,
    wobble: width * 0.25,
    jitter: 0.12,
  });
  if (retrace > 0) {
    const n = pts.length;
    const a = Math.round(n * 0.18);
    const b = Math.round(n * 0.62);
    stroke(g, pts.slice(a, b), {
      width: width * 0.55,
      color,
      alpha: alpha * retrace * 0.6,
      seed: seed + ':retrace',
      taperIn: 0.25,
      taperOut: 0.3,
      dry: dry + 0.25,
      wobble: width * 0.4,
    });
  }
}

/** 点苔: moss dots hugging a ridge line. */
export function mossOnRidge(g, ridge, opts = {}) {
  const pts = cleanPoints(ridge);
  if (pts.length < 2) return 0;
  const {count = 14, seed = 'moss', r = 2.6, color = INK_FIVE.jiao.hex, alpha = 0.85, spread = 16, wet = 0.35} = opts;
  let n = 0;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const idx = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
    const p = pts[idx];
    const cluster = 1 + Math.round(hashUnit(seed, i, 9) * 2);
    for (let k = 0; k < cluster; k++) {
      const dx = (hashUnit(seed, i, k * 3 + 1) - 0.5) * spread;
      const dy = (hashUnit(seed, i, k * 3 + 2) - 0.5) * spread * 0.55 + 2;
      dot(g, p.x + dx, p.y + dy, r * (0.5 + 0.85 * hashUnit(seed, i, k * 3 + 3)), {
        color,
        alpha: alpha * (0.45 + 0.55 * hashUnit(seed, i, k + 21)),
        seed: seed + ':' + i + ':' + k,
        wet,
        squash: 0.72,
        rough: 0.26,
      });
      n++;
    }
  }
  return n;
}

/** Filled rock face with a wash plus a cun pass; the most common mountain call. */
export function rockFace(g, poly, opts = {}) {
  const {kind = 'axeCut', fill = null, ...rest} = opts;
  if (fill) {
    g.save();
    g.beginPath();
    g.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
    g.closePath();
    g.globalAlpha = clamp(fill.alpha ?? 0.25, 0, 1);
    g.fillStyle = fill.color ?? INK_FIVE.dan.hex;
    g.fill();
    g.restore();
  }
  const n = cun(g, poly, {kind, ...rest});
  return n;
}

export default cun;
