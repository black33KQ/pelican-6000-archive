// S02 · 主角：正面律的鹈鹕 + 法老仪仗车
//
// 不是把中性木偶换个色。每一块都按 pose 的关节重画，并且把埃及画师的规矩
// 硬套在一只鸟和一辆车上：
//   * 侧头正眼：头是侧面剪影，眼是正面大杏仁眼 + 眼线拉到太阳穴；
//   * 正肩侧翼：翼的肩部画成一块“正面看的肩甲”，腕部却仍是侧面的初级飞羽；
//   * 涅墨斯头巾 + 圣蛇 + 乌塞赫宽项圈 + 凉鞋蹼足；
//   * 车轮 = 日轮莲座（16 花瓣辐条随 wheelAngle 转）；车把 = 弯钩与连枷；
//   * 鞍 = 小宝座；链盘 = 十二道射线的日轮；踏板 = 凉鞋托。
//
// 全片只有一条“画出来的”基线：轮下两道赭红短划（埃及壁画不画投影）。

import {C, BEATS} from './palette.js';
import {
  TAU, mix, fillPoly, strokePoly, inkPoly, line, disc, ell, ellLine,
  ring, arcPts, quadPts, chaikin, clamp01, lerp, tapered, along,
} from './geom.js';

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
const LW_MAIN = 2.7;
const LW_MID = 1.9;
const LW_FINE = 1.1;

function rib(g, a, b, w0, w1, color, ink = C.ink, alpha = 1, lw = LW_MAIN) {
  tapered(g, a, b, w0, w1, color, alpha);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.cos(ang + Math.PI / 2);
  const ny = Math.sin(ang + Math.PI / 2);
  const pts = [
    {x: a.x - nx * w0 / 2, y: a.y - ny * w0 / 2},
    {x: b.x - nx * w1 / 2, y: b.y - ny * w1 / 2},
    {x: b.x + nx * w1 / 2, y: b.y + ny * w1 / 2},
    {x: a.x + nx * w0 / 2, y: a.y + ny * w0 / 2},
  ];
  strokePoly(g, pts, lw, ink, alpha * 0.9, true);
  return pts;
}

/** 鸟羽：base → 弧到 tip 的一片。 */
function featherShape(item) {
  const base = item.base;
  const tip = item.tip;
  const w = item.width ?? 4;
  const mid = item.ctrl ? quadPts(base, item.ctrl, tip, 4)[2] : {x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2};  const ang = Math.atan2(tip.y - base.y, tip.x - base.x);
  const nx = Math.cos(ang + Math.PI / 2);
  const ny = Math.sin(ang + Math.PI / 2);
  return [
    {x: base.x - nx * w * 0.5, y: base.y - ny * w * 0.5},
    {x: mid.x - nx * w * 0.62, y: mid.y - ny * w * 0.62},
    {x: tip.x, y: tip.y},
    {x: mid.x + nx * w * 0.56, y: mid.y + ny * w * 0.56},
    {x: base.x + nx * w * 0.45, y: base.y + ny * w * 0.45},
  ];
}

function drawFeather(g, item, color, tipColor, alpha = 1, lw = LW_MID) {
  if (!item || !item.base || !item.tip) return;
  const pts = featherShape(item);
  inkPoly(g, pts, color, C.ink, lw, alpha);
  if (tipColor) {
    const tip = item.tip;
    const base = item.base;
    const mid = item.ctrl ? quadPts(base, item.ctrl, tip, 4)[2] : {x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2};
    const ang = Math.atan2(tip.y - mid.y, tip.x - mid.x);
    const nx = Math.cos(ang + Math.PI / 2);
    const ny = Math.sin(ang + Math.PI / 2);
    const w = (item.width ?? 4) * 0.62;
    const cut = {x: lerp(mid.x, tip.x, 0.55), y: lerp(mid.y, tip.y, 0.55)};
    fillPoly(g, [
      {x: cut.x - nx * w * 0.5, y: cut.y - ny * w * 0.5},
      {x: tip.x, y: tip.y},
      {x: cut.x + nx * w * 0.5, y: cut.y + ny * w * 0.5},
    ], tipColor, alpha * 0.95);
  }
}

/** 沿 neckDetail.path 与 widths 生成一条带状（用于颈）。 */
function ribbon(path, widths) {
  const n = path.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const p = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(n - 1, i + 1)];
    const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
    const nx = Math.cos(ang + Math.PI / 2);
    const ny = Math.sin(ang + Math.PI / 2);
    const w = (widths[i] ?? 6) / 2;
    left.push({x: p.x + nx * w, y: p.y + ny * w});
    right.push({x: p.x - nx * w, y: p.y - ny * w});
  }
  return left.concat(right.reverse());
}

/** 取闭合轮廓上“最靠下”的一段，向内偏移成一条窄带（平涂第二色用）。 */
function bellyBand(pts, thr, inset) {
  const n = pts.length;
  if (n < 8) return [];
  const flags = pts.map((p) => p.y > thr);
  let best = null;
  let start = -1;
  for (let i = 0; i < 2 * n; i++) {
    const f = flags[i % n];
    if (f && start < 0) start = i;
    if ((!f || i === 2 * n - 1) && start >= 0) {
      const len = Math.min(n, i - start + (f ? 1 : 0));
      if (!best || len > best.len) best = {start: start % n, len};
      start = -1;
    }
  }
  if (!best || best.len < 4) return [];
  const run = [];
  for (let k = 0; k < best.len; k++) run.push(pts[(best.start + k) % n]);
  const inner = run.map((p) => ({x: p.x, y: p.y - inset}));
  return run.concat(inner.reverse());
}

