// S15 operator's hand: a warm-dark right hand entering from the lower-right.
// The palm sits to the right of the fine knob; the index wraps over the top and
// the thumb under the lower-left, leaving the pointer visible. Pure localT.
import {TAU, clamp01, lerp, smoothstep} from './mathx.js';

const KNOB = {x: 1234, y: 926};

function mixPoint(a, b, t) {
  return {x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)};
}

function capsule(g, a, b, w, fill) {
  g.strokeStyle = fill;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
}

function offsetLine(g, a, b, off, color, width) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x + nx * off, a.y + ny * off);
  g.lineTo(b.x + nx * off, b.y + ny * off);
  g.stroke();
}

export function handState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const approach = smoothstep((t - 1.40) / 0.52);
  const retreat = smoothstep((t - 4.10) / 0.52);
  const visible = Math.min(
    smoothstep((t - 1.38) / 0.16),
    1 - smoothstep((t - 4.54) / 0.18),
  );
  const grip = clamp01(smoothstep((t - 1.86) / 0.16) * (1 - smoothstep((t - 3.99) / 0.10)));
  const recoil = 12 * Math.exp(-Math.pow((t - 4.035) / 0.055, 2));
  const tremor =
    0.5 *
    Math.sin(t * 23.0) *
    clamp01(smoothstep((t - 2.25) / 0.2) * (1 - smoothstep((t - 3.8) / 0.3)));
  const x = 226 * (1 - approach) + 198 * retreat + recoil + tremor;
  const y = 180 * (1 - approach) + 158 * retreat + 0.3 * Math.cos(t * 17.0) * (1 - approach);
  return {visible, approach, retreat, grip, splay: clamp01(retreat * 1.3), x, y};
}

function fingerPose(grip, splay) {
  const u = clamp01(Math.max(1 - grip, splay));
  const pinch = {
    i0: {x: 50, y: -6}, i1: {x: 26, y: -24}, i2: {x: 2, y: -16},
    t0: {x: 52, y: 30}, t1: {x: 16, y: 36}, t2: {x: -14, y: 26},
  };
  const wide = {
    i0: {x: 50, y: -6}, i1: {x: 32, y: -36}, i2: {x: 12, y: -40},
    t0: {x: 52, y: 30}, t1: {x: 0, y: 26}, t2: {x: -32, y: 10},
  };
  return {
    i0: pinch.i0,
    i1: mixPoint(pinch.i1, wide.i1, u),
    i2: mixPoint(pinch.i2, wide.i2, u),
    t0: pinch.t0,
    t1: mixPoint(pinch.t1, wide.t1, u),
    t2: mixPoint(pinch.t2, wide.t2, u),
  };
}

function drawFinger(g, a, b, w, tone, lightSide) {
  capsule(g, a, b, w + 3.0, 'rgba(0,0,0,0.62)');
  capsule(g, a, b, w, tone);
  capsule(g, a, b, w * 0.55, 'rgba(0,0,0,0.10)');
  const green = lightSide === 'top' ? 'rgba(140,255,182,0.42)' : 'rgba(217,154,98,0.30)';
  const warm = lightSide === 'top' ? 'rgba(217,154,98,0.32)' : 'rgba(140,255,182,0.26)';
  offsetLine(g, a, b, -w * 0.46, green, 1.3);
  offsetLine(g, a, b, w * 0.44, warm, 1.1);
}

function palmPath(g) {
  g.beginPath();
  g.moveTo(108, 50);
  g.quadraticCurveTo(122, 38, 118, 8);
  g.quadraticCurveTo(112, -16, 86, -18);
  g.quadraticCurveTo(60, -20, 50, -6);
  g.quadraticCurveTo(42, 10, 52, 30);
  g.quadraticCurveTo(58, 48, 82, 50);
  g.quadraticCurveTo(100, 50, 108, 50);
  g.closePath();
}

