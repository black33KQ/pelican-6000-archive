// F4 placeholder skeleton kit (shared by Intro / S01..S20 / Outro).
//
// WHAT THIS IS
//   A deliberately neutral "typesetting plate": clean paper, 25/100 unit grid,
//   a 16-beat musical grid (4 bars x 4 beats = 8 s at 120 BPM), the frozen
//   standard ground line (GROUND_Y = 840) with its ruler, the 120-unit SEAM_MARGIN
//   bands, ONE minimal frameless centred identifier (Chinese name + a tiny 占位
//   hint) and the F2 neutral pelican rig. It carries NO era artwork and no
//   era-specific effects: stage 2 replaces each module's draw* functions with real
//   period art.
//
//   There is deliberately NO title card, NO era block and NO English subtitle
//   template here: CONTRACT-F4 v1.2 retired them after the fixed 564x208 card
//   kept leaking "S01 · 图版 01/21 / SLOT / English subtitle / era" stacks into
//   finished scenes. Stage 3 must integrate ONE short Chinese era label into the
//   scene's own medium (see CONTRACT-F4 §7.1 and 01-总规格 §6.2).
//
// RULES
//   * Pure function of the frozen config only: no time, no randomness, no DOM,
//     no module-level mutable state. The same config draws the same plate forever.
//   * Background is drawn behind the rider, foreground above it; both are static.
//   * Nothing here may leave the seam zones non-standard: the standard ground is
//     constant GROUND_Y and the default camera override is the identity.
//
// See brief/CONTRACT-F4.md for the frozen scene-module interface.
import {
  BAR_SECONDS,
  BASE_SCALE,
  BEAT_SECONDS,
  CAMERA_LAG,
  FIRST_CROSS_TIME,
  GROUND_Y,
  GUTTER,
  INTRO_CAM_OFFSET,
  INTRO_CAM_RELEASE_T,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PITCH,
  SCENE_DURATION,
  SEAM_MARGIN,
  TOTAL_DURATION,
  V_STD,
  panelLeft,
  panelStartTime,
  seamX,
} from '../../kit/constants.js';
import {drawNeutralRider} from '../../rig/draw/neutral.js';
import {clamp01, fixed, mix, pad, smoothstep01, withAlpha} from './curve.js';
import {STANDARD_GROUND_Y_AT} from './grounds.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SKELETON_VERSION = 'f4-skeleton-v3-3x2-8s';

const FONT_MONO = 'Consolas, "Cascadia Mono", monospace';
const FONT_CJK = '"Microsoft YaHei", "Noto Sans SC", sans-serif';
const FONT_DISPLAY = '"Arial Black", "Segoe UI Black", Arial, sans-serif';
const FONT_LATIN = 'Arial, "Helvetica Neue", Helvetica, sans-serif';

export const FONT = Object.freeze({
  mono: FONT_MONO,
  cjk: FONT_CJK,
  display: FONT_DISPLAY,
  latin: FONT_LATIN,
});

export const SKELETON = Object.freeze({
  version: SKELETON_VERSION,
  paper: '#F2EDE3',
  paperTop: '#F8F4EC',
  paperBottom: '#E7E0D0',
  gridFine: '#D8D1C2',
  gridMajor: '#C9C1AE',
  ink: '#1F1D19',
  inkSoft: '#555046',
  dim: '#8B8578',
  earth: '#E1D8C6',
  hatch: '#C4B9A2',
  pill: '#F7F3EA',
  gold: '#B08A2E',

  // Placeholder identifier sizes in PANEL UNITS. At BASE_SCALE 0.9396 px/unit
  // the 1080p pixel sizes are: name 34 u = 32.0 px (contract floor 20 u), hint
  // 13 u = 12.2 px. No English / era template lines exist any more.
  markZhUnits: 34,
  markHintUnits: 13,
  markY: 452,
  markHintY: 486,

  beatsPerPanel: 16,
  barsPerPanel: 4,
  beatStep: PANEL_WIDTH / 16, // 93.75 units
  railTop: 916,
  railBeatBase: 948,
  railBarBase: 978,
  railFootBase: 996,
  rulerLabelBase: 891,
  earthBottom: 890,
  ghostUnits: 400,
  ghostBaseline: 772,
});

/** Identity camera override: the frozen standard framing. */
export const IDENTITY_CAMERA = Object.freeze({zoom: 1, offsetX: 0, offsetY: 0});
export const standardCameraAt = () => IDENTITY_CAMERA;

const INTRO_CAM_DECAY = INTRO_CAM_RELEASE_T; // seconds until the offset is fully released

