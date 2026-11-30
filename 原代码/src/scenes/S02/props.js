// S02 · 墙上的静物：无花果树、鹅群、供桌、荷鲁斯、未完成区的红稿、
//        18 格人身规范框、铅垂、粉线、调色板。
//
// 这里的东西除铅垂/粉线外全部是“已经画在墙上的”，所以都是静态；
// 动画只发生在 figures.js 的人与猫、蜣螂身上。

import {C, X, GROUND, SEED, BAND} from './palette.js';
import {
  TAU, rgba, mix, fillPoly, strokePoly, inkPoly, line, disc, ell, ellLine, rect, box,
  arcPts, chaikin, clamp01, tapered,
} from './geom.js';
import {hashUnit} from '../../kit/prng.js';
import {drawGoose} from './figures.js';

const LW = 1.9;

// ---------------------------------------------------------------------------
// 无花果树（西克莫无花果，埃及“西方之树”）
// ---------------------------------------------------------------------------
export function drawSycamore(g, x, y0, h = 500, alpha = 1) {
  const crownY = y0 - h * 0.74;
  // 树干（略微左倾，底部加宽）
  const trunk = [
    {x: x - h * 0.055, y: y0},
    {x: x - h * 0.030, y: y0 - h * 0.22},
    {x: x - h * 0.024, y: y0 - h * 0.44},
    {x: x - h * 0.040, y: y0 - h * 0.62},
    {x: x + h * 0.030, y: y0 - h * 0.62},
    {x: x + h * 0.020, y: y0 - h * 0.44},
    {x: x + h * 0.036, y: y0 - h * 0.22},
    {x: x + h * 0.070, y: y0},
  ];
  inkPoly(g, trunk, C.mud, C.ink, LW * 1.2, alpha * 0.98);
  // 树皮纹
  for (let i = 0; i < 4; i++) {
    line(g, x - h * (0.040 - i * 0.012), y0 - h * 0.05, x - h * (0.036 - i * 0.010), y0 - h * 0.40, LW * 0.6, C.mudDeep, alpha * 0.6);
  }
  // 主枝
  const branches = [
    [{x: x - h * 0.010, y: y0 - h * 0.56}, {x: x - h * 0.150, y: y0 - h * 0.66}, {x: x - h * 0.190, y: crownY + h * 0.02}],
    [{x: x + h * 0.010, y: y0 - h * 0.56}, {x: x + h * 0.150, y: y0 - h * 0.68}, {x: x + h * 0.210, y: crownY + h * 0.01}],
    [{x: x + h * 0.000, y: y0 - h * 0.58}, {x: x + h * 0.020, y: y0 - h * 0.74}, {x: x + h * 0.030, y: crownY - h * 0.02}],
  ];
  for (const b of branches) {
    const pts = chaikin(b, 2);
    strokePoly(g, pts, h * 0.022, C.mud, alpha * 0.95, false);
    strokePoly(g, pts, h * 0.022 + LW, C.ink, alpha * 0.35, false);
  }

  // 树冠：先一个整块剪影（带噪声的 30 点环），再在内部压明暗 —— 只描一条外轮廓，
  // 否则六团各描一圈就会变成“卷心菜”。
  const crownCX = x + h * 0.004;
  const crx = h * 0.205;
  const cry = h * 0.142;
  const ring = [];
  const N = 30;
  for (let i = 0; i < N; i++) {
    const a = (Math.PI * 2 * i) / N;
    const rr = 0.84 + hashUnit(SEED.tree, i, 11) * 0.26;
    // 下缘略往外摊（无花果的树冠是横向铺开的）
    const spread = 1 + 0.16 * Math.max(0, Math.sin(a));
    ring.push({
      x: crownCX + Math.cos(a) * crx * rr * spread,
      y: crownY + Math.sin(a) * cry * rr,
    });
  }
  fillPoly(g, ring, C.green, alpha * 0.96);
  // 内部的明暗（无轮廓，只做体量）
  const clumps = [
    {cx: -0.36, cy: 0.10, rx: 0.46, ry: 0.42, c: C.greenDeep, a: 0.55},
    {cx: 0.40, cy: 0.16, rx: 0.40, ry: 0.34, c: C.greenDeep, a: 0.42},
    {cx: -0.06, cy: -0.32, rx: 0.44, ry: 0.34, c: C.greenLight, a: 0.40},
    {cx: 0.22, cy: -0.18, rx: 0.26, ry: 0.22, c: C.greenLight, a: 0.32},
    {cx: -0.28, cy: -0.16, rx: 0.22, ry: 0.18, c: C.greenLight, a: 0.26},
  ];
  for (const c of clumps) {
    ell(g, crownCX + c.cx * crx, crownY + c.cy * cry, c.rx * crx, c.ry * cry, 0, c.c, alpha * c.a);
    ellLine(g, crownCX + c.cx * crx, crownY + c.cy * cry, c.rx * crx, c.ry * cry, 0, 0.7, C.ink, alpha * 0.16);
  }
  // 外轮廓
  strokePoly(g, ring, LW * 1.15, C.ink, alpha * 0.78, true);
  // 叶尖：沿边界向外伸的小三角（46 片，正是西克莫无花果的叶形）
  for (let i = 0; i < 46; i++) {
    const a = (Math.PI * 2 * i) / 46;
    const rr = 0.86 + hashUnit(SEED.tree, i, 12) * 0.2;
    const spread = 1 + 0.16 * Math.max(0, Math.sin(a));
    const px = crownCX + Math.cos(a) * crx * rr * spread;
    const py = crownY + Math.sin(a) * cry * rr;
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const outX = Math.cos(a) * h * 0.020;
    const outY = Math.sin(a) * h * 0.014;
    fillPoly(g, [
      {x: px - nx * h * 0.011, y: py - ny * h * 0.011},
      {x: px + outX, y: py + outY},
      {x: px + nx * h * 0.011, y: py + ny * h * 0.011},
    ], i % 3 === 0 ? C.greenDeep : C.green, alpha * 0.9);
  }
  // 冠下的一道暗（树冠的厚度）
  const under = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.18 + (i / 12) * Math.PI * 0.64;
    under.push({x: crownCX + Math.cos(a) * crx * 0.92, y: crownY + Math.sin(a) * cry * 0.92});
  }
  strokePoly(g, under, 6.5, C.greenDeep, alpha * 0.32, false);
  // 无花果
  for (let i = 0; i < 16; i++) {
    const a = hashUnit(SEED.tree, i, 7) * TAU;
    const rr = 0.45 + hashUnit(SEED.tree, i, 8) * 0.5;
    const px = x + Math.cos(a) * 0.19 * h * rr;
    const py = crownY + Math.sin(a) * 0.12 * h * rr;
    disc(g, px, py, h * 0.012, C.redDeep, alpha * 0.9);
    disc(g, px - h * 0.003, py - h * 0.003, h * 0.004, C.goldLight, alpha * 0.7);
  }
  // 枝上的一只小鸟
  const bx = x + h * 0.145;
  const by = y0 - h * 0.60;
  ell(g, bx, by, h * 0.030, h * 0.018, -0.2, C.blue, alpha * 0.9);
  disc(g, bx + h * 0.026, by - h * 0.014, h * 0.011, C.blue, alpha * 0.9);
  fillPoly(g, [
    {x: bx + h * 0.035, y: by - h * 0.016},
    {x: bx + h * 0.050, y: by - h * 0.010},
    {x: bx + h * 0.035, y: by - h * 0.006},
  ], C.gold, alpha * 0.9);
  line(g, bx - h * 0.020, by + h * 0.010, bx - h * 0.040, by + h * 0.004, LW * 0.6, C.blueDeep, alpha * 0.8);
}

