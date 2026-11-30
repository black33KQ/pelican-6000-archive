// S07 · 人物与草木：左座姿神祇（持抄本）、玉米/可可/龙舌兰、天空里的星与鸟。
//
// 抄本的人物是"平面侧视 + 等高排布"：脸一律侧向，肩胸是两块梯形，
// 腿是一团折起来的布，头饰比人还高。画的难点不在解剖，在"外形要一眼读得出来"。

import {BLUE, INK, JADE, OCHRE, PAGE, PAPER, RED, SEED, SKIN} from './palette.js';
import {
  at, circlePts, clamp01, fill, fillRect, hashUnit, lerp, roundRectPts, segs, stroke,
} from './geo.js';
import {cartouche, dot, signBead, signCurl, signIk, signKin, signMaize, signStar} from './glyphs.js';
import {angleAt, groundYAt} from './terrain.js';

const LORD = Object.freeze({x: 236, base: 838, mouth: {x: 296, y: 636}});

// ---------------------------------------------------------------------------
// 左座姿神祇
// ---------------------------------------------------------------------------
export function drawLord(g, ctx) {
  const bx = LORD.x;
  const base = LORD.base;

  // 席（mat）：交叉纹的坐席
  const mat = {x: bx - 122, y: base - 14, w: 240, h: 14};
  fillRect(g, mat.x, mat.y, mat.w, mat.h, OCHRE.base, 0.26);
  stroke(g, roundRectPts(mat.x, mat.y, mat.w, mat.h, 2, 1), 1.2, INK.base, 0.55, true);
  const hatch = [];
  for (let i = 0; i < 14; i++) {
    const x = mat.x + 6 + i * 17;
    hatch.push([x, mat.y + 2, x + 9, mat.y + mat.h - 2]);
    hatch.push([x + 9, mat.y + 2, x, mat.y + mat.h - 2]);
  }
  segs(g, hatch, 0.55, INK.base, 0.16);
  fillRect(g, mat.x, mat.y + mat.h - 2.5, mat.w, 2.5, RED.base, 0.26);

  // 腿/裙：一团折起来的布（抄本的"盘腿"就是一整块轮廓 + 三道折线）
  const skirt = [
    {x: bx - 104, y: base - 16}, {x: bx - 96, y: base - 54}, {x: bx - 62, y: base - 66},
    {x: bx - 24, y: base - 58}, {x: bx + 16, y: base - 40}, {x: bx + 30, y: base - 16},
    {x: bx + 4, y: base - 10}, {x: bx - 40, y: base - 12},
  ];
  fill(g, skirt, SKIN.base, 0.34);
  fill(g, skirt, PAPER.bright, 0.06);
  stroke(g, skirt, 1.9, INK.base, 0.8, true);
  // 折线（布褶）
  stroke(g, [{x: bx - 78, y: base - 22}, {x: bx - 44, y: base - 40}, {x: bx - 6, y: base - 30}, {x: bx + 20, y: base - 18}], 1.0, INK.base, 0.4);
  stroke(g, [{x: bx - 60, y: base - 58}, {x: bx - 26, y: base - 44}, {x: bx + 8, y: base - 34}], 0.8, INK.base, 0.3);
  // 腿上的一只脚（侧视：露出脚背与三趾）
  const foot = {x: bx + 22, y: base - 24};
  fill(g, circlePts(foot.x, foot.y, 12, 12), SKIN.light, 0.5);
  stroke(g, circlePts(foot.x, foot.y, 12, 12), 1.2, INK.base, 0.65, true);
  segs(g, [
    [foot.x + 8, foot.y - 4, foot.x + 18, foot.y - 6],
    [foot.x + 8, foot.y + 1, foot.x + 19, foot.y + 1],
    [foot.x + 7, foot.y + 6, foot.x + 16, foot.y + 9],
  ], 0.9, INK.base, 0.5);

  // 腰布：一条朱红的缠腰（面积最大的红）
  const sash = [
    {x: bx - 66, y: base - 72}, {x: bx + 20, y: base - 78}, {x: bx + 24, y: base - 60},
    {x: bx - 64, y: base - 54},
  ];
  fill(g, sash, RED.base, 0.55);
  stroke(g, sash, 1.2, INK.base, 0.6, true);
  const sashLine = [];
  for (let i = 0; i < 6; i++) sashLine.push([bx - 60 + i * 15, base - 70, bx - 56 + i * 15, base - 56]);
  segs(g, sashLine, 0.7, RED.deep, 0.35);
  // 腰布垂下的穗
  for (let i = 0; i < 3; i++) {
    stroke(g, [{x: bx + 12 + i * 4, y: base - 62}, {x: bx + 14 + i * 5, y: base - 44}, {x: bx + 11 + i * 5, y: base - 34}], 0.9, RED.base, 0.4);
  }

  // 胸/肩：两块梯形（抄本的人体是"折"出来的）
  const torso = [
    {x: bx - 34, y: base - 122}, {x: bx + 8, y: base - 130}, {x: bx + 34, y: base - 108},
    {x: bx + 30, y: base - 74}, {x: bx - 12, y: base - 66}, {x: bx - 40, y: base - 88},
  ];
  fill(g, torso, SKIN.base, 0.40);
  stroke(g, torso, 1.9, INK.base, 0.78, true);
  // 胸肌/肋的一笔
  stroke(g, [{x: bx - 26, y: base - 116}, {x: bx - 2, y: base - 104}, {x: bx + 20, y: base - 96}], 0.9, SKIN.deep, 0.5);
  // 项饰：三圈玉珠 + 一枚朱红垂饰
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const x = bx - 24 + u * 48;
      const y = base - 128 + row * 7 + Math.sin(u * Math.PI) * 8;
      fill(g, circlePts(x, y, 3.4, 7), JADE.base, 0.55);
      stroke(g, circlePts(x, y, 3.4, 7), 0.5, INK.base, 0.45, true);
    }
  }
  fill(g, circlePts(bx, base - 104, 4.2, 8), RED.base, 0.6);

  // 手臂：肩 → 肘 → 手（手托抄本）
  const sh = {x: bx + 20, y: base - 116};
  const el = {x: bx + 48, y: base - 92};
  const hd = {x: bx + 70, y: base - 74};
  stroke(g, [sh, el, hd], 13, SKIN.base, 0.55);
  stroke(g, [sh, el, hd], 2.0, INK.base, 0.72);
  stroke(g, [sh, el, hd], 6.0, SKIN.light, 0.18);
  // 玉腕环
  fill(g, circlePts(el.x, el.y, 7.5, 10), JADE.base, 0.5);
  stroke(g, circlePts(el.x, el.y, 7.5, 10), 0.9, INK.base, 0.55, true);
  // 手掌
  fill(g, circlePts(hd.x + 2, hd.y + 2, 8, 10), SKIN.light, 0.55);
  stroke(g, circlePts(hd.x + 2, hd.y + 2, 8, 10), 1.1, INK.base, 0.65, true);

  // 手上的抄本：一册折页（两块板 + 折脊 + 红边）
  const bk = {x: hd.x - 6, y: hd.y - 22, w: 46, h: 26};
  fill(g, roundRectPts(bk.x, bk.y, bk.w, bk.h, 2, 1), PAPER.bright, 0.6);
  stroke(g, roundRectPts(bk.x, bk.y, bk.w, bk.h, 2, 1), 1.0, INK.base, 0.6, true);
  fillRect(g, bk.x, bk.y, bk.w, 3, RED.base, 0.4);
  fillRect(g, bk.x, bk.y + bk.h - 3, bk.w, 3, RED.base, 0.36);
  const pages = [];
  for (let i = 1; i < 4; i++) pages.push([bk.x + 4 + i * 11, bk.y + 5, bk.x + 4 + i * 11, bk.y + bk.h - 5]);
  segs(g, pages, 0.9, INK.base, 0.4);
  // 一折（把书"折"起来的脊）
  segs(g, [[bk.x + bk.w * 0.5, bk.y + 2, bk.x + bk.w * 0.5, bk.y + bk.h - 2]], 0.8, INK.base, 0.5);

  // 颈
  const neck = [{x: bx - 6, y: base - 132}, {x: bx + 10, y: base - 132}, {x: bx + 10, y: base - 148}, {x: bx - 6, y: base - 148}];
  fill(g, neck, SKIN.deep, 0.4);
  stroke(g, neck, 1.0, INK.base, 0.55, true);

  // 头（侧脸：斜坡额 → 直鼻 → 收下巴）
  const hd0 = {x: bx + 8, y: base - 172};
  const head = [
    {x: hd0.x - 26, y: hd0.y - 10}, {x: hd0.x - 8, y: hd0.y - 18}, {x: hd0.x + 12, y: hd0.y - 14},
    {x: hd0.x + 22, y: hd0.y - 2}, {x: hd0.x + 30, y: hd0.y + 6}, {x: hd0.x + 24, y: hd0.y + 14},
    {x: hd0.x + 28, y: hd0.y + 20}, {x: hd0.x + 20, y: hd0.y + 28}, {x: hd0.x + 4, y: hd0.y + 32},
    {x: hd0.x - 14, y: hd0.y + 30}, {x: hd0.x - 24, y: hd0.y + 16}, {x: hd0.x - 28, y: hd0.y + 2},
  ];
  fill(g, head, SKIN.base, 0.45);
  stroke(g, head, 1.9, INK.base, 0.8, true);
  // 鼻梁与唇的一道阴影
  stroke(g, [{x: hd0.x + 12, y: hd0.y - 12}, {x: hd0.x + 22, y: hd0.y - 2}, {x: hd0.x + 18, y: hd0.y + 10}], 0.8, SKIN.deep, 0.5);
  // 眼：杏仁 + 黑瞳 + 红上睑
  const eye = {x: hd0.x + 4, y: hd0.y - 4};
  const eyePts = [
    {x: eye.x - 11, y: eye.y}, {x: eye.x - 2, y: eye.y - 5}, {x: eye.x + 8, y: eye.y - 3},
    {x: eye.x + 10, y: eye.y + 1}, {x: eye.x, y: eye.y + 4}, {x: eye.x - 9, y: eye.y + 3},
  ];
  fill(g, eyePts, PAPER.bright, 0.75);
  stroke(g, eyePts, 0.9, INK.base, 0.75, true);
  fill(g, circlePts(eye.x + 1, eye.y - 1, 2.6, 8), INK.base, 0.85);
  segs(g, [[eye.x - 9, eye.y - 5, eye.x + 8, eye.y - 4]], 0.8, RED.base, 0.5);
  // 嘴（一条微张的线 + 一点红）
  segs(g, [[hd0.x + 18, hd0.y + 18, hd0.x + 26, hd0.y + 20]], 1.0, INK.base, 0.7);
  fillRect(g, hd0.x + 19, hd0.y + 19.5, 6, 1.6, RED.base, 0.4);
  // 耳珰：一枚大玉盘 + 一枚小盘（抄本的"耳饰"是身份的记号）
  const ear = {x: hd0.x - 22, y: hd0.y + 8};
  fill(g, circlePts(ear.x, ear.y, 9, 10), JADE.base, 0.55);
  stroke(g, circlePts(ear.x, ear.y, 9, 10), 1.1, INK.base, 0.7, true);
  fill(g, circlePts(ear.x, ear.y, 4.6, 8), JADE.light, 0.5);
  segs(g, [[ear.x - 9, ear.y + 11, ear.x - 4, ear.y + 22]], 1.2, RED.base, 0.45);

  // 发：顶后的一块黑 + 一撮髻
  const hair = [
    {x: hd0.x - 30, y: hd0.y + 2}, {x: hd0.x - 26, y: hd0.y - 12}, {x: hd0.x - 8, y: hd0.y - 20},
    {x: hd0.x + 10, y: hd0.y - 16}, {x: hd0.x + 12, y: hd0.y - 8}, {x: hd0.x - 6, y: hd0.y - 6},
    {x: hd0.x - 20, y: hd0.y + 6},
  ];
  fill(g, hair, INK.base, 0.55);
  stroke(g, hair, 1.0, INK.base, 0.6, true);
  stroke(g, [{x: hd0.x - 12, y: hd0.y - 22}, {x: hd0.x - 14, y: hd0.y - 34}, {x: hd0.x - 4, y: hd0.y - 40}, {x: hd0.x + 2, y: hd0.y - 32}], 1.6, INK.base, 0.5);

  // 头饰：红带 + 玉珠排 + 五根格查尔羽（向左后扫）
  const band = [
    {x: hd0.x - 30, y: hd0.y - 12}, {x: hd0.x + 14, y: hd0.y - 18}, {x: hd0.x + 14, y: hd0.y - 8},
    {x: hd0.x - 30, y: hd0.y - 2},
  ];
  fill(g, band, RED.base, 0.5);
  stroke(g, band, 1.1, INK.base, 0.6, true);
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const p = {x: lerp(hd0.x - 26, hd0.x + 8, u), y: lerp(hd0.y - 14, hd0.y - 18, u)};
    fill(g, circlePts(p.x, p.y - 3.4, 2.8, 7), JADE.light, 0.55);
  }
  // 羽：从头顶后侧向左上散开
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.62 - i * 0.13;
    const len = 54 + i * 9;
    const root = {x: hd0.x - 18, y: hd0.y - 20};
    const tip = {x: root.x + Math.cos(a) * len, y: root.y + Math.sin(a) * len * 0.82};
    const nrm = {x: -Math.sin(a) * 5.2, y: Math.cos(a) * 5.2};
    const feather = [
      {x: root.x + nrm.x, y: root.y + nrm.y},
      {x: lerp(root.x, tip.x, 0.6) + nrm.x * 1.2, y: lerp(root.y, tip.y, 0.6) + nrm.y * 1.2},
      {x: tip.x, y: tip.y},
      {x: lerp(root.x, tip.x, 0.55) - nrm.x * 0.4, y: lerp(root.y, tip.y, 0.55) - nrm.y * 0.4},
      {x: root.x - nrm.x, y: root.y - nrm.y},
    ];
    fill(g, feather, JADE.base, 0.34 + i * 0.04);
    stroke(g, feather, 0.9, INK.base, 0.55, true);
    // 羽尖的朱红 + 一枚"羽眼"
    fill(g, circlePts(tip.x, tip.y, 3.2, 7), RED.base, 0.42);
    fill(g, circlePts(lerp(root.x, tip.x, 0.78), lerp(root.y, tip.y, 0.78), 2.4, 6), OCHRE.light, 0.4);
  }
  // 头饰正面的 "T" 形玉片（抄本头饰的常见构件）
  signIk(g, {x: hd0.x + 4, y: hd0.y - 30, w: 20, h: 16}, {seed: SEED.lord + ':ik', color: JADE.base, alpha: 0.45});

  // 说话的卷（当骑手靠近时浮出：抄本里的"语言"就是一朵卷云 + 三个点）
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : -999;
  const near = clamp01(1 - Math.abs(lx - (bx + 40)) / 150);
  if (near > 0.05) {
    const a = near * 0.7;
    const sc = {x: LORD.mouth.x, y: LORD.mouth.y};
    const c1 = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      c1.push({x: sc.x + 6 + u * 26, y: sc.y + Math.sin(u * 3.2) * 5 - u * 4});
    }
    stroke(g, c1, 1.6, RED.base, 0.32 * a);
    for (let i = 0; i < 3; i++) dot(g, sc.x + 14 + i * 8, sc.y - 12 - i * 2, 2.2, 0.4 * a);
  }
}

