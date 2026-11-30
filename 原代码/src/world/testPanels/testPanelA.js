// TEST-A: warm ochre drafting board. Slot 0 stand-in for Intro.
// F1 mechanism sample only; not era art.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';
import {drawTestRider} from './styleKit.js';
import {
  clampLocalT,
  cornerCross,
  groundPolyline,
  panelPlate,
  standardCameraAt,
  strokeGround,
  text,
} from './panelUtils.js';

const PAPER = '#E7D8BC';
const INK = '#3B2A1C';
const OCHRE = '#C97C3B';
const OCHRE_DARK = '#7A4E27';
const OCHRE_LIGHT = '#D9A05C';

function drawGlyphs(g, localT) {
  const rand = this.prng('TEST-A:glyphs');
  g.save();
  for (let i = 0; i < 7; i++) {
    const x = 90 + rand() * 1320;
    const y = 200 + rand() * 340;
    const s = 18 + rand() * 24;
    const type = Math.floor(rand() * 4);
    g.globalAlpha = 0.22 + rand() * 0.18;
    g.strokeStyle = OCHRE_DARK;
    g.fillStyle = OCHRE_DARK;
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    if (type === 0) {
      g.arc(x, y, s * 0.55, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(x, y, 2.5, 0, Math.PI * 2);
      g.fill();
    } else if (type === 1) {
      g.moveTo(x - s, y + s * 0.4);
      g.lineTo(x - s * 0.4, y - s * 0.5);
      g.lineTo(x + s * 0.2, y + s * 0.3);
      g.lineTo(x + s, y - s * 0.4);
      g.stroke();
    } else if (type === 2) {
      g.moveTo(x, y - s * 0.6);
      g.lineTo(x + s * 0.7, y + s * 0.5);
      g.lineTo(x - s * 0.7, y + s * 0.5);
      g.closePath();
      g.stroke();
    } else {
      // simple square spiral
      let px = x;
      let py = y;
      let step = s * 0.35;
      g.moveTo(px, py);
      for (let k = 0; k < 7; k++) {
        const ang = (k * Math.PI) / 2;
        px += Math.cos(ang) * step;
        py += Math.sin(ang) * step;
        g.lineTo(px, py);
        if (k % 2 === 1) step *= 0.72;
      }
      g.stroke();
    }
  }
  // A few short tally marks; deterministic and obviously a test board.
  g.globalAlpha = 0.32;
  g.strokeStyle = OCHRE_DARK;
  g.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const x = 150 + i * 108;
    const y = 600;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 18 - (i % 3) * 4);
    g.stroke();
  }
  g.restore();
}

const riderStyle = {
  shadow: {fill: '#4A2F18', alpha: 0.16, rx: 142, ry: 11},
  farAlpha: 0.55,
  wheel: {
    stroke: INK,
    tireColor: INK,
    tireWidth: 5,
    rimWidth: 3,
    spokes: 7,
    spokeColor: '#5B3A1F',
    spokeWidth: 2,
    hubFill: INK,
    hubRadius: 4,
  },
  frame: {
    color: INK,
    width: 4.2,
    chainColor: '#6B4A2A',
    chainWidth: 1.6,
    chainAlpha: 0.7,
    saddleFill: INK,
    saddleWidth: 32,
    saddleHeight: 7,
    handlebarWidth: 4.5,
    gripFill: INK,
    gripRadius: 4,
    stemWidth: 3.2,
  },
  crank: {
    color: INK,
    armWidth: 3.4,
    ringWidth: 2.2,
    pedalRadius: 4.8,
    pedalFill: INK,
  },
  limb: {
    fill: OCHRE,
    stroke: INK,
    strokeWidth: 3.2,
    torsoFill: '#D08A45',
    headFill: OCHRE_LIGHT,
    eyeFill: INK,
    legWidth: 15,
    shinWidth: 11,
    armWidth: 10,
    forearmWidth: 8,
    torsoWidth: 32,
    accent: '#8B5A2B',
    accentWidth: 2,
  },
  farAlpha: 0.55,
};

