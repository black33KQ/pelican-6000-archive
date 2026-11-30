// Small pure math helpers for S20. No clocks, no unseeded randomness.
export const TAU = Math.PI * 2;

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => (b === a ? 0 : (x - a) / (b - a));
export const mod = (x, m) => ((x % m) + m) % m;
export const fract = (x) => x - Math.floor(x);

/** Hermite smoothstep between two edges. */
export function smoothstep(a, b, x) {
  if (a === b) return x < a ? 0 : 1;
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}

/** Bell curve centered at c, sigma in the same units as x. */
export function bell(x, c, sigma) {
  const d = (x - c) / sigma;
  return Math.exp(-0.5 * d * d);
}

/** Raised-cosine pulse with a hard zero outside +-half. */
export function pulse(x, c, half) {
  const d = Math.abs(x - c);
  if (d >= half) return 0;
  const v = Math.cos((Math.PI * d) / (2 * half));
  return v * v;
}

export function easeOutCubic(x) {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInOutCubic(x) {
  const u = clamp01(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Seam-safe weight: exactly 0 at localX <= 120 or >= 1380, 1 in the middle. */
export function edgeEnvelope(localX) {
  const left = smoothstep(120, 240, localX);
  const right = smoothstep(1260, 1380, localX);
  return clamp01(left * (1 - right));
}

/** Deterministic 0..1 hash of an integer; used for static textures only. */
export function hash01(i, seed = 1) {
  let h = (i | 0) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function bezierPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y};
}

export function bezierTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const x = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const y = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  const len = Math.hypot(x, y) || 1;
  return {x: x / len, y: y / len};
}

/** Clamp a canvas y into the plate and keep it finite. */
export const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
