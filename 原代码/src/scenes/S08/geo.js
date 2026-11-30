// S08 · 落笔工具（细密画的"等宽细线 + 平涂"语言）
//
// 与水墨的毛笔模型相反：这里所有线都是**等宽**的（hair 0.7 / fine 1.0 / mid 1.4 /
// bold 2.2 单位），所有面都是**平涂**。层次靠"墨线压色、金线提亮"，不用渐变、
// 不用模糊、不用混合模式。
//
// 纯函数：随机只走 hashUnit(seed, i, salt)，与时间/帧号无关。
import {smoothPath} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
export const mix = (a, b, t) => ({x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)});
export const add = (a, b) => ({x: a.x + b.x, y: a.y + b.y});
export const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
export const mul = (a, k) => ({x: a.x * k, y: a.y * k});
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
// 路径
// ---------------------------------------------------------------------------
/** 折线路径（不含 beginPath 之外的样式）。 */
export function polyPath(g, pts, close = true) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  return true;
}

/** 平涂多边形。alpha 与当前 globalAlpha 相乘后恢复。 */
export function fill(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  polyPath(g, pts, true);
  g.fill();
  g.restore();
}

/** 一批多边形合成一条路径一次填完（上千片花瓣也只有一次 fill）。 */
export function fillMany(g, polys, color, alpha = 1) {
  if (!polys || !polys.length || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < polys.length; i++) {
    const p = polys[i];
    if (!p || p.length < 3) continue;
    g.moveTo(p[0].x, p[0].y);
    for (let k = 1; k < p.length; k++) g.lineTo(p[k].x, p[k].y);
    g.closePath();
  }
  g.fill();
  g.restore();
}

/** 平滑平涂（鸟身、云、花瓣这类圆润的形）。 */
export function fillSmooth(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  smoothPath(g, pts, true);
  g.fill();
  g.restore();
}

/**
 * 同一条平滑曲线既填又描。
 * fillSmooth 会做 Catmull-Rom 平滑，而 polyline 是折线——两者混用会出现
 * "填的是圆、描的是方"的错位（鞍毯就踩过这个坑），所以描边必须复用同一条 path。
 */
export function smoothFillStroke(g, pts, fillColor, fillAlpha, strokeColor, strokeAlpha, w) {
  if (!pts || pts.length < 3) return;
  if (fillAlpha > 0.002) {
    g.save();
    g.globalAlpha *= clamp01(fillAlpha);
    g.fillStyle = fillColor;
    smoothPath(g, pts, true);
    g.fill();
    g.restore();
  }
  if (strokeAlpha > 0.002 && w > 0) {
    g.save();
    g.globalAlpha *= clamp01(strokeAlpha);
    g.strokeStyle = strokeColor;
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    smoothPath(g, pts, true);
    g.stroke();
    g.restore();
  }
}

/** 矩形平涂。 */
export function rect(g, x, y, w, h, color, alpha = 1) {
  if (w <= 0 || h <= 0 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** 一条等宽线。 */
export function line(g, x1, y1, x2, y2, w, color, alpha = 1) {
  if (alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

/** 一批直线合成一条路径一次描完（几千根辐条也只有一次 stroke）。 */
export function segs(g, list, w, color, alpha = 1) {
  if (!list || !list.length || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.beginPath();
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    g.moveTo(s[0], s[1]);
    g.lineTo(s[2], s[3]);
  }
  g.stroke();
  g.restore();
}

/** 折线（可闭合）。 */
export function polyline(g, pts, w, color, alpha = 1, close = false) {
  if (!pts || pts.length < 2 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  polyPath(g, pts, close);
  g.stroke();
  g.restore();
}

/** 平滑折线（云、羽缘、卷草）。 */
export function curve(g, pts, w, color, alpha = 1, close = false) {
  if (!pts || pts.length < 2 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  smoothPath(g, pts, close);
  g.stroke();
  g.restore();
}

/** 正圆点列（64 段；细密画的圆是"规"画出来的，不用贝塞尔近似）。 */
export function circlePts(cx, cy, r, n = 48) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out[i] = {x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r};
  }
  return out;
}

export function arcPts(cx, cy, r, a0, a1, steps = 24) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

export function disc(g, cx, cy, r, color, alpha = 1) {
  if (r <= 0 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.restore();
}

export function ring(g, cx, cy, r, w, color, alpha = 1, n = 32) {
  polyline(g, circlePts(cx, cy, r, n), w, color, alpha, true);
}

/** 椭圆点列（花瓣、叶、宝石）。 */
export function ellipsePts(cx, cy, rx, ry, rot = 0, n = 20) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out[i] = {x: cx + x * c - y * s, y: cy + x * s + y * c};
  }
  return out;
}

// ---------------------------------------------------------------------------
// 曲线采样
// ---------------------------------------------------------------------------
export function bez3(p0, p1, p2, p3, steps = 24) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    out.push({
      x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
      y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
    });
  }
  return out;
}

export function bez2(p0, p1, p2, steps = 16) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
  return out;
}

/** 折线上按 0..1 取点。 */
export function atLine(pts, t) {
  if (!pts || !pts.length) return {x: 0, y: 0};
  if (pts.length === 1) return {x: pts[0].x, y: pts[0].y};
  const u = clamp01(t) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(u));
  return mix(pts[i], pts[i + 1], u - i);
}

