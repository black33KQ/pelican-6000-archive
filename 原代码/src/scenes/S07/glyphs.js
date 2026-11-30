// S07 · 象形字汇：抄本的字不是字体，是"主符 + 附符 + 系数"的三个零件。
//
// 每个 sign 都写成 (g, box, o) => void，box = {x, y, w, h}（面板单位），
// 内部用 P(u,v) 归一化到 0..1，于是同一枚符可以画成 30 单位也可以画成 130 单位。
//
// 零件清单：
//   cartouche  字格（圆角双线 + 四角小结）
//   signKin    日/四瓣花          signIk    T 形风符
//   signShell  贝壳（零）         signEye   杏仁眼
//   signMaize  玉米               signMacaw 鹦鹉头
//   signCurl   卷云               signStep  阶梯回纹
//   signKan    十字四方           signCauac 地符
//   signTooth  齿带               signWater 水纹
//   signStar   星                 signBead  玉珠串
//   numeral    点横数字（0..19，含进位动画）
//   daySign    20 枚日符（历法轮）
// 纯函数；每枚符的抖动只走 hashUnit(seed, i, j)。

import {BLUE, INK, JADE, OCHRE, PAPER, RED} from './palette.js';
import {
  at, circlePts, clamp01, fill, fillRect, hashUnit, lerp, poly, roundRectPts, segs, stroke,
  withAlpha,
} from './geo.js';

const P = (box, u, v) => ({x: box.x + u * box.w, y: box.y + v * box.h});

/** 字格：圆角双线（炭黑粗 + 朱红细）+ 四角小结 + 可选的"梳齿"。 */
export function cartouche(g, box, o = {}) {
  const r = o.r ?? Math.min(box.w, box.h) * 0.12;
  const seed = o.seed ?? 'cart';
  const ground = o.ground ?? null;
  const ring = roundRectPts(box.x, box.y, box.w, box.h, r, 2);
  if (ground) {
    fill(g, ring, ground.fill, ground.alpha ?? 0.2);
  }
  stroke(g, ring, o.w ?? 1.5, INK.base, o.ink ?? 0.78, true);
  if (o.inner !== false) {
    const inset = o.inset ?? Math.min(box.w, box.h) * 0.05;
    const ring2 = roundRectPts(box.x + inset, box.y + inset, box.w - inset * 2, box.h - inset * 2, r * 0.8, 2);
    stroke(g, ring2, o.w2 ?? 0.85, RED.base, o.red ?? 0.62, true);
  }
  // 四角小结：每角一组 L 形三笔（抄本字格的"绳结"）
  const k = Math.min(box.w, box.h) * 0.13;
  const c = [];
  const corners = [
    [box.x + 3, box.y + 3, 1, 1],
    [box.x + box.w - 3, box.y + 3, -1, 1],
    [box.x + 3, box.y + box.h - 3, 1, -1],
    [box.x + box.w - 3, box.y + box.h - 3, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    c.push([cx, cy, cx + k * sx, cy]);
    c.push([cx, cy, cx, cy + k * sy]);
    c.push([cx + k * sx * 0.45, cy + k * sy * 0.45, cx + k * sx, cy + k * sy * 0.45]);
  }
  segs(g, c, 0.8, RED.base, 0.42);
  if (o.comb) {
    const n = o.comb;
    const list = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = box.x + u * box.w;
      list.push([x, box.y - 3.2, x, box.y - 0.4]);
    }
    segs(g, list, 0.75, RED.base, 0.5);
  }
  if (hashUnit(seed, 3, 9) < 0.4) {
    // 一枚颜料剥落的小孔
    const hx = box.x + box.w * (0.15 + 0.7 * hashUnit(seed, 4, 2));
    const hy = box.y + box.h * (0.15 + 0.7 * hashUnit(seed, 5, 3));
    fill(g, circlePts(hx, hy, 1.3 + hashUnit(seed, 6, 1) * 1.7, 7), PAPER.bright, 0.5);
  }
}

// ---------------------------------------------------------------------------
// 主符
// ---------------------------------------------------------------------------
export function signKin(g, box, o = {}) {
  const s = o.seed ?? 'kin';
  const c = P(box, 0.5, 0.5);
  const r = Math.min(box.w, box.h) * 0.22;
  // 四瓣花
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (o.rot ?? 0.39);
    const p = {x: c.x + Math.cos(a) * r * 1.12, y: c.y + Math.sin(a) * r * 1.12};
    fill(g, circlePts(p.x, p.y, r * 0.62, 10), i % 2 ? RED.base : RED.light, o.alpha ?? 0.72);
    stroke(g, circlePts(p.x, p.y, r * 0.62, 10), 0.7, INK.base, 0.55, true);
  }
  fill(g, circlePts(c.x, c.y, r * 0.82, 14), PAPER.bright, 0.9);
  stroke(g, circlePts(c.x, c.y, r * 0.82, 14), 1.1, INK.base, 0.8, true);
  fill(g, circlePts(c.x, c.y, r * 0.34, 10), INK.base, 0.85);
  if (o.tick !== false) {
    const list = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.39 + Math.PI / 4;
      list.push([c.x + Math.cos(a) * r * 1.85, c.y + Math.sin(a) * r * 1.85,
        c.x + Math.cos(a) * r * 1.5, c.y + Math.sin(a) * r * 1.5]);
    }
    segs(g, list, 1.0, INK.base, 0.5 + 0.1 * hashUnit(s, 1, 1));
  }
}

