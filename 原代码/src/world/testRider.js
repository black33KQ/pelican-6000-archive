// F1 neutral test rider. This is a geometry probe, NOT F2's pelican puppet.
// It fills the same PelicanPose fields so every test panel draws the exact same
// skeleton; only the style functions differ. See brief/CONTRACT.md §6.4.
import {CRANK_RADIUS, R_WHEEL, WHEELBASE} from '../kit/constants.js';

const HALF_WHEELBASE = WHEELBASE / 2;

export const TEST_RIG = Object.freeze({
  wheelR: R_WHEEL,
  wheelbase: WHEELBASE,
  crankR: CRANK_RADIUS,
  rearHub: {x: -HALF_WHEELBASE, y: -R_WHEEL},
  frontHub: {x: HALF_WHEELBASE, y: -R_WHEEL},
  bottomBracket: {x: -4, y: -70},
  seat: {x: -42, y: -120},
  headTube: {x: 56, y: -132},
  grip: {x: 42, y: -138},
  hip: {x: -36, y: -124},
  shoulder: {x: -30, y: -184},
  head: {x: -26, y: -214, r: 21},
  torsoWidth: 30,
  thigh: 46,
  shin: 46,
  upperArm: 46,
  lowerArm: 46,
});

const add = (a, b) => ({x: a.x + b.x, y: a.y + b.y});
const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
const scale = (a, s) => ({x: a.x * s, y: a.y * s});
const len = (a) => Math.hypot(a.x, a.y);

/**
 * Two-bone IK. Returns the joint position (knee/elbow) for a chain a -> joint -> b.
 * side = -1 puts the joint on one side of the a-b line, +1 on the other.
 */
export function solveTwoBone(a, b, l1, l2, side) {
  const v = sub(b, a);
  const raw = len(v);
  const d = Math.max(Math.abs(l1 - l2) + 1e-6, Math.min(l1 + l2 - 1e-6, raw));
  const ux = raw > 1e-9 ? v.x / raw : 1;
  const uy = raw > 1e-9 ? v.y / raw : 0;
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const base = {x: a.x + ux * along, y: a.y + uy * along};
  const perp = {x: -uy, y: ux};
  return {x: base.x + perp.x * h * side, y: base.y + perp.y * h * side};
}

function pedalPosition(angle) {
  return {
    x: TEST_RIG.bottomBracket.x + Math.cos(angle) * TEST_RIG.crankR,
    y: TEST_RIG.bottomBracket.y + Math.sin(angle) * TEST_RIG.crankR,
  };
}

function makeLeg(hip, pedal) {
  // Knee goes forward (towards +x) of the hip-pedal chord.
  const knee = solveTwoBone(hip, pedal, TEST_RIG.thigh, TEST_RIG.shin, -1);
  return {
    hip: {...hip},
    knee,
    ankle: {...pedal},
    heel: {x: pedal.x - 6, y: pedal.y + 1},
    toe: {x: pedal.x + 15, y: pedal.y - 3},
  };
}

function makeWing(shoulder, grip) {
  // Elbow hangs below the shoulder-grip chord.
  const elbow = solveTwoBone(shoulder, grip, TEST_RIG.upperArm, TEST_RIG.lowerArm, 1);
  return {
    shoulder: {...shoulder},
    elbow,
    wrist: {...grip},
    grip: {...grip},
  };
}

/**
 * Solve the full neutral test-rider skeleton in rig-local coordinates.
 * @param {{dist:number, pedalPhase:number, wheelAngle:number, crankAngle:number}} rider
 */
