// S16 · 8-bit 像素游戏 / 8-bit Pixel Game — stage-2 art, 3:2 / 8 s.
//
// World slot 16, t = 125.0–133.0 s. Left seam at 125 (S15 示波器矢量图), right
// seam at 133 (S17 早期聊天窗口). Panel 1500×1000, GROUND_Y 840, PITCH 1510.
//
// The plate is authored on a 300×200 virtual pixel grid (PX=5), with a 24-hue
// indexed palette. The rider is not a pasted sprite: every bone anchor comes
// from the frozen stage pose and is rasterised into hard-edged cells.
//
// Seam contract:
//   * groundYAt is exactly 840 in [-120,120] and [1380,1620];
//   * bar2SpeedFactor 0.92 keeps the entry/exit speed at V_STD (F4-21);
//   * cameraAt is faded to zero by the stage in both seam zones;
//   * the rider uses only pose + global dist/time, and PX divides PITCH, so the
//     two clipped halves are pixel-identical across the seam;
//   * every collectible / crate / 1UP / firework state is a pure function of
//     localX or localT — no cross-frame state anywhere.
import {groundYAt} from './terrain.js';
import {cameraAt} from './motion.js';
import {drawBackdrop} from './backdrop.js';
import {
  drawBanner, drawHud, drawCrab, drawSignpost, drawCoins, drawCrate, drawGoldenFish,
  drawCaughtFish, drawFireworks, drawOneUp,
} from './props.js';
import {drawGround} from './terrain.js';
import {drawRider as drawPixelRider} from './rider.js';

export const meta = Object.freeze({
  id: 'S16',
  slot: 16,
  indexLabel: '16',
  titleZh: '8-bit像素游戏',
  titleEn: '8-bit Pixel Game',
  eraZh: '1980年代',
  eraEn: '1980s',
  eraText: '1980年代 · 1980s',
  freezeLocalT: 4,
  accent: '#FFC24E',
  bar2SpeedFactor: 0.92,
  quantizeFps: 10,
  status: 'stage2-art',
  artVersion: 's16-pixel-coast-v1',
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
    drawBackdrop(g, ctx);
    drawGround(g, ctx);
    drawCrab(g, ctx);
    drawSignpost(g, ctx);
    drawBanner(g, ctx);
    drawHud(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawPixelRider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawCoins(g, ctx);
    drawCrate(g, ctx);
    drawGoldenFish(g, ctx);
    drawFireworks(g, ctx);
    drawCaughtFish(g, ctx);
    drawOneUp(g, ctx);
    return meta.id;
  },

  // ---- optional extras (era sessions may keep or drop) ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  groundYAt,
  meta,
};

export default Object.freeze(scene);