/**
 * Intro camera (override slot, live in the standard profile): at t = 0 the first
 * plate is 1409.4 px wide on a 1920 px screen, so the natural F1 framing leaves a
 * large empty stage on the left. A 450-unit offset centres the plate, then fades
 * out with a C1 smoothstep so the standard follow takes over well before seam 1.
 * Weight -> 0 in the seam zone is guaranteed by the stage (CONTRACT §5.4).
 */
export function introCameraAt(localT) {
  const k = 1 - smoothstep01(clamp01(localT / INTRO_CAM_DECAY));
  return {zoom: 1, offsetX: INTRO_CAM_OFFSET * k, offsetY: 0};
}

/**
 * Global time at which the rider reference point leaves the last plate.
 *
 * The Outro is 12 s (6 bars) but the last plate is only 8 s wide, and the F1
 * frozen track keeps V_STD through the outro (contract: no teleport, no speed
 * change at t = 165). So the rider necessarily rides off the end of the scroll at
 * t ≈ 173.5 s; the plate itself leaves the frame around t ≈ 175.4 s. That is a
 * property of the frozen geometry, not a bug. The Outro's real framing (7x3 wall,
 * empty press seat, bell) belongs to stage 4 (E-OUTRO); until then the F4
 * diagnostic end card in scenes/hud.js covers the tail so no frame is empty.
 */
export const OUTRO_RIDER_EXITS_AT = panelStartTime(21) + (PANEL_WIDTH + GUTTER / 2) / V_STD;

/** Plate-left / exits metadata reused by the HUD end card and the handoff docs. */
export const OUTRO_PLATE_EXITS_AT = (() => {
  // cameraX(t) = worldX(t - CAMERA_LAG); the plate is gone when its right edge
  // crosses screen x = 0: 960 + (panelRight - cameraX) * BASE_SCALE <= 0.
  const panelRight = panelLeft(21) + PANEL_WIDTH;
  const cameraNeeded = panelRight + 960 / BASE_SCALE;
  return panelStartTime(21) + CAMERA_LAG + (cameraNeeded - seamX(21)) / V_STD;
})();

// ---------------------------------------------------------------------------
// Canvas helpers (thin, save/restore-safe wrappers)
// ---------------------------------------------------------------------------

export function text(g, str, x, y, opts = {}) {
  const {
    font = '16px ' + FONT_MONO,
    fill = SKELETON.ink,
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    tracking = 0,
  } = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (tracking) g.letterSpacing = tracking + 'px';
  g.fillText(str, x, y);
  g.restore();
}

export function hLine(g, x1, x2, y, opts = {}) {
  const {color = SKELETON.ink, lw = 1, alpha = 1, dash = null} = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2, y);
  g.stroke();
  g.restore();
}

export function vLine(g, x, y1, y2, opts = {}) {
  const {color = SKELETON.ink, lw = 1, alpha = 1, dash = null} = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  if (dash) g.setLineDash(dash);
  g.beginPath();
  g.moveTo(x, y1);
  g.lineTo(x, y2);
  g.stroke();
  g.restore();
}

export function plate(g, {x, y, w, h, fill = null, stroke = null, lw = 1, radius = 3, alpha = 1}) {
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, radius);
  else g.rect(x, y, w, h);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

export function rotatedText(g, str, x, y, angle, opts) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  text(g, str, 0, 0, opts);
  g.restore();
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

function panelEnd(slot) {
  if (slot <= 0) return FIRST_CROSS_TIME;
  if (slot >= 21) return TOTAL_DURATION;
  return panelStartTime(slot) + SCENE_DURATION;
}

function panelBars(slot) {
  if (slot <= 0) return 2; // 2 拍弱起 + 2 小节
  if (slot >= 21) return 6;
  return 4;
}

/**
 * Build the frozen drawing config for one placeholder plate.
 * @param {object} meta id, slot, indexLabel, titleZh, titleEn, eraText, eraZh,
 *   eraEn, freezeLocalT, accent, bar2SpeedFactor?, quantizeFps?
 */
