// S19 · the phone hardware, the two dark mattes and the in-screen chrome that
// never overlaps the rider (status bar / app bar / rate pill).
//
// The screen itself is NOT painted: it is a window onto the same world drawn by
// world.js. That is what lets the rider leave the 9:16 frame without ever being
// clipped or covered.
import {C, FONT, L, T, font, zhWidth} from './palette.js';
import {TAU, clamp01, easeOutCubic, pulse, smoothstep, window01} from './mathx.js';
import {
  arc, circle, eyePath, line, linGrad, radGrad, roundRect, roundRectPath, roundRectSub,
  text,
} from './draw.js';

const S = L.screen;

/** Screen rounded-rect clip (caller owns save/restore). */
export function screenClip(g) {
  roundRectPath(g, S.x, S.y, S.w, S.h, S.r);
  g.clip();
}

/** 0 -> 1 slam of the two mattes during the first 0.28 s. */
export function matteOpen(localT) {
  return clamp01(easeOutCubic(clamp01((localT - 0.02) / 0.26)));
}

/** Phone entrance: a 0.965 -> 1.0 pop with a short fade. */
export function phoneEntrance(localT) {
  const e = clamp01((localT - 0.16) / 0.20);
  return {
    alpha: smoothstep(0.16, 0.32, localT),
    scale: 0.985 + 0.015 * easeOutCubic(e),
    on: localT >= 0.16,
  };
}

