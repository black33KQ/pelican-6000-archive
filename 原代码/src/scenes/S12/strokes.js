// S12 · 厚涂笔触引擎
//
// 一笔 = 一条二次贝塞尔圆头粗线（颜料本体）＋（可选的）一条沿受光侧偏移的
// 细亮线（颜料脊线 / impasto ridge）。没有渐变、没有阴影模糊，厚度完全靠
// "同形不同色的两笔" 叠出来。
//
// 性能：一笔 4 次 canvas 调用（beginPath / moveTo / quadraticCurveTo / stroke），
// 带脊线 8 次；没有任何 save/restore，属性直接写（浏览器里属性赋值不产生光栅
// 开销）。固定种子生成几何，逐帧只做旋转/换色。
//
// 厚涂的第二种画法：在颜料本体的一侧再压一道"沟槽"（暗笔），另一侧压亮脊线，
// 一笔就同时有厚度和方向。paintAt / paintAtShaded 都只画，不做判断。

/** 一笔的画法（绝对坐标，弧度）。 */
export function paintAt(g, x, y, a, l, b, w, color, hi, alpha) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const nx = -sa;
  const ny = ca;
  const hx = x - ca * l * 0.5;
  const hy = y - sa * l * 0.5;
  const tx = x + ca * l * 0.5;
  const ty = y + sa * l * 0.5;
  const cx = x + nx * b;
  const cy = y + ny * b;
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(hx, hy);
  g.quadraticCurveTo(cx, cy, tx, ty);
  g.stroke();
  if (hi) {
    const off = w * 0.24;
    g.globalAlpha = alpha * 0.8;
    g.strokeStyle = hi;
    g.lineWidth = w > 2 ? w * 0.3 : w * 0.42;
    g.beginPath();
    g.moveTo(hx + nx * off, hy + ny * off);
    g.quadraticCurveTo(cx + nx * off, cy + ny * off, tx + nx * off, ty + ny * off);
    g.stroke();
  }
}

/**
 * 带受光脊线 / 背光沟槽的一笔。ridge 画在法线 +0.26w，groove 画在 −0.3w；
 * 两者都只在调用方明确给出颜色时落笔。这样一笔颜料就有"厚"的错觉。
 */
export function paintAtShaded(g, x, y, a, l, b, w, color, ridge, groove, alpha) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const nx = -sa;
  const ny = ca;
  const hx = x - ca * l * 0.5;
  const hy = y - sa * l * 0.5;
  const tx = x + ca * l * 0.5;
  const ty = y + sa * l * 0.5;
  const cx = x + nx * b;
  const cy = y + ny * b;
  if (groove) {
    const off = -w * 0.3;
    g.globalAlpha = alpha * 0.55;
    g.strokeStyle = groove;
    g.lineWidth = Math.max(1.4, w * 0.34);
    g.beginPath();
    g.moveTo(hx + nx * off, hy + ny * off);
    g.quadraticCurveTo(cx + nx * off, cy + ny * off, tx + nx * off, ty + ny * off);
    g.stroke();
  }
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(hx, hy);
  g.quadraticCurveTo(cx, cy, tx, ty);
  g.stroke();
  if (ridge) {
    const off = w * 0.26;
    g.globalAlpha = Math.min(1, alpha * 0.6);
    g.strokeStyle = ridge;
    g.lineWidth = Math.max(1, w * 0.3);
    g.beginPath();
    g.moveTo(hx + nx * off, hy + ny * off);
    g.quadraticCurveTo(cx + nx * off, cy + ny * off, tx + nx * off, ty + ny * off);
    g.stroke();
  }
}

/** 点簇（颜料的"厚点"）。 */
export function paintDot(g, x, y, r, color, alpha) {
  if (!(r > 0) || !(alpha > 0)) return;
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** 沿两点之间的一笔（带轻微随机弯度）。 */
export function strokeSeg(g, ax, ay, bx, by, w, color, hi, alpha, bend = 0) {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  paintAt(g, mx, my, Math.atan2(dy, dx), l, bend, w, color, hi, alpha);
}

/** 沿折线排笔：沿切向摆放，笔笔相接但不完全重合。 */
export function strokeAlong(g, pts, i, w, color, hi, alpha, length) {
  const p = pts[Math.min(pts.length - 1, Math.max(0, i))];
  const q = pts[Math.min(pts.length - 1, Math.max(0, i + 1))];
  const r = pts[Math.min(pts.length - 1, Math.max(0, i - 1))];
  const a = Math.atan2(q.y - r.y, q.x - r.x);
  paintAt(g, p.x, p.y, a, length, 0, w, color, hi, alpha);
}

/** 一段短圆弧（圆头），沿圆周的"断弧"用。 */
export function paintArc(g, x, y, r, a0, a1, w, color, alpha) {
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, a0, a1);
  g.stroke();
}

/** 一个与圆相切方向的短弧笔（起点角 th、跨度 span、半径 r）。 */
export function paintTangentArc(g, x, y, r, th, span, w, color, ridge, alpha) {
  paintArc(g, x, y, r, th, th + span, w, color, alpha);
  if (ridge) paintArc(g, x, y, r + w * 0.42, th + span * 0.12, th + span * 0.88, Math.max(1, w * 0.3), ridge, alpha * 0.8);
}

/** 笔触对象（预计算用）。 */
export function makeStroke(x, y, a, l, b, w, fam, ti, hi, alpha) {
  return {x, y, a, l, b, w, fam, ti, hi, alpha};
}

/** 极坐标笔触：绕 (vx,vy) 的半径 r、角度 th 处摆放（漩涡笔）。 */
export function makePolarStroke(vx, vy, r, th, a, l, b, w, fam, ti, hi, alpha) {
  return {vx, vy, r, th, a, l, b, w, fam, ti, hi, alpha};
}

/** 在极坐标笔触上落笔（rot = 额外转角）。 */
export function paintPolar(g, s, rot, tones, hilites, ripple) {
  const th = s.th + rot;
  const x = s.vx + Math.cos(th) * s.r;
  const y = s.vy + Math.sin(th) * s.r;
  const fam = tones[s.fam];
  let ti = s.ti;
  if (ripple) ti = (ti + 1) % fam.length;
  paintAt(g, x, y, s.a + rot, s.l, s.b, s.w, fam[ti], hilites[s.hi], s.alpha);
}

/**
 * 填充一个多边形（只用于"颜料底形"，随后一定被短笔覆盖）。
 * 底形是必要的：短笔之间总有缝隙，没有底形就会露出画布。
 */
export function fillPoly(g, pts, color, alpha) {
  if (!Array.isArray(pts) || pts.length < 3) return;
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fill();
}

export default {paintAt, paintAtShaded, paintDot, strokeSeg, strokeAlong, paintArc, fillPoly};
