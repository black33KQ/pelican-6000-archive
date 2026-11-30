// S19 · 竖屏短视频 / Vertical Short Video — stage-2 art for world slot 19.
//
// Global t = 149.000-157.000 s (8 s, 4 bars). Left seam 149 (S18 蒸汽波),
// right seam 157 (S20 代码美学). 1500x1000, GROUND_Y 840, PITCH 1510.
//
// The plate is a dark studio around a 9:16 phone that plays this very ride. The
// screen is a window onto the same world, so the pelican can leave the 9:16 frame
// at 5.6 s without ever being clipped; the two 468 u mattes only dim the world.
// The one real era string is 竖屏短视频, drawn as the active channel tab inside
// the fictional app 一瞥. See brief/scenes/S19-design.md.
import {GROUND_Y} from '../../kit/constants.js';
import {L} from './palette.js';
import {clamp, clamp01, pulse} from './mathx.js';
import {drawWorld} from './world.js';
import {
  drawAppBar, drawMatte, drawOpenFlash, drawPhone, drawRatePill, drawScreenScrim,
  drawStatusBar, matteOpen, phoneEntrance,
} from './phone.js';
import {drawActionRail, drawFeedFx, drawScreenUi} from './appUi.js';
import {drawCommentStream, drawCreatorCard, drawGhostRail, drawWallMark} from './sides.js';
import {
  drawEdgeEnergy, drawFlashes, drawGlass, drawHearts, drawScreenGrade,
} from './fx.js';
import {drawRider as drawStyledRider} from './rider.js';

export const meta = Object.freeze({
  id: 'S19',
  slot: 19,
  indexLabel: '19',
  titleZh: '竖屏短视频',
  titleEn: 'Vertical Short Video',
  eraZh: '2020年代',
  eraEn: '2020s',
  eraText: '2020年代 · 2020s',
  freezeLocalT: 4,
  accent: '#FF3E9A',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's19-vertical-feed-v1',
});

/** The stage floor is dead flat everywhere, both 120 u seam zones included. */
function flatGround() {
  return GROUND_Y;
}

/**
 * A restrained lens breath: a 1.2% push on the 4.0 s double-tap, a 0.6% nudge on
 * the 5.6 s breakout, and identity at both seams. The stage multiplies this by a
 * seam-safe weight, so the value at localX <= 120 or >= 1380 can never matter.
 */
function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const like = pulse(t, 4.0, 0.55);
  const out = pulse(t, 5.62, 0.42);
  return {
    zoom: 1 + 0.012 * like + 0.006 * out,
    offsetX: 0,
    offsetY: -4 * like,
  };
}

/** All context values, defended: the frozen interface may be probed with a bare ctx. */
function contextOf(ctx) {
  const src = ctx && typeof ctx === 'object' ? ctx : {};
  const localT = Number.isFinite(src.localT) ? src.localT : 0;
  const localX = Number.isFinite(src.localX) ? src.localX : L.W / 2;
  return {
    localT,
    t: Number.isFinite(src.t) ? src.t : 149 + localT,
    localX,
    speedRatio: Number.isFinite(src.speedRatio) ? src.speedRatio : 1,
    dist: Number.isFinite(src.dist) ? src.dist : 0,
  };
}

const scene = {
  id: meta.id,
  slot: meta.slot,
  titleZh: meta.titleZh,
  titleEn: meta.titleEn,
  eraText: meta.eraText,
  freezeLocalT: meta.freezeLocalT,
  overrides: Object.freeze({
    bar2SpeedFactor: meta.bar2SpeedFactor,
    quantizeFps: meta.quantizeFps,
    groundYAt: flatGround,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    const c = contextOf(ctx);
    const t = clamp(c.localT, 0, 8);
    // How hard the rider is shoving the app UI as it leaves the 9:16 frame.
    const push = c.localX > L.screen.x + L.screen.w
      ? clamp01(1 - (c.localX - (L.screen.x + L.screen.w)) / 240)
      : 0;

    // Everything the phone carries is gated by its entrance, so the first
    // quarter second is a bare full-bleed world that the mattes slam into.
    const ent = phoneEntrance(t).alpha;

    drawWorld(g, t);
    drawMatte(g, t);
    drawPhone(g, t);
    drawScreenScrim(g, t);
    g.save();
    g.globalAlpha *= ent;
    drawFeedFx(g, t);
    drawStatusBar(g, t);
    drawAppBar(g, t);
    drawRatePill(g, t);
    // The rail sits behind the rider: the subject is in front of the app, not
    // the other way round, so the bird never wears the like counter.
    drawActionRail(g, t);
    g.restore();

    // Information that has escaped the viewport, on the dark surround.
    drawCommentStream(g, t, ent, push);
    drawCreatorCard(g, t, ent, push);
    drawGhostRail(g, t, ent, push);
    drawWallMark(g, t, ent);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    const c = contextOf(ctx);
    drawStyledRider(g, pose, c);
    return meta.id;
  },

  drawForeground(g, ctx) {
    const c = contextOf(ctx);
    const t = clamp(c.localT, 0, 9);
    const ent = phoneEntrance(t).alpha;
    g.save();
    g.globalAlpha *= ent;
    drawScreenGrade(g, t);
    drawEdgeEnergy(g, t, c.localX);
    drawHearts(g, t, c.localX);
    drawScreenUi(g, t);
    drawGlass(g, t);
    g.restore();
    drawFlashes(g, t);
    drawOpenFlash(g, t);
    return meta.id;
  },

  // ---- optional extras (allowed by CONTRACT-F4 §2) ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  panelKind: 'scene',
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
