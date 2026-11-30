// TEST-B: cyan blueprint workshop. Slot 1 stand-in for S01.
// Mid-panel hill, bar2SpeedFactor = 0 (freeze) with framework compensation.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH, SEAM_MARGIN} from '../../kit/constants.js';
import {drawTestRider} from './styleKit.js';
import {
  clampLocalT,
  cornerCross,
  hLine,
  makeHillGround,
  panelPlate,
  standardCameraAt,
  text,
} from './panelUtils.js';

const BLUE = '#0C2742';
const CYAN = '#8FE3FF';
const WHITE = '#EAF8FF';
const GOLD = '#FFD166';
const HILL_START = 330;
const HILL_END = 1170;
const HILL_HEIGHT = 32;

const groundYAt = makeHillGround(HILL_START, HILL_END, HILL_HEIGHT);

const riderStyle = {
  shadow: {fill: '#00111F', alpha: 0.3, rx: 142, ry: 11},
  farAlpha: 0.38,
  wheel: {
    stroke: WHITE,
    tireColor: '#B7ECFF',
    tireWidth: 3.4,
    rimWidth: 1.9,
    spokes: 12,
    spokeColor: '#7FD4FF',
    spokeWidth: 1.1,
    hubFill: GOLD,
    hubRadius: 2.8,
  },
  frame: {
    color: WHITE,
    width: 3,
    chainColor: '#6FC9EE',
    chainWidth: 1.1,
    chainAlpha: 0.75,
    saddleFill: '#9FE8FF',
    saddleWidth: 30,
    saddleHeight: 6,
    saddleStroke: WHITE,
    saddleStrokeWidth: 1.2,
    handlebarWidth: 3.2,
    gripFill: GOLD,
    gripRadius: 3.2,
    stemWidth: 2.6,
  },
  crank: {
    color: GOLD,
    armWidth: 2.8,
    ringWidth: 1.8,
    pedalRadius: 4.2,
    pedalFill: GOLD,
  },
  limb: {
    fill: 'rgba(143,227,255,0.18)',
    stroke: WHITE,
    strokeWidth: 2.2,
    torsoFill: 'rgba(160,232,255,0.25)',
    headFill: 'rgba(190,244,255,0.28)',
    eyeFill: GOLD,
    legWidth: 13,
    shinWidth: 9,
    armWidth: 8.5,
    forearmWidth: 7,
    torsoWidth: 29,
    accent: GOLD,
    accentWidth: 1.8,
  },
  joints: {
    show: true,
    color: GOLD,
    radius: 2.4,
    alpha: 0.95,
  },
};

function drawBlueprintGrid(g) {
  g.save();
  g.strokeStyle = '#7FD4FF';
  g.lineWidth = 1;
  for (let x = 0; x <= PANEL_WIDTH; x += 25) {
    g.globalAlpha = x % 100 === 0 ? 0.15 : 0.055;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, PANEL_HEIGHT);
    g.stroke();
  }
  for (let y = 0; y <= PANEL_HEIGHT; y += 25) {
    g.globalAlpha = y % 100 === 0 ? 0.15 : 0.055;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PANEL_WIDTH, y);
    g.stroke();
  }
  g.restore();
}

function groundPoints(offset = 0, step = 10) {
  const pts = [];
  for (let x = -40; x <= PANEL_WIDTH + 40; x += step) {
    pts.push({x, y: groundYAt(x) + offset});
  }
  return pts;
}

function drawGround(g) {
  const pts = groundPoints(0, 10);
  g.save();
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.lineTo(PANEL_WIDTH + 40, PANEL_HEIGHT);
  g.lineTo(-40, PANEL_HEIGHT);
  g.closePath();
  g.fillStyle = 'rgba(5,24,42,0.72)';
  g.fill();
  g.restore();

  // Ground hatch.
  g.save();
  g.strokeStyle = '#3E7FA6';
  g.globalAlpha = 0.32;
  g.lineWidth = 1.2;
  for (let x = -40; x <= PANEL_WIDTH + 40; x += 22) {
    const y = groundYAt(x);
    g.beginPath();
    g.moveTo(x, y + 2);
    g.lineTo(x - 18, y + 22);
    g.stroke();
  }
  g.restore();

  // Ground line + ticks.
  g.save();
  g.strokeStyle = WHITE;
  g.lineWidth = 3.6;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.stroke();
  g.strokeStyle = CYAN;
  g.lineWidth = 1.5;
  g.globalAlpha = 0.85;
  for (let x = 0; x <= PANEL_WIDTH; x += 20) {
    const y = groundYAt(x);
    g.beginPath();
    g.moveTo(x, y - 7);
    g.lineTo(x, y + 7);
    g.stroke();
  }
  g.restore();
}

