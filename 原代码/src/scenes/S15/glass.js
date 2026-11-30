// S15 CRT glass, graticule, calibration burn-in and glass-front reflections.
// Pure drawing; no state. All coordinates are panel units.
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {hashUnit} from '../../kit/prng.js';
import {P, SCREEN, FONT_TECH} from './palette.js';
import {TAU, clamp01, smoothstep} from './mathx.js';
import {beamLines, beamDots, faintLine, L} from './trace.js';
import {syncFlash, retraceLevel} from './gag.js';

const TOP = SCREEN.top;
const BOT = SCREEN.bottom;

const GRAIN = Array.from({length: 230}, (_, i) => {
  const x = hashUnit('s15-grain-x', i) * PANEL_WIDTH;
  const y = TOP + 5 + hashUnit('s15-grain-y', i) * (BOT - TOP - 10);
  const hot = hashUnit('s15-grain-h', i) > 0.78;
  return {
    x,
    y,
    r: 0.45 + hashUnit('s15-grain-r', i) * (hot ? 1.35 : 0.85),
    a: 0.012 + hashUnit('s15-grain-a', i) * (hot ? 0.06 : 0.035),
    hot,
  };
});

const DUST = Array.from({length: 7}, (_, i) => ({
  x: hashUnit('s15-dust-x', i) * PANEL_WIDTH,
  y: TOP + 20 + hashUnit('s15-dust-y', i) * (BOT - TOP - 40),
  r: 1.2 + hashUnit('s15-dust-r', i) * 1.8,
  a: 0.04 + hashUnit('s15-dust-a', i) * 0.05,
}));

export function glassPath(g, inset = 0) {
  const l = inset;
  const t = TOP + inset;
  const r = PANEL_WIDTH - inset;
  const b = BOT - inset;
  const rr = Math.max(0, SCREEN.glassRadius - inset * 1.5);
  g.beginPath();
  g.moveTo(l, t + rr);
  g.quadraticCurveTo(l, t, l + rr, t);
  g.lineTo(r - rr, t);
  g.quadraticCurveTo(r, t, r, t + rr);
  g.lineTo(r, b);
  g.lineTo(l, b);
  g.closePath();
}

function clipGlass(g, inset = 0) {
  g.beginPath();
  glassPath(g, inset);
  g.clip();
}

