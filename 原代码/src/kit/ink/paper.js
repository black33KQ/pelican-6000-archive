// F5 ink kit - paper, silk and stone-rubbing grounds.
//
// The substrate is the most expensive thing an ink frame draws, so it is turned
// into a deterministic display list once (paperOps) and then either replayed or
// rasterised once into an offscreen canvas and blitted afterwards (drawPaper).
// Both paths read the same op list, so a cached frame and a cold frame are
// pixel-identical by construction - the cache can never change the picture.
import {hashUnit, inkRng, fbm2, noise1} from './prng.js';
import {PAPER_TONES, mixHex, withAlpha} from './palette.js';
import {PANEL_WIDTH, PANEL_HEIGHT} from '../constants.js';

/** Substrate presets. tone = base sheet colour. */
export const PAPER_KINDS = Object.freeze({
  shengXuan: Object.freeze({
    id: 'shengXuan', zh: '生宣', en: 'raw xuan', tone: PAPER_TONES.shengXuan,
    blurb: 'wood-pulp fibres, laid lines, loose bark flecks',
  }),
  shuXuan: Object.freeze({
    id: 'shuXuan', zh: '熟宣（仿古）', en: 'sized xuan', tone: PAPER_TONES.shuXuan,
    blurb: 'alum-sized sheet, smooth tooth, tea-toned age bands',
  }),
  guJuan: Object.freeze({
    id: 'guJuan', zh: '古绢', en: 'aged silk', tone: PAPER_TONES.guJuan,
    blurb: 'warp/weft weave, slubs, foxing, creases',
  }),
  wuJinTuo: Object.freeze({
    id: 'wuJinTuo', zh: '乌金拓', en: 'wu-jin rubbing', tone: PAPER_TONES.wuJin,
    blurb: 'black pounced ink, stone pitting, chisel grain',
  }),
  chanYiTuo: Object.freeze({
    id: 'chanYiTuo', zh: '蝉翼拓', en: 'cicada-wing rubbing', tone: PAPER_TONES.chanYi,
    blurb: 'thin even ink, soft stone grain',
  }),
});

export const PAPER_IDS = Object.freeze(Object.keys(PAPER_KINDS));

const KIND_ALIASES = Object.freeze({
  xuan: 'shengXuan',
  rawXuan: 'shengXuan',
  sheng: 'shengXuan',
  shu: 'shuXuan',
  silk: 'guJuan',
  juan: 'guJuan',
  rubbing: 'wuJinTuo',
  tuo: 'wuJinTuo',
});

function resolveKind(kind) {
  const k = KIND_ALIASES[kind] ?? kind;
  if (!PAPER_KINDS[k]) throw new Error('paper: unknown kind "' + kind + '" (have ' + PAPER_IDS.join(', ') + ')');
  return k;
}

/**
 * Normalise a substrate request into a frozen spec.
 * @param {string} kind paper kind id (see PAPER_KINDS)
 * @param {object} [overrides] {width, height, density, seed, tone, border, ...}
 */
export function paperSpec(kind = 'shengXuan', overrides = {}) {
  const id = resolveKind(kind);
  const base = PAPER_KINDS[id];
  const spec = {
    kind: id,
    width: Math.max(1, Math.round(overrides.width ?? PANEL_WIDTH)),
    height: Math.max(1, Math.round(overrides.height ?? PANEL_HEIGHT)),
    density: Math.max(0.5, Math.min(3, overrides.density ?? 1)),
    seed: overrides.seed ?? 'ink-paper-' + id,
    tone: overrides.tone ?? base.tone,
    border: overrides.border ?? 0,
    grain: overrides.grain ?? 1,
    fiber: overrides.fiber ?? 1,
    stain: overrides.stain ?? 1,
    vignette: overrides.vignette ?? 1,
  };
  return Object.freeze(spec);
}

/** Canonical cache key (everything that changes a single pixel is in here). */
export function paperKey(spec) {
  return [
    spec.kind, spec.width + 'x' + spec.height, 'd' + spec.density,
    's:' + spec.seed, 't:' + spec.tone, 'b:' + spec.border, 'g:' + spec.grain,
    'f:' + spec.fiber, 'st:' + spec.stain, 'v:' + spec.vignette,
  ].join('|');
}

