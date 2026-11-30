// Pelican skeleton solver: body, S-neck, head, hooked bill, gular pouch, crest,
// tail fan, both wings (two-bone IK onto the handlebar) and both legs (two-bone
// IK onto the pedals + webbed feet). Pure functions of the rider state.
import {PELICAN} from './constants.js';
import {
  TAU,
  add,
  sub,
  mul,
  dot,
  len,
  norm,
  perp,
  backNormal,
  offsetPolyline,
  rot,
  lerp,
  clamp,
  clamp01,
  smoothstep01,
  twoBoneIK,
  sampleBezier3,
  sampleCatmullRom,
  resample,
  tangents,
  polar,
  angleOf,
  mod,
} from './mathx.js';

const P = PELICAN;

// ---------------------------------------------------------------------------
// Secondary motion. Every term is a 2x harmonic of the pedal phase, so the pose
// is exactly periodic in one crank revolution and anti-symmetric in half a turn.
// ---------------------------------------------------------------------------
export function secondaryMotion(pedalPhase) {
  const th = TAU * pedalPhase;
  const s = (phase) => Math.sin(2 * th + phase);
  return {
    bobY: 1.2 * s(0.9),
    swayX: 0.5 * s(2.1),
    bodyPitch: 0.0157 * s(1.4),
    headBobY: 0.45 * s(1.25),
    headSwayX: 0.25 * s(1.9),
    neckSway: 0.9 * s(2.45),
    pouchSag: 1.2 * s(2.8),
    pouchAngle: 0.0175 * s(2.8),
    crestAngle: 0.0384 * s(2.4),
    tailAngle: 0.0279 * s(3.1),
    wingFlex: 1.2 * s(2.6),
    beakLift: 0.0087 * s(2.05),
  };
}

/** Rigid transform: rotate around pivot then translate. */
function xf(p, pivot, ang, dx, dy) {
  const v = rot(sub(p, pivot), ang);
  return {x: pivot.x + v.x + dx, y: pivot.y + v.y + dy};
}

// ---------------------------------------------------------------------------
// Body
// ---------------------------------------------------------------------------

// Feather layout in the body's own frame. Rows are scalloped coverts on the
// breast/flank; scapulars are the longer pointed feathers over the shoulder.
const FEATHER_ROW_SPECS = [
  {from: {x: 46, y: -214}, to: {x: -44, y: -206}, n: 7, sag: 9, drop: 9.0, width: 6.2},
  {from: {x: 40, y: -200}, to: {x: -50, y: -192}, n: 7, sag: 9, drop: 8.4, width: 5.8},
  {from: {x: 28, y: -186}, to: {x: -36, y: -178}, n: 5, sag: 5, drop: 7.2, width: 5.0},
];

const SCAPULAR_SPECS = [
  {x: -52, y: -222, dx: -12, dy: 12, w: 5.6},
  {x: -36, y: -236, dx: -13, dy: 12, w: 5.4},
  {x: -18, y: -246, dx: -13, dy: 11, w: 5.0},
  {x: 2, y: -250, dx: -12, dy: 10, w: 4.6},
];

function buildFeatherRows(map) {
  return FEATHER_ROW_SPECS.map((spec) => {
    const items = [];
    for (let i = 0; i < spec.n; i++) {
      const t = i / (spec.n - 1);
      const x = spec.from.x + (spec.to.x - spec.from.x) * t;
      const y = spec.from.y + (spec.to.y - spec.from.y) * t + spec.sag * Math.sin(Math.PI * t);
      const base = map({x, y});
      const ctrl = map({x: x - 1.2, y: y + spec.drop * 0.5});
      const tip = map({x: x - 2.0, y: y + spec.drop});
      items.push({base, ctrl, tip, width: spec.width});
    }
    return {items};
  });
}

