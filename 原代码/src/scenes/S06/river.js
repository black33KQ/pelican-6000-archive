// S06 · 汴河：水面、水纹、货船过虹桥、渔舟、系泊船、鸭群
//
// 水是这块的"底"：桥拱、桥台、船、苇、鸭都压在同一条水线上。
// 全部动态只由 localT 驱动（sin 相位），静态纹样用固定种子。
import {RIVER, TAU, clamp01, lerp, hump, window01} from './layout.js';
import {MIN, INK, SILK, SEED, BEATS} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, dabs, arcPts, circlePts, veil, ringRule, hashUnit,
} from './geo.js';
import {deckY} from './terrain.js';

const W = 1500;
const WATER_TOP = RIVER.far;
const WATER_BOT = RIVER.near;

// ---------------------------------------------------------------------------
// 静态水面（底板一次画完）
// ---------------------------------------------------------------------------
export function paintWaterBase(g) {
  // 底：淡花青（水比绢暗一点点，但不是"蓝水"）
  flatRect(g, 0, WATER_TOP, W, WATER_BOT - WATER_TOP, MIN.hua, 0.18);
  flatRect(g, 0, WATER_TOP, W, WATER_BOT - WATER_TOP, MIN.moHuang, 0.05);
  washFace(g, [
    {x: 0, y: WATER_TOP}, {x: W, y: WATER_TOP}, {x: W, y: WATER_BOT}, {x: 0, y: WATER_BOT},
  ], {color: MIN.hua, alpha: 0.22, seed: SEED.water + ':base', mottle: 12, tide: 0.3, granulation: 0.5, smooth: false});
  washFace(g, [
    {x: 0, y: WATER_TOP}, {x: W, y: WATER_TOP}, {x: W, y: WATER_TOP + 42}, {x: 0, y: WATER_TOP + 42},
  ], {color: MIN.luo, alpha: 0.14, seed: SEED.water + ':deep', mottle: 6, tide: 0, smooth: false});
  veil(g, 520, WATER_TOP + 9, 540, 20, 0.32, '#F7EEDA');

  // 岸线：上缘一条湿边（水与土的咬合）
  const shore = [];
  for (let x = 0; x <= W; x += 12) {
    shore.push({x, y: WATER_TOP - 1.2 + Math.sin(x * 0.013 + 0.6) * 1.4 + hashUnit(SEED.water, x, 1) * 1.6});
  }
  ruleLine(g, shore, 1.0, INK.zhong, 0.45);
  for (let x = 8; x < W; x += 42) {
    flatRect(g, x, WATER_TOP - 4.4, 20 + hashUnit(SEED.water, x, 2) * 18, 2.6, MIN.shiLv, 0.16);
  }

  // 水纹：五行等距细线，近处稀、远处密
  for (let row = 0; row < 5; row++) {
    const y = RIVER.rippleTop + row * 26 + row * row * 1.4;
    const step = 28 + row * 10;
    const list = [];
    for (let x = 6 + hashUnit(SEED.water, row, 3) * 30; x < W; x += step) {
      const len = 12 + hashUnit(SEED.water, x, row + 4) * (16 + row * 8);
      const yy = y + hashUnit(SEED.water, x, row + 9) * 2.4;
      list.push([x, yy, x + len, yy + 0.6]);
      list.push([x + len * 0.22, yy + 1.7, x + len * 0.66, yy + 2.0]);
    }
    segs(g, list, 0.52, INK.zhong, 0.28 + row * 0.012);
  }

  // 远处几道长流，压住水面
  for (let i = 0; i < 4; i++) {
    const y = WATER_TOP + 14 + i * 22;
    const x0 = 20 + hashUnit(SEED.water, i, 11) * 380;
    const x1 = x0 + 340 + hashUnit(SEED.water, i, 12) * 520;
    segs(g, [[x0, y, x1, y + 1]], 0.7, INK.zhong, 0.2);
  }

  // 桥洞下的暗（桥的影子落在水上）
  const dark = [];
  for (let x = 520; x <= 1000; x += 12) {
    dark.push({x, y: WATER_TOP + 30 + hashUnit(SEED.water, x, 3) * 4});
  }
  washFace(g, [...dark, {x: 1000, y: WATER_BOT}, {x: 520, y: WATER_BOT}],
    {color: MIN.luo, alpha: 0.12, seed: SEED.water + ':shadow', mottle: 6, tide: 0});

  // 水中的桥台回影
  for (const ax of [346, 1154]) {
    for (let i = 0; i < 3; i++) {
      const yy = 910 + i * 8;
      washFace(g, [
        {x: ax - 14 + i * 2, y: yy}, {x: ax + 14 - i * 2, y: yy},
        {x: ax + 10 - i * 2, y: yy + 5}, {x: ax - 10 + i * 2, y: yy + 5},
      ], {color: MIN.zheDeep, alpha: 0.09 - i * 0.02, seed: SEED.water + ':ref' + i, mottle: 2, tide: 0});
    }
  }

  // 近岸木桩（系船用）
  for (let i = 0; i < 4; i++) {
    const px = 150 + i * 36;
    const py = 978;
    rule(g, px, py, px + 1, py - 34, 2.2, MIN.zheDeep, 0.62);
    rule(g, px + 0.8, py, px + 0.8, py - 30, 0.6, INK.nong, 0.4);
    segs(g, [[px - 5, py - 26, px + 5, py - 27]], 0.7, INK.zhong, 0.4);
  }
}