// ---------------------------------------------------------------------------
// 车轮：日轮莲座
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, alpha = 1, far = false) {
  const {x, y, r, angle} = wheel;
  const rimR = r - 8.2;
  const hubR = 9.2;

  // 轮胎：赭红粗环 + 内外两道墨线
  g.save();
  g.globalAlpha = alpha;
  g.beginPath();
  g.arc(x, y, r - 3.7, 0, TAU);
  g.strokeStyle = far ? C.redDeep : C.red;
  g.lineWidth = 7.4;
  g.stroke();
  g.beginPath();
  g.arc(x, y, r - 0.5, 0, TAU);
  g.strokeStyle = C.ink;
  g.lineWidth = 1.2;
  g.stroke();
  g.beginPath();
  g.arc(x, y, r - 7.2, 0, TAU);
  g.strokeStyle = C.ink;
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();

  // 串珠边（16 颗，白/蓝交替 —— 转起来才看得出转）
  for (let i = 0; i < 16; i++) {
    const a = angle + (i / 16) * TAU;
    const px = x + Math.cos(a) * (r - 4.2);
    const py = y + Math.sin(a) * (r - 4.2);
    disc(g, px, py, 1.7, i % 2 ? C.blueLight : C.white, alpha * 0.9);
  }

  // 轮辋：两道金线
  ring(g, x, y, rimR - 1.4, rimR + 1.4, C.gold, alpha * 0.95);
  ring(g, x, y, rimR - 2.6, rimR + 2.6, C.ink, alpha * 0.35);

  // 16 根花瓣辐条（蓝 / 赭交替）
  for (let i = 0; i < 16; i++) {
    const a = angle + (i / 16) * TAU;
    const inner = {x: x + Math.cos(a) * (hubR + 1), y: y + Math.sin(a) * (hubR + 1)};
    const outer = {x: x + Math.cos(a) * (rimR - 1.5), y: y + Math.sin(a) * (rimR - 1.5)};
    const side = Math.cos(a) > 0 ? 1 : -1;
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const pts = [
      {x: inner.x - nx * 1.1, y: inner.y - ny * 1.1},
      {x: outer.x - nx * 2.6, y: outer.y - ny * 2.6},
      {x: outer.x + nx * 2.6, y: outer.y + ny * 2.6},
      {x: inner.x + nx * 1.1, y: inner.y + ny * 1.1},
    ];
    inkPoly(g, pts, i % 2 ? C.red : (far ? C.blueDeep : C.blue), C.ink, LW_FINE, alpha * (far ? 0.8 : 0.95));
  }

  // 毂：金日轮 + 红心 + 八瓣莲纹
  ring(g, x, y, hubR - 2.4, hubR + 0.4, C.gold, alpha * 0.95);
  disc(g, x, y, hubR + 0.4, C.gold, alpha * 0.7);
  disc(g, x, y, hubR - 2.6, C.red, alpha * 0.9);
  disc(g, x, y, 2.6, C.ink, alpha * 0.85);
  disc(g, x - 0.9, y - 0.9, 0.9, C.goldLight, alpha * 0.8);
  for (let i = 0; i < 8; i++) {
    const a = angle * 0.5 + (i / 8) * TAU;
    line(g, x + Math.cos(a) * 2.8, y + Math.sin(a) * 2.8, x + Math.cos(a) * 6.4, y + Math.sin(a) * 6.4, 0.9, C.goldLight, alpha * 0.7);
  }
}

// ---------------------------------------------------------------------------
// 车架 / 传动 / 车把 / 鞍
// ---------------------------------------------------------------------------
function drawFrame(g, bike, alpha = 1) {
  const tubeColor = {
    chainStay: C.mudDeep, seatStay: C.mudDeep, seatTube: C.mud,
    downTube: C.mud, topTube: C.mud, headTube: C.goldDeep,
    fork: C.mudDeep, stem: C.gold, seatPost: C.mud,
  };
  // 远侧的车架先压暗一点（埃及画法不分远近，但结构要读得出）
  for (const t of bike.tubes) {
    const col = tubeColor[t.kind] ?? C.mud;
    // pose 里的管径是给“厚涂”留的，壁画上车架要收细，否则会读成木梁
    const w = Math.min(t.w, 4.4);
    rib(g, t.a, t.b, w + 0.8, w + 0.1, col, C.ink, alpha * 0.95, LW_FINE * 1.05);
    // 木纹/嵌线
    if (t.kind === 'downTube' || t.kind === 'topTube' || t.kind === 'seatTube') {
      const mid = {x: (t.a.x + t.b.x) / 2, y: (t.a.y + t.b.y) / 2};
      const ang = Math.atan2(t.b.y - t.a.y, t.b.x - t.a.x);
      const nx = Math.cos(ang + Math.PI / 2);
      const ny = Math.sin(ang + Math.PI / 2);
      const w2 = w * 0.26;
      line(g, mid.x - nx * w2, mid.y - ny * w2, mid.x + nx * w2, mid.y + ny * w2, 1.1, C.blue, alpha * 0.75);
    }
  }
  // 接头上的金“斗”
  const joints = [bike.rearHub, bike.bottomBracket, bike.seatCluster, bike.headTube, bike.headTubeTop, bike.stemClamp];
  for (const p of joints) {
    fillPoly(g, [
      {x: p.x, y: p.y - 4.2}, {x: p.x + 4.2, y: p.y}, {x: p.x, y: p.y + 4.2}, {x: p.x - 4.2, y: p.y},
    ], C.gold, alpha * 0.9);
    strokePoly(g, [
      {x: p.x, y: p.y - 4.2}, {x: p.x + 4.2, y: p.y}, {x: p.x, y: p.y + 4.2}, {x: p.x - 4.2, y: p.y},
    ], LW_FINE, C.ink, alpha * 0.6, true);
  }
}

