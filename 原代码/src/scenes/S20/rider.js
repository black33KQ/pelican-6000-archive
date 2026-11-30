// S20 rider: the pelican and bicycle redrawn as the final vector render inside
// a code editor's live preview. Same frozen PelicanPose, different language:
// clean closed SVG-like paths, flat gradients, uniform dark ink and a cool rim.
import {C, withAlpha} from './palette.js';
import {clamp01, lerp, TAU} from './mathx.js';
import {
  arc, bbox, capsule, circle, fillPts, groundShadow, leafPath, line,
  linearGrad, radialGrad, ribbonPath, ribbonSides, roundedLeafPath, strokePts,
} from './draw.js';

const R = Object.freeze({
  bodyHi: '#FCF8F0',
  body: '#F0EADC',
  bodyMid: '#D9D4C6',
  bodyShade: '#A9B5BE',
  bodyDeep: '#7D8B96',
  rim: '#C8E8F4',
  rimHi: '#EEFBFF',
  bill: '#EDAE5A',
  billHi: '#FFD494',
  billDeep: '#C07C2E',
  billHook: '#7A4A20',
  pouch: '#EE9B7D',
  pouchHi: '#FFC0A5',
  pouchDeep: '#C46552',
  leg: '#D59A61',
  legHi: '#F0BF8B',
  legFar: '#A5764D',
  legFarHi: '#C29465',
  claw: '#493A31',
  ink: '#0A0F15',
  inkSoft: '#26343F',
  tire: '#151B22',
  tireHi: '#3E4E5C',
  rimMetal: '#B7CFDD',
  rimHi: '#E9F6FC',
  spoke: '#708B9C',
  frame: '#5C8F89',
  frameHi: '#AAD8D0',
  frameDark: '#274542',
  gold: '#D1AB58',
  goldHi: '#F0D28C',
  goldDeep: '#87672A',
  saddle: '#384753',
  saddleHi: '#6E8494',
  grip: '#1F2A33',
  gripHi: '#536675',
  eye: '#0B0F14',
  iris: '#E9B65C',
  glint: '#FFFFFF',
});

const INK = R.ink;

function smoothStroke(g, pts, {stroke, lw, alpha = 1, closed = false} = {}) {
  if (!pts || pts.length < 2) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(0.05, lw);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  if (closed) {
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    g.lineTo(last.x, last.y);
  }
  g.stroke();
  g.restore();
}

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
  g.lineWidth = Math.max(0.05, w + 2.1);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = Math.max(0.05, w);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  const off = Math.max(0.8, w * 0.26);
  g.strokeStyle = hi;
  g.globalAlpha *= 0.75;
  g.lineWidth = Math.max(0.6, w * 0.22);
  g.beginPath();
  g.moveTo(a.x + nx * off, a.y + ny * off);
  g.lineTo(b.x + nx * off, b.y + ny * off);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Wheels
// ---------------------------------------------------------------------------
function drawWheel(g, wheel) {
  const rr = Math.max(4, wheel.r);
  const tyreR = rr - 3.7;
  const c = {x: wheel.x, y: wheel.y};
  g.save();

  // A faint cool halo from the preview light.
  arc(g, c, rr + 1.2, 0, TAU, {stroke: withAlpha(R.rim, 0.16), lw: 1.4});

  // Tyre.
  arc(g, c, tyreR, 0, TAU, {stroke: R.tire, lw: 7.4});
  arc(g, c, rr - 0.5, 0, TAU, {stroke: withAlpha(R.tireHi, 0.5), lw: 0.9});
  g.strokeStyle = withAlpha('#000000', 0.45);
  g.lineWidth = 0.9;
  g.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = wheel.angle + (i / 28) * TAU;
    const r0 = tyreR + 1.4;
    const r1 = tyreR + 3.1;
    g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0);
    g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1);
  }
  g.stroke();

  // Rim, twin wall and a thin specular.
  arc(g, c, 52.5, 0, TAU, {stroke: R.rimMetal, lw: 2.6});
  arc(g, c, 54.0, 0, TAU, {stroke: withAlpha(R.rimHi, 0.7), lw: 0.85});
  arc(g, c, 49.4, 0, TAU, {stroke: withAlpha(R.rimMetal, 0.55), lw: 1.1});

  // Spokes.
  const spokes = 14;
  g.strokeStyle = withAlpha(R.spoke, 0.9);
  g.lineWidth = 0.85;
  g.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = wheel.angle + (i / spokes) * TAU;
    g.moveTo(c.x + Math.cos(a) * 5.6, c.y + Math.sin(a) * 5.6);
    g.lineTo(c.x + Math.cos(a) * 51, c.y + Math.sin(a) * 51);
  }
  g.stroke();
  g.strokeStyle = withAlpha(R.rimHi, 0.55);
  g.lineWidth = 0.55;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = wheel.angle + (i / 4) * TAU + 0.2;
    g.moveTo(c.x + Math.cos(a) * 8, c.y + Math.sin(a) * 8);
    g.lineTo(c.x + Math.cos(a) * 50, c.y + Math.sin(a) * 50);
  }
  g.stroke();

  // Hub.
  circle(g, c, 5.6, {fill: R.gold, stroke: R.ink, lw: 1.1});
  circle(g, c, 2.3, {fill: R.goldDeep});
  circle(g, {x: c.x - 1.2, y: c.y - 1.2}, 1.0, {fill: withAlpha('#FFF4CF', 0.75)});

  // Valve stem.
  const va = wheel.angle + 0.95;
  line(g, {x: c.x + Math.cos(va) * 47, y: c.y + Math.sin(va) * 47}, {x: c.x + Math.cos(va) * 42, y: c.y + Math.sin(va) * 42}, {
    stroke: R.inkSoft,
    lw: 1.8,
  });
  g.restore();
}

