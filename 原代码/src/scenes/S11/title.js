// S11 · the one piece of readable period text: a tanzaku cartouche.
//
// Ukiyo-e prints put the series / print title in a narrow vertical slip
// (tanzaku) near an edge, with a publisher's seal below. Here the slip is part
// of the block itself: deckle-edged washi, a double keyblock border, a beni
// bokashi at the head and a vermilion publisher seal. The only text on the
// whole plate is the three characters 浮世绘.
import {C, L, FONT, TITLE, SEED} from './palette.js';
import {fill, line, rect, polyline, text, blobPts, disc, ellipsePts} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

const T = L.tanzaku;

function deckleSlip() {
  const pts = [];
  const n = 22;
  // left edge, top to bottom, with a 1–2 unit hand-torn wobble
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({x: T.x0 + 1.6 * Math.sin(t * 7.1) + 0.8 * Math.sin(t * 17.3), y: T.y0 + (T.y1 - T.y0) * t});
  }
  // bottom edge, right to left
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    pts.push({x: T.x1 - (T.x1 - T.x0) * t, y: T.y1 + 1.2 * Math.sin(t * 9.4) - 0.6 * Math.sin(t * 21)});
  }
  // right edge, bottom to top
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({x: T.x1 + 1.5 * Math.sin(t * 6.3 + 1.2), y: T.y1 - (T.y1 - T.y0) * t});
  }
  // top edge, left to right
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    pts.push({x: T.x0 + (T.x1 - T.x0) * t, y: T.y0 + 1.1 * Math.sin(t * 8.2 + 0.4)});
  }
  return pts;
}

function seal(g, cx, cy, size, seed) {
  // Vermilion publisher seal. The white marks are abstract carving chips, not
  // readable characters: no extra text is allowed on the plate.
  fill(g, [
    {x: cx - size / 2, y: cy - size / 2 + 1.2},
    {x: cx + size / 2 - 1.2, y: cy - size / 2},
    {x: cx + size / 2, y: cy + size / 2 - 1.2},
    {x: cx - size / 2 + 1.2, y: cy + size / 2},
  ], C.shu, 0.95);
  line(g, cx - size / 2 + 2, cy - size / 2 + 2, cx + size / 2 - 2, cy - size / 2 + 2, 0.8, C.shuD, 0.7);
  // White wave / pine-needle chip
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push({x: cx - size * 0.28 + t * size * 0.56, y: cy + Math.sin(t * Math.PI * 2 + seed) * size * 0.11});
  }
  polyline(g, pts, size * 0.075, C.paperL, 0.9);
  disc(g, cx, cy - size * 0.2, size * 0.075, C.paperL, 0.9);
  line(g, cx - size * 0.12, cy + size * 0.2, cx + size * 0.12, cy + size * 0.2, size * 0.055, C.paperL, 0.8);
}

export function paintTitle(g) {
  const slip = deckleSlip();
  // Shadow is deliberately absent: this is ink on paper, not a floating card.
  fill(g, slip, C.paperL, 0.97);

  // Head bokashi (beni wiped into the paper), flat bands, no glow.
  rect(g, T.x0 + 1, T.y0 + 1, T.x1 - T.x0 - 2, 34, C.beniL, 0.16);
  rect(g, T.x0 + 1, T.y0 + 1, T.x1 - T.x0 - 2, 10, C.beni, 0.12);
  // A faint paper fold / grain.
  line(g, T.x0 + 8, T.y0 + 42, T.x0 + 8, T.y1 - 18, 0.5, C.paperD, 0.2);

  // Double keyblock border.
  polyline(g, slip, 1.5, C.ink, 0.9, true);
  const inner = [
    {x: T.x0 + 7, y: T.y0 + 7},
    {x: T.x1 - 7, y: T.y0 + 7},
    {x: T.x1 - 7, y: T.y1 - 7},
    {x: T.x0 + 7, y: T.y1 - 7},
  ];
  polyline(g, inner, 0.7, C.inkSoft, 0.75, true);
  // Inner head rule, a classic tanzaku detail.
  line(g, T.x0 + 10, T.y0 + 45, T.x1 - 10, T.y0 + 45, 0.7, C.inkSoft, 0.65);

  // Three characters, vertical. Each glyph is 46 units (~43 px at 1080p);
  // it is the only readable text on the plate. No drop shadow: a woodblock
  // keyline is crisp, and a soft card shadow would read as a UI label.
  const cx = (T.x0 + T.x1) / 2 + 0.5;
  const ys = [T.y0 + 74, T.y0 + 130, T.y0 + 186];
  for (let i = 0; i < TITLE.text.length; i++) {
    const ch = TITLE.text[i];
    text(g, ch, cx, ys[i], TITLE.size, TITLE.color, 'center', 'middle', TITLE.weight, FONT.zh);
  }

  // Seal at the foot, slightly off-centre like a hand-stamped block.
  seal(g, cx - 2, T.y1 - 26, 24, hashUnit(SEED.paper, 3, 9) * 6);

  // A last dry-brush tick at the very foot.
  line(g, T.x0 + 16, T.y1 - 13, T.x1 - 17, T.y1 - 14, 0.55, C.inkSoft, 0.45);
}

export default paintTitle;
