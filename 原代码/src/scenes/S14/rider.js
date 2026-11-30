// S14 · the Nosferatu pelican and the gothic iron bicycle (v2 readability pass).
//
// The rig pose is the only geometry source. The character is built as a readable
// pelican first (pale hooked bill, sagging pouch, folded wing on the bar, webbed
// feet on the pedals) and only then dressed as a 1922 vampire (pointed ears, high
// collar, bat cloak, rose-window wheels, hard cold rim).
//
// The wall shadow is the second narrator: the same pose graph, stretched 1.2x,
// rotated 26 degrees and based on the stair, ending in a three-clawed wing hand
// that touches the dedication tablet on the 4.0 s downbeat. Every non-rig extra is
// multiplied by seamEnvelope(localX), exactly 0 in the two 120-unit seam zones.
import {C, PLAQUE} from './palette.js';
import {
  TAU, clamp01, climbPulse, finite, seamEnvelope, wobble,
} from './motion.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function fillPoly(g, pts, close = true) {
  if (!pts || pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.fill();
}

function strokePoly(g, pts, close = false) {
  if (!pts || pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.stroke();
}

function line(g, x1, y1, x2, y2) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function normalAt(pts, i) {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {x: -dy / len, y: dx / len};
}

function ribbon(g, pts, widths, fill) {
  if (!pts || pts.length < 2) return;
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const n = normalAt(pts, i);
    const w = (widths?.[i] ?? widths?.[widths.length - 1] ?? 8) * 0.5;
    left.push({x: pts[i].x + n.x * w, y: pts[i].y + n.y * w});
    right.push({x: pts[i].x - n.x * w, y: pts[i].y - n.y * w});
  }
  g.beginPath();
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  return {left, right};
}

function taperedFeather(g, item, fill, edge, alpha = 1) {
  if (!item?.base || !item?.tip) return;
  const base = item.base;
  const ctrl = item.ctrl ?? base;
  const tip = item.tip;
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w = Math.max(0.8, item.width ?? 4) * 0.5;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(base.x + nx * w, base.y + ny * w);
  g.quadraticCurveTo(ctrl.x + nx * w * 0.9, ctrl.y + ny * w * 0.9, tip.x, tip.y);
  g.quadraticCurveTo(ctrl.x - nx * w * 0.9, ctrl.y - ny * w * 0.9, base.x - nx * w, base.y - ny * w);
  g.closePath();
  g.fill();
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 0.9;
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// tail / cape / collar / ears
// ---------------------------------------------------------------------------
function drawTail(g, pose) {
  const tail = pose.pelican?.tail;
  if (!tail?.feathers) return;
  g.save();
  for (let i = 0; i < tail.feathers.length; i++) {
    taperedFeather(g, tail.feathers[i], i === 0 ? '#0A1116' : C.ink, null, 0.95);
  }
  g.strokeStyle = 'rgba(150,178,184,0.26)';
  g.lineWidth = 1.1;
  const a = tail.feathers[0];
  if (a) {
    g.beginPath();
    g.moveTo(a.base.x, a.base.y);
    g.quadraticCurveTo(a.ctrl.x, a.ctrl.y, a.tip.x, a.tip.y);
    g.stroke();
  }
  g.restore();
}

function drawCape(g, pose, ctx, env, pulse) {
  if (env < 0.01) return;
  const p = pose.pelican;
  if (!p?.shoulder || !p?.hip) return;
  const t = finite(ctx?.localT, 0);
  const phase = finite(ctx?.pedalPhase, 0) * TAU;
  const flare = 1 + 0.24 * pulse;
  const sx = p.shoulder.x;
  const sy = p.shoulder.y;
  const hx = p.hip.x;
  const hy = p.hip.y;
  const j = (i) => Math.sin(t * 3.0 + phase + i * 1.7) * (2.4 + pulse * 3.0);
  const pts = [
    {x: sx + 6, y: sy + 2},
    {x: sx - 34 * flare, y: sy + 10 - j(1)},
    {x: sx - 72 * flare, y: sy + 30 - j(2)},
    {x: sx - 104 * flare, y: sy + 58 - j(3)},
    {x: sx - 88 * flare, y: sy + 70 + j(4)},
    {x: sx - 78 * flare, y: sy + 96 + j(5)},
    {x: sx - 58 * flare, y: sy + 64 + j(6)},
    {x: sx - 38 * flare, y: sy + 102 + j(7)},
    {x: hx - 2, y: hy + 30},
    {x: hx + 18, y: hy + 2},
  ];
  g.save();
  g.globalAlpha = env;
  const cloak = g.createLinearGradient(sx - 40, sy - 20, sx - 80, hy + 60);
  cloak.addColorStop(0, '#0A1318');
  cloak.addColorStop(0.55, '#050B0F');
  cloak.addColorStop(1, '#020406');
  g.fillStyle = cloak;
  fillPoly(g, pts, true);
  // Inner folds, a few long silk creases.
  g.globalAlpha = env * 0.55;
  g.strokeStyle = 'rgba(84,110,118,0.45)';
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(sx - 6, sy + 8);
  g.quadraticCurveTo(sx - 48, sy + 30, sx - 78 * flare, sy + 78);
  g.stroke();
  g.beginPath();
  g.moveTo(sx - 18, sy + 24);
  g.quadraticCurveTo(sx - 52, sy + 48, sx - 62 * flare, sy + 92);
  g.stroke();
  // Cold rim on the top edge only.
  g.globalAlpha = env * 0.9;
  g.strokeStyle = 'rgba(180,206,208,0.42)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  g.quadraticCurveTo(sx - 56, sy + 10, pts[2].x, pts[2].y);
  g.quadraticCurveTo(sx - 92 * flare, sy + 40, pts[3].x, pts[3].y);
  g.stroke();
  // Two notched points catch a colder light.
  g.globalAlpha = env * 0.55;
  g.strokeStyle = 'rgba(130,158,164,0.5)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(pts[5].x, pts[5].y);
  g.lineTo(pts[6].x, pts[6].y + 2);
  g.lineTo(pts[7].x, pts[7].y);
  g.stroke();
  g.restore();
}

function drawCollar(g, pose, ctx, env) {
  if (env < 0.02) return;
  const p = pose.pelican;
  if (!p?.neckDetail || !p?.head) return;
  const t = finite(ctx?.localT, 0);
  const base = p.neckDetail.from;
  const head = p.head;
  const sway = Math.sin(t * 1.7) * 1.6;
  // A jagged standing collar wrapped behind the skull: Dracula's collar, not a fin.
  const top = [
    {x: head.x - 48 + sway, y: head.y + 4},
    {x: head.x - 38 + sway, y: head.y - 18},
    {x: head.x - 22 + sway * 0.5, y: head.y - 8},
    {x: head.x - 4 + sway * 0.2, y: head.y - 26},
    {x: head.x + 14, y: head.y - 12},
    {x: head.x + 32, y: head.y - 20},
    {x: head.x + 46, y: head.y + 6},
  ];
  g.save();
  g.globalAlpha = env;
  g.fillStyle = '#060C10';
  g.beginPath();
  g.moveTo(base.x - 28, base.y + 18);
  g.lineTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i].x, top[i].y);
  g.lineTo(base.x + 30, base.y + 14);
  g.quadraticCurveTo(base.x, base.y + 2, base.x - 28, base.y + 18);
  g.closePath();
  g.fill();
  // Cold top edge, only along the spikes.
  g.strokeStyle = 'rgba(184,210,212,0.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i].x, top[i].y);
  g.stroke();
  // A narrow cold silk lining inside the collar.
  g.fillStyle = 'rgba(58,86,94,0.45)';
  g.beginPath();
  g.moveTo(base.x - 22, base.y + 14);
  g.lineTo(top[0].x + 5, top[0].y + 5);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i].x, top[i].y + 7);
  g.lineTo(base.x + 23, base.y + 10);
  g.closePath();
  g.fill();
  g.restore();
}

