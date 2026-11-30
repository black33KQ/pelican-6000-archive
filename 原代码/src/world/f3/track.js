// F3 three-panel slice (24 s = 3 x 8 s) driver.
//
// F3 does NOT re-derive the track maths: it reuses the frozen F1 rider track
// (src/world/riderTrack.js) with F3's own bar-2 speed table. The only thing F3
// adds is a time base: F3 t=0 is the F1 global t=5.0 (seam 1), so the two
// crossings land exactly on F3 t=8.0 and t=16.0 and every 8 s covers exactly
// one PITCH of world travel at V_STD at both ends.
import {
  BASE_SCALE,
  CAMERA_LAG,
  CAMERA_Y,
  GROUND_Y,
  GUTTER,
  PITCH,
  SCENE_DURATION,
  V_STD,
  ZOOM_PULSE_AMPLITUDE,
  panelLeft,
  seamX,
} from '../../kit/constants.js';
import {BIKE} from '../../rig/constants.js';
import {createRiderTrack, crossingPulseAt, groundSlopeAt} from '../riderTrack.js';

/** F1 global time of F3 t=0 (seam 1, the S01 slot boundary). */
export const F3_START = 5.0;
/** F3 length in seconds (3 x 8.0). */
export const F3_DURATION = 24.0;
export const F3_PANEL_COUNT = 3;
export const F3_FPS = 60;
export const F3_FRAME_COUNT = 1440; // 24.000 s x 60 fps
/** World slots used by the three test panels (F1 long-scroll slots 1..3). */
export const F3_SLOTS = Object.freeze([1, 2, 3]);
/** F3-local crossing times: panel 1->2 and 2->3. */
export const F3_CROSS_TIMES = Object.freeze([8.0, 16.0]);
export const F3_CROSS_FRAMES = Object.freeze([480, 960]);
/** Panel 2 slows to 0.2x in bar 2; panels 1/3 run at standard speed. */
export const F3_BAR2_FACTORS = Object.freeze({1: 1.0, 2: 0.2, 3: 1.0});
export const F3_WHEEL_R = BIKE.wheelR; // 60: wheel angle = dist / 60 (no slip)

/** The frozen F1 track, instantiated with F3's speed table. */
export const F3_TRACK = createRiderTrack({bar2SpeedFactors: F3_BAR2_FACTORS});

export const toGlobalTime = (t) => t + F3_START;
export const toSliceTime = (tGlobal) => tGlobal - F3_START;
export const frameToTime = (frame, fps = F3_FPS) => frame / fps;
export const timeToFrame = (t, fps = F3_FPS) => Math.round(t * fps);

/** Panel index 1..3 for an F3 time (0 <= t <= 24). */
export function panelAt(t) {
  const i = Math.floor(t / SCENE_DURATION) + 1;
  return Math.max(1, Math.min(F3_PANEL_COUNT, i));
}

/** Local time inside the active panel, in [0, 8]. */
export function panelLocalTAt(t) {
  return t - (panelAt(t) - 1) * SCENE_DURATION;
}

/** World x of the rider reference point (two-wheel contact midpoint). */
export function worldXAt3(t) {
  return F3_TRACK.worldXAt(toGlobalTime(t));
}

export function speedAt3(t) {
  return F3_TRACK.speedAt(toGlobalTime(t));
}

export function speedRatioAt3(t) {
  return speedAt3(t) / V_STD;
}

export function distAt3(t) {
  return worldXAt3(t) - worldXAt3(0);
}

export function pedalPhaseAt3(t) {
  return distAt3(t) / V_STD;
}

/** Wheel rotation in radians, derived from distance with the rig's R=60. */
export function wheelAngleAt3(t) {
  return distAt3(t) / F3_WHEEL_R;
}

/** Camera: F1's fixed lag + crossing zoom pulse, evaluated on the F3 window. */
export function cameraAt3(t) {
  const tGlobal = toGlobalTime(t);
  const pulse = crossingPulseAt(tGlobal);
  const zoom = 1 + ZOOM_PULSE_AMPLITUDE * pulse.value;
  return {
    cameraX: F3_TRACK.worldXAt(Math.max(0, tGlobal - CAMERA_LAG)),
    cameraY: CAMERA_Y,
    baseScale: BASE_SCALE,
    zoom,
    scale: BASE_SCALE * zoom,
    pulse: pulse.value,
    pulseCrossing: pulse.index,
    pulseDelta: pulse.delta,
  };
}

const TWO_PI = Math.PI * 2;

/**
 * Rider state with the slice as distance origin.
 *
 * F1's riderStateAt measures dist from the intro start (x=300); that is correct
 * for the 177 s film but wrong for a 24 s slice whose CSV travelDist must start
 * at 0 and whose drawn wheel/crank angle must equal dist/R. Only dist /
 * pedalPhase / wheelAngle / crankAngle are rebased - worldX, speed and the panel
 * split are the frozen F1 values untouched.
 */
function sliceState(tGlobal) {
  const s = F3_TRACK.riderStateAt(tGlobal);
  const dist = s.worldX - F3_WORLD_START;
  const pedalPhase = dist / V_STD;
  return {
    ...s,
    dist,
    pedalPhase,
    crankAngle: TWO_PI * pedalPhase,
    wheelAngle: dist / F3_WHEEL_R,
  };
}

/** Track adapter handed to the stage: same F1 maths, slice-relative distance. */
export const F3_STAGE_TRACK = Object.freeze({
  factors: F3_TRACK.factors,
  worldXAt: F3_TRACK.worldXAt,
  speedAt: F3_TRACK.speedAt,
  speedRatioAt: F3_TRACK.speedRatioAt,
  distAt: (tGlobal) => sliceState(tGlobal).dist,
  pedalPhaseAt: (tGlobal) => sliceState(tGlobal).pedalPhase,
  riderStateAt: sliceState,
  cameraAt: F3_TRACK.cameraAt,
  getPanelRiderView(panelIndex, tGlobal, groundYAt = () => GROUND_Y) {
    const rider = sliceState(tGlobal);
    const localX = rider.worldX - panelLeft(panelIndex);
    const groundY = groundYAt(localX);
    return {
      ...rider,
      panelIndex,
      localX,
      groundY,
      slopeAngle: groundSlopeAt(groundYAt, localX),
      panelBar2SpeedFactor: F3_TRACK.factors[panelIndex],
    };
  },
});

/** Full rider state (F3-local time) for the CSV / tests. */
export function riderAt3(t) {
  const tGlobal = toGlobalTime(t);
  const state = sliceState(tGlobal);
  return {
    ...state,
    t,
    tGlobal,
    panel: panelAt(t),
    panelLocalT: panelLocalTAt(t),
    speedRatio: state.speed / V_STD,
  };
}

/** Seam x of F3 crossing k (k = 1,2) -> seam 2 and seam 3 in world space. */
export function seamXPerCrossing(k) {
  return seamX(k + 1);
}

/** Panel left edge in world space for F3 panel i (1..3). */
export function panelLeftOf(i) {
  return panelLeft(i);
}

export const F3_WORLD_START = panelLeft(1) - GUTTER / 2; // seam 1 centre (1505 under GUTTER=10)
export const F3_WORLD_END = panelLeft(3) - GUTTER / 2 + PITCH; // seam 4 centre (6035 under GUTTER=10)
export const F3_GROUND_Y = GROUND_Y;

export default F3_TRACK;
