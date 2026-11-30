// S11 · 浮世绘 / Ukiyo-e — stage-2 art, 3:2 / 8 s.
//
// World slot 11, global t = 85.0–93.0 s (4 bars / 16 beats). Left neighbour
// S10 (Javanese wayang), right neighbour S12 (Starry Night). 1500x1000,
// PITCH 1510, GROUND_Y 840, SEAM_MARGIN 120.
//
// The print: Tokaido in a sudden shower. A low stone causeway lifts the road
// 24 units between x 380 and 940; a thatched teahouse, two travellers under an
// umbrella, a big kasa, a cat and a keeper occupy the station; Fuji, the bay and
// two sails sit behind. At the 2.0 s downbeat the gust takes the pelican's kasa;
// it hovers ahead of the rider through bars 2–3, then lands back on the 6.0 s
// downbeat. The freeze frame (4.0 s) is the hat's apex.
//
// Determinism: every rain line, wave, petal, cat look and hat position is a
// pure function of localT / localX / fixed hash seeds. No clocks, no mutable
// module state, no frame counters.
//
// bar2SpeedFactor = 0.90. The mid-panel plateau is 10% slower (the shower has
// time to play), and the seam residual is ~8.6e-9 * |1-f| = 7.5e-10, inside
// F4-21's 1e-9 tolerance. 0.85 would be 1.13e-9 and is deliberately avoided
// (same measured trade-off as the accepted S08 module).
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {groundYAt} from './terrain.js';
import {paintPaper} from './paper.js';
import {paintSky, paintFuji, paintRanges, paintSea} from './land.js';
import {paintShore, paintRoad, paintBridgeRail, paintPines} from './road.js';
import {paintStation} from './station.js';
import {paintRainBack, paintSplashes} from './weather.js';
import {paintTitle} from './title.js';
import {drawUkiyoERider} from './rider.js';
import {paintForeground} from './foreground.js';

export const meta = Object.freeze({
  id: 'S11',
  slot: 11,
  indexLabel: '11',
  titleZh: '浮世绘',
  titleEn: 'Ukiyo-e Tokaido',
  eraZh: '约1830年',
  eraEn: 'c. 1830s',
  eraText: '约1830年 · c. 1830s',
  freezeLocalT: 4,
  accent: '#B44A3D',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's11-ukiyoe-tokaido-rain-v1',
});

/** C1 platform envelope 0 -> 1 (b..c) -> 0, used by the camera override. */
function bump(t, a, b, c, d) {
  if (!(t > a && t < d)) return 0;
  if (t < b) {
    const u = (t - a) / (b - a);
    return u * u * (3 - 2 * u);
  }
  if (t <= c) return 1;
  const u = (t - c) / (d - c);
  return 1 - u * u * (3 - 2 * u);
}

/**
 * Camera: a 2.8% push-in through the causeway crest and the hat flight,
 * with a 4-unit upward shift to keep the eaves and the hat in frame.
 * The envelope is exactly 0 at localT 0 and 8; the stage adds its own seam
 * weight, so the override can never touch the crossing.
 */
export function cameraAt(localT) {
  const w = bump(localT, 1.4, 2.6, 5.8, 7.2);
  return {zoom: 1 + 0.028 * w, offsetX: 0, offsetY: -4 * w};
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
    groundYAt,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
    const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : PANEL_WIDTH / 2;
    const groundAt = typeof (ctx && ctx.groundYAt) === 'function' ? ctx.groundYAt : groundYAt;

    paintPaper(g);
    paintSky(g, lt);
    paintFuji(g);
    paintRanges(g);
    paintSea(g, lt);
    paintShore(g, groundAt, lt);
    // Pines are painted before the road: the road fills over their feet, which
    // makes the trunks sit behind the causeway instead of on top of it.
    paintPines(g, lt);
    paintRoad(g, groundAt, lt);
    paintBridgeRail(g, groundAt);
    paintStation(g, groundAt, lt, lx);
    paintSplashes(g, groundAt, lt);
    paintRainBack(g, lt);
    paintTitle(g);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawUkiyoERider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    paintForeground(g, ctx);
    return meta.id;
  },

  // ---- optional extras ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
export {groundYAt, GROUND_Y};
