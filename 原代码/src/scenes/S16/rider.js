// S16 · pose-driven 8-bit pelican + bicycle sprite.
//
// The stage hands us a fully transformed PelicanPose in panel units. We do not
// solve any bone or move the rider: every anchor is snapped to the 5-unit pixel
// grid and rasterised into hard-edged cell masks. Decoration uses only the pose
// and the global distance / time, never localT or localX, so both halves of the
// rider across a seam are the same pixel sprite.
//
// Layer order (back to front): contact shadow, far leg, far wing, tail fan,
// wheels, far crank, frame, neck, body, scarf, near leg, near crank, near wing,
// head, beak, crest. The neck is painted before the body so its base disappears
// under the shoulder feathers instead of ending in an ink ring.
import {C, PX, TAU} from './palette.js';
import {
  maskPolygonUnits, maskLineUnits, maskAnnulusUnits, maskRectUnits, paintMask,
  snap, snapUp, ribbonPolygon,
} from './pixel.js';
import {steppedWheelAngle, scarfPhase} from './motion.js';

const INK = C.ink;

function makeSnap(pose) {
  const rear = pose.bike.rearWheel;
  const front = pose.bike.frontWheel;
  const contact = Math.max(rear.y + rear.r, front.y + front.r);
  const dy = snapUp(contact) - contact;
  return (p) => ({x: snap(p.x), y: snap(p.y + dy)});
}

function pts(arr, S) {
  return arr.map(S);
}

function fillMask(g, mask, fill, shade) {
  paintMask(g, mask, {fill, edge: INK, shade});
}

function solidLine(g, a, b, width, color, edge = INK) {
  paintMask(g, maskLineUnits(a, b, width), {fill: color, edge});
}

function thinLine(g, a, b, color) {
  paintMask(g, maskLineUnits(a, b, 1), {fill: color});
}

/** Per-row cell extents, so a fill can shade the left/back side of a ribbon. */
function rowRanges(mask) {
  const map = new Map();
  for (const [y, xs] of mask.rows) map.set(y, {a: xs[0], b: xs[xs.length - 1]});
  return map;
}

// ---------------------------------------------------------------------------
// Ground shadow
// ---------------------------------------------------------------------------
function drawShadow(g, pose, S) {
  const rear = S(pose.bike.rearWheel);
  const front = S(pose.bike.frontWheel);
  const cx = snap((rear.x + front.x) * 0.5);
  const base = snapUp(Math.max(rear.y + rear.r, front.y + front.r));
  paintMask(g, maskRectUnits(cx - 95, base, cx + 95, base + 5), {fill: C.cliffDark, alpha: 0.32});
  paintMask(g, maskRectUnits(cx - 65, base + 5, cx + 65, base + 10), {fill: C.cliffDark, alpha: 0.18});
}

// ---------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, ctx, S) {
  const c = S(wheel);
  const r = wheel.r;
  paintMask(g, maskAnnulusUnits(c.x, c.y, r, r - 10), {fill: C.ink});
  paintMask(g, maskAnnulusUnits(c.x, c.y, r - 10, r - 15), {fill: C.gold});
  paintMask(g, maskAnnulusUnits(c.x, c.y, r - 15, r - 22), {fill: C.void});

  // Four stepped spokes. Only the spoke angle is quantised; the hub stays exact.
  const ang = steppedWheelAngle(wheel.angle, ctx);
  for (let k = 0; k < 4; k++) {
    const a = ang + (k * TAU) / 4;
    const p1 = {x: c.x + Math.cos(a) * 10, y: c.y + Math.sin(a) * 10};
    const p2 = {x: c.x + Math.cos(a) * (r - 17), y: c.y + Math.sin(a) * (r - 17)};
    paintMask(g, maskLineUnits(p1, p2, 1), {fill: C.sand});
  }
  // Hub, with a warm core and a hard highlight.
  paintMask(g, maskRectUnits(c.x - 10, c.y - 10, c.x + 10, c.y + 10), {fill: INK});
  paintMask(g, maskRectUnits(c.x - 5, c.y - 5, c.x + 5, c.y + 5), {fill: C.gold});
  paintMask(g, maskRectUnits(c.x - 5, c.y - 5, c.x, c.y), {fill: C.cream});
  // A bright rim tick so the rotation reads even on a dark sea.
  paintMask(g, maskRectUnits(c.x - 5, c.y - r + 10, c.x + 5, c.y - r + 20), {fill: C.cream});
  paintMask(g, maskRectUnits(c.x + 5, c.y - r + 15, c.x + 10, c.y - r + 20), {fill: C.sand});
}

