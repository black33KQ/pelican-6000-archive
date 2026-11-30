// F3 verification suite: the 24 s three-panel slice.
//
//   node scripts/test-f3.mjs
//
// Everything runs headless in Node: the pure track/pose/stage maths plus a strict
// Canvas 2D mock that records the full draw stream. Writes machine-readable
// evidence to reports/F3/f3-test-results.json and exits non-zero on any failure.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  GROUND_Y,
  GUTTER,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PITCH,
  SCENE_DURATION,
  SEAM_MARGIN,
  V_STD,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  BASE_SCALE,
  ZOOM_PULSE_AMPLITUDE,
  ZOOM_PULSE_HALF_WIDTH,
  CAMERA_LAG,
  seamX,
  panelLeft,
} from '../src/kit/constants.js';
import {BIKE} from '../src/rig/constants.js';
import {solvePose} from '../src/rig/pose.js';
import {makeMockCanvas} from './lib/mockCanvas.mjs';
import {
  F3_BAR2_FACTORS,
  F3_CROSS_FRAMES,
  F3_CROSS_TIMES,
  F3_DURATION,
  F3_FPS,
  F3_FRAME_COUNT,
  F3_PANEL_COUNT,
  F3_TRACK,
  F3_WHEEL_R,
  cameraAt3,
  distAt3,
  panelAt,
  pedalPhaseAt3,
  riderAt3,
  speedAt3,
  wheelAngleAt3,
  worldXAt3,
} from '../src/world/f3/track.js';
import {computeF3Frame, renderF3Frame, f3PanelPose} from '../src/world/f3/stage.js';
import {F3_PANELS, F3_STYLES, F3_BAR2_SPAN} from '../src/world/f3/panels.js';
import {F3_HILL, flatGround, makeHillGround, seamZoneDeviation, twoWheelFit} from '../src/world/f3/grounds.js';
import {drawInkRider} from '../src/world/f3/styles/ink.js';
import {drawWireRider} from '../src/world/f3/styles/wire.js';
import {drawSolidRider} from '../src/world/f3/styles/solid.js';

const ROOT = process.cwd();
const OUT = path.resolve('reports/F3');
fs.mkdirSync(OUT, {recursive: true});

const checks = [];
const check = (id, description, fn) => {
  const t0 = process.hrtime.bigint();
  let pass = false;
  let detail = '';
  let metrics = null;
  try {
    const r = fn();
    pass = Boolean(r.pass ?? r);
    detail = r.detail ?? '';
    metrics = r.metrics ?? null;
  } catch (err) {
    pass = false;
    detail = 'THREW ' + (err && err.message ? err.message : String(err));
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  checks.push({id, description, pass, detail, metrics, ms: Math.round(ms * 10) / 10});
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + description + ' (' + Math.round(ms) + 'ms) :: ' + detail);
  return pass;
};

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const f = (v, d = 6) => Number(v).toFixed(d);

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

/** Visit every {x, y} point in a pose tree with its path. */
function walkPoints(node, cb, p = 'pose') {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((v, i) => walkPoints(v, cb, p + '[' + i + ']'));
    return;
  }
  if (Number.isFinite(node.x) && Number.isFinite(node.y) && Object.keys(node).length <= 8) {
    cb(node, p);
  }
  for (const k of Object.keys(node)) {
    if (k === 'x' || k === 'y') continue;
    walkPoints(node[k], cb, p + '.' + k);
  }
}

/** Compare two panel poses in world space (panel-local + panelIndex * PITCH). */
function poseWorldDiff(aPanel, bPanel) {
  const a = [];
  const b = [];
  walkPoints(aPanel.pose, (pt, p) => a.push({p, x: pt.x + aPanel.index * PITCH, y: pt.y}));
  walkPoints(bPanel.pose, (pt, p) => b.push({p, x: pt.x + bPanel.index * PITCH, y: pt.y}));
  if (a.length !== b.length) {
    return {count: 0, max: Infinity, worst: 'point-count ' + a.length + ' vs ' + b.length};
  }
  let max = 0;
  let worst = '';
  for (let i = 0; i < a.length; i++) {
    if (a[i].p !== b[i].p) return {count: a.length, max: Infinity, worst: 'path order ' + a[i].p + ' vs ' + b[i].p};
    const d = Math.max(Math.abs(a[i].x - b[i].x), Math.abs(a[i].y - b[i].y));
    if (d > max) {
      max = d;
      worst = a[i].p;
    }
  }
  return {count: a.length, max, worst};
}

const panelsOf = (frame) => frame.visiblePanels.filter((p) => p.index >= 1 && p.index <= 3);