export function signIk(g, box, o = {}) {
  const t = 0.18;
  const pts = [
    P(box, 0.5 - t, 0.18), P(box, 0.5 + t, 0.18), P(box, 0.5 + t, 0.48),
    P(box, 0.84, 0.48), P(box, 0.84, 0.64), P(box, 0.5 + t, 0.64),
    P(box, 0.5 + t, 0.86), P(box, 0.5 - t, 0.86), P(box, 0.5 - t, 0.64),
    P(box, 0.16, 0.64), P(box, 0.16, 0.48), P(box, 0.5 - t, 0.48),
  ];
  fill(g, pts, o.color ?? BLUE.base, o.alpha ?? 0.5);
  stroke(g, pts, 1.0, INK.base, 0.7, true);
  const h = P(box, 0.5, 0.24);
  stroke(g, circlePts(h.x, h.y, Math.min(box.w, box.h) * 0.055, 8), 0.7, RED.base, 0.6, true);
}

export function signShell(g, box, o = {}) {
  const s = o.seed ?? 'shell';
  const cx = box.x + box.w * 0.5;
  const y = box.y + box.h * 0.56;
  const rw = box.w * 0.34;
  const rh = box.h * 0.26;
  // 三瓣 + 底栏：零
  for (let i = -1; i <= 1; i++) {
    const p = {x: cx + i * rw * 0.62, y: y + Math.abs(i) * rh * 0.16};
    fill(g, circlePts(p.x, p.y, rh, 12), PAPER.bright, 0.85);
    stroke(g, circlePts(p.x, p.y, rh, 12), 1.0, INK.base, 0.72, true);
    const d = circlePts(p.x, p.y + rh * 0.2, rh * 0.34, 8);
    stroke(g, d, 0.6, RED.base, 0.55, true);
  }
  const bar = [
    P(box, 0.24, 0.74), P(box, 0.76, 0.74), P(box, 0.76, 0.8), P(box, 0.24, 0.8),
  ];
  fill(g, bar, RED.base, 0.5);
  stroke(g, bar, 0.9, INK.base, 0.7, true);
  if (hashUnit(s, 2, 3) > 0.45) {
    const d = P(box, 0.5, 0.2);
    fill(g, circlePts(d.x, d.y, Math.min(box.w, box.h) * 0.045, 8), RED.base, 0.7);
  }
}

export function signEye(g, box, o = {}) {
  const c = P(box, 0.5, 0.5);
  const rx = box.w * 0.36;
  const ry = box.h * 0.22;
  const up = [];
  const dn = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const x = c.x - rx + u * rx * 2;
    const k = Math.sin(u * Math.PI);
    up.push({x, y: c.y - ry * k * 1.05});
    dn.push({x, y: c.y + ry * k * 0.8});
  }
  const almond = up.concat(dn.reverse());
  fill(g, almond, PAPER.bright, 0.95);
  stroke(g, almond, 1.2, INK.base, 0.82, true);
  fill(g, circlePts(c.x + rx * 0.06, c.y, ry * 0.72, 10), INK.base, 0.9);
  stroke(g, circlePts(c.x + rx * 0.06, c.y, ry * 0.72, 10), 0.5, RED.base, 0.7, true);
  // 眼角卷
  stroke(g, circlePts(c.x - rx * 1.02, c.y, ry * 0.34, 7), 0.6, INK.base, 0.6, true);
  // 上睑三根
  const lashes = [];
  for (let i = 0; i < 3; i++) {
    const u = 0.28 + i * 0.22;
    lashes.push([c.x - rx + u * rx * 2, c.y - ry * 1.02, c.x - rx + u * rx * 2 - 1.4, c.y - ry * 1.5]);
  }
  segs(g, lashes, 0.7, INK.base, 0.55);
}

export function signMaize(g, box, o = {}) {
  const s = o.seed ?? 'maize';
  const cx = box.x + box.w * 0.5;
  const cob = [
    {x: cx - box.w * 0.11, y: box.y + box.h * 0.22},
    {x: cx + box.w * 0.11, y: box.y + box.h * 0.22},
    {x: cx + box.w * 0.13, y: box.y + box.h * 0.7},
    {x: cx - box.w * 0.13, y: box.y + box.h * 0.7},
  ];
  fill(g, cob, OCHRE.light, 0.8);
  stroke(g, cob, 1.0, INK.base, 0.78, true);
  const ker = [];
  for (let r = 0; r < 3; r++) {
    for (let cc = 0; cc < 2; cc++) {
      ker.push({x: cx + (cc - 0.5) * box.w * 0.09, y: box.y + box.h * (0.33 + r * 0.13)});
    }
  }
  for (const k of ker) {
    fill(g, circlePts(k.x, k.y, Math.min(box.w, box.h) * 0.028, 6), OCHRE.deep, 0.55);
  }
  // 两片叶：从底部往外撇
  for (const dir of [-1, 1]) {
    const leaf = [
      {x: cx, y: box.y + box.h * 0.66},
      {x: cx + dir * box.w * 0.3, y: box.y + box.h * 0.52},
      {x: cx + dir * box.w * 0.38, y: box.y + box.h * 0.78},
      {x: cx + dir * box.w * 0.16, y: box.y + box.h * 0.88},
    ];
    fill(g, leaf, JADE.base, 0.42);
    stroke(g, leaf, 0.9, INK.base, 0.66, true);
  }
  const tas = [];
  for (let i = 0; i < 3; i++) {
    const u = 0.3 + i * 0.2;
    tas.push([cx - box.w * 0.06, box.y + box.h * 0.2 - 2, cx + (u - 0.5) * box.w * 0.2, box.y + box.h * 0.12]);
  }
  segs(g, tas, 0.75, RED.base, 0.5 + 0.1 * hashUnit(s, 1, 4));
}

