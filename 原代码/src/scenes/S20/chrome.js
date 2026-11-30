// Editor chrome: plate atmosphere, window body, title bar / tabs, breadcrumb,
// activity rail, edge treatment and the final plate vignette.
import {C, L, TITLE, TITLE_FONT, withAlpha} from './palette.js';
import {clamp01, hash01, smoothstep, TAU} from './mathx.js';
import {
  chevron, circle, drawCheck, fillPts, line, linearGrad, radialGrad,
  roundRectPath, strokePts, tabPath,
} from './draw.js';

/** Out-of-window atmosphere. Fills the full plate, edge to edge. */
export function drawOuter(g) {
  g.save();
  g.fillStyle = linearGrad(g, {x: 0, y: 0}, {x: 0, y: L.H}, [
    [0, '#06090D'],
    [0.55, '#080C12'],
    [1, '#05070A'],
  ]);
  g.fillRect(0, 0, L.W, L.H);
  // Two very low glows keep the surrounding wall from reading as flat black.
  g.fillStyle = radialGrad(g, {x: 360, y: 760}, 780, [
    [0, withAlpha('#1D3A4C', 0.12)],
    [0.6, withAlpha('#1D3A4C', 0.04)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(0, 0, L.W, L.H);
  g.fillStyle = radialGrad(g, {x: 1180, y: 260}, 620, [
    [0, withAlpha('#4A3A18', 0.07)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(0, 0, L.W, L.H);

  // Faint diagonal hairlines in the outer margin only.
  g.strokeStyle = withAlpha('#7E8E9E', 0.035);
  g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const x = 40 + i * 230;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 120, L.H);
    g.stroke();
  }

  // A full-plate ground rule under the window: the 46-unit outer margin still
  // shows the world baseline, so both seams meet the neighbour at 840.
  g.strokeStyle = withAlpha('#2C4657', 0.62);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, L.ground);
  g.lineTo(L.W, L.ground);
  g.stroke();
  g.strokeStyle = withAlpha('#78A0B4', 0.2);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, L.ground - 1.5);
  g.lineTo(L.W, L.ground - 1.5);
  g.stroke();
  g.restore();
}

/** Window drop shadow + rounded body. Call once, then clip to the same path. */
export function drawWindowBody(g) {
  g.save();
  for (let i = 6; i >= 1; i--) {
    g.fillStyle = withAlpha('#000000', 0.035 + i * 0.012);
    roundRectPath(g, L.winX - i * 2.2, L.winY - i * 1.4 + 6, L.winW + i * 4.4, L.winH + i * 2.8, L.winR + i);
    g.fill();
  }
  g.fillStyle = linearGrad(g, {x: L.winX, y: L.winY}, {x: L.winX, y: L.winY + L.winH}, [
    [0, C.window0],
    [0.45, '#0A0F16'],
    [1, C.window1],
  ]);
  roundRectPath(g, L.winX, L.winY, L.winW, L.winH, L.winR);
  g.fill();
  g.restore();
}

export function windowClip(g) {
  roundRectPath(g, L.winX, L.winY, L.winW, L.winH, L.winR);
  g.clip();
}

/** Active tab, title label, window controls, file strip. */
export function drawTitleBar(g, {localT = 0, done = 0} = {}) {
  g.save();
  g.fillStyle = C.chrome;
  g.fillRect(L.winX, L.winY, L.winW, L.titleH);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX, L.winY + L.titleH + 0.5);
  g.lineTo(L.winX + L.winW, L.winY + L.titleH + 0.5);
  g.stroke();

  // App mark: two nested diamonds; invented, no real logo.
  const mx = 74;
  const my = 78;
  g.strokeStyle = withAlpha('#9BAAB8', 0.7);
  g.lineWidth = 1.2;
  roundRectPath(g, mx - 8, my - 8, 16, 16, 4);
  g.stroke();
  g.fillStyle = withAlpha(C.gold, 0.9);
  g.beginPath();
  g.moveTo(mx, my - 4.2);
  g.lineTo(mx + 4.2, my);
  g.lineTo(mx, my + 4.2);
  g.lineTo(mx - 4.2, my);
  g.closePath();
  g.fill();
  g.strokeStyle = withAlpha(C.goldHi, 0.35);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(mx + 4.8, my - 8);
  g.lineTo(mx + 8, my - 4.8);
  g.stroke();

  // Window buttons (monochrome, generic).
  for (let i = 0; i < 3; i++) {
    circle(g, {x: 108 + i * 18, y: 78}, 4.0, {
      fill: withAlpha('#46525F', i === 0 ? 0.9 : 0.55),
      stroke: withAlpha('#5F6D7B', 0.35),
      lw: 0.8,
    });
  }

  // Inactive tab behind.
  g.fillStyle = withAlpha('#080D13', 0.9);
  tabPath(g, 476, 70, 112, 40, 8);
  g.fill();
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.stroke();
  for (let i = 0; i < 3; i++) {
    g.fillStyle = withAlpha('#66727F', 0.3 - i * 0.05);
    roundRectPath(g, 494 + i * 20, 87, i === 0 ? 14 : 10, 3.4, 1.7);
    g.fill();
  }

  // Active tab.
  tabPath(g, L.tabX, L.tabY, L.tabW, L.tabH, 9);
  g.fillStyle = linearGrad(g, {x: L.tabX, y: L.tabY}, {x: L.tabX, y: L.tabY + L.tabH}, [
    [0, '#141D28'],
    [1, '#0F161F'],
  ]);
  g.fill();
  g.strokeStyle = withAlpha('#3A4856', 0.55);
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = withAlpha(C.gold, 0.95);
  g.fillRect(L.tabX, L.tabY, L.tabW, 2);
  g.fillStyle = withAlpha(C.goldHi, 0.18);
  g.fillRect(L.tabX + 2, L.tabY + 2, L.tabW - 4, 1);

  // Tab file glyph.
  g.save();
  g.strokeStyle = withAlpha(C.goldHi, 0.85);
  g.lineWidth = 1.3;
  roundRectPath(g, 196, 82, 12, 15, 2);
  g.stroke();
  g.beginPath();
  g.moveTo(202, 82);
  g.lineTo(202, 87);
  g.lineTo(208, 87);
  g.stroke();
  g.restore();

  // The one real string on the plate.
  g.save();
  g.font = TITLE_FONT;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = C.title;
  g.shadowColor = withAlpha(C.gold, 0.28);
  g.shadowBlur = 14;
  g.fillText(TITLE, 216, 95);
  g.restore();
  g.fillStyle = withAlpha(C.gold, 0.55);
  g.fillRect(216, 102.5, 122, 1.4);

  // Unsaved dot -> compiled check.
  const pulse = 0.5 + 0.5 * Math.cos((Math.PI * localT) / 1.0);
  const dotA = 1 - smoothstep(3.86, 4.02, localT);
  if (dotA > 0.01) {
    circle(g, {x: 442, y: 87}, 2.6 + 0.7 * pulse, {
      fill: withAlpha(C.gold, 0.75 * dotA),
      stroke: withAlpha(C.goldHi, 0.25 * dotA),
      lw: 0.8,
    });
  }
  if (done > 0) {
    circle(g, {x: 442, y: 87}, 7.4, {fill: withAlpha(C.mint, 0.10)});
    drawCheck(g, 442, 87, 4.2, C.mintHi, done, 1.6);
  }

  // Tab close cross.
  g.strokeStyle = withAlpha('#7A8794', 0.4);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(472, 85);
  g.lineTo(478, 91);
  g.moveTo(478, 85);
  g.lineTo(472, 91);
  g.stroke();

  // Plus.
  g.strokeStyle = withAlpha('#657382', 0.6);
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(602, 85);
  g.lineTo(610, 85);
  g.moveTo(606, 81);
  g.lineTo(606, 89);
  g.stroke();

  // Command search pill.
  const sx = 1120;
  const sy = 68;
  const sw = 168;
  const sh = 22;
  g.fillStyle = withAlpha('#080D13', 0.9);
  roundRectPath(g, sx, sy, sw, sh, 6);
  g.fill();
  g.strokeStyle = withAlpha('#2A3846', 0.6);
  g.lineWidth = 1;
  g.stroke();
  circle(g, {x: sx + 14, y: sy + 11}, 4.4, {stroke: withAlpha('#7C8A98', 0.75), lw: 1.1});
  line(g, {x: sx + 17.4, y: sy + 14.4}, {x: sx + 21, y: sy + 18}, {stroke: withAlpha('#7C8A98', 0.75), lw: 1.1});
  g.fillStyle = withAlpha('#6E7C8A', 0.25);
  roundRectPath(g, sx + 30, sy + 8.2, 74, 5.6, 2.8);
  g.fill();
  g.fillStyle = withAlpha('#6E7C8A', 0.14);
  roundRectPath(g, sx + 112, sy + 8.8, 24, 4.4, 2.2);
  g.fill();

  // Right icons (generic geometry).
  const icons = [
    {x: 1312, kind: 'split'},
    {x: 1344, kind: 'grid'},
    {x: 1376, kind: 'gear'},
    {x: 1414, kind: 'expand'},
  ];
  for (const it of icons) {
    g.save();
    g.strokeStyle = withAlpha('#71808E', 0.48);
    g.lineWidth = 1.1;
    if (it.kind === 'split') {
      rectIcon(g, it.x, 72, 7, 12);
      rectIcon(g, it.x + 9, 72, 7, 12);
    } else if (it.kind === 'grid') {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) rectIcon(g, it.x + a * 8, 72 + b * 8, 6, 6);
    } else if (it.kind === 'gear') {
      circle(g, {x: it.x + 7, y: 79}, 5, {stroke: withAlpha('#71808E', 0.55), lw: 1.1});
      circle(g, {x: it.x + 7, y: 79}, 1.8, {stroke: withAlpha('#71808E', 0.55), lw: 1.1});
    } else {
      g.beginPath();
      g.moveTo(it.x, 74);
      g.lineTo(it.x + 12, 74);
      g.moveTo(it.x, 74);
      g.lineTo(it.x, 86);
      g.moveTo(it.x + 12, 78);
      g.lineTo(it.x + 12, 86);
      g.lineTo(it.x + 4, 86);
      g.stroke();
    }
    g.restore();
  }

  g.fillStyle = withAlpha(C.gold, 0.32);
  g.fillRect(L.winX, L.winY + L.titleH, L.winW, 0.8);
  g.restore();
}