// ---------------------------------------------------------------------------
// 草木
// ---------------------------------------------------------------------------
/** 玉米：一根斜杆 + 四片长叶 + 两穗（点粒的棒）。 */
export function drawMaize(g, x, y, h, seed, flip = 1) {
  const top = {x: x + (hashUnit(seed, 1, 1) - 0.5) * 12 * flip, y: y - h};
  const stalk = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    stalk.push({x: lerp(x, top.x, u) + Math.sin(u * 2.6) * 4 * flip, y: lerp(y, top.y, u)});
  }
  stroke(g, stalk, 3.0, OCHRE.dark, 0.5);
  stroke(g, stalk, 1.2, INK.base, 0.5);
  // 叶：四片，从杆上往外撇
  for (let i = 0; i < 4; i++) {
    const u = 0.18 + i * 0.2;
    const p = {x: lerp(x, top.x, u), y: lerp(y, top.y, u)};
    const side = i % 2 ? 1 : -1;
    const len = (h * 0.34) * (1 - i * 0.12);
    const leaf = [
      {x: p.x, y: p.y},
      {x: p.x + side * len * 0.6 * flip, y: p.y - len * 0.42},
      {x: p.x + side * len * flip, y: p.y - len * 0.1},
      {x: p.x + side * len * 0.55 * flip, y: p.y + len * 0.16},
    ];
    fill(g, leaf, JADE.base, 0.34);
    stroke(g, leaf, 0.9, INK.base, 0.5, true);
    stroke(g, [{x: p.x, y: p.y}, {x: p.x + side * len * 0.62 * flip, y: p.y - len * 0.24}], 0.6, INK.base, 0.3);
  }
  // 穗：两枚棒
  for (let i = 0; i < 2; i++) {
    const u = 0.52 + i * 0.14;
    const p = {x: lerp(x, top.x, u) + (i ? 6 : -6) * flip, y: lerp(y, top.y, u)};
    const cob = [
      {x: p.x - 4, y: p.y}, {x: p.x + 4, y: p.y - 2}, {x: p.x + 5, y: p.y + 14}, {x: p.x - 5, y: p.y + 16},
    ];
    fill(g, cob, OCHRE.light, 0.5);
    stroke(g, cob, 0.9, INK.base, 0.55, true);
    for (let k = 0; k < 3; k++) dot(g, p.x, p.y + 3 + k * 4.2, 1.2, 0.35);
  }
  // 顶上的"缨"
  stroke(g, [{x: top.x, y: top.y}, {x: top.x - 3 * flip, y: top.y - 10}, {x: top.x + 2 * flip, y: top.y - 18}], 1.2, RED.base, 0.4);
}