export function makeSkeletonConfig(meta) {
  const slot = meta.slot;
  const kind = slot <= 0 ? 'intro' : slot >= 21 ? 'outro' : 'scene';
  const accent = meta.accent ?? '#8B7355';
  const start = panelStartTime(slot);
  const end = panelEnd(slot);
  // Only the Intro uses a camera override in the standard profile: at t = 0 its
  // plate is centred instead of sitting 678 px from the left edge. Every other
  // section keeps the frozen standard framing (Outro included: see
  // OUTRO_RIDER_EXITS_AT for the documented end-of-scroll boundary).
  const cameraAt = kind === 'intro' ? introCameraAt : standardCameraAt;
  return Object.freeze({
    ...meta,
    kind,
    accent,
    accentInk: mix(accent, SKELETON.ink, 0.42),
    accentSoft: withAlpha(accent, 0.38),
    accentHair: withAlpha(accent, 0.22),
    accentWash: withAlpha(accent, 0.045),
    slotLabel: pad(slot, 2) + ' / 21',
    timeStart: start,
    timeEnd: end,
    duration: end - start,
    bars: panelBars(slot),
    beats: panelBars(slot) * 4,
    edgeLeft: slot <= 0 ? 'start' : 'seam',
    edgeRight: slot >= 21 ? 'end' : 'seam',
    bar2SpeedFactor: meta.bar2SpeedFactor ?? 1,
    quantizeFps: meta.quantizeFps ?? null,
    cameraAt,
    groundYAt: STANDARD_GROUND_Y_AT,
    skeletonVersion: SKELETON_VERSION,
  });
}

// ---------------------------------------------------------------------------
// Background layers
// ---------------------------------------------------------------------------

function drawPaper(g, cfg) {
  g.save();
  g.fillStyle = SKELETON.paper;
  g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  const grad = g.createLinearGradient(0, 0, 0, PANEL_HEIGHT);
  grad.addColorStop(0, SKELETON.paperTop);
  grad.addColorStop(0.55, SKELETON.paper);
  grad.addColorStop(1, SKELETON.paperBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  // Faint accent wash so neighbouring plates are distinguishable at a glance.
  g.fillStyle = cfg.accentWash;
  g.fillRect(0, 0, PANEL_WIDTH, 300);
  g.restore();
}

function drawGrid(g) {
  g.save();
  g.strokeStyle = SKELETON.gridFine;
  g.globalAlpha = 0.16;
  g.lineWidth = 0.8;
  g.beginPath();
  for (let x = 25; x < PANEL_WIDTH; x += 25) {
    if (x % 100 === 0) continue;
    g.moveTo(x, 0);
    g.lineTo(x, PANEL_HEIGHT);
  }
  for (let y = 25; y < PANEL_HEIGHT; y += 25) {
    if (y % 100 === 0) continue;
    g.moveTo(0, y);
    g.lineTo(PANEL_WIDTH, y);
  }
  g.stroke();
  g.strokeStyle = SKELETON.gridMajor;
  g.globalAlpha = 0.26;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 100; x < PANEL_WIDTH; x += 100) {
    g.moveTo(x, 0);
    g.lineTo(x, PANEL_HEIGHT);
  }
  for (let y = 100; y < PANEL_HEIGHT; y += 100) {
    g.moveTo(0, y);
    g.lineTo(PANEL_WIDTH, y);
  }
  g.stroke();
  g.restore();
}

/**
 * Beat columns.
 * Scenes (8 s = 16 beats) get a true spatial beat grid: at the frozen standard
 * speed each beat is 1510/8 * 0.5 = 94.375 units (≈ PANEL_WIDTH/16 = 93.75),
 * so a rider passes one column per beat. Intro (5 s) and Outro (12 s) do NOT have
 * a 1:1 plate/time relation (Intro travels 1205 units in 5 s, Outro 2265 units in
 * 12 s), so they get a plain time axis instead - clearly labelled TIME AXIS.
 */
function drawBeatColumns(g, cfg) {
  if (cfg.kind === 'scene') drawSceneBeatColumns(g, cfg);
  else drawTimeColumns(g, cfg);
}

function drawTimeColumns(g, cfg) {
  const beats = Math.round(cfg.duration / BEAT_SECONDS);
  const step = PANEL_WIDTH / beats;
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.15;
  g.lineWidth = 1.1;
  g.setLineDash([2.5, 7.5]);
  g.beginPath();
  for (let i = 1; i < beats; i++) {
    const x = i * step;
    g.moveTo(x, 96);
    g.lineTo(x, SKELETON.railTop - 8);
  }
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = 0.32;
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 4; i < beats; i += 4) {
    const x = i * step;
    g.moveTo(x, 40);
    g.lineTo(x, SKELETON.railTop - 8);
  }
  g.stroke();
  g.restore();
}

