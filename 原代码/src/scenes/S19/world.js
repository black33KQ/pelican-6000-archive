// S19 · the night runway behind (and inside) the phone.
//
// One continuous world is drawn full-bleed first. The phone screen is a window
// onto it; the two 468 u mattes dim it down to a "dark surround". Nothing here
// knows about time except the deterministic neon flicker and the dust drift.
import {C, L} from './palette.js';
import {TAU, hash01} from './mathx.js';
import {circle, line, linGrad, radGrad} from './draw.js';

// --- deterministic skyline -------------------------------------------------
const FAR_CITY = Object.freeze(Array.from({length: 18}, (_, i) => {
  const h = hash01(i, 11);
  const w = 52 + h * 46;
  return {
    x: i * 88 + (hash01(i, 12) - 0.5) * 24,
    w,
    top: L.horizonY - (150 + hash01(i, 13) * 290),
    lit: hash01(i, 15),
  };
}));

const NEAR_CITY = Object.freeze(Array.from({length: 12}, (_, i) => {
  const h = hash01(i, 21);
  return {
    x: i * 132 + (hash01(i, 22) - 0.5) * 30,
    w: 84 + h * 46,
    top: L.horizonY - (58 + hash01(i, 23) * 140),
    lit: hash01(i, 25),
  };
}));

// Abstract light fixtures only: no glyph can be mistaken for a letter or a logo.
const SIGNS = Object.freeze([
  Object.freeze({x: 208, y: 612, w: 52, h: 78, kind: 'tubes', color: C.pink}),
  Object.freeze({x: 386, y: 556, w: 42, h: 42, kind: 'ring', color: C.cyan}),
  Object.freeze({x: 520, y: 604, w: 54, h: 58, kind: 'dots', color: C.cyan}),
  Object.freeze({x: 676, y: 566, w: 70, h: 26, kind: 'pill', color: C.gold}),
  Object.freeze({x: 812, y: 618, w: 46, h: 62, kind: 'ladder', color: C.pink}),
  Object.freeze({x: 944, y: 556, w: 36, h: 70, kind: 'tubes', color: C.cyan}),
  Object.freeze({x: 1186, y: 600, w: 46, h: 46, kind: 'ring', color: C.pink}),
  Object.freeze({x: 1378, y: 570, w: 60, h: 30, kind: 'ladder', color: C.pink}),
]);

const DUST = Object.freeze(Array.from({length: 52}, (_, i) => ({
  x: hash01(i, 31) * L.W,
  y: 120 + hash01(i, 32) * 640,
  r: 0.7 + hash01(i, 33) * 2.0,
  sp: 5 + hash01(i, 34) * 13,
  ph: hash01(i, 35) * TAU,
  warm: hash01(i, 36) > 0.55,
})));

const BOKEH = Object.freeze(Array.from({length: 9}, (_, i) => ({
  x: 80 + hash01(i, 41) * 1340,
  y: 120 + hash01(i, 42) * 460,
  r: 26 + hash01(i, 43) * 58,
  warm: hash01(i, 44) > 0.5,
  a: 0.03 + hash01(i, 45) * 0.05,
})));

function windowPaths(g, b, i, color, alpha, minHash) {
  const cols = Math.max(2, Math.floor(b.w / 17));
  const rows = Math.max(2, Math.floor((L.horizonY - b.top) / 24));
  const ww = 4.6;
  const wh = 6.8;
  g.beginPath();
  let any = false;
  for (let cx = 0; cx < cols; cx++) {
    for (let ry = 0; ry < rows; ry++) {
      const hv = hash01(i * 977 + cx * 31 + ry * 7, 51);
      if (hv < minHash) continue;
      const x = b.x + 6 + cx * ((b.w - 12) / cols);
      const y = b.top + 7 + ry * ((L.horizonY - b.top - 10) / rows);
      g.rect(x, y, ww, wh);
      any = true;
    }
  }
  if (!any) return false;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.fill();
  g.restore();
  return true;
}

