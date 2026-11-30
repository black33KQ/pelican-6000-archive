// S07 · 路面 = 这张纸上画的"圣山（witz）"的轮廓。
//
// 一条 C1 连续的分段曲线：平 → 两级台地 → 长平台（山顶）→ 两级台地 → 平。
// 落差 60 单位（840 → 780），单级坡最大斜率 1.5×30/80 = 0.5625（29.3°）。
//
// **同源红线**：画路面、画山体砌石、画地栏剖面、画脚印、画石屑，
// 全部只能调用这里的 groundYAt / slopeAt；不许出现第二套曲线。
// 两处接缝区（|x| ≤ 120 与 |x - 1500| ≤ 120）恒 840、斜率 0：
// 曲线在 392 才起坡、1118 已回平，所以接缝区是天生的常量段。

import {GROUND_Y} from '../../kit/constants.js';
import {clamp01, smoothstep} from './geo.js';

/** 台地的分段（画砌石、画台阶阴影都用这张表）。 */
export const STEPS = Object.freeze([
  {kind: 'flat', x0: -40, x1: 392, y: 840},
  {kind: 'rise', x0: 392, x1: 472, y0: 840, y1: 810},
  {kind: 'flat', x0: 472, x1: 552, y: 810},
  {kind: 'rise', x0: 552, x1: 632, y0: 810, y1: 780},
  {kind: 'flat', x0: 632, x1: 878, y: 780},
  {kind: 'fall', x0: 878, x1: 958, y0: 780, y1: 810},
  {kind: 'flat', x0: 958, x1: 1038, y: 810},
  {kind: 'fall', x0: 1038, x1: 1118, y0: 810, y1: 840},
  {kind: 'flat', x0: 1118, x1: 1540, y: 840},
]);

/** 山顶平台的 x 范围（放小祠与供物）。 */
export const PLATEAU = Object.freeze({x0: 632, x1: 878, y: 780});

/** 两级坡的中心（放"折角石"与石屑）。 */
export const RISERS = Object.freeze([
  {x0: 392, x1: 472, y0: 840, y1: 810, dir: -1},
  {x0: 552, x1: 632, y0: 810, y1: 780, dir: -1},
  {x0: 878, x1: 958, y0: 780, y1: 810, dir: 1},
  {x0: 1038, x1: 1118, y0: 810, y1: 840, dir: 1},
]);

/**
 * 路面高度。唯一的一条曲线。
 * @param {number} x 面板 x（可以是负数 / 超出 1500：接缝区也要能取到 840）
 */
export function groundYAt(x) {
  if (!Number.isFinite(x)) return GROUND_Y;
  if (x <= 392 || x >= 1118) return GROUND_Y;
  if (x < 472) return 840 - 30 * smoothstep((x - 392) / 80);
  if (x < 552) return 810;
  if (x < 632) return 810 - 30 * smoothstep((x - 552) / 80);
  if (x < 878) return 780;
  if (x < 958) return 780 + 30 * smoothstep((x - 878) / 80);
  if (x < 1038) return 810;
  return 810 + 30 * smoothstep((x - 1038) / 80);
}

/** 斜率（dy/dx）。画砌石时用它把横缝"贴"在坡上。 */
export function slopeAt(x) {
  const e = 0.35;
  return (groundYAt(x + e) - groundYAt(x - e)) / (2 * e);
}

/** 角度（弧度），给"路面上的小物件"做贴地旋转。 */
export function angleAt(x) {
  return Math.atan(slopeAt(x));
}

/** 采样成折线（画路面 / 山体 / 地栏共用）。 */
export function groundPoints({from = -60, to = 1560, step = 6} = {}) {
  const pts = [];
  const n = Math.floor((to - from) / step);
  for (let i = 0; i <= n; i++) {
    const x = from + i * step;
    pts.push({x, y: groundYAt(x)});
  }
  return pts;
}

/** 把一条水平线"贴"在路面上（砌石横缝、地栏层线）。 */
export function offsetLine(dy, {from = -60, to = 1560, step = 8} = {}) {
  const pts = [];
  const n = Math.floor((to - from) / step);
  for (let i = 0; i <= n; i++) {
    const x = from + i * step;
    pts.push({x, y: groundYAt(x) + dy});
  }
  return pts;
}

/** 路面与地栏之间的"体"（用于填色：上边是 groundYAt，下边是固定底线）。 */
export function earthPoly(bottom = 1000, {from = -60, to = 1560, step = 8} = {}) {
  const top = groundPoints({from, to, step});
  return top.concat([{x: to, y: bottom}, {x: from, y: bottom}]);
}

/** 给定 x 处"这个点在不在路面之上"。 */
export function isAboveGround(x, y) {
  return y >= groundYAt(x);
}

/** 路面在 [x0, x1] 上的最小高度（放物件时避免穿地）。 */
export function minGroundIn(x0, x1) {
  let m = Infinity;
  for (let x = x0; x <= x1; x += 4) m = Math.min(m, groundYAt(x));
  return m;
}

/** 这个 x 落在哪一段（'flat' / 'rise' / 'fall'）。 */
export function segmentAt(x) {
  for (const s of STEPS) {
    if (x >= s.x0 && x < s.x1) return s;
  }
  return STEPS[STEPS.length - 1];
}

/** 0..1：这个 x 有多"高"（0 = 接缝平面，1 = 山顶平台）。用于压暗/提亮。 */
export function height01(x) {
  return clamp01((GROUND_Y - groundYAt(x)) / 60);
}

export default groundYAt;
