// F5 ink kit - 水墨 washes: soft ink fields, wet blooms, mist, tide lines.
//
// A wash is never a flat fill. The recipe is: a graded base field, seeded
// blotches of different density (pigment pooling), a dry brush edge where the
// brush left the paper, a darker tide line where the water stopped, and a
// granulation pass. Those five ingredients are what stop digital ink reading as
// a plastic cloud.
import {hashUnit, fbm2} from './prng.js';
import {INK_FIVE, withAlpha} from './palette.js';
import {stroke} from './brush.js';
import {
  TAU, clamp, cleanPoints, pointInPoly, blobPoints, smoothPath, polyPath, bboxOf, resample,
} from './geometry.js';

function clipPoly(g, pts, smooth = true) {
  if (smooth) smoothPath(g, pts, true);
  else polyPath(g, pts, true);
  g.clip();
}

/** Seeded mottling inside the current clip. */
function mottle(g, box, {seed, count = 24, color, alpha = 0.05, minR = 0.08, maxR = 0.3, light = '#FFFFFF'}) {
  const size = Math.max(box.w, box.h);
  for (let i = 0; i < count; i++) {
    const x = box.x + box.w * hashUnit(seed, i, 1);
    const y = box.y + box.h * hashUnit(seed, i, 2);
    const r = size * (minR + (maxR - minR) * hashUnit(seed, i, 3));
    const c = hashUnit(seed, i, 4) > 0.5 ? color : light;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, withAlpha(c, alpha * (0.5 + 0.8 * hashUnit(seed, i, 5))));
    grad.addColorStop(0.62, withAlpha(c, alpha * 0.35));
    grad.addColorStop(1, withAlpha(c, 0));
    g.save();
    g.globalAlpha = 1;
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.restore();
  }
}

/**
 * Fine granulation: pigment settling in the paper tooth.
 *
 * Speckles are bucketed into a handful of alpha levels and filled one path per
 * level, so a 400-dot grain costs 5 fills instead of 400 - visually identical
 * (the dots are 1-2 px and the alpha steps are below 4 %), ~50x cheaper.
 */
