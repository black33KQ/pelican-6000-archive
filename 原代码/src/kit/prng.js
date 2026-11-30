// Deterministic PRNG utilities. No Math.random / Date / performance in this module.
// Algorithm: FNV-1a 32-bit string hash + mulberry32.

export function fnv1a32(input) {
  let hash = 0x811c9dc5;
  const str = String(input);
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.next = next;
  next.range = (min, max) => min + (max - min) * next();
  next.int = (min, max) => Math.floor(min + (max - min + 1) * next());
  next.pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(next() * arr.length))];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

/** Fresh deterministic random function for a seed string. */
export function makePrng(seedString) {
  return mulberry32(fnv1a32(seedString));
}

/**
 * Stateless hash of (seed, i, j) to [0,1). Useful when a value must not depend
 * on the order in which other random numbers were consumed.
 */
export function hashUnit(seedString, i = 0, j = 0) {
  let h = fnv1a32(seedString);
  h ^= Math.imul(i | 0, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h ^= Math.imul(j | 0, 0x27d4eb2f) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Signed deterministic hash in [-1,1]. */
export const hashSigned = (seedString, i = 0, j = 0) =>
  hashUnit(seedString, i, j) * 2 - 1;