export function drawGlass(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  g.save();
  g.fillStyle = P.metalDark;
  g.fillRect(0, 0, PANEL_WIDTH, 1000);
  clipGlass(g, 0);

  // 1) P1 phosphor base: deep green-black, a little brighter at the centre.
  const base = g.createLinearGradient(0, TOP, 0, BOT);
  base.addColorStop(0, '#010302');
  base.addColorStop(0.16, '#031009');
  base.addColorStop(0.52, '#06170E');
  base.addColorStop(0.84, '#020806');
  base.addColorStop(1, '#010301');
  g.fillStyle = base;
  g.fillRect(0, TOP, PANEL_WIDTH, BOT - TOP);

  const centre = g.createRadialGradient(750, 515, 30, 750, 515, 860);
  centre.addColorStop(0, 'rgba(28,112,64,0.30)');
  centre.addColorStop(0.38, 'rgba(14,62,35,0.16)');
  centre.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = centre;
  g.fillRect(0, TOP, PANEL_WIDTH, BOT - TOP);

  // 2) A faint phosphor wash along the baseline, where the beam writes most.
  const low = g.createLinearGradient(0, 710, 0, 862);
  low.addColorStop(0, 'rgba(0,0,0,0)');
  low.addColorStop(0.55, 'rgba(25,104,56,0.055)');
  low.addColorStop(1, 'rgba(38,150,80,0.10)');
  g.fillStyle = low;
  g.fillRect(0, 710, PANEL_WIDTH, 152);

  // 3) Vignette and curved-glass edge shading.
  const vig = g.createRadialGradient(750, 470, 210, 750, 470, 1010);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.58, 'rgba(0,0,0,0.10)');
  vig.addColorStop(0.88, 'rgba(0,0,0,0.42)');
  vig.addColorStop(1, 'rgba(0,0,0,0.68)');
  g.fillStyle = vig;
  g.fillRect(0, TOP, PANEL_WIDTH, BOT - TOP);

  const topShade = g.createLinearGradient(0, TOP, 0, TOP + 70);
  topShade.addColorStop(0, 'rgba(0,0,0,0.62)');
  topShade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = topShade;
  g.fillRect(0, TOP, PANEL_WIDTH, 70);

  const sideL = g.createLinearGradient(0, 0, 54, 0);
  sideL.addColorStop(0, 'rgba(0,0,0,0.52)');
  sideL.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sideL;
  g.fillRect(0, TOP, 54, BOT - TOP);
  const sideR = g.createLinearGradient(PANEL_WIDTH, 0, PANEL_WIDTH - 54, 0);
  sideR.addColorStop(0, 'rgba(0,0,0,0.52)');
  sideR.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sideR;
  g.fillRect(PANEL_WIDTH - 54, TOP, 54, BOT - TOP);

  // 4) Scanlines: a 3.6 u raster, darker than the phosphor.
  g.fillStyle = 'rgba(0,4,2,0.26)';
  for (let y = TOP + 2; y < BOT; y += 3.6) {
    g.fillRect(0, y, PANEL_WIDTH, 0.9);
  }

  // 5) Slow refresh band travelling down the tube.
  const bandY = TOP + 24 + ((lt * 86) % (BOT - TOP - 90));
  const band = g.createLinearGradient(0, bandY, 0, bandY + 74);
  band.addColorStop(0, 'rgba(0,0,0,0)');
  band.addColorStop(0.5, 'rgba(96,255,152,0.030)');
  band.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = band;
  g.fillRect(0, bandY, PANEL_WIDTH, 74);
  g.restore();

  // 6) Static phosphor grain / dust. Seeded once at module load.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const s of GRAIN) {
    g.globalAlpha = s.a;
    g.fillStyle = s.hot ? '#D8FFE0' : '#54F58C';
    g.fillRect(s.x, s.y, s.r, s.r);
  }
  for (const d of DUST) {
    g.globalAlpha = d.a;
    g.fillStyle = '#E8FFEE';
    g.beginPath();
    g.arc(d.x, d.y, d.r, 0, TAU);
    g.fill();
  }
  g.restore();

  // 7) Burned-in traces from previous measurements (very faint, static).
  const oldL = [];
  for (let i = 0; i <= 120; i++) {
    const u = (i / 120) * TAU * 2.7;
    oldL.push({x: 1080 + 126 * Math.sin(3 * u + 0.4), y: 306 + 86 * Math.sin(2 * u + 0.7)});
  }
  faintLine(g, oldL, {color: '#3FCB78', width: 0.9, alpha: 0.032, blur: 1});
  const oldBox = [];
  for (let i = 0; i <= 26; i++) {
    const x = 86 + (i / 26) * 390;
    const y = 214 + (i % 2 === 0 ? -24 : 24);
    oldBox.push({x, y});
  }
  faintLine(g, oldBox, {color: '#36A866', width: 1.0, alpha: 0.045, blur: 0});
  faintLine(g, [
    {x: 86, y: 196}, {x: 86, y: 238}, {x: 476, y: 238}, {x: 476, y: 196},
  ], {color: '#36A866', width: 0.9, alpha: 0.03});

  // 8) Glass reflections: a soft diagonal band and a top arc.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const sheen = g.createLinearGradient(60, 120, 640, 820);
  sheen.addColorStop(0, 'rgba(190,255,220,0)');
  sheen.addColorStop(0.35, 'rgba(190,255,220,0.022)');
  sheen.addColorStop(0.62, 'rgba(190,255,220,0.012)');
  sheen.addColorStop(1, 'rgba(190,255,220,0)');
  g.fillStyle = sheen;
  g.beginPath();
  g.moveTo(90, TOP);
  g.lineTo(330, TOP);
  g.lineTo(790, BOT);
  g.lineTo(550, BOT);
  g.closePath();
  g.fill();
  const arc = g.createLinearGradient(0, TOP, 0, TOP + 120);
  arc.addColorStop(0, 'rgba(215,255,232,0.035)');
  arc.addColorStop(1, 'rgba(215,255,232,0)');
  g.strokeStyle = arc;
  g.lineWidth = 26;
  g.beginPath();
  g.ellipse(750, TOP + 62, 560, 66, 0, Math.PI * 1.04, Math.PI * 1.96);
  g.stroke();
  g.restore();

  g.restore();
}

