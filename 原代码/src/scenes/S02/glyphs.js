// S02 · 象形文字库 / 文字栏 / 带翼日轮 / 王名圈
//
// 全部是矢量画的“小图画”，不是字体：每一个符号都由 2–10 个路径组成，
// 平涂 + 碳黑轮廓，和墙面颜料同一套语言（这样即使放大也看不出“字符”感）。
//
// 唯一的中文文字「埃及壁画」放在王名圈里（四个字竖排，30 单位）。
// 全片没有第二个文字，没有英文、没有年代、没有编号。

import {C, BAND, CART, TITLE_ZH, FONT_ZH, SEED} from './palette.js';
import {
  TAU, rgba, fillPoly, strokePoly, inkPoly, line, disc, ell, ellLine, rect, box,
  arcPts, ellipseRingPts, chaikin, clamp01,
} from './geom.js';
import {hashUnit} from '../../kit/prng.js';

const GLYPH_KINDS = [
  'ankh', 'eye', 'water', 'sun', 'feather', 'reed', 'viper', 'bird', 'owl',
  'scarab', 'djed', 'lotus', 'bread', 'mouth', 'arm', 'basket', 'star',
  'cobra', 'falcon', 'hand', 'nefer', 'sa',
];

// ---------------------------------------------------------------------------
// 笔画工具：先墨后色，得到统一的硬轮廓
// ---------------------------------------------------------------------------
function inkStroke(g, pts, w, color, alpha = 1, close = false) {
  strokePoly(g, pts, w + 1.5, C.ink, alpha * 0.92, close, 'round');
  strokePoly(g, pts, w, color, alpha, close, 'round');
}

function P(cx, cy, k, x, y) {
  return {x: cx + x * k, y: cy + y * k};
}

// ---------------------------------------------------------------------------
// 单个符号（局部坐标：100 单位见方，原点在中心）
// ---------------------------------------------------------------------------
function glyphAnkh(g, cx, cy, s, color, a) {
  const k = s / 100;
  ellLine(g, cx, cy - 25 * k, 15 * k, 19 * k, 0, 8.2 * k, C.ink, a * 0.92);
  ellLine(g, cx, cy - 25 * k, 15 * k, 19 * k, 0, 6.4 * k, color, a);
  inkStroke(g, [P(cx, cy, k, 0, -6), P(cx, cy, k, 0, 38)], 6.6 * k, color, a);
  inkStroke(g, [P(cx, cy, k, -28, 1), P(cx, cy, k, 28, 1)], 6.6 * k, color, a);
}

function glyphEye(g, cx, cy, s, color, a) {
  const k = s / 100;
  const upper = [
    {x: -30 * k, y: 0}, {x: -8 * k, y: -15 * k}, {x: 14 * k, y: -12 * k}, {x: 30 * k, y: 0},
  ];
  const lower = [
    {x: 30 * k, y: 0}, {x: 10 * k, y: 11 * k}, {x: -10 * k, y: 10 * k}, {x: -30 * k, y: 0},
  ];
  const almond = chaikin(upper.concat(lower), 1);
  const pts = almond.map((p) => ({x: cx + p.x, y: cy + p.y}));
  inkPoly(g, pts, C.white, C.ink, 1.15 * k, a * 0.88);
  disc(g, cx + 2 * k, cy - 1 * k, 6.6 * k, color, a);
  disc(g, cx + 2 * k, cy - 1 * k, 3.0 * k, C.ink, a);
  // 眉
  inkStroke(g, [
    {x: cx - 30 * k, y: cy - 15 * k},
    {x: cx - 6 * k, y: cy - 22 * k},
    {x: cx + 20 * k, y: cy - 18 * k},
  ], 2.6 * k, C.ink, a * 0.9);
  // 眼线拉到太阳穴 + 泪痕
  inkStroke(g, [
    {x: cx + 28 * k, y: cy - 1 * k},
    {x: cx + 38 * k, y: cy + 4 * k},
    {x: cx + 38 * k, y: cy + 14 * k},
  ], 1.5 * k, C.ink, a * 0.85);
}

function glyphWater(g, cx, cy, s, color, a) {
  const k = s / 100;
  for (let row = 0; row < 3; row++) {
    const y = cy + (row - 1) * 15 * k;
    const pts = [];
    for (let x = -36; x <= 36; x += 7) {
      pts.push({x: cx + x * k, y: y + (Math.floor((x + 36) / 7) % 2 ? 4 * k : -4 * k)});
    }
    inkStroke(g, pts, 2.6 * k, color, a);
  }
}

