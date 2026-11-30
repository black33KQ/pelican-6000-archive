// F5 ink kit - the brush. Variable-width ink strokes with press/speed 顿挫,
// 干笔飞白 (dry-brush "flying white") and 湿笔水墨晕染 (wet diffusion).
//
// All randomness is hash-based on (seed, index), so a stroke is identical no
// matter how many other strokes were drawn before it or in which order.
//
// Canvas 2D only. Every function saves/restores whatever state it changes.
import {hashUnit, noise1} from './prng.js';
import {INK_FIVE, fade, withAlpha} from './palette.js';
import {
  TAU, clamp, lerp, cleanPoints, catmullRom, resample, normalsOf, offsetPolyline,
  ribbonPath, smoothstep, taperProfile, pressAt,
} from './geometry.js';

const KNOTS = (v) => (Array.isArray(v) ? v : null);

/** Normalise user options into a complete brush setup (pure, frozen). */
export function brushOptions(options = {}) {
  const width = options.width ?? 6;
  const o = {
    width,
    color: options.color ?? INK_FIVE.zhong.hex,
    alpha: options.alpha ?? 1,
    seed: options.seed ?? 'ink',
    smooth: options.smooth !== false,
    spline: options.spline ?? 5,
    step: options.step ?? 2.4,
    closed: options.closed === true,
    taperIn: options.taperIn ?? (options.closed ? 0 : 0.12),
    taperOut: options.taperOut ?? (options.closed ? 0 : 0.3),
    belly: options.belly ?? 0.12,
    minScale: options.minScale ?? 0.16,
    jitter: options.jitter ?? 0.09,
    wobble: options.wobble ?? 0,
    wobbleFreq: options.wobbleFreq ?? 1,
    press: options.press ?? null,
    speed: options.speed ?? 0.35,
    pressK: options.pressK ?? 1,
    dry: clamp(options.dry ?? 0),
    wet: clamp(options.wet ?? 0),
    bleed: options.bleed ?? 0.34,
    core: options.core ?? 0,
    round: options.round !== false,
    paper: options.paper ?? null,
    minWidth: options.minWidth ?? 0.35,
    maxWidth: options.maxWidth ?? 240,
    spray: options.spray ?? 0,
  };
  return o;
}

function widthAt(width, t) {
  if (typeof width === 'function') return width(t);
  if (Array.isArray(width)) return lerp(width[0], width[1], t);
  return width;
}

/** Pressure * speed multiplier. press knots are absolute multipliers. */
function modulation(o, t) {
  const press = KNOTS(o.press) ? pressAt(o.press, t) : typeof o.press === 'number' ? o.press : 1;
  const speed = KNOTS(o.speed) ? pressAt(o.speed, t) : typeof o.speed === 'number' ? o.speed : 0.35;
  const speedMul = 1.22 - 0.55 * clamp(speed);
  return press * speedMul * o.pressK;
}

/**
 * Build the dense centreline + width profile of a stroke without drawing it.
 * Useful for tests and for callers that want to reuse the geometry.
 */
export function strokeGeometry(points, options = {}) {
  const o = brushOptions(options);
  let pts = cleanPoints(points);
  if (pts.length < 2) return null;
  if (o.closed && pts.length > 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    if (Math.hypot(a.x - b.x, a.y - b.y) > 0.01) pts = pts.concat([{x: a.x, y: a.y}]);
  }
  pts = o.smooth ? catmullRom(pts, o.spline, false) : resample(pts, o.step, false);
  if (o.wobble > 0) {
    const nrm = normalsOf(pts);
    pts = pts.map((p, i) => {
      const d = (noise1(o.seed + ':wob', (i / Math.max(1, pts.length - 1)) * 5 * o.wobbleFreq) - 0.5) * 2 * o.wobble;
      return {x: p.x + nrm[i].x * d, y: p.y + nrm[i].y * d};
    });
  }
  const n = pts.length;
  const taper = o.closed ? null : taperProfile(n, {inFrac: o.taperIn, outFrac: o.taperOut, belly: o.belly, min: o.minScale});
  const widths = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = o.closed ? i / n : i / (n - 1);
    const base = widthAt(o.width, t);
    const grain = 1 + (hashUnit(o.seed, i, 1) - 0.5) * 2 * o.jitter;
    const w = base * (taper ? taper[i] : 1) * modulation(o, t) * grain;
    widths[i] = clamp(w, o.minWidth, o.maxWidth);
  }
  if (o.closed) {
    widths[0] = (widths[0] + widths[n - 1]) * 0.5;
    widths[n - 1] = widths[0];
  }
  return {points: pts, widths, options: o};
}

