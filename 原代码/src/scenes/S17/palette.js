// S17 · 早期聊天窗口 / Early Chat Window — palette, type, geometry helpers.
//
// One 2003-ish desktop chat client, entirely fictional ("飞鸟通" / Flying-Bird
// Messenger). The lower half of the window is a full-bleed retro GIF player; the
// pelican is drawn as a low-colour, ordered-dithered pixel sprite and rides along
// the composer shelf at GROUND_Y = 840.
//
// Everything here is static data + pure geometry helpers. No time, no random,
// no DOM, no cross-frame state. See brief/scenes/S17-design.md §2–§6.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';

export const W = PANEL_WIDTH;
export const H = PANEL_HEIGHT;
export const GROUND = GROUND_Y;

// ---------------------------------------------------------------------------
// Window geometry (panel units). The window deliberately bleeds past both side
// edges so the 1500-wide plate always sits inside the same piece of chrome; the
// 10-unit stage gutter covers the remainder at a seam.
// ---------------------------------------------------------------------------
export const WIN = Object.freeze({
  x: -24,
  y: 44,
  w: 1548,
  h: 908,
  right: 1524,
  bottom: 952,
  titleTop: 44,
  titleBottom: 102,
  menuTop: 102,
  menuBottom: 130,
  toolTop: 130,
  toolBottom: 168,
  contentTop: 168,
  splitX: 276,
  mediaTop: 452,
  inputTop: 840,
  inputBottom: 916,
  statusTop: 916,
  statusBottom: 952,
  taskbarTop: 952,
});

export const MEDIA = Object.freeze({
  x: 0,
  y: 452,
  w: 1500,
  h: 388,
  innerX: 6,
  innerTop: 460,
  innerBottom: 840,
  innerW: 1488,
  innerH: 380,
});

export const CHAT = Object.freeze({
  x: 276,
  y: 168,
  w: 1224,
  h: 284,
  headerTop: 168,
  headerBottom: 214,
  messageTop: 214,
  messageBottom: 452,
});

export const CONTACTS = Object.freeze({
  x: 0,
  y: 168,
  w: 276,
  h: 284,
  headerTop: 168,
  headerBottom: 204,
  searchTop: 208,
  searchBottom: 238,
  groupTop: 242,
  groupBottom: 264,
  rowTop: 266,
  rowH: 44,
  scrollX: 260,
});

export const INPUT = Object.freeze({
  y: 840,
  bottom: 916,
  fieldX: 12,
  fieldY: 850,
  fieldW: 1188,
  fieldH: 56,
  smileX: 1212,
  smileW: 44,
  gifX: 1264,
  gifW: 44,
  sendX: 1320,
  sendW: 176,
  sendY: 848,
  sendH: 60,
});

