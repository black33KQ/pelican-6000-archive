// S16 · pixel coastal sunset backdrop.
//
// All scenery is rebuilt from 5-unit rectangles: banded sky with ordered dither,
// a stepped setting sun, block clouds, a striped sea, sea stacks and a small
// lighthouse. Parallax and ambient motion are pure functions of localX / q.
import {C, PX, clamp, mod, rgba, TAU} from './palette.js';
import {qOf, localXOf, beamState, birdState, boatState, coastDrift} from './motion.js';
import {snap} from './pixel.js';

const HORIZON = 676;
const SUN = Object.freeze({x: 1010, y: 610, r: 92});

const SKY = Object.freeze([
  Object.freeze({y: 0, c: C.void}),
  Object.freeze({y: 130, c: C.indigo}),
  Object.freeze({y: 260, c: C.plum}),
  Object.freeze({y: 390, c: C.mauve}),
  Object.freeze({y: 500, c: C.rose}),
  Object.freeze({y: 580, c: C.coral}),
  Object.freeze({y: 630, c: C.orange}),
]);

const STARS = Object.freeze([
  Object.freeze({x: 70, y: 60, s: 10, p: 0}), Object.freeze({x: 214, y: 44, s: 5, p: 1}),
  Object.freeze({x: 336, y: 116, s: 10, p: 2}), Object.freeze({x: 470, y: 54, s: 5, p: 3}),
  Object.freeze({x: 604, y: 156, s: 10, p: 4}), Object.freeze({x: 688, y: 86, s: 5, p: 0}),
  Object.freeze({x: 812, y: 34, s: 10, p: 1}), Object.freeze({x: 920, y: 118, s: 5, p: 2}),
  Object.freeze({x: 1064, y: 52, s: 10, p: 3}), Object.freeze({x: 1136, y: 152, s: 5, p: 4}),
  Object.freeze({x: 1268, y: 96, s: 10, p: 0}), Object.freeze({x: 1392, y: 36, s: 5, p: 1}),
  Object.freeze({x: 1454, y: 170, s: 10, p: 2}), Object.freeze({x: 180, y: 212, s: 5, p: 3}),
]);

const CLOUDS = Object.freeze([
  Object.freeze({x: 120, y: 236, s: 1, p: 0.12, layer: 0}),
  Object.freeze({x: 640, y: 160, s: 2, p: 0.22, layer: 0}),
  Object.freeze({x: 1180, y: 300, s: 1, p: 0.34, layer: 1}),
  Object.freeze({x: 330, y: 402, s: 2, p: 0.22, layer: 1}),
  Object.freeze({x: 820, y: 462, s: 1, p: 0.34, layer: 1}),
]);

const BIRDS = Object.freeze([
  Object.freeze({x: 420, y: 330, i: 0}),
  Object.freeze({x: 780, y: 268, i: 1}),
  Object.freeze({x: 1110, y: 362, i: 2}),
]);

const BOATS = Object.freeze([
  Object.freeze({x: 486, y: 704, i: 0}),
  Object.freeze({x: 846, y: 710, i: 1}),
]);

const WAVE_ROWS = Object.freeze([700, 718, 736, 754, 772, 788]);

const STACK_BLOCKS = Object.freeze([
  Object.freeze({dx: -80, y: 800, w: 160, h: 60}),
  Object.freeze({dx: -64, y: 764, w: 128, h: 40}),
  Object.freeze({dx: -50, y: 730, w: 100, h: 36}),
  Object.freeze({dx: -36, y: 698, w: 72, h: 34}),
  Object.freeze({dx: -24, y: 670, w: 48, h: 30}),
  Object.freeze({dx: -14, y: 640, w: 28, h: 30}),
  Object.freeze({dx: -10, y: 618, w: 20, h: 24}),
  Object.freeze({dx: -10, y: 600, w: 20, h: 20}),
]);

function R(g, x, y, w, h, color) {
  const sx = snap(x);
  const sy = snap(y);
  const sw = Math.max(PX, snap(w));
  const sh = Math.max(PX, snap(h));
  g.fillStyle = color;
  g.fillRect(sx, sy, sw, sh);
}

function steppedDisc(g, cx, cy, r, color) {
  const rpx = Math.round(r / PX) * PX;
  for (let y = -rpx; y < rpx; y += PX) {
    const dy = y + PX * 0.5;
    const q = rpx * rpx - dy * dy;
    if (q <= 0) continue;
    const half = Math.sqrt(q);
    const left = snap(cx - half);
    const right = snap(cx + half);
    R(g, left, cy + y, right - left, PX, color);
  }
}

