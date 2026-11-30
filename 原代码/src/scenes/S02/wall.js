// S02 · 石灰石墙、画师红线格、建筑饰带、地线与 dado
//
// 参考对象是底比斯墓室（TT 墓）的石灰岩 + 石膏底：米黄灰泥、斑驳、盐析、裂纹、
// 剥落块；一切壁画内容都画在这层墙上。这里只画“墙与墙上的建筑饰带”，
// 人物、道具在 figures/props 里，鹈鹕在 rider 里。
//
// 顺序（见 plate.js）：
//   wallBase → grid(淡) → bands → glyphs → props → aging(剥落压在画上) → grid(未完成区,强)
//
// 全部由固定种子生成，纯函数。

import {makePrng, hashUnit} from '../../kit/prng.js';
import {C, BAND, X, SEED, PANEL, HEIGHT, GROUND} from './palette.js';
import {rgba, mix, fillPoly, strokePoly, rect, line, disc, box, ell, ring, chaikin, tapered, clamp01} from './geom.js';

// ---------------------------------------------------------------------------
// 预生成（模块加载时算一次，之后只读；不含时间、不含随机）
// ---------------------------------------------------------------------------
const MOTTLE = (() => {
  const rnd = makePrng(SEED.mottle);
  const list = [];
  const tints = [C.plasterLit, C.plasterPale, C.plasterMid, '#DED8C2', '#E4D6B4', '#F1E4C8'];
  for (let i = 0; i < 38; i++) {
    const rx = 40 + rnd() * 130;
    const ry = 30 + rnd() * 90;
    list.push({
      x: -60 + rnd() * (PANEL + 120),
      y: 20 + rnd() * (HEIGHT - 40),
      rx,
      ry,
      rot: (rnd() - 0.5) * 0.5,
      tint: tints[Math.min(tints.length - 1, Math.floor(rnd() * tints.length))],
      a: 0.10 + rnd() * 0.12,
    });
  }
  return list;
})();

const SPECK = (() => {
  const rnd = makePrng(SEED.speck);
  const list = [];
  for (let i = 0; i < 520; i++) {
    list.push({
      x: rnd() * PANEL,
      y: rnd() * HEIGHT,
      r: 0.5 + rnd() * 1.7,
      a: 0.05 + rnd() * 0.13,
      dark: rnd() < 0.62,
    });
  }
  return list;
})();

const POCK = (() => {
  const rnd = makePrng(SEED.speck + ':pock');
  const list = [];
  for (let i = 0; i < 46; i++) {
    list.push({x: rnd() * PANEL, y: rnd() * HEIGHT, r: 1.2 + rnd() * 2.6, a: 0.06 + rnd() * 0.1});
  }
  return list;
})();

const CRACK = (() => {
  const rnd = makePrng(SEED.crack);
  const list = [];
  for (let i = 0; i < 13; i++) {
    const x0 = rnd() * PANEL;
    const y0 = 30 + rnd() * 620;
    const pts = [{x: x0, y: y0}];
    const n = 2 + Math.floor(rnd() * 4);
    let ang = Math.PI / 2 + (rnd() - 0.5) * 1.1;
    let cur = {x: x0, y: y0};
    for (let k = 0; k < n; k++) {
      const len = 14 + rnd() * 46;
      ang += (rnd() - 0.5) * 0.9;
      cur = {x: cur.x + Math.cos(ang) * len, y: cur.y + Math.sin(ang) * len};
      pts.push(cur);
    }
    list.push({pts, w: 0.5 + rnd() * 0.8, a: 0.16 + rnd() * 0.14});
  }
  return list;
})();

/** 剥落块：从中心做不规则半径，再抹一次角。 */
const CHIP = (() => {
  const rnd = makePrng(SEED.chip);
  const anchors = [
    {x: 178, y: 66, r: 26}, {x: 452, y: 24, r: 20}, {x: 838, y: 70, r: 17},
    {x: 1076, y: 36, r: 23}, {x: 1310, y: 268, r: 30}, {x: 96, y: 404, r: 22},
    {x: 1436, y: 520, r: 26}, {x: 604, y: 928, r: 18}, {x: 1148, y: 862, r: 15},
  ];
  return anchors.map((a, idx) => {
    const n = 11;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n;
      const rr = a.r * (0.62 + rnd() * 0.55);
      pts.push({x: a.x + Math.cos(ang) * rr, y: a.y + Math.sin(ang) * rr});
    }
    return {pts: chaikin(pts, 1), seed: idx};
  });
})();