function sampleGround(ctx, x) {
  const fn = ctx && ctx.groundYAt;
  if (typeof fn === 'function') {
    const y = Number(fn(x));
    return Number.isFinite(y) ? y : GROUND_Y;
  }
  return GROUND_Y;
}

function groundPoints(ctx, from = -24, to = PANEL_WIDTH + 24, step = 10) {
  const pts = [];
  for (let x = from; x <= to; x += step) pts.push({x, y: sampleGround(ctx, x)});
  return pts;
}

export function drawGraticule(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  const ret = retraceLevel(lt);
  g.save();
  clipGlass(g, 0);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'butt';
  g.lineJoin = 'miter';

  // Minor lines, one batched path.
  g.strokeStyle = P.graticuleMinor;
  g.lineWidth = 0.65;
  g.beginPath();
  for (let i = 0; i <= 10 * 5; i++) {
    if (i % 5 === 0) continue;
    const x = 30 + (i * 144) / 5;
    const bow = ((x - 750) / 750) * 2.8;
    g.moveTo(x, 120);
    g.quadraticCurveTo(x + bow, 480, x, 840);
  }
  for (let j = 0; j <= 6 * 5; j++) {
    if (j % 5 === 0) continue;
    const y = 120 + (j * 120) / 5;
    const bow = ((y - 480) / 360) * 1.8;
    g.moveTo(30, y);
    g.quadraticCurveTo(750, y + bow, 1470, y);
  }
  g.stroke();

  // Major grid: 10 columns x 6 rows, ground line is the bottom rule.
  g.strokeStyle = P.graticuleMajor;
  g.lineWidth = 0.95;
  g.shadowColor = '#3FCF7C';
  g.shadowBlur = 3.2;
  g.beginPath();
  for (let i = 0; i <= 10; i++) {
    const x = 30 + i * 144;
    const bow = ((x - 750) / 750) * 2.8;
    g.moveTo(x, 120);
    g.quadraticCurveTo(x + bow, 480, x, 840);
  }
  for (let j = 0; j <= 6; j++) {
    const y = 120 + j * 120;
    const bow = ((y - 480) / 360) * 1.8;
    g.moveTo(30, y);
    g.quadraticCurveTo(750, y + bow, 1470, y);
  }
  g.stroke();
  g.shadowBlur = 0;

  // Central axes and crosshair.
  g.strokeStyle = 'rgba(111,218,150,0.36)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(30, 480);
  g.quadraticCurveTo(750, 482, 1470, 480);
  g.moveTo(750, 120);
  g.quadraticCurveTo(752, 480, 750, 840);
  g.stroke();
  g.strokeStyle = 'rgba(150,255,180,0.30)';
  g.beginPath();
  g.moveTo(730, 480);
  g.lineTo(770, 480);
  g.moveTo(750, 460);
  g.lineTo(750, 500);
  g.stroke();
  g.beginPath();
  g.arc(750, 480, 4.2, 0, TAU);
  g.stroke();

  // Edge ticks.
  g.strokeStyle = 'rgba(112,208,146,0.38)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let j = 0; j <= 6 * 5; j++) {
    const y = 120 + (j * 120) / 5;
    const len = j % 5 === 0 ? 7 : 3.5;
    g.moveTo(30, y);
    g.lineTo(30 + len, y);
    g.moveTo(1470, y);
    g.lineTo(1470 - len, y);
  }
  for (let i = 0; i <= 10 * 5; i++) {
    const x = 30 + (i * 144) / 5;
    const len = i % 5 === 0 ? 7 : 3.5;
    g.moveTo(x, 840);
    g.lineTo(x, 840 - len);
  }
  g.stroke();

  // Scale numerals (measurement ticks, not captions).
  g.shadowBlur = 0;
  g.globalCompositeOperation = 'source-over';
  g.font = '15px ' + FONT_TECH;
  g.fillStyle = P.graticuleText;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 0; k <= 6; k++) {
    g.fillText(String(k), 18, 840 - k * 120);
  }
  for (let k = 0; k <= 10; k++) {
    g.fillText(String(k), 30 + k * 144, 849);
  }

  // Baseline: the actual ground curve, drawn as a bright beam.
  g.globalCompositeOperation = 'lighter';
  const ground = groundPoints(ctx);
  const boost = 1 + 0.55 * ret + 0.25 * syncFlash(lt);
  const glowY = 840;
  g.save();
  g.translate(750, glowY);
  g.scale(1, 0.085);
  const bg = g.createRadialGradient(0, 0, 10, 0, 0, 760);
  bg.addColorStop(0, 'rgba(98,255,150,0.16)');
  bg.addColorStop(0.5, 'rgba(64,210,110,0.06)');
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(0, 0, 760, 0, TAU);
  g.fill();
  g.restore();

  beamLines(g, [L(ground)], {
    color: '#7CFFB0',
    width: 1.75,
    alpha: clamp01(0.82 * boost),
    hot: '#F4FFE8',
    flicker: 1,
  });
  // A faint mains hum riding just above the axis.
  const hum = ground.map((p, i) => ({
    x: p.x,
    y: p.y - 1.4 - 0.45 * Math.sin(i * 0.21 + lt * 8.4),
  }));
  faintLine(g, hum, {color: '#6BFF9C', width: 0.7, alpha: 0.18, blur: 2});

  // Baseline end markers.
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(150,255,180,0.62)';
  g.beginPath();
  g.moveTo(36, 828);
  g.lineTo(46, 828);
  g.lineTo(41, 836);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(1464, 828);
  g.lineTo(1454, 828);
  g.lineTo(1459, 836);
  g.closePath();
  g.fill();

  // Retrace: a single bright time-base line when the scope locks again.
  if (ret > 0.01) {
    g.globalAlpha = 0.45 * ret;
    g.strokeStyle = '#EAFFE2';
    g.lineWidth = 1.2;
    g.shadowColor = '#B8FFC8';
    g.shadowBlur = 18;
    g.beginPath();
    g.moveTo(30, 840);
    g.lineTo(1470, 840);
    g.stroke();
  }

  g.restore();
}