// ---------------------------------------------------------------------------
// A. time base / contract
// ---------------------------------------------------------------------------
check('F3-01', 'Slice = 3 dead-even panels: 24.000 s = 1440 frames @60 fps; crossings at 8.0/16.0 s = frames 480/960', () => {
  const ok =
    F3_PANEL_COUNT === 3 &&
    F3_DURATION === 24 &&
    F3_FRAME_COUNT === 1440 &&
    F3_FPS === 60 &&
    F3_CROSS_TIMES[0] === 8 &&
    F3_CROSS_TIMES[1] === 16 &&
    F3_CROSS_FRAMES[0] === 480 &&
    F3_CROSS_FRAMES[1] === 960 &&
    (F3_FRAME_COUNT - 1) / F3_FPS === 23.983333333333334;
  return {pass: ok, detail: 'DURATION ' + F3_DURATION + ' frames ' + F3_FRAME_COUNT, metrics: {F3_CROSS_TIMES, F3_CROSS_FRAMES}};
});

check('F3-02', 'World anchors: t=0/8/16/24 sit exactly on seam 1/2/3/4 (one PITCH apart)', () => {
  const anchors = [0, 8, 16, 24].map((t) => ({t, worldX: worldXAt3(t), seam: seamX(t / 8 + 1), panelLeft: panelLeft(panelAt(t))}));
  const maxErr = Math.max(...anchors.map((a) => Math.abs(a.worldX - a.seam)));
  return {pass: maxErr < 1e-9, detail: 'max |worldX - seamX| ' + maxErr.toExponential(2), metrics: anchors};
});

check('F3-03', 'Each 8 s slot covers exactly PITCH=' + PITCH + ' units (total ' + 3 * PITCH + ')', () => {
  const spans = [];
  for (let i = 0; i < 3; i++) spans.push(worldXAt3((i + 1) * 8) - worldXAt3(i * 8));
  const total = worldXAt3(24) - worldXAt3(0);
  const maxErr = Math.max(...spans.map((s) => Math.abs(s - PITCH)), Math.abs(total - 3 * PITCH));
  return {pass: maxErr < 1e-9, detail: 'spans ' + spans.map((s) => f(s, 9)).join(' / ') + ' total ' + f(total, 9), metrics: {spans, total}};
});

check('F3-04', 'Speed returns exactly to V_STD at every panel boundary (0, 8, 16, 24 s) and never negative', () => {
  const boundary = [0, 8, 16, 24].map((t) => ({t, speed: speedAt3(t), ratio: speedAt3(t) / V_STD}));
  const maxErr = Math.max(...boundary.map((b) => Math.abs(b.ratio - 1)));
  let minRatio = Infinity;
  for (let frame = 0; frame <= F3_FRAME_COUNT; frame++) minRatio = Math.min(minRatio, speedAt3(frame / F3_FPS) / V_STD);
  return {pass: maxErr < 1e-9 && minRatio >= 0, detail: 'max |v/V_STD-1| at seams ' + maxErr.toExponential(2) + ' · min ratio over 24 s ' + f(minRatio, 4), metrics: {boundary, minRatio}};
});

check('F3-05', 'worldX is monotonically increasing frame to frame, and no frame step exceeds V_MAX/fps*1.5', () => {
  let minStep = Infinity;
  let maxStep = -Infinity;
  let maxSpeed = 0;
  let worstFrame = -1;
  for (let frame = 1; frame <= F3_FRAME_COUNT; frame++) {
    const a = worldXAt3((frame - 1) / F3_FPS);
    const b = worldXAt3(frame / F3_FPS);
    const step = b - a;
    if (step < minStep) {
      minStep = step;
      worstFrame = frame;
    }
    maxStep = Math.max(maxStep, step);
    maxSpeed = Math.max(maxSpeed, speedAt3(frame / F3_FPS));
  }
  const limit = (maxSpeed / F3_FPS) * 1.5;
  return {
    pass: minStep > 0 && maxStep <= limit,
    detail: 'min step ' + f(minStep, 4) + ' (frame ' + worstFrame + ') · max step ' + f(maxStep, 4) + ' ≤ ' + f(limit, 4),
    metrics: {minStep, maxStep, limit, maxSpeed},
  };
});

check('F3-06', 'Panel 2 bar 2 is exactly x0.200 (plateau, localT 2..6) while panels 1/3 stay x1.000 all the way', () => {
  const plateau = [];
  for (let lt = 2.0; lt <= 6.0 + 1e-9; lt += 0.01) plateau.push(speedAt3(8 + lt) / V_STD);
  const inner = [];
  for (let lt = 2.5; lt <= 5.5; lt += 0.01) inner.push(speedAt3(8 + lt) / V_STD);
  const innerDev = Math.max(...inner.map((v) => Math.abs(v - 0.2)));
  let flatDev = 0;
  for (let t = 0; t < 8; t += 0.05) flatDev = Math.max(flatDev, Math.abs(speedAt3(t) / V_STD - 1));
  for (let t = 16; t < 24; t += 0.05) flatDev = Math.max(flatDev, Math.abs(speedAt3(t) / V_STD - 1));
  return {
    pass: innerDev < 1e-9 && flatDev < 1e-9,
    detail: 'bar2 plateau |s-0.2| max ' + innerDev.toExponential(2) + ' · panel 1/3 |s-1| max ' + flatDev.toExponential(2),
    metrics: {innerDev, flatDev, plateauMin: Math.min(...plateau), plateauMax: Math.max(...plateau)},
  };
});

