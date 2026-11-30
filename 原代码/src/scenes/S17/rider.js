// S17 · the GIF sprite: a 24-colour, 5-unit pixel pelican on a pixel bicycle.
//
// It consumes the stage's PelicanPose exactly like every other era, but instead
// of smooth vector fills it rasterises each silhouette on a 5-unit grid, adds a
// one-cell ink outline, then shades with the shared 4x4 Bayer ramp. Wheels,
// spokes, chain, saddle, bell and basket are re-drawn in the same pixel language.
//
// Seam discipline: every gesture extra (blink, bell, speed lines, basket sway) is
// multiplied by seamEnvelope(localX); the sprite body itself is always drawn.
import {GROUND_Y} from '../../kit/constants.js';
import {
  C, GROUND, SEED, bayer, clamp01, ditherRamp, fillRect, hLine, mod, rgba,
} from './palette.js';
import {
  PX, boundaryOf, cellX, cellY, drawCapsule, keyOf, maskOfCapsule, maskOfCircle,
  maskOfPolygons, maskOfRibbon, maskOfRing, paintCells, paintMask, ramp, rimOf,
  shadeAmount, circlePoly,
} from './pixel.js';
import {bellState, blinkState, localOf, qOf, seamEnvelope} from './time.js';

const INK = C.riderInk;

function polyOf(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
}

function paintShape(g, polygon, opts = {}) {
  const mask = maskOfPolygons([polygon], PX);
  if (!mask.keys.size) return mask;
  const {base, alt, deep, rim = null, outline = INK, amount = 0.5, alpha = 1} = opts;
  paintCells(g, boundaryOf(mask), outline, PX, {alpha});
  if (base) {
    paintMask(g, mask, (gx, gy) => {
      const a = Number.isFinite(amount) ? amount : 0.5;
      const u = clamp01(a + 0.55 * (shadeAmount(gx, gy, mask.minGx, mask.maxGx, mask.minGy, mask.maxGy) - 0.5));
      return ditherRamp(gx, gy, u, base, alt ?? base, deep ?? alt ?? base);
    }, PX, {alpha});
  }
  if (rim) paintCells(g, rimOf(mask), rim, PX, {alpha: 0.75});
  return mask;
}

function pixelLine(g, a, b, width, color, opts = {}) {
  const {cell = PX, dash = 0, alpha = 1} = opts;
  if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(b.x)) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!(len > 0.01)) return;
  const steps = Math.max(1, Math.ceil(len / (cell * 0.55)));
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  const px = Math.max(cell, width);
  for (let i = 0; i <= steps; i++) {
    if (dash && Math.floor(i / dash) % 2 === 1) continue;
    const t = i / steps;
    const x = Math.round((a.x + dx * t) / cell) * cell;
    const y = Math.round((a.y + dy * t) / cell) * cell;
    g.fillRect(x, y, px + 0.2, px + 0.2);
  }
  g.restore();
}

function pixelPolyline(g, pts, width, color, opts = {}) {
  if (!Array.isArray(pts)) return;
  for (let i = 1; i < pts.length; i++) pixelLine(g, pts[i - 1], pts[i], width, color, opts);
}

function tube(g, a, b, w, main = true) {
  if (!a || !b) return;
  const r = Math.max(2.6, w / 2);
  drawCapsule(g, a, b, r, {
    outline: INK,
    fill: main ? C.bike1 : C.bike2,
  });
  // one-cell top highlight
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.sin(ang) * -2;
  const ny = Math.cos(ang) * -2;
  pixelLine(g, {x: a.x + nx, y: a.y + ny}, {x: b.x + nx, y: b.y + ny}, 1, C.bike0, {alpha: 0.9});
}