function drawMatteSide(g, x0, w, dir) {
  // dir +1 = left band (darkest at x0), -1 = right band.
  const grad = dir > 0
    ? linGrad(g, x0, 0, x0 + w, 0, [
      [0, 'rgba(2,1,6,0.95)'],
      [0.55, 'rgba(4,2,10,0.90)'],
      [0.86, 'rgba(9,4,18,0.83)'],
      [1, 'rgba(18,8,30,0.72)'],
    ])
    : linGrad(g, x0, 0, x0 + w, 0, [
      [0, 'rgba(18,8,30,0.72)'],
      [0.14, 'rgba(9,4,18,0.83)'],
      [0.45, 'rgba(4,2,10,0.90)'],
      [1, 'rgba(2,1,6,0.95)'],
    ]);
  g.fillStyle = grad;
  g.fillRect(x0, 0, w, L.H);

  // Cool spill from the screen edge.
  const edgeX = dir > 0 ? x0 + w : x0;
  g.save();
  g.globalAlpha *= 0.5;
  g.fillStyle = dir > 0
    ? linGrad(g, edgeX - 90, 0, edgeX, 0, [
      [0, 'rgba(79,232,255,0)'],
      [0.62, 'rgba(255,62,154,0.045)'],
      [1, 'rgba(79,232,255,0.10)'],
    ])
    : linGrad(g, edgeX, 0, edgeX + 90, 0, [
      [0, 'rgba(79,232,255,0.10)'],
      [0.38, 'rgba(255,62,154,0.045)'],
      [1, 'rgba(79,232,255,0)'],
    ]);
  g.fillRect(dir > 0 ? edgeX - 90 : edgeX, 0, 90, L.H);
  g.restore();

  // Faint vertical scrim lines: the matte reads as a dark studio wall.
  g.save();
  g.globalAlpha *= 0.16;
  for (let i = 0; i < 3; i++) {
    const x = edgeX + (dir > 0 ? -1 : 1) * (26 + i * 46);
    g.fillStyle = 'rgba(180,140,220,0.16)';
    g.fillRect(x, 0, 0.7, L.H);
  }
  g.restore();

  // A handful of bokeh dots for depth (deterministic positions).
  g.save();
  for (let i = 0; i < 10; i++) {
    const bx = edgeX + (dir > 0 ? -1 : 1) * (30 + ((i * 97) % 370));
    const by = 100 + ((i * 197) % 760);
    const r = 16 + ((i * 53) % 46);
    g.globalAlpha = 0.05 + (i % 3) * 0.018;
    g.fillStyle = radGrad(g, bx, by, 0, r, [
      [0, i % 2 === 0 ? 'rgba(255,62,154,0.6)' : 'rgba(79,232,255,0.5)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    g.beginPath();
    g.arc(bx, by, r, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** Both mattes plus the slam accent. Returns the current band width. */
export function drawMatte(g, localT) {
  const open = matteOpen(localT);
  const w = L.matteL * open;
  if (w > 0.6) {
    drawMatteSide(g, 0, w, 1);
    drawMatteSide(g, L.W - w, w, -1);
  }
  // Leading edge highlight while the mattes are still moving.
  const moving = 1 - clamp01((localT - 0.04) / 0.34);
  if (moving > 0.01) {
    g.save();
    g.globalAlpha *= Math.min(1, moving * 1.6);
    g.fillStyle = 'rgba(200,250,255,0.55)';
    g.fillRect(Math.max(0, w - 1.2), 0, 2.4, L.H);
    g.fillRect(L.W - w - 1.2, 0, 2.4, L.H);
    g.globalAlpha *= 0.35;
    g.fillStyle = 'rgba(255,62,154,0.55)';
    g.fillRect(Math.max(0, w - 7), 0, 14, L.H);
    g.fillRect(L.W - w - 7, 0, 14, L.H);
    g.restore();
  }
  return w;
}

/** Phone body ring, buttons and glass edge. Screen interior untouched. */
export function drawPhone(g, localT) {
  const e = phoneEntrance(localT);
  if (!e.on || e.alpha <= 0.001) return;
  const b = L.body;
  g.save();
  g.globalAlpha *= e.alpha;
  g.translate(750, 500);
  g.scale(e.scale, e.scale);
  g.translate(-750, -500);

  // Ambient bloom around the device.
  for (let i = 0; i < 3; i++) {
    g.save();
    g.globalAlpha *= 0.16 - i * 0.04;
    g.strokeStyle = i === 0 ? C.cyan : C.pink;
    g.lineWidth = 22 - i * 6;
    roundRectPath(g, b.x - 8 - i * 7, b.y - 10 - i * 7, b.w + 16 + i * 14, b.h + 20 + i * 14, b.r + 8 + i * 7);
    g.stroke();
    g.restore();
  }

  // Body ring (outer minus inner).
  g.beginPath();
  roundRectSub(g, b.x, b.y, b.w, b.h, b.r);
  roundRectSub(g, S.x, S.y, S.w, S.h, S.r);
  g.fillStyle = linGrad(g, b.x, b.y, b.x + b.w, b.y + b.h, [
    [0, '#2B2636'],
    [0.18, '#17131F'],
    [0.62, '#0A0711'],
    [1, '#221B2C'],
  ]);
  g.fill('evenodd');

  // Bezel top highlight + bottom shade.
  g.save();
  g.globalAlpha *= 0.5;
  g.strokeStyle = 'rgba(255,255,255,0.15)';
  g.lineWidth = 1.2;
  roundRectPath(g, b.x + 0.7, b.y + 0.7, b.w - 1.4, b.h - 1.4, b.r);
  g.stroke();
  g.strokeStyle = 'rgba(255,62,154,0.20)';
  g.lineWidth = 2.2;
  roundRectPath(g, b.x - 1.4, b.y - 1.2, b.w + 2.8, b.h + 2.4, b.r + 2);
  g.stroke();
  g.restore();

  // Screen rim: dark seal + inner glass highlight.
  roundRect(g, S.x - 1.6, S.y - 1.6, S.w + 3.2, S.h + 3.2, S.r + 1, {
    stroke: 'rgba(0,0,0,0.92)', lw: 3.4,
  });
  g.save();
  g.globalAlpha *= 0.65;
  g.strokeStyle = 'rgba(160,236,255,0.34)';
  g.lineWidth = 0.9;
  roundRectPath(g, S.x + 0.6, S.y + 0.6, S.w - 1.2, S.h - 1.2, S.r);
  g.stroke();
  g.restore();

  // Side keys.
  const key = (x, y, w, h, r) => {
    roundRect(g, x, y, w, h, r, {
      fill: linGrad(g, x, y, x + w, y, [
        [0, '#060410'],
        [0.5, '#2A2438'],
        [1, '#0B0814'],
      ]),
      stroke: 'rgba(255,255,255,0.10)', lw: 0.7,
    });
  };
  key(b.x + b.w - 0.4, 286, 4.2, 62, 2.1);
  key(b.x + b.w - 0.4, 360, 4.2, 30, 2.1);
  key(b.x - 3.8, 250, 4.2, 40, 2.1);
  key(b.x - 3.8, 300, 4.2, 62, 2.1);

  g.restore();
}

/** Top + bottom scrims and the inner glass shadow, clipped to the screen. */
export function drawScreenScrim(g, localT) {
  const e = phoneEntrance(localT);
  if (e.alpha <= 0.001) return;
  g.save();
  g.globalAlpha *= e.alpha;
  screenClip(g);

  g.fillStyle = linGrad(g, 0, S.y, 0, S.y + 250, [
    [0, 'rgba(4,2,10,0.72)'],
    [0.42, 'rgba(4,2,10,0.34)'],
    [1, 'rgba(4,2,10,0)'],
  ]);
  g.fillRect(S.x, S.y, S.w, 250);

  g.fillStyle = linGrad(g, 0, 720, 0, S.y + S.h, [
    [0, 'rgba(4,2,10,0)'],
    [0.42, 'rgba(4,2,10,0.34)'],
    [1, 'rgba(4,2,10,0.8)'],
  ]);
  g.fillRect(S.x, 720, S.w, S.h - 700);

  // Inner shadow ring (four soft bands).
  const edge = 18;
  g.fillStyle = linGrad(g, S.x, 0, S.x + edge, 0, [[0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(S.x, S.y, edge, S.h);
  g.fillStyle = linGrad(g, S.x + S.w, 0, S.x + S.w - edge, 0, [[0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(S.x + S.w - edge, S.y, edge, S.h);
  g.restore();
}

/** Status bar: time, signal, wifi, battery, punch-hole camera. */
export function drawStatusBar(g, localT) {
  const e = phoneEntrance(localT);
  if (e.alpha <= 0.02) return;
  g.save();
  g.globalAlpha *= e.alpha;
  screenClip(g);

  text(g, '21:07', S.x + 20, 46, {
    size: 16, weight: 700, family: FONT.num, fill: C.text, alpha: 0.94,
    stroke: 'rgba(0,0,0,0.35)', lw: 2.4,
  });

  // Signal bars.
  for (let i = 0; i < 4; i++) {
    const h = 3.5 + i * 2.6;
    g.fillStyle = i === 3 ? 'rgba(246,238,248,0.55)' : 'rgba(246,238,248,0.92)';
    g.fillRect(938 + i * 5.4, 46 - h, 3.6, h);
  }
  // Wi-Fi arcs.
  for (let i = 0; i < 3; i++) {
    arc(g, {x: 972, y: 47}, 3.2 + i * 3.6, -Math.PI * 0.78, -Math.PI * 0.22, {
      stroke: 'rgba(246,238,248,0.9)', lw: 1.5,
    });
  }
  circle(g, {x: 972, y: 46.4}, 1.1, {fill: 'rgba(246,238,248,0.95)'});
  // Battery.
  roundRect(g, 988, 37.5, 19, 9, 2.4, {stroke: 'rgba(246,238,248,0.72)', lw: 1.1});
  g.fillStyle = 'rgba(246,238,248,0.9)';
  g.fillRect(990, 39.5, 12.6, 5);
  g.fillStyle = 'rgba(246,238,248,0.55)';
  g.fillRect(1008, 40.4, 1.8, 3.2);

  // Punch-hole camera with a tiny lens glint.
  circle(g, {x: 750, y: 37}, 5.4, {fill: '#04030A'});
  circle(g, {x: 750, y: 37}, 3.4, {stroke: 'rgba(90,60,120,0.55)', lw: 1});
  circle(g, {x: 748.9, y: 35.9}, 0.9, {fill: 'rgba(120,190,255,0.55)'});

  g.restore();
}

/** App bar: "一瞥" eye mark + wordmark + the 竖屏短视频 channel tab + search. */
export function drawAppBar(g, localT) {
  const e = phoneEntrance(localT);
  if (e.alpha <= 0.02) return;
  g.save();
  g.globalAlpha *= e.alpha;
  screenClip(g);

  // Logo tile.
  const lx = S.x + 14;
  const ly = 62;
  roundRect(g, lx, ly, 26, 26, 7.5, {
    fill: linGrad(g, lx, ly, lx + 26, ly + 26, [
      [0, C.pink],
      [0.55, '#B14BFF'],
      [1, C.cyan],
    ]),
  });
  g.save();
  g.translate(lx + 13, ly + 13);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  eyePath(g, 0, 0, 7.6, 5.0);
  g.fill();
  g.fillStyle = '#2A0033';
  circle(g, {x: 0.6, y: 0}, 2.1, {fill: '#2A0033'});
  circle(g, {x: 1.3, y: -0.8}, 0.8, {fill: 'rgba(255,255,255,0.95)'});
  g.restore();

  text(g, T.appName, lx + 34, 84, {size: 22, weight: 800, fill: C.text, alpha: 0.98});

  // Divider then the active channel tab.
  g.save();
  g.globalAlpha *= 0.18;
  g.fillStyle = C.text;
  g.fillRect(576, 64, 1, 32);
  g.restore();

  text(g, T.channel, 592, 85, {
    size: 23, weight: 700, fill: C.text, alpha: 0.97,
    stroke: 'rgba(0,0,0,0.28)', lw: 2.6,
  });
  const tw = zhWidth(T.channel, 23);
  g.save();
  g.fillStyle = linGrad(g, 592, 0, 592 + tw, 0, [
    [0, C.pink],
    [0.62, '#C44BFF'],
    [1, C.cyan],
  ]);
  g.fillRect(592, 99, tw, 3);
  g.globalAlpha *= 0.5;
  g.fillStyle = radGrad(g, 592 + tw * 0.5, 101, 0, tw * 0.7, [
    [0, 'rgba(255,62,154,0.45)'],
    [1, 'rgba(255,62,154,0)'],
  ]);
  g.fillRect(592 - 30, 96, tw + 60, 12);
  g.restore();

  // Search glyph.
  const sx = 986;
  const sy = 78;
  circle(g, {x: sx, y: sy}, 7.2, {stroke: 'rgba(246,238,248,0.86)', lw: 1.8});
  line(g, {x: sx + 5.2, y: sy + 5.2}, {x: sx + 10.4, y: sy + 10.4}, {
    stroke: 'rgba(246,238,248,0.86)', lw: 1.9,
  });

  // Hairline under the whole bar.
  g.save();
  g.globalAlpha *= 0.5;
  g.fillStyle = 'rgba(246,238,248,0.10)';
  g.fillRect(S.x + 12, 110, S.w - 24, 1);
  g.restore();

  g.restore();
}

/** 0.9x playback-rate pill, on during the bar-2/3 plateaus. */
export function drawRatePill(g, localT) {
  const w = window01(localT, 2.02, 6.35, 0.22);
  if (w <= 0.01) return;
  const e = phoneEntrance(localT);
  g.save();
  g.globalAlpha *= w * 0.95 * e.alpha;
  const x = 950;
  const y = 124;
  roundRect(g, x, y, 60, 26, 13, {fill: 'rgba(6,3,14,0.52)', stroke: 'rgba(246,238,248,0.20)', lw: 1});
  text(g, '0.9×', x + 30, y + 18.2, {
    size: 15, weight: 700, family: FONT.num, fill: 'rgba(246,238,248,0.92)', align: 'center',
  });
  g.restore();
}

/** Opening flash: one short hot frame as the mattes slam in. */
export function drawOpenFlash(g, localT) {
  const a = 1 - clamp01(localT / 0.12);
  if (a <= 0.001) return;
  g.save();
  g.globalAlpha *= a * 0.3;
  g.fillStyle = linGrad(g, 0, 0, L.W, L.H, [
    [0, 'rgba(255,240,252,0.42)'],
    [0.5, 'rgba(255,150,220,0.14)'],
    [1, 'rgba(120,240,255,0.26)'],
  ]);
  g.fillRect(0, 0, L.W, L.H);
  g.restore();
}

export default {drawMatte, drawPhone, drawScreenScrim, drawStatusBar, drawAppBar};
