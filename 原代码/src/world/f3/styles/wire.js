// Panel 3 style: glowing green vector wireframe ("荧光绿线框").
//
// Like the ink style this only reads the shared PelicanPose v2 joints/outlines.
// Drawn as neon tube geometry: dark halo (contrast on light paper) + green bloom
// with a shadow blur + a bright core line. Deterministic - no clock, no RNG.
import {TAU} from '../../../rig/mathx.js';

export const WIRE_PALETTE = Object.freeze({
  halo: '#0A2A19',
  wire: '#1FD873',
  glow: '#3BFF95',
  core: '#DBFFE8',
  dim: '#0F6B3C',
  tick: '#0B3D22',
});

function pathOf(g, pts, closed) {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

const circPts = (c, r, steps = 40) => {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    out.push({x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r});
  }
  return out;
};

/** Neon stroke: halo -> bloom -> core. */
export function neon(g, pts, o = {}) {
  if (!pts || pts.length < 2) return;
  const {
    closed = false,
    width = 3.2,
    alpha = 1,
    color = WIRE_PALETTE.wire,
    core = WIRE_PALETTE.core,
    halo = WIRE_PALETTE.halo,
    blur = 9,
    haloWidth = null,
    haloAlpha = 0.34,
    dash = null,
    coreScale = 0.42,
  } = o;
  const draw = (style, lw, a, shadow) => {
    g.save();
    g.globalAlpha *= a;
    g.strokeStyle = style;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (shadow) {
      g.shadowColor = WIRE_PALETTE.glow;
      g.shadowBlur = blur;
    }
    if (dash) g.setLineDash(dash);
    pathOf(g, pts, closed);
    g.stroke();
    g.restore();
  };
  if (halo) draw(halo, haloWidth ?? width * 3.6, alpha * haloAlpha, false);
  draw(color, width, alpha, true);
  draw(core, Math.max(0.7, width * coreScale), alpha * 0.95, false);
}

function dot(g, p, r, o = {}) {
  if (!p) return;
  const {alpha = 1, fill = WIRE_PALETTE.glow, core = WIRE_PALETTE.core} = o;
  g.save();
  g.globalAlpha *= alpha;
  g.shadowColor = WIRE_PALETTE.glow;
  g.shadowBlur = 12;
  g.fillStyle = fill;
  g.beginPath();
  g.arc(p.x, p.y, r, 0, TAU);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = core;
  g.beginPath();
  g.arc(p.x, p.y, r * 0.42, 0, TAU);
  g.fill();
  g.restore();
}

function cross(g, p, size, o = {}) {
  if (!p) return;
  const {alpha = 0.5, color = WIRE_PALETTE.dim, width = 1.2} = o;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(p.x - size, p.y);
  g.lineTo(p.x + size, p.y);
  g.moveTo(p.x, p.y - size);
  g.lineTo(p.x, p.y + size);
  g.stroke();
  g.restore();
}

function wheel(g, w, o, side) {
  const a = o.alpha;
  neon(g, circPts(w, w.r - 3), {width: 3.4, alpha: a, blur: 12});
  neon(g, circPts(w, w.r - 11), {width: 1.2, alpha: a * 0.75, blur: 5, halo: null, coreScale: 0.6});
  const n = 12;
  for (let i = 0; i < n; i++) {
    const ang = w.angle + (i / n) * TAU;
    neon(
      g,
      [
        {x: w.x + Math.cos(ang) * 5, y: w.y + Math.sin(ang) * 5},
        {x: w.x + Math.cos(ang) * (w.r - 12), y: w.y + Math.sin(ang) * (w.r - 12)},
      ],
      {width: 1.1, alpha: a * 0.8, blur: 4, halo: null, coreScale: 0.55},
    );
  }
  dot(g, {x: w.x, y: w.y}, 4.6, {alpha: a});
  cross(g, {x: w.x, y: w.y + w.r}, 7, {alpha: a * 0.55});
  void side;
}

function frame(g, bike, o) {
  const a = o.alpha;
  for (const tube of bike.tubes ?? []) {
    neon(g, [tube.a, tube.b], {width: Math.max(2.8, (tube.w ?? 5) * 0.8), alpha: a});
  }
  for (const pts of [bike.chain?.top, bike.chain?.bottom]) {
    if (Array.isArray(pts) && pts.length > 1) {
      neon(g, pts, {width: 1.0, alpha: a * 0.8, blur: 4, halo: null, coreScale: 0.55});
    }
  }
  neon(g, circPts(bike.chainring, bike.chainring.r), {width: 1.8, alpha: a});
  neon(g, circPts(bike.cog, bike.cog.r), {width: 1.4, alpha: a});
  neon(g, [bike.saddleRear, bike.saddleNose], {width: 4.2, alpha: a});
  if (Array.isArray(bike.barPath)) neon(g, bike.barPath, {width: 3.0, alpha: a});
  dot(g, bike.handlebarGrip, 3.6, {alpha: a});
  for (const [key, arm] of [['near', bike.crankArmNear], ['far', bike.crankArmFar]]) {
    if (!arm) continue;
    neon(g, [arm.a, arm.b], {width: key === 'far' ? 1.6 : 2.6, alpha: a * (key === 'far' ? 0.6 : 1)});
  }
  for (const [key, plat] of [['near', bike.pedalPlatformNear], ['far', bike.pedalPlatformFar]]) {
    if (!plat) continue;
    neon(g, [plat.topA, plat.topB], {
      width: 2.8,
      alpha: a * (key === 'far' ? 0.55 : 1),
      color: key === 'far' ? WIRE_PALETTE.dim : WIRE_PALETTE.wire,
    });
  }
}