// ---------------------------------------------------------------------------
// 每帧水光
// ---------------------------------------------------------------------------
export function drawWaterLive(g, t) {
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.075 + i * 0.16) % 1;
    const x = 20 + u * 1460;
    const y = RIVER.rippleTop + 8 + i * 18 + Math.sin(t * 0.55 + i) * 2;
    const len = 24 + hashUnit(SEED.water, i, 5) * 38;
    segs(g, [[x - len * 0.5, y, x + len * 0.5, y + 0.5]], 0.7, '#FBF5E4', 0.28);
  }
  // 桥洞下水面的一道晃动高光
  const gy = deckY(750) + 46;
  for (let i = 0; i < 3; i++) {
    const x = 600 + i * 34 + Math.sin(t * 1.3 + i) * 6;
    segs(g, [[x, gy + 190 + i * 6, x + 26, gy + 190.6 + i * 6]], 0.6, '#FBF5E4', 0.2);
  }
}

// ---------------------------------------------------------------------------
// 船
// ---------------------------------------------------------------------------
/** 一艘有舱的货船/客船。b: {cx,len,water,deck}（船体几何是静态的，cx 每帧算） */
export function drawCargoBoat(g, b, mastAngle) {
  const {cx, len, water, deck} = b;
  const s = len / 158;
  const x0 = cx - len * 0.5;
  const x1 = cx + len * 0.5;
  const hh = water - 4;
  // 船体：两头翘、底浅弧
  const hull = [
    {x: x0 - 2, y: deck + 7 * s},
    {x: x0 + 10 * s, y: deck + 1},
    {x: cx, y: deck - 2},
    {x: x1 - 10 * s, y: deck + 1},
    {x: x1 + 2, y: deck + 6 * s},
    {x: x1 - 5 * s, y: hh - 2},
    {x: cx, y: hh + 3},
    {x: x0 + 5 * s, y: hh - 2},
  ];
  flat(g, hull, MIN.zhe, 0.38);
  flat(g, hull, SILK.bright, 0.1);
  // 船身不用大面积 washFace（盒式晕染会在长船体上摊成一个椭圆）
  ruleLine(g, hull, 1.45, INK.nong, 0.82, true);
  const planks = [];
  for (let i = 1; i <= 2; i++) {
    const yy = deck + 2 + i * 4.6;
    planks.push([x0 + 5, yy, x1 - 4, yy + 0.6]);
  }
  segs(g, planks, 0.5, INK.zhong, 0.4);
  rule(g, x1 - 3, deck + 2, x1 - 6, hh - 1, 1.0, INK.nong, 0.6);
  rule(g, x0 + 3, deck + 2, x0 + 5, hh - 1, 1.0, INK.nong, 0.6);
  // 水线：船底一道深色，长船体才不是一块漂着的板
  rule(g, x0 + 7, hh - 2, x1 - 7, hh - 2, 1.6, MIN.luo, 0.3);
  // 船尾舵板
  const rud = [
    {x: x1 - 10, y: deck + 2}, {x: x1 - 3, y: deck + 4},
    {x: x1 - 4, y: hh - 2}, {x: x1 - 11, y: hh - 4},
  ];
  flat(g, rud, MIN.zheDeep, 0.4);
  ruleLine(g, rud, 0.9, INK.nong, 0.6, true);

  // 舱：拱顶席棚 + 窗 + 门
  const cabinX0 = x0 + len * 0.22;
  const cabinX1 = x1 - len * 0.2;
  const wallH = 30;
  const roofH = 16;
  const roofY = deck - wallH;
  const arcMid = (cabinX0 + cabinX1) / 2;
  // 舱壁：真正的一段木墙（不是一整个拱形色块）
  flatRect(g, cabinX0, roofY, cabinX1 - cabinX0, wallH, SILK.bright, 0.44);
  flatRect(g, cabinX0, roofY, cabinX1 - cabinX0, wallH, MIN.moHuang, 0.26);
  ruleLine(g, [
    {x: cabinX0, y: roofY}, {x: cabinX1, y: roofY},
    {x: cabinX1, y: deck}, {x: cabinX0, y: deck},
  ], 1.2, INK.nong, 0.78, true);
  // 舱顶：一弯席棚（薄薄的一片，压在墙上）
  const roof = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    roof.push({x: lerp(cabinX0 - 2, cabinX1 + 2, u), y: roofY - Math.sin(Math.PI * u) * roofH});
  }
  flat(g, roof.concat([{x: cabinX1 + 2, y: roofY + 2}, {x: cabinX0 - 2, y: roofY + 2}]), MIN.moHuang, 0.34);
  flat(g, roof.concat([{x: cabinX1 + 2, y: roofY + 2}, {x: cabinX0 - 2, y: roofY + 2}]), SILK.bright, 0.16);
  ruleLine(g, roof, 1.2, INK.nong, 0.8);
  ruleLine(g, [{x: cabinX0 - 2, y: roofY + 2}, {x: cabinX1 + 2, y: roofY + 2}], 0.8, INK.zhong, 0.55);
  // 席棚的横向编纹（不然只是一弯白弧）
  const hatch = [];
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const y0 = roofY + 2 - Math.sin(Math.PI * u) * roofH;
    hatch.push([lerp(cabinX0 + 2, cabinX1 - 2, u), y0 + 3, lerp(cabinX0 + 2, cabinX1 - 2, u), roofY + 2]);
  }
  segs(g, hatch, 0.45, INK.zhong, 0.3);
  const mat = [];
  for (let i = 0; i <= 9; i++) {
    const x = lerp(cabinX0 + 2, cabinX1 - 2, i / 9);
    mat.push([x, roofY, x, deck - 1]);
  }
  segs(g, mat, 0.5, INK.zhong, 0.32);
  for (let i = 0; i < 3; i++) {
    const wx = lerp(cabinX0 + 12, cabinX1 - 30, i / 2);
    flatRect(g, wx, roofY + 7, 12, 11, INK.zhong, 0.24);
    segs(g, [
      [wx, roofY + 12, wx + 12, roofY + 12],
      [wx + 6, roofY + 7, wx + 6, roofY + 18],
    ], 0.45, '#F3E9CC', 0.55);
    ruleLine(g, [
      {x: wx, y: roofY + 7}, {x: wx + 12, y: roofY + 7},
      {x: wx + 12, y: roofY + 18}, {x: wx, y: roofY + 18},
    ], 0.5, INK.nong, 0.5, true);
  }
  // 舱门
  flatRect(g, arcMid - 9, deck - 22, 18, 22, MIN.zheDeep, 0.2);
  ruleLine(g, [
    {x: arcMid - 9, y: deck - 22}, {x: arcMid + 9, y: deck - 22},
    {x: arcMid + 9, y: deck}, {x: arcMid - 9, y: deck},
  ], 0.6, INK.nong, 0.55, true);
  // 船舷上的货包
  for (let i = 0; i < 5; i++) {
    const bx = lerp(x0 + 14, x1 - 14, i / 4);
    if (bx > cabinX0 - 8 && bx < cabinX1 + 8) continue;
    flat(g, [
      {x: bx - 5 * s, y: deck - 7 * s}, {x: bx, y: deck - 10 * s}, {x: bx + 5 * s, y: deck - 7 * s},
      {x: bx + 4 * s, y: deck - 1}, {x: bx - 4 * s, y: deck - 1},
    ], MIN.moHuang, 0.38);
    ruleLine(g, [
      {x: bx - 5 * s, y: deck - 7 * s}, {x: bx, y: deck - 10 * s}, {x: bx + 5 * s, y: deck - 7 * s},
      {x: bx + 4 * s, y: deck - 1}, {x: bx - 4 * s, y: deck - 1},
    ], 0.5, INK.zhong, 0.4, true);
  }
  // 橹
  const oarA = {x: x0 + 7, y: deck - 2};
  const oarB = {x: x0 - 18 * s, y: water + 3};
  rule(g, oarA.x, oarA.y, oarB.x, oarB.y, 1.4, MIN.zheDeep, 0.7);
  rule(g, oarB.x - 1.4, oarB.y - 4, oarB.x + 1.4, oarB.y + 1, 2.4, MIN.zhe, 0.5);

  // 桅杆（随 mastAngle 落）
  if (mastAngle !== null) {
    const base = {x: cx - 4, y: deck - 2};
    const L = 150 * s;
    const tip = {x: base.x + Math.cos(mastAngle) * L, y: base.y - Math.sin(mastAngle) * L};
    rule(g, base.x, base.y, tip.x, tip.y, 1.9, MIN.zheDeep, 0.82);
    rule(g, base.x, base.y, tip.x, tip.y, 0.7, INK.nong, 0.5);
    ringRule(g, tip.x, tip.y, 2.4, 0.6, INK.nong, 0.6, 12);
    ruleLine(g, [tip, {x: x1 - 4, y: deck + 1}], 0.5, INK.zhong, 0.4);
    ruleLine(g, [tip, {x: x0 + 4, y: deck + 2}], 0.45, INK.zhong, 0.26);
    const nb = {x: lerp(base.x, tip.x, 0.66), y: lerp(base.y, tip.y, 0.66)};
    const na = {x: lerp(base.x, tip.x, 0.22), y: lerp(base.y, tip.y, 0.22)};
    const nrm = {x: -(tip.y - base.y) / L, y: (tip.x - base.x) / L};
    const sail = [
      {x: na.x + nrm.x * 5.0, y: na.y + nrm.y * 5.0},
      {x: nb.x + nrm.x * 6.2, y: nb.y + nrm.y * 6.2},
      {x: nb.x - nrm.x * 6.2, y: nb.y - nrm.y * 6.2},
      {x: na.x - nrm.x * 5.0, y: na.y - nrm.y * 5.0},
    ];
    flat(g, sail, MIN.bai, 0.45);
    ruleLine(g, sail, 0.7, INK.zhong, 0.5, true);
  }

  // 船首的系缆桩与一小面旗
  rule(g, x0 + 8, deck - 1, x0 + 8, deck - 26 * s, 1.1, MIN.zheDeep, 0.7);
  flat(g, [
    {x: x0 + 8, y: deck - 26 * s}, {x: x0 + 22, y: deck - 23 * s}, {x: x0 + 20, y: deck - 17 * s}, {x: x0 + 8, y: deck - 19 * s},
  ], MIN.zhu, 0.26);
  // 船尾的小旗（平衡船首那面）
  rule(g, x1 - 12, deck - 1, x1 - 12, deck - 22 * s, 0.9, MIN.zheDeep, 0.58);
  flat(g, [
    {x: x1 - 12, y: deck - 22 * s}, {x: x1 - 26, y: deck - 19 * s}, {x: x1 - 25, y: deck - 14 * s}, {x: x1 - 12, y: deck - 16 * s},
  ], MIN.zhu, 0.2);
}

