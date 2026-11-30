// S07 · 落笔工具：抄本的线是"画上去的"，不是"渲染出来的"。
//
// 语言（与 S06 的界画正好相反）：
//   * 线：粗、匀、略抖、偶有断笔与溢色 —— 手绘颜料，不是铁线描；
//   * 面：平涂 4–6 色矿物色，色压线（颜料溢出轮廓 0.5–1.5 单位）；
//   * 面与面之间不靠渐变过渡，靠"第二种色的窄带"。
// 所以这里的核心只有三件：ribbon（带笔意的粗线）、fill（平涂）、segs（成批直线）。
// 纯函数；随机只走 hashUnit(seed, i, j)。

import {
  bboxOf, catmullRom, normalsOf, resample,
} from '../../kit/ink/geometry.js';
import {hashSigned, hashUnit, inkRng, noise2} from '../../kit/ink/prng.js';

export {hashSigned, hashUnit, inkRng, noise2, bboxOf, catmullRom, resample, normalsOf};

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
export const easeInOut = (t) => {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
};

export const at = (a, b, t) => ({x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)});
export const add = (a, b) => ({x: a.x + b.x, y: a.y + b.y});
export const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
export const mul = (a, k) => ({x: a.x * k, y: a.y * k});
export const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
export const lenOf = (a) => Math.hypot(a.x, a.y);
export const unitOf = (a) => {
  const l = Math.hypot(a.x, a.y) || 1;
  return {x: a.x / l, y: a.y / l};
};
export const normalOf = (a) => {
  const l = Math.hypot(a.x, a.y) || 1;
  return {x: -a.y / l, y: a.x / l};
};
export const rotPt = (p, ang, o = {x: 0, y: 0}) => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const dx = p.x - o.x;
  const dy = p.y - o.y;
  return {x: o.x + dx * c - dy * s, y: o.y + dx * s + dy * c};
};

