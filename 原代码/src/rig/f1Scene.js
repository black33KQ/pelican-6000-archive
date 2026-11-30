// Bridge between the F1 stage (frozen) and the F2 rig.
// Scenes receive the stage ctx (world position, ground, slope) and ask the F2 rig
// for the *same* pose every panel, transformed once into panel coordinates.
import {solvePose} from './pose.js';
import {transformPose} from './transform.js';
import {drawNeutralRider} from './draw/neutral.js';
import {TAU} from './mathx.js';
import TEST_PANELS from '../world/testPanels/index.js';

/** Build a rig rider state from the frozen stage ctx. */
export function riderStateFromCtx(ctx) {
  return {
    t: ctx.t,
    worldX: ctx.worldX,
    speed: ctx.speed,
    speedRatio: ctx.speedRatio,
    dist: ctx.dist,
    pedalPhase: ctx.pedalPhase,
    slopeAngle: ctx.slopeAngle,
    groundY: ctx.groundY,
    localX: ctx.localX,
    panelIndex: ctx.panelIndex,
  };
}

/**
 * Ground fit for the two contact points.
 *
 * F1's ctx gives one slope at the rider reference point. On a curved hill that
 * tangent leaves the second wheel off the ground curve, so when the scene exposes
 * groundYAt(localX) we fit the secant through both contact points instead. The
 * seam zones stay flat, so the crossing stays pixel-identical across panels.
 */
export function groundFit(ctx, scene = null) {
  const gAt = scene && scene.overrides && scene.overrides.groundYAt;
  if (typeof gAt !== 'function') {
    return {localX: ctx.localX, groundY: ctx.groundY, slopeAngle: ctx.slopeAngle};
  }
  const half = 184 / 2; // rig wheelbase / 2, kept in sync with constants.BIKE
  const y1 = gAt(ctx.localX - half);
  const y2 = gAt(ctx.localX + half);
  return {
    localX: ctx.localX,
    groundY: (y1 + y2) / 2,
    slopeAngle: Math.atan2(y2 - y1, 2 * half),
  };
}

/** Full PelicanPose in panel coordinates for this panel's ctx. */
export function pelicanPanelPose(ctx, scene = null) {
  const rigPose = solvePose(riderStateFromCtx(ctx));
  const fit = groundFit(ctx, scene);
  return transformPose(rigPose, {...fit, scale: 1});
}

function drawPelicanShadow(g, ctx, pose) {
  const b = pose.bike;
  const ground = b.rearWheel.y + b.rearWheel.r;
  g.save();
  g.globalAlpha = 0.22;
  g.fillStyle = '#000000';
  for (const w of [b.rearWheel, b.frontWheel]) {
    g.beginPath();
    g.ellipse(w.x, ground - 0.5, 24, 4.6, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

/**
 * Wrap an F1 test panel so it draws the F2 pelican instead of the placeholder.
 * Background / foreground / ground function / camera stay exactly as F1 froze them.
 */
export function makePelicanScene(baseScene, rigOptions = {}) {
  return {
    ...baseScene,
    drawRider(g, pose, ctx) {
      const panelPose = pelicanPanelPose(ctx, baseScene);
      drawPelicanShadow(g, ctx, panelPose);
      drawNeutralRider(g, panelPose, rigOptions);
    },
  };
}

export const PELICAN_PANELS = Object.freeze(TEST_PANELS.map((s) => makePelicanScene(s)));

export default PELICAN_PANELS;
