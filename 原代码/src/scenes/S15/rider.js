// S15 vector pelican + bicycle: every contour is an electron-beam polyline.
// collectRiderLines(pose) is a pure geometry builder; drawRiderTrace() batches it
// into phosphor glow. warpLines() folds the same geometry into an X-Y Lissajous.
import {P} from './palette.js';
import {
  TAU, clamp01, lerp, polyCircle, quadPoints, closed, centroid, scalePoly,
  ribbon,
} from './mathx.js';
import {beamLines, beamDots, L, jitterAt} from './trace.js';

const WHEEL_SPOKES = 16;
const GHOST_SPOKES = 6;

function def(v, fallback) {
  return v === undefined || v === null ? fallback : v;
}

function circleAt(w) {
  return polyCircle(w.x, w.y, w.r, 72);
}

function tubeLine(a, b) {
  return L([{x: a.x, y: a.y}, {x: b.x, y: b.y}]);
}

function offsetSegment(a, b, off) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  return L([
    {x: a.x - dy * off, y: a.y + dx * off},
    {x: b.x - dy * off, y: b.y + dx * off},
  ]);
}

function pedalQuad(p) {
  if (!p || !p.topA || !p.topB) return null;
  const nx = -Math.sin(p.angle || 0);
  const ny = Math.cos(p.angle || 0);
  const t = def(p.thickness, 5);
  return L([
    {x: p.topA.x, y: p.topA.y},
    {x: p.topB.x, y: p.topB.y},
    {x: p.topB.x + nx * t, y: p.topB.y + ny * t},
    {x: p.topA.x + nx * t, y: p.topA.y + ny * t},
  ], true);
}

function featherLine(f) {
  if (!f || !f.base || !f.ctrl || !f.tip) return null;
  return L(quadPoints(f.base, f.ctrl, f.tip, 8));
}

function addWheel(out, w, rimR, tyreW, spokes, withSpokes) {
  if (!w) return;
  out.bike.push(L(circleAt(w), true));
  out.bike.push(L(polyCircle(w.x, w.y, Math.max(3, rimR), 56), true));
  out.bikeFine.push(L(polyCircle(w.x, w.y, Math.max(2, w.r - def(tyreW, 7.4) * 0.48), 56), true));
  if (withSpokes) {
    const hub = def(w.hubR, 5.2);
    for (let i = 0; i < spokes; i++) {
      const a = (w.angle || 0) + (i / spokes) * TAU;
      out.bikeFine.push(L([
        {x: w.x + Math.cos(a) * hub, y: w.y + Math.sin(a) * hub},
        {x: w.x + Math.cos(a) * rimR, y: w.y + Math.sin(a) * rimR},
      ]));
    }
    out.bike.push(L(polyCircle(w.x, w.y, hub, 16), true));
  }
}

