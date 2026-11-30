// F1 timeline / worldX / ground / pose-alignment verification.
// Writes machine-readable evidence under reports/F1/ and exits non-zero on any
// failed assertion. This is a real test, not a "file exists" check.
import fs from 'node:fs';
import path from 'node:path';
import {
  BAR_SECONDS,
  BASE_SCALE,
  BPM,
  CROSS_COUNT,
  DEMO_DURATION,
  DEMO_START,
  FIRST_CROSS_TIME,
  GROUND_Y,
  GUTTER,
  OUTRO_DURATION,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PITCH,
  SCENE_DURATION,
  SEAM_MARGIN,
  TOTAL_DURATION,
  V_STD,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  panelLeft,
  seamX,
} from '../src/kit/constants.js';
import {
  getSectionSpans,
  getTimelineState,
  sectionAt,
  tCross,
} from '../src/beat/timeline.js';
import {
  cameraAt,
  groundSlopeAt,
  panelSpeedArea,
  riderStateAt,
  speedAt,
  worldXAt,
} from '../src/world/riderTrack.js';
import {computeStageFrame, poseWorldAnchors} from '../src/world/stageRenderer.js';
import {TEST_PANELS} from '../src/world/testPanels/index.js';

const OUT = path.resolve('reports/F1');
fs.mkdirSync(OUT, {recursive: true});

const checks = [];
const check = (id, description, pass, observed, expected = true, note = '') => {
  checks.push({id, description, pass: Boolean(pass), observed, expected, note});
  return pass;
};
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const fmt = (v, d = 6) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);

function compareAnchors(a, b) {
  const keys = Object.keys(a);
  let max = 0;
  let worst = null;
  for (const key of keys) {
    if (!a[key] || !b[key]) continue;
    const dx = Math.abs(a[key].x - b[key].x);
    const dy = Math.abs(a[key].y - b[key].y);
    const d = Math.max(dx, dy);
    if (d > max) {
      max = d;
      worst = key;
    }
  }
  return {max, worst};
}

// ---------------------------------------------------------------------------
// 1. Constants / spans
// ---------------------------------------------------------------------------
// v3.0 (3:2 · 8 s): PANEL_WIDTH 1500 / PANEL_HEIGHT 1000, PITCH 1510.
check('C01', 'PANEL_WIDTH=1500/PANEL_HEIGHT=1000/GUTTER=10/PITCH=1510/GROUND_Y=840/SEAM_MARGIN=120',
  PANEL_WIDTH === 1500 && PANEL_HEIGHT === 1000 && GUTTER === 10 && PITCH === PANEL_WIDTH + GUTTER &&
    GROUND_Y === 840 && SEAM_MARGIN === 120,
  {PANEL_WIDTH, PANEL_HEIGHT, GUTTER, PITCH, GROUND_Y, SEAM_MARGIN});
check('C02', 'BPM=120, beat=0.5s, bar=2s, scene=8s, total=177s',
  BPM === 120 && BAR_SECONDS === 2 && SCENE_DURATION === 8 && TOTAL_DURATION === 177,
  {BPM, BAR_SECONDS, SCENE_DURATION, TOTAL_DURATION});
check('C03', 'V_STD = PITCH/8', close(V_STD, PITCH / 8, 1e-12), V_STD, PITCH / 8);
check('C04', 'View is 1920x1080; BASE_SCALE = 0.87*1080/1000',
  VIEW_WIDTH === 1920 && VIEW_HEIGHT === 1080 && close(BASE_SCALE, 0.9396, 1e-12),
  {VIEW_WIDTH, VIEW_HEIGHT, BASE_SCALE});

const spans = getSectionSpans();
const spanSum = spans.reduce((s, x) => s + (x.end - x.start), 0);
check('C05', '22 sections (intro + 20 scenes + outro); durations sum to 177',
  spans.length === 22 && close(spanSum, TOTAL_DURATION, 1e-12),
  {count: spans.length, sum: spanSum, ids: spans.map((s) => s.id)});
check('C06', 'Section order and boundaries 0,5,13,...,165,177',
  spans[0].start === 0 && spans[0].end === 5 && spans[1].start === 5 &&
    spans[spans.length - 1].start === 165 && spans[spans.length - 1].end === 177,
  spans.map((s) => [s.id, s.start, s.end]));

