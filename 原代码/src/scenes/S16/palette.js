// S16 · 8-bit pixel game — indexed palette, layout and tiny maths.
//
// The whole panel is authored on a 300 x 200 virtual pixel grid (PX = 5 panel
// units). This module is constants + pure helpers only: no clocks, no random,
// no DOM, no module-level mutable state.

export const W = 1500;
export const H = 1000;
export const GROUND = 840;
export const CX = 750;
export const PX = 5;
export const TAU = Math.PI * 2;

/** 24-hue indexed palette. Shading only mixes these hues by hand-picked steps. */
export const C = Object.freeze({
  ink: '#0A0A14',
  void: '#16122A',
  indigo: '#232046',
  plum: '#3D2455',
  mauve: '#703766',
  rose: '#A9455C',
  coral: '#D9635E',
  orange: '#F08A46',
  gold: '#FFC24E',
  cream: '#FFF2C8',
  sand: '#E8B978',

  seaDeep: '#0E2E3C',
  seaDark: '#163F4E',
  seaMid: '#22606A',
  seaLight: '#3E8E88',
  foam: '#A7DEC6',

  cliffDark: '#221B30',
  cliffMid: '#3A2E44',
  cliffLight: '#5C4A62',

  brickDark: '#552B38',
  brick: '#8A4550',
  brickLight: '#BE655A',

  greenDark: '#1E4234',
  green: '#3A6E4A',
});

/** The only Chinese string on the plate. */
export const TITLE = Object.freeze({
  text: '8-bit像素游戏',
  x: 750,
  y: 158,
  size: 40,
  font: '700 40px "Noto Sans SC", "Microsoft YaHei", "SimHei", sans-serif',
  shadow: 5,
  letterSpacing: 2.5,
});

/** Hanging wooden level banner. */
export const BANNER = Object.freeze({
  x0: 470,
  y0: 70,
  x1: 1030,
  y1: 196,
  ropeL: 548,
  ropeR: 952,
  plank: 14,
  rivet: 9,
});

/** Terrain: a 40-unit sea-wall shelf, flat 840 outside [300, 1010]. */
export const TERRAIN = Object.freeze({
  riseStart: 300,
  shelfStart: 470,
  shelfEnd: 830,
  fallEnd: 1010,
  rise: 40,
  low: 800,
});

/** Coin rows. eat lead is the beak tip ahead of the ride origin. */
export const COIN_LEAD = 148;
export const COINS = Object.freeze([
  Object.freeze({x: 300, y: 488, row: 'A', i: 0}),
  Object.freeze({x: 350, y: 488, row: 'A', i: 1}),
  Object.freeze({x: 400, y: 488, row: 'A', i: 2}),
  Object.freeze({x: 450, y: 488, row: 'A', i: 3}),
  Object.freeze({x: 950, y: 500, row: 'B', i: 0}),
  Object.freeze({x: 1000, y: 500, row: 'B', i: 1}),
  Object.freeze({x: 1050, y: 500, row: 'B', i: 2}),
  Object.freeze({x: 1150, y: 502, row: 'C', i: 0}),
  Object.freeze({x: 1200, y: 502, row: 'C', i: 1}),
  Object.freeze({x: 1250, y: 502, row: 'C', i: 2}),
]);

/** Floating fish-tin crate, head-bumped by the crest. */
export const CRATE = Object.freeze({
  x: 600,
  y0: 370,
  y1: 435,
  hitX: 535,
  hitHalf: 55,
  lift: 14,
});

/** Golden fish: launched by the crate, caught on the bar-3 downbeat. */
export const FISH = Object.freeze({
  x0: 600,
  y0: 400,
  x1: 900,
  y1: 470,
  t0: 2.80,
  t1: 4.00,
  arc: 150,
});

/** The catch: a gold tail is left wriggling in the pouch after the 1UP pop. */
export const CATCH = Object.freeze({t0: 3.96, t1: 5.20});

/** 1UP bubble + firework bursts. */
export const ONEUP = Object.freeze({
  x: 930,
  y: 286,
  w: 200,
  h: 96,
  t0: 3.95,
  t1: 5.35,
  bursts: Object.freeze([
    Object.freeze({x: 980, y: 430, r: 150, t0: 3.20, life: 1.60, n: 16}),
    Object.freeze({x: 760, y: 420, r: 110, t0: 3.45, life: 1.10, n: 12}),
    Object.freeze({x: 700, y: 340, r: 90, t0: 3.90, life: 1.30, n: 10}),
  ]),
});

export const LIGHTHOUSE = Object.freeze({
  x: 1230,
  baseY: 600,
  topY: 470,
  lampY: 446,
});

export const CRAB = Object.freeze({x: 1100, y: GROUND, half: 22});

export const SIGNPOST = Object.freeze({x: 1300, y: GROUND});

export const EAT_LEAD = COIN_LEAD;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, u) => a + (b - a) * u;
export const mod = (a, n) => ((a % n) + n) % n;

export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

export function smoothRange(x, a, b) {
  if (b === a) return x >= b ? 1 : 0;
  return smoothstep01((x - a) / (b - a));
}

/** 0 -> 1 -> 0 bell with C1 ends. */
export function bump(x, a, b) {
  if (!(b > a)) return 0;
  const mid = (a + b) * 0.5;
  if (x <= a || x >= b) return 0;
  if (x < mid) return smoothstep01((x - a) / (mid - a));
  return smoothstep01((b - x) / (b - mid));
}

/** A short pulse centred on c, zero outside [c-w, c+w]. */
export function pulse(x, c, w) {
  const d = Math.abs(x - c);
  if (d >= w) return 0;
  const u = d / w;
  return 1 - u * u;
}

/** #RRGGBB -> rgba() with an alpha (same hue, allowed by the palette rules). */
export function rgba(hex, alpha) {
  const h = hex.slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

export default C;