function rectIcon(g, x, y, w, h) {
  g.beginPath();
  g.moveTo(x + 1.5, y);
  g.lineTo(x + w, y);
  g.lineTo(x + w, y + h - 1.5);
  g.lineTo(x + w - 1.5, y + h);
  g.lineTo(x, y + h);
  g.lineTo(x, y + 1.5);
  g.closePath();
  g.stroke();
}

export function drawBreadcrumb(g) {
  const y = 130;
  g.save();
  g.fillStyle = withAlpha(C.window1, 0.9);
  g.fillRect(L.winX, L.winY + L.titleH, L.winW, L.breadY + 34 - (L.winY + L.titleH));
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX, 147.5);
  g.lineTo(L.winX + L.winW, 147.5);
  g.stroke();

  const crumbs = [
    {x: 126, w: 38, col: C.sand, a: 0.28},
    {x: 182, w: 58, col: C.blue, a: 0.34},
    {x: 258, w: 42, col: C.mint, a: 0.3},
    {x: 318, w: 26, col: C.textDim, a: 0.16},
  ];
  chevron(g, 114, y, 3.4, 'right', withAlpha('#6E7C8A', 0.42), 1.1);
  for (const c of crumbs) {
    g.fillStyle = withAlpha(c.col, c.a);
    roundRectPath(g, c.x, y - 2.2, c.w, 4.4, 2.2);
    g.fill();
  }
  for (const x of [166, 248, 308]) chevron(g, x, y, 2.8, 'right', withAlpha('#6E7C8A', 0.28), 1.0);

  // Right-side chips: branch state / sync / line position.
  const chips = [
    {x: 1180, w: 34, col: C.mint, a: 0.3},
    {x: 1224, w: 24, col: C.gold, a: 0.32},
    {x: 1258, w: 46, col: C.textDim, a: 0.14},
  ];
  for (const c of chips) {
    g.fillStyle = withAlpha(c.col, c.a);
    roundRectPath(g, c.x, y - 2.2, c.w, 4.4, 2.2);
    g.fill();
  }
  // A small branch glyph at the far right.
  g.strokeStyle = withAlpha('#71808E', 0.4);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(1404, y - 6);
  g.lineTo(1404, y + 6);
  g.moveTo(1404, y);
  g.quadraticCurveTo(1412, y, 1412, y + 5);
  g.stroke();
  circle(g, {x: 1404, y: y - 7}, 1.4, {fill: withAlpha(C.textDim, 0.6)});
  circle(g, {x: 1412, y: y + 6}, 1.4, {fill: withAlpha(C.textDim, 0.6)});
  g.restore();
}