// ---------------------------------------------------------------------------
// 2. 21 crossings on strong beats
// ---------------------------------------------------------------------------
const crossingRows = [];
for (let k = 1; k <= CROSS_COUNT; k++) {
  const tc = tCross(k);
  const st = getTimelineState(tc);
  const expectedSection = k === 21 ? 'outro' : `S${String(k).padStart(2, '0')}`;
  const row = {
    k,
    t: tc,
    oddInteger: Number.isInteger(tc) && tc % 2 === 1,
    section: st.activeSection,
    expectedSection,
    sceneIndex: st.sceneIndex,
    localT: st.localT,
    isDownbeat: st.isDownbeat,
    downbeatPulse: st.downbeatPulse,
    crossingIndex: st.crossingIndex,
    worldX: worldXAt(tc),
    seamX: seamX(k),
    speed: speedAt(tc),
    pedalPhase: riderStateAt(tc).pedalPhase,
    frame30: tc * 30,
    frame60: tc * 60,
  };
  crossingRows.push(row);
}
check('T01', 'All 21 tCross are odd integer seconds',
  crossingRows.every((r) => r.oddInteger), crossingRows.map((r) => r.t));
check('T02', 'All 21 crossings are on downbeats with pulse=1',
  crossingRows.every((r) => r.isDownbeat && close(r.downbeatPulse, 1, 1e-12)),
  crossingRows.map((r) => [r.k, r.t, r.isDownbeat, r.downbeatPulse]));
check('T03', 'Boundary belongs to the section on the right (incl. outro at 165)',
  crossingRows.every((r) => r.section === r.expectedSection && r.localT === 0 && r.crossingIndex === r.k),
  crossingRows.map((r) => [r.k, r.section, r.localT, r.crossingIndex]));
check('T04', 'tCross(1..21) = 5,13,...,165',
  crossingRows.every((r, i) => r.t === 5 + 8 * i), crossingRows.map((r) => r.t));

// Frame alignment at 30 and 60 fps.
const beatTimes = [];
for (let i = 0; i <= 354; i++) beatTimes.push(i * 0.5);
const frameAlign30 = beatTimes.every((t) => close(t * 30, Math.round(t * 30), 1e-9));
const frameAlign60 = beatTimes.every((t) => close(t * 60, Math.round(t * 60), 1e-9));
check('T05', 'Every 0.5s beat is an integer frame at 30 and 60 fps',
  frameAlign30 && frameAlign60, {frameAlign30, frameAlign60});
check('T06', 'All 21 crossings align to integer 30/60 frames',
  crossingRows.every((r) => close(r.frame30, Math.round(r.frame30), 1e-9) && close(r.frame60, Math.round(r.frame60), 1e-9)),
  crossingRows.map((r) => [r.k, r.frame30, r.frame60]));
check('T07', 'Demo 6s window 8..14 starts/ends on integer frames at 30/60',
  close(DEMO_START * 30, Math.round(DEMO_START * 30), 1e-9) &&
    close((DEMO_START + DEMO_DURATION) * 30, Math.round((DEMO_START + DEMO_DURATION) * 30), 1e-9) &&
    close(DEMO_START * 60, Math.round(DEMO_START * 60), 1e-9) &&
    close((DEMO_START + DEMO_DURATION) * 60, Math.round((DEMO_START + DEMO_DURATION) * 60), 1e-9),
  {start30: DEMO_START * 30, end30: (DEMO_START + DEMO_DURATION) * 30, start60: DEMO_START * 60});

// Boundary probes.
const boundaryCases = [
  [4.999999, 'intro', 0],
  [5.000001, 'S01', 1],
  [12.999999, 'S01', 1],
  [13.000001, 'S02', 2],
  [164.999999, 'S20', 20],
  [165.000001, 'outro', 21],
  [176.999999, 'outro', 21],
  [177, 'outro', 21],
];
const boundaryObserved = boundaryCases.map(([t, sec, idx]) => {
  const st = getTimelineState(t);
  return {t, section: st.activeSection, sceneIndex: st.sceneIndex, localT: st.localT,
    pass: st.activeSection === sec && st.sceneIndex === idx};
});
check('T08', 'sectionAt/getTimelineState boundary probes', boundaryObserved.every((r) => r.pass), boundaryObserved);
const terminal = getTimelineState(177);
check('T09', 't=177 terminal state: outro/localT=12/bar=88/beatInBar=5/no downbeat',
  terminal.activeSection === 'outro' && terminal.localT === 12 && terminal.bar === 88 &&
    terminal.beatInBar === 5 && terminal.isDownbeat === false && terminal.downbeatPulse === 0,
  terminal);

