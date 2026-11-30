// S15 · T-1415 cross-frame intake.
//
// The other half of the seam-15 hand-off: the charge that leaves S14's
// silver-nitrate frame at t = 117.000 s arrives on this plate as a phosphor
// surge on the left glass edge. Seven filament stubs enter at the same rail
// heights S14 uses (226..838), the 840 baseline runs hot from x=0, and the
// metal bezel lips at the left corner pick up a green key light, so the
// instrument reads as the thing the silver image is plugged into.
//
// The physical cut is untouched (the stage's gutter + gold edges stay on top of
// both plates). Everything here is additive light on the left 140 units only:
// no rig change, no geometry, no text. Pure function of localT.
import {PANEL_WIDTH} from '../../kit/constants.js';
import {TAU, clamp01, smoothstep} from './mathx.js';
import {P, SCREEN} from './palette.js';
import {beamLines, beamDots, L} from './trace.js';
import {glassPath} from './glass.js';

/** Mirror of src/scenes/S14/conduit.js RAIL_Y (F4-06 forbids cross-scene imports). */
export const RAIL_Y = Object.freeze([226, 330, 438, 548, 660, 764, 838]);

const TOP = SCREEN.top;
const BOT = SCREEN.bottom;
const RAIL_X = 5.0;

const sstep = (a, b, x) => smoothstep((x - a) / (b - a));

/**
 * Intake envelope: a faint "listening" glow while S14's charge builds up
 * (localT < 0), a fast but continuous ignition just after the beat, then a short
 * phosphor residual that is gone by localT 2.0. intakeWeight() is the gamma
 * used by the paint, so the pre-beat glow stays almost invisible.
 */
export function intakeAt(localT) {
  const t = Number.isFinite(localT) ? localT : 1.5;
  const pre = 0.13 * sstep(-1.15, -0.10, t) * (1 - sstep(-0.02, 0.07, t));
  const hit = sstep(-0.045, 0.085, t) * (1 - sstep(0.26, 0.98, t));
  const res = 0.10 * (1 - sstep(0.9, 2.0, t));
  return clamp01(pre + hit + res);
}

/** Paint weight: deliberately steeper than the envelope. */
export function intakeWeight(localT) {
  return Math.pow(intakeAt(localT), 1.6);
}

function railPoints(t, W) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const y = TOP + 26 + (BOT - TOP - 40) * u;
    const x = RAIL_X + Math.sin(t * 5.6 + u * 7.2) * (0.4 + 0.7 * W) + Math.sin(t * 13.1 + u * 2.1) * 0.26;
    pts.push({x, y});
  }
  return pts;
}

function stubPoints(y, t, phase, reach) {
  const pts = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    const x = -2 + reach * u;
    const yy = y + Math.sin(t * 5.9 + phase + u * 3.7) * (6.2 * u) + Math.sin(t * 12.0 + phase * 2.1 + u * 6.4) * (1.4 * u);
    pts.push({x, y: yy});
  }
  return pts;
}