function drawWheel(g, wheel) {
  if (!wheel || !Number.isFinite(wheel.x)) return;
  const r = wheel.r;
  const tyreW = Math.max(6, wheel.r * 0.12);
  const rimR = wheel.r - tyreW - 1;
  const tyre = maskOfRing(wheel.x, wheel.y, r, r - tyreW, PX);
  paintCells(g, boundaryOf(tyre), INK, PX);
  paintMask(g, tyre, (gx, gy) => ditherRamp(gx, gy, 0.38 + bayer(gx, gy) * 0.2, C.tyre1, C.tyre0, '#3A3A52'), PX);
  const rim = maskOfRing(wheel.x, wheel.y, rimR + 1.8, rimR - 2.4, PX);
  paintCells(g, boundaryOf(rim), INK, PX);
  paintMask(g, rim, () => C.rim0, PX);
  // hub
  const hub = maskOfCircle(wheel.x, wheel.y, 5.2, PX);
  paintCells(g, boundaryOf(hub), INK, PX);
  paintMask(g, hub, () => C.gold, PX);
  const hubDot = maskOfCircle(wheel.x, wheel.y, 2.1, PX);
  paintMask(g, hubDot, () => C.bike3, PX);
  // spokes: direct pixel lines; 12 reads cleaner than 16 at 5-unit cells
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = wheel.angle + (i / count) * Math.PI * 2;
    const x0 = wheel.x + Math.cos(a) * 4.8;
    const y0 = wheel.y + Math.sin(a) * 4.8;
    const x1 = wheel.x + Math.cos(a) * (rimR - 1.5);
    const y1 = wheel.y + Math.sin(a) * (rimR - 1.5);
    pixelLine(g, {x: x0, y: y0}, {x: x1, y: y1}, 1, i % 2 ? C.metal1 : C.metal0, {alpha: 0.95});
  }
  // valve
  const va = wheel.angle + 0.7;
  const vx = wheel.x + Math.cos(va) * (rimR - 4);
  const vy = wheel.y + Math.sin(va) * (rimR - 4);
  fillRect(g, Math.round(vx / PX) * PX, Math.round(vy / PX) * PX, PX, PX, C.gold2);
}

function drawFrame(g, pose) {
  const b = pose.bike;
  if (!b) return;
  // chain stay / seat stay / seat tube / down tube / top tube / head / fork / stem
  for (const t of b.tubes ?? []) {
    if (!t || !t.a || !t.b) continue;
    const kind = t.kind;
    const main = kind === 'downTube' || kind === 'topTube' || kind === 'seatTube' || kind === 'headTube';
    tube(g, t.a, t.b, t.w ?? 5, main);
  }
  // fork
  pixelPolyline(g, b.forkPath ?? [], 4, C.bike2);
  pixelPolyline(g, b.forkPath ?? [], 2, C.bike0);
  // chain
  const top = b.chain?.top ?? [];
  const bottom = b.chain?.bottom ?? [];
  if (top.length === 2) pixelLine(g, top[0], top[1], 1, C.metal1, {dash: 2});
  if (bottom.length === 2) pixelLine(g, bottom[0], bottom[1], 1, C.metal1, {dash: 2});
  // chainring + cog
  if (b.chainring) {
    const ring = maskOfRing(b.chainring.x, b.chainring.y, b.chainring.r, b.chainring.r - 4, PX);
    paintCells(g, boundaryOf(ring), INK, PX);
    paintMask(g, ring, () => C.metal1, PX);
    for (let i = 0; i < 10; i++) {
      const a = (b.chainring.angle ?? 0) + (i / 10) * Math.PI * 2;
      const x0 = b.chainring.x + Math.cos(a) * (b.chainring.r - 5);
      const y0 = b.chainring.y + Math.sin(a) * (b.chainring.r - 5);
      pixelLine(g, {x: b.chainring.x, y: b.chainring.y}, {x: x0, y: y0}, 1, C.metal0);
    }
  }
  if (b.cog) {
    const cog = maskOfRing(b.cog.x, b.cog.y, b.cog.r, Math.max(1, b.cog.r - 3), PX);
    paintCells(g, boundaryOf(cog), INK, PX);
    paintMask(g, cog, () => C.rim1, PX);
  }
  // cranks and pedals
  const farArm = b.crankArmFar;
  if (farArm) {
    pixelLine(g, farArm.a, farArm.b, 3, INK);
    pixelLine(g, farArm.a, farArm.b, 2, C.gold2);
  }
  const nearArm = b.crankArmNear;
  if (nearArm) {
    pixelLine(g, nearArm.a, nearArm.b, 3, INK);
    pixelLine(g, nearArm.a, nearArm.b, 2, C.gold);
    const plat = b.pedalPlatformNear;
    if (plat) {
      fillRect(g, plat.x - plat.halfLen, plat.y - plat.thickness / 2, plat.halfLen * 2, plat.thickness, C.bike3);
      fillRect(g, plat.x - plat.halfLen, plat.y - plat.thickness / 2, plat.halfLen * 2, 2, C.gold);
    }
  }
  // saddle
  const seat = b.seatPath;
  if (seat && seat.length > 2) {
    const rear = seat[0];
    const nose = seat[seat.length - 1];
    const poly = [...seat, {x: nose.x - 2, y: nose.y + 8}, {x: rear.x + 10, y: rear.y + 10}, {x: rear.x + 2, y: rear.y + 7}];
    const mask = maskOfPolygons([poly], PX);
    paintCells(g, boundaryOf(mask), INK, PX);
    paintMask(g, mask, (gx, gy) => ditherRamp(gx, gy, 0.55, C.saddle1, C.saddle0, C.saddle2), PX);
    pixelLine(g, {x: rear.x + 4, y: rear.y + 4}, {x: nose.x - 4, y: nose.y + 4}, 1, C.saddle0, {alpha: 0.8});
  }
  // bar + grips
  pixelPolyline(g, b.barPath ?? [], 4, C.bike2);
  pixelPolyline(g, b.barPath ?? [], 2, C.metal0);
  if (b.gripFar) {
    pixelLine(g, {x: b.gripFar.x - 6, y: b.gripFar.y + 1}, {x: b.gripFar.x + 6, y: b.gripFar.y - 1}, 4, INK);
    pixelLine(g, {x: b.gripFar.x - 6, y: b.gripFar.y + 1}, {x: b.gripFar.x + 6, y: b.gripFar.y - 1}, 2, C.saddle1);
  }
  if (b.handlebarGrip) {
    pixelLine(g, {x: b.handlebarGrip.x - 7, y: b.handlebarGrip.y + 2}, {x: b.handlebarGrip.x + 8, y: b.handlebarGrip.y - 1}, 4, INK);
    pixelLine(g, {x: b.handlebarGrip.x - 7, y: b.handlebarGrip.y + 2}, {x: b.handlebarGrip.x + 8, y: b.handlebarGrip.y - 1}, 2, C.saddle1);
  }
}

