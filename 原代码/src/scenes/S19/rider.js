// S19 · the pelican and bicycle redrawn as a contemporary "beauty filter" subject:
// pearly gradients, a magenta back-light and a cyan leading rim, neon-outlined
// wheels, plus two slow-motion echoes and a "+1" like sticker.
//
// The geometry is the frozen PelicanPose (same joints, same world position, same
// pedal phase as every other section). Only the language changes.
import {C} from './palette.js';
import {TAU, bell, clamp01, hash01, lerp, pulse} from './mathx.js';
import {
  arc, bbox, capsule, circle, fillPts, floorPool, heartPath, leafPath, line, linGrad,
  radGrad, ribbonPath, ribbonSides, roundRect, smoothTrace, sparkPath, strokePts, text, trace,
} from './draw.js';

const R = C;

function tube(g, a, b, w, {fill, hi, dark, alpha = 1}) {
  if (!a || !b) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = 'round';
  g.strokeStyle = dark;
  g.lineWidth = Math.max(0.1, w + 2.4);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = Math.max(0.1, w);
  g.stroke();
  const off = Math.max(0.8, w * 0.3);
  g.strokeStyle = hi;
  g.lineWidth = Math.max(0.6, w * 0.24);
  g.beginPath();
  g.moveTo(a.x + nx * off, a.y + ny * off);
  g.lineTo(b.x + nx * off, b.y + ny * off);
  g.stroke();
  g.restore();
}

function glowPts(g, pts, color, w, alpha, closed = true) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineJoin = 'round';
  trace(g, pts, closed);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Floor contact
// ---------------------------------------------------------------------------
function drawContact(g, pose) {
  const b = pose.bike;
  const ground = pose.origin?.y ?? (b.rearWheel ? b.rearWheel.y + b.rearWheel.r : 840);
  // Neon pools under the tyres.
  floorPool(g, {x: b.rearWheel.x, y: ground + 3}, 54, 9, 'rgba(255,62,154,0.55)', 0.5);
  floorPool(g, {x: b.frontWheel.x, y: ground + 3}, 54, 9, 'rgba(79,232,255,0.45)', 0.42);
  floorPool(g, {x: (b.rearWheel.x + b.frontWheel.x) / 2, y: ground + 5}, 132, 13, 'rgba(180,90,220,0.45)', 0.28);
  // A long wet smear behind the machine.
  g.save();
  g.fillStyle = linGrad(g, b.rearWheel.x - 210, 0, b.rearWheel.x + 30, 0, [
    [0, 'rgba(255,62,154,0)'],
    [0.55, 'rgba(255,62,154,0.16)'],
    [1, 'rgba(79,232,255,0.22)'],
  ]);
  g.fillRect(b.rearWheel.x - 210, ground + 1.2, 240, 2.2);
  g.globalAlpha *= 0.4;
  g.fillStyle = linGrad(g, b.rearWheel.x - 170, 0, b.rearWheel.x + 30, 0, [
    [0, 'rgba(120,240,255,0)'],
    [1, 'rgba(120,240,255,0.35)'],
  ]);
  g.fillRect(b.rearWheel.x - 170, ground + 5.6, 200, 1.2);
  g.restore();
}

// ---------------------------------------------------------------------------
// Slow-motion echo
// ---------------------------------------------------------------------------
function drawEcho(g, pose, dx, dy, color, alpha) {
  const b = pose.bike;
  const pel = pose.pelican;
  g.save();
  g.translate(dx, dy);
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.arc(b.rearWheel.x, b.rearWheel.y, b.rearWheel.r - 2, 0, TAU);
  g.moveTo(b.frontWheel.x + b.frontWheel.r - 2, b.frontWheel.y);
  g.arc(b.frontWheel.x, b.frontWheel.y, b.frontWheel.r - 2, 0, TAU);
  g.stroke();
  g.beginPath();
  for (const t of b.tubes ?? []) {
    g.moveTo(t.a.x, t.a.y);
    g.lineTo(t.b.x, t.b.y);
  }
  g.lineWidth = 5;
  g.stroke();
  trace(g, pel.body?.smooth ?? pel.body?.outline ?? [], true);
  g.lineWidth = 4;
  g.stroke();
  trace(g, pel.headDetail?.smooth ?? [], true);
  g.lineWidth = 3;
  g.stroke();
  trace(g, pel.beakDetail?.topOutline ?? [], true);
  g.stroke();
  trace(g, pel.wingNear?.outline ?? [], true);
  g.lineWidth = 2.4;
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------
function drawWheel(g, wheel) {
  const rr = Math.max(4, wheel.r);
  const c = {x: wheel.x, y: wheel.y};
  g.save();

  // Neon halo.
  arc(g, c, rr + 2.6, 0, TAU, {stroke: 'rgba(79,232,255,0.10)', lw: 9});
  arc(g, c, rr + 1.2, 0, TAU, {stroke: 'rgba(255,62,154,0.16)', lw: 4});

  // Tyre.
  arc(g, c, rr - 4.4, 0, TAU, {stroke: R.tire, lw: 8.8});
  arc(g, c, rr - 0.6, 0, TAU, {stroke: 'rgba(88,64,120,0.85)', lw: 1.3});
  arc(g, c, rr - 8.2, 0, TAU, {stroke: 'rgba(255,62,154,0.20)', lw: 1.1});

  // Tread ticks.
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.lineWidth = 0.9;
  g.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = wheel.angle + (i / 30) * TAU;
    const r0 = rr - 7.4;
    const r1 = rr - 1.2;
    g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0);
    g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1);
  }
  g.stroke();

  // Rim: twin neon rings.
  arc(g, c, 52.4, 0, TAU, {stroke: 'rgba(123,233,255,0.9)', lw: 2.4});
  arc(g, c, 54.2, 0, TAU, {stroke: 'rgba(216,253,255,0.55)', lw: 0.9});
  arc(g, c, 49.2, 0, TAU, {stroke: 'rgba(123,233,255,0.42)', lw: 1.1});

  // Spokes.
  const spokes = 16;
  g.strokeStyle = 'rgba(120,225,245,0.72)';
  g.lineWidth = 0.75;
  g.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = wheel.angle + (i / spokes) * TAU;
    g.moveTo(c.x + Math.cos(a) * 5.2, c.y + Math.sin(a) * 5.2);
    g.lineTo(c.x + Math.cos(a) * 50.6, c.y + Math.sin(a) * 50.6);
  }
  g.stroke();
  g.strokeStyle = 'rgba(255,180,220,0.4)';
  g.lineWidth = 0.5;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = wheel.angle + (i / 4) * TAU + 0.3;
    g.moveTo(c.x + Math.cos(a) * 7, c.y + Math.sin(a) * 7);
    g.lineTo(c.x + Math.cos(a) * 50, c.y + Math.sin(a) * 50);
  }
  g.stroke();

  // Hub.
  circle(g, c, 5.4, {fill: R.gold, stroke: R.bikeInk, lw: 1});
  circle(g, c, 2.1, {fill: '#8A5A12'});
  circle(g, {x: c.x - 1.1, y: c.y - 1.1}, 0.9, {fill: 'rgba(255,246,210,0.9)'});
  g.restore();
}

