// Panel 2 style: bold ink outline redraw ("粗墨线 / 飞白").
//
// Reads ONLY the shared PelicanPose v2 joints/outlines (the same object Panel 1
// and Panel 3 draw), so the skeleton is identical panel to panel - only the
// brush changes. Deterministic: all texture comes from hashUnit(seed, i, j), no
// clock and no consumed RNG stream, so a stroke looks the same on every frame.
import {hashUnit} from '../../../kit/prng.js';
import {lerp, TAU} from '../../../rig/mathx.js';
import {ribbonPath} from '../../../rig/draw/primitives.js';

export const INK_PALETTE = Object.freeze({
  ink: '#181310',
  inkMid: '#31271F',
  inkSoft: '#4B3E31',
  far: '#6B5B4B',
  paper: '#F5EFE1',
});

// ---------------------------------------------------------------------------
// Brush toolkit
// ---------------------------------------------------------------------------

function polyNormals(pts) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    out.push({x: -dy / len, y: dx / len});
  }
  return out;
}

/** Arc-length slice of a polyline with interpolated widths. */
export function sliceStroke(pts, widths, t0, t1, steps = 6) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = cum[cum.length - 1] || 1;
  const at = (s) => {
    const q = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < q) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const u = (q - cum[i - 1]) / seg;
    return {
      x: lerp(pts[i - 1].x, pts[i].x, u),
      y: lerp(pts[i - 1].y, pts[i].y, u),
      w: lerp(widths[i - 1], widths[i], u),
    };
  };
  const outPts = [];
  const outW = [];
  for (let k = 0; k <= steps; k++) {
    const p = at((t0 + (t1 - t0) * (k / steps)) * total);
    outPts.push({x: p.x, y: p.y});
    outW.push(p.w);
  }
  return {pts: outPts, widths: outW};
}

/** Width profile: taper at both ends, slight belly bulge, deterministic jitter. */
function widthsFor(pts, w0, w1, seed, {closed = false, bulge = 0.16, jitter = 0.13} = {}) {
  const n = pts.length;
  return pts.map((p, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    const taper = closed ? 1 : 0.42 + 0.58 * Math.sin(Math.PI * t) ** 0.42;
    const belly = 1 + bulge * Math.sin(Math.PI * t);
    const grain = 1 + (hashUnit(seed, i, 7) - 0.5) * 2 * jitter;
    return Math.max(0.7, lerp(w0, w1, t) * taper * belly * grain);
  });
}

/** Dry-brush slivers: paper-coloured gaps inside the stroke. */
function flyingWhite(g, pts, widths, seed, {paper, alpha = 1, count = 3} = {}) {
  const n = count;
  for (let k = 0; k < n; k++) {
    const t0 = 0.08 + 0.74 * hashUnit(seed, k, 1);
    const t1 = Math.min(0.99, t0 + 0.05 + 0.13 * hashUnit(seed, k, 2));
    const sub = sliceStroke(pts, widths, t0, t1, 6);
    const nrm = polyNormals(sub.pts);
    const off = (hashUnit(seed, k, 3) - 0.5) * 1.0;
    const p2 = sub.pts.map((p, i) => ({
      x: p.x + nrm[i].x * off * sub.widths[i] * 0.5,
      y: p.y + nrm[i].y * off * sub.widths[i] * 0.5,
    }));
    const w2 = sub.widths.map((w) => Math.max(0.35, w * (0.13 + 0.1 * hashUnit(seed, k, 4))));
    g.save();
    g.globalAlpha *= alpha * (0.65 + 0.25 * hashUnit(seed, k, 5));
    g.fillStyle = paper;
    ribbonPath(g, p2, w2, {roundCaps: true});
    g.fill();
    g.restore();
  }
}

/**
 * Variable-width brush stroke along a polyline.
 * "widths" are FULL stroke widths; ribbonPath wants half-widths, so the halving
 * happens here exactly once (earlier versions drew twice as thick as asked).
 */
export function brushVar(g, pts, widths, opts = {}) {
  const {color = INK_PALETTE.ink, alpha = 1, dry = 0, seed = 'ink', paper = INK_PALETTE.paper} = opts;
  if (!pts || pts.length < 2) return;
  const half = widths.map((w) => Math.max(0.3, w * 0.5));
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  ribbonPath(g, pts, half, {roundCaps: true});
  g.fill();
  g.restore();
  if (dry > 0) flyingWhite(g, pts, half, seed, {paper, alpha, count: dry});
}

