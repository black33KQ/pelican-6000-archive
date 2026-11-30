// S05 · 宋代山水 / Song Dynasty Landscape — stage-2 art, 3:2 / 8 s baseline.
//
// World slot 5, t = 37.0–45.0 s. Left seam 37 (S04 Tang baimiao), right seam 45
// (S06 Qingming). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// This version: a Northern Song monumental landscape (巨碑山水) with a colossal
// central peak, cloud belt, rain-drop texture, pines, a stone arch bridge, and a
// winding mountain road that IS the terrain. The pelican rides a bamboo-and-wood
// mountain bike over the bridge; mid-panel it is drawn at 0.58 so the mountain
// reads as a mountain, while the seam zones snap back to s=1 for S04/S06.
// At the third bar downbeat it rings its bell, birds burst from the pine, a fish
// jumps, and a knee-high Song traveler raises a hand.
//
// Overrides:
//   bar2SpeedFactor 0.9  — a slower, contemplative pass through bars 2–3;
//                          the track compensates in bars 1/4, seams stay V_STD.
//   groundYAt       gentle C1 road, 840 → 794 → 840, flat in both seam zones.
//   cameraAt        1.026 push-in + 24 u downward pan, 1.5–6.6 s, identity at
//                          localT 0/8; the stage's seam weight is 0 regardless.
import {smoothstep01} from '../kit/curve.js';
import {TITLE, BEATS} from './palette.js';
import {groundYAt} from './terrain.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';

/** 中段轻推镜：1.026，镜头下移 24 单位，接缝处恒等。 */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const up = smoothstep01((t - BEATS.cameraIn) / (BEATS.cameraFull - BEATS.cameraIn));
  const down = 1 - smoothstep01((t - BEATS.cameraOut) / (BEATS.cameraEnd - BEATS.cameraOut));
  const w = up * down;
  return {zoom: 1 + 0.026 * w, offsetX: 0, offsetY: 24 * w};
}

export const meta = Object.freeze({
  id: 'S05',
  slot: 5,
  indexLabel: '05',
  titleZh: TITLE.textZh,
  titleEn: TITLE.textEn,
  eraZh: TITLE.textEraZh,
  eraEn: TITLE.textEraEn,
  eraText: TITLE.textEraZh + ' · ' + TITLE.textEraEn,
  freezeLocalT: 4,
  accent: '#A85C33',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's05-song-shanshui-3x2-v2',
});

const scene = {
  // ---- 冻结接口（CONTRACT-F4 §2）----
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
  drawBackground,
  drawRider,
  drawForeground,

  // ---- 可选附加字段 ----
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