// ---------------------------------------------------------------------------
// 2000s UI palette. Silver bevels, XP-adjacent blue title, no real brand hues.
// ---------------------------------------------------------------------------
export const C = Object.freeze({
  ink: '#1E2028',
  inkSoft: '#4A4E58',
  dim: '#777B84',
  hair: '#A7A49B',

  face: '#D4D0C8',
  faceHi: '#ECE9E2',
  faceTop: '#E4E1DA',
  faceLow: '#C4C0B7',
  bevelHi: '#FFFFFF',
  bevelLo: '#807C72',
  bevelDeep: '#4A4740',
  outer: '#2B2B2B',

  titleA: '#0B3A6E',
  titleB: '#2E6BA8',
  titleC: '#7FB2E2',
  titleText: '#FFFFFF',
  titleDim: '#CBE4FB',

  blueSelA: '#2F5F9E',
  blueSelB: '#5A8FC9',
  bluePale: '#DCE6F2',
  blueEdge: '#7D97B5',
  blueDeep: '#284A75',

  paper: '#F7F4EC',
  paperDot: '#D9D5C8',
  bubbleMine: '#FBF0C8',
  bubbleMineEdge: '#C7AE63',
  bubbleFriend: '#DCE6F2',
  bubbleFriendEdge: '#8FA6C4',

  statusGreen: '#2E9B4F',
  statusYellow: '#D8A61C',
  statusGray: '#8C8C8C',
  alert: '#C0392B',
  toastA: '#FFF4B8',
  toastB: '#F4D05A',
  toastEdge: '#A87C10',

  taskA: '#1F4E9B',
  taskB: '#3C7BC4',
  taskC: '#78AEE3',
  tray: '#BFD9F2',

  wallpaperA: '#0B3F52',
  wallpaperB: '#1E8C8C',
  wallpaperC: '#5FBDB2',

  // GIF viewer / low-colour landscape (24-ish colours, ordered dither)
  gifSky0: '#0D1730',
  gifSky1: '#1D2B52',
  gifSky2: '#3A3C72',
  gifSky3: '#6A4A75',
  gifSky4: '#A84F6E',
  gifSky5: '#E87A5C',
  gifSky6: '#F2B36A',
  gifSun: '#FFE9B0',
  gifSun2: '#F7C97A',
  gifSun3: '#E8A05C',
  gifCloud: '#F5D3C4',
  gifCloudShade: '#C98A92',
  gifFar: '#3A3358',
  gifFar2: '#2A2747',
  gifMid: '#274A4A',
  gifMid2: '#1C3839',
  gifGrass0: '#24463A',
  gifGrass1: '#2F5D46',
  gifGrass2: '#4E8A5A',
  gifGrass3: '#76B36A',
  gifPath0: '#8F6B45',
  gifPath1: '#C9A46A',
  gifPath2: '#E1C08A',
  gifStone: '#6E5A4A',
  gifFire: '#FFE86A',
  gifFire2: '#B7F07A',
  gifGlitch: '#57E0C0',
  gifInk: '#101526',

  // rider pixel palette (GIF subset)
  riderInk: '#1B1B2F',
  riderInkSoft: '#2E2A4A',
  body0: '#FFF8E8',
  body1: '#F4E7CE',
  body2: '#E3CDA9',
  body3: '#C9A77C',
  body4: '#A57E5A',
  body5: '#8F6A4B',
  wing0: '#FFF3DC',
  wing1: '#E6D2B0',
  wing2: '#C6A97F',
  farBody0: '#D9C8AE',
  farBody1: '#BFA98C',
  farBody2: '#9C8264',
  beak0: '#FFD06A',
  beak1: '#F2A23C',
  beak2: '#C9711F',
  beak3: '#8E4312',
  pouch0: '#F7A08A',
  pouch1: '#E86F5C',
  pouch2: '#B8453A',
  pouch3: '#8E2B2A',
  leg0: '#F0A05A',
  leg1: '#D07B3A',
  leg2: '#A45826',
  bike0: '#73CFE0',
  bike1: '#3C8FA8',
  bike2: '#1D5C70',
  bike3: '#123A46',
  tyre0: '#30304A',
  tyre1: '#1C1C30',
  rim0: '#E6F2F4',
  rim1: '#A9C6CE',
  metal0: '#D8E6EA',
  metal1: '#9FB4BC',
  saddle0: '#A9694A',
  saddle1: '#7A4030',
  saddle2: '#4D2620',
  gold: '#F2C14E',
  gold2: '#B9862A',
  accentPink: '#FF4F9A',
  accentMint: '#57E0C0',
  glint: '#FFFFFF',

  // UI icons
  iconFolder: '#D8B45A',
  iconFolder2: '#A9852F',
  iconDoc: '#F4F2EC',
  iconMonitor: '#5C7A86',
  iconHeart: '#E2568A',
  iconGif: '#2E8B57',
});

export const FONT_UI = '"SimSun", "NSimSun", "Songti SC", "Microsoft YaHei", serif';
export const FONT_TITLE = '"SimHei", "Heiti SC", "Microsoft YaHei", sans-serif';
export const FONT_NUM = 'Tahoma, "Segoe UI", Arial, sans-serif';
export const FONT_MONO = 'Consolas, "Cascadia Mono", monospace';

export const SEED = Object.freeze({
  dither: 'S17/gif/dither/v1',
  sky: 'S17/gif/sky/v1',
  cloud: 'S17/gif/cloud/v1',
  fire: 'S17/gif/firefly/v1',
  grass: 'S17/gif/grass/v1',
  stone: 'S17/gif/stone/v1',
  fence: 'S17/gif/fence/v1',
  dust: 'S17/ui/dust/v1',
  spark: 'S17/rider/spark/v1',
  avatar: 'S17/avatar/v1',
  glitch: 'S17/gif/glitch/v1',
});

// ---------------------------------------------------------------------------
// Math / colour helpers
// ---------------------------------------------------------------------------
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep01 = (x) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const smoothRange = (x, a, b) => (b === a ? (x >= b ? 1 : 0) : smoothstep01((x - a) / (b - a)));
export const mod = (a, n) => ((a % n) + n) % n;
export const TAU = Math.PI * 2;

