// S11 · washi paper and baren grain.
//
// The print sits on a warm, slightly aged washi: long kozo fibres, faint
// vertical chain lines, a few foxing stains and a soft deckle-ish tone drift.
// Paper is painted as the bottom layer; a much fainter grain overlay is painted
// again after the rider so the ink and the rider share one physical sheet.
import {C, SEED} from './palette.js';
import {TAU, clamp, lerp, fill, rect, line, segs, disc, blobPts, ellipsePts} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

function fibreField(g, seed, count, alphaScale, vertical = false) {
  const groups = [[], [], []];
  for (let i = 0; i < count; i++) {
    const x = hashUnit(seed, i, 1) * 1560 - 30;
    const y = hashUnit(seed, i, 2) * 1060 - 30;
    const len = 5 + hashUnit(seed, i, 3) * 27;
    const slant = (hashUnit(seed, i, 4) - 0.5) * 0.55 + (vertical ? Math.PI / 2 : 0);
    const dx = Math.cos(slant) * len;
    const dy = Math.sin(slant) * len;
    groups[i % 3].push([x, y, x + dx, y + dy]);
  }
  const cols = [C.paperL, C.paperD, C.paperL];
  const alphas = [0.16, 0.1, 0.24].map((a) => a * alphaScale);
  groups.forEach((items, i) => {
    segs(g, items, i === 1 ? 0.7 : 0.45, cols[i], alphas[i]);
  });
}

export function paintPaper(g) {
  rect(g, 0, 0, 1500, 1000, C.paper, 1);

  // Broad tone drift: three very low-alpha washes, all flat-edged polygons.
  fill(g, blobPts(260, 230, 420, 240, 2.1, 18), C.paperL, 0.18);
  fill(g, blobPts(1180, 700, 420, 320, 4.7, 18), C.paperD, 0.06);
  fill(g, blobPts(760, 940, 520, 190, 6.3, 18), C.paperD, 0.055);

  // Long horizontal kozo fibres (the paper-maker's pull direction).
  const longFibres = [];
  for (let i = 0; i < 34; i++) {
    const y = hashUnit(SEED.paper, i, 7) * 1000;
    const x0 = -40 + hashUnit(SEED.paper, i, 8) * 220;
    const x1 = 1540 - hashUnit(SEED.paper, i, 9) * 240;
    const bow = (hashUnit(SEED.paper, i, 10) - 0.5) * 14;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      pts.push({x: lerp(x0, x1, t), y: y + Math.sin(t * Math.PI) * bow});
    }
    longFibres.push(pts);
  }
  for (const pts of longFibres) {
    line(g, pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y, 0.55, C.paperD, 0.055);
  }

  // Short fibres, grouped so the whole field is three strokes.
  fibreField(g, SEED.paper, 520, 1, false);
  fibreField(g, SEED.paper + ':v', 120, 0.7, true);

  // Vertical chain lines (very faint; the laid-paper screen).
  for (let i = 0; i < 16; i++) {
    const x = 30 + i * 96 + (hashUnit(SEED.paper, i, 21) - 0.5) * 10;
    line(g, x, 0, x, 1000, 0.4, C.paperD, 0.045);
  }

  // Foxing / age spots — fixed, never animated.
  for (let i = 0; i < 30; i++) {
    const x = hashUnit(SEED.paper, i, 31) * 1500;
    const y = hashUnit(SEED.paper, i, 32) * 1000;
    const r = 2 + hashUnit(SEED.paper, i, 33) * 9;
    disc(g, x, y, r, C.paperStain, 0.035 + 0.04 * hashUnit(SEED.paper, i, 34));
    disc(g, x - r * 0.25, y - r * 0.2, r * 0.5, C.paperD, 0.05);
  }

  // A handful of darker baren specks, so the field is not digitally clean.
  const specks = [];
  for (let i = 0; i < 90; i++) {
    const x = hashUnit(SEED.paper, i, 41) * 1500;
    const y = hashUnit(SEED.paper, i, 42) * 1000;
    specks.push([x, y, x + 0.7, y + 0.5]);
  }
  segs(g, specks, 0.8, C.inkFaint, 0.06);
}

/** Very faint grain over the finished print: unifies ink, rider and paper. */
export function paintPaperOverlay(g) {
  fibreField(g, SEED.paperOverlay, 620, 0.62, false);
  const specks = [];
  for (let i = 0; i < 90; i++) {
    const x = hashUnit(SEED.paperOverlay, i, 51) * 1500;
    const y = hashUnit(SEED.paperOverlay, i, 52) * 1000;
    specks.push([x, y, x + 0.6, y + 0.6]);
  }
  segs(g, specks, 0.6, C.ink, 0.05);

  // A few long kozo fibres that cross the whole print: the clearest cue that
  // this is paper, not a vector fill.
  for (let i = 0; i < 22; i++) {
    const y = hashUnit(SEED.paperOverlay, i, 61) * 1000;
    const x0 = -20 + hashUnit(SEED.paperOverlay, i, 62) * 180;
    const len = 220 + hashUnit(SEED.paperOverlay, i, 63) * 900;
    line(g, x0, y, x0 + len, y + (hashUnit(SEED.paperOverlay, i, 64) - 0.5) * 28, i % 4 === 0 ? 0.8 : 0.45, i % 3 === 0 ? C.paperL : C.paperD, 0.1);
  }
  // Two long, barely visible wipe streaks across the sheet.
  line(g, 120, 360, 1380, 345, 0.7, C.paperL, 0.08);
  line(g, 80, 690, 1420, 700, 0.6, C.paperD, 0.05);
}

export default {paintPaper, paintPaperOverlay};
