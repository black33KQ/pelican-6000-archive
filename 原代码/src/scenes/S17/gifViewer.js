// S17 · the retro 256-colour GIF viewer, full-bleed across the bottom of the
// chat window (0..1500 × 452..840). The GIF's ground is exactly GROUND_Y = 840,
// the same line as the composer shelf the rider rides on.
//
// The landscape is a 24-colour dithered dusk: a low sun, layered pixel hills, a
// farmhouse, telegraph poles, grass, a dirt path and fireflies. Mountains / grass
// / path scroll at different parallax rates with ctx.dist; clouds and fireflies
// are stepped at the 10 fps quantised time, which gives the GIF its low frame rate
// without ever quantising the rider or the world.
import {hashUnit} from '../../kit/prng.js';
import {GROUND_Y} from '../../kit/constants.js';
import {
  C, FONT_NUM, FONT_UI, GROUND, MEDIA, SEED, bevel, clamp, clamp01, fillRect,
  hLine, mod, rgba, strokeRect, text, vLine,
} from './palette.js';
import {
  gifFrame, gifProgress, glitchState, localOf, mediaJoltX, qOf, scanAlpha,
} from './time.js';

const SKY_TOP = 464;
const SKY_BOTTOM = 704;
const HORIZON = 704;
const PATH_TOP = 806;

function ditherBand(g, y, h, color, step = 10, duty = 0.5) {
  for (let x = -step; x < 1500 + step; x += step) {
    const k = ((x / step) | 0) % 4;
    if (k < duty * 4) fillRect(g, x, y, step, h, color);
  }
}

function drawSky(g, ctx) {
  const grad = g.createLinearGradient(0, SKY_TOP, 0, SKY_BOTTOM);
  grad.addColorStop(0, C.gifSky0);
  grad.addColorStop(0.18, C.gifSky1);
  grad.addColorStop(0.38, C.gifSky2);
  grad.addColorStop(0.56, C.gifSky3);
  grad.addColorStop(0.72, C.gifSky4);
  grad.addColorStop(0.86, C.gifSky5);
  grad.addColorStop(1, C.gifSky6);
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, SKY_TOP, 1500, SKY_BOTTOM - SKY_TOP);
  g.restore();

  // ordered 256-colour banding: 5 transition strips of 2 rows, 10-unit cells
  const bands = [
    {y: 500, c: C.gifSky1, d: 0.5},
    {y: 556, c: C.gifSky2, d: 0.45},
    {y: 608, c: C.gifSky3, d: 0.5},
    {y: 652, c: C.gifSky4, d: 0.4},
    {y: 684, c: C.gifSky5, d: 0.45},
  ];
  for (const b of bands) {
    ditherBand(g, b.y, 10, rgba(b.c, 0.8), 10, b.d);
    ditherBand(g, b.y + 10, 10, rgba(b.c, 0.45), 10, 1 - b.d);
  }

  // faint vertical scan noise in the sky (palette limitation, not a spotlight)
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(hashUnit(SEED.sky, i, 1) * 1500);
    const h = 8 + Math.floor(hashUnit(SEED.sky, i, 2) * 30);
    const y = 470 + Math.floor(hashUnit(SEED.sky, i, 3) * 160);
    fillRect(g, x, y, 3, h, rgba('#FFFFFF', 0.035));
  }
}

function drawSun(g) {
  const cx = 1168;
  const cy = 590;
  const r = 78;
  // halo rings
  g.save();
  g.globalAlpha = 0.20;
  g.fillStyle = C.gifSun2;
  g.beginPath();
  g.arc(cx, cy, r + 34, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.3;
  g.beginPath();
  g.arc(cx, cy, r + 17, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // dithered edge blocks around the circle
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const rr = r + 3 + (i % 2) * 7;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    fillRect(g, Math.round(x / 8) * 8, Math.round(y / 8) * 8, 8, 8, i % 3 ? C.gifSun3 : C.gifSun2);
  }
  // body with flat colour bands
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  fillRect(g, cx - r, cy - r, r * 2, r * 2, C.gifSun);
  fillRect(g, cx - r, cy + r * 0.18, r * 2, r * 0.16, C.gifSun2);
  fillRect(g, cx - r, cy + r * 0.52, r * 2, r * 0.1, C.gifSun3);
  fillRect(g, cx - r * 0.6, cy - r * 0.2, r * 0.3, r * 0.12, C.gifSun2);
  fillRect(g, cx + r * 0.12, cy + r * 0.05, r * 0.24, r * 0.08, C.gifSun2);
  g.restore();
  // pixel-stepped rim
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const x = Math.round((cx + Math.cos(a) * (r + 1)) / 8) * 8;
    const y = Math.round((cy + Math.sin(a) * (r + 1)) / 8) * 8;
    fillRect(g, x, y, 8, 8, C.gifSun3);
    fillRect(g, x, y, 8, 3, C.gifSun2);
  }
}

