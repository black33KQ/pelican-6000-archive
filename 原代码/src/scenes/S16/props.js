// S16 · in-world props: hanging level banner, pixel HUD, coins, fish-tin crate,
// golden fish, 1UP bubble, fireworks, crab and fish signpost.
//
// Chinese text lives only on the banner. Everything else is the hand-written
// 5x7 bitmap font. All positions are snapped to the 5-unit cell grid.
import {
  C, PX, BANNER, TITLE, COINS, CRATE, ONEUP, SIGNPOST, TAU, mod,
} from './palette.js';
import {surfaceTop} from './terrain.js';
import {
  qOf, localOf, localXOf, coinEaten, coinEatenCount, coinBurst, crateState,
  fishState, caughtFishState, oneUpState, fireworkState, crabState, scoreDigits,
} from './motion.js';
import {snap, drawPixelText, textWidthUnits} from './pixel.js';

function R(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(snap(x), snap(y), Math.max(PX, snap(w)), Math.max(PX, snap(h)));
}

// ---------------------------------------------------------------------------
// Banner (the only Chinese text on the plate)
// ---------------------------------------------------------------------------
export function drawBanner(g, ctx) {
  const q = qOf(ctx);
  g.save();
  g.imageSmoothingEnabled = false;

  // Two pixel hemp ropes.
  for (const rx of [BANNER.ropeL, BANNER.ropeR]) {
    for (let y = 0; y < BANNER.y0 - 5; y += 10) {
      R(g, rx, y, 5, 5, y % 20 === 0 ? C.sand : C.brick);
      R(g, rx + 5, y + 5, 5, 5, y % 20 === 0 ? C.brick : C.sand);
    }
    R(g, rx - 5, BANNER.y0 - 10, 15, 10, C.ink);
    R(g, rx, BANNER.y0 - 5, 5, 10, C.gold);
  }

  // Outer ink frame, wooden planks, gold trim.
  const x0 = BANNER.x0;
  const y0 = BANNER.y0;
  const x1 = BANNER.x1;
  const y1 = BANNER.y1;
  R(g, x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20, C.ink);
  R(g, x0, y0, x1 - x0, y1 - y0, C.brickDark);
  R(g, x0 + 5, y0 + 5, x1 - x0 - 10, 15, C.brick);
  R(g, x0 + 5, y0 + 20, x1 - x0 - 10, 5, C.brickLight);
  R(g, x0 + 5, y1 - 20, x1 - x0 - 10, 15, C.brick);
  R(g, x0 + 5, y0 + 5, 5, y1 - y0 - 10, C.brickLight);
  R(g, x1 - 10, y0 + 5, 5, y1 - y0 - 10, C.brickDark);
  R(g, x0 + 10, y0 + 25, x1 - x0 - 20, 5, C.gold);
  R(g, x0 + 10, y1 - 30, x1 - x0 - 20, 5, C.gold);

  // Corner plates and rivets.
  const corners = [
    [x0 + 5, y0 + 5], [x1 - 20, y0 + 5], [x0 + 5, y1 - 20], [x1 - 20, y1 - 20],
  ];
  for (const [cx, cy] of corners) {
    R(g, cx, cy, 15, 15, C.brickDark);
    R(g, cx + 5, cy + 5, 5, 5, C.gold);
  }

  // Weathered plank seams in the two flat bands, clear of the lettering.
  for (const sx of [x0 + 110, x0 + 250, x0 + 390]) {
    R(g, sx, y0 + 6, 5, 14, C.brickDark);
    R(g, sx + 5, y0 + 6, 5, 9, C.brickLight);
    R(g, sx, y1 - 26, 5, 15, C.brickDark);
  }
  // Nail heads along the top and bottom rails.
  for (const nx of [x0 + 60, x0 + 200, x0 + 340, x0 + 470]) {
    R(g, nx, y0 + 3, 5, 5, C.ink);
    R(g, nx, y0 + 3, 5, 5, C.brickLight);
    R(g, nx + 5, y0 + 3, 5, 5, C.gold);
    R(g, nx, y1 - 12, 5, 5, C.ink);
    R(g, nx + 5, y1 - 12, 5, 5, C.sand);
  }
  // Sunlit top lip and a chipped corner or two.
  R(g, x0 + 5, y0 - 5, x1 - x0 - 10, 5, C.brickLight);
  R(g, x0 - 10, y1 - 30, 5, 10, C.brickDark);
  R(g, x1 - 5, y0 + 30, 5, 5, C.brickDark);
  R(g, x0 + 330, y0 + 5, 5, 5, C.brickLight);

  // A small coral fish badge at each end, so the banner belongs to this level.
  drawBadgeFish(g, x0 + 28, y0 + 64, 1);
  drawBadgeFish(g, x1 - 58, y0 + 64, -1);

  // Marquee lamps: two cells, alternating on the bar.
  const lampOn = Math.floor(q * 2) % 2 === 0;
  R(g, x0 + 20, y0 + 20, 10, 10, lampOn ? C.gold : C.brickDark);
  R(g, x1 - 30, y0 + 20, 10, 10, lampOn ? C.brickDark : C.gold);

  // The one fillText: cream face, hard 1-cell ink shadow pass.
  g.save();
  g.font = TITLE.font;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.letterSpacing = '2.5px';
  g.fillStyle = C.ink;
  const offsets = [[-2, 0], [2, 0], [0, -2], [0, 2], [5, 5]];
  for (const [dx, dy] of offsets) g.fillText(TITLE.text, TITLE.x + dx, TITLE.y + dy);
  g.fillStyle = C.cream;
  g.fillText(TITLE.text, TITLE.x, TITLE.y);
  g.restore();

  g.restore();
}

