// S07 · 版面（抄本的"家具"）：格栏、天带、题名字格柱、历法轮、大数字字格、主字格、小字块。
//
// 分工：
//   * 静态（进离屏缓存）：字格框、主符、小字块、历法轮的环与 20 枚日符、天带；
//   * 动态（逐帧）：题名四字的"显影"、历法指针、点横数字、猴书吏的落笔。
// 所有动态量都只由 ctx.localT / lapF 给出，绝不读上一帧。

import {BEATS} from './palette.js';
import {BLUE, INK, JADE, OCHRE, PAGE, PAPER, RED, SEED} from './palette.js';
import {
  at, circlePts, clamp01, easeInOut, fill, fillRect, gradBand, hashUnit, lerp, roundRectPts, segs,
  smoothstep, stroke, withAlpha,
} from './geo.js';
import {TITLE_FONT, TITLE_SIZE} from './titlefont.js';
import {
  cartouche, daySign, dot, bar, glyphBlock, miniGlyph, numeralDynamic, numeralFixed, periodSign,
  signIk, signKin, signCurl, signShell, signStar, signBead,
} from './glyphs.js';

/**
 * 上栏的竖栏线：只留三道——题名柱 / 历法轮 / 大数字格 三个隔间。
 * 字格与字块自带框，再画线会和框边重成"双线表格"，所以右侧六道去掉。
 */
export const VERTICALS = Object.freeze([180, 414, 706]);

/** 历法轮几何。 */
export const WHEEL = Object.freeze({cx: 306, cy: 231, r: 98, rIn: 72, cells: 20});

/** 大数字字格的内部几何（数字区 y 176..304，圈点轨 y 304..344）。 */
export const TALLY = Object.freeze({cx: 596, cy: 240, unit: 66, dotR: 18, barW: 190, barH: 26});

/** 猴书吏的位置（坐在数字格的左下角外沿，笔落在页面上）。 */
export const SCRIBE = Object.freeze({x: 406, y: 358, s: 0.95});

// ---------------------------------------------------------------------------
// 天带
// ---------------------------------------------------------------------------
export function drawSkyStars(g) {
  // 14 枚星：避开右侧"日眼"（x 1180–1330）
  for (let i = 0; i < 14; i++) {
    const u = (i + 0.5) / 14;
    let x = PAGE.inset + 30 + u * (PAGE.w - PAGE.inset * 2 - 60);
    if (x > 1150 && x < 1350) x += 120;
    const y = 60 + (hashUnit(SEED.sky, i, 2) - 0.5) * 26;
    const s = 12 + hashUnit(SEED.sky, i, 3) * 12;
    signStar(g, {x: x - s / 2, y: y - s / 2, w: s, h: s}, {
      seed: SEED.sky + ':' + i,
      color: i % 3 === 0 ? RED.base : PAPER.bright,
      alpha: 0.55 + hashUnit(SEED.sky, i, 4) * 0.3,
      w: 0.8,
    });
    if (i % 4 === 0) {
      // 一点点"星芒"
      const l = [
        [x - s * 0.9, y, x - s * 0.62, y],
        [x + s * 0.62, y, x + s * 0.9, y],
        [x, y - s * 0.9, x, y - s * 0.62],
      ];
      segs(g, l, 0.55, RED.base, 0.3);
    }
  }
}

/** 右侧"日眼"盘：天空带的主角，给上栏一个重物。 */
export function drawSunEye(g) {
  const cx = 1244;
  const cy = 67;
  const r = 25;
  // 芒（8 根，长短交替）
  const rays = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = r + 3;
    const r1 = r + (i % 2 ? 7 : 13);
    rays.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]);
  }
  segs(g, rays, 1.1, RED.base, 0.42);
  fill(g, circlePts(cx, cy, r, 22), OCHRE.light, 0.42);
  stroke(g, circlePts(cx, cy, r, 22), 1.6, INK.base, 0.66, true);
  stroke(g, circlePts(cx, cy, r - 4.5, 20), 0.8, RED.base, 0.5, true);
  // 眼
  const eye = [
    {x: cx - r * 0.5, y: cy}, {x: cx, y: cy - r * 0.3}, {x: cx + r * 0.5, y: cy},
    {x: cx, y: cy + r * 0.3},
  ];
  fill(g, eye, PAPER.bright, 0.8);
  stroke(g, eye, 0.9, INK.base, 0.66, true);
  fill(g, circlePts(cx + 2, cy, r * 0.15, 8), INK.base, 0.85);
  // 四角的"睫毛"点
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    dot(g, cx + Math.cos(a) * (r - 1.6), cy + Math.sin(a) * (r - 1.6), 1.7, 0.5);
  }
}

