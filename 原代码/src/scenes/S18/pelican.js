// S18 · the vaporwave rider: a living marble pelican on a chrome bicycle.
//
// The pose is the frozen F2 skeleton in panel coordinates (already ground-fitted
// by the stage). This module redraws that same skeleton in the era language:
// carved ivory marble, low-poly facets, cyan/magenta rim light, mirror chrome,
// a gold bill and a translucent magenta pouch. It never solves bones or moves
// the rider; RGB ghost silhouettes are decoration only.
import {
  GROUND, C, SEED, TAU,
  clamp, clamp01, lerp, smoothstep01, hashUnit, rgba, mix, marbleGradient, chromeGradient,
} from './palette.js';
import {
  tracePoly, traceSmoothClosed, traceSmoothOpen, solidPoly, solidSmooth, strokeSmooth,
  line, neonLine, ribbon, text, star4, radialGlow, makeVeins, drawVeins, contactPool,
} from './draw.js';
import {localOf, xOf, edgeEnvelope, glitchAtX} from './motion.js';

function bounds(pts) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts ?? []) {
    if (!p) continue;
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  if (!Number.isFinite(x0)) return {x0: 0, y0: 0, x1: 1, y1: 1, w: 1, h: 1};
  return {x0, y0, x1, y1, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0)};
}

// ---------------------------------------------------------------------------
// Shadows and neon trail
// ---------------------------------------------------------------------------
function drawGroundContact(g, pose, ctx) {
  const bike = pose?.bike;
  const groundY = Number.isFinite(ctx?.groundY) ? ctx.groundY : GROUND;
  if (!bike) return;
  for (const wheel of [bike.rearWheel, bike.frontWheel]) {
    if (!wheel) continue;
    contactPool(g, wheel.x, groundY + 3.2, 37, 5.2, '#160729', 0.62);
    radialGlow(g, wheel.x, groundY + 2, 2, 52, C.magenta, 0.09);
    g.save();
    g.globalAlpha = 0.3;
    g.strokeStyle = rgba(C.cyan, 0.55);
    g.lineWidth = 1.0;
    g.beginPath();
    g.ellipse(wheel.x, groundY + 2.4, 29, 3.2, 0, 0, TAU);
    g.stroke();
    g.restore();
  }
}

function drawTrail(g, pose, ctx, env) {
  const bike = pose?.bike;
  if (!bike || env <= 0.04) return;
  const speed = Number.isFinite(ctx?.speed) ? ctx.speed : 188.75;
  const spacing = clamp(speed * 0.035, 3.2, 12);
  const n = 7;
  for (const wheel of [bike.rearWheel, bike.frontWheel]) {
    if (!wheel) continue;
    for (let i = 1; i <= n; i++) {
      const x = wheel.x - i * spacing * 1.45;
      const a = env * 0.2 * Math.pow(1 - i / (n + 1), 1.6);
      const col = i % 2 === 0 ? C.cyan : C.magentaHot;
      g.save();
      g.globalAlpha = a;
      g.strokeStyle = col;
      g.lineWidth = 1.3 + i * 0.16;
      g.beginPath();
      g.arc(x, wheel.y, wheel.r * 0.94, 0, TAU);
      g.stroke();
      if (i <= 3) {
        g.globalAlpha = a * 0.45;
        g.lineWidth = 0.8;
        g.beginPath();
        g.arc(x - 1.5, wheel.y, wheel.r * 0.7, -1.2, 1.1);
        g.stroke();
      }
      g.restore();
    }
  }
  // long smear on the ground
  const rear = bike.rearWheel;
  if (rear) {
    g.save();
    const grad = g.createLinearGradient(rear.x - 250, 0, rear.x + 6, 0);
    grad.addColorStop(0, rgba(C.magenta, 0));
    grad.addColorStop(0.72, rgba(C.magenta, 0.12 * env));
    grad.addColorStop(1, rgba(C.cyanHot, 0.16 * env));
    g.fillStyle = grad;
    g.fillRect(rear.x - 250, GROUND - 2, 258, 4.2);
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Wheels / bicycle
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, far = false) {
  if (!wheel) return;
  const {x, y} = wheel;
  const r = Math.max(8, wheel.r);
  const angle = Number.isFinite(wheel.angle) ? wheel.angle : 0;

  // outer neon halo
  g.save();
  g.globalAlpha = far ? 0.18 : 0.28;
  g.strokeStyle = C.magenta;
  g.lineWidth = 7.5;
  g.beginPath();
  g.arc(x, y, r + 1.2, 0, TAU);
  g.stroke();
  g.globalAlpha = far ? 0.12 : 0.2;
  g.strokeStyle = C.cyan;
  g.lineWidth = 3.0;
  g.beginPath();
  g.arc(x, y, r - 3.2, 0, TAU);
  g.stroke();
  g.restore();

  // tire
  g.save();
  const tyre = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  tyre.addColorStop(0, far ? '#2B1840' : '#342047');
  tyre.addColorStop(0.72, '#190B2C');
  tyre.addColorStop(1, '#080312');
  g.fillStyle = tyre;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.magentaPale, far ? 0.3 : 0.55);
  g.lineWidth = 1.2;
  g.stroke();
  g.restore();

  // chrome rim
  g.save();
  g.strokeStyle = rgba(C.chrome2, far ? 0.45 : 0.85);
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(x, y, r - 6.2, 0, TAU);
  g.stroke();
  g.strokeStyle = rgba(C.cyanHot, far ? 0.3 : 0.62);
  g.lineWidth = 1.0;
  g.beginPath();
  g.arc(x, y, r - 9.2, 0, TAU);
  g.stroke();
  g.restore();

  // spokes
  g.save();
  const spokes = 16;
  for (let i = 0; i < spokes; i++) {
    const a = angle + (i / spokes) * TAU;
    const r0 = 7.5;
    const r1 = r - 11;
    g.globalAlpha = far ? 0.35 : i % 4 === 0 ? 0.9 : 0.56;
    g.strokeStyle = i % 4 === 0 ? C.chrome0 : C.chrome2;
    g.lineWidth = i % 4 === 0 ? 1.5 : 0.9;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    g.stroke();
    if (i % 4 === 0) {
      g.globalAlpha = 0.22;
      g.strokeStyle = C.cyan;
      g.lineWidth = 3.0;
      g.stroke();
    }
  }
  g.restore();

  // speed dashes on the rim
  g.save();
  g.globalAlpha = far ? 0.18 : 0.3;
  g.strokeStyle = C.magentaHot;
  g.lineWidth = 1.7;
  g.setLineDash([7, 16]);
  g.lineDashOffset = -angle * 2.4;
  g.beginPath();
  g.arc(x, y, r - 13.5, 0, TAU);
  g.stroke();
  g.restore();

  // hub
  g.save();
  const hub = g.createRadialGradient(x - 2, y - 3, 1, x, y, 11);
  hub.addColorStop(0, C.white);
  hub.addColorStop(0.4, C.chrome1);
  hub.addColorStop(0.8, C.chrome3);
  hub.addColorStop(1, C.chrome5);
  g.fillStyle = hub;
  g.beginPath();
  g.arc(x, y, 9.2, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.magentaPale, 0.7);
  g.lineWidth = 1.1;
  g.stroke();
  g.fillStyle = C.cyanHot;
  g.beginPath();
  g.arc(x, y, 2.5, 0, TAU);
  g.fill();
  g.globalAlpha = 0.35;
  g.fillStyle = C.white;
  g.beginPath();
  g.arc(x - 0.8, y - 0.8, 0.9, 0, TAU);
  g.fill();
  g.restore();
}