/** Constant-ish brush stroke from two widths. */
export function brush(g, pts, w0, w1, opts = {}) {
  if (!pts || pts.length < 2) return;
  const widths = widthsFor(pts, w0, w1, opts.seed ?? 'ink', {
    closed: opts.closed === true,
    bulge: opts.bulge ?? 0.16,
    jitter: opts.jitter ?? 0.13,
  });
  brushVar(g, pts, widths, opts);
}

/** Hand-drawn circle (used for wheels / chainring / head). */
export function brushCircle(g, c, r, w, opts = {}) {
  const steps = Math.max(18, Math.round(r * 0.9));
  const pts = [];
  const widths = [];
  const seed = opts.seed ?? 'circle';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const jr = r * (1 + (hashUnit(seed, i, 1) - 0.5) * 0.018);
    pts.push({x: c.x + Math.cos(a) * jr, y: c.y + Math.sin(a) * jr});
    widths.push(w * (1 + (hashUnit(seed, i, 2) - 0.5) * 0.26));
  }
  brushVar(g, pts, widths, {...opts, closed: true});
}

function line(g, a, b, w, opts = {}) {
  brush(g, [a, b], w, w * 0.82, {seed: opts.seed ?? 'line', ...opts});
}

function polyline(g, pts, w, opts = {}) {
  brush(g, pts, w, w * 0.86, {seed: opts.seed ?? 'poly', ...opts});
}

// ---------------------------------------------------------------------------
// Layers
// ---------------------------------------------------------------------------

function drawWheel(g, wheel, opts, side) {
  const {color, alpha, paper, dry} = opts;
  const seed = 'wheel-' + side;
  // Tyre: two overlapping sweeps so the ring reads as a loaded brush.
  brushCircle(g, wheel, wheel.r - 2.6, 6.2, {color, alpha, paper, seed: seed + '-tyre', dry});
  brushCircle(g, wheel, wheel.r - 9.4, 2.1, {color, alpha: alpha * 0.8, paper, seed: seed + '-rim'});
  // Spokes: 10, rotating with the rig's wheel angle (no slip, no fake spin).
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = wheel.angle + (i / n) * TAU;
    const r0 = 6.4;
    const r1 = wheel.r - 11.5;
    line(
      g,
      {x: wheel.x + Math.cos(a) * r0, y: wheel.y + Math.sin(a) * r0},
      {x: wheel.x + Math.cos(a) * r1, y: wheel.y + Math.sin(a) * r1},
      1.5,
      {color, alpha: alpha * 0.72, seed: seed + '-spoke' + i, paper},
    );
  }
  brushCircle(g, wheel, 4.9, 4.2, {color, alpha, paper, seed: seed + '-hub'});
  // Contact patch: a heavy dash where the tyre meets the ground.
  brush(g, [
    {x: wheel.x - 20, y: wheel.y + wheel.r + 0.8},
    {x: wheel.x + 20, y: wheel.y + wheel.r + 0.8},
  ], 2.6, 1.4, {color, alpha: alpha * 0.9, seed: seed + '-contact', paper});
}

function drawFrame(g, bike, opts) {
  const {color, alpha, paper} = opts;
  for (const tube of bike.tubes ?? []) {
    const w = Math.max(3.2, (tube.w ?? 5) * 1.45);
    brush(g, [tube.a, tube.b], w, w * 0.86, {
      color,
      alpha,
      paper,
      seed: 'tube-' + tube.kind,
      dry: tube.w >= 6 ? 1 : 0,
    });
  }
  // Chain: fine hatched line top + bottom.
  for (const [key, pts] of [['top', bike.chain?.top], ['bottom', bike.chain?.bottom]]) {
    if (!Array.isArray(pts) || pts.length < 2) continue;
    brush(g, pts, 1.7, 1.5, {color, alpha: alpha * 0.85, seed: 'chain-' + key, paper});
  }
  brushCircle(g, bike.chainring, bike.chainring.r, 2.4, {color, alpha, paper, seed: 'chainring'});
  brushCircle(g, bike.cog, bike.cog.r, 2.0, {color, alpha, paper, seed: 'cog'});
  // Saddle and bars.
  brush(g, [bike.saddleRear, bike.saddleNose], 8.6, 5.4, {color, alpha, seed: 'saddle', paper, dry: 1});
  if (Array.isArray(bike.barPath) && bike.barPath.length > 1) {
    polyline(g, bike.barPath, 4.8, {color, alpha, seed: 'bar', paper});
  }
  brushCircle(g, {x: bike.handlebarGrip.x, y: bike.handlebarGrip.y}, 4.2, 3.2, {
    color,
    alpha,
    paper,
    seed: 'grip',
  });
  // Pedals: flat platform strokes (platform itself is drawn near-side last).
  for (const [key, plat] of [['near', bike.pedalPlatformNear], ['far', bike.pedalPlatformFar]]) {
    if (!plat) continue;
    brush(g, [plat.topA, plat.topB], 3.4, 2.6, {
      color,
      alpha: key === 'far' ? alpha * 0.55 : alpha,
      seed: 'pedal-' + key,
      paper,
    });
  }
  for (const [key, arm] of [['near', bike.crankArmNear], ['far', bike.crankArmFar]]) {
    if (!arm) continue;
    brush(g, [arm.a, arm.b], key === 'far' ? 2.6 : 4.2, key === 'far' ? 2.0 : 3.2, {
      color,
      alpha: key === 'far' ? alpha * 0.5 : alpha,
      seed: 'crank-' + key,
      paper,
    });
  }
}