function buildScapulars(map) {
  return SCAPULAR_SPECS.map((s) => ({
    base: map({x: s.x, y: s.y}),
    ctrl: map({x: s.x + s.dx * 0.45, y: s.y + s.dy * 0.55}),
    tip: map({x: s.x + s.dx, y: s.y + s.dy}),
    width: s.w,
  }));
}

function solveBody(mo) {
  const pivot = P.hip;
  const map = (p) => xf(p, pivot, mo.bodyPitch, mo.swayX, mo.bobY);
  const outline = P.bodyOutline.map(map);
  const hip = map(P.hip);
  const shoulder = map(P.shoulder);
  const neckBase = map(P.neckBase);
  // Back line: the single most important silhouette stroke.
  const backAnchors = [
    {x: -84, y: -186},
    {x: -58, y: -214},
    {x: -24, y: -238},
    {x: 6, y: -250},
    {x: 30, y: -252},
  ].map(map);
  return {
    map,
    hip,
    shoulder,
    neckBase,
    outline,
    smooth: sampleCatmullRom(outline, {closed: true, perSegment: 6}),
    backLine: sampleCatmullRom(backAnchors, {closed: false, perSegment: 8}),
    featherRows: buildFeatherRows(map),
    scapulars: buildScapulars(map),
    torso: {
      x: (hip.x + shoulder.x) / 2,
      y: (hip.y + shoulder.y) / 2,
      angle: angleOf(hip, shoulder),
      width: P.torsoWidth,
      height: Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y),
    },
    pitch: mo.bodyPitch,
  };
}

// ---------------------------------------------------------------------------
// Neck: S curve from the body's neck base to the head's occiput.
// ---------------------------------------------------------------------------
function solveNeck(body, headCenter, headAngle, mo) {
  const from = body.neckBase;
  const s = P.head.r / 19;
  // End the neck slightly INSIDE the head so the head has no visible seam.
  const to = {
    x: headCenter.x + rot({x: -4 * s, y: 3 * s}, headAngle).x,
    y: headCenter.y + rot({x: -4 * s, y: 3 * s}, headAngle).y,
  };
  const c1 = add(from, rot({x: 30, y: -16}, body.pitch));
  const c2 = add(to, rot({x: -20 + mo.neckSway * 0.35, y: 14}, headAngle));
  const pts = sampleBezier3(from, c1, c2, to, 20);
  const widths = pts.map((_, i) => {
    const p = i / (pts.length - 1);
    const base = lerp(P.neckW0, P.neckW1, smoothstep01(p));
    return base + 2.0 * Math.sin(Math.PI * p) * (1 - p * 0.4);
  });
  const coverts = [];
  const cBase = pts[3];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const a = -2.72 + t * 1.15 + body.pitch;
    const len = 13 - Math.abs(t - 0.4) * 7;
    const root = {x: cBase.x - 6 + t * 13, y: cBase.y + 1.5 + Math.abs(t - 0.5) * 3};
    coverts.push({
      base: root,
      ctrl: {x: root.x + Math.cos(a) * len * 0.5, y: root.y + Math.sin(a) * len * 0.5},
      tip: {x: root.x + Math.cos(a) * len, y: root.y + Math.sin(a) * len},
      width: 4.4 - Math.abs(t - 0.5) * 2.0,
    });
  }
  return {from, to, ctrl1: c1, ctrl2: c2, path: pts, widths, mid: pts[10], coverts};
}

// ---------------------------------------------------------------------------
// Head, bill, pouch, crest, eye
// ---------------------------------------------------------------------------
const HEAD_SHAPE = [
  {x: -19, y: 1},
  {x: -16, y: -10},
  {x: -6, y: -17},
  {x: 6, y: -17},
  {x: 16, y: -10},
  {x: 19, y: 1},
  {x: 15, y: 12},
  {x: 3, y: 17},
  {x: -10, y: 13},
];

