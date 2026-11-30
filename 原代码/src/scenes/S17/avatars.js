// S17 · original pixel avatars and the tiny "recently received GIF" thumbnail.
// All portraits are invented animal/tool characters; no real mascot is copied.
import {C, FONT_NUM, fillRect, strokeRect, text, rgba} from './palette.js';

function block(g, x, y, u, cx, cy, cw, ch, color) {
  g.fillStyle = color;
  g.fillRect(x + cx * u, y + cy * u, cw * u + 0.25, ch * u + 0.25);
}

const AVATAR_BG = Object.freeze({
  gull: '#2F6D86',
  duck: '#4B7A3E',
  cat: '#2B2C48',
  dog: '#7A4E2E',
  toaster: '#8A5A28',
  frog: '#2E6E5A',
});

/**
 * Draw a 14x14-unit pixel portrait. kind: gull/duck/cat/dog/toaster/frog.
 */
export function drawAvatar(g, kind, x, y, size, opts = {}) {
  const u = size / 14;
  const bg = AVATAR_BG[kind] ?? '#3A5566';
  const {selected = false, dim = false} = opts;
  g.save();
  if (dim) g.globalAlpha *= 0.55;
  fillRect(g, x, y, size, size, C.riderInk);
  fillRect(g, x + u * 0.5, y + u * 0.5, size - u, size - u, bg);
  // dithered corner light
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4 - i; j++) {
      if ((i + j) % 2 === 0) block(g, x, y, u, 1 + j, 1 + i, 1, 1, rgba('#FFFFFF', 0.08));
    }
  }
  if (kind === 'gull') {
    block(g, x, y, u, 3, 4, 8, 6, C.body0);
    block(g, x, y, u, 4, 3, 6, 2, C.body1);
    block(g, x, y, u, 2, 6, 2, 3, C.body1);
    block(g, x, y, u, 9, 5, 3, 2, C.beak0);
    block(g, x, y, u, 11, 6, 2, 1, C.beak1);
    block(g, x, y, u, 12, 6, 1, 1, C.beak3);
    block(g, x, y, u, 7, 5, 1, 2, C.riderInk);
    block(g, x, y, u, 8, 5, 1, 1, '#FFFFFF');
    block(g, x, y, u, 9, 8, 2, 2, C.pouch1);
    block(g, x, y, u, 5, 10, 5, 1, C.body2);
  } else if (kind === 'duck') {
    block(g, x, y, u, 3, 4, 8, 7, '#F2D24E');
    block(g, x, y, u, 4, 3, 5, 2, '#F8E27A');
    block(g, x, y, u, 10, 5, 3, 2, C.beak1);
    block(g, x, y, u, 12, 6, 1, 1, C.beak2);
    block(g, x, y, u, 6, 5, 1, 2, C.riderInk);
    block(g, x, y, u, 7, 5, 1, 1, '#FFFFFF');
    block(g, x, y, u, 3, 9, 2, 2, '#D8A61C');
  } else if (kind === 'cat') {
    block(g, x, y, u, 3, 4, 8, 7, '#8E8FA6');
    block(g, x, y, u, 3, 2, 2, 3, '#8E8FA6');
    block(g, x, y, u, 9, 2, 2, 3, '#8E8FA6');
    block(g, x, y, u, 4, 3, 1, 1, '#C9A9B6');
    block(g, x, y, u, 9, 3, 1, 1, '#C9A9B6');
    block(g, x, y, u, 5, 6, 1, 2, '#F2C14E');
    block(g, x, y, u, 8, 6, 1, 2, '#F2C14E');
    block(g, x, y, u, 6, 8, 2, 1, C.riderInk);
    block(g, x, y, u, 4, 9, 1, 1, '#D8A61C');
    block(g, x, y, u, 9, 9, 1, 1, '#D8A61C');
  } else if (kind === 'dog') {
    block(g, x, y, u, 3, 3, 8, 8, '#C98B4E');
    block(g, x, y, u, 2, 4, 2, 4, '#8E5A2E');
    block(g, x, y, u, 10, 4, 2, 4, '#8E5A2E');
    block(g, x, y, u, 5, 6, 1, 1, C.riderInk);
    block(g, x, y, u, 8, 6, 1, 1, C.riderInk);
    block(g, x, y, u, 6, 7, 2, 2, C.riderInk);
    block(g, x, y, u, 6, 9, 2, 1, '#E8768A');
    block(g, x, y, u, 4, 11, 6, 1, C.body1);
  } else if (kind === 'toaster') {
    block(g, x, y, u, 3, 5, 8, 6, '#C9C6BE');
    block(g, x, y, u, 3, 4, 8, 1, '#EDEAE2');
    block(g, x, y, u, 4, 5, 2, 1, '#5A5650');
    block(g, x, y, u, 8, 5, 2, 1, '#5A5650');
    block(g, x, y, u, 5, 4, 1, 1, '#A8702E');
    block(g, x, y, u, 8, 4, 1, 1, '#A8702E');
    block(g, x, y, u, 9, 8, 1, 2, '#C0392B');
    block(g, x, y, u, 4, 9, 5, 1, '#8A857C');
    block(g, x, y, u, 3, 11, 1, 1, C.riderInk);
    block(g, x, y, u, 10, 11, 1, 1, C.riderInk);
  } else if (kind === 'pelican') {
    block(g, x, y, u, 3, 4, 8, 7, C.body1);
    block(g, x, y, u, 4, 3, 6, 2, C.body0);
    block(g, x, y, u, 10, 4, 3, 2, C.beak1);
    block(g, x, y, u, 12, 5, 1, 1, C.beak2);
    block(g, x, y, u, 9, 6, 2, 2, C.pouch1);
    block(g, x, y, u, 6, 5, 1, 2, C.riderInk);
    block(g, x, y, u, 7, 5, 1, 1, '#FFFFFF');
    block(g, x, y, u, 4, 10, 6, 1, C.body2);
    // little teal cap
    block(g, x, y, u, 3, 3, 8, 1, '#2F7A8A');
    block(g, x, y, u, 3, 3, 2, 2, '#2F7A8A');
    block(g, x, y, u, 10, 3, 2, 1, '#57E0C0');
  } else if (kind === 'frog') {
    block(g, x, y, u, 3, 5, 8, 6, '#63B060');
    block(g, x, y, u, 3, 3, 3, 3, '#63B060');
    block(g, x, y, u, 8, 3, 3, 3, '#63B060');
    block(g, x, y, u, 4, 4, 1, 1, C.riderInk);
    block(g, x, y, u, 9, 4, 1, 1, C.riderInk);
    block(g, x, y, u, 5, 8, 4, 1, '#2F5D46');
    block(g, x, y, u, 3, 9, 2, 1, '#4E8A5A');
    block(g, x, y, u, 9, 9, 2, 1, '#4E8A5A');
  }
  // glossy corner + inner border
  fillRect(g, x + u * 0.6, y + u * 0.6, u * 0.8, u * 0.8, rgba('#FFFFFF', 0.3));
  strokeRect(g, x + u, y + u, size - u * 2, size - u * 2, rgba('#000000', 0.45), u * 0.35);
  g.restore();
  return {x, y, size, selected};
}

