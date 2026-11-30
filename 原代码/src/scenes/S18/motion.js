// S18 · time envelopes, VHS glitch schedule, camera override, statue performance.
//
// Every function is pure: only localT / localX / fixed maths. No clock, no
// unseeded randomness, no previous-frame state. The stage applies this module's
// cameraAt() with its own seam-safe weight, so the override is already 0 in the
// 120-unit edge zones; the scene-side envelopes below keep the *performance*
// (glitch, trail, gaze) off the seams as well.
import {STATUE} from './palette.js';
import {
  clamp, clamp01, lerp, smoothstep01, smoothRange, bump, mod,
} from './palette.js';

/** Raw localT with a safe default (mock contexts in F4 tests omit it). */
export function localOf(ctx) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : 0;
}

/** Rider reference x in panel-local units. */
export function xOf(ctx) {
  return Number.isFinite(ctx?.localX) ? ctx.localX : 750;
}

/** Rider distance travelled if the stage provides it, else 0. */
export function distOf(ctx) {
  return Number.isFinite(ctx?.dist) ? ctx.dist : 0;
}

export function panelOf(ctx) {
  return Number.isFinite(ctx?.panelIndex) ? ctx.panelIndex : 18;
}

/**
 * 0 in both 120-unit seam zones, 1 in the middle. Used for the RGB ghost,
 * neon trail, statue look and every other performance that must vanish before
 * the frame seam.
 */
export function edgeEnvelope(localX) {
  const x = Number.isFinite(localX) ? localX : 750;
  return smoothstep01((x - 120) / 120) * smoothstep01((1380 - x) / 120);
}

// ---------------------------------------------------------------------------
// Tape glitch schedule
// ---------------------------------------------------------------------------
/**
 * Short Gaussian pulses on the bar-2 beats and a few softer ones later.
 * Ambient flutter keeps the VHS alive between hits without moving geometry.
 */
const GLITCH_PULSES = Object.freeze([
  {t: 2.0, a: 0.58, s: 0.058},
  {t: 2.5, a: 0.88, s: 0.052},
  {t: 3.0, a: 0.66, s: 0.052},
  {t: 3.5, a: 1.05, s: 0.062},
  {t: 4.0, a: 0.5, s: 0.045},
  {t: 5.0, a: 0.36, s: 0.05},
  {t: 6.0, a: 0.52, s: 0.055},
  {t: 6.5, a: 0.66, s: 0.05},
]);

export function glitchAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  let g = 0.045 + 0.022 * (0.5 + 0.5 * Math.sin(t * 29.7 + 1.3));
  for (const p of GLITCH_PULSES) {
    const d = (t - p.t) / p.s;
    g += p.a * Math.exp(-d * d);
  }
  // A slow tape-wow term: never enough to move the rider, only the artefacts.
  g += 0.028 * (0.5 + 0.5 * Math.sin(t * 2.2 + 0.7));
  return clamp(g, 0, 1.25);
}

/** Glitch visible in this plate, fully faded inside both seam zones. */
export function glitchAtX(localX, localT) {
  return glitchAt(localT) * edgeEnvelope(localX);
}

/** Discrete 24 Hz clock for dropouts and pixel snow (pure function of t). */
export function frameStep(localT, fps = 24) {
  const t = Number.isFinite(localT) ? localT : 0;
  return Math.floor(t * fps + 1e-9);
}

/** VHS tracking band y, slowly crawling upwards. */
export function trackingY(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return mod(t * 0.135 + 0.19, 1) * 1180 - 120;
}

// ---------------------------------------------------------------------------
// Camera override
// ---------------------------------------------------------------------------
/** 2–3 bar push-in with a tiny floating wobble; identity at both seams. */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const push = bump(t, 2.2, 5.8);
  const wob = bump(t, 1.8, 6.2);
  return {
    zoom: 1 + 0.022 * push,
    offsetX: 2.6 * Math.sin(t * 3.1) * wob,
    offsetY: -5.0 * push,
  };
}

// ---------------------------------------------------------------------------
// Statue performance
// ---------------------------------------------------------------------------
/**
 * The marble bust is a flat vector bust, so the "turn" is a small rotation
 * around the neck pivot plus a tiny lateral shift. It wakes as the pelican
 * enters, follows it through the panel, and settles again in bar 4.
 */
export function statueState(localX, localT) {
  const x = Number.isFinite(localX) ? localX : 750;
  const t = Number.isFinite(localT) ? localT : 0;
  const gazeRaw = clamp((x - STATUE.cx) / 340, -1, 1);
  const wake = smoothRange(t, 1.55, 2.35) * (1 - smoothRange(t, 6.15, 6.9));
  const nod = Math.exp(-Math.pow((t - 4.02) / 0.34, 2));
  const tilt = 0.095 * gazeRaw * wake + 0.02 * Math.sin((t - 4.02) * 11.5) * nod;
  const shift = 2.2 * gazeRaw * wake;
  const shade = smoothRange(t, 3.82, 4.0) * (1 - smoothRange(t, 5.95, 6.35));
  const pop = Math.sin(Math.PI * clamp01((t - 3.82) / 0.24));
  const scale = 0.24 + 0.76 * shade + 0.1 * pop;
  const flash = Math.exp(-Math.pow((t - 4.03) / 0.065, 2));
  const glint = smoothRange(t, 4.06, 4.2) * (1 - smoothRange(t, 4.42, 4.72));
  const breakup = smoothRange(t, 5.95, 6.35);
  return {gaze: gazeRaw, wake, tilt, shift, shade, scale, flash, glint, breakup, nod};
}

/** Scale/alpha state for the cyber shades themselves. */
export function shadesState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const shade = smoothRange(t, 3.82, 4.0) * (1 - smoothRange(t, 5.95, 6.35));
  const pop = Math.sin(Math.PI * clamp01((t - 3.82) / 0.24));
  return {
    amount: shade,
    scale: 0.24 + 0.76 * shade + 0.1 * pop,
    glint: smoothRange(t, 4.06, 4.2) * (1 - smoothRange(t, 4.42, 4.72)),
    breakup: smoothRange(t, 5.95, 6.35),
  };
}

// ---------------------------------------------------------------------------
// Background motion
// ---------------------------------------------------------------------------
export function sunPulse(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return 0.5 + 0.5 * Math.sin(t * 0.42 - 0.6);
}

export function gridPhase(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return mod(t * 0.16, 1);
}

export function starTwinkle(seedIndex, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return 0.55 + 0.45 * Math.sin(t * (0.8 + (seedIndex % 7) * 0.17) + seedIndex * 1.7);
}

export function windowBob(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return {
    x: 2.1 * Math.sin(t * 0.73 + 0.4),
    y: 3.2 * Math.sin(t * 0.91 + 1.1),
  };
}

/** Slow progress-bar fill: never quite completes, like every 90s dialog. */
export function windowProgress(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const base = 0.12 + 0.72 * smoothRange(t, 0.2, 7.4);
  return clamp01(base + 0.018 * Math.sin(t * 2.7) - 0.02 * glitchAt(t));
}

/** 0..1 fade of the whole VHS layer at the very edge of the plate. */
export function vhsStrength(localX) {
  const x = Number.isFinite(localX) ? localX : 750;
  return lerp(0.72, 1, smoothstep01(x / 160)) * lerp(0.72, 1, smoothstep01((1500 - x) / 160));
}

export default {
  localOf, xOf, distOf, panelOf, edgeEnvelope, glitchAt, glitchAtX, frameStep, trackingY,
  cameraAt, statueState, shadesState, sunPulse, gridPhase, starTwinkle, windowBob,
  windowProgress, vhsStrength,
};