function drawEars(g, pose, ctx, env) {
  if (env < 0.02) return;
  const h = pose.pelican?.headDetail;
  if (!h?.smooth) return;
  const hx = pose.pelican.head.x;
  const hy = pose.pelican.head.y;
  const ang = pose.pelican.head.angle ?? 0;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const t = finite(ctx?.localT, 0);
  const tremble = Math.sin(t * 2.4) * 0.7;
  const put = (x, y) => ({x: hx + x * ca - y * sa, y: hy + x * sa + y * ca});
  g.save();
  g.globalAlpha = env;
  for (const [bx, by, tx, ty] of [
    [-18, -2, -32, -50],
    [8, -4, 2, -55],
  ]) {
    const b = put(bx, by);
    const tip = put(tx + tremble, ty);
    const wide = put(bx + 17, by + 8);
    g.fillStyle = '#05080B';
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.quadraticCurveTo((b.x + tip.x) / 2 + 3, (b.y + tip.y) / 2, tip.x, tip.y);
    g.quadraticCurveTo(wide.x, wide.y, b.x, b.y);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(176,202,204,0.42)';
    g.lineWidth = 1.1;
    g.stroke();
    // A cold inner membrane.
    g.strokeStyle = 'rgba(70,98,106,0.8)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(b.x + 1, b.y + 2);
    g.lineTo(tip.x - 1, tip.y + 7);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// wheels / frame / lamp (the bicycle is a piece of gothic ironmongery)
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, near, env) {
  if (!wheel) return;
  const {x, y, r, angle} = wheel;
  g.save();
  g.lineCap = 'round';
  // Tyre.
  g.strokeStyle = '#020406';
  g.lineWidth = 7.6;
  g.beginPath();
  g.arc(x, y, r - 3.4, 0, TAU);
  g.stroke();
  g.strokeStyle = near ? 'rgba(126,150,158,0.4)' : 'rgba(86,108,116,0.22)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(x, y, r - 6.2, Math.PI * 1.03, Math.PI * 1.74);
  g.stroke();
  // Rim: a double iron band.
  g.strokeStyle = near ? '#617680' : '#3B4B53';
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(x, y, r * 0.875, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(6,10,13,0.9)';
  g.lineWidth = 2.1;
  g.beginPath();
  g.arc(x, y, r * 0.84, 0, TAU);
  g.stroke();
  // Spokes.
  g.strokeStyle = near ? 'rgba(126,150,158,0.7)' : 'rgba(82,104,112,0.4)';
  g.lineWidth = near ? 1.15 : 0.9;
  for (let i = 0; i < 16; i++) {
    const a = angle + (i / 16) * TAU;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    g.lineTo(x + Math.cos(a) * r * 0.875, y + Math.sin(a) * r * 0.875);
    g.stroke();
  }
  // Rose-window tracery (non-rig, seam-enveloped).
  if (env > 0.02) {
    g.globalAlpha = env * 0.75;
    g.strokeStyle = 'rgba(188,212,214,0.45)';
    g.lineWidth = 1.1;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = angle + (i / 48) * TAU;
      const rr = r * 0.55 + 2.8 * Math.cos(8 * a);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    g.beginPath();
    for (let i = 0; i <= 36; i++) {
      const a = -angle + (i / 36) * TAU;
      const rr = r * 0.26 + 1.7 * Math.cos(6 * a);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  // Hub + glint.
  g.fillStyle = '#0B1217';
  g.beginPath();
  g.arc(x, y, 5, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(196,220,220,0.55)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x, y, r * 0.875, -2.72, -2.06);
  g.stroke();
  g.fillStyle = 'rgba(210,230,230,0.6)';
  g.beginPath();
  g.arc(x - 1.4, y - 1.4, 1.5, 0, TAU);
  g.fill();
  g.restore();
}

function drawFrame(g, pose) {
  const b = pose.bike;
  if (!b?.frameLines) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const widths = {chainStay: 4.2, seatStay: 3.4, seatTube: 5.2, downTube: 5.4, topTube: 4.8, headTube: 6.4, fork: 4.4, stem: 4.2, seatPost: 3.2};
  for (const f of b.frameLines) {
    const w = widths[f.kind] ?? 4;
    g.strokeStyle = '#03070A';
    g.lineWidth = w;
    line(g, f.x1, f.y1, f.x2, f.y2);
    if (w >= 4.2) {
      g.strokeStyle = 'rgba(144,170,176,0.3)';
      g.lineWidth = 1.1;
      line(g, f.x1 - 1.3, f.y1 - 1.7, f.x2 - 1.3, f.y2 - 1.7);
    }
  }
  for (const p of [b.bottomBracket, b.seatCluster, b.headTube, b.headTubeTop]) {
    if (!p) continue;
    g.fillStyle = '#152028';
    g.beginPath();
    g.moveTo(p.x, p.y - 7);
    g.lineTo(p.x + 6, p.y);
    g.lineTo(p.x, p.y + 7);
    g.lineTo(p.x - 6, p.y);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(158,184,188,0.3)';
    g.lineWidth = 0.9;
    g.stroke();
  }
  if (b.chainring) {
    const {x, y, r, angle} = b.chainring;
    g.strokeStyle = '#4A5D65';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(6,10,13,0.9)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 22; i++) {
      const a = angle + (i / 22) * TAU;
      line(g, x + Math.cos(a) * (r + 1.2), y + Math.sin(a) * (r + 1.2), x + Math.cos(a + 0.06) * (r + 3.6), y + Math.sin(a + 0.06) * (r + 3.6));
    }
    g.strokeStyle = 'rgba(136,160,166,0.46)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const a = angle + (i / 5) * TAU;
      line(g, x, y, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    }
    g.fillStyle = '#0B1318';
    g.beginPath();
    g.arc(x, y, 4.2, 0, TAU);
    g.fill();
  }
  if (b.chain?.points?.length) {
    g.strokeStyle = 'rgba(78,98,106,0.75)';
    g.lineWidth = 1.5;
    g.setLineDash([3.2, 2.2]);
    strokePoly(g, b.chain.points, false);
    g.stroke();
    g.setLineDash([]);
  }
  if (b.crankArmFar) {
    g.strokeStyle = '#202C34';
    g.lineWidth = 3.2;
    line(g, b.crankArmFar.a.x, b.crankArmFar.a.y, b.crankArmFar.b.x, b.crankArmFar.b.y);
  }
  if (b.crankArmNear) {
    g.strokeStyle = '#03070A';
    g.lineWidth = 4.8;
    line(g, b.crankArmNear.a.x, b.crankArmNear.a.y, b.crankArmNear.b.x, b.crankArmNear.b.y);
    g.strokeStyle = 'rgba(144,170,176,0.32)';
    g.lineWidth = 1;
    line(g, b.crankArmNear.a.x - 1, b.crankArmNear.a.y - 1, b.crankArmNear.b.x - 1, b.crankArmNear.b.y - 1);
  }
  for (const pedal of [b.pedalPlatformFar, b.pedalPlatformNear]) {
    if (!pedal) continue;
    g.strokeStyle = '#05090C';
    g.lineWidth = 4.4;
    line(g, pedal.topA.x, pedal.topA.y, pedal.topB.x, pedal.topB.y);
    g.strokeStyle = 'rgba(158,184,188,0.4)';
    g.lineWidth = 1.1;
    line(g, pedal.topA.x, pedal.topA.y - 1.2, pedal.topB.x, pedal.topB.y - 1.2);
  }
  if (b.saddleTop) {
    const x = b.saddleTop.x;
    const y = b.saddleTop.y;
    g.fillStyle = '#070C10';
    g.beginPath();
    g.moveTo(x - 29, y + 3);
    g.lineTo(x - 25, y - 12);
    g.quadraticCurveTo(x + 2, y - 18, x + 26, y - 8);
    g.lineTo(x + 20, y + 2);
    g.quadraticCurveTo(x - 2, y + 8, x - 29, y + 3);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(150,176,180,0.36)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#060A0D';
    g.beginPath();
    g.moveTo(x - 29, y - 4);
    g.lineTo(x - 37, y - 31);
    g.lineTo(x - 20, y - 15);
    g.closePath();
    g.fill();
  }
  if (b.barPath) {
    g.strokeStyle = '#03070A';
    g.lineWidth = 4.8;
    strokePoly(g, b.barPath, false);
    g.stroke();
    g.strokeStyle = 'rgba(154,180,184,0.34)';
    g.lineWidth = 1;
    strokePoly(g, b.barPath.map((p) => ({x: p.x - 0.8, y: p.y - 1.4})), false);
    g.stroke();
  }
  if (b.forkPath) {
    g.strokeStyle = '#04080B';
    g.lineWidth = 4.4;
    strokePoly(g, b.forkPath, false);
    g.stroke();
  }
  g.restore();
}

function drawBikeLamp(g, pose, env) {
  if (env < 0.04) return;
  const b = pose.bike;
  const anchor = b?.barApex ?? b?.grip;
  if (!anchor) return;
  const x = anchor.x + 8;
  const y = anchor.y - 2;
  g.save();
  g.globalAlpha = env;
  const glow = g.createRadialGradient(x, y, 2, x, y, 54);
  glow.addColorStop(0, 'rgba(188,226,220,0.24)');
  glow.addColorStop(0.4, 'rgba(152,202,198,0.09)');
  glow.addColorStop(1, 'rgba(120,170,170,0)');
  g.fillStyle = glow;
  g.fillRect(x - 60, y - 60, 120, 120);
  g.strokeStyle = '#0A1014';
  g.lineWidth = 2.6;
  const r = 7.2;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.stroke();
  g.fillStyle = 'rgba(170,214,208,0.45)';
  g.beginPath();
  g.moveTo(x, y - 4.4);
  g.lineTo(x + 3.6, y - 1.2);
  g.lineTo(x + 2.2, y + 3.8);
  g.lineTo(x - 2.2, y + 3.8);
  g.lineTo(x - 3.6, y - 1.2);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(214,238,232,0.6)';
  g.lineWidth = 0.9;
  line(g, x - 2.6, y + 3, x - 2.2, y - 1.4);
  g.restore();
}

// ---------------------------------------------------------------------------
// pelican body / neck / head / beak / wing / legs
// ---------------------------------------------------------------------------
function drawBody(g, pose) {
  const pel = pose.pelican;
  if (!pel?.body?.smooth) return;
  const body = pel.body;
  g.save();
  // Dark body with a cold moonlit chest.
  const bodyGrad = g.createLinearGradient(pel.hip.x, pel.shoulder.y - 40, pel.hip.x, pel.hip.y + 60);
  bodyGrad.addColorStop(0, '#0C161C');
  bodyGrad.addColorStop(0.45, '#060C10');
  bodyGrad.addColorStop(1, '#020406');
  g.fillStyle = bodyGrad;
  fillPoly(g, body.smooth, true);
  // Clip to the body for the chest light.
  g.save();
  g.clip();
  const chest = g.createRadialGradient(pel.shoulder.x - 28, pel.shoulder.y + 26, 6, pel.shoulder.x - 28, pel.shoulder.y + 26, 124);
  chest.addColorStop(0, 'rgba(104,132,140,0.5)');
  chest.addColorStop(0.45, 'rgba(62,86,96,0.26)');
  chest.addColorStop(1, 'rgba(30,46,54,0)');
  g.fillStyle = chest;
  g.fillRect(pel.hip.x - 160, pel.shoulder.y - 80, 320, 240);
  // A dark shadow under the wing / at the rump.
  const rump = g.createRadialGradient(pel.hip.x - 20, pel.hip.y + 4, 4, pel.hip.x - 20, pel.hip.y + 4, 100);
  rump.addColorStop(0, 'rgba(0,0,0,0.5)');
  rump.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rump;
  g.fillRect(pel.hip.x - 140, pel.hip.y - 50, 260, 140);
  // A pale shirt-front breast: the pelican reads as a lit body, not a black egg.
  const bib = g.createRadialGradient(pel.shoulder.x + 8, pel.shoulder.y + 34, 4, pel.shoulder.x + 8, pel.shoulder.y + 34, 96);
  bib.addColorStop(0, 'rgba(126,152,158,0.55)');
  bib.addColorStop(0.42, 'rgba(78,104,114,0.32)');
  bib.addColorStop(1, 'rgba(34,52,60,0)');
  g.fillStyle = bib;
  g.fillRect(pel.hip.x - 120, pel.shoulder.y - 10, 260, 220);
  g.restore();
  // Feather groups: a few large scallops, not a wire cage.
  g.strokeStyle = 'rgba(72,98,108,0.4)';
  g.lineWidth = 1;
  for (const row of body.featherRows ?? []) {
    const items = row.items ?? [];
    for (let i = 0; i < items.length; i += 2) {
      const f = items[i];
      g.beginPath();
      g.moveTo(f.base.x, f.base.y);
      g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(96,122,132,0.36)';
  for (const f of body.scapulars ?? []) {
    g.beginPath();
    g.moveTo(f.base.x, f.base.y);
    g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
    g.stroke();
  }
  // Two rib lines, very faint.
  g.strokeStyle = 'rgba(42,62,72,0.55)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 2; i++) {
    const u = 0.34 + i * 0.26;
    const x = pel.hip.x + (pel.shoulder.x - pel.hip.x) * u;
    const y = pel.hip.y + (pel.shoulder.y - pel.hip.y) * u;
    g.beginPath();
    g.moveTo(x - 8, y + 14);
    g.quadraticCurveTo(x + 6, y + 24, x + 20, y + 28);
    g.stroke();
  }
  // The back line is the single strongest rim stroke.
  if (body.backLine) {
    g.strokeStyle = 'rgba(196,222,222,0.42)';
    g.lineWidth = 1.7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(body.backLine[0].x, body.backLine[0].y);
    for (let i = 1; i < body.backLine.length; i++) g.lineTo(body.backLine[i].x, body.backLine[i].y);
    g.stroke();
  }
  // A cold chest edge.
  g.strokeStyle = 'rgba(160,190,194,0.3)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(pel.shoulder.x + 2, pel.shoulder.y + 6);
  g.quadraticCurveTo(pel.shoulder.x + 28, pel.shoulder.y + 42, pel.shoulder.x + 12, pel.shoulder.y + 62);
  g.stroke();
  // Scalloped lower breast, three small feather tips.
  g.strokeStyle = 'rgba(120,148,156,0.26)';
  g.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const x = pel.shoulder.x - 8 - i * 14;
    const y = pel.shoulder.y + 42 + i * 5;
    g.beginPath();
    g.arc(x, y, 8, 0.15, Math.PI - 0.15);
    g.stroke();
  }
  g.restore();
}

function drawCrest(g, pose) {
  const crest = pose.pelican?.crest;
  if (!crest?.plumes) return;
  g.save();
  for (let i = 0; i < crest.plumes.length; i++) {
    const f = crest.plumes[i];
    taperedFeather(g, f, i === 0 ? '#05090C' : C.ink, 'rgba(146,174,180,0.26)', 0.95);
  }
  g.restore();
}

function drawNeckHeadBeak(g, pose, ctx) {
  const pel = pose.pelican;
  if (!pel?.neckDetail || !pel?.headDetail || !pel?.beakDetail) return;
  const eye = pel.headDetail.eye;
  const beakBase = pel.beak;
  const beak = pel.beakDetail;
  g.save();

  // Neck: a thick S with a lit left edge.
  const neckMid = pel.neckDetail.path[Math.floor(pel.neckDetail.path.length * 0.55)];
  const neckGrad = g.createLinearGradient(neckMid.x - 17, neckMid.y, neckMid.x + 18, neckMid.y);
  neckGrad.addColorStop(0, '#4A626A');
  neckGrad.addColorStop(0.3, '#24363F');
  neckGrad.addColorStop(0.7, '#0B151B');
  neckGrad.addColorStop(1, '#03070A');
  const rib = ribbon(g, pel.neckDetail.path, pel.neckDetail.widths, neckGrad);
  if (rib?.left?.length) {
    g.strokeStyle = 'rgba(184,210,212,0.5)';
    g.lineWidth = 2.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(rib.left[1].x, rib.left[1].y);
    for (let i = 2; i < rib.left.length - 1; i++) g.lineTo(rib.left[i].x, rib.left[i].y);
    g.stroke();
  }
  // A pale throat strip (the pelican's gular line starts here).
  g.strokeStyle = 'rgba(120,148,154,0.55)';
  g.lineWidth = 1.4;
  const lp = pel.neckDetail.path;
  g.beginPath();
  g.moveTo(lp[3].x + 2, lp[3].y + 6);
  for (let i = 4; i < lp.length - 2; i++) g.lineTo(lp[i].x + 2, lp[i].y + 6);
  g.stroke();
  // A soft inner sheen so the neck is a lit tube, not a black bar.
  g.strokeStyle = 'rgba(70,100,110,0.5)';
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(lp[4].x + 1, lp[4].y + 2);
  for (let i = 5; i < lp.length - 3; i++) g.lineTo(lp[i].x + 1, lp[i].y + 2);
  g.stroke();
  // Three feather scallops down the back of the neck.
  g.strokeStyle = 'rgba(150,178,182,0.22)';
  g.lineWidth = 1;
  for (let i = 3; i < lp.length - 2; i += 4) {
    const n = normalAt(lp, i);
    const p = lp[i];
    g.beginPath();
    g.arc(p.x + n.x * 6, p.y + n.y * 6, 7, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  // Three covert feathers at the neck base.
  g.strokeStyle = 'rgba(66,92,102,0.5)';
  g.lineWidth = 0.9;
  for (const f of (pel.neckDetail.coverts ?? []).slice(0, 3)) {
    g.beginPath();
    g.moveTo(f.base.x, f.base.y);
    g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
    g.stroke();
  }

  // The standard crest stays at the seam too, so the silhouette height matches
  // the neighbouring neutral pelican exactly when seamEnvelope is zero.
  drawCrest(g, pose);

  // Head: dark skull with a moonlit face patch.
  g.fillStyle = '#0A1319';
  fillPoly(g, pel.headDetail.smooth, true);
  g.save();
  g.clip();
  const face = g.createRadialGradient(pel.head.x + 4, pel.head.y - 2, 3, pel.head.x + 4, pel.head.y - 2, 32);
  face.addColorStop(0, 'rgba(150,176,180,0.62)');
  face.addColorStop(0.5, 'rgba(92,120,128,0.36)');
  face.addColorStop(1, 'rgba(34,52,60,0)');
  g.fillStyle = face;
  g.fillRect(pel.head.x - 40, pel.head.y - 40, 80, 80);
  g.restore();
  g.strokeStyle = 'rgba(200,224,224,0.55)';
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(pel.head.x, pel.head.y, pel.head.r + 0.6, -2.55, -0.65);
  g.stroke();
  // Gaunt cheek line.
  g.strokeStyle = 'rgba(120,146,154,0.42)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(eye.x - 2, eye.y + 8);
  g.quadraticCurveTo(eye.x + 14, eye.y + 16, beakBase.x + 2, beakBase.y + 6);
  g.stroke();
  g.strokeStyle = 'rgba(190,214,214,0.4)';
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(eye.x + 1, eye.y + 4);
  g.quadraticCurveTo(eye.x + 16, eye.y + 9, beakBase.x + 4, beakBase.y - 2);
  g.stroke();

  // Beak: cold bone, not paper white.
  const bone = g.createLinearGradient(beakBase.x, beakBase.y - 18, beak.tip.x, beak.tip.y + 12);
  bone.addColorStop(0, '#B8C8C5');
  bone.addColorStop(0.5, '#8EA2A2');
  bone.addColorStop(1, '#6B8083');
  g.fillStyle = bone;
  fillPoly(g, beak.topOutline, true);
  g.strokeStyle = 'rgba(4,8,10,0.95)';
  g.lineWidth = 1.5;
  strokePoly(g, beak.topOutline, true);
  g.stroke();
  g.strokeStyle = 'rgba(236,246,242,0.7)';
  g.lineWidth = 1.4;
  strokePoly(g, beak.ridge, false);
  g.stroke();
  g.strokeStyle = 'rgba(12,20,24,0.9)';
  g.lineWidth = 1.2;
  strokePoly(g, beak.gape, false);
  g.stroke();
  // Hook.
  g.fillStyle = '#0C1418';
  g.beginPath();
  g.moveTo(beak.tip.x - 7, beak.tip.y - 5);
  g.lineTo(beak.hookTip.x + 1, beak.hookTip.y + 2);
  g.lineTo(beak.tip.x + 1, beak.tip.y + 10);
  g.lineTo(beak.tip.x - 2, beak.tip.y + 4);
  g.closePath();
  g.fill();
  // Nostril.
  g.fillStyle = 'rgba(8,14,18,0.85)';
  g.beginPath();
  g.ellipse(beakBase.x + 16, beakBase.y - 4, 3.2, 1.5, beakBase.angle, 0, TAU);
  g.fill();

  // Pouch: a sagging bag, dark with a cold sheen.
  const pouchGrad = g.createLinearGradient(beak.pouch.x, beak.pouch.y - 34, beak.pouch.x, beak.pouch.y + 54);
  pouchGrad.addColorStop(0, '#16242C');
  pouchGrad.addColorStop(0.5, '#0C161C');
  pouchGrad.addColorStop(1, '#050A0D');
  g.fillStyle = pouchGrad;
  fillPoly(g, beak.pouch.outline, true);
  g.strokeStyle = 'rgba(120,150,156,0.32)';
  g.lineWidth = 1.1;
  strokePoly(g, beak.pouch.outline, true);
  g.stroke();
  // The gape is the hard division between the pale mandible and the dark bag.
  g.strokeStyle = 'rgba(2,5,7,0.95)';
  g.lineWidth = 2.2;
  strokePoly(g, beak.gape, false);
  g.stroke();
  // A pale gular sheen along the top of the bag.
  g.strokeStyle = 'rgba(170,198,202,0.26)';
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(beak.pouch.throat.x, beak.pouch.throat.y + 2);
  g.quadraticCurveTo(beak.pouch.x - 6, beak.pouch.y - 16, beak.pouch.deepest.x + 10, beak.pouch.deepest.y - 4);
  g.stroke();
  // Sagging fold from the throat to the deepest point.
  g.strokeStyle = 'rgba(74,100,108,0.4)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(beak.pouch.throat.x, beak.pouch.throat.y);
  g.quadraticCurveTo(beak.pouch.x, beak.pouch.y + 6, beak.pouch.deepest.x, beak.pouch.deepest.y);
  g.stroke();

  // Eye: a black socket, a pale ring, one cold glint.
  if (eye) {
    g.fillStyle = 'rgba(1,3,5,0.98)';
    g.beginPath();
    g.ellipse(eye.x, eye.y, eye.r * 2.2, eye.r * 1.55, -0.16, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(190,216,216,0.5)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.ellipse(eye.x, eye.y, eye.r * 2.2, eye.r * 1.55, -0.16, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(226,244,240,0.95)';
    g.beginPath();
    g.arc(eye.x + eye.r * 0.35, eye.y - eye.r * 0.1, Math.max(1, eye.r * 0.44), 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(170,196,200,0.5)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(eye.x - eye.r * 1.9, eye.y - eye.r * 1.5);
    g.quadraticCurveTo(eye.x, eye.y - eye.r * 2.5, eye.x + eye.r * 2.1, eye.y - eye.r * 1.2);
    g.stroke();
  }
  g.restore();
}

function drawWing(g, wing, pose, near) {
  if (!wing?.outline) return;
  g.save();
  const wingGrad = g.createLinearGradient(wing.shoulder.x, wing.shoulder.y - 30, wing.wrist.x + 20, wing.wrist.y + 30);
  wingGrad.addColorStop(0, near ? '#0B161C' : '#0A1116');
  wingGrad.addColorStop(0.55, near ? '#050B0E' : '#070D11');
  wingGrad.addColorStop(1, near ? '#020406' : '#060B0E');
  g.fillStyle = wingGrad;
  fillPoly(g, wing.outline, true);
  if (!near) {
    g.strokeStyle = 'rgba(110,136,142,0.16)';
    g.lineWidth = 1;
    strokePoly(g, wing.outline, true);
    g.stroke();
  }
  // Leading edge: the strongest cold line on the character.
  if (near) {
    g.strokeStyle = 'rgba(214,236,234,0.55)';
    g.lineWidth = 2.1;
    g.lineCap = 'round';
    strokePoly(g, wing.leading, false);
    g.stroke();
    g.strokeStyle = 'rgba(120,150,156,0.6)';
    g.lineWidth = 1;
    strokePoly(g, wing.trailing, false);
    g.stroke();
  }
  // Long primaries, each with a cold edge.
  for (let i = 0; i < (wing.primaries ?? []).length; i++) {
    const f = wing.primaries[i];
    taperedFeather(g, f, near ? '#050A0D' : '#080D11', near ? 'rgba(166,194,198,0.42)' : null, near ? 0.98 : 0.8);
  }
  // Three long feather groups on the membrane.
  g.strokeStyle = near ? 'rgba(96,124,132,0.45)' : 'rgba(64,86,94,0.3)';
  g.lineWidth = 1;
  if (wing.path?.length) {
    for (let i = 1; i <= 3; i++) {
      const p = wing.path[Math.min(wing.path.length - 1, Math.floor((wing.path.length * i) / 4))];
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.quadraticCurveTo(p.x + 12, p.y + 10, p.x + 20, p.y + 22);
      g.stroke();
    }
  }
  // Coverts and finger feathers.
  g.strokeStyle = 'rgba(64,90,100,0.5)';
  g.lineWidth = 0.9;
  for (const f of wing.coverts ?? []) {
    g.beginPath();
    g.moveTo(f.base.x, f.base.y);
    g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
    g.stroke();
  }
  for (const f of wing.gripFeathers ?? []) {
    taperedFeather(g, f, '#03070A', 'rgba(140,168,174,0.4)', 0.9);
  }
  g.restore();
}

function drawLeg(g, leg, near) {
  if (!leg?.hip || !leg?.knee || !leg?.ankle) return;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = near ? '#20323A' : '#080D11';
  g.lineWidth = near ? 10.5 : 8;
  line(g, leg.hip.x, leg.hip.y, leg.knee.x, leg.knee.y);
  g.lineWidth = near ? 7 : 5.4;
  line(g, leg.knee.x, leg.knee.y, leg.ankle.x, leg.ankle.y);
  if (near) {
    g.strokeStyle = 'rgba(198,222,222,0.6)';
    g.lineWidth = 1.8;
    line(g, leg.hip.x - 3, leg.hip.y, leg.knee.x - 2, leg.knee.y);
    line(g, leg.knee.x - 2, leg.knee.y, leg.ankle.x - 1, leg.ankle.y);
  }
  const foot = leg.foot;
  if (foot?.outline) {
    g.fillStyle = near ? '#4E646C' : '#0A1014';
    fillPoly(g, foot.outline, true);
    g.strokeStyle = near ? 'rgba(210,232,230,0.65)' : 'rgba(110,136,142,0.2)';
    g.lineWidth = 1.2;
    strokePoly(g, foot.outline, true);
    g.stroke();
    g.strokeStyle = 'rgba(16,28,34,0.8)';
    g.lineWidth = 0.9;
    for (const toe of [foot.toeA, foot.toeB, foot.toeC]) {
      line(g, foot.ankleBase.x, foot.ankleBase.y, toe.x, toe.y);
    }
    g.fillStyle = 'rgba(6,10,13,0.95)';
    for (const claw of [foot.clawA, foot.clawB, foot.clawC]) {
      if (!claw) continue;
      g.beginPath();
      g.moveTo(claw.x - 1.2, claw.y - 1);
      g.lineTo(claw.x + 3.4, claw.y + 0.6);
      g.lineTo(claw.x - 1.6, claw.y + 1.6);
      g.closePath();
      g.fill();
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// contact shadow + wall shadow
// ---------------------------------------------------------------------------
function drawContactShadow(g, pose) {
  const b = pose.bike;
  if (!b) return;
  const slope = finite(pose.slopeAngle, 0);
  g.save();
  g.fillStyle = 'rgba(2,4,6,0.5)';
  for (const wheel of [b.rearWheel, b.frontWheel]) {
    if (!wheel) continue;
    g.beginPath();
    g.ellipse(wheel.x, wheel.y + wheel.r + 2, wheel.r * 1.05, 9, slope, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(2,4,6,0.24)';
  const o = pose.origin;
  g.beginPath();
  g.ellipse(o.x - 122, o.y + 9, 150, 10, slope, 0, TAU);
  g.fill();
  g.restore();
}

function mapShadowPoint(pt, o, base, rot, sx, sy) {
  const dx = pt.x - o.x;
  const dy = pt.y - o.y;
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  return {
    x: base.x + sx * (dx * ca - dy * sa),
    y: base.y + sy * (dx * sa + dy * ca),
  };
}

function drawShadowWheel(g, wheel, near) {
  const {x, y, r, angle} = wheel;
  g.save();
  g.strokeStyle = C.shadow;
  g.lineWidth = 7.4;
  g.beginPath();
  g.arc(x, y, r - 3.4, 0, TAU);
  g.stroke();
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(x, y, r * 0.875, 0, TAU);
  g.stroke();
  g.lineWidth = near ? 1.3 : 0.9;
  for (let i = 0; i < 8; i++) {
    const a = angle + (i / 8) * TAU;
    line(g, x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a) * r * 0.875, y + Math.sin(a) * r * 0.875);
  }
  g.restore();
}

function drawSilhouette(g, pose) {
  const pel = pose.pelican;
  const b = pose.bike;
  g.save();
  g.fillStyle = C.shadow;
  g.strokeStyle = C.shadow;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (b?.rearWheel) drawShadowWheel(g, b.rearWheel, 1);
  if (b?.frontWheel) drawShadowWheel(g, b.frontWheel, 0);
  if (b?.frameLines) {
    g.lineWidth = 5;
    for (const f of b.frameLines) line(g, f.x1, f.y1, f.x2, f.y2);
  }
  if (b?.crankArmNear) {
    g.lineWidth = 4;
    line(g, b.crankArmNear.a.x, b.crankArmNear.a.y, b.crankArmNear.b.x, b.crankArmNear.b.y);
  }
  if (b?.pedalPlatformNear) {
    g.lineWidth = 5;
    line(g, b.pedalPlatformNear.topA.x, b.pedalPlatformNear.topA.y, b.pedalPlatformNear.topB.x, b.pedalPlatformNear.topB.y);
  }
  if (pel?.wingFar?.outline) {
    fillPoly(g, pel.wingFar.outline, true);
  }
  if (pel?.legFar?.hip) {
    g.lineWidth = 7;
    line(g, pel.legFar.hip.x, pel.legFar.hip.y, pel.legFar.knee.x, pel.legFar.knee.y);
    g.lineWidth = 5;
    line(g, pel.legFar.knee.x, pel.legFar.knee.y, pel.legFar.ankle.x, pel.legFar.ankle.y);
    if (pel.legFar.foot?.outline) fillPoly(g, pel.legFar.foot.outline, true);
  }
  if (pel?.body?.smooth) fillPoly(g, pel.body.smooth, true);
  if (pel?.neckDetail?.path) ribbon(g, pel.neckDetail.path, pel.neckDetail.widths, C.shadow);
  if (pel?.headDetail?.smooth) fillPoly(g, pel.headDetail.smooth, true);
  if (pel?.beakDetail) {
    fillPoly(g, pel.beakDetail.topOutline, true);
    if (pel.beakDetail.pouch?.outline) fillPoly(g, pel.beakDetail.pouch.outline, true);
  }
  if (pel?.legNear?.hip) {
    g.lineWidth = 9;
    line(g, pel.legNear.hip.x, pel.legNear.hip.y, pel.legNear.knee.x, pel.legNear.knee.y);
    g.lineWidth = 6;
    line(g, pel.legNear.knee.x, pel.legNear.knee.y, pel.legNear.ankle.x, pel.legNear.ankle.y);
    if (pel.legNear.foot?.outline) fillPoly(g, pel.legNear.foot.outline, true);
  }
  if (pel?.wingNear?.outline) {
    fillPoly(g, pel.wingNear.outline, true);
  }
  g.restore();
}

function drawWallShadow(g, pose, ctx, env, pulse) {
  if (env < 0.01) return;
  const alpha = env * (0.12 + 0.48 * pulse);
  if (alpha < 0.012) return;
  const o = pose.origin;
  const base = {x: o.x + 22 + 138 * pulse, y: o.y - 2 - 31 * pulse};
  const rot = 0.04 + 0.34 * pulse;
  const sx = 1.03 + 0.13 * pulse;
  const sy = 1.02 + 0.14 * pulse;

  // A thin penumbra first: the edge of a hard shadow on a plaster wall.
  if (pulse > 0.25) {
    g.save();
    g.translate(base.x, base.y);
    g.rotate(rot);
    g.scale(sx * 1.028, sy * 1.028);
    g.translate(-o.x, -o.y);
    g.globalAlpha = alpha * 0.16;
    g.fillStyle = 'rgba(4,10,14,0.94)';
    g.strokeStyle = 'rgba(4,10,14,0.94)';
    drawSilhouette(g, pose);
    g.restore();
  }
  g.save();
  g.translate(base.x, base.y);
  g.rotate(rot);
  g.scale(sx, sy);
  g.translate(-o.x, -o.y);
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(4,10,14,0.94)';
  g.strokeStyle = 'rgba(4,10,14,0.94)';
  drawSilhouette(g, pose);
  // The shadow keeps the vampire collar and ears.
  g.globalAlpha = alpha * 0.92;
  g.fillStyle = 'rgba(4,10,14,0.94)';
  const pel = pose.pelican;
  if (pel?.neckDetail && pel?.head) {
    const from = pel.neckDetail.from;
    const head = pel.head;
    g.beginPath();
    g.moveTo(from.x - 14, from.y + 16);
    g.quadraticCurveTo(head.x - 44, head.y + 20, head.x - 40, head.y - 38);
    g.quadraticCurveTo(head.x - 20, head.y - 6, head.x - 8, head.y + 14);
    g.closePath();
    g.fill();
    const hd = pel.headDetail;
    if (hd?.smooth) {
      const ang = head.angle ?? 0;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (const [bx, by, tx, ty] of [
        [-13, -7, -28, -50],
        [7, -10, 3, -53],
      ]) {
        const b = {x: head.x + bx * ca - by * sa, y: head.y + bx * sa + by * ca};
        const tip = {x: head.x + tx * ca - ty * sa, y: head.y + tx * sa + ty * ca};
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.quadraticCurveTo((b.x + tip.x) / 2 + 2, (b.y + tip.y) / 2, tip.x, tip.y);
        g.quadraticCurveTo(b.x + 8, b.y + 4, b.x, b.y);
        g.closePath();
        g.fill();
      }
    }
  }
  g.restore();

  const reach = clamp01((pulse - 0.38) / 0.52) * env;
  if (reach > 0.02) {
    const wing = pel.wingNear ?? pel.wingFar;
    const start = mapShadowPoint(wing?.wrist ?? pel.shoulder, o, base, rot, sx, sy);
    const target = {
      x: 1152 + Math.sin(finite(ctx?.localT, 0) * 1.2) * 2,
      y: PLAQUE.bottom + 24,
    };
    const mid = {
      x: start.x + (target.x - start.x) * 0.58 + 42,
      y: start.y + (target.y - start.y) * 0.5 - 20,
    };
    g.save();
    g.globalAlpha = alpha * reach;
    g.strokeStyle = 'rgba(4,10,14,0.96)';
    g.lineCap = 'round';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(start.x, start.y);
    g.quadraticCurveTo(mid.x, mid.y, target.x - 14, target.y - 12);
    g.stroke();
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(mid.x, mid.y);
    g.quadraticCurveTo(target.x - 26, target.y - 24, target.x - 14, target.y - 12);
    g.stroke();
    for (let i = 0; i < 3; i++) {
      const a = -0.7 + i * 0.34;
      const len = 17 - i * 2.4;
      const bx = target.x - 14;
      const by = target.y - 12;
      g.lineWidth = 5.4 - i * 0.6;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(
        bx + Math.cos(a) * len * 0.7,
        by + Math.sin(a) * len * 0.7 - 5,
        bx + Math.cos(a) * len,
        by + Math.sin(a) * len,
      );
      g.stroke();
    }
    // The shadow wakes: a cold eye slit at the peak.
    if (pulse > 0.72 && pel.head) {
      const e = mapShadowPoint(pel.headDetail?.eye ?? pel.head, o, base, rot, sx, sy);
      g.globalAlpha = env * (pulse - 0.72) * 2.0;
      g.fillStyle = 'rgba(198,228,224,0.7)';
      g.beginPath();
      g.ellipse(e.x - 2.6, e.y, 2.6, 1.2, 0.4, 0, TAU);
      g.fill();
      g.beginPath();
      g.ellipse(e.x + 4.4, e.y + 1.2, 2.0, 0.9, 0.4, 0, TAU);
      g.fill();
    }
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// public
// ---------------------------------------------------------------------------
/**
 * The shadow's hand, drawn after the tablet in the foreground pass: three cold
 * fingers curl over the stone sill under the carved name on the 4.0 s downbeat.
 * It is env-gated, so the seam zones never see it.
 */
export function drawShadowClawOverlay(g, ctx) {
  const env = seamEnvelope(ctx?.localX);
  const pulse = climbPulse(ctx?.localT);
  const reach = clamp01((pulse - 0.5) / 0.42) * env;
  if (reach < 0.02) return 'S14';
  const t = finite(ctx?.localT, 0);
  const x = 1152 + Math.sin(t * 1.2) * 2;
  const baseY = PLAQUE.bottom + 18;
  g.save();
  g.globalAlpha = 0.92 * reach;
  g.fillStyle = 'rgba(4,10,14,0.95)';
  g.strokeStyle = 'rgba(4,10,14,0.95)';
  g.lineCap = 'round';
  // The back of the hand emerging under the sill.
  g.beginPath();
  g.ellipse(x, baseY - 2, 24, 12, -0.08, 0, Math.PI * 2);
  g.fill();
  // A wrist from below, so the hand belongs to the climbing shadow.
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(x - 4, baseY + 22);
  g.lineTo(x, baseY + 2);
  g.stroke();
  // Four long digits curling over the sill's front face.
  const fingers = [
    {dx: -28, tip: -12, len: 22},
    {dx: -10, tip: -2, len: 28},
    {dx: 8, tip: 4, len: 30},
    {dx: 24, tip: 16, len: 22},
  ];
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const bx = x + f.dx;
    const by = baseY - 4;
    const tx = x + f.tip;
    const ty = PLAQUE.bottom - 6 - (i === 1 ? 4 : 0);
    g.lineWidth = 7.6 - i * 0.5;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + f.dx * 0.15, by - f.len * 0.7, tx, ty);
    g.stroke();
    // A small hooked claw at the tip.
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + 2.4, ty - 6, tx + 7.5, ty - 6.5);
    g.stroke();
  }
  g.restore();
  return 'S14';
}

export function drawRider(g, pose, ctx) {
  if (!pose?.bike || !pose?.pelican) return 'S14';
  const env = seamEnvelope(ctx?.localX);
  const pulse = climbPulse(ctx?.localT);

  drawContactShadow(g, pose);
  drawWallShadow(g, pose, ctx, env, pulse);

  drawTail(g, pose);
  drawWing(g, pose.pelican.wingFar, pose, false);
  drawLeg(g, pose.pelican.legFar, false);
  drawWheel(g, pose.bike.rearWheel, false, env);
  drawWheel(g, pose.bike.frontWheel, true, env);
  drawFrame(g, pose);
  drawCape(g, pose, ctx, env, pulse);
  drawBody(g, pose);
  drawCollar(g, pose, ctx, env);
  drawWing(g, pose.pelican.wingNear, pose, true);
  drawNeckHeadBeak(g, pose, ctx);
  drawEars(g, pose, ctx, env);
  drawLeg(g, pose.pelican.legNear, true);
  drawBikeLamp(g, pose, env);
  return 'S14';
}

export default drawRider;
