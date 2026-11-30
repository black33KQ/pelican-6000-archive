// F2 rig verification suite. Pure Node: no browser, no npm install.
// Covers: schema, cyclicity, anti-phase symmetry, bone lengths, no-singularity,
// foot/pedal contact, slope grounding, determinism, slope non-duplication,
// transform parity with F1, banned APIs, layer separation, continuity,
// F1 stage integration and a full-draw NaN guard.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

import {solvePose, normalizeRiderState} from '../src/rig/pose.js';
import {transformPose, KEY_KINDS} from '../src/rig/transform.js';
import {drawNeutralRider, RIG_LAYERS, drawRigLayer} from '../src/rig/draw/neutral.js';
import {drawRigDiagnostics} from '../src/rig/draw/diagnostics.js';
import {BIKE, PELICAN, PEDAL_DISTANCE_PER_REV, RIG_VERSION} from '../src/rig/constants.js';
import {PITCH} from '../src/kit/constants.js';
import {toPanelPose, createRiderTrack, getPanelRiderView} from '../src/world/riderTrack.js';
import {renderStage} from '../src/world/stageRenderer.js';
import TEST_PANELS from '../src/world/testPanels/index.js';
import {PELICAN_PANELS, pelicanPanelPose} from '../src/rig/f1Scene.js';
import {kneeAngle} from '../src/rig/pelican.js';
import {dist as vdist, TAU} from '../src/rig/mathx.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const REPORT_DIR = path.join(ROOT, 'reports', 'F2');
fs.mkdirSync(REPORT_DIR, {recursive: true});

const results = [];
let failures = 0;
function check(id, name, fn) {
  const t0 = performance.now();
  let detail = '';
  let pass = false;
  try {
    const out = fn();
    pass = out === undefined ? true : Boolean(out.pass);
    detail = out && out.detail ? out.detail : '';
    if (out && out.metrics) detail += (detail ? ' | ' : '') + JSON.stringify(out.metrics);
  } catch (e) {
    pass = false;
    detail = 'THREW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : String(e));
  }
  const ms = Math.round(performance.now() - t0);
  if (!pass) failures++;
  results.push({id, name, pass, ms, detail});
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + name + ' (' + ms + 'ms)' + (detail ? ' :: ' + detail : ''));
  return pass;
}

// ---------------------------------------------------------------------------
// deep compare helpers
// ---------------------------------------------------------------------------
function walkNumbers(v, cb, pathStr = '') {
  if (v === null || v === undefined) return;
  if (typeof v === 'number') return cb(pathStr, v);
  if (Array.isArray(v)) return v.forEach((x, i) => walkNumbers(x, cb, pathStr + '[' + i + ']'));
  if (typeof v === 'object') {
    for (const k of Object.keys(v)) walkNumbers(v[k], cb, pathStr + '.' + k);
  }
}
function maxAbsDiff(a, b) {
  let max = 0;
  let where = '';
  const numsA = [];
  walkNumbers(a, (p, v) => numsA.push([p, v]));
  const mapB = new Map();
  walkNumbers(b, (p, v) => mapB.set(p, v));
  for (const [p, v] of numsA) {
    const w = mapB.get(p);
    if (typeof w !== 'number') {
      if (Number.isFinite(v)) {
        max = Infinity;
        where = p + ' missing';
      }
      continue;
    }
    const d = Math.abs(v - w);
    if (d > max) {
      max = d;
      where = p;
    }
  }
  return {max, where};
}
const phaseState = (p) => ({dist: PEDAL_DISTANCE_PER_REV * p, pedalPhase: p});