function ditherBand(g, y, cTop, cBottom) {
  R(g, -20, y, 1540, 10, cBottom);
  g.fillStyle = cTop;
  for (let x = -20; x < 1520; x += 20) {
    g.fillRect(x + ((y / 10) % 2 === 0 ? 0 : 10), y, 10, 5);
  }
}

function drawSky(g) {
  for (let i = 0; i < SKY.length; i++) {
    const band = SKY[i];
    const next = SKY[i + 1];
    const bottom = next ? next.y : HORIZON;
    R(g, -20, band.y, 1540, bottom - band.y, band.c);
  }
  for (let i = 1; i < SKY.length; i++) {
    ditherBand(g, SKY[i].y - 5, SKY[i].c, SKY[i - 1].c);
  }
}

function drawStars(g, q) {
  for (const star of STARS) {
    const on = (Math.floor(q * 2.5) + star.p) % 5 !== 0;
    if (!on && star.s <= 5) continue;
    R(g, star.x, star.y, star.s, star.s, on ? C.cream : C.foam);
    if (star.s > 5 && on) R(g, star.x - 5, star.y + 5, star.s + 10, 5, C.foam);
  }
}

function drawSun(g) {
  steppedDisc(g, SUN.x, SUN.y, SUN.r + 8, C.rose);
  steppedDisc(g, SUN.x, SUN.y, SUN.r, C.orange);
  steppedDisc(g, SUN.x, SUN.y, SUN.r - 14, C.gold);
  steppedDisc(g, SUN.x, SUN.y, SUN.r - 36, C.cream);
  // Two stepped bands across the lower half: a hazy sunset, still hard-edged.
  R(g, SUN.x - 74, SUN.y + 34, 148, PX, C.orange);
  R(g, SUN.x - 60, SUN.y + 52, 120, PX, C.orange);
}

function cloudShape(g, x, y, s, body, rim, shade) {
  const cell = 5 * s;
  const row = (dx, dy, w, h) => R(g, x + dx * cell, y + dy * cell, w * cell, h * cell, body);
  row(0, 4, 26, 3);
  row(3, 2, 9, 2);
  row(9, 0, 9, 3);
  row(6, 2, 15, 3);
  row(17, 2, 7, 2);
  row(2, 5, 22, 2);
  R(g, x + 2 * cell, y + 7 * cell, 22 * cell, PX, shade);
  R(g, x + 3 * cell, y + 1 * cell, 7 * cell, PX, rim);
  R(g, x + 9 * cell, y, 8 * cell, PX, rim);
  R(g, x + 17 * cell, y + 2 * cell, 6 * cell, PX, rim);
}

function drawClouds(g, localX, q) {
  for (const cloud of CLOUDS) {
    const drift = Math.sin(q * 0.12 + cloud.x * 0.01) * 5;
    const span = 1900;
    const x = mod(cloud.x - localX * cloud.p + drift + 220, span) - 220;
    const y = cloud.y + Math.round(Math.sin(q * 0.35 + cloud.x * 0.02) * 2) * 5;
    if (cloud.layer === 0) cloudShape(g, x, y, cloud.s, C.plum, C.mauve, C.indigo);
    else cloudShape(g, x, y, cloud.s, C.mauve, C.gold, C.plum);
  }
}

