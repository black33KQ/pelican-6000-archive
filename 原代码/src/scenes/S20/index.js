// S20 · 代码美学 / Code Aesthetics — stage-2 art for world slot 20.
//
// Global t = 157.000–165.000 s. Left seam 157 (S19 竖屏短视频), right seam 165
// (Outro). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// The last fresh plate is a quiet, fictional code editor rendering its final
// answer: the pelican-on-bicycle is the live vector preview. The only real
// string is the tab label 代码美学. Bars 2–3 wake a vector-editing overlay that
// links the active code line to the wing / bill / wheels / body, then a compile
// pulse lands on the 4.0 s freeze. The rider itself is always fully drawn, so the
// part entering the incoming seam is never missing. See brief/scenes/S20-design.md.
import {GROUND_Y} from '../../kit/constants.js';
import {L} from './palette.js';
import {edgeEnvelope} from './mathx.js';
import {
  drawActivityBar, drawBreadcrumb, drawOuter, drawPlateVignette, drawPreviewDivider,
  drawTitleBar, drawWindowBody, drawWindowEdges, windowClip,
} from './chrome.js';
import {
  drawCodeArea, drawInspector, drawMinimap, drawOutline, drawStatusBar,
} from './code.js';
import {drawAmbientGlow, drawPreviewBase} from './preview.js';
import {drawVectorRider} from './rider.js';
import {drawVectorOverlay} from './overlay.js';
import {
  activeLine, compileDone, overlayWeight, previewProgress, scanStrength, scanY,
  targetAt,
} from './motion.js';

export const meta = Object.freeze({
  id: 'S20',
  slot: 20,
  indexLabel: '20',
  titleZh: '代码美学',
  titleEn: 'Code Aesthetics',
  eraZh: '2020年代',
  eraEn: '2020s',
  eraText: '2020年代 · 2020s',
  freezeLocalT: 4,
  accent: '#C9A227',
  bar2SpeedFactor: 0.92,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's20-code-aesthetics-v1',
});

/** Flat preview baseline everywhere, including both 120-unit seam zones. */
function flatGround() {
  return GROUND_Y;
}

/** No per-panel camera offset: the editor is the frame. */
function identityCamera() {
  return {zoom: 1, offsetX: 0, offsetY: 0};
}

function drawRunScan(g, localT) {
  const s = scanStrength(localT);
  if (s <= 0.001) return;
  const y = scanY(localT);
  g.save();
  g.fillStyle = g.createLinearGradient(0, y - 34, 0, y + 34);
  g.fillStyle.addColorStop(0, 'rgba(127,224,195,0)');
  g.fillStyle.addColorStop(0.5, 'rgba(127,224,195,' + (0.05 * s).toFixed(4) + ')');
  g.fillStyle.addColorStop(1, 'rgba(127,224,195,0)');
  g.fillRect(L.winX, y - 34, L.winW, 68);
  g.strokeStyle = 'rgba(189,247,230,' + (0.42 * s).toFixed(4) + ')';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(L.winX + 10, y);
  g.lineTo(L.winX + L.winW - 10, y);
  g.stroke();
  g.restore();
}

function safeCtx(ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : 750;
  const pedalPhase = Number.isFinite(ctx?.pedalPhase) ? ctx.pedalPhase : 0;
  return {localT, localX, pedalPhase};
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
    cameraAt: identityCamera,
  }),

  drawBackground(g, ctx) {
    const {localT, localX, pedalPhase} = safeCtx(ctx);
    const done = compileDone(localT);
    const part = targetAt(localT).part;
    const weight = overlayWeight(localT) * edgeEnvelope(localX);
    const progress = previewProgress(localT);

    drawOuter(g);
    drawWindowBody(g);
    g.save();
    windowClip(g);
    drawTitleBar(g, {localT, done});
    drawBreadcrumb(g);
    drawActivityBar(g, {active: 0});
    drawCodeArea(g, {activeIndex: activeLine(localT), localT, pedalPhase, done});
    drawOutline(g, {part, weight, localT});
    drawInspector(g, {part, weight, done});
    drawMinimap(g, {activeIndex: activeLine(localT), localT});
    drawPreviewDivider(g, {localT});
    drawPreviewBase(g, {localT, done, progress});
    drawAmbientGlow(g, {localX, localT});
    drawRunScan(g, localT);
    drawStatusBar(g, {localT, done, progress});
    g.restore();
    drawWindowEdges(g);
    drawPlateVignette(g);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    const {localT, localX} = safeCtx(ctx);
    drawVectorRider(g, pose);
    // The overlay is part of the rider layer so it has the exact pose the stage
    // drew; drawForeground() only receives ctx under the frozen interface.
    if (Number.isFinite(localT) && Number.isFinite(localX)) {
      drawVectorOverlay(g, pose, ctx);
    }
    return meta.id;
  },

  drawForeground(g, ctx) {
    // A restrained focus pass above the artwork: edge vignette plus a hairline
    // of light where the live preview meets the window frame. No text, no logos.
    const {localT} = safeCtx(ctx);
    g.save();
    g.fillStyle = g.createRadialGradient(750, 500, 420, 750, 500, 940);
    g.fillStyle.addColorStop(0, 'rgba(0,0,0,0)');
    g.fillStyle.addColorStop(0.7, 'rgba(0,0,0,0.05)');
    g.fillStyle.addColorStop(1, 'rgba(0,0,0,0.24)');
    g.fillRect(0, 0, L.W, L.H);
    const pulse = 0.04 + 0.03 * Math.cos((Math.PI * Math.max(0, Math.min(8, localT))) / 2);
    g.fillStyle = 'rgba(127,224,195,' + pulse.toFixed(4) + ')';
    g.fillRect(L.winX + 18, L.previewY + 1.2, L.winW - 36, 1);
    g.restore();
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