/** 一颗带尾的彗星（天带左侧的一点动势）。 */
export function drawComet(g) {
  const cx = 640;
  const cy = 62;
  fill(g, circlePts(cx, cy, 7, 10), RED.base, 0.5);
  stroke(g, circlePts(cx, cy, 7, 10), 0.8, INK.base, 0.5, true);
  const tail = [
    {x: cx - 8, y: cy + 1}, {x: cx - 26, y: cy + 4}, {x: cx - 46, y: cy + 9},
  ];
  stroke(g, tail, 1.6, RED.pale, 0.34);
  stroke(g, tail.map((p) => ({x: p.x, y: p.y + 1.6})), 0.7, RED.base, 0.22);
}

// ---------------------------------------------------------------------------
// 题名字格柱（四字：玛雅抄本）
// ---------------------------------------------------------------------------
/** 静态部分：四枚字格的框与附符（不含文字）。 */
export function drawTitleFrames(g) {
  const col = PAGE.titleCol;
  for (let i = 0; i < 4; i++) {
    const box = {x: col.x, y: col.y + i * col.h, w: col.w, h: col.h};
    cartouche(g, box, {
      seed: SEED.title + ':' + i,
      ground: {fill: BLUE.base, alpha: 0.16},
      comb: 2,
      inset: 5,
      r: 9,
    });
    // 每格右下角一枚附符（四格各异：点 / 横 / 卷 / 贝壳）
    const aff = [
      (b) => dot(g, b.x + b.w * 0.82, b.y + b.h * 0.8, 3.4, 0.55),
      (b) => segs(g, [[b.x + b.w * 0.62, b.y + b.h * 0.82, b.x + b.w * 0.9, b.y + b.h * 0.82]], 1.6, INK.base, 0.5),
      (b) => signCurl(g, {x: b.x + b.w * 0.68, y: b.y + b.h * 0.66, w: b.w * 0.24, h: b.h * 0.24}, {seed: 't' + i, w: 1.2}),
      (b) => signShell(g, {x: b.x + b.w * 0.66, y: b.y + b.h * 0.66, w: b.w * 0.26, h: b.h * 0.24}, {seed: 't' + i}),
    ];
    aff[i](box);
    // 左上角的小"绳结"已被 cartouche 画过；这里补一枚朱点当"格号"
    if (i % 2 === 1) dot(g, box.x + box.w * 0.2, box.y + box.h * 0.16, 2.2, 0.4);
  }
  // 柱左缘一条朱红长线 + 柱底"印痕"
  const line = [];
  for (let y = col.y; y <= col.y + col.h * 4; y += 24) {
    line.push({x: col.x - 5 + (hashUnit(SEED.title, y, 1) - 0.5) * 1.4, y});
  }
  stroke(g, line, 2.0, RED.base, 0.55);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      fillRect(g, col.x + 8 + i * 5, col.y + col.h * 4 + 8 + j * 5, 3.4, 3.4, RED.base, 0.30 + (i + j) * 0.05);
    }
  }
}