function drawSceneBeatColumns(g, cfg) {
  const step = SKELETON.beatStep;
  g.save();
  g.fillStyle = cfg.accent;
  g.globalAlpha = 0.03;
  g.fillRect(step * 4, 0, step * 8, PANEL_HEIGHT);
  g.restore();

  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.15;
  g.lineWidth = 1.1;
  g.setLineDash([2.5, 7.5]);
  g.beginPath();
  for (let i = 1; i < SKELETON.beatsPerPanel; i++) {
    const x = i * step;
    g.moveTo(x, 96);
    g.lineTo(x, SKELETON.railTop - 8);
  }
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = 0.32;
  g.lineWidth = 1.6;
  g.beginPath();
  for (const i of [4, 8, 12]) {
    const x = i * step;
    g.moveTo(x, 40);
    g.lineTo(x, SKELETON.railTop - 8);
  }
  g.stroke();
  g.restore();
}

function drawGhostIndex(g, cfg) {
  text(g, cfg.indexLabel, PANEL_WIDTH - 32, SKELETON.ghostBaseline, {
    font: '700 ' + SKELETON.ghostUnits + 'px ' + FONT_DISPLAY,
    fill: cfg.accent,
    align: 'right',
    alpha: 0.055,
    tracking: -8,
  });
}

function seamBand(g, cfg, band) {
  const {x0, x1, edge} = band;
  g.save();
  g.beginPath();
  g.rect(x0, 0, x1 - x0, PANEL_HEIGHT);
  g.clip();
  g.fillStyle = cfg.accentWash;
  g.fillRect(x0, 0, x1 - x0, PANEL_HEIGHT);
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.1;
  g.lineWidth = 1;
  for (let x = x0 - 240; x <= x1 + 240; x += 13) {
    g.beginPath();
    g.moveTo(x, PANEL_HEIGHT);
    g.lineTo(x + 240, PANEL_HEIGHT - 240);
    g.stroke();
  }
  g.restore();

  // Inner boundary (the 120-unit contract edge).
  vLine(g, edge, 60, GROUND_Y, {color: cfg.accent, lw: 1.6, alpha: 0.5, dash: [12, 8]});
  // Band tag: rotated inside the band at y = 330, i.e. below the title/era blocks
  // and above the contract label, so it can never collide with either.
  const isRight = edge > PANEL_WIDTH / 2;
  rotatedText(g, isRight ? '◂ SEAM ' + SEAM_MARGIN : 'SEAM ' + SEAM_MARGIN + ' ▸', (x0 + x1) / 2, 330, -Math.PI / 2, {
    font: '700 13px ' + FONT_MONO,
    fill: cfg.accentInk,
    align: 'center',
    alpha: 0.75,
    tracking: 1,
  });
  // Ground-level measurement bracket for the 120 units.
  const bx0 = x0 + 6;
  const bx1 = x1 - 6;
  const by = GROUND_Y - 22;
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.75;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(bx0, by);
  g.lineTo(bx1, by);
  g.moveTo(bx0, by - 8);
  g.lineTo(bx0, by + 8);
  g.moveTo(bx1, by - 8);
  g.lineTo(bx1, by + 8);
  g.stroke();
  g.restore();
  text(g, String(SEAM_MARGIN), (bx0 + bx1) / 2, by - 12, {
    font: '700 14px ' + FONT_MONO,
    fill: cfg.accentInk,
    align: 'center',
    alpha: 0.85,
  });
  // Rotated contract label inside the band.
  rotatedText(
    g,
    'SEAM_MARGIN ' + SEAM_MARGIN + ' · GROUND_Y ' + GROUND_Y + ' · SLOPE 0',
    (x0 + x1) / 2,
    620,
    -Math.PI / 2,
    {
      font: '700 12px ' + FONT_MONO,
      fill: cfg.accentInk,
      align: 'center',
      alpha: 0.55,
      tracking: 0.5,
    },
  );
}

