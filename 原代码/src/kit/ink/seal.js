// F5 ink kit - 印章 (seals), 题签 (vertical title slips) and cartouches.
//
// Seal characters are drawn from a small built-in vector table (篆书-flavoured,
// uniform stroke width, squared ends) so a seal never depends on a font file.
// The shapes are original drawings for this project - no font, no scanned glyph.
//
// 白文 (yin/bai): the characters are carved *into* the stone, so they print as
// paper-white grooves inside a red field. 朱文 (zhu/yang): the characters stand
// proud, so they print red on paper inside a thin red frame.
import {hashUnit} from './prng.js';
import {MINERAL, mixHex, withAlpha} from './palette.js';
import {TAU, blobPoints, smoothPath, clamp} from './geometry.js';

/** Unit-box (0..1, y down) seal glyphs. Each glyph = array of polylines. */
export const SEAL_GLYPHS = Object.freeze({
  一: [[[0.14, 0.5], [0.86, 0.5]]],
  二: [[[0.2, 0.33], [0.8, 0.33]], [[0.13, 0.67], [0.87, 0.67]]],
  三: [[[0.22, 0.24], [0.78, 0.24]], [[0.16, 0.5], [0.84, 0.5]], [[0.12, 0.76], [0.88, 0.76]]],
  山: [
    [[0.14, 0.84], [0.86, 0.84]],
    [[0.26, 0.84], [0.26, 0.44]],
    [[0.5, 0.84], [0.5, 0.14]],
    [[0.74, 0.84], [0.74, 0.44]],
  ],
  水: [
    [[0.5, 0.1], [0.5, 0.9]],
    [[0.35, 0.34], [0.17, 0.5], [0.21, 0.68]],
    [[0.66, 0.3], [0.84, 0.46], [0.8, 0.64]],
    [[0.42, 0.2], [0.29, 0.27]],
  ],
  石: [
    [[0.1, 0.18], [0.9, 0.18]],
    [[0.52, 0.18], [0.2, 0.5]],
    [[0.32, 0.5], [0.72, 0.5], [0.72, 0.87], [0.32, 0.87], [0.32, 0.5]],
  ],
  白: [
    [[0.44, 0.1], [0.5, 0.26]],
    [[0.3, 0.26], [0.7, 0.26], [0.7, 0.9], [0.3, 0.9], [0.3, 0.26]],
    [[0.3, 0.57], [0.7, 0.57]],
  ],
  工: [
    [[0.16, 0.2], [0.84, 0.2]],
    [[0.5, 0.2], [0.5, 0.8]],
    [[0.1, 0.8], [0.9, 0.8]],
  ],
  心: [
    [[0.17, 0.32], [0.26, 0.44]],
    [[0.4, 0.26], [0.45, 0.46]],
    [[0.6, 0.28], [0.69, 0.41]],
    [[0.24, 0.5], [0.5, 0.59], [0.78, 0.5], [0.78, 0.73], [0.64, 0.84]],
  ],
  印: [
    [[0.14, 0.28], [0.44, 0.22]],
    [[0.12, 0.48], [0.44, 0.41]],
    [[0.14, 0.68], [0.44, 0.6]],
    [[0.62, 0.12], [0.62, 0.72]],
    [[0.62, 0.3], [0.84, 0.34], [0.86, 0.56], [0.72, 0.74]],
  ],
  天: [
    [[0.12, 0.16], [0.88, 0.16]],
    [[0.2, 0.42], [0.8, 0.42]],
    [[0.5, 0.42], [0.18, 0.88]],
    [[0.5, 0.42], [0.84, 0.88]],
  ],
  木: [
    [[0.14, 0.3], [0.86, 0.3]],
    [[0.5, 0.1], [0.5, 0.92]],
    [[0.5, 0.46], [0.2, 0.88]],
    [[0.5, 0.46], [0.82, 0.88]],
  ],
  日: [
    [[0.28, 0.14], [0.72, 0.14], [0.72, 0.88], [0.28, 0.88], [0.28, 0.14]],
    [[0.28, 0.5], [0.72, 0.5]],
  ],
  月: [
    [[0.28, 0.12], [0.3, 0.9]],
    [[0.28, 0.12], [0.7, 0.15]],
    [[0.7, 0.15], [0.68, 0.9]],
    [[0.3, 0.9], [0.68, 0.9]],
    [[0.28, 0.4], [0.69, 0.4]],
    [[0.28, 0.64], [0.69, 0.64]],
  ],
});

export const SEAL_GLYPH_LIST = Object.freeze(Object.keys(SEAL_GLYPHS));

/** Which characters in a string this kit can carve. */
export function sealSupports(chars) {
  return Array.from(String(chars)).filter((c) => SEAL_GLYPHS[c]).length;
}