// ---------------------------------------------------------------------------
// 莫卧儿母题
// ---------------------------------------------------------------------------
/**
 * 多叶尖拱（cusped arch）内缘：从左脚 `x0` 起，绕过拱顶，落到右脚 `x1`。
 * 拱背是"两心尖拱"：以 0.62 次幂收出尖顶；沿法线方向按 lobes 个莲瓣内凹，
 * 于是拱腹成为一圈扇贝——细密画里的多叶拱就是这条线。
 */
export function cuspedArch(x0, x1, ySpring, yApex, lobes = 7, amp = 5.2, steps = 96) {
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const spine = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = Math.abs(2 * t - 1);
    const f = Math.pow(1 - Math.pow(s, 2.2), 0.56);
    spine.push({x: x0 + (x1 - x0) * t, y: ySpring - (ySpring - yApex) * f});
  }
  // 法线向内（朝拱心）偏移，形成扇贝。
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = spine[i];
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(steps, i + 1)];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    // 朝拱心（mid, yApex）一侧
    const toC = {x: mid - p.x, y: yApex + 40 - p.y};
    if (nx * toC.x + ny * toC.y < 0) {
      nx = -nx;
      ny = -ny;
    }
    const wave = amp * Math.pow(Math.sin(Math.PI * t), 0.35) * Math.pow(Math.sin(lobes * Math.PI * t), 2);
    out.push({x: p.x + nx * wave, y: p.y + ny * wave});
  }
  return out;
}

/** 多叶开光（cartouche）：上下各 lobes 个莲瓣的宽扁牌位。 */
export function lobedPlaque(x0, y0, x1, y1, lobes = 5, depth = 7) {
  const w = x1 - x0;
  const h = y1 - y0;
  const pts = [];
  const n = 40;
  // 上缘（左→右）
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({x: x0 + w * t, y: y0 - depth * Math.sin(lobes * Math.PI * t) ** 2});
  }
  // 右缘
  pts.push({x: x1 + depth, y: y0 + h * 0.5});
  // 下缘（右→左）
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    pts.push({x: x0 + w * t, y: y1 + depth * Math.sin(lobes * Math.PI * t) ** 2});
  }
  // 左缘
  pts.push({x: x0 - depth, y: y0 + h * 0.5});
  return pts;
}

/** 一片叶子：base→tip 的两条弧，中脉一条细线。 */
export function leafPts(base, tip, width, bend = 0.35) {
  const d = sub(tip, base);
  const n = normalOf(d);
  const l = lenOf(d) || 1;
  const c1 = add(mix(base, tip, 0.45), mul(n, width * (0.5 + bend)));
  const c2 = add(mix(base, tip, 0.45), mul(n, -width * (0.5 - bend * 0.4)));
  const a = bez2(base, c1, tip, 10);
  const b = bez2(tip, c2, base, 10);
  return a.concat(b.slice(1, -1));
}

/** 花：n 瓣围一个心（金蔷薇 / 郁金香 / 石竹都是这一支）。 */
export function bloom(g, cx, cy, r, petals, petalColor, heartColor, alpha = 1, rot = 0) {
  if (r <= 0.2) return;
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * TAU;
    const px = cx + Math.cos(a) * r * 0.55;
    const py = cy + Math.sin(a) * r * 0.55;
    fill(g, ellipsePts(px, py, r * 0.56, r * 0.34, a), petalColor, alpha);
  }
  disc(g, cx, cy, r * 0.3, heartColor || petalColor, alpha);
}

/** 金线"蔷薇结"（border 拐角与开光两端的小纹样）。 */
export function rosetteKnot(g, cx, cy, r, gold, ink, alpha = 1) {
  const petal = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    petal.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  fill(g, petal, gold, alpha * 0.9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const q = {x: cx + Math.cos(a) * r * 0.98, y: cy + Math.sin(a) * r * 0.98};
    line(g, cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2, q.x, q.y, 0.7, ink, alpha * 0.7);
  }
  ring(g, cx, cy, r * 0.22, 0.8, ink, alpha * 0.8, 12);
  disc(g, cx, cy, r * 0.16, ink, alpha * 0.7);
}

/** 文字（版块里唯一一处字体入口）。 */
export function text(g, str, x, y, font, color, align = 'center', alpha = 1, baseline = 'alphabetic') {
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(str, x, y);
  g.restore();
}

/** 一层"金尘"（hashiya 的金箔地）。 */
export function flecks(g, {x0, y0, x1, y1, n, seed, color, rMin = 0.5, rMax = 1.5, alpha = 0.5}) {
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, hashUnit(seed, i, 1));
    const y = lerp(y0, y1, hashUnit(seed, i, 2));
    const r = lerp(rMin, rMax, hashUnit(seed, i, 3));
    disc(g, x, y, r, color, alpha * (0.35 + 0.65 * hashUnit(seed, i, 4)));
  }
}

export default {
  TAU, clamp01, lerp, smoothstep, mix, add, sub, mul, lenOf, unitOf, normalOf, rotPt,
  polyPath, fill, fillMany, fillSmooth, rect, line, segs, polyline, curve,
  circlePts, arcPts, disc, ring, ellipsePts, bez3, bez2, atLine,
  cuspedArch, lobedPlaque, leafPts, bloom, rosetteKnot, text, flecks,
};
