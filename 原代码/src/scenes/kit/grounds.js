// Ground helpers for the F4 skeleton.
//
// The standard skeleton ground is dead flat at GROUND_Y = 840, so every panel is
// seam-identical by construction. makeMidHill() exists for the *override probe*
// (scripts/test-f4.mjs, preview diagnostics) to prove that overrides.groundYAt is
// really read by the stage and that the two-wheel fit still returns exactly
// GROUND_Y / slope 0 inside the 120-unit seam zones.
import {GROUND_Y, PANEL_WIDTH, SEAM_MARGIN} from '../../kit/constants.js';

/** The standard skeleton ground: constant GROUND_Y, everywhere. */
export const standardGround = () => GROUND_Y;

/** Frozen identity used by every placeholder scene's overrides.groundYAt. */
export const STANDARD_GROUND_Y_AT = Object.freeze(standardGround);

// Canvas-safe band for legal mid-panel terrain (CONTRACT-F4 §5.2 / F4-21).
// The line may rise or dip, but never off the visible plate.
export const MID_GROUND_MIN_Y = 200;
export const MID_GROUND_MAX_Y = 960;

/**
 * Smooth mid-panel hill (canvas y decreases = up). Exactly GROUND_Y outside
 * [start, end] and C1 at both ends (sin^2 has zero derivative there), so the
 * seam zones stay flat. Only the override probe uses this.
 */
export function makeMidHill(start, end, height) {
  if (!(end > start)) throw new RangeError('makeMidHill: end must be > start');
  if (start < SEAM_MARGIN || end > PANEL_WIDTH - SEAM_MARGIN) {
    throw new RangeError('makeMidHill: the hill must stay inside the seam-safe middle');
  }
  return (localX) => {
    if (!(localX > start && localX < end)) return GROUND_Y;
    const u = (localX - start) / (end - start);
    return GROUND_Y - height * Math.sin(Math.PI * u) ** 2;
  };
}

/** Max |groundY - GROUND_Y| over both seam zones (must be 0 for any scene). */
export function seamZoneDeviation(groundYAt, step = 2) {
  let worst = 0;
  for (let x = -120; x <= SEAM_MARGIN; x += step) {
    worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND_Y));
  }
  for (let x = PANEL_WIDTH - SEAM_MARGIN; x <= PANEL_WIDTH + 120; x += step) {
    worst = Math.max(worst, Math.abs(groundYAt(x) - GROUND_Y));
  }
  return worst;
}

/**
 * Dense contract check for a legal mid-panel terrain override. Returns
 * {ok, worstX, y} — finite over [-120, PANEL_WIDTH+120], inside the canvas-safe
 * band, and exactly GROUND_Y / slope 0 in both seam zones.
 */
export function validateGroundCurve(groundYAt, step = 2) {
  if (typeof groundYAt !== 'function') return {ok: false, reason: 'not a function'};
  let worstY = -Infinity;
  let minY = Infinity;
  let worstX = 0;
  for (let x = -120; x <= PANEL_WIDTH + 120 + 1e-9; x += step) {
    const y = groundYAt(x);
    if (!Number.isFinite(y)) return {ok: false, reason: 'non-finite at x=' + x};
    if (y > worstY) {
      worstY = y;
      worstX = x;
    }
    if (y < minY) minY = y;
    if (y < MID_GROUND_MIN_Y || y > MID_GROUND_MAX_Y) {
      return {ok: false, reason: 'y ' + y + ' outside [' + MID_GROUND_MIN_Y + ', ' + MID_GROUND_MAX_Y + '] at x=' + x};
    }
    const inLeftSeam = x >= -120 && x <= SEAM_MARGIN;
    const inRightSeam = x >= PANEL_WIDTH - SEAM_MARGIN && x <= PANEL_WIDTH + 120;
    if ((inLeftSeam || inRightSeam) && Math.abs(y - GROUND_Y) > 1e-9) {
      return {ok: false, reason: 'seam zone not flat: y ' + y + ' at x=' + x};
    }
  }
  return {ok: true, worstX, worstY, minY};
}

/** Sampled ground polyline in panel units (drawing helper). */
export function groundPoints(groundYAt, {from = -40, to = PANEL_WIDTH + 40, step = 8} = {}) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundYAt(x)});
  return pts;
}

export default standardGround;
