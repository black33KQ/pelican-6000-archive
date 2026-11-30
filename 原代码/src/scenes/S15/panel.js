// S15 instrument chassis: top bezel, front-panel strip, knobs, lamps, nameplate.
// Pure drawing. The title is the only Chinese text on the plate.
import {PANEL_WIDTH} from '../../kit/constants.js';
import {hashUnit} from '../../kit/prng.js';
import {P, SCREEN, FONT_TITLE, FONT_TECH} from './palette.js';
import {TAU, clamp01, polyCircle, quadPoints} from './mathx.js';
import {faintLine} from './trace.js';
import {knobAngle, lampLevel} from './gag.js';

const STRIP_Y = SCREEN.stripTop;

function roundedRect(g, x, y, w, h, r) {
  if (typeof g.roundRect === 'function') {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  } else {
    g.beginPath();
    g.rect(x, y, w, h);
  }
}

function metalGrad(g, x0, y0, x1, y1, hi, mid, lo) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, hi);
  gr.addColorStop(0.42, mid);
  gr.addColorStop(1, lo);
  return gr;
}

function drawScrew(g, x, y, r = 6.2, seed = 1) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  g.arc(x + 1.2, y + 1.6, r * 1.1, 0, TAU);
  g.fill();
  const rg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  rg.addColorStop(0, '#A7AD9C');
  rg.addColorStop(0.45, '#5A6054');
  rg.addColorStop(1, '#1A1C17');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 1;
  g.stroke();
  const a = hashUnit('s15-screw', seed, 3) * Math.PI;
  g.strokeStyle = 'rgba(8,9,7,0.9)';
  g.lineWidth = Math.max(1.1, r * 0.28);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - Math.cos(a) * r * 0.62, y - Math.sin(a) * r * 0.62);
  g.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
  g.stroke();
  g.strokeStyle = 'rgba(220,226,208,0.20)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.arc(x, y, r * 0.72, Math.PI * 1.08, Math.PI * 1.72);
  g.stroke();
  g.restore();
}

function drawBrushed(g, x, y, w, h, step = 3) {
  g.save();
  for (let yy = y + 1; yy < y + h; yy += step) {
    const a = 0.018 + hashUnit('s15-brush', Math.round(yy), Math.round(x)) * 0.026;
    g.strokeStyle = 'rgba(255,255,238,' + a.toFixed(3) + ')';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + w, yy);
    g.stroke();
  }
  g.restore();
}