function drawClouds(g, dist, q, jolt) {
  const clouds = [
    {x: 180, y: 512, w: 190, h: 26, a: 0.9},
    {x: 720, y: 488, w: 150, h: 20, a: 0.75},
    {x: 1080, y: 540, w: 230, h: 22, a: 0.55},
  ];
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const x = mod(c.x - dist * 0.10 - q * 2.4 + jolt * 0.4, 1700) - 100;
    const y = c.y;
    g.save();
    g.globalAlpha = c.a;
    fillRect(g, x + 20, y, c.w * 0.7, c.h, C.gifCloud);
    fillRect(g, x, y + c.h * 0.45, c.w, c.h * 0.55, C.gifCloud);
    fillRect(g, x + 14, y + c.h * 0.2, c.w * 0.44, c.h * 0.55, '#FFE6D8');
    fillRect(g, x - 10, y + c.h, c.w * 1.08, 6, C.gifCloudShade);
    for (let bx = 0; bx < c.w; bx += 10) {
      if (((bx / 10 + i) | 0) % 3 === 0) fillRect(g, x + bx, y + c.h * 0.8, 10, 5, C.gifCloudShade);
    }
    g.restore();
  }
}

function mountainPoints(seed, baseY, amp, step, shift) {
  const pts = [];
  for (let x = -80; x <= 1580; x += step) {
    const k = Math.floor((x + shift) / step);
    const h1 = hashUnit(seed, k, 1);
    const h2 = hashUnit(seed, k, 2);
    const peak = baseY - amp * (0.35 + 0.65 * h1) * (0.6 + 0.4 * Math.sin((k + h2) * 0.7));
    pts.push({x, y: peak});
  }
  return pts;
}

function fillMountain(g, pts, color, bottom = 840) {
  g.save();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].x, bottom);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.lineTo(pts[pts.length - 1].x, bottom);
  g.closePath();
  g.fill();
  g.restore();
}

function drawMountains(g, dist, jolt) {
  const shiftFar = mod(dist * 0.055 + jolt * 0.2, 400);
  const far = mountainPoints(SEED.sky, 676, 62, 36, shiftFar);
  fillMountain(g, far, C.gifFar, 720);
  // stepped dither at the base of the far range
  for (let i = 0; i < far.length; i += 2) {
    const p = far[i];
    fillRect(g, p.x, 690, 36, 8, rgba(C.gifFar2, 0.75));
  }
  const shiftMid = mod(dist * 0.11 + jolt * 0.3, 380);
  const mid = mountainPoints(SEED.cloud, 726, 44, 30, shiftMid);
  fillMountain(g, mid, C.gifMid2, 768);
  for (let x = -20; x < 1520; x += 12) {
    if ((Math.floor(x / 12) + 1) % 4 === 0) fillRect(g, x, 742, 12, 6, C.gifMid);
  }
}