function drawLeg(g, leg, opts, far) {
  const {color, paper} = opts;
  const a = far ? opts.alpha * 0.5 : opts.alpha;
  const k = far ? 0.78 : 1;
  brush(g, [leg.hip, leg.knee], 11 * k, 8.4 * k, {color, alpha: a, seed: 'thigh' + far, paper, dry: 1});
  brush(g, [leg.knee, leg.ankle], 8 * k, 6.2 * k, {color, alpha: a, seed: 'shin' + far, paper, dry: 1});
  if (leg.foot?.outline) {
    brush(g, leg.foot.outline, 3.6 * k, 3.6 * k, {
      color,
      alpha: a,
      closed: true,
      seed: 'foot' + far,
      paper,
    });
  }
  for (const [i, toe] of [leg.foot?.toeA, leg.foot?.toeB, leg.foot?.toeC].entries()) {
    if (!toe) continue;
    line(g, leg.ankle, toe, 1.6 * k, {color, alpha: a * 0.7, seed: 'toe' + far + i, paper});
  }
}

function drawWing(g, wing, opts, far) {
  const {color, paper} = opts;
  const a = far ? opts.alpha * 0.5 : opts.alpha;
  const k = far ? 0.8 : 1;
  if (wing.outline) {
    brush(g, wing.outline, 2.8 * k, 2.8 * k, {
      color,
      alpha: a * 0.7,
      closed: true,
      seed: 'wingout' + far,
      paper,
    });
  }
  brush(g, [wing.shoulder, wing.elbow], 10 * k, 8 * k, {color, alpha: a, seed: 'wing1' + far, paper, dry: 1});
  brush(g, [wing.elbow, wing.wrist], 8 * k, 6 * k, {color, alpha: a, seed: 'wing2' + far, paper, dry: 1});
  brush(g, [wing.wrist, wing.grip], 5.4 * k, 4.2 * k, {color, alpha: a, seed: 'wing3' + far, paper});
  for (let i = 0; i < (wing.primaries ?? []).length; i++) {
    const f = wing.primaries[i];
    brush(g, [f.base, f.ctrl, f.tip], 3.2 * k, 1.1 * k, {
      color,
      alpha: a * 0.8,
      seed: 'primary' + far + i,
      paper,
    });
  }
}