function drawDrive(g, bike, alpha = 1) {
  // 链条：金珠 + 细墨线
  const pts = bike.chain.points;
  if (pts && pts.length > 1) {
    strokePoly(g, pts, 1.0, C.ink, alpha * 0.55, false);
    const dots = along(pts, Math.max(10, Math.floor(pts.length / 2)));
    for (const p of dots) disc(g, p.x, p.y, 1.5, C.gold, alpha * 0.9);
  }
  // 链盘：十二道射线的日轮
  const cr = bike.chainring;
  disc(g, cr.x, cr.y, cr.r - 2.2, C.gold, alpha * 0.35);
  ring(g, cr.x, cr.y, cr.r - 2.6, cr.r + 1.2, C.goldDeep, alpha * 0.9);
  for (let i = 0; i < 12; i++) {
    const a = cr.angle + (i / 12) * TAU;
    line(g, cr.x + Math.cos(a) * 4, cr.y + Math.sin(a) * 4, cr.x + Math.cos(a) * (cr.r + 1), cr.y + Math.sin(a) * (cr.r + 1), 1.1, C.goldDeep, alpha * 0.85);
  }
  disc(g, cr.x, cr.y, 3.4, C.red, alpha * 0.9);
  // 飞轮
  disc(g, bike.cog.x, bike.cog.y, bike.cog.r, C.goldDeep, alpha * 0.8);
  disc(g, bike.cog.x, bike.cog.y, 2.0, C.ink, alpha * 0.6);
}

function drawCranks(g, bike, alpha = 1) {
  // 远侧曲柄（压暗）
  rib(g, bike.crankArmFar.a, bike.crankArmFar.b, 4.6, 3.6, C.goldDeep, C.ink, alpha * 0.8, LW_MID);
  // 近侧曲柄
  rib(g, bike.crankArmNear.a, bike.crankArmNear.b, 5.0, 3.8, C.gold, C.ink, alpha * 0.98, LW_MID);
}

function drawPedal(g, platform, color, alpha = 1) {
  const a = platform.topA;
  const b = platform.topB;
  const th = platform.thickness;
  const pts = [
    {x: a.x - 1, y: a.y - 1},
    {x: b.x + 1, y: b.y - 1},
    {x: b.x + 1, y: b.y + th},
    {x: a.x - 1, y: a.y + th},
  ];
  inkPoly(g, pts, color, C.ink, LW_FINE, alpha * 0.95);
  // 凉鞋托的两条缚带
  line(g, a.x + (b.x - a.x) * 0.25, a.y - 3, b.x - (b.x - a.x) * 0.15, a.y - 3, 1.4, C.gold, alpha * 0.9);
  line(g, a.x + (b.x - a.x) * 0.35, a.y - 6, b.x - (b.x - a.x) * 0.25, a.y - 7, 1.0, C.gold, alpha * 0.7);
}

function drawSaddle(g, bike, alpha = 1) {
  // 鞍：顺着 seatPath 的一条红皮座垫（薄、贴臀，不做大板子）
  const sp = bike.seatPath ?? [
    {x: bike.saddleRear.x, y: bike.saddleRear.y},
    {x: bike.saddleNose.x, y: bike.saddleNose.y},
  ];
  const a = sp[0];
  const b = sp[sp.length - 1];
  const pad = [
    {x: a.x - 4, y: a.y - 7},
    {x: lerp(a.x, b.x, 0.5), y: lerp(a.y, b.y, 0.5) - 9},
    {x: b.x + 5, y: b.y - 6},
    {x: b.x + 7, y: b.y + 1},
    {x: b.x - 2, y: b.y + 5},
    {x: a.x - 5, y: a.y + 3},
  ];
  inkPoly(g, pad, C.red, C.ink, LW_MID, alpha * 0.95);
  // 金缘 + 两道白线（鞍褥的缝）
  strokePoly(g, [pad[0], pad[1], pad[2]], 1.4, C.gold, alpha * 0.9, false);
  for (let i = 0; i < 2; i++) {
    const t = 0.28 + i * 0.36;
    const px = lerp(a.x, b.x, t);
    const py = lerp(a.y, b.y, t);
    line(g, px, py - 7, px + 1.5, py, 1.3, C.white, alpha * 0.75);
  }
  // 座弓：两道金弧（挂在 seatPath 下）
  strokePoly(g, [pad[0], {x: a.x + 2, y: a.y + 6}, {x: b.x + 2, y: b.y + 6}, pad[3]], 2.0, C.goldDeep, alpha * 0.85, false);
  // 后端的“申”环（shen）
  ring(g, a.x - 10, a.y + 1, 3.4, 5.2, C.gold, alpha * 0.9);
  disc(g, a.x - 10, a.y + 1, 1.4, C.red, alpha * 0.8);
}

