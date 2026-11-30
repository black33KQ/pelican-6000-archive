// S17 · pure timing/orchestration for the chat-window scene.
//
// All internal performance is a pure function of localT (60 fps) and q =
// ctx.quantizedLocalT (10 fps). The world position, wheel angle and the window
// jolt are NEVER quantised. The only cross-frame state in this film is the one
// the frozen stage supplies. See brief/scenes/S17-design.md §5.
import {clamp, clamp01, smoothRange, smoothstep01, mod, bump} from './palette.js';

export const JOLT_T = 4.0;
export const SEND_T = 6.0;
export const SHAKE_PEAK = 12;

export function localOf(ctx) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : 0;
}

export function qOf(ctx) {
  return Number.isFinite(ctx?.quantizedLocalT) ? ctx.quantizedLocalT : localOf(ctx);
}

export function localXOf(ctx) {
  return Number.isFinite(ctx?.localX) ? ctx.localX : 750;
}

export function distOf(ctx) {
  return Number.isFinite(ctx?.dist) ? ctx.dist : 0;
}

/**
 * Exactly 0 in both 120-unit seam zones, 1 in the middle.
 * Every gestural extra (jolt, glitch, bell, blink, dust, speed lines) is
 * multiplied by this so the two halves of a crossing are plain sprites.
 */
export function seamEnvelope(localX) {
  const x = Number.isFinite(localX) ? localX : 750;
  return smoothstep01((x - 120) / 120) * smoothstep01((1380 - x) / 120);
}

/**
 * Window jolt. Starts exactly at localT = 4.0, but the envelope is zero at the
 * instant itself so the freeze frame (137.000 s) is a clean composition; then a
 * 7.4 Hz + 12.5 Hz decaying two-tone jitter throws the UI contents around while
 * the composer shelf, the rider and the ground stay dead still.
 */
export function uiJolt(localT, localX) {
  const t = Number.isFinite(localT) ? localT : 0;
  const seam = seamEnvelope(localX);
  const tau = t - JOLT_T;
  if (!(tau > 0)) return {x: 0, y: 0, force: 0, seam};
  const env = smoothstep01(tau / 0.035) * Math.exp(-4.2 * tau);
  const env2 = smoothstep01(tau / 0.05) * Math.exp(-6.6 * tau);
  const x = (SHAKE_PEAK * env * Math.sin(tau * 47.0) + 3.6 * env2 * Math.sin(tau * 79.0 + 0.9)) * seam;
  const y = (6.2 * env * Math.sin(tau * 39.0 + 1.3) + 2.0 * env2 * Math.sin(tau * 61.0 + 0.4)) * seam;
  return {x: clamp(x, -18, 18), y: clamp(y, -10, 10), force: env * seam, seam};
}

/** Horizontal-only jitter for the picture inside the fixed media frame. */
export function mediaJoltX(localT, localX) {
  return uiJolt(localT, localX).x * 0.55;
}

/** Scanline tearing; 10 fps, fades out before the fourth bar. */
export function glitchState(localT, localX) {
  const t = Number.isFinite(localT) ? localT : 0;
  const seam = seamEnvelope(localX);
  const k = t - JOLT_T;
  if (k <= 0.02 || k > 0.9) return {alpha: 0, bands: [], seam};
  const alpha = 0.42 * (1 - smoothRange(k, 0.45, 0.9)) * seam;
  const bands = [];
  for (let i = 0; i < 3; i++) {
    bands.push({
      y: 498 + ((i * 137 + 61) % 300),
      h: 7 + i * 3,
      dx: (i % 2 === 0 ? 1 : -1) * (10 + i * 7),
      tone: i % 2 === 0 ? '#57E0C0' : '#FF4F9A',
    });
  }
  return {alpha, bands, seam};
}

/** A bubble pop: 0 before its beat, 1 after 0.18 s. */
export function bubbleEnter(localT, at) {
  const t = Number.isFinite(localT) ? localT : 0;
  const u = smoothstep01(clamp01((t - at) / 0.18));
  return {u, alpha: u, scale: 0.82 + 0.18 * u, dy: (1 - u) * 16};
}

/** The "窗口抖动" system toast: in before 4.0, hold, then leave. */
export function toastState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const enter = smoothstep01(clamp01((t - 3.80) / 0.16));
  const exit = smoothstep01(clamp01((t - 5.0) / 0.22));
  const visible = enter > 0 && exit < 1;
  return {
    visible,
    alpha: visible ? enter * (1 - exit) : 0,
    dx: (1 - enter) * 150 + exit * 24,
    dy: -exit * 24,
    enter,
    exit,
    flash: bump(t, 3.80, 4.18),
  };
}

