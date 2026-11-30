// S15 · 示波器矢量图 / Oscilloscope Vector — stage-2 art, 3:2 / 8 s.
//
// World slot 15, t = 117.0-125.0 s. Left seam S14 诺斯费拉图, right seam S16
// 8-bit 像素游戏. 1500x1000, GROUND_Y 840, PITCH 1510.
//
// The picture is a 1950s analog oscilloscope seen close up: dark curved P1
// phosphor glass, a 10x6 graticule, a metal top bezel and a front-panel strip
// with bakelite knobs and an etched brass nameplate. The pelican and bicycle are
// the electron beam: every contour is re-drawn from the frozen PelicanPose with a
// white-hot core and layered green bloom. Nine historical poses are re-solved
// from localT - k*dt and redrawn with decay, so the afterglow is a pure function
// (no canvas accumulation).
//
// Gag: an operator's hand reaches in at bar 2 and nudges the fine-tune knob; the
// trace is folded through an X-Y Lissajous warp and snaps back on bar 3's
// downbeat (freezeLocalT 4.0). The 8% time-base slowdown is exactly compensated
// by the framework in bars 1/4; both seams stay at V_STD.
import {GROUND_Y} from '../../kit/constants.js';
import {drawBackground, drawForeground} from './screen.js';
import {drawRiderTrace} from './rider.js';
import {drawAfterglow} from './afterglow.js';
import {drawLissajousField, drawSnapEffects, warpAt, lissajousPhase, blinkAt, cameraAt} from './gag.js';
import {jitterAt} from './trace.js';

export const meta = Object.freeze({
  id: 'S15',
  slot: 15,
  indexLabel: '15',
  titleZh: '示波器矢量图',
  titleEn: 'Oscilloscope Vector',
  eraZh: '1950年代',
  eraEn: '1950s',
  eraText: '1950年代 · 1950s',
  freezeLocalT: 4,
  accent: '#6BFF8E',
  bar2SpeedFactor: 0.92,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's15-oscilloscope-lissajous-v2-t1415',
});

/** Flat 840 everywhere: no terrain override, so the seam lock is exact. */
function flatGround() {
  return GROUND_Y;
}

function drawnRider(g, pose, ctx) {
  if (!pose || !pose.bike) return;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const originX = Number(pose.origin && pose.origin.x);
  if (!Number.isFinite(originX)) return;
  // Draw whenever any part of the rider can still be inside the plate: the rig
  // is ~300 u wide, so the half on this side of a seam must stay visible after
  // the crossing instant (and before it on the incoming side).
  if (originX < -240 || originX > 1740) return;
  const cx = originX;
  const j = jitterAt(lt);

  drawLissajousField(g, {cx: cx + 8, cy: 640}, lt);
  drawAfterglow(g, pose, ctx);
  drawRiderTrace(g, pose, {
    localT: lt,
    warp: warpAt(lt),
    phase: lissajousPhase(lt),
    center: {x: cx, y: 650},
    jitter: j,
    flicker: j.flicker,
    blink: blinkAt(lt),
  });
  drawSnapEffects(g, pose, lt);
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
    drawBackground(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawnRider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawForeground(g, ctx);
    return meta.id;
  },

  // ---- optional extras (era sessions may keep or drop) ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