function drawPelican(g, pel, opts) {
  const {color, alpha, paper} = opts;
  // Tail feathers first (behind the body).
  for (let i = 0; i < (pel.tail?.feathers ?? []).length; i++) {
    const f = pel.tail.feathers[i];
    brush(g, [f.base, f.ctrl, f.tip], 6.2, 1.0, {
      color,
      alpha: alpha * 0.9,
      seed: 'tail' + i,
      paper,
      dry: 1,
    });
  }
  // Body silhouette: the heaviest line in the panel.
  brush(g, pel.body.smooth, 10.6, 10.6, {
    color,
    alpha,
    closed: true,
    seed: 'body',
    paper,
    dry: 4,
    bulge: 0.06,
    jitter: 0.09,
  });
  // Back line + belly hatching for ink weight.
  if (Array.isArray(pel.body.backLine)) {
    polyline(g, pel.body.backLine, 2.6, {color, alpha: alpha * 0.28, seed: 'backline', paper});
  }
  const nrmSeed = 'bellyhatch';
  for (let i = 0; i < 5; i++) {
    const t = 0.24 + i * 0.13;
    const idx = Math.min(pel.body.smooth.length - 1, Math.round(t * (pel.body.smooth.length - 1)));
    const p = pel.body.smooth[idx];
    const len = 9 + 7 * hashUnit(nrmSeed, i, 1);
    const ang = -0.9 + 0.5 * hashUnit(nrmSeed, i, 2);
    brush(g, [
      {x: p.x - 6, y: p.y + 4},
      {x: p.x - 6 + Math.cos(ang) * len, y: p.y + 4 + Math.sin(ang) * len},
    ], 2.4, 1.2, {color, alpha: alpha * 0.32, seed: nrmSeed + i, paper});
  }
  // Neck ribbon (variable width from the rig).
  if (pel.neckDetail?.path) {
    // neckDetail.widths are rig half-widths -> ask for the full neck width.
    // Slightly under the geometric width so a paper margin stays inside the ink.
    const widths = (pel.neckDetail.widths ?? []).map((w) => Math.max(3, w * 2 * 0.78));
    brushVar(g, pel.neckDetail.path, widths, {
      color,
      alpha,
      seed: 'neck',
      paper,
      dry: 3,
    });
  }
  // Head.
  if (pel.headDetail?.smooth) {
    brush(g, pel.headDetail.smooth, 6.4, 6.4, {
      color,
      alpha,
      closed: true,
      seed: 'head',
      paper,
    });
  }
  if (pel.headDetail?.eye) {
    const e = pel.headDetail.eye;
    g.save();
    g.globalAlpha *= alpha;
    g.fillStyle = color;
    g.beginPath();
    g.arc(e.x, e.y, 4.3, 0, TAU);
    g.fill();
    g.fillStyle = paper;
    g.beginPath();
    g.arc(e.x + 1.1, e.y - 1.2, 1.15, 0, TAU);
    g.fill();
    g.restore();
  }
  // Crest plumes.
  for (let i = 0; i < (pel.crest?.plumes ?? []).length; i++) {
    const f = pel.crest.plumes[i];
    brush(g, [f.base, f.ctrl, f.tip], 3.4, 0.9, {
      color,
      alpha: alpha * 0.85,
      seed: 'crest' + i,
      paper,
    });
  }
  // Bill: top outline + ridge + pouch.
  if (pel.beakDetail?.topOutline) {
    brush(g, pel.beakDetail.topOutline, 5.6, 2.6, {color, alpha, seed: 'billtop', paper, dry: 1});
  }
  if (pel.beakDetail?.ridge) {
    polyline(g, pel.beakDetail.ridge, 1.8, {color, alpha: alpha * 0.45, seed: 'billridge', paper});
  }
  if (pel.beakDetail?.pouch?.outline) {
    brush(g, pel.beakDetail.pouch.outline, 5.0, 5.0, {
      color,
      alpha,
      closed: true,
      seed: 'pouch',
      paper,
      dry: 2,
    });
    // Two hanging hatch strokes inside the pouch (ink shorthand for sag).
    for (let i = 0; i < 2; i++) {
      const t = 0.32 + i * 0.26;
      const ol = pel.beakDetail.pouch.outline;
      const idx = Math.min(ol.length - 1, Math.round(t * (ol.length - 1)));
      const p = ol[idx];
      brush(g, [
        {x: p.x, y: p.y - 2},
        {x: p.x + 2.5, y: p.y + 11 + 4 * hashUnit('pouchhatch', i, 1)},
      ], 2.2, 1.0, {color, alpha: alpha * 0.3, seed: 'pouchhatch' + i, paper});
    }
  }
}

/**
 * Draw the whole rig in the bold-ink style.
 * @param {CanvasRenderingContext2D} g
 * @param {object} pose panel-space PelicanPose v2
 * @param {{color?:string, paper?:string, alpha?:number}} options
 */
export function drawInkRider(g, pose, options = {}) {
  const color = options.color ?? INK_PALETTE.ink;
  const paper = options.paper ?? INK_PALETTE.paper;
  const alpha = options.alpha ?? 1;
  const pel = pose.pelican;
  const bike = pose.bike;
  const o = {color, paper, alpha, dry: 0};

  // Soft smudge under the tyres (ink wash, not a drop shadow).
  g.save();
  g.globalAlpha *= 0.1;
  g.fillStyle = color;
  for (const w of [bike.rearWheel, bike.frontWheel]) {
    g.beginPath();
    g.ellipse(w.x, w.y + w.r, 30, 5.2, 0, 0, TAU);
    g.fill();
  }
  g.restore();

  drawWing(g, pel.wingFar, o, true);
  drawLeg(g, pel.legFar, o, true);
  drawWheel(g, bike.rearWheel, o, 'rear');
  drawWheel(g, bike.frontWheel, o, 'front');
  drawFrame(g, bike, o);
  drawLeg(g, pel.legNear, o, false);
  drawPelican(g, pel, o);
  drawWing(g, pel.wingNear, o, false);
}

export default drawInkRider;