function drawWheels(g, pose, ctx, S) {
  drawWheel(g, pose.bike.rearWheel, ctx, S);
  drawWheel(g, pose.bike.frontWheel, ctx, S);
}

// ---------------------------------------------------------------------------
// Frame, chain and pedals
// ---------------------------------------------------------------------------
function widthForTube(w) {
  return w >= 5.5 ? 2 : 1;
}

function drawFrame(g, pose, ctx, S) {
  const bike = pose.bike;
  for (const tube of bike.tubes ?? []) {
    const a = S(tube.a);
    const b = S(tube.b);
    const w = widthForTube(tube.w);
    solidLine(g, a, b, w, C.seaMid);
    thinLine(g, {x: a.x, y: a.y - 5}, {x: b.x, y: b.y - 5}, C.seaLight);
  }
  // Chain: a dark rail with gold links.
  const chain = bike.chain?.points ?? [];
  for (let i = 0; i + 1 < chain.length; i += 2) {
    const a = S(chain[i]);
    const b = S(chain[i + 1]);
    thinLine(g, a, b, i % 4 === 0 ? C.gold : C.sand);
  }
  // Chainring with teeth.
  const ring = bike.chainring;
  if (ring) {
    const c = S(ring);
    paintMask(g, maskAnnulusUnits(c.x, c.y, ring.r, ring.r - 9), {
      fill: C.ink, edge: C.ink,
    });
    paintMask(g, maskAnnulusUnits(c.x, c.y, ring.r - 4, ring.r - 9), {fill: C.gold});
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + ring.angle;
      paintMask(g, maskRectUnits(c.x + Math.cos(a) * ring.r - 2, c.y + Math.sin(a) * ring.r - 2,
        c.x + Math.cos(a) * ring.r + 2, c.y + Math.sin(a) * ring.r + 2), {fill: C.gold});
    }
  }
  // Saddle: brick leather with a cream piping line.
  const rear = S(bike.saddleRear);
  const nose = S(bike.saddleNose);
  const saddle = maskPolygonUnits([
    {x: rear.x - 10, y: rear.y - 8}, {x: rear.x + 15, y: rear.y - 12},
    {x: nose.x + 5, y: nose.y - 8}, {x: nose.x + 10, y: nose.y + 2},
    {x: rear.x + 5, y: rear.y + 10}, {x: rear.x - 10, y: rear.y + 6},
  ]);
  fillMask(g, saddle, C.brickDark, (col, row) => (row < saddle.y0 + 5 ? C.brick : C.brickDark));
  thinLine(g, {x: rear.x, y: rear.y - 8}, {x: nose.x - 5, y: nose.y - 6}, C.sand);
  paintMask(g, maskRectUnits(rear.x - 5, rear.y - 5, rear.x + 5, rear.y), {fill: C.brickLight});
  // Handlebar.
  const bar = bike.barPath ?? [];
  for (let i = 0; i + 1 < bar.length; i++) {
    const a = S(bar[i]);
    const b = S(bar[i + 1]);
    solidLine(g, a, b, 1, C.seaLight);
  }
  const grip = S(bike.handlebarGrip);
  paintMask(g, maskRectUnits(grip.x - 10, grip.y - 10, grip.x + 10, grip.y + 5), {fill: INK});
  paintMask(g, maskRectUnits(grip.x - 5, grip.y - 5, grip.x + 5, grip.y + 5), {fill: C.brick});
  paintMask(g, maskRectUnits(grip.x, grip.y - 5, grip.x + 5, grip.y), {fill: C.gold});
}

