// Abstract code surface: syntax-coloured token bars, brace geometry, line
// silhouettes, minimap, outline tree and inspector. There is deliberately no
// readable source text: the only real string in S20 is the tab label.
import {C, CODE_COLORS, L, withAlpha} from './palette.js';
import {clamp, clamp01, hash01, smoothstep} from './mathx.js';
import {
  chevron, circle, drawCheck, fillPts, line, linearGrad, roundRectPath,
  strokePts, tabPath,
} from './draw.js';

const GAP = 6;
const INDENT = 24;

/** Each entry is [kind, width]. Widths are panel units. */
export const CODE_LINES = Object.freeze([
  {indent: 0, tokens: [['kw', 44], ['var', 56], ['eq', 14], ['fn', 58], ['op', 8], ['ob', 12]]},
  {indent: 1, tokens: [['prop', 62], ['colon', 6], ['ob', 12], ['prop', 40], ['colon', 6], ['num', 20], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 56], ['colon', 6], ['num', 22], ['comma', 8], ['prop', 48], ['colon', 6], ['num', 18], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 52], ['colon', 6], ['fn', 44], ['op', 8], ['num', 20], ['cp', 8], ['comma', 8]]},
  {indent: 1, tokens: [['comment', 130]]},
  {indent: 1, tokens: [['prop', 58], ['colon', 6], ['ob', 12], ['prop', 38], ['colon', 6], ['num', 18], ['comma', 8], ['cb', 12], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 58], ['colon', 6], ['str', 86], ['comma', 8], ['str', 44], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 54], ['colon', 6], ['num', 24], ['comma', 8], ['prop', 40], ['colon', 6], ['num', 18], ['comma', 8]]},
  {indent: 1, tokens: [['cb', 12], ['comma', 8], ['comment', 96]]},
  {indent: 1, tokens: [['prop', 56], ['colon', 6], ['ob', 12], ['prop', 44], ['colon', 6], ['num', 20], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 56], ['colon', 6], ['ob', 12], ['prop', 40], ['colon', 6], ['num', 18], ['comma', 8], ['cb', 12], ['comma', 8]]},
  {indent: 1, tokens: [['prop', 54], ['colon', 6], ['num', 22], ['comma', 8], ['prop', 44], ['colon', 6], ['num', 18], ['comma', 8]]},
  {indent: 1, tokens: [['cb', 12], ['comma', 8]]},
  {indent: 0, tokens: [['prop', 44], ['colon', 6], ['ob', 12]]},
  {indent: 1, tokens: [['prop', 58], ['colon', 6], ['ob', 12], ['prop', 40], ['colon', 6], ['num', 18], ['comma', 8], ['prop', 34], ['colon', 6], ['num', 16], ['cb', 12], ['comma', 8]]},
]);

export const ERROR_LINE = 11;

/** Pre-computed line geometry: y, x0, xEnd and token x positions. */
export const LINE_GEOM = Object.freeze(
  CODE_LINES.map((row, index) => {
    const y = L.line0Y + index * L.lineH;
    const x0 = L.codeX + row.indent * INDENT;
    let x = x0;
    const tokens = row.tokens.map(([kind, w]) => {
      const t = {kind, w, x};
      x += w + GAP;
      return t;
    });
    const xEnd = x - GAP;
    return Object.freeze({index, y, x0, xEnd, tokens, height: L.tokenH});
  }),
);

export function lineGeom(index) {
  const i = clamp(Math.round(index), 0, LINE_GEOM.length - 1);
  return LINE_GEOM[i];
}

// ---------------------------------------------------------------------------
// Token painting
// ---------------------------------------------------------------------------
function brace(g, x, y, h, open, color, lw) {
  const dir = open ? 1 : -1;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x + 4 * dir, y - h / 2);
  g.quadraticCurveTo(x + 1.5 * dir, y - h / 4, x + 1.5 * dir, y);
  g.quadraticCurveTo(x + 1.5 * dir, y + h / 4, x + 4 * dir, y + h / 2);
  g.stroke();
  g.restore();
}

function paren(g, x, y, h, open, color, lw) {
  const dir = open ? 1 : -1;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 4.5 * dir, y - h / 2);
  g.quadraticCurveTo(x - 1.8 * dir, y, x + 4.5 * dir, y + h / 2);
  g.stroke();
  g.restore();
}