function smallCrew(g, x, y, t, phase, pole, s = 1) {
  const bob = Math.sin(t * 2.1 + phase) * 0.8;
  y += bob;
  // 头 + 斗笠 + 身
  rule(g, x, y - 16 * s, x, y - 4 * s, 2.2 * s, MIN.zhe, 0.6);
  flat(g, [
    {x: x - 4 * s, y: y - 4 * s}, {x: x + 4 * s, y: y - 4 * s}, {x: x + 3 * s, y: y + 2 * s}, {x: x - 3 * s, y: y + 2 * s},
  ], MIN.hua, 0.3);
  ruleLine(g, [
    {x: x - 4 * s, y: y - 4 * s}, {x: x + 4 * s, y: y - 4 * s}, {x: x + 3 * s, y: y + 2 * s}, {x: x - 3 * s, y: y + 2 * s},
  ], 0.5, INK.nong, 0.55, true);
  ringRule(g, x, y - 19 * s, 2.7 * s, 0.6, MIN.moHuang, 0.5, 10);
  flat(g, circlePts(x, y - 21.5 * s, 2.6 * s, 10), MIN.moHuang, 0.26);
  ringRule(g, x, y - 21.5 * s, 2.6 * s, 0.5, INK.nong, 0.45, 10);
  // 篙
  if (pole) {
    const px = x - (16 + Math.sin(t * 0.9 + phase) * 6) * s;
    rule(g, x + 2 * s, y - 11 * s, px, y + 20 * s, 1.1 * s, MIN.zheDeep, 0.65);
  }
}