function drawBadgeFish(g, x, y, dir) {
  const s = dir;
  R(g, x, y, 20, 10, C.ink);
  R(g, x + 5, y + 5, 10, 5, C.gold);
  R(g, x + 20 * (s > 0 ? 1 : 0) - 5, y - 5, 10, 10, C.coral);
  R(g, x + (s > 0 ? 10 : 0), y, 10, 10, C.coral);
  R(g, x + (s > 0 ? 15 : 5), y + 5, 5, 5, C.ink);
}

// ---------------------------------------------------------------------------
// Pixel HUD
// ---------------------------------------------------------------------------
export function drawHud(g, ctx) {
  const localX = localXOf(ctx);
  const score = scoreDigits(localX);
  const coins = coinEatenCount(localX);
  drawPixelText(g, 'SCORE', 40, 34, {scale: 1, color: C.cream, shadow: C.ink});
  drawPixelText(g, score, 40, 82, {scale: 1, color: C.gold, shadow: C.ink});
  drawPixelText(g, 'COIN', 300, 34, {scale: 1, color: C.cream, shadow: C.ink});
  drawCoinIcon(g, 302, 78, 1);
  drawPixelText(g, 'X' + String(coins).padStart(2, '0'), 330, 82, {scale: 1, color: C.gold, shadow: C.ink});
}

function drawCoinIcon(g, x, y) {
  // A 5x5-cell coin, matching the in-world coin silhouette.
  R(g, x + PX, y, 3 * PX, PX, C.ink);
  R(g, x, y + PX, 5 * PX, 3 * PX, C.ink);
  R(g, x + PX, y + 4 * PX, 3 * PX, PX, C.ink);
  R(g, x + PX, y + PX, 3 * PX, 3 * PX, C.gold);
  R(g, x + 2 * PX, y + 2 * PX, PX, PX, C.cream);
  R(g, x + PX, y + 2 * PX, PX, PX, C.sand);
}

// ---------------------------------------------------------------------------
// Coins
// ---------------------------------------------------------------------------
function coinHalfCells(q, index) {
  const phase = mod(q * 4.4 + index * 0.37, 1);
  return 1 + Math.round(2 * Math.abs(Math.cos(phase * TAU)));
}

export function drawCoins(g, ctx) {
  const q = qOf(ctx);
  const lx = localXOf(ctx);
  for (const coin of COINS) {
    if (coinEaten(coin, lx)) {
      const pop = coinBurst(coin, lx);
      if (pop) drawCoinPop(g, coin.x, coin.y, pop.u);
      continue;
    }
    const bob = (Math.floor(q * 3 + coin.i) % 2) * 5;
    drawCoin(g, coin.x, coin.y + bob, coinHalfCells(q, coin.i + coin.row.charCodeAt(0)), q, coin.i);
  }
}

