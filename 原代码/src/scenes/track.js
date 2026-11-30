// F4 full-film track: the frozen F1 rider track, bound to the scene table's
// declared bar2SpeedFactor values.
//
// This is deliberately NOT src/world/f3/track.js (F3_STAGE_TRACK): that adapter
// resets dist to the slice start, which would break the 177 s phase evidence.
// Here dist keeps its F1 origin (worldX(0) = INTRO_START_X = 300) and the track
// is produced by the frozen F1 factory createRiderTrack(), so riderStateAt /
// cameraAt / getPanelRiderView are the F1 implementations themselves.
import {createRiderTrack} from '../world/riderTrack.js';

/**
 * The bar2SpeedFactor table implied by a scene table (slots 1..20).
 * A mismatch between a declaration and the track is exactly the kind of silent
 * bug the F4 tests look for, so the table is derived, never hand-written.
 */
export function factorsFromScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length !== 22) {
    throw new Error('factorsFromScenes: a 22-section scene table is required');
  }
  const factors = {};
  for (let slot = 1; slot <= 20; slot++) {
    const scene = scenes[slot];
    const f = scene?.overrides?.bar2SpeedFactor;
    if (typeof f !== 'number' || !Number.isFinite(f)) {
      throw new Error('factorsFromScenes: slot ' + slot + ' has no numeric bar2SpeedFactor');
    }
    factors[slot] = f;
  }
  return Object.freeze(factors);
}

/** Build the F1 track for a scene table. */
export function buildFilmTrack(scenes) {
  const factors = factorsFromScenes(scenes);
  const track = createRiderTrack({bar2SpeedFactors: factors});
  for (let slot = 1; slot <= 20; slot++) {
    if (track.factors[slot] !== factors[slot]) {
      throw new Error('buildFilmTrack: track factor mismatch at slot ' + slot);
    }
  }
  return track;
}

export default buildFilmTrack;
