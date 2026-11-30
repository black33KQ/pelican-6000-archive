// S06 · 虹桥（叠梁拱木桥）——真正拱在骑手脚下
//
// 与旧版最大的区别：桥面不是背景里的一条装饰弧，而是 overrides.groundYAt 本身。
// 桥面、桥栏、桥身、桥台、车辙全部调用同一支 deckY(x)，轮胎也按同一支曲线重贴合。
//
// 分层：
//   * 桥台 / 桥身 / 桥面 / 远侧桥栏 / 表木 → 静态底板（plate.js 一次画完）
//   * 桥上人群 → 每帧（cast.js，画在骑手之前）
//   * 近侧只画桥面边梁，不画高栏，避免遮挡轮胎
import {
  BRIDGE, RIVER, TAU, clamp01, lerp, window01, hump,
} from './layout.js';
import {deckY, deckHump, archTopY, archBotY} from './terrain.js';
import {MIN, INK, SILK, SEED} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, dabs, arcPts, at, hashUnit,
} from './geo.js';

const X0 = BRIDGE.x0;
const X1 = BRIDGE.x1;

/** 沿桥面采样一条线（step 单位）。 */
function deckLine(offset, step = 4) {
  const pts = [];
  for (let x = X0; x <= X1; x += step) pts.push({x, y: deckY(x) + offset});
  return pts;
}

function archLine(step = 4, bottom = false) {
  const pts = [];
  for (let x = X0; x <= X1; x += step) pts.push({x, y: bottom ? archBotY(x) : archTopY(x)});
  return pts;
}

// ---------------------------------------------------------------------------
// 桥台（石砌）
// ---------------------------------------------------------------------------
export function paintBridgeAbutments(g) {
  for (const [x0, x1] of [[X0 - 14, X0 + BRIDGE.abutW + 8], [X1 - BRIDGE.abutW - 8, X1 + 14]]) {
    const topY = deckY((x0 + x1) / 2) + 4;
    const botY = RIVER.waterline + 24;
    const block = [
      {x: x0, y: topY}, {x: x1, y: topY}, {x: x1 - 8, y: botY}, {x: x0 + 8, y: botY},
    ];
    flat(g, block, MIN.moHuang, 0.46);
    flat(g, block, '#C9BC9E', 0.26);
    washFace(g, block, {color: MIN.zheDeep, alpha: 0.14, seed: SEED.bridge + ':abut' + x0, mottle: 6, tide: 0.2, smooth: false});
    ruleLine(g, block, 1.3, INK.nong, 0.82, true);
    // 石缝：横缝 + 错缝竖缝
    const stones = [];
    for (let y = topY + 8; y < botY; y += 8) stones.push([x0 + 2, y, x1 - 2, y + 0.5]);
    for (let i = 1; i < 4; i++) {
      const x = lerp(x0 + 3, x1 - 3, i / 4);
      for (let y = topY + 2; y < botY; y += 16) stones.push([x, y, x, Math.min(botY, y + 8)]);
    }
    segs(g, stones, 0.45, INK.zhong, 0.3);
    // 桥台顶面：压住桥面与石台的接缝
    ruleLine(g, [
      {x: x0 - 2, y: topY - 4}, {x: x1 + 2, y: topY - 4}, {x: x1 + 2, y: topY - 1}, {x: x0 - 2, y: topY - 1},
    ], 1.2, INK.nong, 0.6, true);
    // 水线处的一层基石
    const foot = [
      {x: x0 + 3, y: botY - 8}, {x: x1 - 3, y: botY - 8}, {x: x1 - 4, y: botY}, {x: x0 + 4, y: botY},
    ];
    flat(g, foot, MIN.zheDeep, 0.2);
    ruleLine(g, foot, 0.9, INK.nong, 0.5, true);
  }
}