function drawCoin(g, cx, cy, halfCells, q, seed) {
  const rows = [-2, -1, 0, 1, 2];
  for (const dy of rows) {
    const k = 1 - Math.pow(Math.abs(dy) / 3, 1.6);
    const hw = Math.max(1, Math.round(halfCells * Math.sqrt(Math.max(0, k))));
    R(g, cx - hw * PX, cy + dy * PX, (hw * 2 + 1) * PX, PX, C.ink);
    R(g, cx - (hw - 1) * PX, cy + dy * PX, (hw * 2 - 1) * PX, PX, C.gold);
    if (dy === -1) R(g, cx - PX, cy + dy * PX, PX, PX, C.cream);
    if (dy === 1 && halfCells > 1) R(g, cx, cy + dy * PX, PX, PX, C.sand);
  }
  const ring = Math.floor(q * 8 + seed) % 3;
  if (ring === 0) R(g, cx + 3 * PX, cy - 3 * PX, PX, PX, C.cream);
}

function drawCoinPop(g, x, y, u) {
  const r = PX * (2 + u * 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    R(g, px, py, PX, PX, i % 2 ? C.cream : C.gold);
  }
}

// ---------------------------------------------------------------------------
// Fish-tin crate
// ---------------------------------------------------------------------------
export function drawCrate(g, ctx) {
  const lx = localXOf(ctx);
  const st = crateState(lx);
  const x = CRATE.x;
  const lift = st.lift;
  const y0 = CRATE.y0 - lift;
  const y1 = CRATE.y1 - lift;
  const x0 = x - 45;
  const x1 = x + 45;

  // A few gold sparkles on the hit.
  if (st.bump > 0.05) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r = PX * (2 + st.bump * 6);
      R(g, x + Math.cos(a) * r, y0 + 8 + Math.sin(a) * r, PX, PX, i % 2 ? C.cream : C.gold);
    }
  }

  // Drop shadow, so the box reads as a solid object above the road.
  g.save();
  g.globalAlpha = 0.35;
  R(g, x0 + 10, y1 + 5, x1 - x0 - 10, 5, C.void);
  R(g, x1 + 5, y0 + 10, 5, y1 - y0 - 10, C.void);
  g.restore();

  // Crate silhouette: cut the four corners so it reads as a box, not a card.
  R(g, x0 + 5, y0 - 5, x1 - x0 - 10, y1 - y0 + 10, C.ink);
  R(g, x0 - 5, y0 + 5, x1 - x0 + 10, y1 - y0 - 10, C.ink);

  // Three boards with dark seams and vertical joints.
  R(g, x0, y0, x1 - x0, y1 - y0, C.brickDark);
  R(g, x0 + 5, y0 + 5, x1 - x0 - 10, 15, C.brick);
  R(g, x0 + 5, y0 + 25, x1 - x0 - 10, 15, C.brickLight);
  R(g, x0 + 5, y0 + 45, x1 - x0 - 10, 15, C.brick);
  R(g, x0 + 5, y0 + 20, x1 - x0 - 10, 5, C.brickDark);
  R(g, x0 + 5, y0 + 40, x1 - x0 - 10, 5, C.brickDark);
  for (const vx of [x0 + 30, x0 + 60]) {
    R(g, vx, y0 + 5, 5, 15, C.brickDark);
    R(g, vx, y0 + 45, 5, 15, C.brickDark);
  }
  // Corner irons: small brackets, not a full picture frame.
  for (const [rx, ry] of [[x0 + 5, y0 + 5], [x1 - 15, y0 + 5], [x0 + 5, y1 - 15], [x1 - 15, y1 - 15]]) {
    R(g, rx, ry, 10, 10, C.brickDark);
    R(g, rx + 5, ry + 5, 5, 5, C.gold);
    R(g, rx, ry, 5, 5, C.gold);
  }
  // A painted fish stencil across the boards, with one missing-cell eye.
  drawStencilFish(g, x, y0 + 32);

  // Lid: a plank lid with a gold ring handle; it flips up and back after the hit.
  const lidLift = st.open * 16;
  const lidShift = -st.open * 16;
  R(g, x0 - 5, y0 - 10, 10, 10, C.ink);
  R(g, x0, y0 - 5, 5, 5, C.gold);
  R(g, x0 - 5 + lidShift, y0 - 16 - lidLift, x1 - x0 + 10, 16, C.ink);
  R(g, x0 + lidShift, y0 - 11 - lidLift, x1 - x0, 11, C.brickLight);
  R(g, x0 + 5 + lidShift, y0 - 11 - lidLift, x1 - x0 - 10, 5, C.sand);
  R(g, x0 + 25 + lidShift, y0 - 21 - lidLift, 20, 10, C.ink);
  R(g, x0 + 30 + lidShift, y0 - 21 - lidLift, 10, 10, C.brickDark);
  R(g, x0 + 35 + lidShift, y0 - 21 - lidLift, 5, 5, C.gold);

  // +100 score pop.
  if (st.plus >= 0) {
    drawPixelText(g, '+100', st.plusX, st.plusY, {scale: 1, color: C.gold, shadow: C.ink});
  }
}