check('F3-07', 'Panel 2 compensation: bars 1/4 speed up smoothly (peak ≤ 2.45x) and the 8 s travel is still exactly PITCH', () => {
  let peak = 0;
  for (let t = 8; t < 16; t += 0.005) peak = Math.max(peak, speedAt3(t) / V_STD);
  const travel = worldXAt3(16) - worldXAt3(8);
  return {
    pass: peak > 1.2 && peak <= 2.4500001 && Math.abs(travel - PITCH) < 1e-9,
    detail: 'peak ratio ' + f(peak, 4) + ' · panel 2 travel ' + f(travel, 9),
    metrics: {peak, travel},
  };
});

check('F3-08', 'Wheels never slip (angle = dist/60) and the pedal phase is identical at both crossings', () => {
  const crossPhase = [8, 16].map((t) => pedalPhaseAt3(t));
  const mods = crossPhase.map((p) => p - Math.round(p));
  let worst = 0;
  for (let frame = 0; frame < F3_FRAME_COUNT; frame++) {
    const t = frame / F3_FPS;
    const track = riderAt3(t);
    const wheelFromDist = track.dist / BIKE.wheelR;
    worst = Math.max(worst, Math.abs(wheelAngleAt3(t) - wheelFromDist));
    worst = Math.max(worst, Math.abs(track.pedalPhase - track.dist / V_STD));
  }
  const phaseGap = Math.abs((crossPhase[0] % 1) - (crossPhase[1] % 1));
  return {
    pass: worst < 1e-9 && phaseGap < 1e-9 && Math.abs(crossPhase[0] - 8) < 1e-9 && F3_WHEEL_R === BIKE.wheelR,
    detail: 'angle-vs-dist max diff ' + worst.toExponential(2) + ' · phase@8s ' + f(crossPhase[0], 6) + ' phase@16s ' + f(crossPhase[1], 6) + ' · mod gap ' + phaseGap.toExponential(2),
    metrics: {crossPhase, mods, worst, wheelR: F3_WHEEL_R},
  };
});

check('F3-09', 'Crossing zoom pulse: 1.035 exactly at both seams, back to 1.000 outside ±0.4 s', () => {
  const z6 = cameraAt3(8).zoom;
  const z12 = cameraAt3(16).zoom;
  const outside = [3, 6.5, 11, 20, 23].map((t) => cameraAt3(t).zoom);
  const edge = cameraAt3(8.4).zoom;
  return {
    pass:
      Math.abs(z6 - (1 + ZOOM_PULSE_AMPLITUDE)) < 1e-12 &&
      Math.abs(z12 - (1 + ZOOM_PULSE_AMPLITUDE)) < 1e-12 &&
      outside.every((z) => Math.abs(z - 1) < 1e-12) &&
      Math.abs(edge - 1) < 1e-12,
    detail: 'zoom(8) ' + z6 + ' · zoom(16) ' + z12 + ' · outside ' + outside.join(','),
    metrics: {z6, z12, outside, halfWidth: ZOOM_PULSE_HALF_WIDTH},
  };
});

check('F3-10', 'Camera keeps the frozen 0.35 s lag (cameraX = worldX(t-0.35)), so the panel slides right-to-left on screen', () => {
  let worst = 0;
  for (let frame = 60; frame < F3_FRAME_COUNT; frame += 7) {
    const t = frame / F3_FPS;
    worst = Math.max(worst, Math.abs(cameraAt3(t).cameraX - worldXAt3(t - CAMERA_LAG)));
  }
  // Screen-space panel travel over each 8 s slot (must be clearly visible).
  const shifts = [];
  for (let i = 0; i < 3; i++) {
    const t0 = i * 8;
    const t1 = t0 + 8 - 1 / F3_FPS;
    const scale = cameraAt3(t0).scale;
    shifts.push((worldXAt3(t0) - worldXAt3(t1)) * scale);
  }
  const minShift = Math.min(...shifts.map(Math.abs));
  return {
    pass: worst < 1e-9 && minShift > VIEW_WIDTH * 0.4,
    detail: 'lag max diff ' + worst.toExponential(2) + ' · world-to-screen travel per slot ' + shifts.map((s) => Math.round(s)).join(' / ') + ' px',
    metrics: {worst, shifts},
  };
});

