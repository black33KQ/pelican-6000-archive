// F4 diagnostic HUD (screen space, 1920x1080).
//
// Same family as the F1/F2/F3 diagnostic bars: it is NOT part of the panel art and
// lives outside the plate area (the plate bottom is 1026.2 px at peak zoom 1.035,
// the bottom bar starts at 1028 px). Every number comes from the same
// computeStageFrame() result the stage just drew - nothing is recomputed here.
import {PITCH, GUTTER, PANEL_WIDTH, CROSS_COUNT, TOTAL_DURATION, VIEW_HEIGHT, VIEW_WIDTH} from '../kit/constants.js';
import {tCross} from '../beat/timeline.js';
import {fixed, pad, smoothstep01 as smoothstep} from './kit/curve.js';
import {OUTRO_PLATE_EXITS_AT, OUTRO_RIDER_EXITS_AT} from './kit/skeleton.js';

export const HUD = Object.freeze({
  topHeight: 46,
  bottomTop: 1028,
  bg: '#0A0B0C',
  bar: '#0B0C0E',
  gold: '#C9A227',
  bright: '#FFD166',
  text: '#DDD7C8',
  dim: '#8B8578',
  faint: '#4A4840',
  mono: 'Consolas, "Cascadia Mono", monospace',
  cjk: '"Microsoft YaHei", "Noto Sans SC", sans-serif',
});

function text(g, str, x, y, {font, fill = HUD.text, align = 'left', alpha = 1}) {
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(str, x, y);
  g.restore();
}

function drawProgress(g, hud) {
  const p = Math.max(0, Math.min(1, hud.t / TOTAL_DURATION));
  g.save();
  g.fillStyle = HUD.gold;
  g.globalAlpha = 0.85;
  g.fillRect(0, HUD.topHeight - 3, VIEW_WIDTH * p, 3);
  g.fillStyle = HUD.bright;
  g.fillRect(Math.max(0, VIEW_WIDTH * p - 2), HUD.topHeight - 3, 2, 3);
  g.restore();
}

function drawTopBar(g, hud) {
  g.save();
  g.fillStyle = HUD.bg;
  g.globalAlpha = 0.95;
  g.fillRect(0, 0, VIEW_WIDTH, HUD.topHeight);
  g.globalAlpha = 0.55;
  g.fillStyle = HUD.gold;
  g.fillRect(0, HUD.topHeight - 1, VIEW_WIDTH, 1);
  g.restore();

  text(g, 'PELICAN 6000 · 177 s 占位骨架 / PLACEHOLDER SKELETON · F4', 20, 20, {
    font: '600 14px ' + HUD.mono,
    fill: HUD.text,
    alpha: 0.92,
  });
  const isStill = hud.mode === 'still' || !hud.totalFrames;
  const right =
    '1920×1080 · ' +
    (isStill ? 'STILL' : hud.fps + ' fps · ' + hud.totalFrames + ' frames') +
    ' · ' +
    TOTAL_DURATION.toFixed(3) +
    ' s';
  text(g, right, VIEW_WIDTH - 20, 20, {
    font: '600 14px ' + HUD.mono,
    fill: HUD.dim,
    align: 'right',
    alpha: 0.95,
  });
  const mode = 't ' + fixed(hud.t, 3) + ' / 177.000 s' + (hud.mode === 'still' ? ' · STILL' : '');
  text(g, mode, VIEW_WIDTH - 20, 38, {
    font: '700 13px ' + HUD.mono,
    fill: HUD.gold,
    align: 'right',
    alpha: 0.9,
  });
  text(g, '22 SECTIONS · 21 SEAMS · 88 BARS · 120 BPM', 20, 38, {
    font: '600 13px ' + HUD.mono,
    fill: HUD.dim,
    alpha: 0.8,
  });
  drawProgress(g, hud);
}

