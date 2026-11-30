// S14 · 诺斯费拉图 / Nosferatu — stage-2 art, 3:2 / 8 s.
//
// World slot 14, t = 109.0–117.0 s. Left seam at 109 (S13 呐喊), right seam at
// 117 (S15 示波器矢量图). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// The plate is a crooked castle corridor in a cold nitrate print: a moon lancet
// on the left, a huge pointed arch over a stone stair, an iron door and a carved
// dedication tablet on the right. The rider is a high-collared, pointed-eared
// Nosferatu pelican on a rose-window-wheeled iron bicycle; its wall shadow is the
// same pose graph, stretched and rotated along the stair, and on the 4.0 s
// downbeat a three-clawed wing hand touches the tablet that carries the name.
//
// Seam guarantees: groundYAt is exactly 840 / slope 0 in both 120-unit bands,
// bar2SpeedFactor 0.92 still gives s(0)=s(1)=1 and s'(0)=s'(1)=0 (V_STD at the
// seams), cameraAt is zero there, and every non-rig extra (shadow, cape, collar,
// ears, lamp, rose tracery) is multiplied by seamEnvelope(localX) = 0 in the bands.
import {ART_VERSION, BAR2_FACTOR} from './palette.js';
import {cameraAt, groundYAt} from './motion.js';
import {drawFloor} from './terrain.js';
import {drawArchitecture, drawAtmosphere, drawForegroundMist, drawPlaque} from './architecture.js';
import {drawRider, drawShadowClawOverlay} from './rider.js';
import {drawConduitBack, drawConduitFront} from './conduit.js';
import {drawFilm} from './film.js';

export const meta = Object.freeze({
  id: 'S14',
  slot: 14,
  indexLabel: '14',
  titleZh: '诺斯费拉图',
  titleEn: 'Nosferatu',
  eraZh: '约1922年',
  eraEn: '1922',
  eraText: '约1922年 · 1922',
  freezeLocalT: 4,
  accent: '#6E818A',
  bar2SpeedFactor: BAR2_FACTOR,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: ART_VERSION,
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
    // 1) crooked wall, lancet, arch, stair, door and the carved tablet
    drawArchitecture(g, ctx);
    // 2) the warped stone corridor (occludes the arch base)
    drawFloor(g, ctx);
    // 3) moonbeam, dust, low mist, the moon pool
    drawAtmosphere(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    // T-1415: the silver-nitrate image charges into P1 green at the right frame.
    // Back pass sits behind the rider; the front pass adds the rolling-light
    // touching the frame. Neither touches the skeleton or the 840 ground line.
    drawConduitBack(g, pose, ctx);
    drawRider(g, pose, ctx);
    drawConduitFront(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    // Low haze first (it is in front of the wheels), then the tablet again so a
    // reaching shadow can never paint over the carved name. The tablet sits at
    // x 1080–1356, well clear of both 120-unit seam bands, and above the rider's
    // head, so this pass never covers the character.
    drawForegroundMist(g, ctx);
    drawPlaque(g, ctx);
    drawShadowClawOverlay(g, ctx);
    // 4) gate weave, grain, scratches, dust, hair, flicker and the round iris
    drawFilm(g, ctx);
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
