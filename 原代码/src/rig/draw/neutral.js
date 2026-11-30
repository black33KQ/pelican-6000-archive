// Neutral pelican + bicycle drawing. This is the base style every era can read
// from: it only consumes PelicanPose joints / outlines, never the solver's maths.
// Diagnostics live in ./diagnostics.js and are never imported here.
import {PALETTE, FAR_PALETTE} from '../constants.js';
import {TAU, lerp, clamp, dist, angleOf, norm, sub, add, mul, mid, smoothstep01} from '../mathx.js';
import {
  trace,
  fillPts,
  strokePts,
  circle,
  line,
  linearGrad,
  radialGrad,
  ribbonPath,
  leafPath,
  roundRectPath,
  castShadow,
  roundedLeafPath,
  ribbonSides,
  featherTileRow,
  mix,
  withAlpha,
  bbox,
} from './primitives.js';

/** Back-to-front paint order. Era styles may draw these individually. */
export const RIG_LAYERS = Object.freeze([
  'farWing',
  'farLeg',
  'farCrank',
  'wheels',
  'frame',
  'nearCrank',
  'nearLeg',
  'tail',
  'body',
  'neck',
  'neckCoverts',
  'head',
  'bill',
  'nearWing',
]);

function resolveOptions(options) {
  const palette = options.palette ? {...PALETTE, ...options.palette} : PALETTE;
  return {
    palette,
    farPalette: options.farPalette ? {...FAR_PALETTE, ...options.farPalette} : FAR_PALETTE,
    ink: options.ink ?? palette.ink,
    inkScale: options.inkScale ?? 1,
    detail: options.detail ?? 'full',
    skip: options.skip ?? null,
    only: options.only ?? null,
    farInkScale: options.farInkScale ?? 0.86,
    origin: options.origin ?? 'rig',
  };
}

/** Ink width helper (pose scale aware so zoomed stills keep the same look). */
const u = (pose, w, o) => w * (pose.scale ?? 1) * o.inkScale;

// ---------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, pose, P, o, front) {
  const S = pose.scale ?? 1;
  const tw = pose.bike.tyreWidth ?? 7.4;
  const rimR = pose.bike.rimRadius ?? 49.6;
  const tyreR = wheel.r - tw / 2;
  const c = {x: wheel.x, y: wheel.y};

  // Tyre body.
  g.save();
  g.beginPath();
  g.arc(c.x, c.y, tyreR, 0, TAU);
  g.strokeStyle = P.tyre;
  g.lineWidth = tw;
  g.stroke();
  g.restore();

  // Tread ticks on the outer band.
  g.save();
  g.strokeStyle = withAlpha('#000000', 0.28);
  g.lineWidth = u(pose, 1.1, o);
  const ticks = 34;
  for (let i = 0; i < ticks; i++) {
    const a = wheel.angle + (i / ticks) * TAU;
    const r0 = tyreR + tw * 0.28;
    const r1 = tyreR + tw * 0.46;
    g.beginPath();
    g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0);
    g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1);
    g.stroke();
  }
  g.restore();

  // Sidewall highlight.
  g.save();
  g.beginPath();
  g.arc(c.x, c.y, tyreR + tw * 0.22, 0, TAU);
  g.strokeStyle = withAlpha(P.tyreSide, 0.55);
  g.lineWidth = u(pose, 0.9, o);
  g.stroke();
  g.restore();

  // Spokes.
  const spokes = pose.bike.spokeCount ?? 16;
  g.save();
  g.strokeStyle = withAlpha(P.brassDark, 0.8);
  g.lineWidth = u(pose, 0.95, o);
  for (let i = 0; i < spokes; i++) {
    const a = wheel.angle + (i / spokes) * TAU;
    g.beginPath();
    g.moveTo(c.x + Math.cos(a) * 4.2, c.y + Math.sin(a) * 4.2);
    g.lineTo(c.x + Math.cos(a) * (rimR - 0.6), c.y + Math.sin(a) * (rimR - 0.6));
    g.stroke();
  }
  g.restore();

  // Rim.
  g.save();
  g.beginPath();
  g.arc(c.x, c.y, rimR, 0, TAU);
  g.strokeStyle = P.brass;
  g.lineWidth = u(pose, 2.5, o);
  g.stroke();
  g.strokeStyle = withAlpha('#FFF6E0', 0.75);
  g.lineWidth = u(pose, 0.85, o);
  g.beginPath();
  g.arc(c.x, c.y, rimR + 1.1, 0, TAU);
  g.stroke();
  g.restore();

  // Hub.
  circle(g, c, 5.0 * S, {fill: P.brass, stroke: P.frameDark, lw: u(pose, 1.1, o)});
  circle(g, c, 2.0 * S, {fill: P.frameDark});
  // Valve.
  const va = wheel.angle + 0.7;
  line(g, {x: c.x + Math.cos(va) * (rimR - 2), y: c.y + Math.sin(va) * (rimR - 2)}, {x: c.x + Math.cos(va) * (rimR - 6), y: c.y + Math.sin(va) * (rimR - 6)}, {stroke: P.frameDark, lw: u(pose, 2.0, o)});
}

// ---------------------------------------------------------------------------
// Frame, bars, saddle, drivetrain
// ---------------------------------------------------------------------------
function drawTube(g, a, b, w, pose, P, o, hiColor) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const n = {x: Math.cos(ang - Math.PI / 2), y: Math.sin(ang - Math.PI / 2)};
  const hi = n.y < 0 ? n : {x: -n.x, y: -n.y};
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = P.frameDark;
  g.lineWidth = w + u(pose, 2.2, o);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = P.frame;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = hiColor ?? P.frameHi;
  g.globalAlpha = 0.9;
  g.lineWidth = Math.max(u(pose, 0.9, o), w * 0.26);
  const off = w * 0.24;
  g.beginPath();
  g.moveTo(a.x + hi.x * off, a.y + hi.y * off);
  g.lineTo(b.x + hi.x * off, b.y + hi.y * off);
  g.stroke();
  g.restore();
}