function drawSky(g, localT) {
  g.fillStyle = linGrad(g, 0, 0, 0, L.horizonY, [
    [0, '#050411'],
    [0.4, '#0F0822'],
    [0.72, '#261036'],
    [0.9, '#44194A'],
    [1, '#6A2255'],
  ]);
  g.fillRect(0, 0, L.W, L.horizonY);

  // Aurora streaks: slow vertical veils over the skyline.
  g.save();
  for (let i = 0; i < 4; i++) {
    const x = 180 + i * 360 + Math.sin(localT * 0.4 + i) * 40;
    g.globalAlpha *= 0.1;
    g.fillStyle = linGrad(g, x, 180, x + 120, 700, [
      [0, 'rgba(120,90,255,0)'],
      [0.45, i % 2 === 0 ? 'rgba(255,62,154,0.35)' : 'rgba(79,232,255,0.30)'],
      [1, 'rgba(120,90,255,0)'],
    ]);
    g.beginPath();
    g.moveTo(x + 60, 120);
    g.lineTo(x + 180, 120);
    g.lineTo(x + 90, 720);
    g.lineTo(x - 20, 720);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Horizon bloom: the city's own light bouncing in the haze.
  g.save();
  g.globalAlpha *= 0.85;
  g.fillStyle = radGrad(g, 760, L.horizonY + 4, 0, 640, [
    [0, 'rgba(255,96,176,0.55)'],
    [0.3, 'rgba(190,60,180,0.26)'],
    [0.68, 'rgba(90,30,120,0.10)'],
    [1, 'rgba(20,0,40,0)'],
  ]);
  g.fillRect(0, 160, L.W, 640);
  g.restore();

  // Thin high haze bands.
  for (let i = 0; i < 7; i++) {
    const y = 240 + i * 58;
    g.save();
    g.globalAlpha *= 0.05 + i * 0.007;
    g.fillStyle = 'rgba(255,150,210,0.55)';
    g.fillRect(0, y, L.W, 1.2);
    g.restore();
  }

  // A hazy neon moon behind the skyline: the only quiet focal point in the sky.
  g.save();
  g.globalAlpha *= 0.75;
  g.fillStyle = radGrad(g, 762, 300, 0, 158, [
    [0, 'rgba(255,214,240,0.34)'],
    [0.2, 'rgba(255,150,210,0.22)'],
    [0.55, 'rgba(180,80,170,0.08)'],
    [1, 'rgba(120,40,160,0)'],
  ]);
  g.beginPath();
  g.arc(762, 300, 158, 0, TAU);
  g.fill();
  g.fillStyle = radGrad(g, 758, 294, 0, 66, [
    [0, 'rgba(255,250,253,0.92)'],
    [0.5, 'rgba(255,214,238,0.62)'],
    [0.82, 'rgba(255,160,214,0.22)'],
    [1, 'rgba(255,150,210,0)'],
  ]);
  g.beginPath();
  g.arc(758, 294, 66, 0, TAU);
  g.fill();
  g.restore();

  // Out-of-focus neon orbs, the "shallow focus" of the plate.
  for (let i = 0; i < BOKEH.length; i++) {
    const b = BOKEH[i];
    g.save();
    g.globalAlpha *= b.a;
    g.fillStyle = radGrad(g, b.x, b.y, 0, b.r, [
      [0, b.warm ? 'rgba(255,120,190,0.85)' : 'rgba(120,235,255,0.8)'],
      [0.72, b.warm ? 'rgba(255,90,160,0.35)' : 'rgba(90,210,240,0.3)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, TAU);
    g.fill();
    g.restore();
  }
}

function drawCity(g) {
  // Far row.
  for (let i = 0; i < FAR_CITY.length; i++) {
    const b = FAR_CITY[i];
    g.fillStyle = i % 7 === 3 ? '#0A1226' : i % 3 === 0 ? '#150A24' : '#0F071C';
    g.fillRect(b.x, b.top, b.w, L.horizonY - b.top + 4);
    if (b.lit > 0.5) {
      g.save();
      g.globalAlpha *= 0.5;
      g.fillStyle = b.lit > 0.78 ? C.pink : C.violet;
      g.fillRect(b.x + 2, b.top - 1.4, b.w - 4, 1.4);
      g.restore();
    }
  }
  for (let i = 0; i < FAR_CITY.length; i++) {
    if (FAR_CITY[i].lit < 0.34) continue;
    windowPaths(g, FAR_CITY[i], i + 40, 'rgba(255,206,150,0.9)', 0.62, 0.44);
  }
  for (let i = 0; i < FAR_CITY.length; i++) {
    if (FAR_CITY[i].lit < 0.5) continue;
    windowPaths(g, FAR_CITY[i], i + 80, 'rgba(130,238,255,0.9)', 0.5, 0.62);
  }

  // Near row: darker, in front.
  for (let i = 0; i < NEAR_CITY.length; i++) {
    const b = NEAR_CITY[i];
    g.fillStyle = '#080312';
    g.fillRect(b.x, b.top, b.w, L.horizonY - b.top + 6);
    g.save();
    g.globalAlpha *= 0.45;
    g.fillStyle = '#391456';
    g.fillRect(b.x, b.top, 1.5, L.horizonY - b.top + 6);
    g.fillRect(b.x, b.top, b.w, 1.2);
    g.restore();
  }
  for (let i = 0; i < NEAR_CITY.length; i++) {
    if (NEAR_CITY[i].lit < 0.3) continue;
    windowPaths(g, NEAR_CITY[i], i + 120, 'rgba(255,150,200,0.85)', 0.42, 0.58);
  }

  // Antennae + aircraft lights.
  for (let i = 0; i < FAR_CITY.length; i += 4) {
    const b = FAR_CITY[i];
    const ax = b.x + b.w * 0.5;
    line(g, {x: ax, y: b.top}, {x: ax, y: b.top - 28}, {stroke: '#33194A', lw: 1.4});
    circle(g, {x: ax, y: b.top - 29}, 1.8, {fill: i % 8 === 0 ? C.pink : C.cyan, alpha: 0.75});
  }
}

function drawSign(g, s, localT, i) {
  const flick = 0.72 + 0.28 * Math.sin(localT * (7 + i * 1.7) + i * 2.1);
  const a = 0.6 + 0.4 * flick;
  g.save();
  g.translate(s.x, s.y);
  g.globalAlpha *= a;

  g.save();
  g.globalAlpha *= 0.45;
  g.fillStyle = radGrad(g, 0, 0, 0, Math.max(s.w, s.h) * 1.05, [
    [0, s.color],
    [0.4, 'rgba(255,62,154,0.12)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.beginPath();
  g.arc(0, 0, Math.max(s.w, s.h) * 1.05, 0, TAU);
  g.fill();
  g.restore();

  g.strokeStyle = s.color;
  g.fillStyle = s.color;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  if (s.kind === 'tubes') {
    const n = 4;
    for (let k = 0; k < n; k++) {
      const bx = -s.w * 0.36 + k * (s.w * 0.24);
      const hh = s.h * (0.34 + 0.2 * Math.sin(k * 1.7 + 0.6) + 0.12);
      g.beginPath();
      g.moveTo(bx, s.h * 0.42);
      g.lineTo(bx, s.h * 0.42 - hh);
      g.stroke();
    }
    g.beginPath();
    g.arc(s.w * 0.18, -s.h * 0.18, 2.2, 0, TAU);
    g.fill();
  } else if (s.kind === 'ring') {
    g.beginPath();
    g.arc(0, 0, s.w * 0.42, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s.w * 0.2, 0, TAU);
    g.stroke();
    g.globalAlpha *= 0.8;
    g.beginPath();
    g.arc(0, 0, 2.2, 0, TAU);
    g.fill();
  } else if (s.kind === 'pill') {
    const rx = s.w * 0.5;
    const ry = s.h * 0.34;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-rx + ry, -ry);
    g.lineTo(rx - ry, -ry);
    g.quadraticCurveTo(rx, -ry, rx, 0);
    g.quadraticCurveTo(rx, ry, rx - ry, ry);
    g.lineTo(-rx + ry, ry);
    g.quadraticCurveTo(-rx, ry, -rx, 0);
    g.quadraticCurveTo(-rx, -ry, -rx + ry, -ry);
    g.stroke();
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(-14 + k * 14, 0, 2.1, 0, TAU);
      g.fill();
    }
  } else if (s.kind === 'ladder') {
    for (let k = 0; k < 4; k++) {
      const w = s.w * (0.34 + 0.14 * (k % 2));
      g.beginPath();
      g.moveTo(-w * 0.5, -s.h * 0.3 + k * (s.h * 0.2));
      g.lineTo(w * 0.5, -s.h * 0.3 + k * (s.h * 0.2));
      g.stroke();
    }
  } else {
    for (let cx = 0; cx < 3; cx++) {
      for (let cy = 0; cy < 3; cy++) {
        g.globalAlpha *= 1;
        g.beginPath();
        g.arc(-s.w * 0.28 + cx * (s.w * 0.28), -s.h * 0.28 + cy * (s.h * 0.28), 2.0, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
}

function drawFloor(g, localT) {
  g.fillStyle = linGrad(g, 0, L.horizonY, 0, 1000, [
    [0, '#4A1A55'],
    [0.14, '#2A0E3C'],
    [0.42, '#150A24'],
    [0.72, '#0A0514'],
    [1, '#04030A'],
  ]);
  g.fillRect(0, L.horizonY, L.W, 1000 - L.horizonY);

  // Bright horizon seam: the far end of the runway.
  g.save();
  g.globalAlpha *= 0.8;
  g.fillStyle = linGrad(g, 0, 0, L.W, 0, [
    [0, 'rgba(255,96,176,0.10)'],
    [0.32, 'rgba(255,120,200,0.55)'],
    [0.55, 'rgba(220,150,255,0.65)'],
    [0.78, 'rgba(255,120,200,0.55)'],
    [1, 'rgba(255,96,176,0.10)'],
  ]);
  g.fillRect(0, L.horizonY - 1.6, L.W, 3.2);
  g.restore();

  // Horizontal wet sheen, brighter near the horizon.
  for (let i = 0; i < 9; i++) {
    const y = L.horizonY + 6 + i * 24;
    g.save();
    g.globalAlpha *= Math.max(0.015, 0.10 - i * 0.009);
    g.fillStyle = i % 3 === 0 ? C.pink : i % 3 === 1 ? C.cyan : '#C29AFF';
    g.fillRect(0, y, L.W, 1.0 + i * 0.32);
    g.restore();
  }

  // Reflections of the signs: vertical smears fading down.
  for (let i = 0; i < SIGNS.length; i++) {
    const s = SIGNS[i];
    const w = s.w * (0.5 + 0.12 * (i % 3));
    g.save();
    g.globalAlpha *= 0.22;
    g.fillStyle = linGrad(g, 0, L.horizonY, 0, 980, [
      [0, s.color],
      [0.35, 'rgba(255,255,255,0.06)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.fillRect(s.x - w / 2, L.horizonY, w, 300);
    g.restore();
  }
  for (let i = 0; i < 12; i++) {
    const x = 60 + hash01(i, 71) * 1380;
    g.save();
    g.globalAlpha *= 0.06 + hash01(i, 72) * 0.07;
    g.fillStyle = i % 2 === 0 ? C.cyan : C.pink;
    g.fillRect(x, L.horizonY + 4, 1 + hash01(i, 73) * 2, 140 + hash01(i, 74) * 210);
    g.restore();
  }

  // Ground registration: a hairline at 840, brightest under the middle.
  g.save();
  g.fillStyle = linGrad(g, 0, 0, L.W, 0, [
    [0, 'rgba(79,232,255,0.03)'],
    [0.28, 'rgba(79,232,255,0.18)'],
    [0.5, 'rgba(140,255,217,0.34)'],
    [0.72, 'rgba(79,232,255,0.18)'],
    [1, 'rgba(79,232,255,0.03)'],
  ]);
  g.fillRect(0, L.groundY - 0.9, L.W, 1.8);
  g.globalAlpha *= 0.4;
  g.fillStyle = 'rgba(140,255,217,0.16)';
  g.fillRect(0, L.groundY - 4.2, L.W, 8.4);
  g.restore();

  // A wide pool of pink light where the stage is.
  g.save();
  g.globalAlpha *= 0.6;
  g.fillStyle = radGrad(g, 750, L.groundY, 40, 560, [
    [0, 'rgba(255,82,170,0.22)'],
    [0.5, 'rgba(170,50,150,0.09)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(100, 600, 1300, 400);
  g.restore();

  // Wet patches: long soft ellipses that read as standing water on the stage.
  for (let i = 0; i < 7; i++) {
    const wx = 60 + hash01(i, 81) * 1380;
    const wy = 742 + hash01(i, 82) * 120;
    const rx = 40 + hash01(i, 83) * 150;
    const ry = 2.4 + hash01(i, 84) * 6.5;
    g.save();
    g.globalAlpha *= 0.16;
    g.translate(wx, wy);
    g.scale(1, ry / rx);
    g.fillStyle = radGrad(g, 0, 0, 0, rx, [
      [0, i % 2 === 0 ? 'rgba(255,150,210,0.7)' : 'rgba(140,240,255,0.7)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.beginPath();
    g.arc(0, 0, rx, 0, TAU);
    g.fill();
    g.restore();
  }

  // Raking light beams from the top edge.
  for (let i = 0; i < 3; i++) {
    g.save();
    g.globalAlpha *= 0.05;
    g.fillStyle = linGrad(g, 300 + i * 420, 0, 500 + i * 420, 760, [
      [0, 'rgba(255,190,240,0.7)'],
      [1, 'rgba(255,190,240,0)'],
    ]);
    g.beginPath();
    g.moveTo(260 + i * 430, 0);
    g.lineTo(360 + i * 430, 0);
    g.lineTo(620 + i * 430, 780);
    g.lineTo(470 + i * 430, 780);
    g.closePath();
    g.fill();
    g.restore();
  }
}

function drawDust(g, localT) {
  g.save();
  for (let i = 0; i < DUST.length; i++) {
    const d = DUST[i];
    const y = d.y + Math.sin(localT * 0.5 + d.ph) * 8 - ((localT * d.sp) % 34);
    const x = d.x + Math.sin(localT * 0.35 + d.ph) * 5;
    g.globalAlpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(localT * 2.1 + d.ph));
    g.fillStyle = d.warm ? 'rgba(255,206,164,0.95)' : 'rgba(150,240,255,0.95)';
    g.beginPath();
    g.arc(x, y, d.r, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** The full-bleed world. Drawn once, under the matte and the phone. */
export function drawWorld(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  drawSky(g, t);
  drawCity(g);
  for (let i = 0; i < SIGNS.length; i++) drawSign(g, SIGNS[i], t, i);
  drawFloor(g, t);
  drawDust(g, t);
  // Low atmospheric haze over the floor edge.
  g.save();
  g.globalAlpha *= 0.55;
  g.fillStyle = linGrad(g, 0, 700, 0, 880, [
    [0, 'rgba(255,130,205,0.14)'],
    [0.5, 'rgba(90,36,100,0.05)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(0, 700, L.W, 180);
  g.restore();
  return 'S19-world';
}

export default drawWorld;
