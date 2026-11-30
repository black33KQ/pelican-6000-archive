// S11 · recurring props: the conical kasa, the paper umbrella, the red lantern.
//
// They are shared by the rider (flight hat), the teahouse (lantern) and the
// travellers (umbrella / small kasa), so the same woodblock silhouette appears
// at three scales. Pure drawing functions only.
import {C} from './palette.js';
import {TAU, clamp01, lerp, fill, line, polyline, curve, disc, ellipsePts, carvedLine} from './geo.js';

export function drawKasa(g, cx, cy, rot = 0, scale = 1, alpha = 1, cord = true) {
  // A shallow, broad sugegasa seen from the side: wide brim, low rounded cone,
  // 13 woven ribs and a darker brim band. The old tall cone read as a paper
  // party hat; this silhouette is the one a Tokaido traveller would wear.
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.scale(scale, scale);
  if (alpha !== 1) g.globalAlpha = alpha;

  const brimL = {x: -54, y: 8};
  const brimR = {x: 54, y: 5};
  const apex = {x: 1, y: -29};
  const cone = [
    brimL,
    {x: -38, y: 0},
    {x: -22, y: -13},
    {x: -9, y: -23},
    apex,
    {x: 12, y: -22},
    {x: 26, y: -12},
    {x: 41, y: -1},
    brimR,
    {x: 0, y: 14},
  ];
  // A straw ground with a darker right slope and a pale left plane.
  fill(g, cone, C.straw, 0.99);
  fill(g, [
    apex, {x: 12, y: -22}, {x: 26, y: -12}, {x: 41, y: -1}, brimR,
    {x: 14, y: 8}, {x: 4, y: 0},
  ], C.strawD, 0.32);
  fill(g, [
    {x: -9, y: -23}, apex, {x: 4, y: 0}, {x: -18, y: 1}, {x: -30, y: -5},
  ], C.strawL, 0.4);
  // Keyline: brim and cone.
  polyline(g, cone, 1.7, C.ink, 0.92, true);
  const brimArc = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    brimArc.push({x: lerp(-54, 54, u), y: lerp(8, 5, u) + Math.sin(u * Math.PI) * 9});
  }
  // A thick woven brim: pale top band, dark underside and three concentric
  // weave lines. This is what makes the side silhouette read as a kasa rather
  // than as a triangular kite.
  fill(g, brimArc.map((p) => ({x: p.x, y: p.y + 2.2})).concat(brimArc.slice().reverse().map((p) => ({x: p.x, y: p.y - 8.0}))), C.strawL, 0.72);
  fill(g, brimArc.map((p) => ({x: p.x, y: p.y + 2.2})).concat(brimArc.slice().reverse().map((p) => ({x: p.x, y: p.y - 2.0}))), C.strawD, 0.4);
  for (const off of [-6.0, -3.2]) {
    polyline(g, brimArc.map((p) => ({x: p.x, y: p.y + off})), 0.55, C.strawD, 0.55);
  }
  polyline(g, brimArc.map((p) => ({x: p.x, y: p.y - 7.8})), 1.0, C.ink, 0.5);
  polyline(g, brimArc, 2.4, C.ink, 0.82);

  // 13 woven ribs, curved very slightly.
  for (let i = 0; i < 13; i++) {
    const u = (i + 0.5) / 13;
    const bx = lerp(-51, 51, u);
    const by = lerp(8, 5, u) + Math.sin(u * Math.PI) * 8;
    const mx = lerp(bx, apex.x, 0.52) + (u - 0.5) * 2;
    const my = lerp(by, apex.y, 0.52) + 1.5;
    const pts = [
      {x: lerp(apex.x, bx, 0.06), y: lerp(apex.y, by, 0.06)},
      {x: mx, y: my},
      {x: bx, y: by - 1},
    ];
    curve(g, pts, 0.55, C.inkSoft, 0.55);
    curve(g, pts.map((p) => ({x: p.x + 0.8, y: p.y + 0.6})), 0.3, C.strawL, 0.4);
  }
  // Two woven rings across the cone (concentric arcs).
  for (const r of [0.36, 0.66]) {
    const ringPts = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const x = lerp(-51, 51, u) * r;
      const y = lerp(8, 5, u) * r + Math.sin(u * Math.PI) * 8 * r - (1 - r) * 21;
      ringPts.push({x, y});
    }
    curve(g, ringPts, 0.5, C.strawD, 0.55);
  }
  // Dark band above the brim.
  line(g, -46, -1, 46, -4, 2.8, C.strawD, 0.65);
  line(g, -44, -3.4, 44, -6.4, 0.7, C.inkSoft, 0.4);
  // Rounded apex + topknot.
  fill(g, ellipsePts(apex.x, apex.y + 1, 4.2, 2.2, 0, 10), C.strawL, 0.8);
  disc(g, apex.x, apex.y - 1, 2.8, C.strawD, 0.95);
  line(g, apex.x, apex.y - 4, apex.x + 0.5, apex.y - 9, 1.1, C.ink, 0.7);
  disc(g, apex.x + 0.5, apex.y - 9.5, 1.0, C.strawL, 0.8);

  if (cord) {
    // A red chin cord trailing from the brim; in flight this reads as motion.
    curve(g, [
      {x: -49, y: 9},
      {x: -59, y: 26},
      {x: -47, y: 38},
      {x: -26, y: 31},
    ], 1.2, C.beni, 0.78);
    curve(g, [
      {x: 49, y: 7},
      {x: 58, y: 24},
      {x: 45, y: 35},
    ], 0.9, C.beni, 0.65);
    disc(g, -47, 38, 1.8, C.beniD, 0.85);
  }
  g.restore();
}