function drawFrame(g, pose, P, o) {
  const b = pose.bike;
  const S = pose.scale ?? 1;
  // Brace / tubes.
  for (const t of b.tubes ?? []) drawTube(g, t.a, t.b, t.w * S, pose, P, o);
  // Lugs.
  for (const lug of [b.bottomBracket, b.seatCluster, b.headTubeTop]) {
    circle(g, lug, 4.6 * S, {fill: P.frame, stroke: P.frameDark, lw: u(pose, 1.3, o)});
  }
  circle(g, b.bottomBracket, 2.2 * S, {fill: P.brassDark});

  // Fork: tapered twin-blade look from one stroke + a lighter core.
  const fork = b.forkPath;
  if (fork) {
    strokePts(g, fork, {stroke: P.frameDark, lw: 8.0 * S, alpha: 1});
    strokePts(g, fork, {stroke: P.frame, lw: 5.4 * S});
    strokePts(g, fork, {stroke: withAlpha(P.frameHi, 0.9), lw: 1.5 * S});
    const crown = fork[0];
    circle(g, crown, 4.2 * S, {fill: P.brass, stroke: P.frameDark, lw: u(pose, 1.1, o)});
  }

  // Saddle.
  drawSaddle(g, pose, P, o);

  // Chain + chainring + cog (near side).
  drawDrivetrain(g, pose, P, o);

  // Handlebar (bar + stem + grips).
  drawBar(g, pose, P, o);
}

function drawSaddle(g, pose, P, o) {
  const b = pose.bike;
  const S = pose.scale ?? 1;
  const top = b.seatPath;
  if (!top) return;
  const rear = top[0];
  const nose = top[top.length - 1];
  const pts = [
    ...top,
    {x: nose.x - 1.2, y: nose.y + 5.4},
    {x: rear.x + 12, y: rear.y + 8.2},
    {x: rear.x + 1.5, y: rear.y + 5.2},
  ];
  const gx = linearGrad(g, {x: rear.x, y: rear.y - 6}, {x: rear.x, y: rear.y + 10}, [
    [0, mix(P.saddle, '#ffffff', 0.28)],
    [0.5, P.saddle],
    [1, P.saddleDark],
  ]);
  fillPts(g, pts, {fill: gx, stroke: P.ink, lw: u(pose, 1.5, o)});
  // Stitch line + nose highlight.
  const stitches = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    stitches.push({
      x: lerp(rear.x + 3, nose.x - 3, t),
      y: lerp(rear.y + 4.6, nose.y + 3.0, t),
    });
  }
  strokePts(g, stitches, {stroke: withAlpha('#F4E3C8', 0.55), lw: u(pose, 0.8, o), dash: [1.6 * S, 2.4 * S]});
  strokePts(g, top, {stroke: withAlpha('#FFEFD6', 0.7), lw: u(pose, 1.0, o)});
}

function drawDrivetrain(g, pose, P, o) {
  const b = pose.bike;
  const S = pose.scale ?? 1;
  const ring = b.chainring;
  const cog = b.cog;

  // Chain loop.
  const top = b.chain?.top ?? [];
  const bottom = b.chain?.bottom ?? [];
  if (top.length === 2 && bottom.length === 2) {
    strokePts(g, [top[0], top[1]], {stroke: P.frameDark, lw: 2.6 * S});
    strokePts(g, [bottom[0], bottom[1]], {stroke: P.frameDark, lw: 2.6 * S});
    strokePts(g, [top[0], top[1]], {stroke: withAlpha(P.brass, 0.85), lw: 1.5 * S, dash: [1.7 * S, 2.5 * S]});
    strokePts(g, [bottom[0], bottom[1]], {stroke: withAlpha(P.brass, 0.85), lw: 1.5 * S, dash: [1.7 * S, 2.5 * S]});
  }
  // Chain wrap arcs.
  g.save();
  g.strokeStyle = P.frameDark;
  g.lineWidth = 2.2 * S;
  g.beginPath();
  g.arc(ring.x, ring.y, ring.r + 1.6 * S, -0.35, 0.35);
  g.stroke();
  g.beginPath();
  g.arc(cog.x, cog.y, cog.r + 1.6 * S, Math.PI - 0.45, Math.PI + 0.45);
  g.stroke();
  g.restore();

  // Chainring.
  const ringGrad = radialGrad(g, {x: ring.x - ring.r * 0.4, y: ring.y - ring.r * 0.4}, ring.r * 1.4, [
    [0, mix(P.chainring, '#ffffff', 0.35)],
    [1, P.chainring],
  ]);
  circle(g, ring, ring.r, {fill: ringGrad, stroke: P.frameDark, lw: u(pose, 1.4, o)});
  g.save();
  g.strokeStyle = P.frameDark;
  g.lineWidth = u(pose, 1.7, o);
  const teeth = ring.teeth ?? 22;
  for (let i = 0; i < teeth; i++) {
    const a = ring.angle + (i / teeth) * TAU;
    g.beginPath();
    g.moveTo(ring.x + Math.cos(a) * (ring.r - 0.5), ring.y + Math.sin(a) * (ring.r - 0.5));
    g.lineTo(ring.x + Math.cos(a) * (ring.r + 1.7 * S), ring.y + Math.sin(a) * (ring.r + 1.7 * S));
    g.stroke();
  }
  // Spider arms.
  g.strokeStyle = withAlpha(P.frameDark, 0.55);
  g.lineWidth = u(pose, 2.2, o);
  for (let i = 0; i < 5; i++) {
    const a = ring.angle + (i / 5) * TAU + 0.3;
    g.beginPath();
    g.moveTo(ring.x + Math.cos(a) * 3, ring.y + Math.sin(a) * 3);
    g.lineTo(ring.x + Math.cos(a) * (ring.r - 2.6), ring.y + Math.sin(a) * (ring.r - 2.6));
    g.stroke();
  }
  g.restore();
  circle(g, {x: ring.x, y: ring.y}, 2.8 * S, {fill: P.brassDark});

  // Cog.
  circle(g, cog, cog.r, {fill: withAlpha(P.chainring, 0.9), stroke: P.frameDark, lw: u(pose, 1.0, o)});
  g.save();
  g.strokeStyle = P.frameDark;
  g.lineWidth = u(pose, 1.1, o);
  const cteeth = cog.teeth ?? 9;
  for (let i = 0; i < cteeth; i++) {
    const a = cog.angle + (i / cteeth) * TAU;
    g.beginPath();
    g.moveTo(cog.x + Math.cos(a) * (cog.r - 0.4), cog.y + Math.sin(a) * (cog.r - 0.4));
    g.lineTo(cog.x + Math.cos(a) * (cog.r + 1.3 * S), cog.y + Math.sin(a) * (cog.r + 1.3 * S));
    g.stroke();
  }
  g.restore();
}

