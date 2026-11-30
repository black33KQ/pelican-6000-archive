// S19 · what the app leaks outside the 9:16 frame: a rising comment stream, the
// creator card, an oversized ghost action rail and the app mark on the dark wall.
//
// These are drawn in drawBackground, i.e. behind the rider: the pelican is the
// nearest object in the room, so it stays fully readable while it crosses them.
import {C, FONT, L, T, zhWidth} from './palette.js';
import {TAU, clamp, clamp01, fract, hash01, smoothstep} from './mathx.js';
import {
  arc, circle, heart, heartPath, line, linGrad, radGrad, roundRect, roundRectPath, sparkPath, text,
} from './draw.js';

const CARDS = Object.freeze([
  Object.freeze({i: 0, rot: -0.022, ph: 0.00, likes: 1268}),
  Object.freeze({i: 1, rot: 0.016, ph: 0.142, likes: 862}),
  Object.freeze({i: 2, rot: -0.010, ph: 0.285, likes: 2140}),
  Object.freeze({i: 3, rot: 0.027, ph: 0.428, likes: 431}),
  Object.freeze({i: 4, rot: -0.017, ph: 0.571, likes: 1590}),
  Object.freeze({i: 5, rot: 0.011, ph: 0.714, likes: 2088}),
  Object.freeze({i: 6, rot: -0.025, ph: 0.857, likes: 705}),
]);

function tinyAvatar(g, x, y, r, i) {
  const hues = [
    ['#FF6FB0', '#7A2BD8'],
    ['#4FE8FF', '#1C5BD8'],
    ['#FFC24A', '#E4477A'],
    ['#B58CFF', '#3A1E82'],
    ['#8CFFD9', '#1F7A6A'],
  ];
  const pair = hues[i % hues.length];
  circle(g, {x, y}, r, {
    fill: linGrad(g, x - r, y - r, x + r, y + r, [[0, pair[0]], [1, pair[1]]]),
    stroke: 'rgba(255,255,255,0.22)', lw: 1,
  });
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  if (i % 5 === 0) {
    arc(g, {x, y}, r * 0.44, -2.2, 0.6, {stroke: 'rgba(255,255,255,0.85)', lw: 1.5});
  } else if (i % 5 === 1) {
    circle(g, {x, y}, r * 0.2, {fill: 'rgba(255,255,255,0.9)'});
    circle(g, {x: x + r * 0.42, y: y - r * 0.3}, r * 0.1, {fill: 'rgba(255,255,255,0.7)'});
  } else if (i % 5 === 2) {
    g.beginPath();
    g.moveTo(x - r * 0.44, y + r * 0.3);
    g.quadraticCurveTo(x, y - r * 0.55, x + r * 0.44, y + r * 0.3);
    g.stroke();
  } else if (i % 5 === 3) {
    g.beginPath();
    sparkPath(g, x, y, r * 0.5, 0.3);
    g.fill();
  } else {
    g.beginPath();
    g.moveTo(x - r * 0.4, y);
    g.lineTo(x - r * 0.1, y - r * 0.4);
    g.lineTo(x + r * 0.2, y);
    g.lineTo(x + r * 0.5, y - r * 0.4);
    g.stroke();
  }
  g.restore();
}