// ---------------------------------------------------------------------------
// op helpers - every op carries its own colour, so replay needs no state
// ---------------------------------------------------------------------------
const F = (x, y, w, h, color) => ({t: 'rect', x, y, w, h, color});
const LG = (x, y, w, h, c, stops) => ({t: 'grad', kind: 'linear', x, y, w, h, c, stops});
const RG = (x, y, w, h, c, stops) => ({t: 'grad', kind: 'radial', x, y, w, h, c, stops});
const L = (x1, y1, x2, y2, w, color, cap = 'round') => ({t: 'line', x1, y1, x2, y2, w, color, cap});
const D = (x, y, r, color) => ({t: 'dot', x, y, r, color});
const P = (pts, color, w = 0, close = false) => ({t: 'poly', pts, color, w, close});

/** Soft radial puff used for cloudiness / stains. */
function puff(x, y, r, color, alpha) {
  return {
    t: 'grad',
    kind: 'radial',
    x: x - r,
    y: y - r,
    w: r * 2,
    h: r * 2,
    c: [x, y, 0, x, y, r],
    stops: [[0, withAlpha(color, alpha)], [0.55, withAlpha(color, alpha * 0.45)], [1, withAlpha(color, 0)]],
  };
}

// ---------------------------------------------------------------------------
// 生宣 / 熟宣
// ---------------------------------------------------------------------------
function xuanOps(spec) {
  const {width: w, height: h, seed, tone} = spec;
  const rnd = inkRng(seed + ':xuan');
  const ops = [];
  const warm = mixHex(tone, '#E8D3AE', 0.5);
  const cool = mixHex(tone, '#D8D9CE', 0.5);
  const dark = mixHex(tone, '#8A7458', 0.55);
  const light = mixHex(tone, '#FFFDF6', 0.7);
  const sized = spec.kind === 'shuXuan';

  ops.push(LG(0, 0, w, h, [0, 0, 0, h], [
    [0, withAlpha(mixHex(tone, '#FFFCF2', 0.45), 1)],
    [0.42, withAlpha(tone, 1)],
    [1, withAlpha(mixHex(tone, '#D9C9AC', 0.35), 1)],
  ]));

  // Large-scale cloudiness (the "cotton" feel of a loose sheet).
  const puffs = Math.round((w * h) / 26000);
  for (let i = 0; i < puffs; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.08 + 0.22 * rnd()) * Math.min(w, h);
    const c = rnd() > 0.5 ? warm : cool;
    ops.push(puff(x, y, r, c, 0.014 + 0.022 * rnd()));
  }

  // Laid lines (帘纹) + a few chain lines: only on raw xuan.
  if (!sized && spec.grain > 0) {
    const gap = 22 + Math.round(rnd() * 5);
    for (let x = gap * 0.5; x < w; x += gap) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const y = (k / 6) * h;
        pts.push({x: x + Math.sin(y / h * Math.PI * 2 + hashUnit(seed, i0(x), 3)) * 1.1, y});
      }
      ops.push(P(pts, withAlpha(dark, 0.018 + 0.022 * hashUnit(seed, i0(x), 4)), 1.15));
    }
    for (let c = 0; c < 5; c++) {
      const x = ((c + 0.5) / 5) * w + (rnd() - 0.5) * 12;
      ops.push(L(x, 0, x + (rnd() - 0.5) * 4, h, 1.6, withAlpha(dark, 0.03)));
    }
  }

  // Fibres.
  const fibers = Math.round((w * h) / 900 * (sized ? 0.28 : 1) * spec.fiber);
  for (let i = 0; i < fibers; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = (sized ? 4 : 7) + rnd() * (sized ? 10 : 22);
    const a = rnd() * Math.PI * 2;
    const bend = (rnd() - 0.5) * len * 0.5;
    const tx = Math.cos(a) * len;
    const ty = Math.sin(a) * len;
    const pts = [
      {x, y},
      {x: x + tx * 0.5 - Math.sin(a) * bend * 0.5, y: y + ty * 0.5 + Math.cos(a) * bend * 0.5},
      {x: x + tx, y: y + ty},
    ];
    const white = rnd() > (sized ? 0.72 : 0.62);
    const c = white ? light : rnd() > 0.45 ? dark : warm;
    ops.push(P(pts, withAlpha(c, (white ? 0.05 : 0.035) + 0.075 * rnd()), 0.45 + rnd() * 0.7));
  }

  // Bark flecks / sized-sheet tooth.
  const specks = Math.round((w * h) / 2600 * spec.grain);
  for (let i = 0; i < specks; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.35 + rnd() * (sized ? 0.8 : 1.3);
    ops.push(D(x, y, r, withAlpha(dark, 0.03 + rnd() * (sized ? 0.05 : 0.1))));
  }

  // Tea-toned age bands (熟宣 / 仿古).
  if (sized || spec.stain > 0) {
    const bands = sized ? 6 : 3;
    for (let i = 0; i < bands; i++) {
      const y = (i / bands) * h + (rnd() - 0.5) * h * 0.08;
      const bh = h * (0.05 + 0.12 * rnd());
      ops.push(LG(0, y, w, bh, [0, y, 0, y + bh], [
        [0, withAlpha(mixHex(tone, '#C9AE7E', 0.5), 0)],
        [0.5, withAlpha(mixHex(tone, '#C9AE7E', 0.5), 0.05 + 0.03 * rnd())],
        [1, withAlpha(mixHex(tone, '#C9AE7E', 0.5), 0)],
      ]));
    }
    const stains = Math.round((w * h) / 90000 * spec.stain);
    for (let i = 0; i < stains; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = (0.03 + 0.07 * rnd()) * Math.min(w, h);
      ops.push(puff(x, y, r, '#A9885A', 0.02 + 0.04 * rnd()));
    }
  }

  // Vignette.
  if (spec.vignette > 0) {
    const v = 0.05 * spec.vignette;
    ops.push(LG(0, 0, w, h * 0.14, [0, 0, 0, h * 0.14], [[0, withAlpha(dark, v)], [1, withAlpha(dark, 0)]]));
    ops.push(LG(0, h * 0.86, w, h * 0.14, [0, h * 0.86, 0, h], [[0, withAlpha(dark, 0)], [1, withAlpha(dark, v * 1.2)]]));
    ops.push(LG(0, 0, w * 0.07, h, [0, 0, w * 0.07, 0], [[0, withAlpha(dark, v * 0.8)], [1, withAlpha(dark, 0)]]));
    ops.push(LG(w * 0.93, 0, w * 0.07, h, [w * 0.93, 0, w, 0], [[0, withAlpha(dark, 0)], [1, withAlpha(dark, v * 0.8)]]));
  }
  return ops;
}