// Local bars for each scene.
let localBarsOk = true;
const localBarRows = [];
for (let k = 1; k <= 20; k++) {
  for (let b = 0; b < 4; b++) {
    const t = tCross(k) + b * 2;
    const st = getTimelineState(t);
    const pass = st.activeSection === `S${String(k).padStart(2, '0')}` && st.localBar === b + 1 &&
      st.localT === b * 2 && st.isDownbeat;
    if (!pass) localBarsOk = false;
    localBarRows.push({k, t, localBar: st.localBar, localT: st.localT, isDownbeat: st.isDownbeat, pass});
  }
}
check('T10', 'Each panel has local bars 1/2/3/4 starting on strong beats at localT 0/2/4/6',
  localBarsOk, localBarRows.filter((r) => !r.pass).slice(0, 10));

// ---------------------------------------------------------------------------
// 3. worldX / speed / distance
// ---------------------------------------------------------------------------
const crossingErr = crossingRows.map((r) => Math.abs(r.worldX - r.seamX));
check('W01', 'worldX(tCross(k)) = seamX(k) for all 21 crossings (<=1e-6)',
  crossingErr.every((e) => e <= 1e-6), {maxError: Math.max(...crossingErr)});

const seamSpeeds = [];
for (let k = 1; k <= 21; k++) {
  const tc = tCross(k);
  for (const [label, t] of [['left', tc - 1e-6], ['at', tc], ['right', tc + 1e-6]]) {
    seamSpeeds.push({k, label, speed: speedAt(t), err: Math.abs(speedAt(t) - V_STD) / V_STD});
  }
}
check('W02', 'Speed at every crossing (both limits) is V_STD within 1%',
  seamSpeeds.every((r) => r.err <= 0.01), {maxRelError: Math.max(...seamSpeeds.map((r) => r.err))});

const perPanelDistance = [];
for (let k = 1; k <= 20; k++) {
  const d = worldXAt(tCross(k + 1)) - worldXAt(tCross(k));
  perPanelDistance.push({k, distance: d, error: Math.abs(d - PITCH)});
}
check('W03', 'Every 8s scene covers exactly PITCH=' + PITCH + ' world units',
  perPanelDistance.every((r) => r.error <= 1e-6), {maxError: Math.max(...perPanelDistance.map((r) => r.error))});
// Intro travels seamX(1) - INTRO_START_X = 1505 - 300 = 1205 units (3:2 baseline).
const introDistance = seamX(1) - 300;
check('W04', 'Intro covers seamX(1)-300 = ' + introDistance + ' units and ends at seam 1; outro covers 12*V_STD = 1.5*PITCH in 12s',
  close(worldXAt(5), seamX(1), 1e-9) &&
    close(worldXAt(5) - worldXAt(0), introDistance, 1e-9) &&
    close(worldXAt(177) - worldXAt(165), OUTRO_DURATION * V_STD, 1e-9) &&
    close(OUTRO_DURATION * V_STD, 1.5 * PITCH, 1e-9),
  {intro: worldXAt(5) - worldXAt(0), introExpected: introDistance, outro: worldXAt(177) - worldXAt(165)});

// Speed area normalization for representative factors.
const factorAreas = [0, 0.25, 0.5, 0.75, 1, 1.25, 2].map((f) => ({f, area: panelSpeedArea(f)}));
check('W05', 'Normalized speed area is exactly 1 for factors 0..2',
  factorAreas.every((r) => close(r.area, 1, 1e-9)), factorAreas);

// Dense speed sampling and monotonicity at 30/60.
const denseDt = 0.001;
const dense = [];
for (let t = 0; t <= TOTAL_DURATION + 1e-12; t += denseDt) {
  dense.push({t, x: worldXAt(t), v: speedAt(t)});
}
let maxSpeed = 0;
let monotone = true;
let maxAccelJump = 0;
let prevV = dense[0].v;
for (const s of dense) {
  if (s.v > maxSpeed) maxSpeed = s.v;
  if (s.v < -1e-9) monotone = false;
  maxAccelJump = Math.max(maxAccelJump, Math.abs(s.v - prevV));
  prevV = s.v;
}
check('W06', 'Dense sampling: speed never negative; worldX monotone', monotone, {maxSpeed});

