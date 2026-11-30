// S10 · 画布工具：路径、叶片、皮革带、透光孔、灯、销钉。
//
// 这里只放与"怎么画"有关的东西；不读 global state，不缓存跨帧数据。
import {
  C, LAMP, TAU, clamp, clamp01, lerp, mix, rgba,
} from './palette.js';

/** 直线折线路径（不自动闭合）。 */
export function tracePoly(g, pts, closed = false) {
  if (!pts || pts.length === 0) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

/** 中点二次曲线：把任意折线画成柔和的闭合/开放轮廓。 */
export function traceSmooth(g, pts, closed = true) {
  if (!pts || pts.length < 3) {
    tracePoly(g, pts, closed);
    return;
  }
  const n = pts.length;
  const mid = (a, b) => ({x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5});
  if (closed) {
    const start = mid(pts[n - 1], pts[0]);
    g.beginPath();
    g.moveTo(start.x, start.y);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const next = mid(p, pts[(i + 1) % n]);
      g.quadraticCurveTo(p.x, p.y, next.x, next.y);
    }
    g.closePath();
  } else {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i];
      const next = mid(p, pts[i + 1]);
      g.quadraticCurveTo(p.x, p.y, next.x, next.y);
    }
    const last = pts[n - 1];
    const prev = pts[n - 2];
    g.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
  }
}

/** 沿折线生成带宽度的闭合带（用于颈、腿、皮革条）。 */
export function ribbon(pts, widths) {
  if (!pts || pts.length < 2) return [];
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const w = Math.max(0.1, widths[i] ?? widths[widths.length - 1] ?? 4);
    left.push({x: p.x + nx * w * 0.5, y: p.y + ny * w * 0.5});
    right.push({x: p.x - nx * w * 0.5, y: p.y - ny * w * 0.5});
  }
  return left.concat(right.reverse());
}

/** 羽毛/叶片：base → ctrl → tip，宽度在基部。 */
export function leafPath(g, base, ctrl, tip, width) {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * width * 0.5;
  const ny = (dx / len) * width * 0.5;
  g.beginPath();
  g.moveTo(base.x + nx, base.y + ny);
  g.quadraticCurveTo(ctrl.x + nx * 0.72, ctrl.y + ny * 0.72, tip.x, tip.y);
  g.quadraticCurveTo(ctrl.x - nx * 0.72, ctrl.y - ny * 0.72, base.x - nx, base.y - ny);
  g.closePath();
}

/** 幕布上的灯光强度（0..1）。灯在 (750,302)。 */
export function lightAt(x, y) {
  const dx = (x - LAMP.x) / 1.0;
  const dy = (y - LAMP.y) / 0.92;
  const d2 = dx * dx + dy * dy;
  return Math.exp(-d2 / (2 * 470 * 470));
}

/** 皮革孔里透出来的光色；靠近灯更白热。 */
export function holeColor(x, y, warm = 0) {
  const l = clamp01(lightAt(x, y) + warm);
  return mix(C.clothDeep, C.clothHot, 0.32 + 0.68 * l);
}

/** 在皮革上开一枚透光孔；带一圈深色皮革厚度。 */
export function hole(g, x, y, rx, ry, rot = 0, alpha = 0.92) {
  const col = holeColor(x, y);
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.2, rx), Math.max(0.2, ry), rot, 0, TAU);
  g.fill();
  g.globalAlpha = alpha * 0.8;
  g.strokeStyle = rgba(C.leather0, 0.9);
  g.lineWidth = Math.max(0.45, Math.min(rx, ry) * 0.35);
  g.stroke();
  g.restore();
}

/** 小圆点透光孔（成组调用时用一次 fill 更省，这里保持可读）。 */
export function dots(g, list, r, color, alpha = 0.8) {
  if (!list || list.length === 0) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  for (const p of list) {
    g.moveTo(p.x + r, p.y);
    g.arc(p.x, p.y, Math.max(0.1, p.r ?? r), 0, TAU);
  }
  g.fill();
  g.restore();
}