// ---------------------------------------------------------------------------
// 颜色
// ---------------------------------------------------------------------------
export function withAlpha(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3
    ? h.split('').map((c) => c + c).join('')
    : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${clamp01(a).toFixed(4)})`;
}

/** 两色混合（只用于"同族色的中间带"，不做渐变）。 */
export function mixHex(a, b, t) {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return `rgb(${r},${g},${bl})`;
}

// ---------------------------------------------------------------------------
// 路径
// ---------------------------------------------------------------------------
export function poly(g, pts, close = false) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  return true;
}

/** 一条等宽线（成批时用 segs；单根时用它）。 */
export function stroke(g, pts, w, color, alpha = 1, close = false) {
  if (!pts || pts.length < 2 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  poly(g, pts, close);
  g.stroke();
  g.restore();
}

/** 一批同款直线：几千根也只有一次 stroke。 */
export function segs(g, list, w, color, alpha = 1) {
  if (!list || !list.length || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.beginPath();
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (!s) continue;
    g.moveTo(s[0], s[1]);
    g.lineTo(s[2], s[3]);
  }
  g.stroke();
  g.restore();
}

export function circlePts(cx, cy, r, n = 44) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out[i] = {x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r};
  }
  return out;
}

export function arcPts(cx, cy, r, a0, a1, n = 24) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

export function ring(g, cx, cy, r, w, color, alpha, n = 44) {
  stroke(g, circlePts(cx, cy, r, n), w, color, alpha, true);
}

// ---------------------------------------------------------------------------
// 手绘：抖动 / 断笔 / 溢色
// ---------------------------------------------------------------------------
/**
 * 沿折线的"手抖"：按弧长重采样到 ~step 单位，再按法线加低频噪声。
 * 低频（noise2 + 慢频率）保证整根线是"弯的"而不是"锯齿的"。
 */
export function hand(pts, seed, {amp = 0.9, step = 6, salt = 0} = {}) {
  if (!pts || pts.length < 2) return pts;
  const rs = resample(pts, step);
  const nr = normalsOf(rs);
  const freq = 0.11;
  return rs.map((p, i) => {
    const n = nr[i] ?? {x: 0, y: 1};
    const d = (noise2(seed, i * freq + salt, salt * 3.1) - 0.5) * 2 * amp;
    const d2 = (hashUnit(seed, i, salt + 7) - 0.5) * 0.35 * amp;
    return {x: p.x + n.x * (d + d2), y: p.y + n.y * (d + d2)};
  });
}

/**
 * **带笔意的粗线**：沿中心线生成一条宽度轻微起伏、两端收锋的"ribbon"多边形。
 * 抄本的轮廓线是笔/刷画的一条有厚度的带子，不是 stroke 的等宽线；
 * ribbon 还允许"溢色"——把多边形往外扩一点点，颜料就压过了轮廓。
 *
 * @param {object} o {seed, taper, swell, spill, wobble}
 */
export function ribbon(g, pts, w, color, alpha = 1, o = {}) {
  if (!pts || pts.length < 2 || alpha <= 0.002 || w <= 0) return;
  const seed = o.seed ?? 'ribbon';
  const step = o.step ?? 4.5;
  const swell = o.swell ?? 0.16;
  const wobble = o.wobble ?? 0.4;
  const taper = o.taper ?? 0.16;
  const spill = o.spill ?? 0;
  let pts2 = resample(pts, step);
  if (pts2.length < 2) return;
  const nrm = normalsOf(pts2);
  const n = pts2.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const chain = Math.min(1, (0.5 + u) * 4, (1.5 - u) * 4);
    const t = smoothstep(chain);
    const k = (taper + (1 - taper) * t) * (1 + swell * (noise2(seed, i * 0.18, 5) - 0.5) * 2);
    const jit = (noise2(seed + ':c', i * 0.14, 3) - 0.5) * 2 * wobble;
    const hw = Math.max(0.25, w * 0.5 * k + spill * 0.5);
    const p = pts2[i];
    const nn = nrm[i];
    left.push({x: p.x + nn.x * hw + jit * 0.12, y: p.y + nn.y * hw});
    right.push({x: p.x - nn.x * hw + jit * 0.12, y: p.y - nn.y * hw});
  }
  const loopPts = left.concat(right.reverse());
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  poly(g, loopPts, true);
  g.fill();
  g.restore();
}

/** 两遍落墨：主笔 + 一道偏移的细笔（"墨会渗第二遍"）。 */
export function inkDouble(g, pts, w, color, alpha, o = {}) {
  ribbon(g, pts, w, color, alpha, o);
  const off = o.off ?? 0.7;
  const shifted = pts.map((p) => ({x: p.x + off * 0.5, y: p.y + off}));
  ribbon(g, shifted, Math.max(0.4, w * 0.34), color, alpha * (o.ghost ?? 0.16), {
    ...o, seed: (o.seed ?? 'ink') + ':g', taper: 0.3, swell: 0.3, wobble: 1.4,
  });
}

/**
 * 断笔：把折线切成若干段，按 hash 丢掉一小部分——旧画的颜料会掉。
 * 只用于"长边"（格栏、天带、山脊），不用在主角身上。
 */
export function brokenLine(g, pts, w, color, alpha, o = {}) {
  const seed = o.seed ?? 'broken';
  const drop = o.drop ?? 0.1;
  const n = pts.length;
  if (n < 3) {
    stroke(g, pts, w, color, alpha);
    return;
  }
  const gaps = [];
  for (let i = 1; i < n - 1; i += 1) {
    if (hashUnit(seed, i, 11) < drop / 2) gaps.push(i);
  }
  if (!gaps.length) {
    stroke(g, pts, w, color, alpha);
    return;
  }
  const cuts = gaps.slice().sort((a, b) => a - b);
  let s = 0;
  for (const c of cuts) {
    if (c - s > 1) stroke(g, pts.slice(s, c + 1), w, color, alpha);
    s = c + 1;
  }
  if (n - s > 1) stroke(g, pts.slice(s), w, color, alpha);
}

// ---------------------------------------------------------------------------
// 平涂
// ---------------------------------------------------------------------------
export function fill(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  poly(g, pts, true);
  g.fill();
  g.restore();
}

/** 平滑平涂（鸟身、卷云这类圆边的东西；pose 的点已经够密，直接用亦可）。 */
export function fillSmooth(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  if (pts.length > 6) {
    const sm = catmullRom(pts, 1, true);
    poly(g, sm, true);
  } else {
    poly(g, pts, true);
  }
  g.fill();
  g.restore();
}

export function fillRect(g, x, y, w, h, color, alpha = 1) {
  if (alpha <= 0.002 || w <= 0 || h <= 0) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

/**
 * 溢色：把多边形按重心放大 k 后平涂——颜料压过轮廓的那种"手抖"。
 * k = 1.01 在 200 单位的东西上就是 1 单位，恰到好处。
 */
export function spill(g, pts, color, alpha, k = 1.012) {
  if (!pts || pts.length < 3) return;
  const b = bboxOf(pts);
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const out = pts.map((p) => ({x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k}));
  fill(g, out, color, alpha);
}

// ---------------------------------------------------------------------------
// 软色 / 斑 / 点
// ---------------------------------------------------------------------------
/** 一团柔光（纸色径向渐变；不用 ctx.filter）。 */
export function bloom(g, x, y, rx, ry, alpha, color, rot = 0) {
  if (alpha <= 0.002 || rx <= 0.2 || ry <= 0.2) return;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  grad.addColorStop(0, withAlpha(color, alpha));
  grad.addColorStop(0.52, withAlpha(color, alpha * 0.62));
  grad.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** 线性渐变带（天带、地栏、折痕阴影）。 */
export function gradBand(g, x, y, w, h, stops, vertical = true) {
  if (w <= 0 || h <= 0) return;
  const grad = vertical
    ? g.createLinearGradient(0, y, 0, y + h)
    : g.createLinearGradient(x, 0, x + w, 0);
  for (const s of stops) grad.addColorStop(clamp01(s[0]), s[1]);
  g.save();
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** 一批小点（纸纤维、白垩粒、石屑）。 */
export function dots(g, list, r, color, alpha, seed) {
  if (!list || !list.length) return;
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    const rr = r * (0.6 + 0.8 * hashUnit(seed, i, 1));
    g.globalAlpha = clamp01(alpha * (0.55 + 0.6 * hashUnit(seed, i, 2)));
    g.beginPath();
    g.arc(d.x, d.y, rr, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** 一枚"石屑"：两条短划线，比粒子便宜，也更像画。 */
export function chips(g, x, y, w, h, color, alpha, seed, n = 3) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const u = hashUnit(seed, i, 3);
    const v = hashUnit(seed, i, 4);
    const ax = x + (u - 0.5) * w;
    const ay = y + (v - 0.5) * h;
    const len = 2 + hashUnit(seed, i, 5) * 4;
    const ang = -0.5 + hashUnit(seed, i, 6) * 1.4;
    list.push([ax, ay, ax + Math.cos(ang) * len, ay + Math.sin(ang) * len]);
  }
  segs(g, list, 0.9, color, alpha);
}

// ---------------------------------------------------------------------------
// 折线取样
// ---------------------------------------------------------------------------
export function atLine(pts, t) {
  if (!pts || !pts.length) return {x: 0, y: 0};
  if (pts.length === 1) return {...pts[0]};
  const u = clamp01(t) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(u));
  return at(pts[i], pts[i + 1], u - i);
}

export function bbox(pts) {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return {x0, x1, y0, y1, w: x1 - x0, h: y1 - y0};
}

/** 圆角矩形折线（字格框）。 */
export function roundRectPts(x, y, w, h, r, seg = 4) {
  const out = [];
  const corners = [
    [x + w - r, y + r, -Math.PI / 2, 0],
    [x + w - r, y + h - r, 0, Math.PI / 2],
    [x + r, y + h - r, Math.PI / 2, Math.PI],
    [x + r, y + r, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = lerp(a0, a1, i / seg);
      out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
    }
  }
  return out;
}

export default {
  TAU, clamp01, clamp, lerp, smoothstep, easeInOut, at, add, sub, mul, mid, lenOf, unitOf, normalOf,
  rotPt, withAlpha, mixHex, poly, stroke, segs, circlePts, arcPts, ring, hand, ribbon, inkDouble,
  brokenLine, fill, fillSmooth, fillRect, spill, bloom, gradBand, dots, chips, atLine, bbox,
  roundRectPts, hashUnit, hashSigned, noise2, inkRng,
};