// ---------------------------------------------------------------------------
// passes
// ---------------------------------------------------------------------------

function fillRibbon(g, pts, widths, o, color, alpha, extra = 0) {
  if (alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp(alpha, 0, 1);
  g.fillStyle = color;
  ribbonPath(g, pts, widths.map((w) => Math.max(0.12, w * 0.5 + extra)), {closed: o.closed});
  g.fill();
  g.restore();
}

function roundCaps(g, pts, widths, o, color, alpha) {
  if (!o.round || o.closed) return;
  const ends = [
    {p: pts[0], r: widths[0] * 0.5},
    {p: pts[pts.length - 1], r: widths[widths.length - 1] * 0.5},
  ];
  g.save();
  g.globalAlpha *= clamp(alpha, 0, 1);
  g.fillStyle = color;
  for (const e of ends) {
    if (e.r < 0.2) continue;
    g.beginPath();
    g.arc(e.p.x, e.p.y, e.r, 0, TAU);
    g.fill();
  }
  g.restore();
}

/**
 * Wet diffusion halo: a wider ribbon behind the body plus a water rim.
 *
 * This used ctx.filter = 'blur(..)' until the F5 perf pass measured it: Chromium
 * runs the filter over the whole clipped surface, so a 1920x1080 frame cost ~14 ms
 * PER wet stroke (a 写意 rider went from 650 ms to 20 ms after replacing it).
 * Four stacked ribbons fake the same falloff for a fraction of a pixel of work.
 */
function paintWet(g, pts, widths, o) {
  const haloAlpha = o.alpha * (0.08 + 0.3 * o.wet);
  if (haloAlpha > 0.002) {
    const passes = [
      {k: 1.06, a: 0.5},
      {k: 1.16, a: 0.27},
      {k: 1.32, a: 0.14},
      {k: 1.56, a: 0.06},
    ];
    for (let i = 0; i < passes.length; i++) {
      const pass = passes[i];
      g.save();
      g.globalAlpha *= clamp(haloAlpha * pass.a, 0, 1);
      g.fillStyle = o.color;
      ribbonPath(g, pts, widths.map((w) => Math.max(0.2, w * 0.5 * (1.05 + 0.65 * o.wet) * pass.k)), {closed: o.closed});
      g.fill();
      g.restore();
    }
  }
  // Water rim: the classic darker tide line at the edge of a wet wash.
  g.save();
  g.globalAlpha *= clamp(o.alpha * 0.16 * o.wet, 0, 1);
  g.strokeStyle = o.color;
  g.lineWidth = 0.85;
  ribbonPath(g, pts, widths.map((w) => Math.max(0.2, w * 0.5 * (1.25 + 0.8 * o.wet))), {closed: o.closed});
  g.stroke();
  g.restore();
}

/**
 * Dry-brush pass: the stroke is re-painted as several bristle bands with real
 * gaps between them, so the paper grain shows through untouched (a paper-colour
 * fake would flatten the substrate). Outer bands start/end earlier, which is what
 * makes 飞白 read as 枯笔 instead of a striped sticker.
 */
function paintDry(g, pts, widths, o) {
  const dry = o.dry;
  const n = pts.length;
  const bands = Math.max(2, 2 + Math.round(dry * 5));
  const gapFrac = 0.1 + 0.26 * dry;
  const bandFrac = (1 - gapFrac) / bands;
  for (let b = 0; b < bands; b++) {
    const u = (b + 0.5) / bands - 0.5; // -0.5..0.5 across the width
    const lateral = u * (1 - gapFrac * 0.4);
    const seed = o.seed + ':b' + b;
    // Each band covers a sub-interval: outer bands break sooner.
    const edge = Math.abs(u) * 0.9;
    const t0 = clamp(edge * (0.1 + 0.4 * hashUnit(seed, 1, 1)) * (0.4 + dry), 0, 0.42);
    const t1 = clamp(1 - edge * (0.12 + 0.5 * hashUnit(seed, 2, 1)) * (0.4 + dry), 0.55, 1);
    const i0 = Math.round(t0 * (n - 1));
    const i1 = Math.round(t1 * (n - 1));
    if (i1 - i0 < 2) continue;
    const sub = pts.slice(i0, i1 + 1);
    const subW = widths.slice(i0, i1 + 1);
    const alpha = o.alpha * (0.62 + 0.38 * hashUnit(seed, 3, 1)) * (0.55 + 0.45 * (1 - dry * 0.5));
    const bandW = subW.map((w, i) => {
      const t = sub.length > 1 ? i / (sub.length - 1) : 0;
      const ragged = 1 + (noise1(seed + 'r', t * 7) - 0.5) * (0.35 + dry * 0.9);
      return Math.max(0.18, w * bandFrac * ragged);
    });
    const shifted = sub.map((p, i) => {
      const k = lateral * subW[i];
      const nrm = normalsAt(sub, i);
      return {x: p.x + nrm.x * k, y: p.y + nrm.y * k};
    });
    fillRibbon(g, shifted, bandW, o, b % 3 === 2 && dry > 0.55 ? o.color : o.color, alpha);
    // A hair-thin darker filament down the middle of some bands sells 枯笔.
    if (dry > 0.45 && hashUnit(seed, 4, 1) > 0.55) {
      g.save();
      g.globalAlpha *= clamp(alpha * 0.5, 0, 1);
      g.strokeStyle = o.color;
      g.lineWidth = Math.max(0.35, bandW[Math.floor(bandW.length / 2)] * 0.22);
      g.beginPath();
      g.moveTo(shifted[0].x, shifted[0].y);
      for (let i = 1; i < shifted.length; i++) g.lineTo(shifted[i].x, shifted[i].y);
      g.stroke();
      g.restore();
    }
  }
}

function normalsAt(pts, i) {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {x: -dy / len, y: dx / len};
}

/**
 * Draw an ink stroke.
 * @param {CanvasRenderingContext2D} g
 * @param {Array<{x:number,y:number}>} points
 * @param {object} options see brushOptions()
 * @returns {{points: Array, widths: Array}|null}
 */
export function stroke(g, points, options = {}) {
  const geo = strokeGeometry(points, options);
  if (!geo) return null;
  const {points: pts, widths, options: o} = geo;
  if (o.wet > 0) paintWet(g, pts, widths, o);
  if (o.dry > 0.02) {
    paintDry(g, pts, widths, o);
  } else {
    fillRibbon(g, pts, widths, o, o.color, o.alpha);
    roundCaps(g, pts, widths, o, o.color, o.alpha);
  }
  if (o.core > 0) {
    g.save();
    g.globalAlpha *= clamp(o.alpha * o.core, 0, 1);
    g.strokeStyle = o.color;
    g.lineWidth = Math.max(0.3, Math.min(2.2, o.core * 6));
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
    g.restore();
  }
  if (o.spray > 0) splatter(g, {points: pts, count: Math.round(o.spray * 14), seed: o.seed + ':sp', color: o.color, alpha: o.alpha * 0.55});
  return geo;
}

/** Closed contour: variable-width outline that follows an irregular shape. */
export function contour(g, points, options = {}) {
  return stroke(g, points, {closed: true, taperIn: 0, taperOut: 0, ...options});
}

/** Hand-drawn circle / wheel with deterministic radius noise. */
export function circle(g, cx, cy, r, options = {}) {
  const o = options;
  const steps = o.steps ?? Math.max(26, Math.round(r * 0.7));
  const seed = o.seed ?? 'circle';
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const rr = r * (1 + (hashUnit(seed, i, 1) - 0.5) * (o.rough ?? 0.02));
    pts.push({x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr});
  }
  pts.push({x: pts[0].x, y: pts[0].y});
  return stroke(g, pts, {...o, closed: false, taperIn: 0, taperOut: 0, smooth: true});
}