function drawPedal(g, pose, platform, P, o) {
  const S = pose.scale ?? 1;
  const a = platform.topA;
  const b = platform.topB;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const n = {x: -Math.sin(ang), y: Math.cos(ang)};
  const th = platform.thickness * S;
  g.save();
  g.translate(platform.x, platform.y);
  g.rotate(ang);
  const w = platform.halfLen * 2 * S;
  const h = th;
  roundRectPath(g, -w / 2, -h / 2 - h * 0.06, w, h, 1.4 * S);
  g.fillStyle = P.frameDark;
  g.fill();
  roundRectPath(g, -w / 2 + 1.2 * S, -h / 2, w - 2.4 * S, h * 0.52, 1.1 * S);
  g.fillStyle = withAlpha(P.brass, 0.9);
  g.fill();
  g.strokeStyle = P.frameDark;
  g.lineWidth = u(pose, 1.0, o);
  roundRectPath(g, -w / 2, -h / 2 - h * 0.06, w, h, 1.4 * S);
  g.stroke();
  g.restore();
  circle(g, platform, 1.7 * S, {fill: P.brassDark});
}

function drawCrankArm(g, pose, arm, P, o) {
  const S = pose.scale ?? 1;
  const a = arm.a;
  const b = arm.b;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const n = {x: -Math.sin(ang), y: Math.cos(ang)};
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = P.frameDark;
  g.lineWidth = 6.6 * S;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = P.brass;
  g.lineWidth = 4.6 * S;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = withAlpha('#FFF3D6', 0.7);
  g.lineWidth = 1.3 * S;
  g.beginPath();
  g.moveTo(a.x + n.x * 1.2, a.y + n.y * 1.2);
  g.lineTo(b.x + n.x * 1.2, b.y + n.y * 1.2);
  g.stroke();
  g.restore();
}

