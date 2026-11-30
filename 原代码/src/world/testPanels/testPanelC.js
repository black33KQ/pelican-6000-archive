// TEST-C: neon calibration field. Slot 2 stand-in for S02.
// Smooth mid-panel dip, bar2SpeedFactor = 0.5, neon styling of the same skeleton.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';
import {drawTestRider, drawTestRiderOutline} from './styleKit.js';
import {
  clampLocalT,
  cornerCross,
  makeDipGround,
  panelPlate,
  standardCameraAt,
  text,
} from './panelUtils.js';

const BG_TOP = '#07040F';
const BG_BOTTOM = '#1A0A2A';
const MAGENTA = '#FF4FD8';
const CYAN = '#2DE2E6';
const GOLD = '#FFD166';
const WHITE = '#F4ECFF';
const DIP_START = 360;
const DIP_END = 1140;
const DIP_DEPTH = 14;

const groundYAt = makeDipGround(DIP_START, DIP_END, DIP_DEPTH);

const riderStyle = {
  shadow: {fill: '#FF4FD8', alpha: 0.1, rx: 145, ry: 12},
  farAlpha: 0.35,
  glow: 8,
  wheel: {
    stroke: MAGENTA,
    tireColor: MAGENTA,
    tireWidth: 3.8,
    rimWidth: 2.1,
    spokes: 8,
    spokeColor: CYAN,
    spokeWidth: 1.4,
    hubFill: CYAN,
    hubRadius: 3,
    glow: 10,
  },
  frame: {
    color: MAGENTA,
    width: 3.2,
    chainColor: CYAN,
    chainWidth: 1.2,
    chainAlpha: 0.8,
    saddleFill: MAGENTA,
    saddleWidth: 30,
    saddleHeight: 6,
    saddleStroke: CYAN,
    saddleStrokeWidth: 1,
    handlebarWidth: 3.4,
    gripFill: CYAN,
    gripRadius: 3.4,
    stemWidth: 2.8,
    glow: 8,
  },
  crank: {
    color: CYAN,
    armWidth: 2.8,
    ringWidth: 1.8,
    pedalRadius: 4.2,
    pedalFill: CYAN,
  },
  limb: {
    fill: 'rgba(255,79,216,0.14)',
    stroke: MAGENTA,
    strokeWidth: 2.4,
    torsoFill: 'rgba(255,79,216,0.18)',
    headFill: 'rgba(255,209,102,0.16)',
    eyeFill: GOLD,
    legWidth: 13,
    shinWidth: 9,
    armWidth: 8.5,
    forearmWidth: 7,
    torsoWidth: 29,
    accent: CYAN,
    accentWidth: 1.6,
  },
  joints: {
    show: true,
    color: CYAN,
    stroke: MAGENTA,
    radius: 2.2,
    alpha: 0.95,
  },
};