function drawTube(g, a, b, w, hot) {
  if (!a || !b) return;
  const width = Math.max(1.2, w);
  const grad = chromeGradient(g, a, b, hot ? 1 : 0);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.globalAlpha = 0.9;
  g.strokeStyle = '#120722';
  g.lineWidth = width + 3.2;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = grad;
  g.lineWidth = width;
  g.stroke();
  g.globalAlpha = 0.75;
  g.strokeStyle = rgba(C.white, 0.8);
  g.lineWidth = Math.max(0.7, width * 0.24);
  g.beginPath();
  g.moveTo(a.x, a.y - width * 0.16);
  g.lineTo(b.x, b.y - width * 0.16);
  g.stroke();
  g.restore();
}

function drawChain(g, bike) {
  const pts = bike?.chain?.points;
  if (!pts || pts.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(14,6,26,0.95)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.strokeStyle = rgba(C.cyanHot, 0.6);
  g.lineWidth = 0.8;
  g.setLineDash([2.2, 2.2]);
  g.lineDashOffset = -(bike.rearWheel?.angle ?? 0) * 3.4;
  g.stroke();
  g.restore();
}

function drawChainring(g, bike) {
  const ring = bike?.chainring;
  if (!ring) return;
  g.save();
  g.fillStyle = '#1A0A2C';
  g.beginPath();
  g.arc(ring.x, ring.y, ring.r + 1.5, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.chrome2, 0.9);
  g.lineWidth = 1.1;
  g.stroke();
  const angle = Number.isFinite(ring.angle) ? ring.angle : 0;
  g.strokeStyle = rgba(C.chrome0, 0.75);
  g.lineWidth = 1.2;
  for (let i = 0; i < 22; i++) {
    const a = angle + (i / 22) * TAU;
    g.beginPath();
    g.moveTo(ring.x + Math.cos(a) * (ring.r + 0.2), ring.y + Math.sin(a) * (ring.r + 0.2));
    g.lineTo(ring.x + Math.cos(a) * (ring.r + 2.3), ring.y + Math.sin(a) * (ring.r + 2.3));
    g.stroke();
  }
  g.strokeStyle = rgba(C.cyan, 0.65);
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(ring.x, ring.y, ring.r * 0.45, 0, TAU);
  g.stroke();
  g.fillStyle = C.cyanHot;
  g.beginPath();
  g.arc(ring.x, ring.y, 2.2, 0, TAU);
  g.fill();
  g.restore();

  const cog = bike.cog;
  if (cog) {
    g.save();
    g.fillStyle = C.chrome3;
    g.beginPath();
    g.arc(cog.x, cog.y, cog.r + 1.2, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.chrome0, 0.7);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
}

function drawPedal(g, platform, hot) {
  if (!platform?.topA || !platform?.topB) return;
  const a = platform.topA;
  const b = platform.topB;
  g.save();
  g.fillStyle = hot ? '#1C0D30' : '#120820';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(b.x - 1.0, b.y + 5.6);
  g.lineTo(a.x + 0.8, a.y + 5.6);
  g.closePath();
  g.fill();
  g.strokeStyle = hot ? rgba(C.magentaHot, 0.8) : rgba(C.cyan, 0.42);
  g.lineWidth = 1.0;
  g.stroke();
  g.strokeStyle = rgba(C.chrome1, 0.7);
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(a.x + 1.5, a.y + 1.4);
  g.lineTo(b.x - 1.5, b.y + 1.4);
  g.stroke();
  g.restore();
}

function drawBike(g, pose, ctx) {
  const bike = pose?.bike;
  if (!bike) return;

  // far crank + pedal first
  if (bike.crankArmFar?.a && bike.crankArmFar?.b) {
    g.save();
    g.strokeStyle = 'rgba(44,28,64,0.95)';
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(bike.crankArmFar.a.x, bike.crankArmFar.a.y);
    g.lineTo(bike.crankArmFar.b.x, bike.crankArmFar.b.y);
    g.stroke();
    g.strokeStyle = rgba(C.chrome4, 0.6);
    g.lineWidth = 1.2;
    g.stroke();
    g.restore();
  }
  drawPedal(g, bike.pedalPlatformFar, false);

  // wheels
  drawWheel(g, bike.rearWheel, false);
  drawWheel(g, bike.frontWheel, false);

  drawChain(g, bike);
  drawChainring(g, bike);

  // frame tubes
  const tubes = bike.tubes ?? [];
  for (let i = 0; i < tubes.length; i++) {
    const t = tubes[i];
    if (!t?.a || !t?.b) continue;
    if (t.kind === 'chainTop' || t.kind === 'chainBottom') continue;
    drawTube(g, t.a, t.b, Math.max(2.0, t.w), i % 2 === 0);
  }

  // fork
  if (bike.forkPath && bike.forkPath.length > 1) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(12,5,24,0.95)';
    g.lineWidth = 7.2;
    traceSmoothOpen(g, bike.forkPath);
    g.stroke();
    g.strokeStyle = chromeGradient(g, bike.forkPath[0], bike.forkPath[bike.forkPath.length - 1], 1);
    g.lineWidth = 4.4;
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.7);
    g.lineWidth = 1.0;
    g.stroke();
    g.restore();
  }

  // seat
  if (bike.seatPath && bike.seatPath.length > 1) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    traceSmoothOpen(g, bike.seatPath);
    g.strokeStyle = '#1A0A2C';
    g.lineWidth = 14.5;
    g.stroke();
    g.strokeStyle = marbleGradient(g, bike.saddleRear.x, bike.saddleRear.y, bike.saddleNose.x, bike.saddleNose.y);
    g.lineWidth = 11.4;
    g.stroke();
    g.strokeStyle = rgba(C.magentaHot, 0.55);
    g.lineWidth = 2.0;
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.6);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // chain stay bridge / bottom bracket
  if (bike.bottomBracket) {
    g.save();
    g.fillStyle = C.chrome2;
    g.beginPath();
    g.arc(bike.bottomBracket.x, bike.bottomBracket.y, 5.4, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.magentaHot, 0.7);
    g.lineWidth = 1.0;
    g.stroke();
    g.fillStyle = C.black;
    g.beginPath();
    g.arc(bike.bottomBracket.x, bike.bottomBracket.y, 1.8, 0, TAU);
    g.fill();
    g.restore();
  }

  // handlebar
  if (bike.barPath && bike.barPath.length > 1) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    traceSmoothOpen(g, bike.barPath);
    g.strokeStyle = '#120722';
    g.lineWidth = 7.6;
    g.stroke();
    g.strokeStyle = chromeGradient(g, bike.barPath[0], bike.barPath[bike.barPath.length - 1], 0);
    g.lineWidth = 4.9;
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.82);
    g.lineWidth = 1.1;
    g.stroke();
    g.restore();
  }

  // grip
  if (bike.handlebarGrip) {
    const p = bike.handlebarGrip;
    g.save();
    g.fillStyle = '#2B0C3E';
    g.beginPath();
    g.ellipse(p.x, p.y, 7.2, 4.0, 0.16, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.magentaHot, 0.9);
    g.lineWidth = 1.3;
    g.stroke();
    g.strokeStyle = rgba(C.chrome0, 0.5);
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(p.x - 6, p.y - 0.8);
    g.lineTo(p.x + 6, p.y + 0.8);
    g.stroke();
    g.restore();
  }

  // bell + lamp on the bar
  const apex = bike.barApex ?? bike.stemClamp;
  if (apex) {
    g.save();
    g.fillStyle = C.gold;
    g.beginPath();
    g.arc(apex.x + 12, apex.y - 7, 2.9, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.goldDark, 0.8);
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = rgba(C.chrome0, 0.75);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(apex.x + 14, apex.y - 8);
    g.lineTo(apex.x + 17, apex.y - 11);
    g.stroke();
    g.restore();

    g.save();
    g.fillStyle = C.chrome2;
    g.beginPath();
    g.arc(apex.x + 18, apex.y + 1, 3.5, 0, TAU);
    g.fill();
    g.fillStyle = C.cyanHot;
    g.globalAlpha = 0.8;
    g.beginPath();
    g.arc(apex.x + 19, apex.y + 1, 1.5, 0, TAU);
    g.fill();
    g.globalAlpha = 0.2;
    g.fillStyle = C.cyan;
    g.beginPath();
    g.arc(apex.x + 19, apex.y + 1, 8, 0, TAU);
    g.fill();
    g.restore();
  }

  // near crank + pedal
  if (bike.crankArmNear?.a && bike.crankArmNear?.b) {
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = '#120722';
    g.lineWidth = 5.4;
    g.beginPath();
    g.moveTo(bike.crankArmNear.a.x, bike.crankArmNear.a.y);
    g.lineTo(bike.crankArmNear.b.x, bike.crankArmNear.b.y);
    g.stroke();
    g.strokeStyle = chromeGradient(g, bike.crankArmNear.a, bike.crankArmNear.b, 1);
    g.lineWidth = 3.4;
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.7);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  drawPedal(g, bike.pedalPlatformNear, true);
}