function sinePoints(x0, x1, y, amp, cycles, phase = 0) {
  const n = 72;
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    out.push({
      x: x0 + (x1 - x0) * u,
      y: y + amp * Math.sin(cycles * TAU * u + phase),
    });
  }
  return out;
}

export function drawStaticSignals(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  g.save();
  clipGlass(g, 0);
  // Square-wave calibration signal at upper left.
  const sq = [];
  for (let i = 0; i <= 24; i++) {
    const x = 86 + (i / 24) * 390;
    const y = 214 + (i % 2 === 0 ? -24 : 24);
    sq.push({x, y});
  }
  faintLine(g, sq, {color: '#44D982', width: 0.95, alpha: 0.18, blur: 1});
  // Sine at upper right.
  faintLine(g, sinePoints(980, 1420, 300, 22, 2.5, 0.4), {
    color: '#41C77A', width: 0.9, alpha: 0.14, blur: 1,
  });
  // Damped ringing at mid left.
  const damp = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    damp.push({x: 104 + u * 330, y: 382 + Math.sin(u * 17 + 0.6) * 18 * Math.exp(-u * 2.4)});
  }
  faintLine(g, damp, {color: '#3DBB74', width: 0.85, alpha: 0.12, blur: 0});
  // Two burned-in Lissajous ghosts.
  const liss = [];
  for (let i = 0; i <= 150; i++) {
    const u = (i / 150) * TAU;
    liss.push({x: 1092 + 118 * Math.sin(5 * u + 0.3), y: 300 + 76 * Math.sin(4 * u + 0.9)});
  }
  faintLine(g, liss, {color: '#3FD277', width: 0.75, alpha: 0.05, blur: 0});
  // Tiny alignment crosses.
  for (const p of [{x: 334, y: 480}, {x: 750, y: 300}, {x: 1180, y: 480}]) {
    faintLine(g, [{x: p.x - 5, y: p.y}, {x: p.x + 5, y: p.y}], {
      color: '#54E08E', width: 0.7, alpha: 0.13,
    });
    faintLine(g, [{x: p.x, y: p.y - 5}, {x: p.x, y: p.y + 5}], {
      color: '#54E08E', width: 0.7, alpha: 0.13,
    });
  }
  // A faint trigger chevron on the baseline.
  faintLine(g, [
    {x: 720, y: 852}, {x: 750, y: 844}, {x: 780, y: 852},
  ], {color: '#6BFF9C', width: 0.9, alpha: 0.25});
  // Very slow phase drift keeps the burn-in from feeling like a static texture.
  void lt;
  g.restore();
}