function drawBar(g, pose, P, o) {
  const b = pose.bike;
  const S = pose.scale ?? 1;
  const bar = b.barPath;
  if (bar) {
    strokePts(g, bar, {stroke: P.frameDark, lw: 8.4 * S});
    strokePts(g, bar, {stroke: P.brass, lw: 4.6 * S});
    strokePts(g, bar, {stroke: withAlpha('#FFF3D6', 0.65), lw: 1.2 * S});
  }
  // Stem.
  drawTube(g, b.headTubeTop, b.stemClamp, 4.6 * S, pose, P, o);
  circle(g, b.stemClamp, 4.0 * S, {fill: P.brass, stroke: P.frameDark, lw: u(pose, 1.1, o)});
  // Grips (both sides, far one first).
  const gripFar = b.gripFar;
  if (gripFar) {
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = P.frameDark;
    g.lineWidth = 8.2 * S;
    g.beginPath();
    g.moveTo(gripFar.x - 5.5 * S, gripFar.y + 1.6 * S);
    g.lineTo(gripFar.x + 6.0 * S, gripFar.y - 0.4 * S);
    g.stroke();
    g.strokeStyle = P.grip;
    g.lineWidth = 6.2 * S;
    g.beginPath();
    g.moveTo(gripFar.x - 5.5 * S, gripFar.y + 1.6 * S);
    g.lineTo(gripFar.x + 6.0 * S, gripFar.y - 0.4 * S);
    g.stroke();
    g.restore();
  }
  const grip = b.handlebarGrip;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = P.frameDark;
  g.lineWidth = 9.0 * S;
  g.beginPath();
  g.moveTo(grip.x - 6.0 * S, grip.y + 1.4 * S);
  g.lineTo(grip.x + 7.0 * S, grip.y - 0.6 * S);
  g.stroke();
  g.strokeStyle = P.grip;
  g.lineWidth = 6.8 * S;
  g.beginPath();
  g.moveTo(grip.x - 6.0 * S, grip.y + 1.4 * S);
  g.lineTo(grip.x + 7.0 * S, grip.y - 0.6 * S);
  g.stroke();
  g.strokeStyle = withAlpha('#C48B63', 0.6);
  g.lineWidth = 1.2 * S;
  g.beginPath();
  g.moveTo(grip.x - 4.4 * S, grip.y - 0.6 * S);
  g.lineTo(grip.x + 5.2 * S, grip.y - 2.4 * S);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Legs and feet
// ---------------------------------------------------------------------------
function drawFoot(g, leg, pose, P, o) {
  const S = pose.scale ?? 1;
  const f = leg.foot;
  if (!f) return;
  const bb = bbox(f.outline);
  const grad = linearGrad(g, {x: bb.minX, y: bb.minY}, {x: bb.minX, y: bb.maxY}, [
    [0, mix(P.legNear, '#ffffff', 0.22)],
    [0.55, P.legNear],
    [1, mix(P.legNear, P.claw, 0.45)],
  ]);
  fillPts(g, f.outline, {fill: grad, stroke: P.ink, lw: u(pose, 1.45, o)});
  // Web lobes: three soft arcs from the ankle to the toe tips.
  const webFrom = {x: leg.ankle.x - 3.5 * S, y: leg.ankle.y + 5.5 * S};
  for (const toe of [f.toeC, f.toeB, f.toeA]) {
    g.save();
    g.beginPath();
    g.moveTo(webFrom.x, webFrom.y);
    g.quadraticCurveTo((webFrom.x + toe.x) / 2, (webFrom.y + toe.y) / 2 + 2.2 * S, toe.x, toe.y);
    g.strokeStyle = withAlpha(P.claw, 0.45);
    g.lineWidth = u(pose, 1.0, o);
    g.stroke();
    g.restore();
  }
  // Sole shadow between foot and platform.
  line(g, f.soleRear, f.soleFront, {stroke: withAlpha(P.ink, 0.55), lw: u(pose, 1.6, o)});
  // Toe separations.
  const ankle = leg.ankle;
  for (const toe of [f.toeA, f.toeB, f.toeC]) {
    line(g, {x: ankle.x - 1, y: ankle.y + 3}, toe, {stroke: withAlpha(P.ink, 0.45), lw: u(pose, 0.9, o)});
  }
  // Web highlight.
  strokePts(g, [f.heel, f.ankleBase, f.toeC], {stroke: withAlpha('#FFFFFF', 0.35), lw: u(pose, 1.1, o)});
  // Claws.
  for (const [claw, toe] of [[f.clawA, f.toeA], [f.clawB, f.toeB], [f.clawC, f.toeC]]) {
    g.save();
    g.beginPath();
    g.moveTo(toe.x, toe.y - 1.0 * S);
    g.quadraticCurveTo(claw.x, claw.y - 1.6 * S, claw.x + 0.6 * S, claw.y + 0.8 * S);
    g.quadraticCurveTo(claw.x - 1.2 * S, claw.y + 0.2 * S, toe.x, toe.y + 1.2 * S);
    g.closePath();
    g.fillStyle = P.claw;
    g.fill();
    g.restore();
  }
}

function drawLeg(g, leg, pose, P, o, far) {
  const S = pose.scale ?? 1;
  const hip = leg.hip;
  const knee = leg.knee;
  const ankle = leg.ankle;

  // Shin first: a slim scaled tarsus.
  const shinPts = [];
  const shinW = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    shinPts.push({x: lerp(knee.x, ankle.x, t), y: lerp(knee.y, ankle.y, t)});
    shinW.push(lerp(4.6, 3.3, t) * S);
  }
  g.save();
  ribbonPath(g, shinPts, shinW);
  g.fillStyle = linearGrad(g, {x: shinPts[0].x, y: shinPts[0].y}, {x: shinPts[8].x, y: shinPts[8].y}, [
    [0, mix(P.legNear, '#ffffff', 0.2)],
    [0.55, P.legNear],
    [1, mix(P.legNear, P.claw, 0.22)],
  ]);
  g.fill();
  g.strokeStyle = P.ink;
  g.lineWidth = u(pose, 1.25, o);
  g.stroke();
  g.restore();

  // Scale ticks on the light side.
  for (let i = 1; i <= 3; i++) {
    const t = 0.2 + i * 0.2;
    const p = {x: lerp(knee.x, ankle.x, t), y: lerp(knee.y, ankle.y, t)};
    const d = norm(sub(ankle, knee));
    const n = {x: -d.y, y: d.x};
    const w = lerp(4.4, 3.4, t) * S;
    const sgn = n.x < 0 ? -1 : 1;
    line(g, {x: p.x + n.x * w * 0.1 * sgn, y: p.y + n.y * w * 0.1 * sgn}, {x: p.x + n.x * w * 0.85 * sgn, y: p.y + n.y * w * 0.85 * sgn}, {
      stroke: withAlpha(P.claw, 0.35),
      lw: u(pose, 0.85, o),
    });
  }

  // Thigh (feathered trouser) drawn over the knee so the joint is never a ball.
  const thighPts = [];
  const widths = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const over = t > 0.86 ? (t - 0.86) / 0.14 : 0;
    const p = {
      x: lerp(hip.x, knee.x, t) + Math.sin(Math.PI * t) * 1.8 * S + (knee.x - hip.x) * 0.06 * over,
      y: lerp(hip.y, knee.y, t) + (knee.y - hip.y) * 0.06 * over,
    };
    thighPts.push(p);
    widths.push(lerp(18.0, 8.6, Math.pow(t, 0.7)) * S);
  }
  g.save();
  ribbonPath(g, thighPts, widths);
  g.fillStyle = linearGrad(g, {x: hip.x, y: hip.y}, {x: knee.x, y: knee.y}, [
    [0, mix(P.bodyMid, P.legNear, 0.42)],
    [0.35, mix(P.bodyMid, P.legNear, 0.22)],
    [1, mix(P.bodyMid, P.legNear, 0.34)],
  ]);
  g.fill();
  g.strokeStyle = P.ink;
  g.lineWidth = u(pose, 1.55, o);
  g.stroke();
  g.restore();
  // Soft crease where the thigh folds over the knee.
  g.save();
  const dT = norm(sub(knee, hip));
  const nT = {x: -dT.y, y: dT.x};
  const cA = {x: knee.x + nT.x * 7.5 * S, y: knee.y + nT.y * 7.5 * S};
  const cB = {x: knee.x - nT.x * 7.5 * S, y: knee.y - nT.y * 7.5 * S};
  g.beginPath();
  g.moveTo(cA.x, cA.y);
  g.quadraticCurveTo(knee.x - dT.x * 5 * S, knee.y - dT.y * 5 * S, cB.x, cB.y);
  g.strokeStyle = withAlpha(P.bodyShade, 0.55);
  g.lineWidth = u(pose, 1.3, o);
  g.stroke();
  g.restore();

  // Ankle joint: a small knob, mostly hidden by the foot.
  circle(g, ankle, 3.4 * S, {fill: mix(P.legNear, P.claw, 0.25), stroke: P.ink, lw: u(pose, 1.05, o)});
  drawFoot(g, leg, pose, P, o);
}

/**
 * A row of overlapping covert feathers drawn as one scalloped band: the top edge
 * follows the feather roots, the bottom edge is a chain of soft scallops through
 * the tips. Only the bottom edge gets a line, so the feather reads by value, not
 * by outline.
 */