// ---------------------------------------------------------------------------
// mock canvas: records ops, rejects non-finite geometry
// ---------------------------------------------------------------------------
function makeMockCtx() {
  const ops = [];
  let bad = null;
  const num = (what, ...vals) => {
    for (const v of vals) {
      if (!Number.isFinite(v)) {
        if (!bad) bad = what + ': ' + vals.join(',');
      }
    }
  };
  const grad = () => ({
    addColorStop(stop, color) {
      if (!Number.isFinite(stop)) num('gradStop', stop);
      if (typeof color !== 'string' || !color) throw new Error('bad colour stop: ' + color);
    },
  });
  const ctx = {
    canvas: {width: 1920, height: 1080},
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    beginPath() { ops.push('beginPath'); },
    closePath() { ops.push('closePath'); },
    moveTo(x, y) { num('moveTo', x, y); ops.push('moveTo'); },
    lineTo(x, y) { num('lineTo', x, y); ops.push('lineTo'); },
    quadraticCurveTo(a, b, c, d) { num('quad', a, b, c, d); ops.push('quad'); },
    bezierCurveTo(a, b, c, d, e, f) { num('bez', a, b, c, d, e, f); ops.push('bez'); },
    arc(x, y, r, a0, a1) { num('arc', x, y, r, a0, a1); if (r < 0) bad = 'negative arc radius'; ops.push('arc'); },
    ellipse(x, y, rx, ry, rot, a0, a1) { num('ellipse', x, y, rx, ry, rot, a0, a1); if (rx < 0 || ry < 0) bad = 'negative ellipse radius'; ops.push('ellipse'); },
    rect(x, y, w, h) { num('rect', x, y, w, h); ops.push('rect'); },
    fill() { ops.push('fill'); },
    stroke() { ops.push('stroke'); },
    clip() { ops.push('clip'); },
    fillRect(x, y, w, h) { num('fillRect', x, y, w, h); ops.push('fillRect'); },
    strokeRect(x, y, w, h) { num('strokeRect', x, y, w, h); ops.push('strokeRect'); },
    translate(x, y) { num('translate', x, y); ops.push('translate'); },
    rotate(a) { num('rotate', a); ops.push('rotate'); },
    scale(x, y) { num('scale', x, y); ops.push('scale'); },
    setTransform(a, b, c, d, e, f) { num('setTransform', a, b, c, d, e, f); },
    setLineDash(arr) { (arr || []).forEach((v) => num('dash', v)); ops.push('dash'); },
    createLinearGradient(a, b, c, d) { num('linGrad', a, b, c, d); return grad(); },
    createRadialGradient(a, b, c, d, e, f) { num('radGrad', a, b, c, d, e, f); return grad(); },
    fillText(s, x, y) { num('fillText', x, y); ops.push('text'); },
    strokeText(s, x, y) { num('strokeText', x, y); ops.push('stext'); },
    measureText(s) { return {width: String(s).length * 6}; },
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
    lineCap: 'butt', lineJoin: 'miter', font: '10px sans', textAlign: 'left',
    textBaseline: 'alphabetic', shadowColor: '#000', shadowBlur: 0,
  };
  return {
    ctx,
    ops,
    bad: () => bad,
    reset() { ops.length = 0; bad = null; },
  };
}

// ---------------------------------------------------------------------------
// T01 schema
// ---------------------------------------------------------------------------
const REQUIRED_PELICAN = ['hip', 'torso', 'shoulder', 'neck', 'head', 'beak', 'pouch', 'legNear', 'legFar', 'wingNear', 'wingFar'];
const REQUIRED_BIKE = ['rearWheel', 'frontWheel', 'crank', 'pedalNear', 'pedalFar', 'seat', 'handlebarGrip', 'frameLines'];
const REQUIRED_LEG = ['hip', 'knee', 'ankle', 'heel', 'toe'];

check('T01', 'PelicanPose v2 schema + finite fields', () => {
  const pose = solvePose(phaseState(0.37));
  const missing = [];
  if (pose.version !== RIG_VERSION) missing.push('version=' + pose.version);
  for (const k of REQUIRED_BIKE) if (!(k in pose.bike)) missing.push('bike.' + k);
  for (const k of REQUIRED_PELICAN) if (!(k in pose.pelican)) missing.push('pelican.' + k);
  for (const leg of ['legNear', 'legFar']) for (const k of REQUIRED_LEG) if (!pose.pelican[leg][k]) missing.push(leg + '.' + k);
  if (pose.pelican.neck === null || !Number.isFinite(pose.pelican.neck.x)) missing.push('pelican.neck');
  if (pose.pelican.beak === null || !(pose.pelican.beak.length > 0)) missing.push('pelican.beak');
  if (pose.pelican.pouch === null || !(pose.pelican.pouch.rx > 0)) missing.push('pelican.pouch');
  if (!Array.isArray(pose.bike.frameLines) || pose.bike.frameLines.length < 8) missing.push('frameLines');
  const kinds = new Set(pose.bike.frameLines.map((l) => l.kind));
  for (const need of ['chainStay', 'seatStay', 'seatTube', 'downTube', 'topTube', 'headTube', 'fork', 'stem']) {
    if (!kinds.has(need)) missing.push('frameLine:' + need);
  }
  walkNumbers(pose, (p, v) => {
    if (!Number.isFinite(v)) missing.push('nonfinite ' + p);
  });
  return {pass: missing.length === 0, detail: missing.slice(0, 8).join(', '), metrics: {frameLines: pose.bike.frameLines.length}};
});

