// S18 · 蒸汽波 / Vaporwave — palette, layout constants, deterministic maths.
//
// Pure constants + pure functions only: no clock, no unseeded randomness, no DOM,
// no module-level mutable state. World slot 18, t = 141.0–149.0 s.
// Canvas 1500×1000 (3:2), GROUND_Y 840, PITCH 1510, SEAM_MARGIN 120.
//
// Visual language: a 2010s vaporwave postcard — magenta/cyan dusk, banded sun,
// perspective grid used ONLY as a backdrop (the riding road stays horizontal),
// low-poly palms, a classical marble bust on a broken column, a Win95-ish
// floating window and VHS tracking artefacts.

export const W = 1500;
export const H = 1000;
export const CX = 750;
export const GROUND = 840;
export const HORIZON = 700;
export const ROAD_TOP = 836;
export const PITCH = 1510;
export const TAU = Math.PI * 2;

/** The riding lane is a horizontal band at the standard ground line. */
export const ROAD = Object.freeze({
  top: ROAD_TOP,
  ground: GROUND,
  bottom: H,
  dashY: 912,
  dashPeriod: 84,
  dashLength: 46,
});

/** Statue / column geometry (all panel-local units). */
export const STATUE = Object.freeze({
  cx: 1055,
  plinth: {x0: 962, x1: 1148, top: 800, bottom: GROUND},
  body: {x0: 974, x1: 1136, top: 704, bottom: 800},
  plaque: {x0: 982, x1: 1128, y0: 740, y1: 792},
  shaft: {x0: 1006, x1: 1104, top: 590, bottom: 704},
  capital: {x0: 983, x1: 1127, top: 562, bottom: 592},
  neckPivot: {x: 1055, y: 552},
  head: {x: 1055, y: 487, rx: 44, ry: 55},
  halo: {x: 1055, y: 480, r: 92},
  title: '蒸汽波',
  titleSize: 46,
  titleY: 767,
});

/** Broken column at the left centre. */
export const BROKEN = Object.freeze({
  x: 520,
  baseY: GROUND,
  topY: 734,
  halfW: 42,
  drum: {x: 424, y: 819, rx: 66, ry: 21},
});

/** Two low-poly palms. Kept clear of both 120-unit seam zones. */
export const PALMS = Object.freeze([
  {x: 330, baseY: GROUND, topX: 286, topY: 462, scale: 1.0, phase: 0.3, seed: 'S18/palm/left/v1'},
  {x: 1216, baseY: GROUND, topX: 1248, topY: 486, scale: 0.88, phase: 2.1, seed: 'S18/palm/right/v1'},
]);

/** Win95-ish floating window. */
export const WINDOW = Object.freeze({
  x: 150,
  y: 182,
  w: 214,
  h: 126,
  tilt: -0.032,
  title: '2016',
});

/** Sun disc. */
export const SUN = Object.freeze({x: 760, y: 420, r: 180});

/** Font stacks: locally installed, redistributable (SIL OFL 1.1). */
export const FONT_ZH = '"Noto Serif SC", "Source Han Serif SC", "STSong", serif';
export const FONT_SANS = '"Noto Sans SC", "Microsoft YaHei", "Source Han Sans SC", sans-serif';
export const FONT_MONO = '"Cascadia Mono", "Consolas", "Courier New", monospace';

/** Sky gradient stops, shared by the fill and by the sun-slit sampling. */
export const SKY_STOPS = Object.freeze([
  {y: 0, c: '#060118'},
  {y: 90, c: '#0A0222'},
  {y: 190, c: '#13042F'},
  {y: 300, c: '#250747'},
  {y: 400, c: '#450B62'},
  {y: 490, c: '#7A137A'},
  {y: 565, c: '#B61B86'},
  {y: 630, c: '#ED3F9B'},
  {y: 675, c: '#FF72B7'},
  {y: 700, c: '#FF9CCB'},
]);

export const C = Object.freeze({
  // sky
  skyDeep: '#060118',
  sky0: '#0A0222',
  sky1: '#13042F',
  sky2: '#250747',
  sky3: '#450B62',
  sky4: '#7A137A',
  sky5: '#B61B86',
  sky6: '#ED3F9B',
  sky7: '#FF72B7',
  horizonPink: '#FF9CCB',

  // sun
  sunTop: '#FFEF8A',
  sunMid: '#FFB347',
  sunLow: '#FF5B8F',
  sunDeep: '#FF2E86',
  sunRim: '#FF77C6',

  // neon
  magenta: '#FF2FA0',
  magentaHot: '#FF66C4',
  magentaPale: '#FFB3E2',
  cyan: '#35F1E8',
  cyanHot: '#8CFFF7',
  cyanDeep: '#1AA9B8',
  violet: '#8B4BFF',
  gold: '#F3D285',
  goldDeep: '#C99A4A',
  goldDark: '#8C5F27',

  // marble
  marble0: '#FFF8F3',
  marble1: '#F2E6E6',
  marble2: '#DCCAD6',
  marble3: '#BFAEC3',
  marble4: '#9A83A4',
  marble5: '#75617F',
  marblePink: '#F7D9DF',
  marbleCool: '#D9E1F0',
  vein: '#B9A1BD',
  crack: '#8E7692',

  // chrome
  chrome0: '#FFFFFF',
  chrome1: '#E8F7FF',
  chrome2: '#C3DEF0',
  chrome3: '#8FA8C8',
  chrome4: '#5B7098',
  chrome5: '#2F3A5A',

  // road / silhouettes
  road0: '#08040F',
  road1: '#110823',
  road2: '#1B0D31',
  road3: '#2A1547',
  asphalt: '#160B2A',
  palm0: '#16062B',
  palm1: '#230A3F',
  palm2: '#331055',
  mountain0: '#240A42',
  mountain1: '#160630',
  mountain2: '#0F0422',

  // win95
  winFace: '#C4C4CC',
  winLight: '#FFFFFF',
  winShadow: '#5E5E6A',
  winDeep: '#3A3A46',
  winClient: '#EFEDF4',
  winTitle0: '#2A0B5A',
  winTitle1: '#8A1F9A',
  winTitle2: '#D94AA8',
  winText: '#FFF2FF',

  // misc
  black: '#05020B',
  white: '#FFFFFF',
  dusk: '#2B0D4D',
  shadow: '#12041F',
  dust: '#FFD9F4',
  snow: '#D8FBFF',
});