/** Arc stroke (open). */
export function arc(g, cx, cy, r, a0, a1, options = {}) {
  const steps = options.steps ?? Math.max(10, Math.round((Math.abs(a1 - a0) / TAU) * r * 0.9));
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return stroke(g, pts, options);
}

/** A single 点 (dot): heavy at one side, feathered on the other. */
export function dot(g, x, y, r, options = {}) {
  const o = options;
  const color = o.color ?? INK_FIVE.nong.hex;
  const alpha = o.alpha ?? 1;
  const seed = o.seed ?? 'dot';
  const squash = o.squash ?? 0.78;
  const rot = o.rot ?? 0;
  const ring = o.ring ?? 0.55;
  g.save();
  g.globalAlpha *= clamp(alpha, 0, 1);
  g.fillStyle = color;
  g.beginPath();
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const k = 1 + (hashUnit(seed, i, 2) - 0.5) * (o.rough ?? 0.18);
    const px = Math.cos(a) * r * k;
    const py = Math.sin(a) * r * k * squash;
    const cx = x + px * Math.cos(rot) - py * Math.sin(rot);
    const cy = y + px * Math.sin(rot) + py * Math.cos(rot);
    if (i === 0) g.moveTo(cx, cy);
    else g.lineTo(cx, cy);
  }
  g.closePath();
  g.fill();
  if (o.wet > 0) {
    g.globalAlpha *= 0.18 * o.wet;
    g.beginPath();
    g.arc(x, y, r * (1.5 + o.wet * 0.9), 0, TAU);
    g.fill();
  }
  if (ring > 0 && o.core !== false) {
    g.globalAlpha *= 0.5;
    g.beginPath();
    g.arc(x - r * 0.18, y - r * 0.22, r * ring * 0.55, 0, TAU);
    g.fill();
  }
  g.restore();
  return {x, y, r};
}