// ---------------------------------------------------------------------------
// 供桌
// ---------------------------------------------------------------------------
export function drawOfferingTable(g, x0, x1, top, alpha = 1) {
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  // 桌面（带一点厚度与正面）
  rect(g, x0, top, w, 9, C.linen, alpha * 0.97);
  rect(g, x0, top + 9, w, 7, C.linenShade, alpha * 0.9);
  line(g, x0, top, x1, top, LW * 1.3, C.gold, alpha * 0.9);
  line(g, x0, top + 16, x1, top + 16, LW, C.ink, alpha * 0.6);
  // 桌腿（两只，末端是“狮爪”）
  for (const sgn of [-1, 1]) {
    const lx = cx + sgn * w * 0.30;
    inkPoly(g, [
      {x: lx - 5, y: top + 16},
      {x: lx + 5, y: top + 16},
      {x: lx + 6, y: GROUND - 6},
      {x: lx - 6, y: GROUND - 6},
    ], C.linenShade, C.ink, LW, alpha * 0.9);
    // 狮爪
    ell(g, lx, GROUND - 4, 10, 5, 0, C.gold, alpha * 0.85);
    ellLine(g, lx, GROUND - 4, 10, 5, 0, LW * 0.8, C.ink, alpha * 0.7);
  }
  // 横撑
  line(g, cx - w * 0.30, top + 34, cx + w * 0.30, top + 34, 2.2, C.goldDeep, alpha * 0.7);

  // 面包堆（圆锥形，五层）
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const count = 5 - r;
    const ry = top - 8 - r * 13;
    const span = w * (0.36 - r * 0.045);
    for (let i = 0; i < count; i++) {
      const px = cx - span + (i * span * 2) / Math.max(1, count - 1);
      const rr = 9 - r * 0.8;
      const dome = arcPts(px, ry, rr, Math.PI, TAU, 8, rr, rr * 0.7);
      fillPoly(g, dome.concat([{x: px + rr, y: ry + 1}, {x: px - rr, y: ry + 1}]), (i + r) % 2 ? C.gold : C.yellowLight, alpha * 0.95);
      strokePoly(g, dome, LW * 0.7, C.ink, alpha * 0.45, false);
    }
  }
  // 双耳罐
  const jx = x0 + w * 0.20;
  const jy = top - 16;
  ell(g, jx, jy, 13, 17, 0, C.red, alpha * 0.92);
  ellLine(g, jx, jy, 13, 17, 0, LW, C.ink, alpha * 0.85);
  rect(g, jx - 5, jy - 22, 10, 7, C.redDeep, alpha * 0.9);
  for (const sgn of [-1, 1]) {
    const hd = chaikin([
      {x: jx + sgn * 11, y: jy - 12}, {x: jx + sgn * 18, y: jy - 16}, {x: jx + sgn * 14, y: jy - 6},
    ], 2);
    strokePoly(g, hd, LW, C.ink, alpha * 0.8, false);
  }
  // 葡萄串
  const gx = cx + w * 0.26;
  const gy = top - 20;
  for (let i = 0; i < 6; i++) {
    disc(g, gx + (i % 3 - 1) * 5, gy + Math.floor(i / 3) * 5 - 6, 3.4, C.blue, alpha * 0.9);
  }
  line(g, gx, gy - 12, gx + 5, gy - 18, LW * 0.8, C.greenDeep, alpha * 0.8);

  // 两侧高莲
  for (const sgn of [-1, 1]) {
    const lx = cx + sgn * (w * 0.52);
    const ly = top - 4;
    line(g, lx, GROUND - 2, lx + sgn * 4, ly - 120, 2.4, C.greenDeep, alpha * 0.85);
    // 花
    const fx = lx + sgn * 4;
    const fy = ly - 128;
    for (let k = -1; k <= 1; k++) {
      const a = k * 0.5;
      ell(g, fx + Math.sin(a) * 5, fy - 6, 6, 15, a, k === 0 ? C.white : C.blue, alpha * 0.92);
    }
    ell(g, fx, fy + 6, 9, 4, 0, C.greenLight, alpha * 0.85);
  }
}