export function signMacaw(g, box, o = {}) {
  const c = P(box, 0.54, 0.5);
  const r = Math.min(box.w, box.h) * 0.3;
  fill(g, circlePts(c.x, c.y, r, 16), BLUE.base, 0.42);
  stroke(g, circlePts(c.x, c.y, r, 16), 1.1, INK.base, 0.78, true);
  // 钩喙
  const beak = [
    {x: c.x + r * 0.5, y: c.y - r * 0.22},
    {x: c.x + r * 1.28, y: c.y - r * 0.06},
    {x: c.x + r * 1.05, y: c.y + r * 0.34},
    {x: c.x + r * 0.55, y: c.y + r * 0.3},
  ];
  fill(g, beak, OCHRE.base, 0.72);
  stroke(g, beak, 0.95, INK.base, 0.8, true);
  // 眼
  fill(g, circlePts(c.x + r * 0.16, c.y - r * 0.3, r * 0.17, 8), PAPER.bright, 0.9);
  stroke(g, circlePts(c.x + r * 0.16, c.y - r * 0.3, r * 0.17, 8), 0.7, INK.base, 0.8, true);
  fill(g, circlePts(c.x + r * 0.16, c.y - r * 0.3, r * 0.07, 6), INK.base, 0.9);
  // 冠羽三根
  const cr = [];
  for (let i = 0; i < 3; i++) {
    const a = -2.4 + i * 0.35;
    cr.push([c.x + Math.cos(a) * r * 0.8, c.y + Math.sin(a) * r * 0.8,
      c.x + Math.cos(a) * r * 1.3, c.y + Math.sin(a) * r * 1.3]);
  }
  segs(g, cr, 0.9, RED.base, 0.6);
}

export function signCurl(g, box, o = {}) {
  const c = P(box, 0.5, 0.52);
  const r = Math.min(box.w, box.h) * 0.26;
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const u = i / 26;
    const a = u * Math.PI * 3.4 + (o.rot ?? 0.6);
    const rr = r * (0.18 + 0.82 * u);
    pts.push({x: c.x + Math.cos(a) * rr * 1.05, y: c.y + Math.sin(a) * rr * 0.86});
  }
  stroke(g, pts, o.w ?? 1.6, INK.base, 0.75);
  stroke(g, pts.map((p) => ({x: p.x + 0.9, y: p.y + 0.8})), 0.7, RED.base, 0.35);
  if (o.dot !== false) {
    fill(g, circlePts(c.x - r * 0.1, c.y, Math.min(box.w, box.h) * 0.05, 8), RED.base, 0.6);
  }
}

export function signStep(g, box, o = {}) {
  const x0 = box.x + box.w * 0.16;
  const x1 = box.x + box.w * 0.84;
  const y0 = box.y + box.h * 0.3;
  const y1 = box.y + box.h * 0.72;
  const q = (x1 - x0) / 3;
  const pts = [
    {x: x0, y: y1}, {x: x0, y: y0}, {x: x0 + q, y: y0}, {x: x0 + q, y: y1 - (y1 - y0) * 0.35},
    {x: x0 + q * 1.6, y: y1 - (y1 - y0) * 0.35}, {x: x0 + q * 1.6, y: y0 + (y1 - y0) * 0.2},
    {x: x1, y: y0 + (y1 - y0) * 0.2}, {x: x1, y: y1},
  ];
  stroke(g, pts, o.w ?? 1.5, o.color ?? INK.base, 0.72);
  if (o.fillGround) fill(g, timesFour(pts, y1), o.fillGround, 0.3);
}

function timesFour(pts, baseY) {
  // 把一条折线封成"到底边"的形状（回纹的底色块）
  const first = pts[0];
  const last = pts[pts.length - 1];
  return [{x: first.x, y: baseY}].concat(pts, [{x: last.x, y: baseY}]);
}