function glyphSun(g, cx, cy, s, color, a) {
  const k = s / 100;
  ellLine(g, cx, cy, 23 * k, 23 * k, 0, 2.4 * k, C.ink, a * 0.9);
  disc(g, cx, cy, 21 * k, color, a);
  disc(g, cx, cy, 7 * k, C.redDeep, a * 0.95);
  disc(g, cx - 5 * k, cy - 7 * k, 2.4 * k, C.goldLight, a * 0.8);
}

function glyphFeather(g, cx, cy, s, color, a) {
  const k = s / 100;
  const blade = [
    {x: 0, y: -44}, {x: 9, y: -24}, {x: 12, y: 6}, {x: 6, y: 40},
    {x: -3, y: 40}, {x: -7, y: 10}, {x: -7, y: -22},
  ].map((p) => P(cx, cy, k, p.x, p.y));
  inkPoly(g, chaikin(blade, 1), C.white, C.ink, 1.1 * k, a * 0.9);
  inkStroke(g, [P(cx, cy, k, 0, -38), P(cx, cy, k, 1, 34)], 1.2 * k, color, a * 0.85);
}

function glyphReed(g, cx, cy, s, color, a) {
  const k = s / 100;
  inkStroke(g, [P(cx, cy, k, -2, 40), P(cx, cy, k, 0, -6)], 3.2 * k, C.greenDeep, a * 0.9);
  const leaf = [P(cx, cy, k, 0, -44), P(cx, cy, k, 10, -12), P(cx, cy, k, 2, 2), P(cx, cy, k, -6, -10)];
  inkPoly(g, leaf, color, C.ink, 1.1 * k, a * 0.92);
}

function glyphViper(g, cx, cy, s, color, a) {
  const k = s / 100;
  const body = [
    P(cx, cy, k, -32, 22), P(cx, cy, k, -16, 8), P(cx, cy, k, -2, -2),
    P(cx, cy, k, 12, -10), P(cx, cy, k, 22, -6),
  ];
  const curve = chaikin(body, 2);
  inkStroke(g, curve, 6.2 * k, color, a);
  ell(g, cx + 24 * k, cy - 5 * k, 7 * k, 4.4 * k, -0.2, C.ink, a * 0.9);
  disc(g, cx + 26 * k, cy - 6 * k, 1.4 * k, C.white, a * 0.8);
  line(g, cx + 30 * k, cy - 5 * k, cx + 40 * k, cy - 8 * k, 1.2 * k, C.red, a * 0.8);
}

function glyphBird(g, cx, cy, s, color, a) {
  const k = s / 100;
  ell(g, cx, cy + 6 * k, 20 * k, 9 * k, -0.12, color, a * 0.92);
  disc(g, cx + 16 * k, cy - 8 * k, 7.4 * k, color, a * 0.92);
  // 喙
  fillPoly(g, [
    P(cx, cy, k, 21, -10), P(cx, cy, k, 38, -4), P(cx, cy, k, 21, -3),
  ], C.red, a * 0.9);
  // 翼
  fillPoly(g, [
    P(cx, cy, k, -8, -2), P(cx, cy, k, 4, -22), P(cx, cy, k, 18, -2), P(cx, cy, k, 4, 4),
  ], C.white, a * 0.9);
  // 尾
  fillPoly(g, [
    P(cx, cy, k, -18, 2), P(cx, cy, k, -36, -6), P(cx, cy, k, -32, 8),
  ], C.white, a * 0.85);
  // 腿
  line(g, cx - 3 * k, cy + 14 * k, cx - 5 * k, cy + 28 * k, 1.6 * k, C.ink, a * 0.8);
  line(g, cx + 3 * k, cy + 14 * k, cx + 4 * k, cy + 28 * k, 1.6 * k, C.ink, a * 0.8);
  line(g, cx - 9 * k, cy + 28 * k, cx - 2 * k, cy + 28 * k, 1.2 * k, C.ink, a * 0.8);
  line(g, cx + 1 * k, cy + 28 * k, cx + 8 * k, cy + 28 * k, 1.2 * k, C.ink, a * 0.8);
  disc(g, cx + 18 * k, cy - 9 * k, 1.5 * k, C.ink, a * 0.9);
}