/** 点苔 / moss dots along a ridge. */
export function mossDots(g, points, options = {}) {
  const o = options;
  const count = o.count ?? 12;
  const seed = o.seed ?? 'moss';
  const r = o.r ?? 2.4;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const idx = Math.min(points.length - 1, Math.round(t * (points.length - 1)));
    const p = points[idx];
    const dx = (hashUnit(seed, i, 1) - 0.5) * (o.spread ?? 14);
    const dy = (hashUnit(seed, i, 2) - 0.5) * (o.spread ?? 14) * 0.5;
    dot(g, p.x + dx, p.y + dy, r * (0.6 + 0.9 * hashUnit(seed, i, 3)), {
      color: o.color,
      alpha: (o.alpha ?? 0.8) * (0.6 + 0.4 * hashUnit(seed, i, 4)),
      seed: seed + i,
      wet: o.wet ?? 0.3,
      squash: 0.7,
    });
  }
}

/** Deterministic ink spatter around a stroke / point. */
export function splatter(g, {points = [], x = 0, y = 0, r = 60, count = 10, seed = 'sp', color = INK_FIVE.nong.hex, alpha = 0.5} = {}) {
  const base = points.length ? points[Math.floor(hashUnit(seed, 0, 9) * points.length)] : {x, y};
  for (let i = 0; i < count; i++) {
    const a = hashUnit(seed, i, 1) * TAU;
    const d = r * (0.15 + 0.85 * hashUnit(seed, i, 2) ** 1.6);
    const rr = 0.5 + 2.2 * hashUnit(seed, i, 3) ** 2;
    dot(g, base.x + Math.cos(a) * d, base.y + Math.sin(a) * d * 0.6, rr, {
      color,
      alpha: alpha * (0.35 + 0.65 * hashUnit(seed, i, 4)),
      seed: seed + i,
      squash: 0.9,
      ring: 0,
    });
  }
}

