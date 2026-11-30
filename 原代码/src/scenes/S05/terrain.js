// S05 · 山径与石桥的地形（唯一一支 groundYAt）。
//
// 一条缓拱山径：x = 260 起坡，x = 1250 回到标准地线，最高 46 单位（840 → 794），
// 拱顶在 x = 755 —— 正好是 localT = 4.0 时骑手的 localX，所以第 3 小节强拍
// 骑手稳稳站在桥顶。两端用 (1 - cos) 型曲线，一阶导数为 0；x ≤ 260 / x ≥ 1250
// 恒等于 GROUND_Y，因此左右 120 单位接缝区严格平直。
//
// 桥面、路面、护栏、桥拱、骑手接地全部调用 groundYAt；绝不各画各的。
import {GROUND_Y} from '../../kit/constants.js';

const TAU = Math.PI * 2;

export const ROAD = Object.freeze({
  x0: 260,
  x1: 1250,
  cx: 755,
  rise: 46,
  startY: GROUND_Y,
  crownY: GROUND_Y - 46,
});

const L = ROAD.x1 - ROAD.x0;

/** 0（坡脚）→ 1（坡顶）→ 0（另一坡脚）；坡外恒 0。 */
export function roadHump(x) {
  if (!(x > ROAD.x0 && x < ROAD.x1)) return 0;
  const u = (x - ROAD.x0) / L;
  return 0.5 * (1 - Math.cos(TAU * u));
}

/** 本块唯一地形：路面/桥面 y（轮胎落地的那条线）。 */
export function groundYAt(x) {
  return GROUND_Y - ROAD.rise * roadHump(x);
}

/** dy/dx（弧度用 atan 取）。 */
export function groundSlope(x) {
  if (!(x > ROAD.x0 && x < ROAD.x1)) return 0;
  const u = (x - ROAD.x0) / L;
  return (-ROAD.rise * Math.PI * Math.sin(TAU * u)) / L;
}

/** 桥面在 x 处离标准地线的高差（0..46），给桥身/栏杆/溪涧定位用。 */
export function roadLift(x) {
  return GROUND_Y - groundYAt(x);
}

/**
 * 石桥：单孔拱桥，跨 x 600–910，拱顶在桥面之下。
 * 桥面本身 = groundYAt；桥身、拱券、栏杆、溪涧从这里取几何。
 */
export const BRIDGE = Object.freeze({
  x0: 600,
  x1: 910,
  cx: 755,
  archHalf: 96,
  deckThick: 13,
  archTopGap: 15,
  springY: 930,
  parapet: 26,
  postStep: 46,
});

/** 桥拱上缘 y（桥面板底再往下一点）；拱外返回 null。 */
export function archTopY(x) {
  const d = Math.abs(x - BRIDGE.cx);
  if (d >= BRIDGE.archHalf) return null;
  const u = d / BRIDGE.archHalf;
  const rise = Math.sqrt(Math.max(0, 1 - u * u));
  return BRIDGE.springY - (BRIDGE.springY - (groundYAt(BRIDGE.cx) + BRIDGE.deckThick + BRIDGE.archTopGap)) * rise;
}

/** 桥面下缘（石桥板底）。 */
export function deckBottomY(x) {
  return groundYAt(x) + BRIDGE.deckThick;
}

/** 溪涧水面：桥下一条低低的水带。 */
export const CREEK = Object.freeze({
  y: 916,
  x0: 500,
  x1: 980,
  depth: 14,
  fallX: 948,
});

export default {ROAD, BRIDGE, CREEK, roadHump, groundYAt, groundSlope, roadLift, archTopY, deckBottomY};