function glyphOwl(g, cx, cy, s, color, a) {
  const k = s / 100;
  ell(g, cx, cy + 8 * k, 16 * k, 22 * k, 0, color, a * 0.9);
  disc(g, cx, cy - 16 * k, 12.5 * k, color, a * 0.9);
  disc(g, cx - 5.5 * k, cy - 18 * k, 4.6 * k, C.white, a * 0.92);
  disc(g, cx + 5.5 * k, cy - 18 * k, 4.6 * k, C.white, a * 0.92);
  disc(g, cx - 5.5 * k, cy - 18 * k, 2.0 * k, C.ink, a * 0.9);
  disc(g, cx + 5.5 * k, cy - 18 * k, 2.0 * k, C.ink, a * 0.9);
  fillPoly(g, [
    P(cx, cy, k, -3, -12), P(cx, cy, k, 3, -12), P(cx, cy, k, 0, -5),
  ], C.gold, a * 0.9);
  // 胸羽
  for (let i = 0; i < 3; i++) {
    line(g, cx - 10 * k, cy + (2 + i * 7) * k, cx + 10 * k, cy + (2 + i * 7) * k, 0.9 * k, C.ink, a * 0.45);
  }
  line(g, cx - 2 * k, cy + 26 * k, cx - 6 * k, cy + 38 * k, 1.4 * k, C.ink, a * 0.75);
  line(g, cx + 3 * k, cy + 26 * k, cx + 6 * k, cy + 38 * k, 1.4 * k, C.ink, a * 0.75);
}

function glyphScarab(g, cx, cy, s, color, a) {
  const k = s / 100;
  disc(g, cx, cy - 32 * k, 7 * k, C.gold, a * 0.9);
  ell(g, cx, cy + 4 * k, 12 * k, 17 * k, 0, color, a * 0.94);
  ell(g, cx, cy - 12 * k, 9 * k, 6 * k, 0, C.greenDeep, a * 0.9);
  line(g, cx, cy - 8 * k, cx, cy + 20 * k, 1.0 * k, C.ink, a * 0.6);
  for (const sgn of [-1, 1]) {
    line(g, cx + sgn * 10 * k, cy - 6 * k, cx + sgn * 21 * k, cy - 14 * k, 1.6 * k, C.ink, a * 0.8);
    line(g, cx + sgn * 11 * k, cy + 2 * k, cx + sgn * 22 * k, cy + 2 * k, 1.6 * k, C.ink, a * 0.8);
    line(g, cx + sgn * 10 * k, cy + 12 * k, cx + sgn * 20 * k, cy + 22 * k, 1.6 * k, C.ink, a * 0.8);
  }
  ellLine(g, cx, cy + 4 * k, 12 * k, 17 * k, 0, 1.2 * k, C.ink, a * 0.85);
}

function glyphDjed(g, cx, cy, s, color, a) {
  const k = s / 100;
  const body = [
    P(cx, cy, k, -8, 40), P(cx, cy, k, -10, -26), P(cx, cy, k, 10, -26), P(cx, cy, k, 8, 40),
  ];
  inkPoly(g, body, color, C.ink, 1.1 * k, a * 0.92);
  for (let i = 0; i < 4; i++) {
    const y = cy + (-20 + i * 8) * k;
    rect(g, cx - 13 * k, y, 26 * k, 3.6 * k, C.gold, a * 0.85);
  }
  fillPoly(g, [
    P(cx, cy, k, -13, -26), P(cx, cy, k, 13, -26), P(cx, cy, k, 18, -36), P(cx, cy, k, -18, -36),
  ], C.gold, a * 0.8);
}

function glyphLotus(g, cx, cy, s, color, a) {
  const k = s / 100;
  for (const ang of [-0.62, 0, 0.62]) {
    ell(g, cx + Math.sin(ang) * 4 * k, cy - 12 * k, 7.5 * k, 21 * k, ang, color, a * 0.9);
  }
  ell(g, cx, cy - 12 * k, 6 * k, 19 * k, 0, C.white, a * 0.55);
  line(g, cx, cy + 6 * k, cx, cy + 40 * k, 2.2 * k, C.greenDeep, a * 0.85);
  fillPoly(g, [
    P(cx, cy, k, 0, 30), P(cx, cy, k, 15, 24), P(cx, cy, k, 12, 36),
  ], C.green, a * 0.8);
}