function drawContours(g) {
  for (const [offset, alpha, width] of [
    [10, 0.36, 1.5],
    [20, 0.26, 1.2],
    [30, 0.18, 1.0],
  ]) {
    const pts = groundPoints(-offset, 10);
    g.save();
    g.strokeStyle = CYAN;
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.beginPath();
    pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.stroke();
    g.restore();
  }
}

function drawHillDimension(g, localT) {
  const x = (HILL_START + HILL_END) / 2;
  const top = groundYAt(x);
  g.save();
  g.strokeStyle = CYAN;
  g.globalAlpha = 0.75;
  g.lineWidth = 1.4;
  g.setLineDash([6, 5]);
  g.beginPath();
  g.moveTo(x, top - 12);
  g.lineTo(x, GROUND_Y + 18);
  g.stroke();
  g.setLineDash([]);
  // Arrow ticks.
  for (const [yy, dir] of [
    [top - 12, -1],
    [GROUND_Y + 18, 1],
  ]) {
    g.beginPath();
    g.moveTo(x - 9, yy - dir * 7);
    g.lineTo(x, yy);
    g.lineTo(x + 9, yy - dir * 7);
    g.stroke();
  }
  g.restore();
  const pulse = 0.5 + 0.5 * Math.cos(localT * 1.2);
  text(g, `Δh ${HILL_HEIGHT}`, x + 16, (top + GROUND_Y) / 2, {
    font: '15px Consolas, monospace',
    fill: CYAN,
    alpha: 0.65 + pulse * 0.25,
  });
  text(g, 'HILL SPAN 840 · SEAM-SAFE', x + 16, (top + GROUND_Y) / 2 + 20, {
    font: '13px Consolas, monospace',
    fill: '#7FD4FF',
    alpha: 0.7,
  });
}

function drawAnnotations(g) {
  // Datum and seam markers.
  hLine(g, 0, PANEL_WIDTH, GROUND_Y, CYAN, 1, 0.22, [10, 8]);
  for (const x of [SEAM_MARGIN, PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH / 2]) {
    g.save();
    g.strokeStyle = CYAN;
    g.globalAlpha = 0.2;
    g.lineWidth = 1;
    g.setLineDash([4, 8]);
    g.beginPath();
    g.moveTo(x, 175);
    g.lineTo(x, 980);
    g.stroke();
    g.restore();
  }
  text(g, `SEAM ${SEAM_MARGIN}`, SEAM_MARGIN + 8, 960, {
    font: '13px Consolas, monospace',
    fill: CYAN,
    alpha: 0.6,
  });
  text(g, `SEAM ${SEAM_MARGIN}`, PANEL_WIDTH - SEAM_MARGIN - 8, 960, {
    font: '13px Consolas, monospace',
    fill: CYAN,
    alpha: 0.6,
    align: 'right',
  });
  text(g, 'DATUM GROUND_Y = 840', PANEL_WIDTH - 30, 208, {
    font: '15px Consolas, monospace',
    fill: WHITE,
    alpha: 0.8,
    align: 'right',
  });
  text(g, 'BAR 2 SPEED FACTOR = 0.00', PANEL_WIDTH - 30, 230, {
    font: '15px Consolas, monospace',
    fill: GOLD,
    alpha: 0.9,
    align: 'right',
  });
  text(g, 'FRAME CLIP + SHARED worldX', PANEL_WIDTH - 30, 252, {
    font: '15px Consolas, monospace',
    fill: CYAN,
    alpha: 0.7,
    align: 'right',
  });
  // Outer inner border.
  g.save();
  g.strokeStyle = CYAN;
  g.globalAlpha = 0.35;
  g.lineWidth = 2;
  g.strokeRect(14, 14, PANEL_WIDTH - 28, PANEL_HEIGHT - 28);
  g.restore();
  for (const [x, y] of [
    [24, 24],
    [PANEL_WIDTH - 24, 24],
    [24, PANEL_HEIGHT - 24],
    [PANEL_WIDTH - 24, PANEL_HEIGHT - 24],
  ]) {
    cornerCross(g, x, y, 9, WHITE, 0.45, 1.2);
  }
}