function addBike(out, bike, detail) {
  if (!bike) return;
  const rimR = def(bike.rimRadius, 52.5);
  const tyreW = def(bike.tyreWidth, 7.4);
  const full = detail !== 'ghost';
  const spokes = full ? WHEEL_SPOKES : GHOST_SPOKES;
  addWheel(out, bike.rearWheel, rimR, tyreW, spokes, true);
  addWheel(out, bike.frontWheel, rimR, tyreW, spokes, true);

  const tubes = bike.tubes || [];
  for (const t of tubes) {
    if (!t || !t.a || !t.b) continue;
    out.bike.push(tubeLine(t.a, t.b));
    if (full) out.bikeFine.push(offsetSegment(t.a, t.b, 1.15));
    out.dots.push({x: t.a.x, y: t.a.y}, {x: t.b.x, y: t.b.y});
  }

  for (const key of ['forkPath', 'barPath']) {
    const path = bike[key];
    if (!path || path.length < 2) continue;
    out.bike.push(L(path));
    if (full && key === 'barPath') out.bikeFine.push(L(path.map((p) => ({x: p.x, y: p.y - 1.1}))));
  }
  if (bike.seatPath && bike.seatPath.length > 2) {
    out.bike.push(L(closed(bike.seatPath)));
  } else if (bike.saddleRear && bike.saddleNose) {
    out.bike.push(L([bike.saddleRear, bike.saddleTop || bike.saddleRear, bike.saddleNose], true));
  }

  if (bike.chain && bike.chain.points && bike.chain.points.length > 3) {
    out.bikeFine.push(L(closed(bike.chain.points)));
  }
  if (bike.chain && bike.chain.top) out.bikeFine.push(L(bike.chain.top));
  if (bike.chain && bike.chain.bottom) out.bikeFine.push(L(bike.chain.bottom));

  for (const key of ['crankArmNear', 'crankArmFar']) {
    const arm = bike[key];
    if (arm && arm.a && arm.b) out.bike.push(L([arm.a, arm.b]));
  }
  for (const key of ['pedalPlatformNear', 'pedalPlatformFar']) {
    const q = pedalQuad(bike[key]);
    if (q) out.bikeFine.push(q);
  }

  for (const key of ['chainring', 'cog']) {
    const gear = bike[key];
    if (!gear) continue;
    out.bike.push(L(polyCircle(gear.x, gear.y, gear.r, 40), true));
    if (full) {
      const teeth = Math.min(24, Math.max(8, gear.teeth || 12));
      for (let i = 0; i < teeth; i++) {
        const a = (gear.angle || 0) + (i / teeth) * TAU;
        out.bikeFine.push(L([
          {x: gear.x + Math.cos(a) * gear.r, y: gear.y + Math.sin(a) * gear.r},
          {x: gear.x + Math.cos(a) * (gear.r + 2.0), y: gear.y + Math.sin(a) * (gear.r + 2.0)},
        ]));
      }
    }
  }

  if (bike.handlebarGrip) out.dots.push({x: bike.handlebarGrip.x, y: bike.handlebarGrip.y});
  if (bike.gripEnd && full) out.bikeFine.push(L([bike.handlebarGrip, bike.gripEnd]));
}

function addLeg(out, leg, group, footGroup, detail, thick = false) {
  if (!leg || !leg.hip || !leg.knee || !leg.ankle) return;
  if (thick) {
    out.legBeam.push(L([leg.hip, leg.knee, leg.ankle]));
    group.push(L([leg.hip, leg.knee]), L([leg.knee, leg.ankle]));
    out.dots.push(
      {x: leg.hip.x, y: leg.hip.y},
      {x: leg.knee.x, y: leg.knee.y},
      {x: leg.ankle.x, y: leg.ankle.y},
    );
  } else {
    group.push(L([leg.hip, leg.knee]));
    group.push(L([leg.knee, leg.ankle]));
    out.dots.push({x: leg.knee.x, y: leg.knee.y}, {x: leg.ankle.x, y: leg.ankle.y});
  }
  const foot = leg.foot;
  if (foot) {
    if (foot.outline && foot.outline.length > 4) footGroup.push(L(closed(foot.outline)));
    if (detail !== 'ghost' && foot.soleRear && foot.soleFront) {
      out.pelFine.push(L([foot.soleRear, foot.soleFront]));
    }
    if (detail !== 'ghost' && foot.ball) {
      for (const key of ['toeA', 'toeB', 'toeC']) {
        if (foot[key]) out.pelFine.push(L([foot.ball, foot[key]]));
      }
    }
  }
}

function addWing(out, wing, group, detail) {
  if (!wing) return;
  if (wing.outline && wing.outline.length > 4) group.push(L(closed(wing.outline)));
  if (detail === 'ghost') return;
  for (const key of ['leading', 'trailing']) {
    if (wing[key] && wing[key].length > 2) out.pelFine.push(L(wing[key]));
  }
  const primaries = wing.primaries || [];
  for (const f of primaries) {
    const line = featherLine(f);
    if (line) out.pelFine.push(line);
  }
  for (const f of wing.coverts || []) {
    const line = featherLine(f);
    if (line) out.pelFine.push(line);
  }
  for (const f of wing.gripFeathers || []) {
    const line = featherLine(f);
    if (line) out.pelFine.push(line);
  }
}

