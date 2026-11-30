// S16 · terrain and the pixel sea-wall road.
//
// groundYAt is the single source of truth for both the stage's two-wheel fit and
// this file's road drawing. It is exactly GROUND_Y in both 120-unit seam zones,
// rises 40 units onto a shelf in the middle, and is C1 everywhere.
import {GROUND, PX, C, TERRAIN, clamp, smoothstep01} from './palette.js';

const RISE = TERRAIN.rise;
const LOW = TERRAIN.low;

export function groundYAt(localX) {
  const x = Number.isFinite(localX) ? localX : 0;
  if (x <= TERRAIN.riseStart || x >= TERRAIN.fallEnd) return GROUND;
  if (x < TERRAIN.shelfStart) {
    const u = (x - TERRAIN.riseStart) / (TERRAIN.shelfStart - TERRAIN.riseStart);
    return GROUND - RISE * smoothstep01(u);
  }
  if (x <= TERRAIN.shelfEnd) return LOW;
  const u = (x - TERRAIN.shelfEnd) / (TERRAIN.fallEnd - TERRAIN.shelfEnd);
  return LOW + RISE * smoothstep01(u);
}

/** Pixel-quantised road surface (one cell lower rather than one cell above). */
export function surfaceTop(localX) {
  return Math.ceil(groundYAt(localX) / PX) * PX;
}

const GRASS = Object.freeze([
  Object.freeze({x: 170, h: 4, lean: 1}),
  Object.freeze({x: 240, h: 3, lean: -1}),
  Object.freeze({x: 285, h: 2, lean: 1}),
  Object.freeze({x: 330, h: 4, lean: -1}),
  Object.freeze({x: 400, h: 3, lean: 1}),
  Object.freeze({x: 485, h: 2, lean: -1}),
  Object.freeze({x: 565, h: 3, lean: 1}),
  Object.freeze({x: 660, h: 2, lean: -1}),
  Object.freeze({x: 725, h: 4, lean: 1}),
  Object.freeze({x: 805, h: 3, lean: -1}),
  Object.freeze({x: 870, h: 2, lean: 1}),
  Object.freeze({x: 935, h: 4, lean: -1}),
  Object.freeze({x: 1020, h: 3, lean: 1}),
  Object.freeze({x: 1090, h: 2, lean: -1}),
  Object.freeze({x: 1170, h: 3, lean: 1}),
  Object.freeze({x: 1245, h: 4, lean: -1}),
  Object.freeze({x: 1320, h: 2, lean: 1}),
]);

const BLADES = Object.freeze([
  Object.freeze({dx: -5, h: 2, c: C.greenDark}),
  Object.freeze({dx: 0, h: 3, c: C.green}),
  Object.freeze({dx: 5, h: 1, c: C.greenDark}),
]);

const CHIPS = Object.freeze([
  Object.freeze({x: 220, y: 30, w: 2, h: 1, c: C.brickLight}),
  Object.freeze({x: 370, y: 55, w: 1, h: 2, c: C.sand}),
  Object.freeze({x: 510, y: 25, w: 2, h: 1, c: C.brickLight}),
  Object.freeze({x: 585, y: 65, w: 3, h: 1, c: C.brick}),
  Object.freeze({x: 655, y: 45, w: 1, h: 2, c: C.sand}),
  Object.freeze({x: 740, y: 70, w: 2, h: 1, c: C.brickLight}),
  Object.freeze({x: 880, y: 35, w: 1, h: 1, c: C.sand}),
  Object.freeze({x: 985, y: 60, w: 2, h: 1, c: C.brickLight}),
  Object.freeze({x: 1065, y: 30, w: 1, h: 2, c: C.sand}),
  Object.freeze({x: 1190, y: 55, w: 2, h: 1, c: C.brick}),
  Object.freeze({x: 1275, y: 75, w: 3, h: 1, c: C.brickLight}),
  Object.freeze({x: 1345, y: 40, w: 1, h: 1, c: C.sand}),
]);

const SHELLS = Object.freeze([
  Object.freeze({x: 315, y: 85, kind: 0}),
  Object.freeze({x: 545, y: 95, kind: 1}),
  Object.freeze({x: 905, y: 105, kind: 2}),
  Object.freeze({x: 1120, y: 85, kind: 0}),
  Object.freeze({x: 1260, y: 100, kind: 1}),
]);