function solveHead(mo, headAngle) {
  const center = {
    x: P.head.x + mo.headSwayX,
    y: P.head.y + mo.headBobY,
  };
  const s = P.head.r / 19;
  const outline = HEAD_SHAPE.map((p) => add(center, rot({x: p.x * s, y: p.y * s}, headAngle)));
  return {
    x: center.x,
    y: center.y,
    r: P.head.r,
    angle: headAngle,
    outline,
    smooth: sampleCatmullRom(outline, {closed: true, perSegment: 6}),
    eye: {
      x: center.x + rot({x: 8.5 * s, y: -6.4 * s}, headAngle).x,
      y: center.y + rot({x: 8.5 * s, y: -6.4 * s}, headAngle).y,
      r: 4.6 * s,
    },
    occiput: {x: center.x + rot({x: -12 * s, y: 8 * s}, headAngle).x, y: center.y + rot({x: -12 * s, y: 8 * s}, headAngle).y},
  };
}

function solveBeak(head, mo, headAngle) {
  const ang = P.beakAngle + headAngle * 0.35 + mo.beakLift;
  const u = {x: Math.cos(ang), y: Math.sin(ang)};
  const up = {x: Math.sin(ang), y: -Math.cos(ang)}; // "up" normal of the bill
  const base = add(head, rot(P.beakBaseOffset, headAngle));

  const L = P.beakLength;
  const baseHalf = P.beakBaseHalf;
  const tipHalf = P.beakTipHalf;
  const halfAt = (s) => lerp(baseHalf, tipHalf, Math.pow(s, 0.85));

  const centerline = (s) => add(base, add(mul(u, L * s), mul(up, -1.6 * s * s)));
  const ridge = (s) => add(centerline(s), mul(up, halfAt(s)));
  const gape = (s) => add(centerline(s), mul(up, -halfAt(s)));

  const tip = centerline(1);
  const hookTip = add(add(tip, mul(u, 2.2)), mul(up, -P.beakHook));

  const ridgePts = [];
  const gapePts = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    ridgePts.push(ridge(s));
    gapePts.push(gape(s));
  }

  // Gular pouch: a soft bag hanging from the jaw and the whole underside of the
  // bill. Throat anchor sits under the head, behind the bill base, so the rear
  // edge reads as a bag instead of a straight fin.
  const depth = P.pouchDepth + mo.pouchSag;
  const down = {x: -up.x, y: -up.y};
  const throat = add(head, rot({x: 3, y: 17}, headAngle));
  const bagP0 = throat;
  const bagP1 = add(throat, add(mul(u, L * 0.16), mul(down, depth * 1.02)));
  const bagP2 = add(tip, add(mul(u, -L * 0.30), mul(down, depth * 1.10)));
  const bagP3 = add(tip, mul(u, -1.2));
  const pouchOutline = sampleBezier3(bagP0, bagP1, bagP2, bagP3, 18);
  const pouchInner = pouchOutline.map((p, i) => {
    const g = gape(i / (pouchOutline.length - 1));
    return {x: (p.x + g.x) / 2 + 1.5, y: (p.y + g.y) / 2 - 2};
  });
  let pouchDeepest = pouchOutline[0];
  for (const p of pouchOutline) if (p.y > pouchDeepest.y) pouchDeepest = p;

  return {
    x: base.x,
    y: base.y,
    angle: ang,
    length: L,
    tip,
    hookTip,
    center: centerline(0.5),
    ridge: ridgePts,
    gape: gapePts,
    topOutline: [...ridgePts, hookTip, ...gapePts.slice().reverse()],
    pouch: {
      x: pouchDeepest.x,
      y: pouchDeepest.y,
      rx: L * 0.42,
      ry: (P.pouchDepth + mo.pouchSag) * 0.9,
      angle: ang + mo.pouchAngle,
      outline: [...pouchOutline, ...gapePts.slice().reverse()],
      deepest: pouchDeepest,
      inner: pouchInner,
      throat,
    },
  };
}