// ---------------------------------------------------------------------------
// 荷鲁斯（隼头神）
// ---------------------------------------------------------------------------
export function drawWasSceptre(g, hand, h, alpha = 1) {
  const bot = {x: hand.x - h * 0.01, y: GROUND - 4};
  const top = {x: hand.x + h * 0.03, y: hand.y - h * 0.30};
  strokePoly(g, [bot, top], 3.4, C.gold, alpha * 0.9, false);
  strokePoly(g, [bot, top], 4.6, C.ink, alpha * 0.25, false);
  // 杖头（动物头）
  fillPoly(g, [
    {x: top.x - 6, y: top.y + 4},
    {x: top.x + 6, y: top.y + 2},
    {x: top.x + 10, y: top.y - 8},
    {x: top.x - 2, y: top.y - 10},
  ], C.goldDeep, alpha * 0.92);
  strokePoly(g, [
    {x: top.x - 6, y: top.y + 4},
    {x: top.x + 6, y: top.y + 2},
    {x: top.x + 10, y: top.y - 8},
    {x: top.x - 2, y: top.y - 10},
  ], LW * 0.8, C.ink, alpha * 0.7, true);
  disc(g, top.x + 6, top.y - 3, 1.4, C.ink, alpha * 0.8);
}

// ---------------------------------------------------------------------------
// 未完成区的红稿 + 调色板
// ---------------------------------------------------------------------------
export function drawStudy(g, x0, x1, y0, y1, alpha = 1) {
  // 一块粗红线格
  const step = (x1 - x0) / 3;
  g.save();
  g.strokeStyle = rgba(C.redLine, 0.5 * alpha);
  g.lineWidth = 1.2;
  for (let i = 0; i <= 3; i++) {
    const x = x0 + i * step + (hashUnit(SEED.study, i, 1) - 0.5) * 2;
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + (hashUnit(SEED.study, i, 2) - 0.5) * 2, y1);
    g.stroke();
  }
  for (let j = 0; j <= 3; j++) {
    const y = y0 + j * step + (hashUnit(SEED.study, j, 3) - 0.5) * 2;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
  }
  g.restore();

  // 鹈鹕头部的红稿（只有喙、喉囊、眼；后脑的线断在半途 —— 还没画完）
  const s = (x1 - x0) / 110;
  const cx = (x0 + x1) / 2 + step * 0.5;
  const cy = (y0 + y1) / 2;
  const P = (dx, dy) => ({x: cx + dx * s, y: cy + dy * s});
  g.save();
  g.strokeStyle = rgba(C.redLine, 0.66 * alpha);
  g.lineWidth = 1.7;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  // 上喙：一条长弧 + 末端的钩
  g.beginPath();
  g.moveTo(P(-24, -5).x, P(-24, -5).y);
  g.quadraticCurveTo(P(16, -15).x, P(16, -15).y, P(52, -11).x, P(52, -11).y);
  g.lineTo(P(52, -2).x, P(52, -2).y);
  g.stroke();
  // 喙脊的第二笔（画师惯用的双线）
  g.beginPath();
  g.moveTo(P(-18, -1).x, P(-18, -1).y);
  g.quadraticCurveTo(P(18, -9).x, P(18, -9).y, P(48, -7).x, P(48, -7).y);
  g.stroke();
  // 头顶：从喙基往上，画到一半就停了
  g.beginPath();
  g.moveTo(P(-24, -5).x, P(-24, -5).y);
  g.quadraticCurveTo(P(-36, -18).x, P(-36, -18).y, P(-22, -31).x, P(-22, -31).y);
  g.stroke();
  g.beginPath();
  g.moveTo(P(-2, -26).x, P(-2, -26).y);
  g.quadraticCurveTo(P(2, -18).x, P(2, -18).y, P(0, -12).x, P(0, -12).y);
  g.stroke();
  // 喉囊：一个大兜 + 下喙线
  g.beginPath();
  g.moveTo(P(-22, 4).x, P(-22, 4).y);
  g.quadraticCurveTo(P(6, 36).x, P(6, 36).y, P(36, 1).x, P(36, 1).y);
  g.stroke();
  g.beginPath();
  g.moveTo(P(-20, 2).x, P(-20, 2).y);
  g.quadraticCurveTo(P(12, 14).x, P(12, 14).y, P(50, -10).x, P(50, -10).y);
  g.stroke();
  // 眼：圈 + 瞳
  g.beginPath();
  g.arc(P(-14, -19).x, P(-14, -19).y, 5.0 * s, 0, TAU);
  g.stroke();
  g.beginPath();
  g.arc(P(-14, -19).x, P(-14, -19).y, 1.7 * s, 0, TAU);
  g.stroke();
  // 喉囊上的两道褶
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    g.moveTo(P(-10 + i * 5, 12).x, P(-10 + i * 5, 12).y);
    g.quadraticCurveTo(P(2 + i * 5, 20).x, P(2 + i * 5, 20).y, P(14 + i * 4, 10).x, P(14 + i * 4, 10).y);
    g.stroke();
  }
  g.restore();

  // 两处“笔记”：一个小十字 + 一条划掉的线
  line(g, x0 + 6, y1 - 10, x0 + 16, y1 - 10, 1.1, C.redLine, 0.35 * alpha);
  line(g, x0 + 11, y1 - 15, x0 + 11, y1 - 5, 1.1, C.redLine, 0.35 * alpha);
}