// ---------------------------------------------------------------------------
// Pelican anatomy
// ---------------------------------------------------------------------------
function drawFoot(g, leg, far) {
  const foot = leg?.foot;
  if (!foot?.outline) return;
  const b = bounds(foot.outline);
  g.save();
  g.globalAlpha = far ? 0.8 : 1;
  tracePoly(g, foot.outline, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1);
  g.fillStyle = far ? C.marble3 : grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.8);
  g.lineWidth = 1.2;
  g.stroke();
  // toe lines
  g.strokeStyle = rgba(far ? C.marble4 : C.cyan, far ? 0.35 : 0.55);
  g.lineWidth = 0.9;
  g.lineCap = 'round';
  for (const [a, c] of [[foot.heel, foot.clawA], [foot.ball, foot.clawB], [foot.ankleBase, foot.clawC]]) {
    if (!a || !c) continue;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(c.x, c.y);
    g.stroke();
  }
  // claw tips
  g.fillStyle = C.gold;
  for (const p of [foot.clawA, foot.clawB, foot.clawC]) {
    if (!p) continue;
    g.beginPath();
    g.arc(p.x, p.y, 1.1, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawLeg(g, leg, far) {
  if (!leg?.hip || !leg.knee || !leg.ankle) return;
  const pts = [leg.hip, leg.knee, leg.ankle];
  const widths = far ? [9.6, 7.0, 4.8] : [11.2, 8.2, 5.6];
  const band = ribbon(pts, widths);
  const b = bounds(band);
  g.save();
  g.globalAlpha = far ? 0.82 : 1;
  tracePoly(g, band, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1);
  g.fillStyle = far ? C.marble3 : grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.8);
  g.lineWidth = 1.3;
  g.stroke();
  // highlight
  g.strokeStyle = rgba(C.white, far ? 0.28 : 0.55);
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(leg.hip.x + 1.2, leg.hip.y - 2.5);
  g.quadraticCurveTo(leg.knee.x + 1.8, leg.knee.y - 1.0, leg.ankle.x + 0.6, leg.ankle.y - 1.2);
  g.stroke();
  // feather cuff at the thigh
  for (let i = 0; i < 3; i++) {
    const u = 0.18 + i * 0.13;
    const px = lerp(leg.hip.x, leg.knee.x, u);
    const py = lerp(leg.hip.y, leg.knee.y, u);
    g.strokeStyle = rgba(C.marble4, far ? 0.35 : 0.5);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(px - 5, py + 1);
    g.quadraticCurveTo(px, py + 4, px + 6, py + 1);
    g.stroke();
  }
  g.restore();

  // joints
  for (const [p, r] of [[leg.knee, 3.2], [leg.ankle, 2.4]]) {
    g.save();
    g.fillStyle = C.gold;
    g.beginPath();
    g.arc(p.x, p.y, r, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.goldDark, 0.8);
    g.lineWidth = 0.7;
    g.stroke();
    g.fillStyle = C.white;
    g.beginPath();
    g.arc(p.x - 0.6, p.y - 0.6, r * 0.3, 0, TAU);
    g.fill();
    g.restore();
  }
  drawFoot(g, leg, far);
}

function drawTail(g, pose, t) {
  const tail = pose?.pelican?.tail;
  if (!tail?.feathers) return;
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    if (!f?.base || !f?.tip) continue;
    const dx = f.tip.x - f.base.x;
    const dy = f.tip.y - f.base.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const w = (f.width ?? 8) * 0.75;
    const poly = [
      {x: f.base.x + nx * w, y: f.base.y + ny * w},
      {x: f.ctrl.x + nx * w * 0.6, y: f.ctrl.y + ny * w * 0.6},
      {x: f.tip.x, y: f.tip.y},
      {x: f.ctrl.x - nx * w * 0.6, y: f.ctrl.y - ny * w * 0.6},
      {x: f.base.x - nx * w, y: f.base.y - ny * w},
    ];
    g.save();
    tracePoly(g, poly, true);
    g.fillStyle = i % 3 === 0 ? C.marble3 : i % 3 === 1 ? C.marble2 : C.marble4;
    g.fill();
    g.strokeStyle = rgba(C.marble5, 0.7);
    g.lineWidth = 1.0;
    g.stroke();
    g.strokeStyle = rgba(i % 2 ? C.cyan : C.magentaHot, 0.4);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(f.base.x, f.base.y);
    g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
    g.stroke();
    g.restore();
  }
}