function edgeRule(g, cfg, side) {
  const isStart = side === 'left';
  const xInner = isStart ? 3 : PANEL_WIDTH - 3;
  const xOuter = isStart ? 9 : PANEL_WIDTH - 9;
  vLine(g, xInner, 0, PANEL_HEIGHT, {color: cfg.accent, lw: 2.4, alpha: 0.55});
  vLine(g, xOuter, 0, PANEL_HEIGHT, {color: cfg.accent, lw: 1, alpha: 0.3});
  const label = isStart
    ? '长卷起点 SCROLL START · t 0.000 s'
    : '长卷终点 END OF SCROLL · t ' + fixed(OUTRO_RIDER_EXITS_AT, 3) + ' s';
  rotatedText(g, label, isStart ? 34 : PANEL_WIDTH - 34, 620, -Math.PI / 2, {
    font: '700 13px ' + FONT_CJK,
    fill: cfg.accentInk,
    align: 'center',
    alpha: 0.62,
  });
  if (!isStart) {
    // Rider leaves the scroll here: a ground chevron marks the exit.
    const y = GROUND_Y - 40;
    g.save();
    g.strokeStyle = cfg.accentInk;
    g.globalAlpha = 0.7;
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(PANEL_WIDTH - 72, y - 12);
    g.lineTo(PANEL_WIDTH - 54, y);
    g.lineTo(PANEL_WIDTH - 72, y + 12);
    g.stroke();
    g.restore();
    text(g, 'RIDER EXITS', PANEL_WIDTH - 44, y + 4, {
      font: '700 12px ' + FONT_MONO,
      fill: cfg.accentInk,
      align: 'right',
      alpha: 0.6,
      tracking: 0.6,
    });
  }
}

function drawSeamBands(g, cfg) {
  if (cfg.edgeLeft === 'seam') seamBand(g, cfg, {x0: 0, x1: SEAM_MARGIN, edge: SEAM_MARGIN});
  else edgeRule(g, cfg, 'left');
  if (cfg.edgeRight === 'seam') {
    seamBand(g, cfg, {x0: PANEL_WIDTH - SEAM_MARGIN, x1: PANEL_WIDTH, edge: PANEL_WIDTH - SEAM_MARGIN});
  } else {
    edgeRule(g, cfg, 'right');
  }
}

function groundAt(groundYAt, x) {
  const y = groundYAt ? groundYAt(x) : GROUND_Y;
  return Number.isFinite(y) ? y : GROUND_Y;
}

function drawEarth(g, groundYAt) {
  const step = 12;
  g.save();
  g.fillStyle = SKELETON.earth;
  g.beginPath();
  g.moveTo(0, groundAt(groundYAt, 0) + 1);
  for (let x = step; x <= PANEL_WIDTH; x += step) g.lineTo(x, groundAt(groundYAt, x) + 1);
  g.lineTo(PANEL_WIDTH, SKELETON.earthBottom);
  g.lineTo(0, SKELETON.earthBottom);
  g.closePath();
  g.fill();
  g.strokeStyle = SKELETON.hatch;
  g.globalAlpha = 0.45;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let x = -24; x <= PANEL_WIDTH + 24; x += 16) {
    g.moveTo(x, SKELETON.earthBottom);
    g.lineTo(x + 22, groundAt(groundYAt, x + 22) + 1);
  }
  g.stroke();
  g.restore();
  hLine(g, 0, PANEL_WIDTH, SKELETON.earthBottom, {
    color: SKELETON.hatch,
    lw: 1,
    alpha: 0.6,
    dash: [8, 8],
  });
}

function drawGroundLine(g, cfg, groundYAt) {
  const step = 10;
  g.save();
  g.strokeStyle = SKELETON.ink;
  g.lineWidth = 5.2;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(0, groundAt(groundYAt, 0));
  for (let x = step; x <= PANEL_WIDTH; x += step) g.lineTo(x, groundAt(groundYAt, x));
  g.lineTo(PANEL_WIDTH, groundAt(groundYAt, PANEL_WIDTH));
  g.stroke();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.55;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, groundAt(groundYAt, 0) + 6.5);
  for (let x = step; x <= PANEL_WIDTH; x += step) g.lineTo(x, groundAt(groundYAt, x) + 6.5);
  g.lineTo(PANEL_WIDTH, groundAt(groundYAt, PANEL_WIDTH) + 6.5);
  g.stroke();
  g.restore();
}

function drawGroundRuler(g, cfg, groundYAt) {
  g.save();
  g.strokeStyle = SKELETON.ink;
  for (let x = 0; x <= PANEL_WIDTH; x += 20) {
    const major = x % 100 === 0;
    const mid = x % 50 === 0;
    const len = major ? 30 : mid ? 20 : 11;
    const top = groundAt(groundYAt, x) + 1;
    g.globalAlpha = major ? 0.75 : mid ? 0.45 : 0.28;
    g.lineWidth = major ? 2 : 1.3;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x, top + len);
    g.stroke();
  }
  g.restore();
  for (let x = 0; x <= PANEL_WIDTH; x += 100) {
    const label = String(x);
    const w = label.length * 8.4 + 10;
    plate(g, {
      x: x - w / 2,
      y: SKELETON.rulerLabelBase - 15,
      w,
      h: 20,
      fill: SKELETON.pill,
      radius: 2,
      alpha: 0.9,
    });
    text(g, label, x, SKELETON.rulerLabelBase, {
      font: '600 14px ' + FONT_MONO,
      fill: SKELETON.inkSoft,
      align: 'center',
      alpha: 0.85,
    });
  }
  // Standard-ground datum tag (frozen constant, not a decoration).
  plate(g, {x: 8, y: GROUND_Y - 46, w: 236, h: 26, fill: SKELETON.pill, stroke: cfg.accentHair, lw: 1, radius: 3, alpha: 0.92});
  text(g, 'GROUND_Y ' + GROUND_Y + ' · STANDARD', 20, GROUND_Y - 27, {
    font: '700 13px ' + FONT_MONO,
    fill: cfg.accentInk,
    alpha: 0.9,
    tracking: 0.4,
  });
}

