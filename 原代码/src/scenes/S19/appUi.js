// S19 · everything that lives inside the 9:16 screen.
//
// Two layers, on purpose:
//   drawFeedFx()    behind the rider: scrolling danmaku and the double-tap heart
//   drawScreenUi()  in front of the rider: action rail, caption, progress, hint
// That is how a real short-video app stacks its UI over the video subject, and it
// keeps the rider wholly visible at both seams.
import {C, FONT, L, T, font, zhWidth} from './palette.js';
import {
  TAU, clamp, clamp01, easeOutCubic, fmtCount, pulse, window01,
} from './mathx.js';
import {
  arc, bookmarkPath, bubblePath, chevron, circle, heart, heartPath, line, linGrad, radGrad,
  roundRect, roundRectPath, shareArrowPath, text,
} from './draw.js';

const S = L.screen;
const RAIL_X = L.railX;

/** Deterministic engagement numbers (no clocks, no randomness). */
export function likeStats(localT) {
  const t = clamp(Number.isFinite(localT) ? localT : 0, 0, 8);
  const likes = 86000 + Math.floor(t * 118) + (t >= 2.41 ? 1250 : 0) + (t >= 4.0 ? 18800 : 0) + (t >= 5.59 ? 3400 : 0);
  const comments = 23000 + Math.floor(t * 34) + (t >= 4.0 ? 900 : 0);
  const saves = 11000 + Math.floor(t * 12);
  return {likes, comments, saves};
}

// ---------------------------------------------------------------------------
// Behind the rider
// ---------------------------------------------------------------------------
const DANMAKU = Object.freeze([
  Object.freeze({lane: 0, speed: 122, off: 40, text: T.danmaku[0]}),
  Object.freeze({lane: 0, speed: 122, off: 470, text: T.danmaku[1]}),
  Object.freeze({lane: 1, speed: 96, off: 180, text: T.danmaku[2]}),
  Object.freeze({lane: 1, speed: 96, off: 640, text: T.danmaku[3]}),
  Object.freeze({lane: 2, speed: 140, off: 300, text: T.danmaku[4]}),
  Object.freeze({lane: 2, speed: 140, off: 760, text: T.danmaku[5]}),
]);

function drawDanmaku(g, localT) {
  const t = clamp(Number.isFinite(localT) ? localT : 0, 0, 9);
  g.save();
  roundRectPath(g, S.x, S.y, S.w, S.h, S.r);
  g.clip();
  for (let i = 0; i < DANMAKU.length; i++) {
    const d = DANMAKU[i];
    const w = zhWidth(d.text, 19);
    const cycle = S.w + w + 90;
    const pos = ((t * d.speed + d.off) % cycle + cycle) % cycle;
    const x = S.x + S.w + 20 - pos;
    if (x + w < S.x - 10) continue;
    const y = 300 + d.lane * 54;
    g.save();
    g.globalAlpha *= 0.78;
    text(g, d.text, x, y, {
      size: 19, weight: 500, fill: 'rgba(255,250,253,0.95)',
      stroke: 'rgba(4,2,10,0.55)', lw: 3.6,
    });
    g.restore();
  }
  g.restore();
}