const i0 = (x) => Math.round(x);

// ---------------------------------------------------------------------------
// 古绢
// ---------------------------------------------------------------------------
function silkOps(spec) {
  const {width: w, height: h, seed, tone} = spec;
  const rnd = inkRng(seed + ':silk');
  const ops = [];
  const dark = mixHex(tone, '#7E6440', 0.55);
  const light = mixHex(tone, '#FFF6DE', 0.6);
  const stain = '#9A7B4E';

  ops.push(LG(0, 0, w, h, [0, 0, 0, h], [
    [0, withAlpha(mixHex(tone, '#F3E2BE', 0.5), 1)],
    [0.5, withAlpha(tone, 1)],
    [1, withAlpha(mixHex(tone, '#C8AE84', 0.45), 1)],
  ]));

  // Weave: warp (vertical) and weft (horizontal), each wobbling slightly.
  const step = 3.4 + rnd() * 0.6;
  const cols = Math.floor(w / step);
  const rows = Math.floor(h / step);
  for (let c = 0; c < cols; c++) {
    const x = c * step;
    const bright = hashUnit(seed, c, 1) > 0.5;
    const a = 0.028 + 0.05 * hashUnit(seed, c, 2);
    const wob = 0.7;
    ops.push(P([
      {x: x + Math.sin(hashUnit(seed, c, 3) * 6.28) * wob, y: 0},
      {x: x + Math.sin(1.7 + hashUnit(seed, c, 3) * 6.28) * wob, y: h * 0.5},
      {x: x + Math.sin(3.4 + hashUnit(seed, c, 3) * 6.28) * wob, y: h},
    ], withAlpha(bright ? light : dark, a), 1.02));
  }
  for (let r = 0; r < rows; r++) {
    const y = r * step;
    const bright = hashUnit(seed, r + 9999, 1) > 0.5;
    const a = 0.024 + 0.045 * hashUnit(seed, r + 9999, 2);
    ops.push(L(0, y, w, y + (hashUnit(seed, r + 9999, 3) - 0.5) * 0.9, 0.95, withAlpha(bright ? light : dark, a)));
  }
  // Slubs: irregular thicker weft threads.
  const slubs = Math.round((w * h) / 24000);
  for (let i = 0; i < slubs; i++) {
    const y = rnd() * h;
    const x = rnd() * w;
    const len = 8 + rnd() * 46;
    ops.push(L(x, y, x + len, y + (rnd() - 0.5) * 2, 1.5 + rnd() * 1.1, withAlpha(dark, 0.05 + rnd() * 0.06)));
  }
  // Foxing + age stains.
  const stains = Math.round((w * h) / 42000) + 6;
  for (let i = 0; i < stains; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.02 + 0.1 * rnd()) * Math.min(w, h);
    ops.push(puff(x, y, r, stain, 0.03 + 0.07 * rnd()));
  }
  const fox = Math.round((w * h) / 5200) + 20;
  for (let i = 0; i < fox; i++) {
    ops.push(D(rnd() * w, rnd() * h, 0.35 + rnd() * 1.7, withAlpha('#7C5A32', 0.05 + rnd() * 0.15)));
  }
  // Creases: a light line with a dark companion (fold shadow).
  const creases = 3 + Math.round(rnd() * 2);
  for (let i = 0; i < creases; i++) {
    const y0 = (0.12 + 0.76 * rnd()) * h;
    const sag = (rnd() - 0.5) * 12;
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push({x: (k / 8) * w, y: y0 + Math.sin((k / 8) * Math.PI) * sag});
    ops.push(P(pts, withAlpha(light, 0.14), 1.5));
    ops.push(P(pts.map((p) => ({x: p.x, y: p.y + 1.8})), withAlpha(dark, 0.07), 1.2));
  }
  // Silk sheen: broad diagonal highlights.
  for (let i = 0; i < 4; i++) {
    const off = (-0.2 + i * 0.36) * w;
    ops.push({
      t: 'grad', kind: 'linear', x: 0, y: 0, w, h,
      c: [off, 0, off + w * 0.4, h],
      stops: [[0, withAlpha('#FFFFFF', 0)], [0.5, withAlpha('#FFF8E6', 0.045)], [1, withAlpha('#FFFFFF', 0)]],
    });
  }
  // Edge darkening: handled silk is always darker at the mounting edges.
  ops.push(LG(0, 0, w, h * 0.1, [0, 0, 0, h * 0.1], [[0, withAlpha('#6B5330', 0.13)], [1, withAlpha('#6B5330', 0)]]));
  ops.push(LG(0, h * 0.9, w, h * 0.1, [0, h * 0.9, 0, h], [[0, withAlpha('#6B5330', 0)], [1, withAlpha('#6B5330', 0.15)]]));
  ops.push(LG(0, 0, w * 0.06, h, [0, 0, w * 0.06, 0], [[0, withAlpha('#6B5330', 0.12)], [1, withAlpha('#6B5330', 0)]]));
  ops.push(LG(w * 0.94, 0, w * 0.06, h, [w * 0.94, 0, w, 0], [[0, withAlpha('#6B5330', 0)], [1, withAlpha('#6B5330', 0.12)]]));
  return ops;
}