export function signKan(g, box, o = {}) {
  const c = P(box, 0.5, 0.5);
  const a = Math.min(box.w, box.h) * 0.34;
  const cross = [
    {x: c.x - a * 0.22, y: c.y - a}, {x: c.x + a * 0.22, y: c.y - a},
    {x: c.x + a * 0.22, y: c.y - a * 0.22}, {x: c.x + a, y: c.y - a * 0.22},
    {x: c.x + a, y: c.y + a * 0.22}, {x: c.x + a * 0.22, y: c.y + a * 0.22},
    {x: c.x + a * 0.22, y: c.y + a}, {x: c.x - a * 0.22, y: c.y + a},
    {x: c.x - a * 0.22, y: c.y + a * 0.22}, {x: c.x - a, y: c.y + a * 0.22},
    {x: c.x - a, y: c.y - a * 0.22}, {x: c.x - a * 0.22, y: c.y - a * 0.22},
  ];
  fill(g, cross, o.color ?? BLUE.base, o.alpha ?? 0.42);
  stroke(g, cross, 1.0, INK.base, 0.72, true);
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI / 2 + Math.PI / 4;
    const p = {x: c.x + Math.cos(ang) * a * 1.28, y: c.y + Math.sin(ang) * a * 1.28};
    fill(g, circlePts(p.x, p.y, a * 0.1, 6), RED.base, 0.6);
  }
}

export function signCauac(g, box, o = {}) {
  const s = o.seed ?? 'cauac';
  const y = box.y + box.h * 0.42;
  const r = Math.min(box.w, box.h) * 0.18;
  for (let i = -1; i <= 1; i++) {
    const p = {x: box.x + box.w * 0.5 + i * r * 1.15, y: y + (i === 0 ? -r * 0.42 : 0)};
    fill(g, circlePts(p.x, p.y, r * (i === 0 ? 1.1 : 0.86), 12), OCHRE.base, 0.5);
    stroke(g, circlePts(p.x, p.y, r * (i === 0 ? 1.1 : 0.86), 12), 0.95, INK.base, 0.7, true);
  }
  const bar = [
    {x: box.x + box.w * 0.26, y: box.y + box.h * 0.7},
    {x: box.x + box.w * 0.74, y: box.y + box.h * 0.7},
    {x: box.x + box.w * 0.74, y: box.y + box.h * 0.77},
    {x: box.x + box.w * 0.26, y: box.y + box.h * 0.77},
  ];
  fill(g, bar, INK.base, 0.6);
  const d = [];
  for (let i = 0; i < 3; i++) {
    d.push({x: box.x + box.w * (0.34 + i * 0.16), y: box.y + box.h * 0.84});
  }
  for (const p of d) fill(g, circlePts(p.x, p.y, r * 0.16, 5), RED.base, 0.5 + 0.12 * hashUnit(s, 1, 1));
}

export function signTooth(g, box, o = {}) {
  const teeth = [];
  const n = o.n ?? 4;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    teeth.push([
      P(box, u - 0.055, 0.3), P(box, u + 0.055, 0.3), P(box, u + 0.0, 0.62),
    ]);
  }
  for (const t of teeth) {
    fill(g, t, PAPER.bright, 0.9);
    stroke(g, t, 0.8, INK.base, 0.7, true);
  }
  const list = [
    [box.x + box.w * 0.2, box.y + box.h * 0.2, box.x + box.w * 0.8, box.y + box.h * 0.2],
    [box.x + box.w * 0.2, box.y + box.h * 0.7, box.x + box.w * 0.8, box.y + box.h * 0.7],
  ];
  segs(g, list, 1.2, RED.base, 0.45);
}

export function signWater(g, box, o = {}) {
  const pts = [];
  const y = box.y + box.h * 0.52;
  const w = box.w * 0.8;
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    pts.push({x: box.x + box.w * 0.1 + u * w, y: y + Math.sin(u * Math.PI * 3) * box.h * 0.14});
  }
  stroke(g, pts, o.w ?? 1.3, BLUE.deep, 0.6);
  const drops = [];
  for (let i = 0; i < 3; i++) {
    drops.push([box.x + box.w * (0.24 + i * 0.26), box.y + box.h * 0.28, box.x + box.w * (0.24 + i * 0.26) - 1.2, box.y + box.h * 0.36]);
  }
  segs(g, drops, 0.8, BLUE.base, 0.5);
}

export function signStar(g, box, o = {}) {
  const c = P(box, 0.5, 0.5);
  const r = Math.min(box.w, box.h) * 0.4;
  const q = r * 0.32;
  const star = [
    {x: c.x, y: c.y - r}, {x: c.x + q, y: c.y - q}, {x: c.x + r, y: c.y},
    {x: c.x + q, y: c.y + q}, {x: c.x, y: c.y + r}, {x: c.x - q, y: c.y + q},
    {x: c.x - r, y: c.y}, {x: c.x - q, y: c.y - q},
  ];
  fill(g, star, o.color ?? PAPER.bright, o.alpha ?? 0.9);
  stroke(g, star, o.w ?? 0.9, INK.base, 0.62, true);
}

export function signBead(g, box) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const p = P(box, 0.24 + i * 0.26, 0.5);
    fill(g, circlePts(p.x, p.y, Math.min(box.w, box.h) * 0.12, 8), JADE.base, 0.6);
    stroke(g, circlePts(p.x, p.y, Math.min(box.w, box.h) * 0.12, 8), 0.7, INK.base, 0.6, true);
  }
  const bar = [[box.x + box.w * 0.14, box.y + box.h * 0.28, box.x + box.w * 0.86, box.y + box.h * 0.28]];
  segs(g, bar, 0.8, RED.base, 0.5);
}

