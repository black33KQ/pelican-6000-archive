// S03 · 云气、绳纹、菱格/连弧石框、地纹、日月与铃声云纹。
//
// 汉画像石最 unmistakable 的一笔就是云气：长流 + 卷头（一个向内收的螺旋）。
// 这里把它做成「刻槽带」——一条主槽 + 两侧细槽，读起来是刻进石面的带，不是画上去的线。
// 全部函数只吃 carver（材质笔），所以墨层与石层画的是同一条云气的两次显影。
import {TAU, clamp} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {SEED, LAYOUT} from './palette.js';
import {circlePts, offsetPts} from './relief.js';

/** 一条云气：长流（正弦）+ 卷头（向内收的螺旋）。 */
export function scrollPts({x, y, len, amp = 8, cycles = 1.1, dir = 1, curl = 16, turns = 1.15, phase = 0}) {
  const pts = [];
  const n = Math.max(8, Math.round(len / 9));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({
      x: x + dir * len * t,
      y: y + Math.sin(t * Math.PI * 2 * cycles + phase) * amp * (1 - 0.28 * t),
    });
  }
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const ta = Math.atan2(end.y - prev.y, end.x - prev.x);
  const side = dir >= 0 ? 1 : -1;
  const cx = end.x + Math.cos(ta + (Math.PI / 2) * side) * curl;
  const cy = end.y + Math.sin(ta + (Math.PI / 2) * side) * curl;
  const a0 = Math.atan2(end.y - cy, end.x - cx);
  const m = 12;
  for (let i = 1; i <= m; i++) {
    const u = i / m;
    const ang = a0 + side * u * turns * TAU;
    const r = curl * (1 - 0.8 * u);
    pts.push({x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r});
  }
  return pts;
}

/**
 * 刻槽带：云气在拓片里是一条「双缘的带」——两条平行的槽中间留石，卷头处两条一起收进螺旋。
 */
export function scrollBand(c, spec) {
  const pts = scrollPts(spec);
  const w = (spec.w ?? 2.2) * (c.isStone ? 1.5 : 1);
  const a = spec.a ?? 0.5;
  const d = spec.d ?? w * 2.1;
  c.line(offsetPts(pts, d * 0.5), {w, a});
  c.line(offsetPts(pts, -d * 0.5), {w: w * 0.8, color: c.mat.paperDim, a: a * 0.82});
  if (spec.sides !== false) {
    c.cut(offsetPts(pts, d * 0.5 + w * 0.7), {w: w * 0.3, color: c.mat.paperDim, a: a * 0.3});
    c.cut(offsetPts(pts, -d * 0.5 - w * 0.65), {w: w * 0.3, color: c.mat.paperDim, a: a * 0.22});
  }
  c.cut(pts.slice(-4), {w: w * 0.9, a: a * 0.9});
}

/** 天空的云气层（固定配方，避开碑额空石面与日月）。 */
const SKY_SCROLLS = Object.freeze([
  {x: 8, y: 92, len: 250, amp: 8, cycles: 1.15, dir: 1, curl: 17, w: 2.4, a: 0.5},
  {x: 210, y: 218, len: 300, amp: 7, cycles: 1.0, dir: 1, curl: 15, w: 2.1, a: 0.36},
  {x: 330, y: 300, len: 210, amp: 6, cycles: 0.9, dir: 1, curl: 15, w: 2.0, a: 0.3},
  {x: 880, y: 96, len: 250, amp: 7, cycles: 1.1, dir: -1, curl: 18, w: 2.5, a: 0.46},
  {x: 1080, y: 210, len: 280, amp: 9, cycles: 1.25, dir: -1, curl: 20, w: 2.4, a: 0.5},
  {x: 14, y: 288, len: 260, amp: 10, cycles: 1.15, dir: 1, curl: 18, w: 2.2, a: 0.4},
  {x: 330, y: 168, len: 230, amp: 6, cycles: 1.0, dir: 1, curl: 15, w: 2.0, a: 0.28},
  {x: 470, y: 286, len: 250, amp: 9, cycles: 1.2, dir: -1, curl: 19, w: 2.2, a: 0.38},
  {x: 610, y: 318, len: 200, amp: 6, cycles: 0.95, dir: 1, curl: 15, w: 1.9, a: 0.26},
  {x: 640, y: 232, len: 170, amp: 5, cycles: 0.85, dir: 1, curl: 12, w: 1.8, a: 0.22},
  {x: 900, y: 316, len: 190, amp: 7, cycles: 1.1, dir: -1, curl: 15, w: 2.0, a: 0.32},
  {x: 1160, y: 300, len: 200, amp: 6, cycles: 0.95, dir: -1, curl: 15, w: 1.9, a: 0.3},
]);

