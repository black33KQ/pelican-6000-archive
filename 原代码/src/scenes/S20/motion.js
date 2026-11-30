// S20 timing: one place maps localT to the active code line, the selected
// rider part, the compile completion and the overlay envelope. Pure functions.
import {LINE_GEOM} from './code.js';
import {clamp, clamp01, smoothstep} from './mathx.js';

/** Discrete editing targets. Every transition sits on a beat. */
export const TARGET_TABLE = Object.freeze([
  {from: 2.0, to: 3.0, key: 'wing', part: 'wing', line: 10, tree: 7},
  {from: 3.0, to: 4.0, key: 'bill', part: 'bill', line: 6, tree: 4},
  {from: 4.0, to: 5.0, key: 'wheels', part: 'wheels', line: 14, tree: 8},
  {from: 5.0, to: 6.0, key: 'body', part: 'body', line: 0, tree: 1},
]);

export const IDLE = Object.freeze({key: 'idle', part: null, line: 12, tree: -1});

/** Overlay strength: a whisper in bar 1, full in bars 2-3, gone by 6.9 s. */
export function overlayWeight(localT) {
  const t = clamp(localT, -8, 12);
  const wake = smoothstep(1.88, 2.18, t);
  const retire = 1 - smoothstep(6.0, 6.9, t);
  return clamp01((0.1 + 0.9 * wake) * retire);
}

/** Compile completion 0..1, exactly 1 at the freeze beat 4.0 s. */
export function compileDone(localT) {
  return smoothstep(3.86, 4.0, clamp(localT, -8, 12));
}

/** Progress shown in the preview transport / status ring. */
export function previewProgress(localT) {
  return clamp01(clamp(localT, 0, 8) / 4);
}

export function timelineProgress(localT) {
  return clamp01(clamp(localT, 0, 8) / 8);
}

export function targetAt(localT) {
  const t = clamp(localT, -8, 12);
  for (const entry of TARGET_TABLE) {
    if (t >= entry.from && t < entry.to) return entry;
  }
  if (t >= 6.0) return IDLE;
  if (t >= 2.0) {
    // At the exact outgoing boundary of the last window (t >= 6) idle already
    // applies; this branch only guards floating point edges.
    return TARGET_TABLE[TARGET_TABLE.length - 1];
  }
  return IDLE;
}

export function activeLine(localT) {
  return targetAt(localT).line;
}

/** Resolve an anchor on the rider for a part. */
export function anchorFor(part, pose) {
  const p = pose.pelican;
  const b = pose.bike;
  switch (part) {
    case 'wing':
      return {x: p.wingNear.wrist.x + 2, y: p.wingNear.wrist.y - 4};
    case 'bill':
      return {x: p.pouch.x - 4, y: p.pouch.y - 2};
    case 'wheels':
      return b.rearHub ? {x: b.rearHub.x, y: b.rearHub.y} : {x: pose.origin.x, y: pose.origin.y - 60};
    case 'body':
      return {x: p.torso.x, y: p.torso.y - 4};
    default:
      return {x: pose.origin.x, y: pose.origin.y - 160};
  }
}

/** Source point at the end of the active code line, with a short stub. */
export function sourceFor(localT) {
  const line = activeLine(localT);
  const geom = LINE_GEOM[clamp(Math.round(line), 0, LINE_GEOM.length - 1)];
  return {x: geom.xEnd + 14, y: geom.y, line, geom};
}

/** Compile scan position y across the code area. */
export function scanY(localT) {
  const t = clamp(localT, 0, 8);
  const u = smoothstep(3.68, 4.03, t);
  return 150 + 318 * u;
}

export function scanStrength(localT) {
  const t = clamp(localT, 0, 8);
  return clamp01(smoothstep(3.68, 3.82, t) * (1 - smoothstep(4.02, 4.22, t)));
}

export function compileFlash(localT) {
  const t = clamp(localT, 0, 8);
  return clamp01(Math.exp(-Math.pow((t - 4.0) / 0.26, 2)));
}

/** The x position of the rider in the plate, if the context has it. */
export function safeLocalX(ctx, fallback = 750) {
  return Number.isFinite(ctx?.localX) ? ctx.localX : fallback;
}

export function safeLocalT(ctx, fallback = 0) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : fallback;
}