const frameChecks = [];
for (const fps of [30, 60]) {
  const n = Math.ceil(TOTAL_DURATION * fps);
  let monotoneFrames = true;
  let maxDelta = 0;
  let minDelta = Infinity;
  let prev = worldXAt(0);
  for (let i = 1; i <= n; i++) {
    const t = Math.min(TOTAL_DURATION, i / fps);
    const x = worldXAt(t);
    const d = x - prev;
    if (d < -1e-9) monotoneFrames = false;
    if (d > maxDelta) maxDelta = d;
    if (d < minDelta) minDelta = d;
    prev = x;
  }
  const limit = (maxSpeed / fps) * 1.5;
  const pass = monotoneFrames && maxDelta <= limit + 1e-9;
  frameChecks.push({fps, frames: n, monotone: monotoneFrames, maxDelta, minDelta, limit, pass});
}
check('W07', 'Per-frame worldX delta >=0 and <= V_MAX/fps*1.5 at 30/60 fps',
  frameChecks.every((r) => r.pass), frameChecks);
check('W08', 'Max observed speed sane (intro+demo profiles, 4-bar peak < 2.85x V_STD)',
  maxSpeed > V_STD && maxSpeed < 2.85 * V_STD, {maxSpeed, ratio: maxSpeed / V_STD});
check('W09', 'Speed is continuous at 1ms sampling (no jump > 5% V_STD)',
  maxAccelJump <= 0.05 * V_STD, {maxAccelJump, ratio: maxAccelJump / V_STD});

// Pedal phase at every crossing.
const phases = crossingRows.map((r) => ((r.pedalPhase % 1) + 1) % 1);
const phaseSpread = Math.max(...phases) - Math.min(...phases);
const crankSpread = Math.max(...crossingRows.map((r) => ((r.pedalPhase * 2 * Math.PI) % (2 * Math.PI)))) -
  Math.min(...crossingRows.map((r) => ((r.pedalPhase * 2 * Math.PI) % (2 * Math.PI))));
check('W10', 'Pedal phase mod 1 is identical at all 21 crossings',
  phaseSpread <= 1e-9, {phases: phases.map((p) => fmt(p, 9)), spread: phaseSpread, crankSpread});

// ---------------------------------------------------------------------------
// 4. Ground rules
// ---------------------------------------------------------------------------
const edgeRows = [];
for (let slot = 0; slot < TEST_PANELS.length; slot++) {
  const scene = TEST_PANELS[slot];
  const gfn = scene.overrides.groundYAt;
  for (const x of [-GUTTER / 2, 0, SEAM_MARGIN, PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH, PANEL_WIDTH + GUTTER / 2]) {
    const y = gfn(x);
    edgeRows.push({slot, x, y, pass: close(y, GROUND_Y, 1e-9)});
  }
}
check('G01', 'Every test panel ground = GROUND_Y in both seam zones and outside panel',
  edgeRows.every((r) => r.pass), edgeRows.filter((r) => !r.pass));

const groundContinuity = [];
for (const scene of TEST_PANELS) {
  const gfn = scene.overrides.groundYAt;
  let maxStep = 0;
  let prev = gfn(-40);
  for (let x = -40; x <= PANEL_WIDTH + 40; x += 0.5) {
    const y = gfn(x);
    maxStep = Math.max(maxStep, Math.abs(y - prev));
    prev = y;
  }
  const slopeSeamLeft = Math.abs(groundSlopeAt(gfn, -GUTTER / 2));
  const slopeSeamRight = Math.abs(groundSlopeAt(gfn, PANEL_WIDTH + GUTTER / 2));
  groundContinuity.push({id: scene.id, maxStep, slopeSeamLeft, slopeSeamRight,
    pass: maxStep < 0.2 && slopeSeamLeft < 1e-9 && slopeSeamRight < 1e-9});
}
check('G02', 'Ground polylines are continuous (0.5-unit sampling) with zero slope in seams',
  groundContinuity.every((r) => r.pass), groundContinuity);

