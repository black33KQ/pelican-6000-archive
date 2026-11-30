// F5 ink kit - deterministic pseudo-random helpers.
//
// Everything here is a pure function of its arguments. No Math.random, no clock,
// no frame counter, no module-level mutable state: the value you ask for at
// (seed, i, j) is the same in every frame, in every order, on every machine.
//
// Two families:
//   * hashUnit / hashSigned  - stateless lattice hash. Use this inside drawing
//     loops so a partial redraw never shifts a later value.
//   * inkRng(seed)           - a stream (mulberry32 re-export) for one-shot
//     generators such as paper grain; create a fresh stream per call.
import {fnv1a32, hashSigned, hashUnit, makePrng, mulberry32} from '../prng.js';

export {fnv1a32, hashSigned, hashUnit, makePrng, mulberry32};

/**
 * Streams with a few convenience helpers on top of src/kit/prng.js.
 * @param {string|number} seed
 */
export function inkRng(seed) {
  const next = makePrng(String(seed));
  next.float = (min, max) => min + (max - min) * next();
  next.range = next.float;
  next.int = (min, max) => Math.floor(min + (max - min + 1) * next());
  next.pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(next() * arr.length))];
  next.chance = (p) => next() < p;
  next.sign = () => (next() < 0.5 ? -1 : 1);
  // Symmetric triangular noise in [-1,1] (cheap, no transcendentals).
  next.tri = () => next() + next() - 1;
  // Box-Muller, clipped to +/-3 sigma so a single draw can never explode.
  next.gauss = () => {
    const u = Math.max(1e-9, next());
    const v = next();
    const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return Math.max(-3, Math.min(3, g));
  };
  return next;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Value noise in 1D: smooth interpolation between lattice hashes. */
export function noise1(seed, x) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hashUnit(seed, i, 17);
  const b = hashUnit(seed, i + 1, 17);
  return a + (b - a) * smooth(f);
}

/** Value noise in 2D on a unit lattice, range [0,1). */
export function noise2(seed, x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const h = (i, j) => hashUnit(seed, i * 73856093 + j, j * 19349663 - i);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  const top = a + (b - a) * xf;
  const bot = c + (d - c) * xf;
  return top + (bot - top) * yf;
}

/** Fractal sum of noise2 - used for paper cloudiness and rock grain. */
export function fbm2(seed, x, y, octaves = 4, gain = 0.5, lacunarity = 2) {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(seed + ':' + o, x * freq, y * freq);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

/** Deterministic scalar in [min,max). */
export const jitter = (seed, i, j, amount) => hashSigned(seed, i, j) * amount;

/** Deterministic #rrggbb-able scalar in [0,1). */
export const unit = hashUnit;