function drawLeg(g, leg, far) {
  if (!leg || !leg.hip || !leg.knee || !leg.ankle) return;
  const thighPoly = (() => {
    const a = leg.hip;
    const b = leg.knee;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const w0 = far ? 8 : 9;
    const w1 = far ? 4 : 4.6;
    return [
      {x: a.x + nx * w0, y: a.y + ny * w0},
      {x: b.x + nx * w1, y: b.y + ny * w1},
      {x: b.x - nx * w1, y: b.y - ny * w1},
      {x: a.x - nx * w0, y: a.y - ny * w0},
    ];
  })();
  const base = far ? C.farBody1 : C.body1;
  const alt = far ? C.farBody2 : C.body2;
  const deep = far ? C.farBody2 : C.body3;
  const mask = maskOfPolygons([thighPoly], PX);
  paintCells(g, boundaryOf(mask), INK, PX);
  paintMask(g, mask, (gx, gy) => ditherRamp(gx, gy, 0.55, base, alt, deep), PX);
  // shin
  const shinMask = maskOfCapsule(leg.knee, leg.ankle, far ? 2.6 : 3.0, PX);
  paintCells(g, boundaryOf(shinMask), INK, PX);
  paintMask(g, shinMask, (gx, gy) => ditherRamp(gx, gy, 0.6, far ? C.leg2 : C.leg1, far ? C.leg1 : C.leg0, C.leg2), PX);
  // foot
  const foot = leg.foot;
  if (foot && foot.outline) {
    const fm = maskOfPolygons([foot.outline], PX);
    paintCells(g, boundaryOf(fm), INK, PX);
    paintMask(g, fm, (gx, gy) => ditherRamp(gx, gy, 0.5, far ? C.leg1 : C.leg0, far ? C.leg0 : '#F7C27A', C.leg2), PX);
    for (const toe of [foot.toeC, foot.toeB, foot.toeA]) {
      if (toe) pixelLine(g, leg.ankle, toe, 1, C.leg2, {alpha: 0.75});
    }
    pixelLine(g, foot.soleRear, foot.soleFront, 1, INK, {alpha: 0.6});
  }
}