function drawStars(g, localT) {
  const rand = this.prng('TEST-C:stars');
  g.save();
  for (let i = 0; i < 110; i++) {
    const x = rand() * PANEL_WIDTH;
    const y = 40 + rand() * 520;
    const r = 0.7 + rand() * 1.7;
    const phase = rand() * Math.PI * 2;
    const base = 0.3 + rand() * 0.55;
    const tw = 0.72 + 0.28 * Math.sin(phase + localT * 1.8);
    g.globalAlpha = base * tw;
    g.fillStyle = i % 7 === 0 ? CYAN : i % 5 === 0 ? MAGENTA : '#FFFFFF';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawSun(g, localT) {
  const cx = PANEL_WIDTH / 2;
  const cy = 330;
  const r = 150;
  const glow = 0.55 + 0.1 * Math.sin(localT * 1.3);
  g.save();
  const grad = g.createRadialGradient(cx, cy, 10, cx, cy, r * 1.35);
  grad.addColorStop(0, `rgba(255,79,216,${0.26 * glow})`);
  grad.addColorStop(0.55, `rgba(255,79,216,${0.12 * glow})`);
  grad.addColorStop(1, 'rgba(255,79,216,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.75;
  g.strokeStyle = MAGENTA;
  g.lineWidth = 2.4;
  g.shadowColor = MAGENTA;
  g.shadowBlur = 18;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Horizontal cut lines across the lower half of the sun (test styling).
  g.save();
  for (let i = 0; i < 7; i++) {
    const y = cy + 10 + i * 20;
    const half = Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
    if (half <= 0) continue;
    g.globalAlpha = 0.88;
    g.fillStyle = BG_TOP;
    g.fillRect(cx - half, y, half * 2, 7 + i * 0.8);
  }
  g.restore();
}

function drawGrid(g) {
  g.save();
  g.strokeStyle = CYAN;
  g.lineWidth = 1;
  for (let x = 0; x <= PANEL_WIDTH; x += 50) {
    g.globalAlpha = 0.045;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, GROUND_Y);
    g.stroke();
  }
  for (let y = 0; y <= GROUND_Y; y += 50) {
    g.globalAlpha = 0.04;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PANEL_WIDTH, y);
    g.stroke();
  }
  g.restore();
}

function drawGround(g, localT) {
  // Reflection bars below the neon ground line.
  const rand = this.prng('TEST-C:reflection');
  g.save();
  for (let i = 0; i < 26; i++) {
    const x = rand() * PANEL_WIDTH;
    const w = 3 + rand() * 12;
    const h = 18 + rand() * 76;
    g.globalAlpha = 0.05 + rand() * 0.1;
    g.fillStyle = i % 2 === 0 ? CYAN : MAGENTA;
    g.fillRect(x, GROUND_Y + 4, w, h);
  }
  g.restore();

  // Ground polyline (smooth dip) with glow.
  const pts = [];
  for (let x = -40; x <= PANEL_WIDTH + 40; x += 8) pts.push({x, y: groundYAt(x)});
  for (const [color, width, alpha, offset, glow] of [
    [MAGENTA, 5.5, 0.35, 7, 14],
    [CYAN, 3.4, 0.95, 0, 16],
    [WHITE, 1.1, 0.9, -2, 0],
  ]) {
    g.save();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.globalAlpha = alpha;
    g.lineJoin = 'round';
    if (glow > 0) {
      g.shadowColor = color;
      g.shadowBlur = glow;
    }
    g.beginPath();
    pts.forEach((p, i) => {
      const y = p.y + offset;
      if (i === 0) g.moveTo(p.x, y);
      else g.lineTo(p.x, y);
    });
    g.stroke();
    g.restore();
  }
  // Sparse standing light bars near the ground.
  g.save();
  const pulse = 0.55 + 0.25 * Math.sin(localT * 2.1);
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 165;
    const h = 10 + ((i * 37) % 34);
    g.strokeStyle = i % 2 === 0 ? CYAN : MAGENTA;
    g.globalAlpha = 0.18 + (i % 3) * 0.05 * pulse;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x, groundYAt(x) + 2);
    g.lineTo(x, groundYAt(x) - h);
    g.stroke();
  }
  g.restore();
}

function drawVignette(g) {
  const grad = g.createRadialGradient(
    PANEL_WIDTH / 2, 470, 360,
    PANEL_WIDTH / 2, 470, 870,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.32)');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  g.restore();
}