// ---------------------------------------------------------------------------
// B. pose / seam equality
// ---------------------------------------------------------------------------
check('F3-11', 'At t=8.000 both panel 1 and panel 2 draw the SAME pose in world space (all points, error 0)', () => {
  const frame = computeF3Frame(8);
  const p1 = frame.visiblePanels.find((p) => p.index === 1);
  const p2 = frame.visiblePanels.find((p) => p.index === 2);
  if (!p1 || !p2) return {pass: false, detail: 'panel 1 or 2 not visible at t=8'};
  const diff = poseWorldDiff(p1, p2);
  const rigGap = Math.abs(p1.pose.meta.dist - p2.pose.meta.dist);
  const originGap = Math.abs(p1.pose.origin.x + p1.index * PITCH - (p2.pose.origin.x + p2.index * PITCH));
  // The reference point is exact (0). Joints differ only by IEEE-754 addition
  // associativity (the same rig point is translated by (PANEL_WIDTH+GUTTER/2)+PITCH vs -GUTTER/2+2*PITCH),
  // so the acceptance bound is 1e-9 panel units = 1e-9 px, i.e. 12 orders of
  // magnitude below a pixel.
  return {
    pass: originGap === 0 && diff.max <= 1e-9 && rigGap === 0 && diff.count > 500,
    detail: 'points ' + diff.count + ' · worldX diff ' + originGap + ' · max joint diff ' + diff.max.toExponential(2) + ' (' + diff.worst + ')',
    metrics: {count: diff.count, max: diff.max, originGap, rigGap},
  };
});

check('F3-12', 'At t=16.000 both panel 2 and panel 3 draw the SAME pose in world space (all points, error 0)', () => {
  const frame = computeF3Frame(16);
  const p2 = frame.visiblePanels.find((p) => p.index === 2);
  const p3 = frame.visiblePanels.find((p) => p.index === 3);
  if (!p2 || !p3) return {pass: false, detail: 'panel 2 or 3 not visible at t=16'};
  const diff = poseWorldDiff(p2, p3);
  const originGap = Math.abs(p2.pose.origin.x + p2.index * PITCH - (p3.pose.origin.x + p3.index * PITCH));
  return {
    pass: originGap === 0 && diff.max <= 1e-9 && diff.count > 500,
    detail: 'points ' + diff.count + ' · worldX diff ' + originGap + ' · max joint diff ' + diff.max.toExponential(2) + ' (' + diff.worst + ')',
    metrics: {count: diff.count, max: diff.max, originGap},
  };
});

check('F3-13', 'Seam zones stay flat: every visible panel within ±1 s of a crossing has groundY=840 and slope=0', () => {
  let worstY = 0;
  let worstSlope = 0;
  for (const cross of F3_CROSS_TIMES) {
    for (let dt = -1.0; dt <= 1.0 + 1e-9; dt += 1 / 60) {
      const frame = computeF3Frame(cross + dt);
      for (const p of panelsOf(frame)) {
        const lx = p.view.localX;
        if (lx <= SEAM_MARGIN || lx >= PANEL_WIDTH - SEAM_MARGIN || lx < 0 || lx > PANEL_WIDTH) {
          worstY = Math.max(worstY, Math.abs(p.view.groundY - GROUND_Y));
          worstSlope = Math.max(worstSlope, Math.abs(p.view.slopeAngle));
        }
      }
    }
  }
  return {
    pass: worstY < 1e-12 && worstSlope < 1e-12,
    detail: 'max |groundY-840| ' + worstY.toExponential(2) + ' · max |slope| ' + worstSlope.toExponential(2),
    metrics: {worstY, worstSlope},
  };
});

check('F3-14', 'Two-wheel ground fit: both tyre contacts stay on the ground curve (panel 2 hill), no floating/penetration', () => {
  let worst = 0;
  let worstT = 0;
  const groundYAt = F3_PANELS[2].overrides.groundYAt;
  for (let t = 8; t < 16; t += 1 / 60) {
    const frame = computeF3Frame(t);
    const p2 = frame.visiblePanels.find((p) => p.index === 2);
    if (!p2) continue;
    const s = p2.pose.slopeAngle;
    for (const w of [p2.pose.bike.rearWheel, p2.pose.bike.frontWheel]) {
      const cx = w.x - Math.sin(s) * w.r;
      const cy = w.y + Math.cos(s) * w.r;
      const gap = Math.abs(cy - groundYAt(cx));
      if (gap > worst) {
        worst = gap;
        worstT = t;
      }
    }
  }
  return {
    pass: worst <= 0.25,
    detail: 'max tyre-to-curve gap ' + f(worst, 4) + ' units at t ' + f(worstT, 3) + ' (hill Δh ' + F3_HILL.height + ')',
    metrics: {worst, worstT},
  };
});