export function solveTestPose(rider) {
  const wheelAngle = rider.wheelAngle ?? (rider.dist ?? 0) / TEST_RIG.wheelR;
  const crankAngle =
    rider.crankAngle ?? 2 * Math.PI * (rider.pedalPhase ?? (rider.dist ?? 0) / 200);
  const pedalNear = pedalPosition(crankAngle);
  const pedalFar = pedalPosition(crankAngle + Math.PI);

  const hip = {...TEST_RIG.hip};
  const shoulder = {...TEST_RIG.shoulder};
  const head = {...TEST_RIG.head};

  const rearHub = {...TEST_RIG.rearHub};
  const frontHub = {...TEST_RIG.frontHub};
  const bb = {...TEST_RIG.bottomBracket};
  const seat = {...TEST_RIG.seat};
  const headTube = {...TEST_RIG.headTube};
  const grip = {...TEST_RIG.grip};

  const frameLines = [
    {x1: rearHub.x, y1: rearHub.y, x2: seat.x, y2: seat.y, kind: 'seatStay'},
    {x1: rearHub.x, y1: rearHub.y, x2: bb.x, y2: bb.y, kind: 'chainStay'},
    {x1: seat.x, y1: seat.y, x2: bb.x, y2: bb.y, kind: 'seatTube'},
    {x1: bb.x, y1: bb.y, x2: headTube.x, y2: headTube.y, kind: 'downTube'},
    {x1: seat.x, y1: seat.y, x2: headTube.x, y2: headTube.y, kind: 'topTube'},
    {x1: headTube.x, y1: headTube.y, x2: frontHub.x, y2: frontHub.y, kind: 'fork'},
    {x1: headTube.x, y1: headTube.y, x2: grip.x, y2: grip.y, kind: 'stem'},
    {x1: rearHub.x, y1: rearHub.y, x2: bb.x, y2: bb.y - 9, kind: 'chainTop'},
    {x1: rearHub.x, y1: rearHub.y, x2: bb.x, y2: bb.y + 9, kind: 'chainBottom'},
  ];

  const torsoMid = {x: (hip.x + shoulder.x) / 2, y: (hip.y + shoulder.y) / 2};

  return {
    version: 1,
    origin: {x: 0, y: 0},
    scale: 1,
    slopeAngle: 0,
    bike: {
      rearWheel: {x: rearHub.x, y: rearHub.y, r: TEST_RIG.wheelR, angle: wheelAngle},
      frontWheel: {x: frontHub.x, y: frontHub.y, r: TEST_RIG.wheelR, angle: wheelAngle},
      crank: {x: bb.x, y: bb.y, r: TEST_RIG.crankR, angle: crankAngle},
      pedalNear,
      pedalFar,
      seat,
      handlebarGrip: grip,
      frameLines,
      // Extra convenience fields (optional in the contract, useful for styling).
      rearHub,
      frontHub,
      bottomBracket: bb,
      headTube,
    },
    pelican: {
      hip,
      torso: {
        x: torsoMid.x,
        y: torsoMid.y,
        angle: Math.atan2(shoulder.y - hip.y, shoulder.x - hip.x),
        width: TEST_RIG.torsoWidth,
        height: len(sub(shoulder, hip)),
      },
      shoulder,
      neck: null,
      head,
      beak: null,
      pouch: null,
      legNear: makeLeg(hip, pedalNear),
      legFar: makeLeg(hip, pedalFar),
      wingNear: makeWing(shoulder, grip),
      wingFar: makeWing(shoulder, grip),
    },
  };
}

/** Joint anchors used by QA to verify cross-panel alignment. */
export function poseAnchors(pose) {
  const p = pose?.pelican;
  const b = pose?.bike;
  if (!p || !b) return null;
  return {
    rearWheel: b.rearWheel,
    frontWheel: b.frontWheel,
    crank: b.crank,
    pedalNear: b.pedalNear,
    pedalFar: b.pedalFar,
    hip: p.hip,
    shoulder: p.shoulder,
    head: p.head,
    kneeNear: p.legNear?.knee,
    kneeFar: p.legFar?.knee,
    grip: b.handlebarGrip,
    origin: pose.origin,
  };
}

export const TEST_RIG_INFO = Object.freeze({
  wheelBase: WHEELBASE,
  wheelR: R_WHEEL,
  crankR: CRANK_RADIUS,
  totalLength: WHEELBASE + 2 * R_WHEEL,
  note: 'F1 neutral geometry probe; F2 will provide the final pelican rig.',
});