function barName(i) {
  const mark = i === 1 || i === 2 ? ' · 梗' : '';
  return 'BAR ' + (i + 1) + mark;
}

function drawBeatRail(g, cfg) {
  if (cfg.kind === 'scene') drawSceneBeatRail(g, cfg);
  else drawTimeRail(g, cfg);
}

function drawTimeRail(g, cfg) {
  const beats = Math.round(cfg.duration / BEAT_SECONDS);
  const step = PANEL_WIDTH / beats;
  hLine(g, 0, PANEL_WIDTH, SKELETON.railTop, {color: SKELETON.ink, lw: 1, alpha: 0.22});
  g.save();
  g.strokeStyle = SKELETON.ink;
  for (let i = 0; i <= beats; i++) {
    const x = i * step;
    const isBar = i % 4 === 0;
    g.globalAlpha = isBar ? 0.5 : 0.26;
    g.lineWidth = isBar ? 1.8 : 1.1;
    g.beginPath();
    g.moveTo(x, SKELETON.railTop - (isBar ? 14 : 8));
    g.lineTo(x, SKELETON.railTop + 4);
    g.stroke();
  }
  g.restore();
  // Second labels: Intro every beat (0.0 .. 5.0), Outro every second beat.
  const labelEvery = cfg.kind === 'intro' ? 1 : 2;
  for (let i = 0; i <= beats; i += labelEvery) {
    const seconds = i * BEAT_SECONDS;
    const rawX = i * step;
    const x = Math.max(16, Math.min(PANEL_WIDTH - 16, rawX));
    const isBar = i % 4 === 0;
    text(g, seconds.toFixed(1), x, SKELETON.railBeatBase, {
      font: (isBar ? '700 ' : '600 ') + (isBar ? 15 : 14) + 'px ' + FONT_MONO,
      fill: isBar ? cfg.accentInk : SKELETON.inkSoft,
      align: rawX < 16 ? 'left' : rawX > PANEL_WIDTH - 16 ? 'right' : 'center',
      alpha: isBar ? 0.9 : 0.6,
    });
  }
  // Bar names on their real span (Intro has a 1 s pickup, then 2 bars).
  if (cfg.kind === 'intro') {
    const spans = [
      {a: 0, b: 1, label: 'PICKUP 弱起', strong: false},
      {a: 1, b: 3, label: 'BAR 1', strong: true},
      {a: 3, b: 5, label: 'BAR 2', strong: true},
    ];
    for (const s of spans) {
      const x = (((s.a + s.b) / 2) / cfg.duration) * PANEL_WIDTH;
      text(g, s.label, x, SKELETON.railBarBase, {
        font: '700 15px ' + FONT_DISPLAY,
        fill: s.strong ? cfg.accentInk : SKELETON.inkSoft,
        align: 'center',
        alpha: s.strong ? 0.9 : 0.6,
        tracking: 1,
      });
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 2 + 1) / 6) * PANEL_WIDTH;
      text(g, 'BAR ' + (i + 1), x, SKELETON.railBarBase, {
        font: '700 15px ' + FONT_DISPLAY,
        fill: cfg.accentInk,
        align: 'center',
        alpha: 0.7,
        tracking: 1,
      });
    }
  }
  text(g, 'TIME AXIS 0–' + fixed(cfg.duration, 1) + ' s · 1 拍 = 0.5 s · 120 BPM', 6, SKELETON.railFootBase, {
    font: '600 12px ' + FONT_MONO,
    fill: SKELETON.dim,
    alpha: 0.55,
    tracking: 0.3,
  });
  text(g, 'F4 占位骨架 · 待时代美术替换', PANEL_WIDTH - 6, SKELETON.railFootBase, {
    font: '700 12px ' + FONT_CJK,
    fill: cfg.accentInk,
    align: 'right',
    alpha: 0.55,
  });
}