export function drawHand(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const st = handState(lt);
  if (st.visible <= 0.01) return;
  const fp = fingerPose(st.grip, st.splay);

  g.save();
  g.globalAlpha = st.visible;
  g.translate(KNOB.x + st.x, KNOB.y + st.y);

  // Tight contact shadow.
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.8)';
  g.shadowBlur = 9;
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.beginPath();
  g.ellipse(82, 38, 60, 30, -0.35, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(18, 16, 38, 24, -0.25, 0, TAU);
  g.fill();
  g.restore();

  // Forearm / sleeve beyond the wrist, cut by the bottom of the panel.
  g.save();
  const sleeve = [
    {x: 102, y: 42}, {x: 138, y: 60}, {x: 190, y: 114},
    {x: 166, y: 152}, {x: 104, y: 104}, {x: 84, y: 70},
  ];
  g.beginPath();
  g.moveTo(sleeve[0].x, sleeve[0].y);
  for (let i = 1; i < sleeve.length; i++) g.lineTo(sleeve[i].x, sleeve[i].y);
  g.closePath();
  const sleeveG = g.createLinearGradient(84, 44, 190, 150);
  sleeveG.addColorStop(0, '#3A3A2C');
  sleeveG.addColorStop(0.45, '#222017');
  sleeveG.addColorStop(1, '#090806');
  g.fillStyle = sleeveG;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 1;
  g.stroke();

  // Wrist skin between the palm and the cuff.
  const wrist = [
    {x: 92, y: 40}, {x: 110, y: 50}, {x: 120, y: 76},
    {x: 98, y: 82}, {x: 80, y: 62}, {x: 76, y: 48},
  ];
  g.beginPath();
  g.moveTo(wrist[0].x, wrist[0].y);
  for (let i = 1; i < wrist.length; i++) g.lineTo(wrist[i].x, wrist[i].y);
  g.closePath();
  const wristG = g.createLinearGradient(72, 40, 120, 82);
  wristG.addColorStop(0, '#514634');
  wristG.addColorStop(0.5, '#34281B');
  wristG.addColorStop(1, '#17100A');
  g.fillStyle = wristG;
  g.fill();

  // Cuff band.
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 15;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(84, 72);
  g.lineTo(118, 56);
  g.stroke();
  g.strokeStyle = '#2D2A20';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(84, 72);
  g.lineTo(118, 56);
  g.stroke();
  g.strokeStyle = 'rgba(214,161,104,0.30)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(80, 66);
  g.lineTo(114, 50);
  g.stroke();
  g.strokeStyle = 'rgba(140,255,182,0.20)';
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(88, 78);
  g.lineTo(122, 62);
  g.stroke();
  g.restore();

  // Back of the hand / palm.
  g.save();
  const palmG = g.createLinearGradient(36, -20, 116, 60);
  palmG.addColorStop(0, '#4F5540');
  palmG.addColorStop(0.22, '#3F3626');
  palmG.addColorStop(0.55, '#2C2217');
  palmG.addColorStop(0.86, '#1A120C');
  palmG.addColorStop(1, '#0B0805');
  g.fillStyle = palmG;
  palmPath(g);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.52)';
  g.lineWidth = 1.2;
  g.lineJoin = 'round';
  g.stroke();

  // Knuckle arc and tendons.
  g.strokeStyle = 'rgba(0,0,0,0.30)';
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(54, -6);
  g.quadraticCurveTo(78, -16, 106, -2);
  g.moveTo(58, 12);
  g.quadraticCurveTo(80, 4, 104, 14);
  g.moveTo(62, 28);
  g.quadraticCurveTo(84, 20, 108, 30);
  g.stroke();
  g.strokeStyle = 'rgba(228,255,226,0.13)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(56, -8);
  g.quadraticCurveTo(80, -18, 106, -4);
  g.stroke();
  g.restore();

  // Curled middle / ring / little fingers hanging under the palm.
  g.save();
  const folds = [
    [{x: 64, y: 38}, {x: 56, y: 54}, {x: 62, y: 66}, 12.8],
    [{x: 80, y: 42}, {x: 76, y: 58}, {x: 84, y: 70}, 12.8],
    [{x: 96, y: 42}, {x: 94, y: 57}, {x: 101, y: 67}, 11.8],
  ];
  for (const f of folds) {
    capsule(g, f[0], f[1], f[3] + 3, 'rgba(0,0,0,0.55)');
    capsule(g, f[1], f[2], f[3] + 1.5, 'rgba(0,0,0,0.45)');
    capsule(g, f[0], f[1], f[3], '#2A2015');
    capsule(g, f[1], f[2], f[3] * 0.9, '#241B12');
    offsetLine(g, f[0], f[1], -f[3] * 0.45, 'rgba(140,255,182,0.18)', 1.0);
    offsetLine(g, f[1], f[2], f[3] * 0.42, 'rgba(217,154,98,0.20)', 0.9);
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.arc(f[1].x, f[1].y, f[3] * 0.55, 2.0, 5.2);
    g.stroke();
  }
  g.restore();

  // Index finger over the top of the knob.
  g.save();
  drawFinger(g, fp.i0, fp.i1, 15.0, '#3A2E1F', 'top');
  drawFinger(g, fp.i1, fp.i2, 12.0, '#34291B', 'top');
  g.fillStyle = '#453724';
  g.beginPath();
  g.arc(fp.i1.x, fp.i1.y, 6.8, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.38)';
  g.lineWidth = 1.0;
  g.beginPath();
  g.arc(fp.i1.x, fp.i1.y, 6.8, 2.2, 5.8);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.30)';
  g.beginPath();
  g.arc(fp.i0.x - 2, fp.i0.y + 2, 7.4, 2.4, 5.6);
  g.stroke();
  g.fillStyle = 'rgba(236,255,226,0.22)';
  g.beginPath();
  g.ellipse(fp.i2.x + 1, fp.i2.y - 2, 4.2, 2.9, -0.4, 0, TAU);
  g.fill();
  g.restore();

  // Thumb under the lower-left of the knob.
  g.save();
  drawFinger(g, fp.t0, fp.t1, 17.5, '#3E3120', 'right');
  drawFinger(g, fp.t1, fp.t2, 14.6, '#372A1B', 'right');
  g.fillStyle = '#443522';
  g.beginPath();
  g.arc(fp.t1.x, fp.t1.y, 7.6, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.40)';
  g.lineWidth = 1.0;
  g.beginPath();
  g.arc(fp.t1.x, fp.t1.y, 7.6, 2.0, 5.6);
  g.stroke();
  g.fillStyle = 'rgba(236,255,226,0.18)';
  g.beginPath();
  g.ellipse(fp.t2.x - 1, fp.t2.y - 1, 4.5, 3.0, -0.2, 0, TAU);
  g.fill();
  g.restore();

  // Screen-light and room-light rims.
  g.save();
  g.strokeStyle = 'rgba(140,255,182,0.34)';
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(104, 48);
  g.quadraticCurveTo(120, 34, 116, 6);
  g.quadraticCurveTo(110, -16, 84, -18);
  g.stroke();
  g.strokeStyle = 'rgba(217,154,98,0.30)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(82, 50);
  g.quadraticCurveTo(100, 50, 108, 50);
  g.stroke();
  g.restore();

  g.restore();
}

export {KNOB};
