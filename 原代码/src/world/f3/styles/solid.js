// Panel 1 style: the F2 standard neutral solid rider (drawNeutralRider).
// Nothing is re-solved here: the pose is the stage's shared PelicanPose v2.
import {TAU} from '../../../rig/mathx.js';
import {drawNeutralRider} from '../../../rig/draw/neutral.js';

/** Soft contact shadow under the two tyres (panel 1 only: the solid style). */
export function drawContactShadow(g, pose, {rx = 32, ry = 6, alpha = 0.16, color = '#3A3226'} = {}) {
  const b = pose.bike;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  for (const w of [b.rearWheel, b.frontWheel]) {
    g.beginPath();
    g.ellipse(w.x, w.y + w.r - 0.5, rx, ry, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} pose panel-space PelicanPose v2
 * @param {{rig?:object, shadow?:object}} options
 */
export function drawSolidRider(g, pose, options = {}) {
  drawContactShadow(g, pose, options.shadow ?? {});
  drawNeutralRider(g, pose, options.rig ?? {});
}

export default drawSolidRider;
