// S15 time-base gag: the wrong fine-tune knob switches the scope to X-Y,
// folds the rider into a Lissajous knot, then snaps him back on bar 3.
// Everything here is a pure function of localT.
import {PANEL_WIDTH, V_STD} from '../../kit/constants.js';
import {P} from './palette.js';
import {
  TAU, clamp, clamp01, smoothstep, plateau, window01, bump, easeOutCubic, mod1,
} from './mathx.js';
import {beamLines, beamDots, L} from './trace.js';

/** 8% time-base slow-down through bars 2–3; framework compensates in bars 1/4. */
export const SPEED_FACTOR = 0.92;

/** Lissajous fold amount: 0 = normal rider, 1 = full X-Y knot. */
export function warpAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const rise = smoothstep((t - 2.12) / 0.40);
  const fall = 1 - smoothstep((t - 3.92) / 0.09);
  const breath = 0.965 + 0.035 * Math.sin((t - 2.4) * 6.5);
  const pre = 0.055 * window01(t, 1.98, 2.12, 0.06);
  return clamp01(Math.max(rise * fall * breath, pre));
}

/** Large background Lissajous stays a little longer than the rider fold. */
export function xyFieldFade(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const d = t - 4.0;
  const tail = d > 0 ? 0.62 * Math.exp(-d / 0.34) : 0;
  return clamp01(Math.max(warpAt(t), tail));
}

export function lissajousPhase(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return 0.42 + (t - 2.5) * 0.55 + 0.16 * Math.sin(t * 2.0);
}

/** A small push-in centred on the bar-3 snap; exactly 1/0 outside and at localT 3. */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const h = plateau(t, 4.0, 4.0, 0.55, 0.72);
  const breathe = 1 + 0.0016 * Math.sin(t * 2.4);
  return {zoom: 1 + 0.014 * h * breathe, offsetX: 0, offsetY: -3.2 * h};
}

/** Physical fine-tune knob angle (radians). */
export function knobAngle(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const base = -2.75;
  const turn = smoothstep((t - 1.96) / 0.22) * (1 - smoothstep((t - 3.92) / 0.10));
  const tremor = 0.022 * Math.sin(t * 17.3) * plateau(t, 2.1, 3.9, 0.15, 0.10);
  const over = -0.13 * Math.exp(-Math.pow((t - 4.06) / 0.045, 2));
  return base + 0.86 * turn + tremor + over;
}

/** Front-panel indicator lamp: warms up, blinks while the X-Y mode is on. */
export function lampLevel(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const warm = smoothstep((t - 0.18) / 0.5);
  const gag = plateau(t, 2.0, 3.9, 0.12, 0.35);
  const blink = 0.5 + 0.5 * Math.sin(TAU * 3.3 * (t - 2.0));
  const out = plateau(t, 0.3, 7.6, 0.4, 0.35);
  return clamp01((0.35 + 0.5 * warm) * out + 0.30 * gag * blink);
}

/** Power-on sync flash around the incoming beat. */
export function syncFlash(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return window01(t, 0.02, 0.52, 0.10);
}

/** The snap is centred on bar 3's downbeat (localT 4.0). */
export function flashLevel(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const d = t - 4.0;
  if (d < -0.12 || d > 0.62) return 0;
  if (d < 0) return smoothstep((d + 0.12) / 0.12) * 0.55;
  return Math.exp(-d / 0.13) * (0.75 + 0.25 * Math.cos(d * 34));
}

/** 0 = eye open, 1 = eye closed. One blink at localT 5.0. */
export function blinkAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return clamp01(bump(t, 4.97, 5.17) * 1.15);
}

/** A faint retrace pulse as the time base locks again in bar 4. */
export function retraceLevel(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return window01(t, 7.18, 7.62, 0.09);
}

function lissajousPoints(cx, cy, ax, ay, a, b, phase, n = 360) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * TAU;
    out.push({
      x: cx + ax * Math.sin(a * u + phase),
      y: cy + ay * Math.sin(b * u + phase * 0.73 + 0.6),
    });
  }
  return out;
}

/**
 * Large, dim Lissajous field behind the rider. Uses the same phosphor batcher so
 * the background math and the rider fold look like one instrument.
 */
export function drawLissajousField(g, {cx, cy}, localT) {
  const fade = xyFieldFade(localT);
  if (fade < 0.015) return;
  const ph = lissajousPhase(localT);
  const main = lissajousPoints(cx + 12, cy, 318, 240, 2, 3, ph);
  const second = lissajousPoints(cx - 8, cy + 6, 236, 176, 5, 4, ph * 1.27 + 0.8);
  beamLines(g, [L(main, true)], {
    color: '#54F08A', width: 1.2, alpha: 0.28 * fade, hot: null, flicker: 1,
  });
  beamLines(g, [L(second, true)], {
    color: '#3FC978', width: 0.9, alpha: 0.20 * fade, hot: null, flicker: 1,
  });
  const dots = [];
  for (let i = 0; i < 34; i++) {
    const u = (i / 34) * TAU;
    dots.push({
      x: cx + 12 + 318 * Math.sin(2 * u + ph),
      y: cy + 240 * Math.sin(3 * u + ph * 0.73 + 0.6),
    });
  }
  beamDots(g, dots, {color: '#9CFFBE', hot: '#FFFFFF', r: 1.1, alpha: 0.24 * fade, blur: 8});
}

/** The bar-3 snap: expanding ring, rays, a time-base flash and a baseline kick. */
export function drawSnapEffects(g, pose, localT) {
  const fl = flashLevel(localT);
  if (fl < 0.01) return;
  const t = localT;
  const d = Math.max(0, t - 4.0);
  const cx = pose?.origin?.x ?? 750;
  const cy = 648;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';

  // radial wash
  const grad = g.createRadialGradient(cx, cy, 20, cx, cy, 760);
  grad.addColorStop(0, 'rgba(210,255,214,' + (0.115 * fl).toFixed(4) + ')');
  grad.addColorStop(0.35, 'rgba(96,255,146,' + (0.045 * fl).toFixed(4) + ')');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 96, PANEL_WIDTH, 762);

  // two shock rings
  const rad = 88 + 760 * easeOutCubic(d / 0.55);
  g.strokeStyle = 'rgba(224,255,220,' + (0.52 * fl).toFixed(4) + ')';
  g.lineWidth = 1.2 + 2.4 * (1 - clamp01(d / 0.55));
  g.shadowColor = '#B6FFD0';
  g.shadowBlur = 18;
  g.beginPath();
  g.arc(cx, cy, rad, 0, TAU);
  g.stroke();
  g.globalAlpha = 0.55;
  g.beginPath();
  g.arc(cx, cy, rad * 0.72, 0, TAU);
  g.stroke();

  // radial rays
  g.globalAlpha = clamp01(0.55 * fl);
  g.strokeStyle = '#C8FFD8';
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.13;
    const r0 = 56 + 60 * easeOutCubic(d / 0.4);
    const r1 = r0 + (36 + 200 * easeOutCubic(d / 0.5)) * (i % 3 === 0 ? 1 : 0.55);
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  g.stroke();

  // baseline kick
  g.globalAlpha = clamp01(0.42 * fl);
  g.strokeStyle = '#D8FFE0';
  g.lineWidth = 1.6;
  g.shadowBlur = 22;
  g.beginPath();
  g.moveTo(0, 840);
  g.lineTo(PANEL_WIDTH, 840);
  g.stroke();
  g.restore();
}

export {V_STD, mod1};
