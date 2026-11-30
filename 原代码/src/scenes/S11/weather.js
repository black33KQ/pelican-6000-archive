// S11 · the sudden shower and the gust.
//
// Rain is woodblock rain, not a particle system: groups of thin, slanted strokes
// with a pale "negative-space" line and a darker carved shadow. Every position
// is a fixed hash; only the phase (localT) moves them down the plate. The
// 120-unit seam bands get a reduced density so adjacent plates meet quietly.
import {C, SEED} from './palette.js';
import {clamp, clamp01, lerp, smoothstep01, line, segs, disc, ellipsePts, polyline} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

/** 0.22 (drizzle) -> 1.0 (downpour) -> 0.30 (easing) over the 8 s. */
export function rainIntensity(lt) {
  const t = Number.isFinite(lt) ? lt : 0;
  if (t <= 1.45) return 0.22;
  if (t < 2.25) return lerp(0.22, 0.98, smoothstep01((t - 1.45) / 0.8));
  if (t <= 5.55) return 0.98 + 0.02 * Math.sin(t * 3.1);
  if (t < 7.6) return lerp(1.0, 0.3, smoothstep01((t - 5.55) / 2.05));
  return 0.3;
}

/** One gust: rises at 1.85 s, holds through the hat flight, dies by 6.0 s. */
export function gustEnvelope(lt) {
  const t = Number.isFinite(lt) ? lt : 0;
  const up = clamp01((t - 1.82) / 0.62);
  const down = clamp01((6.0 - t) / 0.72);
  return Math.min(1, up, down);
}

function edgeFade(x) {
  // Keep the two 120-unit seam bands quiet.
  const l = smoothstep01((x - 80) / 150);
  const r = smoothstep01((1420 - x) / 150);
  return 0.18 + 0.82 * Math.min(1, l, r);
}

function dropField(g, lt, {count, seed, alpha, width, lengthMin, lengthMax, speed, xMin, xMax}) {
  const I = rainIntensity(lt);
  for (let i = 0; i < count; i++) {
    const bx = xMin + hashUnit(seed, i, 1) * (xMax - xMin);
    const phase = hashUnit(seed, i, 2) * 1040;
    const y = ((phase + lt * speed) % 1040) - 30;
    const len = lengthMin + hashUnit(seed, i, 3) * (lengthMax - lengthMin);
    const slant = 0.24 + hashUnit(seed, i, 4) * 0.22;
    const x = bx + (hashUnit(seed, i, 5) - 0.5) * 8;
    const a = alpha * I * edgeFade(x);
    if (a <= 0.012) continue;
    line(g, x, y, x - len * slant, y + len, width, C.foam, a);
    if (i % 2 === 0) {
      line(g, x + 0.9, y + 0.7, x - len * slant + 0.9, y + len + 0.7, width * 0.48, C.inkSoft, a * 0.38);
    }
  }
}

export function paintRainBack(g, lt) {
  dropField(g, lt, {
    count: 210, seed: SEED.rain + ':back', alpha: 0.78, width: 1.25,
    lengthMin: 30, lengthMax: 98, speed: 245, xMin: -40, xMax: 1540,
  });
  // A second, finer sheet for the distance.
  dropField(g, lt, {
    count: 100, seed: SEED.rain + ':fine', alpha: 0.48, width: 0.8,
    lengthMin: 14, lengthMax: 50, speed: 170, xMin: 40, xMax: 1460,
  });
}

export function paintRainFront(g, lt) {
  const I = rainIntensity(lt);
  if (I < 0.34) return;
  // Foreground strokes are thicker, sparser and much fainter.
  dropField(g, lt, {
    count: 60, seed: SEED.rain + ':front', alpha: 0.38, width: 2.4,
    lengthMin: 50, lengthMax: 140, speed: 320, xMin: 60, xMax: 1440,
  });
}

/** Road / puddle splashes; called after the road is drawn. */
export function paintSplashes(g, groundAt, lt) {
  const I = rainIntensity(lt);
  if (I < 0.34) return;
  const rings = [];
  const dots = [];
  for (let i = 0; i < 46; i++) {
    const x = hashUnit(SEED.rain, i, 21) * 1500;
    const y = groundAt(x) + 8 + hashUnit(SEED.rain, i, 22) * 150;
    const u = (lt * 0.8 + hashUnit(SEED.rain, i, 23)) % 1;
    const r = 2.5 + u * 11;
    const a = (1 - u) * 0.55 * I * edgeFade(x);
    if (a > 0.025) {
      rings.push([x - r, y, x + r, y]);
      dots.push([x, y - 2 - u * 8]);
    }
  }
  for (let bucket = 0; bucket < 2; bucket++) {
    const rr = rings.filter((_, i) => i % 2 === bucket);
    segs(g, rr, 0.75, C.paperL, (0.22 + bucket * 0.1) * I);
  }
  // Tiny crown dots, flat ink/white.
  for (let i = 0; i < dots.length; i += 3) {
    disc(g, dots[i][0], dots[i][1], 0.9, C.foam, 0.5 * I);
  }
  // A few longer diagonal bounce lines.
  const bounce = [];
  for (let i = 0; i < 18; i++) {
    const x = hashUnit(SEED.rain, i, 31) * 1500;
    const y = groundAt(x) + 14 + hashUnit(SEED.rain, i, 32) * 90;
    bounce.push([x, y, x - 7, y - 12]);
  }
  segs(g, bounce, 0.7, C.foam, 0.28 * I);
}

export default {rainIntensity, gustEnvelope, paintRainBack, paintRainFront, paintSplashes};
