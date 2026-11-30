// S16 · event envelopes and collectible states.
//
// Every state is a pure function of ctx.localX / ctx.localT / ctx.quantizedLocalT
// / global ctx.dist. No cross-frame state, no random, no clock. Rider decoration
// uses global time only (never localT/localX), so the two halves of the rider at
// a seam are pixel-identical.
import {
  COINS, COIN_LEAD, CRATE, FISH, CATCH, ONEUP, CRAB,
  clamp, clamp01, lerp, mod, pulse, smoothRange, bump,
} from './palette.js';

export const localOf = (ctx) => (Number.isFinite(ctx?.localT) ? ctx.localT : 0);
export const qOf = (ctx) => (Number.isFinite(ctx?.quantizedLocalT) ? ctx.quantizedLocalT : localOf(ctx));
export const localXOf = (ctx) => (Number.isFinite(ctx?.localX) ? ctx.localX : 750);
export const distOf = (ctx) => (Number.isFinite(ctx?.dist) ? ctx.dist : 0);
export const globalOf = (ctx) => (Number.isFinite(ctx?.t) ? ctx.t : 0);

/** Camera override: a 2.2% push-in through the shelf and the catch. */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  return {zoom: 1 + 0.022 * bump(t, 1.8, 6.4), offsetX: 0, offsetY: 0};
}

// ---------------------------------------------------------------------------
// Coins / score / fish-tin crate
// ---------------------------------------------------------------------------
export function coinEaten(coin, localX, lead = COIN_LEAD) {
  return localX + lead >= coin.x;
}

export function coinEatenCount(localX) {
  let n = 0;
  for (const coin of COINS) if (coinEaten(coin, localX)) n++;
  return n;
}

export function crateHit(localX) {
  return localX >= CRATE.hitX - CRATE.hitHalf;
}

export function scoreAt(localX) {
  return coinEatenCount(localX) * 200 + (crateHit(localX) ? 100 : 0);
}

export function scoreDigits(localX) {
  return String(scoreAt(localX) % 1000000).padStart(6, '0');
}

export function coinBurst(coin, localX) {
  const d = localX + COIN_LEAD - coin.x;
  if (d < 0 || d > 90) return null;
  return {u: d / 90, d};
}

/** Crate bump envelope and lid opening. */
export function crateState(localX) {
  const up = pulse(localX, CRATE.hitX, CRATE.hitHalf);
  const open = smoothRange(localX, CRATE.hitX - 22, CRATE.hitX + 34);
  const fly = localX - CRATE.hitX;
  const plus = fly > -12 && fly < 100 ? clamp01((fly + 12) / 112) : -1;
  return {
    bump: up,
    lift: up * CRATE.lift,
    open,
    plus,
    plusY: CRATE.y0 - 8 - Math.max(0, fly) * 0.38,
    plusX: CRATE.x + 4,
  };
}

// ---------------------------------------------------------------------------
// Golden fish (localT) + 1UP + fireworks
// ---------------------------------------------------------------------------
function fishPos(u) {
  const k = clamp01(u);
  return {
    x: lerp(FISH.x0, FISH.x1, k),
    y: lerp(FISH.y0, FISH.y1, k) - FISH.arc * Math.sin(Math.PI * k),
  };
}

export function fishState(localT, q) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < FISH.t0 || t > 3.98) return null;
  const u = clamp01((t - FISH.t0) / (FISH.t1 - FISH.t0));
  const a = fishPos(u);
  const b = fishPos(u + 0.02);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const wiggle = Math.sin((Number.isFinite(q) ? q : 0) * 13.5) * 0.22;
  return {x: a.x, y: a.y, angle, wiggle, u, trail: 6};
}

export function oneUpState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < ONEUP.t0 || t > ONEUP.t1) return null;
  const pop = smoothRange(t, ONEUP.t0, ONEUP.t0 + 0.16);
  const settle = t > 4.0 ? Math.exp(-(t - 4.0) * 2.2) : 0;
  return {pop, y: ONEUP.y - 8 * settle, alpha: 1};
}

/** Gold tail still wriggling in the pouch after the catch (localT only). */
export function caughtFishState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < CATCH.t0 || t > CATCH.t1) return null;
  const u = clamp01((t - CATCH.t0) / (CATCH.t1 - CATCH.t0));
  const fade = t > CATCH.t1 - 0.22 ? (CATCH.t1 - t) / 0.22 : 1;
  return {
    wag: Math.sin(t * 19) > 0 ? 1 : 0,
    u,
    fade: clamp01(fade),
  };
}

export function fireworkState(localT, burst) {
  const t = Number.isFinite(localT) ? localT : 0;
  const u = (t - burst.t0) / burst.life;
  if (!(u >= 0 && u < 1)) return null;
  return {
    u,
    radius: burst.r * (1 - Math.pow(1 - u, 3)),
    size: u < 0.35 ? 3 : u < 0.72 ? 2 : 1,
    fade: u,
  };
}

// ---------------------------------------------------------------------------
// Ambient motion (quantized)
// ---------------------------------------------------------------------------
export function crabState(q, localX) {
  const t = Number.isFinite(q) ? q : 0;
  const x = CRAB.x + CRAB.half * Math.sin(t * 0.92 + 0.4);
  const wave = pulse(localX, 1100, 105);
  const legs = Math.floor(t * 7) % 2;
  return {x, wave, legs, bob: Math.abs(Math.sin(t * 6.4)) * 5};
}

export function beamState(q) {
  const t = Number.isFinite(q) ? q : 0;
  const phase = mod(t, 4.0) / 4.0;
  const s = Math.sin(phase * Math.PI * 2);
  return {dir: s >= 0 ? 1 : -1, power: Math.abs(s), phase};
}

export function birdState(q, i) {
  const t = Number.isFinite(q) ? q : 0;
  return {
    xd: Math.sin(t * 0.31 + i * 1.7) * 14,
    yd: Math.sin(t * 1.9 + i * 0.8) * 4,
    flap: Math.floor(t * 4 + i) % 2,
  };
}

export function boatState(q, i) {
  const t = Number.isFinite(q) ? q : 0;
  return {
    bob: Math.round(Math.sin(t * 1.6 + i * 2.1) * 2) * 5,
    tilt: Math.floor(t * 1.3 + i) % 2,
  };
}

export function birdFlock(localX) {
  return localX * 0.04;
}

export function coastDrift(localX) {
  return localX * 0.12;
}

/** 10 fps stepped angle for the wheel spokes only (hub/tyre stay on the pose). */
export function steppedWheelAngle(wheelAngle, ctx) {
  const t = globalOf(ctx);
  const q = Math.floor(t * 10) / 10;
  const dt = clamp(t - q, 0, 0.0999999);
  const speed = Number.isFinite(ctx?.speed) ? ctx.speed : 188.75;
  return wheelAngle - (speed * dt) / 60;
}

/** Scarf flutter uses the global distance so both seam halves agree. */
export function scarfPhase(ctx) {
  return distOf(ctx) * 0.055;
}

export default scoreAt;