// ---------------------------------------------------------------------------
// Bicycle
// ---------------------------------------------------------------------------
function drawDrivetrain(g, b) {
  const ring = b.chainring;
  const cog = b.cog;
  if (!ring || !cog) return;
  const top = b.chain?.top ?? [];
  const bottom = b.chain?.bottom ?? [];
  for (const pair of [top, bottom]) {
    if (pair.length !== 2) continue;
    line(g, pair[0], pair[1], {stroke: 'rgba(8,3,16,0.9)', lw: 2.6});
    line(g, pair[0], pair[1], {stroke: 'rgba(255,194,74,0.8)', lw: 1.2, dash: [1.4, 2.6]});
  }
  arc(g, {x: ring.x, y: ring.y}, ring.r + 1.4, -0.42, 0.42, {stroke: 'rgba(255,194,74,0.4)', lw: 2.4});
  arc(g, {x: cog.x, y: cog.y}, cog.r + 1.6, Math.PI - 0.6, Math.PI + 0.6, {stroke: 'rgba(255,194,74,0.4)', lw: 2.2});

  circle(g, {x: ring.x, y: ring.y}, ring.r, {
    fill: linGrad(g, ring.x - ring.r, ring.y - ring.r, ring.x + ring.r, ring.y + ring.r, [
      [0, '#E8F7FF'],
      [0.45, '#9FD8E8'],
      [1, '#4F8FA6'],
    ]),
    stroke: R.bikeInk,
    lw: 1.2,
  });
  g.save();
  g.strokeStyle = 'rgba(10,4,20,0.85)';
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = ring.angle + (i / 22) * TAU;
    g.moveTo(ring.x + Math.cos(a) * (ring.r - 0.3), ring.y + Math.sin(a) * (ring.r - 0.3));
    g.lineTo(ring.x + Math.cos(a) * (ring.r + 1.5), ring.y + Math.sin(a) * (ring.r + 1.5));
  }
  g.stroke();
  g.restore();
  circle(g, {x: ring.x, y: ring.y}, 2.4, {fill: '#8A5A12'});
  circle(g, {x: cog.x, y: cog.y}, cog.r, {fill: 'rgba(180,220,235,0.8)', stroke: R.bikeInk, lw: 0.8});
}

function drawPedal(g, platform) {
  if (!platform) return;
  const a = platform.topA;
  const b = platform.topB;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  roundRect(g, -14, -3.2, 28, 6.4, 2.4, {fill: R.grip, stroke: R.bikeInk, lw: 1});
  g.fillStyle = 'rgba(255,62,154,0.55)';
  g.fillRect(-12.6, -2.6, 25.2, 1.2);
  g.restore();
}

function drawCrank(g, arm, platform) {
  if (!arm) return;
  capsule(g, arm.a, arm.b, 6.2, {fill: R.bikeInk});
  capsule(g, arm.a, arm.b, 4.2, {fill: R.gold});
  const dx = arm.b.x - arm.a.x;
  const dy = arm.b.y - arm.a.y;
  const len = Math.hypot(dx, dy) || 1;
  line(g, {x: arm.a.x - (dy / len) * 1.1, y: arm.a.y + (dx / len) * 1.1}, {
    x: arm.b.x - (dy / len) * 1.1, y: arm.b.y + (dx / len) * 1.1,
  }, {stroke: 'rgba(255,240,200,0.6)', lw: 0.8});
  circle(g, arm.a, 4.2, {fill: '#5A3A12', stroke: R.bikeInk, lw: 0.8});
  drawPedal(g, platform);
}