function drawFarmhouse(g, dist, q) {
  const x = mod(980 - dist * 0.18, 1900) - 200;
  if (x < -160 || x > 1660) return;
  const y = 678;
  // body
  fillRect(g, x, y, 62, 46, C.gifPath0);
  fillRect(g, x + 2, y + 2, 58, 42, '#B98A5A');
  // roof
  g.save();
  g.fillStyle = C.gifFar2;
  g.beginPath();
  g.moveTo(x - 8, y);
  g.lineTo(x + 31, y - 26);
  g.lineTo(x + 70, y);
  g.closePath();
  g.fill();
  g.restore();
  // chimney + smoke pixels
  fillRect(g, x + 46, y - 28, 9, 16, '#6A4A46');
  for (let i = 0; i < 3; i++) {
    const yy = y - 36 - i * 9 - Math.floor(q * 8 + i * 3) % 8;
    fillRect(g, x + 48 + ((i * 7 + Math.floor(q * 6)) % 12), yy, 8, 6, rgba('#E8D6C8', 0.25 - i * 0.06));
  }
  // lit window
  fillRect(g, x + 12, y + 14, 15, 13, '#4A3A2A');
  fillRect(g, x + 13, y + 15, 13, 11, '#F2C14E');
  fillRect(g, x + 19, y + 15, 2, 11, '#8A5A20');
  fillRect(g, x + 13, y + 20, 13, 2, '#8A5A20');
  // door
  fillRect(g, x + 38, y + 24, 12, 22, '#5A3A28');
  // dither shadow
  fillRect(g, x + 2, y + 46, 58, 6, '#6A4A32');
}

function drawPoles(g, dist) {
  for (let i = 0; i < 3; i++) {
    const x = mod(260 + i * 430 - dist * 0.42, 1700) - 100;
    const top = 560;
    fillRect(g, x, top, 8, 206, '#2A2432');
    fillRect(g, x + 2, top, 2, 206, '#4A4058');
    fillRect(g, x - 22, top + 22, 52, 6, '#2A2432');
    fillRect(g, x - 16, top + 40, 40, 4, '#2A2432');
    fillRect(g, x - 20, top + 24, 6, 4, '#6A5A62');
    fillRect(g, x + 24, top + 24, 6, 4, '#6A5A62');
    // wires to the next pole (approximate parabola)
    g.save();
    g.strokeStyle = 'rgba(30,28,38,0.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      const wx = x + 26 + u * 430;
      const wy = top + 26 + Math.sin(Math.PI * u) * 26;
      if (k === 0) g.moveTo(wx, wy);
      else g.lineTo(wx, wy);
    }
    g.stroke();
    g.restore();
  }
}

function drawGrass(g, dist, q, jolt) {
  // base field bands
  fillRect(g, 0, 704, 1500, 136, C.gifGrass1);
  fillRect(g, 0, 704, 1500, 16, C.gifMid);
  fillRect(g, 0, 720, 1500, 28, C.gifGrass0);
  fillRect(g, 0, 748, 1500, 58, C.gifGrass1);
  fillRect(g, 0, 770, 1500, 36, C.gifGrass2);
  // dither transitions
  for (let x = 0; x < 1500; x += 10) {
    const k = (x / 10) | 0;
    if (k % 3 === 0) fillRect(g, x, 704, 10, 6, C.gifGrass1);
    if (k % 4 === 1) fillRect(g, x, 770, 10, 5, C.gifGrass1);
    if (k % 5 === 2) fillRect(g, x, 790, 10, 4, C.gifGrass2);
  }
  // grass tufts, parallax 0.55
  const shift = dist * 0.55 + jolt * 1.2;
  for (let i = 0; i < 54; i++) {
    const baseX = hashUnit(SEED.grass, i, 1) * 1560;
    const x = mod(baseX - shift, 1560) - 30;
    const y = 750 + Math.floor(hashUnit(SEED.grass, i, 2) * 54);
    const s = 2 + Math.floor(hashUnit(SEED.grass, i, 3) * 4);
    fillRect(g, x, y, 3, 12, C.gifGrass0);
    fillRect(g, x + 4, y + 3, 3, 10, C.gifGrass3);
    fillRect(g, x - 4, y + 6, 3, 7, C.gifGrass2);
    if (s > 4) fillRect(g, x + 8, y + 8, 2, 6, C.gifGrass0);
  }
  // fence: 3 rails, parallax 0.38
  const fShift = dist * 0.38;
  for (let i = 0; i < 9; i++) {
    const x = mod(i * 210 - fShift, 1890) - 200;
    fillRect(g, x, 734, 9, 74, '#5A4232');
    fillRect(g, x + 2, 734, 2, 74, '#8A6A4A');
    fillRect(g, x - 3, 736, 15, 5, '#6A4E38');
  }
  g.save();
  g.strokeStyle = 'rgba(90,66,50,0.85)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-10, 752);
  g.lineTo(1510, 752);
  g.moveTo(-10, 776);
  g.lineTo(1510, 776);
  g.stroke();
  g.restore();
  // flowers
  for (let i = 0; i < 16; i++) {
    const x = mod(hashUnit(SEED.grass, i, 9) * 1560 - shift, 1560) - 30;
    const y = 760 + Math.floor(hashUnit(SEED.grass, i, 10) * 40);
    const col = i % 3 === 0 ? '#FFE86A' : i % 3 === 1 ? '#FF9AC0' : '#E8F4FF';
    fillRect(g, x, y, 4, 4, col);
    fillRect(g, x + 1, y + 4, 2, 7, C.gifGrass0);
  }
}

