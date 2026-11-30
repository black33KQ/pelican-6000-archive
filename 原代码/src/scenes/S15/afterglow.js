// Pure-function phosphor afterglow. Nine historical rider states are re-solved
// from localT - k*dt and redrawn with decay. No canvas accumulation, no state.
import {GROUND_Y, PITCH, V_STD} from '../../kit/constants.js';
import {solvePose} from '../../rig/pose.js';
import {transformPose} from '../../rig/transform.js';
import {panelSpeedIntegral} from '../../world/riderTrack.js';
import {clamp01} from './mathx.js';
import {warpAt, lissajousPhase, SPEED_FACTOR} from './gag.js';
import {jitterAt} from './trace.js';
import {drawGhostTrace} from './rider.js';
import {P} from './palette.js';

export const GHOST_DT = 0.048;
export const GHOST_COUNT = 9;
export const GHOST_DECAY = 0.72;

export function drawAfterglow(g, pose, ctx) {
  if (!pose || !pose.bike || !ctx) return 0;
  const lt = Number(ctx.localT);
  const dist = Number(ctx.dist);
  const t = Number(ctx.t);
  if (!(lt > 0.035) || !Number.isFinite(dist) || !Number.isFinite(t)) return 0;
  const originX = Number(pose.origin && pose.origin.x);
  if (!Number.isFinite(originX)) return 0;

  const I0 = panelSpeedIntegral(clamp01(lt / 8), SPEED_FACTOR);
  let drawn = 0;
  for (let k = GHOST_COUNT; k >= 1; k--) {
    const hlt = Math.max(0, lt - k * GHOST_DT);
    if (hlt <= 0.004) continue;
    const travel = PITCH * (I0 - panelSpeedIntegral(clamp01(hlt / 8), SPEED_FACTOR));
    if (!(travel > 0.02)) continue;
    const distK = dist - travel;
    const localXK = originX - travel;
    const age = Math.max(0, t - (lt - hlt));
    const riderK = solvePose({
      t: age,
      worldX: Number.isFinite(Number(ctx.worldX)) ? Number(ctx.worldX) - travel : 0,
      speed: V_STD,
      speedRatio: 1,
      dist: distK,
      pedalPhase: distK / V_STD,
      localX: localXK,
    });
    const poseK = transformPose(riderK, {localX: localXK, groundY: GROUND_Y, slopeAngle: 0});
    const warpK = warpAt(hlt);
    if (warpK > 0.35 && k > 5) continue;
    const alpha = 0.40 * Math.pow(GHOST_DECAY, k) * (1 - 0.62 * warpK);
    drawGhostTrace(g, poseK, {
      warp: warpK,
      phase: lissajousPhase(hlt),
      center: {x: localXK, y: 650},
      jitter: jitterAt(hlt),
      alpha,
      width: 1.0 + 0.15 * k,
      color: k >= 7 ? '#3FD277' : k >= 4 ? '#4BE383' : P.traceGhost,
      flicker: 1,
    });
    drawn++;
  }
  return drawn;
}
