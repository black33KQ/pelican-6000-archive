// Screen-locked film subtitles. The text is placed in panel space using the live
// camera from ctx, so its size and position stay fixed at 1080p while the camera
// pushes in. Drawn last (foreground) so the passing rider can never eat a line.
import {BASE_SCALE, PITCH, VIEW_HEIGHT, VIEW_WIDTH} from '../../kit/constants.js';
import {C, F} from './palette.js';
import {drawRuns, window01} from './mathx.js';

const PANEL_LEFT = 21 * PITCH;
const SUB_BASELINE = 958;
const SUB_SIZE = 34;
const BAND_TOP = 872;

export const SUBTITLES = Object.freeze([
  Object.freeze({
    id: 'A',
    from: 1.0,
    to: 2.06,
    fadeIn: 0.28,
    fadeOut: 0.22,
    runs: [{text: '截至目前，', key: false}],
  }),
  Object.freeze({
    id: 'B',
    from: 2.1,
    to: 4.86,
    fadeIn: 0.34,
    fadeOut: 0.34,
    runs: [
      {text: '人类共提交了 ', key: false},
      {text: '20', key: true},
      {text: ' 份答卷。', key: false},
    ],
  }),
  Object.freeze({
    id: 'C',
    from: 8.6,
    to: 10.92,
    fadeIn: 0.34,
    fadeOut: 0.36,
    runs: [{text: '鹈鹕本人对此尚未发表评论。', key: false}],
  }),
]);

function cameraInfo(ctx) {
  if (!ctx) return null;
  const camX = Number.isFinite(ctx.cameraX) ? ctx.cameraX - PANEL_LEFT : NaN;
  const camY = Number.isFinite(ctx.cameraY) ? ctx.cameraY : NaN;
  const zoom = Number.isFinite(ctx.zoom) ? ctx.zoom : NaN;
  if (!Number.isFinite(camX) || !Number.isFinite(camY) || !Number.isFinite(zoom) || zoom <= 0.01) {
    return null;
  }
  const scale = BASE_SCALE * zoom;
  return {camX, camY, scale, inv: 1 / scale};
}

/** Draw the lower third band + the active subtitle card. */
export function drawSubtitles(g, ctx) {
  const cam = cameraInfo(ctx);
  if (!cam) return false;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const active = SUBTITLES.filter((s) => localT > s.from && localT < s.to);
  if (!active.length) return false;

  // Soft screen-locked gradient band; clamp to the panel's visible window.
  g.save();
  const bandTopPanel = cam.camY + (BAND_TOP - VIEW_HEIGHT / 2) * cam.inv;
  const bandBottomPanel = cam.camY + (VIEW_HEIGHT - VIEW_HEIGHT / 2) * cam.inv;
  const leftPanel = cam.camX + (0 - VIEW_WIDTH / 2) * cam.inv;
  const rightPanel = cam.camX + (VIEW_WIDTH - VIEW_WIDTH / 2) * cam.inv;
  const band = g.createLinearGradient(0, bandTopPanel, 0, bandBottomPanel);
  band.addColorStop(0, 'rgba(4,5,6,0)');
  band.addColorStop(0.55, 'rgba(4,5,6,0.2)');
  band.addColorStop(1, 'rgba(4,5,6,0.46)');
  g.fillStyle = band;
  g.fillRect(leftPanel, bandTopPanel, rightPanel - leftPanel, bandBottomPanel - bandTopPanel);
  g.restore();

  const baseY = cam.camY + (SUB_BASELINE - VIEW_HEIGHT / 2) * cam.inv;
  const baseX = cam.camX;
  for (const card of active) {
    const a = window01(localT, card.from, card.to, card.fadeIn, card.fadeOut);
    if (a <= 0.002) continue;
    const runs = card.runs.map((run) => {
      const size = run.key ? SUB_SIZE + 4 : SUB_SIZE;
      const font = (run.key ? '600 ' : '500 ') + (size * cam.inv).toFixed(2) + 'px ' + F.serif;
      return {
        text: run.text,
        font,
        fill: run.key ? C.subKey : C.sub,
        tracking: (run.key ? 1.4 : 1.2) * cam.inv,
      };
    });
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.72)';
    g.shadowBlur = 10 * cam.inv;
    g.shadowOffsetY = 2 * cam.inv;
    drawRuns(g, runs, baseX, baseY, {align: 'center', alpha: a});
    g.restore();
  }

  // A hairline gold rule above the very first card, like a museum caption line.
  const first = active[0];
  if (localT > first.from && localT < first.to) {
    const ra = window01(localT, first.from, first.to, first.fadeIn, first.fadeOut) * 0.5;
    g.save();
    g.globalAlpha = ra;
    g.fillStyle = C.gold;
    const w = 26 * cam.inv;
    g.fillRect(baseX - w / 2, baseY - 40 * cam.inv, w, 1.1 * cam.inv);
    g.restore();
  }
  return true;
}

export function subtitleTexts() {
  return SUBTITLES.map((s) => ({id: s.id, from: s.from, to: s.to, text: s.runs.map((r) => r.text).join('')}));
}
