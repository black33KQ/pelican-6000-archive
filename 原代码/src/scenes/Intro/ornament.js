// Intro · 活字装饰：栏线、头花、"序"字朱印、盲压藏印、小花饰。
//
// 全部为矢量笔法，不用字体图标；朱印与头花是这一页上仅有的朱红。
import {COLOR, FONT, fontOf, SEED} from './palette.js';
import {TAU, clamp01, lerp, smoothstep01, pulseAt, rgba} from './mathx.js';
import {strokePoly, taperStroke, fillPoly, dot, ring, softBlob, etchLine} from './ink.js';
import {hashUnit, hashSigned, makePrng} from '../../kit/prng.js';

const INK = COLOR.ink;
const RED = COLOR.red;
const PAPER = COLOR.paper;

/** 手工排的栏线：分段、断口、压力不匀。 */
export function drawRule(g, x0, x1, y, opts = {}) {
  const {
    color = INK.soft, alpha = 0.4, weight = 0.8, seed = SEED.type + '/rule',
    segments = 14, breakChance = 0.1, bow = 0.25,
  } = opts;
  for (let i = 0; i < segments; i++) {
    if (hashUnit(seed + '/gap', i, 1) < breakChance) continue;
    const u0 = i / segments;
    const u1 = (i + 1) / segments;
    const a = alpha * (0.7 + 0.3 * hashUnit(seed + '/a', i, 2));
    const w = weight * (0.75 + 0.5 * hashUnit(seed + '/w', i, 3));
    const xa = lerp(x0, x1, u0);
    const xb = lerp(x0, x1, u1);
    const ym = y + Math.sin(u0 * Math.PI * 2 + 0.6) * bow;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = color;
    g.lineWidth = Math.max(0.05, w);
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(xa, ym);
    g.lineTo(xb, ym + Math.sin(u1 * Math.PI * 2 + 0.6) * bow * 0.3);
    g.stroke();
    g.restore();
  }
}

export function drawDoubleRule(g, x0, x1, y, opts = {}) {
  drawRule(g, x0, x1, y, {...opts, weight: (opts.weight ?? 0.8) * 1.25, alpha: opts.alpha ?? 0.45});
  drawRule(g, x0, x1, y + 3.2, {...opts, weight: (opts.weight ?? 0.8) * 0.6, alpha: (opts.alpha ?? 0.45) * 0.75, seed: (opts.seed ?? 'dr') + '2'});
}

/** 中心菱形 + 两翼卷草；beatGlow 让中心在强拍上轻轻一热。 */
export function drawHeadpiece(g, cx, cy, half, localT = 0) {
  const glow = 0.5 * pulseAt(localT, 1.0, 0.32) + 0.5 * pulseAt(localT, 3.0, 0.32);
  const k = 1 + 0.05 * glow;

  // 中央菱形（朱）
  g.save();
  g.translate(cx, cy);
  g.scale(k, k);
  const diamond = [
    {x: 0, y: -13}, {x: 11, y: 0}, {x: 0, y: 13}, {x: -11, y: 0},
  ];
  fillPoly(g, diamond, RED.seal, 0.72 + 0.16 * glow);
  strokePoly(g, diamond, {color: RED.deep, alpha: 0.55, width: 0.7, closed: true});
  // 内芯
  const inner = [
    {x: 0, y: -5.2}, {x: 4.4, y: 0}, {x: 0, y: 5.2}, {x: -4.4, y: 0},
  ];
  fillPoly(g, inner, PAPER.hi, 0.55);
  g.restore();

  // 菱形左右的细横线
  for (const side of [-1, 1]) {
    const xa = cx + side * 18;
    const xb = cx + side * (half - 34);
    drawRule(g, xa, xb, cy, {color: RED.deep, alpha: 0.34, weight: 0.55, segments: 8, seed: SEED.headpiece + '/r' + side, breakChance: 0.12, bow: 0.1});
    drawRule(g, xa, xb, cy + 2.2, {color: INK.faint, alpha: 0.14, weight: 0.4, segments: 8, seed: SEED.headpiece + '/r2' + side, breakChance: 0.2, bow: 0.1});
  }

  // 两翼卷草
  for (const side of [-1, 1]) {
    const pts = [
      {x: cx + side * 26, y: cy - 1.5},
      {x: cx + side * 46, y: cy - 9},
      {x: cx + side * 70, y: cy - 12},
      {x: cx + side * 88, y: cy - 7},
      {x: cx + side * 98, y: cy + 2.5},
      {x: cx + side * 92, y: cy + 11},
      {x: cx + side * 80, y: cy + 12},
      {x: cx + side * 74, y: cy + 5},
      {x: cx + side * 80, y: cy - 1},
    ];
    taperStroke(g, pts, {w0: 1.7, w1: 0.35, color: RED.seal, alpha: 0.62});
    taperStroke(g, pts.map((p) => ({x: p.x, y: p.y + 1.2})), {w0: 0.6, w1: 0.2, color: INK.soft, alpha: 0.22});
    // 叶尖小点
    dot(g, cx + side * 80, cy + 12, 1.1, RED.deep, 0.4);
    // 内卷
    g.save();
    g.globalAlpha = 0.36;
    g.strokeStyle = RED.deep;
    g.lineWidth = 0.6;
    g.beginPath();
    g.arc(cx + side * 83, cy + 3, 5.2, 0.4, 4.9);
    g.stroke();
    g.restore();
    // 外侧三根小叶
    for (let i = 0; i < 3; i++) {
      const p = pts[2 + i];
      taperStroke(g, [p, {x: p.x + side * (5 + i), y: p.y - 6 - i * 1.5}], {
        w0: 1.1, w1: 0.2, color: RED.seal, alpha: 0.32,
      });
    }
  }

  // 菱形下的两笔小须
  for (const side of [-1, 1]) {
    taperStroke(g, [
      {x: cx + side * 3, y: cy + 14},
      {x: cx + side * 9, y: cy + 19},
      {x: cx + side * 17, y: cy + 19.5},
    ], {w0: 1.2, w1: 0.25, color: RED.deep, alpha: 0.34});
  }
}

