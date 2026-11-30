// S18 · 蒸汽波 / Vaporwave — stage-2 art for world slot 18 (3:2 / 8 s).
//
// Global t = 141.000–149.000 s. Left seam 141 (S17 早期聊天窗口), right seam 149
// (S19 竖屏短视频). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// The plate is a 2010s vaporwave VHS postcard: a banded dusk sun, a magenta
// perspective grid used only as scenery, low-poly palms, a classical marble bust
// on a broken column (which turns its head and puts on cyber shades on the bar-3
// downbeat), a Win95-ish floating window, a horizontal neon road at y=840, and a
// living marble pelican on a chrome bicycle. See brief/scenes/S18-design.md.
//
// Seam guarantees: flat 840/slope 0 (no terrain override), V_STD at both seams
// (framework), camera override fades to 0 in both 120-unit edge zones, and every
// glitch/trail/ghost is multiplied by edgeEnvelope(localX) — exactly 0 at seams.
import {GROUND_Y} from '../../kit/constants.js';
import {drawBackdrop} from './sky.js';
import {drawProps} from './props.js';
import {drawRider as drawRiderArt} from './pelican.js';
import {drawVhsOverlay} from './effects.js';
import {cameraAt} from './motion.js';

export const meta = Object.freeze({
  id: 'S18',
  slot: 18,
  indexLabel: '18',
  titleZh: '蒸汽波',
  titleEn: 'Vaporwave',
  eraZh: '2010年代',
  eraEn: '2010s',
  eraText: '2010年代 · 2010s',
  freezeLocalT: 4,
  accent: '#FF2FA0',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's18-vaporwave-tape-v1',
});

/** The plate is dead flat: 840 / slope 0 everywhere, including both seams. */
function flatGround() {
  return GROUND_Y;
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
    // Backdrop first (sky / sun / ridges / perspective floor), then the
    // horizontal road, palms, columns, bust, window and dust.
    drawBackdrop(g, ctx);
    drawProps(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawRiderArt(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawVhsOverlay(g, ctx);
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