function drawDrive(g, pose, ctx, S, near) {
  const bike = pose.bike;
  const bb = S(bike.bottomBracket ?? bike.crank);
  const pedal = S(near ? bike.pedalNear : bike.pedalFar);
  const color = near ? C.seaLight : C.seaDark;
  solidLine(g, bb, pedal, 2, color);
  const platform = near ? bike.pedalPlatformNear : bike.pedalPlatformFar;
  if (platform) {
    const a = S(platform.topA);
    const b = S(platform.topB);
    solidLine(g, {x: a.x - 5, y: a.y}, {x: b.x + 5, y: b.y}, 1, near ? C.gold : C.sand);
    solidLine(g, {x: a.x - 5, y: a.y + 5}, {x: b.x + 5, y: b.y + 5}, 1, C.ink);
  }
  paintMask(g, maskRectUnits(bb.x - 5, bb.y - 5, bb.x + 5, bb.y + 5), {fill: C.gold});
}

// ---------------------------------------------------------------------------
// Tail fan
// ---------------------------------------------------------------------------
function drawTail(g, pose, S) {
  const feathers = pose.pelican?.tail?.feathers ?? [];
  if (feathers.length === 0) return;
  const root = S(feathers[0].base);
  const tips = feathers.map((f) => S(f.tip));
  const lowest = tips.reduce((a, b) => (a.y > b.y ? a : b), tips[0]);
  const poly = [root, ...tips, {x: lowest.x - 5, y: lowest.y + 5}, {x: root.x - 5, y: root.y + 5}];
  const mask = maskPolygonUnits(poly);
  fillMask(g, mask, C.sand, (col, row) => {
    const v = (row - mask.y0) / Math.max(1, mask.y1 - mask.y0);
    if (v > 0.62) return C.brickLight;
    if (v > 0.5 && (col + row) % 2 === 0) return C.brickLight;
    return C.sand;
  });
  // Subtle feather separations and coral tips (not claws).
  for (let i = 0; i < tips.length; i += 2) thinLine(g, root, tips[i], C.brickLight);
  for (let i = 1; i < tips.length; i += 2) {
    paintMask(g, maskRectUnits(tips[i].x - 5, tips[i].y - 5, tips[i].x, tips[i].y), {fill: C.coral});
  }
  const tip = tips[tips.length - 1];
  paintMask(g, maskRectUnits(tip.x - 5, tip.y, tip.x, tip.y + 5), {fill: C.coral});
}

// ---------------------------------------------------------------------------
// Pelican · wing
// ---------------------------------------------------------------------------
function drawWing(g, pose, S, near) {
  const w = near ? pose.pelican.wingNear : pose.pelican.wingFar;
  if (!w?.outline) return;
  const mask = maskPolygonUnits(pts(w.outline, S));
  if (mask.cells.size === 0) return;
  const y0 = mask.y0;
  const span = Math.max(1, mask.y1 - y0);
  const x0 = mask.x0;
  const xspan = Math.max(1, mask.x1 - x0);
  if (near) {
    fillMask(g, mask, C.gold, (col, row) => {
      const v = (row - y0) / span;
      const u = (col - x0) / xspan;
      if (v > 0.84) return C.sand;
      if (v > 0.72) return (col + row) % 2 === 0 ? C.sand : C.gold;
      if (v < 0.16 || u < 0.16) return C.orange;
      if (u > 0.8 && v > 0.4) return C.orange;
      return C.gold;
    });
    // Three rows of coverts as hard one-cell strokes.
    for (const c of w.coverts ?? []) thinLine(g, S(c.base), S(c.tip), C.brickDark);
    // Wing tip feathers peeking out under the hand.
    for (const p of w.primaries ?? []) {
      thinLine(g, S(p.base), S(p.tip), C.brick);
    }
  } else {
    fillMask(g, mask, C.brick, (col, row) => {
      const v = (row - y0) / span;
      if (v < 0.2) return C.brickDark;
      if (v > 0.8) return C.cliffLight;
      return C.brick;
    });
  }
  // A hand at the grip: cream block plus three pixel fingers.
  const wrist = w.wrist ? S(w.wrist) : null;
  const grip = w.grip ? S(w.grip) : null;
  if (wrist && grip && near) {
    paintMask(g, maskRectUnits(wrist.x - 5, wrist.y - 5, wrist.x + 10, wrist.y + 10), {fill: INK});
    paintMask(g, maskRectUnits(wrist.x, wrist.y, wrist.x + 10, wrist.y + 5), {fill: C.cream});
    paintMask(g, maskRectUnits(wrist.x, wrist.y + 5, wrist.x + 5, wrist.y + 10), {fill: C.sand});
    for (let i = 0; i < 3; i++) {
      const a = {x: wrist.x + 3, y: wrist.y + (i - 1) * 5};
      const b = {x: grip.x + 11, y: grip.y + (i - 1) * 5};
      thinLine(g, a, b, C.cream);
    }
  }
}