// ---------------------------------------------------------------------------
// 桥身：叠梁拱断面（桥面 → 拱背），与旧版同一套界画语言
// ---------------------------------------------------------------------------
export function paintBridgeBody(g) {
  const up = deckLine(0, 4);
  const dn = archLine(4, true).reverse();
  const body = up.concat(dn);

  // 实心木构断面：赭石打底（实色，不能让后面的纸透成"两道飘带"）+ 压深的拱下
  flat(g, body, MIN.zhe, 0.72);
  flat(g, body, MIN.zheDeep, 0.1);
  flat(g, body, SILK.bright, 0.05);
  washFace(g, body, {color: MIN.zheDeep, alpha: 0.32, seed: SEED.bridge + ':body', mottle: 6, tide: 0.26, smooth: false});

  // 桥面正下方的暗带：让桥面有厚度，不像一条纸带
  const shadowTop = deckLine(2, 5);
  const shadowBot = deckLine(24, 5);
  washFace(g, shadowTop.concat([...shadowBot].reverse()),
    {color: MIN.zheDeep, alpha: 0.24, seed: SEED.bridge + ':underside', mottle: 4, tide: 0.3, smooth: false});

  // ① 五道叠梁（沿拱腹错开的直梁层）：虹桥的"编木拱"就是靠这五道读出来的
  for (let L = 0; L < 5; L++) {
    const pts = [];
    for (let x = X0 + 2; x <= X1 - 2; x += 5) {
      const thick = archBotY(x) - deckY(x);
      pts.push({x, y: deckY(x) + thick * ((L + 1) / 6)});
    }
    ruleLine(g, pts, L === 0 ? 4.2 : 2.2, MIN.luo, L === 0 ? 0.9 : 0.68);
  }

  // ② 竖向构件（每 26 单位一根）+ 两端"斗"方块
  const struts = [];
  const blocks = [];
  for (let x = X0 + 14; x < X1 - 10; x += 26) {
    const yTop = deckY(x) + 1.6;
    const yBot = archTopY(x) - 1.4;
    struts.push([x, yTop, x, yBot]);
    blocks.push([x - 2.3, yTop - 1.2], [x - 2.3, yBot - 2.2]);
  }
  segs(g, struts, 2.3, MIN.luo, 0.72);
  for (const b of blocks) flatRect(g, b[0], b[1], 4.6, 3.4, MIN.zhe, 0.58);
  segs(g, struts.map((s) => [s[0] - 2.3, s[1], s[0] + 2.3, s[1]]), 0.6, INK.zhong, 0.3);
  segs(g, struts.map((s) => [s[0] - 2.3, s[3], s[0] + 2.3, s[3]]), 0.6, INK.zhong, 0.3);

  // ③ 每三格一道斜撑（结构，不是花纹）
  const braces = [];
  for (let i = 0; i < 40; i += 2) {
    const xa = X0 + 14 + i * 26;
    const xb = xa + 52;
    if (xb > X1 - 16) break;
    braces.push([xa, deckY(xa) + 3, xb, archTopY(xb) - 2]);
    braces.push([xa, archTopY(xa) - 2, xb, deckY(xb) + 3]);
  }
  segs(g, braces, 1.3, INK.zhong, 0.44);

  // 上下木缘
  ruleLine(g, deckLine(2, 6), 1.6, INK.nong, 0.88);
  ruleLine(g, archLine(6, false), 1.6, INK.nong, 0.86);

  // 拱背（下缘）：一条重线 + 背下一道淡赭
  ruleLine(g, archLine(4, true), 3.0, INK.nong, 0.98);
  const shade = [];
  for (let x = X0; x <= X1; x += 8) shade.push({x, y: archBotY(x) + 5 + hashUnit(SEED.bridge, x, 2) * 2});
  const shadeTop = [];
  for (let x = X0; x <= X1; x += 8) shadeTop.push({x, y: archBotY(x) + 0.5});
  washFace(g, shadeTop.concat(shade.reverse()), {color: MIN.luo, alpha: 0.16, seed: SEED.bridge + ':archshade', mottle: 5, tide: 0, smooth: false});

  // 拱圈三道肋（叠梁拱的"圈"）：紧贴拱背的内侧
  const ribs = [];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let x = X0 + 5; x <= X1 - 5; x += 4) pts.push({x, y: archBotY(x) - 3.2 - i * 3.4});
    ribs.push(pts);
  }
  for (const pts of ribs) ruleLine(g, pts, 1.1, MIN.luo, 0.55);
}