// ---------------------------------------------------------------------------
// Bike
// ---------------------------------------------------------------------------
function drawDrivetrain(g, b) {
  const ring = b.chainring;
  const cog = b.cog;
  if (!ring || !cog) return;
  // Chain run.
  const top = b.chain?.top ?? [];
  const bottom = b.chain?.bottom ?? [];
  if (top.length === 2 && bottom.length === 2) {
    for (const pair of [top, bottom]) {
      line(g, pair[0], pair[1], {stroke: withAlpha(R.ink, 0.85), lw: 2.3});
      line(g, pair[0], pair[1], {stroke: withAlpha(R.gold, 0.8), lw: 1.15, dash: [1.6, 2.4]});
    }
  }
  arc(g, {x: ring.x, y: ring.y}, ring.r + 1.5, -0.38, 0.38, {stroke: R.inkSoft, lw: 2.0});
  arc(g, {x: cog.x, y: cog.y}, cog.r + 1.4, Math.PI - 0.5, Math.PI + 0.5, {stroke: R.inkSoft, lw: 2.0});

  // Chainring.
  circle(g, {x: ring.x, y: ring.y}, ring.r, {
    fill: linearGrad(g, {x: ring.x - ring.r, y: ring.y - ring.r}, {x: ring.x + ring.r, y: ring.y + ring.r}, [
      [0, '#DCE9F0'],
      [0.55, '#AFC6D3'],
      [1, '#7F98A7'],
    ]),
    stroke: R.ink,
    lw: 1.35,
  });
  g.save();
  g.strokeStyle = withAlpha(R.ink, 0.9);
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = ring.angle + (i / 22) * TAU;
    g.moveTo(ring.x + Math.cos(a) * (ring.r - 0.2), ring.y + Math.sin(a) * (ring.r - 0.2));
    g.lineTo(ring.x + Math.cos(a) * (ring.r + 1.5), ring.y + Math.sin(a) * (ring.r + 1.5));
  }
  g.stroke();
  g.strokeStyle = withAlpha(R.inkSoft, 0.55);
  g.lineWidth = 1.8;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = ring.angle + (i / 5) * TAU + 0.3;
    g.moveTo(ring.x + Math.cos(a) * 3.2, ring.y + Math.sin(a) * 3.2);
    g.lineTo(ring.x + Math.cos(a) * (ring.r - 2.8), ring.y + Math.sin(a) * (ring.r - 2.8));
  }
  g.stroke();
  g.restore();
  circle(g, {x: ring.x, y: ring.y}, 2.6, {fill: R.goldDeep});

  // Cog.
  circle(g, {x: cog.x, y: cog.y}, cog.r, {fill: withAlpha(R.rimMetal, 0.8), stroke: R.inkSoft, lw: 1.0});
  g.save();
  g.strokeStyle = withAlpha(R.ink, 0.8);
  g.lineWidth = 0.9;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = cog.angle + (i / 9) * TAU;
    g.moveTo(cog.x + Math.cos(a) * (cog.r - 0.2), cog.y + Math.sin(a) * (cog.r - 0.2));
    g.lineTo(cog.x + Math.cos(a) * (cog.r + 1.2), cog.y + Math.sin(a) * (cog.r + 1.2));
  }
  g.stroke();
  g.restore();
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
  g.fillStyle = R.ink;
  g.strokeStyle = withAlpha('#000000', 0.4);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-14, -3.2);
  g.lineTo(14, -3.2);
  g.lineTo(15, 3.2);
  g.lineTo(-15, 3.2);
  g.closePath();
  g.fill();
  g.fillStyle = withAlpha(R.gold, 0.9);
  g.fillRect(-13, -3.0, 26, 1.5);
  g.fillStyle = withAlpha('#93A6B4', 0.55);
  g.fillRect(-13, 2.0, 26, 1.0);
  for (const x of [-10, 0, 10]) {
    circle(g, {x, y: 0}, 0.9, {fill: withAlpha(R.goldHi, 0.9)});
  }
  g.restore();
  circle(g, {x: cx, y: cy}, 1.8, {fill: R.goldDeep});
}