export function drawCrew(g, b, t) {
  const {cx, deck, len} = b;
  const s = len / 158;
  // 船头、船尾各一人撑篙，舱顶两人压桅杆（过桥的经典动作）
  smallCrew(g, cx - len * 0.34, deck - 1, t, 0.4, true, s);
  smallCrew(g, cx + len * 0.3, deck - 1, t, 1.9, false, s);
  smallCrew(g, cx + len * 0.38, deck - 1, t, 3.1, true, s);
  smallCrew(g, cx - 8, deck - 44, t, 2.4, false, s);
  smallCrew(g, cx + 18, deck - 44, t, 1.1, false, s);
}

// ---------------------------------------------------------------------------
// 渔舟（左）、系泊货船头（右）
// ---------------------------------------------------------------------------
export function drawFishingBoat(g, t) {
  const cx = 306 + Math.sin(t * 0.42) * 6;
  const y = RIVER.waterline + 10 + Math.sin(t * 0.9) * 1.6;
  const hull = [
    {x: cx - 26, y: y - 5}, {x: cx - 20, y: y - 8}, {x: cx + 18, y: y - 8}, {x: cx + 27, y: y - 4},
    {x: cx + 22, y: y + 5}, {x: cx, y: y + 8}, {x: cx - 23, y: y + 4},
  ];
  flat(g, hull, MIN.zhe, 0.26);
  ruleLine(g, hull, 1.0, INK.nong, 0.68, true);
  // 篷
  flat(g, [
    {x: cx - 12, y: y - 8}, {x: cx - 8, y: y - 18}, {x: cx + 6, y: y - 18}, {x: cx + 11, y: y - 8},
  ], MIN.moHuang, 0.3);
  ruleLine(g, [
    {x: cx - 12, y: y - 8}, {x: cx - 8, y: y - 18}, {x: cx + 6, y: y - 18}, {x: cx + 11, y: y - 8},
  ], 0.6, INK.nong, 0.55, false);
  // 人
  smallCrew(g, cx + 16, y - 8, t, 1.2, true);
  // 桨
  rule(g, cx + 6, y - 12, cx - 14, y + 8, 0.9, MIN.zheDeep, 0.55);
}

