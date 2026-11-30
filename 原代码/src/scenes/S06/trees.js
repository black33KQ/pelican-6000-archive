// S06 · 柳、远树、苇草
//
// 清明上河图的柳是"报春"的：嫩绿、垂条、贴水。本块只画干与条，不画整团树冠，
// 保持长卷的通透；柳条随 localT 轻轻摆，骑手经过时多摆两下。
import {TAU, clamp01, lerp, hump} from './layout.js';
import {MIN, INK, SILK, SEED} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, dabs, arcPts, catmullRom, resample, hashUnit,
} from './geo.js';

/** 四棵柳的骨架（版块本地坐标）。 */
export const WILLOWS = Object.freeze([
  {x: 146, base: 843, h: 232, lean: -7, spread: 96, seed: SEED.willow + ':a', alpha: 0.95},
  {x: 246, base: 846, h: 196, lean: 5, spread: 78, seed: SEED.willow + ':b', alpha: 0.9},
  {x: 1188, base: 842, h: 224, lean: 6, spread: 92, seed: SEED.willow + ':c', alpha: 0.95},
  {x: 1450, base: 844, h: 210, lean: -5, spread: 86, seed: SEED.willow + ':d', alpha: 0.9},
]);

/** 树干 + 主枝（静态）。 */
export function paintWillowTrunk(g, w) {
  const a = w.alpha ?? 1;
  const x = w.x;
  const base = w.base;
  const top = base - w.h;
  const lean = w.lean;
  // 根盘
  flat(g, [
    {x: x - 13, y: base - 2}, {x: x + 13, y: base - 2}, {x: x + 9, y: base + 3}, {x: x - 9, y: base + 3},
  ], MIN.zheDeep, 0.2 * a);
  ruleLine(g, [{x: x - 13, y: base - 2}, {x: x + 13, y: base - 2}, {x: x + 9, y: base + 3}, {x: x - 9, y: base + 3}], 0.7, INK.nong, 0.38 * a, true);
  // 主干（三段折，界画）
  const trunk = [
    {x: x - 7, y: base}, {x: x - 4.5, y: base - w.h * 0.28},
    {x: x + lean * 0.4 - 2.2, y: base - w.h * 0.56},
    {x: x + lean * 0.8, y: base - w.h * 0.78},
    {x: x + lean + 1, y: top + 12},
  ];
  const trunkR = trunk.map((p) => ({x: p.x + 12, y: p.y}));
  flat(g, trunk.concat([...trunkR].reverse()), MIN.zhe, 0.26 * a);
  washFace(g, trunk.concat([...trunkR].reverse()), {color: MIN.zheDeep, alpha: 0.1 * a, seed: w.seed + ':bark', mottle: 4, tide: 0.1, smooth: false});
  ruleLine(g, trunk, 1.35, INK.nong, 0.62 * a);
  ruleLine(g, trunkR, 1.0, INK.zhong, 0.5 * a);
  // 树皮竖纹
  const bark = [];
  for (let i = 0; i < 5; i++) {
    const u = (i + 0.5) / 5;
    const p = {x: lerp(x - 7, x + lean, u), y: lerp(base, top + 12, u * 0.9)};
    bark.push([p.x - 2 + i * 1.2, p.y, p.x + 1 + i * 1.2, p.y - 20]);
  }
  segs(g, bark, 0.55, INK.zhong, 0.34 * a);
  // 三大主枝
  const forks = [
    {x: x + lean * 0.7, y: base - w.h * 0.7, dx: -w.spread * 0.55, dy: -34},
    {x: x + lean * 0.9, y: base - w.h * 0.78, dx: w.spread * 0.4, dy: -30},
    {x: x + lean, y: top + 10, dx: -w.spread * 0.15, dy: -42},
  ];
  for (const f of forks) {
    const b = {x: f.x + f.dx, y: f.y + f.dy};
    rule(g, f.x, f.y, b.x, b.y, 1.8, MIN.zheDeep, 0.55 * a);
    rule(g, f.x, f.y, b.x, b.y, 0.6, INK.nong, 0.38 * a);
    for (let i = 0; i < 3; i++) {
      const u = 0.35 + i * 0.22;
      const sx = lerp(f.x, b.x, u);
      const sy = lerp(f.y, b.y, u);
      rule(g, sx, sy, sx + (i - 1) * 18, sy - 16 - i * 3, 0.8, MIN.zheDeep, 0.4 * a);
    }
  }
  // 树干上的旧绳/拴马环（市井）
  if (w.x > 1000) {
    ruleLine(g, [{x: x - 8, y: base - 44}, {x: x + 9, y: base - 46}, {x: x + 8, y: base - 50}, {x: x - 8, y: base - 48}], 0.7, INK.dan, 0.45 * a);
  }
}