function tokenColor(kind) {
  return CODE_COLORS[kind] ?? C.punc;
}

function drawToken(g, kind, x, w, y, alpha = 1, hot = false) {
  const col = tokenColor(kind);
  const h = L.tokenH;
  const cy = y;
  switch (kind) {
    case 'comment': {
      const ww = Math.max(10, w);
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = withAlpha(col, 0.55);
      roundRectPath(g, x, cy - 1.7, ww, 3.4, 1.7);
      g.fill();
      g.fillStyle = withAlpha(col, 0.9);
      circle(g, {x: x - 5, y: cy}, 1.25, {fill: withAlpha(col, 0.9)});
      g.restore();
      return;
    }
    case 'ob':
      brace(g, x + 4, cy, 12, true, withAlpha(col, 0.92 * alpha), hot ? 2.0 : 1.5);
      return;
    case 'cb':
      brace(g, x + 4, cy, 12, false, withAlpha(col, 0.92 * alpha), hot ? 2.0 : 1.5);
      return;
    case 'op':
      paren(g, x + 3, cy, 12, true, withAlpha(col, 0.9 * alpha), 1.5);
      return;
    case 'cp':
      paren(g, x + 3, cy, 12, false, withAlpha(col, 0.9 * alpha), 1.5);
      return;
    case 'eq': {
      g.save();
      g.globalAlpha *= alpha;
      g.strokeStyle = col;
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, cy - 2.2);
      g.lineTo(x + 10, cy - 2.2);
      g.moveTo(x, cy + 2.2);
      g.lineTo(x + 10, cy + 2.2);
      g.stroke();
      g.restore();
      return;
    }
    case 'arrow': {
      g.save();
      g.globalAlpha *= alpha;
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x, cy - 1.6);
      g.lineTo(x + 5, cy + 3.4);
      g.moveTo(x, cy - 1.6);
      g.lineTo(x + 6, cy - 1.6);
      g.stroke();
      g.restore();
      return;
    }
    case 'colon': {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = col;
      circle(g, {x: x + 2.5, y: cy - 3}, 1.25, {fill: col});
      circle(g, {x: x + 2.5, y: cy + 3}, 1.25, {fill: col});
      g.restore();
      return;
    }
    case 'comma': {
      g.save();
      g.globalAlpha *= alpha;
      g.strokeStyle = col;
      g.lineWidth = 1.7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + 2, cy + 1.5);
      g.quadraticCurveTo(x + 4.2, cy + 2.6, x + 2.6, cy + 5.4);
      g.stroke();
      g.restore();
      return;
    }
    case 'semi': {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = col;
      circle(g, {x: x + 2, y: cy - 1.4}, 1.3, {fill: col});
      g.strokeStyle = col;
      g.lineWidth = 1.7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + 2.4, cy + 0.6);
      g.quadraticCurveTo(x + 4.2, cy + 2.4, x + 2.6, cy + 5.0);
      g.stroke();
      g.restore();
      return;
    }
    case 'dot': {
      circle(g, {x: x + 1.5, y: cy}, 1.5, {fill: col, alpha});
      return;
    }
    case 'str': {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = withAlpha(col, 0.16);
      g.strokeStyle = withAlpha(col, 0.72);
      g.lineWidth = 1.1;
      roundRectPath(g, x, cy - 3.2, w, 6.4, 3.2);
      g.fill();
      g.stroke();
      g.fillStyle = withAlpha(col, 0.9);
      circle(g, {x: x + 4, y: cy}, 1.15, {fill: withAlpha(col, 0.9)});
      g.restore();
      return;
    }
    case 'num': {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = withAlpha(col, 0.75);
      roundRectPath(g, x, cy - 3, w, 6, 3);
      g.fill();
      g.restore();
      return;
    }
    default: {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = withAlpha(col, kind === 'kw' ? 0.95 : 0.82);
      roundRectPath(g, x, cy - 3.2, w, 6.4, 3.2);
      g.fill();
      if (hot) {
        g.fillStyle = withAlpha(C.goldHi, 0.18);
        g.fill();
      }
      g.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Code area
// ---------------------------------------------------------------------------
export function drawGutter(g, activeIndex, done) {
  g.save();
  g.fillStyle = C.gutterBg;
  g.fillRect(L.gutterX, L.codeY, L.gutterW, L.codeBottom - L.codeY);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.gutterX + L.gutterW + 0.5, L.codeY);
  g.lineTo(L.gutterX + L.gutterW + 0.5, L.codeBottom);
  g.stroke();

  for (const geom of LINE_GEOM) {
    const active = geom.index === activeIndex;
    const w = geom.index >= 9 ? 10 : 6;
    const x = L.gutterX + L.gutterW - 16 - w;
    g.fillStyle = active ? withAlpha(C.goldHi, 0.9) : withAlpha('#53616F', 0.5);
    roundRectPath(g, x, geom.y - 1.2, w, 2.4, 1.2);
    g.fill();
    if (geom.index % 5 === 4) {
      g.fillStyle = withAlpha('#53616F', 0.28);
      g.fillRect(L.gutterX + 9, geom.y - 0.5, 5, 1);
    }
  }
  // Active-line fold marker.
  const y = lineGeom(activeIndex).y;
  g.fillStyle = withAlpha(done ? C.mint : C.gold, 0.7);
  g.beginPath();
  g.moveTo(L.gutterX + L.gutterW + 1, y - 4);
  g.lineTo(L.gutterX + L.gutterW + 7, y);
  g.lineTo(L.gutterX + L.gutterW + 1, y + 4);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawCodeArea(g, {activeIndex = 12, localT = 0, pedalPhase = 0, done = 0} = {}) {
  const active = lineGeom(activeIndex);

  // Background and active-line band.
  g.save();
  g.fillStyle = C.codeBg;
  g.fillRect(L.gutterX + L.gutterW, L.codeY, L.codeRight - L.gutterX - L.gutterW, L.codeBottom - L.codeY);
  g.fillStyle = withAlpha(C.selected, 0.42);
  g.fillRect(L.gutterX + L.gutterW, active.y - L.lineH / 2, L.codeRight - L.gutterX - L.gutterW, L.lineH);
  g.fillStyle = withAlpha(C.mint, 0.035);
  g.fillRect(L.gutterX + L.gutterW, active.y - L.lineH / 2, L.codeRight - L.gutterX - L.gutterW, L.lineH);
  g.fillStyle = withAlpha(C.gold, 0.8);
  g.fillRect(L.gutterX + L.gutterW, active.y - L.lineH / 2, 2, L.lineH);
  g.restore();

  // Indent guides.
  for (const x of [L.codeX + 24, L.codeX + 48]) {
    g.save();
    g.strokeStyle = withAlpha('#53616F', 0.16);
    g.lineWidth = 1;
    g.setLineDash([2, 7]);
    g.beginPath();
    g.moveTo(x, L.codeY + 10);
    g.lineTo(x, L.codeBottom - 8);
    g.stroke();
    g.restore();
  }

  // Inactive lines.
  for (const geom of LINE_GEOM) {
    if (geom.index === activeIndex) continue;
    const row = CODE_LINES[geom.index];
    const dim = geom.index === ERROR_LINE ? 1 : 0.9;
    for (const t of geom.tokens) drawToken(g, t.kind, t.x, t.w, geom.y, 0.78 * dim, false);
  }

  // Active line: brighter, with a thin underline on the last token and a caret.
  for (const t of active.tokens) drawToken(g, t.kind, t.x, t.w, active.y, 1, true);
  const last = active.tokens[active.tokens.length - 1];
  g.save();
  g.strokeStyle = withAlpha(C.goldHi, 0.55 + 0.25 * done);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(last.x, active.y + 6.4);
  g.lineTo(last.x + last.w, active.y + 6.4);
  g.stroke();
  g.restore();

  // Blinking caret (2 Hz, crisp, deterministic).
  const caretOn = Math.floor(localT * 2) % 2 === 0;
  if (caretOn) {
    g.save();
    g.fillStyle = withAlpha(C.goldHi, 0.95);
    g.fillRect(active.xEnd + 10, active.y - 7.4, 1.8, 14.8);
    g.fillStyle = withAlpha(C.goldHi, 0.12);
    g.fillRect(active.xEnd + 7.6, active.y - 8.6, 6.6, 17.2);
    g.restore();
  }

  // Error squiggle on the primaries line. The wobble follows the pedal phase
  // and resolves into a mint underline on the compile beat.
  const err = lineGeom(ERROR_LINE);
  const resolved = clamp01(done);
  const amp = (1 - resolved) * (1.0 + 1.7 * Math.abs(Math.sin(pedalPhase * Math.PI * 2)));
  const col = resolved > 0.45 ? C.mint : C.error;
  const x0 = err.x0 + 2;
  const x1 = err.xEnd + 4;
  g.save();
  g.strokeStyle = withAlpha(col, 0.9);
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  g.beginPath();
  const n = 46;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const y = err.y + 8.2 + Math.sin(t * Math.PI * 12) * amp;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  if (resolved > 0.02) {
    drawCheck(g, x1 + 8, err.y + 8.2, 4.4, C.mint, resolved, 1.5);
  }
  g.restore();

  // Line-end fold chevrons on a few structural rows.
  for (const idx of [4, 8, 12]) {
    const geom = lineGeom(idx);
    chevron(g, geom.xEnd + 16, geom.y, 3.2, 'right', withAlpha('#53616F', 0.35), 1.1);
  }

  drawGutter(g, activeIndex, done);
}

// ---------------------------------------------------------------------------
// Minimap
// ---------------------------------------------------------------------------
export function drawMinimap(g, {activeIndex = 12, localT = 0} = {}) {
  const x = L.miniX;
  const y0 = 162;
  const h = 292;
  g.save();
  g.fillStyle = C.inset;
  g.fillRect(x - 8, L.codeY, L.miniW + 8, L.codeBottom - L.codeY);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 9, L.codeY);
  g.lineTo(x - 9, L.codeBottom);
  g.stroke();

  const rowH = 9.2;
  for (let i = 0; i < 30; i++) {
    const row = CODE_LINES[i % CODE_LINES.length];
    const ry = y0 + i * rowH;
    const rnd = hash01(i * 7 + 3, 20);
    const indent = (row.indent ?? 0) * 5.5;
    let cx = x + 4 + indent;
    const count = 2 + Math.floor(rnd * 3);
    for (let j = 0; j < count; j++) {
      const r2 = hash01(i * 31 + j * 5 + 1, 21);
      const w = 8 + r2 * 34;
      const col = [C.blue, C.sand, C.mint, C.punc, C.lilac][Math.floor(r2 * 5) % 5];
      g.fillStyle = withAlpha(col, 0.3 + (i % 5 === 0 ? 0.15 : 0));
      g.fillRect(cx, ry, Math.min(w, x + L.miniW - 6 - cx), 2.0);
      cx += w + 5;
      if (cx > x + L.miniW - 8) break;
    }
  }

  // Viewport band follows the active line.
  const bandY = y0 + (activeIndex / LINE_GEOM.length) * (rowH * 26) - 12;
  g.fillStyle = withAlpha(C.mint, 0.05);
  g.fillRect(x - 4, bandY, L.miniW + 2, 92);
  g.strokeStyle = withAlpha(C.mint, 0.22);
  g.lineWidth = 1;
  g.strokeRect(x - 4, bandY, L.miniW + 2, 92);

  // Scroll track, then thumb.
  g.fillStyle = withAlpha('#2A3744', 0.6);
  roundRectPath(g, L.scrollX, L.codeY + 6, 5, h, 2.5);
  g.fill();
  g.fillStyle = withAlpha('#4A5A69', 0.55);
  roundRectPath(g, L.scrollX, L.codeY + 8 + (activeIndex / 15) * 240, 5, 58, 2.5);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// Outline + inspector
// ---------------------------------------------------------------------------
const TREE_ROWS = Object.freeze([
  {indent: 0, kind: 'obj', w1: 92, w2: 38},
  {indent: 1, kind: 'obj', w1: 70, w2: 26},
  {indent: 2, kind: 'prop', w1: 58, w2: 20},
  {indent: 2, kind: 'prop', w1: 44, w2: 30},
  {indent: 1, kind: 'obj', w1: 48, w2: 18},
  {indent: 2, kind: 'prop', w1: 76, w2: 24},
  {indent: 2, kind: 'fn', w1: 60, w2: 34},
  {indent: 1, kind: 'obj', w1: 52, w2: 22},
  {indent: 2, kind: 'obj', w1: 68, w2: 30},
  {indent: 3, kind: 'prop', w1: 46, w2: 24},
  {indent: 3, kind: 'prop', w1: 52, w2: 18},
  {indent: 2, kind: 'obj', w1: 58, w2: 22},
]);

const TREE_ROW_FOR_PART = Object.freeze({body: 1, bill: 4, wing: 7, wheels: 8});

function treeIcon(g, x, y, kind) {
  g.save();
  g.strokeStyle = withAlpha(C.textDim, 0.65);
  g.fillStyle = withAlpha(C.textDim, 0.28);
  g.lineWidth = 1.1;
  if (kind === 'obj') {
    roundRectPath(g, x, y - 4, 8, 8, 1.8);
    g.stroke();
  } else if (kind === 'fn') {
    roundRectPath(g, x, y - 4.4, 8, 8.8, 4.4);
    g.stroke();
  } else if (kind === 'prop') {
    g.beginPath();
    g.moveTo(x + 1, y);
    g.lineTo(x + 3.4, y - 3.4);
    g.lineTo(x + 7, y);
    g.lineTo(x + 3.4, y + 3.4);
    g.closePath();
    g.fill();
  }
  g.restore();
}

export function drawOutline(g, {part = null, weight = 0, localT = 0} = {}) {
  const x = L.outlineX;
  g.save();
  g.fillStyle = C.inset;
  g.fillRect(x - 8, L.codeY, L.outlineW + 8, L.codeBottom - L.codeY);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 9, L.codeY);
  g.lineTo(x - 9, L.codeBottom);
  g.stroke();

  // Header.
  chevron(g, x + 6, 160, 3.2, 'down', withAlpha(C.textDim, 0.8), 1.2);
  g.fillStyle = withAlpha(C.textDim, 0.6);
  roundRectPath(g, x + 18, 157.4, 56, 5.2, 2.6);
  g.fill();
  g.fillStyle = withAlpha(C.textDim, 0.25);
  roundRectPath(g, x + 82, 158.2, 28, 3.6, 1.8);
  g.fill();
  g.strokeStyle = C.borderSoft;
  g.beginPath();
  g.moveTo(x, 174);
  g.lineTo(x + L.outlineW - 18, 174);
  g.stroke();

  const rowY = (i) => 188 + i * 20.2;
  TREE_ROWS.forEach((row, i) => {
    const y = rowY(i);
    const active = part !== null && TREE_ROW_FOR_PART[part] === i;
    if (active) {
      g.fillStyle = withAlpha(C.mint, 0.06 + 0.04 * weight);
      roundRectPath(g, x, y - 8, L.outlineW - 18, 16, 4);
      g.fill();
      g.fillStyle = withAlpha(C.mint, 0.8);
      g.fillRect(x, y - 8, 2, 16);
    }
    const ix = x + 4 + row.indent * 11;
    if (row.indent > 0) {
      g.strokeStyle = withAlpha('#53616F', 0.22);
      g.lineWidth = 1;
      g.setLineDash([1.5, 3]);
      g.beginPath();
      g.moveTo(ix - 5, y - 7);
      g.lineTo(ix - 5, y + 7);
      g.stroke();
      g.setLineDash([]);
    }
    treeIcon(g, ix, y, row.kind);
    const col = active ? C.mint : C.textDim;
    const a = active ? 0.7 + 0.25 * weight : 0.28;
    g.fillStyle = withAlpha(col, a);
    roundRectPath(g, ix + 15, y - 1.8, row.w1, 3.6, 1.8);
    g.fill();
    g.fillStyle = withAlpha(active ? C.mintHi : C.textDim, active ? 0.45 : 0.14);
    roundRectPath(g, ix + 20 + row.w1, y - 1.4, row.w2, 2.8, 1.4);
    g.fill();
  });

  // A tiny node indicator on the active row.
  if (part !== null) {
    const i = TREE_ROW_FOR_PART[part];
    const y = rowY(i);
    circle(g, {x: x + L.outlineW - 32, y}, 2.4, {fill: withAlpha(C.mint, 0.85)});
  }
  g.restore();
}