/** The 260 u double-tap heart that blooms behind the rider at 4.0 s. */
function drawTapHeart(g, localT) {
  const a = window01(localT, 3.72, 4.78, 0.12);
  if (a <= 0.002) return;
  const u = clamp01((localT - 3.72) / 0.34);
  const s = 118 * (0.42 + 0.62 * easeOutCubic(u));
  g.save();
  roundRectPath(g, S.x, S.y, S.w, S.h, S.r);
  g.clip();
  g.translate(750, 588);
  g.globalAlpha *= a;

  heartPath(g, 0, 0, s);
  g.fillStyle = radGrad(g, 0, -s * 0.2, s * 0.1, s * 1.2, [
    [0, 'rgba(255,120,190,0.42)'],
    [0.55, 'rgba(255,62,154,0.22)'],
    [1, 'rgba(120,40,160,0)'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(255,214,240,0.72)';
  g.lineWidth = 2.8;
  g.stroke();
  g.strokeStyle = 'rgba(79,232,255,0.4)';
  g.lineWidth = 6.4;
  heartPath(g, 0, 0, s * 1.035);
  g.stroke();

  // Two rings racing outward.
  for (let i = 0; i < 2; i++) {
    const rp = clamp01((localT - 3.86 - i * 0.12) / 0.55);
    if (rp <= 0 || rp >= 1) continue;
    g.globalAlpha *= (1 - rp) * 0.5;
    g.strokeStyle = i === 0 ? C.pinkHi : C.cyanHi;
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, s * (0.5 + rp * 1.25), 0, TAU);
    g.stroke();
  }
  g.restore();
}

export function drawFeedFx(g, localT) {
  drawDanmaku(g, localT);
  drawTapHeart(g, localT);
}

// ---------------------------------------------------------------------------
// In front of the rider
// ---------------------------------------------------------------------------
function railIconBase(g, localT) {
  // A heartbeat squeeze on the 4.0 s like, and a nudge when the rider leaves.
  const hit = pulse(localT, 4.0, 0.3);
  const out = pulse(localT, 5.62, 0.34);
  return 1 + 0.10 * hit + 0.05 * out;
}

function drawRailHeart(g, x, y, s, filled, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  heartPath(g, 0, 0, s);
  if (filled) {
    g.fillStyle = linGrad(g, 0, -s, 0, s, [[0, '#FF74B8'], [1, '#FF2A8A']]);
    g.fill();
    g.strokeStyle = 'rgba(255,220,240,0.9)';
    g.lineWidth = 1.3;
    g.stroke();
    g.globalAlpha *= 0.5;
    g.strokeStyle = 'rgba(255,62,154,0.55)';
    g.lineWidth = 5;
    heartPath(g, 0, 0, s * 1.02);
    g.stroke();
  } else {
    g.fillStyle = 'rgba(6,3,14,0.22)';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = s * 0.28;
    heartPath(g, 0, 0, s);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = s * 0.16;
    heartPath(g, 0, 0, s);
    g.stroke();
  }
  g.restore();
}

function drawRailComment(g, x, y, s, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  bubblePath(g, 0, -s * 0.08, s * 1.55, s * 1.18);
  g.strokeStyle = 'rgba(0,0,0,0.42)';
  g.lineWidth = s * 0.3;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = s * 0.17;
  g.stroke();
  for (let i = 0; i < 3; i++) {
    circle(g, {x: -s * 0.44 + i * s * 0.44, y: -s * 0.12}, s * 0.1, {fill: 'rgba(255,255,255,0.95)'});
  }
  g.restore();
}

function drawRailBookmark(g, x, y, s, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  bookmarkPath(g, 0, 0, s * 1.15, s * 1.6);
  g.strokeStyle = 'rgba(0,0,0,0.42)';
  g.lineWidth = s * 0.3;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.94)';
  g.lineWidth = s * 0.18;
  g.stroke();
  g.restore();
}

function drawRailShare(g, x, y, s, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  shareArrowPath(g, 0, 0, s * 1.5, s * 1.5);
  g.strokeStyle = 'rgba(0,0,0,0.42)';
  g.lineWidth = s * 0.3;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = s * 0.17;
  g.stroke();
  g.restore();
}

function drawAvatar(g, x, y, r, localT) {
  g.save();
  g.translate(x, y);
  // Ring.
  g.strokeStyle = linGrad(g, -r, -r, r, r, [[0, C.pink], [0.5, '#C44BFF'], [1, C.cyan]]);
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(0, 0, r + 2.2, 0, TAU);
  g.stroke();
  circle(g, {x: 0, y: 0}, r, {fill: '#160B22'});
  // A tiny pelican head, drawn once and reused as the account avatar.
  circle(g, {x: -1.5, y: -3.5}, r * 0.62, {fill: C.bodyHi});
  g.save();
  g.beginPath();
  g.moveTo(r * 0.32, -r * 0.34);
  g.lineTo(r * 0.98, -r * 0.08);
  g.lineTo(r * 0.30, r * 0.16);
  g.closePath();
  g.fillStyle = C.bill;
  g.fill();
  g.restore();
  circle(g, {x: r * 0.10, y: -r * 0.28}, r * 0.12, {fill: '#170A12'});
  // Follow badge.
  const pop = 1 + 0.06 * pulse(localT, 7.3, 0.25);
  g.scale(pop, pop);
  circle(g, {x: 0, y: r * 0.92}, r * 0.34, {fill: C.pink, stroke: 'rgba(255,255,255,0.7)', lw: 1});
  g.strokeStyle = '#fff';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-r * 0.14, r * 0.92);
  g.lineTo(r * 0.14, r * 0.92);
  g.moveTo(0, r * 0.92 - r * 0.14);
  g.lineTo(0, r * 0.92 + r * 0.14);
  g.stroke();
  g.restore();
}