function drawBar(g, bike, alpha = 1) {
  const pts = bike.barPath;
  if (!pts || pts.length < 2) return;
  // 弯钩（heka）：金杖 + 墨边
  strokePoly(g, pts, 7.6, C.ink, alpha * 0.75, false);
  strokePoly(g, pts, 5.4, C.gold, alpha * 0.98, false);
  strokePoly(g, pts, 2.0, C.goldLight, alpha * 0.5, false);
  // 把端的莲花顶
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  for (let i = -1; i <= 1; i++) {
    const a = ang + i * 0.5;
    ell(g, end.x + Math.cos(a) * 4.4, end.y + Math.sin(a) * 4.4, 2.4, 6.0, a, i === 0 ? C.blue : C.blueLight, alpha * 0.85);
  }
  disc(g, end.x, end.y, 3.0, C.goldDeep, alpha * 0.9);

  // 连枷（nekhakha）：从把的顶点垂下三串珠
  const apex = bike.barApex;
  for (let k = 0; k < 3; k++) {
    const bx = apex.x + 1.5 + k * 3.4;
    const len = 17 - k * 2.2;
    const sway = Math.sin(k * 1.7) * 1.4;
    const ptsS = chaikin([
      {x: bx, y: apex.y + 1},
      {x: bx + sway * 0.4, y: apex.y + len * 0.45},
      {x: bx + sway, y: apex.y + len},
    ], 2);
    strokePoly(g, ptsS, 1.1, C.ink, alpha * 0.6, false);
    for (const p of along(ptsS, 5)) disc(g, p.x, p.y, 1.5, C.gold, alpha * 0.9);
    // 末端的小泪滴
    const tip = ptsS[ptsS.length - 1];
    fillPoly(g, [
      {x: tip.x, y: tip.y - 3.4},
      {x: tip.x + 2.2, y: tip.y + 1.6},
      {x: tip.x, y: tip.y + 3.2},
      {x: tip.x - 2.2, y: tip.y + 1.6},
    ], C.redDeep, alpha * 0.85);
  }
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function drawNeck(g, pel, alpha = 1) {
  const nd = pel.neckDetail;
  const poly = ribbon(nd.path, nd.widths);
  inkPoly(g, poly, C.white, C.ink, LW_MAIN, alpha * 0.98);
  // 颈上三道饰环（金/蓝/金）
  const n = nd.path.length;
  const marks = [0.26, 0.46, 0.66];
  for (let i = 0; i < marks.length; i++) {
    const idx = Math.max(1, Math.min(n - 2, Math.round(marks[i] * (n - 1))));
    const p = nd.path[idx];
    const prev = nd.path[idx - 1];
    const next = nd.path[idx + 1];
    const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
    const nx = Math.cos(ang + Math.PI / 2);
    const ny = Math.sin(ang + Math.PI / 2);
    const w = (nd.widths[idx] ?? 10) * 1.02;
    line(g, p.x - nx * w * 0.5, p.y - ny * w * 0.5, p.x + nx * w * 0.5, p.y + ny * w * 0.5, 3.2, i % 2 ? C.blue : C.gold, alpha * 0.9);
  }
  // 颈基的羽片
  for (const c of nd.coverts) drawFeather(g, c, C.blueLight, null, alpha * 0.9, LW_FINE);
  // 颈前缘的细羽（只画一侧，另一侧留给阴影）
  for (let i = 2; i < n - 2; i += 3) {
    const p = nd.path[i];
    line(g, p.x - 2, p.y, p.x + 3.5, p.y + 1.5, 0.8, C.blueLight, alpha * 0.5);
  }
}

function drawBody(g, pel, alpha = 1) {
  // 主体
  inkPoly(g, pel.body.smooth, C.white, C.ink, LW_MAIN, alpha * 0.99);
  // 背线（最重的一笔）
  strokePoly(g, pel.body.backLine, 4.2, C.ink, alpha * 0.5, false);
  strokePoly(g, pel.body.backLine, 2.0, C.blueDeep, alpha * 0.35, false);

  // 腹下的第二色（平涂，一条沿着底缘的窄带）
  const band = bellyBand(pel.body.smooth, -204, 9);
  if (band.length > 3) {
    fillPoly(g, band, C.linenShade, alpha * 0.45);
    strokePoly(g, band.slice(0, Math.floor(band.length / 2)), 0.9, C.blueLight, alpha * 0.4, false);
  }

  // 胸前的羽毛排（只取一部分，避免噪）—— featherRows 是“排”的数组，每排有 items
  const rows = pel.body.featherRows ?? [];
  for (const row of rows) {
    const items = row.items ?? [];
    for (let i = 0; i < items.length; i += 2) {
      fillPoly(g, featherShape(items[i]), C.linenShade, alpha * 0.5);
    }
  }
  // 肩羽（只平涂，不描边，免得读成“洞”）
  for (const s of pel.body.scapulars ?? []) fillPoly(g, featherShape(s), C.bluePale, alpha * 0.42);

  // 乌塞赫宽项圈不在这里画：它要在近翼之后压上去（见 drawCollar）

  // 尾羽（白底蓝尖，别用红——红色尾羽会读成一面小旗）
  for (let i = 0; i < (pel.tail.feathers ?? []).length; i++) {
    const f = pel.tail.feathers[i];
    drawFeather(g, f, C.white, C.blueDeep, alpha * 0.95, LW_MID);
    // 两道蓝横斑
    const base = f.base;
    const tip = f.tip;
    for (const t of [0.5, 0.76]) {
      const px = lerp(base.x, tip.x, t);
      const py = lerp(base.y, tip.y, t);
      const a2 = Math.atan2(tip.y - base.y, tip.x - base.x);
      const nx = Math.cos(a2 + Math.PI / 2);
      const ny = Math.sin(a2 + Math.PI / 2);
      const w = (f.width ?? 6) * 0.45;
      line(g, px - nx * w, py - ny * w, px + nx * w, py + ny * w, 1.4, C.blueDeep, alpha * 0.6);
    }
  }
}

/** 乌塞赫宽项圈：四道同心珠带，开在颈下（正面是一道“笑”形）；压在近翼之上。 */
function drawCollar(g, pel, alpha = 1) {
  const base = pel.neckDetail.from;
  const cxp = base.x + 1.5;
  const cyp = base.y + 9;
  const bands = [
    {r: 10.5, w: 5.2, c: C.blue},
    {r: 16.0, w: 4.6, c: C.gold},
    {r: 21.0, w: 4.2, c: C.red},
    {r: 25.6, w: 3.8, c: C.green},
  ];
  for (const b of bands) {
    const pts = arcPts(cxp, cyp, b.r, Math.PI * 0.14, Math.PI * 0.86, 16);
    strokePoly(g, pts, b.w + 1.4, C.ink, alpha * 0.45, false);
    strokePoly(g, pts, b.w, b.c, alpha * 0.96, false);
  }
  // 珠点
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * 0.17 + (k / 9) * Math.PI * 0.66;
    disc(g, cxp + Math.cos(a) * 16, cyp + Math.sin(a) * 16, 1.5, C.white, alpha * 0.75);
  }
  // 底部的一道坠饰（三颗小金珠）
  for (const dx of [-9, 0, 9]) {
    const yy = cyp + 25.6 * Math.sin(Math.PI * 0.5) + 1.5;
    disc(g, cxp + dx, yy, 1.9, C.goldDeep, alpha * 0.9);
    disc(g, cxp + dx, yy, 0.8, C.goldLight, alpha * 0.8);
  }
}