// ---------------------------------------------------------------------------
// 桥面：可行走的面 + 板缝 + 车辙
// ---------------------------------------------------------------------------
export function paintDeck(g) {
  // 桥面是"可行走的面"：地面线 deckY 是路顶，板厚往**下**长。
  // 旧版把板厚画在地面线以上，轮子压在板的下棱，整条桥就读成"骑在桥侧"。
  const near = deckLine(0, 4);
  const far = deckLine(BRIDGE.deckThick, 4);
  const surface = near.concat([...far].reverse());
  flat(g, surface, SILK.bright, 0.64);
  flat(g, surface, SILK.warm, 0.3);
  flat(g, surface, MIN.moHuang, 0.1);
  washFace(g, surface, {color: MIN.moHuang, alpha: 0.09, seed: SEED.bridge + ':deck', mottle: 8, tide: 0.2, smooth: false});

  // 板缝：横向短缝，顺桥面法线
  const planks = [];
  for (let x = X0 + 5; x < X1; x += 9) {
    planks.push([x, deckY(x) + 0.8, x + 0.8, deckY(x) + BRIDGE.deckThick - 0.8]);
  }
  segs(g, planks, 0.42, INK.zhong, 0.3);

  // 两道车辙：跟着桥面走，压得很淡（这条桥每天过多少车）
  for (const off of [4.2, 7.2]) {
    const pts = [];
    for (let x = X0 + 6; x <= X1 - 6; x += 6) pts.push({x, y: deckY(x) + off});
    ruleLine(g, pts, 0.75, INK.dan, 0.26);
  }

  ruleLine(g, near, 2.8, INK.nong, 0.96);
  ruleLine(g, far, 1.4, INK.zhong, 0.62);

  // 桥面下的边梁：6 单位木构断面 + 一道暗影
  const beamTop = deckLine(BRIDGE.deckThick + 0.4, 4);
  const beamBot = deckLine(BRIDGE.deckThick + 7.2, 4);
  flat(g, beamTop.concat([...beamBot].reverse()), MIN.zheDeep, 0.5);
  ruleLine(g, beamBot, 1.3, INK.nong, 0.72);
}

// ---------------------------------------------------------------------------
// 远侧桥栏（画在人群之前，人在栏后）
// ---------------------------------------------------------------------------
export function paintFarRail(g) {
  const top = [];
  const mid = [];
  const bot = [];
  for (let x = X0 + 6; x <= X1 - 6; x += 3) {
    top.push({x, y: deckY(x) - BRIDGE.railTop});
    mid.push({x, y: deckY(x) - BRIDGE.railTop * 0.55});
    bot.push({x, y: deckY(x) - BRIDGE.railBottom});
  }
  // 栏板暗面：一条极淡的带，压住天空，栏杆才不会像一根线
  const panel = top.concat([...bot].reverse());
  washFace(g, panel, {color: MIN.zhe, alpha: 0.1, seed: SEED.bridge + ':rail', mottle: 4, tide: 0.2, smooth: false});
  ruleLine(g, top, 2.6, INK.nong, 0.86);
  ruleLine(g, top.map((p) => ({x: p.x, y: p.y + 2.6})), 0.8, MIN.zheDeep, 0.5);
  ruleLine(g, mid, 1.5, MIN.zheDeep, 0.6);
  ruleLine(g, bot, 1.1, INK.zhong, 0.5);
  const posts = [];
  for (let x = X0 + 20; x < X1 - 8; x += BRIDGE.postStep) {
    const y = deckY(x) - BRIDGE.railBottom;
    posts.push([x, y, x, y - BRIDGE.railTop + BRIDGE.railBottom - 4]);
    flatRect(g, x - 2.2, y - BRIDGE.railTop + BRIDGE.railBottom - 8, 4.4, 4, MIN.zhe, 0.55);
  }
  segs(g, posts, 2.2, INK.nong, 0.7);
  // 每两格一道斜枨（简单十字，不要花格）
  const brace = [];
  for (let x = X0 + 20; x < X1 - 52; x += BRIDGE.postStep * 2) {
    const yTopA = deckY(x) - BRIDGE.railTop + 3;
    const yBotB = deckY(x + BRIDGE.postStep) - BRIDGE.railBottom;
    brace.push([x, yTopA, x + BRIDGE.postStep, yBotB]);
  }
  segs(g, brace, 0.8, MIN.zheDeep, 0.34);
}