check('F3-15', 'Slope applied exactly once (two-wheel secant in transformPose); wheel angle from dist/60, never from ctx.slopeAngle', () => {
  const t = 10;
  const frame = computeF3Frame(t);
  const p2 = frame.visiblePanels.find((p) => p.index === 2);
  if (!p2) return {pass: false, detail: 'panel 2 not visible'};
  const rider = riderAt3(t);
  const rig = solvePose(rider);
  const secant = twoWheelFit(F3_PANELS[2].overrides.groundYAt, rider.worldX - 2 * PITCH);
  const TAU = Math.PI * 2;
  const wrap = (a) => ((a % TAU) + TAU) % TAU;
  const expected = wrap(rider.dist / BIKE.wheelR);
  const got = wrap(p2.pose.bike.rearWheel.angle - p2.pose.slopeAngle);
  const angleDiff = Math.min(Math.abs(got - expected), TAU - Math.abs(got - expected));
  const slopeOk = Math.abs(p2.pose.slopeAngle - secant.slopeAngle) < 1e-12 && p2.pose.slopeAngle !== p2.view.slopeAngle;
  // On flat ground the two slopes must agree exactly (seam safety).
  const flat = computeF3Frame(8);
  const flatOk = flat.visiblePanels.every((p) => p.pose.slopeAngle === 0 && p.view.slopeAngle === 0);
  return {
    pass: Math.abs(rig.slopeAngle) === 0 && slopeOk && flatOk && angleDiff < 1e-9,
    detail:
      'solvePose slope ' + rig.slopeAngle + ' · pose slope (secant) ' + f(p2.pose.slopeAngle, 6) +
      ' vs ctx tangent ' + f(p2.view.slopeAngle, 6) + ' · wheel angle diff ' + angleDiff.toExponential(2) + ' · seam slopes 0',
    metrics: {angleDiff, poseSlope: p2.pose.slopeAngle, ctxSlope: p2.view.slopeAngle},
  };
});

check('F3-16', 'Ground functions: panels 1/3 flat, panel 2 exactly 840 in both seam zones with a C1 hill crest', () => {
  const g1 = F3_PANELS[1].overrides.groundYAt;
  const g2 = F3_PANELS[2].overrides.groundYAt;
  const g3 = F3_PANELS[3].overrides.groundYAt;
  const flat = (g) => {
    let worst = 0;
    for (let x = -200; x <= PANEL_WIDTH + 200; x += 1) worst = Math.max(worst, Math.abs(g(x) - GROUND_Y));
    return worst;
  };
  const seamDev2 = seamZoneDeviation(g2, 1);
  const crest = g2((F3_HILL.start + F3_HILL.end) / 2);
  const edgeSlope = Math.abs((g2(F3_HILL.start + 0.5) - g2(F3_HILL.start - 0.5)) / 1);
  return {
    pass: flat(g1) === 0 && flat(g3) === 0 && seamDev2 === 0 && Math.abs(crest - (GROUND_Y - F3_HILL.height)) < 1e-9 && edgeSlope < 0.02,
    detail: 'flat dev ' + flat(g1) + '/' + flat(g3) + ' · seam dev ' + seamDev2 + ' · crest ' + f(crest, 3) + ' · edge slope ' + f(edgeSlope, 5),
    metrics: {crest, seamDev2, edgeSlope},
  };
});

check('F3-17', 'Ground is continuous across every seam (panel right edge = next panel left edge = 840)', () => {
  const rows = [];
  for (let k = 1; k <= 3; k++) {
    const left = F3_PANELS[k].overrides.groundYAt(PANEL_WIDTH);
    const right = k < 3 ? F3_PANELS[k + 1].overrides.groundYAt(0) : GROUND_Y;
    rows.push({k, left, right, gap: Math.abs(left - right)});
  }
  const worst = Math.max(...rows.map((r) => r.gap));
  return {pass: worst === 0, detail: 'max edge gap ' + worst, metrics: rows};
});

check('F3-18', 'Panel declarations match the track: slots 1..3, bar2SpeedFactor 1.0/0.2/1.0, standard camera overrides', () => {
  const declared = [1, 2, 3].map((k) => F3_PANELS[k].overrides.bar2SpeedFactor);
  const trackFactors = [1, 2, 3].map((k) => F3_TRACK.factors[k]);
  const cam = [1, 2, 3].map((k) => F3_PANELS[k].overrides.cameraAt());
  const ids = [1, 2, 3].map((k) => F3_PANELS[k].id);
  const ok =
    declared.every((d, i) => d === trackFactors[i]) &&
    declared[0] === 1 && declared[1] === 0.2 && declared[2] === 1 &&
    cam.every((c) => c.zoom === 1 && c.offsetX === 0 && c.offsetY === 0) &&
    ids.join(',') === 'F3-P1,F3-P2,F3-P3' &&
    F3_PANELS[0] === null &&
    F3_STYLES.length === 3;
  return {pass: ok, detail: 'declared ' + declared.join('/') + ' · track ' + trackFactors.join('/') + ' · ids ' + ids.join(','), metrics: {declared, trackFactors}};
});