function drawLeg(g, leg, alpha = 1, far = false) {
  // 鹈鹕的腿是橙的（不是人的棕），否则会读成一根木梁
  const col = far ? mix(C.beak, C.mudDeep, 0.34) : C.beak;
  // 大腿（上端一圈羽袖）
  rib(g, leg.hip, leg.knee, 11.5, 8.0, col, C.ink, alpha * 0.98, LW_MID);
  // 小腿
  rib(g, leg.knee, leg.ankle, 8.0, 6.0, col, C.ink, alpha * 0.98, LW_MID);
  // 脚踝的金环
  const a2 = Math.atan2(leg.ankle.y - leg.knee.y, leg.ankle.x - leg.knee.x);
  const nx = Math.cos(a2 + Math.PI / 2);
  const ny = Math.sin(a2 + Math.PI / 2);
  line(g, leg.ankle.x - nx * 4.2, leg.ankle.y - ny * 4.2, leg.ankle.x + nx * 4.2, leg.ankle.y + ny * 4.2, 2.2, C.gold, alpha * 0.9);

  // 蹼足：按 pose 的 foot.outline
  const foot = leg.foot;
  if (foot && foot.outline) {
    inkPoly(g, foot.outline, col, C.ink, LW_MID, alpha * 0.98);
    // 三条趾缝
    line(g, foot.heel.x, foot.heel.y, foot.clawA.x - 2, foot.clawA.y, 0.9, C.ink, alpha * 0.55);
    line(g, foot.ankleBase.x, foot.ankleBase.y + 1, foot.clawC.x - 1, foot.clawC.y, 0.9, C.ink, alpha * 0.45);
    // 爪
    for (const c of [foot.clawA, foot.clawB, foot.clawC]) {
      fillPoly(g, [
        {x: c.x - 2.2, y: c.y - 1.6},
        {x: c.x + 2.6, y: c.y + 0.2},
        {x: c.x - 2.4, y: c.y + 1.8},
      ], C.ink, alpha * 0.9);
    }
    // 凉鞋的缚带（金）
    line(g, foot.heel.x + 1, foot.heel.y - 1, foot.ball.x, foot.ball.y - 3, 2.0, C.gold, alpha * 0.9);
    line(g, foot.heel.x + 3, foot.heel.y - 4, foot.toeB.x - 1, foot.toeB.y - 3, 1.4, C.gold, alpha * 0.8);
    // 趾前的金沙
    for (let i = 0; i < 3; i++) disc(g, foot.heel.x + 4 + i * 5, foot.heel.y + 2, 1.1, C.goldDeep, alpha * 0.5);
  }

  // 大腿根的羽袖
  const ang = Math.atan2(leg.hip.y - leg.knee.y, leg.hip.x - leg.knee.x);
  for (let i = -2; i <= 2; i++) {
    const a = ang + (i / 5) * 1.2;
    const px = leg.hip.x + Math.cos(a) * 12;
    const py = leg.hip.y + Math.sin(a) * 12;
    fillPoly(g, [
      {x: leg.hip.x, y: leg.hip.y},
      {x: px + Math.cos(a) * 8, y: py + Math.sin(a) * 8},
      {x: px + Math.cos(a + 0.3) * 8, y: py + Math.sin(a + 0.3) * 8},
    ], i % 2 ? C.blue : C.white, alpha * 0.85);
  }
}