// ---------------------------------------------------------------------------
// T02 cyclicity
// ---------------------------------------------------------------------------
check('T02', 'One-revolution cyclicity (body pose exactly periodic)', () => {
  let worst = 0;
  let where = '';
  // The drivetrain keeps turning (spokes must not repeat every crank turn), so
  // only the body/limb pose is asserted to be strictly periodic.
  const stripMeta = (pose) => {
    const q = JSON.parse(JSON.stringify(pose));
    delete q.meta;
    delete q.rigId;
    if (q.bike) {
      delete q.bike.meta;
      for (const k of ['rearWheel', 'frontWheel', 'cog']) {
        if (q.bike[k]) delete q.bike[k].angle;
      }
      if (q.bike.chainring) delete q.bike.chainring.angle;
    }
    return q;
  };
  for (let i = 0; i < 48; i++) {
    const p = i / 48;
    const a = stripMeta(solvePose(phaseState(p)));
    const b = stripMeta(solvePose(phaseState(p + 1)));
    const c = stripMeta(solvePose(phaseState(p + 7)));
    for (const other of [b, c]) {
      const d = maxAbsDiff(a, other);
      if (d.max > worst) {
        worst = d.max;
        where = d.where;
      }
    }
  }
  return {pass: worst < 1e-9, detail: 'max diff ' + worst.toExponential(2) + ' at ' + where, metrics: {worst}};
});

check('T02b', 'Wheels roll without slipping (angle advance per crank turn)', () => {
  const a = solvePose(phaseState(0.13));
  const b = solvePose(phaseState(1.13));
  const dA = b.bike.meta.wheelAngle - a.bike.meta.wheelAngle;
  const expected = PEDAL_DISTANCE_PER_REV / BIKE.wheelR;
  const ratio = dA / expected;
  const rollErr = Math.abs(((expected % TAU) + TAU) % TAU - (((dA % TAU) + TAU) % TAU));
  return {
    pass: Math.abs(ratio - 1) < 1e-9 && rollErr < 1e-9,
    detail: 'wheel advance ' + dA.toFixed(6) + ' rad, expected ' + expected.toFixed(6) + ', ratio ' + ratio.toFixed(9),
  };
});

// ---------------------------------------------------------------------------
// T03 anti-phase legs
// ---------------------------------------------------------------------------
check('T03', 'Legs strictly half a revolution apart (pi)', () => {
  let worstPedal = 0;
  let worstLeg = 0;
  for (let i = 0; i < 96; i++) {
    const p = i / 96;
    const a = solvePose(phaseState(p));
    const b = solvePose(phaseState(p + 0.5));
    worstPedal = Math.max(worstPedal, vdist(a.bike.pedalNear, b.bike.pedalFar));
    for (const key of ['hip', 'knee', 'ankle', 'heel', 'toe']) {
      worstLeg = Math.max(worstLeg, vdist(a.pelican.legNear[key], b.pelican.legFar[key]));
    }
  }
  // crank angle difference must be exactly pi
  const p0 = solvePose(phaseState(0.25));
  const da = Math.abs(((p0.bike.meta.pedalFarAngle - p0.bike.meta.pedalNearAngle) % TAU) - Math.PI);
  return {
    pass: worstPedal < 1e-9 && worstLeg < 1e-9 && da < 1e-9,
    detail: 'pedal ' + worstPedal.toExponential(2) + ' leg ' + worstLeg.toExponential(2) + ' angle ' + da.toExponential(2),
  };
});

// ---------------------------------------------------------------------------
// T04 bone lengths
// ---------------------------------------------------------------------------
check('T04', 'Bone lengths stable over the whole cycle', () => {
  const target = {
    thigh: PELICAN.leg.thigh,
    shin: PELICAN.leg.shin,
    upper: PELICAN.wing.upper,
    fore: PELICAN.wing.fore,
  };
  let worst = 0;
  let where = '';
  for (let i = 0; i < 240; i++) {
    const pose = solvePose(phaseState(i / 240));
    const l = pose.pelican.legNear;
    const w = pose.pelican.wingNear;
    const pairs = [
      ['thigh', vdist(l.hip, l.knee), target.thigh],
      ['shin', vdist(l.knee, l.ankle), target.shin],
      ['wingUpper', vdist(w.shoulder, w.elbow), target.upper],
      ['wingFore', vdist(w.elbow, w.wrist), target.fore],
    ];
    for (const [name, got, want] of pairs) {
      const d = Math.abs(got - want);
      if (d > worst) {
        worst = d;
        where = name + ' ' + got.toFixed(6) + ' vs ' + want;
      }
    }
  }
  return {pass: worst < 1e-6, detail: 'max deviation ' + worst.toExponential(2) + ' ' + where};
});

