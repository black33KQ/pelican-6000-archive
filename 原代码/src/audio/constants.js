// Global musical + film constants for the A1–A4 soundtrack.
//
// The film is 120 BPM: 1 beat = 0.5 s, 1 bar = 2.0 s. 177.000 s = two pickup beats
// plus 88 bars. Every seam crossing is an odd-second downbeat: 5 + 8 (k - 1).
// These numbers are the single source of truth for score, renderer and checks.

export const BPM = 120;
export const BEAT_SECONDS = 60 / BPM; // 0.5
export const BAR_SECONDS = BEAT_SECONDS * 4; // 2.0
export const TOTAL_DURATION = 177.0;
export const SAMPLE_RATE = 48000;
export const CHANNELS = 2;
export const TOTAL_FRAMES = Math.round(TOTAL_DURATION * SAMPLE_RATE); // 8,496,000

export const INTRO_DURATION = 5.0;
export const SCENE_DURATION = 8.0;
export const OUTRO_DURATION = 12.0;
export const CROSS_COUNT = 21;
export const FIRST_CROSS_TIME = 5.0;

/** k = 1..21 -> 5, 13, ..., 165. */
export function tCross(k) {
  if (!Number.isInteger(k) || k < 1 || k > CROSS_COUNT) {
    throw new RangeError('tCross(k): k must be 1..' + CROSS_COUNT + ', got ' + k);
  }
  return FIRST_CROSS_TIME + SCENE_DURATION * (k - 1);
}

export const CROSSINGS = Array.from({length: CROSS_COUNT}, (_, i) => tCross(i + 1));

/** Absolute time of global bar n (n = 0 pickup, 1..88). */
export function tBar(n) {
  return n < 1 ? 1 - BAR_SECONDS * (1 - n) : 1 + BAR_SECONDS * (n - 1);
}

/** Global bar index (1..88) containing absolute time t; t < 1 -> 0 (pickup). */
export function barAt(t) {
  if (t < 1) return 0;
  return Math.min(88, Math.floor((t - 1) / BAR_SECONDS) + 1);
}

/** Score section ids in film order. */
export const SECTION_IDS = [
  'intro',
  'S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10',
  'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20',
  'outro',
];

/** 22 spans, end-exclusive except the final 177.000 boundary. */
export const SECTION_SPANS = SECTION_IDS.map((id, index) => {
  if (index === 0) return {id, index, start: 0, end: INTRO_DURATION};
  if (index === 21) return {id, index, start: 165, end: TOTAL_DURATION};
  const start = FIRST_CROSS_TIME + (index - 1) * SCENE_DURATION;
  return {id, index, start, end: start + SCENE_DURATION};
});

/** Section containing t; boundaries belong to the right-hand section. */
export function sectionIndexAt(t) {
  if (t >= TOTAL_DURATION) return 21;
  if (t < INTRO_DURATION) return 0;
  if (t >= 165) return 21;
  return Math.floor((t - FIRST_CROSS_TIME) / SCENE_DURATION) + 1;
}

/** Deterministic 32-bit seed shared by every module (no Math.random anywhere). */
export const SEED = 0x9e3779b9;

export const MASTER = {
  peakCeilingDb: -1.0,
  targetLufsLow: -16.0,
  targetLufsHigh: -14.0,
  targetLufs: -15.0,
};