function drawWing(g, wing, near) {
  if (!wing || !wing.outline) return;
  const mask = maskOfPolygons([wing.outline], PX);
  paintCells(g, boundaryOf(mask), INK, PX);
  const base = near ? C.wing0 : C.farBody0;
  const alt = near ? C.wing1 : C.farBody1;
  const deep = near ? C.wing2 : C.farBody2;
  paintMask(g, mask, (gx, gy) => {
    const u = clamp01(0.22 + 0.8 * shadeAmount(gx, gy, mask.minGx, mask.maxGx, mask.minGy, mask.maxGy));
    return ditherRamp(gx, gy, u, base, alt, deep);
  }, PX);
  paintCells(g, rimOf(mask), near ? '#FFF9EC' : C.farBody0, PX, {alpha: 0.55});
  // primary feathers
  for (const f of wing.primaries ?? []) {
    if (!f || !f.base || !f.tip) continue;
    const r = Math.max(1.8, (f.width ?? 5) * 0.35);
    const m = maskOfCapsule(f.base, f.tip, r, PX);
    paintCells(g, boundaryOf(m), INK, PX);
    paintMask(g, m, (gx, gy) => (bayer(gx, gy) < 0.3 ? base : alt), PX);
    const tipCell = keyOf(Math.round(f.tip.x / PX), Math.round(f.tip.y / PX));
    paintCells(g, new Set([tipCell]), near ? C.wing2 : C.farBody2, PX);
  }
  // covert rows
  for (const c of wing.coverts ?? []) {
    if (!c || !c.base || !c.tip) continue;
    pixelLine(g, c.base, c.tip, 1, near ? C.wing2 : C.farBody2, {alpha: 0.55});
  }
  // grip fingers
  for (const f of wing.gripFeathers ?? []) {
    if (!f || !f.base || !f.tip) continue;
    pixelLine(g, f.base, f.tip, 2, INK, {alpha: 0.8});
    pixelLine(g, f.base, f.tip, 1, near ? C.wing0 : C.farBody0);
  }
}

function drawBody(g, pel) {
  if (!pel || !pel.body) return null;
  const poly = polyOf(pel.body.smooth).length > 3 ? pel.body.smooth : pel.body.outline;
  const mask = maskOfPolygons([poly], PX);
  paintCells(g, boundaryOf(mask), INK, PX);
  paintMask(g, mask, (gx, gy) => {
    const u = clamp01(0.10 + 0.86 * shadeAmount(gx, gy, mask.minGx, mask.maxGx, mask.minGy, mask.maxGy));
    return ditherRamp(gx, gy, u, C.body1, C.body2, C.body3);
  }, PX);
  paintCells(g, rimOf(mask), C.body0, PX, {alpha: 0.8});
  // feather rows clipped to the silhouette
  const feather = new Set();
  for (const row of pel.body.featherRows ?? []) {
    for (const it of row.items ?? []) {
      if (!it || !it.base || !it.tip) continue;
      const m = maskOfCapsule(it.base, it.tip, 1.3, PX);
      for (const k of m.keys) if (mask.keys.has(k)) feather.add(k);
    }
  }
  for (const row of pel.body.featherRows ?? []) {
    for (const it of row.items ?? []) {
      if (!it || !it.base || !it.ctrl) continue;
      const m = maskOfCapsule(it.base, it.ctrl, 0.9, PX);
      for (const k of m.keys) if (mask.keys.has(k)) feather.add(k);
    }
  }
  paintCells(g, feather, C.body2, PX, {alpha: 0.5});
  // scapular feathers (behind the wing)
  for (const s of pel.body.scapulars ?? []) {
    if (!s || !s.base || !s.tip) continue;
    const m = maskOfCapsule(s.base, s.tip, 1.8, PX);
    paintCells(g, boundaryOf(m), INK, PX, {alpha: 0.35});
    paintMask(g, m, () => C.body2, PX, {alpha: 0.7});
  }
  return mask;
}