function glyphPath(g, char, box, seed) {
  const strokes = SEAL_GLYPHS[char];
  if (!strokes) return false;
  g.beginPath();
  for (const s of strokes) {
    for (let i = 0; i < s.length; i++) {
      const jx = (hashUnit(seed, i, 1) - 0.5) * 0.006;
      const jy = (hashUnit(seed, i, 2) - 0.5) * 0.006;
      const x = box.x + (s[i][0] + jx) * box.w;
      const y = box.y + (s[i][1] + jy) * box.h;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  }
  return true;
}

function layoutChars(chars, cols) {
  const list = Array.from(String(chars));
  const rows = Math.ceil(list.length / cols);
  const cells = [];
  for (let i = 0; i < list.length; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    cells.push({char: list[i], row: r, col: c, rows, cols});
  }
  return cells;
}

/** Pounced ink-paste texture inside the current clip. */
function pasteGrain(g, box, {seed, color, alpha = 0.12, count = 26}) {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = box.x + box.w * hashUnit(seed, i, 1);
    const y = box.y + box.h * hashUnit(seed, i, 2);
    const r = Math.max(0.3, box.w * (0.005 + 0.02 * hashUnit(seed, i, 3)));
    g.globalAlpha = alpha * (0.3 + 0.9 * hashUnit(seed, i, 4));
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();
}

/**
 * Traditional seal.
 * @param {CanvasRenderingContext2D} g
 * @param {object} spec
 *   x, y         top-left in the current coordinate system
 *   size         square edge length
 *   chars        e.g. '山水' (built-in glyph table)
 *   mode         'bai' (白文) | 'zhu' (朱文)
 *   columns      1 = stacked vertically, 2 = side by side
 *   color        paste colour (朱砂 by default)
 *   paper        paper tone used to knock out 白文 glyphs
 *   rotate       radians
 *   seed         deterministic texture seed
 */
export function seal(g, spec = {}) {
  const {
    x = 0, y = 0, size = 40, chars = '印', mode = 'bai', columns = 1,
    color = MINERAL.zhusha, paper = '#F4EEE0', rotate = 0, seed = 'seal',
    border = 1, alpha = 1, worn = 0.35,
  } = spec;
  const s = size;
  const box = {x: 0, y: 0, w: 1, h: 1};
  g.save();
  g.translate(x + s / 2, y + s / 2);
  if (rotate) g.rotate(rotate);
  g.translate(-s / 2, -s / 2);
  g.scale(s, s);
  g.globalAlpha = clamp(alpha, 0, 1);

  if (mode === 'bai') {
    // Red field with slightly irregular carved edges.
    const pts = blobPoints({x: 0.5, y: 0.5, rx: 0.5, ry: 0.5, seed: seed + ':field', points: 22, rough: 0.018});
    g.fillStyle = color;
    smoothPath(g, pts, true);
    g.fill();
    if (border > 0) {
      g.strokeStyle = withAlpha(mixHex(color, '#5A120C', 0.45), 0.5 * border);
      g.lineWidth = 0.018 * border;
      smoothPath(g, pts, true);
      g.stroke();
    }
    g.save();
    smoothPath(g, pts, true);
    g.clip();
    pasteGrain(g, box, {seed: seed + ':gr', color: mixHex(color, '#3A0C08', 0.5), alpha: 0.28, count: 34});
    pasteGrain(g, box, {seed: seed + ':gl', color: '#FFE9DC', alpha: 0.16, count: 22});
    // Chipped stone: tiny paper-coloured bites out of the field.
    for (let i = 0; i < Math.round(6 * worn * 4); i++) {
      const cx = hashUnit(seed, i, 31);
      const cy = hashUnit(seed, i, 32) > 0.5 ? 0.01 + 0.03 * hashUnit(seed, i, 33) : 0.96 + 0.03 * hashUnit(seed, i, 33);
      g.fillStyle = withAlpha(paper, 0.5 + 0.4 * hashUnit(seed, i, 34));
      g.beginPath();
      g.arc(cx, cy, 0.012 + 0.02 * hashUnit(seed, i, 35), 0, TAU);
      g.fill();
    }
    g.restore();
    // Carved glyphs: shadow first (depth), then paper-white groove.
    const cells = layoutChars(chars, clamp(columns, 1, 4));
    const pad = 0.13;
    const inner = 1 - pad * 2;
    for (const cell of cells) {
      const cw = inner / cell.cols;
      const ch = inner / cell.rows;
      const gb = {x: pad + cell.col * cw, y: pad + cell.row * ch, w: cw, h: ch};
      const inset = {x: gb.x + cw * 0.08, y: gb.y + ch * 0.08, w: cw * 0.84, h: ch * 0.84};
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      g.strokeStyle = withAlpha(mixHex(color, '#2A0805', 0.6), 0.55);
      g.lineWidth = 0.062;
      g.save();
      g.translate(0.008, 0.008);
      if (glyphPath(g, cell.char, inset, seed + cell.char)) g.stroke();
      g.restore();
      g.strokeStyle = withAlpha(paper, 0.97);
      g.lineWidth = 0.062;
      if (glyphPath(g, cell.char, inset, seed + cell.char)) g.stroke();
    }
  } else {
    // 朱文: thin red frame + red characters.
    if (border > 0) {
      const f = 0.05 * border;
      const pts = blobPoints({x: 0.5, y: 0.5, rx: 0.5 - f / 2, ry: 0.5 - f / 2, seed: seed + ':frame', points: 20, rough: 0.012});
      g.strokeStyle = color;
      g.lineWidth = f;
      g.lineJoin = 'miter';
      smoothPath(g, pts, true);
      g.stroke();
    }
    const cells = layoutChars(chars, clamp(columns, 1, 4));
    const pad = border > 0 ? 0.2 : 0.12;
    const inner = 1 - pad * 2;
    for (const cell of cells) {
      const cw = inner / cell.cols;
      const ch = inner / cell.rows;
      const gb = {x: pad + cell.col * cw, y: pad + cell.row * ch, w: cw, h: ch};
      const inset = {x: gb.x + cw * 0.08, y: gb.y + ch * 0.08, w: cw * 0.84, h: ch * 0.84};
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      g.strokeStyle = withAlpha(color, 0.9);
      g.lineWidth = 0.052;
      if (glyphPath(g, cell.char, inset, seed + cell.char)) g.stroke();
      // uneven paste: a lighter hairline inside the stroke
      g.strokeStyle = withAlpha('#FFE2D2', 0.18);
      g.lineWidth = 0.014;
      if (glyphPath(g, cell.char, inset, seed + cell.char)) g.stroke();
    }
    g.save();
    g.strokeStyle = 'rgba(0,0,0,0)';
    g.restore();
  }
  g.restore();
  return {x, y, size};
}

/** Ink-paste bleed: a very soft red halo under a seal (call before seal()). */
export function sealBleed(g, spec = {}) {
  const {x = 0, y = 0, size = 40, color = MINERAL.zhusha, alpha = 0.18, seed = 'bleed'} = spec;
  g.save();
  if (typeof g.filter === 'string') g.filter = 'blur(' + (size * 0.06).toFixed(2) + 'px)';
  g.fillStyle = withAlpha(color, alpha);
  const pts = blobPoints({x: x + size / 2, y: y + size / 2, rx: size * 0.54, ry: size * 0.54, seed, points: 18, rough: 0.06});
  smoothPath(g, pts, true);
  g.fill();
  g.restore();
}

/**
 * 题签 / 竖排标签框: a bordered slip with vertical characters and an optional seal.
 * Text is drawn with the caller's font - production use must pass an OFL family.
 */
export function columnLabel(g, spec = {}) {
  const {
    x = 0, y = 0, w = 40, h = 200, text = '', font = 'sans-serif', size = 22,
    color = '#17120F', paper = null, border = true, seal: sealSpec = null,
    lineGap = 1.18, align = 'center', alpha = 1, bg = null, seed = 'label',
  } = spec;
  const chars = Array.from(String(text));
  g.save();
  g.globalAlpha = clamp(alpha, 0, 1);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
  }
  if (paper) {
    g.fillStyle = paper;
    g.fillRect(x, y, w, h);
    g.save();
    g.globalAlpha *= 0.5;
    g.strokeStyle = withAlpha(color, 0.12);
    g.lineWidth = 0.8;
    g.strokeRect(x + 0.6, y + 0.6, w - 1.2, h - 1.2);
    g.restore();
  }
  if (border) {
    g.strokeStyle = withAlpha(color, 0.55);
    g.lineWidth = Math.max(0.9, w * 0.028);
    g.strokeRect(x + w * 0.06, y + w * 0.06, w * 0.88, h - w * 0.12);
    g.strokeStyle = withAlpha(color, 0.22);
    g.lineWidth = 0.8;
    g.strokeRect(x + w * 0.13, y + w * 0.13, w * 0.74, h - w * 0.26);
  }
  const step = Math.min(size * lineGap, (h - w * 0.9) / Math.max(1, chars.length));
  const top = y + w * 0.42;
  g.fillStyle = color;
  g.font = size + 'px ' + font;
  g.textAlign = align;
  g.textBaseline = 'top';
  for (let i = 0; i < chars.length; i++) {
    g.fillText(chars[i], align === 'center' ? x + w / 2 : x + w * 0.2, top + i * step);
  }
  if (sealSpec) {
    const ss = Math.min(w * 0.56, step * 0.8);
    seal(g, {
      x: x + (w - ss) / 2,
      y: y + h - ss - w * 0.18,
      size: ss,
      seed: seed + ':seal',
      ...sealSpec,
    });
  }
  g.restore();
  return {x, y, w, h};
}

/** Horizontal 匾额 / cartouche: a framed label, used for 界画 building plaques. */
export function cartouche(g, spec = {}) {
  const {
    x = 0, y = 0, w = 160, h = 40, text = '', font = 'sans-serif', size = 20,
    color = '#17120F', frame = '#8A5A2B', fill = null, alpha = 1,
  } = spec;
  g.save();
  g.globalAlpha = clamp(alpha, 0, 1);
  if (fill) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  }
  g.strokeStyle = frame;
  g.lineWidth = Math.max(1.2, h * 0.06);
  g.strokeRect(x + h * 0.06, y + h * 0.06, w - h * 0.12, h - h * 0.12);
  g.fillStyle = color;
  g.font = size + 'px ' + font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(text), x + w / 2, y + h / 2 + size * 0.04);
  g.restore();
  return {x, y, w, h};
}

export default seal;