function leg(g, l, o, far) {
  const a = o.alpha * (far ? 0.55 : 1);
  const w = far ? 2.4 : 3.6;
  neon(g, [l.hip, l.knee, l.ankle], {width: w, alpha: a});
  if (l.foot?.outline) neon(g, l.foot.outline, {width: far ? 1.5 : 2.1, alpha: a, closed: true, blur: 6});
  for (const [i, toe] of [l.foot?.toeA, l.foot?.toeB, l.foot?.toeC].entries()) {
    if (!toe) continue;
    neon(g, [l.ankle, toe], {width: 1.1, alpha: a * 0.75, blur: 4, halo: null, coreScale: 0.6});
  }
  dot(g, l.knee, far ? 2.6 : 3.6, {alpha: a});
  dot(g, l.ankle, far ? 2.4 : 3.2, {alpha: a});
}

function wing(g, wg, o, far) {
  const a = o.alpha * (far ? 0.55 : 1);
  const w = far ? 2.4 : 3.6;
  neon(g, [wg.shoulder, wg.elbow, wg.wrist, wg.grip], {width: w, alpha: a});
  if (wg.outline) neon(g, wg.outline, {width: far ? 1.4 : 1.9, alpha: a * 0.8, closed: true, blur: 5});
  for (const [i, f] of (wg.primaries ?? []).entries()) {
    neon(g, [f.base, f.ctrl, f.tip], {width: 1.1, alpha: a * 0.7, blur: 4, halo: null, coreScale: 0.6});
    void i;
  }
  dot(g, wg.elbow, far ? 2.4 : 3.2, {alpha: a});
  dot(g, wg.wrist, far ? 2.2 : 3.0, {alpha: a});
}

function pelican(g, p, o) {
  const a = o.alpha;
  // Tail fan.
  for (const f of p.tail?.feathers ?? []) {
    neon(g, [f.base, f.ctrl, f.tip], {width: 1.6, alpha: a * 0.85, blur: 6});
  }
  // Body outline + a few free-hand "vector" chords (triangulated wireframe read).
  neon(g, p.body.smooth, {width: 3.6, alpha: a, closed: true, blur: 12});
  neon(g, [p.hip, p.shoulder], {width: 1.4, alpha: a * 0.5, blur: 4, halo: null, coreScale: 0.5});
  const outline = p.body.smooth;
  const chordTo = p.torso ? {x: p.torso.x, y: p.torso.y} : p.hip;
  for (const [i, t] of [0.08, 0.28, 0.52, 0.74].entries()) {
    const idx = Math.min(outline.length - 1, Math.round(t * (outline.length - 1)));
    neon(g, [chordTo, outline[idx]], {
      width: 0.9,
      alpha: a * (0.22 + 0.08 * i),
      blur: 3,
      halo: null,
      coreScale: 0.5,
    });
  }
  // Neck + head.
  if (p.neckDetail?.path) neon(g, p.neckDetail.path, {width: 2.6, alpha: a, blur: 9});
  if (p.headDetail?.smooth) neon(g, p.headDetail.smooth, {width: 2.2, alpha: a, closed: true, blur: 8});
  if (p.headDetail?.eye) dot(g, p.headDetail.eye, 3.4, {alpha: a});
  // Crest.
  for (const f of p.crest?.plumes ?? []) {
    neon(g, [f.base, f.ctrl, f.tip], {width: 1.2, alpha: a * 0.8, blur: 4, halo: null, coreScale: 0.6});
  }
  // Bill + pouch.
  if (p.beakDetail?.topOutline) neon(g, p.beakDetail.topOutline, {width: 2.4, alpha: a, blur: 8});
  if (p.beakDetail?.ridge) {
    neon(g, p.beakDetail.ridge, {width: 0.9, alpha: a * 0.55, blur: 3, halo: null, coreScale: 0.5});
  }
  if (p.beakDetail?.pouch?.outline) {
    neon(g, p.beakDetail.pouch.outline, {width: 2.2, alpha: a, closed: true, blur: 8});
    neon(
      g,
      [
        p.beakDetail.pouch.throat ?? p.beakDetail.pouch.outline[5],
        p.beakDetail.pouch.deepest,
      ],
      {width: 0.9, alpha: a * 0.45, blur: 3, halo: null, coreScale: 0.5},
    );
  }
}

/**
 * Draw the whole rig as a glowing green wireframe.
 * @param {CanvasRenderingContext2D} g
 * @param {object} pose panel-space PelicanPose v2
 * @param {{alpha?:number}} options
 */
export function drawWireRider(g, pose, options = {}) {
  const a = options.alpha ?? 1;
  const pel = pose.pelican;
  const bike = pose.bike;
  const o = {alpha: a};

  wing(g, pel.wingFar, o, true);
  leg(g, pel.legFar, o, true);
  wheel(g, bike.rearWheel, o, 'rear');
  wheel(g, bike.frontWheel, o, 'front');
  frame(g, bike, o);
  leg(g, pel.legNear, o, false);
  pelican(g, pel, o);
  wing(g, pel.wingNear, o, false);

  // Joint markers: the "vector rig" read.
  const joints = [
    pel.hip,
    pel.shoulder,
    pel.legNear.knee,
    pel.legFar.knee,
    pel.wingNear.elbow,
    pel.wingFar.elbow,
    pel.head,
    bike.bottomBracket,
    bike.pedalNear,
    bike.pedalFar,
  ];
  for (const j of joints) dot(g, j, 2.6, {alpha: a * 0.95});
}

export default drawWireRider;
