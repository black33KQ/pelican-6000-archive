// S14 · the nitrate print: gate weave, grain, scratches, dust, hair, flicker
// and the round iris vignette. Every layer is a pure function of localT and a
// seeded generator; nothing accumulates between frames.
import {TAU, finite, rngFor, staticRng, wobble} from './motion.js';

function grainPass(g, rng, count, color, alpha, wMin, wMax, hMin, hMax) {
  g.fillStyle = color;
  g.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const x = rng() * 1500;
    const y = rng() * 1000;
    const w = wMin + rng() * (wMax - wMin);
    const h = hMin + rng() * (hMax - hMin);
    g.fillRect(x, y, w, h);
  }
}

function drawBlotches(g, t) {
  const rng = staticRng('emulsion');
  g.save();
  for (let i = 0; i < 2; i++) {
    const x = 90 + rng() * 1320;
    const y = 120 + rng() * 760;
    const rx = 90 + rng() * 160;
    const ry = 60 + rng() * 120;
    const a = 0.05 + rng() * 0.035;
    const grad = g.createRadialGradient(x, y, 4, x, y, rx);
    grad.addColorStop(0, 'rgba(3,6,8,' + a.toFixed(3) + ')');
    grad.addColorStop(0.6, 'rgba(3,6,8,' + (a * 0.5).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(3,6,8,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x + Math.sin(t * 0.11 + i) * 5, y, rx, ry, 0.4 + i * 0.7, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawScratches(g, rng) {
  g.save();
  g.lineCap = 'butt';
  const specs = [
    {w: 1.8, a: 0.17, pale: true},
    {w: 0.9, a: 0.12, pale: true},
    {w: 1.3, a: 0.16, pale: false},
    {w: 0.7, a: 0.1, pale: true},
    {w: 1.1, a: 0.13, pale: false},
  ];
  for (const s of specs) {
    const x = 30 + rng() * 1440;
    const top = -30 + rng() * 120;
    const bottom = 870 + rng() * 180;
    g.strokeStyle = s.pale ? 'rgba(220,236,234,0.8)' : 'rgba(2,4,6,0.9)';
    g.globalAlpha = s.a;
    g.lineWidth = s.w;
    g.beginPath();
    let y = top;
    g.moveTo(x, y);
    while (y < bottom) {
      const seg = 40 + rng() * 160;
      const nx = x + (rng() - 0.5) * 3.2;
      g.lineTo(nx, Math.min(bottom, y + seg));
      y += seg;
      if (rng() > 0.72) {
        y += 8 + rng() * 40;
        g.moveTo(x + (rng() - 0.5) * 2, y);
      }
    }
    g.stroke();
  }
  // One fine spark traveling down a scratch.
  g.globalAlpha = 0.5;
  g.strokeStyle = 'rgba(240,250,248,0.8)';
  g.lineWidth = 0.7;
  const sx = 80 + rng() * 1340;
  const sy = 160 + rng() * 640;
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(sx + 0.8, sy + 22 + rng() * 40);
  g.stroke();
  g.restore();
}

function drawDust(g, rng) {
  g.save();
  for (let i = 0; i < 40; i++) {
    const x = rng() * 1500;
    const y = rng() * 1000;
    const r = 0.6 + rng() * 2.2;
    const pale = rng() > 0.45;
    g.fillStyle = pale ? 'rgba(222,238,236,0.55)' : 'rgba(2,4,6,0.85)';
    g.globalAlpha = 0.12 + rng() * 0.3;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawHair(g, t) {
  const q = Math.floor(finite(t, 0));
  const rng = staticRng('hair-' + q);
  g.save();
  g.globalAlpha = 0.26;
  g.strokeStyle = 'rgba(4,7,9,0.9)';
  g.lineWidth = 1.1;
  const edge = Math.floor(rng() * 3);
  const x = edge === 0 ? rng() * 260 : edge === 1 ? 1240 + rng() * 260 : rng() * 1500;
  const y = edge === 2 ? 760 + rng() * 200 : rng() * 260;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + 40 + rng() * 70, y + 30, x - 20 - rng() * 60, y + 90 + rng() * 120, x + 30 + rng() * 80, y + 150 + rng() * 190);
  g.stroke();
  g.globalAlpha = 0.12;
  g.strokeStyle = 'rgba(226,240,238,0.9)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(x + 20, y + 20);
  g.bezierCurveTo(x + 90, y + 70, x - 10, y + 160, x + 50, y + 240);
  g.stroke();
  g.restore();
}

export function drawFilm(g, ctx) {
  const t = finite(ctx?.localT, 0);
  const rng = rngFor(ctx, 'grain-16fps', 16);

  drawBlotches(g, t);

  // Gate weave: the texture layer only, never the set or the rider.
  const dx = (rng() - 0.5) * 1.5;
  const dy = (rng() - 0.5) * 1.2;
  g.save();
  g.translate(dx, dy);
  grainPass(g, rng, 340, 'rgba(4,7,10,0.9)', 0.26, 0.8, 3.4, 0.8, 2.8);
  grainPass(g, rng, 380, 'rgba(214,232,230,0.85)', 0.21, 0.6, 3.0, 0.7, 2.4);
  grainPass(g, rng, 70, 'rgba(186,210,210,0.6)', 0.06, 2, 8, 1.5, 5.5);
  drawDust(g, rng);
  drawScratches(g, rng);
  g.restore();

  drawHair(g, t);

  // Projector flicker: two sealed full-panel washes, 16 fps.
  const flick = rng();
  const warm = 0.004 + 0.01 * flick;
  g.save();
  g.globalAlpha = warm;
  g.fillStyle = 'rgba(210,230,228,1)';
  g.fillRect(0, 0, 1500, 1000);
  g.globalAlpha = 0.006 + 0.012 * (1 - flick);
  g.fillStyle = 'rgba(0,0,0,1)';
  g.fillRect(0, 0, 1500, 1000);
  g.restore();

  // Round iris: a slow breath in the gate, then the heavy corner fall-off.
  const breath = 1 + wobble(t, 0.33, 0.71, 0.4) * 0.012;
  const cx = 752;
  const cy = 476;
  const r0 = 230;
  const r1 = 1120 * breath;
  g.save();
  const iris = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  iris.addColorStop(0, 'rgba(2,4,6,0)');
  iris.addColorStop(0.54, 'rgba(2,4,6,0)');
  iris.addColorStop(0.7, 'rgba(2,4,6,0.1)');
  iris.addColorStop(0.84, 'rgba(2,4,6,0.33)');
  iris.addColorStop(0.94, 'rgba(2,4,6,0.62)');
  iris.addColorStop(1, 'rgba(2,4,6,0.86)');
  g.fillStyle = iris;
  g.fillRect(-40, -40, 1580, 1080);
  // A faint second ring: the lens edge catching the print.
  g.strokeStyle = 'rgba(150,176,178,0.045)';
  g.lineWidth = 26;
  g.beginPath();
  g.arc(cx, cy, r1 * 0.9, 0, TAU);
  g.stroke();
  g.restore();
}

export default drawFilm;