/** 可可：一根短干 + 三枚带棱的果 + 一丛叶。 */
export function drawCacao(g, x, y, h, seed) {
  const top = {x, y: y - h};
  // 主干：赭石 + 墨线 + 两道节纹（微微向右倾）
  stroke(g, [{x, y}, {x: x + 2, y: top.y + 4}], 4.4, OCHRE.dark, 0.4);
  stroke(g, [{x, y}, {x: x + 2, y: top.y + 4}], 1.4, INK.base, 0.5);
  segs(g, [
    [x - 2, y - h * 0.34, x + 6, y - h * 0.33],
    [x - 2, y - h * 0.62, x + 6, y - h * 0.6],
  ], 0.7, OCHRE.deep, 0.3);
  // 叶：沿主干上部交错长出的 6 片长叶（每片都从主干生出，不是从一点放射成蒲扇）
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const yy = top.y + 6 + i * 8;
    const angle = 0.5 + i * 0.1;
    const len = 30 + hashUnit(seed, i, 1) * 9 - i * 1.4;
    const tip = {x: x + 2 + side * Math.cos(angle) * len, y: yy - Math.sin(angle) * len};
    const mid = {x: (x + 2 + tip.x) / 2, y: (yy + tip.y) / 2};
    const nx = Math.sin(angle) * side;
    const ny = Math.cos(angle);
    const leaf = [
      {x: x + 2, y: yy},
      {x: mid.x + nx * 5, y: mid.y + ny * 5},
      {x: tip.x, y: tip.y},
      {x: mid.x - nx * 5, y: mid.y - ny * 5},
    ];
    fill(g, leaf, JADE.base, 0.26 + (i % 2 ? 0.05 : 0));
    stroke(g, leaf, 0.8, INK.base, 0.5, true);
    segs(g, [[x + 2, yy, tip.x - side * 2, tip.y + 3]], 0.5, INK.base, 0.22);
  }
  // 果：三枚卵形可可荚，贴着主干长（cacao 是干生花，果就挂在干上）
  for (let i = 0; i < 3; i++) {
    const fy = y - h * (0.36 + i * 0.16);
    const fx = x + (i % 2 ? 8 : -6);
    const pod = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      pod.push({x: fx + Math.cos(a) * 7.4, y: fy + Math.sin(a) * 12});
    }
    fill(g, pod, OCHRE.base, 0.5);
    stroke(g, pod, 0.9, INK.base, 0.62, true);
    segs(g, [
      [fx - 4, fy - 8, fx - 4, fy + 8],
      [fx, fy - 7, fx, fy + 9],
      [fx + 4, fy - 8, fx + 4, fy + 8],
    ], 0.6, OCHRE.deep, 0.34);
    segs(g, [[fx, fy - 12, x + 2, fy - 13]], 0.9, INK.base, 0.45);
  }
}