function drawStencilFish(g, cx, cy) {
  // Painted cream fish stencil: body, tail, two fins, a missing-cell eye.
  R(g, cx - 25, cy - 8, 40, 15, C.cream);
  R(g, cx + 15, cy - 3, 10, 5, C.cream);
  R(g, cx - 35, cy - 12, 10, 25, C.cream);
  R(g, cx - 30, cy - 3, 5, 5, C.brick);
  R(g, cx - 10, cy - 13, 15, 5, C.cream);
  R(g, cx - 10, cy + 7, 10, 5, C.cream);
  R(g, cx + 5, cy - 3, 5, 5, C.brickDark);
  R(g, cx + 15, cy + 2, 5, 5, C.brickDark);
  R(g, cx - 25, cy + 2, 5, 5, C.sand);
  R(g, cx - 35, cy + 13, 10, 5, C.brickDark);
}

// ---------------------------------------------------------------------------
// Golden fish
// ---------------------------------------------------------------------------
export function drawGoldenFish(g, ctx) {
  const t = localOf(ctx);
  const q = qOf(ctx);
  const f = fishState(t, q);
  if (!f) return;
  const x = f.x;
  const y = f.y;
  const wag = f.wiggle > 0 ? 1 : 0;
  // Four stepped speed lines behind the fish.
  for (let i = 0; i < 4; i++) {
    const rr = (i + 1) * 12;
    const a = f.angle + Math.PI;
    R(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr, PX, PX, i % 2 ? C.gold : C.cream);
  }
  // Ink silhouette, then gold body, sand flank, cream belly.
  R(g, x - 30, y - 15, 45, 30, C.ink);
  R(g, x + 10, y - 10, 25, 20, C.ink);
  R(g, x - 45, y - 20 + wag * 5, 20, 40, C.ink);
  R(g, x - 25, y - 10, 35, 20, C.gold);
  R(g, x + 10, y - 5, 20, 10, C.gold);
  R(g, x - 25, y, 30, 10, C.sand);
  R(g, x - 20, y + 5, 25, 5, C.cream);
  R(g, x - 40, y - 15 + wag * 5, 15, 30, C.coral);
  R(g, x - 35, y + 5 + wag * 5, 10, 10, C.rose);
  R(g, x - 10, y - 20, 15, 10, C.orange);
  R(g, x - 5, y + 10, 10, 5, C.orange);
  R(g, x + 10, y - 10, 5, 5, C.ink);
  R(g, x + 25, y - 5, 5, 5, C.ink);
  R(g, x - 20, y - 5, 5, 5, C.cream);
  R(g, x - 10, y, 5, 5, C.cream);
  // A moving highlight along the flank.
  R(g, x + Math.round(Math.sin(q * 9) * 5), y - 5, 5, 5, C.cream);
}

