// Deterministic press-flash bursts. A burst is a fixed event time plus a fixed
// light direction; the rendered intensity is a pure function of localT.
import {clamp01} from './mathx.js';
import {BAY} from './palette.js';

/**
 * Six clicks between 169 and 172.9 s. The table deliberately avoids the
 * freeze beat 171.000 s and the terminal frame: the delivered keyframe must be
 * a readable picture, not a white flash.
 */
export const FLASHES = Object.freeze([
  Object.freeze({at: 4.0, power: 1.0, dx: -42, dy: -18, scale: 1.05}),
  Object.freeze({at: 4.55, power: 0.62, dx: 26, dy: 14, scale: 0.86}),
  Object.freeze({at: 5.35, power: 0.85, dx: -18, dy: 6, scale: 0.96}),
  Object.freeze({at: 6.6, power: 0.7, dx: 34, dy: -10, scale: 0.9}),
  Object.freeze({at: 7.35, power: 0.9, dx: -24, dy: 12, scale: 1.0}),
  Object.freeze({at: 7.9, power: 1.0, dx: 8, dy: -16, scale: 1.08}),
]);

const ATTACK = 0.024;
const DECAY = 0.095;

function burstAt(event, localT) {
  const dt = localT - event.at;
  if (dt < 0) return 0;
  if (dt < ATTACK) return event.power * (0.72 + 0.28 * (dt / ATTACK));
  return event.power * Math.exp(-(dt - ATTACK) / DECAY);
}

/** {i, x, y, scale, age} — i is 0..~1.2, x/y is the weighted bloom centre. */
export function flashAt(localT) {
  let sum = 0;
  let wx = 0;
  let wy = 0;
  let wscale = 0;
  let freshAge = Infinity;
  let freshPower = 0;
  for (const ev of FLASHES) {
    const v = burstAt(ev, localT);
    if (v <= 1e-4) continue;
    sum += v;
    wx += (BAY.cx + ev.dx) * v;
    wy += (650 + ev.dy) * v;
    wscale += ev.scale * v;
    const age = localT - ev.at;
    if (age < freshAge) {
      freshAge = age;
      freshPower = v;
    }
  }
  const i = clamp01(sum);
  if (i <= 1e-4) return {i: 0, x: BAY.cx, y: 650, scale: 1, age: 9, fresh: 0};
  return {
    i,
    x: wx / sum,
    y: wy / sum,
    scale: wscale / sum,
    age: freshAge,
    fresh: freshPower,
  };
}