/** 龙舌兰：一丛尖叶（七片，放射）。 */
export function drawAgave(g, x, y, s, seed) {
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.27;
    const len = s * (0.7 + hashUnit(seed, i, 1) * 0.5);
    const p = {x: x + Math.cos(a) * len, y: y + Math.sin(a) * len * 0.85};
    const blade = [
      {x: x - 3, y},
      {x: p.x - Math.cos(a + 1.4) * 3, y: p.y},
      {x: p.x, y: p.y},
      {x: p.x + Math.cos(a + 1.4) * 3, y: p.y + 2},
    ];
    fill(g, blade, BLUE.base, 0.26);
    stroke(g, blade, 0.8, INK.base, 0.45, true);
  }
}

/** 右侧三丛：玉米 ×2 + 可可 + 龙舌兰 ×2（都贴地）。 */
export function drawFlora(g) {
  const a = {x: 1136, y: groundYAt(1136)};
  const b = {x: 1202, y: groundYAt(1202)};
  drawAgave(g, 1086, groundYAt(1086) + 2, 26, SEED.plants + ':ag0');
  drawMaize(g, a.x, a.y + 2, 118, SEED.plants + ':m0');
  drawMaize(g, b.x, b.y + 2, 92, SEED.plants + ':m1', -1);
  drawCacao(g, 1362, groundYAt(1362) + 2, 92, SEED.plants + ':c0');
  drawAgave(g, 1428, groundYAt(1428) + 2, 22, SEED.plants + ':ag1');
  drawAgave(g, 396, groundYAt(396) + 2, 20, SEED.plants + ':ag2');
}