function drawPath(g, dist, jolt) {
  // dirt path band; bottom edge is exactly 840 (the riding ground)
  fillRect(g, 0, PATH_TOP, 1500, 840 - PATH_TOP, C.gifPath1);
  fillRect(g, 0, PATH_TOP, 1500, 8, C.gifPath0);
  for (let x = 0; x < 1500; x += 10) {
    const k = (x / 10) | 0;
    if (k % 3 === 0) fillRect(g, x, PATH_TOP, 10, 6, C.gifPath2);
    if (k % 4 === 1) fillRect(g, x, 814, 10, 4, C.gifPath2);
    if (k % 5 === 2) fillRect(g, x, 830, 10, 4, C.gifPath0);
  }
  // wheel-rut shadow, a hard dither line rather than a soft marker
  for (let x = -20; x < 1520; x += 10) {
    if (((x / 10) | 0) % 2 === 0) fillRect(g, x, 834, 10, 3, rgba('#6E5236', 0.45));
  }
  // pebbles, parallax 1.0
  for (let i = 0; i < 44; i++) {
    const x = mod(hashUnit(SEED.stone, i, 1) * 1560 - dist * 1.0 + jolt, 1560) - 30;
    const y = 812 + Math.floor(hashUnit(SEED.stone, i, 2) * 24);
    const s = 3 + Math.floor(hashUnit(SEED.stone, i, 3) * 5);
    fillRect(g, x, y, s + 3, s, C.gifStone);
    fillRect(g, x, y, s + 3, 2, C.gifPath2);
  }
  // grass overhanging the path edge
  for (let x = 0; x < 1500; x += 22) {
    if ((Math.floor(x / 22) + 1) % 3 === 0) fillRect(g, x, PATH_TOP - 3, 16, 5, C.gifGrass2);
  }
  // exact ground line (hidden by the shelf lip but keeps the path anchored)
  hLine(g, 0, 1500, 839, {color: '#3A2A20', lw: 1, alpha: 0.8});
}

function drawFireflies(g, q, dist) {
  for (let i = 0; i < 10; i++) {
    const baseX = hashUnit(SEED.fire, i, 1) * 1500;
    const x = mod(baseX - dist * 0.25, 1520) - 10;
    const y = 690 + Math.floor(hashUnit(SEED.fire, i, 2) * 92);
    const ph = mod(q + hashUnit(SEED.fire, i, 3) * 2, 2);
    const on = ph < 1.1;
    if (!on) continue;
    const alpha = 0.4 + 0.6 * Math.sin((ph / 1.1) * Math.PI);
    fillRect(g, x - 4, y - 4, 12, 12, rgba(C.gifFire, 0.10 * alpha));
    fillRect(g, x, y, 5, 5, rgba(C.gifFire, alpha));
    fillRect(g, x + 1, y + 1, 2, 2, '#FFFFFF');
    if (i % 3 === 0) fillRect(g, x + 2, y + 6, 2, 2, rgba(C.gifFire2, alpha * 0.7));
  }
}