function drawFeatherBand(g, items, {tone, edge, lw = 1, overshoot = 3, alpha = 1, tipT = 0.92}) {
  if (!items || items.length < 2) return;
  const n = items.length;
  const roots = items.map((it) => it.base);
  const tips = items.map((it) => ({
    x: it.base.x + (it.tip.x - it.base.x) * tipT,
    y: it.base.y + (it.tip.y - it.base.y) * tipT,
  }));
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(roots[0].x, roots[0].y);
  for (let i = 0; i < n; i++) g.lineTo(tips[i].x, tips[i].y);
  g.lineTo(roots[n - 1].x, roots[n - 1].y);
  g.closePath();
  g.fillStyle = tone;
  g.fill();
  const buildEdge = (dy) => {
    g.beginPath();
    g.moveTo(tips[0].x - overshoot, tips[0].y + dy);
    for (let i = 1; i < n; i++) {
      const cx = (tips[i - 1].x + tips[i].x) / 2;
      const cy = (tips[i - 1].y + tips[i].y) / 2;
      g.quadraticCurveTo(cx, cy + overshoot * 0.6 + dy, tips[i].x + overshoot, tips[i].y + dy);
    }
  };
  buildEdge(0);
  g.strokeStyle = edge;
  g.lineWidth = lw;
  g.stroke();
  buildEdge(-lw * 1.4);
  g.strokeStyle = withAlpha('#FFFFFF', 0.5);
  g.lineWidth = lw * 0.8;
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Body, neck, head, bill, crest, tail
// ---------------------------------------------------------------------------
function drawBody(g, pose, P, o) {
  const pel = pose.pelican;
  const body = pel.body;
  const S = pose.scale ?? 1;
  const bb = bbox(body.smooth);

  // Contact shadow under the belly, cast onto saddle and frame.
  castShadow(g, (gg) => trace(gg, body.smooth, true), {dx: 3.5, dy: 6.5, alpha: 0.16});

  g.save();
  trace(g, body.smooth, true);
  g.fillStyle = linearGrad(g, {x: bb.minX + bb.w * 0.15, y: bb.minY}, {x: bb.maxX - bb.w * 0.1, y: bb.maxY}, [
    [0, mix(P.bodyBase, '#ffffff', 0.34)],
    [0.42, P.bodyBase],
    [0.78, mix(P.bodyBase, P.bodyMid, 0.85)],
    [1, P.bodyMid],
  ]);
  g.fill();
  g.clip();

  // 1) form shading first
  g.fillStyle = radialGrad(g, {x: bb.cx - bb.w * 0.12, y: bb.maxY + bb.h * 0.18}, bb.h * 1.0, [
    [0, withAlpha(P.bodyShade, 0.55)],
    [0.55, withAlpha(P.bodyShade, 0.22)],
    [1, withAlpha(P.bodyShade, 0)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);
  g.fillStyle = linearGrad(g, {x: bb.minX + bb.w * 0.35, y: bb.minY + bb.h * 0.45}, {x: bb.maxX, y: bb.maxY}, [
    [0, withAlpha(P.bodyShade, 0)],
    [1, withAlpha(P.bodyShade, 0.34)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);
  // Warm bounce light from below.
  g.fillStyle = radialGrad(g, {x: bb.cx + bb.w * 0.05, y: bb.maxY + bb.h * 0.4}, bb.h * 0.7, [
    [0, withAlpha('#FFE7C4', 0.3)],
    [1, withAlpha('#FFE7C4', 0)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);

  // 2) feather structure on top of the shading so it stays legible
  for (let row = 0; row < body.featherRows.length; row++) {
    const r = body.featherRows[row];
    drawFeatherBand(g, r.items, {
      tone: withAlpha(mix(P.bodyMid, P.bodyBase, 0.25), 0.55),
      edge: withAlpha(mix(P.bodyShade, P.ink, 0.25), 0.5),
      lw: u(pose, 1.0, o),
      overshoot: 2.4,
    });
  }
  for (const item of body.scapulars) {
    g.save();
    leafPath(g, item);
    g.fillStyle = linearGrad(g, item.base, item.tip, [
      [0, mix(P.bodyBase, '#ffffff', 0.3)],
      [0.6, mix(P.bodyBase, P.bodyMid, 0.4)],
      [1, mix(P.bodyMid, P.bodyShade, 0.35)],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(P.bodyShade, 0.4);
    g.lineWidth = u(pose, 0.8, o);
    g.stroke();
    g.restore();
  }

  // 3) occlusion under the neck base and back rim light
  const nb = pel.neckDetail.from;
  g.fillStyle = radialGrad(g, {x: nb.x + 2, y: nb.y - 4}, 34, [
    [0, withAlpha(P.bodyShade, 0.45)],
    [1, withAlpha(P.bodyShade, 0)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);
  strokePts(g, body.backLine, {stroke: withAlpha(P.rim, 0.7), lw: 5.0 * S});
  strokePts(g, body.backLine, {stroke: withAlpha('#FFFFFF', 0.5), lw: 1.8 * S});
  g.restore();

  // Outline.
  strokePts(g, body.smooth, {stroke: P.ink, lw: u(pose, 2.05, o), closed: true});
}

function drawTail(g, pose, P, o) {
  const tail = pose.pelican.tail;
  const S = pose.scale ?? 1;
  // Tail coverts: a small feathered mound that blends the fan into the rump.
  g.save();
  g.beginPath();
  g.ellipse(tail.root.x + 6 * S, tail.root.y - 1.5 * S, 20 * S, 13 * S, -0.18, 0, TAU);
  g.fillStyle = linearGrad(g, {x: tail.root.x, y: tail.root.y - 14}, {x: tail.root.x, y: tail.root.y + 10}, [
    [0, mix(P.bodyBase, '#ffffff', 0.25)],
    [1, P.bodyMid],
  ]);
  g.fill();
  g.strokeStyle = withAlpha(P.ink, 0.55);
  g.lineWidth = u(pose, 1.1, o);
  g.stroke();
  g.restore();
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    const dark = i === tail.feathers.length - 1;
    g.save();
    roundedLeafPath(g, f);
    g.fillStyle = linearGrad(g, f.base, f.tip, dark
      ? [[0, mix(P.bodyMid, P.bodyBase, 0.6)], [0.78, P.bodyMid], [0.92, mix(P.black, P.bodyShade, 0.25)], [1, P.black]]
      : [[0, mix(P.bodyMid, P.bodyBase, 0.7)], [0.6, mix(P.bodyBase, P.bodyMid, 0.55)], [1, mix(P.bodyMid, P.bodyShade, 0.3)]]);
    g.fill();
    g.strokeStyle = withAlpha(P.bodyShade, 0.5);
    g.lineWidth = u(pose, 0.9, o);
    g.stroke();
    g.restore();
  }

}

function drawNeck(g, pose, P, o) {
  const n = pose.pelican.neckDetail;
  const S = pose.scale ?? 1;
  const widths = n.widths.map((w) => w * S);
  const sides = ribbonSides(n.path, widths);
  // Fill with a straight base edge (it sits inside the body), sides only stroked
  // later, so the neck never shows a "collar" line at the junction.
  g.save();
  g.beginPath();
  g.moveTo(sides.left[0].x, sides.left[0].y);
  for (let i = 1; i < sides.left.length; i++) g.lineTo(sides.left[i].x, sides.left[i].y);
  for (let i = sides.right.length - 1; i >= 0; i--) g.lineTo(sides.right[i].x, sides.right[i].y);
  g.closePath();
  const top = n.path[0];
  const bot = n.path[n.path.length - 1];
  g.fillStyle = linearGrad(g, {x: bot.x - 16 * S, y: bot.y}, {x: bot.x + 18 * S, y: top.y}, [
    [0, mix(P.bodyBase, P.bodyMid, 0.55)],
    [0.35, P.bodyBase],
    [0.8, mix(P.bodyBase, '#ffffff', 0.22)],
    [1, mix(P.bodyBase, '#ffffff', 0.3)],
  ]);
  g.fill();
  g.restore();

  // Back edge shadow.
  const back = [];
  for (let i = 0; i < n.path.length; i++) {
    const a = n.path[Math.max(0, i - 1)];
    const b = n.path[Math.min(n.path.length - 1, i + 1)];
    const d = norm(sub(b, a));
    const nr = {x: -d.y, y: d.x};
    const sgn = nr.x < 0 ? 1 : -1;
    back.push({x: n.path[i].x + nr.x * widths[i] * sgn, y: n.path[i].y + nr.y * widths[i] * sgn});
  }
  strokePts(g, back, {stroke: withAlpha(P.bodyShade, 0.8), lw: u(pose, 2.6, o)});

  // Side contours only (no base edge, no cap at the head either).
  g.save();
  g.strokeStyle = P.ink;
  g.lineWidth = u(pose, 1.7, o);
  g.lineCap = 'round';
  for (const side of [sides.left, sides.right]) {
    g.beginPath();
    g.moveTo(side[0].x, side[0].y);
    for (let i = 1; i < side.length; i++) g.lineTo(side[i].x, side[i].y);
    g.stroke();
  }
  g.restore();
}

function drawHead(g, pose, P, o) {
  const hd = pose.pelican.headDetail;
  const S = pose.scale ?? 1;
  const bb = bbox(hd.smooth);
  castShadow(g, (gg) => trace(gg, hd.smooth, true), {dx: 2.0, dy: 5.0, alpha: 0.13});
  g.save();
  trace(g, hd.smooth, true);
  g.fillStyle = linearGrad(g, {x: bb.minX, y: bb.minY}, {x: bb.maxX, y: bb.maxY}, [
    [0, mix(P.bodyBase, '#ffffff', 0.35)],
    [0.6, P.bodyBase],
    [1, P.bodyMid],
  ]);
  g.fill();
  g.clip();
  g.fillStyle = radialGrad(g, {x: bb.cx, y: bb.maxY + bb.h * 0.25}, bb.h * 0.8, [
    [0, withAlpha(P.bodyShade, 0.5)],
    [1, withAlpha(P.bodyShade, 0)],
  ]);
  g.fillRect(bb.minX - 6, bb.minY - 6, bb.w + 12, bb.h + 12);
  g.restore();

  strokePts(g, hd.smooth, {stroke: P.ink, lw: u(pose, 1.7, o), closed: true});

  // Brow ridge + cheek shading.
  g.save();
  const eyePre = hd.eye;
  g.beginPath();
  g.moveTo(eyePre.x - 9 * S, eyePre.y - 7 * S);
  g.quadraticCurveTo(eyePre.x + 2 * S, eyePre.y - 12 * S, eyePre.x + 10 * S, eyePre.y - 4 * S);
  g.strokeStyle = withAlpha(P.bodyShade, 0.55);
  g.lineWidth = u(pose, 1.4, o);
  g.stroke();
  g.restore();

  // Eye.
  const eye = hd.eye;
  circle(g, eye, eye.r * S, {fill: P.bodyBase, stroke: withAlpha(P.ink, 0.85), lw: u(pose, 1.0, o)});
  circle(g, eye, eye.r * 0.78 * S, {fill: P.iris});
  circle(g, {x: eye.x + 0.3 * S, y: eye.y + 0.2 * S}, eye.r * 0.46 * S, {fill: P.eye});
  circle(g, {x: eye.x - 1.0 * S, y: eye.y - 1.2 * S}, eye.r * 0.2 * S, {fill: withAlpha(P.glint, 0.95)});
}

function drawCrest(g, pose, P, o) {
  const crest = pose.pelican.crest;
  for (const p of crest.plumes) {
    g.save();
    leafPath(g, p);
    g.fillStyle = linearGrad(g, p.base, p.tip, [
      [0, mix(P.bodyMid, P.bodyShade, 0.3)],
      [0.6, mix(P.bodyBase, '#FFF3D2', 0.35)],
      [1, '#FBEFC9'],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(P.ink, 0.8);
    g.lineWidth = u(pose, 1.0, o);
    g.stroke();
    g.restore();
  }
}

function drawBill(g, pose, P, o) {
  const d = pose.pelican.beakDetail;
  const beak = pose.pelican.beak;
  const S = pose.scale ?? 1;
  const bb = bbox(d.topOutline);
  const bbP = bbox(d.pouch.outline);

  // Pouch (behind the upper mandible's gape line).
  castShadow(g, (gg) => trace(gg, d.pouch.outline, true), {dx: 2.0, dy: 3.5, alpha: 0.10});
  g.save();
  trace(g, d.pouch.outline, true);
  g.fillStyle = linearGrad(g, {x: bbP.minX, y: bbP.minY}, {x: bbP.minX + bbP.w * 0.2, y: bbP.maxY}, [
    [0, mix(P.pouchLight, '#FFFFFF', 0.18)],
    [0.34, P.pouchLight],
    [0.66, P.pouch],
    [1, mix(P.pouch, P.pouchShade, 0.9)],
  ]);
  g.fill();
  g.clip();
  // Wrinkles along the bag.
  const wr = d.pouch.inner;
  for (let i = 0; i < 4; i++) {
    const idx = Math.round(2 + i * 4);
    const a = wr[Math.min(wr.length - 1, idx)];
    const b = wr[Math.min(wr.length - 1, idx + 4)];
    if (!a || !b) continue;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo((a.x + b.x) / 2 + 2 * S, (a.y + b.y) / 2, b.x, b.y);
    g.strokeStyle = withAlpha(P.pouchShade, 0.35);
    g.lineWidth = u(pose, 1.0, o);
    g.stroke();
  }
  // Soft highlight in the upper front of the bag.
  g.fillStyle = radialGrad(g, {x: bbP.cx + bbP.w * 0.16, y: bbP.minY + bbP.h * 0.34}, bbP.w * 0.42, [
    [0, withAlpha('#FFE3CE', 0.6)],
    [1, withAlpha('#FFE3CE', 0)],
  ]);
  g.fillRect(bbP.minX - 6, bbP.minY - 6, bbP.w + 12, bbP.h + 12);
  // Throat occlusion where the bag meets the head.
  const th = d.pouch.throat;
  if (th) {
    g.fillStyle = radialGrad(g, th, 16 * S, [
      [0, withAlpha(P.pouchShade, 0.55)],
      [1, withAlpha(P.pouchShade, 0)],
    ]);
    g.fillRect(bbP.minX - 20, bbP.minY - 20, bbP.w + 40, bbP.h + 40);
  }
  g.restore();
  strokePts(g, d.pouch.outline, {stroke: P.ink, lw: u(pose, 1.45, o), closed: true});

  // Upper mandible.
  g.save();
  trace(g, d.topOutline, true);
  g.fillStyle = linearGrad(g, {x: bb.minX, y: bb.minY}, {x: bb.minX, y: bb.maxY}, [
    [0, P.billRidge],
    [0.35, P.billTop],
    [1, P.billShade],
  ]);
  g.fill();
  g.restore();

  // Ridge line.
  strokePts(g, d.ridge, {stroke: withAlpha(P.billRidge, 0.9), lw: u(pose, 1.6, o)});
  // Nostril.
  const n0 = d.ridge[2];
  const n1 = d.ridge[3];
  line(g, {x: n0.x + 1, y: n0.y + 1.8 * S}, {x: n0.x + 5 * S, y: n0.y + 2.4 * S}, {stroke: withAlpha(P.billHook, 0.55), lw: u(pose, 1.1, o)});

  // Hook.
  g.save();
  g.beginPath();
  const tip = d.tip;
  const hook = d.hookTip;
  g.moveTo(tip.x - 3 * S, tip.y - 2.5 * S);
  g.quadraticCurveTo(tip.x + 2.2 * S, tip.y + 1.2 * S, hook.x, hook.y);
  g.quadraticCurveTo(tip.x - 1.2 * S, tip.y + 2.4 * S, tip.x - 3.2 * S, tip.y + 0.4 * S);
  g.closePath();
  g.fillStyle = P.billHook;
  g.fill();
  g.restore();

  // Outlines: gape line then the upper profile.
  strokePts(g, d.gape, {stroke: P.ink, lw: u(pose, 1.5, o)});
  strokePts(g, [...d.ridge.slice(0, -1), d.hookTip], {stroke: P.ink, lw: u(pose, 1.6, o)});
}

// ---------------------------------------------------------------------------
// Wings
// ---------------------------------------------------------------------------
function drawWing(g, wing, pose, P, o, far) {
  const S = pose.scale ?? 1;
  const {shoulder, elbow, wrist, grip} = wing;
  const bb = bbox(wing.outline);

  // Cast shadow onto the body.
  castShadow(g, (gg) => trace(gg, wing.outline, true), {dx: 3.4, dy: 5.0, alpha: 0.15});

  // Primaries: short dark-tipped blades along the trailing edge of the wing.
  for (let i = wing.primaries.length - 1; i >= 0; i--) {
    const p = wing.primaries[i];
    g.save();
    leafPath(g, p);
    g.fillStyle = linearGrad(g, p.base, p.tip, [
      [0, mix(P.bodyBase, P.bodyMid, 0.4)],
      [0.45, mix(P.bodyMid, P.bodyBase, 0.25)],
      [0.66, mix(P.bodyShade, P.bodyBase, 0.2)],
      [1, mix(P.black, P.bodyShade, 0.35)],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(P.ink, 0.55);
    g.lineWidth = u(pose, 0.9, o);
    g.stroke();
    g.restore();
  }

  // Wing mass.
  g.save();
  trace(g, wing.outline, true);
  g.fillStyle = linearGrad(g, {x: bb.cx, y: bb.minY}, {x: bb.cx - bb.w * 0.3, y: bb.maxY}, [
    [0, mix(P.bodyBase, '#ffffff', 0.34)],
    [0.4, mix(P.bodyBase, P.bodyMid, 0.26)],
    [0.82, mix(P.bodyMid, P.bodyBase, 0.3)],
    [1, mix(P.bodyMid, P.bodyShade, 0.26)],
  ]);
  g.fill();
  g.clip();
  // Feather rows across the wing: soft scalloped arcs from the leading edge to
  // the trailing edge (never straight scratches).
  const dW = norm(sub(grip, shoulder));
  const nx = -dW.y;
  const ny = dW.x;
  const lead = wing.leading;
  const trail = wing.trailing;
  if (lead && trail && lead.length > 4 && trail.length > 4) {
    for (let i = 1; i <= 3; i++) {
      const idx = Math.min(lead.length - 1, Math.round((lead.length - 1) * (i / 4)));
      const a = lead[idx];
      const b = trail[Math.min(trail.length - 1, Math.round((trail.length - 1) * (i / 4)))];
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(
        (a.x + b.x) / 2 + dW.x * 5 - nx * 2,
        (a.y + b.y) / 2 + dW.y * 5 - ny * 2,
        b.x,
        b.y,
      );
      g.strokeStyle = withAlpha(P.bodyShade, 0.4);
      g.lineWidth = u(pose, 1.0, o);
      g.stroke();
      // Light line just behind each row edge.
      g.beginPath();
      g.moveTo(a.x + dW.x * 1.6, a.y + dW.y * 1.6);
      g.quadraticCurveTo(
        (a.x + b.x) / 2 + dW.x * 6.4 - nx * 2,
        (a.y + b.y) / 2 + dW.y * 6.4 - ny * 2,
        b.x + dW.x * 1.6,
        b.y + dW.y * 1.6,
      );
      g.strokeStyle = withAlpha('#FFFFFF', 0.32);
      g.lineWidth = u(pose, 0.8, o);
      g.stroke();
    }
  }
  // Coverts along the root.
  drawFeatherBand(g, wing.coverts.slice(0, 3), {
    tone: mix(P.bodyBase, P.bodyMid, 0.42),
    edge: withAlpha(P.bodyShade, 0.3),
    lw: u(pose, 0.9, o),
  });
  // Leading edge light, trailing edge shade.
  g.fillStyle = linearGrad(g, {x: bb.cx, y: bb.cy}, {x: bb.cx + nx * bb.w * 0.5, y: bb.cy + ny * bb.h * 0.5}, [
    [0, withAlpha(P.bodyShade, 0)],
    [1, withAlpha(P.bodyShade, 0.32)],
  ]);
  g.fillRect(bb.minX - 8, bb.minY - 8, bb.w + 16, bb.h + 16);
  g.restore();

  // Silhouette.
  strokePts(g, wing.outline, {stroke: P.ink, lw: u(pose, 1.75, o), closed: true});

  // The hand closing on the grip.
  g.save();
  g.beginPath();
  g.ellipse(grip.x - 1.0 * S, grip.y - 2.2 * S, 8.4 * S, 6.6 * S, -0.3, 0, TAU);
  g.fillStyle = linearGrad(g, {x: grip.x - 9, y: grip.y - 9}, {x: grip.x + 6, y: grip.y + 5}, [
    [0, mix(P.bodyBase, '#ffffff', 0.28)],
    [1, mix(P.bodyMid, P.bodyShade, 0.22)],
  ]);
  g.fill();
  g.strokeStyle = P.ink;
  g.lineWidth = u(pose, 1.35, o);
  g.stroke();
  g.restore();

  // Two "fingers" curling over the grip.
  for (const f of wing.gripFeathers ?? []) {
    g.save();
    leafPath(g, f);
    g.fillStyle = linearGrad(g, f.base, f.tip, [
      [0, mix(P.bodyBase, P.bodyMid, 0.4)],
      [0.5, mix(P.bodyMid, P.bodyBase, 0.25)],
      [1, mix(P.black, P.bodyShade, 0.3)],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(P.ink, 0.85);
    g.lineWidth = u(pose, 1.0, o);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Public entry points
// ---------------------------------------------------------------------------
const LAYER_FN = {
  farWing: (g, pose, P, o) => drawWing(g, pose.pelican.wingFar, pose, P, o, true),
  farLeg: (g, pose, P, o) => drawLeg(g, pose.pelican.legFar, pose, P, o, true),
  farCrank: (g, pose, P, o) => {
    drawCrankArm(g, pose, pose.bike.crankArmFar, P, o);
    drawPedal(g, pose, pose.bike.pedalPlatformFar, P, o);
  },
  wheels: (g, pose, P, o) => {
    drawWheel(g, pose.bike.rearWheel, pose, P, o, false);
    drawWheel(g, pose.bike.frontWheel, pose, P, o, true);
  },
  frame: (g, pose, P, o) => drawFrame(g, pose, P, o),
  nearCrank: (g, pose, P, o) => {
    drawCrankArm(g, pose, pose.bike.crankArmNear, P, o);
    drawPedal(g, pose, pose.bike.pedalPlatformNear, P, o);
  },
  nearLeg: (g, pose, P, o) => drawLeg(g, pose.pelican.legNear, pose, P, o, false),
  tail: (g, pose, P, o) => drawTail(g, pose, P, o),
  body: (g, pose, P, o) => drawBody(g, pose, P, o),
  neck: (g, pose, P, o) => drawNeck(g, pose, P, o),
  neckCoverts: (g, pose, P, o) => {
    const P2 = P;
    for (const c of pose.pelican.neckDetail.coverts) {
      g.save();
      leafPath(g, c);
      g.fillStyle = linearGrad(g, c.base, c.tip, [
        [0, mix(P2.bodyBase, '#ffffff', 0.25)],
        [1, P2.bodyMid],
      ]);
      g.fill();
      g.strokeStyle = withAlpha(P2.bodyShade, 0.95);
      g.lineWidth = u(pose, 0.9, o);
      g.stroke();
      g.restore();
    }
  },
  head: (g, pose, P, o) => {
    drawCrest(g, pose, P, o);
    drawHead(g, pose, P, o);
  },
  bill: (g, pose, P, o) => drawBill(g, pose, P, o),
  nearWing: (g, pose, P, o) => drawWing(g, pose.pelican.wingNear, pose, P, o, false),
};

/** Draw a single named layer of a panel-space pose. */
export function drawRigLayer(g, pose, layer, options = {}) {
  const fn = LAYER_FN[layer];
  if (!fn) throw new Error('drawRigLayer: unknown layer "' + layer + '"');
  const o = resolveOptions(options);
  const far = layer.startsWith('far');
  const P = far ? o.farPalette : o.palette;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  fn(g, pose, P, o);
  g.restore();
  return pose;
}

/**
 * Draw the neutral pelican rider (rig + bike) in panel coordinates.
 * @param {CanvasRenderingContext2D} g
 * @param {object} pose PelicanPose already transformed by transformPose()
 * @param {object} [options]
 */
export function drawNeutralRider(g, pose, options = {}) {
  if (!pose || !pose.bike || !pose.pelican) {
    throw new TypeError('drawNeutralRider: a PelicanPose is required');
  }
  const o = resolveOptions(options);
  const only = o.only ? new Set(o.only) : null;
  const skip = o.skip ? new Set(o.skip) : null;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const layer of RIG_LAYERS) {
    if (only && !only.has(layer)) continue;
    if (skip && skip.has(layer)) continue;
    drawRigLayer(g, pose, layer, options);
  }
  g.restore();
  return pose;
}

export default drawNeutralRider;