export function drawInspector(g, {part = null, weight = 0, done = 0} = {}) {
  const x = L.inspectX;
  g.save();
  g.fillStyle = withAlpha(C.inset2, 0.86);
  g.fillRect(x - 8, L.codeY, L.inspectW + 8, L.codeBottom - L.codeY);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 9, L.codeY);
  g.lineTo(x - 9, L.codeBottom);
  g.stroke();

  g.fillStyle = withAlpha(C.textDim, 0.5);
  roundRectPath(g, x + 2, 157.2, 48, 5.2, 2.6);
  g.fill();
  g.fillStyle = withAlpha(C.textDim, 0.2);
  roundRectPath(g, x + 56, 158.4, 22, 3.2, 1.6);
  g.fill();
  g.strokeStyle = C.borderSoft;
  g.beginPath();
  g.moveTo(x, 174);
  g.lineTo(x + L.inspectW - 18, 174);
  g.stroke();

  // Property rows.
  for (let i = 0; i < 4; i++) {
    const y = 192 + i * 22;
    g.fillStyle = withAlpha(C.textDim, 0.22);
    roundRectPath(g, x + 2, y - 2, 38, 4, 2);
    g.fill();
    g.fillStyle = withAlpha(i === 0 ? C.sand : i === 1 ? C.mint : C.blue, 0.34);
    roundRectPath(g, x + 48, y - 2.4, 30 + i * 6, 4.8, 2.4);
    g.fill();
    if (i === 0) {
      g.fillStyle = withAlpha(C.gold, 0.8);
      circle(g, {x: x + 122, y}, 2.2, {fill: withAlpha(C.gold, 0.8)});
    }
  }

  // Sliders.
  for (let i = 0; i < 2; i++) {
    const y = 304 + i * 26;
    g.strokeStyle = withAlpha('#53616F', 0.35);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + 2, y);
    g.lineTo(x + 116, y);
    g.stroke();
    const t = i === 0 ? 0.36 : 0.72;
    g.strokeStyle = withAlpha(C.mint, 0.6);
    g.beginPath();
    g.moveTo(x + 2, y);
    g.lineTo(x + 2 + 114 * t, y);
    g.stroke();
    circle(g, {x: x + 2 + 114 * t, y}, 3.2, {fill: C.window0, stroke: withAlpha(C.mintHi, 0.9), lw: 1.3});
  }

  // Swatch row.
  const cols = [C.sand, C.mint, C.blue, C.lilac, C.coral];
  cols.forEach((col, i) => {
    g.fillStyle = withAlpha(col, 0.48);
    roundRectPath(g, x + 2 + i * 17, 366, 12, 12, 2.4);
    g.fill();
    g.strokeStyle = withAlpha(col, 0.28);
    g.stroke();
  });

  // Toggle row.
  g.fillStyle = withAlpha(C.textDim, 0.2);
  roundRectPath(g, x + 2, 392, 26, 10, 5);
  g.fill();
  g.fillStyle = withAlpha(done > 0.5 ? C.mint : C.textDim, 0.75);
  roundRectPath(g, x + (done > 0.5 ? 18 : 3), 394, 6, 6, 3);
  g.fill();

  // A small coordinate cross in the panel corner.
  g.strokeStyle = withAlpha(C.textDim, 0.22);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + 96, 420);
  g.lineTo(x + 96, 436);
  g.moveTo(x + 88, 428);
  g.lineTo(x + 104, 428);
  g.stroke();

  g.fillStyle = withAlpha(C.mint, 0.1 + 0.1 * weight);
  g.fillRect(x - 8, L.codeBottom - 2, L.inspectW + 8, 2);
  g.restore();
}