// ---------------------------------------------------------------------------
// T05 knee range, no reverse bend
// ---------------------------------------------------------------------------
check('T05', 'Knee angle stays sane and always bends forward', () => {
  let minA = 999;
  let maxA = -999;
  let minCross = 999;
  let maxCross = -999;
  let minForward = 999;
  for (let i = 0; i < 360; i++) {
    const pose = solvePose(phaseState(i / 360));
    for (const leg of [pose.pelican.legNear, pose.pelican.legFar]) {
      const a = kneeAngle(leg.hip, leg.knee, leg.ankle);
      minA = Math.min(minA, a);
      maxA = Math.max(maxA, a);
      // canvas y is down, so a knee in front of the hip->ankle chord gives a
      // consistently negative cross product. The sign must never flip.
      const ux = leg.ankle.x - leg.hip.x;
      const uy = leg.ankle.y - leg.hip.y;
      const vx = leg.knee.x - leg.hip.x;
      const vy = leg.knee.y - leg.hip.y;
      const cross = ux * vy - uy * vx;
      minCross = Math.min(minCross, cross);
      maxCross = Math.max(maxCross, cross);
      minForward = Math.min(minForward, leg.knee.x - (leg.hip.x + leg.ankle.x) / 2);
    }
  }
  return {
    pass: minA > 55 && maxA < 150 && maxCross < 0 && minCross < -1000 && minForward > 2,
    detail: 'knee ' + minA.toFixed(1) + '..' + maxA.toFixed(1) + '° cross ' + minCross.toFixed(0) + '..' + maxCross.toFixed(0) + ' knee forward of chord by ' + minForward.toFixed(1),
    metrics: {minA, maxA, minForward},
  };
});

// ---------------------------------------------------------------------------
// T06 no IK singularity
// ---------------------------------------------------------------------------
check('T06', 'No IK singularity (never fully straight / folded)', () => {
  let minReach = 999;
  let maxReach = 0;
  for (let i = 0; i < 360; i++) {
    const pose = solvePose(phaseState(i / 360));
    for (const leg of [pose.pelican.legNear, pose.pelican.legFar]) {
      const r = vdist(leg.hip, leg.ankle);
      minReach = Math.min(minReach, r);
      maxReach = Math.max(maxReach, r);
    }
  }
  const sum = PELICAN.leg.thigh + PELICAN.leg.shin;
  const diff = Math.abs(PELICAN.leg.thigh - PELICAN.leg.shin);
  return {
    pass: maxReach < sum - 0.5 && minReach > diff + 0.5,
    detail: 'reach ' + minReach.toFixed(2) + '..' + maxReach.toFixed(2) + ' in (' + diff + ',' + sum + ')',
  };
});

// ---------------------------------------------------------------------------
// T07 foot on pedal
// ---------------------------------------------------------------------------
check('T07', 'Webbed feet stay planted on the pedals', () => {
  let worstSole = 0;
  let worstSlip = 0;
  let minToe = 999;
  let maxToe = -999;
  for (let i = 0; i < 240; i++) {
    const pose = solvePose(phaseState(i / 240));
    for (const [legName, platName] of [['legNear', 'pedalPlatformNear'], ['legFar', 'pedalPlatformFar']]) {
      const foot = pose.pelican[legName].foot;
      const plat = pose.bike[platName];
      // sole sits on the platform's top face (0.5 units of "weight" is allowed)
      worstSole = Math.max(worstSole, Math.abs(foot.soleRear.y - plat.topA.y), Math.abs(foot.soleFront.y - plat.topB.y));
      // toe stays within the platform footprint (small overhang allowed)
      const front = Math.max(plat.topA.x, plat.topB.x);
      minToe = Math.min(minToe, foot.toeA.x - front);
      maxToe = Math.max(maxToe, foot.toeA.x - front);
      // ankle keeps an exact offset from the pedal axle
      const dx = pose.pelican[legName].ankle.x - plat.x;
      const dy = pose.pelican[legName].ankle.y - plat.y;
      worstSlip = Math.max(worstSlip, Math.abs(dx - PELICAN.leg.ankleOffset.x), Math.abs(dy - PELICAN.leg.ankleOffset.y));
    }
  }
  return {
    pass: worstSole < 0.6 && worstSlip < 1e-9 && minToe > -1 && maxToe < 8,
    detail: 'sole gap ' + worstSole.toFixed(3) + ' axle offset err ' + worstSlip.toExponential(2) + ' toe overhang ' + minToe.toFixed(2) + '..' + maxToe.toFixed(2),
  };
});