function drawWing(g, wing, alpha = 1, far = false) {
  const baseColor = far ? C.blueDeep : C.blue;
  // 翼的轮廓
  inkPoly(g, wing.outline, baseColor, C.ink, far ? LW_MID : LW_MAIN, alpha * (far ? 0.9 : 0.99));

  // 三道平行羽列：在 leading(前缘) 与 trailing(后缘) 之间插值
  const lead = wing.leading ?? [];
  const trail = wing.trailing ?? [];
  const rows = Math.min(lead.length, trail.length);
  for (let row = 0; row < 3; row++) {
    const t = 0.24 + row * 0.19;
    const pts = [];
    for (let i = 0; i < rows; i++) {
      pts.push({
        x: lerp(lead[i].x, trail[i].x, t),
        y: lerp(lead[i].y, trail[i].y, t),
      });
    }
    if (pts.length < 2) continue;
    strokePoly(g, pts, 3.2, C.ink, alpha * 0.3, false);
    strokePoly(g, pts, 1.9, row % 2 ? C.white : C.linen, alpha * 0.85, false);
    // 羽列的“羽尖”小三角
    for (let i = 2; i < pts.length - 2; i += 2) {
      const p = pts[i];
      const q = pts[i + 1];
      const ang2 = Math.atan2(q.y - p.y, q.x - p.x);
      const l = 2.8;
      fillPoly(g, [
        {x: p.x, y: p.y},
        {x: p.x + Math.cos(ang2 + 0.55) * l, y: p.y + Math.sin(ang2 + 0.55) * l},
        {x: p.x + Math.cos(ang2 - 0.15) * l * 0.75, y: p.y + Math.sin(ang2 - 0.15) * l * 0.75},
      ], far ? C.blueDeep : C.white, alpha * 0.42);
    }
  }

  // 覆羽：小片，尖端金色
  for (let i = 0; i < (wing.coverts ?? []).length; i++) {
    const c = wing.coverts[i];
    drawFeather(g, c, i % 2 ? C.blueLight : C.white, C.gold, alpha * (far ? 0.6 : 0.85), LW_FINE);
  }

  // 初级飞羽：黑尖
  for (const p of wing.primaries ?? []) drawFeather(g, p, C.white, C.ink, alpha * (far ? 0.75 : 0.95), LW_MID);

  // 腕上的两片“手指羽”
  for (const p of wing.gripFeathers ?? []) drawFeather(g, p, C.white, C.gold, alpha * 0.9, LW_FINE);

  if (!far) {
    // 正面的肩甲：把“正肩”硬套在鸟翼上
    const s = wing.shoulder;
    const e = wing.elbow;
    const ang = Math.atan2(e.y - s.y, e.x - s.x);
    const cxp = s.x - Math.cos(ang) * 4;
    const cyp = s.y - Math.sin(ang) * 4;
    const plate = [
      {x: cxp - 20, y: cyp - 12},
      {x: cxp + 16, y: cyp - 16},
      {x: cxp + 24, y: cyp + 2},
      {x: cxp + 3, y: cyp + 15},
      {x: cxp - 18, y: cyp + 8},
    ];
    inkPoly(g, plate, C.blue, C.ink, LW_MAIN, alpha * 0.96);
    // 金色的边 + 四道白羽纹
    strokePoly(g, plate, 1.6, C.gold, alpha * 0.8, true);
    for (let i = 0; i < 4; i++) {
      const py = cyp - 8 + i * 6;
      line(g, cxp - 15, py, cxp + 15, py - 1.5, 0.9, C.white, alpha * 0.55);
    }
    // 肩甲上的莲花扣
    disc(g, cxp + 1, cyp + 1, 4.0, C.gold, alpha * 0.85);
    disc(g, cxp + 1, cyp + 1, 1.8, C.red, alpha * 0.9);
  }
}