export function drawPaletteSketch(g, x, y, w, h, alpha = 1) {
  // 调色板：红线椭圆 + 五个颜料点（颜料是真的，其余是稿）
  ellLine(g, x, y, w / 2, h / 2, -0.08, 1.3, C.redLine, 0.55 * alpha);
  const dots = [C.blue, C.green, C.red, C.gold, C.ink];
  for (let i = 0; i < 5; i++) {
    const px = x - w * 0.26 + i * w * 0.13;
    const py = y + h * 0.10;
    disc(g, px, py, w * 0.035, dots[i], alpha * 0.7);
  }
  // 三支笔
  for (let i = 0; i < 3; i++) {
    const bx = x + w * 0.18 + i * 5;
    const by = y - h * 0.10;
    line(g, bx, by, bx + w * 0.22, by - h * 0.42, 1.2, C.redLine, 0.45 * alpha);
    disc(g, bx + w * 0.22, by - h * 0.42, 1.6, i === 0 ? C.blue : i === 1 ? C.red : C.ink, alpha * 0.6);
  }
}

// ---------------------------------------------------------------------------
// 18 格人身规范框 + 铅垂 + 粉线
// ---------------------------------------------------------------------------
export function drawCanonBox(g, x0, x1, top, bottom, alpha = 1) {
  const rows = 18;
  const rowH = (bottom - top) / rows;
  // 外框
  box(g, x0, top, x1 - x0, bottom - top, 1.6, C.redLine, 0.34 * alpha);
  // 18 道横线（每三道重一点，像画师的重点格）
  for (let i = 1; i < rows; i++) {
    const y = top + i * rowH;
    const strong = i % 3 === 0;
    line(g, x0, y, x1, y, strong ? 1.3 : 0.7, C.redLine, (strong ? 0.34 : 0.18) * alpha);
  }
  // 竖轴 + 两边的边界
  line(g, (x0 + x1) / 2, top - 8, (x0 + x1) / 2, bottom, 1.1, C.redLine, 0.26 * alpha);
  // 三个“定位点”：头 / 肩 / 胯
  for (const t of [0.06, 0.30, 0.62]) {
    const y = top + (bottom - top) * t;
    line(g, x0 - 6, y, x0 + 6, y, 1.6, C.redLine, 0.4 * alpha);
    line(g, x1 - 6, y, x1 + 6, y, 1.6, C.redLine, 0.4 * alpha);
  }
  // 四角的小十字
  for (const px of [x0, x1]) {
    for (const py of [top, bottom]) {
      line(g, px - 5, py, px + 5, py, 0.9, C.redLine, 0.35 * alpha);
      line(g, px, py - 5, px, py + 5, 0.9, C.redLine, 0.35 * alpha);
    }
  }
}