function drawWingBack(g, pose, t) {
  const w = pose?.pelican?.wingFar;
  if (!w?.outline) return;
  const b = bounds(w.outline);
  g.save();
  g.globalAlpha = 0.86;
  tracePoly(g, w.outline, true);
  const grad = g.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
  grad.addColorStop(0, C.marble3);
  grad.addColorStop(0.6, C.marble4);
  grad.addColorStop(1, C.marble5);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.85);
  g.lineWidth = 1.4;
  g.stroke();
  // a couple of covert strokes, no facets: the far wing stays quiet
  g.strokeStyle = rgba(C.marble2, 0.35);
  g.lineWidth = 1.0;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(w.shoulder.x + i * 6, w.shoulder.y + 6 + i * 4);
    g.quadraticCurveTo(w.elbow.x - 4 + i * 3, w.elbow.y + 2 + i * 3, w.wrist.x - 2 + i * 2, w.wrist.y - 2 + i * 2);
    g.stroke();
  }
  g.restore();
}

function drawBody(g, pose, t) {
  const body = pose?.pelican?.body;
  if (!body?.smooth) return;
  const b = bounds(body.outline);

  // fill
  g.save();
  tracePoly(g, body.smooth, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1 + 30);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.9);
  g.lineWidth = 1.7;
  g.stroke();
  g.restore();

  // low-poly facets + veins inside the body
  g.save();
  tracePoly(g, body.smooth, true);
  g.clip();
  const facets = [
    [[0.06, 0.18], [0.48, 0.06], [0.34, 0.58]],
    [[0.44, 0.08], [0.9, 0.22], [0.66, 0.54]],
    [[0.08, 0.52], [0.34, 0.58], [0.2, 0.94]],
    [[0.34, 0.58], [0.66, 0.54], [0.5, 0.9]],
    [[0.66, 0.54], [0.9, 0.22], [0.92, 0.74]],
    [[0.2, 0.94], [0.5, 0.9], [0.92, 0.74]],
  ];
  const facetCols = [C.marble0, C.marble2, C.marbleCool, C.marble3, C.marble1, C.marblePink];
  for (let i = 0; i < facets.length; i++) {
    const f = facets[i];
    g.save();
    g.globalAlpha = 0.075 + 0.04 * (i % 3);
    g.fillStyle = facetCols[i % facetCols.length];
    g.beginPath();
    g.moveTo(b.x0 + f[0][0] * b.w, b.y0 + f[0][1] * b.h);
    g.lineTo(b.x0 + f[1][0] * b.w, b.y0 + f[1][1] * b.h);
    g.lineTo(b.x0 + f[2][0] * b.w, b.y0 + f[2][1] * b.h);
    g.closePath();
    g.fill();
    g.restore();
  }
  drawVeins(g, makeVeins(SEED.marble + '/body', b, 6), 0.85);
  // bottom shade
  const shade = g.createLinearGradient(0, b.y0 + b.h * 0.55, 0, b.y1);
  shade.addColorStop(0, rgba(C.marble4, 0));
  shade.addColorStop(1, rgba(C.marble4, 0.3));
  g.fillStyle = shade;
  g.fillRect(b.x0 - 4, b.y0 + b.h * 0.55, b.w + 8, b.h * 0.45);
  g.restore();

  // carved feather rows
  for (const row of body.featherRows ?? []) {
    for (const f of row.items ?? []) {
      g.save();
      g.strokeStyle = rgba(C.marble4, 0.5);
      g.lineWidth = 1.0;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(f.base.x, f.base.y);
      g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
      g.stroke();
      g.strokeStyle = rgba(C.white, 0.48);
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(f.base.x + 0.6, f.base.y - 0.4);
      g.quadraticCurveTo(f.ctrl.x + 0.6, f.ctrl.y - 0.4, f.tip.x + 0.5, f.tip.y - 0.4);
      g.stroke();
      g.restore();
    }
  }
  // scapulars as plated marble leaves
  for (const s of body.scapulars ?? []) {
    if (!s?.base || !s?.tip) continue;
    g.save();
    const w = s.width ?? 4;
    g.fillStyle = rgba(C.marble2, 0.7);
    g.strokeStyle = rgba(C.marble5, 0.5);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(s.base.x - w, s.base.y);
    g.quadraticCurveTo(s.ctrl.x - w * 0.4, s.ctrl.y, s.tip.x, s.tip.y);
    g.quadraticCurveTo(s.ctrl.x + w * 0.4, s.ctrl.y, s.base.x + w, s.base.y);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  // back highlight
  if (body.backLine) {
    g.save();
    g.strokeStyle = rgba(C.white, 0.55);
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    traceSmoothOpen(g, body.backLine);
    g.stroke();
    g.strokeStyle = rgba(C.cyanHot, 0.22);
    g.lineWidth = 3.0;
    g.stroke();
    g.restore();
  }

  // rim light left / right
  g.save();
  g.beginPath();
  g.rect(b.x0 - 4, b.y0 - 4, b.w / 2 + 2, b.h + 8);
  g.clip();
  tracePoly(g, body.smooth, true);
  g.strokeStyle = rgba(C.cyan, 0.55);
  g.lineWidth = 1.9;
  g.stroke();
  g.restore();
  g.save();
  g.beginPath();
  g.rect(b.x0 + b.w / 2 - 2, b.y0 - 4, b.w / 2 + 6, b.h + 8);
  g.clip();
  tracePoly(g, body.smooth, true);
  g.strokeStyle = rgba(C.magentaHot, 0.42);
  g.lineWidth = 1.9;
  g.stroke();
  g.restore();
}

