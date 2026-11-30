// S14 · motion / terrain / seam envelopes / deterministic randomness.
//
// Everything here is a pure function of localT or localX. There is no clock, no
// frame counter and no module-level mutable state: the same localT always yields
// the same geometry and the same particle order.
import {GROUND_Y, PANEL_WIDTH, SEAM_MARGIN} from '../../kit/constants.js';
import {makePrng} from '../../kit/prng.js';
import {CAMERA_BUMP, WARP} from './palette.js';

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep01 = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
export const smoothstep = (a, b, x) => smoothstep01((x - a) / (b - a));
export const finite = (v, fallback) => (Number.isFinite(v) ? v : fallback);

/** The one and only road curve for S14 (C1 at both ends, exactly 840 outside). */
export function groundYAt(localX) {
  if (!(localX > WARP.start && localX < WARP.end)) return GROUND_Y;
  const u = (localX - WARP.start) / (WARP.end - WARP.start);
  return GROUND_Y - WARP.height * Math.sin(Math.PI * u) ** 2;
}

/** Local slope of the road (used only to lay cobbles / puddles along the curve). */
export function groundSlopeAt(localX) {
  const e = 0.5;
  return Math.atan2(groundYAt(localX + e) - groundYAt(localX - e), 2 * e);
}

/**
 * 0 inside the 120-unit seam zones, 1 by 290 units in. All non-rig decoration
 * (shadow, cape, collar, ears, lamp) is multiplied by this, so the seam zones
 * hold exactly the standard pelican scale and anchor of the neighbouring plates.
 */
export function seamEnvelope(localX) {
  const x = finite(localX, PANEL_WIDTH / 2);
  const left = smoothstep(SEAM_MARGIN, SEAM_MARGIN + 170, x);
  const right = smoothstep(PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH - SEAM_MARGIN - 170, x);
  return clamp01(left * right);
}

/** The one narrative envelope: 0 until 1.3 s, peak on the 4.0 s downbeat, 0 by 6.7 s. */
export function climbPulse(localT) {
  const t = finite(localT, 0);
  return clamp01(smoothstep(1.3, 3.5, t) * (1 - smoothstep(4.6, 6.7, t)));
}

/** Camera override: gentle push-in around the highlight, identity outside 1.7–6.3 s. */
export function cameraAt(localT) {
  const t = finite(localT, 0);
  const bump = clamp01(smoothstep(1.7, 3.0, t) * (1 - smoothstep(5.0, 6.3, t)));
  return {
    zoom: 1 + CAMERA_BUMP.zoom * bump,
    offsetX: CAMERA_BUMP.offsetX * bump,
    offsetY: CAMERA_BUMP.offsetY * bump,
  };
}

/** Quantised local time: the 1920s gate runs at 16 fps even inside a 60 fps render. */
export function quantTime(localT, fps) {
  const rate = Number.isFinite(fps) && fps > 0 ? fps : 16;
  return Math.floor(finite(localT, 0) * rate) / rate;
}

/**
 * Fresh deterministic generator for one particle layer.
 * The real stage passes makePrng as ctx.prng; the F4 minimal-context probes do
 * not, so we fall back to the same seeded mulberry32 implementation.
 */
export function rngFor(ctx, salt, fps = 16) {
  const make = typeof ctx?.prng === 'function' ? ctx.prng : makePrng;
  const panel = ctx?.panelId ?? 'S14';
  const q = quantTime(ctx?.localT ?? 0, fps);
  return make(String(panel) + '|' + salt + '|' + q.toFixed(4));
}

/** Stable seeded generator for static layout (masonry, chips, cobbles). */
export function staticRng(salt) {
  return makePrng('S14-static|' + salt);
}

/** Cheap signed wobble used by flames, wisps and wing flap. */
export function wobble(t, a = 1, b = 2.3, phase = 0.7) {
  return Math.sin(finite(t, 0) * a + phase) * 0.62 + Math.sin(finite(t, 0) * b + phase * 1.7) * 0.38;
}
