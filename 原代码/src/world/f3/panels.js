// F3 three test panels (world slots 1..3, 8.0 s each).
//
// Deliberately NOT era art: light grid plate + ground ruler (SEAM_MARGIN marked)
// + standard ground line + a large panel number. The only deliberate difference
// between panels is the rider drawing style:
//   Panel 1  drawNeutralRider        (F2 standard solid)
//   Panel 2  drawInkRider            (bold ink, panel is 0.20x in bar 2)
//   Panel 3  drawWireRider           (glowing green wireframe)
// All three receive the SAME PelicanPose v2 for the same t (the stage solves it
// once), so the seam halves line up exactly.
import {SEAM_MARGIN, GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH, panelLeft} from '../../kit/constants.js';
import {withAlpha} from '../../rig/draw/primitives.js';
import {
  drawBottomStrip,
  drawEarth,
  drawFrameMarks,
  drawChevron,
  drawGrid,
  drawGroundLine,
  drawLabelBlock,
  drawNumeral,
  drawPaper,
  drawRuler,
  drawSeamBands,
  drawSpeedProfile,
  drawTopRight,
  text,
  FONT,
} from './chrome.js';
import {F3_HILL, makeHillGround, flatGround} from './grounds.js';
import {drawSolidRider} from './styles/solid.js';
import {drawInkRider} from './styles/ink.js';
import {drawWireRider} from './styles/wire.js';
import {F3_TRACK} from './track.js';

const STANDARD_CAMERA = Object.freeze({zoom: 1, offsetX: 0, offsetY: 0});
const standardCameraAt = () => STANDARD_CAMERA;

/** Panel 2 bar-2 span in panel-local x (real numbers from the track, not guesses). */
function bar2Span() {
  const tStart = 5.0 + 8.0 * 1 + 2.0; // panel 2 localT 2.0 (bar 2 downbeat)
  const tEnd = 5.0 + 8.0 * 1 + 6.0; // panel 2 localT 6.0 (bar 4 downbeat)
  return {
    x0: F3_TRACK.worldXAt(tStart) - panelLeft(2),
    x1: F3_TRACK.worldXAt(tEnd) - panelLeft(2),
  };
}

const BAR2 = bar2Span();

function makeConfig({n, accent, paper, paperTop, paperBottom, earth, grid, hatch, styleNo, styleEn, styleZh}) {
  return Object.freeze({
    n,
    count: 3,
    styleNo,
    styleEn,
    styleZh,
    accent,
    accentSoft: withAlpha(accent, 0.16),
    ink: '#241F19',
    inkSoft: '#5B5346',
    paper,
    paperTop,
    paperBottom,
    earth,
    grid,
    hatch,
    numeral: withAlpha(accent, 0.055),
    plateFill: 'rgba(255,252,244,0.90)',
    labelPill: 'rgba(255,252,244,0.88)',
    seamFill: withAlpha(accent, 0.07),
    seamHatch: withAlpha(accent, 0.2),
  });
}

/** Subtle edge shading inside the plate; symmetric so seams stay balanced. */
function edgeShade(g) {
  g.save();
  const make = (x0, x1) => {
    const grad = g.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, 'rgba(58,46,32,0.10)');
    grad.addColorStop(1, 'rgba(58,46,32,0)');
    return grad;
  };
  g.fillStyle = make(0, 26);
  g.fillRect(0, 0, 26, PANEL_HEIGHT);
  const right = g.createLinearGradient(PANEL_WIDTH, 0, PANEL_WIDTH - 26, 0);
  right.addColorStop(0, 'rgba(58,46,32,0.10)');
  right.addColorStop(1, 'rgba(58,46,32,0)');
  g.fillStyle = right;
  g.fillRect(PANEL_WIDTH - 26, 0, 26, PANEL_HEIGHT);
  const top = g.createLinearGradient(0, 0, 0, 22);
  top.addColorStop(0, 'rgba(58,46,32,0.07)');
  top.addColorStop(1, 'rgba(58,46,32,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, PANEL_WIDTH, 22);
  g.restore();
}

// ---------------------------------------------------------------------------
// Panel 1 - neutral solid
// ---------------------------------------------------------------------------

const cfg1 = makeConfig({
  n: 1,
  accent: '#2F5560',
  paper: '#F8F4EA',
  paperTop: '#FDFAF2',
  paperBottom: '#EFE7D6',
  earth: '#E6DECB',
  grid: '#8D8574',
  hatch: '#B4A78E',
  styleNo: '01',
  styleEn: 'NEUTRAL SOLID',
  styleZh: '标准中性实心画法 · drawNeutralRider',
});

const ground1 = flatGround;