/** 径向光晕。 */
export function glow(g, x, y, r0, r1, stops) {
  const grad = g.createRadialGradient(x, y, Math.max(0.1, r0), x, y, Math.max(r0 + 0.1, r1));
  for (const s of stops) grad.addColorStop(s[0], s[1]);
  g.save();
  g.fillStyle = grad;
  g.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
  g.restore();
}

/** 关节销钉：深色角质座 + 金环 + 亮芯。 */
export function pin(g, x, y, r, {far = false, tint = C.gold} = {}) {
  const k = far ? 0.8 : 1;
  g.save();
  g.fillStyle = rgba(C.leather0, far ? 0.92 : 0.98);
  g.beginPath();
  g.arc(x, y, r * k, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(tint, far ? 0.55 : 0.9);
  g.lineWidth = Math.max(0.5, r * 0.18);
  g.stroke();
  g.fillStyle = rgba(C.amberPale, far ? 0.45 : 0.8);
  g.beginPath();
  g.arc(x, y, Math.max(0.35, r * 0.32), 0, TAU);
  g.fill();
  g.restore();
}

/** 一段竹杆：深影 + 竹肉 + 高光 + 竹节。 */
export function bambooRod(g, a, b, bend, width, alpha = 1) {
  const mx = (a.x + b.x) * 0.5 + bend;
  const my = (a.y + b.y) * 0.5;
  g.save();
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  // 影
  g.strokeStyle = rgba(C.shadow, 0.34);
  g.lineWidth = width + 2.2;
  g.beginPath();
  g.moveTo(a.x + 2.2, a.y + 2.6);
  g.quadraticCurveTo(mx + 2.2, my + 2.6, b.x + 2.2, b.y + 2.6);
  g.stroke();
  // 竹身
  g.strokeStyle = C.rod;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.quadraticCurveTo(mx, my, b.x, b.y);
  g.stroke();
  // 竹高光
  g.strokeStyle = rgba(C.rodLight, 0.62);
  g.lineWidth = Math.max(0.5, width * 0.3);
  g.beginPath();
  g.moveTo(a.x - 0.55, a.y);
  g.quadraticCurveTo(mx - 0.55, my, b.x - 0.55, b.y);
  g.stroke();
  // 三处竹节
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const p = {
      x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x,
      y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y,
    };
    g.strokeStyle = rgba(C.rodNode, 0.85);
    g.lineWidth = Math.max(0.7, width * 0.55);
    g.beginPath();
    g.moveTo(p.x - 2.2, p.y - 0.5);
    g.lineTo(p.x + 2.2, p.y + 0.5);
    g.stroke();
  }
  g.restore();
}

/** 金色描边 + 内侧暗线的皮革边。 */
export function rim(g, width = 1.2, color = C.gold, alpha = 0.85) {
  g.save();
  g.strokeStyle = rgba(color, alpha);
  g.lineWidth = width;
  g.stroke();
  g.restore();
}

/** 一个简单的卷草/藤蔓纹（用于山徽边框、木梁、灯匾）。 */
export function scroll(g, x, y, s, flip = 1, color = C.gold, alpha = 0.6, width = 1.2) {
  g.save();
  g.strokeStyle = rgba(color, alpha);
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + 12 * s * flip, y - 10 * s, x + 26 * s * flip, y + 8 * s, x + 18 * s * flip, y + 18 * s);
  g.bezierCurveTo(x + 12 * s * flip, y + 24 * s, x + 4 * s * flip, y + 18 * s, x + 8 * s * flip, y + 12 * s);
  g.stroke();
  g.restore();
}

/** 小圆点排（灯匾、木梁铆钉）。 */
export function beadRow(g, from, to, count, r, color, alpha) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = lerp(from.x, to.x, t);
    const y = lerp(from.y, to.y, t);
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  g.fill();
  g.restore();
}

export {tracePoly as poly};