function drawSea(g, q, localX) {
  R(g, -20, HORIZON, 1540, 14, C.seaDeep);
  R(g, -20, HORIZON + 14, 1540, 30, C.seaDark);
  R(g, -20, HORIZON + 44, 1540, 36, C.seaMid);
  R(g, -20, HORIZON + 80, 1540, 44, C.seaDark);
  R(g, -20, HORIZON + 124, 1540, 60, C.seaDeep);

  // Sun reflection, clipped to the sea band.
  const shimmer = Math.floor(q * 6) % 3;
  for (let y = HORIZON + 12; y < 810; y += 10) {
    const k = 1 - (y - HORIZON) / 140;
    const w = snap(10 + 60 * k);
    const off = ((shimmer + Math.round(y / 10)) % 3 - 1) * 5;
    R(g, SUN.x - w * 0.5 + off, y, w, PX, y % 20 === 0 ? C.cream : C.gold);
  }

  // Wave dashes: stepped, deterministic, scrolling with the coast.
  for (let r = 0; r < WAVE_ROWS.length; r++) {
    const y = WAVE_ROWS[r];
    const drift = localX * 0.35 + r * 23 + (Math.floor(q * 3 + r) % 2) * 10;
    for (let i = 0; i < 22; i++) {
      const x = mod(i * 70 - drift, 1540) - 20;
      const w = 15 + ((i + r) % 3) * 5;
      R(g, x, y, w, PX, (i + r) % 4 === 0 ? C.foam : C.seaLight);
    }
  }
  // Horizon dashes.
  for (let i = 0; i < 30; i++) {
    const x = mod(i * 53 - localX * 0.18, 1540) - 20;
    R(g, x, HORIZON, 10 + (i % 2) * 5, PX, C.seaDeep);
  }

  // Far islands.
  R(g, 690, HORIZON - 12, 90, 12, C.cliffDark);
  R(g, 710, HORIZON - 20, 46, 10, C.cliffDark);
  R(g, 1176, HORIZON - 8, 60, 8, C.cliffDark);
  R(g, 1192, HORIZON - 14, 28, 8, C.cliffDark);
}

function drawBoat(g, x, y, i, q) {
  const b = boatState(q, i);
  const yy = y + b.bob;
  R(g, x, yy, 50, 10, C.brickDark);
  R(g, x + 10, yy - 5, 30, 5, C.brick);
  R(g, x + 20, yy - 40, 5, 35, C.ink);
  R(g, x + 25, yy - 38, 5, 28, C.ink);
  R(g, x + 25, yy - 38, 20, 20, C.cream);
  R(g, x + 19, yy - 38, 6, 26, C.gold);
  R(g, x + 30, yy - 34, 10, 14, C.sand);
  R(g, x - 5, yy + 5, 60, 5, C.seaDeep);
}

function drawStack(g, x, scale, colorMain, colorLight, colorDark) {
  const s = Math.max(0.4, scale);
  for (let i = 0; i < STACK_BLOCKS.length; i++) {
    const b = STACK_BLOCKS[i];
    // Lean the upper blocks to the left, so the stack is not a symmetric temple.
    const skew = s < 0.9 && i >= 4 ? -(i - 3) * 7 : 0;
    const bx = snap(x + b.dx * s + skew);
    const by = snap(860 - (860 - b.y) * s);
    const bw = Math.max(15, snap(b.w * s));
    const bh = Math.max(15, snap(b.h * s));
    // Ink rim, dark base, sunlit right face; a bright lip only on the summit.
    R(g, bx - 5, by - 5, bw + 10, bh + 10, C.ink);
    R(g, bx, by, bw, bh, colorDark);
    R(g, bx + 5, by + 5, Math.max(5, bw - 15), Math.max(5, bh - 5), colorMain);
    if (bw >= 30) R(g, bx + bw - 15, by + 5, 10, Math.max(5, bh - 10), colorLight);
    if (bw >= 35 && i === STACK_BLOCKS.length - 1) R(g, bx + bw - 15, by, 10, 5, C.sand);
    // Strata cracks.
    if (i % 2 === 0 && bh >= 20) {
      R(g, bx + 10, by + Math.floor(bh / 10) * 5, bw - 25, 5, colorDark);
    }
    if (i === 3) R(g, bx + 5, by + 10, 5, 10, colorLight);
    if (i === 5) R(g, bx + 15, by + 5, 10, 5, colorDark);
  }
  const top = 860 - 260 * s;
  // A dark base shadow, a light top cap and a foam collar.
  R(g, x - 90 * s, 824, 180 * s, 20, colorDark);
  R(g, x - 20 * s, top - 10, 40 * s, 10, colorLight);
  R(g, x - 75 * s, 812, 150 * s, 5, C.cliffDark);
  R(g, x - 95 * s, 854, 30, 5, C.foam);
  R(g, x + 55 * s, 850, 25, 5, C.foam);
  R(g, x - 60 * s, 850, 15, 5, C.seaLight);
  // A couple of loose boulders at the waterline break the silhouette.
  R(g, x - 70 * s, 806, 25 * s, 15, C.ink);
  R(g, x - 65 * s, 811, 20 * s, 10, C.cliffMid);
  R(g, x - 60 * s, 806, 10, 5, C.cliffLight);
  R(g, x + 62 * s, 812, 20, 10, C.ink);
  R(g, x + 67 * s, 817, 15, 5, C.cliffDark);
  // A natural arch at the waterline, with a black void inside.
  if (s > 0.9) {
    R(g, x - 15, 818, 30, 24, C.ink);
    R(g, x - 10, 823, 20, 19, C.void);
    R(g, x - 5, 828, 10, 14, C.cliffDark);
  }
}

