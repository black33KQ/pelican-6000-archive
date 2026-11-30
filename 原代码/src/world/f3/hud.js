// F3 diagnostic HUD (screen space, 1920 x 1080). Never part of the panel art.
// Every number comes from the same stage frame the scene drew, so it can be used
// as on-screen evidence for the trajectory CSV.
import {GROUND_Y, GUTTER, PITCH, SEAM_MARGIN, V_STD, VIEW_HEIGHT, VIEW_WIDTH} from '../../kit/constants.js';
import {F3_DURATION, F3_FPS, F3_FRAME_COUNT, F3_START} from './track.js';

const GOLD = '#C9A227';
const HUD_BG = '#07080A';
const HUD_TEXT = '#D8D2C4';
const HUD_DIM = '#8E8778';
const HUD_ACCENT = '#7FD8A0';

const MONO = '14px Consolas, "Cascadia Mono", monospace';
const CJK = '14px "Microsoft YaHei", "Noto Sans SC", sans-serif';

const STYLE_NAMES = Object.freeze({
  1: 'NEUTRAL SOLID / 中性实心',
  2: 'BOLD INK / 粗墨线飞白',
  3: 'GREEN WIRE / 绿线框',
});

function text(g, str, x, y, {font = MONO, fill = HUD_TEXT, align = 'left', alpha = 1}) {
  g.save();
  g.globalAlpha = alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(str, x, y);
  g.restore();
}

function drawMiniRuler(g, t3) {
  const x0 = 700;
  const x1 = 1220;
  const y = 1044;
  g.save();
  g.strokeStyle = '#3B3A34';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  for (let k = 0; k <= 6; k++) {
    const t = k * 4;
    const x = x0 + (t / F3_DURATION) * (x1 - x0);
    const isCross = t === 8 || t === 16;
    g.strokeStyle = isCross ? GOLD : '#4A4840';
    g.lineWidth = isCross ? 2 : 1;
    g.beginPath();
    g.moveTo(x, y - (isCross ? 5 : 3));
    g.lineTo(x, y + (isCross ? 5 : 3));
    g.stroke();
  }
  const px = x0 + (Math.max(0, Math.min(F3_DURATION, t3)) / F3_DURATION) * (x1 - x0);
  g.fillStyle = '#FFD166';
  g.beginPath();
  g.arc(px, y, 3.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
  for (const t of [0, 8, 16, 24]) {
    const x = x0 + (t / F3_DURATION) * (x1 - x0);
    text(g, t === 24 ? '24 s' : t + 's', x, y + 20, {
      font: '11px Consolas, monospace',
      fill: t === 8 || t === 16 ? GOLD : HUD_DIM,
      align: 'center',
      alpha: 0.9,
    });
  }
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} frame computeStageFrame() result (global time base)
 */
export function drawF3Hud(g, frame) {
  const tGlobal = frame.t;
  const t3 = Math.max(0, Math.min(F3_DURATION, tGlobal - F3_START));
  const board = frame.rider;
  const panel = Math.max(1, Math.min(3, board.activePanel));
  const localT = t3 - (panel - 1) * 8;
  const speedRatio = frame.rider.speed / V_STD;
  const frameIndex = Math.round(t3 * F3_FPS);
  const zoom = frame.camera.zoom;
  const nextCross = [8, 16, 24].find((x) => x > t3 + 1e-6);
  const bar = Math.floor(Math.max(0, localT) / 2) + 1;
  const beat = Math.floor((Math.max(0, localT) % 2) / 0.5) + 1;
  const inBar = Math.max(0, localT) % 2;
  const isDownbeat = inBar < 0.03 || inBar > 1.97;

  g.save();
  g.fillStyle = HUD_BG;
  g.fillRect(0, 1028, VIEW_WIDTH, 52);
  g.fillStyle = GOLD;
  g.globalAlpha = 0.72;
  g.fillRect(0, 1028, VIEW_WIDTH, 1.4);
  g.restore();

  drawMiniRuler(g, t3);

  text(g, 'F3 · t ' + t3.toFixed(3) + 's · frame ' + frameIndex + '/' + F3_FRAME_COUNT + ' · ' + F3_FPS + ' fps', 24, 1056, {
    fill: HUD_TEXT,
    alpha: 0.95,
  });
  text(
    g,
    'PANEL ' + panel + '/3 ' + STYLE_NAMES[panel] + ' · localT ' + localT.toFixed(3) + 's · bar ' + bar + ' beat ' + beat + (isDownbeat ? ' ★' : ''),
    24,
    1072,
    {font: CJK, fill: HUD_ACCENT, alpha: 0.95},
  );

  text(
    g,
    'worldX ' + board.worldX.toFixed(1) + ' · v ' + speedRatio.toFixed(3) + '× · pedal ' + (((board.pedalPhase % 1) + 1) % 1).toFixed(3) + ' · camX ' + frame.camera.cameraX.toFixed(1) + ' · zoom ' + zoom.toFixed(3) + (nextCross ? ' · →' + nextCross.toFixed(1) + 's' : ' · END'),
    1896,
    1056,
    {fill: HUD_DIM, align: 'right', alpha: 0.95},
  );
  text(
    g,
    'GROUND_Y ' + GROUND_Y + ' · SEAM_MARGIN ' + SEAM_MARGIN + ' · GUTTER ' + GUTTER + ' · PITCH ' + PITCH + ' · V_STD ' + V_STD.toFixed(3) + ' u/s',
    1896,
    1072,
    {font: CJK, fill: HUD_DIM, align: 'right', alpha: 0.85},
  );

  // Top labels (outside the panel art, same family as the F1 HUD).
  text(g, 'F3 · 三画幅跨框微样片 / THREE-PANEL CROSS-FRAME SLICE · 24.000 s', 24, 30, {
    font: '15px "Microsoft YaHei", "Noto Sans SC", sans-serif',
    fill: '#ABA394',
    alpha: 0.85,
  });
  text(g, '1920×1080 · ' + F3_FPS + ' fps · H.264 / yuv420p / bt709 · NO AUDIO', VIEW_WIDTH - 24, 30, {
    font: '15px Consolas, monospace',
    fill: '#ABA394',
    align: 'right',
    alpha: 0.85,
  });
}

export default drawF3Hud;