function drawCrank(g, arm, platform) {
  if (!arm) return;
  const a = arm.a;
  const b = arm.b;
  capsule(g, a, b, 5.6, {fill: R.inkSoft});
  capsule(g, a, b, 3.6, {fill: R.gold});
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  line(g, {x: a.x - (dy / len) * 1.1, y: a.y + (dx / len) * 1.1}, {x: b.x - (dy / len) * 1.1, y: b.y + (dx / len) * 1.1}, {
    stroke: withAlpha(R.goldHi, 0.7),
    lw: 0.9,
  });
  circle(g, a, 4.4, {fill: R.inkSoft, stroke: R.ink, lw: 0.9});
  drawPedal(g, platform);
}

function drawFrame(g, b) {
  // Tubes.
  for (const t of b.tubes ?? []) {
    tube(g, t.a, t.b, Math.max(2.4, t.w * 0.92), {fill: R.frame, hi: R.frameHi, dark: R.ink});
  }
  // Lugs and caps.
  for (const p of [b.bottomBracket, b.seatCluster, b.headTubeTop, b.headTubeBottom, b.stemClamp]) {
    if (!p) continue;
    circle(g, p, 3.8, {fill: R.gold, stroke: R.ink, lw: 1.0});
    circle(g, p, 1.4, {fill: withAlpha(R.goldHi, 0.9)});
  }
  if (b.bottomBracket) circle(g, b.bottomBracket, 1.9, {fill: R.frameDark});

  // Fork with a soft inner highlight.
  if (b.forkPath) {
    const fork = b.forkPath;
    smoothStroke(g, fork, {stroke: R.ink, lw: 7.0});
    smoothStroke(g, fork, {stroke: R.frame, lw: 4.4});
    smoothStroke(g, fork, {stroke: withAlpha(R.frameHi, 0.75), lw: 1.0});
    circle(g, fork[0], 3.4, {fill: R.gold, stroke: R.ink, lw: 0.9});
  }

  drawDrivetrain(g, b);

  // Saddle.
  if (b.seatPath) {
    const top = b.seatPath;
    const rear = top[0];
    const nose = top[top.length - 1];
    const pts = [
      ...top,
      {x: nose.x - 0.6, y: nose.y + 5.2},
      {x: rear.x + 11, y: rear.y + 8.0},
      {x: rear.x + 1.2, y: rear.y + 5.2},
    ];
    fillPts(g, pts, {
      fill: linearGrad(g, {x: rear.x, y: rear.y - 6}, {x: rear.x, y: rear.y + 10}, [
        [0, R.saddleHi],
        [0.45, R.saddle],
        [1, '#1E2A34'],
      ]),
      stroke: R.ink,
      lw: 1.5,
    });
    line(g, {x: rear.x + 4, y: rear.y + 4.2}, {x: nose.x - 4, y: nose.y + 3.2}, {
      stroke: withAlpha('#A9BCCA', 0.45),
      lw: 0.8,
      dash: [1.6, 2.4],
    });
    for (const x of [rear.x + 7, rear.x + 15]) circle(g, {x, y: rear.y + 6.4}, 1.0, {fill: withAlpha(R.gold, 0.75)});
  }

  // Bar: stem, curve, near/far grips.
  if (b.barPath) {
    smoothStroke(g, b.barPath, {stroke: R.ink, lw: 7.6});
    smoothStroke(g, b.barPath, {stroke: R.rimMetal, lw: 4.3});
    smoothStroke(g, b.barPath, {stroke: withAlpha(R.rimHi, 0.8), lw: 1.0});
  }
  if (b.gripFar) {
    capsule(g, {x: b.gripFar.x - 5.5, y: b.gripFar.y + 1.4}, {x: b.gripFar.x + 6, y: b.gripFar.y - 0.5}, 6.0, {fill: R.grip});
  }
  if (b.handlebarGrip) {
    const p = b.handlebarGrip;
    capsule(g, {x: p.x - 6, y: p.y + 1.2}, {x: p.x + 7, y: p.y - 0.8}, 6.6, {fill: R.grip, stroke: R.ink, lw: 0.8});
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      line(g, {x: lerp(p.x - 5, p.x + 6, t), y: lerp(p.y + 0.8, p.y - 0.6, t)}, {
        x: lerp(p.x - 5, p.x + 6, t) + 1.6,
        y: lerp(p.y + 0.8, p.y - 0.6, t) - 2.4,
      }, {stroke: withAlpha(R.gripHi, 0.5), lw: 0.8});
    }
  }
}