/** 云气小花（点缀空处，不和碑额抢地方）。 */
const SKY_CURLS = Object.freeze([
  {x: 250, y: 122, len: 60, amp: 4, cycles: 0.8, dir: 1, curl: 10, w: 1.6, a: 0.3},
  {x: 812, y: 250, len: 58, amp: 4, cycles: 0.9, dir: -1, curl: 9, w: 1.5, a: 0.26},
  {x: 968, y: 190, len: 58, amp: 4, cycles: 0.9, dir: -1, curl: 9, w: 1.5, a: 0.22},
  {x: 398, y: 246, len: 62, amp: 4, cycles: 1.0, dir: 1, curl: 9, w: 1.5, a: 0.24},
  {x: 545, y: 128, len: 64, amp: 4, cycles: 0.9, dir: 1, curl: 10, w: 1.5, a: 0.22},
  {x: 1218, y: 96, len: 54, amp: 3.6, cycles: 0.9, dir: -1, curl: 9, w: 1.4, a: 0.2},
]);

/** 破洞里的云气：墨层里被裁掉，石层里是刻在石头上的云（让洞内不空）。 */
const TEAR_CLOUDS = Object.freeze([
  {x: 726, y: 372, len: 200, amp: 8, cycles: 1.1, dir: 1, curl: 16, w: 2.3, a: 0.5},
  {x: 1012, y: 402, len: 190, amp: 7, cycles: 1.0, dir: -1, curl: 15, w: 2.2, a: 0.46},
  {x: 760, y: 486, len: 160, amp: 6, cycles: 0.9, dir: 1, curl: 13, w: 2.0, a: 0.38},
]);

const LOW_WISPS = Object.freeze([
  {x: 4, y: 798, len: 118, amp: 6, cycles: 1.0, dir: 1, curl: 11, w: 1.9, a: 0.3},
  {x: 36, y: 742, len: 92, amp: 5, cycles: 0.9, dir: 1, curl: 9, w: 1.6, a: 0.22},
  {x: 1178, y: 796, len: 120, amp: 6, cycles: 1.0, dir: -1, curl: 11, w: 1.9, a: 0.3},
  {x: 1236, y: 726, len: 90, amp: 5, cycles: 0.9, dir: -1, curl: 9, w: 1.6, a: 0.22},
  {x: 330, y: 814, len: 118, amp: 4, cycles: 0.8, dir: 1, curl: 10, w: 1.6, a: 0.2},
  {x: 520, y: 786, len: 104, amp: 5, cycles: 0.9, dir: 1, curl: 9, w: 1.6, a: 0.18},
]);

