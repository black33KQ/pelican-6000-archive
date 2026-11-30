// S12 · 星月夜 —— 数学、地形与形状工具（纯函数，无时钟/随机）
//
// 这里只有"形状"和"流场"：地面曲线、山脊线、夜空流场角度、色值混合。
// 所有随机都来自 kit/ink/prng.js 的 hashUnit(seed, i, salt)，与调用顺序无关。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {PLAN} from './palette.js';

export const TAU = Math.PI * 2;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep01 = (x) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const smootherstep01 = (x) => {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** 包到 (−π, π]，用于流场角度差。 */
export const wrapAngle = (a) => {
  let x = a;
  while (x > Math.PI) x -= TAU;
  while (x <= -Math.PI) x += TAU;
  return x;
};

/**
 * 骑行地面曲线（版块本地坐标，y 向下）。
 * x ∈ (250, 1340) 时抬升 PLAN.hill.rise，两端 sin² 的一阶导为 0 → C1；
 * 接缝区 [−120,120] / [1380,1620] 必须严格 840 且斜率 0（定义上成立）。
 */
export function groundYAt(x) {
  const {from, to, rise} = PLAN.hill;
  if (!(x > from && x < to)) return GROUND_Y;
  const u = (x - from) / (to - from);
  const s = Math.sin(Math.PI * u);
  return GROUND_Y - rise * s * s;
}

/** 地面斜率（解析差；只在画面里用来摆路面笔触）。 */
export function groundSlopeAt(x) {
  const {from, to, rise} = PLAN.hill;
  if (!(x > from && x < to)) return 0;
  const u = (x - from) / (to - from);
  return (-rise * 2 * Math.sin(Math.PI * u) * Math.cos(Math.PI * u) * Math.PI) / (to - from);
}

/** 远山脊线：阿尔卑斯的一道低矮起伏，收在 y 595–670。 */
export function farRidgeY(x) {
  return 624 + 24 * Math.sin(x / 236 + 0.7) + 11 * Math.sin(x / 97 + 2.1) + 6 * Math.sin(x / 41 + 4.4);
}

/** 近山脊：更低、更暗，村庄坐在它前面。 */
export function nearRidgeY(x) {
  return 706 + 17 * Math.sin(x / 181 + 1.4) + 7 * Math.sin(x / 79 + 0.3);
}

/** 村后台地（村屋脚下）。 */
export function villageBaseY(x) {
  return PLAN.village.baseY + 5 * Math.sin(x / 74 + 0.6) + 2.5 * Math.sin(x / 31 - 0.9);
}

/** 山脚到路面的坡地高度（用 0..1 参数插值）。 */
export function hillsideY(x, u) {
  return lerp(villageBaseY(x) + 6, groundYAt(x) - 2, clamp01(u));
}

/** 夜空的下边界（= 远山脊 + 一点余量）。 */
export const skylineY = (x) => farRidgeY(x) - 2;

/** 把夜空区域压成一条裁切路径，漩涡笔触不会溢出到山上。 */
export function clipSky(g) {
  g.beginPath();
  g.moveTo(-4, -4);
  g.lineTo(PANEL_WIDTH + 4, -4);
  g.lineTo(PANEL_WIDTH + 4, skylineY(PANEL_WIDTH + 4));
  for (let x = PANEL_WIDTH + 4; x >= -4; x -= 60) g.lineTo(x, skylineY(x));
  g.lineTo(-4, skylineY(-4));
  g.closePath();
  g.clip();
}

/** #rrggbb → [r,g,b]。 */
export function hexToRgb(hex) {
  let h = String(hex).trim();
  if (h[0] === '#') h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 颜色混合（只用于配色表之间的"第五档"，不做画面渐变）。 */
export function mix(a, b, t) {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  const u = clamp01(t);
  const s = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * u).toString(16).padStart(2, '0');
  return '#' + s(0) + s(1) + s(2);
}

/** rgba 字符串（半透明罩染用）。 */
export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

/** 极坐标 → 直角。 */
export const polarX = (cx, r, th) => cx + Math.cos(th) * r;
export const polarY = (cy, r, th) => cy + Math.sin(th) * r;

/** 二次贝塞尔单点。 */
export function quadAt(p0, pc, p1, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * pc.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * pc.y + t * t * p1.y,
  };
}