/** The gold tail still in the pouch, wriggling on the freeze frame. */
export function drawCaughtFish(g, ctx) {
  const st = caughtFishState(localOf(ctx));
  if (!st) return;
  const x = 878;
  const y = 500;
  const up = st.wag ? 5 : 0;
  R(g, x, y, 20, 10, C.ink);
  R(g, x + 5, y + 5 - up, 15, 10, C.gold);
  R(g, x + 20, y - 5 - up, 10, 20, C.ink);
  R(g, x + 25, y - 5 - up, 10, 15, C.gold);
  R(g, x + 20, y + 5 - up, 5, 5, C.cream);
  R(g, x + 30, y + 10, 5, 5, C.cream);
  // Two sparkles where the fish folds into the pouch.
  R(g, x - 5, y - 10, 5, 5, st.wag ? C.cream : C.gold);
  R(g, x + 40, y - 10, 5, 5, st.wag ? C.gold : C.cream);
}

// ---------------------------------------------------------------------------
// 1UP bubble + fireworks
// ---------------------------------------------------------------------------
export function drawOneUp(g, ctx) {
  const st = oneUpState(localOf(ctx));
  if (!st) return;
  const {x, y, w, h} = ONEUP;
  const top = y + (st.y - ONEUP.y);
  const left = x - w * 0.5;
  const right = x + w * 0.5;
  // Pop flash: four hard-edged rays behind the bubble on the first frames.
  if (st.pop < 0.85) {
    const r = 15 + st.pop * 25;
    R(g, x - r, top + h * 0.5 - 5, 10, 10, C.cream);
    R(g, x + r - 10, top + h * 0.5 - 5, 10, 10, C.cream);
    R(g, x - 5, top - r, 10, 10, C.cream);
    R(g, x - 5, top + h + r - 10, 10, 10, C.cream);
    R(g, left - 10, top + 10, 10, 10, C.gold);
    R(g, right, top + h - 20, 10, 10, C.gold);
  }
  // Stepped speech bubble: ink outline, cream face, gold inner rule.
  R(g, left, top, w, h, C.ink);
  R(g, left + 5, top + 5, w - 10, h - 10, C.cream);
  R(g, left + 10, top + 10, w - 20, h - 20, C.gold);
  R(g, left + 15, top + 15, w - 30, h - 30, C.cream);
  // Little metal corner brackets, so it reads as a game bubble.
  for (const [bx, by] of [[left + 5, top + 5], [right - 15, top + 5], [left + 5, top + h - 15], [right - 15, top + h - 15]]) {
    R(g, bx, by, 10, 10, C.sand);
    R(g, bx + 5, by + 5, 5, 5, C.cream);
  }
  // Tail: one solid stepped wedge down toward the beak.
  R(g, x - 35, top + h - 5, 30, 5, C.ink);
  R(g, x - 35, top + h, 35, 10, C.ink);
  R(g, x - 30, top + h + 10, 25, 10, C.ink);
  R(g, x - 30, top + h, 30, 10, C.cream);
  R(g, x - 25, top + h + 10, 20, 5, C.cream);
  R(g, x - 20, top + h + 15, 10, 5, C.cream);
  R(g, x - 30, top + h + 10, 5, 5, C.sand);
  // A gold star and two coral chips.
  R(g, left + 20, top + 10, 10, 10, C.coral);
  R(g, right - 25, top + 10, 10, 10, C.coral);
  R(g, left + 20, top + 10, 5, 5, C.cream);
  drawPixelText(g, '1UP', left + 15, top + 24, {scale: 2, color: C.orange, shadow: C.ink});
}

export function drawFireworks(g, ctx) {
  const t = localOf(ctx);
  const colors = [C.gold, C.cream, C.coral, C.foam, C.orange];
  for (let b = 0; b < ONEUP.bursts.length; b++) {
    const burst = ONEUP.bursts[b];
    const st = fireworkState(t, burst);
    if (!st) continue;
    const flash = st.u < 0.2 ? 20 : 0;
    if (flash > 0) {
      R(g, burst.x - flash * 0.5, burst.y - flash * 0.5, flash, flash, C.cream);
    }
    for (let i = 0; i < burst.n; i++) {
      const a = (i / burst.n) * TAU + b * 0.37;
      const r = st.radius;
      const px = burst.x + Math.cos(a) * r;
      const py = burst.y + Math.sin(a) * r * 0.85;
      const s = st.size * PX;
      R(g, px - PX, py - PX, s + 2 * PX, s + 2 * PX, C.ink);
      R(g, px, py, s, s, colors[(i + b) % colors.length]);
      const tr = r * 0.7;
      R(g, burst.x + Math.cos(a) * tr, burst.y + Math.sin(a) * tr * 0.85, PX, PX, colors[(i + b + 2) % colors.length]);
    }
  }
}

