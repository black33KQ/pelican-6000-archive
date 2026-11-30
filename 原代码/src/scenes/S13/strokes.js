// S13 · 表现主义笔触原语（纯函数；只依赖参数与固定种子）
//
// 设计目标：用"锥形厚涂短笔 + 抖动复描轮廓 + 干笔飞白"三件套，做出蛋彩/蜡笔的
// 粗哑质感。每个函数只设自己需要的样式，画完把 globalAlpha 复位为 1；不做任何
// 跨帧缓存或状态读取。
import {hashUnit} from '../../kit/ink/prng.js';
import {clamp01, hexToRgb, tracePolyline, TAU} from './geo.js';

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** 半透明颜色（避免每笔都拼 rgba 字符串时出错）。 */
export function withAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp01(alpha) + ')';
}

/**
 * 一根锥形厚涂笔触：从 (x,y) 沿 angle 方向长 len，中段向法线弯 bend，宽 width。
 * 用一条封闭的二次曲线带填充，端部自然收尖；不是圆头线条的"塑料管"。
 */
export function paintAt(g, x, y, angle, len, bend, width, color, hi, alpha) {
  const L = num(len, 1);
  const W = num(width, 1);
  if (!(L > 0.01) || !(W > 0.01)) return;
  const a = num(angle, 0);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const nx = -s;
  const ny = c;
  const ux = c;
  const uy = s;
  const w0 = W * 0.5;
  const w1 = W * 0.16;
  const wm = W * 0.42;
  const mx = x + ux * L * 0.52 + nx * bend;
  const my = y + uy * L * 0.52 + ny * bend;
  const tx = x + ux * L;
  const ty = y + uy * L;
  g.globalAlpha = clamp01(num(alpha, 1));
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + nx * w0, y + ny * w0);
  g.quadraticCurveTo(mx + nx * wm, my + ny * wm, tx + nx * w1, ty + ny * w1);
  g.lineTo(tx - nx * w1, ty - ny * w1);
  g.quadraticCurveTo(mx - nx * wm, my - ny * wm, x - nx * w0, y - ny * w0);
  g.closePath();
  g.fill();
  if (hi && W > 2.2) {
    const hx = x + nx * W * 0.12;
    const hy = y + ny * W * 0.12;
    g.globalAlpha = clamp01(num(alpha, 1)) * 0.62;
    g.strokeStyle = hi;
    g.lineWidth = Math.max(0.5, W * 0.18);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx, hy);
    g.quadraticCurveTo(mx + nx * wm * 0.2, my + ny * wm * 0.2, tx * 0.92 + hx * 0.08, ty * 0.92 + hy * 0.08);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** 细线笔触（排线 / 辐条 / 雨丝）。 */
export function paintStroke(g, x1, y1, x2, y2, width, color, alpha, cap = 'round') {
  g.globalAlpha = clamp01(num(alpha, 1));
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.35, num(width, 1));
  g.lineCap = cap;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.globalAlpha = 1;
}

/** 二次曲线细笔（波浪、喉囊褶、水纹）。 */
export function paintCurve(g, a, ctrl, b, width, color, alpha) {
  g.globalAlpha = clamp01(num(alpha, 1));
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.35, num(width, 1));
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
  g.stroke();
  g.globalAlpha = 1;
}

export function paintDot(g, x, y, r, color, alpha) {
  if (!(r > 0)) return;
  g.globalAlpha = clamp01(num(alpha, 1));
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
}

export function paintArc(g, cx, cy, r, a0, a1, width, color, alpha) {
  if (!(r > 0)) return;
  g.globalAlpha = clamp01(num(alpha, 1));
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.35, num(width, 1));
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.stroke();
  g.globalAlpha = 1;
}

export function fillPoly(g, pts, color, alpha) {
  if (!Array.isArray(pts) || pts.length < 3) return;
  g.globalAlpha = clamp01(num(alpha, 1));
  g.fillStyle = color;
  if (!tracePolyline(g, pts, true)) return;
  g.fill();
  g.globalAlpha = 1;
}

export function strokePoly(g, pts, width, color, alpha, closed = false) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  g.globalAlpha = clamp01(num(alpha, 1));
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.35, num(width, 1));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (!tracePolyline(g, pts, closed)) return;
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * 抖动复描轮廓：沿折线每 step 点落一笔，方向取局部切线，位置/角度由固定种子抖动。
 * 这是表现主义"轮廓在发抖"的主要手段；amp=0 时严格贴合 pose（接缝区用）。
 */
export function roughOutline(g, pts, {
  color = '#241A3A', width = 3, alpha = 0.9, seed = 'outline', amp = 2.2,
  step = 2, passes = 2, taper = 0.7,
} = {}) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const n = pts.length;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < n; i += Math.max(1, step)) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const jx = (hashUnit(seed + '/x/' + pass, i, 0) - 0.5) * 2 * amp;
      const jy = (hashUnit(seed + '/y/' + pass, i, 1) - 0.5) * 2 * amp;
      const ja = (hashUnit(seed + '/a/' + pass, i, 2) - 0.5) * 0.22 * Math.min(1, amp);
      const len = (7 + 8 * hashUnit(seed + '/l/' + pass, i, 3)) * taper;
      paintAt(g, pts[i].x + jx, pts[i].y + jy, ang + ja, len, (hashUnit(seed + '/b/' + pass, i, 4) - 0.5) * 2,
        width * (0.7 + 0.6 * hashUnit(seed + '/w/' + pass, i, 5)), color, null, alpha * (0.55 + 0.45 * hashUnit(seed + '/o/' + pass, i, 6)));
    }
  }
}