const STUDS = Object.freeze([150, 250, 450, 650, 850, 1050, 1250, 1350]);

const BOULDERS = Object.freeze([
  Object.freeze({x: 200, w: 7, h: 3}),
  Object.freeze({x: 520, w: 9, h: 4}),
  Object.freeze({x: 855, w: 6, h: 2}),
  Object.freeze({x: 1180, w: 8, h: 3}),
]);

const BARNACLES = Object.freeze([210, 385, 690, 950, 1125, 1305]);

const WEED = Object.freeze([
  Object.freeze({x: 640, h: 3}),
  Object.freeze({x: 1040, h: 2}),
  Object.freeze({x: 1290, h: 3}),
]);

function qOf(ctx) {
  if (Number.isFinite(ctx?.quantizedLocalT)) return ctx.quantizedLocalT;
  if (Number.isFinite(ctx?.localT)) return ctx.localT;
  return 0;
}

/** Draw the road + cliff in quantised vertical runs (fast and hard-edged). */
export function drawGround(g, ctx) {
  const gy = typeof ctx?.groundYAt === 'function' ? ctx.groundYAt : groundYAt;
  const q = qOf(ctx);
  g.save();
  g.imageSmoothingEnabled = false;

  // Group cells with the same snapped top into runs.
  const cellFrom = -4;
  const cellTo = Math.ceil(1500 / PX) + 4;
  let runStart = cellFrom;
  let runTop = topAt(cellFrom * PX, gy);
  for (let i = cellFrom + 1; i <= cellTo; i++) {
    const top = i <= Math.ceil(1500 / PX) + 3 ? topAt(i * PX, gy) : -1;
    if (top === runTop) continue;
    drawRun(g, runStart, i - 1, runTop);
    runStart = i;
    runTop = top;
  }

  // Brick mortar columns every 45 units, following the surface.
  for (let x = 10; x <= 1490; x += 45) {
    const top = topAt(x, gy);
    g.fillStyle = C.brickDark;
    g.fillRect(x, top + 10, PX, 30);
    g.fillStyle = C.brickLight;
    g.fillRect(x + PX, top + 10, PX, 5);
  }

  // Scattered brick chips and embedded shells.
  for (const chip of CHIPS) {
    const top = topAt(chip.x, gy);
    g.fillStyle = chip.c;
    g.fillRect(chip.x, top + chip.y, chip.w * PX, chip.h * PX);
  }
  for (const shell of SHELLS) {
    const top = topAt(shell.x, gy);
    drawShell(g, shell.x, top + shell.y, shell.kind);
  }

  // Boulders embedded in the rock face under the wall.
  for (const b of BOULDERS) {
    const top = topAt(b.x, gy);
    const w = b.w * PX;
    const h = b.h * PX;
    g.fillStyle = C.cliffDark;
    g.fillRect(b.x - PX, top + 46 + h, w + 2 * PX, PX);
    g.fillStyle = C.cliffMid;
    g.fillRect(b.x, top + 46, w, h);
    g.fillStyle = C.cliffLight;
    g.fillRect(b.x, top + 46, w, PX);
    g.fillRect(b.x + w - PX, top + 46, PX, h);
    g.fillStyle = C.cliffDark;
    g.fillRect(b.x + PX, top + 46 + h - PX, w - 2 * PX, PX);
    g.fillStyle = C.void;
    g.fillRect(b.x + PX, top + 46 + PX, PX, PX);
  }

  // Barnacle pairs on the brick face.
  for (const x of BARNACLES) {
    const top = topAt(x, gy);
    g.fillStyle = C.cream;
    g.fillRect(x, top + 45, PX, PX);
    g.fillRect(x + 2 * PX, top + 55, PX, PX);
    g.fillStyle = C.sand;
    g.fillRect(x + PX, top + 45, PX, PX);
    g.fillRect(x + 3 * PX, top + 55, PX, PX);
  }

  // A few strands of weed hanging over the wall, swaying on the 10 fps clock.
  for (let i = 0; i < WEED.length; i++) {
    const weed = WEED[i];
    const top = topAt(weed.x, gy);
    const sway = ((Math.floor(q * 5) + i) % 3) - 1;
    for (let s = 0; s < weed.h; s++) {
      g.fillStyle = s === 0 ? C.green : C.greenDark;
      g.fillRect(weed.x + sway * PX * (s > 0 ? 1 : 0), top + 40 + s * 10, PX, 10);
    }
    g.fillStyle = C.green;
    g.fillRect(weed.x + sway * PX, top + 40 + weed.h * 10, PX, PX);
  }

  // Gold road studs along the top lip.
  for (const x of STUDS) {
    const top = topAt(x, gy);
    g.fillStyle = C.cream;
    g.fillRect(x, top, PX, PX);
    g.fillStyle = C.gold;
    g.fillRect(x + PX, top, PX, PX);
  }

  // Low grass tufts: never inside a seam zone.
  for (let i = 0; i < GRASS.length; i++) {
    const tuft = GRASS[i];
    const top = topAt(tuft.x, gy);
    const sway = ((Math.floor(q * 6) + i) % 3) - 1;
    for (let b = 0; b < BLADES.length; b++) {
      const blade = BLADES[b];
      g.fillStyle = blade.c;
      const cells = Math.max(1, Math.round((blade.h + tuft.h) * 0.5));
      const h = cells * PX;
      const dx = blade.dx + (b === 1 ? sway * PX : 0) + tuft.lean * PX;
      g.fillRect(tuft.x + dx, top - h, PX, h);
      g.fillRect(tuft.x + dx, top + PX, PX, PX);
    }
  }

  g.restore();
}