export function drawIntake(g, ctx) {
  const t = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  const W = intakeWeight(t);
  if (W < 0.008) return 0;

  g.save();
  glassPath(g, 0);
  g.clip();

  // 1) Soft phosphor wash on the left glass: the tube is being driven harder.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const wash = g.createLinearGradient(0, 0, 132, 0);
  wash.addColorStop(0, 'rgba(96,255,150,' + (0.085 * W).toFixed(4) + ')');
  wash.addColorStop(0.32, 'rgba(86,245,140,' + (0.038 * W).toFixed(4) + ')');
  wash.addColorStop(1, 'rgba(80,230,132,0)');
  g.fillStyle = wash;
  g.fillRect(0, TOP, 136, BOT - TOP);
  const pool = g.createRadialGradient(2, 596, 6, 2, 596, 250);
  pool.addColorStop(0, 'rgba(150,255,186,' + (0.06 * W).toFixed(4) + ')');
  pool.addColorStop(0.5, 'rgba(90,250,150,' + (0.026 * W).toFixed(4) + ')');
  pool.addColorStop(1, 'rgba(80,230,136,0)');
  g.fillStyle = pool;
  g.fillRect(0, 320, 260, 580);
  g.restore();

  // 2) The rail: a broken chain of phosphor segments just inside the black
  //    frame border. A faint continuous glow plus five hot segments and beads,
  //    so it reads as a charge running on the tube edge, not a neon tube.
  const rail = railPoints(t, W);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const glow = g.createLinearGradient(0, TOP + 20, 0, BOT - 10);
  glow.addColorStop(0, 'rgba(150,255,190,0)');
  glow.addColorStop(0.16, 'rgba(150,255,190,' + (0.16 * W).toFixed(4) + ')');
  glow.addColorStop(0.62, 'rgba(190,255,210,' + (0.24 * W).toFixed(4) + ')');
  glow.addColorStop(0.94, 'rgba(150,255,190,' + (0.14 * W).toFixed(4) + ')');
  glow.addColorStop(1, 'rgba(150,255,190,0)');
  g.strokeStyle = glow;
  g.shadowColor = '#8CFFB4';
  g.shadowBlur = 16;
  g.lineWidth = 1.7;
  g.globalAlpha = 0.5 * W + 0.06;
  g.beginPath();
  g.moveTo(rail[0].x, rail[0].y);
  for (let i = 1; i < rail.length; i++) g.lineTo(rail[i].x, rail[i].y);
  g.stroke();
  g.restore();

  const SEGMENTS = [
    [TOP + 40, TOP + 168],
    [TOP + 204, TOP + 300],
    [TOP + 344, TOP + 430],
    [TOP + 486, TOP + 566],
    [TOP + 626, TOP + 700],
    [TOP + 748, BOT - 20],
  ];
  for (let s = 0; s < SEGMENTS.length; s++) {
    const y0 = SEGMENTS[s][0];
    const y1 = SEGMENTS[s][1];
    const x0 = RAIL_X + Math.sin(t * 5.4 + s * 1.7) * 0.45;
    const x1 = RAIL_X + Math.sin(t * 6.1 + s * 1.7 + 0.6) * 0.45;
    const seg = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      seg.push({x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u});
    }
    beamLines(g, [L(seg, false)], {
      color: '#A8FFC4',
      width: 0.78 + 0.34 * ((s * 5) % 3) / 2,
      alpha: (0.07 + 0.4 * W) * (0.72 + 0.28 * Math.sin(t * 6.2 + s * 1.9)),
      hot: '#F2FFE6',
      flicker: 1,
    });
  }
  beamDots(g, [226, 330, 548, 764, 838].map((y, i) => ({x: RAIL_X + Math.sin(t * 5.0 + i) * 0.5, y})), {
    color: '#E6FFD2', hot: '#FFFFFF', r: 1.05, alpha: (0.06 + 0.34 * W) * 0.9, blur: 12,
  });
  // Contact flares: the four heights where S14's arcs land on its frame are
  // mirrored here as phosphor sockets on the glass edge (RAIL_Y indexes 1/3/5/6),
  // plus the two glass corners.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const y of [TOP + 34, BOT - 14, ...([RAIL_Y[1], RAIL_Y[3], RAIL_Y[5], RAIL_Y[6]])]) {
    const flare = g.createRadialGradient(RAIL_X, y, 0.5, RAIL_X, y, 22);
    flare.addColorStop(0, 'rgba(226,255,230,' + (0.28 * W).toFixed(4) + ')');
    flare.addColorStop(0.4, 'rgba(120,255,168,' + (0.09 * W).toFixed(4) + ')');
    flare.addColorStop(1, 'rgba(120,255,168,0)');
    g.fillStyle = flare;
    g.fillRect(0, y - 24, 30, 48);
  }
  g.restore();

  // 3) Seven filament stubs entering at S14's rail heights. Lengths vary so they
  //    do not line up as a second graticule.
  const reach = [30, 54, 38, 72, 44, 62, 26];
  const stubs = RAIL_Y.map((y, i) => L(stubPoints(y, t, i * 1.31, reach[i]), false));
  beamLines(g, stubs, {
    color: '#78FF9E',
    width: 0.95,
    alpha: (0.08 + 0.4 * W) * (0.55 + 0.45 * W),
    hot: '#F2FFE6',
    flicker: 0.92 + 0.08 * Math.sin(TAU * 2.6 * t + 0.6),
  });
  beamDots(g, RAIL_Y.map((y, i) => ({
    x: reach[i] - 3,
    y: y + Math.sin(t * 5.9 + i * 1.31 + 3.7) * 6.2,
  })), {color: '#C6FF86', hot: '#FFFFFF', r: 0.8, alpha: (0.05 + 0.26 * W), blur: 8});

  // 4) Baseline coupler: the current arrives along the 840 ground line, which
  //    is also the scope's baseline in the graticule.
  beamLines(g, [
    L([{x: -4, y: 840}, {x: 20, y: 840}, {x: 48, y: 839.3}, {x: 88, y: 840}, {x: 118, y: 840}], false),
  ], {
    color: '#C6FF86',
    width: 1.5,
    alpha: 0.16 + 0.5 * W,
    hot: '#FFFFFF',
    flicker: 1,
  });
  beamDots(g, [{x: 5, y: 840}], {color: '#E8FFD0', hot: '#FFFFFF', r: 1.5, alpha: 0.7 * W, blur: 13});

  // 5) Metal bezel lips pick up the charge at the left corners.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const lipTop = g.createLinearGradient(0, 0, 122, 0);
  lipTop.addColorStop(0, 'rgba(150,255,190,' + (0.18 * W).toFixed(4) + ')');
  lipTop.addColorStop(0.45, 'rgba(110,255,160,' + (0.055 * W).toFixed(4) + ')');
  lipTop.addColorStop(1, 'rgba(110,255,160,0)');
  g.fillStyle = lipTop;
  g.fillRect(0, TOP - 4.0, 122, 2.6);
  g.fillRect(0, BOT - 1.4, 122, 2.8);
  const cornerTop = g.createRadialGradient(2, TOP, 1, 2, TOP, 46);
  cornerTop.addColorStop(0, 'rgba(220,255,228,' + (0.22 * W).toFixed(4) + ')');
  cornerTop.addColorStop(1, 'rgba(120,255,170,0)');
  g.fillStyle = cornerTop;
  g.fillRect(0, TOP - 34, 80, 78);
  const cornerBot = g.createRadialGradient(2, BOT, 1, 2, BOT, 50);
  cornerBot.addColorStop(0, 'rgba(220,255,228,' + (0.16 * W).toFixed(4) + ')');
  cornerBot.addColorStop(1, 'rgba(120,255,170,0)');
  g.fillStyle = cornerBot;
  g.fillRect(0, BOT - 42, 82, 84);
  g.restore();

  // 6) A single charge comet runs down the rail on the beat (lt 0..0.52), then
  //    the rail is left with the residual glow.
  if (t >= -0.01 && t <= 0.54) {
    const u = clamp01((t + 0.01) / 0.51);
    const y = TOP + 74 + (BOT - TOP - 118) * u;
    const tail = Math.min(120, 22 + 190 * u);
    beamLines(g, [
      L([
        {x: RAIL_X + Math.sin(t * 9.0) * 0.6, y: Math.max(TOP + 30, y - tail)},
        {x: RAIL_X + Math.sin(t * 9.0 + 1.2) * 1.0, y: y - tail * 0.35},
        {x: RAIL_X + Math.sin(t * 9.0 + 2.0) * 0.7, y},
      ], false),
    ], {
      color: '#D8FFE0',
      width: 1.3,
      alpha: 0.5 * W * (1 - 0.3 * u),
      hot: '#FFFFFF',
      flicker: 1,
    });
    beamDots(g, [{x: RAIL_X, y}], {color: '#F2FFE8', hot: '#FFFFFF', r: 1.8, alpha: 0.85 * W, blur: 15});
  }

  // 7) Residual echo lines: three short ghost traces that keep the left edge
  //    "warm" after the intake has decayed (they vanish with the envelope).
  const echoY = [548, 660, 764];
  const echoes = echoY.map((y, i) => L([
    {x: 0, y: y + 2},
    {x: 9 + i * 3, y: y + Math.sin(t * 3.3 + i) * 1.1},
    {x: 18 + i * 5, y: y - 1.2},
  ], false));
  beamLines(g, echoes, {color: '#57F08B', width: 0.75, alpha: 0.05 + 0.16 * W, hot: null, flicker: 1});

  g.restore();
  return W;
}

export {PANEL_WIDTH, P};