// ---------------------------------------------------------------------------
// 墙底
// ---------------------------------------------------------------------------
function wash(g, x, y, rx, ry, rot, color, alpha) {
  const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(0.55, rgba(color, alpha * 0.55));
  grad.addColorStop(1, rgba(color, 0));
  g.save();
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawWallBase(g) {
  // 1) 底：上亮下沉的石膏
  const bg = g.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, C.plasterLit);
  bg.addColorStop(0.28, C.plaster);
  bg.addColorStop(0.72, '#E3D6BA');
  bg.addColorStop(1, '#D9CAA9');
  g.fillStyle = bg;
  g.fillRect(-4, -4, PANEL + 8, HEIGHT + 8);

  // 2) 大块斑驳（径向渐变，无硬边）
  for (const m of MOTTLE) wash(g, m.x, m.y, m.rx, m.ry, m.rot, m.tint, m.a);

  // 3) 抹灰横带：泥瓦匠的几道抹痕
  for (let i = 0; i < 7; i++) {
    const y = 96 + i * 132 + hashUnit(SEED.wall, i, 3) * 16;
    g.save();
    g.globalAlpha = 0.045;
    g.strokeStyle = i % 2 ? C.plasterLit : C.plasterShade;
    g.lineWidth = 6 + hashUnit(SEED.wall, i, 4) * 10;
    g.beginPath();
    g.moveTo(-10, y);
    for (let x = 0; x <= PANEL; x += 60) {
      g.lineTo(x, y + Math.sin(x * 0.006 + i * 1.7) * 3.5 + (hashUnit(SEED.wall, i, x) - 0.5) * 2);
    }
    g.stroke();
    g.restore();
  }

  // 4) 盐析（墙面下部整体发白一点）
  wash(g, 380, 880, 520, 150, 0, C.plasterPale, 0.1);
  wash(g, 1180, 120, 300, 120, 0, C.plasterPale, 0.07);

  // 5) 细砂粒
  for (const s of SPECK) {
    disc(g, s.x, s.y, s.r, s.dark ? C.inkFaint : C.white, s.a);
  }
  for (const p of POCK) disc(g, p.x, p.y, p.r, C.mud, p.a);

  // 6) 裂纹（一道暗 + 一道亮，做出墙皮的厚度）
  for (const c of CRACK) {
    g.save();
    g.strokeStyle = rgba(C.mudDeep, c.a);
    g.lineWidth = c.w;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(c.pts[0].x, c.pts[0].y);
    for (let i = 1; i < c.pts.length; i++) g.lineTo(c.pts[i].x, c.pts[i].y);
    g.stroke();
    g.strokeStyle = rgba(C.plasterPale, c.a * 0.7);
    g.lineWidth = c.w * 0.8;
    g.beginPath();
    g.moveTo(c.pts[0].x + 1.1, c.pts[0].y + 0.9);
    for (let i = 1; i < c.pts.length; i++) g.lineTo(c.pts[i].x + 1.1, c.pts[i].y + 0.9);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 画师红线格
// ---------------------------------------------------------------------------
/**
 * 淡格（全墙）：50 单位方格，赭红，α≈0.16。画在一切颜料之下，所以只在
 * 空白灰泥上看得见 —— 正是“底稿隐约可见”的效果。
 */
export function drawGridFaint(g, step = 50) {
  g.save();
  g.strokeStyle = rgba(C.redLine, 0.15);
  g.lineWidth = 0.9;
  for (let x = step; x < PANEL; x += step) {
    g.beginPath();
    g.moveTo(x + 0.2, 16);
    g.lineTo(x + 0.2, HEIGHT - 2);
    g.stroke();
  }
  for (let y = 16; y < HEIGHT; y += step) {
    g.beginPath();
    g.moveTo(0, y + 0.2);
    g.lineTo(PANEL, y + 0.2);
    g.stroke();
  }
  // 中轴与地平线的“基准线”略重一点
  g.strokeStyle = rgba(C.redLine, 0.2);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(0, GROUND + 0.4);
  g.lineTo(PANEL, GROUND + 0.4);
  g.stroke();
  g.restore();
}

/**
 * 强格（未完成区）：手绷粉线的抖动感 —— 端点带 hash 偏移、部分段落断开。
 */
export function drawGridRough(g, x0 = X.frontier, x1 = PANEL) {
  g.save();
  g.strokeStyle = rgba(C.redLine, 0.46);
  g.lineWidth = 1.15;
  for (let x = Math.ceil(x0 / 50) * 50; x <= x1; x += 50) {
    const off = (hashUnit(SEED.wall, x, 1) - 0.5) * 1.6;
    g.beginPath();
    g.moveTo(x + off, 18 + hashUnit(SEED.wall, x, 2) * 3);
    g.lineTo(x + off + (hashUnit(SEED.wall, x, 3) - 0.5) * 2, HEIGHT - 4);
    g.stroke();
  }
  for (let y = 20; y < HEIGHT; y += 50) {
    if (y > 300 && y < 316) continue;
    const off = (hashUnit(SEED.wall, y, 5) - 0.5) * 1.4;
    // 分成两三段，模拟粉线没弹实
    const cuts = 2 + Math.floor(hashUnit(SEED.wall, y, 6) * 2);
    for (let k = 0; k < cuts; k++) {
      const a = x0 + ((x1 - x0) * k) / cuts + 6;
      const b = x0 + ((x1 - x0) * (k + 1)) / cuts - 10;
      g.beginPath();
      g.moveTo(a, y + off);
      g.lineTo(b, y + off);
      g.stroke();
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 建筑饰带
// ---------------------------------------------------------------------------
function starBand(g) {
  rect(g, 0, BAND.starTop, PANEL, BAND.starBot - BAND.starTop, C.blueDeep, 1);
  // 深蓝里的细横纹
  for (let i = 0; i < 3; i++) {
    line(g, 0, 2 + i * 3.6, PANEL, 2 + i * 3.6, 0.5, C.blueInk, 0.5);
  }
  for (let x = 26; x < PANEL; x += 52) {
    const y = 6 + (Math.floor(x / 52) % 2) * 0.6;
    const r = 3.2 + hashUnit(SEED.wall, x, 7) * 1.4;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 5;
      const rr = i % 2 === 0 ? r : r * 0.42;
      pts.push({x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr});
    }
    fillPoly(g, pts, C.goldLight, 0.9);
  }
  line(g, 0, BAND.starBot - 1.2, PANEL, BAND.starBot - 1.2, 1.6, C.gold, 0.9);
}

function kheker(g) {
  const top = BAND.khekerTop;
  const bot = BAND.khekerBot;
  rect(g, 0, top, PANEL, bot - top, C.plasterPale, 1);
  const unit = 52;
  const colors = [C.green, C.blue, C.red, C.greenLight, C.blueLight];
  const count = Math.ceil(PANEL / unit);
  for (let i = 0; i < count; i++) {
    const x0 = i * unit;
    const cx = x0 + unit / 2;
    // 底座（结）
    rect(g, x0 + 3, bot - 9, unit - 6, 6, i % 2 ? C.redDeep : C.blueDeep, 0.92);
    line(g, x0 + 3, bot - 3, x0 + unit - 3, bot - 3, 1.2, C.ink, 0.5);
    // 五片棕榈叶
    for (let k = 0; k < 5; k++) {
      const fx = cx + (k - 2) * 8.2;
      const h = 30 + (2 - Math.abs(k - 2)) * 3;
      const w = 3.4 + (2 - Math.abs(k - 2)) * 1.1;
      const col = colors[(i + k) % colors.length];
      const pts = [
        {x: fx - w * 0.5, y: bot - 9},
        {x: fx - w * 0.9, y: bot - 9 - h * 0.55},
        {x: fx - w * 0.55, y: bot - 9 - h},
        {x: fx + w * 0.55, y: bot - 9 - h},
        {x: fx + w * 0.9, y: bot - 9 - h * 0.55},
        {x: fx + w * 0.5, y: bot - 9},
      ];
      fillPoly(g, pts, col, 0.9);
      line(g, fx, bot - 10, fx, bot - 8 - h, 0.7, C.ink, 0.5);
      strokePoly(g, pts, 0.8, C.ink, 0.55, true);
    }
    // 束带
    line(g, x0 + 5, bot - 12, x0 + unit - 5, bot - 12, 1.4, C.goldDeep, 0.8);
    // 顶梁
    rect(g, x0, top, unit, 5, C.plasterShade, 0.9);
    line(g, x0, top + 5, x0 + unit, top + 5, 0.8, C.ink, 0.35);
  }
  line(g, 0, bot, PANEL, bot, 1.1, C.ink, 0.45);
}

/** 三色块状饰带（埃及最常见的“邮政边”）。 */
function blockBorder(g, y0, y1, phase = 0) {
  const h = y1 - y0;
  rect(g, 0, y0, PANEL, h, C.plasterPale, 1);
  const palette = [C.blue, C.red, C.green, C.gold, C.white, C.blueLight, C.redDeep];
  const w = 23;
  const n = Math.ceil(PANEL / w);
  for (let i = 0; i < n; i++) {
    const x = i * w;
    const col = palette[(i + phase) % palette.length];
    rect(g, x + 1, y0 + 2, w - 2, h - 4, col, 0.9);
  }
  line(g, 0, y0 + 0.7, PANEL, y0 + 0.7, 1.2, C.ink, 0.55);
  line(g, 0, y1 - 0.7, PANEL, y1 - 0.7, 1.2, C.ink, 0.55);
  line(g, 0, y0 + 2.2, PANEL, y0 + 2.2, 0.5, C.white, 0.55);
  line(g, 0, y1 - 2.2, PANEL, y1 - 2.2, 0.5, C.white, 0.4);
}

function glyphBandGround(g) {
  // 文字栏底色比墙略亮一档（画师给文字留的“白”）
  rect(g, 0, BAND.glyphTop, PANEL, BAND.glyphBot - BAND.glyphTop, C.plasterPale, 0.26);
  line(g, 0, BAND.glyphTop, PANEL, BAND.glyphTop, 1.4, C.goldDeep, 0.75);
  line(g, 0, BAND.glyphBot, PANEL, BAND.glyphBot, 1.4, C.goldDeep, 0.75);
  line(g, 0, BAND.glyphTop + 3, PANEL, BAND.glyphTop + 3, 0.5, C.white, 0.5);
}

// ---------------------------------------------------------------------------
// 地线 / 水纹 / dado
// ---------------------------------------------------------------------------
function baseline(g, xEnd = X.frontier) {
  // 840–858：赭红土带；840 一条金线是“可行走面”。
  // 土带只画到未完成区之前（xEnd），末端是画师停笔的锯齿。
  const body = Math.max(0, xEnd - 18);
  const grad = g.createLinearGradient(0, GROUND, 0, BAND.baseBot);
  grad.addColorStop(0, '#8C3A24');
  grad.addColorStop(0.55, '#7C3020');
  grad.addColorStop(1, '#6A2A1D');
  g.fillStyle = grad;
  g.fillRect(0, GROUND, body, BAND.baseBot - GROUND);
  // 锯齿断口：一段段长短不一的土带，像笔尖擦过
  for (let i = 0; i < 12; i++) {
    const x = body + i * 1.6;
    const h = 6 + hashUnit(SEED.wall, i, 31) * 12;
    rect(g, x, GROUND, 1.8, h, i % 2 ? '#7C3020' : '#8C3A24', 0.95);
  }

  // 上棱：金 + 白细线（轮子压在这条线上）
  line(g, 0, GROUND - 1.2, xEnd, GROUND - 1.2, 2.4, C.goldLight, 0.9);
  line(g, 0, GROUND - 2.6, body, GROUND - 2.6, 0.7, C.white, 0.55);
  line(g, 0, GROUND + 1.4, body, GROUND + 1.4, 0.9, C.ink, 0.45);

  // 土带里的砂粒与小白点
  for (let i = 0; i < 190; i++) {
    const x = hashUnit(SEED.wall, i, 11) * body;
    const y = GROUND + 3 + hashUnit(SEED.wall, i, 12) * 14;
    disc(g, x, y, 0.5 + hashUnit(SEED.wall, i, 13) * 1.2, hashUnit(SEED.wall, i, 14) < 0.5 ? C.white : C.redLight, 0.14 + hashUnit(SEED.wall, i, 15) * 0.2);
  }
  // 下缘的“土块”三角
  for (let i = 0; i < 46; i++) {
    const x = hashUnit(SEED.wall, i, 21) * body;
    const h = 2 + hashUnit(SEED.wall, i, 22) * 4;
    fillPoly(g, [
      {x: x - 4, y: BAND.baseBot},
      {x: x, y: BAND.baseBot + h},
      {x: x + 4, y: BAND.baseBot},
    ], C.redDeep, 0.35);
  }
}

function nile(g, xEnd = 1290) {
  rect(g, 0, BAND.baseBot, xEnd, BAND.waterBot - BAND.baseBot, C.blue, 0.92);
  line(g, 0, BAND.baseBot + 1, xEnd, BAND.baseBot + 1, 1.2, C.goldLight, 0.8);
  // 三道锯齿水纹（黑线 + 白细线错位）
  for (let row = 0; row < 3; row++) {
    const y = BAND.baseBot + 4 + row * 4.4;
    g.save();
    g.strokeStyle = rgba(C.blueInk, 0.85);
    g.lineWidth = 1.1;
    g.beginPath();
    for (let x = -4; x <= xEnd; x += 12) {
      g.lineTo(x, y + (Math.floor(x / 12) % 2 ? 1.7 : -1.7));
    }
    g.stroke();
    g.strokeStyle = rgba(C.white, 0.45);
    g.lineWidth = 0.6;
    g.beginPath();
    for (let x = -10; x <= xEnd; x += 12) {
      g.lineTo(x, y + 2.1 + (Math.floor(x / 12) % 2 ? 1.7 : -1.7));
    }
    g.stroke();
    g.restore();
  }
  // 断口：水纹淡入灰泥（“这条河还没画完”）
  for (let i = 0; i < 10; i++) {
    rect(g, xEnd - 46 + i * 5, BAND.baseBot, 5, BAND.waterBot - BAND.baseBot, C.plasterPale, 0.1 + i * 0.09);
  }
  // 小莲花苞（每 300 单位一朵）
  for (let i = 0; i < 4; i++) {
    const x = 120 + i * 320;
    const y = BAND.baseBot + 9;
    fillPoly(g, [
      {x: x - 4, y: y + 4}, {x, y: y - 5}, {x: x + 4, y: y + 4},
    ], C.greenLight, 0.75);
    line(g, x, y + 4, x, y + 7, 0.8, C.blueInk, 0.5);
  }
}

function dado(g) {
  const top = BAND.dadoTop;
  const bot = BAND.dadoBot;
  rect(g, 0, top, PANEL, bot - top, C.plasterShade, 0.6);
  line(g, 0, top, PANEL, top, 3.2, C.goldDeep, 0.85);
  line(g, 0, top + 3.2, PANEL, top + 3.2, 0.8, C.white, 0.45);

  const panels = [C.blue, C.green, C.red];
  const w = 96;
  const n = Math.ceil(PANEL / w);
  for (let i = 0; i < n; i++) {
    const x = i * w;
    const col = panels[i % panels.length];
    rect(g, x + 3, top + 9, w - 6, bot - top - 14, col, 0.62);
    box(g, x + 3, top + 9, w - 6, bot - top - 14, 0.9, C.ink, 0.3);
    // 面板里的团花 / 符号
    const cx = x + w / 2;
    const cy = top + 9 + (bot - top - 14) / 2;
    if (i % 3 === 0) {
      // 莲花团花
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * k) / 4;
        ell(g, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 7, 3.4, a, C.white, 0.4);
      }
      disc(g, cx, cy, 6, C.gold, 0.55);
      disc(g, cx, cy, 2.6, C.redDeep, 0.6);
    } else if (i % 3 === 1) {
      // 瓦斯杖
      line(g, cx, cy - 22, cx, cy + 22, 2.6, C.white, 0.42);
      fillPoly(g, [
        {x: cx - 6, y: cy - 22}, {x: cx, y: cy - 28}, {x: cx + 6, y: cy - 22}, {x: cx, y: cy - 17},
      ], C.gold, 0.5);
      line(g, cx + 4, cy + 10, cx + 10, cy + 18, 1.6, C.white, 0.35);
    } else {
      // 杰德柱
      line(g, cx, cy - 20, cx, cy + 20, 2.4, C.white, 0.4);
      for (let k = 0; k < 4; k++) line(g, cx - 8, cy - 14 + k * 6, cx + 8, cy - 14 + k * 6, 1.6, C.white, 0.4);
    }
  }
  // 底部一道压住画面的暗边（墙脚）
  rect(g, 0, bot - 6, PANEL, 6, C.mudDeep, 0.35);
}

// ---------------------------------------------------------------------------
// 组装
// ---------------------------------------------------------------------------
export function drawBands(g) {
  starBand(g);
  kheker(g);
  blockBorder(g, BAND.borderTop, BAND.borderBot, 0);
  glyphBandGround(g);
  blockBorder(g, BAND.midBorderTop, BAND.midBorderBot, 2);
  baseline(g, X.frontier);
  nile(g, 1290);
  blockBorder(g, BAND.waterBot, BAND.dadoTop, 1);
  dado(g);
}

/** 未完成区的地线：只有画师红线，没有土带。 */
export function drawGuideGround(g, x0 = X.frontier) {
  g.save();
  // 每 50 单位一个小刻度（起稿时的等距标记）
  for (let x = Math.ceil(x0 / 50) * 50; x <= PANEL; x += 50) {
    line(g, x, GROUND - 5, x, GROUND + 4, 0.9, C.redLine, 0.42);
  }
  line(g, x0, GROUND, PANEL, GROUND, 1.5, C.redLine, 0.55);
  line(g, x0, GROUND - 1.2, PANEL, GROUND - 1.2, 0.6, C.redLine, 0.35);
  // 两处改线：一道划掉的旧线
  line(g, x0 + 60, GROUND + 7, x0 + 150, GROUND + 7, 0.7, C.redLine, 0.25);
  g.restore();
}

/**
 * 老化：剥落块压在已画的颜料上（这才是“老墙”而不是“新画”）。
 * 放在所有彩绘之后、人物之前。
 */
export function drawAging(g) {
  for (const c of CHIP) {
    // 泥灰底
    fillPoly(g, c.pts, C.mud, 0.86);
    // 内侧暗边（下右）
    strokePoly(g, c.pts, 1.4, C.mudDeep, 0.5, true);
    // 上左亮边（墙皮断口的厚度）
    g.save();
    g.globalAlpha = 0.5;
    g.strokeStyle = C.mudRim;
    g.lineWidth = 1.1;
    g.beginPath();
    for (let i = 0; i < c.pts.length / 2; i++) {
      if (i === 0) g.moveTo(c.pts[i].x, c.pts[i].y);
      else g.lineTo(c.pts[i].x, c.pts[i].y);
    }
    g.stroke();
    g.restore();
    // 几粒掉下来的碎屑
    for (let k = 0; k < 5; k++) {
      const a = hashUnit(SEED.chip, c.seed, k) * Math.PI * 2;
      const r = 6 + hashUnit(SEED.chip, c.seed, k + 9) * 14;
      const cx = c.pts[0].x + Math.cos(a) * r;
      const cy = c.pts[0].y + Math.sin(a) * r * 0.6;
      disc(g, cx, cy, 0.9 + hashUnit(SEED.chip, c.seed, k + 3) * 2.2, C.mud, 0.5);
    }
  }

  // 画面整体压一层暖灰（统一矿彩与灰泥）
  rect(g, 0, 0, PANEL, HEIGHT, mix(C.plaster, C.mud, 0.25), 0.06);

  // 底部的煤烟/岁月（上缘柔和）
  const soot = g.createLinearGradient(0, HEIGHT - 210, 0, HEIGHT);
  soot.addColorStop(0, rgba(C.mudDeep, 0));
  soot.addColorStop(0.55, rgba(C.mudDeep, 0.05));
  soot.addColorStop(1, rgba('#4A3A26', 0.16));
  g.fillStyle = soot;
  g.fillRect(0, HEIGHT - 210, PANEL, 210);

  // 右上角一点点渗水痕
  for (let i = 0; i < 3; i++) {
    wash(g, 1200 + i * 70, 40 + i * 26, 60, 30, 0.2, C.mudDeep, 0.05);
  }
}

/** 主画幅的“空墙”留白（供人物站立）：把网格上缘压平一点，让画面有呼吸。 */
export function drawFieldWash(g) {
  g.save();
  g.globalAlpha = 0.05;
  g.fillStyle = C.plasterPale;
  g.fillRect(0, BAND.fieldTop, PANEL, GROUND - BAND.fieldTop);
  g.restore();
}