function drawTorsoHatching(g, pose) {
  const h = pose.pelican.hip;
  const s = pose.pelican.shoulder;
  const dx = s.x - h.x;
  const dy = s.y - h.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  g.save();
  g.strokeStyle = '#8B5A2B';
  g.globalAlpha = 0.35;
  g.lineWidth = 1.8;
  for (const t of [0.3, 0.5, 0.7]) {
    const cx = h.x + dx * t;
    const cy = h.y + dy * t;
    g.beginPath();
    g.moveTo(cx - px * 11, cy - py * 11);
    g.lineTo(cx + px * 11, cy + py * 11);
    g.stroke();
  }
  g.restore();
}

function drawGrass(g, x, baseY, height, seed) {
  const rand = this.prng(seed);
  g.save();
  g.strokeStyle = '#4A2F18';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const lean = -10 + rand() * 20;
    const h = height * (0.55 + rand() * 0.6);
    g.globalAlpha = 0.55 + rand() * 0.35;
    g.beginPath();
    g.moveTo(x + (rand() - 0.5) * 8, baseY);
    g.quadraticCurveTo(x + lean * 0.4, baseY - h * 0.6, x + lean, baseY - h);
    g.stroke();
  }
  g.restore();
}

export default {
  id: 'TEST-A',
  slot: 0,
  titleZh: '赭石绘图板',
  titleEn: 'Ochre Board',
  eraText: 'F1 TEST PANEL',
  freezeLocalT: 4.0,
  overrides: {
    bar2SpeedFactor: 1,
    quantizeFps: null,
    groundYAt: () => GROUND_Y,
    cameraAt: standardCameraAt,
  },

  drawBackground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    // Paper.
    g.fillStyle = PAPER;
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);

    // Deterministic paper fibre.
    const rand = ctx.prng('TEST-A:paper');
    g.save();
    for (let i = 0; i < 190; i++) {
      const x = rand() * PANEL_WIDTH;
      const y = rand() * PANEL_HEIGHT;
      const r = 0.6 + rand() * 1.9;
      g.globalAlpha = 0.035 + rand() * 0.075;
      g.fillStyle = i % 5 === 0 ? '#8B5A2B' : '#6B4A2A';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Grid.
    g.save();
    g.strokeStyle = OCHRE_DARK;
    g.lineWidth = 1;
    for (let x = 0; x <= PANEL_WIDTH; x += 50) {
      g.globalAlpha = x % 200 === 0 ? 0.09 : 0.045;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, PANEL_HEIGHT);
      g.stroke();
    }
    for (let y = 0; y <= PANEL_HEIGHT; y += 50) {
      g.globalAlpha = y % 200 === 0 ? 0.09 : 0.045;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(PANEL_WIDTH, y);
      g.stroke();
    }
    g.restore();

    // Sun with slowly breathing rays.
    g.save();
    g.translate(1170, 255);
    g.rotate(localT * 0.055);
    g.strokeStyle = OCHRE_DARK;
    g.lineWidth = 2.2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r1 = 92;
      const r2 = 112 + (i % 3) * 6;
      g.globalAlpha = 0.3 + (i % 2) * 0.12;
      g.beginPath();
      g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      g.stroke();
    }
    g.restore();
    g.save();
    g.globalAlpha = 0.72;
    g.fillStyle = OCHRE;
    g.beginPath();
    g.arc(1170, 255, 76, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.5;
    g.strokeStyle = '#8B5A2B';
    g.lineWidth = 3;
    g.stroke();
    g.restore();

    // Distant hills.
    const hills = [
      {y: 620, amp: 70, alpha: 0.14, color: '#B98A57'},
      {y: 690, amp: 48, alpha: 0.18, color: '#A9764C'},
      {y: 760, amp: 28, alpha: 0.2, color: '#96653E'},
    ];
    for (const hill of hills) {
      g.save();
      g.fillStyle = hill.color;
      g.globalAlpha = hill.alpha;
      g.beginPath();
      g.moveTo(0, PANEL_HEIGHT);
      g.lineTo(0, hill.y);
      g.bezierCurveTo(375, hill.y - hill.amp, 1050, hill.y + hill.amp, PANEL_WIDTH, hill.y - 10);
      g.lineTo(PANEL_WIDTH, PANEL_HEIGHT);
      g.closePath();
      g.fill();
      g.restore();
    }

    // Ground band + hatching.
    g.save();
    g.fillStyle = '#C9A16B';
    g.fillRect(0, GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT - GROUND_Y);
    g.strokeStyle = OCHRE_DARK;
    g.globalAlpha = 0.24;
    g.lineWidth = 1.6;
    for (let x = -220; x < PANEL_WIDTH + 220; x += 36) {
      g.beginPath();
      g.moveTo(x, PANEL_HEIGHT);
      g.lineTo(x + 120, GROUND_Y);
      g.stroke();
    }
    g.restore();
    strokeGround(g, this.overrides.groundYAt, {color: '#5B3A1F', width: 5.5});
    strokeGround(g, this.overrides.groundYAt, {
      color: '#8B5A2B',
      width: 2,
      alpha: 0.45,
      offset: 10,
    });

    drawGlyphs.call(ctx, g, localT);

    // Corner registration marks.
    for (const [x, y] of [
      [26, 26],
      [PANEL_WIDTH - 26, 26],
      [26, PANEL_HEIGHT - 26],
      [PANEL_WIDTH - 26, PANEL_HEIGHT - 26],
    ]) {
      cornerCross(g, x, y, 9, '#5B3A1F', 0.4, 1.5);
    }

    // Title plate.
    panelPlate(g, {
      x: 30,
      y: 30,
      w: 648,
      h: 150,
      fill: 'rgba(231,216,188,0.93)',
      stroke: '#5B3A1F',
      lineWidth: 4,
      radius: 2,
    });
    text(g, '试板 A · 赭石绘图板', 56, 82, {
      font: '700 36px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: INK,
    });
    text(g, 'TEST PANEL A · OCHRE BOARD', 56, 116, {
      font: '700 20px Arial, sans-serif',
      fill: '#5B3A1F',
    });
    text(g, 'F1 机制样片 · 非时代美术 · slot 0', 56, 148, {
      font: '20px "Microsoft YaHei", "Noto Sans SC", sans-serif',
      fill: '#7A4E27',
    });
    text(g, 'PAPER  /  OCHRE  /  HAND-DRAWN TEST MARKS', PANEL_WIDTH - 30, 62, {
      font: '15px Consolas, monospace',
      fill: '#7A4E27',
      align: 'right',
      alpha: 0.8,
    });
    text(g, 'GROUND_Y 840 · FLAT', PANEL_WIDTH - 30, 84, {
      font: '15px Consolas, monospace',
      fill: '#7A4E27',
      align: 'right',
      alpha: 0.8,
    });
  },

  drawRider(g, pose) {
    drawTestRider(g, pose, riderStyle);
    drawTorsoHatching(g, pose);
  },

  drawForeground(g, ctx) {
    const localT = clampLocalT(ctx.localT);
    const tufts = [
      [225, 36, 'TEST-A:grass-1'],
      [495, 28, 'TEST-A:grass-2'],
      [1032, 32, 'TEST-A:grass-3'],
      [1269, 24, 'TEST-A:grass-4'],
    ];
    for (const [x, h, seed] of tufts) {
      drawGrass.call(ctx, g, x, this.overrides.groundYAt(x), h, seed);
    }
    const rand = ctx.prng('TEST-A:stones');
    g.save();
    for (let i = 0; i < 5; i++) {
      const x = 285 + rand() * 990;
      const y = GROUND_Y + 14 + rand() * 80;
      const r = 3 + rand() * 5;
      g.fillStyle = '#8B5A2B';
      g.globalAlpha = 0.32;
      g.beginPath();
      g.ellipse(x, y, r * 1.5, r, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // A quiet pulse tick on the ground line, tied to localT (no world effect).
    const pulse = 0.5 + 0.5 * Math.cos((localT / 8) * Math.PI * 2);
    g.save();
    g.globalAlpha = 0.25 + pulse * 0.2;
    g.strokeStyle = '#5B3A1F';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(750, GROUND_Y + 22);
    g.lineTo(750, GROUND_Y + 22 + 10 + pulse * 8);
    g.stroke();
    g.restore();
  },
};