export function drawPlumb(g, x, top, bottom, swing = 0, alpha = 1) {
  // 铅垂线：从王名圈垂到规范框上缘
  line(g, x, top, x + swing, bottom, 1.0, C.redLine, 0.5 * alpha);
  // 垂球
  const bx = x + swing;
  fillPoly(g, [
    {x: bx - 3.4, y: bottom},
    {x: bx + 3.4, y: bottom},
    {x: bx, y: bottom + 9},
  ], C.gold, alpha * 0.9);
  line(g, bx - 3.4, bottom, bx + 3.4, bottom, 1.2, C.ink, alpha * 0.55);
}

export function drawChalkLine(g, x, top, bottom, alpha = 1) {
  // 蓝色粉线 + 两端的钉
  g.save();
  g.strokeStyle = rgba(C.blue, 0.55 * alpha);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x, top);
  g.lineTo(x + 0.6, bottom);
  g.stroke();
  // 落粉：线两侧各一层很淡的蓝雾
  g.globalAlpha = 0.12 * alpha;
  g.strokeStyle = C.blue;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, top);
  g.lineTo(x + 0.6, bottom);
  g.stroke();
  g.restore();
  for (const y of [top, bottom]) {
    disc(g, x, y, 1.9, C.goldDeep, alpha * 0.85);
    disc(g, x - 0.6, y - 0.6, 0.7, C.goldLight, alpha * 0.7);
  }
}