function drawFrame(g, b) {
  for (const t of b.tubes ?? []) {
    const w = Math.max(3.0, t.w * 1.14);
    tube(g, t.a, t.b, w, {
      fill: linGrad(g, t.a.x, t.a.y, t.b.x, t.b.y, [
        [0, '#FF4F9E'],
        [0.5, '#C044E0'],
        [1, '#6A2BE0'],
      ]),
      hi: 'rgba(190,250,255,0.85)',
      dark: R.bikeInk,
    });
  }
  for (const p of [b.bottomBracket, b.seatCluster, b.headTubeTop, b.stemClamp]) {
    if (!p) continue;
    circle(g, p, 3.6, {fill: R.gold, stroke: R.bikeInk, lw: 0.9});
    circle(g, p, 1.3, {fill: 'rgba(255,246,200,0.9)'});
  }

  if (b.forkPath) {
    const fork = b.forkPath;
    strokePts(g, fork, {stroke: R.bikeInk, lw: 7.6, smooth: true});
    strokePts(g, fork, {stroke: linGrad(g, fork[0].x, fork[0].y, fork[fork.length - 1].x, fork[fork.length - 1].y, [
      [0, '#FF4F9E'], [1, '#8A3BFF'],
    ]), lw: 4.8, smooth: true});
    strokePts(g, fork, {stroke: 'rgba(190,250,255,0.65)', lw: 1.0, smooth: true});
    circle(g, fork[0], 3.2, {fill: R.gold, stroke: R.bikeInk, lw: 0.8});
  }

  drawDrivetrain(g, b);

  if (b.seatPath) {
    const top = b.seatPath;
    const rear = top[0];
    const nose = top[top.length - 1];
    const pts = [
      ...top,
      {x: nose.x - 0.4, y: nose.y + 5.4},
      {x: rear.x + 11, y: rear.y + 8.0},
      {x: rear.x + 1.2, y: rear.y + 5.2},
    ];
    fillPts(g, pts, {
      fill: linGrad(g, rear.x, rear.y - 7, rear.x, rear.y + 10, [
        [0, R.saddleHi],
        [0.5, R.saddle],
        [1, '#120A1C'],
      ]),
      stroke: R.bikeInk, lw: 1.4,
    });
    line(g, {x: rear.x + 4, y: rear.y + 4.4}, {x: nose.x - 4, y: nose.y + 3.4}, {
      stroke: 'rgba(255,170,225,0.45)', lw: 0.8,
    });
    for (const x of [rear.x + 7, rear.x + 15]) circle(g, {x, y: rear.y + 6.4}, 1, {fill: 'rgba(255,194,74,0.75)'});
  }

  if (b.barPath) {
    strokePts(g, b.barPath, {stroke: R.bikeInk, lw: 8.0, smooth: true});
    strokePts(g, b.barPath, {
      stroke: linGrad(g, b.barPath[0].x, b.barPath[0].y, b.barPath[b.barPath.length - 1].x, b.barPath[b.barPath.length - 1].y, [
        [0, '#FFC6E4'], [0.5, '#C9A0FF'], [1, '#7BE9FF'],
      ]),
      lw: 4.6, smooth: true,
    });
    strokePts(g, b.barPath, {stroke: 'rgba(255,255,255,0.65)', lw: 1.0, smooth: true});
  }
  if (b.gripFar) {
    capsule(g, {x: b.gripFar.x - 5.5, y: b.gripFar.y + 1.4}, {x: b.gripFar.x + 6, y: b.gripFar.y - 0.5}, 6.0, {fill: R.grip});
  }
  if (b.handlebarGrip) {
    const p = b.handlebarGrip;
    capsule(g, {x: p.x - 6, y: p.y + 1.2}, {x: p.x + 7, y: p.y - 0.8}, 6.8, {fill: R.grip, stroke: R.bikeInk, lw: 0.8});
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      line(g, {x: lerp(p.x - 5, p.x + 6, t), y: lerp(p.y + 0.8, p.y - 0.6, t)}, {
        x: lerp(p.x - 5, p.x + 6, t) + 1.4,
        y: lerp(p.y + 0.8, p.y - 0.6, t) - 2.2,
      }, {stroke: 'rgba(255,180,220,0.5)', lw: 0.8});
    }
  }
}