/** 动态部分：四字的显影（0.42 → 1.15 s 内 α 0→1，带一点"墨渗"）。 */
export function drawTitleInk(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 4;
  const reveal = smoothstep((lt - BEATS.titleIn) / (BEATS.titleSettled - BEATS.titleIn));
  if (reveal <= 0.01) return;
  const col = PAGE.titleCol;
  const chars = ['\u739B', '\u96C5', '\u6284', '\u672C'];
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const cx = col.x + col.w * 0.5 + (hashUnit(SEED.title, i, 5) - 0.5) * 2.4;
    const cy = col.y + col.h * (i + 0.5) + (hashUnit(SEED.title, i, 6) - 0.5) * 2.2;
    // 第一遍：朱红正笔
    g.globalAlpha = 0.86 * reveal;
    g.fillStyle = RED.base;
    g.font = `${TITLE_SIZE}px ${TITLE_FONT}`;
    g.fillText(chars[i], cx, cy);
    // 第二遍：渗色（右下 0.8 单位，淡）
    g.globalAlpha = 0.14 * reveal;
    g.fillStyle = RED.deep;
    g.font = `${TITLE_SIZE + 0.7}px ${TITLE_FONT}`;
    g.fillText(chars[i], cx + 0.8, cy + 0.9);
    if (ctx && ctx.texts) {
      ctx.texts.push({
        text: chars[i], x: cx, y: cy, size: TITLE_SIZE, family: TITLE_FONT,
        weight: '600', align: 'center', role: 'title',
      });
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 历法轮（Tzolk'in 式的 20 格环）
// ---------------------------------------------------------------------------
export function drawWheelStatic(g) {
  const {cx, cy, r, rIn, cells} = WHEEL;
  // 环底：极淡的青
  const outer = circlePts(cx, cy, r, 40);
  const inner = circlePts(cx, cy, rIn, 40);
  fill(g, outer, BLUE.pale, 0.10);
  stroke(g, outer, 1.7, INK.base, 0.6, true);
  stroke(g, inner, 1.2, INK.base, 0.5, true);
  // 20 条分隔（细朱线，从 rIn 到 r）
  const spokes = [];
  for (let i = 0; i < cells; i++) {
    const a = -Math.PI / 2 + (i / cells) * Math.PI * 2 + Math.PI / cells;
    spokes.push([
      cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn,
      cx + Math.cos(a) * r, cy + Math.sin(a) * r,
    ]);
  }
  segs(g, spokes, 1.0, RED.base, 0.34);
  // 20 枚日符
  for (let i = 0; i < cells; i++) {
    const a = -Math.PI / 2 + (i / cells) * Math.PI * 2;
    const rr = (r + rIn) / 2;
    const p = {x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr};
    const s = 21;
    daySign(g, {x: p.x - s / 2, y: p.y - s / 2, w: s, h: s}, i, {seed: SEED.wheel});
  }
  // 内盘：四瓣日 + 四向点
  const c2 = circlePts(cx, cy, rIn - 6, 32);
  fill(g, c2, OCHRE.pale, 0.20);
  stroke(g, c2, 0.9, RED.base, 0.42, true);
  signKin(g, {x: cx - 26, y: cy - 26, w: 52, h: 52}, {seed: SEED.wheel + ':kin', rot: 0});
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    dot(g, cx + Math.cos(a) * 44, cy + Math.sin(a) * 44, 3.2, 0.45);
  }
  // 轮的正下方一条"扶手线"（把轮子钉在上栏）
  segs(g, [[cx - 120, cy + r + 8, cx + 120, cy + r + 8]], 1.3, RED.base, 0.34);
  segs(g, [[cx - 96, cy + r + 12, cx + 96, cy + r + 12]], 0.7, INK.base, 0.24);
}

/** 指针：由"本页第几圈"驱动；每圈前进一格，起步有一点"咔"的过冲。 */
export function drawWheelNeedle(g, lapF) {
  const {cx, cy, r, cells} = WHEEL;
  const f = Math.max(0, lapF);
  const n = Math.floor(f + 1e-6);
  const frac = clamp01(f - n);
  const click = easeInOut(clamp01(frac / 0.16));
  const pos = n + click * 0.35;
  const a = -Math.PI / 2 + (pos / cells) * Math.PI * 2;
  const tipR = r + 9;
  const p0 = {x: cx, y: cy};
  const p1 = {x: cx + Math.cos(a) * (r * 0.55), y: cy + Math.sin(a) * (r * 0.55)};
  const p2 = {x: cx + Math.cos(a) * tipR, y: cy + Math.sin(a) * tipR};
  // 针身：一条渐细的朱线
  stroke(g, [p0, p1, p2], 3.4, RED.base, 0.8);
  stroke(g, [p1, p2], 1.2, RED.deep, 0.5);
  // 针尖：三角 + 一枚玉点
  const nrm = {x: -Math.sin(a), y: Math.cos(a)};
  const head = [
    {x: p2.x + nrm.x * 7, y: p2.y + nrm.y * 7},
    {x: p2.x + Math.cos(a) * 12, y: p2.y + Math.sin(a) * 12},
    {x: p2.x - nrm.x * 7, y: p2.y - nrm.y * 7},
  ];
  fill(g, head, RED.base, 0.85);
  stroke(g, head, 0.9, INK.base, 0.6, true);
  fill(g, circlePts(cx, cy, 5, 10), JADE.base, 0.85);
  stroke(g, circlePts(cx, cy, 5, 10), 0.9, INK.base, 0.7, true);
  // 当前格的高亮弧（一段粗朱弧）
  const a0 = a - Math.PI * 2 / cells * 0.5;
  const a1 = a + Math.PI * 2 / cells * 0.5;
  const arc = [];
  for (let i = 0; i <= 8; i++) {
    const t = lerp(a0, a1, i / 8);
    arc.push({x: cx + Math.cos(t) * (r + 3.5), y: cy + Math.sin(t) * (r + 3.5)});
  }
  stroke(g, arc, 3.0, RED.base, 0.32);
}

// ---------------------------------------------------------------------------
// 大数字字格（"圈数"的读数格：点横数字 + 8 枚圈点轨 + 题铭印）
// ---------------------------------------------------------------------------
export function drawTallyFrame(g) {
  const box = {x: PAGE.tally.x, y: PAGE.tally.y, w: PAGE.tally.w, h: PAGE.tally.h};
  cartouche(g, box, {
    seed: SEED.tally,
    ground: {fill: BLUE.pale, alpha: 0.14},
    comb: 6,
    inset: 7,
    r: 10,
    w: 1.8,
  });
  const in0 = {x: box.x + 12, y: box.y + 12, w: box.w - 24, h: box.h - 24};
  stroke(g, roundRectPts(in0.x, in0.y, in0.w, in0.h, 6, 1), 0.8, RED.base, 0.3, true);
  // 两道分隔：标签条（y+58）/ 圈点轨（y+186）
  segs(g, [
    [in0.x + 5, box.y + 58, in0.x + in0.w - 5, box.y + 58],
    [in0.x + 5, box.y + 186, in0.x + in0.w - 5, box.y + 186],
  ], 0.9, RED.base, 0.28);
  // 标签条：三枚小字（轮 / 圈 / 记），读作"这一格记的是什么"
  for (let i = 0; i < 3; i++) {
    const cell = {x: box.x + 16 + i * 42, y: box.y + 14, w: 34, h: 42};
    stroke(g, roundRectPts(cell.x, cell.y, cell.w, cell.h, 4, 1), 0.7, INK.base, 0.38, true);
    if (i === 0) signIk(g, {x: cell.x + 5, y: cell.y + 5, w: 24, h: 30}, {seed: 'lab0', color: RED.base, alpha: 0.4});
    else if (i === 1) signKin(g, {x: cell.x + 5, y: cell.y + 5, w: 24, h: 28}, {seed: 'lab1', alpha: 0.5});
    else signBead(g, {x: cell.x + 5, y: cell.y + 9, w: 24, h: 22});
  }
  // 标签条右端：一排短竖（题铭常见的"梳齿"）
  const comb = [];
  for (let i = 0; i < 5; i++) comb.push([box.x + 164 + i * 11, box.y + 20, box.x + 164 + i * 11, box.y + 52]);
  segs(g, comb, 0.9, RED.base, 0.3);
  // 圈点轨：8 枚方点（第 n 圈点亮）
  for (let i = 0; i < 8; i++) {
    const p = {x: box.x + 24 + i * 31, y: box.y + box.h - 40};
    const r = roundRectPts(p.x, p.y, 14, 14, 3, 1);
    fill(g, r, PAPER.bright, 0.5);
    stroke(g, r, 0.7, INK.base, 0.4, true);
  }
  // 题铭印记：右上角的朱红方印（画面里唯一的"落款"）
  const seal = {x: box.x + box.w - 46, y: box.y + 14};
  fill(g, roundRectPts(seal.x, seal.y, 32, 26, 3, 1), RED.base, 0.34);
  stroke(g, roundRectPts(seal.x, seal.y, 32, 26, 3, 1), 0.9, RED.deep, 0.5, true);
  segs(g, [
    [seal.x + 6, seal.y + 9, seal.x + 26, seal.y + 9],
    [seal.x + 6, seal.y + 14, seal.x + 26, seal.y + 14],
    [seal.x + 16, seal.y + 6, seal.x + 16, seal.y + 20],
  ], 1.4, PAPER.bright, 0.5);
}

/** 数字块的"cy-相对"上下界：用来把 0–8 的读数在数字区里居中。 */
function tallyExtent(n) {
  const t = TALLY;
  if (n <= 0) return {top: -t.unit * 1.25, bottom: t.unit * 1.25};
  const bars = Math.floor(n / 5);
  const rest = n % 5;
  let top;
  if (rest === 0) top = bars > 0 ? t.unit * 0.62 - t.barH * 0.5 : 0;
  else if (rest <= 2) top = -0.62 * t.unit - t.dotR;
  else top = -0.72 * t.unit - t.dotR;
  const bottom = bars > 0
    ? t.unit * 0.62 + (bars - 1) * (t.barH + 0.34 * t.unit) + t.barH * 0.5
    : (rest <= 2 ? -0.62 * t.unit + t.dotR : -0.72 * t.unit + t.dotR);
  return {top, bottom};
}

/** 动态：数字 + 8 枚圈点（只闪新点亮的那一枚，不做大圆环）。 */
export function drawTallyLive(g, lapF) {
  const t = TALLY;
  const f = Math.max(0, lapF);
  const n = Math.min(8, Math.floor(f + 1e-6));
  const frac = clamp01(f - n);
  const ext = tallyExtent(n);
  const cy = t.cy - (ext.top + ext.bottom) / 2;

  if (n === 0) {
    // 零：一枚贝壳（玛雅人的 0）。第 1 圈还没到，贝壳慢慢淡、第 1 枚点慢慢显。
    const fade = smoothstep(0.55, 0.98, frac);
    signShell(g, {x: t.cx - 60, y: cy - 50, w: 120, h: 100},
      {seed: SEED.tally + ':shell', alpha: 1 - 0.65 * fade});
    if (fade > 0.01) dot(g, t.cx, cy - 0.62 * t.unit, t.dotR, 0.9 * fade);
  } else {
    numeralDynamic(g, t.cx, cy, f, {
      unit: t.unit, dotR: t.dotR, barW: t.barW, barH: t.barH, seed: SEED.tally + ':num',
    });
  }
  // 8 枚圈点：已过的圈点亮红，刚点亮的那枚轻轻一胀
  const box = PAGE.tally;
  for (let i = 0; i < 8; i++) {
    const on = i < n;
    const lit = i === n - 1 && frac < 0.3 ? 1 - frac / 0.3 : 0;
    const k = 1 + 0.4 * lit;
    const w0 = 14 * k;
    const p = {x: box.x + 24 + i * 31 + 7 - w0 / 2, y: box.y + box.h - 40 + 7 - w0 / 2};
    const r = roundRectPts(p.x, p.y, w0, w0, 3, 1);
    if (on) {
      fill(g, r, RED.base, 0.78);
      stroke(g, r, 0.8, INK.base, 0.55, true);
      if (lit > 0) stroke(g, roundRectPts(p.x - 2, p.y - 2, w0 + 4, w0 + 4, 3, 1), 1.2, RED.light, 0.4 * lit, true);
    } else {
      fill(g, r, BLUE.pale, 0.16);
    }
  }
}

// ---------------------------------------------------------------------------
// 中栏：青晕登记带 / 长纪年 / 日期格 / 右缘小字柱
// ---------------------------------------------------------------------------
/**
 * 中栏的"地色"：一道上深下浅的淡青，只在上缘压一道断朱线。
 * 不做方框——它是"涂上去的地色"，不是"另一个表格"。
 */
export function drawSkyRegister(g) {
  const r = PAGE.skyReg;
  gradBand(g, r.x, r.y, r.w, r.h, [
    [0, withAlpha(BLUE.pale, 0.17)],
    [0.38, withAlpha(BLUE.pale, 0.085)],
    [1, withAlpha(BLUE.pale, 0.01)],
  ], true);
  // 上缘：断续朱线（四段，中间留口，像旧画掉色）
  const y = r.y;
  const dash = [
    [r.x + 4, y, r.x + 232, y],
    [r.x + 268, y, r.x + 566, y],
    [r.x + 602, y, r.x + 842, y],
    [r.x + 880, y, r.x + r.w - 4, y],
  ];
  for (let i = 0; i < dash.length; i++) {
    segs(g, [dash[i]], 1.7, RED.base, 0.42);
    segs(g, [[dash[i][0], y + 2.6, dash[i][2], y + 2.6]], 2.4, withAlpha(RED.pale, 0.35));
  }
  // 两端各一道"栏头"短竖，把这条带收住
  segs(g, [
    [r.x + 4, y + 1, r.x + 4, y + 20],
    [r.x + r.w - 4, y + 1, r.x + r.w - 4, y + 20],
  ], 1.4, RED.base, 0.34);
  // 一列梳齿（12 枚）贴在上缘内侧，像抄本页眉的刻度
  const ticks = [];
  for (let i = 0; i < 12; i++) {
    const x = r.x + 30 + i * 26;
    ticks.push([x, y + 4, x, y + 4 + 7]);
  }
  segs(g, ticks, 0.8, INK.pale, 0.26);
}

/**
 * 长纪年（Initial Series）：5 格，每格"点横数字在上、周期符在下"。
 * 读数直接由 ctx 的里程（lapF）算出——一圈 = 20 金，所以第 3 格每圈进 1、
 * 第 4 格每圈走 8 步；拖动进度条到任何位置，读数都对。
 */
export function drawLongCount(g, lapF) {
  const c = PAGE.longCount;
  const f = Math.max(0, lapF);
  const digs = [0, 1, 8 + Math.floor(f + 1e-6), Math.floor((f % 1) * 8), 0];
  const kinds = ['baktun', 'katun', 'tun', 'winal', 'kin'];
  for (let i = 0; i < c.count; i++) {
    const cx = c.x + i * (c.cell + c.gap) + c.cell * 0.5;
    const numBase = c.y + 20;
    numeralFixed(g, cx, numBase, digs[i], {
      unit: 7, barW: 32, barH: 4.8, dotR: 5.2, seed: SEED.longCount + ':' + i,
      color: i === 2 ? RED.base : RED.rust,
      alpha: i === 4 ? 0.55 : 0.85,
    });
    // 周期符：一枚短横把它和数字分开
    segs(g, [[cx - 14, numBase + 3, cx + 14, numBase + 3]], 1.0, INK.base, 0.3);
    periodSign(g, {x: cx - 20, y: numBase + 5, w: 40, h: 22}, kinds[i], {seed: SEED.longCount + ':' + i});
  }
  // 整行下面一道细朱线收笔
  segs(g, [[c.x + 2, c.y + 52, c.x + c.count * (c.cell + c.gap) - c.gap + 10, c.y + 52]], 1.0, RED.base, 0.26);
}

/**
 * 日期格：两枚。每枚 = 上方系数（点横）+ 下方一枚日符。
 * 读作"某日之数"——抄本每页都有的东西。
 */
export function drawDateCarts(g) {
  const d = PAGE.dateCarts;
  const days = [7, 12];
  for (let i = 0; i < 2; i++) {
    const box = {x: d.x + i * (d.w + d.gap), y: d.y, w: d.w, h: d.h};
    cartouche(g, box, {
      seed: SEED.dateCarts + ':' + i,
      ground: {fill: i ? OCHRE.pale : BLUE.pale, alpha: 0.14},
      comb: 2 + i,
      inset: 4,
      r: 6,
      w: 1.3,
    });
    const inner = {x: box.x + 8, y: box.y + 8, w: box.w - 16, h: box.h - 16};
    // 系数：3 点 / 2 点一横
    numeralFixed(g, box.x + box.w * 0.5, box.y + 34, i ? 3 : 2, {
      unit: 7, barW: 30, barH: 5, dotR: 5.6, seed: SEED.dateCarts + ':n' + i,
    });
    segs(g, [[inner.x + 4, box.y + 40, inner.x + inner.w - 4, box.y + 40]], 0.9, INK.base, 0.26);
    daySign(g, {x: box.x + 12, y: box.y + 44, w: box.w - 24, h: box.h - 52}, days[i], {seed: SEED.dateCarts + ':d' + i});
  }
}

/** 右缘小字柱：三枚小字，贴着右边栏往下排（页边注）。 */
export function drawMarginCol(g) {
  const m = PAGE.marginCol;
  for (let i = 0; i < m.count; i++) {
    miniGlyph(g, {x: m.x, y: m.y + i * (m.h + m.gap), w: m.w, h: m.h}, {seed: SEED.marginCol + ':' + i});
  }
}

/**
 * 画面中段偏右的竖字柱：三枚小字往下排。
 * 抄本页从来是"字柱 + 图像"并置；这一柱正好把骑手与右坡之间的空纸收住，
 * 也和左边那列题名字格呼应成一对竖栏。
 */
export function drawGlyphColumn(g) {
  const c = PAGE.glyphCol;
  for (let i = 0; i < c.count; i++) {
    miniGlyph(g, {x: c.x, y: c.y + i * (c.h + c.gap), w: c.w, h: c.h}, {seed: SEED.glyphCol + ':' + i});
  }
}

// ---------------------------------------------------------------------------
// 主字格（5 枚）与小字块
// ---------------------------------------------------------------------------
const ROW_MAINS = ['kin', 'maize', 'ik', 'macaw', 'cauac'];

export function drawGlyphRow(g) {
  const row = PAGE.glyphRow;
  for (let i = 0; i < row.count; i++) {
    const box = {x: row.x + i * (row.w + row.gap), y: row.y, w: row.w, h: row.h};
    glyphBlock(g, box, {
      seed: SEED.glyphRow + ':' + i,
      main: ROW_MAINS[i % ROW_MAINS.length],
      comb: 2 + (i % 2),
      ground: {fill: i % 2 ? BLUE.pale : OCHRE.pale, alpha: 0.12},
    });
  }
  // 行下方一条细朱线（把这排字"托"住）
  segs(g, [[row.x - 4, row.y + row.h + 6, row.x + row.count * (row.w + row.gap) - row.gap, row.y + row.h + 6]], 1.1, RED.base, 0.36);
}

export function drawTextBlock(g) {
  const blk = PAGE.textBlock;
  const cols = 19;
  const rows = 2;
  const gap = 4;
  const cw = (blk.w - gap * (cols - 1)) / cols;
  const ch = (blk.h - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = blk.x + c * (cw + gap);
      const y = blk.y + r * (ch + gap);
      miniGlyph(g, {x, y, w: cw, h: ch}, {seed: SEED.textBlock + ':' + r + ':' + c});
    }
  }
  // 列间朱线（每 4 列一根）
  const vs = [];
  for (let c = 4; c < cols; c += 4) vs.push([blk.x + c * (cw + gap) - gap * 0.5, blk.y - 2, blk.x + c * (cw + gap) - gap * 0.5, blk.y + blk.h + 2]);
  segs(g, vs, 0.9, RED.base, 0.28);
}