// ---------------------------------------------------------------------------
// Pelican · neck, body, scarf
// ---------------------------------------------------------------------------
function drawNeck(g, pose, S) {
  const n = pose.pelican?.neckDetail;
  if (!n?.path) return;
  const widths = n.widths.map((w) => w * 1.5);
  const poly = ribbonPolygon(pts(n.path, S), widths);
  const mask = maskPolygonUnits(poly);
  if (mask.cells.size === 0) return;
  const ranges = rowRanges(mask);
  fillMask(g, mask, C.cream, (col, row) => {
    const rr = ranges.get(row);
    if (!rr) return C.cream;
    const k = (col - rr.a) / Math.max(1, rr.b - rr.a);
    if (k < 0.3) return C.sand;
    if (k < 0.45) return (col + row) % 2 === 0 ? C.sand : C.cream;
    return C.cream;
  });
  // A warm rim on the sun side of the throat.
  const path = pts(n.path, S);
  for (let i = 2; i + 1 < path.length; i += 4) {
    thinLine(g, {x: path[i].x + 5, y: path[i].y}, {x: path[i + 1].x + 5, y: path[i + 1].y}, C.gold);
  }
}

function drawBody(g, pose, S) {
  const body = pose.pelican?.body;
  if (!body?.smooth) return;
  const mask = maskPolygonUnits(pts(body.smooth, S));
  if (mask.cells.size === 0) return;
  const y0 = mask.y0;
  const span = Math.max(1, mask.y1 - y0);
  const x0 = mask.x0;
  const xspan = Math.max(1, mask.x1 - x0);
  fillMask(g, mask, C.cream, (col, row) => {
    const v = (row - y0) / span;
    const u = (col - x0) / xspan;
    if (v > 0.86) return C.sand;
    if (v > 0.74) return (col + row) % 2 === 0 ? C.sand : C.cream;
    if (u < 0.1 && v < 0.62) return C.sand;
    if (u < 0.2 && v < 0.36 && (col + row) % 2 === 0) return C.sand;
    return C.cream;
  });
  // Scapular feathers over the shoulder.
  for (const s of body.scapulars ?? []) {
    thinLine(g, S(s.base), S(s.tip), C.sand);
    thinLine(g, {x: S(s.base).x, y: S(s.base).y + 5}, {x: S(s.tip).x, y: S(s.tip).y + 5}, C.cream);
  }
  // Two rows of belly feather tips, one cell each.
  const rows = body.featherRows ?? [];
  for (let r = 0; r < rows.length; r += 2) {
    for (const f of rows[r].items ?? []) {
      thinLine(g, S(f.base), S(f.tip), C.sand);
    }
  }
  const back = body.backLine ?? [];
  for (let i = 0; i + 1 < back.length; i += 2) {
    thinLine(g, S(back[i]), S(back[i + 1]), C.sand);
  }
  // A hard cream catchlight on the chest, on the sun side.
  const chest = {x: mask.x1 - 5, y: y0 + Math.round(span * 0.5)};
  paintMask(g, maskRectUnits(chest.x - 5, chest.y, chest.x, chest.y + 5), {fill: C.cream});
}