function glyphBread(g, cx, cy, s, color, a) {
  const k = s / 100;
  const pts = arcPts(cx, cy + 18 * k, 26 * k, Math.PI, TAU, 16, 26 * k, 24 * k);
  const dome = pts.concat([{x: cx + 26 * k, y: cy + 20 * k}, {x: cx - 26 * k, y: cy + 20 * k}]);
  inkPoly(g, dome, color, C.ink, 1.1 * k, a * 0.92);
  line(g, cx - 22 * k, cy + 20 * k, cx + 22 * k, cy + 20 * k, 1.6 * k, C.ink, a * 0.6);
}

function glyphMouth(g, cx, cy, s, color, a) {
  const k = s / 100;
  const lip = chaikin([
    {x: -32 * k, y: 0}, {x: -8 * k, y: -8 * k}, {x: 12 * k, y: -7 * k}, {x: 32 * k, y: 0},
    {x: 10 * k, y: 8 * k}, {x: -10 * k, y: 8 * k},
  ], 1);
  inkPoly(g, lip.map((p) => ({x: cx + p.x, y: cy + p.y})), color, C.ink, 1.0 * k, a * 0.9);
  line(g, cx - 28 * k, cy, cx + 28 * k, cy, 1.0 * k, C.ink, a * 0.55);
}

function glyphArm(g, cx, cy, s, color, a) {
  const k = s / 100;
  const arm = chaikin([
    {x: 30 * k, y: 34 * k}, {x: 18 * k, y: 4 * k}, {x: 2 * k, y: -14 * k}, {x: -18 * k, y: -20 * k},
  ], 1);
  inkStroke(g, arm.map((p) => ({x: cx + p.x, y: cy + p.y})), 9 * k, color, a);
  // 手
  ell(g, cx - 24 * k, cy - 20 * k, 8 * k, 6 * k, 0.2, color, a * 0.92);
  for (let i = 0; i < 3; i++) {
    line(g, cx - 30 * k, cy + (-24 + i * 5) * k, cx - 42 * k, cy + (-26 + i * 6) * k, 1.6 * k, C.ink, a * 0.8);
  }
  // 腕环
  line(g, cx + 12 * k, cy - 6 * k, cx + 22 * k, cy + 4 * k, 2.6 * k, C.gold, a * 0.85);
}

function glyphBasket(g, cx, cy, s, color, a) {
  const k = s / 100;
  const bowl = arcPts(cx, cy + 4 * k, 30 * k, 0.15, Math.PI - 0.15, 18, 30 * k, 20 * k);
  const pts = [{x: cx - 30 * k, y: cy - 2 * k}].concat(bowl, [{x: cx + 30 * k, y: cy - 2 * k}]);
  inkPoly(g, pts, color, C.ink, 1.1 * k, a * 0.9);
  const handle = chaikin([
    {x: cx - 20 * k, y: cy - 2 * k}, {x: cx - 10 * k, y: cy - 22 * k},
    {x: cx + 10 * k, y: cy - 22 * k}, {x: cx + 20 * k, y: cy - 2 * k},
  ], 2);
  inkStroke(g, handle, 2.4 * k, C.goldDeep, a * 0.85);
}

function glyphStar(g, cx, cy, s, color, a) {
  const k = s / 100;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (Math.PI * i) / 5;
    const rr = (i % 2 === 0 ? 26 : 11) * k;
    pts.push({x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr});
  }
  inkPoly(g, pts, color, C.ink, 1.1 * k, a * 0.9);
}

function glyphCobra(g, cx, cy, s, color, a) {
  const k = s / 100;
  const body = chaikin([
    {x: -18 * k, y: 40 * k}, {x: -10 * k, y: 14 * k}, {x: 6 * k, y: 2 * k}, {x: 10 * k, y: -12 * k},
  ], 2);
  inkStroke(g, body.map((p) => ({x: cx + p.x, y: cy + p.y})), 6.4 * k, color, a);
  // 兜帽
  ell(g, cx + 10 * k, cy - 22 * k, 13 * k, 10 * k, 0, color, a * 0.92);
  ellLine(g, cx + 10 * k, cy - 22 * k, 13 * k, 10 * k, 0, 1.1 * k, C.ink, a * 0.8);
  disc(g, cx + 10 * k, cy - 32 * k, 5 * k, color, a * 0.92);
  disc(g, cx + 8 * k, cy - 33 * k, 1.3 * k, C.ink, a * 0.9);
  fillPoly(g, [
    P(cx, cy, k, 14, -32), P(cx, cy, k, 24, -30), P(cx, cy, k, 14, -28),
  ], C.red, a * 0.8);
}