function drawRuler(g, hud) {
  const x0 = 24;
  const x1 = VIEW_WIDTH - 24;
  const y = 1042;
  const w = x1 - x0;
  g.save();
  g.strokeStyle = '#3B3A34';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  // 22 section boundaries: 0, 5, 13, ..., 165, 177.
  for (let k = 0; k <= CROSS_COUNT; k++) {
    const time = k === 0 ? 0 : tCross(k);
    const x = x0 + (time / TOTAL_DURATION) * w;
    const isCross = k >= 1;
    g.strokeStyle = isCross ? HUD.gold : '#4A4840';
    g.globalAlpha = isCross ? 0.7 : 0.45;
    g.lineWidth = isCross ? 2 : 1;
    g.beginPath();
    g.moveTo(x, y - (isCross ? 5 : 3));
    g.lineTo(x, y + (isCross ? 5 : 3));
    g.stroke();
  }
  // Terminal boundary at 177.
  g.strokeStyle = '#4A4840';
  g.globalAlpha = 0.45;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x1, y - 3);
  g.lineTo(x1, y + 3);
  g.stroke();
  // Playhead.
  const px = x0 + (hud.t / TOTAL_DURATION) * w;
  g.globalAlpha = 1;
  g.fillStyle = HUD.bright;
  g.beginPath();
  g.arc(px, y, 4.4, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Fraction of the 1920 px frame actually covered by plate pixels. */
export function plateCoverage(frame) {
  let sum = 0;
  for (const panel of frame.visiblePanels) {
    const left = Math.max(0, panel.rect.left);
    const right = Math.min(VIEW_WIDTH, panel.rect.left + panel.rect.width);
    if (right > left) sum += right - left;
  }
  return sum / VIEW_WIDTH;
}

/**
 * End card for the terminal tail of the film.
 *
 * The frozen geometry ends the scroll at t = 177: the last plate leaves the frame
 * around 175.4 s (see OUTRO_RIDER_EXITS_AT / OUTRO_PLATE_EXITS_AT in
 * kit/skeleton.js), which would leave ~2 s of empty stage. This card is delivery
 * diagnostics, not Outro art: it states the film facts and explicitly hands the
 * closing design to stage 4 (E-OUTRO). It fades in only when plate coverage drops
 * below 30 % of the frame, so no normal frame is affected.
 */
function drawEndCard(g, frame) {
  const coverage = plateCoverage(frame);
  const alpha = smoothstep((0.3 - coverage) / 0.18);
  if (alpha <= 0.001) return null;
  const x = 330;
  const y = 288;
  const w = 1260;
  const h = 392;
  // Paper placard: same stock as the plates, so the closing frame reads as a
  // deliberate end card on the dark stage rather than a black screen.
  g.save();
  g.globalAlpha = alpha * 0.55;
  g.fillStyle = '#000000';
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x + 10, y + 14, w, h, 8);
  else g.rect(x + 10, y + 14, w, h);
  g.fill();
  g.restore();
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = '#F4EFE5';
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, 6);
  else g.rect(x, y, w, h);
  g.fill();
  g.strokeStyle = 'rgba(201,162,39,0.75)';
  g.lineWidth = 2;
  g.stroke();
  g.strokeStyle = 'rgba(90,72,30,0.28)';
  g.lineWidth = 1;
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x + 9, y + 9, w - 18, h - 18, 4);
  else g.rect(x + 9, y + 9, w - 18, h - 18);
  g.stroke();
  g.restore();

  const a = {alpha};
  const ink = '#1F1D19';
  const soft = '#4E4739';
  const accentInk = '#8A6A12';
  text(g, 'F4 · 177 s 占位骨架 / PLACEHOLDER SKELETON · 片尾占位卡', x + 40, y + 46, {
    font: '700 14px ' + HUD.mono,
    fill: accentInk,
    ...a,
  });
  text(g, '长卷结束 / END OF SCROLL', x + 40, y + 112, {
    font: '700 46px ' + HUD.cjk,
    fill: ink,
    ...a,
  });
  const lines = [
    '177.000 s · 10620 frames @ 60 fps · 22 sections · 21 seams · 120 BPM',
    '鹈鹕在 t ' + fixed(OUTRO_RIDER_EXITS_AT, 3) + ' s 骑出最后一格，最后一格于 t ' + fixed(OUTRO_PLATE_EXITS_AT, 3) + ' s 离开画面',
    '这是 F1 冻结 track（V_STD 匀速、无瞬移）的必然结果，不是渲染错误',
    '片尾展墙 / 空席位 / 车铃 / 配乐属阶段 4（E-OUTRO）与 A1–A4；F4 只交付占位骨架与工具链',
  ];
  lines.forEach((line, i) => {
    text(g, line, x + 40, y + 160 + i * 29, {
      font: '600 16px ' + HUD.cjk,
      fill: i === 2 ? accentInk : soft,
      ...a,
    });
  });
  // 22-cell section strip with the terminal slot highlighted.
  const sx = x + 40;
  const sw = w - 80;
  const cell = sw / 22;
  const sy = y + h - 104;
  for (let i = 0; i < 22; i++) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = i === 21 ? '#C9A227' : '#DED6C4';
    g.fillRect(sx + i * cell + 1, sy, cell - 2, 18);
    g.restore();
    text(g, String(i).padStart(2, '0'), sx + i * cell + cell / 2, sy + 36, {
      font: '600 11px ' + HUD.mono,
      fill: i === 21 ? ink : '#8B8474',
      align: 'center',
      ...a,
    });
  }
  text(g, '无音轨 · 无配乐 · 无片尾美术 · 待 E-OUTRO', x + w - 40, y + h - 34, {
    font: '600 13px ' + HUD.cjk,
    fill: '#8B8474',
    align: 'right',
    ...a,
  });
  return {coverage, alpha};
}