function drawDisc(g, x, y, r, localT) {
  g.save();
  g.translate(x, y);
  g.rotate(localT * 1.15);
  circle(g, {x: 0, y: 0}, r, {fill: '#0B0714', stroke: 'rgba(255,255,255,0.22)', lw: 1});
  for (let i = 0; i < 3; i++) {
    circle(g, {x: 0, y: 0}, r * (0.78 - i * 0.14), {stroke: 'rgba(255,255,255,0.10)', lw: 0.8});
  }
  circle(g, {x: 0, y: 0}, r * 0.34, {
    fill: linGrad(g, -r, -r, r, r, [[0, C.pink], [0.6, '#A24BFF'], [1, C.cyan]]),
  });
  // A little music note.
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath();
  g.moveTo(-1.6, -r * 0.24);
  g.lineTo(r * 0.22, -r * 0.34);
  g.lineTo(r * 0.22, -r * 0.2);
  g.lineTo(-0.4, -r * 0.11);
  g.lineTo(-0.4, r * 0.12);
  g.closePath();
  g.fill();
  circle(g, {x: -r * 0.16, y: r * 0.14}, r * 0.14, {fill: 'rgba(255,255,255,0.92)'});
  g.restore();
}

export function drawActionRail(g, localT) {
  const st = likeStats(localT);
  const s = railIconBase(g, localT);
  g.save();
  g.globalAlpha *= 0.98;

  drawAvatar(g, RAIL_X, 592, 21, localT);

  const filled = localT >= 4.0;
  drawRailHeart(g, RAIL_X, 664, 17, filled, s);
  text(g, fmtCount(st.likes), RAIL_X, 694, {
    size: 14, weight: 700, family: FONT.num, align: 'center', fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(0,0,0,0.4)', lw: 2.6,
  });

  drawRailComment(g, RAIL_X, 730, 15, s);
  text(g, fmtCount(st.comments), RAIL_X, 760, {
    size: 14, weight: 700, family: FONT.num, align: 'center', fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(0,0,0,0.4)', lw: 2.6,
  });

  drawRailBookmark(g, RAIL_X, 796, 14, s);
  text(g, fmtCount(st.saves), RAIL_X, 826, {
    size: 14, weight: 700, family: FONT.num, align: 'center', fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(0,0,0,0.4)', lw: 2.6,
  });

  drawRailShare(g, RAIL_X, 862, 14, s);
  text(g, T.shareLabel, RAIL_X, 892, {
    size: 14, weight: 700, align: 'center', fill: 'rgba(255,255,255,0.9)',
    stroke: 'rgba(0,0,0,0.4)', lw: 2.6,
  });

  drawDisc(g, RAIL_X, 930, 19, localT);
  g.restore();
}

