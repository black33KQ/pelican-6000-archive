// Beat timeline. Pure functions of t only. See brief/CONTRACT.md §3.
import {
  BAR_SECONDS,
  BEAT_SECONDS,
  BPM,
  CROSS_COUNT,
  FIRST_CROSS_TIME,
  INTRO_DURATION,
  OUTRO_DURATION,
  SCENE_DURATION,
  SCENE_IDS,
  TOTAL_DURATION,
  panelStartTime,
} from '../kit/constants.js';

export {
  BPM,
  BEAT_SECONDS,
  BAR_SECONDS,
  INTRO_DURATION,
  SCENE_DURATION,
  OUTRO_DURATION,
  TOTAL_DURATION,
  FIRST_CROSS_TIME,
  CROSS_COUNT,
  SCENE_IDS,
};

const EPS = 1e-9;

/** The k-th seam crossing (k = 1..21): 5, 13, 21, ..., 165 seconds. */
export function tCross(k) {
  if (!Number.isInteger(k) || k < 1 || k > CROSS_COUNT) {
    throw new RangeError(`tCross(k): k must be an integer in 1..${CROSS_COUNT}, got ${k}`);
  }
  return FIRST_CROSS_TIME + SCENE_DURATION * (k - 1);
}

/** All 22 sections (Intro + 20 panels + Outro), sorted, end-exclusive except the last. */
export function getSectionSpans() {
  const spans = [
    {id: 'intro', kind: 'intro', sceneIndex: 0, start: 0, end: INTRO_DURATION},
  ];
  for (let i = 0; i < SCENE_IDS.length; i++) {
    const start = FIRST_CROSS_TIME + i * SCENE_DURATION;
    spans.push({
      id: SCENE_IDS[i],
      kind: 'scene',
      sceneIndex: i + 1,
      start,
      end: start + SCENE_DURATION,
    });
  }
  spans.push({
    id: 'outro',
    kind: 'outro',
    sceneIndex: 21,
    start: FIRST_CROSS_TIME + SCENE_IDS.length * SCENE_DURATION,
    end: TOTAL_DURATION,
  });
  return spans;
}

const SPANS = getSectionSpans();
const OUTRO_START = SPANS[SPANS.length - 1].start;

/**
 * Section at time t. Boundary times belong to the section on the right:
 * t=5 -> S01, t=13 -> S02, t=165 -> outro. t=177 -> outro (terminal boundary).
 */
export function sectionAt(t) {
  assertInRange(t);
  if (t >= TOTAL_DURATION - EPS) return SPANS[SPANS.length - 1];
  for (const span of SPANS) {
    if (t >= span.start - EPS && t < span.end - EPS) return span;
  }
  return SPANS[SPANS.length - 1];
}

function assertInRange(t) {
  if (!Number.isFinite(t)) throw new TypeError(`t must be a finite number, got ${t}`);
  if (t < -EPS || t > TOTAL_DURATION + EPS) {
    throw new RangeError(`t must be in [0, ${TOTAL_DURATION}], got ${t}`);
  }
}

function nearestOddSecond(t) {
  // Downbeats exist at 1,3,...,175. 177 is the end boundary, not a bar start.
  const n = 2 * Math.round((t - 1) / 2) + 1;
  return Math.max(1, Math.min(TOTAL_DURATION - 2, n));
}

/** Smooth downbeat pulse: 1 at every odd second, zero and C1 at +/-0.25 s. */
export function downbeatPulseAt(t) {
  if (t >= TOTAL_DURATION - EPS) return 0;
  const delta = t - nearestOddSecond(t);
  if (Math.abs(delta) > 0.25) return 0;
  const c = Math.cos((Math.PI * delta) / 0.5);
  return c * c;
}

/**
 * Complete timeline slice for t (0..177). All fields are derived from t only.
 * See CONTRACT §3.3 for the frozen field list.
 */
export function getTimelineState(t) {
  assertInRange(t);
  const clamped = Math.max(0, Math.min(TOTAL_DURATION, t));
  const span = sectionAt(clamped);
  const isTerminal = clamped >= TOTAL_DURATION - EPS;

  let localT;
  if (span.kind === 'intro') localT = clamped;
  else localT = clamped - span.start;
  if (isTerminal) localT = OUTRO_DURATION;

  const beat = clamped / BEAT_SECONDS;
  let bar;
  let beatInBar;
  if (clamped < 1) {
    bar = 0;
    beatInBar = 3 + clamped / BEAT_SECONDS; // pickup counts as beats 3-4
  } else if (isTerminal) {
    bar = 88; // last bar 88 starts at 175 s and runs to the terminal boundary 177 s
    beatInBar = 5.0;
  } else {
    bar = Math.floor((clamped - 1) / BAR_SECONDS) + 1;
    const barStart = 1 + BAR_SECONDS * (bar - 1);
    beatInBar = 1 + (clamped - barStart) / BEAT_SECONDS;
  }

  let localBar;
  if (span.kind === 'intro') {
    localBar = clamped < 1 ? 0 : clamped < 3 ? 1 : 2;
  } else if (span.kind === 'scene') {
    localBar = Math.min(4, Math.floor(localT / BAR_SECONDS) + 1);
  } else {
    localBar = Math.min(6, Math.floor(localT / BAR_SECONDS) + 1);
  }

  const localBeatInBar = isTerminal
    ? 5.0
    : span.kind === 'intro'
      ? beatInBar
      : 1 + (localT % BAR_SECONDS) / BEAT_SECONDS;

  let crossingIndex;
  if (clamped < FIRST_CROSS_TIME - EPS) crossingIndex = 0;
  else if (clamped >= OUTRO_START - EPS) crossingIndex = CROSS_COUNT;
  else crossingIndex = Math.floor((clamped - FIRST_CROSS_TIME) / SCENE_DURATION) + 1;

  let nextCrossing = null;
  if (crossingIndex < CROSS_COUNT) {
    const nextIndex = crossingIndex + 1;
    nextCrossing = {index: nextIndex, t: tCross(nextIndex)};
  }

  const delta = nearestOddSecond(clamped);
  const pulse =
    isTerminal || Math.abs(clamped - delta) > 0.25
      ? 0
      : Math.cos((Math.PI * (clamped - delta)) / 0.5) ** 2;
  const isDownbeat = !isTerminal && Math.abs(clamped - delta) <= 0.03;

  return {
    t: clamped,
    beat,
    bar,
    beatInBar,
    isDownbeat,
    downbeatPulse: pulse,
    activeSection: span.id,
    sceneIndex: span.sceneIndex,
    localT,
    localBar,
    localBeatInBar,
    sectionStart: span.start,
    sectionEnd: span.end,
    crossingIndex,
    nextCrossing,
  };
}

/** Convenience: panel start time for panel index 0..21 (0, 5, 13, ..., 165). */
export function panelLocalTime(panelIndex, t) {
  return t - panelStartTime(panelIndex);
}