function glyphFalcon(g, cx, cy, s, color, a) {
  const k = s / 100;
  ell(g, cx, cy + 6 * k, 14 * k, 20 * k, 0, color, a * 0.92);
  disc(g, cx + 2 * k, cy - 20 * k, 9.4 * k, color, a * 0.94);
  fillPoly(g, [
    P(cx, cy, k, 9, -22), P(cx, cy, k, 22, -18), P(cx, cy, k, 9, -15),
  ], C.gold, a * 0.9);
  // 冠
  fillPoly(g, [
    P(cx, cy, k, -8, -28), P(cx, cy, k, 2, -38), P(cx, cy, k, 10, -28),
  ], C.red, a * 0.85);
  // 翼
  fillPoly(g, [
    P(cx, cy, k, 0, -4), P(cx, cy, k, 12, 10), P(cx, cy, k, -2, 14), P(cx, cy, k, -10, 2),
  ], C.white, a * 0.8);
  // 尾
  fillPoly(g, [
    P(cx, cy, k, -8, 18), P(cx, cy, k, -6, 42), P(cx, cy, k, -16, 36),
  ], C.white, a * 0.75);
  line(g, cx - 2 * k, cy + 24 * k, cx - 4 * k, cy + 40 * k, 1.6 * k, C.ink, a * 0.8);
  line(g, cx + 4 * k, cy + 24 * k, cx + 5 * k, cy + 40 * k, 1.6 * k, C.ink, a * 0.8);
  disc(g, cx + 5 * k, cy - 21 * k, 1.6 * k, C.ink, a * 0.9);
}

function glyphHand(g, cx, cy, s, color, a) {
  const k = s / 100;
  const palm = chaikin([
    {x: -14 * k, y: 18 * k}, {x: -16 * k, y: -6 * k}, {x: -6 * k, y: -14 * k},
    {x: 12 * k, y: -10 * k}, {x: 16 * k, y: 10 * k}, {x: 8 * k, y: 22 * k},
  ], 1);
  inkPoly(g, palm.map((p) => ({x: cx + p.x, y: cy + p.y})), color, C.ink, 1.1 * k, a * 0.9);
  for (let i = 0; i < 4; i++) {
    line(g, cx + (-10 + i * 7) * k, cy - 12 * k, cx + (-14 + i * 8) * k, cy - 30 * k, 1.8 * k, C.ink, a * 0.75);
  }
}

function glyphNefer(g, cx, cy, s, color, a) {
  const k = s / 100;
  ellLine(g, cx, cy - 20 * k, 8 * k, 12 * k, 0, 5 * k, color, a * 0.92);
  ellLine(g, cx, cy - 20 * k, 8 * k, 12 * k, 0, 6.6 * k, C.ink, a * 0.8);
  inkStroke(g, [P(cx, cy, k, 0, -6), P(cx, cy, k, 0, 38)], 5 * k, color, a);
  inkStroke(g, [P(cx, cy, k, -16, 24), P(cx, cy, k, 16, 24)], 4 * k, color, a);
}

function glyphSa(g, cx, cy, s, color, a) {
  const k = s / 100;
  ellLine(g, cx, cy - 2 * k, 20 * k, 26 * k, 0, 6 * k, color, a * 0.92);
  ellLine(g, cx, cy - 2 * k, 20 * k, 26 * k, 0, 7.4 * k, C.ink, a * 0.8);
  rect(g, cx - 24 * k, cy + 26 * k, 48 * k, 5 * k, C.gold, a * 0.85);
  line(g, cx - 26 * k, cy + 26 * k, cx + 26 * k, cy + 26 * k, 1.2 * k, C.ink, a * 0.7);
}

