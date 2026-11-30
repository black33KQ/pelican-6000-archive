// F5 · 共用水墨渲染工具包 (Ink Kit)
//
// One import for the five ink sections (S03 汉画像石拓片 / S04 唐代白描 /
// S05 宋代山水 / S06 清明上河图 / S09 八大山人写意):
//
//   import {drawPaper, paperSpec, drawInkPelican, stroke, washPoly, seal, cun}
//     from '../../kit/ink/index.js';
//
// Everything exported here is deterministic: same inputs -> same draw calls ->
// same pixels, in any order, at any frame rate. Substrate rasters are cached
// offscreen but the cache is a pure memo of a deterministic display list, so a
// warm frame and a cold frame are pixel-identical.
export const KIT_NAME = 'F5 水墨渲染工具包 / Ink Kit';
export const KIT_VERSION = '1.1.0';
export const KIT_SINCE = '2026-11-18';

// palette -------------------------------------------------------------------
export {
  INK_FIVE, INK_ORDER, MINERAL, MINERAL_ZH, PAPER_TONES,
  ink, inkLadder, parseColor, withAlpha, fade, mixHex, mix, shade, bed, luma, ramp, contrastInk,
} from './palette.js';

// randomness ----------------------------------------------------------------
export {inkRng, hashUnit, hashSigned, noise1, noise2, fbm2, jitter, unit} from './prng.js';

// geometry ------------------------------------------------------------------
export {
  TAU, clamp, lerp, smoothstep, dist, pt, cleanPoints, cumulative, catmullRom, resample,
  sliceByT, normalsOf, offsetPolyline, wobble, ribbonPath, polyPath, smoothPath,
  blobPoints, blobPath, pointInPoly, bboxOf, arcPoints, polyArea, taperProfile, pressAt,
} from './geometry.js';

// brush ---------------------------------------------------------------------
export {
  stroke, contour, circle as brushCircle, arc as brushArc, dot, mossDots, splatter,
  hatch, waveLines, strokeSet, brushOptions, strokeGeometry,
} from './brush.js';

// washes --------------------------------------------------------------------
export {washBlob, washPoly, wetBloom, mist, gradientWash, softFill} from './wash.js';

// 皴法 ----------------------------------------------------------------------
export {CUN_KINDS, rainDropCun, axeCutCun, hempCun, cun, rockOutline, mossOnRidge, rockFace} from './cun.js';

// 纸/绢/拓片 ----------------------------------------------------------------
export {
  PAPER_KINDS, PAPER_IDS, paperSpec, paperKey, paperOps, renderPaperOps, paperBitmap,
  drawPaper, createPaperCache, paperCacheStats, clearPaperCaches, setCanvasFactory, paper,
} from './paper.js';

// 拓片拓印 --------------------------------------------------------------
export {
  RUBBING_INK, RUBBING_PAPER, reliefStroke, reliefFill, reliefHatch, flaking, pitting,
  chiselMarks, cloudScroll, stoneMass,
} from './rubbing.js';

// 印章 / 题签 ---------------------------------------------------------------
export {SEAL_GLYPHS, SEAL_GLYPH_LIST, sealSupports, seal, sealBleed, columnLabel, cartouche} from './seal.js';

// 水墨鹈鹕 ------------------------------------------------------------------
export {
  INK_PELICAN_STYLES, INK_PELICAN_STYLE_IDS, readRig, drawInkPelican, drawInkRider, describeStyles,
} from './pelican.js';

// 五格样张（参考构图，场景可照抄后改造） --------------------------------------
export {
  INK_PANEL_STYLES, INK_PANEL_ORDER, PANEL_W, PANEL_H, DETAIL_REGIONS,
  WIDE_PANEL_W, WIDE_PANEL_H, WIDE_MOUNT_SCALE, WIDE_MOUNT_W, WIDE_MARGIN_X,
  WIDE_SHEET_W, WIDE_SHEET_H, PANEL_PAPER_KIND,
  drawInkPanel, drawInkSheet, drawInkCloseup, drawInkWidePanel, drawInkWideSheet,
  panelAnchors,
} from './showcase.js';

/** One-line capability summary (used by the sample sheet + QA report). */
export const KIT_CAPABILITIES = Object.freeze([
  'paper/silk/rubbing grounds with offscreen cache',
  'five ink grades + mineral colours',
  'variable-width brush with 顿挫 / 飞白 / 晕染',
  '雨点皴 / 斧劈皴 / 披麻皴 / 点苔',
  'stone rubbing: 阳刻 / 阴刻 / 斑驳剥落 / 凿痕',
  '朱文 + 白文 seals, 竖排题签, 匾额',
  'PelicanPose-driven pelican in 5 brush languages',
  '1500x1000 wide plates + 2x3 wide sample sheet (mounted at native aspect)',
]);
