// S02 · 埃及壁画 / Egyptian Mural — stage-2 art, 3:2 / 8 s.
//
// World slot 2, t = 13.0–21.0 s. Left seam at 13 (S01 Sahara rock art), right seam
// at 21 (S03 Han stone rubbing). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// THIS VERSION: a Theban tomb wall in the middle of being painted. Plaster, masons'
// render streaks, salt bloom, chips; a red 50-unit artist's grid under everything
// (still at full strength past the blue chalk line, where the paint stops); mineral
// pigments flat-filled with carbon-black contours; frontal-law figures (profile head,
// frontal eye) who all turn to look at the pelican on the third beat.
//
// The rider is not the neutral rig: pelican + bicycle are redrawn from pose anchors
// as a nemes-wearing, usekh-collared, sun-disc-wheeled pharaonic rider (rider.js).
//
import {cameraAt, groundYAt, drawBackground, drawRider, drawForeground, sceneTime} from './plate.js';

export const meta = Object.freeze({
  id: 'S02',
  slot: 2,
  indexLabel: '02',
  titleZh: '埃及壁画',
  titleEn: 'Egyptian Mural',
  eraZh: '约公元前1300年',
  eraEn: 'c. 1300 BCE',
  eraText: '约公元前1300年 · c. 1300 BCE',
  freezeLocalT: 4,
  accent: '#C6A24E',
  // 12% 放慢：F4-21 的 21 个过缝点在 ±1e-6 内的速度误差必须 < 1e-9，
  // panelSpeedProfile 的补偿瓣误差 ≈ (1−f)·7.54e-9，0.88 实测 9.05e-10。
  bar2SpeedFactor: 0.88,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's02-egypt-tomb-canon-v1',
});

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

  // ---- optional extras ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
  sceneTime,
};

export default Object.freeze(scene);