// ---------------------------------------------------------------------------
// 点横数字
// ---------------------------------------------------------------------------
/** 点与横的排布（以 unit 为格；返回相对坐标与尺寸）。 */
export function numeralLayout(n, unit) {
  const dots = [];
  if (n <= 0) return {dots, bars: 0, shell: true};
  const rest = n % 5;
  const bars = Math.floor(n / 5);
  if (rest === 1) dots.push({u: 0, v: -0.62});
  else if (rest === 2) {
    dots.push({u: -0.52, v: -0.62});
    dots.push({u: 0.52, v: -0.62});
  } else if (rest === 3) {
    dots.push({u: -0.52, v: -0.72});
    dots.push({u: 0.52, v: -0.72});
    dots.push({u: 0, v: -0.12});
  } else if (rest === 4) {
    dots.push({u: -0.52, v: -0.72});
    dots.push({u: 0.52, v: -0.72});
    dots.push({u: -0.52, v: -0.12});
    dots.push({u: 0.52, v: -0.12});
  }
  return {dots, bars, shell: false, unit};
}

/** 一枚点（朱红实心 + 墨边 + 一点"积色"）。 */
export function dot(g, cx, cy, r, alpha = 1, o = {}) {
  if (alpha <= 0.01) return;
  fill(g, circlePts(cx, cy, r * (o.scale ?? 1), 12), o.color ?? RED.base, alpha);
  stroke(g, circlePts(cx, cy, r * (o.scale ?? 1), 12), 1.1, INK.base, 0.6 * alpha, true);
  fill(g, circlePts(cx - r * 0.22, cy - r * 0.26, r * 0.24, 6), RED.deep, 0.28 * alpha);
}

/** 一横（两端略收、上边一道亮朱）。 */
export function bar(g, cx, cy, w, h, alpha = 1, o = {}) {
  if (alpha <= 0.01) return;
  const k = o.scaleX ?? 1;
  const hw = (w * k) / 2;
  const pts = [
    {x: cx - hw, y: cy - h / 2 + 1.2}, {x: cx + hw, y: cy - h / 2},
    {x: cx + hw, y: cy + h / 2}, {x: cx - hw, y: cy + h / 2 - 1.2},
  ];
  fill(g, pts, o.color ?? RED.base, alpha);
  stroke(g, pts, 1.2, INK.base, 0.66 * alpha, true);
  if (o.light !== false) {
    const hi = [{x: cx - hw * 0.94, y: cy - h / 2 + 1.6}, {x: cx + hw * 0.94, y: cy - h / 2 + 0.4}];
    segs(g, [[hi[0].x, hi[0].y, hi[1].x, hi[1].y]], 1.3, RED.light, 0.5 * alpha);
  }
}

/**
 * 动态数字：由 float 的圈数（lapF）决定，含"四点进位成一横"的动画。
 * o = {unit, dotR, barW, barH, seed}
 */
export function numeralDynamic(g, cx, cy, lapF, o = {}) {
  const unit = o.unit ?? 34;
  const dotR = o.dotR ?? unit * 0.36;
  const barW = o.barW ?? unit * 4.6;
  const barH = o.barH ?? unit * 0.7;
  const f = Math.max(0, lapF);
  const n = Math.min(19, Math.floor(f + 1e-6));
  const frac = clamp01(f - n);
  const colDot = o.color ?? RED.base;

  if (n === 0) {
    const box = {x: cx - unit * 1.4, y: cy - unit * 1.2, w: unit * 2.8, h: unit * 2.4};
    signShell(g, box, {seed: (o.seed ?? 'num') + ':shell'});
    return 'shell';
  }

  const bars = Math.floor(n / 5);
  const rest = n % 5;
  const layout = numeralLayout(rest, unit);

  // 进位动画：n === 5 且 frac < 0.42 —— 四点向中心收、横从中心长出
  const carry = n === 5 && frac < 0.42;
  const carryU = carry ? clamp01(frac / 0.42) : 1;

  if (bars > 0) {
    for (let b = 0; b < bars; b++) {
      const by = cy + unit * 0.62 + b * (barH + unit * 0.34);
      if (carry) {
        bar(g, cx, cy + unit * 0.62, barW, barH, 0.25 + 0.75 * clamp01(carryU * 1.4), {
          scaleX: 0.3 + 0.7 * carryU, color: colDot,
        });
        // 收拢中的四个点（在横的位置上方聚成一团）
        const gather = 1 - clamp01(carryU * 1.15);
        if (gather > 0.01) {
          const pos = numeralLayout(4, unit);
          for (let i = 0; i < 4; i++) {
            const d = pos.dots[i];
            const px = cx + d.u * unit * gather;
            const py = cy + (unit * 0.62 - 0.55 * unit) + d.v * unit * gather * 0.5;
            dot(g, px, py, dotR * (0.65 + 0.35 * gather), 0.85 * gather, {color: colDot});
          }
        }
      } else {
        bar(g, cx, by, barW, barH, 0.95, {color: colDot});
      }
    }
  }

  for (const d of layout.dots) {
    if (carry) break;
    const px = cx + d.u * unit;
    const py = cy + d.v * unit;
    dot(g, px, py, dotR, 0.95, {color: colDot});
  }

  // n === 4 时的"待落横"：第 5 圈还没到，那一横只在纸上留一道极淡的底稿。
  // （freeze 帧刚好落在这里：四点已满，横将出未出——是这一版版块的"钩子"。）
  if (n === 4) {
    const pend = 0.1 + 0.55 * frac;
    bar(g, cx, cy + unit * 0.62, barW * (0.4 + 0.55 * frac), barH, pend * 0.16, {color: RED.base, light: false});
    segs(g, [[cx - barW * 0.42, cy + unit * 0.62, cx + barW * 0.42, cy + unit * 0.62]], 0.8, INK.base, pend * 0.3);
  }
  return n;
}