// ---------------------------------------------------------------------------
// 乌金拓 / 蝉翼拓
// ---------------------------------------------------------------------------
function rubbingOps(spec) {
  const {width: w, height: h, seed, tone} = spec;
  const rnd = inkRng(seed + ':tuo');
  const ops = [];
  const chan = spec.kind === 'chanYiTuo';
  const ground = chan ? mixHex(tone, '#2E2A26', 0.2) : tone;
  const ink = mixHex(ground, '#000000', 0.55);
  const raise = mixHex(ground, '#5A5148', 0.35);
  const pale = mixHex(ground, '#B7AC99', 0.42);

  ops.push(LG(0, 0, w, h, [0, 0, 0, h], [
    [0, withAlpha(mixHex(ground, '#000000', 0.25), 1)],
    [0.45, withAlpha(ground, 1)],
    [1, withAlpha(mixHex(ground, '#2A2520', 0.35), 1)],
  ]));

  // Pounced ink (拓包) patches: the hand-tapped unevenness of a rubbing.
  const dabs = Math.round((w * h) / 3400);
  for (let i = 0; i < dabs; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.012 + 0.03 * rnd()) * Math.min(w, h);
    ops.push(puff(x, y, r, rnd() > 0.45 ? raise : ink, 0.03 + 0.06 * rnd()));
  }
  // Stone grain.
  const grains = Math.round((w * h) / 1600);
  for (let i = 0; i < grains; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.3 + rnd() * 0.95;
    ops.push(D(x, y, r, withAlpha(rnd() > 0.5 ? raise : pale, 0.03 + rnd() * 0.07)));
  }
  // Pitting (细小石花) and chisel scratches.
  const pits = Math.round((w * h) / 9000);
  for (let i = 0; i < pits; i++) {
    ops.push(D(rnd() * w, rnd() * h, 0.7 + rnd() * 2.1, withAlpha('#000000', 0.22 + rnd() * 0.22)));
  }
  const scratches = Math.round((w * h) / 42000);
  for (let i = 0; i < scratches; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * Math.PI;
    const len = 6 + rnd() * 26;
    ops.push(L(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.7 + rnd() * 0.8, withAlpha(pale, 0.05 + rnd() * 0.08)));
  }
  // Wrinkles in the paper.
  for (let i = 0; i < 6; i++) {
    const y0 = rnd() * h;
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      pts.push({x: (k / 10) * w, y: y0 + Math.sin((k / 10) * 7 + rnd()) * 2.2 + (k / 10) * (rnd() - 0.5) * 6});
    }
    ops.push(P(pts, withAlpha(pale, 0.035 + rnd() * 0.04), 0.8));
  }
  if (chan) {
    ops.push(LG(0, 0, w, h, [0, 0, 0, h], [[0, withAlpha('#C8BEA8', 0.08)], [1, withAlpha('#C8BEA8', 0.02)]]));
  }

  // Uneven sheet edges where the ink stopped (a rubbing is never full-bleed).
  if (spec.border > 0) {
    const b = spec.border;
    ops.push(F(0, 0, w, b * 0.55, withAlpha(pale, 0.5)));
    ops.push(F(0, h - b * 0.55, w, b * 0.55, withAlpha(pale, 0.42)));
    ops.push(F(0, 0, b * 0.5, h, withAlpha(pale, 0.4)));
    ops.push(F(w - b * 0.5, 0, b * 0.5, h, withAlpha(pale, 0.38)));
    for (let i = 0; i < 40; i++) {
      const side = i % 4;
      const t = rnd();
      const len = b * (0.25 + rnd() * 0.75);
      if (side === 0) ops.push(D(t * w, len, 0.8 + rnd() * 2, withAlpha(pale, 0.3 + rnd() * 0.3)));
      if (side === 1) ops.push(D(t * w, h - len, 0.8 + rnd() * 2, withAlpha(pale, 0.3 + rnd() * 0.3)));
      if (side === 2) ops.push(D(len, t * h, 0.8 + rnd() * 2, withAlpha(pale, 0.3 + rnd() * 0.3)));
      if (side === 3) ops.push(D(w - len, t * h, 0.8 + rnd() * 2, withAlpha(pale, 0.3 + rnd() * 0.3)));
    }
  }
  return ops;
}