function drawTail(g, pel) {
  const tail = pel?.tail;
  if (!tail) return;
  for (const f of tail.feathers ?? []) {
    if (!f || !f.base || !f.tip) continue;
    const m = maskOfCapsule(f.base, f.tip, Math.max(2.5, (f.width ?? 9) * 0.42), PX);
    paintCells(g, boundaryOf(m), INK, PX);
    paintMask(g, m, (gx, gy) => ditherRamp(gx, gy, 0.55, C.body1, C.body2, C.body3), PX);
    const tip = keyOf(Math.round(f.tip.x / PX), Math.round(f.tip.y / PX));
    paintCells(g, new Set([tip]), C.body4, PX);
  }
}

function drawNeck(g, pel) {
  const neck = pel?.neckDetail;
  if (!neck || !neck.path) return null;
  const poly = [];
  const left = [];
  const right = [];
  for (let i = 0; i < neck.path.length; i++) {
    const a = neck.path[Math.max(0, i - 1)];
    const b = neck.path[Math.min(neck.path.length - 1, i + 1)];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const w = Math.max(3, (neck.widths?.[i] ?? 14) / 2);
    left.push({x: neck.path[i].x + nx * w, y: neck.path[i].y + ny * w});
    right.push({x: neck.path[i].x - nx * w, y: neck.path[i].y - ny * w});
  }
  poly.push(...left, ...right.reverse());
  const mask = maskOfPolygons([poly], PX);
  paintCells(g, boundaryOf(mask), INK, PX);
  paintMask(g, mask, (gx, gy) => {
    const u = clamp01(0.15 + 0.7 * shadeAmount(gx, gy, mask.minGx, mask.maxGx, mask.minGy, mask.maxGy));
    return ditherRamp(gx, gy, u, C.body1, C.body2, C.body3);
  }, PX);
  paintCells(g, rimOf(mask), C.body0, PX, {alpha: 0.75});
  for (const c of neck.coverts ?? []) {
    if (!c || !c.base || !c.tip) continue;
    pixelLine(g, c.base, c.tip, 1, C.body3, {alpha: 0.5});
  }
  return mask;
}

function drawHead(g, pel, blink) {
  const hd = pel?.headDetail;
  if (!hd || !hd.outline) return;
  const mask = maskOfPolygons([hd.smooth ?? hd.outline], PX);
  paintCells(g, boundaryOf(mask), INK, PX);
  paintMask(g, mask, (gx, gy) => {
    const u = clamp01(0.16 + 0.72 * shadeAmount(gx, gy, mask.minGx, mask.maxGx, mask.minGy, mask.maxGy));
    return ditherRamp(gx, gy, u, C.body0, C.body1, C.body2);
  }, PX);
  paintCells(g, rimOf(mask), '#FFFDF2', PX, {alpha: 0.8});
  // cheek
  const eye = hd.eye;
  if (eye) {
    const ex = eye.x;
    const ey = eye.y;
    if (blink) {
      fillRect(g, Math.round((ex - 5) / PX) * PX, Math.round((ey + 1) / PX) * PX, PX * 3, PX, INK);
    } else {
      const cx = Math.round((ex - 2.5) / PX) * PX;
      const cy = Math.round((ey - 2.5) / PX) * PX;
      fillRect(g, cx, cy, PX * 2, PX * 2, INK);
      fillRect(g, cx, cy, PX, PX, '#FFFFFF');
      fillRect(g, cx + PX * 1.7, cy + PX * 0.6, PX * 0.5, PX * 0.5, C.accentMint);
    }
    fillRect(g, Math.round((ex - 10) / PX) * PX, Math.round((ey + 8) / PX) * PX, PX * 2, PX, rgba(C.accentPink, 0.55));
  }
}