check('F3-19', 'Every visible panel is clipped to its own rect before drawing (left-old / right-new by construction)', () => {
  const mock = makeMockCanvas();
  renderF3Frame(mock.ctx, 8, {showHud: true, fps: 60, frame: 480, totalFrames: 1440});
  const frame = computeF3Frame(8);
  // The stage's per-panel clip is always followed by translate (clip -> local space).
  let stageClips = 0;
  for (let i = 0; i < mock.ops.length - 1; i++) {
    if (mock.ops[i].startsWith('clip') && mock.ops[i + 1].startsWith('translate')) stageClips++;
  }
  const anyClips = mock.ops.filter((o) => o.startsWith('clip')).length;
  return {
    pass: stageClips === frame.visiblePanels.length && stageClips >= 2,
    detail: 'visible panels ' + frame.visiblePanels.length + ' · stage clip->translate ops ' + stageClips + ' · all clip ops (incl. scene) ' + anyClips,
    metrics: {stageClips, anyClips, panels: frame.visiblePanels.map((p) => p.index)},
  };
});

// ---------------------------------------------------------------------------
// C. styles
// ---------------------------------------------------------------------------
check('F3-20', 'Three styles produce clearly different draw streams for the same pose', () => {
  const frame = computeF3Frame(9);
  const p2 = frame.visiblePanels.find((p) => p.index === 2);
  const pose = p2.pose;
  const draw = (fn) => {
    const m = makeMockCanvas();
    fn(m.ctx, pose, {paper: '#F7F0E3'});
    return {hash: sha(m.digest()), ops: m.ops.length, text: m.textOps(), bad: m.bad(), bal: m.balance()};
  };
  const solid = draw(drawSolidRider);
  const ink = draw(drawInkRider);
  const wire = draw(drawWireRider);
  const hashes = new Set([solid.hash, ink.hash, wire.hash]);
  return {
    pass: hashes.size === 3 && [solid, ink, wire].every((r) => r.bad === null && r.bal === 0 && r.ops > 300),
    detail: 'ops solid ' + solid.ops + ' / ink ' + ink.ops + ' / wire ' + wire.ops + ' · distinct ' + (hashes.size === 3),
    metrics: {solid, ink, wire},
  };
});

check('F3-21', 'Style layers only read the shared pose (no solver, no track, no time)', () => {
  const dir = path.join(ROOT, 'src/world/f3/styles');
  const files = fs.readdirSync(dir).filter((n) => n.endsWith('.js'));
  const banned = [/solvePose/, /transformPose/, /pedalPhase/, /worldX/, /\.dist\b/, /riderTrack/, /performance\./, /Date\b/, /Math\.random/];
  const offences = [];
  for (const name of files) {
    const src = fs.readFileSync(path.join(dir, name), 'utf8');
    for (const re of banned) if (re.test(src)) offences.push(name + ':' + re);
  }
  return {pass: offences.length === 0, detail: files.length + ' style files · offences ' + (offences.join(', ') || 'none'), metrics: {files}};
});

/** Deep-translate every point / segment of a pose (keeps all other fields). */
function translatePose(node, dx, dy) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map((v) => translatePose(v, dx, dy));
  if (
    Number.isFinite(node.x1) && Number.isFinite(node.y1) &&
    Number.isFinite(node.x2) && Number.isFinite(node.y2)
  ) {
    return {...node, x1: node.x1 + dx, y1: node.y1 + dy, x2: node.x2 + dx, y2: node.y2 + dy};
  }
  const out = {};
  for (const k of Object.keys(node)) out[k] = translatePose(node[k], dx, dy);
  if (Number.isFinite(node.x) && Number.isFinite(node.y)) {
    out.x = node.x + dx;
    out.y = node.y + dy;
  }
  return out;
}

const NUM_RE = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;

check('F3-22', 'Each style is pose-driven: translate the pose by (dx,dy) and every drawn coordinate moves by exactly that', () => {
  const frame = computeF3Frame(9);
  const pose = frame.visiblePanels.find((p) => p.index === 2).pose;
  const dx = 137.5;
  const dy = -42.25;
  const shifted = translatePose(pose, dx, dy);
  const results = {};
  for (const [name, fn] of [
    ['solid', drawSolidRider],
    ['ink', drawInkRider],
    ['wire', drawWireRider],
  ]) {
    const a = makeMockCanvas();
    fn(a.ctx, pose, {paper: '#F7F0E3'});
    const b = makeMockCanvas();
    fn(b.ctx, shifted, {paper: '#F7F0E3'});
    const sameOps = a.ops.length === b.ops.length;
    let badDeltas = 0;
    let compared = 0;
    if (sameOps) {
      for (let i = 0; i < a.ops.length; i++) {
        const na = a.ops[i].match(NUM_RE) ?? [];
        const nb = b.ops[i].match(NUM_RE) ?? [];
        if (na.length !== nb.length) {
          badDeltas++;
          continue;
        }
        for (let j = 0; j < na.length; j++) {
          const d = Number(nb[j]) - Number(na[j]);
          compared++;
          if (Math.abs(d) > 1e-9 && Math.abs(d - dx) > 1e-9 && Math.abs(d - dy) > 1e-9) badDeltas++;
        }
      }
    }
    results[name] = {sameOps, ops: a.ops.length, compared, badDeltas, clean: a.bad() === null && b.bad() === null};
  }
  const ok = Object.values(results).every((r) => r.sameOps && r.badDeltas === 0 && r.clean && r.compared > 3000);
  return {pass: ok, detail: 'shift probe ' + JSON.stringify(results), metrics: results};
});