// ---------------------------------------------------------------------------
// Legs
// ---------------------------------------------------------------------------
function drawFoot(g, leg, far) {
  const f = leg.foot;
  if (!f) return;
  fillPts(g, f.outline, {
    fill: linGrad(g, f.heel.x, f.heel.y - 6, f.heel.x, f.toeA.y + 2, [
      [0, far ? R.legFarHi : R.legHi],
      [0.55, far ? R.legFar : R.leg],
      [1, far ? '#8C5A34' : '#D07A2E'],
    ]),
    stroke: R.bikeInk, lw: 1.35,
  });
  // Webbing.
  const from = {x: leg.ankle.x - 3.2, y: leg.ankle.y + 5.2};
  for (const toe of [f.toeC, f.toeB, f.toeA]) {
    g.save();
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.quadraticCurveTo((from.x + toe.x) / 2, (from.y + toe.y) / 2 + 2.2, toe.x, toe.y);
    g.strokeStyle = 'rgba(24,10,32,0.4)';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  line(g, f.soleRear, f.soleFront, {stroke: 'rgba(24,10,32,0.65)', lw: 1.3});
  for (const claw of [f.clawA, f.clawB, f.clawC]) {
    circle(g, claw, 1.05, {fill: R.claw});
  }
  strokePts(g, [f.heel, f.ankleBase, f.toeC], {stroke: 'rgba(255,255,255,0.35)', lw: 0.8});
}

function drawLeg(g, leg, far) {
  if (!leg) return;
  const base = far ? R.legFar : R.leg;
  const hi = far ? R.legFarHi : R.legHi;
  const pts = [];
  const widths = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    pts.push({x: lerp(leg.hip.x, leg.knee.x, t), y: lerp(leg.hip.y, leg.knee.y, t)});
    widths.push(lerp(17.5, 8.2, Math.pow(t, 0.72)));
  }
  g.save();
  ribbonPath(g, pts, widths);
  g.fillStyle = linGrad(g, leg.hip.x, leg.hip.y, leg.knee.x, leg.knee.y, [
    [0, far ? '#E8D8C8' : '#FFFDF6'],
    [0.5, far ? '#CDB094' : '#F7E6D2'],
    [0.82, far ? '#B47E52' : '#EDAE66'],
    [1, far ? '#8A5A38' : '#C9823C'],
  ]);
  g.fill();
  g.strokeStyle = R.bikeInk;
  g.lineWidth = far ? 1.4 : 1.8;
  g.stroke();
  g.restore();
  // Rim light along the front of the thigh.
  const dxT = leg.knee.x - leg.hip.x;
  const dyT = leg.knee.y - leg.hip.y;
  const lenT = Math.hypot(dxT, dyT) || 1;
  line(g, {x: leg.hip.x + (dyT / lenT) * 8, y: leg.hip.y - (dxT / lenT) * 8}, {
    x: leg.knee.x + (dyT / lenT) * 4.4, y: leg.knee.y - (dxT / lenT) * 4.4,
  }, {stroke: far ? 'rgba(255,190,150,0.35)' : 'rgba(255,180,215,0.55)', lw: 1.1});

  // Shin.
  const shinPts = [];
  const shinW = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    shinPts.push({x: lerp(leg.knee.x, leg.ankle.x, t), y: lerp(leg.knee.y, leg.ankle.y, t)});
    shinW.push(lerp(6.4, 4.6, t));
  }
  g.save();
  ribbonPath(g, shinPts, shinW);
  g.fillStyle = linGrad(g, leg.knee.x, leg.knee.y, leg.ankle.x, leg.ankle.y, [
    [0, hi], [0.5, base], [1, far ? '#7A4E30' : '#C47A32'],
  ]);
  g.fill();
  g.strokeStyle = R.bikeInk;
  g.lineWidth = far ? 1.1 : 1.35;
  g.stroke();
  g.restore();

  circle(g, leg.knee, 3.9, {fill: far ? R.legFar : R.leg, stroke: R.bikeInk, lw: 1.1});
  circle(g, {x: leg.knee.x - 0.9, y: leg.knee.y - 1}, 1.2, {fill: 'rgba(255,230,190,0.8)'});
  circle(g, leg.ankle, 3.0, {fill: far ? R.legFar : R.leg, stroke: R.bikeInk, lw: 1.0});
  drawFoot(g, leg, far);
}