export default {
  id: 'TEST-C',
  slot: 2,
  titleZh: '霓虹标定场',
  titleEn: 'Neon Calibration',
  eraText: 'F1 TEST PANEL',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 0.5,
    quantizeFps: null,
    groundYAt,
    cameraAt: standardCameraAt,
  },

  drawBackground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    const grad = g.createLinearGradient(0, 0, 0, PANEL_HEIGHT);
    grad.addColorStop(0, BG_TOP);
    grad.addColorStop(1, BG_BOTTOM);
    g.fillStyle = grad;
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);

    drawGrid(g);
    drawStars.call(ctx, g, localT);
    drawSun(g, localT);
    drawGround.call(ctx, g, localT);
    drawVignette(g);

    // Title plate.
    panelPlate(g, {
      x: 30,
      y: 30,
      w: 694,
      h: 150,
      fill: 'rgba(10,5,20,0.78)',
      stroke: MAGENTA,
      lineWidth: 2,
      radius: 2,
      glow: 12,
    });
    text(g, '试板 C · 霓虹标定场', 58, 84, {
      font: '700 36px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: WHITE,
      stroke: MAGENTA,
      lineWidth: 1.2,
      glow: 10,
    });
    text(g, 'TEST PANEL C · NEON CALIBRATION', 58, 118, {
      font: '700 20px Arial, sans-serif',
      fill: CYAN,
      glow: 8,
    });
    text(g, 'F1 机制样片 · 非时代美术 · slot 2', 58, 150, {
      font: '20px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: '#FF9BE7',
    });
    text(g, 'SLOT 2 / TIMELINE S02', PANEL_WIDTH - 30, 72, {
      font: '15px Consolas, monospace',
      fill: CYAN,
      alpha: 0.9,
      align: 'right',
    });
    text(g, 'BAR 2 SPEED FACTOR = 0.50', PANEL_WIDTH - 30, 94, {
      font: '15px Consolas, monospace',
      fill: GOLD,
      alpha: 0.95,
      align: 'right',
    });
    text(g, 'SCANLINE TEST · 5-UNIT PITCH', PANEL_WIDTH - 100, 208, {
      font: '15px Consolas, monospace',
      fill: CYAN,
      alpha: 0.75,
      align: 'right',
    });
    text(g, 'SAME worldX · CLIP ONLY', PANEL_WIDTH - 100, 230, {
      font: '15px Consolas, monospace',
      fill: MAGENTA,
      alpha: 0.8,
      align: 'right',
    });
    for (const [x, y] of [
      [24, 24],
      [PANEL_WIDTH - 24, 24],
      [24, PANEL_HEIGHT - 24],
      [PANEL_WIDTH - 24, PANEL_HEIGHT - 24],
    ]) {
      cornerCross(g, x, y, 10, CYAN, 0.55, 1.4);
    }
  },

  drawRider(g, pose, ctx) {
    // Chromatic ghost pass first.
    g.save();
    g.translate(4.5, -3.5);
    drawTestRiderOutline(g, pose, {color: CYAN, width: 2.2, glow: 8, alpha: 0.32});
    g.restore();
    drawTestRider(g, pose, riderStyle);

    // Speed streaks when the compensation is pushing above standard speed.
    const ratio = ctx.speedRatio ?? 0;
    if (ratio > 1.08) {
      const hip = pose.pelican.hip;
      g.save();
      g.strokeStyle = CYAN;
      g.globalAlpha = Math.min(0.5, (ratio - 1) * 0.7);
      g.lineWidth = 1.5;
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y = hip.y + 12 + i * 14;
        const len = 30 + (ratio - 1) * 110 + i * 8;
        g.beginPath();
        g.moveTo(hip.x - 24, y);
        g.lineTo(hip.x - 24 - len, y);
        g.stroke();
      }
      g.restore();
    }
  },

  drawForeground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    // Scanlines.
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.075)';
    for (let y = 18; y < PANEL_HEIGHT; y += 5) g.fillRect(0, y, PANEL_WIDTH, 1.2);
    g.restore();
    // Chromatic border pulse.
    const pulse = 0.4 + 0.25 * Math.sin(localT * 2.4);
    g.save();
    g.strokeStyle = MAGENTA;
    g.globalAlpha = 0.22 + pulse * 0.12;
    g.lineWidth = 2;
    g.strokeRect(8, 8, PANEL_WIDTH - 16, PANEL_HEIGHT - 16);
    g.restore();
    // Bottom-right stub.
    text(g, 'CALIBRATION GRID // 1500 × 1000', PANEL_WIDTH - 30, 968, {
      font: '13px Consolas, monospace',
      fill: CYAN,
      alpha: 0.7,
      align: 'right',
    });
  },
};