/**
 * 在一个多边形内部铺短笔（clip + 网格）。toneFn(u,v) 返回 0..1 的明度档。
 * 用于鹈鹕身体、长袍、桥面、水面等"厚涂内部"。
 */
export function hatchPoly(g, pts, {
  colors = ['#000'], seed = 'hatch', step = 9, angle = 0, angleJitter = 0.5,
  length = [8, 22], width = [2, 6], alpha = 0.5, curve = 2, toneFn = () => 0.5,
  jitter = 0.35, ridge = null,
} = {}) {
  if (!Array.isArray(pts) || pts.length < 3 || !colors.length) return;
  g.save();
  if (!tracePolyline(g, pts, true)) {
    g.restore();
    return;
  }
  g.clip();
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  let i = 0;
  for (let yy = y0 - step; yy <= y1 + step; yy += step) {
    for (let xx = x0 - step; xx <= x1 + step; xx += step) {
      const jx = xx + (hashUnit(seed + '/x', i, 0) - 0.5) * step * 1.25;
      const jy = yy + (hashUnit(seed + '/y', i, 1) - 0.5) * step * 1.25;
      const u = clamp01(((jx - x0) / Math.max(1, x1 - x0)) * 0.5 + 0.5);
      const v = clamp01(((jy - y0) / Math.max(1, y1 - y0)) * 0.5 + 0.5);
      let tone = toneFn(u, v, jx, jy) + (hashUnit(seed + '/t', i, 2) - 0.5) * jitter;
      tone = clamp01(tone);
      const idx = Math.max(0, Math.min(colors.length - 1, Math.round(tone * (colors.length - 1))));
      const a = angle + (hashUnit(seed + '/a', i, 3) - 0.5) * angleJitter +
        (0.18 * (jy - cy)) / Math.max(1, y1 - y0) * 0.6;
      const L = length[0] + (length[1] - length[0]) * hashUnit(seed + '/l', i, 4);
      const W = width[0] + (width[1] - width[0]) * hashUnit(seed + '/w', i, 5);
      paintAt(g, jx, jy, a, L, (hashUnit(seed + '/c', i, 6) - 0.5) * curve, W,
        colors[idx], ridge ? ridge[idx] : null,
        alpha * (0.68 + 0.32 * hashUnit(seed + '/o', i, 7)));
      i++;
    }
  }
  // 让 (cx,cy) 不被 tree-shaking 抱怨（实际用于上面的微弯曲）。
  void ca;
  void sa;
  void cx;
  void cy;
  g.restore();
}

/** 干笔飞白：沿折线随机留白的高光短笔。 */
export function dryBrushLine(g, pts, {color = '#F4E38D', width = 1.2, alpha = 0.3, seed = 'dry', every = 3} = {}) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  for (let i = 1; i < pts.length - 1; i += every) {
    if (hashUnit(seed, i, 0) < 0.38) continue;
    const a = pts[i - 1];
    const b = pts[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    paintAt(g, pts[i].x, pts[i].y, ang, 4 + 6 * hashUnit(seed, i, 1),
      (hashUnit(seed, i, 2) - 0.5) * 1.5, width * (0.7 + 0.8 * hashUnit(seed, i, 3)),
      color, null, alpha * (0.5 + 0.5 * hashUnit(seed, i, 4)));
  }
}

/**
 * 粗哑的"木板/岩石"边：沿基线横向排一组短笔，颜色从亮到暗。
 */
export function grittyEdge(g, pts, {color = '#2A1B2A', hi = '#7A4235', width = 2.2, alpha = 0.7, seed = 'grit', dir = 1} = {}) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-3) continue;
    paintAt(g, a.x, a.y, ang + (hashUnit(seed, i, 0) - 0.5) * 0.32,
      l * (0.9 + 0.5 * hashUnit(seed, i, 1)), 0, width * (0.7 + 0.6 * hashUnit(seed, i, 2)),
      color, null, alpha * (0.6 + 0.4 * hashUnit(seed, i, 3)));
    if (hi && i % 3 === 0) {
      paintAt(g, a.x + dir * 0.8, a.y - 1.2, ang, l * 0.8, 0, width * 0.35, hi, null, alpha * 0.5);
    }
  }
}

/** 木牌上的粗漆汉字：暗影 + 主漆 + 干笔高光；只画最简短的单字。 */
export function roughGlyph(g, str, x, y, size, color, shadow, seed = 'glyph', align = 'center') {
  const sx = (hashUnit(seed, 0, 0) - 0.5) * 2.2;
  const sy = (hashUnit(seed, 0, 1) - 0.5) * 2.2;
  g.save();
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = '900 ' + size + 'px "Noto Serif SC", "STKaiti", "SimSun", serif';
  g.globalAlpha = 0.92;
  g.fillStyle = shadow;
  g.fillText(str, x + sx + 1.6, y + sy + 1.8);
  g.globalAlpha = 0.98;
  g.fillStyle = color;
  g.fillText(str, x + sx, y + sy);
  g.globalAlpha = 0.4;
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.6, size * 0.018);
  g.strokeText(str, x + sx - 1.1, y + sy - 1.3);
  g.globalAlpha = 1;
  g.restore();
}

export default {paintAt, paintStroke, paintDot, paintArc, fillPoly, roughOutline, hatchPoly};
