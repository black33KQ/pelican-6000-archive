// Outro · 尾声 · 二十份答卷 — stage-2 art for world slot 21.
//
// Global t = 165.000–177.000 s (6 bars). Left seam 165 (S20 代码美学), and the
// film ends here. The plate is the last cell of the long scroll: a museum wall
// with the twenty era works framed 7x3, and the 21st cell is an empty press bay.
// The rider crosses the whole room between 165 and 177 s; the camera follows,
// then pushes onto the empty seat and freezes there for the last beat.
//
// Stage capabilities declared here (never edited in stageRenderer.js):
//   panelWidth: 2600            the rider covers 2265 units after 165 s
//   needsPanelSnapshots: true   ctx.getPanelSnapshot(1..20, 480, 320)
//   overrides.ignoreRightSeam   only the left 120 u seam ramp zeroes the camera
//
// F4-21: overrides.cameraAt(6) returns offsetX 0 exactly (freezeLocalT 6.0).
import {GROUND_Y} from '../../kit/constants.js';
import {C, L} from './palette.js';
import {cameraAt} from './camera.js';
import {drawRoom} from './room.js';
import {drawFrames} from './frames.js';
import {drawBay, drawBayFlashRim} from './bay.js';
import {drawOutroRider} from './rider.js';
import {drawDust, drawFlash, drawScreenVignette} from './atmosphere.js';
import {drawSubtitles} from './subtitles.js';

export const meta = Object.freeze({
  id: 'Outro',
  slot: 21,
  indexLabel: '21',
  titleZh: '尾声 · 二十份答卷',
  titleEn: 'Outro · Twenty Submissions',
  eraZh: '165 – 177 s',
  eraEn: '6 bars · 12 s',
  eraText: '165 – 177 s · 6 bars · 12 s',
  freezeLocalT: 6,
  accent: C.gold,
  bar2SpeedFactor: 1,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 'outro-twenty-submissions-v1',
});

/** Flat standard ground for the whole outro, seams included. */
function flatGround() {
  return GROUND_Y;
}

/**
 * Filled by the stage when the Outro is visible (slot 21 only). Panel width is
 * the stage's declared extension, not a world-coordinate change.
 */
function drawBackground(g, ctx) {
  drawRoom(g, ctx);
  drawFrames(g, ctx);
  drawBay(g, ctx);
  return meta.id;
}

function drawRider(g, pose, ctx) {
  drawOutroRider(g, pose, ctx);
  return meta.id;
}

function drawForeground(g, ctx) {
  // Physical set pieces and light first, then atmosphere, then the film layer.
  const flash = drawFlash(g, ctx);
  drawBayFlashRim(g, flash?.i ?? 0);
  drawDust(g, ctx);
  drawScreenVignette(g, ctx);
  drawSubtitles(g, ctx);
  return meta.id;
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
    // Only the left 120 u seam ramp applies; the right end is free so the
    // camera can hold the empty seat for the final beat.
    ignoreRightSeam: true,
  }),
  drawBackground,
  drawRider,
  drawForeground,

  // ----- stage extensions (read by src/world/stageRenderer.js) -----
  panelWidth: L.panelW,
  needsPanelSnapshots: true,

  // ----- optional extras -----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