/**
 * Small "recently received GIF" card: dusk sky, pixel sun, hills, a black pelican
 * on a bicycle silhouette and a tiny GIF corner badge. All original, 24-colour.
 */
export function drawMiniGif(g, x, y, w, h) {
  g.save();
  // frame
  fillRect(g, x, y, w, h, C.riderInk);
  fillRect(g, x + 2, y + 2, w - 4, h - 4, C.gifSky2);
  const skyTop = y + 2;
  const skyH = h * 0.54;
  const bands = [C.gifSky0, C.gifSky1, C.gifSky2, C.gifSky3, C.gifSky4, C.gifSky5];
  for (let i = 0; i < bands.length; i++) {
    const by = skyTop + (skyH * i) / bands.length;
    fillRect(g, x + 2, by, w - 4, skyH / bands.length + 1, bands[i]);
  }
  // dither seam between sky bands
  for (let i = 1; i < bands.length; i++) {
    const by = skyTop + (skyH * i) / bands.length;
    for (let bx = x + 3; bx < x + w - 3; bx += 6) {
      const flip = ((bx / 6 + i) % 2) | 0;
      fillRect(g, bx, by - 3, 6, 3, flip ? bands[i] : bands[i - 1]);
    }
  }
  // sun
  fillRect(g, x + w * 0.66, skyTop + h * 0.14, w * 0.18, h * 0.18, C.gifSun2);
  fillRect(g, x + w * 0.69, skyTop + h * 0.17, w * 0.12, h * 0.12, C.gifSun);
  // far hills
  fillRect(g, x + 2, y + h * 0.55, w - 4, h * 0.12, C.gifFar);
  for (let bx = x + 2; bx < x + w - 4; bx += 18) {
    const peak = h * 0.08 + ((bx / 18) % 3) * 6;
    fillRect(g, bx, y + h * 0.55 - peak, 18, peak, C.gifFar2);
  }
  // mid + grass
  fillRect(g, x + 2, y + h * 0.64, w - 4, h * 0.1, C.gifMid);
  fillRect(g, x + 2, y + h * 0.72, w - 4, h * 0.28 - 2, C.gifGrass1);
  for (let bx = x + 4; bx < x + w - 4; bx += 11) {
    fillRect(g, bx, y + h * 0.7, 3, h * 0.06, C.gifGrass2);
  }
  // path
  fillRect(g, x + 2, y + h * 0.84, w - 4, h * 0.09, C.gifPath1);
  for (let bx = x + 5; bx < x + w - 5; bx += 17) {
    fillRect(g, bx, y + h * 0.87, 4, 2, C.gifPath0);
  }
  // tiny bike + pelican silhouette
  const cx = x + w * 0.49;
  const gy = y + h * 0.91;
  const s = Math.max(0.55, w / 120);
  g.strokeStyle = C.riderInk;
  g.lineWidth = Math.max(1.4, 2.2 * s);
  g.beginPath();
  g.arc(cx - 13 * s, gy - 6 * s, 7 * s, 0, Math.PI * 2);
  g.moveTo(cx + 13 * s + 7 * s, gy - 6 * s);
  g.arc(cx + 13 * s, gy - 6 * s, 7 * s, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 13 * s, gy - 6 * s);
  g.lineTo(cx - 3 * s, gy - 6 * s);
  g.lineTo(cx + 1 * s, gy - 17 * s);
  g.lineTo(cx + 10 * s, gy - 17 * s);
  g.lineTo(cx + 13 * s, gy - 6 * s);
  g.stroke();
  // body + head + beak
  fillRect(g, cx - 5 * s, gy - 27 * s, 12 * s, 9 * s, C.riderInk);
  fillRect(g, cx + 4 * s, gy - 31 * s, 6 * s, 6 * s, C.riderInk);
  fillRect(g, cx + 9 * s, gy - 30 * s, 7 * s, 2.4 * s, C.beak1);
  fillRect(g, cx + 6 * s, gy - 24 * s, 4 * s, 3 * s, C.pouch1);
  // GIF badge
  fillRect(g, x + w - 30, y + 6, 24, 13, C.riderInk);
  text(g, 'GIF', x + w - 18, y + 16, {
    font: 'bold 9px ' + FONT_NUM,
    fill: '#FFFFFF',
    align: 'center',
  });
  strokeRect(g, x + 1, y + 1, w - 2, h - 2, rgba('#FFFFFF', 0.25), 1);
  g.restore();
}