function drawBeak(g, pel) {
  const bd = pel?.beakDetail;
  if (!bd) return;
  // pouch first (behind the upper bill)
  const pouch = bd.pouch;
  if (pouch && pouch.outline) {
    const pm = maskOfPolygons([pouch.outline], PX);
    paintCells(g, boundaryOf(pm), INK, PX);
    paintMask(g, pm, (gx, gy) => {
      const u = clamp01(0.18 + 0.7 * shadeAmount(gx, gy, pm.minGx, pm.maxGx, pm.minGy, pm.maxGy));
      return ditherRamp(gx, gy, u, C.pouch0, C.pouch1, C.pouch2);
    }, PX);
    paintCells(g, rimOf(pm), '#FFB6A0', PX, {alpha: 0.7});
    // two folds
    if (pouch.inner) pixelPolyline(g, pouch.inner.filter((_, i) => i % 5 === 0), 1, C.pouch2, {alpha: 0.7});
  }
  // upper bill
  const top = bd.topOutline;
  if (top && top.length > 3) {
    const bm = maskOfPolygons([top], PX);
    paintCells(g, boundaryOf(bm), INK, PX);
    paintMask(g, bm, (gx, gy) => {
      const u = clamp01(0.1 + 0.68 * shadeAmount(gx, gy, bm.minGx, bm.maxGx, bm.minGy, bm.maxGy));
      return ditherRamp(gx, gy, u, C.beak1, C.beak0, C.beak2);
    }, PX);
    paintCells(g, rimOf(bm), C.beak0, PX, {alpha: 0.85});
    pixelPolyline(g, bd.ridge?.filter((_, i) => i % 3 === 0), 1, '#FFE39A', {alpha: 0.9});
    pixelPolyline(g, bd.gape?.filter((_, i) => i % 3 === 0), 1, C.beak3, {alpha: 0.85});
    if (bd.hookTip) {
      fillRect(g, Math.round(bd.hookTip.x / PX) * PX, Math.round(bd.hookTip.y / PX) * PX, PX * 2, PX, C.beak3);
    }
    // nostril
    if (bd.center) fillRect(g, Math.round(bd.center.x / PX) * PX, Math.round((bd.center.y - 4) / PX) * PX, PX, PX, C.beak3);
  }
}

function drawCrest(g, pel) {
  for (const p of pel?.crest?.plumes ?? []) {
    if (!p || !p.base || !p.tip) continue;
    const m = maskOfCapsule(p.base, p.tip, 2.2, PX);
    paintCells(g, boundaryOf(m), INK, PX);
    paintMask(g, m, (gx, gy) => ditherRamp(gx, gy, 0.45, C.body0, C.body2, C.body3), PX);
    const tip = keyOf(Math.round(p.tip.x / PX), Math.round(p.tip.y / PX));
    paintCells(g, new Set([tip]), C.body3, PX);
  }
}

function drawShadow(g, localX) {
  const cx = localX;
  const cy = 838;
  const rx = 152;
  const ry = 8;
  for (let gy = Math.floor((cy - ry) / PX); gy <= Math.floor(cy / PX); gy++) {
    for (let gx = Math.floor((cx - rx) / PX); gx <= Math.floor((cx + rx) / PX); gx++) {
      const x = (gx + 0.5) * PX;
      const y = (gy + 0.5) * PX;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      if (((gx + gy) & 1) === 0) fillRect(g, gx * PX, gy * PX, PX + 0.3, PX + 0.3, rgba('#201A2A', 0.28));
      else fillRect(g, gx * PX, gy * PX, PX + 0.3, PX + 0.3, rgba('#4A4050', 0.16));
    }
  }
}

function drawSpeedLines(g, localX, localT, seam) {
  if (seam <= 0.01) return;
  const q = Math.floor(localT * 10) / 10;
  for (let i = 0; i < 3; i++) {
    const y = 690 + i * 48;
    const len = 26 + ((Math.floor(q * 7 + i * 3) % 5) * 9);
    const x = localX - 108 - i * 12;
    const a = 0.22 * seam * (0.7 + 0.3 * Math.sin(q * 6 + i));
    for (let k = 0; k < 3; k++) {
      fillRect(g, x - k * 14, y + k * 3, len - k * 5, 3, rgba(i % 2 ? C.accentMint : '#FFFFFF', a));
    }
  }
}