/** 中格（人物之间）的云气：比上格细、更淡，只填空处，不压人物。 */
const HUMAN_CLOUDS = Object.freeze([
  {x: 250, y: 404, len: 190, amp: 6, cycles: 1.0, dir: 1, curl: 14, w: 1.9, a: 0.22},
  {x: 470, y: 466, len: 175, amp: 5, cycles: 0.9, dir: -1, curl: 13, w: 1.8, a: 0.18},
  {x: 60, y: 486, len: 140, amp: 5, cycles: 1.1, dir: 1, curl: 12, w: 1.8, a: 0.2},
  {x: 1210, y: 430, len: 170, amp: 5, cycles: 0.9, dir: 1, curl: 13, w: 1.8, a: 0.2},
  {x: 1080, y: 650, len: 150, amp: 4, cycles: 0.9, dir: -1, curl: 11, w: 1.7, a: 0.16},
  {x: 180, y: 636, len: 160, amp: 5, cycles: 1.0, dir: 1, curl: 12, w: 1.8, a: 0.16},
  {x: 360, y: 700, len: 140, amp: 4, cycles: 0.9, dir: 1, curl: 11, w: 1.7, a: 0.14},
  {x: 40, y: 560, len: 150, amp: 5, cycles: 1.0, dir: 1, curl: 12, w: 1.8, a: 0.18},
  {x: 250, y: 540, len: 170, amp: 5, cycles: 0.9, dir: 1, curl: 12, w: 1.8, a: 0.16},
  {x: 470, y: 560, len: 150, amp: 5, cycles: 1.0, dir: -1, curl: 12, w: 1.7, a: 0.15},
]);

export function humanClouds(c) {
  for (let i = 0; i < HUMAN_CLOUDS.length; i++) {
    scrollBand(c, {...HUMAN_CLOUDS[i], phase: hashUnit(SEED.cloud, i + 120, 1) * 1.4, sides: false});
  }
}

export function skyClouds(c) {
  for (let i = 0; i < SKY_SCROLLS.length; i++) {
    scrollBand(c, {...SKY_SCROLLS[i], phase: hashUnit(SEED.cloud, i, 1) * 1.4});
  }
  for (let i = 0; i < SKY_CURLS.length; i++) {
    scrollBand(c, {...SKY_CURLS[i], phase: hashUnit(SEED.cloud, i + 40, 1) * 1.4, sides: false});
  }
  for (let i = 0; i < LOW_WISPS.length; i++) {
    scrollBand(c, {...LOW_WISPS[i], phase: hashUnit(SEED.cloud, i + 80, 1) * 1.4, sides: false});
  }
  for (let i = 0; i < TEAR_CLOUDS.length; i++) {
    scrollBand(c, {...TEAR_CLOUDS[i], phase: hashUnit(SEED.cloud, i + 160, 1) * 1.4, sides: false});
  }
}

