// Shared "test panel" chrome for the F3 three-panel slice.
//
// Deliberately NOT era art (dispatch: no complex period artwork). Each panel is a
// clean light grid plate with a ground ruler (SEAM_MARGIN = 120 marked), the
// standard ground line and a large panel number. Everything here is a pure
// function of the panel config + ground function: no time, no randomness.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH, SCENE_DURATION, SEAM_MARGIN} from '../../kit/constants.js';
import {panelSpeedProfile} from '../riderTrack.js';
import {groundPoints} from './grounds.js';

const FONT_MONO = 'Consolas, "Cascadia Mono", monospace';
const FONT_CJK = '"Microsoft YaHei", "Noto Sans SC", sans-serif';
const FONT_DISPLAY = '"Arial Black", "Arial Bold", Arial, sans-serif';

export const FONT = Object.freeze({mono: FONT_MONO, cjk: FONT_CJK, display: FONT_DISPLAY});

export function text(g, str, x, y, opts = {}) {
  const {
    font = '18px ' + FONT_MONO,
    fill = '#000',
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    stroke = null,
    lw = 2,
    glow = 0,
    tracking = 0,
  } = opts;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (tracking) g.letterSpacing = tracking + 'px';
  if (glow > 0) {
    g.shadowColor = stroke ?? fill;
    g.shadowBlur = glow;
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.strokeText(str, x, y);
  }
  g.fillStyle = fill;
  g.fillText(str, x, y);
  g.restore();
}

export function width(g, str, font) {
  g.save();
  g.font = font;
  const w = g.measureText(str).width;
  g.restore();
  return w;
}

export function plate(g, {x, y, w, h, fill, stroke = null, lw = 2, radius = 3, alpha = 1}) {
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

export function hLine(g, x1, x2, y, color, lw = 1, alpha = 1, dash = null) {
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

export function vLine(g, x, y1, y2, color, lw = 1, alpha = 1, dash = null) {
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

function cornerCross(g, x, y, size, color, alpha = 0.5, lw = 1.5) {
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(x - size, y);
  g.lineTo(x + size, y);
  g.moveTo(x, y - size);
  g.lineTo(x, y + size);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Plate: paper + fine grid + numeral watermark
// ---------------------------------------------------------------------------

export function drawPaper(g, cfg) {
  g.save();
  g.fillStyle = cfg.paper;
  g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  const grad = g.createLinearGradient(0, 0, 0, PANEL_HEIGHT);
  grad.addColorStop(0, cfg.paperTop);
  grad.addColorStop(0.62, cfg.paper);
  grad.addColorStop(1, cfg.paperBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  g.restore();
}

export function drawGrid(g, cfg) {
  g.save();
  g.lineWidth = 0.9;
  g.strokeStyle = cfg.grid;
  for (let x = 0; x <= PANEL_WIDTH; x += 25) {
    const major = x % 100 === 0;
    g.globalAlpha = major ? 0.20 : 0.075;
    g.lineWidth = major ? 1.15 : 0.8;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, PANEL_HEIGHT);
    g.stroke();
  }
  for (let y = 0; y <= PANEL_HEIGHT; y += 25) {
    const major = y % 100 === 0;
    g.globalAlpha = major ? 0.20 : 0.075;
    g.lineWidth = major ? 1.15 : 0.8;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PANEL_WIDTH, y);
    g.stroke();
  }
  g.restore();
}

export function drawNumeral(g, cfg) {
  text(g, String(cfg.n), 1206, 646, {
    font: '700 630px ' + FONT_DISPLAY,
    fill: cfg.numeral,
    align: 'center',
    alpha: 1,
  });
}

// ---------------------------------------------------------------------------
// Ground: earth hatch, standard ground line, ruler with SEAM_MARGIN markers
// ---------------------------------------------------------------------------

export function drawEarth(g, cfg, groundYAt) {
  const pts = groundPoints(groundYAt, {from: -80, to: PANEL_WIDTH + 80, step: 8});
  g.save();
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.lineTo(PANEL_WIDTH + 80, 1010);
  g.lineTo(-80, 1010);
  g.closePath();
  g.fillStyle = cfg.earth;
  g.fill();
  g.clip();
  // Two rows of short diagonal hatching that follow the ground curve.
  for (const [offset, alpha] of [
    [3, 0.30],
    [26, 0.18],
  ]) {
    g.strokeStyle = cfg.hatch;
    g.globalAlpha = alpha;
    g.lineWidth = 1.2;
    for (let x = -80; x <= PANEL_WIDTH + 80; x += 16) {
      const y = groundYAt(x) + offset;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 15, y + 15);
      g.stroke();
    }
  }
  g.restore();
  // Depth rule under the ground (only visual, not a ground function).
  g.save();
  g.strokeStyle = cfg.hatch;
  g.globalAlpha = 0.5;
  g.lineWidth = 1.1;
  g.setLineDash([7, 9]);
  g.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const y = pts[i].y + 52;
    if (i === 0) g.moveTo(pts[i].x, y);
    else g.lineTo(pts[i].x, y);
  }
  g.stroke();
  g.restore();
}

export function drawGroundLine(g, cfg, groundYAt) {
  const pts = groundPoints(groundYAt, {from: -80, to: PANEL_WIDTH + 80, step: 6});
  g.save();
  g.strokeStyle = cfg.ink;
  g.lineWidth = 5.6;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.stroke();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.5;
  g.lineWidth = 1.6;
  g.beginPath();
  pts.forEach((p, i) => {
    const y = p.y + 6.5;
    if (i === 0) g.moveTo(p.x, y);
    else g.lineTo(p.x, y);
  });
  g.stroke();
  g.restore();
}

export function drawRuler(g, cfg, groundYAt) {
  g.save();
  g.strokeStyle = cfg.ink;
  for (let x = 0; x <= PANEL_WIDTH; x += 20) {
    const major = x % 100 === 0;
    const mid = x % 50 === 0;
    const len = major ? 30 : mid ? 19 : 10;
    g.globalAlpha = major ? 0.85 : mid ? 0.6 : 0.4;
    g.lineWidth = major ? 2.2 : 1.5;
    g.beginPath();
    g.moveTo(x, groundYAt(x) + 1);
    g.lineTo(x, groundYAt(x) + 1 + len);
    g.stroke();
  }
  g.restore();
  // Labels with a paper pill so they stay readable over the hatching.
  for (let x = 0; x <= PANEL_WIDTH; x += 100) {
    const y = groundYAt(x) + 66;
    const label = String(x);
    const w = width(g, label, '600 18px ' + FONT_MONO);
    plate(g, {
      x: x - w / 2 - 6,
      y: y - 15,
      w: w + 12,
      h: 21,
      fill: cfg.labelPill,
      radius: 3,
      alpha: 0.92,
    });
    text(g, label, x, y, {
      font: '600 18px ' + FONT_MONO,
      fill: cfg.inkSoft,
      align: 'center',
      alpha: 0.95,
    });
  }
}

/** Vertical (bottom-up) text, used for the seam band labels. */
function rotatedText(g, str, x, y, angle, opts) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  text(g, str, 0, 0, opts);
  g.restore();
}