function granulate(g, box, {seed, count = 220, color, alpha = 0.05}) {
  if (!(count > 0)) return;
  const BUCKETS = 5;
  const buckets = [];
  for (let k = 0; k < BUCKETS; k++) buckets.push([]);
  for (let i = 0; i < count; i++) {
    const x = box.x + box.w * hashUnit(seed, i, 11);
    const y = box.y + box.h * hashUnit(seed, i, 12);
    const r = 0.35 + 1.15 * hashUnit(seed, i, 13) ** 2;
    const k = Math.min(BUCKETS - 1, Math.floor(hashUnit(seed, i, 14) * BUCKETS));
    buckets[k].push(x, y, r);
  }
  g.save();
  g.fillStyle = color;
  for (let k = 0; k < BUCKETS; k++) {
    const arr = buckets[k];
    if (!arr.length) continue;
    g.globalAlpha = clamp(alpha * (0.3 + 0.85 * ((k + 0.5) / BUCKETS)), 0, 1);
    g.beginPath();
    for (let j = 0; j < arr.length; j += 3) {
      const x = arr[j];
      const y = arr[j + 1];
      const r = arr[j + 2];
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }
  g.restore();
}

/**
 * A single blot of ink (a 墨点 / petal / 远树 crown / 泼墨 mass).
 *
 * @param {CanvasRenderingContext2D} g
 * @param {object} spec
 *   x,y       centre
 *   rx,ry     radii
 *   seed      deterministic seed
 *   color     ink colour
 *   alpha     peak opacity
 *   layers    how many offset washes are stacked (2-3 = 积墨)
 *   rim       soft water rim along the whole boundary (0..1)
 *   edge      dry brush edge along PART of the boundary (0..1) - the thing that
 *             makes a 泼墨 mass look painted instead of blurred
 *   blotches  internal darker pools of pigment
 *   granulation  speckle amount
 */
export function washBlob(g, spec = {}) {
  const {
    x = 0, y = 0, rx = 40, ry = 30, rot = 0, seed = 'wash',
    color = INK_FIVE.zhong.hex, alpha = 0.5, layers = 2,
    rim = 0.35, rough = 0.16, points = 22, granulation = 0.4,
    edge = 0.5, blotches = 3, edgeWidth = 0.055,
    mode = 'soft', hard = 0.8, bleed = 0.35, paper = null, voids = 0, shape = null,
  } = spec;
  const size = Math.max(rx, ry);
  if (mode === 'hard') return hardBlob(g, {x, y, rx, ry, rot, seed, color, alpha, rough, points, granulation, edge, blotches, edgeWidth, hard, bleed, paper, voids, shape});
  return softBlob(g, {x, y, rx, ry, rot, seed, color, alpha, layers, rim, rough, points, granulation, edge, blotches, edgeWidth, shape});
}

/**
 * Soft wash (晕染): stacked radial fields. Right for a distant hill, a mist band,
 * a wet bloom - wrong for a 泼墨 mass, which needs hardBlob().
 */
function softBlob(g, spec) {
  const {
    x, y, rx, ry, rot, seed, color, alpha, layers,
    rim, rough, points, granulation, edge, blotches, edgeWidth, shape,
  } = spec;
  const size = Math.max(rx, ry);
  // 1. stacked base washes
  for (let l = 0; l < Math.max(1, layers); l++) {
    const k = 1 - l * (0.15 + 0.09 * hashUnit(seed, l, 1));
    const pts = shape
      ? shape.map((p) => ({x: x + (p.x - x) * k + (hashUnit(seed, l, 2) - 0.5) * rx * 0.1, y: y + (p.y - y) * k + (hashUnit(seed, l, 3) - 0.5) * ry * 0.1}))
      : blobPoints({
          x: x + (hashUnit(seed, l, 2) - 0.5) * rx * 0.18,
          y: y + (hashUnit(seed, l, 3) - 0.5) * ry * 0.18,
          rx: rx * k, ry: ry * k, rot, seed: seed + ':l' + l, points, rough,
        });
    const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry) * k * 1.02);
    // Sharper falloff than a plain gaussian: a real wash has a body, not a haze.
    grad.addColorStop(0, withAlpha(color, alpha * (0.98 - l * 0.18)));
    grad.addColorStop(0.45, withAlpha(color, alpha * (0.86 - l * 0.16)));
    grad.addColorStop(0.82, withAlpha(color, alpha * (0.52 - l * 0.12)));
    grad.addColorStop(1, withAlpha(color, alpha * 0.06));
    g.save();
    g.globalAlpha = 1;
    g.fillStyle = grad;
    smoothPath(g, pts, true);
    g.fill();
    g.restore();
  }
  // 2. internal pigment pooling
  if (blotches > 0) {
    g.save();
    smoothPath(g, blobPoints({x, y, rx, ry, rot, seed: seed + ':clip', points, rough}), true);
    g.clip();
    for (let i = 0; i < blotches; i++) {
      const bx = x + (hashUnit(seed, i, 21) - 0.5) * rx * 1.1;
      const by = y + (hashUnit(seed, i, 22) - 0.5) * ry * 1.1;
      const br = size * (0.12 + 0.22 * hashUnit(seed, i, 23));
      const grad = g.createRadialGradient(bx, by, 0, bx, by, br);
      grad.addColorStop(0, withAlpha(color, alpha * (0.16 + 0.2 * hashUnit(seed, i, 24))));
      grad.addColorStop(1, withAlpha(color, 0));
      g.globalAlpha = 1;
      g.fillStyle = grad;
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  // 3. dry edge along part of the boundary: the pressed side of a loaded brush
  if (edge > 0) {
    const boundary = blobPoints({x, y, rx, ry, rot, seed: seed + ':edge', points: Math.max(18, points), rough});
    const n = boundary.length;
    const start = Math.floor(hashUnit(seed, 1, 31) * n);
    const span = Math.max(4, Math.round(n * (0.42 + 0.38 * hashUnit(seed, 2, 31))));
    const loop = [];
    for (let i = 0; i <= span; i++) loop.push(boundary[(start + i) % n]);
    stroke(g, loop, {
      width: Math.max(0.8, size * edgeWidth * 2),
      color,
      alpha: alpha * edge,
      seed: seed + ':edgeS',
      taperIn: 0.12,
      taperOut: 0.2,
      dry: 0.42,
      wet: 0.1,
      jitter: 0.28,
      wobble: size * 0.02,
    });
  }
  // 4. soft water rim
  if (rim > 0) {
    const pts = blobPoints({x, y, rx, ry, rot, seed: seed + ':rim', points, rough});
    g.save();
    g.globalAlpha = clamp(alpha * rim * 0.4, 0, 1);
    g.strokeStyle = color;
    g.lineWidth = Math.max(0.8, size * 0.018);
    smoothPath(g, pts, true);
    g.stroke();
    g.restore();
  }
  // 5. granulation
  if (granulation > 0) {
    const box = {x: x - rx, y: y - ry, w: rx * 2, h: ry * 2};
    g.save();
    smoothPath(g, blobPoints({x, y, rx, ry, rot, seed: seed + ':clip2', points, rough}), true);
    g.clip();
    granulate(g, box, {seed: seed + ':g', color, alpha: alpha * granulation * 0.2, count: Math.round(rx * ry * 0.022)});
    g.restore();
  }
  return {x, y, rx, ry};
}

/**
 * 泼墨 / 大写意 mass: a filled shape with a REAL edge.
 *
 * A wet loaded brush pressed on paper leaves a crisp boundary, a darker pool
 * where the ink collected, ragged 飞白 where the bristles split, and only one or
 * two sides bleeding into the paper. Building that from a radial gradient is what
 * makes digital ink look like a plastic cloud - so this path fills a clipped
 * shape with a directional gradient instead.
 */
function hardBlob(g, spec) {
  const {
    x, y, rx, ry, rot, seed, color, alpha, rough, points, granulation,
    edge, blotches, edgeWidth, hard, bleed, paper, voids, shape,
  } = spec;
  const size = Math.max(rx, ry);
  const body = shape ?? blobPoints({x, y, rx, ry, rot, seed: seed + ':hard', points: Math.max(20, points), rough});
  const dir = hashUnit(seed, 5, 71) * TAU;
  const dx = Math.cos(dir) * rx;
  const dy = Math.sin(dir) * ry;
  const box = {x: x - rx * 1.5, y: y - ry * 1.5, w: rx * 3, h: ry * 3};

  // 1. body: clipped directional field = a hard painted edge
  g.save();
  smoothPath(g, body, true);
  g.clip();
  const grad = g.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
  grad.addColorStop(0, withAlpha(color, alpha));
  grad.addColorStop(0.5, withAlpha(color, alpha * 0.88));
  grad.addColorStop(1, withAlpha(color, alpha * (0.6 + 0.25 * (1 - hard))));
  g.fillStyle = grad;
  g.fillRect(box.x, box.y, box.w, box.h);
  // 2. pigment pooling on the loaded side (积墨)
  for (let i = 0; i < Math.max(1, blotches); i++) {
    const t = 0.15 + 0.55 * hashUnit(seed, i, 81);
    const px = x - dx * (0.7 - t) + (hashUnit(seed, i, 82) - 0.5) * rx * 0.5;
    const py = y - dy * (0.7 - t) + (hashUnit(seed, i, 83) - 0.5) * ry * 0.5;
    const pr = size * (0.22 + 0.3 * hashUnit(seed, i, 84));
    const pool = g.createRadialGradient(px, py, 0, px, py, pr);
    pool.addColorStop(0, withAlpha(color, alpha * (0.22 + 0.18 * hashUnit(seed, i, 85))));
    pool.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = pool;
    g.fillRect(box.x, box.y, box.w, box.h);
  }
  // 3. 飞白 voids: drier slivers where the bristles lifted (needs the paper tone)
  if (paper && voids > 0) {
    for (let i = 0; i < voids; i++) {
      const a = hashUnit(seed, i, 91) * TAU;
      const t = 0.2 + 0.6 * hashUnit(seed, i, 92);
      const cx = x + Math.cos(a) * rx * t * 0.6;
      const cy = y + Math.sin(a) * ry * t * 0.6;
      const len = size * (0.35 + 0.4 * hashUnit(seed, i, 93));
      stroke(g, [
        {x: cx - Math.cos(a) * len, y: cy - Math.sin(a) * len * 0.6},
        {x: cx, y: cy},
        {x: cx + Math.cos(a) * len, y: cy + Math.sin(a) * len * 0.6},
      ], {
        width: size * (0.03 + 0.05 * hashUnit(seed, i, 94)),
        color: paper,
        alpha: 0.55 + 0.3 * hashUnit(seed, i, 95),
        seed: seed + ':v' + i,
        dry: 0.72,
        jitter: 0.3,
        taperIn: 0.2,
        taperOut: 0.5,
      });
    }
  }
  granulate(g, box, {seed: seed + ':g', color, alpha: alpha * granulation * 0.18, count: Math.round(rx * ry * 0.03)});
  g.restore();

  // 4. wet bleed: a couple of soft lobes escaping the hard edge
  const lobes = Math.max(0, Math.round(bleed * 4));
  for (let i = 0; i < lobes; i++) {
    const a = hashUnit(seed, i, 61) * TAU;
    const dist = 0.75 + 0.25 * hashUnit(seed, i, 62);
    const bx = x + Math.cos(a) * rx * dist;
    const by = y + Math.sin(a) * ry * dist;
    const br = size * (0.16 + 0.2 * hashUnit(seed, i, 63));
    const puff = g.createRadialGradient(bx, by, 0, bx, by, br);
    puff.addColorStop(0, withAlpha(color, alpha * 0.4));
    puff.addColorStop(0.6, withAlpha(color, alpha * 0.18));
    puff.addColorStop(1, withAlpha(color, 0));
    g.save();
    g.fillStyle = puff;
    g.beginPath();
    g.arc(bx, by, br, 0, TAU);
    g.fill();
    g.restore();
  }

  // 5. hard dry edge along most of the boundary (the brush's loaded side).
  // Clipped to the body: a stroke straddling the outline would leave a grey halo
  // ring outside the mass, which is the tell-tale of fake ink.
  if (edge > 0) {
    g.save();
    smoothPath(g, body, true);
    g.clip();
    const n = body.length;
    const start = Math.floor(hashUnit(seed, 6, 41) * n);
    // (body may be caller-supplied, e.g. a lotus leaf outline)
    const span = Math.max(6, Math.round(n * (0.5 + 0.35 * hard)));
    const loop = [];
    for (let i = 0; i <= span; i++) loop.push(body[(start + i) % n]);
    stroke(g, loop, {
      width: Math.max(1, size * edgeWidth * 2),
      color,
      alpha: alpha * edge,
      seed: seed + ':edgeS',
      taperIn: 0.08,
      taperOut: 0.15,
      dry: 0.35,
      wet: 0.08,
      jitter: 0.3,
      wobble: size * 0.018,
    });
    g.restore();
  }
  return {x, y, rx, ry};
}

/**
 * Fill a polygon with a real ink wash (base + mottle + tide line + granulation).
 * @param {CanvasRenderingContext2D} g
 * @param {Array<{x,y}>} poly
 */
export function washPoly(g, poly, spec = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  const {
    color = INK_FIVE.zhong.hex, alpha = 0.3, seed = 'washpoly',
    mottleCount = 20, tide = 0.5, granulation = 0.5, blur = 0,
    direction = 1, smooth = true,
    airFade = 0, airColor = '#F4EEE0', airFrom = 0.55,
  } = spec;
  const box = bboxOf(pts);
  const size = Math.max(box.w, box.h);

  g.save();
  clipPoly(g, pts, smooth);
  const grad = g.createLinearGradient(0, box.y, 0, box.y + box.h);
  const a0 = alpha * (direction > 0 ? 0.62 : 0.96);
  const a1 = alpha * (direction > 0 ? 0.96 : 0.62);
  grad.addColorStop(0, withAlpha(color, a0));
  grad.addColorStop(1, withAlpha(color, a1));
  g.fillStyle = grad;
  g.fillRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4);
  mottle(g, box, {seed, count: mottleCount, color, alpha: alpha * 0.5, minR: 0.05, maxR: 0.26});
  granulate(g, box, {seed: seed + ':gran', color, alpha: alpha * granulation * 0.1, count: Math.round(size * 0.6)});
  // 云气: let the mass dissolve into the paper towards its base.
  if (airFade > 0) {
    const fy = box.y + box.h * (1 - airFrom);
    const fade = g.createLinearGradient(0, fy, 0, box.y + box.h);
    fade.addColorStop(0, withAlpha(airColor, 0));
    fade.addColorStop(1, withAlpha(airColor, clamp(airFade, 0, 1)));
    g.fillStyle = fade;
    g.fillRect(box.x - 2, fy, box.w + 4, box.y + box.h - fy + 2);
  }
  g.restore();

  if (tide > 0) {
    g.save();
    if (typeof g.filter === 'string' && blur > 0) g.filter = 'blur(' + blur.toFixed(2) + 'px)';
    g.globalAlpha = clamp(alpha * tide * 0.55, 0, 1);
    g.strokeStyle = color;
    g.lineWidth = 2.2;
    if (smooth) smoothPath(g, pts, true);
    else polyPath(g, pts, true);
    g.stroke();
    g.restore();
  }
  return box;
}