export function drawActivityBar(g, {active = 0} = {}) {
  g.save();
  g.fillStyle = withAlpha('#080C11', 0.96);
  g.fillRect(L.winX, L.winY + L.titleH, L.activityW, L.codeBottom - L.winY - L.titleH);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX + L.activityW + 0.5, L.winY + L.titleH);
  g.lineTo(L.winX + L.activityW + 0.5, L.codeBottom);
  g.stroke();

  const cx = L.winX + L.activityW / 2;
  const ys = [168, 212, 256, 300];
  ys.forEach((y, i) => {
    const on = i === active;
    const col = on ? C.goldHi : '#647382';
    g.save();
    g.strokeStyle = withAlpha(col, on ? 0.92 : 0.52);
    g.fillStyle = withAlpha(col, on ? 0.3 : 0.16);
    g.lineWidth = 1.2;
    if (i === 0) {
      g.beginPath();
      g.moveTo(cx - 7, y - 4);
      g.lineTo(cx + 3, y - 4);
      g.lineTo(cx + 8, y + 1);
      g.lineTo(cx + 8, y + 9);
      g.lineTo(cx - 7, y + 9);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(cx + 3, y - 4);
      g.lineTo(cx + 3, y + 1);
      g.lineTo(cx + 8, y + 1);
      g.stroke();
    } else if (i === 1) {
      circle(g, {x: cx - 1, y: y}, 5.2, {stroke: withAlpha(col, on ? 0.92 : 0.52), lw: 1.2});
      line(g, {x: cx + 3, y: y + 4}, {x: cx + 8, y: y + 9}, {stroke: withAlpha(col, on ? 0.92 : 0.52), lw: 1.2});
    } else if (i === 2) {
      circle(g, {x: cx - 5, y: y - 6}, 2, {stroke: withAlpha(col, 0.65), lw: 1.1});
      circle(g, {x: cx + 5, y: y - 6}, 2, {stroke: withAlpha(col, 0.65), lw: 1.1});
      circle(g, {x: cx, y: y + 7}, 2, {stroke: withAlpha(col, 0.65), lw: 1.1});
      g.beginPath();
      g.moveTo(cx - 3.4, y - 5);
      g.quadraticCurveTo(cx - 1, y + 1, cx - 0.4, y + 5);
      g.moveTo(cx + 3.4, y - 5);
      g.quadraticCurveTo(cx + 1, y + 1, cx + 0.4, y + 5);
      g.stroke();
    } else {
      g.beginPath();
      g.moveTo(cx - 7, y - 5);
      g.lineTo(cx, y - 8);
      g.lineTo(cx + 7, y - 5);
      g.lineTo(cx, y - 2);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 7, y + 1);
      g.lineTo(cx, y + 4);
      g.lineTo(cx + 7, y + 1);
      g.moveTo(cx - 7, y + 5);
      g.lineTo(cx, y + 8);
      g.lineTo(cx + 7, y + 5);
      g.stroke();
    }
    g.restore();
    if (on) {
      g.fillStyle = withAlpha(C.gold, 0.9);
      g.fillRect(L.winX, y - 14, 2, 28);
      g.fillStyle = withAlpha(C.gold, 0.08);
      g.fillRect(L.winX + 2, y - 16, L.activityW - 2, 32);
    }
  });

  g.strokeStyle = withAlpha('#53616F', 0.22);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx - 10, 330);
  g.lineTo(cx + 10, 330);
  g.stroke();

  // Bottom 3x3 dot cluster.
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) {
      circle(g, {x: cx - 6 + a * 6, y: 430 + b * 6}, 1.2, {fill: withAlpha('#6E7C8A', 0.35)});
    }
  }
  g.restore();
}

