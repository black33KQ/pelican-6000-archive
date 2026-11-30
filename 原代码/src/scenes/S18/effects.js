// S18 · VHS / CRT overlay.
//
// Drawn last, inside the plate clip, over both background and rider. Everything
// is a pure function of localT / localX and fixed hashes; alpha is deliberately
// low so the freeze frame stays crisp.
import {
  W, H, C, SEED, TAU, clamp01, clamp, hashUnit, rgba, mix,
} from './palette.js';
import {line, star4} from './draw.js';
import {
  localOf, xOf, glitchAtX, frameStep, trackingY, vhsStrength,
} from './motion.js';

function scanlines(g, t) {
  g.save();
  for (let y = 0; y < H; y += 4) {
    g.globalAlpha = y % 8 === 0 ? 0.045 : 0.028;
    g.fillStyle = C.black;
    g.fillRect(0, y, W, 1.1);
  }
  // a slow bright scanline (the CRT refresh) that never reads as a hard bar
  const sy = (t * 73) % (H + 60) - 30;
  g.globalAlpha = 0.022;
  g.fillStyle = C.cyanHot;
  g.fillRect(0, sy, W, 6);
  g.restore();
}

function chromaticEdges(g, strength) {
  const a = 0.06 * strength;
  line(g, {x: 0, y: 2}, {x: W, y: 2}, rgba(C.magenta, a), 1.5, 1);
  line(g, {x: 0, y: H - 2}, {x: W, y: H - 2}, rgba(C.cyan, a * 0.9), 1.5, 1);
  line(g, {x: 1, y: 0}, {x: 1, y: H}, rgba(C.cyan, a * 0.45), 1.2, 1);
  line(g, {x: W - 1, y: 0}, {x: W - 1, y: H}, rgba(C.magenta, a * 0.55), 1.2, 1);
}

function trackingBand(g, t, glitch) {
  const y = trackingY(t);
  const h = 54 + 40 * glitch;
  if (y + h < -80 || y > H + 80) return;
  const strength = 0.22 + 0.7 * glitch;
  g.save();
  g.beginPath();
  g.rect(0, y, W, h);
  g.clip();
  // darken / lift the whole band
  g.globalAlpha = 0.1 * strength;
  g.fillStyle = C.black;
  g.fillRect(0, y, W, h);
  // horizontal slices with little offsets
  const step = frameStep(t, 24);
  for (let i = 0; i < 11; i++) {
    const yy = y + i * (h / 11);
    const dx = (hashUnit(SEED.vhs, step, i + 1) - 0.5) * (26 + 42 * glitch) * strength;
    const w = 110 + hashUnit(SEED.vhs, step, i + 31) * (W - 110);
    const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.magentaHot : C.white;
    g.globalAlpha = (0.018 + 0.05 * hashUnit(SEED.vhs, step, i + 61)) * strength;
    g.fillStyle = col;
    g.fillRect(dx, yy, w, h / 11 + 1.2);
  }
  // a bright tear line at the band's top
  g.globalAlpha = 0.12 * strength;
  g.fillStyle = C.white;
  g.fillRect(0, y + 2, W, 1.2);
  g.globalAlpha = 0.06 * strength;
  g.fillStyle = C.magenta;
  g.fillRect(0, y + 4, W, 3);
  g.restore();
}

function dropouts(g, t, glitch) {
  if (glitch < 0.08) return;
  const step = frameStep(t, 24);
  const n = 5 + Math.floor(glitch * 7);
  for (let i = 0; i < n; i++) {
    const x = hashUnit(SEED.vhs, step, i + 101) * W;
    const y = 8 + hashUnit(SEED.vhs, step, i + 151) * (H - 20);
    const len = 3 + hashUnit(SEED.vhs, step, i + 201) * 26;
    const a = (0.05 + 0.12 * glitch) * (0.4 + hashUnit(SEED.vhs, step, i + 251));
    line(g, {x, y}, {x: x + len, y}, rgba(i % 2 ? C.cyanHot : C.white, a), i % 3 === 0 ? 1.8 : 0.9, 1);
  }
}