function drawBirds(g, dist, q) {
  g.save();
  g.strokeStyle = 'rgba(20,22,38,0.65)';
  g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const x = mod(360 + i * 80 - dist * 0.05 - q * 3, 1700) - 100;
    const y = 530 + i * 14 + Math.sin(q * 1.4 + i) * 3;
    const f = Math.sin(q * 5 + i * 2) * 3;
    g.beginPath();
    g.moveTo(x - 8, y + f);
    g.lineTo(x, y);
    g.lineTo(x + 8, y + f);
    g.stroke();
  }
  g.restore();
}

function drawMediaHud(g, ctx, jolt) {
  const q = qOf(ctx);
  const localT = localOf(ctx);
  // checkerboard transparency strip along the top inner edge
  for (let x = 4; x < 1496; x += 12) {
    const k = (x / 12) | 0;
    fillRect(g, x, 460, 12, 8, k % 2 ? '#E8E8E0' : '#B8B8B0');
  }
  hLine(g, 0, 1500, 468, {color: 'rgba(10,12,22,0.6)', lw: 1});

  g.save();
  g.translate(jolt, 0);
  // file card
  fillRect(g, 14, 474, 500, 44, 'rgba(10,20,38,0.78)');
  strokeRect(g, 14, 474, 500, 44, 'rgba(120,190,220,0.55)', 1);
  fillRect(g, 14, 474, 3, 44, C.accentMint);
  text(g, '鹈鹕骑车.gif', 30, 496, {
    font: 'bold 18px ' + FONT_UI,
    fill: '#FFFFFF',
    shadow: '#000000',
  });
  text(g, '256 色 · 12 fps · 24 KB · 循环', 30, 511, {
    font: '10px ' + FONT_NUM,
    fill: '#A8E0EA',
  });
  // palette swatches
  const swatches = [
    C.gifSky0, C.gifSky1, C.gifSky2, C.gifSky3, C.gifSky4, C.gifSky5, C.gifSun, C.gifSun2,
    C.gifFar, C.gifMid, C.gifGrass0, C.gifGrass1, C.gifGrass2, C.gifGrass3, C.gifPath0, C.gifPath1,
    C.gifStone, C.gifFire,
  ];
  for (let i = 0; i < swatches.length; i++) {
    fillRect(g, 16 + i * 11, 524, 10, 12, swatches[i]);
    strokeRect(g, 16 + i * 11, 524, 10, 12, rgba('#000000', 0.45), 1);
  }
  text(g, '256', 16 + swatches.length * 11 + 4, 534, {font: 'bold 10px ' + FONT_NUM, fill: '#D8ECF2'});

  // GIF badge
  fillRect(g, 1404, 474, 82, 28, C.riderInk);
  fillRect(g, 1406, 476, 78, 24, C.iconGif);
  text(g, 'GIF', 1445, 493, {font: 'bold 15px ' + FONT_NUM, fill: '#FFFFFF', align: 'center'});

  // playback controls
  fillRect(g, 1120, 510, 366, 30, 'rgba(10,20,38,0.66)');
  strokeRect(g, 1120, 510, 366, 30, 'rgba(120,190,220,0.35)', 1);
  // play triangle
  g.save();
  g.fillStyle = '#D8F0F4';
  g.beginPath();
  g.moveTo(1130, 516);
  g.lineTo(1130, 534);
  g.lineTo(1144, 525);
  g.closePath();
  g.fill();
  g.restore();
  // progress
  fillRect(g, 1152, 521, 180, 8, '#0A1524');
  strokeRect(g, 1152, 521, 180, 8, 'rgba(120,190,220,0.5)', 1);
  const prog = gifProgress(localT);
  for (let i = 0; i < 18; i++) {
    if (i / 18 <= prog) fillRect(g, 1154 + i * 9.8, 523, 8, 4, C.accentMint);
  }
  text(g, '帧 ' + String(gifFrame(q)).padStart(2, '0') + '/24', 1340, 530, {
    font: '10px ' + FONT_NUM,
    fill: '#D8F0F4',
  });
  text(g, '循环', 1458, 530, {font: '10px ' + FONT_UI, fill: '#A8E0EA'});
  g.restore();

  // bottom-left dither tag (hidden under the rider sometimes; that is fine)
  fillRect(g, 14, 806, 146, 24, 'rgba(10,20,38,0.62)');
  text(g, '24 色 · 抖动', 22, 822, {font: '10px ' + FONT_UI, fill: '#D8ECF2'});
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 2; j++) {
      if ((i + j) % 2 === 0) fillRect(g, 120 + i * 4, 812 + j * 4, 3, 3, '#8AB8C8');
    }
  }
}

