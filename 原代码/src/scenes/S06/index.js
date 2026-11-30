// S06 · 清明上河图 / Qingming Riverside — stage-2 art, 3:2 / 8 s.
//
// World slot 6, t = 45.0–53.0 s. Left seam at 45 (S05 Song landscape), right seam
// at 53 (S07 Maya codex). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// THIS VERSION: the rider really rides over the Rainbow Bridge. The bridge deck
// IS the terrain: overrides.groundYAt = deckY(x), arching 186 units over the
// 840 line between x 330 and 1170; every seam zone returns 840 with slope 0.
//
// The rider pose still comes from the frozen stage (solvePose + f3PanelPose).
// plate.js adds a rigid two-wheel re-fit on top so both tyres sit on the deck
// (the chord fit alone leaves ~18 units of sagitta at the crest).
//
import {BRIDGE, groundYAt} from './terrain.js';
import {hump} from './layout.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';

export const meta = Object.freeze({
  id: 'S06',
  slot: 6,
  indexLabel: '06',
  titleZh: '清明上河图',
  titleEn: 'Qingming Riverside',
  eraZh: '约 1100',
  eraEn: 'c. 1100 CE',
  eraText: '约 1100 · c. 1100 CE',
  freezeLocalT: 4,
  accent: '#2F5D6B',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's06-qingming-hongqiao-v3',
});

/**
 * Camera override: a 2.8% push-in through the bridge climb and crest,
 * released well before both seams. 1.028 stays inside the 1.035 HUD-safe cap
 * (panel bottom 1023 px < HUD top 1028 px at 1080p).
 */
export function cameraAt(localT) {
  const z = 1 + 0.028 * hump(localT, 1.6, 3.0, 6.4);
  return {zoom: z, offsetX: 0, offsetY: 0};
}

/** Terrain override: the Rainbow Bridge deck, flat 840 outside [330, 1170]. */
export const bridgeGroundYAt = groundYAt;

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
    groundYAt: bridgeGroundYAt,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    drawBackground(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawRider(g, pose, ctx);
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
  bridge: BRIDGE,
  meta,
};

export default Object.freeze(scene);