/** A wet bloom: soft diffusion along a path (湿笔向四周渗开). */
export function wetBloom(g, points, spec = {}) {
  const pts = cleanPoints(points);
  if (pts.length < 2) return;
  const {
    width = 20, color = INK_FIVE.zhong.hex, alpha = 0.25, spread = 1.7,
  } = spec;
  // Soft diffusion without ctx.filter: a stack of wider, fainter strokes. A real
  // blur filter costs O(canvas area) in Chromium, so it is banned inside the kit.
  const passes = [
    {k: 1, a: 1},
    {k: 1 + 0.35 * spread, a: 0.5},
    {k: 1 + 0.8 * spread, a: 0.26},
    {k: 1 + 1.4 * spread, a: 0.12},
  ];
  for (let i = 0; i < passes.length; i++) {
    g.save();
    g.globalAlpha = clamp(alpha * passes[i].a, 0, 1);
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = width * passes[i].k;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
    g.stroke();
    g.restore();
  }
}

/** Horizontal mist / cloud band: 云气、留白. */
export function mist(g, box, spec = {}) {
  const {
    color = '#F4EEE0', alpha = 0.5, seed = 'mist', bands = 26,
    feather = 0.35, drift = 0,
  } = spec;
  for (let b = 0; b < bands; b++) {
    const t = (b + 0.5) / bands;
    const edge = Math.min(1, Math.min(t, 1 - t) / feather);
    // A drifting band is not a rectangle: shift and taper each stripe.
    const off = (hashUnit(seed, b, 7) - 0.5) * box.w * 0.06;
    const a = alpha * edge * (0.3 + 0.7 * hashUnit(seed, b, 1));
    const y = box.y + t * box.h;
    g.save();
    g.globalAlpha = clamp(a, 0, 1);
    g.fillStyle = color;
    g.fillRect(box.x + off, y - box.h / bands / 2, box.w - Math.abs(off) * 2, (box.h / bands) * 1.08);
    g.restore();
  }
  if (drift > 0) {
    const n = Math.max(3, Math.round(drift * 8));
    for (let i = 0; i < n; i++) {
      const x = box.x + box.w * hashUnit(seed + 'd', i, 1);
      const y = box.y + box.h * (0.15 + 0.7 * hashUnit(seed + 'd', i, 2));
      const r = box.h * (0.25 + 0.35 * hashUnit(seed + 'd', i, 3));
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, withAlpha(color, alpha * 0.55));
      grad.addColorStop(1, withAlpha(color, 0));
      g.save();
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.restore();
    }
  }
}