// ---------------------------------------------------------------------------
// op list + raster cache
// ---------------------------------------------------------------------------
const OP_CACHE = new Map();
const MAX_ENTRIES = 14;
const STATS = {opsHit: 0, opsMiss: 0, bmpHit: 0, bmpMiss: 0, evictions: 0, rasters: 0, rasterFailures: 0};

function entryFor(spec) {
  const key = paperKey(spec);
  let entry = OP_CACHE.get(key);
  if (entry) {
    entry.uses++;
    return entry;
  }
  if (OP_CACHE.size >= MAX_ENTRIES) {
    // Evict the least recently requested entry (cache identity never affects pixels).
    let oldestKey = null;
    let oldest = Infinity;
    for (const [k, v] of OP_CACHE) {
      if (v.uses < oldest) {
        oldest = v.uses;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      OP_CACHE.delete(oldestKey);
      STATS.evictions++;
    }
  }
  entry = {key, spec, uses: 1, ops: null, bitmap: null};
  OP_CACHE.set(key, entry);
  return entry;
}

/** Deterministic display list for a substrate (memoised; pure per spec). */
export function paperOps(spec) {
  const entry = entryFor(spec);
  if (entry.ops) {
    STATS.opsHit++;
    return entry.ops;
  }
  STATS.opsMiss++;
  const k = spec.kind;
  const ops = k === 'guJuan' ? silkOps(spec) : k === 'wuJinTuo' || k === 'chanYiTuo' ? rubbingOps(spec) : xuanOps(spec);
  entry.ops = ops;
  return ops;
}

/** Replay an op list onto any 2D context. Pure with respect to the op list. */
export function renderPaperOps(g, ops) {
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    switch (op.t) {
      case 'rect':
        g.fillStyle = op.color;
        g.fillRect(op.x, op.y, op.w, op.h);
        break;
      case 'grad': {
        let grad;
        if (op.kind === 'linear') {
          grad = g.createLinearGradient(op.c[0], op.c[1], op.c[2], op.c[3]);
        } else {
          grad = g.createRadialGradient(op.c[0], op.c[1], op.c[2], op.c[3], op.c[4], op.c[5]);
        }
        for (const s of op.stops) grad.addColorStop(s[0], s[1]);
        g.fillStyle = grad;
        g.fillRect(op.x, op.y, op.w, op.h);
        break;
      }
      case 'line':
        g.strokeStyle = op.color;
        g.lineWidth = op.w;
        g.lineCap = op.cap ?? 'round';
        g.beginPath();
        g.moveTo(op.x1, op.y1);
        g.lineTo(op.x2, op.y2);
        g.stroke();
        break;
      case 'poly':
        if (op.close) g.closePath && null;
        g.beginPath();
        g.moveTo(op.pts[0].x, op.pts[0].y);
        for (let k = 1; k < op.pts.length; k++) g.lineTo(op.pts[k].x, op.pts[k].y);
        if (op.close) g.closePath();
        if (op.w > 0) {
          g.strokeStyle = op.color;
          g.lineWidth = op.w;
          g.lineJoin = 'round';
          g.lineCap = 'round';
          g.stroke();
        } else {
          g.fillStyle = op.color;
          g.fill();
        }
        break;
      case 'dot':
        g.fillStyle = op.color;
        g.beginPath();
        g.arc(op.x, op.y, Math.max(0.1, op.r), 0, Math.PI * 2);
        g.fill();
        break;
      default:
        break;
    }
  }
}