function drawHead(g, pel, localT, alpha = 1) {
  const hd = pel.headDetail;
  const head = pel.head;
  const ang = head.angle;

  // 头（侧面剪影）
  inkPoly(g, hd.smooth, C.white, C.ink, LW_MAIN, alpha * 0.99);

  // 涅墨斯头巾：只包后脑与头顶，前缘停在眉梢，脸与喙保持石灰白
  const backX = head.x - Math.cos(ang) * (head.r + 8);
  const backY = head.y - Math.sin(ang) * (head.r + 8);
  const nem = [
    {x: backX - 7, y: backY - 21},
    {x: head.x - 7, y: head.y - head.r - 10},
    {x: head.x + head.r * 0.16, y: head.y - head.r - 9},
    {x: head.x + head.r * 0.28, y: head.y - 3},
    {x: head.x + head.r * 0.08, y: head.y + head.r + 3},
    {x: backX - 3, y: backY + 17},
  ];
  inkPoly(g, nem, C.blue, C.ink, LW_MAIN, alpha * 0.96);
  // 蓝金条纹（沿后脑的弧）
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x0 = lerp(backX - 5, head.x + head.r * 0.22, t);
    const y0 = head.y - head.r - 9 + t * 2.5;
    line(g, x0, y0, x0 - 11, head.y + head.r * 0.5, 1.5, C.gold, alpha * 0.82);
  }
  // 头巾的额带（前缘一道金）
  line(g, head.x + head.r * 0.20, head.y - head.r - 8, head.x + head.r * 0.30, head.y - 2, 2.4, C.gold, alpha * 0.9);

  // 两侧垂片（前片落在胸前，后片藏在颈后）
  for (let k = 0; k < 2; k++) {
    const fore = k === 0;
    const sx = head.x + (fore ? head.r * 0.14 : -head.r * 0.92);
    const sy = head.y + head.r * 0.34;
    const pts = [
      {x: sx - 5, y: sy},
      {x: sx + 9, y: sy + 3},
      {x: sx + (fore ? 9 : -5), y: sy + 44},
      {x: sx - 6 + (fore ? 3 : -3), y: sy + 46},
    ];
    inkPoly(g, pts, fore ? C.blue : C.blueDeep, C.ink, LW_MID, alpha * (fore ? 0.96 : 0.8));
    for (let i = 0; i < 4; i++) {
      line(g, sx + 1 + i * 2.6, sy + 6, sx + 1 + i * 2.6 + (fore ? 3 : -3), sy + 38, 1.2, C.gold, alpha * 0.8);
    }
  }

  // 圣蛇：额前一条竖起的金蛇
  const ux = head.x + head.r * 0.46;
  const uy = head.y - head.r * 0.86;
  const ura = chaikin([
    {x: ux, y: uy + 4},
    {x: ux + 5, y: uy - 6},
    {x: ux + 1.5, y: uy - 14},
  ], 2);
  strokePoly(g, ura, 2.6, C.ink, alpha * 0.55, false);
  strokePoly(g, ura, 1.7, C.gold, alpha * 0.95, false);
  ell(g, ux + 1.2, uy - 13, 3.0, 2.4, 0, C.goldDeep, alpha * 0.95);
  disc(g, ux + 0.6, uy - 13.6, 0.8, C.red, alpha * 0.9);

  // ---- 正面律的眼：大杏仁 + 眼线拉到太阳穴 ----
  const eye = hd.eye;
  const blink = blinkWeight(localT);
  const ew = Math.max(9, head.r * 0.62);
  const eh = Math.max(4.6, head.r * 0.30);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  ell(g, eye.x, eye.y, ew, eh, ang, C.white, alpha * 0.97);
  ellLine(g, eye.x, eye.y, ew, eh, ang, 1.5, C.ink, alpha * 0.9);
  // 眼线：向外眼角后上方拉
  const kx = eye.x + ca * ew * 0.92 - sa * eh * 0.1;
  const ky = eye.y + sa * ew * 0.92 + ca * eh * 0.1;
  line(g, kx, ky, kx - ca * 1.6 - sa * 5.5, ky - sa * 1.6 + ca * 5.5, 1.2, C.ink, alpha * 0.85);
  line(g, kx, ky, kx + ca * 6.5 - sa * 4.0, ky + sa * 6.5 + ca * 4.0, 1.0, C.ink, alpha * 0.7);
  // 眉
  const bx0 = eye.x - ca * ew * 0.5 - sa * eh * 1.6;
  const by0 = eye.y - sa * ew * 0.5 + ca * eh * 1.6;
  line(g, bx0, by0, bx0 + ca * ew * 1.9 - sa * 0.5, by0 + sa * ew * 1.9 + ca * 0.5, 1.6, C.ink, alpha * 0.75);
  if (blink > 0.55) {
    // 眨眼：眼被一片“画上去”的眼皮盖住，只剩一道黑睫
    ell(g, eye.x, eye.y, ew * 1.04, eh * 0.9, ang, C.white, alpha * 0.98);
    line(g, eye.x - ca * ew, eye.y - sa * ew, eye.x + ca * ew, eye.y + sa * ew, 1.8, C.ink, alpha * 0.95);
    line(g, eye.x, eye.y + ca * eh * 0.5, eye.x + ca * ew * 0.5, eye.y + sa * ew * 0.5 + ca * eh * 0.5, 0.9, C.ink, alpha * 0.5);
  } else {
    disc(g, eye.x + ca * ew * 0.12, eye.y + sa * ew * 0.12, Math.max(2.2, eh * 0.62), C.ink, alpha * 0.97);
    disc(g, eye.x + ca * ew * 0.06 - 1, eye.y + sa * ew * 0.06 - 1, Math.max(0.8, eh * 0.16), C.white, alpha * 0.55);
  }

  // ---- 喙 ----
  const bd = pel.beakDetail;
  const top = bd.topOutline;
  if (top && top.length > 2) {
    inkPoly(g, top, C.beak, C.ink, LW_MAIN, alpha * 0.98);
    // 喙脊（赭红）
    strokePoly(g, bd.ridge, 2.0, C.redDeep, alpha * 0.8, false);
    // 黑色的钩尖
    fillPoly(g, [
      {x: bd.tip.x - 4, y: bd.tip.y - 2},
      {x: bd.hookTip.x, y: bd.hookTip.y},
      {x: bd.tip.x - 2, y: bd.tip.y + 4},
    ], C.ink, alpha * 0.9);
    // 喙上的细刻线（画师的两道）
    line(g, top[1].x, top[1].y + 3, bd.tip.x - 10, bd.tip.y + 2, 0.8, C.redDeep, alpha * 0.5);
  }
  // 喉囊：吊在下颌下的兜（上缘是下颌线，下缘是兜底），压淡一档别抢喙的戏
  const p = bd.pouch;
  const pouchFill = mix(C.pouch, C.plaster, 0.30);
  const pouchLine = mix(C.pouchDeep, C.redDeep, 0.32);
  const pcx = p.x;
  const pcy = p.y + p.ry * 0.06;
  const px0 = pcx - p.rx * 1.04;
  const px1 = pcx + p.rx * 0.98;
  const NP = 16;
  const topY = pcy - p.ry * 0.70;
  const bagBot = (u) => topY + p.ry * (0.50 + 1.04 * Math.pow(Math.sin(u * Math.PI), 0.55));
  const bag = [];
  for (let i = 0; i <= NP; i++) {
    const u = i / NP;
    bag.push({x: px0 + (px1 - px0) * u, y: topY});
  }
  for (let i = NP; i >= 0; i--) {
    const u = i / NP;
    bag.push({x: px0 + (px1 - px0) * u, y: bagBot(u)});
  }
  inkPoly(g, bag, pouchFill, C.ink, LW_MID, alpha * 0.96);
  // 兜底的两道褶（顺着兜形，不做“笑脸”）
  for (let i = 0; i < 2; i++) {
    const k = 0.34 + i * 0.24;
    const arc = [];
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      arc.push({x: px0 + (px1 - px0) * u, y: topY + (bagBot(u) - topY) * k});
    }
    strokePoly(g, arc, 0.9, pouchLine, alpha * (0.5 - i * 0.16), false);
  }
  // 兜底探出一截鱼尾（分叉尾鳍）—— “兜里有货”的小笑话
  const ub = 0.40;
  const ftx = px0 + (px1 - px0) * ub;
  const fty = bagBot(ub);
  const tailCol = mix(C.blueDeep, C.blue, 0.35);
  inkPoly(g, [
    {x: ftx, y: fty - 2},
    {x: ftx + 4.5, y: fty + 11},
    {x: ftx + 1.0, y: fty + 12.5},
    {x: ftx + 3.5, y: fty + 24},
    {x: ftx - 4.0, y: fty + 10},
    {x: ftx - 3.0, y: fty + 3},
  ], tailCol, C.ink, 1.1, alpha * 0.88);
  // 喉囊口的一道“咽线”
  line(g, bd.center.x + 4, bd.center.y + 2, bd.center.x + 12, bd.center.y + 14, 1.0, C.redDeep, alpha * 0.5);
}