export function drawMooredBoat(g, t) {
  // 一只泊在右岸的小篷船：船长 84（不是一条漂在水上的长木板）
  const cx = 1300 + Math.sin(t * 0.5) * 2;
  const y = RIVER.waterline + 7;
  const L = 42;
  const hull = [
    {x: cx - L, y: y - 9}, {x: cx - L + 8, y: y - 15}, {x: cx - 8, y: y - 16},
    {x: cx + L - 8, y: y - 14}, {x: cx + L, y: y - 6},
    {x: cx + L - 10, y: y + 8}, {x: cx, y: y + 10}, {x: cx - L + 10, y: y + 7},
  ];
  flat(g, hull, MIN.zhe, 0.36);
  flat(g, hull, MIN.luo, 0.12);
  ruleLine(g, hull, 1.2, INK.nong, 0.75, true);
  // 篷：低矮的席棚，压深色，浅水上才看得见
  const canopy = [
    {x: cx - 18, y: y - 14}, {x: cx - 14, y: y - 27}, {x: cx + 10, y: y - 27},
    {x: cx + 14, y: y - 14},
  ];
  flat(g, canopy, MIN.moHuang, 0.4);
  flat(g, canopy, SILK.bright, 0.16);
  ruleLine(g, canopy, 1.0, INK.nong, 0.7, true);
  segs(g, [
    [cx - 8, y - 27, cx - 8, y - 14],
    [cx, y - 27, cx, y - 14],
    [cx + 7, y - 27, cx + 7, y - 14],
  ], 0.5, INK.zhong, 0.35);
  // 船头立一个系缆的木桩，缆绳拉向岸
  rule(g, cx + L - 6, y - 6, cx + L - 8, y - 24, 1.1, MIN.zheDeep, 0.65);
  rule(g, cx + L - 8, y - 24, cx + L + 18, RIVER.far + 6, 0.6, INK.zhong, 0.45);
  // 船尾一个蹲着的人
  smallCrew(g, cx - 30, y - 12, t, 1.4, true);
}