// ---------------------------------------------------------------------------
// T08 ground contact incl. slope
// ---------------------------------------------------------------------------
check('T08', 'Wheels stay on the ground (flat + slope + F1 hill)', () => {
  const track = createRiderTrack({bar2SpeedFactors: {}});
  let worstFlat = 0;
  let worstSlope = 0;
  let worstHill = 0;
  let worstHillAt = 0;
  for (let i = 0; i < 120; i++) {
    const p = i / 120;
    const pose = solvePose(phaseState(p));
    for (const w of [pose.bike.rearWheel, pose.bike.frontWheel]) {
      worstFlat = Math.max(worstFlat, Math.abs(w.y + w.r));
    }
    const slope = -0.18 + (i / 120) * 0.36;
    const localX = 400 + i;
    const tp = transformPose(pose, {localX, groundY: 840, slopeAngle: slope, scale: 1});
    for (const w of [tp.bike.rearWheel, tp.bike.frontWheel]) {
      // contact point = centre + rotated "down" * r
      const cy = w.y + w.r * Math.cos(slope);
      const cx = w.x - w.r * Math.sin(slope);
      const expectedY = 840 + (cx - localX) * Math.tan(slope);
      worstSlope = Math.max(worstSlope, Math.abs(cy - expectedY));
    }
  }
  // F1 hill panel (TEST-B): compare against the real ground curve
  const hillScene = TEST_PANELS[1];
  for (let k = 0; k <= 60; k++) {
    const t = 6.0 + (k / 60) * 5.0;
    const rider = track.riderStateAt(t);
    const view = getPanelRiderView(1, t, hillScene.overrides.groundYAt);
    const pose = pelicanPanelPose({...view, t}, hillScene);
    for (const w of [pose.bike.rearWheel, pose.bike.frontWheel]) {
      // contact point is offset along the slope normal
      const contactY = w.y + w.r * Math.cos(pose.slopeAngle);
      const contactX = w.x - w.r * Math.sin(pose.slopeAngle);
      const g = hillScene.overrides.groundYAt(contactX);
      const d = Math.abs(contactY - g);
      if (d > worstHill) {
        worstHill = d;
        worstHillAt = t;
      }
    }
  }
  return {
    pass: worstFlat < 1e-9 && worstSlope < 0.35 && worstHill < 2.2,
    detail: 'flat ' + worstFlat.toExponential(1) + ' slope ' + worstSlope.toFixed(3) + ' hill ' + worstHill.toFixed(3) + ' @t' + worstHillAt.toFixed(2),
    metrics: {worstHill},
  };
});

// ---------------------------------------------------------------------------
// T09 determinism
// ---------------------------------------------------------------------------
check('T09', 'Deterministic + order independent + input not mutated', () => {
  const phases = [];
  for (let i = 0; i < 40; i++) phases.push(((i * 37) % 40) / 40);
  const forward = phases.map((p) => JSON.stringify(solvePose(Object.freeze(phaseState(p)))));
  const shuffled = [...phases].map((p, i) => [p, i]).sort((a, b) => ((a[0] * 991) % 7) - ((b[0] * 991) % 7));
  const mapF = new Map(phases.map((p, i) => [p, forward[i]]));
  let mismatch = 0;
  for (const [p] of shuffled) {
    const s = JSON.stringify(solvePose(phaseState(p)));
    if (s !== mapF.get(p)) mismatch++;
  }
  const repeat = JSON.stringify(solvePose(phaseState(phases[3]))) === mapF.get(phases[3]);
  const frozen = Object.freeze({...phaseState(0.2)});
  solvePose(frozen);
  return {pass: mismatch === 0 && repeat, detail: 'mismatch ' + mismatch + ' repeat ' + repeat};
});