/** "序"字朱印：一方盖歪了的手工印，边缘崩口。 */
export function drawSeal(g, box, char) {
  const {x, y, w, h, rot} = box;
  const rng = makePrng(SEED.seal);
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(rot);
  // 不规则方框
  const pts = [];
  const j = 1.1;
  const corners = [
    {x: -w / 2, y: -h / 2}, {x: w / 2, y: -h / 2}, {x: w / 2, y: h / 2}, {x: -w / 2, y: h / 2},
  ];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      pts.push({
        x: lerp(a.x, b.x, u) + (rng() - 0.5) * j,
        y: lerp(a.y, b.y, u) + (rng() - 0.5) * j,
      });
    }
  }
  // 印面
  fillPoly(g, pts, RED.seal, 0.88);
  // 印泥不匀：几块更深/更浅
  for (let i = 0; i < 9; i++) {
    softBlob(g, (rng() - 0.5) * w * 0.9, (rng() - 0.5) * h * 0.9, 2 + rng() * 5, 1.5 + rng() * 3.5,
      rng() * TAU, i % 2 ? RED.deep : RED.light, 0.1 + rng() * 0.1, 'multiply');
  }
  // 边框比印面深一点
  strokePoly(g, pts, {color: RED.deep, alpha: 0.5, width: 0.8, closed: true});
  // 字（反白）
  g.font = fontOf(24, 600, FONT.serif);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.globalAlpha = 0.92;
  g.fillStyle = PAPER.hi;
  g.fillText(char, 0, 0.6);
  // 崩口：纸色小点吃掉边缘
  for (let i = 0; i < 7; i++) {
    const side = i % 4;
    const u = 0.15 + rng() * 0.7;
    const px = side === 0 ? -w / 2 + u * w : side === 1 ? w / 2 : side === 2 ? -w / 2 + u * w : -w / 2;
    const py = side === 0 ? -h / 2 : side === 1 ? -h / 2 + u * h : side === 2 ? h / 2 : -h / 2 + u * h;
    dot(g, px, py, 0.8 + rng() * 1.6, PAPER.hi, 0.55 + rng() * 0.25);
  }
  g.restore();
}

/** 盲压藏印（无墨）：双环 + 一个"鹈"字，只在纸面留下压痕。 */
export function drawBlindStamp(g, stamp, char) {
  const {cx, cy, r} = stamp;
  const rings = [
    {r, w: 1.6},
    {r: r - 5, w: 0.8},
  ];
  for (const rr of rings) {
    // 先压暗右下
    g.save();
    g.globalAlpha = 0.13;
    g.strokeStyle = '#6B5638';
    g.lineWidth = rr.w;
    g.beginPath();
    g.arc(cx + 0.7, cy + 0.7, rr.r, 0, TAU);
    g.stroke();
    g.restore();
    // 再提亮左上
    g.save();
    g.globalAlpha = 0.42;
    g.strokeStyle = '#FFFAEC';
    g.lineWidth = rr.w * 0.8;
    g.beginPath();
    g.arc(cx - 0.6, cy - 0.6, rr.r, 0, TAU);
    g.stroke();
    g.restore();
  }
  // 字：同样做压痕
  g.save();
  g.font = fontOf(22, 600, FONT.serif);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.globalAlpha = 0.13;
  g.fillStyle = '#6B5638';
  g.fillText(char, cx + 0.7, cy + 0.9);
  g.globalAlpha = 0.38;
  g.fillStyle = '#FFFAEC';
  g.fillText(char, cx - 0.6, cy - 0.4);
  g.restore();
  // 环上的小菱形（装饰）
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const x = cx + Math.cos(a) * (r - 10);
    const y = cy + Math.sin(a) * (r - 10);
    g.save();
    g.globalAlpha = 0.14;
    g.strokeStyle = '#6B5638';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y - 2.2);
    g.lineTo(x + 2.2, y);
    g.lineTo(x, y + 2.2);
    g.lineTo(x - 2.2, y);
    g.closePath();
    g.stroke();
    g.restore();
  }
}

/** 小花饰：四瓣 + 四须，用在图注/页脚的两端。 */
export function drawFleuron(g, cx, cy, size, color = RED.seal, alpha = 0.4) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const x = cx + Math.cos(a) * size * 0.55;
    const y = cy + Math.sin(a) * size * 0.55;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, size * 0.42, size * 0.2, a, 0, TAU);
    g.fill();
    g.restore();
  }
  dot(g, cx, cy, size * 0.2, color, alpha * 0.9);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    taperStroke(g, [
      {x: cx, y: cy},
      {x: cx + Math.cos(a) * size * 0.7, y: cy + Math.sin(a) * size * 0.7},
    ], {w0: 0.8, w1: 0.15, color, alpha: alpha * 0.7});
  }
}

export default {drawRule, drawDoubleRule, drawHeadpiece, drawSeal, drawBlindStamp, drawFleuron};