check('F3-23', 'No banned APIs in any F3 source (time / random / DOM / storage / eval / env)', () => {
  const roots = ['src/world/f3', 'src/main/F3Stage.tsx'];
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
    [/frameCount/g, 'frameCount'],
  ];
  const offences = [];
  const walk = (rel) => {
    const abs = path.join(ROOT, rel);
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(abs, {withFileTypes: true})) walk(rel + '/' + e.name);
    } else if (/\.(js|tsx|ts)$/.test(rel)) {
      // Scan code, not prose: comments are stripped first so a comment that
      // mentions "time window" cannot raise a false positive.
      const src = fs
        .readFileSync(abs, 'utf8')
        .replaceAll(/\/\*[\s\S]*?\*\//g, '')
        .replaceAll(/(^|[^:])\/\/.*$/gm, '$1');
      for (const [re, name] of banned) if (re.test(src)) offences.push(rel + ':' + name);
    }
  };
  for (const r of roots) walk(r);
  return {pass: offences.length === 0, detail: 'offences ' + (offences.join(', ') || 'none'), metrics: {offences}};
});

check('F3-24', 'Style output is a pure function of the pose (identical stream twice; no time or RNG state)', () => {
  const frame = computeF3Frame(9);
  const pose = frame.visiblePanels.find((p) => p.index === 2).pose;
  const run = () => {
    const m = makeMockCanvas();
    drawInkRider(m.ctx, pose, {paper: '#F7F0E3'});
    return sha(m.digest());
  };
  const a = run();
  const b = run();
  const c = (() => {
    const m = makeMockCanvas();
    drawWireRider(m.ctx, pose, {});
    return sha(m.digest());
  })();
  return {pass: a === b && a !== c, detail: 'ink hash ' + a.slice(0, 16) + ' (twice equal ' + (a === b) + ') wire ' + c.slice(0, 16)};
});

// ---------------------------------------------------------------------------
// D. determinism / stage
// ---------------------------------------------------------------------------
const PROBE_T = [0.0, 1.5, 4.25, 7.9, 8.0, 9.75, 12.0, 15.5, 16.0, 16.5, 20.0, 23.9833];

check('F3-25', 'Deterministic: 12 probe times render identically in ascending, shuffled and repeated order', () => {
  const render = (t) => {
    const m = makeMockCanvas();
    renderF3Frame(m.ctx, t, {showHud: true, fps: 60, frame: Math.round(t * 60), totalFrames: 1440});
    return {hash: sha(m.digest()), bad: m.bad(), bal: m.balance()};
  };
  const asc = PROBE_T.map(render);
  const shuffled = [7, 2, 10, 0, 5, 11, 3, 8, 1, 9, 4, 6].map((i) => render(PROBE_T[i]));
  const again = PROBE_T.map(render);
  const order = [7, 2, 10, 0, 5, 11, 3, 8, 1, 9, 4, 6];
  const matchShuffled = order.every((idx, pos) => shuffled[pos].hash === asc[idx].hash);
  const matchAgain = again.every((r, i) => r.hash === asc[i].hash);
  const clean = [...asc, ...shuffled, ...again].every((r) => r.bad === null && r.bal === 0);
  return {
    pass: matchShuffled && matchAgain && clean,
    detail: 'asc==' + matchAgain + ' shuffled==' + matchShuffled + ' clean=' + clean + ' · frames ' + asc.length * 3,
    metrics: {matches: matchShuffled && matchAgain, clean},
  };
});

check('F3-26', 'No leaked canvas state: save/restore balanced and depth bounded on every probe frame', () => {
  let maxDepth = 0;
  let badBalance = 0;
  for (let frame = 0; frame < F3_FRAME_COUNT; frame += 13) {
    const m = makeMockCanvas();
    renderF3Frame(m.ctx, frame / F3_FPS, {showHud: true, fps: 60, frame, totalFrames: 1440});
    if (m.balance() !== 0 || m.bad() !== null) badBalance++;
    maxDepth = Math.max(maxDepth, m.maxDepth());
  }
  return {pass: badBalance === 0 && maxDepth < 60, detail: 'frames 111 · bad ' + badBalance + ' · max save depth ' + maxDepth, metrics: {maxDepth, badBalance}};
});

