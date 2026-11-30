// S02 · 绘图小工具（纯函数，只用传进来的 ctx）
//
// 埃及壁画的线条只有两种：碳黑硬轮廓、赭红细起稿线。这里的 helper 只负责
// 把点列变成 path、把颜色变成 rgba，不做任何风格判断（风格在 wall/figures/rider 里）。

export const TAU = Math.PI * 2;

export function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smooth(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function easeOut(t) {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

export function easeIn(t) {
  const x = clamp01(t);
  return x * x;
}

// ---------------------------------------------------------------------------
// 颜色
// ---------------------------------------------------------------------------
const HEX = /^#([0-9a-fA-F]{6})$/;

export function parseHex(hex) {
  const m = HEX.exec(String(hex));
  if (!m) return [0, 0, 0];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgba(hex, alpha = 1) {
  const [r, g, b] = parseHex(hex);
  const a = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

export function mix(hexA, hexB, t) {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const k = clamp01(t);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * k));
  return `#${((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1)}`;
}

export const lighten = (hex, t) => mix(hex, '#FFFFFF', t);
export const darken = (hex, t) => mix(hex, '#000000', t);

// ---------------------------------------------------------------------------
// 点列 / path
// ---------------------------------------------------------------------------
export function toPath(g, pts, close = true) {
  if (!pts || pts.length === 0) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
}

export function fillPoly(g, pts, color, alpha = 1) {
  if (!pts || pts.length < 3) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  toPath(g, pts, true);
  g.fill();
  g.restore();
}

export function strokePoly(g, pts, width, color, alpha = 1, close = false, join = 'round') {
  if (!pts || pts.length < 2) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = join;
  g.lineCap = join === 'round' ? 'round' : 'butt';
  toPath(g, pts, close);
  g.stroke();
  g.restore();
}

/** 平涂 + 硬轮廓一次成型（埃及画法最常见的两步）。 */
export function inkPoly(g, pts, fill, line, width, alpha = 1) {
  fillPoly(g, pts, fill, alpha);
  strokePoly(g, pts, width, line, alpha, true, 'round');
}

export function line(g, x1, y1, x2, y2, width, color, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

export function rect(g, x, y, w, h, color, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

export function box(g, x, y, w, h, width, color, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.strokeRect(x, y, w, h);
  g.restore();
}

export function disc(g, x, y, r, color, alpha = 1) {
  if (!(r > 0)) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.restore();
}

export function ring(g, x, y, rIn, rOut, color, alpha = 1, a0 = 0, a1 = TAU) {
  const mid = (rIn + rOut) / 2;
  if (!(mid > 0) || rOut - rIn <= 0) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = rOut - rIn;
  g.beginPath();
  g.arc(x, y, mid, a0, a1);
  g.stroke();
  g.restore();
}

export function ell(g, x, y, rx, ry, rot, color, alpha = 1) {
  if (!(rx > 0) || !(ry > 0)) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
  g.restore();
}

export function ellLine(g, x, y, rx, ry, rot, width, color, alpha = 1) {
  if (!(rx > 0) || !(ry > 0)) return;
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// 点列生成
// ---------------------------------------------------------------------------
export function arcPts(cx, cy, r, a0, a1, n = 24, rx = r, ry = r, rot = 0) {
  const pts = [];
  const steps = Math.max(2, Math.round(n));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    pts.push({
      x: cx + px * Math.cos(rot) - py * Math.sin(rot),
      y: cy + px * Math.sin(rot) + py * Math.cos(rot),
    });
  }
  return pts;
}

/** 椭圆弧但只取外侧一段（用于扇面、翼缘）。 */
export function ellipseRingPts(cx, cy, rx, ry, rot, a0, a1, n = 32) {
  return arcPts(cx, cy, 1, a0, a1, n, rx, ry, rot);
}

export function quadPts(p0, c, p1, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
      y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
    });
  }
  return pts;
}

export function cubicPts(p0, c0, c1, p1, n = 16) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x: u * u * u * p0.x + 3 * u * u * t * c0.x + 3 * u * t * t * c1.x + t * t * t * p1.x,
      y: u * u * u * p0.y + 3 * u * u * t * c0.y + 3 * u * t * t * c1.y + t * t * t * p1.y,
    });
  }
  return pts;
}

/** Chaikin 抹角：把折线变成柔和的轮廓（用于树冠、烟、布褶）。 */
export function chaikin(pts, iterations = 2) {
  let out = pts;
  for (let k = 0; k < iterations; k++) {
    if (out.length < 3) return out;
    const next = [out[0]];
    for (let i = 0; i < out.length - 1; i++) {
      const a = out[i];
      const b = out[i + 1];
      next.push({x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25});
      next.push({x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75});
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

/** 沿折线等距取点（画车轮辐条、珠链、水纹时用）。 */
export function along(pts, count) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segs.push(d);
    total += d;
  }
  const out = [];
  if (total <= 1e-6) return out;
  for (let k = 0; k <= count; k++) {
    let dist = (total * k) / count;
    let i = 0;
    while (i < segs.length - 1 && dist > segs[i]) {
      dist -= segs[i];
      i++;
    }
    const t = segs[i] <= 1e-6 ? 0 : dist / segs[i];
    out.push({
      x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
      y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
      angle: Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x),
    });
  }
  return out;
}

/** 把一条粗线画成两端带锥度的“芦苇笔”形状（用于车架、杖、笔）。 */
export function tapered(g, a, b, w0, w1, color, alpha = 1) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.cos(ang + Math.PI / 2);
  const ny = Math.sin(ang + Math.PI / 2);
  const pts = [
    {x: a.x - nx * w0 / 2, y: a.y - ny * w0 / 2},
    {x: b.x - nx * w1 / 2, y: b.y - ny * w1 / 2},
    {x: b.x + nx * w1 / 2, y: b.y + ny * w1 / 2},
    {x: a.x + nx * w0 / 2, y: a.y + ny * w0 / 2},
  ];
  fillPoly(g, pts, color, alpha);
}

/** 沿折线画一串珠子。 */
export function beads(g, pts, count, r, color, alpha = 1) {
  const dots = along(pts, count);
  for (const p of dots) disc(g, p.x, p.y, r, color, alpha);
}