function drawNeck(g, pose, t) {
  const nd = pose?.pelican?.neckDetail;
  if (!nd?.path || nd.path.length < 2) return;
  const band = ribbon(nd.path, nd.widths);
  const b = bounds(band);
  g.save();
  tracePoly(g, band, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1 + 10);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.8);
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();

  // carved rings
  g.save();
  for (let i = 1; i <= 3; i++) {
    const idx = Math.round((i / 4) * (nd.path.length - 1));
    const p = nd.path[idx];
    const w = nd.widths[idx];
    g.strokeStyle = rgba(C.marble4, 0.5);
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(p.x - w * 0.85, p.y + 1.4);
    g.quadraticCurveTo(p.x, p.y - 1.2, p.x + w * 0.85, p.y + 1.4);
    g.stroke();
  }
  // neck coverts
  for (const c of nd.coverts ?? []) {
    g.strokeStyle = rgba(C.marble3, 0.6);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(c.base.x, c.base.y);
    g.quadraticCurveTo(c.ctrl.x, c.ctrl.y, c.tip.x, c.tip.y);
    g.stroke();
  }
  g.restore();

  // rim on the neck: cyan left / magenta right
  g.save();
  g.beginPath();
  g.rect(b.x0 - 4, b.y0 - 4, b.w / 2 + 1, b.h + 8);
  g.clip();
  tracePoly(g, nd.path, false);
  g.strokeStyle = rgba(C.cyan, 0.45);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
  g.save();
  g.beginPath();
  g.rect(b.x0 + b.w / 2 - 1, b.y0 - 4, b.w / 2 + 5, b.h + 8);
  g.clip();
  tracePoly(g, nd.path, false);
  g.strokeStyle = rgba(C.magentaHot, 0.38);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