// ---------------------------------------------------------------------------
// Legs
// ---------------------------------------------------------------------------
function drawFoot(g, leg, far) {
  const f = leg.foot;
  if (!f) return;
  const base = far ? R.legFar : R.leg;
  const hi = far ? R.legFarHi : R.legHi;
  fillPts(g, f.outline, {
    fill: linearGrad(g, {x: f.heel.x, y: f.heel.y - 6}, {x: f.heel.x, y: f.toeA.y + 2}, [
      [0, hi],
      [0.55, base],
      [1, far ? '#8C6443' : '#B57843'],
    ]),
    stroke: R.ink,
    lw: 1.45,
  });
  // Web membranes.
  const from = {x: leg.ankle.x - 3.2, y: leg.ankle.y + 5.2};
  for (const toe of [f.toeC, f.toeB, f.toeA]) {
    g.save();
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.quadraticCurveTo((from.x + toe.x) / 2, (from.y + toe.y) / 2 + 2.2, toe.x, toe.y);
    g.strokeStyle = withAlpha(R.ink, 0.4);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }
  line(g, f.soleRear, f.soleFront, {stroke: withAlpha(R.ink, 0.7), lw: 1.4});
  for (const toe of [f.toeA, f.toeB, f.toeC]) {
    line(g, {x: leg.ankle.x - 1, y: leg.ankle.y + 3}, toe, {stroke: withAlpha(R.ink, 0.32), lw: 0.8});
  }
  // Claws.
  for (const [claw, toe] of [[f.clawA, f.toeA], [f.clawB, f.toeB], [f.clawC, f.toeC]]) {
    g.save();
    g.beginPath();
    g.moveTo(toe.x, toe.y - 0.9);
    g.quadraticCurveTo(claw.x, claw.y - 1.2, claw.x + 0.5, claw.y + 0.8);
    g.quadraticCurveTo(claw.x - 1.0, claw.y + 0.2, toe.x, toe.y + 1.0);
    g.closePath();
    g.fillStyle = R.claw;
    g.fill();
    g.restore();
  }
  // Small specular on the foot.
  smoothStroke(g, [f.heel, f.ankleBase, f.toeC], {stroke: withAlpha('#FFFFFF', 0.35), lw: 0.9});
}

function drawLeg(g, leg, far) {
  if (!leg) return;
  const hip = leg.hip;
  const knee = leg.knee;
  const ankle = leg.ankle;
  const base = far ? '#C4B8A6' : '#EDE5D7';
  const shade = far ? '#8F8576' : '#AEB8BC';

  // Thigh: a tapered feathered trouser.
  const pts = [];
  const widths = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push({x: lerp(hip.x, knee.x, t), y: lerp(hip.y, knee.y, t)});
    widths.push(lerp(18.5, 8.4, Math.pow(t, 0.72)));
  }
  g.save();
  ribbonPath(g, pts, widths);
  g.fillStyle = linearGrad(g, hip, knee, [
    [0, far ? '#D3C8B6' : '#F4EEE2'],
    [0.55, base],
    [1, shade],
  ]);
  g.fill();
  g.strokeStyle = withAlpha(R.ink, far ? 0.82 : 1);
  g.lineWidth = far ? 1.5 : 1.9;
  g.stroke();
  g.restore();
  // The thigh emerges from the body: a short occluding shadow makes the joint
  // read without drawing a second, competing outline.
  smoothStroke(g, [hip, {x: lerp(hip.x, knee.x, 0.5), y: lerp(hip.y, knee.y, 0.5) + 2}], {
    stroke: withAlpha(R.ink, far ? 0.12 : 0.18),
    lw: 6.0,
  });
  const dxT = knee.x - hip.x;
  const dyT = knee.y - hip.y;
  const lenT = Math.hypot(dxT, dyT) || 1;
  const nx = -dyT / lenT;
  const ny = dxT / lenT;
  line(g, {x: hip.x + nx * 8, y: hip.y + ny * 8}, {
    x: knee.x + nx * 4,
    y: knee.y + ny * 4,
  }, {stroke: withAlpha(shade, 0.55), lw: 1.2});
  line(g, {x: hip.x - nx * 5, y: hip.y - ny * 5}, {
    x: knee.x - nx * 4,
    y: knee.y - ny * 4,
  }, {stroke: withAlpha('#FFFFFF', far ? 0.12 : 0.26), lw: 1.0});

  // Shin.
  const shinPts = [];
  const shinW = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    shinPts.push({x: lerp(knee.x, ankle.x, t), y: lerp(knee.y, ankle.y, t)});
    shinW.push(lerp(6.6, 4.7, t));
  }
  g.save();
  ribbonPath(g, shinPts, shinW);
  g.fillStyle = linearGrad(g, knee, ankle, [
    [0, far ? R.legFarHi : R.legHi],
    [0.5, far ? R.legFar : R.leg],
    [1, far ? '#8A5F3C' : '#AF7240'],
  ]);
  g.fill();
  g.strokeStyle = R.ink;
  g.lineWidth = far ? 1.2 : 1.45;
  g.stroke();
  g.restore();

  // Scale ticks.
  for (let i = 0; i < 3; i++) {
    const t = 0.22 + i * 0.21;
    const p = {x: lerp(knee.x, ankle.x, t), y: lerp(knee.y, ankle.y, t)};
    line(g, {x: p.x - 2.4, y: p.y - 1.2}, {x: p.x + 2.4, y: p.y + 1.2}, {
      stroke: withAlpha(R.ink, 0.25),
      lw: 0.7,
    });
  }

  // Knee and ankle knobs: two visible bends, so the leg never reads as one stick.
  circle(g, knee, 4.0, {
    fill: far ? R.legFar : R.leg,
    stroke: R.ink,
    lw: 1.15,
  });
  circle(g, {x: knee.x - 0.9, y: knee.y - 1.0}, 1.3, {fill: withAlpha(far ? R.legFarHi : '#F4C796', 0.8)});
  circle(g, ankle, 3.2, {fill: far ? R.legFar : R.leg, stroke: R.ink, lw: 1.0});
  drawFoot(g, leg, far);
}

