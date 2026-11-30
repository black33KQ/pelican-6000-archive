// Bicycle geometry solver. Pure: depends only on the rider state (dist + phase).
// Produces the contract's bike.* fields plus the extra anchors the style layers
// need (tubes with weights, chain tangents, pedal platforms, spoke phase).
import {BIKE} from './constants.js';
import {TAU, add, angleOf, dist, polar, outerTangents, arcPoints, clamp, mod} from './mathx.js';

const B = BIKE;

function circle(c, r, angle) {
  return {x: c.x, y: c.y, r, angle};
}

/** Pedal axle position for a crank angle. */
export function pedalAt(crankAngle) {
  return polar(B.bb, crankAngle, B.crankR);
}

/**
 * Solve the bicycle in rig-local coordinates.
 * @param {{dist:number, pedalPhase:number, wheelAngle:number, crankAngle:number}} rider
 */
export function solveBike(rider) {
  const distTravelled = Number.isFinite(rider.dist) ? rider.dist : 0;
  // Angles are wrapped to one turn so the pose is strictly periodic in the pedal
  // phase (identical numbers one revolution apart). Wheel angle always comes from
  // the travelled distance at the rig's own wheel radius: the tyre can never slip.
  const wheelAngle = mod(distTravelled / B.wheelR, TAU);
  const crankAngle = mod(
    Number.isFinite(rider.crankAngle) ? rider.crankAngle : TAU * (Number.isFinite(rider.pedalPhase) ? rider.pedalPhase : 0),
    TAU,
  );

  const rearHub = {...B.rearHub};
  const frontHub = {...B.frontHub};
  const bb = {...B.bb};
  const seatCluster = {...B.seatCluster};
  const headBottom = {...B.headTubeBottom};
  const headTop = {...B.headTubeTop};
  const stemClamp = {...B.stemClamp};
  const barApex = {...B.barApex};
  const grip = {...B.grip};
  const gripEnd = {...B.gripEnd};
  const gripFar = {...B.gripFar};

  const pedalNearPos = pedalAt(crankAngle);
  const pedalFarPos = pedalAt(crankAngle + Math.PI);

  const pedalPlatform = (p) => ({
    x: p.x,
    y: p.y,
    angle: 0,
    halfLen: B.pedal.halfLen,
    thickness: B.pedal.thickness,
    topA: {x: p.x - B.pedal.halfLen, y: p.y + B.pedal.topOffset},
    topB: {x: p.x + B.pedal.halfLen, y: p.y + B.pedal.topOffset},
  });

  // Frame tubes with explicit weights (drawing hint, not a style decision).
  const tubes = [
    {kind: 'chainStay', a: rearHub, b: bb, w: B.tube.rear},
    {kind: 'seatStay', a: rearHub, b: seatCluster, w: B.tube.rear},
    {kind: 'seatTube', a: seatCluster, b: bb, w: B.tube.main},
    {kind: 'downTube', a: bb, b: headBottom, w: B.tube.main},
    {kind: 'topTube', a: seatCluster, b: headTop, w: B.tube.main},
    {kind: 'headTube', a: headBottom, b: headTop, w: B.tube.head},
    {kind: 'fork', a: headBottom, b: frontHub, w: B.tube.fork},
    {kind: 'stem', a: headTop, b: stemClamp, w: B.tube.stem},
    {kind: 'seatPost', a: seatCluster, b: {x: -56, y: -158}, w: 3.6},
  ];

  // Contract §6.2 frameLines (frozen shape: x1,y1,x2,y2,kind).
  const chainTangents = outerTangents(bb, B.chainringR, rearHub, B.cogR);
  const frameLines = tubes.map((t) => ({
    x1: t.a.x,
    y1: t.a.y,
    x2: t.b.x,
    y2: t.b.y,
    kind: t.kind,
  }));
  if (chainTangents) {
    frameLines.push({
      x1: chainTangents.top[0].x,
      y1: chainTangents.top[0].y,
      x2: chainTangents.top[1].x,
      y2: chainTangents.top[1].y,
      kind: 'chainTop',
    });
    frameLines.push({
      x1: chainTangents.bottom[0].x,
      y1: chainTangents.bottom[0].y,
      x2: chainTangents.bottom[1].x,
      y2: chainTangents.bottom[1].y,
      kind: 'chainBottom',
    });
  }

  // Chain run: around the chainring, along both tangents, around the cog.
  const chainPoints = [];
  if (chainTangents) {
    const ringTopAngle = angleOf(bb, chainTangents.top[0]);
    const ringBottomAngle = angleOf(bb, chainTangents.bottom[0]);
    const cogTopAngle = angleOf(rearHub, chainTangents.top[1]);
    const cogBottomAngle = angleOf(rearHub, chainTangents.bottom[1]);
    chainPoints.push(...arcPoints(bb, B.chainringR, ringTopAngle, ringBottomAngle, 10).reverse());
    chainPoints.push(...arcPoints(rearHub, B.cogR, cogBottomAngle, cogTopAngle, 6).reverse());
  }

  const barPath = [
    stemClamp,
    {x: 67, y: -183},
    barApex,
    {x: 80, y: -195},
    {x: 79, y: -198.5},
    grip,
    gripEnd,
  ];
  const forkPath = [
    headBottom,
    {x: 64, y: -101},
    {x: 79, y: -79},
    frontHub,
  ];
  const seatPath = [
    {x: B.saddleRear.x, y: B.saddleRear.y},
    {x: -58, y: -163},
    {x: -44, y: -161},
    {x: B.saddleNose.x, y: B.saddleNose.y},
  ];

  return {
    rearWheel: circle(rearHub, B.wheelR, wheelAngle),
    frontWheel: circle(frontHub, B.wheelR, wheelAngle),
    crank: circle(bb, B.crankR, crankAngle),
    pedalNear: pedalNearPos,
    pedalFar: pedalFarPos,

    seat: {x: -50, y: B.saddleTopY},
    handlebarGrip: grip,
    frameLines,

    // --- extras (optional in the contract, documented in CONTRACT-F2 §3) ---
    rearHub,
    frontHub,
    bottomBracket: bb,
    headTube: {x: headBottom.x, y: headBottom.y},
    seatCluster,
    headTubeTop: headTop,
    stemClamp,
    barApex,
    gripFar,
    gripEnd,
    wheelbase: B.wheelbase,
    wheelRadius: B.wheelR,
    crankRadius: B.crankR,
    chainring: {x: bb.x, y: bb.y, r: B.chainringR, teeth: B.chainringTeeth, angle: crankAngle},
    cog: {x: rearHub.x, y: rearHub.y, r: B.cogR, teeth: B.cogTeeth, angle: wheelAngle},
    chain: {
      points: chainPoints,
      top: chainTangents ? chainTangents.top : [],
      bottom: chainTangents ? chainTangents.bottom : [],
    },
    pedalPlatformNear: pedalPlatform(pedalNearPos),
    pedalPlatformFar: pedalPlatform(pedalFarPos),
    crankArmNear: {a: bb, b: pedalNearPos},
    crankArmFar: {a: bb, b: pedalFarPos},
    tubes,
    barPath,
    forkPath,
    seatPath,
    saddleRear: {...B.saddleRear},
    saddleNose: {...B.saddleNose},
    saddleTop: {x: (B.saddleRear.x + B.saddleNose.x) / 2, y: B.saddleTopY},
    spokeCount: B.spokes,
    tyreWidth: B.tyreW,
    rimRadius: B.rimR,
    tireRadius: B.wheelR,
    tubeWidth: {...B.tube},
    meta: {
      wheelAngle,
      crankAngle,
      pedalNearAngle: crankAngle,
      pedalFarAngle: crankAngle + Math.PI,
      dist: distTravelled,
    },
  };
}

export default solveBike;