/** Parallel hatching clipped to a polygon (feathers, water, stone texture). */
export function hatch(g, poly, options = {}) {
  const o = options;
  const pts = cleanPoints(poly);
  if (pts.length < 3) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const angle = o.angle ?? 1.0;
  const gap = o.gap ?? 6;
  const count = Math.max(1, Math.round((maxX - minX + maxY - minY) / (2 * gap)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const span = Math.hypot(maxX - minX, maxY - minY) * 0.75;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  if (o.clip !== false) {
    g.save();
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    g.clip();
  }
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) / count - 0.5) * 2 * span;
    const seed = (o.seed ?? 'hatch') + i;
    const jitter = (hashUnit(seed, 1, 1) - 0.5) * gap * 0.5;
    const bx = cx + nx * (u + jitter);
    const by = cy + ny * (u + jitter);
    const half = span * (0.55 + 0.45 * hashUnit(seed, 2, 1));
    stroke(g, [
      {x: bx - dx * half, y: by - dy * half},
      {x: bx + dx * half, y: by + dy * half},
    ], {
      width: (o.width ?? 1.6) * (0.6 + 0.7 * hashUnit(seed, 3, 1)),
      color: o.color ?? INK_FIVE.zhong.hex,
      alpha: (o.alpha ?? 0.4) * (0.5 + 0.5 * hashUnit(seed, 4, 1)),
      seed,
      taperIn: o.taperIn ?? 0.2,
      taperOut: o.taperOut ?? 0.35,
      dry: o.dry ?? 0,
      wet: o.wet ?? 0,
      wobble: o.wobble ?? 0.3,
      jitter: 0.2,
    });
  }
  if (o.clip !== false) g.restore();
}

/** Water / wave lines: 界画 water pattern. */
export function waveLines(g, box, options = {}) {
  const o = options;
  const rows = o.rows ?? 6;
  const seed = o.seed ?? 'wave';
  for (let r = 0; r < rows; r++) {
    const y = box.y + ((r + 0.5) / rows) * box.h;
    const pts = [];
    const amp = (o.amp ?? 3) * (0.6 + 0.6 * hashUnit(seed, r, 1));
    const waves = 3 + Math.round(hashUnit(seed, r, 2) * 4);
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      pts.push({
        x: box.x + t * box.w,
        y: y + Math.sin(t * TAU * waves + hashUnit(seed, r, 3) * TAU) * amp,
      });
    }
    stroke(g, pts, {
      width: (o.width ?? 1.5) * (0.7 + 0.6 * hashUnit(seed, r, 4)),
      color: o.color,
      alpha: (o.alpha ?? 0.5) * (0.5 + 0.5 * hashUnit(seed, r, 5)),
      seed: seed + r,
      taperIn: 0.06,
      taperOut: 0.2,
      wobble: 0.2,
      jitter: 0.15,
    });
  }
}

/** Multi-stroke brush-writing glyph helper used by seals and 题签 marks. */
export function strokeSet(g, paths, options = {}) {
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i];
    stroke(g, p.pts, {...options, width: p.w ?? options.width, seed: (options.seed ?? 'set') + i});
  }
}

export default stroke;
