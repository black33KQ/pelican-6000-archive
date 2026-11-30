// Live-preview canvas: dot grid, rulers, ground baseline, transport pill,
// sixteen-beat timeline and the seam-safe rider spotlight.
import {C, L, withAlpha} from './palette.js';
import {clamp, clamp01, hash01, smoothstep, TAU} from './mathx.js';
import {
  circle, drawCheck, fillPts, line, linearGrad, radialGrad, roundRectPath,
} from './draw.js';

const PX0 = 112;
const PX1 = 1390;
const PY = 894;

export function drawPreviewBase(g, {localT = 0, done = 0, progress = 0} = {}) {
  g.save();
  const top = L.previewY;
  const bottom = L.previewBottom;
  g.fillStyle = linearGrad(g, {x: 0, y: top}, {x: 0, y: bottom}, [
    [0, '#0A0F16'],
    [0.45, '#080C12'],
    [1, '#06090E'],
  ]);
  g.fillRect(L.winX, top, L.winW, bottom - top);

  // A soft inner top light, like the canvas is inset under the divider.
  g.fillStyle = linearGrad(g, {x: 0, y: top}, {x: 0, y: top + 70}, [
    [0, withAlpha('#1A2C3A', 0.35)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(L.winX, top, L.winW, 70);

  // Rulers.
  g.strokeStyle = withAlpha('#20303D', 0.62);
  g.lineWidth = 1;
  g.beginPath();
  for (let x = L.winX + 16; x <= L.winX + L.winW - 16; x += 50) {
    const major = (x - L.winX - 16) % 250 === 0;
    g.moveTo(x, top + 2);
    g.lineTo(x, top + 2 + (major ? 8 : 4));
  }
  for (let y = top + 16; y <= bottom - 16; y += 50) {
    const major = (y - top - 16) % 250 === 0;
    g.moveTo(L.winX + 2, y);
    g.lineTo(L.winX + 2 + (major ? 8 : 4), y);
  }
  g.stroke();

  // Dot grid, one batched path.
  const r = 0.85;
  g.fillStyle = withAlpha('#6C8496', 0.18);
  g.beginPath();
  for (let y = 500; y <= 900; y += 34) {
    for (let x = 74; x <= 1428; x += 34) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
  }
  g.fill();

  // Corner registration brackets.
  const corners = [
    {x: 66, y: 490, dx: 1, dy: 1},
    {x: 1434, y: 490, dx: -1, dy: 1},
    {x: 66, y: 910, dx: 1, dy: -1},
    {x: 1434, y: 910, dx: -1, dy: -1},
  ];
  g.strokeStyle = withAlpha('#6D8496', 0.28);
  g.lineWidth = 1.2;
  for (const c of corners) {
    g.beginPath();
    g.moveTo(c.x, c.y + 14 * c.dy);
    g.lineTo(c.x, c.y);
    g.lineTo(c.x + 14 * c.dx, c.y);
    g.stroke();
  }

  // Floor gradient below the ground line.
  g.fillStyle = linearGrad(g, {x: 0, y: L.ground}, {x: 0, y: bottom - 16}, [
    [0, withAlpha('#0C141C', 0.9)],
    [0.35, withAlpha('#080D13', 0.75)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(L.winX + 8, L.ground, L.winW - 16, bottom - L.ground - 16);

  // Baseline + ticks.
  g.strokeStyle = withAlpha('#334A5B', 1);
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(L.winX + 8, L.ground);
  g.lineTo(L.winX + L.winW - 8, L.ground);
  g.stroke();
  g.strokeStyle = withAlpha('#6F94A9', 0.5);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX + 8, L.ground - 1.4);
  g.lineTo(L.winX + L.winW - 8, L.ground - 1.4);
  g.stroke();
  g.strokeStyle = withAlpha('#4E687B', 0.55);
  g.lineWidth = 1;
  g.beginPath();
  for (let x = L.winX + 14; x <= L.winX + L.winW - 14; x += 25) {
    const major = (x - L.winX - 14) % 125 === 0;
    g.moveTo(x, L.ground + 2);
    g.lineTo(x, L.ground + 2 + (major ? 8 : 4));
  }
  g.stroke();

  // Top-left live chip.
  g.fillStyle = withAlpha('#0E1822', 0.85);
  roundRectPath(g, 66, 486, 116, 26, 8);
  g.fill();
  g.strokeStyle = withAlpha('#2B3B49', 0.8);
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = withAlpha(C.mint, 0.9);
  g.beginPath();
  g.moveTo(80, 493);
  g.lineTo(87, 499);
  g.lineTo(80, 505);
  g.closePath();
  g.fill();
  g.fillStyle = withAlpha('#6E8394', 0.45);
  roundRectPath(g, 96, 496, 34, 4, 2);
  g.fill();
  g.fillStyle = withAlpha('#6E8394', 0.22);
  roundRectPath(g, 96, 503.4, 52, 3.2, 1.6);
  g.fill();
  const livePulse = 0.55 + 0.45 * Math.cos(TAU * clamp(localT, 0, 8) * 0.5);
  circle(g, {x: 166, y: 499}, 2.2, {fill: withAlpha(C.mint, 0.35 + 0.45 * livePulse)});

  drawControlPill(g, {done, progress, localT});
  drawTimeline(g, {localT, done, progress});
  g.restore();
}

function drawControlPill(g, {done = 0, progress = 0, localT = 0} = {}) {
  const x = 1288;
  const y = 486;
  const w = 138;
  const h = 30;
  g.save();
  g.fillStyle = withAlpha('#0D151D', 0.94);
  roundRectPath(g, x, y, w, h, 15);
  g.fill();
  g.strokeStyle = withAlpha(done > 0.5 ? C.mint : '#263644', done > 0.5 ? 0.55 : 0.85);
  g.lineWidth = 1;
  g.stroke();
  if (done > 0.03) {
    g.fillStyle = withAlpha(C.mint, 0.06 * done);
    roundRectPath(g, x, y, w, h, 15);
    g.fill();
  }

  // Play triangle (fades out as the check arrives).
  const triA = 1 - smoothstep(3.82, 4.06, localT);
  if (triA > 0.01) {
    g.save();
    g.globalAlpha *= triA;
    g.fillStyle = withAlpha(C.mintHi, 0.9);
    g.beginPath();
    g.moveTo(x + 17, y + 9.5);
    g.lineTo(x + 27, y + 15);
    g.lineTo(x + 17, y + 20.5);
    g.closePath();
    g.fill();
    g.restore();
  }
  // Completion check.
  if (done > 0.02) {
    drawCheck(g, x + 22, y + 15, 5.2, C.mintHi, done, 1.8);
  }

  g.strokeStyle = withAlpha('#3A4B5A', 0.6);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + 40, y + 8);
  g.lineTo(x + 40, y + 22);
  g.stroke();

  // Loop glyph.
  g.save();
  g.strokeStyle = withAlpha('#8699A9', 0.6);
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x + 58, y + 15, 6, 0.35, 2.9);
  g.stroke();
  g.beginPath();
  g.arc(x + 70, y + 15, 6, 3.5, 6.05);
  g.stroke();
  g.fillStyle = withAlpha('#8699A9', 0.7);
  g.beginPath();
  g.moveTo(x + 60.5, y + 7.2);
  g.lineTo(x + 66.5, y + 9.2);
  g.lineTo(x + 62.2, y + 12.4);
  g.closePath();
  g.fill();
  g.restore();

  g.strokeStyle = withAlpha('#3A4B5A', 0.6);
  g.beginPath();
  g.moveTo(x + 86, y + 8);
  g.lineTo(x + 86, y + 22);
  g.stroke();

  // Expand glyph.
  g.strokeStyle = withAlpha('#8699A9', 0.6);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x + 100, y + 20);
  g.lineTo(x + 100, y + 10);
  g.moveTo(x + 96, y + 14);
  g.lineTo(x + 100, y + 10);
  g.lineTo(x + 104, y + 14);
  g.moveTo(x + 118, y + 10);
  g.lineTo(x + 118, y + 20);
  g.moveTo(x + 114, y + 16);
  g.lineTo(x + 118, y + 20);
  g.lineTo(x + 122, y + 16);
  g.stroke();

  // Three tiny segment bars at the far right, filling with progress.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = withAlpha(i / 3 < progress ? C.mint : '#53616F', i / 3 < progress ? 0.6 : 0.3);
    roundRectPath(g, x + 108 + i * 8, y + 22.5, 5, 2.4, 1.2);
    g.fill();
  }
  g.restore();
}

function drawTimeline(g, {localT = 0, done = 0, progress = 0} = {}) {
  const w = PX1 - PX0;
  const t = clamp(localT, 0, 8);
  const play = PX0 + (w * t) / 8;
  g.save();

  // Highlight range for bars 2-3.
  const xa = PX0 + w * 0.25;
  const xb = PX0 + w * 0.75;
  g.fillStyle = withAlpha(C.mint, 0.035);
  g.fillRect(xa, PY - 9, xb - xa, 18);
  g.fillStyle = withAlpha(C.mint, 0.12);
  g.fillRect(xa, PY - 9, 1, 18);
  g.fillRect(xb, PY - 9, 1, 18);

  g.strokeStyle = withAlpha('#3A4B5A', 0.55);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(PX0, PY);
  g.lineTo(PX1, PY);
  g.stroke();

  // Sixteen beat ticks.
  for (let i = 0; i <= 16; i++) {
    const x = PX0 + (w * i) / 16;
    const bar = i % 4 === 0;
    g.strokeStyle = withAlpha(bar ? '#6C8294' : '#3A4B5A', bar ? 0.6 : 0.35);
    g.lineWidth = bar ? 1.2 : 1;
    g.beginPath();
    g.moveTo(x, PY - (bar ? 6 : 3));
    g.lineTo(x, PY + (bar ? 6 : 3));
    g.stroke();
  }

  // Progress line.
  g.strokeStyle = withAlpha(C.mint, 0.55);
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(PX0, PY);
  g.lineTo(Math.max(PX0, play), PY);
  g.stroke();

  // Keyframe diamonds at every bar.
  for (let i = 0; i <= 4; i++) {
    const x = PX0 + (w * i) / 4;
    const gold = i === 2;
    g.save();
    g.translate(x, PY - 12);
    g.rotate(Math.PI / 4);
    g.fillStyle = withAlpha(gold ? C.goldHi : '#667B8C', gold ? 0.85 * (0.5 + 0.5 * done) : 0.4);
    g.fillRect(-2.4, -2.4, 4.8, 4.8);
    if (gold && done > 0.1) {
      g.strokeStyle = withAlpha(C.mint, 0.45 * done);
      g.lineWidth = 1;
      g.strokeRect(-5.2, -5.2, 10.4, 10.4);
    }
    g.restore();
  }

  // Playhead.
  g.strokeStyle = withAlpha(C.goldHi, 0.8);
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(play, PY - 11);
  g.lineTo(play, PY + 11);
  g.stroke();
  g.fillStyle = withAlpha(C.goldHi, 0.95);
  g.beginPath();
  g.moveTo(play - 4, PY - 17);
  g.lineTo(play + 4, PY - 17);
  g.lineTo(play, PY - 11);
  g.closePath();
  g.fill();
  circle(g, {x: play, y: PY}, 3.0, {fill: C.goldHi, stroke: withAlpha('#0B1017', 0.9), lw: 1.2});
  g.fillStyle = radialGrad(g, {x: play, y: PY}, 20, [
    [0, withAlpha(C.gold, 0.2)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(play - 20, PY - 20, 40, 40);

  // Transport glyphs at the ends.
  g.fillStyle = withAlpha('#76899A', 0.45);
  g.beginPath();
  g.moveTo(90, PY - 4);
  g.lineTo(96, PY);
  g.lineTo(90, PY + 4);
  g.closePath();
  g.fill();
  g.strokeStyle = withAlpha('#76899A', 0.4);
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(1410, PY, 5, 0.3, 2.8);
  g.stroke();
  g.beginPath();
  g.arc(1410, PY, 5, 3.44, 5.94);
  g.stroke();
  g.restore();
}

/** Soft spotlight behind the rider. Drawn after the preview surface, before
 * the rider layer, so the rider reads as the live preview object. */
export function drawAmbientGlow(g, {localX = 750, localT = 0} = {}) {
  const x = clamp(localX, -120, 1620);
  g.save();
  g.fillStyle = radialGrad(g, {x, y: 700}, 340, [
    [0, withAlpha('#2F6A7C', 0.14)],
    [0.5, withAlpha('#2F6A7C', 0.055)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(L.winX, L.previewY, L.winW, L.previewBottom - L.previewY);
  g.fillStyle = radialGrad(g, {x, y: 806}, 220, [
    [0, withAlpha('#8A7130', 0.1)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(L.winX, L.previewY, L.winW, L.previewBottom - L.previewY);
  g.fillStyle = radialGrad(g, {x, y: 548}, 150, [
    [0, withAlpha('#A8C7DA', 0.05)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(L.winX, L.previewY, L.winW, L.previewBottom - L.previewY);

  // A very quiet vertical guide, like a canvas crosshair.
  g.strokeStyle = withAlpha(C.mint, 0.055);
  g.lineWidth = 1;
  g.setLineDash([2, 9]);
  g.beginPath();
  g.moveTo(x, 484);
  g.lineTo(x, 838);
  g.stroke();
  g.setLineDash([]);

  // Warm floor pool.
  g.fillStyle = linearGrad(g, {x: x - 250, y: 842}, {x: x + 250, y: 842}, [
    [0, 'rgba(0,0,0,0)'],
    [0.5, withAlpha(C.gold, 0.08)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(x - 250, 842, 500, 3);
  g.restore();
}