function addPelican(out, pelican, detail, blink) {
  if (!pelican) return;
  const full = detail !== 'ghost';
  const body = pelican.body;
  if (body && body.smooth && body.smooth.length > 10) {
    out.pelBase.push(L(closed(body.smooth)));
    if (full) {
      const c = centroid(body.smooth);
      const inner = scalePoly(body.smooth, c, 0.82);
      out.pelFine.push(L(inner.slice(8, 38)));
      out.pelFine.push(L(inner.slice(47, 78)));
      if (body.backLine && body.backLine.length > 3) out.pelFine.push(L(body.backLine));
      for (const row of body.featherRows || []) {
        for (const f of row.items || []) {
          const line = featherLine(f);
          if (line) out.pelFine.push(line);
        }
      }
      for (const f of body.scapulars || []) {
        const line = featherLine(f);
        if (line) out.pelFine.push(line);
      }
    }
  }

  const neck = pelican.neckDetail;
  if (neck && neck.path && neck.path.length > 3 && neck.widths) {
    const rb = ribbon(neck.path, neck.widths);
    out.pelBase.push(L(rb.left), L(rb.right));
    if (full) {
      for (const f of neck.coverts || []) {
        const line = featherLine(f);
        if (line) out.pelFine.push(line);
      }
    }
  }

  const head = pelican.headDetail;
  if (head && head.smooth && head.smooth.length > 6) {
    out.pelBase.push(L(closed(head.smooth)));
  } else if (pelican.head) {
    out.pelBase.push(L(polyCircle(pelican.head.x, pelican.head.y, pelican.head.r, 30), true));
  }
  if (head && head.eye) {
    const eye = head.eye;
    if (blink > 0.45) {
      out.pelHi.push(L([
        {x: eye.x - eye.r - 2.5, y: eye.y + 0.6},
        {x: eye.x + eye.r + 2.5, y: eye.y + 0.6},
      ]));
    } else {
      out.pelHi.push(L(polyCircle(eye.x, eye.y, eye.r + 1.2, 22), true));
      out.hotDots.push({x: eye.x, y: eye.y});
    }
  }

  const beak = pelican.beakDetail;
  if (beak && beak.topOutline && beak.topOutline.length > 4) {
    out.pelBase.push(L(closed(beak.topOutline)));
  }
  if (beak && beak.ridge && beak.ridge.length > 2) out.pelHi.push(L(beak.ridge));
  if (beak && beak.gape && beak.gape.length > 2 && full) out.pelFine.push(L(beak.gape));

  const pouch = beak && beak.pouch;
  if (pouch && pouch.outline && pouch.outline.length > 5) {
    out.pelBase.push(L(closed(pouch.outline)));
    if (full) {
      if (pouch.inner && pouch.inner.length > 4) out.pelFine.push(L(closed(pouch.inner)));
      if (pouch.throat && pouch.deepest) {
        for (const off of [-13, 0, 13]) {
          const a = pouch.throat;
          const b = {x: pouch.deepest.x + off * 1.7, y: pouch.deepest.y + 2};
          const c = {x: pouch.deepest.x + off, y: pouch.deepest.y + 6};
          out.pelFine.push(L(quadPoints(a, b, c, 8)));
        }
      } else if (pouch.throat && pouch.inner && pouch.inner.length > 4) {
        const deep = pouch.inner.reduce((p, q) => (q.y > p.y ? q : p), pouch.inner[0]);
        out.pelFine.push(L(quadPoints(pouch.throat, {x: deep.x, y: deep.y + 8}, deep, 8)));
      }
    }
  }

  if (pelican.crest) {
    for (const f of pelican.crest.plumes || []) {
      const line = featherLine(f);
      if (line) {
        out.pelBase.push(line);
        out.dots.push({x: f.tip.x, y: f.tip.y});
      }
    }
  }
  if (pelican.tail) {
    for (const f of pelican.tail.feathers || []) {
      const line = featherLine(f);
      if (line) (full ? out.pelFine : out.pelBase).push(line);
    }
  }

  addWing(out, pelican.wingFar, out.far, detail);
  addWing(out, pelican.wingNear, out.pelHi, detail);
  if (pelican.wingNear && pelican.wingNear.grip) out.hotDots.push({x: pelican.wingNear.grip.x, y: pelican.wingNear.grip.y - 1});

  addLeg(out, pelican.legFar, out.far, out.far, detail, false);
  addLeg(out, pelican.legNear, out.near, out.near, detail, true);
}