export function drawCaption(g, localT) {
  const x = L.captionX;
  g.save();
  text(g, T.handle, x, 872, {
    size: 19, weight: 800, fill: 'rgba(255,250,253,0.97)',
    stroke: 'rgba(0,0,0,0.42)', lw: 3,
  });
  text(g, T.caption, x, 899, {
    size: 19, weight: 500, fill: 'rgba(255,248,252,0.96)',
    stroke: 'rgba(0,0,0,0.42)', lw: 3,
  });

  // Tags.
  let tx = x;
  for (let i = 0; i < T.tags.length; i++) {
    const tag = T.tags[i];
    text(g, tag, tx, 925, {
      size: 16, weight: 600, fill: 'rgba(160,246,255,0.95)',
      stroke: 'rgba(0,0,0,0.4)', lw: 2.6,
    });
    tx += zhWidth(tag, 16) + 14;
  }

  // Music row: note + original sound + the quality chip.
  const my = 950;
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 4, my - 11);
  g.lineTo(x + 4, my);
  g.moveTo(x + 4, my - 11);
  g.quadraticCurveTo(x + 10, my - 10, x + 11, my - 4);
  g.stroke();
  circle(g, {x: x + 3, y: my}, 1.9, {fill: 'rgba(255,255,255,0.9)'});
  g.restore();
  text(g, T.music, x + 18, my, {
    size: 14.5, weight: 500, fill: 'rgba(255,248,252,0.82)',
    stroke: 'rgba(0,0,0,0.35)', lw: 2.4,
  });
  const mw = zhWidth(T.music, 14.5);
  const qx = x + 18 + mw + 12;
  roundRect(g, qx, my - 14, 41, 18, 5, {
    fill: 'rgba(255,255,255,0.14)', stroke: 'rgba(255,255,255,0.30)', lw: 0.8,
  });
  text(g, T.quality, qx + 20.5, my - 0.6, {
    size: 12.5, weight: 600, align: 'center', fill: 'rgba(255,255,255,0.86)',
  });

  // A very light music waveform that breathes with the ride.
  const waveX = qx + 50;
  for (let i = 0; i < 7; i++) {
    const h = 2.5 + 4.2 * Math.abs(Math.sin(localT * 3.1 + i * 0.9));
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(waveX + i * 4.2, my - h, 1.8, h * 2);
  }
  g.restore();
}

/** Bottom progress bar: fills exactly at localT = 8.0. */
export function drawProgress(g, localT) {
  const p = clamp01((Number.isFinite(localT) ? localT : 0) / 8);
  const x = S.x;
  const y = L.progressY;
  const w = S.w;
  g.save();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(x, y, w, 3.2);
  const fill = w * p;
  g.fillStyle = linGrad(g, x, 0, x + w, 0, [
    [0, C.pink],
    [0.52, '#B44BFF'],
    [0.86, C.cyan],
    [1, C.mint],
  ]);
  g.fillRect(x, y, fill, 3.2);
  // Head.
  if (p > 0.001) {
    g.save();
    g.globalAlpha *= 0.4;
    g.fillStyle = radGrad(g, x + fill, y + 1.6, 0, 13, [
      [0, 'rgba(255,255,255,0.85)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    g.beginPath();
    g.arc(x + fill, y + 1.6, 13, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.arc(x + fill, y + 1.6, 2.6, 0, TAU);
    g.fill();
  }
  // Final pulse when it runs out exactly on the seam.
  const end = pulse(localT, 7.94, 0.16);
  if (end > 0.01) {
    g.globalAlpha *= end;
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillRect(x, y - 1.4, w, 1.4);
  }
  g.restore();
}

/** Swipe-up hint in the final second before the cut. */
export function drawSwipeHint(g, localT) {
  const a = window01(localT, 6.85, 8.0, 0.28);
  if (a <= 0.01) return;
  const bob = Math.sin(localT * 4.6) * 2.4;
  g.save();
  g.globalAlpha *= a * 0.6;
  chevron(g, 736, 938 + bob, 7, 'up', 'rgba(255,255,255,0.95)', 2.2);
  g.globalAlpha *= 0.55;
  chevron(g, 736, 948 + bob * 0.8, 7, 'up', 'rgba(255,255,255,0.85)', 2.0);
  g.restore();
}

/** Chrome that sits on the glass in front of the subject. The rail is drawn
 *  behind the rider instead (see index.js) so the pelican never wears the
 *  counters. */
export function drawScreenUi(g, localT) {
  drawCaption(g, localT);
  drawSwipeHint(g, localT);
  drawProgress(g, localT);
}

export default {drawFeedFx, drawScreenUi};
