// S19 · foreground: the "beauty filter" grade inside the glass, the screen-edge
// glow that reacts to the rider's position, the like/heart storm and the flashes.
//
// Everything is a pure function of localT / localX and a fixed integer hash.
import {C, FONT, L} from './palette.js';
import {
  TAU, bell, clamp, clamp01, hash01, pulse, smoothstep, window01,
} from './mathx.js';
import {
  circle, heartPath, linGrad, radGrad, roundRect, roundRectPath, sparkPath, text,
} from './draw.js';

const S = L.screen;

const HEARTS = Object.freeze(Array.from({length: 15}, (_, i) => ({
  x: 1048 + hash01(i, 81) * 400,
  ph: hash01(i, 82),
  sp: 0.11 + hash01(i, 83) * 0.16,
  size: 4.4 + hash01(i, 84) * 6.2,
  sway: 7 + hash01(i, 85) * 26,
  warm: i % 4 !== 3,
})));

const BURST = Object.freeze(Array.from({length: 26}, (_, i) => ({
  ang: -Math.PI * 0.5 + (hash01(i, 91) - 0.5) * 1.9,
  v: 130 + hash01(i, 92) * 210,
  size: 5 + hash01(i, 93) * 8,
  delay: (i % 7) * 0.045,
  warm: i % 5 !== 4,
})));

/** Screen-space filter: duotone wash, scanlines, grain and vignette. */
export function drawScreenGrade(g, localT) {
  g.save();
  roundRectPath(g, S.x, S.y, S.w, S.h, S.r);
  g.clip();

  g.fillStyle = linGrad(g, S.x, S.y, S.x + S.w, S.y + S.h, [
    [0, 'rgba(255,62,154,0.070)'],
    [0.48, 'rgba(120,60,200,0.018)'],
    [1, 'rgba(79,232,255,0.058)'],
  ]);
  g.fillRect(S.x, S.y, S.w, S.h);

  // Scanlines, batched into one path.
  g.save();
  g.globalAlpha *= 0.045;
  g.fillStyle = '#04020A';
  g.beginPath();
  for (let y = S.y; y < S.y + S.h; y += 5) g.rect(S.x, y, S.w, 1.1);
  g.fill();
  g.restore();

  // Moving grain (deterministic offset, 64 motes).
  g.save();
  g.globalAlpha *= 0.35;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath();
  for (let i = 0; i < 64; i++) {
    const gx = S.x + hash01(i, 101) * S.w;
    const gy = S.y + ((hash01(i, 102) * S.h + localT * 37) % S.h);
    g.rect(gx, gy, 0.9, 1.4);
  }
  g.fill();
  g.restore();

  // Vignette.
  g.fillStyle = radGrad(g, S.x + S.w / 2, S.y + S.h * 0.52, 240, 620, [
    [0, 'rgba(0,0,0,0)'],
    [0.66, 'rgba(4,2,10,0.08)'],
    [1, 'rgba(4,2,10,0.38)'],
  ]);
  g.fillRect(S.x, S.y, S.w, S.h);

  // A soft top-light bloom on the double-tap beat.
  const beat = pulse(localT, 4.0, 0.42);
  if (beat > 0.01) {
    g.globalAlpha *= beat * 0.45;
    g.fillStyle = radGrad(g, 750, 560, 40, 420, [
      [0, 'rgba(255,120,190,0.30)'],
      [1, 'rgba(255,62,154,0)'],
    ]);
    g.fillRect(S.x, S.y, S.w, S.h);
  }
  g.restore();
}

