// Outro camera plan. The stage applies this through overrides.cameraAt(localT)
// with weight 1 (ignoreRightSeam) after the left seam ramp, so the returned
// offsets are relative to the frozen follow camera.
//
// base(localT) = V_STD * localT - (5 + V_STD * CAMERA_LAG) = 188.75 t - 71.0625
// (exact for every t >= 165.35 s; the scene needs no offsets before 166.3 s).
//
// F4-21 requires cameraAt(6).offsetX === 0 EXACTLY. The 6.0 s branches below are
// literal zeros; the curves on both sides approach zero with zero slope.
import {CAMERA_LAG} from '../../kit/constants.js';
import {clamp, clamp01, smoothstep01} from './mathx.js';
import {L} from './palette.js';

export const V_STD = 188.75;
export const OUTRO_START = 165;
export const BASE_CAM0 = -(5 + V_STD * CAMERA_LAG); // -71.0625
export const BAY_CAM = L.bayX + L.bayW / 2; // 1594
export const PUSH_END = 8.6;
export const HOLD_ZOOM = 1.82;
export const FINAL_ZOOM = 2.02;
export const FINAL_CAM_Y = 566;

export const baseCameraLocalX = (localT) => V_STD * localT + BASE_CAM0;

const OFFSET_AT_PUSH_END = BAY_CAM - baseCameraLocalX(PUSH_END); // 41.8125
const LEAD = 280;

/**
 * Five moves:
 *   0.0-1.27  follow the rider through the seam (weight still ramping)
 *   1.27-3.2  lead by up to 280 u so the 7x3 wall settles into frame by ~168 s
 *   3.2-6.0   let the rider catch up; at exactly 6.0 the offset is zero
 *   6.0-8.6   push in on the empty bay
 *   8.6-12    hold the bay (the offset cancels the base camera exactly)
 */
function offsetXAt(localT) {
  const t = clamp(localT, 0, 12);
  if (t <= 1.27) return 0;
  if (t < 3.2) return LEAD * smoothstep01((t - 1.27) / (3.2 - 1.27));
  if (t < 6) return LEAD * (1 - smoothstep01((t - 3.2) / (6 - 3.2)));
  if (t <= PUSH_END) return OFFSET_AT_PUSH_END * smoothstep01((t - 6) / (PUSH_END - 6));
  return OFFSET_AT_PUSH_END - V_STD * (t - PUSH_END);
}

function zoomAt(localT) {
  const t = clamp(localT, 0, 12);
  if (t <= 4) return 1;
  if (t <= 6) return 1 - 0.04 * smoothstep01((t - 4) / 2);
  if (t <= PUSH_END) return 0.96 + (HOLD_ZOOM - 0.96) * smoothstep01((t - 6) / (PUSH_END - 6));
  return HOLD_ZOOM + (FINAL_ZOOM - HOLD_ZOOM) * smoothstep01((t - PUSH_END) / (12 - PUSH_END));
}

function offsetYAt(localT) {
  const t = clamp(localT, 0, 12);
  if (t <= 6) return 0;
  if (t <= PUSH_END) return 40 * smoothstep01((t - 6) / (PUSH_END - 6));
  return 40 + (FINAL_CAM_Y - 500 - 40) * smoothstep01((t - PUSH_END) / (12 - PUSH_END));
}

/** Frozen interface: {zoom, offsetX, offsetY} in panel units. */
export function cameraAt(localT) {
  if (localT === 6) return {zoom: 0.96, offsetX: 0, offsetY: 0};
  return {
    zoom: zoomAt(localT),
    offsetX: offsetXAt(localT),
    offsetY: offsetYAt(localT),
  };
}

/** Everything needed to document / test the plan without touching the stage. */
export const CAMERA_KEYS = Object.freeze([
  {localT: 0, zoom: 1, offsetX: 0, offsetY: 0, note: 'seam follow'},
  {localT: 1.27, zoom: 1, offsetX: 0, offsetY: 0, note: 'seam ramp complete'},
  {localT: 3.2, zoom: 1, offsetX: LEAD, offsetY: 0, note: 'wall lead, peak'},
  {localT: 4, zoom: 1, offsetX: LEAD * (1 - smoothstep01(0.8 / 2.8)), offsetY: 0, note: 'wall reveal'},
  {localT: 6, zoom: 0.96, offsetX: 0, offsetY: 0, note: 'freezeLocalT / keyframe'},
  {localT: 8.6, zoom: HOLD_ZOOM, offsetX: OFFSET_AT_PUSH_END, offsetY: 40, note: 'bay centred'},
  {localT: 12, zoom: FINAL_ZOOM, offsetX: OFFSET_AT_PUSH_END - V_STD * (12 - PUSH_END), offsetY: FINAL_CAM_Y - 500, note: 'final freeze'},
]);

/** Camera centre (panel-local) that the stage will actually use. */
export function effectiveCameraLocalX(localT) {
  return baseCameraLocalX(localT) + offsetXAt(localT);
}

/** Progress 0..1 through the push (handy for foreground parallax). */
export function pushProgress(localT) {
  return clamp01((localT - 6) / (PUSH_END - 6));
}