// Ground contact y per frame in the demo clip, active panel.
const groundFrameChecks = [];
for (const fps of [30, 60]) {
  const n = Math.ceil(DEMO_DURATION * fps);
  let maxJump = 0;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = DEMO_START + i / fps;
    const rider = riderStateAt(t);
    const scene = TEST_PANELS[rider.activePanel] ?? null;
    const gfn = scene?.overrides.groundYAt ?? (() => GROUND_Y);
    const y = gfn(rider.worldX - rider.activePanel * PITCH);
    if (prev !== null) maxJump = Math.max(maxJump, Math.abs(y - prev));
    prev = y;
  }
  groundFrameChecks.push({fps, frames: n + 1, maxJump, pass: maxJump <= 2});
}
check('G03', 'Ground contact y jump <=2 units between adjacent demo frames at 30/60',
  groundFrameChecks.every((r) => r.pass), groundFrameChecks);

// Old/new ground alignment at seam crossings (demo slots that have scenes).
const seamGround = [];
for (const k of [1, 2]) {
  const t = tCross(k);
  const w = worldXAt(t);
  const oldScene = TEST_PANELS[k - 1];
  const newScene = TEST_PANELS[k];
  if (!oldScene || !newScene) continue;
  const oldY = oldScene.overrides.groundYAt(w - (k - 1) * PITCH);
  const newY = newScene.overrides.groundYAt(w - k * PITCH);
  seamGround.push({k, oldY, newY, pass: close(oldY, newY, 1e-9) && close(oldY, GROUND_Y, 1e-9)});
}
check('G04', 'At demo seams, old and new panel ground agree exactly at GROUND_Y',
  seamGround.every((r) => r.pass), seamGround);

// ---------------------------------------------------------------------------
// 5. Cross-frame pose alignment (left-old/right-new)
// ---------------------------------------------------------------------------
const alignmentRows = [];
for (const tc of [5, 13]) {
  const frame = computeStageFrame(tc);
  const kOld = tc === 5 ? 0 : 1;
  const kNew = tc === 5 ? 1 : 2;
  const oldPanel = frame.visiblePanels.find((p) => p.index === kOld);
  const newPanel = frame.visiblePanels.find((p) => p.index === kNew);
  if (!oldPanel || !newPanel) {
    alignmentRows.push({tc, kOld, kNew, pass: false, reason: 'panel not visible'});
    continue;
  }
  const {max, worst} = compareAnchors(poseWorldAnchors(oldPanel), poseWorldAnchors(newPanel));
  alignmentRows.push({tc, kOld, kNew, maxError: max, worst, pass: max <= 1e-9,
    oldLocalX: oldPanel.view.localX, newLocalX: newPanel.view.localX,
    oldGroundY: oldPanel.view.groundY, newGroundY: newPanel.view.groundY});
}
check('P01', 'At seams t=5 and t=13, the same pose joints align in world space (<=1e-9)',
  alignmentRows.every((r) => r.pass), alignmentRows);

// Check the pose halves are clipped by the stage rectangles: at t=13 the old
// panel sits at localX = PANEL_WIDTH + GUTTER/2 (1505) and the new one at
// -GUTTER/2 (-5), i.e. the rider straddles by PITCH.
const straddle = alignmentRows.find((r) => r.tc === 13);
check('P02', 'At t=13 rider straddles the seam: old localX=' + (PANEL_WIDTH + GUTTER / 2) + ', new localX=' + (-GUTTER / 2),
  straddle && close(straddle.oldLocalX, PANEL_WIDTH + GUTTER / 2, 1e-6) && close(straddle.newLocalX, -GUTTER / 2, 1e-6),
  straddle);

// ---------------------------------------------------------------------------
// 6. Camera
// ---------------------------------------------------------------------------
const camRows = [5, 6.5, 12.5, 13, 13.5, 14.5].map((t) => {
  const c = cameraAt(t);
  return {t, cameraX: c.cameraX, zoom: c.zoom, pulse: c.pulse, pulseCrossing: c.pulseCrossing};
});
const cam65 = cameraAt(6.5);
check('C07', 'cameraX(t) = worldX(t-0.35) at t=6.5',
  close(cam65.cameraX, worldXAt(6.15), 1e-9), {cameraX: cam65.cameraX, expected: worldXAt(6.15)});
check('C08', 'Zoom pulse peaks at 1.035 on t=13 and is 1.0 at t=12.5/13.5',
  close(cameraAt(13).zoom, 1.035, 1e-12) && close(cameraAt(12.5).zoom, 1, 1e-12) && close(cameraAt(13.5).zoom, 1, 1e-12),
  camRows);