export const F3_PANEL_1 = {
  id: 'F3-P1',
  slot: 1,
  titleZh: '画框一 · 中性实心',
  titleEn: 'Panel 1 · Neutral Solid',
  eraText: 'F3 CROSS-FRAME TEST SLICE',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 1.0,
    quantizeFps: null,
    groundYAt: ground1,
    cameraAt: standardCameraAt,
  },
  drawBackground(g, ctx) {
    const cfg = cfg1;
    drawPaper(g, cfg);
    drawGrid(g, cfg);
    drawNumeral(g, cfg);
    drawEarth(g, cfg, ground1);
    drawGroundLine(g, cfg, ground1);
    drawRuler(g, cfg, ground1);
    drawSeamBands(g, cfg, ground1);
    // Entry tag: this panel is entered from seam 1 at t = 0 (upper band, clear of the rider).
    text(g, 'ENTRY · FROM SEAM 1 @ t 0.00 s', 48, 318, {
      font: '700 18px ' + FONT.mono,
      fill: cfg.accent,
      alpha: 0.92,
    });
    for (const x of [56, 82, 108]) drawChevron(g, cfg, x, 344, 18, 0.9 - (x - 56) * 0.006);
    drawSpeedProfile(g, cfg, {factor: 1.0});
    drawLabelBlock(g, cfg, {slot: 1, speedLine: 'BAR 2 ×1.00 · STANDARD'});
    drawTopRight(g, cfg, {slot: 1});
    drawBottomStrip(g, cfg, {
      left: 'RULER · TICK 20 / MAJOR 100 · SEAM_MARGIN ' + SEAM_MARGIN + ' · GROUND_Y ' + GROUND_Y,
      right: 'STYLE 01 · drawNeutralRider()',
    });
    drawFrameMarks(g, cfg);
    void ctx;
  },
  drawRider(g, pose) {
    drawSolidRider(g, pose, {});
  },
  drawForeground(g) {
    edgeShade(g);
  },
};

// ---------------------------------------------------------------------------
// Panel 2 - bold ink (bar 2 = 0.20x)
// ---------------------------------------------------------------------------

const cfg2 = makeConfig({
  n: 2,
  accent: '#8C3B22',
  paper: '#F7F0E3',
  paperTop: '#FCF7EC',
  paperBottom: '#EDE2CD',
  earth: '#E7DCC5',
  grid: '#8C8270',
  hatch: '#B5A68C',
  styleNo: '02',
  styleEn: 'BOLD INK',
  styleZh: '粗墨线轮廓重绘 · 飞白笔触',
});

const ground2 = makeHillGround(F3_HILL.start, F3_HILL.end, F3_HILL.height);

export const F3_PANEL_2 = {
  id: 'F3-P2',
  slot: 2,
  titleZh: '画框二 · 粗墨线',
  titleEn: 'Panel 2 · Bold Ink',
  eraText: 'F3 CROSS-FRAME TEST SLICE',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 0.2,
    quantizeFps: null,
    groundYAt: ground2,
    cameraAt: standardCameraAt,
  },
  drawBackground(g) {
    const cfg = cfg2;
    drawPaper(g, cfg);
    drawGrid(g, cfg);
    drawNumeral(g, cfg);
    drawEarth(g, cfg, ground2);
    drawGroundLine(g, cfg, ground2);
    drawRuler(g, cfg, ground2);
    // Hill dimension: the only panel with a mid-panel rise (seam zones stay flat).
    const crestX = (F3_HILL.start + F3_HILL.end) / 2;
    const top = ground2(crestX);
    g.save();
    g.strokeStyle = cfg.accent;
    g.globalAlpha = 0.6;
    g.lineWidth = 1.4;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(crestX, top - 10);
    g.lineTo(crestX, GROUND_Y + 22);
    g.stroke();
    g.restore();
    text(g, 'Δh ' + F3_HILL.height + ' · HILL ' + F3_HILL.start + '–' + F3_HILL.end + ' · SEAM-SAFE', 48, 318, {
      font: '700 18px ' + FONT.mono,
      fill: cfg.accent,
      alpha: 0.92,
    });
    text(g, 'GROUND_Y 840 + SLOPE 0 IN BOTH SEAM ZONES', 48, 342, {
      font: '600 15px ' + FONT.mono,
      fill: cfg.inkSoft,
      alpha: 0.85,
    });
    // Crest tick on the dimension line (no text there: the rider crosses it).
    g.save();
    g.strokeStyle = cfg.accent;
    g.globalAlpha = 0.7;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(crestX - 14, top);
    g.lineTo(crestX + 14, top);
    g.stroke();
    g.restore();
    // Bar-2 slow zone bracket (numbers computed from the track).
    const yb = 396;
    g.save();
    g.strokeStyle = cfg.accent;
    g.globalAlpha = 0.85;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(BAR2.x0, yb);
    g.lineTo(BAR2.x1, yb);
    g.moveTo(BAR2.x0, yb - 8);
    g.lineTo(BAR2.x0, yb + 8);
    g.moveTo(BAR2.x1, yb - 8);
    g.lineTo(BAR2.x1, yb + 8);
    g.stroke();
    g.restore();
    text(g, 'BAR 2 · ×0.20 · x ' + BAR2.x0.toFixed(0) + ' → ' + BAR2.x1.toFixed(0), (BAR2.x0 + BAR2.x1) / 2, yb - 14, {
      font: '700 16px ' + FONT.mono,
      fill: cfg.accent,
      align: 'center',
      alpha: 0.95,
    });
    drawSeamBands(g, cfg, ground2);
    drawSpeedProfile(g, cfg, {factor: 0.2});
    drawLabelBlock(g, cfg, {slot: 2, speedLine: 'BAR 2 ×0.20 · SMOOTH RECOVERY'});
    drawTopRight(g, cfg, {slot: 2});
    drawBottomStrip(g, cfg, {
      left: 'RULER · TICK 20 / MAJOR 100 · SEAM_MARGIN ' + SEAM_MARGIN + ' · GROUND_Y ' + GROUND_Y,
      right: 'STYLE 02 · drawInkRider()',
    });
    drawFrameMarks(g, cfg);
  },
  drawRider(g, pose) {
    drawInkRider(g, pose, {paper: cfg2.paper});
  },
  drawForeground(g) {
    edgeShade(g);
  },
};