const TYPED = '骑得不错！';

export function typeState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  let count = 0;
  if (t >= 2.25 && t < 6.0) {
    count = Math.min(TYPED.length, Math.floor((t - 2.25) / 0.24) + 1);
    if (t >= 3.45) count = TYPED.length;
  }
  const text = TYPED.slice(0, count);
  const sending = t >= 5.6 && t < 6.0;
  return {
    count,
    text,
    sending,
    placeholder: t >= 6.0 || t < 2.25,
    caret: t < 6.0 ? (t < 3.45 ? true : Math.floor(t * 2.5) % 2 === 0) : Math.floor(t * 2.5) % 2 === 0,
  };
}

export function sendPressed(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return t >= 5.84 && t < 6.04;
}

export function sentFlash(localT) {
  return bump(localT, 6.0, 6.55);
}

export function messageCount(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  let n = 3;
  if (t >= 2.0) n += 1;
  if (t >= 5.0) n += 1;
  if (t >= SEND_T) n += 1;
  return n;
}

/** Friend "对方正在输入…" dot phase; 10 fps stepping. */
export function typingDot(q) {
  const t = Number.isFinite(q) ? q : 0;
  return 1 + (Math.floor(t / 0.34) % 3);
}

export function gifFrame(q) {
  const t = Number.isFinite(q) ? q : 0;
  return 1 + (Math.floor(mod(t, 2.0) * 12) % 24);
}

export function gifProgress(localT) {
  return mod(localT / 2.0, 1);
}

export function onlinePulse(q) {
  return 0.55 + 0.45 * (0.5 + 0.5 * Math.cos((Number.isFinite(q) ? q : 0) * 2.4));
}

/** A single 10 fps blink at 5.3 s, gated away from the seams. */
export function blinkState(q, localX) {
  const t = Number.isFinite(q) ? q : 0;
  const seam = seamEnvelope(localX);
  return t >= 5.3 && t < 5.42 && seam > 0.5;
}

/** Bell ring a beat after the window jolt. */
export function bellState(localT, localX) {
  const t = Number.isFinite(localT) ? localT : 0;
  const seam = seamEnvelope(localX);
  const env = bump(t, 4.42, 4.95) * seam;
  return {env, alpha: env, on: env > 0.02};
}

/** Little hearts after the 2.0 s bubble. */
export function heartsState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const k = (t - 2.0) / 0.95;
  if (k < 0 || k > 1) return {alpha: 0, k: 0};
  return {alpha: Math.sin(Math.PI * k) * 0.95, k};
}

/** Mouse pointer keyframes (path + click windows). */
const CURSOR_KEYS = Object.freeze([
  {t: 0.35, x: 1120, y: 334},
  {t: 1.15, x: 1392, y: 488},
  {t: 1.62, x: 1392, y: 488},
  {t: 1.95, x: 1232, y: 878},
  {t: 2.18, x: 1232, y: 878},
  {t: 3.0, x: 1310, y: 620},
  {t: 5.35, x: 1404, y: 878},
  {t: 5.86, x: 1404, y: 878},
  {t: 6.28, x: 1470, y: 812},
]);

function cursorPos(t) {
  if (t < CURSOR_KEYS[0].t) return {...CURSOR_KEYS[0], u: 0};
  for (let i = 1; i < CURSOR_KEYS.length; i++) {
    const a = CURSOR_KEYS[i - 1];
    const b = CURSOR_KEYS[i];
    if (t <= b.t) {
      const u = smoothstep01(clamp01((t - a.t) / Math.max(0.001, b.t - a.t)));
      return {x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, u};
    }
  }
  return {...CURSOR_KEYS[CURSOR_KEYS.length - 1], u: 1};
}

export function cursorState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const pos = cursorPos(t);
  const visible = t >= 0.35 && t < 6.35;
  const clicks = [1.62, 2.18, 5.9];
  let click = 0;
  for (const c of clicks) click = Math.max(click, bump(t, c - 0.03, c + 0.16));
  return {visible, x: pos.x, y: pos.y, click};
}

/** Subtle CRT scanline alpha for the GIF well (does not move). */
export function scanAlpha() {
  return 0.055;
}

/** The status-bar strip's connection blip. */
export function statusBlip(q) {
  return 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((Number.isFinite(q) ? q : 0) * 5.2));
}

/** Icon-only "shake" envelope for the toolbar's 抖一抖 button. */
export function shakeButton(localT) {
  return bump(localT, 3.95, 4.6);
}

export {TYPED};