// ---------------------------------------------------------------------------
// 猴书吏（抄本的书写神）：坐在数字格的左上角，每进一圈蘸一次红墨
// ---------------------------------------------------------------------------
export function drawScribe(g, lapF) {
  const s = SCRIBE;
  const frac = lapF - Math.floor(lapF + 1e-6);
  const dab = frac < 0.2 ? 1 - frac / 0.2 : 0;      // 1 = 刚落笔
  const armAng = -0.55 + 0.9 * dab;                  // 手臂下垂的角度
  const bx = s.x;
  const by = s.y;
  const sc = s.s;

  // 身体（坐姿：一个圆的背 + 一条腿盘着）
  const body = [
    {x: bx - 18 * sc, y: by + 22 * sc}, {x: bx - 22 * sc, y: by + 2 * sc},
    {x: bx - 14 * sc, y: by - 16 * sc}, {x: bx + 4 * sc, y: by - 20 * sc},
    {x: bx + 16 * sc, y: by - 6 * sc}, {x: bx + 14 * sc, y: by + 16 * sc},
  ];
  fill(g, body, OCHRE.base, 0.45);
  stroke(g, body, 1.5, INK.base, 0.72, true);
  // 盘腿
  const legs = [
    {x: bx - 16 * sc, y: by + 20 * sc}, {x: bx + 10 * sc, y: by + 24 * sc}, {x: bx + 16 * sc, y: by + 14 * sc},
  ];
  stroke(g, legs, 3.2, OCHRE.deep, 0.5);

  // 头（猴：圆 + 大口鼻 + 两只眼 + 顶上一撮）
  const hx = bx + 2 * sc;
  const hy = by - 26 * sc;
  const hr = 12 * sc;
  fill(g, circlePts(hx, hy, hr, 14), OCHRE.light, 0.6);
  stroke(g, circlePts(hx, hy, hr, 14), 1.4, INK.base, 0.75, true);
  // 耳（两侧小圆）
  for (const dx of [-hr * 1.05, hr * 1.05]) {
    fill(g, circlePts(hx + dx, hy - 1, hr * 0.42, 8), OCHRE.base, 0.5);
    stroke(g, circlePts(hx + dx, hy - 1, hr * 0.42, 8), 0.9, INK.base, 0.6, true);
  }
  // 面罩（浅色）
  const face = circlePts(hx + 1.5 * sc, hy + 1.5 * sc, hr * 0.62, 12);
  fill(g, face, PAPER.bright, 0.72);
  stroke(g, face, 0.8, INK.base, 0.45, true);
  // 两眼（一开一合：眨眼按 localT 的太麻烦，改成"看笔"——左眼看笔，右眼眯）
  dot(g, hx - 3.5 * sc, hy - 1.6 * sc, 1.9, 0.8);
  dot(g, hx + 5.2 * sc, hy - 1.6 * sc, 1.7, 0.6);
  segs(g, [[hx + 2.6 * sc, hy + 4.2 * sc, hx + 7.5 * sc, hy + 4.6 * sc]], 0.9, INK.base, 0.55);
  // 头顶一撮毛
  stroke(g, [{x: hx - 2 * sc, y: hy - hr}, {x: hx - 1 * sc, y: hy - hr - 6 * sc}, {x: hx + 4 * sc, y: hy - hr - 4 * sc}], 1.2, INK.base, 0.6);

  // 手臂 + 笔：从肩（左侧）伸向数字
  const sh = {x: bx - 12 * sc, y: by - 4 * sc};
  const el = {x: bx - 22 * sc, y: by + 8 * sc + 4 * dab};
  const hd = {x: bx - 34 * sc, y: by + 16 * sc + 10 * dab};
  stroke(g, [sh, el, hd], 3.0, OCHRE.base, 0.5);
  stroke(g, [sh, el, hd], 1.2, INK.base, 0.62);
  // 笔：一根木杆 + 朱红笔头
  const penA = {x: hd.x + 4, y: hd.y - 8 - 4 * dab};
  const penB = {x: hd.x - 12, y: hd.y + 9 + 6 * dab};
  stroke(g, [penA, penB], 2.0, OCHRE.dark, 0.7);
  fill(g, circlePts(penB.x, penB.y, 4.2, 8), RED.base, 0.75);
  stroke(g, circlePts(penB.x, penB.y, 4.2, 8), 0.8, INK.base, 0.55, true);

  // 尾巴：一条卷到身后的细线
  const tail = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    tail.push({
      x: bx + 14 * sc + Math.sin(u * 4.2) * 9 * sc,
      y: by + 10 * sc + u * 26 * sc,
    });
  }
  stroke(g, tail, 1.5, OCHRE.deep, 0.55);

  // 墨碗：脚边一枚小碗 + 朱红
  const bowl = {x: bx + 20 * sc, y: by + 22 * sc};
  fill(g, circlePts(bowl.x, bowl.y, 7, 10), PAPER.bright, 0.7);
  stroke(g, circlePts(bowl.x, bowl.y, 7, 10), 1.0, INK.base, 0.6, true);
  fill(g, circlePts(bowl.x, bowl.y + 1, 4.6, 9), RED.base, 0.6);
}

export default {
  VERTICALS, WHEEL, TALLY, SCRIBE, drawSkyStars, drawSunEye, drawComet, drawTitleFrames,
  drawTitleInk, drawWheelStatic, drawWheelNeedle, drawTallyFrame, drawTallyLive, drawGlyphRow,
  drawTextBlock, drawScribe,
};