/** 折线采样（给轮廓排笔触用）。 */
export function samplePolyline(pts, count) {
  if (!Array.isArray(pts) || pts.length === 0) return [];
  if (pts.length === 1) return [{x: pts[0].x, y: pts[0].y}];
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const len = Math.hypot(dx, dy);
    segs.push({a: pts[i - 1], b: pts[i], len});
    total += len;
  }
  if (total < 1e-6) return [{x: pts[0].x, y: pts[0].y}];
  const out = [];
  for (let i = 0; i < count; i++) {
    let d = (i / Math.max(1, count - 1)) * total;
    for (const s of segs) {
      if (d <= s.len || s === segs[segs.length - 1]) {
        const u = s.len < 1e-9 ? 0 : clamp01(d / s.len);
        out.push({x: lerp(s.a.x, s.b.x, u), y: lerp(s.a.y, s.b.y, u)});
        break;
      }
      d -= s.len;
    }
  }
  return out;
}

/** 折线在参数 i 处的切线角。 */
export function tangentAt(pts, i) {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** 点到折线的最短距离（丝柏风场用）。 */
export function distToPolyline(px, py, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1].x;
    const ay = pts[i - 1].y;
    const bx = pts[i].x;
    const by = pts[i].y;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 < 1e-9 ? 0 : clamp01(((px - ax) * dx + (py - ay) * dy) / l2);
    const qx = ax + dx * u;
    const qy = ay + dy * u;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) best = d;
  }
  return best;
}

/** 一组点的包围盒。 */
export function bboxOf(pts) {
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
  return {x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}

/** 把一个多边形变成裁切路径（调用方负责 save/restore）。 */
export function clipPoly(g, pts) {
  if (!Array.isArray(pts) || pts.length < 3) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.clip();
}

/** 主方向角（用于在形状内部铺笔）。 */
export function principalAngle(pts) {
  if (!Array.isArray(pts) || pts.length < 2) return 0;
  let sx = 0;
  let sy = 0;
  for (let i = 1; i < pts.length; i++) {
    sx += pts[i].x - pts[i - 1].x;
    sy += pts[i].y - pts[i - 1].y;
  }
  return Math.atan2(sy, sx);
}

/**
 * 夜空流场角度：两个主涡的切向场 + 一条整体右上的漂移。
 * 笔触沿这个角度摆放，就会自然卷成梵高的漩涡。
 */
export function flowAngle(x, y) {
  let vx = 0.62;
  let vy = -0.10 + 0.16 * Math.sin((x + 240) / 320);
  const va = PLAN.vortexA;
  const vb = PLAN.vortexB;
  const dxa = x - va.x;
  const dya = y - va.y;
  const wa = Math.exp(-(dxa * dxa + dya * dya) / (va.r * va.r * 0.9));
  const ma = Math.hypot(dxa, dya) || 1;
  vx += (-dya / ma) * wa * 2.6;
  vy += (dxa / ma) * wa * 2.6;
  const dxb = x - vb.x;
  const dyb = y - vb.y;
  const wb = Math.exp(-(dxb * dxb + dyb * dyb) / (vb.r * vb.r * 0.9));
  const mb = Math.hypot(dxb, dyb) || 1;
  vx += (dyb / mb) * wb * 1.9;
  vy += (-dxb / mb) * wb * 1.9;
  return Math.atan2(vy, vx);
}

export default {groundYAt, farRidgeY, nearRidgeY, flowAngle};