export default {
  id: 'TEST-B',
  slot: 1,
  titleZh: '蓝图工坊',
  titleEn: 'Blueprint Works',
  eraText: 'F1 TEST PANEL',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 0.0,
    quantizeFps: null,
    groundYAt,
    cameraAt: standardCameraAt,
  },

  drawBackground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    g.fillStyle = BLUE;
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    // Subtle vertical wash.
    const grad = g.createLinearGradient(0, 0, 0, PANEL_HEIGHT);
    grad.addColorStop(0, 'rgba(18,58,94,0.55)');
    grad.addColorStop(1, 'rgba(5,20,36,0.65)');
    g.fillStyle = grad;
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);

    drawBlueprintGrid(g);
    drawGround(g);
    drawContours(g);
    drawHillDimension(g, localT);
    drawAnnotations(g);

    // Title block.
    panelPlate(g, {
      x: 30,
      y: 30,
      w: 674,
      h: 150,
      fill: 'rgba(5,24,42,0.82)',
      stroke: WHITE,
      lineWidth: 2.4,
      radius: 2,
    });
    text(g, '试板 B · 蓝图工坊', 56, 82, {
      font: '700 36px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: WHITE,
    });
    text(g, 'TEST PANEL B · BLUEPRINT WORKS', 56, 116, {
      font: '700 20px Arial, sans-serif',
      fill: CYAN,
    });
    text(g, 'F1 机制样片 · 非时代美术 · slot 1', 56, 148, {
      font: '20px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: '#A9DCEE',
    });
    text(g, 'SLOT 1 / TIMELINE S01', PANEL_WIDTH - 30, 72, {
      font: '15px Consolas, monospace',
      fill: CYAN,
      alpha: 0.85,
      align: 'right',
    });
    text(g, 'MID-PANEL FREEZE → CATCH-UP', PANEL_WIDTH - 30, 94, {
      font: '15px Consolas, monospace',
      fill: GOLD,
      alpha: 0.9,
      align: 'right',
    });

    // A few deterministic construction marks in the upper right.
    const rand = ctx.prng('TEST-B:marks');
    g.save();
    g.strokeStyle = CYAN;
    g.globalAlpha = 0.25;
    g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const x = PANEL_WIDTH - 280 + rand() * 240;
      const y = 190 + rand() * 160;
      const r = 6 + rand() * 16;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(x - r - 4, y);
      g.lineTo(x + r + 4, y);
      g.stroke();
    }
    g.restore();
  },

  drawRider(g, pose) {
    drawTestRider(g, pose, riderStyle);
    // Emphasise the crank circle (the freeze is distance-driven).
    const bb = pose.bike.crank;
    g.save();
    g.strokeStyle = GOLD;
    g.globalAlpha = 0.42;
    g.lineWidth = 1.1;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.arc(bb.x, bb.y, 31, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  },

  drawForeground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    // Bottom ruler strip.
    g.save();
    g.fillStyle = 'rgba(6,26,46,0.55)';
    g.fillRect(0, 950, PANEL_WIDTH, PANEL_HEIGHT - 950);
    g.strokeStyle = CYAN;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.1;
    for (let x = 0; x <= PANEL_WIDTH; x += 20) {
      const major = x % 200 === 0;
      const mid = x % 100 === 0;
      const len = major ? 18 : mid ? 12 : 7;
      g.beginPath();
      g.moveTo(x, 950);
      g.lineTo(x, 950 + len);
      g.stroke();
      if (major) {
        text(g, String(x), x + 3, 990, {
          font: '12px Consolas, monospace',
          fill: CYAN,
          alpha: 0.8,
        });
      }
    }
    g.restore();
    // A small blinking calibration marker at fixed x; tied to localT only.
    const on = Math.sin(localT * 4) > 0.2;
    if (on) {
      g.save();
      g.fillStyle = GOLD;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.arc(PANEL_WIDTH - 60, 936, 3.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // Low foreground ticks near the seam zones stay flat and short.
    g.save();
    g.strokeStyle = WHITE;
    g.globalAlpha = 0.35;
    g.lineWidth = 1.4;
    for (const x of [40, 80, PANEL_WIDTH - 80, PANEL_WIDTH - 40]) {
      const y = GROUND_Y;
      g.beginPath();
      g.moveTo(x, y + 4);
      g.lineTo(x, y + 16);
      g.stroke();
    }
    g.restore();
  },
};