// ---------------------------------------------------------------------------
// 7. Motion metrics for the 30/60 fps comparison
// ---------------------------------------------------------------------------
const motionMetrics = {};
for (const fps of [30, 60]) {
  const n = Math.round(DEMO_DURATION * fps);
  const series = [];
  for (let i = 0; i <= n; i++) {
    const t = DEMO_START + i / fps;
    const c = cameraAt(t);
    const rider = riderStateAt(t);
    const active = rider.activePanel;
    const activeScene = TEST_PANELS[active];
    const gfn = activeScene?.overrides.groundYAt ?? (() => GROUND_Y);
    const localXActive = rider.worldX - active * PITCH;
    const left1 = VIEW_WIDTH / 2 + (1 * PITCH - c.cameraX) * c.scale;
    const left2 = VIEW_WIDTH / 2 + (2 * PITCH - c.cameraX) * c.scale;
    series.push({i, t, cameraX: c.cameraX, scale: c.scale, zoom: c.zoom,
      activePanel: active, localXActive, groundY: gfn(localXActive),
      panel1Left: left1, panel2Left: left2});
  }
  const deltas = [];
  for (let i = 1; i < series.length; i++) {
    deltas.push((series[i].cameraX - series[i - 1].cameraX) * series[i].scale);
  }
  const sorted = [...deltas].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  const max = Math.max(...deltas);
  const min = Math.min(...deltas);
  let maxAccel = 0;
  for (let i = 1; i < deltas.length; i++) {
    maxAccel = Math.max(maxAccel, Math.abs(deltas[i] - deltas[i - 1]));
  }
  motionMetrics[fps] = {
    fps,
    frames: series.length,
    panelShiftPx: series[series.length - 1].panel1Left - series[0].panel1Left,
    panel2ShiftPx: series[series.length - 1].panel2Left - series[0].panel2Left,
    riderPanel1LocalXStart: worldXAt(DEMO_START) - PITCH,
    riderPanel1LocalXEnd: worldXAt(tCross(2) - 1e-9) - PITCH,
    riderPanel2LocalXStart: worldXAt(tCross(2)) - 2 * PITCH,
    riderPanel2LocalXEnd: worldXAt(DEMO_START + DEMO_DURATION) - 2 * PITCH,
    riderLocalXStart: series[0].localXActive,
    riderLocalXEnd: series[series.length - 1].localXActive,
    cameraDeltaPxPerFrame: {
      min: fmt(min, 4), mean: fmt(mean, 4), p95: fmt(p95, 4), max: fmt(max, 4),
      maxAccel: fmt(maxAccel, 4),
      over8px: deltas.filter((d) => d > 8).length,
      over4px: deltas.filter((d) => d > 4).length,
    },
    first: series[0],
    last: series[series.length - 1],
    crossingT11Frame: Math.round((11 - DEMO_START) * fps),
    startFrame: 0,
    endFrame: n,
  };
}
check('C09', 'Panel 1 moves left across the screen during the 6s demo',
  motionMetrics[30].panelShiftPx < -800 && motionMetrics[30].panel2ShiftPx < -800,
  {p1: motionMetrics[30].panelShiftPx, p2: motionMetrics[30].panel2ShiftPx});
check('C10', 'Rider localX increases substantially within panel 1 (visible progress)',
  motionMetrics[30].riderPanel1LocalXEnd > motionMetrics[30].riderPanel1LocalXStart + 500,
  {start: motionMetrics[30].riderPanel1LocalXStart, end: motionMetrics[30].riderPanel1LocalXEnd});

// ---------------------------------------------------------------------------
// 8. HUD state / pure-function repeatability
// ---------------------------------------------------------------------------
const hudFrame = computeStageFrame(13, {fps: 60, frame: 300, totalFrames: 480, mode: 'video'});
check('H01', 'HUD at t=13 shows slot 2 TEST-C, timeline S02, downbeat, crossing 2',
  hudFrame.hud.slot === 2 && hudFrame.hud.sceneId === 'TEST-C' && hudFrame.hud.section === 'S02' &&
    hudFrame.hud.isDownbeat && hudFrame.hud.crossingIndex === 2,
  hudFrame.hud);