// ---------------------------------------------------------------------------
// 鸭群
// ---------------------------------------------------------------------------
export function drawDucks(g, t) {
  for (let i = 0; i < 3; i++) {
    const x = 1034 + i * 24 + Math.sin(t * 0.7 + i * 1.3) * 4;
    const y = 960 + i * 6 + Math.sin(t * 1.1 + i) * 1.2;
    const s = 1 - i * 0.12;
    flat(g, circlePts(x, y, 4.2 * s, 14), SILK.bright, 0.55);
    ringRule(g, x, y, 4.2 * s, 0.5, INK.nong, 0.5, 14);
    ringRule(g, x + 4.6 * s, y - 3.2 * s, 2.0 * s, 0.45, MIN.moHuang, 0.5, 10);
    segs(g, [[x + 5.6 * s, y - 3.4 * s, x + 8.2 * s, y - 2.6 * s]], 0.6, MIN.teng, 0.6);
    flat(g, [
      {x: x - 1.6 * s, y: y + 0.6 * s}, {x: x + 1.4 * s, y: y + 0.6 * s},
      {x: x + 1.2 * s, y: y + 2.0 * s}, {x: x - 1.4 * s, y: y + 2.0 * s},
    ], MIN.moHuang, 0.35);
  }
}

/** 货船每帧：cx 随 localT 从右岸 1400 驶到左岸 400，t=4 正在虹桥下。 */
export function boatPose(t) {
  const cx = 1400 - 125 * t;
  const bob = Math.sin(t * 0.9 + 0.6) * 1.7;
  return {cx, len: 390, water: RIVER.waterline + bob, deck: RIVER.waterline - 40 + bob};
}

/** 桅杆角度：在 0.15–0.9 s 内从 1.06 落到 0.18，落帆在船进桥洞之前完成。 */
export function mastAngle(t) {
  const u = clamp01((t - 0.15) / 0.75);
  return lerp(1.06, 0.18, u * u * (3 - 2 * u));
}

export default {
  paintWaterBase, drawWaterLive, drawCargoBoat, drawCrew, drawFishingBoat, drawMooredBoat,
  drawDucks, boatPose, mastAngle,
};