// ---------------------------------------------------------------------------
// 乐师的小凳
// ---------------------------------------------------------------------------
export function drawStool(g, x, yTop, w = 44, alpha = 1) {
  const y0 = yTop + 2;
  const y1 = GROUND - 2;
  // 座面
  inkPoly(g, [
    {x: x - w * 0.5, y: y0},
    {x: x + w * 0.5, y: y0},
    {x: x + w * 0.44, y: y0 + 7},
    {x: x - w * 0.44, y: y0 + 7},
  ], C.mud, C.ink, 1.6, alpha * 0.95);
  // 红垫
  fillPoly(g, [
    {x: x - w * 0.46, y: y0 - 5},
    {x: x + w * 0.46, y: y0 - 5},
    {x: x + w * 0.5, y: y0 + 1},
    {x: x - w * 0.5, y: y0 + 1},
  ], C.red, alpha * 0.9);
  strokePoly(g, [
    {x: x - w * 0.46, y: y0 - 5},
    {x: x + w * 0.46, y: y0 - 5},
    {x: x + w * 0.5, y: y0 + 1},
  ], 1.2, C.gold, alpha * 0.8, false);
  // 两条狮腿
  for (const sgn of [-1, 1]) {
    const lx = x + sgn * w * 0.34;
    line(g, lx, y0 + 5, lx + sgn * 4, y1, 3.4, C.goldDeep, alpha * 0.95);
    line(g, lx, y0 + 5, lx + sgn * 4, y1, 0.9, C.ink, alpha * 0.45);
    ell(g, lx + sgn * 4, y1, 5.4, 2.4, 0, C.gold, alpha * 0.9);
  }
  // 横撑
  line(g, x - w * 0.30, y0 + 24, x + w * 0.30, y0 + 24, 1.8, C.goldDeep, alpha * 0.8);
}

// ---------------------------------------------------------------------------
// 鹅群
// ---------------------------------------------------------------------------
export function drawGeese(g, xs, y, alpha = 1, flip = false) {
  for (let i = 0; i < xs.length; i++) {
    drawGoose(g, {x: xs[i], y, h: 54 - i * 2, alpha, flip});
  }
  // 领头鹅脚下的一点草
  for (let i = 0; i < 5; i++) {
    const x = xs[0] - 14 + i * 7;
    line(g, x, y, x - 3, y - 8 - i, 0.9, C.greenDeep, alpha * 0.6);
  }
}