const probeTimes = [0, 7.999, 8, 9.5, 11.125, 12.75, 13, 14.5, 25.5, 77.25, 159.5, 165, 176.99, 177];
const repeatRows = [];
for (const t of probeTimes) {
  const a = JSON.stringify({tl: getTimelineState(t), x: worldXAt(t), v: speedAt(t), cam: cameraAt(t)});
  const b = JSON.stringify({tl: getTimelineState(t), x: worldXAt(t), v: speedAt(t), cam: cameraAt(t)});
  repeatRows.push({t, pass: a === b});
}
check('D01', 'Same t returns byte-identical timeline/world/camera state', repeatRows.every((r) => r.pass), repeatRows);

const shuffleOrder = [...probeTimes].reverse();
const forward = probeTimes.map((t) => JSON.stringify(computeStageFrame(t).rider) + JSON.stringify(computeStageFrame(t).camera));
const reverse = shuffleOrder.map((t) => JSON.stringify(computeStageFrame(t).rider) + JSON.stringify(computeStageFrame(t).camera));
const reverseMap = new Map(shuffleOrder.map((t, i) => [t, reverse[i]]));
const orderOk = probeTimes.every((t, i) => forward[i] === reverseMap.get(t));
check('D02', 'Stage state is independent of query order (reversed 14 probes)', orderOk,
  probeTimes.map((t, i) => ({t, pass: forward[i] === reverseMap.get(t)})));

// Same pose joints at same t across repeated stage computations.
const alignRepeat = [];
for (const t of [5, 9.5, 13, 14.5]) {
  const a = computeStageFrame(t);
  const b = computeStageFrame(t);
  const aa = a.visiblePanels.map((p) => [p.index, p.view.localX, p.view.groundY, p.view.slopeAngle, poseWorldAnchors(p)]);
  const bb = b.visiblePanels.map((p) => [p.index, p.view.localX, p.view.groundY, p.view.slopeAngle, poseWorldAnchors(p)]);
  alignRepeat.push({t, pass: JSON.stringify(aa) === JSON.stringify(bb)});
}
check('D03', 'Repeated computeStageFrame gives identical per-panel poses', alignRepeat.every((r) => r.pass), alignRepeat);

// ---------------------------------------------------------------------------
// 9. Traces
// ---------------------------------------------------------------------------
function groundFor(panelIndex) {
  const scene = TEST_PANELS[panelIndex];
  return scene?.overrides.groundYAt ?? (() => GROUND_Y);
}

const traceHeader = [
  'crossing_k', 't', 'frame60', 'is_crossing', 'activeSection', 'activePanel', 'localT',
  'worldX', 'speed', 'speedRatio', 'dist', 'pedalPhase', 'pedalPhaseMod1',
  'groundYActive', 'groundYOld', 'slopeActive', 'slopeOld',
  'cameraX', 'zoom', 'localXActive', 'localXOld',
  'panelScreenLeftActive', 'panelScreenLeftOld', 'panelSceneActive', 'panelSceneOld',
].join(',');

function traceRows(k) {
  const rows = [];
  const tc = tCross(k);
  for (let i = -60; i <= 60; i++) {
    const t = tc + i / 60;
    const st = getTimelineState(t);
    const rider = riderStateAt(t);
    const cam = cameraAt(t);
    const active = rider.activePanel;
    const old = active - 1;
    const gfnA = groundFor(active);
    const gfnO = old >= 0 ? groundFor(old) : () => GROUND_Y;
    const lxA = rider.worldX - active * PITCH;
    const lxO = old >= 0 ? rider.worldX - old * PITCH : NaN;
    const yA = gfnA(lxA);
    const yO = old >= 0 ? gfnO(lxO) : NaN;
    const slopeA = groundSlopeAt(gfnA, lxA);
    const slopeO = old >= 0 ? groundSlopeAt(gfnO, lxO) : NaN;
    rows.push([
      k, t.toFixed(6), Math.round(t * 60), Math.abs(t - tc) < 1e-9 ? 1 : 0,
      st.activeSection, active, st.localT.toFixed(6),
      rider.worldX.toFixed(6), rider.speed.toFixed(6), rider.speedRatio.toFixed(6),
      rider.dist.toFixed(6), rider.pedalPhase.toFixed(9),
      (((rider.pedalPhase % 1) + 1) % 1).toFixed(9),
      yA.toFixed(6), Number.isNaN(yO) ? '' : yO.toFixed(6),
      slopeA.toFixed(9), Number.isNaN(slopeO) ? '' : slopeO.toFixed(9),
      cam.cameraX.toFixed(6), cam.zoom.toFixed(6),
      lxA.toFixed(6), Number.isNaN(lxO) ? '' : lxO.toFixed(6),
      (VIEW_WIDTH / 2 + (active * PITCH - cam.cameraX) * cam.scale).toFixed(6),
      old >= 0 ? (VIEW_WIDTH / 2 + (old * PITCH - cam.cameraX) * cam.scale).toFixed(6) : '',
      TEST_PANELS[active]?.id ?? 'flat-default',
      TEST_PANELS[old]?.id ?? 'flat-default',
    ].join(','));
  }
  return rows;
}