check('F3-27', 'Panel bottom stays above the HUD bar even at peak zoom (1.035)', () => {
  const cam = cameraAt3(8);
  const top = VIEW_HEIGHT / 2 - 500 * cam.scale;
  const bottom = top + PANEL_HEIGHT * cam.scale;
  const hudTop = 1028;
  return {
    pass: bottom <= hudTop && top >= 0,
    detail: 'panel top ' + f(top, 1) + ' px · bottom ' + f(bottom, 1) + ' px ≤ HUD ' + hudTop + ' px (zoom ' + cam.zoom + ')',
    metrics: {top, bottom, hudTop, scale: cam.scale, baseScale: BASE_SCALE},
  };
});

check('F3-28', 'Frame <-> time mapping is exact at 60 fps and both crossings are integer frames', () => {
  const rows = F3_CROSS_TIMES.map((t) => ({t, frame: t * F3_FPS, integer: Number.isInteger(t * F3_FPS)}));
  const last = {frame: F3_FRAME_COUNT - 1, t: (F3_FRAME_COUNT - 1) / F3_FPS};
  return {
    pass: rows.every((r) => r.integer) && Math.abs(last.t - 23.9833333333) < 1e-9,
    detail: rows.map((r) => 't ' + r.t + ' -> frame ' + r.frame).join(' · ') + ' · last frame ' + last.frame + ' @ ' + f(last.t, 6) + ' s',
    metrics: {rows, last},
  };
});

check('F3-29', 'One full frame (panels + all three styles + HUD) renders without error in reasonable time', () => {
  const times = [480, 720, 960];
  const samples = [];
  for (const frame of times) {
    const m = makeMockCanvas();
    const t0 = process.hrtime.bigint();
    renderF3Frame(m.ctx, frame / F3_FPS, {showHud: true, fps: 60, frame, totalFrames: 1440});
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    samples.push({frame, ms: Math.round(ms * 10) / 10, ops: m.ops.length, bad: m.bad()});
  }
  const worst = Math.max(...samples.map((s) => s.ms));
  return {
    pass: samples.every((s) => s.bad === null) && worst < 500,
    detail: samples.map((s) => 'f' + s.frame + ' ' + s.ms + 'ms/' + s.ops + ' ops').join(' · '),
    metrics: {samples, worst},
  };
});

check('F3-30', 'Trajectory CSV (if present) has 1440 rows, the required columns and monotonic worldX', () => {
  const file = path.join(OUT, 'trajectory-24s.csv');
  if (!fs.existsSync(file)) return {pass: true, detail: 'CSV not generated in this run (render-f3.mjs --steps csv)'};
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  const head = lines[0].split(',');
  const required = ['frame', 't', 'activePanel', 'localT', 'worldX', 'cameraX', 'zoom', 'speed', 'travelDist', 'pedalPhase', 'wheelAngle'];
  const missing = required.filter((c) => !head.includes(c));
  const rows = lines.slice(1).map((l) => l.split(','));
  const idx = (name) => head.indexOf(name);
  let mono = true;
  for (let i = 1; i < rows.length; i++) {
    if (Number(rows[i][idx('worldX')]) < Number(rows[i - 1][idx('worldX')])) mono = false;
  }
  const panelSeq = [...new Set(rows.map((r) => r[idx('activePanel')]))].join(',');
  return {
    pass: lines.length - 1 === F3_FRAME_COUNT && missing.length === 0 && mono && panelSeq === '1,2,3',
    detail: 'rows ' + (lines.length - 1) + ' · missing ' + (missing.join(',') || 'none') + ' · monotonic ' + mono + ' · panels ' + panelSeq,
    metrics: {rows: lines.length - 1, columns: head.length, panelSeq},
  };
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
const passed = checks.filter((c) => c.pass).length;
const summary = {
  at: new Date().toISOString(),
  suite: 'F3 three-panel cross-frame slice',
  passed,
  total: checks.length,
  checks,
  keyMetrics: {
    bar2SpanLocalX: F3_BAR2_SPAN,
    totalWorldTravel: worldXAt3(24) - worldXAt3(0),
    crossings: F3_CROSS_TIMES,
    styles: F3_STYLES,
  },
};
fs.writeFileSync(path.join(OUT, 'f3-test-results.json'), JSON.stringify(summary, null, 2), 'utf8');
console.log('');
console.log('F3 TEST ' + (passed === checks.length ? 'PASS' : 'FAIL') + ': ' + passed + '/' + checks.length + ' checks passed');
if (passed !== checks.length) process.exitCode = 1;