// ---------------------------------------------------------------------------
// 表木（桥头高杆 + 横木 + 小旗）——虹桥的界标
// ---------------------------------------------------------------------------
export function paintBiaomu(g) {
  const poles = [
    {x: 292, h: 152, flag: true},
    {x: 344, h: 126, flag: false},
    {x: 1112, h: 126, flag: false},
    {x: 1160, h: 152, flag: true},
  ];
  for (const p of poles) {
    const base = deckY(p.x) + 1;
    const top = base - p.h;
    rule(g, p.x, base, p.x, top, 2.0, MIN.zheDeep, 0.78);
    rule(g, p.x + 0.9, base, p.x + 0.9, top, 0.6, INK.nong, 0.5);
    const crossY = top + 9;
    rule(g, p.x - 10, crossY, p.x + 10, crossY, 1.3, MIN.zheDeep, 0.82);
    flatRect(g, p.x - 3.2, top - 3.4, 6.4, 4.4, MIN.zhe, 0.62);
    ruleLine(g, [
      {x: p.x - 3.2, y: top - 3.4}, {x: p.x + 3.2, y: top - 3.4}, {x: p.x + 3.2, y: top + 1}, {x: p.x - 3.2, y: top + 1},
    ], 0.55, INK.nong, 0.6, true);
    if (p.flag) {
      flat(g, [
        {x: p.x + 1, y: top + 2}, {x: p.x + 18, y: top + 5.5}, {x: p.x + 15, y: top + 14}, {x: p.x + 1, y: top + 12},
      ], MIN.zhu, 0.3);
      ruleLine(g, [
        {x: p.x + 1, y: top + 2}, {x: p.x + 18, y: top + 5.5}, {x: p.x + 15, y: top + 14}, {x: p.x + 1, y: top + 12},
      ], 0.55, INK.nong, 0.44, true);
    }
  }
}

/** 桥下水面的桥影（静态，画在水之后、桥身之前）。 */
export function paintBridgeReflection(g) {
  for (let i = 0; i < 9; i++) {
    const x = BRIDGE.cx - 210 + i * 52;
    const w = 34 + (i % 3) * 14;
    const y = RIVER.waterline + 4 + (i % 2) * 4;
    washFace(g, [
      {x: x - w, y}, {x: x + w, y}, {x: x + w * 0.86, y: y + 5}, {x: x - w * 0.86, y: y + 5},
    ], {color: MIN.zheDeep, alpha: 0.09, seed: SEED.bridge + ':refl' + i, mottle: 3, tide: 0, smooth: false});
  }
}

/** 一次画完：桥台 → 桥身 → 桥面 → 远栏 → 表木。 */
export function paintBridgeStatic(g) {
  // 先桥身，再桥台：桥台要盖住拱脚，石台才压得住桥
  paintBridgeBody(g);
  paintBridgeAbutments(g);
  paintDeck(g);
  paintFarRail(g);
  paintBiaomu(g);
}

export default {
  paintBridgeAbutments, paintBridgeBody, paintDeck, paintFarRail, paintBiaomu,
  paintBridgeReflection, paintBridgeStatic,
};