const allTrace = [traceHeader];
const k2Trace = [traceHeader];
for (let k = 1; k <= 21; k++) {
  const lines = traceRows(k);
  allTrace.push(...lines);
  if (k === 2) k2Trace.push(...lines);
}
fs.writeFileSync(path.join(OUT, 'trace-crossings.csv'), allTrace.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'trace-k02.csv'), k2Trace.join('\n') + '\n', 'utf8');

// Crossings summary CSV.
const crossHeader = 'k,t,frame30,frame60,section,worldX,seamX,speed,pedalPhase,isDownbeat,downbeatPulse,crossingIndex';
const crossLines = [crossHeader];
for (const r of crossingRows) {
  crossLines.push([r.k, r.t, r.frame30, r.frame60, r.section, r.worldX.toFixed(6), r.seamX.toFixed(6),
    r.speed.toFixed(6), r.pedalPhase.toFixed(9), r.isDownbeat, r.downbeatPulse, r.crossingIndex].join(','));
}
fs.writeFileSync(path.join(OUT, 'crossings.csv'), crossLines.join('\n') + '\n', 'utf8');

// ---------------------------------------------------------------------------
// 10. Write machine-readable results
// ---------------------------------------------------------------------------
const failed = checks.filter((c) => !c.pass);
const result = {
  at: new Date().toISOString(),
  suite: 'F1 timeline/world/ground/pose verification',
  node: process.version,
  cwd: process.cwd(),
  pass: failed.length === 0,
  checks: checks.length,
  failed: failed.length,
  assertions: checks,
  crossings: crossingRows.map((r) => ({
    ...r,
    worldX: fmt(r.worldX, 9),
    seamX: fmt(r.seamX, 9),
    speed: fmt(r.speed, 9),
    pedalPhase: fmt(r.pedalPhase, 12),
  })),
  speed: {max: fmt(maxSpeed, 6), ratio: fmt(maxSpeed / V_STD, 6), maxAccelJump: fmt(maxAccelJump, 6)},
  frameChecks,
  groundContinuity,
  groundFrameChecks,
  seamGround,
  alignment: alignmentRows,
  camera: camRows,
  motionMetrics,
  counts: {
    crossings: CROSS_COUNT,
    sections: spans.length,
    traceRows: allTrace.length - 1,
    traceK2Rows: k2Trace.length - 1,
  },
  evidence: {
    traceAll: 'reports/F1/trace-crossings.csv',
    traceK2: 'reports/F1/trace-k02.csv',
    crossings: 'reports/F1/crossings.csv',
  },
};
fs.writeFileSync(path.join(OUT, 'timeline-test-results.json'), JSON.stringify(result, null, 2), 'utf8');
fs.writeFileSync(path.join(OUT, 'motion-metrics.json'), JSON.stringify(motionMetrics, null, 2), 'utf8');

console.log(`F1 TEST ${result.pass ? 'PASS' : 'FAIL'}: ${checks.length - failed.length}/${checks.length} checks passed`);
for (const f of failed) console.log(`  FAIL ${f.id}: ${f.description} :: ${JSON.stringify(f.observed)}`);
console.log('Key metrics:', JSON.stringify({
  maxSpeed: fmt(maxSpeed, 3), maxSpeedRatio: fmt(maxSpeed / V_STD, 4),
  phaseSpread, maxGroundJump30: groundFrameChecks[0]?.maxJump,
  panelShift30: motionMetrics[30].panelShiftPx, panelShift60: motionMetrics[60].panelShiftPx,
  traceRows: allTrace.length - 1,
}, null, 2));
if (failed.length > 0) process.exitCode = 1;
