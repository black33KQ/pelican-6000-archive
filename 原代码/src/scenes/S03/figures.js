// S03 · 车马出行——阙、伍伯、犬、回首马与骑吏、轺车与御者、迎候、白虎、朱雀。
//
// 全部是「阳刻实心 + 刻壁 + 阴刻槽」，由 carver 决定是墨层（负形）还是石层（正形）。
// 造型用手写的汉代程式（不是写实解剖）：小头长腿、大块面、关节鼓出、鬃尾是刻出来的尖束、
// 云气是卷头 + 长流。地面角色只「原地换姿态」，不位移（石头上的东西挪不了位置）；
// 唯一离得开石面的是朱雀——它是神鸟，不是石头上的役从。
import {TAU, clamp} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {FIG, SEED} from './palette.js';
import {ribbonPoly, circlePts} from './relief.js';

const smooth = (c, pts, k = 4) => c.densify(pts, k, false);
const mix = (a, b, t) => ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t});

/** 带关节鼓的肢体：a→b→d，三段粗细。 */
function limb(K, a, b, d, {w = [12, 8, 5], wallW = 1.9, joints = true, face = null} = {}) {
  const pts = [a, mix(a, b, 0.5), b, mix(b, d, 0.5), d];
  const widths = [w[0], (w[0] + w[1]) * 0.5, w[1], (w[1] + w[2]) * 0.5, w[2]];
  K.mass(ribbonPoly(pts, widths), {face, wallW, wallA: 0.82, smooth: true, smoothK: 3});
  if (joints) {
    K.mass(Array.from({length: 10}, (_, i) => {
      const ang = (i / 10) * TAU;
      const r = w[1] * 0.56;
      return {x: b.x + Math.cos(ang) * r, y: b.y + Math.sin(ang) * r};
    }), {face, wallW: wallW * 0.75, wallA: 0.5});
  }
}

function hoof(K, x, y, w = 10, h = 5, angle = 0) {
  K.g.save();
  K.g.translate(x, y);
  K.g.rotate(angle);
  K.mass([{x: -w / 2, y: 0}, {x: w / 2, y: 0}, {x: w / 2 - 0.8, y: -h}, {x: -w / 2 + 0.8, y: -h}], {wallW: 1.5, wallA: 0.75});
  K.line([{x: -w / 2 + 0.9, y: -h * 0.72}, {x: w / 2 - 0.9, y: -h * 0.72}], {w: 1.0, a: 0.5});
  K.g.restore();
}

function boot(K, x, y, dir = 1) {
  K.mass([
    {x: x - 7 * dir, y: y - 11}, {x: x + 3 * dir, y: y - 13}, {x: x + 11 * dir, y: y - 4}, {x: x + 3 * dir, y: y + 1}, {x: x - 7 * dir, y: y + 1},
  ], {wallW: 1.7});
  K.cut([{x: x - 6 * dir, y: y - 9}, {x: x + 8 * dir, y: y - 6}], {w: 1.0, a: 0.4});
}

