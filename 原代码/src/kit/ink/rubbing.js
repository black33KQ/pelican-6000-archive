// F5 ink kit - 汉画像石拓片 (Han stone-relief rubbing) tools.
//
// Two carving modes, exactly as a rubbing reads them:
//   yang (阳刻) - the figure stands proud, so it prints as INK: a solid black
//                 silhouette with a paper-white chalk line at its carved wall.
//   yin  (阴刻) - the figure is cut INTO the stone, so it prints as a PAPER
//                 groove with a shadow down one wall.
// Over that: 斑驳剥落 (flaking), 石花 (pitting), 凿痕 (chisel marks) and 云气
// borders. Everything is seeded; nothing reads a clock.
import {hashUnit} from './prng.js';
import {withAlpha} from './palette.js';
import {stroke, dot} from './brush.js';
import {
  TAU, clamp, cleanPoints, blobPoints, smoothPath, polyPath, bboxOf, pointInPoly,
} from './geometry.js';

export const RUBBING_INK = '#050403';
export const RUBBING_PAPER = '#CFC5B2';

const reliefPalette = (o) => ({
  ink: o.ink ?? RUBBING_INK,
  paper: o.paper ?? RUBBING_PAPER,
  gap: o.gap ?? 1.5,
});

/** Jitter a polygon so a carved edge never looks vector-perfect. */
function roughen(poly, seed, amount = 0.7) {
  return cleanPoints(poly).map((p, i) => ({
    x: p.x + (hashUnit(seed, i, 1) - 0.5) * 2 * amount,
    y: p.y + (hashUnit(seed, i, 2) - 0.5) * 2 * amount,
  }));
}

/**
 * A relief line (阳刻 ridge or 阴刻 groove) along a path.
 */
export function reliefStroke(g, points, opts = {}) {
  const {mode = 'yang', width = 6, seed = 'relief', alpha = 1} = opts;
  const {ink, paper, gap} = reliefPalette(opts);
  const pts = cleanPoints(points);
  if (pts.length < 2) return;
  if (mode === 'yang') {
    stroke(g, pts, {
      width: width + gap * 2, color: paper, alpha: alpha * 0.92, seed: seed + ':wall',
      taperIn: 0.04, taperOut: 0.1, jitter: 0.05, wobble: width * 0.06, smooth: true,
    });
    stroke(g, pts, {
      width, color: ink, alpha, seed: seed + ':ink',
      taperIn: 0.03, taperOut: 0.09, jitter: 0.07, wobble: width * 0.05, smooth: true,
    });
  } else {
    stroke(g, pts, {
      width, color: paper, alpha: alpha * 0.95, seed: seed + ':groove',
      taperIn: 0.03, taperOut: 0.14, jitter: 0.05, wobble: width * 0.07, smooth: true,
    });
    // Shadow down one wall of the groove.
    const nrm = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      nrm.push({x: -dy / len, y: dx / len});
    }
    const shadow = pts.map((p, i) => ({x: p.x + nrm[i].x * width * 0.26, y: p.y + nrm[i].y * width * 0.26}));
    stroke(g, shadow, {
      width: Math.max(0.5, width * 0.24), color: withAlpha(ink, 0.55), alpha: alpha * 0.8,
      seed: seed + ':shadow', taperIn: 0.05, taperOut: 0.2,
    });
  }
}

/** Solid relief shape (the figure itself). */
export function reliefFill(g, poly, opts = {}) {
  const {mode = 'yang', seed = 'reliefFill', alpha = 1, hatch = true, rough = 0.7} = opts;
  const {ink, paper, gap} = reliefPalette(opts);
  const pts = roughen(poly, seed, rough);
  if (pts.length < 3) return;
  if (mode === 'yang') {
    g.save();
    g.strokeStyle = withAlpha(paper, alpha * 0.9);
    g.lineWidth = gap * 2.2;
    g.lineJoin = 'round';
    smoothPath(g, pts, true);
    g.stroke();
    g.fillStyle = withAlpha(ink, alpha);
    smoothPath(g, pts, true);
    g.fill();
    g.restore();
    if (hatch) {
      g.save();
      smoothPath(g, pts, true);
      g.clip();
      reliefHatch(g, pts, {...opts, seed: seed + ':h'});
      g.restore();
    }
  } else {
    g.save();
    g.fillStyle = withAlpha(paper, alpha * 0.95);
    smoothPath(g, pts, true);
    g.fill();
    g.restore();
    // Groove walls: a soft dark rim seated inside the shape.
    g.save();
    smoothPath(g, pts, true);
    g.clip();
    g.strokeStyle = withAlpha(ink, 0.5 * alpha);
    g.lineWidth = Math.max(1, gap * 1.4);
    smoothPath(g, pts, true);
    g.stroke();
    g.restore();
  }
}

