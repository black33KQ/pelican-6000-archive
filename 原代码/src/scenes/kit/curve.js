// Small deterministic maths helpers for the F4 placeholder kit.
// Pure functions only: no clocks, no randomness, no DOM, no module state.
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x) => clamp(x, 0, 1);

/** Classic C1 smoothstep on [0,1]. */
export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Smooth max(0, d): identical to max(0,d) for |d| >> k, C1 everywhere.
 * Used by the skeleton Outro to settle the camera on the last plate without a
 * derivative jump (a hard clamp would stop the camera instantly).
 */
export function softMax0(d, k = 60) {
  return 0.5 * (d + Math.sqrt(d * d + k * k)) - 0.5 * k;
}

/** Fixed-point number as text (never locale dependent). */
export function fixed(n, digits = 2) {
  return Number.isFinite(n) ? n.toFixed(digits) : '—';
}

export const pad = (n, width = 2) => String(n).padStart(width, '0');

/** Hex colour mix, t = 0 -> a, t = 1 -> b. Deterministic, #rrggbb in/out. */
export function mix(a, b, t) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const u = clamp01(t);
  const ch = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * u);
  return '#' + [ch(0), ch(1), ch(2)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** #rrggbb (or #rgb) -> [r,g,b] 0..255. */
export function parseHex(hex) {
  let h = String(hex).trim();
  if (h[0] === '#') h = h.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) throw new Error('parseHex: bad colour ' + hex);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** rgba() string with alpha, for canvas fills that need a tinted wash. */
export function withAlpha(hex, alpha) {
  const [r, g, b] = parseHex(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

export default {clamp, clamp01, smoothstep01, lerp, softMax0, fixed, pad, mix, parseHex, withAlpha};