function drawRiderHud(g, ctx, jolt) {
  // corner selection handles (GIF imported as a sticker)
  const corners = [
    [8, 464], [1484, 464], [8, 828], [1484, 828],
  ];
  for (const [x, y] of corners) {
    fillRect(g, x, y, 8, 8, '#F4F2EC');
    strokeRect(g, x, y, 8, 8, C.riderInk, 1);
  }
  g.save();
  g.translate(jolt, 0);
  const gl = glitchState(localOf(ctx), Number.isFinite(ctx?.localX) ? ctx.localX : 750);
  if (gl.alpha > 0.01) {
    for (let i = 0; i < gl.bands.length; i++) {
      const b = gl.bands[i];
      g.save();
      g.globalAlpha *= gl.alpha;
      fillRect(g, 4, b.y, 1492, b.h, rgba(b.tone, 0.35));
      for (let x = 0; x < 1500; x += 30) {
        fillRect(g, (x + b.dx + 1500) % 1500, b.y, 14, b.h, b.tone);
      }
      g.restore();
    }
  }
  g.restore();
}

/** The static frame: sunken media bezel, top checker strip, side rails. */
function drawFrameBase(g) {
  fillRect(g, 0, 452, 1500, 840 - 452, '#0B1020');
  // top sunken bevel
  fillRect(g, 0, 452, 1500, 2, '#05070E');
  fillRect(g, 0, 454, 1500, 2, '#3A3A46');
  fillRect(g, 0, 456, 1500, 4, '#1A1A24');
  // side rails
  fillRect(g, 0, 452, 4, 388, '#05070E');
  fillRect(g, 4, 452, 3, 388, '#4A4A56');
  fillRect(g, 1493, 452, 3, 388, '#1A1A24');
  fillRect(g, 1496, 452, 4, 388, '#05070E');
  // bottom rail: the composer shelf lip is drawn by chrome on top of 840
  fillRect(g, 0, 836, 1500, 4, 'rgba(16,21,38,0.55)');
  // faint inner vignette (flat blocks, no blur)
  for (let i = 0; i < 6; i++) {
    fillRect(g, 4, 464 + i * 4, 1492, 1, rgba('#000000', 0.06));
    fillRect(g, 4, 836 - i * 4, 1492, 1, rgba('#000000', 0.05));
  }
}

export function drawGifViewer(g, ctx) {
  const localT = localOf(ctx);
  const q = qOf(ctx);
  const dist = Number.isFinite(ctx?.dist) ? ctx.dist : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : 750;
  const jolt = mediaJoltX(localT, localX);

  drawFrameBase(g);

  // content (clipped to the well)
  g.save();
  g.beginPath();
  g.rect(4, 464, 1492, 840 - 464);
  g.clip();
  g.translate(jolt, 0);
  drawSky(g, ctx);
  drawBirds(g, dist, q);
  drawSun(g);
  drawClouds(g, dist, q, jolt);
  drawMountains(g, dist, jolt);
  drawFarmhouse(g, dist, q);
  drawPoles(g, dist);
  drawGrass(g, dist, q, jolt);
  drawPath(g, dist, jolt);
  drawFireflies(g, q, dist);
  // scanlines (fixed, not jolted)
  g.restore();

  // scanlines across the fixed picture window
  g.save();
  g.globalAlpha *= scanAlpha();
  for (let y = 464; y < 840; y += 5) fillRect(g, 4, y, 1492, 1, '#000000');
  g.restore();

  // frame + overlays
  drawRiderHud(g, ctx, jolt);
  drawMediaHud(g, ctx, jolt);
  // hard inner edge at the bottom of the picture
  hLine(g, 4, 1496, 839, {color: '#05070E', lw: 1});
}

export const MEDIA_CONTENT = Object.freeze({x: 4, y: 464, w: 1492, h: 376});