function blinkWeight(localT) {
  // 6.0 s 眨一下：0.10 s 闭、0.22 s 开
  const t = localT - BEATS.blink;
  if (t < -0.05 || t > 0.28) return 0;
  const u = (t + 0.05) / 0.33;
  if (u < 0.5) return clamp01(u * 2);
  return clamp01(1 - (u - 0.5) * 2);
}

// ---------------------------------------------------------------------------
// 主函数
// ---------------------------------------------------------------------------
export function drawEgyptianRider(g, pose, ctx) {
  const localT = ctx && Number.isFinite(ctx.localT) ? ctx.localT : 0;
  const alpha = 1;
  const bike = pose.bike;
  const pel = pose.pelican;

  // 1) 轮下的两条“基线短划”（埃及壁画不画投影）
  for (const w of [bike.rearWheel, bike.frontWheel]) {
    line(g, w.x - 30, 1.2, w.x + 30, 1.2, 2.4, C.redDeep, 0.6);
    line(g, w.x - 22, 3.4, w.x + 22, 3.4, 1.0, C.redDeep, 0.35);
  }

  // 2) 远侧腿（在车架后面）
  drawPedal(g, bike.pedalPlatformFar, C.mudDeep, alpha * 0.8);
  drawLeg(g, pel.legFar, alpha, true);

  // 3) 车轮
  drawWheel(g, bike.rearWheel, alpha, false);
  drawWheel(g, bike.frontWheel, alpha, false);

  // 4) 车架 / 传动 / 曲柄 / 鞍 / 把
  drawFrame(g, bike, alpha);
  drawDrive(g, bike, alpha);
  drawCranks(g, bike, alpha);
  drawSaddle(g, bike, alpha);
  drawBar(g, bike, alpha);

  // 5) 远翼（在身体后面）
  drawWing(g, pel.wingFar, alpha, true);

  // 6) 身体（含项圈、尾）
  drawBody(g, pel, alpha);

  // 7) 近侧踏板 + 近腿
  drawPedal(g, bike.pedalPlatformNear, C.gold, alpha);
  drawLeg(g, pel.legNear, alpha, false);

  // 8) 颈 + 头
  drawNeck(g, pel, alpha);
  drawHead(g, pel, localT, alpha);

  // 9) 近翼（在身体前面）
  drawWing(g, pel.wingNear, alpha, false);

  // 9b) 乌塞赫宽项圈：压在最前面（戴在胸前的珠宝）
  drawCollar(g, pel, alpha);

  // 10) 骑手脚下的一点“金粉”（壁画里落下的颜料屑）
  if (Number.isFinite(localT)) {
    for (let i = 0; i < 3; i++) {
      const t = (localT * 0.7 + i * 2.3) % 4;
      const x = -40 + i * 42 + Math.sin(t * 2.2) * 3;
      const y = 4 - t * 1.6;
      disc(g, x, y, 1.1, C.gold, 0.12 * (1 - t / 4));
    }
  }
}

export default {drawEgyptianRider};