export function collectRiderLines(pose, opts = {}) {
  const out = {
    far: [], bikeFine: [], bike: [], pelFine: [], pelBase: [], pelHi: [], legBeam: [], near: [],
    dots: [], hotDots: [],
  };
  if (!pose || !pose.bike) return out;
  const detail = opts.detail === 'ghost' ? 'ghost' : 'full';
  addBike(out, pose.bike, detail);
  addPelican(out, pose.pelican, detail, opts.blink || 0);
  // wheel contact points
  for (const w of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    if (w) out.hotDots.push({x: w.x, y: w.y + w.r});
  }
  return out;
}

/** Main contours only, for the 9 historical afterglow passes. */
export function collectGhostLines(pose) {
  const lines = [];
  if (!pose || !pose.bike) return lines;
  const out = {
    far: [], bikeFine: [], bike: [], pelFine: [], pelBase: [], pelHi: [], legBeam: [], near: [],
    dots: [], hotDots: [],
  };
  addBike(out, pose.bike, 'ghost');
  addPelican(out, pose.pelican, 'ghost', 0);
  for (const group of [out.pelBase, out.pelHi, out.near, out.bike, out.far]) {
    for (const line of group) lines.push(line);
  }
  return lines;
}

/**
 * Fold a point into the X-Y display. The angle around the rider is the Lissajous
 * parameter; the radius picks an amplitude shell. Using the wrapped angle (not a
 * per-contour unwrap) makes every contour land on the same 3:2 family, so the
 * result reads as a real Lissajous rather than a pile of phase-shifted loops.
 */
function warpOne(p, warp, cx, cy, phase) {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const radius = Math.min(1, Math.hypot(dx, dy) / 255);
  const amp = 0.52 + 0.48 * radius;
  const a = Math.atan2(dy, dx);
  const lx = cx + 286 * amp * Math.sin(2 * a + phase);
  const ly = cy + 206 * amp * Math.sin(3 * a + phase * 1.27 + 0.6);
  return {x: lerp(p.x, lx, warp), y: lerp(p.y, ly, warp)};
}

function warpLine(line, warp, cx, cy, phase) {
  if (warp <= 0.0001 || !line || line.pts.length < 2) return line;
  const pts = new Array(line.pts.length);
  for (let i = 0; i < line.pts.length; i++) pts[i] = warpOne(line.pts[i], warp, cx, cy, phase);
  return {pts, closed: line.closed};
}

function warpDot(p, warp, cx, cy, phase) {
  if (warp <= 0.0001) return p;
  return warpOne(p, warp, cx, cy, phase);
}

export function warpLines(lines, warp, cx, cy, phase) {
  if (warp <= 0.0001) return lines;
  const out = new Array(lines.length);
  for (let i = 0; i < lines.length; i++) out[i] = warpLine(lines[i], warp, cx, cy, phase);
  return out;
}

export function warpDots(dots, warp, cx, cy, phase) {
  if (warp <= 0.0001) return dots;
  return dots.map((p) => warpDot(p, warp, cx, cy, phase));
}