/** Window border, inner highlight, seam-safe bottom gold hairline. */
export function drawWindowEdges(g) {
  g.save();
  roundRectPath(g, L.winX, L.winY, L.winW, L.winH, L.winR);
  g.strokeStyle = withAlpha('#2A3542', 0.9);
  g.lineWidth = 1.2;
  g.stroke();
  g.beginPath();
  g.moveTo(L.winX + L.winR, L.winY + 1);
  g.lineTo(L.winX + L.winW - L.winR, L.winY + 1);
  g.strokeStyle = withAlpha('#566473', 0.38);
  g.lineWidth = 1;
  g.stroke();
  g.beginPath();
  g.moveTo(L.winX + 10, L.winY + L.winH - 1.2);
  g.lineTo(L.winX + L.winW - 10, L.winY + L.winH - 1.2);
  g.strokeStyle = withAlpha(C.gold, 0.24);
  g.lineWidth = 1.2;
  g.stroke();
  // Corner registration ticks.
  const corners = [
    {x: L.winX + 3, y: L.winY + 3, dx: 1, dy: 1},
    {x: L.winX + L.winW - 3, y: L.winY + 3, dx: -1, dy: 1},
    {x: L.winX + 3, y: L.winY + L.winH - 3, dx: 1, dy: -1},
    {x: L.winX + L.winW - 3, y: L.winY + L.winH - 3, dx: -1, dy: -1},
  ];
  for (const c of corners) {
    g.strokeStyle = withAlpha(C.gold, 0.35);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(c.x, c.y + 10 * c.dy);
    g.lineTo(c.x, c.y);
    g.lineTo(c.x + 10 * c.dx, c.y);
    g.stroke();
  }
  g.restore();
}

/** Plate vignette: keeps the eye inside the window and seats the seams. */
export function drawPlateVignette(g) {
  g.save();
  g.fillStyle = radialGrad(g, {x: 750, y: 500}, 880, [
    [0, 'rgba(0,0,0,0)'],
    [0.62, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.36)'],
  ]);
  g.fillRect(0, 0, L.W, L.H);
  g.restore();
}

/** Divider between code and live preview. */
export function drawPreviewDivider(g, {localT = 0} = {}) {
  g.save();
  g.strokeStyle = withAlpha('#26313D', 0.9);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX, L.previewY + 0.5);
  g.lineTo(L.winX + L.winW, L.previewY + 0.5);
  g.stroke();
  g.fillStyle = withAlpha('#0C1218', 0.98);
  roundRectPath(g, 720, L.previewY - 3.5, 60, 7, 3.5);
  g.fill();
  for (let i = 0; i < 3; i++) {
    circle(g, {x: 738 + i * 12, y: L.previewY}, 1.15, {fill: withAlpha('#6D7B89', 0.45)});
  }
  g.restore();
}