export function drawUmbrella(g, cx, cy, r, flip = 0, alpha = 1, seed = 0) {
  // Janome paper umbrella, side view: a broad dome with 12 alternating panels,
  // a scalloped rim and a bamboo pole. With flip=1 the dome turns inside out
  // (centre low, rim high, ribs exposed) — the classic rain-gust gag.
  const f = clamp01(flip);
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  // Pole and finial.
  line(g, cx, cy + 82, cx, cy - 2, 2.8, C.woodD, 0.92);
  line(g, cx + 0.9, cy + 82, cx + 0.9, cy - 2, 0.8, C.straw, 0.55);
  disc(g, cx, cy - 5, 3.0, C.ochre, 0.92);
  line(g, cx, cy - 5, cx, cy - 14, 1.4, C.woodD, 0.8);
  const n = 12;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = cx + (u - 0.5) * r * 2;
    const bulge = Math.sin(u * Math.PI);
    // Solid canopy: the upper surface plus a flat shadow chord. Calm = dome;
    // flipped = a deep bowl with the rim lifted.
    const yTop = cy - bulge * (1 - f) * 0.30 * r + bulge * f * 0.46 * r;
    const yBottom = cy + (1 - f) * 8 - f * 4;
    top.push({x, y: yTop});
    bottom.push({x: x + (u - 0.5) * 2.0, y: yBottom});
  }
  // Flat cream ground for the whole canopy (no sea showing through).
  fill(g, top.concat(bottom.slice().reverse()), C.cream, 0.98);
  // Alternating beni panels: broad wedges from the crown to the rim.
  for (let i = 0; i < n; i++) {
    if (i % 2 === 1) continue;
    fill(g, [top[i], top[i + 1], bottom[i + 1], bottom[i]], C.beniL, 0.36);
  }
  // A second, darker cream layer under the crest gives the paper thickness.
  fill(g, top.concat(top.map((p) => ({x: p.x, y: p.y + 3})).reverse()), C.paperL, 0.6);
  // A pale highlight along the crest.
  polyline(g, top.map((p) => ({x: p.x, y: p.y - 2})), 2.4, C.paperL, 0.55);
  polyline(g, top, 1.8, C.ink, 0.82);
  polyline(g, bottom, 1.4, C.ink, 0.7);
  // Scalloped rim, deep enough to read from a distance.
  for (let i = 0; i < n; i++) {
    const a = bottom[i];
    const b = bottom[i + 1];
    curve(g, [
      {x: a.x, y: a.y},
      {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + (f > 0.5 ? -7 : 7)},
      {x: b.x, y: b.y},
    ], 1.1, C.ink, 0.6);
  }
  // Ribs and tips.
  for (let i = 0; i <= n; i++) {
    line(g, cx, cy - 2, top[i].x, top[i].y + 1, 0.8, C.inkSoft, 0.6);
    disc(g, top[i].x, top[i].y, 1.3, C.beniD, 0.75);
  }
  // Inside-out ribs poke above the canopy.
  if (f > 0.35) {
    for (let i = 1; i < n; i += 2) {
      const p = top[i];
      line(g, p.x, p.y, p.x + (i % 4 === 1 ? -5 : 5), p.y - 14, 1.2, C.ink, 0.65);
      disc(g, p.x + (i % 4 === 1 ? -5 : 5), p.y - 15, 1.1, C.ochre, 0.75);
    }
  }
  // Rain drips from the rim.
  for (let i = 0; i < 5; i++) {
    const p = bottom[2 + i * 2];
    line(g, p.x, p.y + 2, p.x - 1, p.y + 9 + (i % 3) * 3, 0.6, C.paperL, 0.38);
  }
  g.restore();
}

export function drawLantern(g, x, y, sway = 0, alpha = 1) {
  g.save();
  if (alpha !== 1) g.globalAlpha = alpha;
  const cx = x + sway;
  line(g, x, y - 20, cx, y - 2, 1.4, C.ink, 0.8);
  // Cream paper body with a top/bottom cap and vermilion bands.
  fill(g, [
    {x: cx - 12, y: y - 2},
    {x: cx - 14, y: y + 12},
    {x: cx - 9, y: y + 26},
    {x: cx + 9, y: y + 26},
    {x: cx + 14, y: y + 12},
    {x: cx + 12, y: y - 2},
  ], C.cream, 0.95);
  fill(g, ellipsePts(cx, y - 2, 12, 2.8, 0, 18), C.beni, 0.9);
  fill(g, ellipsePts(cx, y + 26, 9, 2.4, 0, 18), C.woodD, 0.9);
  line(g, cx - 11, y + 6, cx + 11, y + 6, 3.2, C.beni, 0.75);
  line(g, cx - 12, y + 17, cx + 12, y + 17, 1.6, C.beni, 0.6);
  for (let i = -2; i <= 2; i++) {
    curve(g, [{x: cx + i * 5, y: y + 1}, {x: cx + i * 5 + 1.5, y: y + 12}, {x: cx + i * 5, y: y + 24}], 0.5, C.inkSoft, 0.45);
  }
  line(g, cx, y + 29, cx, y + 36, 1.0, C.beni, 0.8);
  disc(g, cx, y + 37, 1.7, C.beniD, 0.85);
  g.restore();
}

export default {drawKasa, drawUmbrella, drawLantern};