function pixelSnow(g, t, glitch) {
  const step = frameStep(t, 24);
  const n = 26 + Math.floor(glitch * 32);
  for (let i = 0; i < n; i++) {
    const x = hashUnit(SEED.vhs, step, i + 301) * W;
    const y = hashUnit(SEED.vhs, step, i + 401) * H;
    const a = (0.03 + 0.1 * hashUnit(SEED.vhs, step, i + 451)) * (0.4 + 0.8 * glitch);
    g.save();
    g.globalAlpha = clamp01(a);
    g.fillStyle = i % 4 === 0 ? C.cyanHot : i % 4 === 1 ? C.magentaPale : C.white;
    g.fillRect(x, y, 1 + (i % 2) * 1.2, 1);
    g.restore();
  }
}

function headSwitching(g, t, glitch) {
  // the noisy bottom edge of a VHS frame
  g.save();
  g.globalAlpha = 0.32;
  g.fillStyle = C.black;
  g.fillRect(0, H - 14, W, 14);
  const step = frameStep(t, 24);
  for (let i = 0; i < 12; i++) {
    const x = hashUnit(SEED.vhs, step, i + 501) * W;
    const len = 16 + hashUnit(SEED.vhs, step, i + 521) * 80;
    const a = 0.03 + 0.06 * hashUnit(SEED.vhs, step, i + 541) + 0.05 * glitch;
    line(g, {x, y: H - 12 + (i % 3) * 3}, {x: x + len, y: H - 12 + (i % 3) * 3}, rgba(i % 2 ? C.cyanHot : C.white, a), 1.2, 1);
  }
  g.restore();
}

function vignette(g, strength) {
  g.save();
  const grad = g.createRadialGradient(W * 0.5, H * 0.46, 320, W * 0.5, H * 0.5, 960);
  grad.addColorStop(0, 'rgba(5,1,14,0)');
  grad.addColorStop(0.58, rgba(C.black, 0.04 * strength));
  grad.addColorStop(0.84, rgba(C.black, 0.22 * strength));
  grad.addColorStop(1, rgba(C.black, 0.6 * strength));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.restore();
}

export function drawVhsOverlay(g, ctx) {
  const t = localOf(ctx);
  const x = xOf(ctx);
  const glitch = glitchAtX(x, t);
  const strength = vhsStrength(x);

  scanlines(g, t);
  trackingBand(g, t, glitch);
  dropouts(g, t, glitch);
  pixelSnow(g, t, glitch);
  headSwitching(g, t, glitch);
  chromaticEdges(g, strength);
  vignette(g, strength);

  // a tiny camcorder REC dot, no text; it blinks on the beat.
  const rec = 0.4 + 0.6 * Math.pow(Math.max(0, Math.cos(t * Math.PI)), 4);
  const rx = W - 62;
  const ry = 46;
  g.save();
  g.globalAlpha = 0.22 * rec;
  g.fillStyle = C.magenta;
  g.beginPath();
  g.arc(rx, ry, 12, 0, TAU);
  g.fill();
  g.globalAlpha = 0.8 * rec;
  g.fillStyle = '#FF3B6B';
  g.beginPath();
  g.arc(rx, ry, 3.4, 0, TAU);
  g.fill();
  g.globalAlpha = 0.45;
  g.strokeStyle = rgba(C.white, 0.6);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(rx + 9, ry - 4);
  g.lineTo(rx + 23, ry - 4);
  g.moveTo(rx + 9, ry + 4);
  g.lineTo(rx + 17, ry + 4);
  g.stroke();
  g.restore();

  // rare four-point tape glint
  if (glitch > 0.9) {
    star4(g, 330 + 260 * hashUnit(SEED.vhs, frameStep(t, 24), 601), 230, 3.5, C.white, 0.16 * glitch);
  }
  return 'S18/vhs';
}

export default drawVhsOverlay;