export function drawSyncFlash(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  const s = syncFlash(lt);
  if (s <= 0.01) return;
  g.save();
  clipGlass(g, 0);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(90,255,145,' + (0.045 * s).toFixed(4) + ')';
  g.fillRect(0, 96, PANEL_WIDTH, 762);
  g.strokeStyle = 'rgba(225,255,225,' + (0.65 * s).toFixed(4) + ')';
  g.lineWidth = 1.4;
  g.shadowColor = '#B8FFD0';
  g.shadowBlur = 20;
  g.beginPath();
  g.moveTo(20, 430);
  g.lineTo(1480, 430);
  g.stroke();
  g.restore();
}

export function drawGlassFront(g, ctx) {
  g.save();
  clipGlass(g, 0);
  // Soft vignette in front of the phosphor, to seat the glass in its socket.
  const vig = g.createRadialGradient(750, 470, 340, 750, 470, 1040);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  g.fillStyle = vig;
  g.fillRect(0, TOP, PANEL_WIDTH, BOT - TOP);

  // A low diagonal reflection and a top curved arc, both very restrained.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const band = g.createLinearGradient(860, 96, 1180, 860);
  band.addColorStop(0, 'rgba(200,255,226,0)');
  band.addColorStop(0.45, 'rgba(200,255,226,0.018)');
  band.addColorStop(1, 'rgba(200,255,226,0)');
  g.fillStyle = band;
  g.beginPath();
  g.moveTo(860, 96);
  g.lineTo(1000, 96);
  g.lineTo(1260, 858);
  g.lineTo(1120, 858);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(232,255,238,0.08)';
  g.lineWidth = 1.1;
  g.beginPath();
  g.ellipse(750, 66, 520, 30, 0, Math.PI * 1.04, Math.PI * 1.96);
  g.stroke();
  g.restore();

  // A few dust motes sitting on the outside of the glass.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const d of DUST) {
    g.globalAlpha = d.a * 1.8;
    g.fillStyle = '#E9FFEF';
    g.beginPath();
    g.arc(d.x + 3, d.y - 2, d.r * 0.75, 0, TAU);
    g.fill();
  }
  g.restore();
  g.restore();
}

export {TOP, BOT};