/** 日（含三足乌）与月（含蟾蜍）：同一块石头的两次显影。 */
export function sunMoon(c) {
  const s = LAYOUT.sun;
  const stone = c.isStone;
  // 日轮
  const rim = circlePts(s.x, s.y, s.r, 44);
  if (!stone) {
    c.mass(rim, {face: c.mat.paper, wallW: 0, faceA: 0.9, bevel: 0});
    for (const [a0, a1] of [[0.45, 0.7], [2.42, 2.62], [4.55, 4.78]]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const a = a0 + ((a1 - a0) * i) / 8;
        pts.push({x: s.x + Math.cos(a) * (s.r + 0.6), y: s.y + Math.sin(a) * (s.r + 0.6)});
      }
      c.line(pts, {w: 2.4, color: c.mat.field, a: 0.95});
    }
  } else {
    // 生石上的日轮：凸起的浅石盘 + 深刻边 + 右下投影
    c.mass(rim, {face: c.mat.faceHi, wallW: 2.0, wallA: 0.8, outline: 0.8, bevel: 0.3});
    c.groove(circlePts(s.x, s.y, s.r - 3.2, 40), {w: 1.2, a: 0.55, close: true});
  }
  // 三足乌：盘中剪影（墨层是黑刻，石层是深刻）
  const bx = s.x + 1;
  const by = s.y + 2;
  const bird = {face: stone ? c.mat.paper : c.mat.pit, wallW: 0, faceA: 0.96};
  c.mass([
    {x: bx - 7, y: by + 1}, {x: bx - 4, y: by - 3}, {x: bx + 2, y: by - 3},
    {x: bx + 7, y: by - 1}, {x: bx + 9, y: by + 2}, {x: bx + 5, y: by + 5},
    {x: bx - 3, y: by + 5},
  ], bird);
  c.mass([
    {x: bx + 7, y: by + 1}, {x: bx + 14, y: by + 5}, {x: bx + 12, y: by + 1}, {x: bx + 13, y: by - 2},
  ], bird);
  c.mass(circlePts(bx - 10, by - 5, 3.6, 12), bird);
  c.mass([{x: bx - 13, y: by - 7}, {x: bx - 19, y: by - 5.2}, {x: bx - 13, y: by - 3.4}], bird);
  c.mass([
    {x: bx - 2, y: by - 2}, {x: bx + 1, y: by - 11}, {x: bx + 6, y: by - 8},
    {x: bx + 5, y: by - 1}, {x: bx + 2, y: by + 1},
  ], bird);
  c.line([{x: bx + 1, y: by - 8}, {x: bx + 4, y: by - 2}], {w: 1.1, color: stone ? c.mat.faceHi : c.mat.paper, a: 0.85});
  c.line([{x: bx + 3, y: by - 6}, {x: bx + 5, y: by - 3}], {w: 0.9, color: stone ? c.mat.faceHi : c.mat.paper, a: 0.65});
  for (let i = 0; i < 3; i++) {
    const lx = bx - 5 + i * 4.2;
    c.line([{x: lx, y: by + 5}, {x: lx - 1, y: by + 9.2}], {w: 1.4, color: stone ? c.mat.paper : c.mat.pit, a: 0.95});
    c.line([{x: lx - 3, y: by + 10}, {x: lx - 1, y: by + 9.2}, {x: lx + 1.2, y: by + 10}], {w: 1.1, color: stone ? c.mat.paper : c.mat.pit, a: 0.9});
  }
  c.g.save();
  c.g.fillStyle = stone ? c.mat.faceHi : c.mat.paper;
  c.g.globalAlpha = 0.9;
  c.g.beginPath();
  c.g.arc(bx - 11, by - 6, 1.15, 0, TAU);
  c.g.fill();
  c.g.restore();

  // 月：一道外弧 + 一道内弧 + 蟾蜍
  const m = LAYOUT.moon;
  const outer = [];
  for (let i = 0; i <= 26; i++) {
    const a = -1.15 + (i / 26) * 2.3;
    outer.push({x: m.x + Math.cos(a) * m.r, y: m.y - Math.sin(a) * m.r * 0.96});
  }
  c.line(outer, {w: stone ? 2.6 : 2.0, a: 0.72});
  const inner = [];
  for (let i = 0; i <= 18; i++) {
    const a = -0.95 + (i / 18) * 1.9;
    inner.push({x: m.x + 9 + Math.cos(a) * (m.r - 7), y: m.y - Math.sin(a) * (m.r - 7) * 0.92});
  }
  c.line(inner, {w: 1.4, a: 0.5});
  const tx = m.x + 1;
  const ty = m.y + 3;
  c.line([
    {x: tx - 8, y: ty}, {x: tx - 4, y: ty - 5}, {x: tx + 4, y: ty - 4}, {x: tx + 8, y: ty + 1}, {x: tx - 2, y: ty + 5},
  ], {w: 1.2, a: 0.45});
}

/** 绳纹带：两条交错的绞线 + 上下边线。 */
export function ropeBand(c) {
  const {y0, y1} = LAYOUT.rope;
  const mid = (y0 + y1) / 2;
  c.line([{x: -6, y: y0}, {x: 1506, y: y0}], {w: 1.6, a: 0.5});
  c.line([{x: -6, y: y1}, {x: 1506, y: y1}], {w: 1.6, a: 0.5});
  for (let k = 0; k < 2; k++) {
    const pts = [];
    for (let i = 0; i <= 320; i++) {
      const x = -6 + (i / 320) * 1512;
      pts.push({x, y: mid + Math.sin((x / 16) * Math.PI + k * Math.PI) * 4.4});
    }
    c.line(pts, {w: 1.5, color: k ? c.mat.paperDim : c.mat.paper, a: k ? 0.42 : 0.62});
  }
}