// ---------------------------------------------------------------------------
// Pelican
// ---------------------------------------------------------------------------
function drawTail(g, pel) {
  const tail = pel.tail;
  if (!tail) return;
  // Covert mound.
  g.save();
  g.beginPath();
  g.ellipse(tail.root.x + 4, tail.root.y - 1.5, 15, 9, -0.18, 0, TAU);
  g.fillStyle = linearGrad(g, {x: tail.root.x, y: tail.root.y - 10}, {x: tail.root.x, y: tail.root.y + 6}, [
    [0, R.body],
    [1, R.bodyMid],
  ]);
  g.fill();
  g.strokeStyle = withAlpha(R.ink, 0.7);
  g.lineWidth = 1.1;
  g.stroke();
  g.restore();
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    const dark = i >= tail.feathers.length - 2;
    const alt = i % 2 === 1;
    g.save();
    roundedLeafPath(g, f);
    g.fillStyle = linearGrad(g, f.base, f.tip, dark
      ? [[0, R.body], [0.52, '#C7C3B8'], [0.8, '#6D7780'], [1, '#242F39']]
      : alt
        ? [[0, R.bodyMid], [0.55, '#D6D0C2'], [1, '#B9BCB9']]
        : [[0, R.bodyHi], [0.55, R.body], [1, R.bodyMid]]);
    g.fill();
    g.strokeStyle = withAlpha(R.ink, dark ? 1 : 0.7);
    g.lineWidth = dark ? 1.35 : 1.0;
    g.stroke();
    smoothStroke(g, [f.base, f.ctrl, f.tip], {stroke: withAlpha(R.ink, 0.14), lw: 0.7});
    g.restore();
  }
}