function drawBell(g, pose, t, localX, seam) {
  const bar = pose.bike?.gripEnd;
  if (!bar) return;
  const bx = bar.x + 3;
  const by = bar.y - 13;
  // bracket
  fillRect(g, Math.round((bar.x - 1) / PX) * PX, Math.round((bar.y - 4) / PX) * PX, PX, PX * 2, C.metal1);
  // dome
  const dome = maskOfCircle(bx, by, 6, PX);
  paintCells(g, boundaryOf(dome), INK, PX);
  paintMask(g, dome, (gx, gy) => (bayer(gx, gy) < 0.4 ? C.gold : C.gold2), PX);
  fillRect(g, Math.round((bx - 2) / PX) * PX, Math.round((by - 4) / PX) * PX, PX, PX, '#FFF3B8');
  // striker
  fillRect(g, Math.round((bx + 4) / PX) * PX, Math.round((by + 2) / PX) * PX, PX, PX, C.gold2);
  const ring = bellState(t, localX);
  if (ring.alpha > 0.02 && seam > 0.5) {
    g.save();
    g.globalAlpha *= ring.alpha;
    g.strokeStyle = '#FFF3B8';
    g.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.arc(bx + 4, by - 2, 12 + k * 8, -0.9, 0.7);
      g.stroke();
    }
    g.restore();
    for (let i = 0; i < 2; i++) {
      const x = bx + 18 + i * 7;
      const y = by - 16 - i * 8;
      fillRect(g, x, y, 3, 9, '#FFF3B8');
      fillRect(g, x - 3, y + 3, 9, 3, '#FFF3B8');
    }
  }
}

function drawBasket(g, pose, localT, seam) {
  const head = pose.bike?.headTubeTop;
  const bar = pose.bike?.gripEnd;
  if (!head || !bar) return;
  const bx = Math.round((head.x + 48) / PX) * PX;
  const by = Math.round((head.y + 18) / PX) * PX;
  // strap to the bar
  pixelLine(g, {x: bar.x + 2, y: bar.y + 2}, {x: bx + 8, y: by}, 1, C.saddle2, {alpha: 0.9});
  // wicker bag
  fillRect(g, bx, by, 32, 22, INK);
  fillRect(g, bx + 2, by + 2, 28, 18, C.saddle0);
  for (let i = 0; i < 3; i++) fillRect(g, bx + 2, by + 6 + i * 4, 28, 2, C.saddle2);
  for (let i = 0; i < 4; i++) fillRect(g, bx + 5 + i * 7, by + 2, 2, 18, C.saddle1);
  // folded letter
  fillRect(g, bx + 8, by - 10, 16, 12, INK);
  fillRect(g, bx + 9, by - 9, 14, 10, '#FFF8E8');
  fillRect(g, bx + 9, by - 9, 14, 2, '#E3D2B4');
  pixelLine(g, {x: bx + 9, y: by - 9}, {x: bx + 16, y: by - 4}, 1, '#C9B48F');
  pixelLine(g, {x: bx + 23, y: by - 9}, {x: bx + 16, y: by - 4}, 1, '#C9B48F');
  // heart seal
  fillRect(g, bx + 14, by - 5, 5, 4, C.accentPink);
  fillRect(g, bx + 15, by - 6, 3, 2, C.accentPink);
  // gentle sway, only mid-panel
  if (seam > 0.2) {
    const sway = Math.sin(localT * 4.0) * 1.2 * seam;
    fillRect(g, bx + 26, by + 4, 3, 2, rgba('#FFF3B8', 0.4));
    fillRect(g, bx + 4 + sway, by + 20, 2, 2, C.saddle2);
  }
}

export function drawPixelRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : 750;
  const localT = localOf(ctx);
  const q = qOf(ctx);
  const seam = seamEnvelope(localX);
  const blink = blinkState(q, localX);
  const pel = pose.pelican;

  g.save();
  // the GIF lives inside the media pane; this also protects the composer shelf
  g.beginPath();
  g.rect(0, 464, 1500, 376);
  g.clip();

  drawShadow(g, localX);
  drawSpeedLines(g, localX, localT, seam);
  drawWing(g, pel.wingFar, false);
  drawLeg(g, pel.legFar, true);
  drawWheel(g, pose.bike.rearWheel);
  drawWheel(g, pose.bike.frontWheel);
  drawFrame(g, pose);
  drawTail(g, pel);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawCrest(g, pel);
  drawHead(g, pel, blink);
  drawBeak(g, pel);
  drawLeg(g, pel.legNear, false);
  drawWing(g, pel.wingNear, true);
  drawBell(g, pose, localT, localX, seam);
  drawBasket(g, pose, localT, seam);

  g.restore();
}

export default drawPixelRider;