export const SEED = Object.freeze({
  stars: 'S18/stars/v1',
  cloud: 'S18/cloud/v1',
  mountain: 'S18/mountain/v1',
  grid: 'S18/grid/v1',
  road: 'S18/road/v1',
  palm: 'S18/palm/v1',
  statue: 'S18/statue/v1',
  marble: 'S18/marble/v1',
  win: 'S18/win/v1',
  dust: 'S18/dust/v1',
  vhs: 'S18/vhs/v1',
  rider: 'S18/rider/v1',
  glitch: 'S18/glitch/v1',
});

// ---------------------------------------------------------------------------
// Maths
// ---------------------------------------------------------------------------
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

export function smoothRange(x, a, b) {
  if (b === a) return x >= b ? 1 : 0;
  return smoothstep01((x - a) / (b - a));
}

/** 0 → 1 → 0 bell with zero endpoints and zero derivative at both ends. */
export function bump(x, a, b) {
  if (!(b > a)) return 0;
  if (x <= a || x >= b) return 0;
  const u = (x - a) / (b - a);
  return Math.pow(Math.sin(Math.PI * u), 2);
}

export function mod(a, n) {
  return ((a % n) + n) % n;
}

/** FNV-1a style stateless hash in [0,1). */
export function hashUnit(seed, i = 0, j = 0, k = 0) {
  let h = 0x811c9dc5;
  const s = String(seed) + '|' + (i | 0) + '|' + (j | 0) + '|' + (k | 0);
  for (let n = 0; n < s.length; n++) {
    h ^= s.charCodeAt(n);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const hashSigned = (seed, i = 0, j = 0) => hashUnit(seed, i, j) * 2 - 1;

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------
export function parseHex(hex) {
  let h = String(hex).trim();
  if (h[0] === '#') h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, alpha = 1) {
  if (typeof hex !== 'string') return 'rgba(255,255,255,' + alpha + ')';
  if (hex.startsWith('rgb')) return hex;
  const [r, g, b] = parseHex(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp01(alpha) + ')';
}

export function mix(a, b, t) {
  const u = clamp01(t);
  const pa = parseHex(a);
  const pb = parseHex(b);
  const ch = (i) => Math.round(lerp(pa[i], pb[i], u));
  return '#' + [ch(0), ch(1), ch(2)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Sample the sky gradient at a given local y (used to cut the sun's bands). */
export function skyColorAt(y) {
  const yy = clamp(y, 0, SKY_STOPS[SKY_STOPS.length - 1].y);
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const a = SKY_STOPS[i - 1];
    const b = SKY_STOPS[i];
    if (yy <= b.y) {
      const u = (yy - a.y) / Math.max(1e-9, b.y - a.y);
      return mix(a.c, b.c, smoothstep01(u) * 0.35 + u * 0.65);
    }
  }
  return SKY_STOPS[SKY_STOPS.length - 1].c;
}

/** Vertical sky gradient for the full panel. */
export function skyGradient(g, y0 = 0, y1 = HORIZON) {
  const grad = g.createLinearGradient(0, y0, 0, y1);
  for (const stop of SKY_STOPS) {
    grad.addColorStop(clamp01((stop.y - y0) / Math.max(1, y1 - y0)), stop.c);
  }
  return grad;
}

/** Marble gradient: warm ivory high-light to cool lilac shadow. */
export function marbleGradient(g, x0, y0, x1, y1, warm = 1) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, warm ? C.marble0 : C.marbleCool);
  grad.addColorStop(0.34, C.marble1);
  grad.addColorStop(0.62, C.marble2);
  grad.addColorStop(0.84, C.marble3);
  grad.addColorStop(1, C.marble4);
  return grad;
}

/** Chrome gradient along a tube (pink at one end, ice at the other). */
export function chromeGradient(g, a, b, hot = 1) {
  const grad = g.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, hot ? C.magentaPale : C.chrome1);
  grad.addColorStop(0.28, C.chrome0);
  grad.addColorStop(0.52, C.chrome2);
  grad.addColorStop(0.78, C.chrome3);
  grad.addColorStop(1, hot ? C.cyanHot : C.chrome4);
  return grad;
}

export default {
  W, H, CX, GROUND, HORIZON, ROAD_TOP, PITCH, TAU, C, SEED, STATUE, PALMS, WINDOW, SUN,
  clamp, clamp01, lerp, smoothstep01, smoothRange, bump, mod, hashUnit, hashSigned,
  rgba, mix, skyColorAt, skyGradient, marbleGradient, chromeGradient,
};