const GLYPH_DRAW = {
  ankh: glyphAnkh, eye: glyphEye, water: glyphWater, sun: glyphSun,
  feather: glyphFeather, reed: glyphReed, viper: glyphViper, bird: glyphBird,
  owl: glyphOwl, scarab: glyphScarab, djed: glyphDjed, lotus: glyphLotus,
  bread: glyphBread, mouth: glyphMouth, arm: glyphArm, basket: glyphBasket,
  star: glyphStar, cobra: glyphCobra, falcon: glyphFalcon, hand: glyphHand,
  nefer: glyphNefer, sa: glyphSa,
};

/** 画一个符号；kind 可以是名字，也可以是 0..1 的种子（由 hash 决定）。 */
export function drawGlyph(g, kind, cx, cy, size, color, alpha = 1) {
  const fn = GLYPH_DRAW[kind];
  if (!fn) return;
  fn(g, cx, cy, size, color, alpha);
}

const GLYPH_TINTS = [C.blue, C.blue, C.blue, C.blueDeep, C.red, C.green, C.goldDeep];

// ---------------------------------------------------------------------------
// 文字栏
// ---------------------------------------------------------------------------
function column(g, x, top, count, colIndex, alpha = 1) {
  // 栏线（细蓝线，像画师先划的竖格）
  line(g, x - 24, top, x - 24, top + 204, 0.9, C.blueInk, 0.30 * alpha);
  line(g, x + 24, top, x + 24, top + 204, 0.6, C.blueInk, 0.16 * alpha);
  for (let row = 0; row < count; row++) {
    const cy = top + 20 + row * 44;
    const h1 = hashUnit(SEED.glyph, colIndex, row);
    const h2 = hashUnit(SEED.glyph, colIndex + 31, row + 17);
    if (h1 < 0.1) {
      // 空白格：画师留的小记号
      disc(g, x, cy, 1.4, C.redLine, 0.3 * alpha);
      continue;
    }
    const kind = GLYPH_KINDS[Math.floor(h1 * GLYPH_KINDS.length) % GLYPH_KINDS.length];
    const tint = GLYPH_TINTS[Math.floor(h2 * GLYPH_TINTS.length) % GLYPH_TINTS.length];
    drawGlyph(g, kind, x, cy, 34, tint, 0.94 * alpha);
  }
  // 栏底的“落地”小横线
  line(g, x - 12, top + 196 + count * 0, x + 12, top + 196, 1.0, C.redLine, 0.2 * alpha);
}

export function drawGlyphBand(g) {
  const top = BAND.glyphTop + 12; // 102
  // 左 11 列
  for (let i = 0; i < 11; i++) {
    const x = 62 + i * 52;
    const count = 4 - (i % 5 === 4 ? 1 : 0);
    column(g, x, top, count, i, 1);
  }
  // 右 6 列（王名圈右侧，一直排到粉线前）
  for (let i = 0; i < 6; i++) {
    const x = 926 + i * 52;
    const count = 4 - (i % 3 === 2 ? 1 : 0);
    column(g, x, top, count, 100 + i, 1);
  }
  // 文字栏整体的“压后”薄纱：让它退到人物后面
  rect(g, 0, BAND.glyphTop, 1500, BAND.glyphBot - BAND.glyphTop, C.plasterPale, 0.05);
}