function drawScarf(g, pose, ctx, S) {
  const n = pose.pelican?.neckDetail;
  if (!n?.path || n.path.length < 17) return;
  const idx = 10;
  const p = S(n.path[idx]);
  const a0 = S(n.path[idx - 1]);
  const b0 = S(n.path[idx + 1]);
  let tx = b0.x - a0.x;
  let ty = b0.y - a0.y;
  const len = Math.hypot(tx, ty) || 1;
  tx /= len;
  ty /= len;
  const nx = -ty;
  const ny = tx;
  const half = (n.widths[idx] ?? 20) * 0.5 + 7;
  const a = {x: p.x - nx * half, y: p.y - ny * half};
  const b = {x: p.x + nx * half, y: p.y + ny * half};
  // Neck band + rose underside + gold knot.
  paintMask(g, maskLineUnits(a, b, 2), {fill: C.coral, edge: INK});
  paintMask(g, maskLineUnits(
    {x: a.x - tx * 5, y: a.y - ty * 5},
    {x: b.x - tx * 5, y: b.y - ty * 5}, 1), {fill: C.rose});
  paintMask(g, maskRectUnits(b.x - 5, b.y - 5, b.x + 10, b.y + 5), {fill: C.gold, edge: INK});
  paintMask(g, maskRectUnits(b.x, b.y - 5, b.x + 5, b.y), {fill: C.cream});
  // Tail: a short tapered ribbon that freezes identically on both seam halves.
  const ph = scarfPhase(ctx);
  const wave = Math.round(Math.sin(ph) * 2) * 5;
  const q1 = {x: a.x - 20, y: a.y + 6 + wave};
  const q2 = {x: a.x - 38, y: a.y + 14 - wave};
  const q3 = {x: a.x - 46, y: a.y + 8 + wave * 0.5};
  const tailMask = maskPolygonUnits(ribbonPolygon([a, q1, q2, q3], [16, 13, 8, 4]));
  fillMask(g, tailMask, C.rose, (col, row) => {
    const v = (row - tailMask.y0) / Math.max(1, tailMask.y1 - tailMask.y0);
    if (v < 0.28) return C.coral;
    if (v > 0.7) return C.brickDark;
    return C.rose;
  });
  paintMask(g, maskRectUnits(q3.x - 5, q3.y - 5, q3.x + 5, q3.y), {fill: C.gold});
  paintMask(g, maskRectUnits(q1.x, q1.y - 10, q1.x + 5, q1.y - 5), {fill: C.cream});
  paintMask(g, maskRectUnits(q2.x, q2.y + 5, q2.x + 5, q2.y + 10), {fill: C.rose});
}