/**
 * 定数数字：把 0..19 写成"点横"，**底边**对齐 baseY（最下面一条横的下缘）。
 * 与 numeralDynamic 的区别：这个不随时间动，专给长纪年这种"读数是死的"地方用。
 * 0 → 贝壳（玛雅人的零）。
 * o = {unit, barW, barH, dotR, color, alpha, seed}
 */
export function numeralFixed(g, cx, baseY, n, o = {}) {
  const unit = o.unit ?? 8;
  const barW = o.barW ?? unit * 5.0;
  const barH = o.barH ?? unit * 0.7;
  const dotR = o.dotR ?? unit * 0.9;
  const color = o.color ?? RED.base;
  const alpha = o.alpha ?? 0.9;
  const v = Math.max(0, Math.min(19, Math.round(n)));
  if (v === 0) {
    signShell(g, {x: cx - barW * 0.46, y: baseY - barH * 2.9, w: barW * 0.92, h: barH * 2.7},
      {seed: (o.seed ?? 'num') + ':shell'});
    return;
  }
  const bars = Math.floor(v / 5);
  const rest = v % 5;
  let cy = baseY - barH * 0.5;
  for (let b = 0; b < bars; b++) {
    bar(g, cx, cy, barW, barH, alpha, {color});
    cy -= barH + unit * 0.44;
  }
  // 点：贴着最上面一条横往上排（1 枚居中；2/4 枚两列；3 枚两下一上）
  const topY = bars > 0 ? cy + barH * 0.5 : baseY;
  const dy = dotR * 1.35;
  const rowY = (k) => topY - dy - k * (dotR * 2.05);
  const dx = dotR * 1.12;
  if (rest === 1) dot(g, cx, rowY(0), dotR, alpha, {color});
  else if (rest === 2) {
    dot(g, cx - dx, rowY(0), dotR, alpha, {color});
    dot(g, cx + dx, rowY(0), dotR, alpha, {color});
  } else if (rest === 3) {
    dot(g, cx - dx, rowY(0), dotR, alpha, {color});
    dot(g, cx + dx, rowY(0), dotR, alpha, {color});
    dot(g, cx, rowY(1), dotR, alpha, {color});
  } else if (rest === 4) {
    dot(g, cx - dx, rowY(0), dotR, alpha, {color});
    dot(g, cx + dx, rowY(0), dotR, alpha, {color});
    dot(g, cx - dx, rowY(1), dotR, alpha, {color});
    dot(g, cx + dx, rowY(1), dotR, alpha, {color});
  }
}

/**
 * 长纪年的"周期符"：5 枚，各有一个能一眼分开的外形——
 *   bak'tun 三级阶梯（天/山）  katun 石束（三竖）  tun 石鼓（一竖）
 *   winal 月牙（横）           kin 四瓣日（红）
 */