// ---------------------------------------------------------------------------
// T10 no double slope
// ---------------------------------------------------------------------------
check('T10', 'solvePose never applies slope (no double rotation)', () => {
  const base = solvePose({...phaseState(0.61), slopeAngle: 0, groundY: 0, localX: 0});
  const sloped = solvePose({...phaseState(0.61), slopeAngle: 0.31, groundY: 777, localX: 512});
  const stripMeta = (p) => {
    const q = JSON.parse(JSON.stringify(p));
    delete q.meta;
    delete q.slopeAngle;
    return q;
  };
  const d = maxAbsDiff(stripMeta(base), stripMeta(sloped));
  // a rotated pose would differ by tens of units; only metadata may differ
  return {pass: d.max < 1e-12, detail: 'diff ' + d.max.toExponential(2) + ' at ' + d.where};
});

// ---------------------------------------------------------------------------
// T11 transform parity with F1 + full-field coverage
// ---------------------------------------------------------------------------
check('T11', 'transformPose matches F1 toPanelPose and maps every extra field', () => {
  const pose = solvePose(phaseState(0.13));
  const opts = {localX: 412, groundY: 826, slopeAngle: 0.12, scale: 1.15};
  const mine = transformPose(pose, opts);
  const f1 = toPanelPose(pose, opts);
  let worst = 0;
  const cmpPoint = (a, b) => {
    if (!a || !b) return;
    worst = Math.max(worst, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    if (a.r !== undefined) worst = Math.max(worst, Math.abs(a.r - b.r));
    if (a.angle !== undefined) worst = Math.max(worst, Math.abs(a.angle - b.angle));
  };
  for (const k of ['rearWheel', 'frontWheel', 'crank', 'pedalNear', 'pedalFar', 'seat', 'handlebarGrip']) cmpPoint(mine.bike[k], f1.bike[k]);
  for (const k of ['hip', 'shoulder', 'head', 'beak', 'pouch']) cmpPoint(mine.pelican[k], f1.pelican[k]);
  for (const leg of ['legNear', 'legFar']) for (const k of ['hip', 'knee', 'ankle', 'heel', 'toe']) cmpPoint(mine.pelican[leg][k], f1.pelican[leg][k]);
  for (const k of ['shoulder', 'elbow', 'wrist', 'grip']) cmpPoint(mine.pelican.wingNear[k], f1.pelican.wingNear[k]);
  worst = Math.max(worst, Math.abs(mine.pelican.torso.angle - f1.pelican.torso.angle));
  // extra fields must be rotated+scaled exactly once: compare a known point
  const localP = pose.pelican.body.outline[0];
  const expect = {
    x: opts.localX + (localP.x * opts.scale) * Math.cos(opts.slopeAngle) - (localP.y * opts.scale) * Math.sin(opts.slopeAngle),
    y: opts.groundY + (localP.x * opts.scale) * Math.sin(opts.slopeAngle) + (localP.y * opts.scale) * Math.cos(opts.slopeAngle),
  };
  const gotP = mine.pelican.body.outline[0];
  worst = Math.max(worst, Math.abs(gotP.x - expect.x), Math.abs(gotP.y - expect.y));
  // all numbers in the output must be finite
  let nonFinite = 0;
  walkNumbers(mine, (p, v) => {
    if (!Number.isFinite(v)) nonFinite++;
  });
  return {pass: worst < 1e-9 && nonFinite === 0, detail: 'max diff ' + worst.toExponential(2) + ' nonfinite ' + nonFinite};
});

// ---------------------------------------------------------------------------
// T12 banned APIs
// ---------------------------------------------------------------------------
check('T12', 'No time / random / DOM APIs in src/rig', () => {
  const banned = [
    [/Math\.random/g, 'Math.random'],
    [/new Date|Date\.now/g, 'Date'],
    [/performance\./g, 'performance'],
    [/requestAnimationFrame/g, 'rAF'],
    [/\bwindow\b/g, 'window'],
    [/\bdocument\b/g, 'document'],
    [/localStorage|sessionStorage/g, 'storage'],
    [/eval\(|new Function/g, 'eval'],
    [/process\.env/g, 'process.env'],
  ];
  const dirs = ['src/rig'];
  const offences = [];
  const walkDir = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), {withFileTypes: true})) {
      const rel = d + '/' + e.name;
      if (e.isDirectory()) walkDir(rel);
      else if (e.name.endsWith('.js')) {
        const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        for (const [re, name] of banned) if (re.test(text)) offences.push(rel + ':' + name);
      }
    }
  };
  for (const d of dirs) walkDir(d);
  return {pass: offences.length === 0, detail: offences.slice(0, 6).join(', ')};
});