function sceneSummary(hud, worldX, slot) {
  const localX = worldX - slot * PITCH;
  const offPlate = localX < -GUTTER / 2 || localX > PANEL_WIDTH + GUTTER / 2;
  return offPlate ? 'RIDER OFF PLATE' : null;
}

/** Draw the F4 diagnostic HUD for a computeStageFrame() result. */
export function drawFilmHud(g, frame) {
  const hud = frame.hud;
  g.save();
  drawTopBar(g, hud);
  drawEndCard(g, frame);

  g.fillStyle = HUD.bar;
  g.globalAlpha = 1;
  g.fillRect(0, HUD.bottomTop, VIEW_WIDTH, VIEW_HEIGHT - HUD.bottomTop);
  g.fillStyle = HUD.gold;
  g.globalAlpha = 0.7;
  g.fillRect(0, HUD.bottomTop, VIEW_WIDTH, 1.4);
  g.restore();

  drawRuler(g, hud);

  const frameText =
    hud.mode === 'still' || hud.frame === null
      ? 'STILL'
      : 'frame ' + pad(hud.frame, 4) + '/' + (hud.totalFrames ?? 0) + ' · ' + (hud.fps ?? 60) + ' fps';
  // Bottom row: three anchored zones that never overlap (13 px, measured widths
  // are 250 / ~480 / ~560 px inside a 1920 px bar).
  const off = sceneSummary(hud, hud.worldX, hud.slot);
  text(g, 't ' + fixed(hud.t, 3) + ' s · ' + frameText + (off ? ' · ' + off : ''), 24, 1070, {
    font: '600 13px ' + HUD.mono,
    fill: off ? HUD.bright : HUD.text,
    alpha: 0.94,
  });

  const star = hud.isDownbeat ? ' ★' : '';
  const center =
    'slot ' + pad(hud.slot, 2) + ' · ' + hud.sceneId + ' ' + hud.sceneTitle +
    ' · ' + hud.section +
    ' · localT ' + fixed(hud.localT, 3) + ' s' +
    ' · bar ' + hud.localBar + ' · beat ' + Math.floor(hud.beatInBar) + star;
  text(g, center, VIEW_WIDTH / 2, 1070, {
    font: '600 13px ' + HUD.cjk,
    fill: hud.isDownbeat ? HUD.bright : HUD.text,
    align: 'center',
    alpha: 0.96,
  });

  const next = hud.nextCrossing ? ' · →' + fixed(hud.nextCrossing.t, 1) + ' s' : '';
  const right =
    'worldX ' + fixed(hud.worldX, 1) +
    ' · v ' + fixed(hud.speedRatio, 3) + '×' +
    ' · pedal ' + fixed(hud.pedalPhase, 3) +
    ' · camX ' + fixed(hud.cameraX, 1) +
    ' · zoom ' + fixed(hud.zoom, 3) + next;
  text(g, right, VIEW_WIDTH - 24, 1070, {
    font: '600 12px ' + HUD.mono,
    fill: HUD.dim,
    align: 'right',
    alpha: 0.95,
  });
  return hud;
}

export default drawFilmHud;