function topAt(x, gy) {
  return Math.ceil(gy(x) / PX) * PX;
}

function drawRun(g, cellStart, cellEnd, top) {
  const x = cellStart * PX;
  const w = (cellEnd - cellStart + 1) * PX;
  const bands = [
    [top - PX, 1, C.ink],
    [top, 1, C.gold],
    [top + PX, 1, C.sand],
    [top + 10, 1, C.cream],
    [top + 15, 1, C.brickLight],
    [top + 20, 1, C.brickDark],
    [top + 25, 3, C.brick],
    [top + 40, 1, C.brickDark],
    [top + 45, 7, C.cliffMid],
    [top + 80, 2, C.cliffDark],
    [top + 90, 6, C.void],
    [top + 120, 1000, C.void],
  ];
  for (const [y, h, color] of bands) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h * PX);
  }
  // Brick course line: one cell of mortar through the running bond.
  g.fillStyle = C.brickDark;
  g.fillRect(x, top + 35, w, PX);
  // Strata: two 1-cell lines that follow the stepped surface.
  g.fillStyle = C.cliffLight;
  g.fillRect(x, top + 50, w, PX);
  g.fillStyle = C.cliffDark;
  g.fillRect(x, top + 72, w, PX);
  // The transition from rock to the deep soil is a one-cell checker, not a hard edge.
  const y0 = top + 120;
  const rowOffset = Math.round(y0 / 10) % 2;
  g.fillStyle = C.cliffDark;
  for (let r = 0; r < 2; r++) {
    const base = ((rowOffset + r) % 2) * PX;
    for (let xx = x + base; xx < x + w; xx += 10) g.fillRect(xx, y0 + r * 10, PX, PX);
  }
}

function drawShell(g, x, y, kind) {
  g.fillStyle = C.cream;
  if (kind === 0) {
    g.fillRect(x, y, 3 * PX, PX);
    g.fillRect(x + PX, y - PX, PX, PX);
    g.fillStyle = C.sand;
    g.fillRect(x + PX, y, PX, PX);
  } else if (kind === 1) {
    g.fillRect(x, y, 2 * PX, PX);
    g.fillRect(x + PX, y - PX, PX, PX);
    g.fillStyle = C.coral;
    g.fillRect(x, y - PX, PX, PX);
  } else {
    g.fillRect(x, y, PX, 2 * PX);
    g.fillRect(x + PX, y, PX, 3 * PX);
    g.fillRect(x + 2 * PX, y + PX, PX, 2 * PX);
    g.fillStyle = C.sand;
    g.fillRect(x + PX, y - PX, PX, PX);
  }
}

export const SEAM_SAFE = Object.freeze({
  left: [-120, 120],
  right: [1380, 1620],
});

export function seamDeviation(step = 2) {
  let worst = 0;
  for (let x = -120; x <= 120; x += step) worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND));
  for (let x = 1380; x <= 1620; x += step) worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND));
  return worst;
}

export function slopeAt(x, eps = 0.5) {
  return (groundYAt(x + eps) - groundYAt(x - eps)) / (2 * eps);
}

export default groundYAt;