function drawCrest(g, pose) {
  const crest = pose?.pelican?.crest;
  if (!crest?.plumes) return;
  for (let i = 0; i < crest.plumes.length; i++) {
    const p = crest.plumes[i];
    if (!p?.base || !p?.tip) continue;
    const dx = p.tip.x - p.base.x;
    const dy = p.tip.y - p.base.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const w = (p.width ?? 4) * 0.55;
    g.save();
    g.beginPath();
    g.moveTo(p.base.x + nx * w, p.base.y + ny * w);
    g.quadraticCurveTo(p.ctrl.x + nx * w * 0.6, p.ctrl.y + ny * w * 0.6, p.tip.x, p.tip.y);
    g.quadraticCurveTo(p.ctrl.x - nx * w * 0.6, p.ctrl.y - ny * w * 0.6, p.base.x - nx * w, p.base.y - ny * w);
    g.closePath();
    g.fillStyle = i % 2 === 0 ? C.marble1 : C.marble2;
    g.fill();
    g.strokeStyle = rgba(C.marble5, 0.65);
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = rgba(C.cyanHot, 0.55);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(p.base.x, p.base.y);
    g.quadraticCurveTo(p.ctrl.x, p.ctrl.y, p.tip.x, p.tip.y);
    g.stroke();
    g.restore();
  }
  // gold root bead
  g.save();
  g.fillStyle = C.gold;
  g.beginPath();
  g.arc(crest.root.x, crest.root.y, 2.4, 0, TAU);
  g.fill();
  g.restore();
}

function drawHead(g, pose, t) {
  const h = pose?.pelican?.headDetail;
  if (!h?.smooth) return;
  const b = bounds(h.outline);
  g.save();
  tracePoly(g, h.smooth, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1 + 10);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.85);
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();

  // cheek shade + a hairline crack
  g.save();
  tracePoly(g, h.smooth, true);
  g.clip();
  const shade = g.createLinearGradient(0, b.y0 + b.h * 0.45, 0, b.y1);
  shade.addColorStop(0, rgba(C.marblePink, 0));
  shade.addColorStop(1, rgba(C.marble4, 0.26));
  g.fillStyle = shade;
  g.fillRect(b.x0, b.y0 + b.h * 0.45, b.w, b.h * 0.55);
  g.strokeStyle = rgba(C.crack, 0.28);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(b.x0 + b.w * 0.28, b.y0 + 8);
  g.quadraticCurveTo(b.x0 + b.w * 0.42, b.y0 + b.h * 0.5, b.x0 + b.w * 0.36, b.y0 + b.h * 0.82);
  g.stroke();
  g.restore();

  // eye: a small cyan gem set in a gold socket
  const eye = h.eye ?? {x: b.x1 - 10, y: b.y0 + 16, r: 4.6};
  g.save();
  radialGlow(g, eye.x, eye.y, 1, eye.r * 3.4, C.cyanHot, 0.18);
  g.fillStyle = C.goldDeep;
  g.beginPath();
  g.arc(eye.x, eye.y, eye.r * 1.55, 0, TAU);
  g.fill();
  g.fillStyle = C.marble1;
  g.beginPath();
  g.arc(eye.x, eye.y, eye.r * 1.2, 0, TAU);
  g.fill();
  g.fillStyle = '#0B1A26';
  g.beginPath();
  g.arc(eye.x, eye.y, eye.r * 0.78, 0, TAU);
  g.fill();
  g.fillStyle = C.cyanHot;
  g.beginPath();
  g.arc(eye.x, eye.y, eye.r * 0.45, 0, TAU);
  g.fill();
  g.fillStyle = C.white;
  g.beginPath();
  g.arc(eye.x - eye.r * 0.28, eye.y - eye.r * 0.3, eye.r * 0.18, 0, TAU);
  g.fill();
  g.restore();

  // brow
  g.save();
  g.strokeStyle = rgba(C.marble4, 0.6);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(eye.x - eye.r * 1.8, eye.y - eye.r * 1.7);
  g.quadraticCurveTo(eye.x, eye.y - eye.r * 2.4, eye.x + eye.r * 1.9, eye.y - eye.r * 1.6);
  g.stroke();
  g.restore();

  // cyan/magenta rim
  g.save();
  g.beginPath();
  g.rect(b.x0 - 4, b.y0 - 4, b.w / 2 + 1, b.h + 8);
  g.clip();
  tracePoly(g, h.smooth, true);
  g.strokeStyle = rgba(C.cyan, 0.5);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
  g.save();
  g.beginPath();
  g.rect(b.x0 + b.w / 2 - 1, b.y0 - 4, b.w / 2 + 5, b.h + 8);
  g.clip();
  tracePoly(g, h.smooth, true);
  g.strokeStyle = rgba(C.magentaHot, 0.38);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();

  // neck-head seam shadow
  g.save();
  g.strokeStyle = rgba(C.marble4, 0.28);
  g.lineWidth = 2.0;
  g.beginPath();
  g.moveTo(b.x0 + b.w * 0.32, b.y1 - 6);
  g.quadraticCurveTo(b.x0 + b.w * 0.5, b.y1 - 1, b.x0 + b.w * 0.7, b.y1 - 8);
  g.stroke();
  g.restore();
}