/** Ground-level measurement bracket for a seam zone (drawn on the ground line). */
function seamMeasure(g, cfg, groundYAt, x0, x1) {
  const y = groundYAt((x0 + x1) / 2) - 15;
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.85;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(x0 + 7, y);
  g.lineTo(x1 - 7, y);
  g.moveTo(x0 + 7, y - 9);
  g.lineTo(x0 + 7, y + 9);
  g.moveTo(x1 - 7, y - 9);
  g.lineTo(x1 - 7, y + 9);
  g.stroke();
  g.restore();
  text(g, String(SEAM_MARGIN), (x0 + x1) / 2, y - 12, {
    font: '700 17px ' + FONT_MONO,
    fill: cfg.accent,
    align: 'center',
    alpha: 0.95,
  });
}

export function drawSeamBands(g, cfg, groundYAt) {
  const bands = [
    {x0: 0, x1: SEAM_MARGIN, edge: SEAM_MARGIN, side: 'left'},
    {x0: PANEL_WIDTH - SEAM_MARGIN, x1: PANEL_WIDTH, edge: PANEL_WIDTH - SEAM_MARGIN, side: 'right'},
  ];
  for (const band of bands) {
    g.save();
    g.beginPath();
    g.rect(band.x0, 0, band.x1 - band.x0, PANEL_HEIGHT);
    g.clip();
    g.fillStyle = cfg.seamFill;
    g.fillRect(band.x0, 0, band.x1 - band.x0, PANEL_HEIGHT);
    g.strokeStyle = cfg.seamHatch;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.1;
    for (let x = band.x0 - 260; x <= band.x1 + 260; x += 11) {
      g.beginPath();
      g.moveTo(x, PANEL_HEIGHT);
      g.lineTo(x + 260, 740);
      g.stroke();
    }
    g.restore();
    // Zone boundary.
    vLine(g, band.edge, 96, PANEL_HEIGHT, cfg.accent, 2.2, 0.55, [13, 9]);
    // Ground-level measurement bracket: this zone is exactly SEAM_MARGIN wide.
    seamMeasure(g, cfg, groundYAt, band.x0, band.x1);
    // Vertical label along the band (reads bottom-up, stays inside 120 units).
    rotatedText(g, 'SEAM_MARGIN ' + SEAM_MARGIN + '  ·  GROUND_Y ' + GROUND_Y + '  ·  SLOPE 0', (band.x0 + band.x1) / 2, 660, -Math.PI / 2, {
      font: '700 15px ' + FONT_MONO,
      fill: cfg.accent,
      align: 'center',
      alpha: 0.9,
      tracking: 0.6,
    });
  }
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export function drawLabelBlock(g, cfg, {slot, speedLine, seconds = 8.0}) {
  const x = 44;
  const y = 44;
  const w = 604;
  const h = 214;
  plate(g, {x, y, w, h, fill: cfg.plateFill, stroke: cfg.accent, lw: 2.6, radius: 3});
  plate(g, {x: x + 6, y: y + 6, w: w - 12, h: h - 12, fill: null, stroke: cfg.accentSoft, lw: 1, radius: 2});

  const titleFont = '700 66px ' + FONT_DISPLAY;
  text(g, 'PANEL ' + cfg.n, x + 26, y + 82, {font: titleFont, fill: cfg.ink});
  const wTitle = width(g, 'PANEL ' + cfg.n, titleFont);
  text(g, '/ ' + cfg.count, x + 26 + wTitle + 14, y + 82, {
    font: '700 34px ' + FONT_DISPLAY,
    fill: cfg.accent,
    alpha: 0.9,
  });

  text(g, 'STYLE ' + cfg.styleNo + ' · ' + cfg.styleEn, x + 26, y + 122, {
    font: '700 24px Arial, sans-serif',
    fill: cfg.accent,
    tracking: 0.6,
  });
  text(g, cfg.styleZh, x + 26, y + 158, {
    font: '26px ' + FONT_CJK,
    fill: cfg.inkSoft,
  });
  text(g, 'SLOT ' + slot + ' · ' + seconds.toFixed(1) + ' s  ·  ' + speedLine, x + 26, y + 192, {
    font: '600 21px ' + FONT_MONO,
    fill: cfg.inkSoft,
    alpha: 0.9,
  });
}

export function drawTopRight(g, cfg, {slot}) {
  text(g, 'F3 · THREE-PANEL CROSS-FRAME SLICE', PANEL_WIDTH - 44, 62, {
    font: '700 18px ' + FONT_MONO,
    fill: cfg.inkSoft,
    align: 'right',
    alpha: 0.85,
    tracking: 0.5,
  });
  text(g, 'WORLD SLOT ' + slot + ' / 3  ·  1500 × 1000  ·  60 FPS', PANEL_WIDTH - 44, 86, {
    font: '600 17px ' + FONT_MONO,
    fill: cfg.accent,
    align: 'right',
    alpha: 0.85,
  });
}

export function drawBottomStrip(g, cfg, {left, right}) {
  const x = 30;
  const y = 946;
  const w = PANEL_WIDTH - 60;
  const h = 44;
  plate(g, {x, y, w, h, fill: cfg.plateFill, stroke: cfg.accentSoft, lw: 1.4, radius: 3});
  text(g, left, x + 14, y + 28, {
    font: '600 16px ' + FONT_MONO,
    fill: cfg.inkSoft,
    alpha: 0.92,
  });
  text(g, right, x + w - 14, y + 28, {
    font: '700 16px ' + FONT_MONO,
    fill: cfg.accent,
    align: 'right',
    alpha: 0.95,
  });
}

export function drawFrameMarks(g, cfg) {
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha = 0.26;
  g.lineWidth = 2;
  g.strokeRect(20, 20, PANEL_WIDTH - 40, PANEL_HEIGHT - 40);
  g.restore();
  for (const [x, y] of [
    [34, 34],
    [PANEL_WIDTH - 34, 34],
    [34, PANEL_HEIGHT - 34],
    [PANEL_WIDTH - 34, PANEL_HEIGHT - 34],
  ]) {
    cornerCross(g, x, y, 9, cfg.ink, 0.42, 1.3);
  }
}

/**
 * Speed profile chart: normalized speed s(u) for this panel's bar2SpeedFactor.
 * Same maths the stage uses (panelSpeedProfile), so the chart cannot lie.
 */
export function drawSpeedProfile(g, cfg, {factor, x = PANEL_WIDTH - 344, y = 108, w = 320, h = 144}) {
  plate(g, {x, y, w, h, fill: cfg.plateFill, stroke: cfg.accentSoft, lw: 1.4, radius: 3});
  text(g, 'SPEED PROFILE  s(u) / V_STD', x + 12, y + 21, {
    font: '700 13px ' + FONT_MONO,
    fill: cfg.accent,
    alpha: 0.95,
    tracking: 0.4,
  });
  text(g, 'BAR2 ×' + factor.toFixed(2), x + w - 12, y + 21, {
    font: '700 13px ' + FONT_MONO,
    fill: cfg.accent,
    align: 'right',
    alpha: 0.95,
  });
  const px = x + 12;
  const pw = w - 24;
  const py = y + 30;
  const ph = h - 52;
  const vMin = 0;
  // The 4-bar envelope puts the whole dip into bars 2-3, so a freeze panel
  // (f=0) needs a 1.80x compensation peak: the chart scale must follow the data.
  const samples = [];
  for (let i = 0; i <= 120; i++) samples.push(panelSpeedProfile(i / 120, factor).s);
  const peak = Math.max(...samples);
  const vMax = Math.max(1.9, Math.ceil((peak + 0.06) * 10) / 10);
  const toY = (v) => py + ph - ((v - vMin) / (vMax - vMin)) * ph;
  // Grid: 1.0 line + the slow plateau line.
  for (const [v, label, alpha] of [
    [1.0, '1.00', 0.5],
    [factor, factor.toFixed(2), 0.45],
  ]) {
    if (v > vMax || v <= 0) continue;
    hLine(g, px, px + pw, toY(v), cfg.accent, 1, alpha, [4, 4]);
    text(g, label, px + pw - 2, toY(v) - 4, {
      font: '600 11px ' + FONT_MONO,
      fill: cfg.inkSoft,
      align: 'right',
      alpha: 0.8,
    });
  }
  // Bar boundaries at u = 0.25 / 0.50 / 0.75.
  for (const u of [0.25, 0.5, 0.75]) {
    vLine(g, px + u * pw, py, py + ph, cfg.accent, 1, 0.25, [3, 4]);
  }
  // Curve.
  const N = 96;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const s = panelSpeedProfile(u, factor).s;
    pts.push({x: px + u * pw, y: toY(Math.min(vMax, Math.max(vMin, s)))});
  }
  g.save();
  g.strokeStyle = cfg.accent;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.stroke();
  g.globalAlpha = 0.1;
  g.fillStyle = cfg.accent;
  g.beginPath();
  g.moveTo(pts[0].x, py + ph);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.lineTo(px + pw, py + ph);
  g.closePath();
  g.fill();
  g.restore();
  text(g, 'u = localT / ' + SCENE_DURATION.toFixed(1) + ' s', px, y + h - 8, {
    font: '600 11px ' + FONT_MONO,
    fill: cfg.inkSoft,
    alpha: 0.8,
  });
  for (const [i, label] of ['bar 1', 'bar 2', 'bar 3', 'bar 4'].entries()) {
    text(g, label, px + ((i + 0.5) / 4) * pw, y + h - 8, {
      font: '600 11px ' + FONT_MONO,
      fill: i === 1 || i === 2 ? cfg.accent : cfg.inkSoft,
      align: 'center',
      alpha: i === 1 || i === 2 ? 0.95 : 0.7,
    });
  }
}

/** Small chevron pointing in +x, used for ENTER / EXIT tags. */
export function drawChevron(g, cfg, x, y, size = 16, alpha = 0.75) {
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha *= alpha;
  g.lineWidth = 3.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - size / 2, y - size / 2);
  g.lineTo(x + size / 2, y);
  g.lineTo(x - size / 2, y + size / 2);
  g.stroke();
  g.restore();
}

/** Chevron sitting just above the ground line. */
export function drawGroundChevron(g, cfg, groundYAt, x, size = 16, alpha = 0.75) {
  const y = groundYAt(x) - 26;
  g.save();
  g.strokeStyle = cfg.accent;
  g.globalAlpha *= alpha;
  g.lineWidth = 3.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - size / 2, y - size / 2);
  g.lineTo(x + size / 2, y);
  g.lineTo(x - size / 2, y + size / 2);
  g.stroke();
  g.restore();
}

export default {
  drawPaper,
  drawGrid,
  drawNumeral,
  drawEarth,
  drawGroundLine,
  drawRuler,
  drawSeamBands,
  drawLabelBlock,
  drawTopRight,
  drawBottomStrip,
  drawFrameMarks,
  drawGroundChevron,
  drawChevron,
  drawSpeedProfile,
  text,
};