const STYLE = Object.freeze({
  far: {color: '#45A66C', width: 1.1, alpha: 0.5, hot: null},
  bikeFine: {color: P.traceDim, width: 0.92, alpha: 0.56, hot: null},
  bike: {color: P.traceCool, width: 1.55, alpha: 1.0, hot: P.traceHot},
  pelFine: {color: P.traceDim, width: 0.9, alpha: 0.42, hot: null},
  pelBase: {color: P.traceWarm, width: 1.65, alpha: 1.0, hot: P.traceHot},
  pelHi: {color: P.trace, width: 1.05, alpha: 0.9, hot: null},
  near: {color: '#E4FFA6', width: 1.7, alpha: 0.96, hot: '#F6FFE4'},
});

export function drawRiderTrace(g, pose, opts = {}) {
  const warp = clamp01(opts.warp || 0);
  const phase = opts.phase || 0;
  const center = opts.center || {x: pose?.origin?.x ?? 750, y: 650};
  const jitter = opts.jitter || jitterAt(opts.localT || 0);
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  const flicker = opts.flicker || 1;
  const detail = opts.detail === 'ghost' ? 'ghost' : 'full';
  const lines = collectRiderLines(pose, {detail, blink: opts.blink || 0});
  const warped = {
    far: warpLines(lines.far, warp, center.x, center.y, phase),
    bikeFine: warpLines(lines.bikeFine, warp, center.x, center.y, phase),
    bike: warpLines(lines.bike, warp, center.x, center.y, phase),
    pelFine: warpLines(lines.pelFine, warp, center.x, center.y, phase),
    pelBase: warpLines(lines.pelBase, warp, center.x, center.y, phase),
    pelHi: warpLines(lines.pelHi, warp, center.x, center.y, phase),
    legBeam: warpLines(lines.legBeam, warp, center.x, center.y, phase),
    near: warpLines(lines.near, warp, center.x, center.y, phase),
  };
  const dots = warpDots(lines.dots, warp, center.x, center.y, phase);
  const hotDots = warpDots(lines.hotDots, warp, center.x, center.y, phase);

  g.save();
  g.translate(jitter.dx, jitter.dy);
  for (const key of ['far', 'bikeFine', 'bike', 'pelFine', 'pelBase', 'pelHi', 'legBeam', 'near']) {
    const st = key === 'legBeam'
      ? {color: '#E7FFA8', width: 3.4, alpha: 0.96, hot: '#F4FFE2'}
      : STYLE[key];
    const fine = key === 'bikeFine' || key === 'pelFine';
    const detailAlpha = fine ? 1 - 0.72 * warp : 1;
    beamLines(g, warped[key], {...st, alpha: st.alpha * alpha * detailAlpha, flicker});
  }
  beamDots(g, dots, {color: '#E2FFE4', hot: '#FFFFFF', r: 1.9, alpha: 0.9 * alpha, flicker, blur: 10});
  beamDots(g, hotDots, {color: '#F2FFE8', hot: '#FFFFFF', r: 1.15, alpha: 0.95 * alpha, flicker, blur: 8});
  g.restore();
  return lines;
}

/** Ghost pass: one batched colour, two layers, no fine detail. */
export function drawGhostTrace(g, pose, opts = {}) {
  const warp = clamp01(opts.warp || 0);
  const phase = opts.phase || 0;
  const center = opts.center || {x: pose?.origin?.x ?? 750, y: 650};
  const jitter = opts.jitter || jitterAt(opts.localT || 0);
  const lines = collectGhostLines(pose);
  const warped = warpLines(lines, warp, center.x, center.y, phase);
  g.save();
  g.translate(jitter.dx, jitter.dy);
  beamLines(g, warped, {
    color: opts.color || P.traceGhost,
    width: opts.width || 1.0,
    alpha: opts.alpha || 0.2,
    flicker: opts.flicker || 1,
    ghost: true,
  });
  g.restore();
}

export {addWheel, addLeg, addWing};