function drawSceneBeatRail(g, cfg) {
  const step = SKELETON.beatStep;
  hLine(g, 0, PANEL_WIDTH, SKELETON.railTop, {color: SKELETON.ink, lw: 1, alpha: 0.22});
  g.save();
  g.strokeStyle = SKELETON.ink;
  g.beginPath();
  for (let i = 0; i <= SKELETON.beatsPerPanel; i++) {
    const x = i * step;
    const isBar = i % 4 === 0;
    g.globalAlpha = isBar ? 0.5 : 0.26;
    g.lineWidth = isBar ? 1.8 : 1.1;
    g.beginPath();
    g.moveTo(x, SKELETON.railTop - (isBar ? 14 : 8));
    g.lineTo(x, SKELETON.railTop + 4);
    g.stroke();
  }
  g.restore();

  // Beat numbers, one per beat column (bar.beat), bar downbeats starred.
  for (let i = 0; i < SKELETON.beatsPerPanel; i++) {
    const x = (i + 0.5) * step;
    const bar = Math.floor(i / 4) + 1;
    const beat = (i % 4) + 1;
    const isDown = beat === 1;
    text(g, bar + '.' + beat + (isDown ? '★' : ''), x, SKELETON.railBeatBase, {
      font: (isDown ? '700 ' : '600 ') + (isDown ? 15 : 14) + 'px ' + FONT_MONO,
      fill: isDown ? cfg.accentInk : SKELETON.inkSoft,
      align: 'center',
      alpha: isDown ? 0.9 : 0.6,
    });
  }
  // Bar names centred in each quarter; bars 2–3 are the mid-panel highlight zone.
  for (let b = 0; b < SKELETON.barsPerPanel; b++) {
    const x = (b + 0.5) * (PANEL_WIDTH / SKELETON.barsPerPanel);
    const isHighlight = b === 1 || b === 2;
    text(g, barName(b), x, SKELETON.railBarBase, {
      font: '700 16px ' + FONT_DISPLAY,
      fill: isHighlight ? cfg.accentInk : SKELETON.inkSoft,
      align: 'center',
      alpha: isHighlight ? 0.92 : 0.62,
      tracking: 1.2,
    });
  }
  // Foot line: frozen constants on the left, placeholder watermark on the right.
  text(
    g,
    'PITCH ' + PITCH + ' · GUTTER ' + GUTTER + ' · SEAM_MARGIN ' + SEAM_MARGIN + ' · ' + (BAR_SECONDS / BEAT_SECONDS) + ' beats/bar',
    6,
    SKELETON.railFootBase,
    {font: '600 12px ' + FONT_MONO, fill: SKELETON.dim, alpha: 0.55, tracking: 0.3},
  );
  text(g, 'F4 占位骨架 · 待时代美术替换', PANEL_WIDTH - 6, SKELETON.railFootBase, {
    font: '700 12px ' + FONT_CJK,
    fill: cfg.accentInk,
    align: 'right',
    alpha: 0.55,
  });
}

/**
 * The ONLY label on a placeholder plate: one short Chinese name, centred and
 * completely frameless, plus a 13-unit honesty line so nobody mistakes the plate
 * for finished art. No English subtitle, no era stack, no slot code, no card.
 * Stage 3 must NOT copy this as a title design (CONTRACT-F4 §7.1).
 */