// ---------------------------------------------------------------------------
// 天空里的星与鸟（动态的只有鸟）
// ---------------------------------------------------------------------------
export function drawSkyMotes(g, localT) {
  // 星：5 枚，落在长纪年下方那一段空天上（y 500..560，避开骑手头顶）
  const stars = [
    {x: 470, y: 520, s: 14},
    {x: 762, y: 556, s: 11},
    {x: 902, y: 506, s: 16},
    {x: 1116, y: 548, s: 12},
    {x: 1428, y: 516, s: 13},
  ];
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    signStar(g, {x: s.x - s.s / 2, y: s.y - s.s / 2, w: s.s, h: s.s}, {
      seed: SEED.sky + ':m' + i, color: i % 2 ? RED.base : PAPER.bright, alpha: 0.4, w: 0.8,
    });
  }
  // 一只飞过的鹦鹉（抄本的鸟就是"钩喙 + 三根冠羽"）
  const birdX = 1000 + Math.sin(localT * 0.6) * 6;
  const birdY = 566 + Math.cos(localT * 0.5) * 4;
  const body = [{x: birdX, y: birdY}, {x: birdX + 16, y: birdY - 4}, {x: birdX + 12, y: birdY + 5}];
  fill(g, body, BLUE.base, 0.3);
  stroke(g, body, 0.9, INK.base, 0.5, true);
  fill(g, circlePts(birdX + 17, birdY - 5, 4.4, 8), BLUE.light, 0.4);
  stroke(g, circlePts(birdX + 17, birdY - 5, 4.4, 8), 0.8, INK.base, 0.5, true);
  segs(g, [
    [birdX + 20, birdY - 6, birdX + 26, birdY - 4],
    [birdX + 15, birdY - 9, birdX + 17, birdY - 15],
    [birdX + 16, birdY - 8, birdX + 22, birdY - 12],
  ], 0.7, RED.base, 0.4);
  // 两只远处的小鸟（慢速横移，纯 localT）
  for (let i = 0; i < 2; i++) {
    const x = 640 + ((localT * 46 + i * 190) % 760);
    const y = 528 - i * 14 + Math.sin(localT * 1.2 + i) * 3;
    segs(g, [[x - 6, y, x, y - 3], [x, y - 3, x + 6, y]], 0.9, INK.base, 0.32);
  }
}

export default {drawLord, drawFlora, drawSkyMotes, drawMaize, drawCacao, drawAgave};