/** 菱格纹带（上石框）。 */
export function lozengeBand(c, box) {
  const {y0, y1} = box;
  const mid = (y0 + y1) / 2;
  const cell = 34;
  c.line([{x: -6, y: y0}, {x: 1506, y: y0}], {w: 1.4, a: 0.5});
  c.line([{x: -6, y: y1}, {x: 1506, y: y1}], {w: 1.4, a: 0.5});
  for (let i = -1; i < 1500 / cell + 1; i++) {
    const x = i * cell;
    const r = cell * 0.42;
    c.line([
      {x, y: mid}, {x: x + r, y: y0 + 3}, {x: x + r * 2, y: mid}, {x: x + r, y: y1 - 3}, {x, y: mid},
    ], {w: 1.2, a: 0.42});
    if (i % 2 === 0) {
      c.g.save();
      c.g.globalAlpha *= 0.5;
      c.g.fillStyle = c.mat.paperDim;
      c.g.beginPath();
      c.g.arc(x + r, mid, 1.5, 0, TAU);
      c.g.fill();
      c.g.restore();
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = 10 + hashUnit(SEED.border, i, 1) * 1480;
    const y = y0 + 4 + hashUnit(SEED.border, i, 2) * (y1 - y0 - 8);
    if (hashUnit(SEED.border, i, 3) > 0.55) {
      c.line([{x, y}, {x: x + 2.6, y: y + 1.4}], {w: 0.9, a: 0.22});
    }
  }
}

/** 连弧纹带（下石框）。 */
export function arcBand(c, box) {
  const {y0, y1} = box;
  const mid = (y0 + y1) / 2;
  const r = (y1 - y0) * 0.42;
  c.line([{x: -6, y: y0}, {x: 1506, y: y0}], {w: 1.4, a: 0.46});
  c.line([{x: -6, y: y1}, {x: 1506, y: y1}], {w: 1.4, a: 0.46});
  const step = r * 2;
  for (let i = -1; i < 1500 / step + 1; i++) {
    const cx = i * step;
    const pts = [];
    for (let k = 0; k <= 14; k++) {
      const a = Math.PI + (k / 14) * Math.PI;
      pts.push({x: cx + Math.cos(a) * r, y: mid - Math.sin(a) * r * 0.9});
    }
    c.line(pts, {w: 1.3, a: 0.4});
  }
  for (let i = 0; i < 40; i++) {
    const x = 14 + hashUnit(SEED.border, i + 90, 1) * 1472;
    const y = y0 + 3 + hashUnit(SEED.border, i + 90, 2) * (y1 - y0 - 6);
    c.line([{x, y}, {x: x + 3, y: y - 2}], {w: 0.9, a: 0.2});
  }
}

/** 地纹（840 一线以下）：地线刻槽 + 斜线 + 草/碎石。 */
export function earthBand(c) {
  const {y0, y1} = LAYOUT.earth;
  // 地线：全幅严格 840（接缝区也是这一条）。断口是石崩，不是虚线。
  const segs = [
    [{x: -8, y: y0}, {x: 232, y: y0}],
    [{x: 244, y: y0}, {x: 900, y: y0}],
    [{x: 912, y: y0}, {x: 1508, y: y0}],
  ];
  for (const seg of segs) c.line(seg, {w: 2.8, a: 0.84});
  c.line([{x: -8, y: y0 + 2.8}, {x: 1508, y: y0 + 2.8}], {w: 1.0, a: 0.28});
  // 斜线地纹，越往下越淡
  for (let i = 0; i < 66; i++) {
    const x = -30 + i * 24;
    c.line([{x, y: y0 + 7}, {x: x + 38, y: y1 - 4}], {w: 1.1, a: 0.18 + 0.13 * hashUnit(SEED.ground, i, 1)});
  }
  // 地纹里的草与碎石
  for (let i = 0; i < 16; i++) {
    const x = 40 + hashUnit(SEED.ground, i + 30, 1) * 1420;
    const h = 9 + hashUnit(SEED.ground, i + 30, 2) * 12;
    const lean = (hashUnit(SEED.ground, i + 30, 3) - 0.5) * 8;
    c.line([{x, y: y1 - 6}, {x: x + lean * 0.4, y: y1 - 6 - h * 0.55}, {x: x + lean, y: y1 - 6 - h}], {w: 1.1, a: 0.26});
    c.line([{x: x + lean * 0.4, y: y1 - 6 - h * 0.5}, {x: x + lean * 0.4 + 5, y: y1 - 6 - h * 0.75}], {w: 0.9, a: 0.2});
  }
  for (let i = 0; i < 26; i++) {
    const x = hashUnit(SEED.ground, i + 70, 1) * 1500;
    const y = y0 + 6 + hashUnit(SEED.ground, i + 70, 2) * (y1 - y0 - 12);
    c.line([{x, y}, {x: x + 3.2, y: y + 1.2}], {w: 0.9, a: 0.16 + 0.14 * hashUnit(SEED.ground, i + 70, 4)});
  }
  c.line([{x: -8, y: y1}, {x: 1508, y: y1}], {w: 1.5, a: 0.44});
}

/** 底边（952–992）：几排凿点与一条细线。 */
export function footBand(c) {
  const {y0, y1} = LAYOUT.foot;
  c.line([{x: -8, y: y1}, {x: 1508, y: y1}], {w: 1.6, a: 0.55});
  for (let i = 0; i < 58; i++) {
    const x = 6 + hashUnit(SEED.border, i + 140, 1) * 1488;
    const y = y0 + 8 + hashUnit(SEED.border, i + 140, 2) * (y1 - y0 - 14);
    c.line([{x, y}, {x: x + 3 + hashUnit(SEED.border, i + 140, 3) * 5, y: y - 1.2}], {w: 0.9, a: 0.14 + 0.16 * hashUnit(SEED.border, i + 140, 4)});
  }
}

/**
 * 铃声云纹：三圈阴刻声纹（从车铃向外）。
 * rings: [{r, a}]；每圈一条主弧 + 一道弱回响，跨度约 190°。
 */
export function bellRings(c, cx, cy, rings) {
  // 声纹朝车头方向荡开（右），再加一小段回响（左上）；不是闭合的圆，免得读成靶心
  const spans = [[-0.98, -0.06], [0.1, 0.92], [2.34, 3.0]];
  for (let i = 0; i < rings.length; i++) {
    const {r, a} = rings[i];
    if (r <= 4 || a <= 0.01) continue;
    for (let k = 0; k < 2; k++) {
      const rr = r + k * 2.8;
      for (let s = 0; s < spans.length; s++) {
        const [a0, a1] = spans[s];
        const pts = [];
        const n = Math.max(8, Math.round(Math.abs(a1 - a0) * rr * 0.11));
        for (let j = 0; j <= n; j++) {
          const ang = a0 + ((a1 - a0) * j) / n;
          pts.push({x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr});
        }
        c.line(pts, {
          w: k === 0 ? 1.7 : 0.9,
          color: k === 0 ? c.mat.paper : c.mat.paperDim,
          a: Math.min(1, a * (k === 0 ? 1.25 : 0.4) * (s === 2 ? 0.7 : 1)),
        });
      }
    }
  }
}

/** 石面上的拓包大斑（只用于静态层）。 */
export function rubPatches(c) {
  for (let i = 0; i < 30; i++) {
    const x = hashUnit(SEED.rub, i, 1) * 1500;
    const y = hashUnit(SEED.rub, i, 2) * 1000;
    const r = 50 + hashUnit(SEED.rub, i, 3) * 190;
    const light = hashUnit(SEED.rub, i, 4) > 0.5;
    c.puff(x, y, r, light ? c.mat.faceHi : c.mat.pit, light ? 0.045 : 0.07);
  }
}

export default {
  scrollPts, scrollBand, skyClouds, humanClouds, sunMoon, ropeBand, lozengeBand, arcBand,
  earthBand, footBand, bellRings, rubPatches,
};