/** 一组垂条（每棵 10 条，条上带小叶）——每帧重算摆动。 */
export function drawWillowStrands(g, t, riderX) {
  for (const w of WILLOWS) {
    const gust = 1 - clamp01(Math.abs((riderX ?? -999) - w.x) / 260);
    for (let i = 0; i < 10; i++) {
      const seed = w.seed + ':s' + i;
      const side = (i / 9) * 2 - 1;
      const ax = w.x + w.lean + side * w.spread * 0.9;
      const ay = w.base - w.h - 6 + hashUnit(seed, 1, 2) * 20;
      const len = 70 + hashUnit(seed, 2, 3) * (110 + w.h * 0.18);
      const sway = Math.sin(t * (1.2 + i * 0.09) + i * 1.7 + w.x * 0.01) * (4.5 + gust * 5)
        + Math.sin(t * 0.31 + i) * 2.2;
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        pts.push({
          x: ax + side * 6 * u + sway * u * u + Math.sin(u * 5 + i) * (2.2 + gust * 2),
          y: ay + len * u,
        });
      }
      const smooth = catmullRom(pts, 10);
      ruleLine(g, smooth, 0.55, MIN.zheDeep, 0.32);
      // 叶：沿条成对短线
      const leaves = [];
      for (let k = 2; k < smooth.length - 2; k += 3) {
        const p = smooth[k];
        const q = smooth[k + 1] || p;
        const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
        const L = 3.4 + hashUnit(seed, k, 4) * 2.2;
        leaves.push([p.x, p.y, p.x + Math.cos(ang) * L, p.y + Math.sin(ang) * L]);
        leaves.push([p.x, p.y, p.x - Math.cos(ang) * L, p.y - Math.sin(ang) * L * 0.6]);
      }
      segs(g, leaves, 0.42, MIN.shiLv, 0.28 + gust * 0.1);
      // 新芽（少数点）
      for (let k = 0; k < 5; k++) {
        const p = smooth[3 + k * 2];
        if (p) dabs(g, [p], 0.9, MIN.shiLvLight, 0.34, seed + ':bud' + k);
      }
    }
    // 树梢的一小簇叶
    const crown = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU;
      const r = 22 + hashUnit(w.seed, i, 7) * 14;
      crown.push({x: w.x + w.lean + Math.cos(ang) * r, y: w.base - w.h - 14 + Math.sin(ang) * r * 0.4});
    }
    washFace(g, crown, {color: MIN.shiLv, alpha: 0.14, seed: w.seed + ':crown', mottle: 5, tide: 0.2, smooth: true});
  }
}

// ---------------------------------------------------------------------------
// 远处树丛 / 对岸村舍（静态，很淡）
// ---------------------------------------------------------------------------
function pineClump(g, x, y, h, seed, a) {
  const trunks = [];
  for (let i = 0; i < 3; i++) {
    const tx = x + (i - 1) * 12;
    const th = h * (0.6 + i * 0.16);
    trunks.push([tx, y, tx + (i - 1) * 4, y - th]);
    const pts = [];
    for (let k = 0; k < 5; k++) {
      const yy = y - th * (0.35 + k * 0.14);
      const ww = (h * 0.3) * (1 - k * 0.12);
      pts.push({x: tx + (i - 1) * 3 - ww, y: yy}, {x: tx + (i - 1) * 3, y: yy - 6}, {x: tx + (i - 1) * 3 + ww, y: yy});
    }
    flat(g, pts, MIN.shiLv, 0.12 * a);
  }
  segs(g, trunks, 0.7, INK.zhong, 0.26 * a);
}

export function paintFarTrees(g) {
  pineClump(g, 34, 668, 96, SEED.far + ':p0', 0.7);
  pineClump(g, 86, 676, 78, SEED.far + ':p1', 0.6);
  pineClump(g, 232, 660, 86, SEED.far + ':p2', 0.55);
  pineClump(g, 1150, 668, 80, SEED.far + ':p3', 0.6);
  pineClump(g, 1472, 662, 92, SEED.far + ':p4', 0.62);
  // 一排远柳：只画干与淡冠
  for (let i = 0; i < 7; i++) {
    const x = 380 + i * 130;
    const y = 690 - (i % 2) * 8;
    rule(g, x, y, x + 2, y - 60, 1.0, INK.zhong, 0.2);
    washFace(g, [
      {x: x - 18, y: y - 58}, {x: x + 18, y: y - 62}, {x: x + 24, y: y - 84}, {x: x - 20, y: y - 80},
    ], {color: MIN.shiLv, alpha: 0.1, seed: SEED.far + ':w' + i, mottle: 4, tide: 0.2, smooth: true});
  }
}

