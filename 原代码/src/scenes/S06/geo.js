// S06 · 本场的落笔工具。
//
// 界画（jiehua）的语言是"界尺"：等宽、平直、正圆、平涂、色不盖线。
// 这与 F5 工具包的毛笔模型（提按 / 飞白 / 湿晕）正好相反，所以：
//   * 建筑、桥、船、器物、车、瓦垄 → 原生 strokeStyle/lineWidth 的等宽直线（rule / segs）；
//   * 柳条、水纹、衣纹、羽缘这些**该有笔意**的地方 → F5 的 stroke（保留毛笔语言）；
//   * 淡彩 → F5 的 washPoly（有纸质感的淡染）与本地 flat（纯平涂）。
// 纯函数；随机只走 hashUnit(seed, i, salt)。
import {
  smoothPath, polyPath, bboxOf, catmullRom, resample, normalsOf, dist as pdist,
} from '../../kit/ink/geometry.js';
import {stroke as inkStroke, dot as inkDot} from '../../kit/ink/brush.js';
import {washPoly} from '../../kit/ink/wash.js';
import {withAlpha, mixHex} from '../../kit/ink/palette.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {TAU, clamp01, lerp} from './layout.js';

export {TAU, clamp01, lerp, hashUnit, bboxOf, withAlpha, mixHex, inkStroke, inkDot, washPoly};

// ---------------------------------------------------------------------------
// 路径与直线（界尺）
// ---------------------------------------------------------------------------
export function polyPathTo(g, pts, close = true) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  return true;
}

/** 一条等宽直线（无提按、无飞白——界画）。 */
export function rule(g, x1, y1, x2, y2, w, color, alpha) {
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

/** 一批同款直线，合成一条路径一次描完（几千根线也只有一次 stroke）。 */
export function segs(g, list, w, color, alpha) {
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

/** 折线（界画：直线段连成，不圆滑）。 */
export function ruleLine(g, pts, w, color, alpha, close = false) {
  if (!pts || pts.length < 2 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.stroke();
  g.restore();
}

/** 正圆（64 段真圆）。 */
export function circlePts(cx, cy, r, n = 64) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out[i] = {x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r};
  }
  return out;
}

export function ringRule(g, cx, cy, r, w, color, alpha, n = 64) {
  ruleLine(g, circlePts(cx, cy, r, n), w, color, alpha, true);
}

/** 圆弧（界画的正圆弧，用于桥洞、伞面、瓦当）。 */
export function arcRule(g, cx, cy, r, a0, a1, w, color, alpha, steps = 40) {
  if (alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

export function arcPts(cx, cy, r, a0, a1, steps = 32) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

// ---------------------------------------------------------------------------
// 平涂 / 淡彩
// ---------------------------------------------------------------------------
/** 纯平涂（界画的矿物色：色块是平的，变化交给墨线）。 */
export function flat(g, pts, color, alpha) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  polyPathTo(g, pts, true);
  g.fill();
  g.restore();
}

/** 平滑平涂（鸟身、水波这类需要圆润边缘的色块）。 */
export function flatSmooth(g, pts, color, alpha) {
  if (!pts || pts.length < 3 || alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  smoothPath(g, pts, true);
  g.fill();
  g.restore();
}

/** 矩形平涂（墙面、书箱、桥板）。 */
export function flatRect(g, x, y, w, h, color, alpha) {
  if (alpha <= 0.002) return;
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** F5 的淡彩（有纸感、有边缘水线）。 */
export function washFace(g, pts, o = {}) {
  if (!pts || pts.length < 3) return;
  washPoly(g, pts, {
    color: o.color,
    alpha: o.alpha ?? 0.2,
    seed: o.seed ?? 'face',
    mottleCount: o.mottle ?? 12,
    tide: o.tide ?? 0.3,
    granulation: o.granulation ?? 0.3,
    direction: o.direction ?? 1,
    airFade: o.airFade ?? 0,
    airColor: o.airColor ?? '#F3E9CC',
    smooth: o.smooth !== false,
  });
}

/** 柔和的高光/云气：纸色径向渐变（不用 ctx.filter，F5 §8 禁止）。 */
export function veil(g, x, y, rx, ry, alpha, color = '#F3E9CC', rot = 0) {
  if (alpha <= 0.002 || rx <= 0 || ry <= 0) return;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  grad.addColorStop(0, withAlpha(color, alpha));
  grad.addColorStop(0.55, withAlpha(color, alpha * 0.6));
  grad.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** 竖向渐变带（天光、水面、绢的旧气）。 */
export function vband(g, x, y, w, h, stops) {
  if (h <= 0 || w <= 0) return;
  const grad = g.createLinearGradient(0, y, 0, y + h);
  for (const s of stops) grad.addColorStop(clamp01(s[0]), s[1]);
  g.save();
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** 一撮墨点（苔、砂、钉帽、瓦当）。 */
export function dabs(g, pts, r, color, alpha, seed) {
  if (!pts || !pts.length) return;
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < pts.length; i++) {
    const rr = r * (0.7 + 0.6 * hashUnit(seed, i, 1));
    g.globalAlpha = clamp01(alpha * (0.72 + 0.4 * hashUnit(seed, i, 2)));
    g.beginPath();
    g.arc(pts[i].x, pts[i].y, rr, 0, TAU);
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 几何小工具
// ---------------------------------------------------------------------------
export const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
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
export const at = (a, b, t) => ({x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t)});
export const along = (p, dir, k) => ({x: p.x + dir.x * k, y: p.y + dir.y * k});

/** 从 a 到 b 的等宽"扁带"四边形（桥面、路缘、木构件），厚度 t。 */
export function bandQuad(a, b, t) {
  const n = normalOf(sub(b, a));
  const h = mul(n, t * 0.5);
  return [add(a, h), add(b, h), sub(b, h), sub(a, h)];
}

/** 沿折线取点（0..1）。 */
export function atLine(pts, t) {
  if (!pts || pts.length === 0) return {x: 0, y: 0};
  if (pts.length === 1) return {...pts[0]};
  const u = clamp01(t) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(u));
  return at(pts[i], pts[i + 1], u - i);
}

/** 在折线上按弧长均匀取 n 个点。 */
export function evenAlong(pts, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(atLine(pts, n === 1 ? 0.5 : i / (n - 1)));
  return out;
}

/** 平行细线组（瓦垄、竹节、百叶）。 */
export function slats(g, x0, x1, yTop, yBot, count, w, color, alpha) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = lerp(x0, x1, t);
    list.push([x, yTop, x, yBot]);
  }
  segs(g, list, w, color, alpha);
  return list;
}

export {catmullRom, resample, normalsOf, pdist};
export default {
  rule, segs, ruleLine, circlePts, ringRule, arcRule, arcPts, flat, flatSmooth, flatRect,
  washFace, veil, vband, dabs, polyPathTo, mid, add, sub, mul, lenOf, unitOf, normalOf, rotPt,
  at, along, bandQuad, atLine, evenAlong, slats,
};