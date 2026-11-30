// S06 · 虹桥地形（真正骑过虹桥的桥面曲线）
//
// 本文件只定义"桥面在哪里"：groundYAt / deckY 是同一支函数，桥面、桥栏、桥身、
// 桥台、车辙、轮胎重贴合全部从这里取 y。两端一阶导数为 0（cos 型拱），
// x < x0 / x > x1 恒等于 GROUND_Y，所以左右 120 单位接缝区严格平直。
//
// 纯常量 + 纯函数；不读时间、不读随机、不碰 DOM。
import {GROUND_Y} from '../../kit/constants.js';

export const TAU = Math.PI * 2;

/**
 * 虹桥参数（版块本地单位）。
 *   x0/x1  桥脚（与两岸平地的交点）
 *   cx     拱顶
 *   height 拱高（840 → 654）
 *   archGapCrown / archGapEnd 桥面到拱背的净距（拱顶薄、桥头厚）
 */
export const BRIDGE = Object.freeze({
  x0: 330,
  x1: 1170,
  cx: 750,
  endY: GROUND_Y,
  height: 186,
  crestY: GROUND_Y - 186,
  archGapCrown: 22,
  archGapEnd: 66,
  archThick: 12,
  deckThick: 10,
  railTop: 64,
  railBottom: 12,
  postStep: 44,
  abutW: 36,
});

const X0 = BRIDGE.x0;
const X1 = BRIDGE.x1;
const L = X1 - X0;

/** 0（桥脚）→ 1（拱顶）→ 0（另一桥脚）；桥外恒 0。 */
export function deckHump(x) {
  if (!(x > X0 && x < X1)) return 0;
  const u = (x - X0) / L;
  return 0.5 * (1 - Math.cos(TAU * u));
}

/** 桥面 y（上缘，轮胎落地的那条线）。桥外恒 GROUND_Y。 */
export function deckY(x) {
  return BRIDGE.endY - BRIDGE.height * deckHump(x);
}

/** 桥面坡度 dy/dx（弧度用 atan 取）。桥外 0。 */
export function deckSlope(x) {
  if (!(x > X0 && x < X1)) return 0;
  const u = (x - X0) / L;
  return (-BRIDGE.height * Math.PI * Math.sin(TAU * u)) / L;
}

/** 拱背净距（桥面 → 拱背）：拱顶 22，桥头 66。 */
export function archGap(x) {
  return BRIDGE.archGapCrown + (BRIDGE.archGapEnd - BRIDGE.archGapCrown) * (1 - deckHump(x));
}

/** 拱背上缘 y（桥面之下）。 */
export function archTopY(x) {
  return deckY(x) + archGap(x);
}

/** 拱背下缘 y（拱圈厚 12）。 */
export function archBotY(x) {
  return archTopY(x) + BRIDGE.archThick;
}

/** 场景的 overrides.groundYAt：就是 deckY 本身。 */
export const groundYAt = deckY;

export default {BRIDGE, deckHump, deckY, deckSlope, archGap, archTopY, archBotY, groundYAt};