function drawBeak(g, pose, t) {
  const bd = pose?.pelican?.beakDetail;
  if (!bd) return;

  // pouch first (behind the upper bill)
  if (bd.pouch?.outline?.length > 2) {
    g.save();
    tracePoly(g, bd.pouch.outline, true);
    const pb = bounds(bd.pouch.outline);
    const grad = g.createLinearGradient(pb.x0, pb.y0, pb.x1, pb.y1);
    grad.addColorStop(0, 'rgba(255,143,170,0.9)');
    grad.addColorStop(0.42, 'rgba(240,91,148,0.82)');
    grad.addColorStop(0.75, 'rgba(187,45,119,0.82)');
    grad.addColorStop(1, 'rgba(103,20,82,0.9)');
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = rgba(C.magentaPale, 0.6);
    g.lineWidth = 1.2;
    g.stroke();
    // inner highlight
    g.save();
    tracePoly(g, bd.pouch.outline, true);
    g.clip();
    g.strokeStyle = rgba(C.white, 0.35);
    g.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const o = 4 + i * 5;
      g.beginPath();
      g.moveTo(pb.x0 + 4, pb.y0 + 10 + o);
      g.quadraticCurveTo((pb.x0 + pb.x1) / 2, pb.y0 + 16 + o, pb.x1 - 4, pb.y0 + 8 + o);
      g.stroke();
    }
    // a cyan rim along the pouch bottom
    g.strokeStyle = rgba(C.cyan, 0.3);
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(pb.x0 + 6, pb.y0 + pb.h * 0.6);
    g.quadraticCurveTo((pb.x0 + pb.x1) / 2, pb.y1 - 2, pb.x1 - 6, pb.y0 + pb.h * 0.5);
    g.stroke();
    g.restore();
    g.restore();
  }

  // upper bill
  if (bd.topOutline?.length > 2) {
    g.save();
    tracePoly(g, bd.topOutline, true);
    const bb = bounds(bd.topOutline);
    const grad = g.createLinearGradient(bb.x0, bb.y0, bb.x1, bb.y0 + 16);
    grad.addColorStop(0, '#FFE9B0');
    grad.addColorStop(0.35, C.gold);
    grad.addColorStop(0.72, C.goldDeep);
    grad.addColorStop(1, C.goldDark);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(92,54,16,0.92)';
    g.lineWidth = 1.3;
    g.stroke();
    // ridge highlight
    g.strokeStyle = rgba(C.white, 0.7);
    g.lineWidth = 1.0;
    g.beginPath();
    if (bd.ridge?.length > 1) {
      g.moveTo(bd.ridge[0].x, bd.ridge[0].y);
      for (let i = 1; i < bd.ridge.length; i++) g.lineTo(bd.ridge[i].x, bd.ridge[i].y);
    }
    g.stroke();
    // hook tip
    if (bd.hookTip) {
      g.fillStyle = C.goldDark;
      g.beginPath();
      g.arc(bd.hookTip.x, bd.hookTip.y, 1.8, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  // gape line
  if (bd.gape?.length > 1) {
    g.save();
    g.strokeStyle = 'rgba(87,33,42,0.55)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(bd.gape[0].x, bd.gape[0].y);
    for (let i = 1; i < bd.gape.length; i++) g.lineTo(bd.gape[i].x, bd.gape[i].y);
    g.stroke();
    g.restore();
  }
}

function drawWingNear(g, pose, ctx) {
  const w = pose?.pelican?.wingNear;
  if (!w?.outline) return;
  const b = bounds(w.outline);

  // fill
  g.save();
  tracePoly(g, w.outline, true);
  const grad = marbleGradient(g, b.x0, b.y0, b.x1, b.y1 + 12);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.85);
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();

  // low-poly facets clipped to the wing
  g.save();
  tracePoly(g, w.outline, true);
  g.clip();
  const pts = w.outline;
  const step = Math.max(1, Math.floor(pts.length / 10));
  for (let i = 1; i < pts.length - 1; i += step) {
    const c = pts[i];
    const n = pts[Math.min(pts.length - 1, i + step)];
    const a = 0.06 + 0.05 * ((i / step) % 3);
    g.save();
    g.globalAlpha = a;
    g.fillStyle = i % 3 === 0 ? C.marble0 : i % 3 === 1 ? C.marble3 : C.marbleCool;
    g.beginPath();
    g.moveTo(w.shoulder.x, w.shoulder.y);
    g.lineTo(c.x, c.y);
    g.lineTo(n.x, n.y);
    g.closePath();
    g.fill();
    g.restore();
  }
  drawVeins(g, makeVeins(SEED.marble + '/wing', b, 4), 0.7);
  g.restore();

  // leading edge: chrome + magenta
  if (w.leading?.length > 1) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(17,7,28,0.9)';
    g.lineWidth = 5.0;
    g.beginPath();
    g.moveTo(w.leading[0].x, w.leading[0].y);
    for (let i = 1; i < w.leading.length; i++) g.lineTo(w.leading[i].x, w.leading[i].y);
    g.stroke();
    g.strokeStyle = chromeGradient(g, w.leading[0], w.leading[w.leading.length - 1], 1);
    g.lineWidth = 3.1;
    g.stroke();
    g.strokeStyle = rgba(C.magentaHot, 0.6);
    g.lineWidth = 1.0;
    g.stroke();
    g.restore();
  }
  // trailing edge: cyan
  if (w.trailing?.length > 1) {
    g.save();
    g.strokeStyle = rgba(C.cyan, 0.45);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(w.trailing[0].x, w.trailing[0].y);
    for (let i = 1; i < w.trailing.length; i++) g.lineTo(w.trailing[i].x, w.trailing[i].y);
    g.stroke();
    g.restore();
  }

  // covert feather lines
  for (const c of w.coverts ?? []) {
    g.save();
    g.strokeStyle = rgba(C.marble4, 0.6);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(c.base.x, c.base.y);
    g.quadraticCurveTo(c.ctrl.x, c.ctrl.y, c.tip.x, c.tip.y);
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.35);
    g.lineWidth = 0.5;
    g.stroke();
    g.restore();
  }

  // wing fingers wrapped around the grip
  const wrist = w.wrist;
  if (wrist) {
    const grip = w.grip ?? {x: wrist.x + 6, y: wrist.y - 6};
    for (let i = 0; i < 3; i++) {
      const sx = wrist.x + 1.5;
      const sy = wrist.y - 5.0 + i * 3.6;
      const ex = grip.x + 4.0 - i * 1.4;
      const ey = grip.y - 3.0 + i * 2.2;
      g.save();
      g.strokeStyle = i === 1 ? C.marble1 : C.marble2;
      g.lineWidth = 3.0 - i * 0.35;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + 5.0, sy + 1.4, ex, ey);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.7);
      g.lineWidth = 0.8;
      g.beginPath();
      g.arc(sx + 4.5, sy + 0.4, 1.4, 0, TAU);
      g.stroke();
      g.restore();
    }
  }

  // rim light on the outer edge
  g.save();
  tracePoly(g, w.outline, true);
  g.strokeStyle = rgba(C.cyan, 0.5);
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// RGB ghost silhouettes (bar-2 tape stutter)
// ---------------------------------------------------------------------------
function ghostSilhouette(g, pose, dx, color, alpha) {
  if (!pose?.bike || alpha <= 0) return;
  const b = pose.bike;
  const p = pose.pelican;
  g.save();
  g.translate(dx, 0);
  g.globalAlpha = clamp01(alpha);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  for (const wheel of [b.rearWheel, b.frontWheel]) {
    if (!wheel) continue;
    g.lineWidth = 6.5;
    g.beginPath();
    g.arc(wheel.x, wheel.y, wheel.r, 0, TAU);
    g.stroke();
  }
  for (const tube of b.tubes ?? []) {
    if (!tube?.a || !tube?.b) continue;
    g.lineWidth = 6.0;
    g.beginPath();
    g.moveTo(tube.a.x, tube.a.y);
    g.lineTo(tube.b.x, tube.b.y);
    g.stroke();
  }
  if (p?.body?.smooth) {
    tracePoly(g, p.body.smooth, true);
    g.fill();
  }
  if (p?.tail?.feathers) {
    for (const f of p.tail.feathers) {
      if (!f?.base || !f?.tip) continue;
      g.lineWidth = f.width ?? 6;
      g.beginPath();
      g.moveTo(f.base.x, f.base.y);
      g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
      g.stroke();
    }
  }
  if (p?.neckDetail?.path) {
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(p.neckDetail.path[0].x, p.neckDetail.path[0].y);
    for (let i = 1; i < p.neckDetail.path.length; i++) g.lineTo(p.neckDetail.path[i].x, p.neckDetail.path[i].y);
    g.stroke();
  }
  if (p?.headDetail?.smooth) {
    tracePoly(g, p.headDetail.smooth, true);
    g.fill();
  }
  if (p?.beakDetail?.topOutline) {
    tracePoly(g, p.beakDetail.topOutline, true);
    g.fill();
  }
  if (p?.beakDetail?.pouch?.outline) {
    tracePoly(g, p.beakDetail.pouch.outline, true);
    g.fill();
  }
  for (const leg of [p?.legNear, p?.legFar]) {
    if (!leg?.hip || !leg?.knee || !leg?.ankle) continue;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(leg.hip.x, leg.hip.y);
    g.lineTo(leg.knee.x, leg.knee.y);
    g.lineTo(leg.ankle.x, leg.ankle.y);
    g.stroke();
  }
  for (const wing of [p?.wingNear, p?.wingFar]) {
    if (!wing?.outline) continue;
    tracePoly(g, wing.outline, true);
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------
export function drawRider(g, pose, ctx) {
  if (!pose?.bike || !pose?.pelican) return 'S18/rider-empty';
  const t = localOf(ctx);
  const x = xOf(ctx);
  const env = edgeEnvelope(x);
  const glitch = glitchAtX(x, t);

  drawGroundContact(g, pose, ctx);
  drawTrail(g, pose, ctx, env);

  if (glitch > 0.02) {
    const dx = 3 + 6 * glitch;
    const a = 0.26 * glitch * env;
    ghostSilhouette(g, pose, -dx, C.magenta, a);
    ghostSilhouette(g, pose, dx, C.cyan, a * 0.85);
  }

  // far side first
  drawLeg(g, pose.pelican.legFar, true);
  drawWingBack(g, pose, t);

  drawBike(g, pose, ctx);

  drawTail(g, pose, t);
  drawBody(g, pose, t);
  drawNeck(g, pose, t);
  drawCrest(g, pose);
  drawHead(g, pose, t);
  drawBeak(g, pose, t);

  // near side
  drawLeg(g, pose.pelican.legNear, false);
  drawWingNear(g, pose, ctx);

  // a few magenta/cyan sparkles on the marble at the tape hits
  if (glitch > 0.7) {
    const body = pose.pelican.body?.smooth;
    if (body && body.length > 4) {
      const s = body[Math.floor(body.length * 0.35)];
      star4(g, s.x - 8, s.y - 20, 2.4 + 2 * glitch, C.cyanHot, 0.3 * glitch);
      const s2 = body[Math.floor(body.length * 0.7)];
      star4(g, s2.x + 4, s2.y - 14, 2.0 + 1.6 * glitch, C.magentaPale, 0.24 * glitch);
    }
  }

  return 'S18/rider';
}

export default drawRider;