function drawCommentCard(g, c, x, y, w, h, localT) {
  const item = T.comments[c.i];
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(c.rot);
  g.translate(-(x + w / 2), -(y + h / 2));

  // Shadow + glass.
  g.save();
  g.globalAlpha *= 0.5;
  roundRect(g, x + 2.4, y + 3.2, w, h, L.comment.r, {fill: 'rgba(0,0,0,0.55)'});
  g.restore();
  roundRect(g, x, y, w, h, L.comment.r, {
    fill: linGrad(g, x, y, x + w, y + h, [
      [0, 'rgba(28,16,44,0.80)'],
      [0.55, 'rgba(16,10,28,0.72)'],
      [1, 'rgba(34,16,48,0.66)'],
    ]),
    stroke: 'rgba(255,255,255,0.13)', lw: 1,
  });
  g.save();
  g.globalAlpha *= 0.5;
  g.fillStyle = linGrad(g, x, y, x, y + 12, [
    [0, 'rgba(255,255,255,0.16)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.fillRect(x + 8, y + 1, w - 16, 11);
  g.restore();

  tinyAvatar(g, x + 26, y + h / 2, 15, c.i);
  text(g, item.name, x + 50, y + 26, {
    size: 14.5, weight: 700, fill: 'rgba(246,238,248,0.66)',
  });
  text(g, item.body, x + 50, y + 47, {
    size: 17.5, weight: 500, fill: 'rgba(250,244,252,0.96)',
  });

  // Small like with a count.
  const hx = x + w - 26;
  const hy = y + 40;
  const beat = 0.5 + 0.5 * Math.sin(localT * 3.2 + c.i);
  g.save();
  g.globalAlpha *= 0.55 + beat * 0.3;
  heartPath(g, hx, hy, 6.4);
  g.fillStyle = 'rgba(255,110,175,0.85)';
  g.fill();
  g.restore();
  text(g, String(c.likes), x + w - 16, y + 44, {
    size: 11.5, weight: 600, family: FONT.num, align: 'right', fill: 'rgba(246,238,248,0.42)',
  });
  g.restore();
}

/** Rising comment stream on the left wall. Push shoves cards when the rider escapes. */
export function drawCommentStream(g, localT, entry, push) {
  const t = clamp(Number.isFinite(localT) ? localT : 0, 0, 9);
  const w = L.comment.w;
  const h = L.comment.h;
  for (let k = 0; k < CARDS.length; k++) {
    const c = CARDS[k];
    const phase = fract(t / 10.4 + c.ph);
    const y = 1040 - phase * 1190;
    const a = smoothstep(952, 900, y) * smoothstep(64, 148, y);
    if (a <= 0.01) continue;
    const shove = push * (10 + (c.i % 3) * 7);
    const x = L.comment.x + shove;
    g.save();
    g.globalAlpha *= a * entry;
    drawCommentCard(g, c, x, y, w, h, t);
    g.restore();
  }
}

/** Creator card on the right wall, with the follow state that flips at 7.3 s. */
export function drawCreatorCard(g, localT, entry, push) {
  const e = clamp01((localT - 0.36) / 0.4) * entry;
  if (e <= 0.01) return;
  const c = L.creator;
  const x = c.x + push * 5;
  const y = c.y;
  g.save();
  g.globalAlpha *= e;
  g.translate(0, (1 - e) * 14);

  g.save();
  g.globalAlpha *= 0.5;
  roundRect(g, x + 2, y + 3, c.w, c.h, c.r, {fill: 'rgba(0,0,0,0.5)'});
  g.restore();
  roundRect(g, x, y, c.w, c.h, c.r, {
    fill: linGrad(g, x, y, x + c.w, y + c.h, [
      [0, 'rgba(24,12,40,0.82)'],
      [0.6, 'rgba(12,8,24,0.74)'],
      [1, 'rgba(30,14,44,0.70)'],
    ]),
    stroke: 'rgba(255,255,255,0.14)', lw: 1,
  });

  // Avatar with a double ring.
  const ax = x + 38;
  const ay = y + c.h / 2;
  circle(g, {x: ax, y: ay}, 28, {stroke: 'rgba(255,255,255,0.10)', lw: 1});
  circle(g, {x: ax, y: ay}, 25, {
    fill: linGrad(g, ax - 25, ay - 25, ax + 25, ay + 25, [[0, '#2A1238'], [1, '#140A22']]),
  });
  circle(g, {x: ax - 2, y: ay - 3}, 13, {fill: C.bodyHi});
  g.save();
  g.beginPath();
  g.moveTo(ax + 6, ay - 9);
  g.lineTo(ax + 22, ay - 2);
  g.lineTo(ax + 5, ay + 4);
  g.closePath();
  g.fillStyle = C.bill;
  g.fill();
  g.restore();
  circle(g, {x: ax + 2, y: ay - 8}, 2.4, {fill: '#170A12'});

  text(g, T.creatorName, x + 76, y + 41, {size: 21, weight: 800, fill: 'rgba(252,246,254,0.97)'});
  text(g, T.creatorSub, x + 76, y + 67, {size: 13.5, weight: 500, fill: 'rgba(246,238,248,0.60)'});

  // Follow / followed.
  const followed = localT >= 7.3;
  const px = x + c.w - 104;
  const py = y + 30;
  roundRect(g, px, py, 92, 40, 20, {
    fill: followed
      ? linGrad(g, px, py, px + 92, py + 40, [[0, 'rgba(255,62,154,0.85)'], [1, 'rgba(180,60,230,0.85)']])
      : 'rgba(255,62,154,0.12)',
    stroke: followed ? 'rgba(255,255,255,0.35)' : 'rgba(255,62,154,0.7)',
    lw: 1.4,
  });
  text(g, followed ? T.followed : T.follow, px + 46, py + 25.5, {
    size: 16, weight: 700, align: 'center',
    fill: followed ? 'rgba(255,255,255,0.98)' : 'rgba(255,140,198,0.95)',
  });
  g.restore();
}

const GHOSTS = Object.freeze([
  Object.freeze({kind: 'heart', y: 336, s: 27, n: '12.4万'}),
  Object.freeze({kind: 'comment', y: 464, s: 25, n: '3.2万'}),
  Object.freeze({kind: 'save', y: 592, s: 23, n: '1.8万'}),
  Object.freeze({kind: 'share', y: 720, s: 22, n: '分享'}),
]);

function ghostGlyph(g, kind, s) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (kind === 'heart') {
    heartPath(g, 0, 0, s);
  } else if (kind === 'comment') {
    g.beginPath();
    g.moveTo(-s * 0.9, -s * 0.75);
    g.lineTo(s * 0.9, -s * 0.75);
    g.quadraticCurveTo(s * 1.1, -s * 0.75, s * 1.1, -s * 0.5);
    g.lineTo(s * 1.1, s * 0.28);
    g.quadraticCurveTo(s * 1.1, s * 0.52, s * 0.86, s * 0.52);
    g.lineTo(s * 0.1, s * 0.52);
    g.lineTo(-s * 0.2, s * 0.95);
    g.lineTo(-s * 0.24, s * 0.52);
    g.lineTo(-s * 0.9, s * 0.52);
    g.quadraticCurveTo(-s * 1.1, s * 0.52, -s * 1.1, s * 0.28);
    g.lineTo(-s * 1.1, -s * 0.5);
    g.quadraticCurveTo(-s * 1.1, -s * 0.75, -s * 0.9, -s * 0.75);
    g.closePath();
  } else if (kind === 'save') {
    g.beginPath();
    g.moveTo(-s * 0.6, -s * 0.95);
    g.lineTo(s * 0.6, -s * 0.95);
    g.lineTo(s * 0.6, s * 0.95);
    g.lineTo(0, s * 0.36);
    g.lineTo(-s * 0.6, s * 0.95);
    g.closePath();
  } else {
    g.beginPath();
    g.moveTo(s * 0.1, -s * 1.0);
    g.lineTo(s * 0.85, -s * 0.05);
    g.lineTo(s * 0.1, s * 0.9);
    g.lineTo(s * 0.1, s * 0.25);
    g.quadraticCurveTo(-s * 0.7, s * 0.2, -s * 0.9, s * 0.95);
    g.quadraticCurveTo(-s * 0.7, -s * 0.35, s * 0.1, -s * 0.4);
    g.closePath();
  }
}

export function drawGhostRail(g, localT, entry, push) {
  const e = clamp01((localT - 0.42) / 0.5) * entry;
  if (e <= 0.01) return;
  g.save();
  g.globalAlpha *= e;
  const shake = push * 12;
  for (let i = 0; i < GHOSTS.length; i++) {
    const gh = GHOSTS[i];
    const x = L.ghostRailX + shake * (i % 2 === 0 ? 1 : -0.7);
    const y = gh.y;
    const lit = gh.kind === 'heart' && localT >= 4.0;
    g.save();
    g.translate(x, y);
    g.globalAlpha *= lit ? 0.55 : 0.30;
    ghostGlyph(g, gh.kind, gh.s);
    g.fillStyle = lit ? 'rgba(255,90,160,0.55)' : 'rgba(255,255,255,0.05)';
    g.fill();
    g.strokeStyle = lit ? 'rgba(255,180,215,0.9)' : 'rgba(246,238,248,0.72)';
    g.lineWidth = 2.2;
    g.stroke();
    g.globalAlpha *= 0.5;
    g.strokeStyle = lit ? 'rgba(255,62,154,0.6)' : 'rgba(79,232,255,0.35)';
    g.lineWidth = 7;
    g.stroke();
    g.restore();
    text(g, gh.n, x, y + gh.s + 22, {
      size: 14.5, weight: 600, family: FONT.num, align: 'center',
      fill: 'rgba(246,238,248,0.52)',
    });
  }
  g.restore();
}

/** Small app mark on the dark wall, top-left. */
export function drawWallMark(g, localT, entry) {
  const e = clamp01((localT - 0.2) / 0.5) * entry;
  if (e <= 0.01) return;
  g.save();
  g.globalAlpha *= e * 0.5;
  const x = 44;
  const y = 82;
  g.save();
  g.translate(x + 11, y - 6);
  g.strokeStyle = 'rgba(246,238,248,0.55)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-11, 0);
  g.quadraticCurveTo(0, -8, 11, 0);
  g.quadraticCurveTo(0, 8, -11, 0);
  g.stroke();
  circle(g, {x: 0.6, y: 0}, 2.6, {fill: 'rgba(246,238,248,0.6)'});
  g.restore();
  text(g, T.appName, x + 30, y, {size: 20, weight: 700, fill: 'rgba(246,238,248,0.55)'});
  g.save();
  g.globalAlpha *= 0.4;
  g.fillStyle = 'rgba(246,238,248,0.7)';
  g.fillRect(x, y + 12, 92, 0.8);
  g.restore();
  g.restore();
}

export default {drawCommentStream, drawCreatorCard, drawGhostRail, drawWallMark};