function drawBody(g, pel) {
  const body = pel.body;
  fillPts(g, body.smooth, {
    fill: linearGrad(g, {x: body.smooth[0].x, y: body.smooth[0].y - 40}, {x: body.smooth[0].x + 60, y: body.smooth[0].y + 80}, [
      [0, R.bodyHi],
      [0.35, R.body],
      [0.78, R.bodyMid],
      [1, '#C2C7C6'],
    ]),
    closed: true,
  });
  const bb = bbox(body.smooth);
  g.save();
  g.beginPath();
  g.moveTo(body.smooth[0].x, body.smooth[0].y);
  for (let i = 1; i < body.smooth.length; i++) g.lineTo(body.smooth[i].x, body.smooth[i].y);
  g.closePath();
  g.clip();
  g.fillStyle = radialGrad(g, {x: bb.maxX - 10, y: bb.maxY + 10}, bb.h * 0.95, [
    [0, withAlpha(R.bodyShade, 0.5)],
    [1, withAlpha(R.bodyShade, 0)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);
  g.fillStyle = radialGrad(g, {x: bb.cx + 4, y: bb.maxY + 12}, bb.h * 0.55, [
    [0, withAlpha('#FFE7C0', 0.26)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 20);
  g.fillStyle = linearGrad(g, {x: bb.minX, y: bb.minY + bb.h * 0.55}, {x: bb.minX, y: bb.maxY + 6}, [
    [0, 'rgba(0,0,0,0)'],
    [1, withAlpha(R.bodyShade, 0.24)],
  ]);
  g.fillRect(bb.minX - 10, bb.minY - 10, bb.w + 20, bb.h + 24);

  // Three quiet feather folds, no texture.
  for (let r = 0; r < 3; r++) {
    const items = body.featherRows[r]?.items ?? [];
    const pts = items.map((it) => it.base);
    smoothStroke(g, pts, {stroke: withAlpha(R.bodyShade, 0.34), lw: 1.05});
    const light = items.map((it) => ({x: it.base.x, y: it.base.y + 2.2}));
    smoothStroke(g, light, {stroke: withAlpha('#FFFFFF', 0.22), lw: 0.8});
  }
  // Scapular leaves: three soft shapes at the shoulder.
  for (const s of (body.scapulars ?? []).slice(0, 3)) {
    g.save();
    leafPath(g, s);
    g.fillStyle = withAlpha(R.bodyMid, 0.44);
    g.fill();
    g.strokeStyle = withAlpha(R.bodyShade, 0.28);
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }
  g.restore();

  // Cool rim on the back, plus the final ink silhouette.
  smoothStroke(g, body.backLine, {stroke: withAlpha(R.rim, 0.55), lw: 4.0});
  smoothStroke(g, body.backLine, {stroke: withAlpha(R.rimHi, 0.55), lw: 1.2});
  smoothStroke(g, body.smooth, {stroke: R.ink, lw: 2.0, closed: true});
}

function drawNeck(g, pel) {
  const n = pel.neckDetail;
  if (!n) return;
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
  g.fillStyle = linearGrad(g, {x: bottom.x - 12, y: bottom.y}, {x: top.x + 6, y: top.y}, [
    [0, R.bodyMid],
    [0.35, R.body],
    [0.8, R.bodyHi],
    [1, R.bodyHi],
  ]);
  g.fill();
  g.restore();

  // Side contours only: no collar at the body or the head.
  smoothStroke(g, left, {stroke: R.ink, lw: 1.7});
  smoothStroke(g, right, {stroke: R.ink, lw: 1.7});
  smoothStroke(g, left, {stroke: withAlpha(R.rim, 0.45), lw: 1.0});

  // Neck coverts.
  for (const c of n.coverts ?? []) {
    g.save();
    leafPath(g, c);
    g.fillStyle = linearGrad(g, c.base, c.tip, [
      [0, R.bodyHi],
      [1, R.bodyMid],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(R.bodyShade, 0.55);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }
}

function drawCrest(g, pel) {
  for (const p of pel.crest?.plumes ?? []) {
    g.save();
    leafPath(g, p);
    g.fillStyle = linearGrad(g, p.base, p.tip, [
      [0, R.bodyMid],
      [0.6, R.body],
      [1, R.bodyHi],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(R.ink, 0.8);
    g.lineWidth = 1.0;
    g.stroke();
    g.restore();
  }
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd) return;
  const bb = bbox(hd.smooth);
  fillPts(g, hd.smooth, {
    fill: linearGrad(g, {x: bb.minX, y: bb.minY}, {x: bb.maxX, y: bb.maxY}, [
      [0, R.bodyHi],
      [0.55, R.body],
      [1, R.bodyMid],
    ]),
    closed: true,
  });
  g.save();
  g.beginPath();
  g.moveTo(hd.smooth[0].x, hd.smooth[0].y);
  for (let i = 1; i < hd.smooth.length; i++) g.lineTo(hd.smooth[i].x, hd.smooth[i].y);
  g.closePath();
  g.clip();
  g.fillStyle = radialGrad(g, {x: bb.cx + 4, y: bb.maxY + 2}, bb.h * 0.8, [
    [0, withAlpha(R.bodyShade, 0.45)],
    [1, withAlpha(R.bodyShade, 0)],
  ]);
  g.fillRect(bb.minX - 6, bb.minY - 6, bb.w + 12, bb.h + 12);
  g.fillStyle = radialGrad(g, {x: bb.minX + bb.w * 0.2, y: bb.minY + 2}, bb.w * 0.6, [
    [0, withAlpha('#FFFFFF', 0.35)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(bb.minX - 6, bb.minY - 6, bb.w + 12, bb.h + 12);
  g.restore();

  smoothStroke(g, hd.smooth, {stroke: R.ink, lw: 1.8, closed: true});
  // Brow + cheek.
  const eye = hd.eye;
  g.save();
  g.strokeStyle = withAlpha(R.bodyShade, 0.55);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(eye.x - 8.5, eye.y - 7);
  g.quadraticCurveTo(eye.x + 2, eye.y - 11, eye.x + 9, eye.y - 4);
  g.stroke();
  g.beginPath();
  g.moveTo(eye.x - 4, eye.y + 7);
  g.quadraticCurveTo(eye.x + 2, eye.y + 10, eye.x + 8, eye.y + 5);
  g.strokeStyle = withAlpha(R.bodyShade, 0.35);
  g.stroke();
  g.restore();

  // Eye.
  circle(g, eye, eye.r + 1.2, {fill: R.bodyHi, stroke: withAlpha(R.ink, 0.8), lw: 1.0});
  circle(g, eye, eye.r * 0.82, {fill: R.iris});
  circle(g, {x: eye.x + 0.4, y: eye.y + 0.3}, eye.r * 0.46, {fill: R.eye});
  circle(g, {x: eye.x - 1.0, y: eye.y - 1.3}, eye.r * 0.2, {fill: withAlpha(R.glint, 0.95)});
  circle(g, {x: eye.x + 1.4, y: eye.y + 1.2}, eye.r * 0.11, {fill: withAlpha(C.mint, 0.55)});
}

function drawBill(g, pel) {
  const d = pel.beakDetail;
  if (!d) return;
  const bbP = bbox(d.pouch.outline);
  // Pouch.
  fillPts(g, d.pouch.outline, {
    fill: linearGrad(g, {x: bbP.minX, y: bbP.minY}, {x: bbP.minX + bbP.w * 0.2, y: bbP.maxY}, [
      [0, R.pouchHi],
      [0.38, R.pouch],
      [0.8, R.pouchDeep],
      [1, '#A85443'],
    ]),
    closed: true,
  });
  // Pouch crease + upper rim.
  const inner = d.pouch.inner ?? [];
  if (inner.length > 6) {
    smoothStroke(g, inner.slice(1, 6), {stroke: withAlpha(R.pouchDeep, 0.4), lw: 1.0});
    smoothStroke(g, inner.slice(5, 9), {stroke: withAlpha(R.pouchDeep, 0.28), lw: 0.8});
  }
  smoothStroke(g, d.gape, {stroke: withAlpha('#FFDCC8', 0.6), lw: 1.1});
  smoothStroke(g, d.pouch.outline, {stroke: R.ink, lw: 1.45, closed: true});

  // Upper mandible.
  const bb = bbox(d.topOutline);
  fillPts(g, d.topOutline, {
    fill: linearGrad(g, {x: bb.minX, y: bb.minY}, {x: bb.minX, y: bb.maxY}, [
      [0, R.billHi],
      [0.35, R.bill],
      [1, R.billDeep],
    ]),
    closed: true,
  });
  smoothStroke(g, d.ridge, {stroke: withAlpha(R.billHi, 0.95), lw: 1.4});
  smoothStroke(g, d.gape, {stroke: R.ink, lw: 1.35});
  smoothStroke(g, [...d.ridge.slice(0, -1), d.hookTip], {stroke: R.ink, lw: 1.5});

  // Nostril.
  if (d.ridge.length > 4) {
    const n0 = d.ridge[2];
    line(g, {x: n0.x + 1.2, y: n0.y + 1.6}, {x: n0.x + 4.6, y: n0.y + 2.2}, {
      stroke: withAlpha(R.billHook, 0.65),
      lw: 1.0,
    });
  }
  // Hook.
  g.save();
  const tip = d.tip;
  const hook = d.hookTip;
  g.beginPath();
  g.moveTo(tip.x - 2.4, tip.y - 2.2);
  g.quadraticCurveTo(tip.x + 2.0, tip.y + 0.9, hook.x, hook.y);
  g.quadraticCurveTo(tip.x - 1.2, tip.y + 2.2, tip.x - 3.0, tip.y + 0.4);
  g.closePath();
  g.fillStyle = R.billHook;
  g.fill();
  g.restore();
}

function drawWing(g, wing, far) {
  if (!wing) return;
  const base = far ? '#CBBFAC' : '#F2EBDD';
  const mid = far ? '#A99E8B' : '#DCD4C4';
  const shade = far ? '#736A5D' : '#A6B1B8';

  // Primaries behind the wing mass.
  for (let i = wing.primaries.length - 1; i >= 0; i--) {
    const p = wing.primaries[i];
    g.save();
    leafPath(g, p);
    g.fillStyle = linearGrad(g, p.base, p.tip, far
      ? [[0, '#B4A996'], [0.6, '#8E8374'], [1, '#4A4E4F']]
      : [[0, R.body], [0.48, R.bodyMid], [0.72, '#A8B1B6'], [1, '#3A4752']]);
    g.fill();
    g.strokeStyle = withAlpha(R.ink, far ? 0.55 : 0.75);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // Shadow the wing casts on the body before it is painted over it.
  if (!far && wing.trailing) {
    smoothStroke(g, wing.trailing, {stroke: withAlpha(R.ink, 0.1), lw: 6.5});
    smoothStroke(g, wing.trailing, {stroke: withAlpha(R.ink, 0.16), lw: 2.6});
  }

  // Wing mass.
  fillPts(g, wing.outline, {
    fill: linearGrad(g, {x: wing.shoulder.x, y: wing.shoulder.y - 20}, {x: wing.wrist.x, y: wing.wrist.y + 10}, [
      [0, base],
      [0.42, mid],
      [0.8, far ? '#9F9585' : '#C2C8C7'],
      [1, shade],
    ]),
    closed: true,
  });

  // Two clean feather folds across the wing.
  const lead = wing.leading ?? [];
  const trail = wing.trailing ?? [];
  if (lead.length > 3 && trail.length > 3) {
    for (let i = 1; i <= 2; i++) {
      const a = lead[Math.min(lead.length - 1, Math.round((lead.length - 1) * (i / 3)))];
      const b = trail[Math.min(trail.length - 1, Math.round((trail.length - 1) * (i / 3)))];
      const pts = [a, {x: (a.x + b.x) / 2 - 3, y: (a.y + b.y) / 2 + 3}, b];
      smoothStroke(g, pts, {stroke: withAlpha(shade, 0.42), lw: 1.0});
    }
  }
  // Three primary tips drawn over the mass: the wing reads as a wing, not a fin.
  if (!far) {
    for (let i = 0; i < 3; i++) {
      const p = wing.primaries[i];
      if (!p) continue;
      const dx = p.tip.x - p.base.x;
      const dy = p.tip.y - p.base.y;
      const len = Math.hypot(dx, dy) || 1;
      const tip = {x: p.tip.x + (dx / len) * 4.2, y: p.tip.y + (dy / len) * 4.2};
      g.save();
      leafPath(g, {base: p.base, ctrl: p.ctrl, tip, width: p.width * 0.92});
      g.fillStyle = linearGrad(g, p.base, tip, [
        [0, R.body],
        [0.45, '#B8BEC0'],
        [0.78, '#4C5964'],
        [1, '#202A34'],
      ]);
      g.fill();
      g.strokeStyle = withAlpha(R.ink, 0.8);
      g.lineWidth = 0.85;
      g.stroke();
      g.restore();
    }
  }
  // Leading edge highlight and ink.
  smoothStroke(g, wing.outline, {stroke: R.ink, lw: far ? 1.5 : 2.0, closed: true});
  if (lead.length > 2) {
    smoothStroke(g, lead, {stroke: withAlpha(R.rimHi, far ? 0.15 : 0.6), lw: 1.2});
  }

  // Hand closing on the bar.
  const grip = wing.grip;
  g.save();
  g.beginPath();
  g.ellipse(grip.x - 0.8, grip.y - 2.0, 8.2, 6.2, -0.3, 0, TAU);
  g.fillStyle = linearGrad(g, {x: grip.x - 9, y: grip.y - 9}, {x: grip.x + 6, y: grip.y + 4}, [
    [0, base],
    [1, mid],
  ]);
  g.fill();
  g.strokeStyle = R.ink;
  g.lineWidth = far ? 1.2 : 1.35;
  g.stroke();
  g.restore();
  for (const f of wing.gripFeathers ?? []) {
    g.save();
    leafPath(g, f);
    g.fillStyle = linearGrad(g, f.base, f.tip, [
      [0, mid],
      [0.6, base],
      [1, far ? '#6D6A60' : '#7E8890'],
    ]);
    g.fill();
    g.strokeStyle = withAlpha(R.ink, 0.8);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------
export function drawVectorRider(g, pose) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const b = pose.bike;
  const pel = pose.pelican;
  const ground = pose.origin?.y ?? (b.rearWheel ? b.rearWheel.y + b.rearWheel.r : 840);
  const originX = pose.origin?.x ?? 0;

  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Contact shadow (under everything, on the preview baseline).
  groundShadow(g, {x: b.rearWheel.x, y: ground + 2}, 48, 8, 'rgba(0,0,0,0.55)', 0.42);
  groundShadow(g, {x: b.frontWheel.x, y: ground + 2}, 48, 8, 'rgba(0,0,0,0.55)', 0.42);
  groundShadow(g, {x: originX - 6, y: ground + 4}, 126, 13, 'rgba(0,0,0,0.4)', 0.28);

  // Far side first.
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

  g.restore();
}

export default drawVectorRider;
export {R};