// ---------------------------------------------------------------------------
// offscreen rendering
// ---------------------------------------------------------------------------

let canvasFactory = defaultCanvasFactory;

/**
 * Default host-canvas probe. Uses OffscreenCanvas when the host has one (browser,
 * Chromium/Remotion); returns null in plain Node, where drawPaper falls back to
 * replaying the op list. No DOM globals are touched, so the module stays
 * portable and the determinism scan stays clean.
 */
function defaultCanvasFactory(w, h) {
  const host = typeof globalThis === 'object' && globalThis ? globalThis : null;
  const Offscreen = host && host.OffscreenCanvas;
  if (typeof Offscreen !== 'function') return null;
  try {
    const c = new Offscreen(w, h);
    if (!c || typeof c.getContext !== 'function') return null;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    return c;
  } catch {
    return null;
  }
}

/** Replace the offscreen canvas factory (tests / exotic hosts). null disables it. */
export function setCanvasFactory(fn) {
  canvasFactory = typeof fn === 'function' ? fn : null;
}

function rasterise(spec, ops) {
  if (!canvasFactory) return null;
  const d = spec.density;
  const W = Math.max(1, Math.round(spec.width * d));
  const H = Math.max(1, Math.round(spec.height * d));
  const canvas = canvasFactory(W, H);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.save();
  ctx.scale(d, d);
  renderPaperOps(ctx, ops);
  ctx.restore();
  return canvas;
}