// ---------------------------------------------------------------------------
// 带翼日轮（Behdet）
// ---------------------------------------------------------------------------
export function drawWingedSun(g, cx, cy, half = 110, alpha = 1) {
  const sgns = [-1, 1];
  // 翅膀：三层羽带（蓝 / 绿 / 红），外缘有羽尖
  for (const sgn of sgns) {
    const rows = [
      {dy: -16, w: 11, color: C.blue, len: 1.0},
      {dy: -3, w: 10, color: C.green, len: 0.92},
      {dy: 9, w: 9, color: C.red, len: 0.84},
    ];
    for (const row of rows) {
      const tip = cx + sgn * half * row.len;
      const pts = [
        {x: cx + sgn * 10, y: cy + row.dy - row.w},
        {x: tip, y: cy + row.dy - row.w * 0.42},
        {x: tip, y: cy + row.dy + row.w * 0.5},
        {x: cx + sgn * 10, y: cy + row.dy + row.w},
      ];
      inkPoly(g, pts, row.color, C.ink, 1.1, alpha * 0.9);
      // 羽尖：沿外缘的小三角
      for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const x = cx + sgn * (12 + (half * row.len - 12) * t);
        const yTop = cy + row.dy - row.w * (0.42 + 0.58 * (1 - t));
        fillPoly(g, [
          {x, y: yTop}, {x: x + sgn * 4, y: yTop + 3.4}, {x: x, y: yTop + 6.6},
        ], C.ink, alpha * 0.55);
      }
      // 羽列分隔
      for (let i = 0; i < 4; i++) {
        const x = cx + sgn * (22 + (i * (half * row.len - 30)) / 4);
        line(g, x, cy + row.dy - row.w * 0.9, x, cy + row.dy + row.w * 0.9, 0.6, C.ink, alpha * 0.35);
      }
    }
  }
  // 日轮
  disc(g, cx, cy + 2, 15, C.gold, alpha * 0.95);
  disc(g, cx, cy + 2, 11, C.red, alpha * 0.9);
  disc(g, cx - 3, cy - 2, 3.4, C.goldLight, alpha * 0.85);
  ellLine(g, cx, cy + 2, 15, 15, 0, 1.4, C.ink, alpha * 0.85);
  // 两条垂下的圣蛇
  for (const sgn of [-1, 1]) {
    const sx = cx + sgn * 13;
    const body = chaikin([
      {x: sx, y: cy + 14}, {x: sx + sgn * 4, y: cy + 24}, {x: sx + sgn * 2, y: cy + 33},
    ], 2);
    strokePoly(g, body, 3.4, C.goldDeep, alpha * 0.9);
    disc(g, sx + sgn * 2, cy + 34, 3.2, C.red, alpha * 0.9);
  }
}

// ---------------------------------------------------------------------------
// 王名圈：全片唯一的文字
// ---------------------------------------------------------------------------
export function drawCartouche(g, alpha = 1) {
  const x = CART.x;
  const top = 140;
  const bot = 300;
  const cy = (top + bot) / 2;
  const ry = (bot - top) / 2;
  const rx = CART.rx;

  // 圈底一丝暗（让圈压在墙上，而不是浮着）
  g.save();
  g.globalAlpha = 0.12 * alpha;
  g.fillStyle = C.mudDeep;
  g.beginPath();
  g.ellipse(x + 2.5, cy + 3, rx + 6, ry + 3, 0, 0, TAU);
  g.fill();
  g.restore();

  // 圈身：石膏白 + 金边 + 墨线
  ell(g, x, cy, rx, ry, 0, C.plasterPale, 0.96 * alpha);
  ellLine(g, x, cy, rx, ry, 0, 6.4, C.gold, 0.92 * alpha);
  ellLine(g, x, cy, rx, ry, 0, 1.4, C.ink, 0.75 * alpha);
  ellLine(g, x, cy, rx - 5, ry - 5, 0, 0.7, C.goldDeep, 0.45 * alpha);

  // 底座横线 + 两端“绳结”
  rect(g, x - 60, bot - 1, 120, 5.4, C.gold, 0.95 * alpha);
  rect(g, x - 60, bot - 1, 120, 1.2, C.ink, 0.5 * alpha);
  rect(g, x - 60, bot + 4.4, 120, 1.0, C.ink, 0.4 * alpha);
  for (const sgn of [-1, 1]) {
    ell(g, x + sgn * 60, bot + 1.6, 3.6, 4.4, 0, C.gold, 0.95 * alpha);
    ellLine(g, x + sgn * 60, bot + 1.6, 3.6, 4.4, 0, 0.8, C.ink, 0.6 * alpha);
  }

  // 四个字：竖排，字 30 单位（1080p ≈ 28 px，硬线 ≥ 20 单位）
  const chars = Array.from(TITLE_ZH);
  const size = 30;
  const step = 36;
  const first = 152 + 4; // 156
  g.save();
  g.globalAlpha = 0.94 * alpha;
  g.fillStyle = C.blueInk;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.font = `${size}px ${FONT_ZH}`;
  for (let i = 0; i < chars.length; i++) {
    g.fillText(chars[i], x, first + i * step);
  }
  g.restore();

  // 字上一点点金粉（第一与最后一笔的边缘提亮）
  g.save();
  g.globalAlpha = 0.18 * alpha;
  g.fillStyle = C.goldLight;
  g.font = `${size}px ${FONT_ZH}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (let i = 0; i < chars.length; i++) {
    g.fillText(chars[i], x - 0.8, first + i * step - 0.8);
  }
  g.restore();
}