function drawTopBezel(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  g.save();
  const gr = metalGrad(g, 0, 0, 0, 96, '#565B4A', '#30332A', '#171913');
  g.fillStyle = gr;
  g.fillRect(0, 0, PANEL_WIDTH, 96);
  drawBrushed(g, 0, 2, PANEL_WIDTH, 92, 3);

  // Top and bottom bevels.
  g.fillStyle = 'rgba(232,238,218,0.42)';
  g.fillRect(0, 0, PANEL_WIDTH, 1.8);
  g.fillStyle = 'rgba(0,0,0,0.58)';
  g.fillRect(0, 93, PANEL_WIDTH, 3);
  g.fillStyle = 'rgba(210,216,196,0.16)';
  g.fillRect(0, 90, PANEL_WIDTH, 1);
  g.fillStyle = 'rgba(160,168,150,0.18)';
  g.fillRect(0, 84, PANEL_WIDTH, 0.9);

  // Vent slots at left.
  for (let i = 0; i < 5; i++) {
    const x = 156 + i * 26;
    roundedRect(g, x, 34, 16, 28, 7);
    g.fillStyle = '#0A0B08';
    g.fill();
    g.strokeStyle = 'rgba(210,216,196,0.16)';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = 'rgba(160,168,150,0.12)';
    g.fillRect(x + 3, 37, 10, 1);
  }

  // Screws.
  for (const [i, x] of [62, 548, 932, 1434].entries()) {
    drawScrew(g, x, 48, 6.0, i + 7);
  }

  // Calibration plate (serial only; no English).
  roundedRect(g, 1116, 26, 144, 40, 3);
  g.fillStyle = '#181A14';
  g.fill();
  g.strokeStyle = 'rgba(200,163,91,0.34)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = 'rgba(200,163,91,0.55)';
  g.font = '15px ' + FONT_TECH;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('1957', 1188, 47);
  drawScrew(g, 1128, 46, 3.0, 21);
  drawScrew(g, 1248, 46, 3.0, 22);

  // Power jewel at right.
  const lv = clamp01(lampLevel(lt) * 0.85 + 0.18);
  g.fillStyle = '#1A1C16';
  g.beginPath();
  g.arc(1372, 48, 10.5, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(200,205,186,0.35)';
  g.lineWidth = 1.2;
  g.stroke();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const lr = g.createRadialGradient(1372, 48, 1, 1372, 48, 24);
  lr.addColorStop(0, 'rgba(255,220,180,' + (0.9 * lv).toFixed(3) + ')');
  lr.addColorStop(0.22, 'rgba(255,106,60,' + (0.7 * lv).toFixed(3) + ')');
  lr.addColorStop(1, 'rgba(255,106,60,0)');
  g.fillStyle = lr;
  g.beginPath();
  g.arc(1372, 48, 24, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,210,168,' + (0.85 * lv).toFixed(3) + ')';
  g.beginPath();
  g.arc(1370.5, 46.5, 4.4, 0, TAU);
  g.fill();
  g.restore();

  // Inner lip above the glass.
  const lip = g.createLinearGradient(0, 96, 0, 122);
  lip.addColorStop(0, 'rgba(0,0,0,0.72)');
  lip.addColorStop(0.4, 'rgba(0,0,0,0.32)');
  lip.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = lip;
  g.fillRect(0, 96, PANEL_WIDTH, 26);
  g.restore();
}

function drawIcon(g, kind, x, y) {
  g.save();
  g.strokeStyle = 'rgba(200,163,91,0.48)';
  g.lineWidth = 0.9;
  g.lineCap = 'round';
  g.beginPath();
  if (kind === 'sine') {
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const px = x - 14 + u * 28;
      const py = y - Math.sin(u * TAU * 1.5) * 5;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
  } else if (kind === 'square') {
    g.moveTo(x - 14, y + 5);
    g.lineTo(x - 14, y - 5);
    g.lineTo(x - 2, y - 5);
    g.lineTo(x - 2, y + 5);
    g.lineTo(x + 9, y + 5);
    g.lineTo(x + 9, y - 5);
    g.lineTo(x + 14, y - 5);
  } else if (kind === 'tri') {
    g.moveTo(x - 14, y + 5);
    g.lineTo(x - 3, y - 6);
    g.lineTo(x + 8, y + 5);
    g.lineTo(x + 14, y + 5);
  } else {
    for (let i = 0; i <= 30; i++) {
      const u = (i / 30) * TAU;
      const px = x + 13 * Math.sin(3 * u + 0.3);
      const py = y + 7 * Math.sin(2 * u + 0.7);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
  }
  g.stroke();
  g.restore();
}

function drawKnob(g, {x, y, r, angle, icon, fine = false, seed = 1}) {
  const skirt = r * (fine ? 1.36 : 1.3);
  g.save();
  // Cast shadow on the panel.
  g.fillStyle = 'rgba(0,0,0,0.52)';
  g.beginPath();
  g.ellipse(x + 2.5, y + r * 0.34, skirt * 1.08, skirt * 0.46, 0, 0, TAU);
  g.fill();

  // Metal skirt.
  const sg = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, skirt);
  sg.addColorStop(0, '#89907E');
  sg.addColorStop(0.32, '#555A4D');
  sg.addColorStop(0.75, '#262922');
  sg.addColorStop(1, '#0D0F0B');
  g.fillStyle = sg;
  g.beginPath();
  g.arc(x, y, skirt, 0, TAU);
  g.fill();

  // Scale ticks and fixed index.
  g.strokeStyle = 'rgba(232,236,216,0.46)';
  g.lineWidth = 0.85;
  g.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = -2.55 + (i / 20) * 5.1;
    const r0 = skirt * 0.93;
    const r1 = skirt * (i % 5 === 0 ? 1.08 : 1.02);
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  g.stroke();
  g.strokeStyle = 'rgba(255,106,60,0.85)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x, y - skirt * 1.08);
  g.lineTo(x, y - skirt * 1.2);
  g.stroke();

  // Knurled bakelite body.
  const bg = g.createRadialGradient(x - r * 0.42, y - r * 0.48, r * 0.08, x, y, r);
  bg.addColorStop(0, '#403A2E');
  bg.addColorStop(0.45, '#26231B');
  bg.addColorStop(0.9, '#0D0C09');
  bg.addColorStop(1, '#070705');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.65)';
  g.lineWidth = 1;
  g.stroke();

  // Knurl ridges.
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 1.0;
  g.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU;
    g.moveTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
    g.lineTo(x + Math.cos(a) * r * 0.995, y + Math.sin(a) * r * 0.995);
  }
  g.stroke();
  g.strokeStyle = 'rgba(210,210,186,0.10)';
  g.lineWidth = 0.7;
  g.beginPath();
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.5) / 15) * TAU;
    g.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    g.lineTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98);
  }
  g.stroke();

  // Recessed top face.
  const fg = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.05, x, y, r * 0.77);
  fg.addColorStop(0, '#3A3327');
  fg.addColorStop(0.7, '#1A1710');
  fg.addColorStop(1, '#0A0906');
  g.fillStyle = fg;
  g.beginPath();
  g.arc(x, y, r * 0.77, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(210,210,180,0.13)';
  g.lineWidth = 0.8;
  g.stroke();
  g.strokeStyle = 'rgba(230,235,210,0.16)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x, y, r * 0.7, Math.PI * 1.12, Math.PI * 1.68);
  g.stroke();

  // White pointer line.
  g.strokeStyle = 'rgba(245,240,215,0.92)';
  g.lineWidth = Math.max(1.4, r * 0.065);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + Math.cos(angle) * r * 0.18, y + Math.sin(angle) * r * 0.18);
  g.lineTo(x + Math.cos(angle) * r * 0.66, y + Math.sin(angle) * r * 0.66);
  g.stroke();
  g.fillStyle = 'rgba(245,240,215,0.95)';
  g.beginPath();
  g.arc(x, y, Math.max(1.5, r * 0.075), 0, TAU);
  g.fill();

  if (fine) {
    g.strokeStyle = 'rgba(255,106,60,0.9)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x, y, r * 0.9, -1.15, -0.86);
    g.stroke();
  }

  if (icon) drawIcon(g, icon, x, y - skirt - 16);
  void seed;
  g.restore();
}