// ---------------------------------------------------------------------------
// Crab and signpost (behind the rider, on the road)
// ---------------------------------------------------------------------------
export function drawCrab(g, ctx) {
  const q = qOf(ctx);
  const lx = localXOf(ctx);
  const c = crabState(q, lx);
  const top = surfaceTop(c.x);
  const y = top - 35 - c.bob;
  // Shadow.
  R(g, c.x - 30, top - 5, 60, 5, C.brickDark);
  // Six legs, two frames.
  for (let i = 0; i < 3; i++) {
    const lx2 = c.x - 20 + i * 15;
    R(g, lx2, y + 25, 10, 5, C.ink);
    R(g, lx2 + (c.legs ? 5 : 0), y + 30, 5, 5, C.ink);
    R(g, c.x + 5 + i * 5, y + 25, 10, 5, C.ink);
    R(g, c.x + 5 + i * 5 + (c.legs ? 0 : 5), y + 30, 5, 5, C.ink);
  }
  // Shell: ink rim, coral dome, rose crown, sand highlight.
  R(g, c.x - 25, y, 50, 25, C.ink);
  R(g, c.x - 20, y + 5, 40, 15, C.coral);
  R(g, c.x - 15, y, 30, 5, C.rose);
  R(g, c.x - 15, y + 15, 30, 5, C.brick);
  R(g, c.x - 15, y + 5, 10, 5, C.sand);
  R(g, c.x - 5, y + 10, 5, 5, C.rose);
  R(g, c.x + 5, y + 10, 5, 5, C.rose);
  // Eye stalks: 2x3 cells with a cream eyeball and a black pupil.
  for (const ex of [c.x - 20, c.x + 10]) {
    R(g, ex, y - 15, 10, 15, C.ink);
    R(g, ex + 5, y - 15, 5, 10, C.cream);
    R(g, ex + 5, y - 10, 5, 5, C.ink);
  }
  // Claws: the left one is raised when the rider passes.
  const raise = c.wave > 0.2 ? 15 : 0;
  R(g, c.x - 45, y + 5 - raise, 20, 10, C.ink);
  R(g, c.x - 40, y + 5 - raise, 15, 5, C.coral);
  R(g, c.x - 45, y - 0 - raise, 10, 5, C.ink);
  R(g, c.x - 45, y - 0 - raise, 5, 5, C.cream);
  R(g, c.x + 25, y + 5, 20, 10, C.ink);
  R(g, c.x + 30, y + 10, 10, 5, C.gold);
  R(g, c.x + 40, y, 5, 10, C.ink);
}

export function drawSignpost(g, ctx) {
  const q = qOf(ctx);
  const x = SIGNPOST.x;
  const top = surfaceTop(x);
  // Pole.
  R(g, x - 5, top - 50, 10, 50, C.ink);
  R(g, x, top - 45, 5, 45, C.brickDark);
  R(g, x, top - 45, 5, 10, C.brickLight);
  // Fish-shaped board (generic sea sign, not a known game icon).
  const y = top - 85;
  R(g, x - 40, y + 5, 15, 15, C.ink);
  R(g, x - 35, y + 10, 10, 5, C.coral);
  R(g, x - 30, y + 5, 50, 20, C.ink);
  R(g, x - 25, y + 10, 40, 10, C.brick);
  R(g, x - 25, y + 10, 40, 5, C.brickLight);
  R(g, x + 15, y + 15, 10, 10, C.ink);
  R(g, x + 15, y + 15, 5, 5, C.cream);
  R(g, x - 20, y + 15, 20, 5, C.cream);
  R(g, x - 25, y + 20, 5, 5, C.coral);
  // A blinking lantern cell at the tail.
  R(g, x + 1, y + 22, 5, 5, Math.floor(q * 2) % 2 ? C.gold : C.brickLight);
}