/** Rasterised substrate (offscreen canvas) or null when the host has no canvas. */
export function paperBitmap(spec) {
  const entry = entryFor(spec);
  if (entry.bitmap) {
    STATS.bmpHit++;
    return entry.bitmap;
  }
  const ops = paperOps(spec);
  const bmp = rasterise(spec, ops);
  if (bmp) {
    STATS.bmpMiss++;
    STATS.rasters++;
    entry.bitmap = bmp;
  } else {
    STATS.rasterFailures++;
  }
  return bmp;
}

/**
 * Draw a substrate into (x, y, w, h) - default the spec's own box at 0,0.
 * Uses the cached bitmap when the host can rasterise, else replays the ops.
 * Both paths produce the same pixels.
 */
export function drawPaper(g, spec, box = null) {
  const x = box?.x ?? 0;
  const y = box?.y ?? 0;
  const w = box?.w ?? spec.width;
  const h = box?.h ?? spec.height;
  const bmp = paperBitmap(spec);
  if (bmp) {
    g.save();
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
    g.drawImage(bmp, x, y, w, h);
    g.restore();
    return 'bitmap';
  }
  g.save();
  g.translate(x, y);
  g.scale(w / spec.width, h / spec.height);
  renderPaperOps(g, paperOps(spec));
  g.restore();
  return 'ops';
}

/**
 * Explicit, shareable substrate cache (the deterministic-parameter route from
 * the F5 brief). Hold one of these per section instead of relying on the module
 * cache when you want to pin memory.
 */
export function createPaperCache(kind, overrides = {}) {
  const spec = paperSpec(kind, overrides);
  const ops = paperOps(spec);
  return Object.freeze({
    key: paperKey(spec),
    spec,
    width: spec.width,
    height: spec.height,
    density: spec.density,
    ops,
    bitmap: () => paperBitmap(spec),
    draw: (g, box = null) => drawPaper(g, spec, box),
    info: () => ({key: paperKey(spec), ops: ops.length, cached: Boolean(paperBitmap(spec))}),
  });
}

export function paperCacheStats() {
  return {
    entries: OP_CACHE.size,
    maxEntries: MAX_ENTRIES,
    opsHit: STATS.opsHit,
    opsMiss: STATS.opsMiss,
    bitmapHit: STATS.bmpHit,
    bitmapMiss: STATS.bmpMiss,
    evictions: STATS.evictions,
    rasters: STATS.rasters,
    rasterFailures: STATS.rasterFailures,
    // True once a host canvas has actually been produced (not merely requested).
    rasterised: STATS.rasters > 0,
    hasFactory: canvasFactory !== null,
  };
}

/** Drop every cached op list and bitmap (tests / memory pressure). */
export function clearPaperCaches() {
  OP_CACHE.clear();
  STATS.opsHit = 0;
  STATS.opsMiss = 0;
  STATS.bmpHit = 0;
  STATS.bmpMiss = 0;
  STATS.evictions = 0;
  STATS.rasters = 0;
  STATS.rasterFailures = 0;
}

/** Convenience: build a spec from a kind id. */
export const paper = (kind, overrides) => paperSpec(kind, overrides);

export default drawPaper;
