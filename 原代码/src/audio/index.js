// Public entry point for the A1–A4 soundtrack engine.
//
//   import {createAudioController} from './src/audio/player.js';
//   const audio = await createAudioController({volume: 0.85});
//   await audio.start(0);
//
// The offline master (scripts/render-audio.mjs) uses the exact same score and
// scheduling functions through src/audio/renderer.js.

export {createAudioController, transportTime} from './player.js';
export {buildScore, THEME, DEFS, TONIC} from './score.js';
export {
  BPM, BEAT_SECONDS, BAR_SECONDS, TOTAL_DURATION, SAMPLE_RATE, CHANNELS,
  TOTAL_FRAMES, CROSS_COUNT, CROSSINGS, SECTION_IDS, SECTION_SPANS, tCross, tBar, sectionIndexAt,
} from './constants.js';
export {renderFilm, renderWindow, createEngine, scheduleRange, scheduleSection, scheduleEvent} from './renderer.js';
export {TAPE, buildTapeBuffer, tapeTimeline} from './tape.js';