// ---------------------------------------------------------------------------
// Pelican · head, beak, crest, legs
// ---------------------------------------------------------------------------
function drawHead(g, pose, S) {
  const h = pose.pelican?.headDetail;
  if (!h?.smooth) return;
  // Enlarge the head mask a touch around its own centre: the pose is unchanged,
  // the hard-edged head simply reads better at 1080p.
  const src = pts(h.smooth, S);
  let cx = 0;
  let cy = 0;
  for (const p of src) {
    cx += p.x;
    cy += p.y;
  }
  cx /= src.length;
  cy /= src.length;
  const mask = maskPolygonUnits(src.map((p) => ({x: cx + (p.x - cx) * 1.18, y: cy + (p.y - cy) * 1.18})));
  if (mask.cells.size === 0) return;
  const y0 = mask.y0;
  const span = Math.max(1, mask.y1 - y0);
  const x0 = mask.x0;
  const xspan = Math.max(1, mask.x1 - x0);
  fillMask(g, mask, C.cream, (col, row) => {
    const v = (row - y0) / span;
    const u = (col - x0) / xspan;
    if (v > 0.8) return C.sand;
    if (v > 0.66 && (col + row) % 2 === 0) return C.sand;
    if (u < 0.1 && v < 0.5) return C.sand;
    return C.cream;
  });
  const e = h.eye;
  if (e) {
    const eye = S(e);
    // Socket, 3x3 cream eyeball, 2x2 pupil, gold glint, coral cheek.
    paintMask(g, maskRectUnits(eye.x - 10, eye.y - 10, eye.x + 10, eye.y + 10), {fill: C.sand});
    paintMask(g, maskRectUnits(eye.x - 5, eye.y - 10, eye.x + 10, eye.y + 5), {fill: C.cream});
    paintMask(g, maskRectUnits(eye.x - 5, eye.y - 5, eye.x + 5, eye.y + 5), {fill: INK});
    paintMask(g, maskRectUnits(eye.x - 5, eye.y - 10, eye.x, eye.y - 5), {fill: C.gold});
    paintMask(g, maskRectUnits(eye.x - 10, eye.y + 5, eye.x, eye.y + 10), {fill: C.coral});
    paintMask(g, maskRectUnits(eye.x - 10, eye.y + 10, eye.x - 5, eye.y + 15), {fill: C.rose});
  }
  // A two-cell warm patch on the occiput.
  paintMask(g, maskRectUnits(mask.x0, y0 + 5, mask.x0 + 10, y0 + 10), {fill: C.sand});
}

function drawBeak(g, pose, S) {
  const b = pose.pelican?.beakDetail;
  if (!b) return;
  // Gular pouch first, so the upper mandible sits over its rim.
  if (b.pouch?.outline) {
    const mask = maskPolygonUnits(pts(b.pouch.outline, S));
    const y0 = mask.y0;
    const span = Math.max(1, mask.y1 - y0);
    // Orange pouch against the coral sky; rose shadow; cream highlights.
    fillMask(g, mask, C.orange, (col, row) => {
      const v = (row - y0) / span;
      if (v > 0.74) return C.rose;
      if (v > 0.64) return (col + row) % 2 === 0 ? C.rose : C.coral;
      if (v < 0.12) return C.gold;
      return C.orange;
    });
    paintMask(g, maskRectUnits(mask.x0 + 10, y0 + 10, mask.x0 + 20, y0 + 15), {fill: C.cream});
    paintMask(g, maskRectUnits(mask.x0 + 20, y0 + 20, mask.x0 + 25, y0 + 25), {fill: C.cream});
    const deep = S(b.pouch.deepest);
    paintMask(g, maskRectUnits(deep.x - 10, deep.y - 10, deep.x + 10, deep.y - 5), {fill: C.rose});
    paintMask(g, maskRectUnits(deep.x - 10, deep.y - 10, deep.x - 5, deep.y - 5), {fill: C.cream});
    // A gold rim along the gape, where the mandible meets the pouch.
    for (let i = 0; i + 1 < (b.gape?.length ?? 0); i += 3) {
      thinLine(g, S(b.gape[i]), S(b.gape[i + 1]), C.gold);
    }
  }
  if (b.topOutline) {
    const mask = maskPolygonUnits(pts(b.topOutline, S));
    fillMask(g, mask, C.gold, (col, row) => {
      const t = (row - mask.y0) / Math.max(1, mask.y1 - mask.y0);
      if (t > 0.88) return C.brickLight;
      if (t > 0.62) return C.orange;
      return C.gold;
    });
    for (let i = 0; i + 1 < (b.ridge?.length ?? 0); i += 2) {
      thinLine(g, S(b.ridge[i]), S(b.ridge[i + 1]), C.cream);
    }
    const tip = S(b.hookTip);
    paintMask(g, maskRectUnits(tip.x - 5, tip.y - 10, tip.x + 5, tip.y), {fill: INK});
    paintMask(g, maskRectUnits(tip.x - 5, tip.y - 15, tip.x, tip.y - 10), {fill: C.gold});
  }
  for (let i = 0; i + 1 < (b.gape?.length ?? 0); i += 2) {
    thinLine(g, S(b.gape[i]), S(b.gape[i + 1]), C.ink);
  }
}