// ---------------------------------------------------------------------------
// T13 layer separation
// ---------------------------------------------------------------------------
check('T13', 'Diagnostics layer is separate from the clean drawing', () => {
  const neutralSrc = fs.readFileSync(path.join(ROOT, 'src/rig/draw/neutral.js'), 'utf8');
  const pose = solvePose(phaseState(0.42));
  const panel = transformPose(pose, {localX: 500, groundY: 840, slopeAngle: 0, scale: 1});
  const mock = makeMockCtx();
  drawNeutralRider(mock.ctx, panel, {});
  const textOps = mock.ops.filter((o) => o === 'text').length;
  const cleanIsClean = textOps === 0 && mock.bad() === null;
  const importsDiagnostics = /from\s+['"]\.\/diagnostics\.js['"]/.test(neutralSrc);
  // every layer must be drawable on its own
  let layerErrors = 0;
  for (const layer of RIG_LAYERS) {
    mock.reset();
    try {
      drawRigLayer(mock.ctx, panel, layer, {});
      if (mock.bad()) layerErrors++;
    } catch {
      layerErrors++;
    }
  }
  return {
    pass: cleanIsClean && !importsDiagnostics && layerErrors === 0,
    detail: 'clean text ops ' + textOps + ' bad ' + mock.bad() + ' importsDiagnostics ' + importsDiagnostics + ' layerErrors ' + layerErrors + ' layers ' + RIG_LAYERS.length,
  };
});

// ---------------------------------------------------------------------------
// T14 continuity at 60 fps
// ---------------------------------------------------------------------------
check('T14', 'No pose jumps at 60 fps (continuity)', () => {
  const track = createRiderTrack({bar2SpeedFactors: {}});
  let worst = 0;
  let worstJoint = '';
  let prev = null;
  let frames = 0;
  for (let f = 300; f <= 660; f++) {
    const t = f / 60;
    const pose = solvePose(track.riderStateAt(t));
    if (prev) {
      for (const [name, a, b] of [
        ['kneeNear', prev.pelican.legNear.knee, pose.pelican.legNear.knee],
        ['ankleNear', prev.pelican.legNear.ankle, pose.pelican.legNear.ankle],
        ['kneeFar', prev.pelican.legFar.knee, pose.pelican.legFar.knee],
        ['beakTip', prev.pelican.beakDetail.tip, pose.pelican.beakDetail.tip],
        ['wrist', prev.pelican.wingNear.wrist, pose.pelican.wingNear.wrist],
        ['hip', prev.pelican.hip, pose.pelican.hip],
      ]) {
        const d = vdist(a, b);
        if (d > worst) {
          worst = d;
          worstJoint = name + ' @frame ' + f;
        }
      }
    }
    prev = pose;
    frames++;
  }
  return {pass: worst < 6.0, detail: 'max per-frame joint move ' + worst.toFixed(3) + ' units (' + worstJoint + ')', metrics: {frames, worst}};
});

// ---------------------------------------------------------------------------
// T15 full draw + F1 stage integration
// ---------------------------------------------------------------------------
check('T15', 'Full draw + F1 stage integration produces finite geometry', () => {
  const mock = makeMockCtx();
  let maxOps = 0;
  for (const p of [0, 0.17, 0.5, 0.83]) {
    mock.reset();
    const pose = transformPose(solvePose(phaseState(p)), {localX: 500, groundY: 840, slopeAngle: 0.05, scale: 1});
    drawNeutralRider(mock.ctx, pose, {});
    drawRigDiagnostics(mock.ctx, pose, {scale: 1, t: p, fps: 60, frame: 3, totalFrames: 360, timeScale: 1});
    maxOps = Math.max(maxOps, mock.ops.length);
    if (mock.bad()) return {pass: false, detail: mock.bad()};
  }
  // stage integration over a seam crossing
  let stageBad = null;
  let anchorMismatch = 0;
  for (const t of [7.4, 8.0, 10.9, 11.0, 11.2]) {
    mock.reset();
    renderStage(mock.ctx, t, {showHud: false, scenes: PELICAN_PANELS});
    if (mock.bad()) stageBad = 'stage t=' + t + ' ' + mock.bad();
  }
  // same t: both panels must place the same world joints
  for (const t of [10.98, 11.0, 11.02]) {
    const frame = renderStage(mock.ctx, t, {showHud: false, scenes: PELICAN_PANELS});
    const byWorld = new Map();
    for (const panel of frame.visiblePanels || []) {
      const off = panel.index * PITCH;
      const pose = panel.pose;
      // scene draws its own pose; recompute from ctx for comparison
      const ctx = panel.ctx;
      const rigPose = transformPose(solvePose({dist: ctx.dist, pedalPhase: ctx.pedalPhase}), {
        localX: ctx.localX,
        groundY: ctx.groundY,
        slopeAngle: ctx.slopeAngle,
        scale: 1,
      });
      const key = 'knee' + rigPose.pelican.legNear.knee.x.toFixed(6);
      if (!byWorld.has(key)) byWorld.set(key, []);
      byWorld.get(key).push({panel: panel.index, knee: rigPose.pelican.legNear.knee});
    }
    for (const [, arr] of byWorld) {
      if (arr.length > 1) {
        const world = arr.map((a) => ({x: a.knee.x + a.panel * PITCH, y: a.knee.y}));
        for (let i = 1; i < world.length; i++) anchorMismatch = Math.max(anchorMismatch, vdist(world[0], world[i]));
      }
    }
  }
  return {
    pass: !stageBad && anchorMismatch < 1e-6,
    detail: (stageBad || '') + ' draw ops ' + maxOps + ' seam joint diff ' + anchorMismatch.toExponential(2),
  };
});

// ---------------------------------------------------------------------------
// T16 F1 regression (delegated to the frozen F1 suite)
// ---------------------------------------------------------------------------
check('T16', 'F1 stage + timeline regression still passes', () => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/test-timeline.mjs')], {encoding: 'utf8'});
  const ok = /F1 TEST PASS/.test(out);
  const m = out.match(/(\d+)\/(\d+) checks passed/);
  return {pass: ok, detail: m ? m[0] : out.split('\n')[0]};
});

