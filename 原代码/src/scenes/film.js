// F4 full-film stage entry: 177.000 s / 10,620 frames @ 60 fps, 22 sections.
//
// One place builds the film so that the Remotion compositions, the browser
// preview page, the slice/crossing renderers and the tests all draw exactly the
// same thing:
//
//   scenes  = buildSceneTable({profile})     22 modules, validated
//   track   = buildFilmTrack(scenes)         frozen F1 track, dist from intro
//   solve   = solvePose (F2)                 one rig pose per t
//   panel   = f3PanelPose                    two-wheel ground fit + transformPose
//                                            (the slope is applied exactly once)
//   hud     = drawFilmHud                    diagnostic bars, screen space
//
// Nothing here imports Remotion: the same module is loaded by the renderer and by
// the plain-ES-module preview page.
import {TOTAL_DURATION, VIEW_HEIGHT, VIEW_WIDTH} from '../kit/constants.js';
import {tCross} from '../beat/timeline.js';
import {solvePose} from '../rig/pose.js';
import {f3PanelPose} from '../world/f3/stage.js';
import {computeStageFrame, renderStage} from '../world/stageRenderer.js';
import {drawFilmHud} from './hud.js';
import {buildSceneTable, SCENE_TABLE} from './registry.js';
import {buildFilmTrack} from './track.js';

export const FILM_FPS = 60;
export const FILM_DURATION_SECONDS = TOTAL_DURATION; // 177
export const FILM_FRAME_COUNT = Math.round(FILM_DURATION_SECONDS * FILM_FPS); // 10620
export const FILM_SECTION_COUNT = 22;
export const FILM_CROSS_COUNT = 21;

export const FILM = Object.freeze({
  id: 'F4-Film-177s',
  width: VIEW_WIDTH,
  height: VIEW_HEIGHT,
  fps: FILM_FPS,
  durationInFrames: FILM_FRAME_COUNT,
  durationSeconds: FILM_DURATION_SECONDS,
  sections: FILM_SECTION_COUNT,
  crossings: FILM_CROSS_COUNT,
});

/** Slice composition: 10 s = the 8 s section plus 1 s of each crossing shoulder. */
export const SLICE = Object.freeze({
  id: 'F4-Slice-10s',
  frames: 600,
  seconds: 10,
  bufferSeconds: 1,
});

/** Section window with the 1 s crossing buffers: S01 -> [4, 14]. */
export function sliceWindowForSlot(slot) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 20) {
    throw new RangeError('sliceWindowForSlot: slot must be 1..20, got ' + slot);
  }
  const start = tCross(slot) - SLICE.bufferSeconds;
  return {slot, start, end: start + SLICE.seconds, seconds: SLICE.seconds};
}

/** Arbitrary window, snapped to whole frames. */
export function sliceWindowForRange(start, end) {
  if (!(end > start)) throw new RangeError('sliceWindowForRange: end must be > start');
  const s = Math.max(0, Math.round(start * FILM_FPS) / FILM_FPS);
  const e = Math.min(FILM_DURATION_SECONDS, Math.round(end * FILM_FPS) / FILM_FPS);
  return {start: s, end: e, seconds: e - s, frames: Math.round((e - s) * FILM_FPS)};
}

/** Crossing indices whose instant lies inside [start, end]. */
export function crossingsInRange(start, end, eps = 1e-9) {
  const out = [];
  for (let k = 1; k <= FILM_CROSS_COUNT; k++) {
    const t = tCross(k);
    if (t >= start - eps && t <= end + eps) out.push({index: k, t});
  }
  return out;
}

/**
 * Build one film (scenes + track + stage options) for a profile.
 * 'probe' is a diagnostic fixture, never used for delivery.
 */
export function buildFilm({profile = 'standard'} = {}) {
  const scenes = profile === 'standard' ? SCENE_TABLE : buildSceneTable({profile});
  const track = buildFilmTrack(scenes);
  const options = Object.freeze({
    scenes,
    track,
    solvePose,
    panelPose: f3PanelPose,
    hudRenderer: drawFilmHud,
  });
  return Object.freeze({profile, scenes, track, options});
}

const BUILD_CACHE = new Map();
export function filmBuild(profile = 'standard') {
  if (!BUILD_CACHE.has(profile)) BUILD_CACHE.set(profile, buildFilm({profile}));
  return BUILD_CACHE.get(profile);
}

export const FILM_BUILD = filmBuild('standard');
export const FILM_SCENES = FILM_BUILD.scenes;
export const FILM_TRACK = FILM_BUILD.track;
export const FILM_STAGE_OPTIONS = FILM_BUILD.options;

/** Stage options for one frame/still. */
export function filmStageOptions({
  profile = 'standard',
  showHud = true,
  fps = FILM_FPS,
  frame = null,
  totalFrames = FILM_FRAME_COUNT,
  mode = 'video',
} = {}) {
  const build = filmBuild(profile);
  return {
    ...build.options,
    showHud,
    fps,
    frame,
    totalFrames,
    mode,
  };
}

/** Everything the stage draws at time t (no canvas). */
export function computeFilmFrame(t, options = {}) {
  return computeStageFrame(t, filmStageOptions(options));
}

/** Draw one 1920x1080 film frame at time t. */
export function renderFilmFrame(g, t, options = {}) {
  return renderStage(g, t, filmStageOptions(options));
}

/** Draw by frame index: t = frame / fps (pure function of the frame). */
export function renderFilmFrameAt(g, frame, options = {}) {
  const fps = options.fps ?? FILM_FPS;
  return renderFilmFrame(g, frame / fps, {...options, fps, frame, totalFrames: options.totalFrames ?? FILM_FRAME_COUNT});
}

export const frameAtTime = (t, fps = FILM_FPS) => Math.round(t * fps);
export const timeAtFrame = (frame, fps = FILM_FPS) => frame / fps;

export {SCENE_TABLE, buildSceneTable, buildFilmTrack, tCross};
export default renderFilmFrame;