/** Vertical (or angled) gradient wash across a box: sky, water, mineral fields. */
export function gradientWash(g, box, spec = {}) {
  const {stops = [], angle = Math.PI / 2} = spec;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const half = Math.max(box.w, box.h) / 2;
  const dx = Math.cos(angle) * half;
  const dy = Math.sin(angle) * half;
  const grad = g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  for (const s of stops) grad.addColorStop(clamp(s.at, 0, 1), withAlpha(s.color, s.alpha ?? 1));
  g.save();
  g.fillStyle = grad;
  g.fillRect(box.x, box.y, box.w, box.h);
  g.restore();
}

/**
 * Wash the inside of a shape with a directional gradient + edge pooling; a
 * cheaper cousin of washPoly for small parts (a wing, a hillside, a roof).
 */
export function softFill(g, poly, spec = {}) {
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  const {color = INK_FIVE.zhong.hex, alpha = 0.35, seed = 'soft', tide = 0.3, smooth = true} = spec;
  const box = bboxOf(pts);
  g.save();
  clipPoly(g, pts, smooth);
  const grad = g.createLinearGradient(0, box.y, 0, box.y + box.h);
  grad.addColorStop(0, withAlpha(color, alpha * 0.86));
  grad.addColorStop(0.55, withAlpha(color, alpha));
  grad.addColorStop(1, withAlpha(color, alpha * 0.7));
  g.fillStyle = grad;
  g.fillRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2);
  mottle(g, box, {seed, count: Math.max(3, Math.round(box.w * box.h * 0.0004)), color, alpha: alpha * 0.4, minR: 0.2, maxR: 0.6});
  g.restore();
  if (tide > 0) {
    g.save();
    g.globalAlpha = clamp(alpha * tide, 0, 1);
    g.strokeStyle = color;
    g.lineWidth = 1.1;
    if (smooth) smoothPath(g, pts, true);
    else polyPath(g, pts, true);
    g.stroke();
    g.restore();
  }
}

export {mottle, granulate};
export default washBlob;