function drawPlaceholderMark(g, cfg) {
  const cx = PANEL_WIDTH / 2;
  // A soft paper-coloured halo keeps the name readable over the 25/100 grid
  // without drawing a box: two blurred-ish washes, no stroke, no edge.
  g.save();
  g.globalAlpha = 0.5;
  g.fillStyle = SKELETON.paperTop;
  g.beginPath();
  g.ellipse(cx, SKELETON.markY - 12, 276, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.32;
  g.beginPath();
  g.ellipse(cx, SKELETON.markHintY - 4, 120, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  text(g, cfg.titleZh, cx, SKELETON.markY, {
    font: '700 ' + SKELETON.markZhUnits + 'px ' + FONT_CJK,
    fill: SKELETON.ink,
    align: 'center',
    alpha: 0.72,
    tracking: 4,
  });
  text(g, '占位 · 待时代美术', cx, SKELETON.markHintY, {
    font: '600 ' + SKELETON.markHintUnits + 'px ' + FONT_CJK,
    fill: SKELETON.inkSoft,
    align: 'center',
    alpha: 0.55,
    tracking: 2,
  });
  // A hairline rule the width of the name, so the mark reads as a caption line
  // rather than a floating sticker. Still no frame: one stroke, no box.
  hLine(g, cx - 92, cx + 92, SKELETON.markHintY + 12, {color: cfg.accent, lw: 1, alpha: 0.28});
}

// ---------------------------------------------------------------------------
// Foreground layer
// ---------------------------------------------------------------------------

function drawRegistration(g, cfg) {
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.16;
  g.lineWidth = 1.4;
  g.strokeRect(16, 16, PANEL_WIDTH - 32, PANEL_HEIGHT - 32);
  g.restore();
  const marks = [
    [16, 16],
    [PANEL_WIDTH - 16, 16],
    [16, PANEL_HEIGHT - 16],
    [PANEL_WIDTH - 16, PANEL_HEIGHT - 16],
  ];
  g.save();
  g.strokeStyle = cfg.accentInk;
  g.globalAlpha = 0.3;
  g.lineWidth = 1.3;
  for (const [x, y] of marks) {
    g.beginPath();
    g.moveTo(x - 9, y);
    g.lineTo(x + 9, y);
    g.moveTo(x, y - 9);
    g.lineTo(x, y + 9);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// Rider layer: the F2 neutral rig, nothing else
// ---------------------------------------------------------------------------

/**
 * Draw the frozen F2 neutral pelican rig in panel coordinates.
 * The pose is solved and transformed once by the stage (solvePose + f3PanelPose);
 * a placeholder must never solve it again (CONTRACT-F3 §9.1).
 */
export function drawSkeletonRider(g, pose) {
  if (!pose || !pose.bike) throw new TypeError('drawSkeletonRider: a panel PelicanPose is required');
  g.save();
  g.globalAlpha = 0.1;
  g.fillStyle = '#3A332A';
  for (const wheel of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    if (!wheel) continue;
    g.beginPath();
    g.ellipse(wheel.x, wheel.y + wheel.r - 0.5, Math.max(6, wheel.r * 0.42), Math.max(1.5, wheel.r * 0.075), 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  return drawNeutralRider(g, pose);
}

// ---------------------------------------------------------------------------
// Full plate
// ---------------------------------------------------------------------------

/** Background: everything behind the rider. Static, config-only. */
export function drawSkeletonPlate(g, cfg, groundYAt = cfg.groundYAt) {
  drawPaper(g, cfg);
  drawGrid(g);
  drawBeatColumns(g, cfg);
  drawGhostIndex(g, cfg);
  drawSeamBands(g, cfg);
  drawEarth(g, groundYAt);
  drawGroundLine(g, cfg, groundYAt);
  drawGroundRuler(g, cfg, groundYAt);
  drawBeatRail(g, cfg);
  drawPlaceholderMark(g, cfg);
}

/** Build one placeholder scene module (frozen, no cross-scene coupling). */
export function makeSkeletonScene(meta) {
  const cfg = makeSkeletonConfig(meta);
  const scene = {
    // ---- frozen scene-module interface (CONTRACT-F4 §2) ----
    id: cfg.id,
    slot: cfg.slot,
    titleZh: cfg.titleZh,
    titleEn: cfg.titleEn,
    eraText: cfg.eraText,
    freezeLocalT: cfg.freezeLocalT,
    overrides: Object.freeze({
      bar2SpeedFactor: cfg.bar2SpeedFactor,
      quantizeFps: cfg.quantizeFps,
      groundYAt: cfg.groundYAt,
      cameraAt: cfg.cameraAt,
    }),
    drawBackground(g, ctx) {
      // Runtime terrain comes from the stage (probe hill / future sections);
      // the frozen config is only the fallback so the standard plate is unchanged.
      drawSkeletonPlate(g, cfg, ctx?.groundYAt ?? cfg.groundYAt);
      return cfg.id;
    },
    drawRider(g, pose) {
      return drawSkeletonRider(g, pose);
    },
    drawForeground(g) {
      drawRegistration(g, cfg);
      return cfg.id;
    },
    // ---- optional extras (documented; era sessions may keep or drop) ----
    indexLabel: cfg.indexLabel,
    eraZh: cfg.eraZh,
    eraEn: cfg.eraEn,
    accent: cfg.accent,
    panelKind: cfg.kind,
    status: 'placeholder',
    skeletonVersion: SKELETON_VERSION,
    meta: cfg,
  };
  return Object.freeze(scene);
}

export default makeSkeletonScene;
