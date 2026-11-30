// Public rig entry point: solvePose(riderState) -> PelicanPose (v2).
// Pure function. No canvas, no clock, no randomness, no cross-frame state.
// Slope/scale/translation are NOT applied here (see transform.js / contract §6.3).
import {BIKE, PEDAL_DISTANCE_PER_REV, RIG_ID, RIG_VERSION} from './constants.js';
import {solveBike} from './bike.js';
import {solvePelican} from './pelican.js';
import {TAU} from './mathx.js';

const num = (v) => (Number.isFinite(v) ? v : null);

/**
 * Normalise any rider state into the fields the rig needs.
 * Accepts F1's riderStateAt() output as-is; every field except dist/pedalPhase
 * is optional. wheelAngle is always recomputed from dist at the rig's own wheel
 * radius so the wheels can never slip (F1's R_WHEEL belongs to its placeholder).
 */
export function normalizeRiderState(input = {}) {
  if (input === null || typeof input !== 'object') {
    throw new TypeError('solvePose: riderState must be an object');
  }
  const dist = num(input.dist) ?? 0;
  const pedalPhase = num(input.pedalPhase) ?? dist / PEDAL_DISTANCE_PER_REV;
  return {
    t: num(input.t) ?? 0,
    worldX: num(input.worldX) ?? 0,
    speed: num(input.speed) ?? 0,
    speedRatio: num(input.speedRatio) ?? 1,
    dist,
    pedalPhase,
    crankAngle: TAU * pedalPhase,
    wheelAngle: dist / BIKE.wheelR,
    groundY: num(input.groundY) ?? 0,
    slopeAngle: num(input.slopeAngle) ?? 0,
    localX: num(input.localX) ?? 0,
    panelIndex: num(input.panelIndex) ?? 0,
  };
}

/**
 * Solve the complete pelican + bicycle pose in rig-local coordinates.
 * @param {object} riderState F1 riderStateAt(t) (or {dist, pedalPhase} minimum)
 * @returns {object} PelicanPose v2
 */
export function solvePose(riderState = {}) {
  const rider = normalizeRiderState(riderState);
  const bike = solveBike(rider);
  const pelican = solvePelican(rider, bike);

  return {
    version: RIG_VERSION,
    rigId: RIG_ID,
    origin: {x: 0, y: 0},
    scale: 1,
    slopeAngle: 0,
    bike,
    pelican,
    meta: {
      t: rider.t,
      worldX: rider.worldX,
      speed: rider.speed,
      speedRatio: rider.speedRatio,
      dist: rider.dist,
      pedalPhase: rider.pedalPhase,
      wheelAngle: rider.wheelAngle,
      crankAngle: rider.crankAngle,
      groundY: rider.groundY,
      slopeAngle: rider.slopeAngle,
      localX: rider.localX,
      panelIndex: rider.panelIndex,
    },
  };
}

/** Convenience: solve directly at a global time using F1's rider track. */
export function solvePoseAtTime(t, riderStateAt) {
  if (typeof riderStateAt !== 'function') {
    throw new TypeError('solvePoseAtTime: riderStateAt(t) is required');
  }
  return solvePose(riderStateAt(t));
}

export default solvePose;
