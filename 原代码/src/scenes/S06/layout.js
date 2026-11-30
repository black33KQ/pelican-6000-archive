// S06 · 版面坐标与节拍工具（1500×1000 · GROUND_Y = 840）
//
// 一条汴河、一座真正拱起的虹桥、两岸市肆、一堵远城墙。
// 全部是常量与纯函数（同输入同输出）；绘制模块只从这里取坐标与包络。
//
// 竖向读法（自下而上）：
//   0–330     天：绢地留白 + 淡赭天光 + 云气 + 题跋
//   330–620   远城 / 对岸柳林 / 屋顶
//   620–840   两岸市肆（左十千脚店、右茶肆）+ 桥头表木
//   654–840   虹桥桥面（骑手层），拱顶 654
//   676–918   桥身叠梁拱与桥台
//   858–1000  汴河水面（货船过桥、渔舟、系泊船、鸭群）
//   960–1000  近岸苇草与石砾（最低的前景带）
import {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT, PITCH, SEAM_MARGIN} from '../../kit/constants.js';
import {BRIDGE, deckY, deckSlope, deckHump, archTopY, archBotY} from './terrain.js';

export {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT, PITCH, SEAM_MARGIN};
export {BRIDGE, deckY, deckSlope, deckHump, archTopY, archBotY};

export const TAU = Math.PI * 2;

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clampRange = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const smoothstep = (v) => {
  const u = clamp01(v);
  return u * u * (3 - 2 * u);
};

/** 0→1 的平滑窗：t 在 [a,b] 内 smoothstep。 */
export function window01(t, a, b) {
  if (!(b > a)) return t >= b ? 1 : 0;
  return smoothstep((t - a) / (b - a));
}

/** 一个 0→1→0 的驼峰（a→peak→b）。 */
export function hump(t, a, peak, b) {
  if (t <= a || t >= b) return 0;
  return t <= peak ? window01(t, a, peak) : 1 - window01(t, peak, b);
}

export const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
export const easeIn = (t) => clamp01(t) ** 3;

// ---------------------------------------------------------------------------
// 天 / 远城
// ---------------------------------------------------------------------------
export const SKY = Object.freeze({top: 0, hazeTop: 62, horizon: 330});

export const CITY = Object.freeze({
  wallX0: 1150,
  wallX1: 1500,
  wallTop: 574,
  wallBase: 640,
  tower: Object.freeze({x0: 1262, x1: 1412, eave: 532, top: 468}),
});

/** 对岸柳林 / 远屋顶的基线。 */
export const FAR_BANK = Object.freeze({line: 630, slope: 664});

// ---------------------------------------------------------------------------
// 汴河
// ---------------------------------------------------------------------------
export const RIVER = Object.freeze({
  far: 858,
  near: 1000,
  waterline: 902,
  rippleTop: 868,
  rippleBottom: 992,
  bank: 840,
  deck: 884,
});

// ---------------------------------------------------------------------------
// 两岸道路 / 市肆基脚 / 近岸
// ---------------------------------------------------------------------------
export const ROAD = Object.freeze({leftEnd: BRIDGE.x0, rightStart: BRIDGE.x1, ground: GROUND_Y, coping: 852, seam: 44});
export const MARKET = Object.freeze({base: 840, plaza: 812});
export const TERRACE = Object.freeze({top: 958, slope: 980, water: 994, bottom: 1000});

/** 骑手读数带（构图避让用）。 */
export const RIDER_BAND = Object.freeze({top: 286, bottom: 840, left: 20, right: 1480});

export default {
  PANEL_WIDTH, PANEL_HEIGHT, GROUND_Y, TAU, SKY, CITY, FAR_BANK, RIVER, ROAD, MARKET, TERRACE,
  BRIDGE, deckY, deckSlope, deckHump, archTopY, archBotY, RIDER_BAND,
  clamp01, lerp, clampRange, smoothstep, window01, hump, easeOut, easeIn,
};
