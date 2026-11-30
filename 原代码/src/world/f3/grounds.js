// F3 panel ground functions + the two-wheel contact fit.
//
// Contract rule (F1 §2.2 / 02 §1): the seam zones (localX <= 120 or >= 1380)
// MUST sit exactly on GROUND_Y with zero slope. Panel 2 may undulate in the
// middle only; both ground functions below are exactly GROUND_Y outside their
// span, so the seam zones are flat by construction.
import {GROUND_Y, GUTTER, PANEL_WIDTH, SEAM_MARGIN} from '../../kit/constants.js';
import {BIKE} from '../../rig/constants.js';

/** Flat standard ground. */
export const flatGround = () => GROUND_Y;

/**
 * Smooth mid-panel hill (canvas y decreases = up). Exactly GROUND_Y outside
 * [start, end]; C1 at both ends (sin^2 has zero derivative there).
 */
export function makeHillGround(start, end, height) {
  return (x) => {
    if (!(x > start && x < end)) return GROUND_Y;
    const u = (x - start) / (end - start);
    return GROUND_Y - height * Math.sin(Math.PI * u) ** 2;
  };
}

export const F3_HILL = Object.freeze({start: 330, end: 1170, height: 26});

/**
 * Two-wheel ground fit (F2 CONTRACT-F2 §4.1): the secant through both contact
 * points keeps both tyres on the curve instead of only the reference point.
 * In the seam zones the ground is constant so the fit degenerates to slope 0
 * and groundY = GROUND_Y - identical on both sides of a seam.
 */
export function twoWheelFit(groundYAt, localX, wheelbase = BIKE.wheelbase) {
  const half = wheelbase / 2;
  const y1 = groundYAt(localX - half);
  const y2 = groundYAt(localX + half);
  return {
    groundY: (y1 + y2) / 2,
    slopeAngle: Math.atan2(y2 - y1, 2 * half),
  };
}

/** Max |groundY - GROUND_Y| sampled over the seam zones of a ground function. */
export function seamZoneDeviation(groundYAt, step = 2) {
  let worst = 0;
  for (let x = -100; x <= SEAM_MARGIN; x += step) {
    worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND_Y));
  }
  for (let x = PANEL_WIDTH - SEAM_MARGIN; x <= PANEL_WIDTH + 120; x += step) {
    worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND_Y));
  }
  return worst;
}

/** Sampled polyline of a ground function (panel units). */
export function groundPoints(groundYAt, {from = -GUTTER / 2, to = PANEL_WIDTH + GUTTER / 2, step = 8} = {}) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundYAt(x)});
  return pts;
}

export default flatGround;