// ---------------------------------------------------------------------------
// Panel 3 - green wire
// ---------------------------------------------------------------------------

const cfg3 = makeConfig({
  n: 3,
  accent: '#0E7A46',
  paper: '#EFF5EF',
  paperTop: '#F7FBF6',
  paperBottom: '#E2EDE3',
  earth: '#DCE7DC',
  grid: '#7F8C82',
  hatch: '#A8B8A8',
  styleNo: '03',
  styleEn: 'GREEN WIRE',
  styleZh: '荧光绿矢量线框重绘',
});

const ground3 = flatGround;

export const F3_PANEL_3 = {
  id: 'F3-P3',
  slot: 3,
  titleZh: '画框三 · 绿线框',
  titleEn: 'Panel 3 · Green Wire',
  eraText: 'F3 CROSS-FRAME TEST SLICE',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 1.0,
    quantizeFps: null,
    groundYAt: ground3,
    cameraAt: standardCameraAt,
  },
  drawBackground(g) {
    const cfg = cfg3;
    drawPaper(g, cfg);
    drawGrid(g, cfg);
    drawNumeral(g, cfg);
    drawEarth(g, cfg, ground3);
    drawGroundLine(g, cfg, ground3);
    drawRuler(g, cfg, ground3);
    drawSeamBands(g, cfg, ground3);
    text(g, 'EXIT · TO SEAM 4 @ t 24.00 s', PANEL_WIDTH - 48, 318, {
      font: '700 18px ' + FONT.mono,
      fill: cfg.accent,
      align: 'right',
      alpha: 0.92,
    });
    for (const x of [PANEL_WIDTH - 114, PANEL_WIDTH - 88, PANEL_WIDTH - 62]) drawChevron(g, cfg, x, 344, 18, 0.72 + (x - (PANEL_WIDTH - 114)) * 0.006);
    drawSpeedProfile(g, cfg, {factor: 1.0});
    drawLabelBlock(g, cfg, {slot: 3, speedLine: 'BAR 2 ×1.00 · STANDARD'});
    drawTopRight(g, cfg, {slot: 3});
    drawBottomStrip(g, cfg, {
      left: 'RULER · TICK 20 / MAJOR 100 · SEAM_MARGIN ' + SEAM_MARGIN + ' · GROUND_Y ' + GROUND_Y,
      right: 'STYLE 03 · drawWireRider()',
    });
    drawFrameMarks(g, cfg);
  },
  drawRider(g, pose) {
    drawWireRider(g, pose, {});
  },
  drawForeground(g) {
    edgeShade(g);
  },
};

/** Slot-indexed panel table handed to the stage (slots 1..3, no slot 0). */
export const F3_PANELS = Object.freeze([null, F3_PANEL_1, F3_PANEL_2, F3_PANEL_3]);

/** Style metadata for docs / QA tables. */
export const F3_STYLES = Object.freeze([
  {panel: 1, fn: 'drawNeutralRider', zh: '标准中性实心画法', en: 'NEUTRAL SOLID', bar2: 1.0},
  {panel: 2, fn: 'drawInkRider', zh: '粗墨线轮廓重绘（飞白）', en: 'BOLD INK', bar2: 0.2},
  {panel: 3, fn: 'drawWireRider', zh: '荧光绿矢量线框', en: 'GREEN WIRE', bar2: 1.0},
]);

export const F3_BAR2_SPAN = Object.freeze(BAR2);

export default F3_PANELS;