/** 阴刻 hatch inside a 阳刻 mass: thin paper grooves as internal drawing. */
export function reliefHatch(g, poly, opts = {}) {
  const {seed = 'hatch', color = null, alpha = 0.8, count = null, gap = 8, angle = -0.35, width = 1.1, clip = true} = opts;
  const {paper} = reliefPalette(opts);
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  const box = bboxOf(pts);
  if (clip) {
    g.save();
    smoothPath(g, pts, true);
    g.clip();
  }
  const stop = () => {
    if (clip) g.restore();
  };
  const n = count ?? Math.max(4, Math.round((box.w + box.h) / gap));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const span = Math.hypot(box.w, box.h) * 0.7;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * 2 * span;
    const seedI = seed + i;
    const off = (hashUnit(seedI, 1, 1) - 0.5) * gap * 0.6;
    const bx = cx - dy * (u + off);
    const by = cy + dx * (u + off);
    const half = span * (0.35 + 0.55 * hashUnit(seedI, 2, 1));
    stroke(g, [{x: bx - dx * half, y: by - dy * half}, {x: bx + dx * half, y: by + dy * half}], {
      width: width * (0.7 + 0.6 * hashUnit(seedI, 3, 1)),
      color: color ?? paper,
      alpha: alpha * (0.35 + 0.5 * hashUnit(seedI, 4, 1)),
      seed: seedI,
      taperIn: 0.2,
      taperOut: 0.4,
      jitter: 0.2,
    });
  }
  stop();
}

/** 斑驳剥落: paper-white flakes eating into the ink, with a chipped rim. */
export function flaking(g, poly, opts = {}) {
  const {seed = 'flake', count = 16, alpha = 0.85, minR = 2, maxR = 9, rim = true} = opts;
  const {paper, ink} = reliefPalette(opts);
  const pts = cleanPoints(poly);
  if (pts.length < 3) return 0;
  const box = bboxOf(pts);
  g.save();
  smoothPath(g, pts, true);
  g.clip();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const x = box.x + box.w * hashUnit(seed, i, 1);
    const y = box.y + box.h * hashUnit(seed, i, 2);
    const r = minR + (maxR - minR) * hashUnit(seed, i, 3) ** 1.4;
    const blob = blobPoints({x, y, rx: r, ry: r * (0.55 + 0.7 * hashUnit(seed, i, 4)), rot: hashUnit(seed, i, 5) * TAU, seed: seed + ':' + i, points: 9, rough: 0.36});
    g.fillStyle = withAlpha(paper, alpha * (0.35 + 0.6 * hashUnit(seed, i, 6)));
    smoothPath(g, blob, true);
    g.fill();
    if (rim) {
      g.strokeStyle = withAlpha(ink, 0.35);
      g.lineWidth = 0.7;
      smoothPath(g, blob, true);
      g.stroke();
    }
    n++;
  }
  g.restore();
  return n;
}

