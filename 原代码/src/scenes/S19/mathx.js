// S19 · small pure math helpers. No clocks, no unseeded randomness.
export const TAU = Math.PI * 2;

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => (b === a ? 0 : (x - a) / (b - a));
export const fract = (x) => x - Math.floor(x);
export const mod = (x, m) => ((x % m) + m) % m;

/** Hermite smoothstep between two edges. */
export function smoothstep(a, b, x) {
  if (a === b) return x < a ? 0 : 1;
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}

/** Raised-cosine pulse, exactly zero outside +-half. */
export function pulse(x, c, half) {
  const d = Math.abs(x - c);
  if (d >= half) return 0;
  const v = Math.cos((Math.PI * d) / (2 * half));
  return v * v;
}

export function bell(x, c, sigma) {
  const d = (x - c) / sigma;
  return Math.exp(-0.5 * d * d);
}

export function easeOutCubic(x) {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInOutCubic(x) {
  const u = clamp01(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Overshoot then settle: 0 -> 1 with a small back-swing (used by the matte slam). */
export function easeOutBack(x, k = 1.2) {
  const u = clamp01(x);
  const v = u - 1;
  return 1 + (k + 1) * v * v * v + k * v * v;
}

/** 0 -> 1 -> 0 window with soft shoulders. */
export function window01(x, a, b, feather = 0.18) {
  const u = smoothstep(a, a + feather, x) * (1 - smoothstep(b - feather, b, x));
  return clamp01(u);
}

/** Deterministic 0..1 hash of an integer. Used for static textures only. */
export function hash01(i, seed = 1) {
  let h = (i | 0) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 8.6万 / 10.6万 / 9800 style counts (Chinese short-video convention). */
export function fmtCount(n) {
  const v = Math.max(0, Math.floor(n));
  if (v >= 10000) return (v / 10000).toFixed(1) + '万';
  return String(v);
}

/** Seam-safe camera weight: exactly 0 at the 120 u seam bands. */
export function edgeEnvelope(localX) {
  return clamp01(smoothstep(120, 240, localX) * (1 - smoothstep(1260, 1380, localX)));
}

/** Proximity to a vertical line, 1 at the line, 0 further than sigma*2. */
export function nearLine(x, line, sigma) {
  return bell(x, line, sigma);
}