// ---------------------------------------------------------------------------
// Pelican
// ---------------------------------------------------------------------------
function drawTail(g, pel) {
  const tail = pel.tail;
  if (!tail) return;
  g.save();
  g.beginPath();
  g.ellipse(tail.root.x + 4, tail.root.y - 1.5, 15, 9, -0.18, 0, TAU);
  g.fillStyle = linGrad(g, tail.root.x, tail.root.y - 10, tail.root.x, tail.root.y + 6, [
    [0, R.body], [1, R.bodyMid],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(24,8,32,0.7)';
  g.lineWidth = 1.0;
  g.stroke();
  g.restore();
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    const dark = i >= tail.feathers.length - 2;
    g.save();
    leafPath(g, f);
    g.fillStyle = linGrad(g, f.base.x, f.base.y, f.tip.x, f.tip.y, dark
      ? [[0, R.bodyMid], [0.5, '#D6B8D2'], [0.8, '#8B5C8E'], [1, '#3A1E4E']]
      : [[0, R.bodyHi], [0.55, R.body], [1, R.bodyMid]]);
    g.fill();
    g.strokeStyle = 'rgba(24,8,32,' + (dark ? '0.95' : '0.6') + ')';
    g.lineWidth = dark ? 1.3 : 0.95;
    g.stroke();
    g.restore();
  }
}

function drawBody(g, pel) {
  const body = pel.body;
  if (!body?.smooth) return;
  const bb = bbox(body.smooth);

  // Neon under-glow first (bleeds outside the silhouette).
  glowPts(g, body.smooth, R.rimPink, 16, 0.10);
  glowPts(g, body.smooth, R.rimPink, 8, 0.18);

  fillPts(g, body.smooth, {
    fill: linGrad(g, bb.minX, bb.minY, bb.maxX, bb.maxY, [
      [0, '#FFFFFF'],
      [0.32, '#FFFBFD'],
      [0.6, '#FAE9F3'],
      [0.84, '#E4BBD4'],
      [1, '#B984A8'],
    ]),
    closed: true,
  });

  g.save();
  trace(g, body.smooth, true);
  g.clip();
  // Magenta bounce from below, cyan sheen from above.
  g.fillStyle = radGrad(g, bb.cx - 24, bb.maxY + 2, 0, bb.h * 0.62, [
    [0, 'rgba(255,62,154,0.22)'],
    [1, 'rgba(255,62,154,0)'],
  ]);
  g.fillRect(bb.minX - 12, bb.minY - 12, bb.w + 24, bb.h + 24);
  g.fillStyle = linGrad(g, 0, bb.minY + bb.h * 0.55, 0, bb.maxY, [
    [0, 'rgba(120,50,110,0)'],
    [1, 'rgba(120,50,110,0.18)'],
  ]);
  g.fillRect(bb.minX - 12, bb.minY - 12, bb.w + 24, bb.h + 24);
  g.fillStyle = radGrad(g, bb.cx + 24, bb.minY - 2, 0, bb.w * 0.75, [
    [0, 'rgba(150,245,255,0.24)'],
    [1, 'rgba(150,245,255,0)'],
  ]);
  g.fillRect(bb.minX - 12, bb.minY - 12, bb.w + 24, bb.h + 24);

  // Feather folds: three quiet rows.
  for (let r = 0; r < 3; r++) {
    const items = body.featherRows?.[r]?.items ?? [];
    if (items.length < 3) continue;
    const pts = items.map((it) => it.base);
    strokePts(g, pts, {stroke: 'rgba(160,110,160,0.30)', lw: 1.05, smooth: true});
    strokePts(g, pts.map((p) => ({x: p.x, y: p.y + 2.1})), {
      stroke: 'rgba(255,255,255,0.26)', lw: 0.8, smooth: true,
    });
  }
  // Scapular leaves at the shoulder.
  for (const s of (body.scapulars ?? []).slice(0, 3)) {
    g.save();
    leafPath(g, s);
    g.fillStyle = 'rgba(255,235,246,0.35)';
    g.fill();
    g.strokeStyle = 'rgba(180,130,180,0.3)';
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }
  // A single big glossy patch on the upper back.
  g.save();
  g.translate(bb.cx + 10, bb.minY + bb.h * 0.34);
  g.rotate(-0.42);
  g.beginPath();
  g.ellipse(0, 0, bb.w * 0.19, bb.h * 0.10, 0, 0, TAU);
  g.fillStyle = radGrad(g, 0, 0, 0, bb.w * 0.2, [
    [0, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.fill();
  g.restore();
  g.restore();

  // Rim lights.
  strokePts(g, body.backLine ?? [], {stroke: 'rgba(110,238,255,0.42)', lw: 7.0, smooth: true});
  strokePts(g, body.backLine ?? [], {stroke: 'rgba(130,246,255,0.72)', lw: 3.0, smooth: true});
  strokePts(g, body.backLine ?? [], {stroke: 'rgba(230,255,255,0.92)', lw: 1.2, smooth: true});
  // Ink contour.
  strokePts(g, body.smooth, {stroke: 'rgba(26,8,34,0.95)', lw: 2.0, closed: true, smooth: true});
}

function drawNeck(g, pel) {
  const n = pel.neckDetail;
  if (!n?.path) return;
  const sides = ribbonSides(n.path, n.widths);
  const left = sides.left;
  const right = sides.right;
  g.save();
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
  const top = n.path[n.path.length - 1];
  const bottom = n.path[0];
  g.fillStyle = linGrad(g, bottom.x - 12, bottom.y, top.x + 6, top.y, [
    [0, R.bodyMid], [0.32, R.body], [0.78, R.bodyHi], [1, R.bodyHi],
  ]);
  g.fill();
  g.globalAlpha *= 0.5;
  g.strokeStyle = 'rgba(120,240,255,0.5)';
  g.lineWidth = 3.2;
  g.stroke();
  g.restore();
  strokePts(g, left, {stroke: 'rgba(26,8,34,0.9)', lw: 1.6});
  strokePts(g, right, {stroke: 'rgba(26,8,34,0.9)', lw: 1.6});
  // A soft occlusion at the neck base keeps the head/neck/body from reading as one blob.
  const nb = n.from ?? n.path[0];
  if (nb) {
    strokePts(g, [
      {x: nb.x - 20, y: nb.y + 4},
      {x: nb.x - 2, y: nb.y - 5},
      {x: nb.x + 18, y: nb.y + 2},
    ], {stroke: 'rgba(110,50,110,0.26)', lw: 5.0, smooth: true});
  }
  // Coverts.
  for (const c of n.coverts ?? []) {
    g.save();
    leafPath(g, c);
    g.fillStyle = linGrad(g, c.base.x, c.base.y, c.tip.x, c.tip.y, [[0, R.bodyHi], [1, R.bodyMid]]);
    g.fill();
    g.strokeStyle = 'rgba(180,130,180,0.5)';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
}

function drawCrest(g, pel) {
  for (const p of pel.crest?.plumes ?? []) {
    g.save();
    leafPath(g, p);
    g.fillStyle = linGrad(g, p.base.x, p.base.y, p.tip.x, p.tip.y, [
      [0, R.bodyMid], [0.55, R.body], [1, R.bodyHi],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(26,8,34,0.8)';
    g.lineWidth = 0.95;
    g.stroke();
    g.restore();
  }
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd?.smooth) return;
  const bb = bbox(hd.smooth);
  glowPts(g, hd.smooth, R.rimPink, 13, 0.10);
  fillPts(g, hd.smooth, {
    fill: linGrad(g, bb.minX, bb.minY, bb.maxX, bb.maxY, [
      [0, R.bodyHi], [0.5, R.body], [1, R.bodyMid],
    ]),
    closed: true,
  });
  g.save();
  trace(g, hd.smooth, true);
  g.clip();
  g.fillStyle = radGrad(g, bb.cx + 4, bb.maxY + 2, 0, bb.h * 0.85, [
    [0, 'rgba(255,62,154,0.22)'],
    [1, 'rgba(255,62,154,0)'],
  ]);
  g.fillRect(bb.minX - 6, bb.minY - 6, bb.w + 12, bb.h + 12);
  g.fillStyle = radGrad(g, bb.minX + bb.w * 0.22, bb.minY + 1, 0, bb.w * 0.62, [
    [0, 'rgba(255,255,255,0.5)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.fillRect(bb.minX - 6, bb.minY - 6, bb.w + 12, bb.h + 12);
  g.restore();
  strokePts(g, hd.smooth, {stroke: 'rgba(26,8,34,0.92)', lw: 1.7, closed: true, smooth: true});

  // Brow + cheek.
  const eye = hd.eye;
  if (eye) {
    g.save();
    g.strokeStyle = 'rgba(180,130,180,0.5)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(eye.x - 8.4, eye.y - 6.8);
    g.quadraticCurveTo(eye.x + 2, eye.y - 10.6, eye.x + 8.6, eye.y - 3.8);
    g.stroke();
    g.restore();
    const er = eye.r * 1.14;
    circle(g, eye, er + 1.3, {fill: R.bodyHi, stroke: 'rgba(26,8,34,0.8)', lw: 1.0});
    circle(g, eye, er * 0.82, {fill: R.iris});
    circle(g, {x: eye.x + 0.4, y: eye.y + 0.3}, er * 0.46, {fill: R.eye});
    circle(g, {x: eye.x - 1.1, y: eye.y - 1.5}, er * 0.2, {fill: 'rgba(255,255,255,0.98)'});
    circle(g, {x: eye.x + 1.5, y: eye.y + 1.3}, er * 0.12, {fill: 'rgba(255,62,154,0.75)'});
    g.save();
    g.strokeStyle = 'rgba(26,8,34,0.35)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(eye.x - er * 0.9, eye.y + er * 1.15);
    g.quadraticCurveTo(eye.x, eye.y + er * 1.5, eye.x + er * 0.95, eye.y + er * 1.05);
    g.stroke();
    g.restore();
  }
}

function drawBill(g, pel) {
  const d = pel.beakDetail;
  if (!d) return;
  const bbP = bbox(d.pouch.outline);
  // Pouch.
  fillPts(g, d.pouch.outline, {
    fill: linGrad(g, bbP.minX, bbP.minY, bbP.minX + bbP.w * 0.2, bbP.maxY, [
      [0, R.pouchHi], [0.4, R.pouch], [0.82, R.pouchDeep], [1, '#8E2E3E'],
    ]),
    closed: true,
  });
  const inner = d.pouch.inner ?? [];
  if (inner.length > 7) {
    strokePts(g, inner.slice(2, 7), {stroke: 'rgba(140,40,50,0.35)', lw: 0.9});
    strokePts(g, inner.slice(6, 10), {stroke: 'rgba(140,40,50,0.22)', lw: 0.7});
  }
  strokePts(g, d.gape, {stroke: 'rgba(255,226,220,0.6)', lw: 1.0});
  strokePts(g, d.pouch.outline, {stroke: 'rgba(26,8,34,0.95)', lw: 1.4, closed: true});

  // Upper mandible.
  const bb = bbox(d.topOutline);
  fillPts(g, d.topOutline, {
    fill: linGrad(g, bb.minX, bb.minY, bb.minX, bb.maxY, [
      [0, R.billHi], [0.3, R.bill], [0.85, R.billDeep], [1, '#9A4A08'],
    ]),
    closed: true,
  });
  strokePts(g, d.ridge, {stroke: 'rgba(255,240,200,0.9)', lw: 1.5});
  strokePts(g, d.gape, {stroke: 'rgba(26,8,34,0.9)', lw: 1.3});
  strokePts(g, [...d.ridge.slice(0, -1), d.hookTip], {stroke: 'rgba(26,8,34,0.9)', lw: 1.4});
  if (d.ridge.length > 5) {
    const n0 = d.ridge[2];
    line(g, {x: n0.x + 1.2, y: n0.y + 1.6}, {x: n0.x + 4.6, y: n0.y + 2.2}, {
      stroke: 'rgba(110,42,12,0.6)', lw: 0.9,
    });
  }
  // Hook.
  g.save();
  const tip = d.tip;
  const hook = d.hookTip;
  g.beginPath();
  g.moveTo(tip.x - 2.2, tip.y - 2.0);
  g.quadraticCurveTo(tip.x + 2.0, tip.y + 0.9, hook.x, hook.y);
  g.quadraticCurveTo(tip.x - 1.2, tip.y + 2.2, tip.x - 3.0, tip.y + 0.4);
  g.closePath();
  g.fillStyle = R.billHook;
  g.fill();
  g.restore();
}

function drawWing(g, wing, far) {
  if (!wing) return;
  const base = far ? '#DCC9DA' : '#FFFFFF';
  const mid = far ? '#B79BB4' : '#F6DCEB';
  const deep = far ? '#6E5470' : '#9A5F92';

  // Long primaries first: they fan out behind the wing mass and close on the bar.
  const n = wing.primaries.length;
  for (let i = n - 1; i >= 0; i--) {
    const p = wing.primaries[i];
    g.save();
    leafPath(g, p);
    g.fillStyle = linGrad(g, p.base.x, p.base.y, p.tip.x, p.tip.y, far
      ? [[0, '#C9AEC6'], [0.55, '#8E6E8C'], [1, '#3A2440']]
      : [[0, '#FFF2F8'], [0.4, '#E3B8D6'], [0.7, '#7E4A86'], [1, '#28102F']]);
    g.fill();
    g.strokeStyle = 'rgba(26,8,34,' + (far ? '0.45' : '0.72') + ')';
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // The wing's own shadow on the body, before the wing paints over it.
  if (!far && wing.trailing) {
    strokePts(g, wing.trailing, {stroke: 'rgba(120,40,120,0.30)', lw: 10.0, smooth: true});
    strokePts(g, wing.trailing, {stroke: 'rgba(60,16,70,0.22)', lw: 3.8, smooth: true});
  }

  // Wing mass: white at the shoulder, lilac to deep plum at the trailing edge.
  const wb = bbox(wing.outline);
  fillPts(g, wing.outline, {
    fill: linGrad(g, wb.minX, wb.minY, wb.maxX, wb.maxY, [
      [0, far ? '#E8D6E4' : '#FFFFFF'],
      [0.3, far ? '#CFB4CB' : '#FDEEF6'],
      [0.56, far ? '#AE8CAA' : '#E7BDD8'],
      [0.78, far ? '#7E607E' : '#A2639A'],
      [1, far ? '#402C40' : '#4E2156'],
    ]),
    closed: true,
  });

  // Trailing shade, clipped inside the wing so it never leaks.
  const lead = wing.leading ?? [];
  const trail = wing.trailing ?? [];
  if (lead.length > 3 && trail.length > 3) {
    g.save();
    trace(g, wing.outline, true);
    g.clip();
    g.fillStyle = linGrad(g, lead[Math.floor(lead.length / 2)].x, lead[Math.floor(lead.length / 2)].y, trail[Math.floor(trail.length / 2)].x, trail[Math.floor(trail.length / 2)].y, [
      [0, 'rgba(255,255,255,0.0)'],
      [0.62, 'rgba(255,255,255,0.0)'],
      [1, far ? 'rgba(50,20,60,0.28)' : 'rgba(90,30,100,0.30)'],
    ]);
    g.fillRect(wing.shoulder.x - 30, wing.shoulder.y - 40, Math.abs(wing.wrist.x - wing.shoulder.x) + 70, 110);
    g.restore();
    // Two clean feather folds.
    for (let i = 1; i <= 2; i++) {
      const a = lead[Math.min(lead.length - 1, Math.round((lead.length - 1) * (i / 3)))];
      const b = trail[Math.min(trail.length - 1, Math.round((trail.length - 1) * (i / 3)))];
      strokePts(g, [a, {x: (a.x + b.x) / 2 - 3, y: (a.y + b.y) / 2 + 3}, b], {
        stroke: 'rgba(140,80,150,0.36)', lw: 1.0,
      });
    }
  }

  // Primary fan over the mass: the wing reads as a wing, not a fin.
  if (!far) {
    for (let i = 0; i < n; i++) {
      const p = wing.primaries[i];
      if (!p) continue;
      const dx = p.tip.x - p.base.x;
      const dy = p.tip.y - p.base.y;
      const len = Math.hypot(dx, dy) || 1;
      const k = 1.85 - i * 0.07;
      g.save();
      leafPath(g, {
        base: p.base,
        ctrl: {x: p.base.x + (p.ctrl.x - p.base.x) * k, y: p.base.y + (p.ctrl.y - p.base.y) * k},
        tip: {x: p.base.x + dx * k, y: p.base.y + dy * k},
        width: p.width * 1.22,
      });
      g.fillStyle = linGrad(g, p.base.x, p.base.y, p.base.x + dx * k, p.base.y + dy * k, [
        [0, '#FFF4F9'], [0.36, '#DCA9D0'], [0.66, '#6A3A74'], [1, '#190A20'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(26,8,34,0.9)';
      g.lineWidth = 0.9;
      g.stroke();
      g.restore();
    }
  }

  // Shoulder cap, so the wing separates from the body.
  g.save();
  g.beginPath();
  g.ellipse(wing.shoulder.x + 4, wing.shoulder.y - 2, 20, 14, -0.34, 0, TAU);
  g.fillStyle = linGrad(g, wing.shoulder.x - 8, wing.shoulder.y - 18, wing.shoulder.x + 16, wing.shoulder.y + 12, [
    [0, far ? '#D6C0D2' : '#FFFFFF'],
    [1, far ? '#AC8CA8' : '#EED2E6'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(26,8,34,0.55)';
  g.lineWidth = 1.0;
  g.stroke();
  g.restore();

  // Outlines and rim.
  strokePts(g, wing.outline, {
    stroke: 'rgba(26,8,34,' + (far ? '0.62' : '0.96') + ')',
    lw: far ? 1.5 : 2.1, closed: true, smooth: true,
  });
  if (lead.length > 2) {
    strokePts(g, lead, {stroke: far ? 'rgba(190,250,255,0.18)' : 'rgba(190,250,255,0.72)', lw: 1.25, smooth: true});
    strokePts(g, lead, {stroke: far ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.55)', lw: 0.55, smooth: true});
  }

  // Hand closing on the bar.
  const grip = wing.grip;
  if (grip) {
    g.save();
    g.translate(grip.x - 0.8, grip.y - 2.0);
    g.beginPath();
    g.ellipse(0, 0, 8.6, 6.4, -0.3, 0, TAU);
    g.fillStyle = linGrad(g, -9, -9, 6, 4, [[0, base], [1, mid]]);
    g.fill();
    g.strokeStyle = 'rgba(26,8,34,0.9)';
    g.lineWidth = 1.35;
    g.stroke();
    g.restore();
  }
  for (const f of wing.gripFeathers ?? []) {
    g.save();
    leafPath(g, f);
    g.fillStyle = linGrad(g, f.base.x, f.base.y, f.tip.x, f.tip.y, [
      [0, mid], [0.6, base], [1, far ? '#5A445A' : '#6E4A74'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(26,8,34,0.75)';
    g.lineWidth = 0.85;
    g.stroke();
    g.restore();
  }
}

// Sticker + sparkles
// ---------------------------------------------------------------------------
function drawSticker(g, pose, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const a = pulse(t, 4.16, 0.42);
  if (a <= 0.01) return;
  const o = pose.origin ?? {x: 0, y: 840};
  const u = clamp01((t - 3.86) / 0.5);
  const x = o.x - 98;
  const y = o.y - 296 - u * 20;
  g.save();
  g.globalAlpha *= a;
  g.translate(x, y);
  g.rotate(-0.07);
  const s = 0.82 + 0.18 * Math.min(1, a * 1.6);
  g.scale(s, s);
  roundRect(g, -34, -14, 68, 28, 14, {
    fill: 'rgba(255,250,253,0.95)',
    stroke: 'rgba(255,62,154,0.65)',
    lw: 1.2,
  });
  heartPath(g, -20, 0, 7.2);
  g.fillStyle = '#FF3E9A';
  g.fill();
  text(g, '+1', -6, 5.4, {size: 14, weight: 800, family: '"Segoe UI", sans-serif', fill: '#2A0A22'});
  g.restore();
}

function drawSparks(g, pose) {
  const o = pose.origin ?? {x: 0, y: 840};
  const ph = pose.meta?.pedalPhase ?? 0;
  for (let i = 0; i < 6; i++) {
    const ang = ph * TAU + i * (TAU / 6);
    const r = 96 + 34 * Math.sin(ph * TAU * 2 + i);
    const x = o.x + Math.cos(ang) * r * 1.35;
    const y = o.y - 168 + Math.sin(ang) * r * 0.72;
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(ph * TAU * 3 + i * 1.7));
    g.save();
    g.globalAlpha *= a;
    g.beginPath();
    sparkPath(g, x, y, 3.4 + (i % 3) * 1.6, 0.22);
    g.fillStyle = i % 2 === 0 ? 'rgba(255,214,238,0.95)' : 'rgba(196,252,255,0.9)';
    g.fill();
    g.restore();
  }
}

/** A cheap wet-floor reflection: mirrored silhouettes, clipped below 840. */
function drawReflection(g, pose) {
  const o = pose.origin ?? {x: 0, y: 840};
  const b = pose.bike;
  const pel = pose.pelican;
  if (!b || !pel) return;
  g.save();
  g.beginPath();
  g.rect(0, o.y, 1500, 1000 - o.y);
  g.clip();
  g.translate(0, o.y * 2);
  g.scale(1, -0.66);
  g.globalAlpha *= 0.13;
  g.fillStyle = 'rgba(255,120,190,0.7)';
  trace(g, pel.body?.smooth ?? [], true);
  g.fill();
  g.fillStyle = 'rgba(255,90,160,0.55)';
  trace(g, pel.headDetail?.smooth ?? [], true);
  g.fill();
  trace(g, pel.beakDetail?.topOutline ?? [], true);
  g.fill();
  g.strokeStyle = 'rgba(255,130,205,0.6)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(b.rearWheel.x, b.rearWheel.y, b.rearWheel.r - 2, 0, TAU);
  g.moveTo(b.frontWheel.x + b.frontWheel.r - 2, b.frontWheel.y);
  g.arc(b.frontWheel.x, b.frontWheel.y, b.frontWheel.r - 2, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(90,240,255,0.5)';
  g.lineWidth = 6;
  g.beginPath();
  for (const t of b.tubes ?? []) {
    g.moveTo(t.a.x, t.a.y);
    g.lineTo(t.b.x, t.b.y);
  }
  g.stroke();
  g.restore();
}

function drawBloom(g, pose) {
  const o = pose.origin ?? {x: 0, y: 840};
  const pel = pose.pelican;
  const cx = pel.hip?.x ?? o.x;
  const cy = pel.head?.y ?? o.y - 300;
  g.save();
  g.globalAlpha *= 0.5;
  g.fillStyle = radGrad(g, cx + 8, cy + 40, 0, 210, [
    [0, 'rgba(255,62,154,0.16)'],
    [0.55, 'rgba(160,60,200,0.07)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(cx - 240, cy - 160, 480, 460);
  g.globalAlpha *= 0.6;
  g.fillStyle = radGrad(g, o.x + 10, o.y - 210, 0, 150, [
    [0, 'rgba(79,232,255,0.12)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(o.x - 170, o.y - 380, 340, 300);
  g.restore();
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------
export function drawRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const b = pose.bike;
  const pel = pose.pelican;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : (pose.origin?.x ?? 0);

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  drawReflection(g, pose);
  drawBloom(g, pose);
  drawContact(g, pose);

  // Slow-motion echoes (only while moving fast enough to read as motion).
  const speedRatio = Number.isFinite(ctx?.speedRatio) ? ctx.speedRatio : 1;
  if (speedRatio > 0.05) {
    drawEcho(g, pose, -26, -1.5, 'rgba(79,232,255,0.45)', 0.16);
    drawEcho(g, pose, -50, -3, 'rgba(255,62,154,0.4)', 0.09);
  }

  drawWing(g, pel.wingFar, true);
  drawCrank(g, b.crankArmFar, b.pedalPlatformFar);
  drawLeg(g, pel.legFar, true);
  drawWheel(g, b.rearWheel);
  drawWheel(g, b.frontWheel);
  drawFrame(g, b);
  drawCrank(g, b.crankArmNear, b.pedalPlatformNear);
  drawLeg(g, pel.legNear, false);
  drawTail(g, pel);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawCrest(g, pel);
  drawHead(g, pel);
  drawBill(g, pel);
  drawWing(g, pel.wingNear, false);

  drawSticker(g, pose, localT);
  drawSparks(g, pose);
  g.restore();
  return localX;
}

export default drawRider;