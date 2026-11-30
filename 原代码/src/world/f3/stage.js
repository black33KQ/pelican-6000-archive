// F3 stage: the frozen F1 stage renderer + F2 rig + the three F3 test panels.
//
// The only stage extension used here is the non-destructive hook set added to
// src/world/stageRenderer.js (options.track / options.solvePose /
// options.panelPose / options.hudRenderer). Defaults are untouched, so F1 and F2
// regressions still run against the original behaviour.
import {computeStageFrame, renderStage} from '../stageRenderer.js';
import {solvePose} from '../../rig/pose.js';
import {transformPose} from '../../rig/transform.js';
import {twoWheelFit} from './grounds.js';
import {drawF3Hud} from './hud.js';
import {F3_PANELS} from './panels.js';
import {F3_STAGE_TRACK, F3_START, F3_TRACK, toGlobalTime} from './track.js';

/**
 * Panel-space PelicanPose for one F3 panel: solve once (rig local), then apply
 * F2's two-wheel ground fit and transform exactly once. The slope is applied
 * here and nowhere else (F2 CONTRACT-F2 §3/T10).
 */
export function f3PanelPose(rigPose, {localX, groundY, slopeAngle, groundYAt}) {
  const fit =
    typeof groundYAt === 'function'
      ? twoWheelFit(groundYAt, localX)
      : {groundY: groundY, slopeAngle: slopeAngle ?? 0};
  return transformPose(rigPose, {
    localX,
    groundY: fit.groundY,
    slopeAngle: fit.slopeAngle,
    scale: 1,
  });
}

export const F3_STAGE_OPTIONS = Object.freeze({
  scenes: F3_PANELS,
  track: F3_STAGE_TRACK,
  solvePose,
  panelPose: f3PanelPose,
  hudRenderer: drawF3Hud,
});

/** Everything the stage draws at F3 time t, without touching a canvas. */
export function computeF3Frame(t, extra = {}) {
  return computeStageFrame(toGlobalTime(t), {...F3_STAGE_OPTIONS, ...extra});
}

/** Draw one F3 frame at F3-local time t (seconds) onto a 1920x1080 context. */
export function renderF3Frame(g, t, options = {}) {
  const {showHud = true, fps = null, frame = null, totalFrames = null} = options;
  return renderStage(g, toGlobalTime(t), {
    ...F3_STAGE_OPTIONS,
    showHud,
    fps: fps ?? undefined,
    frame: frame ?? undefined,
    totalFrames: totalFrames ?? undefined,
  });
}

/** Draw by frame index: t = frame / fps (pure function of the frame). */
export function renderF3FrameAt(g, frame, fps = 60, options = {}) {
  return renderF3Frame(g, frame / fps, {...options, fps, frame, totalFrames: options.totalFrames ?? null});
}

export {F3_PANELS, F3_TRACK, F3_START};
export default renderF3Frame;