/** 0 -> 1 -> 0 bump between a and b. */
export function bump(x, a, b) {
  if (!(b > a)) return 0;
  const mid = (a + b) / 2;
  if (x <= a || x >= b) return 0;
  if (x < mid) return smoothstep01((x - a) / (mid - a));
  return smoothstep01((b - x) / (b - mid));
}

/** #RRGGBB -> rgba(). */
export function rgba(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

/** Linear blend of two #RRGGBB strings. */
export function mix(a, b, t) {
  const u = clamp01(t);
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
  const r = Math.round(lerp(ch(pa, 0), ch(pb, 0), u));
  const g = Math.round(lerp(ch(pa, 2), ch(pb, 2), u));
  const bl = Math.round(lerp(ch(pa, 4), ch(pb, 4), u));
  return '#' + [r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** 4x4 Bayer matrix (0..15); the single source of the GIF dither. */
export const BAYER4 = Object.freeze([
  Object.freeze([0, 8, 2, 10]),
  Object.freeze([12, 4, 14, 6]),
  Object.freeze([3, 11, 1, 9]),
  Object.freeze([15, 7, 13, 5]),
]);

/** Ordered threshold in [0,1) for a cell coordinate. */
export function bayer(gx, gy) {
  const x = ((Math.floor(gx) % 4) + 4) % 4;
  const y = ((Math.floor(gy) % 4) + 4) % 4;
  return (BAYER4[y][x] + 0.5) / 16;
}

/** Pick a dither shade: amount 0 = base, ~0.5 = alt, ~1 = deep. */
export function ditherRamp(gx, gy, amount, base, alt, deep) {
  const a = clamp01(amount);
  const b = bayer(gx, gy);
  if (a <= 0.001) return base;
  if (a >= 0.999) return deep ?? alt;
  if (a > 0.62) {
    const t = (a - 0.62) / 0.38;
    if (b < t) return deep ?? alt;
    return alt;
  }
  if (b < a / 0.62) return alt;
  return base;
}

/** Snap a value to the pixel grid. */
export const snap = (v, cell = 5) => Math.round(v / cell) * cell;

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------
export function text(g, str, x, y, opts = {}) {
  const {
    font = '18px ' + FONT_UI,
    fill = C.ink,
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    shadow = null,
    shadowDy = 1,
    tracking = 0,
  } = opts;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (tracking) g.letterSpacing = tracking + 'px';
  if (shadow) {
    g.fillStyle = shadow;
    g.fillText(str, x, y + shadowDy);
    g.fillStyle = fill;
  }
  g.fillText(str, x, y);
  g.restore();
}

export function hLine(g, x1, x2, y, opts = {}) {
  const {color = C.hair, lw = 1, alpha = 1, dash = null} = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2, y);
  g.stroke();
  g.restore();
}

export function vLine(g, x, y1, y2, opts = {}) {
  const {color = C.hair, lw = 1, alpha = 1, dash = null} = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x, y1);
  g.lineTo(x, y2);
  g.stroke();
  g.restore();
}

export function fillRect(g, x, y, w, h, color, alpha = 1) {
  if (!(w > 0 && h > 0)) return;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

export function strokeRect(g, x, y, w, h, color, lw = 1, alpha = 1) {
  if (!(w > 0 && h > 0)) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.strokeRect(x, y, w, h);
  g.restore();
}

/**
 * Classic 3D bevel box.
 * raised=true: white top/left, dark bottom/right (a button).
 * raised=false: dark top/left, white bottom/right (a sunken well).
 */
export function bevel(g, x, y, w, h, opts = {}) {
  const {
    face = C.face,
    hi = C.bevelHi,
    lo = C.bevelLo,
    deep = C.outer,
    raised = true,
    bev = 2,
    outer = true,
    alpha = 1,
  } = opts;
  if (!(w > 0 && h > 0)) return;
  g.save();
  g.globalAlpha *= alpha;
  if (outer) {
    g.fillStyle = deep;
    g.fillRect(x, y, w, h);
  }
  const x0 = outer ? x + 1 : x;
  const y0 = outer ? y + 1 : y;
  const w0 = outer ? w - 2 : w;
  const h0 = outer ? h - 2 : h;
  const top = raised ? hi : lo;
  const bot = raised ? lo : hi;
  // top + left
  g.fillStyle = top;
  g.fillRect(x0, y0, w0, bev);
  g.fillRect(x0, y0, bev, h0);
  // bottom + right
  g.fillStyle = bot;
  g.fillRect(x0, y0 + h0 - bev, w0, bev);
  g.fillRect(x0 + w0 - bev, y0, bev, h0 - bev);
  // face
  g.fillStyle = face;
  g.fillRect(x0 + bev, y0 + bev, w0 - bev * 2, h0 - bev * 2);
  g.restore();
}

/** Thin two-tone separator line used all over the chrome. */
export function groove(g, x, y, w, h = 2) {
  fillRect(g, x, y, w, 1, C.bevelLo);
  fillRect(g, x, y + 1, w, 1, C.bevelHi);
}

/** Pixel-square sticker icon background. */
export function pixelPanel(g, x, y, w, h, color) {
  fillRect(g, x, y, w, h, color);
  strokeRect(g, x, y, w, h, C.riderInk, 1);
}

// ---------------------------------------------------------------------------
// Fictional brand: a pelican-in-a-blue-square glyph, drawn on a 5-unit grid.
// Used on the title bar, the Start button and the tray. Original.
// ---------------------------------------------------------------------------
export function drawBirdLogo(g, x, y, size, opts = {}) {
  const {bg = '#1E6FA8', fg = C.body1, ink = C.riderInk, alpha = 1} = opts;
  const u = size / 6;
  g.save();
  g.globalAlpha *= alpha;
  fillRect(g, x, y, size, size, bg);
  // bevel
  fillRect(g, x, y, size, u, rgba('#FFFFFF', 0.5));
  fillRect(g, x, y, u, size, rgba('#FFFFFF', 0.35));
  fillRect(g, x, y + size - u, size, u, rgba('#000000', 0.3));
  // pelican head (cream)
  fillRect(g, x + u, y + u * 1.4, u * 3.4, u * 2.6, fg);
  fillRect(g, x + u * 2.2, y + u * 1.0, u * 1.8, u * 0.8, fg);
  // beak (orange wedge)
  fillRect(g, x + u * 4.1, y + u * 2.2, u * 1.4, u * 0.8, C.beak1);
  fillRect(g, x + u * 4.6, y + u * 2.8, u * 0.9, u * 0.6, C.beak1);
  // pouch
  fillRect(g, x + u * 3.6, y + u * 3.0, u * 1.3, u * 0.9, C.pouch1);
  // eye + envelope
  fillRect(g, x + u * 2.8, y + u * 2.0, u * 0.7, u * 0.7, ink);
  fillRect(g, x + u * 3.1, y + u * 2.1, u * 0.3, u * 0.3, '#FFFFFF');
  fillRect(g, x + u * 1.2, y + u * 3.6, u * 2.2, u * 1.3, '#F4F2EC');
  fillRect(g, x + u * 1.2, y + u * 3.6, u * 2.2, u * 0.3, '#CFC8B8');
  g.restore();
}

// ---------------------------------------------------------------------------
// Small pixel icons used by the chrome (each fits a 16–20 unit box).
// ---------------------------------------------------------------------------
export function iconFolder(g, x, y, s, color = C.iconFolder) {
  fillRect(g, x + s * 0.08, y + s * 0.2, s * 0.34, s * 0.14, color);
  fillRect(g, x + s * 0.08, y + s * 0.28, s * 0.8, s * 0.5, color);
  fillRect(g, x + s * 0.08, y + s * 0.3, s * 0.8, s * 0.08, '#F0D898');
  fillRect(g, x + s * 0.08, y + s * 0.72, s * 0.8, s * 0.08, C.iconFolder2);
}

export function iconSmiley(g, x, y, s, opts = {}) {
  const {face = '#F6D44E', ink = C.riderInk, wink = false, big = false} = opts;
  fillRect(g, x + s * 0.16, y + s * 0.06, s * 0.68, s * 0.12, ink);
  fillRect(g, x + s * 0.06, y + s * 0.16, s * 0.88, s * 0.68, ink);
  fillRect(g, x + s * 0.16, y + s * 0.84, s * 0.68, s * 0.1, ink);
  fillRect(g, x + s * 0.14, y + s * 0.16, s * 0.72, s * 0.68, face);
  // eyes
  if (wink) {
    fillRect(g, x + s * 0.28, y + s * 0.4, s * 0.16, s * 0.06, ink);
    fillRect(g, x + s * 0.58, y + s * 0.34, s * 0.1, s * 0.16, ink);
  } else {
    fillRect(g, x + s * 0.3, y + s * 0.34, s * 0.1, s * 0.16, ink);
    fillRect(g, x + s * 0.6, y + s * 0.34, s * 0.1, s * 0.16, ink);
  }
  // mouth
  fillRect(g, x + s * 0.3, y + s * 0.64, s * 0.4, s * 0.08, ink);
  fillRect(g, x + s * 0.24, y + s * 0.58, s * 0.08, s * 0.08, ink);
  fillRect(g, x + s * 0.68, y + s * 0.58, s * 0.08, s * 0.08, ink);
  if (big) fillRect(g, x + s * 0.4, y + s * 0.58, s * 0.2, s * 0.08, '#C0392B');
}

export function iconBolt(g, x, y, s, color = '#F2C14E', ink = C.riderInk) {
  fillRect(g, x + s * 0.5, y + s * 0.04, s * 0.28, s * 0.3, ink);
  fillRect(g, x + s * 0.24, y + s * 0.34, s * 0.44, s * 0.12, ink);
  fillRect(g, x + s * 0.3, y + s * 0.46, s * 0.34, s * 0.14, ink);
  fillRect(g, x + s * 0.18, y + s * 0.6, s * 0.42, s * 0.1, ink);
  fillRect(g, x + s * 0.42, y + s * 0.7, s * 0.3, s * 0.24, ink);
  fillRect(g, x + s * 0.54, y + s * 0.1, s * 0.2, s * 0.24, color);
  fillRect(g, x + s * 0.3, y + s * 0.38, s * 0.34, s * 0.1, color);
  fillRect(g, x + s * 0.34, y + s * 0.48, s * 0.26, s * 0.1, color);
  fillRect(g, x + s * 0.24, y + s * 0.62, s * 0.3, s * 0.08, color);
  fillRect(g, x + s * 0.46, y + s * 0.7, s * 0.2, s * 0.18, color);
}

export function iconCamera(g, x, y, s, color = '#7A8A96') {
  fillRect(g, x + s * 0.12, y + s * 0.24, s * 0.76, s * 0.56, color);
  fillRect(g, x + s * 0.34, y + s * 0.14, s * 0.28, s * 0.12, color);
  fillRect(g, x + s * 0.32, y + s * 0.34, s * 0.36, s * 0.36, '#DCE8EE');
  fillRect(g, x + s * 0.42, y + s * 0.44, s * 0.16, s * 0.16, '#3A4A58');
  fillRect(g, x + s * 0.66, y + s * 0.3, s * 0.12, s * 0.08, '#F2C14E');
}

export function iconGif(g, x, y, s, color = C.iconGif) {
  fillRect(g, x + s * 0.08, y + s * 0.14, s * 0.84, s * 0.72, C.riderInk);
  fillRect(g, x + s * 0.14, y + s * 0.2, s * 0.72, s * 0.6, color);
  text(g, 'GIF', x + s * 0.5, y + s * 0.62, {
    font: 'bold ' + (s * 0.34).toFixed(1) + 'px ' + FONT_NUM,
    fill: '#FFFFFF',
    align: 'center',
  });
}

export function iconVolume(g, x, y, s, color = C.inkSoft) {
  fillRect(g, x + s * 0.1, y + s * 0.34, s * 0.2, s * 0.3, color);
  fillRect(g, x + s * 0.3, y + s * 0.22, s * 0.16, s * 0.54, color);
  fillRect(g, x + s * 0.42, y + s * 0.14, s * 0.12, s * 0.68, color);
  fillRect(g, x + s * 0.64, y + s * 0.26, s * 0.1, s * 0.1, color);
  fillRect(g, x + s * 0.74, y + s * 0.4, s * 0.06, s * 0.2, color);
  fillRect(g, x + s * 0.64, y + s * 0.64, s * 0.1, s * 0.1, color);
}

export function iconNetwork(g, x, y, s, color = C.inkSoft) {
  fillRect(g, x + s * 0.1, y + s * 0.16, s * 0.34, s * 0.26, color);
  fillRect(g, x + s * 0.56, y + s * 0.56, s * 0.34, s * 0.26, color);
  fillRect(g, x + s * 0.42, y + s * 0.36, s * 0.12, s * 0.24, color);
  fillRect(g, x + s * 0.26, y + s * 0.74, s * 0.34, s * 0.06, color);
  fillRect(g, x + s * 0.6, y + s * 0.4, s * 0.06, s * 0.18, color);
}