/** 汉式人首（侧脸）：dir=1 朝右，dir=-1 朝左。hat: 'ze' | 'jinxian' | 'none'。 */
function humanHead(K, {x, y, r = 13, dir = 1, hat = 'ze', beard = false}) {
  const g = K.g;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  const poly = [
    [-0.7, -0.52], [-0.44, -0.9], [0.02, -0.98], [0.4, -0.74], [0.5, -0.34],
    [0.92, -0.02], [0.66, 0.14], [0.78, 0.3], [0.5, 0.56],
    [0.08, 0.72], [-0.48, 0.56], [-0.76, 0.12],
  ].map(([a, b]) => ({x: a * r, y: b * r}));
  K.mass(poly, {wallW: 1.7, wallA: 0.9, smooth: true, smoothK: 3});
  // 眼：浅色眼白 + 深瞳（两种材质都成立）
  const ex = 0.34 * r;
  const ey = -0.16 * r;
  g.save();
  g.globalAlpha *= 0.92;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.ellipse(ex, ey, r * 0.19, r * 0.13, 0.06, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(ex + r * 0.03, ey - r * 0.01, r * 0.08, 0, TAU);
  g.fill();
  g.restore();
  // 眉/鼻/口/耳
  K.cut([{x: r * 0.16, y: -r * 0.34}, {x: r * 0.5, y: -r * 0.3}], {w: 1.15, a: 0.55});
  K.cut([{x: r * 0.56, y: -r * 0.1}, {x: r * 0.7, y: r * 0.12}], {w: 1.05, a: 0.5});
  K.cut([{x: r * 0.52, y: r * 0.34}, {x: r * 0.64, y: r * 0.36}], {w: 1.0, a: 0.5});
  g.save();
  g.globalAlpha *= 0.65;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.ellipse(-r * 0.2, r * 0.02, r * 0.1, r * 0.16, 0.2, 0, TAU);
  g.fill();
  g.restore();
  if (beard) {
    K.cut([{x: r * 0.34, y: r * 0.52}, {x: r * 0.2, y: r * 0.98}], {w: 1.1, a: 0.4});
    K.cut([{x: r * 0.46, y: r * 0.54}, {x: r * 0.38, y: r * 0.92}], {w: 0.9, a: 0.3});
  }
  if (hat === 'ze') {
    const hatPoly = [
      [-0.78, -0.46], [-0.62, -1.02], [-0.06, -1.14], [0.42, -0.86], [0.46, -0.56], [0.2, -0.46],
    ].map(([a, b]) => ({x: a * r, y: b * r}));
    K.mass(hatPoly, {wallW: 1.5, wallA: 0.85, smooth: true, smoothK: 3});
    K.cut([{x: -0.7 * r, y: -0.62 * r}, {x: 0.42 * r, y: -0.68 * r}], {w: 1.2, a: 0.6});
    K.cut([{x: -0.7 * r, y: -0.6 * r}, {x: -1.18 * r, y: -0.34 * r}], {w: 1.6, a: 0.5});
    K.cut([{x: -0.7 * r, y: -0.48 * r}, {x: -1.1 * r, y: -0.1 * r}], {w: 1.2, a: 0.35});
  } else if (hat === 'jinxian') {
    const hatPoly = [
      [-0.64, -0.56], [0.44, -0.64], [0.34, -1.3], [-0.3, -1.52], [-0.72, -1.04],
    ].map(([a, b]) => ({x: a * r, y: b * r}));
    K.mass(hatPoly, {wallW: 1.5, wallA: 0.85});
    K.cut([{x: -0.54 * r, y: -0.96 * r}, {x: 0.3 * r, y: -1.02 * r}], {w: 1.0, a: 0.5});
    K.cut([{x: -0.46 * r, y: -1.18 * r}, {x: 0.32 * r, y: -1.26 * r}], {w: 0.9, a: 0.4});
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 阙（子母阙，正面）：台基 / 双柱 / 斗拱 / 双檐 / 阙楼
// ---------------------------------------------------------------------------
export function drawGate(K, st = {}) {
  const {x, ground, w} = FIG.gate;
  const seed = SEED.gate;
  const g = K.g;
  const birdGone = clamp(st.birdGone ?? 0);
  g.save();
  g.translate(x, ground);

  // 台基
  K.mass([{x: -2, y: -40}, {x: w + 2, y: -40}, {x: w - 6, y: -6}, {x: 4, y: -6}], {wallW: 2.2, wallA: 0.9});
  K.cut([{x: 4, y: -24}, {x: w - 4, y: -24}], {w: 1.2, a: 0.45});
  for (let i = 0; i < 7; i++) {
    const bx = 12 + i * 25;
    K.cut([{x: bx, y: -38}, {x: bx + 6, y: -8}], {w: 0.9, a: 0.22});
  }

  // 双柱（母阙左、子阙右），柱身有收分，柱头有栌斗
  const pillars = [
    {x0: 22, x1: 66, top: -238, low: -38},
    {x0: 128, x1: 172, top: -238, low: -38},
  ];
  for (let p = 0; p < pillars.length; p++) {
    const q = pillars[p];
    K.mass([
      {x: q.x0 - 4, y: q.low}, {x: q.x1 + 4, y: q.low}, {x: q.x1, y: q.top}, {x: q.x0, y: q.top},
    ], {wallW: 2.1, wallA: 0.9});
    // 柱身的绳纹/凹槽
    for (let i = 0; i < 3; i++) {
      K.cut([{x: q.x0 + 8 + i * 8, y: q.low - 22}, {x: q.x0 + 8 + i * 8, y: q.top + 18}], {w: 1.0, a: 0.26});
    }
    // 栌斗
    K.mass([
      {x: q.x0 - 10, y: q.top + 2}, {x: q.x1 + 10, y: q.top + 2}, {x: q.x1 + 4, y: q.top - 14}, {x: q.x0 - 4, y: q.top - 14},
    ], {wallW: 1.8, wallA: 0.88});
  }

  // 阑额（双柱之间的横楣）+ 门洞上方的菱格
  K.mass([{x: 12, y: -196}, {x: w - 8, y: -196}, {x: w - 8, y: -170}, {x: 12, y: -170}], {wallW: 2.0, wallA: 0.9});
  for (let i = 0; i < 6; i++) {
    const lx = 26 + i * 26;
    K.cut([{x: lx, y: -190}, {x: lx + 9, y: -176}, {x: lx + 18, y: -190}], {w: 0.9, a: 0.34});
  }
  // 门洞（阴刻空腔，里面是黑）
  K.mass([{x: 72, y: -170}, {x: 122, y: -170}, {x: 122, y: -44}, {x: 72, y: -44}], {
    face: K.isStone ? K.mat.pit : K.mat.pit, wallW: 2.2, wallA: 0.8, bevel: 0, faceA: 0.92,
  });

  // 下层檐（两面坡）
  const eave = (yy, half, lift) => {
    const pts = [
      {x: w / 2 - half, y: yy + lift}, {x: w / 2 - half + 10, y: yy - 2},
      {x: w / 2, y: yy - 14}, {x: w / 2 + half - 10, y: yy - 2},
      {x: w / 2 + half, y: yy + lift}, {x: w / 2 + half - 8, y: yy + lift + 8},
      {x: w / 2, y: yy + 4}, {x: w / 2 - half + 8, y: yy + lift + 8},
    ];
    K.mass(pts, {wallW: 2.3, wallA: 0.92, smooth: true, smoothK: 2});
    // 瓦垄
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const lx = w / 2 - half + 10 + u * (half * 2 - 20);
      K.cut([{x: lx, y: yy - 2 + Math.abs(u - 0.5) * 9}, {x: lx + 2, y: yy + lift + 6}], {w: 1.0, a: 0.3});
    }
  };
  eave(-238, w / 2, 12);

  // 阙楼（上层小楼）+ 栏杆
  K.mass([{x: 58, y: -238}, {x: 138, y: -238}, {x: 138, y: -318}, {x: 58, y: -318}], {wallW: 2.0, wallA: 0.9});
  for (let i = 0; i < 5; i++) {
    const lx = 66 + i * 15;
    K.cut([{x: lx, y: -316}, {x: lx, y: -246}], {w: 0.9, a: 0.24});
  }
  K.cut([{x: 58, y: -282}, {x: 138, y: -282}], {w: 1.3, a: 0.42});
  // 斗拱（五铺作的意思到了）
  for (let i = 0; i < 5; i++) {
    const bx = 62 + i * 18;
    K.mass([{x: bx, y: -318}, {x: bx + 12, y: -318}, {x: bx + 12, y: -326}, {x: bx, y: -326}], {wallW: 1.3, wallA: 0.8});
    K.cut([{x: bx + 2, y: -326}, {x: bx + 2, y: -334}], {w: 1.1, a: 0.5});
    K.cut([{x: bx + 10, y: -326}, {x: bx + 10, y: -334}], {w: 1.1, a: 0.5});
  }
  // 上层檐
  eave(-326, 66, 9);
  // 正脊 + 脊饰
  K.mass([{x: 38, y: -352}, {x: 158, y: -352}, {x: 152, y: -340}, {x: 44, y: -340}], {wallW: 1.8, wallA: 0.88});
  K.cut([{x: 40, y: -346}, {x: 156, y: -346}], {w: 0.9, a: 0.3});
  // 两端上翘的脊头
  K.mass([{x: 36, y: -352}, {x: 24, y: -364}, {x: 30, y: -344}, {x: 44, y: -340}], {wallW: 1.4, wallA: 0.85, smooth: true, smoothK: 2});
  K.mass([{x: 160, y: -352}, {x: 172, y: -364}, {x: 166, y: -344}, {x: 152, y: -340}], {wallW: 1.4, wallA: 0.85, smooth: true, smoothK: 2});
  // 阙顶的朱雀座（鸟飞走后就空着）
  K.cut([{x: 92, y: -352}, {x: 104, y: -352}], {w: 2.0, a: 0.35});
  if (birdGone > 0.4) {
    K.line([{x: 84, y: -360}, {x: 90, y: -372}, {x: 98, y: -366}], {w: 1.2, a: 0.3});
  }

  // 石面崩口
  K.flakeEdge([
    {x: 0, y: -40}, {x: w, y: -40}, {x: w, y: -352}, {x: 0, y: -352},
  ], {count: 6, seed: seed + ':flk', minR: 1.2, maxR: 3.0, a: 0.6});
  K.specks([{x: 10, y: -330}, {x: w - 10, y: -330}, {x: w - 10, y: -30}, {x: 10, y: -30}], {
    count: 14, seed: seed + ':spk', maxR: 2.4, a: 0.24,
  });
  g.restore();
}

// ---------------------------------------------------------------------------
// 伍伯（持戟步卒）
// ---------------------------------------------------------------------------
export function drawFootman(K, st = {}) {
  const {x, ground, halberdX} = FIG.footman;
  const turn = st.turn ?? 0;
  const sway = st.sway ?? 0;
  const seed = SEED.footman;
  const g = K.g;
  g.save();
  g.translate(x, ground);

  // 长袍：背面近直、前面下摆外张、下摆一列衣褶
  const robe = [
    {x: -24, y: -170}, {x: 8, y: -176}, {x: 22, y: -144}, {x: 28, y: -94},
    {x: 38, y: -10}, {x: -34, y: -6}, {x: -30, y: -72}, {x: -28, y: -124},
  ];
  K.mass(robe, {wallW: 2.2, wallA: 0.9, smooth: true, smoothK: 4});
  for (let i = 0; i < 4; i++) {
    const x0 = -22 + i * 14;
    K.cut([{x: x0, y: -98 - i * 3}, {x: x0 + 4, y: -44}, {x: x0 + 3, y: -12}], {w: 1.1 + (i === 1 ? 0.4 : 0), a: 0.42, smooth: true});
  }
  K.cut([{x: -30, y: -116}, {x: 30, y: -112}], {w: 1.8, a: 0.7});
  K.cut([{x: 10, y: -114}, {x: 15, y: -82}], {w: 1.3, a: 0.45});
  K.cut([{x: 17, y: -113}, {x: 23, y: -86}], {w: 1.0, a: 0.32});
  K.cut([{x: -8, y: -166}, {x: 4, y: -146}, {x: 16, y: -164}], {w: 1.4, a: 0.62});
  boot(K, -16, 0, 1);
  boot(K, 14, 0, 1);

  // 远臂（垂袖）
  K.mass([
    {x: -8, y: -166}, {x: -20, y: -156}, {x: -22, y: -122}, {x: -10, y: -120},
  ], {wallW: 1.6, wallA: 0.7, smooth: true, smoothK: 3});

  // 近臂（持戟）：大袖
  const hx = halberdX - x;
  const hand = {x: hx - 5, y: -126};
  K.mass([
    {x: 2, y: -168}, {x: 18, y: -162}, {x: hand.x + 11, y: -126}, {x: hand.x - 1, y: -112}, {x: 2, y: -136},
  ], {wallW: 1.9, wallA: 0.85, smooth: true, smoothK: 3});
  K.cut([{x: 8, y: -154}, {x: hand.x + 3, y: -128}], {w: 1.1, a: 0.5});
  K.mass(circlePts(hand.x, hand.y, 4.4, 9), {wallW: 1.4});

  // 戟：杆 + 矛头 + 月牙 + 缨
  K.mass([
    {x: hx - 2.4, y: -2}, {x: hx + 2.4, y: -2}, {x: hx + 2.4, y: -242}, {x: hx - 2.4, y: -242},
  ], {wallW: 1.8, wallA: 0.85});
  K.mass([
    {x: hx, y: -240}, {x: hx + 3.4, y: -258}, {x: hx + 1.2, y: -278}, {x: hx - 1.2, y: -278}, {x: hx - 3.4, y: -258},
  ], {wallW: 1.6, wallA: 0.8, smooth: true, smoothK: 3});
  const cres = [];
  for (let i = 0; i <= 14; i++) {
    const a = -1.35 + (i / 14) * 2.7;
    cres.push({x: hx + 12 + Math.cos(a) * 12, y: -232 + Math.sin(a) * 12});
  }
  K.mass(ribbonPoly(cres, cres.map((_, i) => 3.4 - Math.abs(i / 14 - 0.5) * 2.0)), {wallW: 1.3, wallA: 0.8, smooth: true});
  for (let i = 0; i < 7; i++) {
    const a = 0.32 + i * 0.155;
    K.cut([
      {x: hx + 1.5, y: -230},
      {x: hx + 1.5 + Math.cos(a) * 15 + sway * 2.5, y: -230 + Math.sin(a) * 17},
      {x: hx + 1.5 + Math.cos(a) * 26 + sway * 5, y: -230 + Math.sin(a) * 30},
    ], {w: 1.0, a: 0.44 - i * 0.02, smooth: true});
  }

  const headDir = turn > 0.5 ? -1 : 1;
  humanHead(K, {x: headDir === 1 ? 2 : -3, y: -186, r: 16, dir: headDir, hat: 'ze', beard: true});
  if (turn > 0.5) {
    K.cut([{x: -6, y: -170}, {x: 2, y: -158}], {w: 1.3, a: 0.55});
  }
  K.flakeEdge(smooth(K, robe), {count: 3, seed: seed + ':flk', minR: 0.8, maxR: 1.8, a: 0.7});
  K.specks(smooth(K, robe), {count: 8, seed: seed + ':spk', maxR: 2.0, a: 0.3});
  g.restore();
}

// ---------------------------------------------------------------------------
// 犬：细腰猎犬
// ---------------------------------------------------------------------------
export function drawDog(K, st = {}) {
  const {x, ground} = FIG.dog;
  const ear = st.ear ?? 0;
  const bark = st.bark ?? 0;
  const jump = st.jump ?? 0;
  const turnLeft = (st.turn ?? 0) > 0.5;
  const seed = SEED.dog;
  const g = K.g;
  g.save();
  g.translate(x, ground - jump * 6);
  const dir = turnLeft ? -1 : 1;

  const legs = [
    [14, -22, 16, 0], [24, -22, 26, 0], [-18, -24, -22, 0], [-6, -24, -4, 0],
  ];
  for (let i = 0; i < legs.length; i++) {
    const [ax, ay, bx, by] = legs[i];
    const lift = i < 2 ? jump * 9 : 0;
    limb(K, {x: ax, y: ay}, {x: (ax + bx) / 2 + 1, y: (ay + by) / 2 - lift * 0.5}, {x: bx, y: by - lift}, {
      w: [6.4, 4.6, 3.6], wallW: 1.2, joints: false,
    });
    if (lift < 1) hoof(K, bx, by, 6.6, 3.2);
  }
  const body = [
    {x: -26, y: -28}, {x: -14, y: -44}, {x: 6, y: -42}, {x: 20, y: -38},
    {x: 28, y: -30}, {x: 24, y: -20}, {x: 8, y: -18}, {x: -12, y: -18}, {x: -24, y: -20},
  ];
  K.mass(body, {wallW: 1.9, wallA: 0.9, smooth: true, smoothK: 4});
  const wag = (st.wag ?? 0) * 6;
  K.cut([
    {x: -26, y: -30}, {x: -40, y: -44 + wag}, {x: -42, y: -60 + wag}, {x: -30, y: -66 + wag}, {x: -22, y: -58 + wag},
  ], {w: 3.2, a: 0.8, smooth: true});
  K.cut([
    {x: -26, y: -30}, {x: -38, y: -42 + wag}, {x: -38, y: -58 + wag},
  ], {w: 1.2, a: 0.4, smooth: true});
  const hx = turnLeft ? -26 : 30;
  const hy = -44 - bark * 6;
  limb(K, {x: 16 * dir, y: -36}, {x: hx - 4 * dir, y: hy + 6}, {x: hx, y: hy}, {w: [11, 8, 6], wallW: 1.4});
  K.mass([
    {x: hx - 7 * dir, y: hy - 8}, {x: hx + 5 * dir, y: hy - 10}, {x: hx + 20 * dir, y: hy - 4},
    {x: hx + 22 * dir, y: hy + 1}, {x: hx + 6 * dir, y: hy + 5}, {x: hx - 7 * dir, y: hy + 4},
  ], {wallW: 1.5, smooth: true, smoothK: 3});
  g.save();
  g.globalAlpha *= 0.85;
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(hx + 19 * dir, hy - 2, 1.5, 0, TAU);
  g.fill();
  g.restore();
  if (bark > 0.4) {
    K.cut([{x: hx + 12 * dir, y: hy + 1}, {x: hx + 2 * dir, y: hy + 10}], {w: 1.3, a: 0.75});
    K.cut([{x: hx + 3 * dir, y: hy + 9}, {x: hx + 15 * dir, y: hy + 6}], {w: 1.1, a: 0.55});
  }
  const earUp = 0.45 + ear * 0.55;
  K.mass([
    {x: hx + 1 * dir, y: hy - 9}, {x: hx + 4 * dir, y: hy - 9 - 9 * earUp}, {x: hx + 9 * dir, y: hy - 9},
  ], {wallW: 1.1, wallA: 0.85});
  K.mass([
    {x: hx - 8 * dir, y: hy - 8}, {x: hx - 6 * dir, y: hy - 8 - 7.5 * earUp}, {x: hx - 1 * dir, y: hy - 8},
  ], {wallW: 1.0, wallA: 0.75});
  g.save();
  g.globalAlpha *= 0.9;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.arc(hx + 3 * dir, hy - 4, 1.8, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(hx + 3 * dir, hy - 4, 0.8, 0, TAU);
  g.fill();
  g.restore();
  K.specks(smooth(K, body), {count: 5, seed: seed + ':s', maxR: 1.5, a: 0.28});
  g.restore();
}

// ---------------------------------------------------------------------------
// 回首马 + 骑吏（马向左右翻转，读作朝右行进）
// ---------------------------------------------------------------------------
function rotAbout(p, px, py, ang) {
  const c0 = Math.cos(ang);
  const s0 = Math.sin(ang);
  const dx = p.x - px;
  const dy = p.y - py;
  return {x: px + dx * c0 - dy * s0, y: py + dx * s0 + dy * c0};
}

const H = Object.freeze({
  hindHoofA: {x: 2, y: 0},
  hindHoofB: {x: 22, y: 0},
  hindFetA: {x: 5, y: -20},
  hindFetB: {x: 25, y: -21},
  hockA: {x: 10, y: -66},
  hockB: {x: 28, y: -68},
  stifleA: {x: 2, y: -106},
  stifleB: {x: 20, y: -108},
  hip: {x: 26, y: -118},
  croup: {x: 46, y: -126},
  tailRoot: {x: 56, y: -106},
  back: {x: 4, y: -138},
  withers: {x: -52, y: -146},
  chestFront: {x: -84, y: -120},
  chestLow: {x: -70, y: -96},
  belly: {x: -6, y: -80},
  flank: {x: 36, y: -86},
  neckBase: {x: -56, y: -150},
  elbowA: {x: -72, y: -94},
  elbowB: {x: -58, y: -96},
  kneeA: {x: -68, y: -50},
  kneeB: {x: -54, y: -52},
  fetA: {x: -70, y: -18},
  fetB: {x: -56, y: -19},
  hoofA: {x: -72, y: 0},
  hoofB: {x: -58, y: 0},
  saddle: {x: -4, y: -146},
});

export function drawHorseRider(K, st = {}) {
  const {x, ground} = FIG.horse;
  const rear = clamp(st.rear ?? 0);
  const headUp = clamp(st.headUp ?? 0);
  const turn = clamp(st.turn ?? 0);
  const arm = clamp(st.arm ?? 0);
  const seed = SEED.horse;
  const pivot = {x: 10, y: 0};
  const ang = 0.32 * rear;
  const R = (p) => (rear > 1e-4 ? rotAbout(p, pivot.x, pivot.y, ang) : p);
  const g = K.g;
  g.save();
  g.translate(x, ground);
  g.scale(-1, 1); // 马头朝右（行进方向）

  const hockA = R(H.hockA);
  const hockB = R(H.hockB);
  const stifleA = R(H.stifleA);
  const stifleB = R(H.stifleB);
  limb(K, stifleA, hockA, H.hindFetA, {w: [30, 15, 9], wallW: 2.1});
  limb(K, stifleB, hockB, H.hindFetB, {w: [28, 14, 8.5], wallW: 2.1});
  limb(K, hockA, H.hindFetA, H.hindHoofA, {w: [10, 7, 5.6], wallW: 1.6, joints: false});
  limb(K, hockB, H.hindFetB, H.hindHoofB, {w: [9.4, 6.8, 5.4], wallW: 1.6, joints: false});
  hoof(K, H.hindHoofA.x, H.hindHoofA.y, 13, 6);
  hoof(K, H.hindHoofB.x, H.hindHoofB.y, 13, 6);

  const elbowA = R(H.elbowA);
  const elbowB = R(H.elbowB);
  const kneeA = mix(R(H.kneeA), {x: -78, y: -82}, rear);
  const kneeB = mix(R(H.kneeB), {x: -64, y: -86}, rear);
  const fetA = mix(H.fetA, {x: -56, y: -62}, rear);
  const fetB = mix(H.fetB, {x: -42, y: -66}, rear);
  const hoofA = mix(H.hoofA, {x: -52, y: -54}, rear);
  const hoofB = mix(H.hoofB, {x: -38, y: -58}, rear);
  limb(K, elbowA, kneeA, fetA, {w: [22, 11, 7.6], wallW: 2.0});
  limb(K, elbowB, kneeB, fetB, {w: [20, 10.5, 7.2], wallW: 2.0});
  limb(K, kneeA, fetA, hoofA, {w: [9.4, 6.6, 5.2], wallW: 1.5, joints: false});
  limb(K, kneeB, fetB, hoofB, {w: [9, 6.4, 5], wallW: 1.5, joints: false});
  hoof(K, hoofA.x, hoofA.y, 11, 5, -0.55 * rear);
  hoof(K, hoofB.x, hoofB.y, 11, 5, -0.55 * rear);

  const body = [
    H.chestFront, H.withers, H.back, H.croup, {x: 58, y: -112}, H.flank, H.belly, H.chestLow,
  ].map(R);
  K.mass(body, {wallW: 2.5, wallA: 0.92, smooth: true, smoothK: 5});
  K.cut([R({x: -66, y: -128}), R({x: -46, y: -112}), R({x: -40, y: -92})], {w: 1.5, a: 0.5, smooth: true});
  K.cut([R({x: -60, y: -100}), R({x: -30, y: -88}), R({x: 4, y: -82})], {w: 1.4, a: 0.45, smooth: true});
  K.cut([R({x: 40, y: -120}), R({x: 58, y: -112})], {w: 1.2, a: 0.4, smooth: true});

  const tb = R(H.tailRoot);
  for (let i = 0; i < 5; i++) {
    K.cut([
      {x: tb.x - 1, y: tb.y + 2},
      {x: tb.x + 7 + i * 2, y: tb.y + 22 + i * 3 + rear * 6},
      {x: tb.x + 4 + i * 3, y: tb.y + 50 + i * 6 + rear * 12},
    ], {w: 2.0 - i * 0.18, a: 0.5 - i * 0.06, smooth: true});
  }
  K.mass([
    {x: tb.x - 6, y: tb.y + 1}, {x: tb.x + 6, y: tb.y + 1}, {x: tb.x + 5, y: tb.y + 12}, {x: tb.x - 5, y: tb.y + 12},
  ], {face: K.mat.faceFar, wallW: 1.2, wallA: 0.7});

  const nb = R(H.neckBase);
  const poll = {x: nb.x - 48 - 2 * rear, y: nb.y - 74 - 26 * rear};
  const neck1 = {x: mix(nb, poll, 0.34).x + 9, y: mix(nb, poll, 0.34).y + 7};
  const neck2 = {x: mix(nb, poll, 0.7).x + 3, y: mix(nb, poll, 0.7).y + 4};
  K.mass(ribbonPoly([nb, neck1, neck2, poll], [48, 38, 26, 17]), {wallW: 2.3, wallA: 0.92, smooth: true, smoothK: 4});
  K.cut([R({x: -60, y: -126}), R({x: -84, y: -160}), {x: poll.x - 8, y: poll.y + 26}], {w: 1.5, a: 0.45, smooth: true});

  const manePts = [];
  const crest = 7;
  for (let i = 0; i <= crest; i++) {
    const t = i / crest;
    const arch = (u) => Math.sin(u * Math.PI) * 7;
    const bx = nb.x + (poll.x - nb.x) * t + arch(t);
    const by = nb.y + (poll.y - nb.y) * t + arch(t) * 0.8;
    manePts.push({x: bx - 16, y: by - 8});
    if (i < crest) {
      const t2 = (i + 0.5) / crest;
      manePts.push({
        x: nb.x + (poll.x - nb.x) * t2 + arch(t2) - 22,
        y: nb.y + (poll.y - nb.y) * t2 + arch(t2) * 0.8 - 30 - 4 * Math.sin(t2 * Math.PI),
      });
    }
  }
  K.mass(manePts.concat([{x: poll.x + 2, y: poll.y - 6}, {x: nb.x + 6, y: nb.y - 10}]), {
    face: K.mat.faceFar, wallW: 1.5, wallA: 0.7, smooth: false,
  });

  const headPitch = 0.16 + 0.14 * rear - 0.05 * headUp;
  const muzzle = {
    x: poll.x - 42 * Math.cos(headPitch),
    y: poll.y + 12 + 20 * Math.sin(headPitch) + 10 * (1 - headUp),
  };
  const mid = mix(poll, muzzle, 0.46);
  const headPoly = [
    {x: poll.x + 10, y: poll.y - 8},
    {x: poll.x + 7, y: poll.y + 12},
    {x: mid.x + 9, y: mid.y + 19},
    {x: muzzle.x + 7, y: muzzle.y + 11},
    {x: muzzle.x - 4, y: muzzle.y + 2},
    {x: muzzle.x + 5, y: muzzle.y - 8},
    {x: mid.x + 2, y: mid.y - 12},
    {x: poll.x + 1, y: poll.y - 17},
  ];
  K.mass(headPoly, {wallW: 2.0, wallA: 0.92, smooth: true, smoothK: 4});
  K.cut([{x: poll.x - 6, y: poll.y + 8}, {x: mid.x + 2, y: mid.y + 14}, {x: muzzle.x + 4, y: muzzle.y + 7}], {w: 1.2, a: 0.45, smooth: true});
  K.mass([{x: poll.x - 1, y: poll.y - 14}, {x: poll.x + 4, y: poll.y - 30}, {x: poll.x + 10, y: poll.y - 13}], {wallW: 1.3, wallA: 0.85});
  K.mass([{x: poll.x - 10, y: poll.y - 15}, {x: poll.x - 7, y: poll.y - 30}, {x: poll.x - 1, y: poll.y - 15}], {wallW: 1.2, wallA: 0.75});
  K.cut([{x: poll.x - 4, y: poll.y - 16}, {x: poll.x - 15, y: poll.y - 3}], {w: 1.4, a: 0.42, smooth: true});
  K.cut([{x: poll.x + 1, y: poll.y - 16}, {x: poll.x - 8, y: poll.y - 1}], {w: 1.2, a: 0.35, smooth: true});
  g.save();
  g.globalAlpha *= 0.94;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.ellipse(poll.x - 12, poll.y - 2, 4.6, 3.4, 0.22, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(poll.x - 12.6, poll.y - 2, 2.0, 0, TAU);
  g.fill();
  g.restore();
  K.cut([{x: muzzle.x, y: muzzle.y - 2}, {x: muzzle.x + 3, y: muzzle.y - 7}], {w: 1.8, a: 0.7});
  K.cut([{x: muzzle.x - 4, y: muzzle.y + 7}, {x: muzzle.x + 6, y: muzzle.y + 5}], {w: 1.2, a: 0.5});
  // 辔头
  K.mass([
    {x: poll.x - 26, y: poll.y + 4}, {x: poll.x - 22, y: poll.y + 13}, {x: poll.x - 30, y: poll.y + 14}, {x: poll.x - 33, y: poll.y + 5},
  ], {face: K.mat.faceFar, wallW: 1.1, wallA: 0.75});
  K.cut([{x: poll.x - 20, y: poll.y + 7}, {x: mid.x + 4, y: mid.y + 10}, {x: muzzle.x + 4, y: muzzle.y + 3}], {w: 1.1, a: 0.55, smooth: true});
  K.cut([{x: muzzle.x + 2, y: muzzle.y - 4}, {x: muzzle.x + 8, y: muzzle.y + 5}], {w: 1.1, a: 0.45});
  K.mass(circlePts(muzzle.x + 8, muzzle.y + 3, 4.0, 8), {face: K.mat.faceFar, wallW: 1.0, wallA: 0.75});

  const saddle = R(H.saddle);
  K.mass([
    {x: saddle.x - 30, y: saddle.y + 12}, {x: saddle.x - 21, y: saddle.y - 10},
    {x: saddle.x + 20, y: saddle.y - 10}, {x: saddle.x + 30, y: saddle.y + 12},
    {x: saddle.x + 16, y: saddle.y + 18}, {x: saddle.x - 16, y: saddle.y + 18},
  ], {wallW: 1.9, wallA: 0.85, smooth: true, smoothK: 3});
  K.cut([{x: saddle.x - 20, y: saddle.y + 5}, {x: saddle.x + 20, y: saddle.y + 5}], {w: 1.2, a: 0.6});
  K.cut([R({x: saddle.x - 6, y: saddle.y + 18}), R({x: saddle.x + 1, y: saddle.y + 54})], {w: 2.4, a: 0.55});

  // 骑吏
  const seat = R({x: 2, y: -152});
  const lean = 0.1 + rear * 0.22;
  g.save();
  g.translate(seat.x, seat.y);
  g.rotate(-lean);
  K.mass([
    {x: -14, y: 10}, {x: 13, y: 8}, {x: 15, y: -30}, {x: 9, y: -56}, {x: -6, y: -62}, {x: -14, y: -30},
  ], {wallW: 2.0, wallA: 0.9, smooth: true, smoothK: 3});
  K.cut([{x: -13, y: -26}, {x: 14, y: -24}], {w: 1.6, a: 0.62});
  K.cut([{x: -8, y: -58}, {x: 8, y: -44}], {w: 1.2, a: 0.5});
  K.cut([{x: -13, y: 6}, {x: -8, y: 22}], {w: 1.2, a: 0.4});
  limb(K, {x: 6, y: -14}, {x: 7, y: 6}, {x: -12, y: 22}, {w: [11, 7.6, 5.8], wallW: 1.6});
  boot(K, -14, 24, -1);
  const sh = {x: -2, y: -54};
  const hand = {x: -20 - arm * 10, y: -50 - arm * 32};
  K.mass(ribbonPoly([sh, {x: (sh.x + hand.x) / 2 - 10, y: (sh.y + hand.y) / 2 + 4}, hand], [16, 14, 8.5]), {wallW: 1.7, wallA: 0.85, smooth: true});
  K.cut([{x: -6, y: -48}, {x: hand.x + 2, y: hand.y + 1}], {w: 1.1, a: 0.45});
  K.mass(circlePts(hand.x, hand.y, 4.4, 9), {wallW: 1.2});
  const bitLocal = {x: muzzle.x + 8 - seat.x, y: muzzle.y + 3 - seat.y};
  K.cut([hand, {x: (hand.x + bitLocal.x) / 2 + 6, y: (hand.y + bitLocal.y) / 2 + 16}, bitLocal], {w: 1.2, a: 0.6, smooth: true});
  const hdir = turn > 0.5 ? -1 : 1;
  humanHead(K, {x: 1, y: -78, r: 14, dir: hdir, hat: 'ze', beard: true});
  if (turn > 0.5) {
    K.cut([{x: 6, y: -64}, {x: 13, y: -54}], {w: 1.2, a: 0.5});
  }
  g.restore();

  K.flakeEdge(smooth(K, body), {count: 5, seed: seed + ':f', minR: 0.8, maxR: 2.2, a: 0.8});
  K.specks(smooth(K, body), {count: 10, seed: seed + ':s', maxR: 2.2, a: 0.28});
  g.restore();
}

// ---------------------------------------------------------------------------
// 轺车 + 御者 + 拉车马（车厢 820–930，马 1000–1122）
// ---------------------------------------------------------------------------
export function drawCart(K, st = {}) {
  const {x, ground} = FIG.cart;
  const rise = clamp(st.rise ?? 0);
  const seed = SEED.cart;
  const g = K.g;
  g.save();
  g.translate(x, ground);

  // 车轮（大轮，辐条是阴刻槽）
  const wheel = {x: 46, y: -42, r: 42};
  K.line(circlePts(wheel.x, wheel.y, wheel.r + 1, 40), {w: 4.2, a: 0.88, close: true});
  K.line(circlePts(wheel.x, wheel.y, wheel.r, 40), {w: 2.0, color: K.mat.face, close: true});
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.18;
    K.line([
      {x: wheel.x + Math.cos(a) * 5, y: wheel.y + Math.sin(a) * 5},
      {x: wheel.x + Math.cos(a) * (wheel.r - 2), y: wheel.y + Math.sin(a) * (wheel.r - 2)},
    ], {w: 1.3, a: 0.62});
  }
  K.mass(circlePts(wheel.x, wheel.y, 6, 10), {wallW: 1.6, wallA: 0.85});

  // 车箱 + 轼
  const box = [
    {x: 2, y: -60}, {x: 96, y: -60}, {x: 100, y: -100}, {x: 0, y: -100},
  ];
  K.mass(box, {wallW: 2.1, wallA: 0.9});
  K.line([{x: 4, y: -66}, {x: 94, y: -66}], {w: 1.3, a: 0.6});
  for (let i = 0; i < 5; i++) {
    const bx = 10 + i * 18;
    K.line([{x: bx, y: -82}, {x: bx + 8, y: -88}, {x: bx + 16, y: -82}, {x: bx + 8, y: -76}, {x: bx, y: -82}], {w: 0.9, a: 0.32});
  }
  // 辕（伸向右侧的马）
  K.mass(ribbonPoly([{x: 98, y: -76}, {x: 130, y: -78}, {x: 168, y: -82}], [8, 6.4, 5]), {wallW: 1.6, wallA: 0.8});
  // 伞盖
  const poleX = 54;
  K.mass([{x: poleX - 2.4, y: -98}, {x: poleX + 2.4, y: -98}, {x: poleX + 2, y: -270}, {x: poleX - 2, y: -270}], {wallW: 1.8, wallA: 0.85});
  const cy = -280;
  const canopy = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const a = Math.PI + t * Math.PI;
    canopy.push({x: poleX + Math.cos(a) * 68, y: cy + 12 - Math.sin(a) * 17});
  }
  K.mass(canopy.concat([{x: poleX + 68, y: cy + 14}, {x: poleX - 68, y: cy + 14}]), {wallW: 2.0, wallA: 0.9, smooth: true, smoothK: 3});
  for (let i = 0; i < 8; i++) {
    const a = Math.PI + (i / 7) * Math.PI;
    K.cut([{x: poleX + Math.cos(a) * 66, y: cy + 12 - Math.sin(a) * 16}, {x: poleX, y: cy + 8}], {w: 1.0, a: 0.35});
  }
  K.mass([{x: poleX - 4, y: cy + 6}, {x: poleX, y: cy - 8}, {x: poleX + 4, y: cy + 6}], {wallW: 1.2, wallA: 0.8});
  for (let k = 0; k < 2; k++) {
    const sx = poleX - 42 + k * 84;
    K.cut([{x: sx, y: cy + 14}, {x: sx - 3, y: cy + 34}, {x: sx + 2, y: cy + 52}], {w: 1.3, a: 0.45, smooth: true});
  }

  // 御者
  g.save();
  g.translate(64, -100 + rise * 5);
  K.mass([
    {x: -13, y: 4}, {x: 11, y: 2}, {x: 13, y: -58}, {x: 6, y: -98}, {x: -9, y: -100}, {x: -15, y: -58},
  ], {wallW: 2.0, wallA: 0.9, smooth: true, smoothK: 3});
  K.cut([{x: -13, y: -48}, {x: 12, y: -46}], {w: 1.4, a: 0.55});
  K.cut([{x: -5, y: -96}, {x: 8, y: -80}], {w: 1.1, a: 0.45});
  const sh = {x: 8, y: -92};
  const hand = {x: 32, y: -120 - rise * 36};
  K.mass(ribbonPoly([sh, {x: (sh.x + hand.x) / 2 + 5, y: (sh.y + hand.y) / 2 - 2}, hand], [13, 11, 7]), {wallW: 1.6, wallA: 0.85, smooth: true});
  K.cut([hand, {x: hand.x + 26, y: hand.y - 24 - rise * 10}, {x: hand.x + 46, y: hand.y - 8 - rise * 28}], {w: 1.2, a: 0.6, smooth: true});
  const hand2 = {x: 26, y: -76};
  K.mass(ribbonPoly([{x: 2, y: -82}, {x: 14, y: -80}, hand2], [13, 10, 6]), {wallW: 1.5, wallA: 0.8, smooth: true});
  K.cut([hand2, {x: hand2.x + 44, y: hand2.y - 4}], {w: 1.1, a: 0.4});
  humanHead(K, {x: 1, y: -114, r: 13.5, dir: 1, hat: 'ze', beard: false});
  g.restore();

  K.flakeEdge(box, {count: 3, seed: seed + ':f', minR: 0.7, maxR: 1.8, a: 0.7});
  g.restore();
}

/** 拉车的马（简化骨架，朝右，s 缩放）。 */
export function drawCartHorse(K, st = {}) {
  const {x, ground, s = 0.9} = FIG.cartHorse;
  const seed = SEED.cart + ':horse';
  const g = K.g;
  g.save();
  g.translate(x, ground);
  g.scale(s, s);
  const bob = clamp(st.bob ?? 0);
  const head = clamp(st.head ?? 0);
  // 四条腿
  const legs = [
    [-42, -52, -46, 0], [-28, -52, -24, 0], [44, -54, 48, 0], [58, -54, 62, 0],
  ];
  for (let i = 0; i < legs.length; i++) {
    const [ax, ay, bx, by] = legs[i];
    limb(K, {x: ax, y: ay}, {x: (ax + bx) / 2 + 2, y: (ay + by) / 2}, {x: bx, y: by}, {w: [13, 8.5, 6.4], wallW: 1.5, joints: false});
    hoof(K, bx, by, 11, 5);
  }
  // 躯干（桶身）
  K.mass([
    {x: -54, y: -74}, {x: -34, y: -96}, {x: 6, y: -102}, {x: 46, y: -98},
    {x: 66, y: -84}, {x: 64, y: -64}, {x: 30, y: -56}, {x: -18, y: -56}, {x: -50, y: -62},
  ], {wallW: 2.2, wallA: 0.9, smooth: true, smoothK: 4});
  K.cut([{x: -40, y: -88}, {x: -10, y: -80}, {x: 20, y: -82}], {w: 1.3, a: 0.4, smooth: true});
  K.cut([{x: 40, y: -92}, {x: 58, y: -82}], {w: 1.1, a: 0.35});
  // 颈 + 头（朝右）
  const nb = {x: 50, y: -92};
  const poll = {x: 96 + head * 2, y: -142 - head * 4};
  const n1 = mix(nb, poll, 0.4);
  const n2 = mix(nb, poll, 0.75);
  K.mass(ribbonPoly([nb, {x: n1.x + 4, y: n1.y + 6}, {x: n2.x + 2, y: n2.y + 4}, poll], [40, 32, 23, 15]), {wallW: 2.0, wallA: 0.9, smooth: true, smoothK: 4});
  // 鬃
  const mane = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    const bx = nb.x + (poll.x - nb.x) * u;
    const by = nb.y + (poll.y - nb.y) * u;
    mane.push({x: bx - 12, y: by - 6});
    if (i < 6) mane.push({x: bx - 18, y: by - 22 - 4 * Math.sin(u * Math.PI)});
  }
  K.mass(mane.concat([{x: poll.x + 2, y: poll.y - 4}, {x: nb.x + 6, y: nb.y - 8}]), {face: K.mat.faceFar, wallW: 1.4, wallA: 0.7});
  // 头
  K.mass([
    {x: poll.x + 8, y: poll.y - 6}, {x: poll.x + 6, y: poll.y + 10},
    {x: poll.x + 34, y: poll.y + 20}, {x: poll.x + 44, y: poll.y + 14},
    {x: poll.x + 42, y: poll.y + 4}, {x: poll.x + 30, y: poll.y - 6}, {x: poll.x + 10, y: poll.y - 14},
  ], {wallW: 1.8, wallA: 0.9, smooth: true, smoothK: 3});
  K.cut([{x: poll.x + 12, y: poll.y + 2}, {x: poll.x + 30, y: poll.y + 6}], {w: 1.1, a: 0.42});
  K.mass([{x: poll.x + 2, y: poll.y - 12}, {x: poll.x + 7, y: poll.y - 28}, {x: poll.x + 13, y: poll.y - 12}], {wallW: 1.2, wallA: 0.85});
  g.save();
  g.globalAlpha *= 0.94;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.arc(poll.x + 16, poll.y + 2, 3.0, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(poll.x + 16, poll.y + 2, 1.4, 0, TAU);
  g.fill();
  g.restore();
  // 尾
  for (let i = 0; i < 4; i++) {
    K.cut([
      {x: -52, y: -70}, {x: -66 - i * 2, y: -62 + i * 6 + bob * 4}, {x: -64 - i * 2, y: -36 + i * 8 + bob * 8},
    ], {w: 2.2 - i * 0.3, a: 0.5 - i * 0.07, smooth: true});
  }
  K.flakeEdge([{x: -54, y: -74}, {x: 64, y: -74}, {x: 64, y: -56}, {x: -54, y: -56}], {count: 3, seed: seed + ':f', minR: 0.8, maxR: 1.8, a: 0.6});
  g.restore();
}

// ---------------------------------------------------------------------------
// 迎候（执笏躬身的主人）
// ---------------------------------------------------------------------------
export function drawHost(K, st = {}) {
  const {x, ground} = FIG.host;
  const bow = clamp(st.bow ?? 0);
  const g = K.g;
  g.save();
  g.translate(x, ground);
  // 曲裾深衣（向左侧身迎候）
  const robe = [
    {x: -26, y: -6}, {x: 26, y: -8}, {x: 22, y: -96}, {x: 12, y: -150},
    {x: -14, y: -152}, {x: -26, y: -100},
  ];
  g.save();
  g.rotate(bow * 0.1);
  K.mass(robe, {wallW: 2.1, wallA: 0.9, smooth: true, smoothK: 4});
  for (let i = 0; i < 4; i++) {
    K.cut([{x: -18 + i * 11, y: -84}, {x: -20 + i * 11, y: -44}, {x: -19 + i * 11, y: -16}], {w: 1.0, a: 0.34});
  }
  K.cut([{x: -24, y: -104}, {x: 24, y: -102}], {w: 1.7, a: 0.66});
  // 交领
  K.cut([{x: -8, y: -146}, {x: 2, y: -126}, {x: 12, y: -144}], {w: 1.3, a: 0.55});
  // 双袖合抱（执笏）
  K.mass([
    {x: -10, y: -142}, {x: 12, y: -140}, {x: 34, y: -112}, {x: 12, y: -104}, {x: -18, y: -118},
  ], {wallW: 1.8, wallA: 0.85, smooth: true, smoothK: 3});
  K.cut([{x: -6, y: -124}, {x: 28, y: -116}], {w: 1.2, a: 0.5});
  // 笏（一块窄板）
  K.mass([{x: 16, y: -128}, {x: 22, y: -128}, {x: 28, y: -100}, {x: 21, y: -98}], {wallW: 1.0, wallA: 0.7});
  // 头（朝左）
  humanHead(K, {x: -12, y: -168, r: 14, dir: -1, hat: 'jinxian', beard: true});
  // 足
  boot(K, -12, 0, -1);
  boot(K, 10, 0, -1);
  g.restore();
  K.specks([{x: -24, y: -150}, {x: 24, y: -150}, {x: 24, y: -6}, {x: -24, y: -6}], {count: 6, seed: seedHost(), maxR: 1.8, a: 0.26});
  g.restore();
}
function seedHost() {
  return SEED.host + ':spk';
}

// ---------------------------------------------------------------------------
// 白虎（上格，伏在云气上；只回首不挪位）
// ---------------------------------------------------------------------------
export function drawTiger(K, st = {}) {
  const {x, ground} = FIG.tiger;
  const head = clamp(st.head ?? 0);
  const jaw = clamp(st.jaw ?? 0);
  const tail = clamp(st.tail ?? 0);
  const seed = SEED.tiger;
  const g = K.g;
  g.save();
  g.translate(x, ground);
  for (let i = 0; i < 3; i++) {
    K.cut([
      {x: 4 + i * 6, y: 6}, {x: 60 + i * 4, y: -2 + i * 3}, {x: 124 + i * 3, y: 5}, {x: 176, y: -2 + i * 2},
    ], {w: 1.7, a: 0.34 - i * 0.07, smooth: true});
  }
  const legs = [[-52, -26, -58, 0], [-36, -24, -34, 0], [70, -30, 74, 0], [88, -30, 92, 0]];
  for (const [ax, ay, bx, by] of legs) {
    limb(K, {x: ax, y: ay}, {x: (ax + bx) / 2 + 2, y: (ay + by) / 2}, {x: bx, y: by}, {w: [15, 10, 7], wallW: 1.4, joints: false});
    hoof(K, bx, by, 11, 4);
  }
  const body = [
    {x: -64, y: -54}, {x: -40, y: -74}, {x: 0, y: -80}, {x: 44, y: -78},
    {x: 76, y: -66}, {x: 86, y: -44}, {x: 72, y: -26}, {x: 30, y: -22}, {x: -18, y: -24}, {x: -54, y: -30},
  ];
  K.mass(body, {wallW: 2.2, wallA: 0.92, smooth: true, smoothK: 5});
  for (let i = 0; i < 8; i++) {
    const bx = -50 + i * 17;
    K.cut([{x: bx, y: -76 + (i % 2) * 4}, {x: bx + 4, y: -54}, {x: bx + 9, y: -30}], {w: 1.6, a: 0.55});
  }
  K.mass([
    {x: 40, y: -76}, {x: 58, y: -104}, {x: 74, y: -100}, {x: 66, y: -80}, {x: 50, y: -70},
  ], {face: K.mat.faceFar, wallW: 1.5, wallA: 0.8});
  for (let i = 0; i < 4; i++) {
    K.cut([{x: 46 + i * 6, y: -76}, {x: 58 + i * 5, y: -98 + i * 2}], {w: 1.0, a: 0.4});
  }
  const tb = {x: -62, y: -52};
  const tp = [
    tb, {x: -88, y: -64 - tail * 6}, {x: -100, y: -88 - tail * 10},
    {x: -92, y: -110 - tail * 12}, {x: -74, y: -112 - tail * 12}, {x: -68, y: -98 - tail * 10},
  ];
  K.cut(tp, {w: 5.0, a: 0.85, smooth: true});
  K.cut(tp.map((p) => ({x: p.x + 2.6, y: p.y - 2})), {w: 1.4, a: 0.4, smooth: true});

  const hx = 96 + head * 2;
  const hy = -76 - head * 4;
  K.mass([
    {x: hx - 24, y: hy - 22}, {x: hx + 2, y: hy - 32}, {x: hx + 24, y: hy - 18},
    {x: hx + 30, y: hy + 2}, {x: hx + 14, y: hy + 14}, {x: hx - 12, y: hy + 14}, {x: hx - 26, y: hy - 2},
  ], {wallW: 2.0, wallA: 0.9, smooth: true, smoothK: 3});
  const jawY = hy + 14 + jaw * 12;
  K.mass([
    {x: hx - 6, y: hy + 8}, {x: hx + 22, y: hy + 6}, {x: hx + 18, y: jawY + 2}, {x: hx - 8, y: jawY - 2},
  ], {wallW: 1.6, wallA: 0.85, smooth: true, smoothK: 3});
  if (jaw > 0.3) {
    K.mass([
      {x: hx + 2, y: hy + 9}, {x: hx + 20, y: hy + 8}, {x: hx + 17, y: jawY}, {x: hx + 1, y: jawY - 2},
    ], {face: K.mat.pit, wallW: 1.2, wallA: 0.7});
    for (let i = 0; i < 3; i++) {
      K.cut([{x: hx + 6 + i * 5, y: hy + 9}, {x: hx + 5 + i * 5, y: hy + 15}], {w: 1.1, a: 0.75});
    }
  }
  K.mass([{x: hx - 14, y: hy - 18}, {x: hx - 8, y: hy - 34}, {x: hx + 2, y: hy - 20}], {wallW: 1.2, wallA: 0.85});
  K.mass([{x: hx + 4, y: hy - 22}, {x: hx + 10, y: hy - 36}, {x: hx + 16, y: hy - 22}], {wallW: 1.1, wallA: 0.8});
  g.save();
  g.globalAlpha *= 0.92;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.ellipse(hx + 2, hy - 10, 4.2, 3.0, 0.15, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(hx + 2.6, hy - 10, 1.8, 0, TAU);
  g.fill();
  g.restore();
  K.cut([{x: hx + 16, y: hy - 8}, {x: hx + 22, y: hy - 4}], {w: 1.6, a: 0.65});
  for (let i = 0; i < 3; i++) {
    K.cut([{x: hx + 20, y: hy + 2 + i * 2}, {x: hx + 34, y: hy + 1 + i * 4}], {w: 0.9, a: 0.35});
  }
  K.specks(smooth(K, body), {count: 7, seed: seed + ':s', maxR: 1.8, a: 0.26});
  g.restore();
}

// ---------------------------------------------------------------------------
// 朱雀（唯一离得开石面的神鸟）
// ---------------------------------------------------------------------------
export function drawBird(K, st = {}) {
  const {x, y, wing = 0, flying = 0, rot = 0} = st;
  const s = 1.04 + flying * 0.92;
  const g = K.g;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  const w = clamp(wing, -1, 1);
  const up = -w;
  const tailSway = st.tail ?? 0;
  for (let i = 0; i < 3; i++) {
    K.cut([
      {x: 8, y: 4 + i * 2},
      {x: 30 + i * 4, y: 12 + i * 6 + tailSway * 3},
      {x: 52 + i * 5, y: 26 + i * 8 + tailSway * 6},
      {x: 60 + i * 5, y: 20 + i * 8 + tailSway * 6},
    ], {w: 2.6 - i * 0.5, a: 0.6 - i * 0.1, smooth: true});
  }
  K.mass([
    {x: -16, y: -6}, {x: -2, y: -14}, {x: 16, y: -10}, {x: 22, y: 2},
    {x: 8, y: 12}, {x: -10, y: 10}, {x: -18, y: 2},
  ], {wallW: 1.9, wallA: 0.9, smooth: true, smoothK: 3});
  const near = [
    {x: -4, y: -8},
    {x: -26 - up * 8, y: -26 - up * 22},
    {x: -4 - up * 2, y: -40 - up * 32},
    {x: 22, y: -24 - up * 18},
    {x: 16, y: -6},
  ];
  K.mass(near, {wallW: 1.8, wallA: 0.88, smooth: true, smoothK: 3});
  for (let i = 0; i < 4; i++) {
    K.cut([{x: -2, y: -10}, {x: -12 + i * 6, y: -26 - up * (14 + i * 4)}], {w: 1.0, a: 0.42});
  }
  K.mass([
    {x: 6, y: -6}, {x: 24, y: -20 - up * 12}, {x: 38, y: -10 - up * 6}, {x: 26, y: 4},
  ], {face: K.mat.faceFar, wallW: 1.4, wallA: 0.7, smooth: true, smoothK: 3});
  const hd = {x: -28, y: -22};
  K.mass(ribbonPoly([{x: -8, y: -8}, {x: -19, y: -15}, {x: -25, y: -20}], [12, 9, 7]), {wallW: 1.4, wallA: 0.85, smooth: true});
  K.mass(circlePts(hd.x, hd.y, 8.6, 12), {wallW: 1.5, wallA: 0.85});
  K.mass([
    {x: hd.x - 6, y: hd.y - 3}, {x: hd.x - 16, y: hd.y + 1}, {x: hd.x - 14, y: hd.y + 6}, {x: hd.x - 5, y: hd.y + 4},
  ], {wallW: 1.1, wallA: 0.85, smooth: true, smoothK: 3});
  K.cut([{x: hd.x - 7, y: hd.y + 1}, {x: hd.x - 14, y: hd.y + 4}], {w: 0.9, a: 0.5});
  for (let i = 0; i < 3; i++) {
    K.cut([
      {x: hd.x + 3, y: hd.y - 7},
      {x: hd.x + 10 - i * 3, y: hd.y - 21 - i * 6},
      {x: hd.x + 22 - i * 2, y: hd.y - 15 - i * 4},
    ], {w: 1.7 - i * 0.25, a: 0.62 - i * 0.1, smooth: true});
  }
  g.save();
  g.globalAlpha *= 0.9;
  g.fillStyle = K.isStone ? K.mat.faceHi : K.mat.paper;
  g.beginPath();
  g.arc(hd.x - 2, hd.y - 2, 2.0, 0, TAU);
  g.fill();
  g.fillStyle = K.mat.pit;
  g.beginPath();
  g.arc(hd.x - 2.4, hd.y - 2, 0.9, 0, TAU);
  g.fill();
  g.restore();
  if (flying < 0.5) {
    K.cut([{x: -4, y: 10}, {x: -7, y: 20}], {w: 1.5, a: 0.6});
    K.cut([{x: 8, y: 10}, {x: 10, y: 20}], {w: 1.5, a: 0.6});
    K.cut([{x: -10, y: 20}, {x: -3, y: 21}], {w: 1.2, a: 0.5});
    K.cut([{x: 7, y: 20}, {x: 14, y: 21}], {w: 1.2, a: 0.5});
  } else {
    K.cut([{x: -2, y: 10}, {x: 4, y: 18}], {w: 1.2, a: 0.45});
    K.cut([{x: 8, y: 10}, {x: 14, y: 16}], {w: 1.2, a: 0.4});
  }
  g.restore();
}


// ---------------------------------------------------------------------------
// 羽人（云中飞仙）：踩在一朵云上，朝左；破洞里上方的空处
// ---------------------------------------------------------------------------
export function drawImmortal(K, st = {}) {
  const g = K.g;
  const x = st.x ?? 1012;
  const y = st.y ?? 398;
  const wave = clamp(st.wave ?? 0);
  g.save();
  g.translate(x, y);

  // 脚下的云：一条长流 + 两个卷头
  for (let i = 0; i < 2; i++) {
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      pts.push({x: -46 + u * 92, y: 6 + i * 3 + Math.sin(u * Math.PI * 2.2 + i) * 2.6});
    }
    K.cut(pts, {w: 1.5 - i * 0.3, a: 0.45 - i * 0.1, smooth: true});
  }
  for (const dir of [-1, 1]) {
    const cx = dir * 44;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * 0.2 + (k / 12) * Math.PI * 1.5;
      const r = 11 * (1 - (k / 12) * 0.55);
      pts.push({x: cx + Math.cos(a) * r * dir, y: 7 + Math.sin(a) * r});
    }
    K.cut(pts, {w: 1.2, a: 0.34, smooth: true});
  }

  // 深衣：窄长的身形，下摆微张
  K.mass([
    {x: -4, y: -2}, {x: 6, y: -2}, {x: 5, y: -28}, {x: -1, y: -38}, {x: -6, y: -28},
  ], {wallW: 1.6, wallA: 0.86, smooth: true, smoothK: 3});
  K.cut([{x: -4, y: -16}, {x: 5, y: -14}], {w: 1.0, a: 0.5});
  // 下摆两道衣褶
  K.cut([{x: -2, y: -12}, {x: -4, y: 0}], {w: 0.9, a: 0.4});
  K.cut([{x: 2, y: -12}, {x: 3, y: 0}], {w: 0.9, a: 0.34});
  // 近臂上举（摇铃时抬得更高）
  const hand = {x: -16, y: -34 - wave * 7};
  K.mass(ribbonPoly([{x: -4, y: -30}, {x: -10, y: -32}, hand], [6, 4.6, 3.2]), {wallW: 1.1, wallA: 0.82, smooth: true});
  K.mass(circlePts(hand.x, hand.y, 2.2, 8), {wallW: 0.9, wallA: 0.8});
  // 远臂垂袖
  K.mass([{x: 4, y: -30}, {x: 9, y: -26}, {x: 8, y: -12}, {x: 3, y: -13}], {wallW: 1.2, wallA: 0.7, smooth: true, smoothK: 2});
  // 头 + 发髻
  humanHead(K, {x: -2, y: -46, r: 7.2, dir: -1, hat: 'none', beard: false});
  K.mass(circlePts(2, -54, 3.0, 8), {wallW: 1.0, wallA: 0.8});
  // 身后的两条长飘带
  for (let i = 0; i < 2; i++) {
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const u = k / 10;
      pts.push({x: 4 + u * 34, y: -24 + i * 5 + u * (14 + i * 4) + Math.sin(u * 3.4 + i) * 3 + wave * u * 4});
    }
    K.cut(pts, {w: 1.3 - i * 0.25, a: 0.5 - i * 0.12, smooth: true});
  }
  g.restore();
}

export default {drawGate, drawFootman, drawDog, drawHorseRider, drawCart, drawCartHorse, drawHost, drawTiger, drawBird, drawImmortal};