export function periodSign(g, box, kind, o = {}) {
  const seed = (o.seed ?? 'period') + ':' + kind;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const w = box.w;
  const h = box.h;
  if (kind === 'baktun') {
    const pts = [
      {x: box.x + w * 0.12, y: box.y + h * 0.86}, {x: box.x + w * 0.12, y: box.y + h * 0.34},
      {x: box.x + w * 0.36, y: box.y + h * 0.34}, {x: box.x + w * 0.36, y: box.y + h * 0.18},
      {x: box.x + w * 0.64, y: box.y + h * 0.18}, {x: box.x + w * 0.64, y: box.y + h * 0.34},
      {x: box.x + w * 0.88, y: box.y + h * 0.34}, {x: box.x + w * 0.88, y: box.y + h * 0.86},
    ];
    fill(g, timesFour(pts, box.y + h * 0.9), OCHRE.pale, 0.28);
    stroke(g, pts.concat([pts[0]]), 1.3, INK.base, 0.72, true);
    dot(g, cx, box.y + h * 0.58, Math.min(w, h) * 0.09, 0.55);
  } else if (kind === 'katun') {
    const r = roundRectPts(box.x + w * 0.14, box.y + h * 0.24, w * 0.72, h * 0.6, 3, 1);
    fill(g, r, BLUE.pale, 0.22);
    stroke(g, r, 1.2, INK.base, 0.72, true);
    const vs = [];
    for (let i = 0; i < 3; i++) {
      const x = box.x + w * (0.34 + i * 0.16);
      vs.push([x, box.y + h * 0.3, x, box.y + h * 0.78]);
    }
    segs(g, vs, 0.9, INK.base, 0.5);
    for (let i = -1; i <= 1; i += 2) dot(g, cx + i * w * 0.24, box.y + h * 0.14, w * 0.05, 0.42);
  } else if (kind === 'tun') {
    const r = roundRectPts(box.x + w * 0.2, box.y + h * 0.22, w * 0.6, h * 0.62, 4, 1);
    fill(g, r, OCHRE.pale, 0.26);
    stroke(g, r, 1.2, INK.base, 0.72, true);
    segs(g, [
      [cx, box.y + h * 0.26, cx, box.y + h * 0.8],
      [box.x + w * 0.28, cy, box.x + w * 0.72, cy],
    ], 0.9, INK.base, 0.5);
    dot(g, box.x + w * 0.2, box.y + h * 0.18, w * 0.045, 0.4);
  } else if (kind === 'winal') {
    const r = Math.min(w, h) * 0.3;
    const my = cy - h * 0.1;
    fill(g, circlePts(cx, my, r, 14), PAPER.bright, 0.6);
    stroke(g, circlePts(cx, my, r, 14), 1.2, INK.base, 0.72, true);
    stroke(g, arcPtsLocal(cx, my, r * 0.6, Math.PI * 0.9, Math.PI * 2.1, 8), 1.0, INK.base, 0.5);
    segs(g, [[box.x + w * 0.22, box.y + h * 0.84, box.x + w * 0.78, box.y + h * 0.84]], 1.8, RED.base, 0.5);
  } else {
    signKin(g, {x: cx - w * 0.3, y: cy - h * 0.36, w: w * 0.6, h: h * 0.72}, {seed, alpha: 0.62, rot: 0.39});
  }
}

/** 小圆弧（periodSign 自己的，避免和 geo 的同名工具混淆）。 */
function arcPtsLocal(cx, cy, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

/** 20 枚日符（历法轮用）：8 个母题 × 配色轮转，保证 20 枚互不相同。 */
export function daySign(g, box, idx, o = {}) {
  const m = ((idx % 20) + 20) % 20;
  const fam = m % 8;
  const seed = (o.seed ?? 'day') + ':' + m;
  const blue = {color: BLUE.base, alpha: 0.45};
  const red = {color: RED.base, alpha: 0.5};
  switch (fam) {
    case 0: signKin(g, box, {seed, rot: 0.2 + m * 0.1, alpha: 0.6}); break;
    case 1: signIk(g, box, {seed, ...(m % 3 === 0 ? red : blue)}); break;
    case 2: signEye(g, box, {seed}); break;
    case 3: signCurl(g, box, {seed, rot: 0.2 + m * 0.2, w: 1.5}); break;
    case 4: signStep(g, box, {seed, w: 1.4}); break;
    case 5: signMaize(g, box, {seed}); break;
    case 6: signKan(g, box, {seed, ...(m % 4 === 0 ? red : blue)}); break;
    case 7:
      if (m % 5 === 2) signCauac(g, box, {seed});
      else signMacaw(g, box, {seed});
      break;
    default: signStar(g, box, {seed}); break;
  }
  // 每枚都压一枚小系数点：读起来才像"历法"而不是"图标"
  const c = {x: box.x + box.w * 0.5, y: box.y + box.h * 0.94};
  if (m % 4 !== 0) dot(g, c.x, c.y, Math.max(1.2, box.w * 0.06), 0.5);
}

/**
 * 一枚完整的象形字块：字格 + 上缀（superfix）+ 主符 + 右缀（postfix）+ 左侧系数。
 * 抄本的字块是"复合"的——主符只占中间一块，上下左右都被小记号咬住；
 * 只画一个大图标会读成"贴纸"，所以这一层小记号是必要的。
 */
export function glyphBlock(g, box, o = {}) {
  const seed = o.seed ?? 'block';
  const pad = Math.min(box.w, box.h) * 0.1;
  cartouche(g, box, {
    seed,
    ground: o.ground ?? {fill: BLUE.pale, alpha: 0.13},
    comb: o.comb ?? 3,
    inset: Math.min(box.w, box.h) * 0.045,
  });
  const inner = {x: box.x + pad, y: box.y + pad * 1.3, w: box.w - pad * 2, h: box.h - pad * 2.6};

  // 上缀：一条短横 + 2–3 枚小记号（点/横交替），贴着字格上缘
  const supH = inner.h * 0.16;
  const supY = inner.y + inner.h * 0.02;
  segs(g, [[inner.x + inner.w * 0.06, supY + supH, inner.x + inner.w * 0.62, supY + supH]], 1.5, INK.base, 0.5);
  const sN = 2 + (hashUnit(seed, 31, 2) > 0.55 ? 1 : 0);
  for (let i = 0; i < sN; i++) {
    const x = inner.x + inner.w * (0.13 + i * 0.17);
    if (hashUnit(seed, 32 + i, 3) > 0.5) {
      bar(g, x, supY + supH * 0.44, inner.w * 0.13, supH * 0.3, 0.5, {color: RED.base});
    } else dot(g, x, supY + supH * 0.46, inner.w * 0.026, 0.5);
  }

  // 主符：压到中段，四周留给附符
  const main = o.main ?? 'kin';
  const box2 = {x: inner.x + inner.w * 0.05, y: inner.y + inner.h * 0.24, w: inner.w * 0.71, h: inner.h * 0.6};
  switch (main) {
    case 'ik': signIk(g, box2, {seed, alpha: 0.5}); break;
    case 'shell': signShell(g, box2, {seed}); break;
    case 'eye': signEye(g, box2, {seed}); break;
    case 'maize': signMaize(g, box2, {seed}); break;
    case 'macaw': signMacaw(g, box2, {seed}); break;
    case 'curl': signCurl(g, box2, {seed, w: 1.5}); break;
    case 'step': signStep(g, box2, {seed, w: 1.4}); break;
    case 'kan': signKan(g, box2, {seed, alpha: 0.44}); break;
    case 'cauac': signCauac(g, box2, {seed}); break;
    case 'tooth': signTooth(g, box2, {seed, n: 3}); break;
    case 'water': signWater(g, box2, {seed, w: 1.2}); break;
    case 'star': signStar(g, box2, {seed, alpha: 0.6}); break;
    case 'bead': signBead(g, box2); break;
    default: signKin(g, box2, {seed, alpha: 0.62, rot: 0.2 + hashUnit(seed, 1, 2) * 0.8}); break;
  }

  // 右缀：一列 2 点 + 一条竖卷（"后缀"读起来像字块的右边栏）
  const px = inner.x + inner.w * 0.86;
  const pv = [];
  for (let i = 0; i < 2; i++) pv.push({x: px, y: inner.y + inner.h * (0.34 + i * 0.13)});
  for (const p of pv) dot(g, p.x, p.y, Math.max(1.1, inner.w * 0.028), 0.45);
  if (hashUnit(seed, 41, 7) > 0.35) {
    const curl = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      curl.push({x: px + Math.sin(u * 5.4) * inner.w * 0.035, y: inner.y + inner.h * (0.62 + u * 0.26)});
    }
    stroke(g, curl, 1.0, INK.base, 0.42);
  }

  // 左下一条短横（"下缀"）+ 左侧系数（1–4 点或半横）
  segs(g, [[box.x + box.w * 0.14, box.y + box.h * 0.86, box.x + box.w * 0.38, box.y + box.h * 0.86]], 1.5, INK.base, 0.5);
  const cf = Math.floor(hashUnit(seed, 3, 7) * 5);
  if (cf > 0) {
    for (let i = 0; i < cf; i++) {
      dot(g, box.x + box.w * 0.06, box.y + box.h * (0.28 + i * 0.13), Math.max(1.1, box.w * 0.02), 0.5);
    }
  }
  // 地色上的一道细"排线"（颜料下面的草稿线，抄本翻拍时看得见）
  const hatch = [];
  for (let i = 0; i < 3; i++) {
    const y = box.y + box.h * (0.3 + i * 0.06);
    hatch.push([box.x + box.w * 0.1, y, box.x + box.w * 0.62, y + box.h * 0.02]);
  }
  segs(g, hatch, 0.45, INK.pale, 0.12);
  // 一枚"污渍"：旧抄本的每格都有
  if (hashUnit(seed, 4, 9) < 0.35) {
    fill(g, circlePts(box.x + box.w * 0.6, box.y + box.h * 0.95, box.w * 0.04, 7), OCHRE.deep, 0.16);
  }
}