function drawCrest(g, pose, S) {
  const h = pose.pelican?.headDetail;
  const plumes = pose.pelican?.crest?.plumes ?? [];
  if (!h?.smooth || plumes.length === 0) return;
  // Start the crest at the top edge of the head, not at the pose's hidden bases.
  let top = S(h.smooth[0]);
  for (const p of h.smooth) {
    const q = S(p);
    if (q.y < top.y) top = q;
  }
  const baseY = top.y + 5;
  for (let i = 0; i < Math.min(3, plumes.length); i++) {
    const bx = S(plumes[i].base).x + (i - 1) * 2;
    const tip = {x: bx - 8 - i * 3, y: baseY - 18 - (i % 2) * 6};
    const plume = maskPolygonUnits([
      {x: bx - 8, y: baseY},
      {x: bx + 8, y: baseY},
      {x: tip.x + 4, y: tip.y + 5},
      {x: tip.x, y: tip.y},
    ]);
    paintMask(g, plume, {fill: i % 2 === 0 ? C.coral : C.rose});
    paintMask(g, maskRectUnits(tip.x - 5, tip.y - 5, tip.x + 5, tip.y), {fill: C.gold});
  }
}

function drawLeg(g, pose, S, near) {
  const leg = near ? pose.pelican?.legNear : pose.pelican?.legFar;
  if (!leg?.hip) return;
  const color = near ? C.orange : C.sand;
  const hip = S(leg.hip);
  const knee = S(leg.knee);
  const ankle = S(leg.ankle);
  // Hip cuff: the leg emerges from under the belly feathers.
  if (near) {
    paintMask(g, maskRectUnits(hip.x - 10, hip.y - 5, hip.x + 10, hip.y + 5), {fill: C.cream, edge: INK});
    paintMask(g, maskRectUnits(hip.x - 5, hip.y - 5, hip.x + 5, hip.y), {fill: C.sand});
  }
  solidLine(g, hip, knee, 2, color);
  solidLine(g, knee, ankle, 2, color);
  paintMask(g, maskRectUnits(knee.x - 5, knee.y - 5, knee.x + 5, knee.y + 5), {fill: near ? C.cream : C.sand});
  if (leg.foot?.outline) {
    const mask = maskPolygonUnits(pts(leg.foot.outline, S));
    fillMask(g, mask, color, (col, row) => {
      if (row >= mask.y1 - 1) return C.sand;
      return color;
    });
    for (const [a, c] of [[leg.foot.heel, leg.foot.clawA], [leg.foot.ball, leg.foot.clawB], [leg.foot.ankleBase, leg.foot.clawC]]) {
      if (a && c) thinLine(g, S(a), S(c), C.ink);
    }
  }
}

// ---------------------------------------------------------------------------
// Public entry
// ---------------------------------------------------------------------------
export function drawRider(g, pose, ctx) {
  if (!pose?.bike || !pose?.pelican) return;
  g.save();
  g.imageSmoothingEnabled = false;

  const S = makeSnap(pose);
  drawShadow(g, pose, S);
  drawLeg(g, pose, S, false);
  drawWing(g, pose, S, false);
  drawTail(g, pose, S);
  drawWheels(g, pose, ctx, S);
  drawDrive(g, pose, ctx, S, false);
  drawFrame(g, pose, ctx, S);
  drawNeck(g, pose, S);
  drawBody(g, pose, S);
  drawScarf(g, pose, ctx, S);
  drawLeg(g, pose, S, true);
  drawDrive(g, pose, ctx, S, true);
  drawWing(g, pose, S, true);
  drawHead(g, pose, S);
  drawBeak(g, pose, S);
  drawCrest(g, pose, S);

  g.restore();
}

export default drawRider;