/** 对岸小村：三五间矮屋 + 一道篱。 */
export function paintFarVillage(g) {
  const a = 0.55;
  for (const [x0, x1, eave, ridge] of [[18, 96, 704, 686], [104, 168, 712, 694], [1128, 1196, 706, 688]]) {
    flatRect(g, x0, eave, x1 - x0, 718 - eave, SILK.bright, 0.3 * a);
    flat(g, [
      {x: x0 - 8, y: eave}, {x: x1 + 8, y: eave}, {x: x1 - 12, y: ridge}, {x: x0 + 12, y: ridge},
    ], MIN.luo, 0.2 * a);
    ruleLine(g, [
      {x: x0 - 8, y: eave}, {x: x1 + 8, y: eave}, {x: x1 - 12, y: ridge}, {x: x0 + 12, y: ridge},
    ], 0.8, INK.zhong, 0.3 * a, true);
  }
  // 篱笆
  const fence = [];
  for (let x = 24; x < 210; x += 9) fence.push([x, 724, x + 1, 714]);
  segs(g, fence, 0.45, MIN.zheDeep, 0.2);
  rule(g, 24, 718, 210, 716, 0.5, MIN.zheDeep, 0.2);
}

// ---------------------------------------------------------------------------
// 苇草 / 春草（近景与接缝区只放这一层）
// ---------------------------------------------------------------------------
export function paintGroundTufts(g) {
  // 两岸路缘的春草（静态，低）
  for (let i = 0; i < 34; i++) {
    const x = 8 + hashUnit(SEED.edge, i, 1) * 1480;
    if (x > 120 && x < 1380 && hashUnit(SEED.edge, i, 2) < 0.55) continue;
    const y = 846 + hashUnit(SEED.edge, i, 3) * 6;
    const h = 6 + hashUnit(SEED.edge, i, 4) * 13;
    const pts = [];
    for (let k = 0; k < 3; k++) {
      pts.push([x - 4 + k * 4, y, x - 5 + k * 4 + (hashUnit(SEED.edge, i, 10 + k) - 0.5) * 4, y - h * (0.6 + k * 0.2)]);
    }
    segs(g, pts, 0.5, MIN.shiLv, 0.34);
  }
  // 水边苔点
  for (let i = 0; i < 22; i++) {
    const x = 14 + hashUnit(SEED.edge, i, 21) * 1470;
    if (x > 272 && x < 1108) continue;
    dabs(g, [{x, y: 856 + hashUnit(SEED.edge, i, 22) * 4}], 1.2, MIN.shiLv, 0.3, SEED.edge + ':m' + i);
  }
}

/** 近景苇丛（动态，最下缘；接缝区也只用这一层）。 */
export function drawReeds(g, t) {
  const clumps = [
    {x: 26, y: 1002, n: 9, h: 58},
    {x: 84, y: 1004, n: 7, h: 44},
    {x: 140, y: 998, n: 5, h: 32},
    {x: 1388, y: 1000, n: 5, h: 34},
    {x: 1442, y: 1002, n: 8, h: 52},
    {x: 1494, y: 1004, n: 7, h: 46},
  ];
  for (const c of clumps) {
    for (let i = 0; i < c.n; i++) {
      const u = i / (c.n - 1);
      const x = c.x + (u - 0.5) * 34;
      const h = c.h * (0.55 + hashUnit(SEED.reeds, c.x + i, 2) * 0.7);
      const sway = Math.sin(t * 1.5 + i * 1.3 + c.x) * 3.4 + Math.sin(t * 0.4 + i) * 1.6;
      const pts = [];
      for (let k = 0; k <= 4; k++) {
        const v = k / 4;
        pts.push({x: x + (u - 0.5) * 8 * v + sway * v * v, y: c.y - h * v});
      }
      ruleLine(g, pts, 0.9, MIN.zheDeep, 0.36);
      // 苇叶
      const leaves = [];
      for (let k = 2; k <= 4; k++) {
        const p = pts[k];
        leaves.push([p.x, p.y, p.x + 7 + (k - 2) * 2, p.y - 3 - hashUnit(SEED.reeds, i, k) * 6]);
      }
      segs(g, leaves, 0.5, MIN.shiLv, 0.3);
      // 穗（少数）
      if (hashUnit(SEED.reeds, c.x + i, 9) > 0.58) {
        const p = pts[4];
        flat(g, [{x: p.x - 1.4, y: p.y}, {x: p.x + 1.4, y: p.y}, {x: p.x, y: p.y - 7}], MIN.moHuang, 0.28);
        ruleLine(g, [{x: p.x - 1.4, y: p.y}, {x: p.x + 1.4, y: p.y}, {x: p.x, y: p.y - 7}], 0.4, INK.zhong, 0.26, true);
      }
    }
  }
}

export default {WILLOWS, paintWillowTrunk, drawWillowStrands, paintFarTrees, paintFarVillage, paintGroundTufts, drawReeds};