/** 石花: pitting and mineral speckle inside a mass. */
export function pitting(g, poly, opts = {}) {
  const {seed = 'pit', count = 40, alpha = 1} = opts;
  const {paper, ink} = reliefPalette(opts);
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  const box = bboxOf(pts);
  g.save();
  smoothPath(g, pts, true);
  g.clip();
  for (let i = 0; i < count; i++) {
    const x = box.x + box.w * hashUnit(seed, i, 1);
    const y = box.y + box.h * hashUnit(seed, i, 2);
    const light = hashUnit(seed, i, 3) > 0.45;
    dot(g, x, y, 0.5 + 2.1 * hashUnit(seed, i, 4) ** 2, {
      color: light ? paper : withAlpha(ink, 0.9),
      alpha: alpha * (light ? 0.18 + 0.35 * hashUnit(seed, i, 5) : 0.2 + 0.3 * hashUnit(seed, i, 5)),
      seed: seed + ':' + i,
      wet: 0.1,
      squash: 0.85,
      ring: 0,
    });
  }
  g.restore();
}

/** 凿痕: short parallel chisel strokes hugging an edge. */
export function chiselMarks(g, poly, opts = {}) {
  const {seed = 'chisel', count = 12, alpha = 0.6, len = 6, width = 1.2, side = 'in'} = opts;
  const {paper} = reliefPalette(opts);
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const idx = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
    const p = pts[idx];
    const a = pts[Math.max(0, idx - 1)];
    const b = pts[Math.min(pts.length - 1, idx + 1)];
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const tl = Math.hypot(tx, ty) || 1;
    const nxx = -ty / tl;
    const nyy = tx / tl;
    const dir = side === 'in' ? -1 : 1;
    const l = len * (0.5 + hashUnit(seed, i, 1));
    const x0 = p.x + nxx * dir * (1 + hashUnit(seed, i, 2) * 2);
    const y0 = p.y + nyy * dir * (1 + hashUnit(seed, i, 2) * 2);
    stroke(g, [
      {x: x0, y: y0},
      {x: x0 + nxx * dir * l, y: y0 + nyy * dir * l},
    ], {
      width: width * (0.6 + 0.7 * hashUnit(seed, i, 3)),
      color: paper,
      alpha: alpha * (0.3 + 0.5 * hashUnit(seed, i, 4)),
      seed: seed + i,
      taperIn: 0.3,
      taperOut: 0.5,
    });
  }
}

/** 云气纹 border band for a Han frieze. */
export function cloudScroll(g, box, opts = {}) {
  const {seed = 'cloud', color = RUBBING_PAPER, alpha = 0.85, count = 6, width = 2.2} = opts;
  const cy = box.y + box.h / 2;
  const step = box.w / count;
  for (let i = 0; i < count; i++) {
    const x0 = box.x + i * step;
    const dir = i % 2 === 0 ? 1 : -1;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pts.push({
        x: x0 + t * step,
        y: cy + Math.sin(t * Math.PI * 2) * box.h * 0.28 * dir,
      });
    }
    stroke(g, pts, {
      width: width * (0.8 + 0.4 * hashUnit(seed, i, 1)),
      color,
      alpha: alpha * (0.5 + 0.5 * hashUnit(seed, i, 2)),
      seed: seed + i,
      taperIn: 0.15,
      taperOut: 0.35,
      dry: 0.2,
      wobble: 0.8,
    });
    // A curl at the end of each scroll.
    const end = pts[pts.length - 1];
    const curl = [];
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 1.35;
      curl.push({x: end.x + Math.cos(a) * box.h * 0.16, y: end.y + Math.sin(a) * box.h * 0.16 * dir});
    }
    stroke(g, curl, {
      width: width * 0.7, color, alpha: alpha * 0.6, seed: seed + 'c' + i,
      taperIn: 0.2, taperOut: 0.5,
    });
  }
}

/**
 * A flat stone slab: a 阳刻 scene mass with pitting + flaking, so a panel can lay
 * down "carved hill / cloud / figure" without repeating the recipe.
 */
export function stoneMass(g, poly, opts = {}) {
  const {seed = 'mass'} = opts;
  reliefFill(g, poly, {mode: opts.mode ?? 'yang', ...opts});
  pitting(g, poly, {...opts, seed: seed + ':p'});
  flaking(g, poly, {...opts, seed: seed + ':f', count: opts.flakeCount ?? 10});
  if (opts.chisel !== false) chiselMarks(g, poly, {...opts, seed: seed + ':c'});
}

export default reliefFill;