// ---------------------------------------------------------------------------
// Status bar
// ---------------------------------------------------------------------------
export function drawStatusBar(g, {localT = 0, done = 0, progress = 0} = {}) {
  const y = L.statusY;
  g.save();
  g.fillStyle = C.chrome;
  g.fillRect(L.winX, y, L.winW, L.statusH);
  g.strokeStyle = C.borderSoft;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(L.winX, y + 0.5);
  g.lineTo(L.winX + L.winW, y + 0.5);
  g.stroke();

  // Left cluster.
  circle(g, {x: 72, y: y + 17}, 3.4, {fill: withAlpha(C.mint, 0.9)});
  const pills = [
    {x: 88, w: 28, col: C.blue},
    {x: 122, w: 38, col: C.sand},
    {x: 166, w: 24, col: C.mint},
  ];
  for (const p of pills) {
    g.fillStyle = withAlpha(p.col, 0.5);
    roundRectPath(g, p.x, y + 14, p.w, 5.4, 2.7);
    g.fill();
  }
  g.strokeStyle = withAlpha('#53616F', 0.4);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(204, y + 8);
  g.lineTo(204, y + 26);
  g.stroke();

  // Branch glyph.
  const bx = 224;
  const by = y + 17;
  g.strokeStyle = withAlpha(C.textDim, 0.65);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(bx + 3, by - 7);
  g.lineTo(bx + 3, by + 7);
  g.moveTo(bx + 3, by - 2);
  g.quadraticCurveTo(bx + 14, by - 2, bx + 14, by - 7);
  g.moveTo(bx + 3, by + 3);
  g.quadraticCurveTo(bx + 14, by + 3, bx + 14, by + 7);
  g.stroke();
  for (const p of [{x: bx + 3, y: by - 8}, {x: bx + 3, y: by + 8}, {x: bx + 14, y: by - 8}, {x: bx + 14, y: by + 8}]) {
    circle(g, p, 1.6, {fill: withAlpha(C.textDim, 0.7)});
  }

  // Centre progress track.
  const tx = 640;
  const tw = 220;
  g.fillStyle = withAlpha('#53616F', 0.22);
  roundRectPath(g, tx, y + 16, tw, 2.4, 1.2);
  g.fill();
  g.fillStyle = withAlpha(C.mint, 0.55);
  roundRectPath(g, tx, y + 16, Math.max(0.01, tw * clamp01(progress)), 2.4, 1.2);
  g.fill();
  for (let i = 0; i <= 4; i++) {
    g.fillStyle = withAlpha(i / 4 <= progress ? C.mintHi : '#53616F', i / 4 <= progress ? 0.8 : 0.4);
    g.fillRect(tx + (tw * i) / 4 - 0.6, y + 13, 1.2, 8);
  }

  // Right cluster: sync glyph, ring/check, blocks.
  const rx = 1190;
  g.strokeStyle = withAlpha(C.textDim, 0.55);
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(rx, y + 17, 6, 0.4, 2.6);
  g.stroke();
  g.beginPath();
  g.arc(rx + 12, y + 17, 6, 3.6, 5.9);
  g.stroke();
  g.fillStyle = withAlpha(C.textDim, 0.75);
  g.beginPath();
  g.moveTo(rx + 1.2, y + 10.6);
  g.lineTo(rx + 5.8, y + 12.2);
  g.lineTo(rx + 3.2, y + 15.2);
  g.closePath();
  g.fill();

  // Completion ring, morphing into a check.
  const cx = 1300;
  const cy = y + 17;
  circle(g, {x: cx, y: cy}, 9.2, {stroke: withAlpha('#53616F', 0.4), lw: 1.2});
  if (progress > 0.01) {
    g.save();
    g.strokeStyle = withAlpha(C.mint, 0.8);
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(cx, cy, 9.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(progress));
    g.stroke();
    g.restore();
  }
  drawCheck(g, cx, cy, 4.6, C.mint, done, 1.5);

  // Sync blocks.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = withAlpha(i < Math.round(progress * 3) ? C.mint : '#53616F', i < Math.round(progress * 3) ? 0.65 : 0.28);
    roundRectPath(g, 1330 + i * 15, y + 14, 10, 6, 2);
    g.fill();
  }
  g.fillStyle = withAlpha(C.gold, 0.25 + 0.25 * done);
  g.fillRect(L.winX, y + L.statusH - 1.5, L.winW, 1.5);
  g.restore();
}

export {GAP, INDENT};