function drawToggle(g, x, y, angle, seed) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(x + 1.5, y + 20, 18, 8, 0, 0, TAU);
  g.fill();
  roundedRect(g, x - 14, y - 10, 28, 40, 8);
  g.fillStyle = '#191B15';
  g.fill();
  g.strokeStyle = 'rgba(210,216,196,0.28)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#050604';
  roundedRect(g, x - 5, y + 2, 10, 22, 5);
  g.fill();
  const tipX = x + Math.sin(angle) * 23;
  const tipY = y + 8 - Math.cos(angle) * 23;
  g.strokeStyle = '#0A0B08';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y + 8);
  g.lineTo(tipX, tipY);
  g.stroke();
  g.strokeStyle = '#8C9182';
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(x, y + 8);
  g.lineTo(tipX, tipY);
  g.stroke();
  g.strokeStyle = 'rgba(235,240,215,0.42)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x - 1, y + 6);
  g.lineTo(tipX - 1, tipY);
  g.stroke();
  g.fillStyle = '#C63A24';
  g.beginPath();
  g.arc(tipX, tipY, 3.4, 0, TAU);
  g.fill();
  void seed;
  g.restore();
}

function drawLamp(g, x, y, level, r = 7) {
  g.save();
  g.fillStyle = '#11130E';
  g.beginPath();
  g.arc(x, y, r * 1.65, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(210,216,196,0.30)';
  g.lineWidth = 1;
  g.stroke();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 0.5, x, y, r * 4.6);
  gr.addColorStop(0, 'rgba(255,222,180,' + (0.85 * level).toFixed(3) + ')');
  gr.addColorStop(0.18, 'rgba(255,106,60,' + (0.7 * level).toFixed(3) + ')');
  gr.addColorStop(1, 'rgba(255,80,40,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r * 4.6, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,206,160,' + (0.9 * level).toFixed(3) + ')';
  g.beginPath();
  g.arc(x - 0.6, y - 0.8, r * 0.55, 0, TAU);
  g.fill();
  g.restore();
  g.restore();
}

function drawControlStrip(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  g.save();
  // Main strip body, starting just below the screen baseline.
  const gr = metalGrad(g, 0, STRIP_Y, 0, 1000, '#3D4036', '#25281F', '#10120D');
  g.fillStyle = gr;
  g.fillRect(0, STRIP_Y - 2, PANEL_WIDTH, 1000 - STRIP_Y + 2);
  drawBrushed(g, 0, STRIP_Y + 4, PANEL_WIDTH, 138, 3);

  // Phosphor light spilling over the metal lip just under the glass.
  const spill = g.createLinearGradient(0, STRIP_Y, 0, STRIP_Y + 58);
  spill.addColorStop(0, 'rgba(92,255,146,0.16)');
  spill.addColorStop(0.35, 'rgba(70,220,120,0.055)');
  spill.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = spill;
  g.fillRect(0, STRIP_Y, PANEL_WIDTH, 58);
  g.restore();

  // Top lip / shadow seating the glass.
  const lip = g.createLinearGradient(0, STRIP_Y - 4, 0, STRIP_Y + 18);
  lip.addColorStop(0, 'rgba(0,0,0,0.78)');
  lip.addColorStop(0.32, 'rgba(128,134,116,0.20)');
  lip.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  lip.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = lip;
  g.fillRect(0, STRIP_Y - 4, PANEL_WIDTH, 22);
  g.fillStyle = 'rgba(225,232,210,0.28)';
  g.fillRect(0, STRIP_Y + 2, PANEL_WIDTH, 1);
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, STRIP_Y + 4, PANEL_WIDTH, 2);

  // Engraved rule.
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.fillRect(528, 872, 1.0, 112);
  g.fillRect(530, 872, 0.6, 112);
  g.fillStyle = 'rgba(220,226,205,0.08)';
  g.fillRect(378, 884, 1048, 0.8);

  // Knobs.
  drawKnob(g, {x: 596, y: 932, r: 31, angle: -2.05 + 0.03 * Math.sin(lt * 0.8), icon: 'sine', seed: 1});
  drawKnob(g, {x: 690, y: 938, r: 20, angle: -1.1 + 0.02 * Math.sin(lt * 1.1), icon: 'square', seed: 2});
  drawKnob(g, {x: 758, y: 934, r: 20, angle: 2.25, icon: 'tri', seed: 3});
  drawKnob(g, {x: 838, y: 938, r: 16, angle: 0.42, icon: null, seed: 4});
  drawKnob(g, {x: 1234, y: 926, r: 30, angle: knobAngle(lt), icon: 'lissa', fine: true, seed: 5});

  // Toggles and lamp.
  drawToggle(g, 956, 924, -0.34, 1);
  drawToggle(g, 1012, 924, 0.52, 2);
  drawLamp(g, 1104, 924, lampLevel(lt), 7.2);

  // A calibration jack and a couple of panel screws.
  g.fillStyle = '#10120D';
  g.beginPath();
  g.arc(1152, 940, 6.2, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(200,163,91,0.55)';
  g.lineWidth = 1.1;
  g.stroke();
  g.fillStyle = '#020301';
  g.beginPath();
  g.arc(1152, 940, 2.1, 0, TAU);
  g.fill();

  drawScrew(g, 36, 872, 4.6, 31);
  drawScrew(g, 1464, 872, 4.6, 32);
  drawScrew(g, 36, 986, 4.6, 33);
  drawScrew(g, 1464, 986, 4.6, 34);
  drawScrew(g, 1128, 982, 4.0, 35);

  g.restore();
}

function drawNameplate(g) {
  const x = 48;
  const y = 888;
  const w = 470;
  const h = 72;
  g.save();
  // Shadow, brass frame, dark engraved field.
  g.fillStyle = 'rgba(0,0,0,0.55)';
  roundedRect(g, x + 3, y + 4, w, h, 5);
  g.fill();

  const bg = g.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, '#E4CB8E');
  bg.addColorStop(0.28, '#B8934E');
  bg.addColorStop(0.62, '#7C622F');
  bg.addColorStop(1, '#4B3A19');
  g.fillStyle = bg;
  roundedRect(g, x, y, w, h, 5);
  g.fill();
  g.strokeStyle = 'rgba(255,232,176,0.42)';
  g.lineWidth = 0.8;
  g.stroke();

  const fg = g.createLinearGradient(x, y, x, y + h);
  fg.addColorStop(0, '#191710');
  fg.addColorStop(0.5, '#232015');
  fg.addColorStop(1, '#0C0B07');
  g.fillStyle = fg;
  roundedRect(g, x + 5, y + 5, w - 10, h - 10, 3);
  g.fill();
  g.strokeStyle = 'rgba(224,194,126,0.48)';
  g.lineWidth = 0.9;
  g.stroke();
  g.strokeStyle = 'rgba(224,194,126,0.18)';
  g.lineWidth = 0.7;
  roundedRect(g, x + 9, y + 9, w - 18, h - 18, 2);
  g.stroke();

  // Etched Lissajous mark on the left of the plate.
  const mark = [];
  for (let i = 0; i <= 54; i++) {
    const u = (i / 54) * TAU;
    mark.push({x: 92 + 20 * Math.sin(3 * u + 0.4), y: y + 36 + 13 * Math.sin(2 * u + 0.9)});
  }
  faintLine(g, mark, {color: '#D8BC7E', width: 0.9, alpha: 0.46, blur: 0.5});

  // The one Chinese label. Three passes give the engraved two-tone.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.letterSpacing = '2px';
  g.font = '34px ' + FONT_TITLE;
  g.fillStyle = 'rgba(0,0,0,0.72)';
  g.fillText('示波器矢量图', 316, y + 41);
  g.fillStyle = 'rgba(246,230,186,0.94)';
  g.fillText('示波器矢量图', 315, y + 39.5);
  g.fillStyle = 'rgba(255,248,220,0.30)';
  g.fillText('示波器矢量图', 314.2, y + 38.6);
  g.letterSpacing = '0px';

  // Small serial, bottom right of the plate.
  g.font = '13px ' + FONT_TECH;
  g.fillStyle = 'rgba(232,208,152,0.62)';
  g.textAlign = 'right';
  g.fillText('1957', x + w - 20, y + h - 15);

  // Rivets.
  for (const [dx, dy] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) {
    g.fillStyle = 'rgba(255,238,190,0.34)';
    g.beginPath();
    g.arc(x + dx - 0.6, y + dy - 0.6, 2.1, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(38,29,12,0.85)';
    g.beginPath();
    g.arc(x + dx, y + dy, 1.4, 0, TAU);
    g.fill();
  }
  g.restore();
}

export function drawPanel(g, ctx) {
  drawTopBezel(g, ctx);
  drawControlStrip(g, ctx);
  drawNameplate(g);
}

export function drawFrameEdges(g) {
  g.save();
  g.strokeStyle = 'rgba(0,0,0,0.62)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, PANEL_WIDTH - 3, 997);
  g.strokeStyle = 'rgba(226,232,212,0.10)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(2, 2);
  g.lineTo(PANEL_WIDTH - 2, 2);
  g.moveTo(2, 2);
  g.lineTo(2, 998);
  g.stroke();
  // Lower-right worn highlight.
  g.strokeStyle = 'rgba(200,163,91,0.07)';
  g.beginPath();
  g.moveTo(PANEL_WIDTH - 2, 3);
  g.lineTo(PANEL_WIDTH - 2, 997);
  g.stroke();
  g.restore();
}

export function drawBottomLipFront(g) {
  g.save();
  const lip = g.createLinearGradient(0, 846, 0, 868);
  lip.addColorStop(0, 'rgba(0,0,0,0)');
  lip.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  lip.addColorStop(1, 'rgba(0,0,0,0.78)');
  g.fillStyle = lip;
  g.fillRect(0, 846, PANEL_WIDTH, 22);
  g.fillStyle = 'rgba(180,255,210,0.08)';
  g.fillRect(0, STRIP_Y + 2, PANEL_WIDTH, 1);
  g.restore();
}

export {drawScrew, drawKnob, drawIcon};