function drawLighthouse(g, x, baseY, q) {
  // Striped tower: each step is one cell narrower than the one below.
  const widths = [55, 50, 45, 40, 35];
  const colors = [C.cream, C.coral, C.cream, C.coral, C.cream];
  for (let i = 0; i < widths.length; i++) {
    const y = baseY - (i + 1) * 26;
    const w = widths[i];
    R(g, x - w * 0.5 - 5, y - 5, w + 10, 31, C.ink);
    R(g, x - w * 0.5, y, w, 26, colors[i]);
    R(g, x - w * 0.5 + 5, y + 5, 5, 16, C.sand);
    R(g, x + w * 0.5 - 10, y + 5, 5, 16, C.brick);
  }
  const topY = baseY - widths.length * 26;
  // Gallery, lamp room, roof.
  R(g, x - 35, topY - 10, 70, 10, C.ink);
  R(g, x - 30, topY - 15, 60, 5, C.cream);
  R(g, x - 20, topY - 35, 40, 20, C.ink);
  R(g, x - 15, topY - 30, 30, 15, C.cream);
  R(g, x - 5, topY - 28, 10, 10, C.gold);
  R(g, x, topY - 26, 5, 6, C.cream);
  R(g, x - 25, topY - 40, 50, 5, C.brickDark);
  R(g, x - 20, topY - 45, 40, 5, C.brick);
  R(g, x - 10, topY - 50, 20, 5, C.brick);
  R(g, x - 5, topY - 55, 10, 5, C.ink);

  const lampY = topY - 24;
  const beam = beamState(q);
  if (beam.power > 0.12) {
    const len = snap(35 + 85 * beam.power);
    const dir = beam.dir;
    for (let i = 0; i < 3; i++) {
      const l = len * (1 - i * 0.24);
      const yy = lampY - 5 + i * 5;
      g.fillStyle = i === 1 ? rgba(C.cream, 0.62) : rgba(C.gold, 0.38);
      g.fillRect(dir > 0 ? x + 10 : x - 10 - l, yy, l, 5);
    }
    R(g, x - 5, lampY - 5, 10, 10, C.cream);
    R(g, x - 5, lampY - 5, 5, 5, C.gold);
  } else {
    R(g, x - 5, lampY - 5, 10, 10, C.gold);
    R(g, x - 5, lampY - 5, 5, 5, C.cream);
  }
}

function drawBird(g, x, y, i, q) {
  const b = birdState(q, i);
  const xx = x + b.xd;
  const yy = y + b.yd;
  R(g, xx, yy, 5, 5, C.void);
  R(g, xx - 10, yy - (b.flap ? 5 : 0), 10, 5, C.void);
  R(g, xx + 5, yy - (b.flap ? 0 : 5), 10, 5, C.void);
  if (b.flap) {
    R(g, xx - 10, yy - 10, 5, 5, C.foam);
  } else {
    R(g, xx + 10, yy - 10, 5, 5, C.foam);
  }
}

export function drawBackdrop(g, ctx) {
  const q = qOf(ctx);
  const localX = localXOf(ctx);
  g.save();
  g.imageSmoothingEnabled = false;

  drawSky(g);
  drawStars(g, q);
  drawSun(g);
  drawClouds(g, localX, q);
  drawSea(g, q, localX);

  // Sea stacks, then the lighthouse on the right one.
  drawStack(g, 250, 0.82, C.cliffMid, C.cliffLight, C.cliffDark);
  drawStack(g, 1230, 1.0, C.cliffMid, C.cliffLight, C.cliffDark);
  drawLighthouse(g, 1230, 600, q);

  for (const boat of BOATS) drawBoat(g, boat.x, boat.y, boat.i, q);
  for (const bird of BIRDS) drawBird(g, bird.x, bird.y, bird.i, q);

  // A low bank of haze just above the horizon: ordered dither, one cell thick.
  for (let i = 0; i < 74; i++) {
    R(g, -20 + i * 20, HORIZON - 15, 10, 5, C.coral);
    R(g, -10 + i * 20, HORIZON - 10, 10, 5, C.orange);
  }

  g.restore();
}

export const BACKDROP_INFO = Object.freeze({sun: SUN, horizon: HORIZON});
export default drawBackdrop;