/** 小字块里的一枚"迷你字"：只有框 + 两笔，读成"密排的小字"。 */
export function miniGlyph(g, box, o = {}) {
  const seed = o.seed ?? 'mini';
  const r = Math.min(box.w, box.h) * 0.16;
  const ring2 = roundRectPts(box.x, box.y, box.w, box.h, r, 1);
  stroke(g, ring2, 0.85, INK.base, 0.5, true);
  const v = hashUnit(seed, 1, 2);
  const c = {x: box.x + box.w * 0.5, y: box.y + box.h * 0.5};
  if (v < 0.34) {
    fill(g, circlePts(c.x, c.y, box.w * 0.22, 7), INK.base, 0.5);
    fill(g, circlePts(c.x, c.y, box.w * 0.1, 5), PAPER.bright, 0.8);
  } else if (v < 0.66) {
    segs(g, [
      [box.x + box.w * 0.22, box.y + box.h * 0.4, box.x + box.w * 0.78, box.y + box.h * 0.4],
      [box.x + box.w * 0.5, box.y + box.h * 0.4, box.x + box.w * 0.5, box.y + box.h * 0.78],
    ], 1.0, INK.base, 0.5);
    fill(g, circlePts(box.x + box.w * 0.72, box.y + box.h * 0.68, box.w * 0.1, 6), RED.base, 0.5);
  } else {
    const p = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2.2;
      const rr = box.w * 0.05 + (i / 10) * box.w * 0.24;
      p.push({x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr});
    }
    stroke(g, p, 0.9, INK.base, 0.48);
  }
}

export default {
  cartouche, glyphBlock, miniGlyph, numeralDynamic, numeralLayout, dot, bar, daySign,
  signKin, signIk, signShell, signEye, signMaize, signMacaw, signCurl, signStep, signKan,
  signCauac, signTooth, signWater, signStar, signBead,
};