function solveCrest(head, mo, headAngle) {
  const root = add(head, rot({x: -10, y: -12}, headAngle));
  const specs = [
    {len: 16, ang: -2.62, w: 4.6},
    {len: 20, ang: -2.36, w: 5.2},
    {len: 17, ang: -2.06, w: 4.4},
    {len: 12, ang: -1.82, w: 3.4},
  ];
  return {
    root,
    plumes: specs.map((sp, i) => {
      const a = sp.ang + mo.crestAngle * (0.6 + 0.2 * i) + headAngle * 0.4;
      const dir = {x: Math.cos(a), y: Math.sin(a)};
      const ctrl = add(root, add(mul(dir, sp.len * 0.55), {x: 0, y: -sp.len * 0.22}));
      return {
        base: add(root, mul(dir, 2.4)),
        ctrl,
        tip: add(root, mul(dir, sp.len)),
        width: sp.w,
        angle: a,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Tail fan
// ---------------------------------------------------------------------------
function solveTail(body, mo) {
  const root = body.map(P.tailRoot);
  const feathers = [];
  for (let i = 0; i < P.tailCount; i++) {
    const t = P.tailCount === 1 ? 0 : i / (P.tailCount - 1);
    const spread = lerp(-0.26, 0.46, t);
    const a = Math.PI + spread + mo.tailAngle;
    const l = P.tailLen * (0.80 + 0.20 * Math.sin(Math.PI * (0.2 + 0.68 * t)));
    const dir = {x: Math.cos(a), y: Math.sin(a)};
    const base = add(root, mul(dir, 6));
    const tip = add(root, mul(dir, l));
    const ctrl = add(root, add(mul(dir, l * 0.56), mul({x: -dir.y, y: dir.x}, (t - 0.5) * 10)));
    feathers.push({base, ctrl, tip, width: 11.5 - 2.0 * Math.abs(t - 0.5), angle: a});
  }
  return {root, feathers};
}

// ---------------------------------------------------------------------------
// Wings: folded wing reaching the handlebar (elbow forward of the chord).
// ---------------------------------------------------------------------------
function solveWing(cfg, flex, map) {
  const shoulder = map(cfg.shoulder);
  const wrist = map(cfg.wrist);
  const grip = map(cfg.grip);
  const chord = norm(sub(wrist, shoulder));
  const normal = {x: -chord.y, y: chord.x};
  const ik = twoBoneIK(shoulder, wrist, cfg.upper, cfg.fore, cfg.elbowSide);
  // Wing bones keep their exact length; the "breathing" comes from the body bob
  // moving the shoulder, which changes the elbow while the wrist stays on the bar.
  const elbow = ik.joint;

  const dU = norm(sub(elbow, shoulder));
  const dF = norm(sub(wrist, elbow));
  const nU = backNormal(dU);
  const nF = backNormal(dF);

  // One tapered feathered limb: shoulder -> elbow -> wrist.
  const path = sampleCatmullRom([shoulder, elbow, wrist], {closed: false, perSegment: 5});
  const n = path.length;
  const widths = path.map((_, i) => {
    const t = i / (n - 1);
    if (t < 0.5) return lerp(cfg.wShoulder, cfg.wElbow, smoothstep01(t / 0.5));
    return lerp(cfg.wElbow, cfg.wWrist, smoothstep01((t - 0.5) / 0.5));
  });
  const sides = offsetPolyline(path, widths);
  const outline = sampleCatmullRom(cfg.shape.map(map), {closed: true, perSegment: 3});

  // Primaries at the hand: short fan curling back and down over the grip.
  const primaries = [];
  const pn = cfg.primaries;
  const handDir = norm(sub(grip, wrist));
  for (let i = 0; i < pn; i++) {
    const t = i / (pn - 1);
    const a = lerp(2.54, 3.02, t);
    const l = lerp(15, 24, t);
    const base = add(wrist, add(mul(handDir, -2.0 + t * 6.0), mul(nF, -2.0 + t * 5.0)));
    const dir = {x: Math.cos(a), y: Math.sin(a)};
    const ctrl = add(base, add(mul(dir, l * 0.52), mul(perp(dir), 2.2 - t * 1.2)));
    primaries.push({base, ctrl, tip: add(base, mul(dir, l)), width: lerp(6.4, 4.2, t), angle: a});
  }

  // Two short feathers curling forward over the grip: the wing "fingers".
  const gripFeathers = [0, 1].map((i) => {
    const a = 0.18 + i * 0.46;
    const l = 11.5 - i * 2.2;
    const dir = {x: Math.cos(a), y: Math.sin(a)};
    const base = add(grip, {x: -1.5 + i * 1.4, y: -3.2 - i * 1.5});
    return {
      base,
      ctrl: add(base, add(mul(dir, l * 0.55), {x: 0, y: 1.4})),
      tip: add(base, mul(dir, l)),
      width: 3.0 - i * 0.5,
      angle: a,
    };
  });

  // Covert rows hugging the trailing edge of the limb.
  const coverts = [];
  const covertRow = (a, b, count, w) => {
    const d = norm(sub(b, a));
    const nn = backNormal(d);
    for (let i = 0; i < count; i++) {
      const tt = (i + 0.6) / (count + 0.2);
      const c = {x: lerp(a.x, b.x, tt), y: lerp(a.y, b.y, tt)};
      const base = add(c, mul({x: -nn.x, y: -nn.y}, w * 0.35));
      const tip = add(c, mul(nn, w * 0.85));
      coverts.push({
        base,
        ctrl: {x: (base.x + tip.x) / 2 + d.x * 1.5, y: (base.y + tip.y) / 2 + d.y * 1.5},
        tip,
        width: w * 0.52,
      });
    }
  };
  covertRow(shoulder, elbow, 3, 14);
  covertRow(elbow, wrist, 2, 8);

  return {
    shoulder,
    elbow,
    wrist,
    grip,
    chord,
    normal,
    path,
    widths,
    outline,
    primaries,
    gripFeathers,
    coverts,
    leading: sides.left,
    trailing: sides.right,
  };
}

function mid2(a, b) {
  return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
}

// ---------------------------------------------------------------------------
// Legs + webbed feet
// ---------------------------------------------------------------------------
function solveFoot(pedalAxle, platform) {
  const F = P.foot;
  const at = (p) => ({x: pedalAxle.x + p.x, y: pedalAxle.y + p.y});
  const pts = [
    at(F.heel),
    at({x: -13, y: -6.2}),
    at(F.heelTop),
    at(F.ankleBase),
    at(F.toeC),
    at(F.toeB),
    at(F.toeA),
    at(F.ball),
  ];
  return {
    heel: at(F.heel),
    ball: at(F.ball),
    toeA: at(F.toeA),
    toeB: at(F.toeB),
    toeC: at(F.toeC),
    ankleBase: at(F.ankleBase),
    clawA: at({x: F.toeA.x + F.clawLen, y: F.toeA.y + 0.6}),
    clawB: at({x: F.toeB.x + F.clawLen * 0.8, y: F.toeB.y + 0.4}),
    clawC: at({x: F.toeC.x + F.clawLen * 0.6, y: F.toeC.y + 0.3}),
    outline: sampleCatmullRom(pts, {closed: true, perSegment: 5}),
    soleRear: at({x: F.heel.x + 1, y: F.soleY}),
    soleFront: at({x: F.toeA.x - 1.5, y: F.soleY}),
    pedal: {...platform},
  };
}

function solveLeg(hip, pedalAxle, ankleOffset, platform) {
  const ankle = {x: pedalAxle.x + ankleOffset.x, y: pedalAxle.y + ankleOffset.y};
  const ik = twoBoneIK(hip, ankle, P.leg.thigh, P.leg.shin, P.leg.kneeSide);
  const foot = solveFoot(pedalAxle, platform);
  return {
    hip: {...hip},
    knee: ik.joint,
    ankle,
    heel: foot.heel,
    toe: foot.toeA,
    foot,
    kneeAngle: kneeAngle(hip, ik.joint, ankle),
    reach: ik.reach,
  };
}

/** Interior knee angle in degrees (180 = straight). */
export function kneeAngle(a, b, c) {
  const u = sub(a, b);
  const v = sub(c, b);
  const lu = len(u);
  const lv = len(v);
  if (lu < 1e-9 || lv < 1e-9) return 180;
  return (Math.acos(clamp(dot(u, v) / (lu * lv), -1, 1)) * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Full pelican
// ---------------------------------------------------------------------------
export function solvePelican(rider, bike) {
  const phase = Number.isFinite(rider.pedalPhase) ? rider.pedalPhase : 0;
  const mo = secondaryMotion(phase);
  const body = solveBody(mo);
  const headAngle = P.headAngle + mo.bodyPitch * 0.25;
  const neck = solveNeck(body, {x: P.head.x + mo.headSwayX, y: P.head.y + mo.headBobY}, headAngle, mo);
  const head = solveHead(mo, headAngle);
  const beak = solveBeak(head, mo, headAngle);
  const crest = solveCrest(head, mo, headAngle);
  const tail = solveTail(body, mo);

  const wingNear = solveWing(P.wing, mo.wingFlex, body.map);
  const wingFar = solveWing(P.wingFar, -mo.wingFlex * 0.7, body.map);

  const legNear = solveLeg(body.hip, bike.pedalNear, P.leg.ankleOffset, bike.pedalPlatformNear);
  const legFar = solveLeg(body.hip, bike.pedalFar, P.leg.ankleOffset, bike.pedalPlatformFar);

  return {
    hip: body.hip,
    torso: body.torso,
    shoulder: body.shoulder,
    neck: {x: neck.mid.x, y: neck.mid.y},
    head: {x: head.x, y: head.y, r: head.r, angle: head.angle},
    beak: {x: beak.x, y: beak.y, length: beak.length, angle: beak.angle},
    pouch: {x: beak.pouch.x, y: beak.pouch.y, rx: beak.pouch.rx, ry: beak.pouch.ry, angle: beak.pouch.angle},

    legNear,
    legFar,
    wingNear: {
      shoulder: wingNear.shoulder,
      elbow: wingNear.elbow,
      wrist: wingNear.wrist,
      grip: wingNear.grip,
      outline: wingNear.outline,
      primaries: wingNear.primaries,
      gripFeathers: wingNear.gripFeathers,
      coverts: wingNear.coverts,
      leading: wingNear.leading,
      trailing: wingNear.trailing,
    },
    wingFar: {
      shoulder: wingFar.shoulder,
      elbow: wingFar.elbow,
      wrist: wingFar.wrist,
      grip: wingFar.grip,
      outline: wingFar.outline,
      primaries: wingFar.primaries,
      gripFeathers: wingFar.gripFeathers,
      coverts: wingFar.coverts,
      leading: wingFar.leading,
      trailing: wingFar.trailing,
    },

    // --- extras ---
    body: {
      outline: body.outline,
      smooth: body.smooth,
      backLine: body.backLine,
      featherRows: body.featherRows,
      scapulars: body.scapulars,
      pitch: body.pitch,
    },
    neckDetail: {
      from: neck.from,
      to: neck.to,
      ctrl1: neck.ctrl1,
      ctrl2: neck.ctrl2,
      path: neck.path,
      widths: neck.widths,
      coverts: neck.coverts,
    },
    headDetail: {
      outline: head.outline,
      smooth: head.smooth,
      eye: head.eye,
      occiput: head.occiput,
    },
    beakDetail: {
      tip: beak.tip,
      hookTip: beak.hookTip,
      center: beak.center,
      ridge: beak.ridge,
      gape: beak.gape,
      topOutline: beak.topOutline,
      pouch: beak.pouch,
    },
    crest,
    tail,
    motion: mo,
  };
}

export default solvePelican;