// ---------------------------------------------------------------------------
// T17 solver performance + render cost (informational, still asserted)
// ---------------------------------------------------------------------------
check('T17', 'Solver + neutral draw stay fast enough for 60 fps', () => {
  const n = 600;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) solvePose(phaseState(i / 60));
  const solveMs = (performance.now() - t0) / n;
  const mock = makeMockCtx();
  const pose = transformPose(solvePose(phaseState(0.3)), {localX: 500, groundY: 840, slopeAngle: 0, scale: 1});
  const t1 = performance.now();
  for (let i = 0; i < 100; i++) drawNeutralRider(mock.ctx, pose, {});
  const drawMs = (performance.now() - t1) / 100;
  return {
    pass: solveMs < 3 && drawMs < 20,
    detail: 'solve ' + solveMs.toFixed(3) + ' ms, draw ops ' + drawMs.toFixed(2) + ' ms (mock ctx)',
    metrics: {solveMs, drawMs},
  };
});

// ---------------------------------------------------------------------------
// T18 palette / ergonomics for era artists
// ---------------------------------------------------------------------------
check('T18', 'Palette override + layer subset drawing works', () => {
  const pose = transformPose(solvePose(phaseState(0.2)), {localX: 300, groundY: 700, slopeAngle: 0, scale: 1});
  const mock = makeMockCtx();
  drawNeutralRider(mock.ctx, pose, {palette: {ink: '#000000'}});
  const custom = mock.ops.length;
  mock.reset();
  drawNeutralRider(mock.ctx, pose, {only: ['body', 'head']});
  const subset = mock.ops.length;
  mock.reset();
  drawNeutralRider(mock.ctx, pose, {skip: ['farWing', 'farLeg']});
  const skipped = mock.ops.length;
  return {pass: custom > 100 && subset > 10 && subset < custom && skipped < custom, detail: 'ops full ' + custom + ' subset ' + subset + ' skipped ' + skipped};
});

// ---------------------------------------------------------------------------
const passed = results.filter((r) => r.pass).length;
const report = {
  at: new Date().toISOString(),
  kind: 'f2-rig-tests',
  passed: passed === results.length,
  total: results.length,
  passedCount: passed,
  failedCount: results.length - passed,
  results,
  keyKinds: Object.keys(KEY_KINDS).length,
  layers: RIG_LAYERS,
};
fs.writeFileSync(path.join(REPORT_DIR, 'rig-test-results.json'), JSON.stringify(report, null, 2), 'utf8');
console.log('\n' + (report.passed ? 'F2 RIG TEST PASS: ' : 'F2 RIG TEST FAIL: ') + passed + '/' + results.length + ' checks passed');
if (!report.passed) process.exitCode = 1;
