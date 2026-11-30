// S11 · Tokaido causeway terrain.
//
// The road is flat 840 outside [380, 940]. Inside that span it rises 24 units
// on a sin^2 hump, with zero slope at both feet. This gives the rider a real
// "over the low stone causeway" beat while keeping both 120-unit seam zones at
// exactly 840 / slope 0 (F4-21).
//
// groundYAt() is the single source of truth: the road surface, stone paving,
// bridge rail, puddles, house foundation and traveller feet all call it.
import {GROUND_Y} from '../../kit/constants.js';

export const BRIDGE = Object.freeze({x0: 380, x1: 940, height: 24});

export function bridgeHump(x) {
  const {x0, x1} = BRIDGE;
  if (!(x > x0 && x < x1)) return 0;
  const u = (x - x0) / (x1 - x0);
  return Math.sin(Math.PI * u) ** 2;
}

export function groundYAt(x) {
  return GROUND_Y - BRIDGE.height * bridgeHump(x);
}

export function slopeAngleAt(x, eps = 0.25) {
  const dy = groundYAt(x + eps) - groundYAt(x - eps);
  return Math.atan2(dy, eps * 2);
}

export default {BRIDGE, bridgeHump, groundYAt, slopeAngleAt};