/** Edge glow + the ripple left behind when the rider punches through the glass. */
export function drawEdgeEnergy(g, localT, localX) {
  const x = Number.isFinite(localX) ? localX : 750;
  const nearL = bell(x, S.x, 110);
  const nearR = bell(x, S.x + S.w, 110);
  g.save();
  roundRectPath(g, S.x - 2, S.y - 2, S.w + 4, S.h + 4, S.r + 1);
  g.clip();

  // Static inner edge light.
  for (let side = 0; side < 2; side++) {
    const ex = side === 0 ? S.x : S.x + S.w;
    const near = side === 0 ? nearL : nearR;
    const dir = side === 0 ? 1 : -1;
    g.fillStyle = linGrad(g, ex, 0, ex + dir * 26, 0, [
      [0, 'rgba(79,232,255,' + (0.20 + near * 0.55).toFixed(3) + ')'],
      [0.35, 'rgba(255,62,154,' + (0.10 + near * 0.25).toFixed(3) + ')'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.fillRect(side === 0 ? ex : ex - 26, S.y, 26, S.h);
    g.globalAlpha *= 0.9;
    g.fillStyle = 'rgba(210,250,255,' + (0.18 + near * 0.5).toFixed(3) + ')';
    g.fillRect(ex - (side === 0 ? 0 : 1.4), S.y, 1.4, S.h);
    g.globalAlpha /= 0.9;
  }

  // Entry ripple just inside the left edge.
  const entry = clamp01(1 - (x - S.x) / 170) * (x >= S.x ? 1 : 0);
  if (entry > 0.01) {
    g.save();
    g.globalAlpha *= entry * 0.8;
    g.fillStyle = linGrad(g, S.x, 0, S.x + 60, 0, [
      [0, 'rgba(200,255,255,0.55)'],
      [1, 'rgba(200,255,255,0)'],
    ]);
    g.fillRect(S.x, S.y, 60, S.h);
    g.strokeStyle = 'rgba(220,255,255,0.7)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(S.x, 640, 26 + (1 - entry) * 60, -1.2, 1.2);
    g.stroke();
    g.restore();
  }

  // Exit break: a vertical fracture just past the right edge.
  const exit = clamp01(1 - (x - (S.x + S.w)) / 190) * (x >= S.x + S.w ? 1 : 0);
  if (exit > 0.01) {
    g.save();
    g.globalAlpha *= exit * 0.95;
    const ex = S.x + S.w;
    g.fillStyle = linGrad(g, ex, 0, ex - 74, 0, [
      [0, 'rgba(255,214,240,0.6)'],
      [0.4, 'rgba(255,62,154,0.28)'],
      [1, 'rgba(255,62,154,0)'],
    ]);
    g.fillRect(ex - 74, S.y, 74, S.h);
    g.strokeStyle = 'rgba(255,240,250,0.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(ex - 2, S.y + 120);
    g.lineTo(ex + 4, S.y + 330);
    g.lineTo(ex - 3, S.y + 520);
    g.lineTo(ex + 2, S.y + 760);
    g.lineTo(ex - 1, S.y + 900);
    g.stroke();
    g.strokeStyle = 'rgba(79,232,255,0.55)';
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  }
  g.restore();
}

/** Hearts rising along the right wall + the 4.0 s double-tap burst. */
export function drawHearts(g, localT, localX) {
  const t = clamp(Number.isFinite(localT) ? localT : 0, 0, 9);
  g.save();

  // Ambient stream.
  for (let i = 0; i < HEARTS.length; i++) {
    const h = HEARTS[i];
    const p = (t * h.sp + h.ph) % 1;
    const y = 930 - p * 830;
    const x = h.x + Math.sin(p * 7.4 + i * 1.3) * h.sway;
    const a = Math.sin(p * Math.PI) * 0.5;
    if (a <= 0.01) continue;
    g.save();
    g.globalAlpha *= a;
    g.translate(x, y);
    g.rotate(Math.sin(p * 5 + i) * 0.32);
    heartPath(g, 0, 0, h.size);
    g.fillStyle = h.warm ? 'rgba(255,90,165,0.85)' : 'rgba(120,235,255,0.8)';
    g.fill();
    g.restore();
  }

  // Double-tap burst from the heart centre at 4.0 s.
  for (let i = 0; i < BURST.length; i++) {
    const b = BURST[i];
    const age = t - (3.88 + b.delay);
    if (age <= 0 || age > 1.7) continue;
    const life = 1 - age / 1.7;
    const x = 750 + Math.cos(b.ang) * b.v * age * 0.92;
    const y = 632 + Math.sin(b.ang) * b.v * age + 168 * age * age;
    g.save();
    g.globalAlpha *= life * 0.9;
    g.translate(x, y);
    g.rotate(Math.sin(i * 2.1 + age * 4) * 0.5);
    heartPath(g, 0, 0, b.size * (0.7 + life * 0.5));
    g.fillStyle = b.warm ? 'rgba(255,74,158,0.92)' : 'rgba(140,240,255,0.85)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }

  // A second, small puff when the rider breaks the right edge.
  const exitPulse = window01(t, 5.58, 6.2, 0.1);
  if (exitPulse > 0.01) {
    for (let i = 0; i < 9; i++) {
      const age = t - 5.6 - i * 0.045;
      if (age <= 0 || age > 1.2) continue;
      const life = 1 - age / 1.2;
      const x = S.x + S.w + (hash01(i, 111) - 0.3) * 120 + age * 60;
      const y = 760 - hash01(i, 112) * 420 - age * 130;
      g.save();
      g.globalAlpha *= life * exitPulse * 0.8;
      heartPath(g, x, y, 4.5 + hash01(i, 113) * 5);
      g.fillStyle = i % 2 === 0 ? 'rgba(255,120,190,0.9)' : 'rgba(150,240,255,0.8)';
      g.fill();
      g.restore();
    }
  }

  // Sparkle accents on the beat.
  const beat = pulse(t, 4.0, 0.22);
  if (beat > 0.01) {
    for (let i = 0; i < 7; i++) {
      const x = 540 + hash01(i, 121) * 420;
      const y = 380 + hash01(i, 122) * 380;
      g.save();
      g.globalAlpha *= beat * (0.45 + 0.3 * hash01(i, 123));
      g.beginPath();
      sparkPath(g, x, y, 4 + hash01(i, 124) * 7, 0.24);
      g.fillStyle = i % 2 === 0 ? 'rgba(255,210,235,0.95)' : 'rgba(190,250,255,0.9)';
      g.fill();
      g.restore();
    }
  }
  g.restore();
}

/** One diagonal glass glare + a specular hairline, over the whole screen. */
export function drawGlass(g, localT) {
  g.save();
  roundRectPath(g, S.x, S.y, S.w, S.h, S.r);
  g.clip();
  g.globalAlpha *= 0.05;
  g.fillStyle = linGrad(g, S.x, S.y, S.x + S.w * 0.9, S.y + S.h, [
    [0, 'rgba(255,255,255,0)'],
    [0.42, 'rgba(230,246,255,0.9)'],
    [0.5, 'rgba(230,246,255,0)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.beginPath();
  g.moveTo(S.x + 54, S.y);
  g.lineTo(S.x + 168, S.y);
  g.lineTo(S.x + 300, S.y + S.h);
  g.lineTo(S.x + 186, S.y + S.h);
  g.closePath();
  g.fill();

  // Very fine glass edge.
  g.globalAlpha = 0.3;
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 0.8;
  roundRectPath(g, S.x + 1.6, S.y + 1.6, S.w - 3.2, S.h - 3.2, S.r - 1);
  g.stroke();
  g.restore();
}

/** Short full-panel flashes on the two structural beats. */
export function drawFlashes(g, localT) {
  const a = pulse(localT, 4.0, 0.10) * 0.10 + pulse(localT, 5.6, 0.08) * 0.07;
  if (a <= 0.002) return;
  g.save();
  g.globalAlpha *= a;
  g.fillStyle = linGrad(g, 0, 0, L.W, L.H, [
    [0, 'rgba(255,240,250,0.9)'],
    [0.5, 'rgba(255,150,210,0.4)'],
    [1, 'rgba(150,240,255,0.7)'],
  ]);
  g.fillRect(0, 0, L.W, L.H);
  g.restore();
}
