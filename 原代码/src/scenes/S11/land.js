// S11 · sky, cloud banks, Fuji, far ranges and the bay.
//
// All bokashi are wiped-pigment bands: a vertical gradient plus flat horizontal
// pull-marks. Cloud edges are keyblock outlines, never soft airbrush fades.
import {C, L, SEED} from './palette.js';
import {
  TAU, clamp, clamp01, lerp, fill, rect, line, segs, polyline, curve,
  carvedLine, disc, ring, ellipsePts, smoothOpen, bez2, add, mul, normalOf,
  unitOf, atLine, arcPts,
} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------
export function cloudBand(g, o) {
  const {x0, x1, cy, thick} = o;
  const color = o.color ?? C.cloud;
  const alpha = o.alpha ?? 0.8;
  const seed = o.seed ?? 0;
  const n = Math.max(10, o.n ?? 20);
  const top = [];
  const bot = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = lerp(x0, x1, u);
    const wave = Math.sin(u * Math.PI * 2.2 + seed) * (o.wave ?? 5);
    const taper = Math.sin(Math.PI * clamp01(u)) ** 0.35;
    top.push({x, y: cy - (thick * 0.5) * taper + wave * 0.45});
    bot.push({x, y: cy + (thick * 0.5) * taper + Math.sin(u * Math.PI * 3.1 + seed * 1.4) * (o.wave ?? 5) * 0.8});
  }
  const shape = top.concat(bot.slice().reverse());
  fill(g, shape, color, alpha);
  carvedLine(g, top, o.inkW ?? 1.05, C.ink, 0.5, seed + 1.3, false);
  polyline(g, bot, 0.7, C.ink, 0.28);
  polyline(g, bot.map((p) => ({x: p.x, y: p.y - 2.2})), 2.0, C.paperL, 0.32);
  // One interior pull line and a few rolled curls.
  polyline(g, top.map((p) => ({x: p.x, y: p.y + thick * 0.28})), 0.7, C.paperL, 0.18);
  for (let i = 0; i < 3; i++) {
    const p = atLine(top, 0.14 + i * 0.32 + 0.05 * Math.sin(seed + i));
    curve(g, [
      {x: p.x - 16, y: p.y + thick * 0.18},
      {x: p.x, y: p.y - 2},
      {x: p.x + 16, y: p.y + thick * 0.2},
    ], 0.6, C.ink, 0.22);
  }
  return shape;
}

function sunDisc(g) {
  // A pale storm sun behind the cloud deck. Flat disc, no rays, no glow.
  disc(g, 268, 168, 44, C.moon, 0.34);
  ring(g, 268, 168, 44, 0.7, C.paperL, 0.18, 40);
}

function birds(g, lt, gust) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = 238 + i * 34 + Math.sin(lt * 0.55 + i * 1.7) * 4 + gust * (i - 3) * 2.6;
    const y = 262 + Math.sin(i * 2.1) * 18 + Math.cos(lt * 0.7 + i) * 2.5 - gust * 8;
    const s = 6.4 + 1.4 * Math.sin(i * 1.3);
    curve(g, [{x: x - s, y: y - 1.2}, {x: x, y: y - 3.2}, {x: x + s, y: y - 1.0}], 0.9, C.ink, 0.82);
    curve(g, [{x: x - s * 0.2, y: y - 2.2}, {x: x, y: y + 1.5}, {x: x + s * 0.3, y: y - 2.2}], 0.6, C.ink, 0.5);
  }
}

export function paintSky(g, lt) {
  const grad = g.createLinearGradient(0, 0, 0, 610);
  grad.addColorStop(0, '#1B3555');
  grad.addColorStop(0.22, '#284A69');
  grad.addColorStop(0.48, '#4F718E');
  grad.addColorStop(0.7, '#8FA3AC');
  grad.addColorStop(0.86, '#D2AE91');
  grad.addColorStop(1, '#E6C09B');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, 1500, 610);
  g.restore();

  // Horizontal baren pull-marks; no vertical blend.
  for (let i = 0; i < 24; i++) {
    const y = 8 + i * 24 + (hashUnit(SEED.sky, i, 1) - 0.5) * 9;
    const h = 1 + hashUnit(SEED.sky, i, 2) * 5;
    const x0 = -20 + hashUnit(SEED.sky, i, 3) * 80;
    const x1 = 1520 - hashUnit(SEED.sky, i, 4) * 80;
    rect(g, x0, y, x1 - x0, h, i % 3 === 0 ? C.beroD : C.paperL, 0.035);
  }
  // Broad bokashi bands with hard, wiped edges: the sky is printed in passes.
  const bands = [
    {y: 0, h: 64, c: '#1B3555', a: 0.05},
    {y: 82, h: 54, c: C.ai, a: 0.04},
    {y: 172, h: 48, c: C.bero, a: 0.035},
    {y: 286, h: 46, c: C.paperL, a: 0.03},
    {y: 392, h: 42, c: C.beniL, a: 0.035},
    {y: 480, h: 42, c: C.paperL, a: 0.05},
  ];
  for (const b of bands) rect(g, 0, b.y, 1500, b.h, b.c, b.a);

  // Faint vertical woodgrain in the blue field.
  for (let i = 0; i < 26; i++) {
    const x = hashUnit(SEED.sky, i, 7) * 1500;
    line(g, x, 0, x + 2, 520, 0.55, C.beroD, 0.07);
  }

  sunDisc(g);

  // High indigo cloud bank (behind the tanzaku), broken into three strips so
  // it reads as a woodblock squall line rather than one blue pill.
  cloudBand(g, {x0: 760, x1: 1520, cy: 82, thick: 34, color: C.aiD, alpha: 0.52, seed: 1.2, wave: 8, n: 28});
  cloudBand(g, {x0: 880, x1: 1500, cy: 120, thick: 30, color: C.beroD, alpha: 0.46, seed: 2.4, wave: 6, n: 26});
  cloudBand(g, {x0: 700, x1: 1200, cy: 152, thick: 17, color: C.cloudD, alpha: 0.28, seed: 3.1, wave: 4, n: 20});

  // Middle cream / grey kasumi.
  cloudBand(g, {x0: -30, x1: 760, cy: 336, thick: 44, color: C.cloud, alpha: 0.7, seed: 3.7, wave: 8, n: 26});
  cloudBand(g, {x0: 420, x1: 980, cy: 302, thick: 26, color: C.paperL, alpha: 0.45, seed: 4.1, wave: 6, n: 20});
  cloudBand(g, {x0: 900, x1: 1280, cy: 286, thick: 30, color: C.paperL, alpha: 0.42, seed: 5.2, wave: 6, n: 20});

  // A low dark band behind Fuji.
  cloudBand(g, {x0: 40, x1: 720, cy: 486, thick: 30, color: C.beroL, alpha: 0.42, seed: 6.1, wave: 5});

  birds(g, lt, 0.2);
}

// ---------------------------------------------------------------------------
// Fuji
// ---------------------------------------------------------------------------
export function paintFuji(g) {
  const F = L.fuji;
  const peak = {x: F.cx, y: F.peak};
  const left = {x: F.cx - F.half, y: F.base};
  const right = {x: F.cx + F.half, y: F.base};
  const leftPath = bez2(left, {x: F.cx - 115, y: F.peak + 126}, peak, 20);
  const rightPath = bez2(peak, {x: F.cx + 108, y: F.peak + 120}, right, 20);
  const silhouette = leftPath.concat(rightPath.slice(1));

  // A 2-unit misregistered blue block under the mountain, as if the printer
  // pulled the colour block a hair off the keyblock.
  fill(g, silhouette.map((p) => ({x: p.x + 2.0, y: p.y + 1.6})), C.beroD, 0.2);
  fill(g, silhouette, C.beroL, 0.92);
  // Right-face shadow: a flat darker block, edge follows the ridge.
  const shade = [
    peak,
    ...rightPath.slice(4),
    {x: F.cx + 44, y: F.base},
    {x: F.cx + 16, y: F.base},
  ];
  fill(g, shade, C.bero, 0.62);
  // Rock strata, three dry horizontal strokes.
  for (let i = 0; i < 4; i++) {
    const y = 438 + i * 28;
    const spread = 24 + i * 42;
    line(g, F.cx - spread * 0.7, y, F.cx + spread * 0.75, y + 1, 0.8, C.beroD, 0.22);
  }

  // Snow cap with the classic finger edge.
  const capY = 414;
  const capL = {x: F.cx - 74, y: capY};
  const capR = {x: F.cx + 78, y: capY};
  const cap = [];
  cap.push(capL);
  const topEdge = bez2(capL, {x: F.cx - 38, y: F.peak - 2}, peak, 8);
  cap.push(...topEdge.slice(1));
  const topEdge2 = bez2(peak, {x: F.cx + 40, y: F.peak + 1}, capR, 8);
  cap.push(...topEdge2.slice(1));
  const fingers = [
    {x: F.cx + 64, y: 436},
    {x: F.cx + 54, y: 424},
    {x: F.cx + 44, y: 448},
    {x: F.cx + 31, y: 428},
    {x: F.cx + 19, y: 444},
    {x: F.cx + 6, y: 426},
    {x: F.cx - 8, y: 450},
    {x: F.cx - 20, y: 429},
    {x: F.cx - 32, y: 446},
    {x: F.cx - 46, y: 425},
    {x: F.cx - 58, y: 442},
    {x: F.cx - 68, y: 424},
  ];
  cap.push(...fingers);
  fill(g, cap, C.cream, 0.96);
  carvedLine(g, cap, 1.2, C.ink, 0.55, 2.7, false);
  // Snow grooves.
  for (let i = 0; i < 5; i++) {
    const x = F.cx - 52 + i * 26;
    const y0 = 424 + (i % 2) * 4;
    curve(g, [
      {x, y: y0},
      {x: x - 2, y: y0 + 30},
      {x: x + 4, y: y0 + 60},
      {x: x + 1, y: y0 + 88},
    ], 0.8, C.beroPale, 0.55);
  }
  // Ridge keyline.
  carvedLine(g, leftPath, 2.1, C.ink, 0.78, 3.1, false);
  carvedLine(g, rightPath, 1.7, C.ink, 0.62, 4.4, false);
  line(g, F.cx, F.peak + 1, F.cx + 2, F.peak + 46, 1.1, C.inkSoft, 0.35);
  curve(g, [{x: F.cx + 2, y: F.peak + 42}, {x: F.cx + 13, y: 455}, {x: F.cx + 22, y: 510}, {x: F.cx + 34, y: F.base - 2}], 1.2, C.beroD, 0.45);
  curve(g, [{x: F.cx - 10, y: 454}, {x: F.cx - 20, y: 500}, {x: F.cx - 30, y: F.base - 4}], 1.0, C.beroD, 0.3);

  // Low cream cloud crossing the foot of Fuji.
  cloudBand(g, {x0: 150, x1: 780, cy: 534, thick: 30, color: C.paperL, alpha: 0.92, seed: 8.2, wave: 4.5});
  // A dark forest line at the foot gives Fuji its scale.
  for (let x = 242; x <= 708; x += 9) {
    const h = 3 + hashUnit(SEED.cloud, (x / 9) | 0, 11) * 7;
    line(g, x, 558, x, 558 - h, 1.0, C.malD, 0.55);
    curve(g, [{x: x - 3, y: 559 - h * 0.55}, {x, y: 556 - h}, {x: x + 3, y: 559 - h * 0.5}], 0.8, C.malD, 0.45);
  }
}

// ---------------------------------------------------------------------------
// Ranges / headlands
// ---------------------------------------------------------------------------
export function paintRanges(g) {
  // Left low ridge behind the bay.
  const left = [];
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * 330;
    left.push({x, y: 546 - 22 * Math.sin((i / 12) * Math.PI * 1.7) - 6 * Math.sin(i * 2.1)});
  }
  left.push({x: 330, y: 566}, {x: 0, y: 566});
  fill(g, left, '#73879A', 0.7);
  polyline(g, left.slice(0, 14), 0.8, C.inkSoft, 0.3);

  // Far right ridge.
  const far = [
    {x: 820, y: 566},
    {x: 930, y: 528},
    {x: 1030, y: 544},
    {x: 1120, y: 506},
    {x: 1230, y: 522},
    {x: 1330, y: 492},
    {x: 1430, y: 512},
    {x: 1520, y: 486},
    {x: 1520, y: 566},
  ];
  fill(g, far, '#70859A', 0.82);
  polyline(g, far.slice(0, 8), 1.0, C.ink, 0.4);

  // Near right headland with pine silhouettes.
  const near = [
    {x: 960, y: 566},
    {x: 1040, y: 548},
    {x: 1130, y: 526},
    {x: 1210, y: 540},
    {x: 1290, y: 512},
    {x: 1380, y: 532},
    {x: 1460, y: 516},
    {x: 1520, y: 524},
    {x: 1520, y: 566},
  ];
  fill(g, near, '#4F6B65', 0.92);
  polyline(g, near.slice(0, 8), 1.2, C.ink, 0.5);
  // Tree dots along the near ridge.
  for (let i = 0; i < 22; i++) {
    const u = i / 21;
    const p = atLine(near.slice(0, 8), 0.08 + u * 0.86);
    const h = 4 + hashUnit(SEED.cloud, i, 3) * 9;
    line(g, p.x, p.y - 1, p.x, p.y - h, 1.0, C.malD, 0.8);
    curve(g, [{x: p.x - 4, y: p.y - h + 3}, {x: p.x, y: p.y - h}, {x: p.x + 4, y: p.y - h + 2}], 0.8, C.malD, 0.7);
  }
  // A headland cliff face on the right.
  fill(g, [
    {x: 1290, y: 536},
    {x: 1370, y: 528},
    {x: 1460, y: 552},
    {x: 1480, y: 600},
    {x: 1400, y: 590},
    {x: 1320, y: 574},
  ], '#3E5752', 0.7);
}

// ---------------------------------------------------------------------------
// Bay
// ---------------------------------------------------------------------------
function waveCrest(g, x, y, w, h, alpha, seed) {
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push({x: x + (u - 0.5) * w, y: y - Math.sin(u * Math.PI) * h - Math.sin(u * Math.PI * 3 + seed) * 1.4});
  }
  polyline(g, pts, 2.2, C.foam, 0.95 * alpha);
  polyline(g, pts.map((p) => ({x: p.x, y: p.y + 1.8})), 0.9, C.ink, 0.34 * alpha);
  // Curl at the right end.
  curve(g, [
    {x: x + w * 0.35, y: y - h * 0.2},
    {x: x + w * 0.5, y: y - h * 0.72},
    {x: x + w * 0.34, y: y - h * 0.54},
  ], 0.9, C.foam, 0.8 * alpha);
  for (let i = 0; i < 3; i++) {
    disc(g, x + (i - 1) * w * 0.26, y - h - 2 - i * 2, 1.1, C.foam, 0.55 * alpha);
  }
}

function bigWave(g, x, y, w, h, seed) {
  // A single curling wave: indigo body, white foam lip, two claw curls.
  const body = [
    {x: x - w * 0.52, y: y + 10},
    {x: x - w * 0.30, y: y - h * 0.18},
    {x: x - w * 0.08, y: y - h * 0.82},
    {x: x + w * 0.10, y: y - h},
    {x: x + w * 0.34, y: y - h * 0.74},
    {x: x + w * 0.42, y: y - h * 0.3},
    {x: x + w * 0.52, y: y + 9},
  ];
  fill(g, body, C.seaNear, 0.9);
  polyline(g, body, 0.8, C.ink, 0.35);
  // Foam lip: a pale ribbon over the crest.
  const lip = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    lip.push({
      x: lerp(x - w * 0.30, x + w * 0.34, u),
      y: y - Math.sin(u * Math.PI) * h * (0.9 + 0.06 * Math.sin(seed)) - h * 0.03,
    });
  }
  polyline(g, lip, 3.6, C.foam, 0.9);
  polyline(g, lip.map((p) => ({x: p.x, y: p.y + 2.2})), 0.9, C.ink, 0.25);
  // Claw curls at the crest.
  for (let k = 0; k < 3; k++) {
    const bx = x - w * 0.2 + k * w * 0.16;
    curve(g, [
      {x: bx, y: y - h * 0.75},
      {x: bx + 8, y: y - h * 1.02},
      {x: bx + 15, y: y - h * 0.78},
    ], 1.6, C.foam, 0.85);
  }
  // Spray dots.
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    disc(g, x - w * 0.34 + u * w * 0.8, y - h * 0.9 - (i % 3) * 4, 1.1, C.foam, 0.65);
  }
}

function drawBoat(g, x, y, s, seed, pale = false) {
  // Hull
  const hull = [
    {x: x - 48 * s, y: y},
    {x: x - 34 * s, y: y + 12 * s},
    {x: x + 34 * s, y: y + 12 * s},
    {x: x + 52 * s, y: y - 2 * s},
    {x: x + 26 * s, y: y + 4 * s},
    {x: x - 30 * s, y: y + 4 * s},
  ];
  fill(g, hull, C.woodD, 0.94);
  carvedLine(g, hull, 1.4, C.ink, 0.75, seed);
  line(g, x - 38 * s, y + 2 * s, x + 44 * s, y + 1 * s, 1.4, C.woodL, 0.6);
  // Mast and square sail
  line(g, x + 2 * s, y, x + 2 * s, y - 84 * s, 2.0, C.ink, 0.8);
  const sail = [
    {x: x - 26 * s, y: y - 78 * s},
    {x: x + 34 * s, y: y - 78 * s},
    {x: x + 30 * s, y: y - 30 * s},
    {x: x - 22 * s, y: y - 32 * s},
  ];
  fill(g, sail, C.cream, pale ? 0.66 : 0.9);
  for (let i = 1; i <= 3; i++) {
    const yy = y - 78 * s + (i / 4) * 46 * s;
    line(g, x - 25 * s, yy, x + 32 * s, yy - 1 * s, 3.2 * s, i === 2 ? C.beni : C.ai, pale ? 0.32 : 0.55);
  }
  polyline(g, sail, 1.0, C.ink, 0.6, true);
  // Rigging and boatman
  line(g, x + 34 * s, y - 78 * s, x + 48 * s, y - 1, 0.6, C.ink, 0.55);
  fill(g, ellipsePts(x - 30 * s, y - 12 * s, 5 * s, 9 * s, -0.15, 12), C.aiD, 0.9);
  line(g, x - 30 * s, y - 10 * s, x - 47 * s, y - 28 * s, 1.2, C.ink, 0.8);
  // Reflection
  for (let i = 0; i < 3; i++) {
    line(g, x - 30 * s, y + 20 * s + i * 6 * s, x + 28 * s, y + 20 * s + i * 6 * s, 1.0, C.beroPale, 0.25);
  }
}

function leapingCarp(g, lt) {
  const t0 = 3.45;
  const t1 = 5.05;
  if (!(lt > t0 && lt < t1)) return;
  const u = (lt - t0) / (t1 - t0);
  const x = 330 + 48 * u;
  const y = 724 - Math.sin(Math.PI * u) * 150;
  const ang = Math.atan2(-Math.cos(Math.PI * u) * 150 * Math.PI, 48) * 0.72 - 0.35;
  const s = 0.9;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // Splash under the fish
  for (let i = 0; i < 7; i++) {
    const a = -0.4 + i * 0.22;
    const r = 12 + i * 3;
    line(g, 0, 18, Math.cos(a) * r, 18 + Math.sin(a) * r * 0.5, 1.2, C.foam, 0.45 * Math.sin(Math.PI * u));
  }
  // Body
  const body = [];
  for (let i = 0; i <= 14; i++) {
    const p = i / 14;
    body.push({x: -26 * s + p * 56 * s, y: Math.sin(p * Math.PI) * 7 * s * (p < 0.5 ? -1 : 1)});
  }
  fill(g, body.concat(body.slice().reverse().map((p) => ({x: p.x, y: p.y + 13 * s}))), C.ochre, 0.95);
  // Tail
  fill(g, [
    {x: -28 * s, y: 0},
    {x: -48 * s, y: -14 * s},
    {x: -44 * s, y: 0},
    {x: -50 * s, y: 13 * s},
  ], C.beni, 0.9);
  // Dorsal fin
  fill(g, [{x: 4 * s, y: -7 * s}, {x: 18 * s, y: -18 * s}, {x: 24 * s, y: -4 * s}], C.beniD, 0.85);
  // Eye + scales
  disc(g, 21 * s, -2 * s, 1.7, C.ink, 0.9);
  for (let i = 0; i < 4; i++) {
    line(g, -8 * s + i * 9 * s, -5 * s, -2 * s + i * 9 * s, 7 * s, 0.6, C.beniD, 0.45);
  }
  g.restore();
}

export function paintSea(g, lt) {
  const y0 = L.horizon;
  const y1 = L.seaBottom + 4;
  const grad = g.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, C.seaFar);
  grad.addColorStop(0.34, C.seaMid);
  grad.addColorStop(1, C.seaNear);
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, y0, 1500, y1 - y0);
  g.restore();

  // Flat printed bands over the bokashi.
  rect(g, 0, y0, 1500, 20, C.seaFar, 0.6);
  rect(g, 0, 648, 1500, 82, C.seaMid, 0.22);
  rect(g, 0, y1 - 24, 1500, 24, C.seaNear, 0.35);
  line(g, 0, y0, 1500, y0, 1.5, C.ink, 0.55);
  line(g, 0, y0 + 3, 1500, y0 + 3, 0.7, C.paperL, 0.3);
  // Horizontal woodgrain / printed bokashi pull-marks in the water.
  for (let i = 0; i < 22; i++) {
    const yy = y0 + 8 + i * 8;
    line(g, (i % 3) * 23, yy, 1500 - (i % 4) * 19, yy + 1, 0.55, i % 2 ? C.aiL : C.beroPale, 0.05);
  }

  // Long swell lines.
  for (let row = 0; row < 7; row++) {
    const yy = 584 + row * 25;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const x = -20 + i * 38.5;
      pts.push({x, y: yy + Math.sin(x * 0.017 + row * 1.4 + lt * 0.7) * (1.5 + row * 0.2)});
    }
    polyline(g, pts, 0.7, row < 3 ? C.aiL : C.beroPale, 0.22);
    // Crests every other row.
    if (row % 2 === 1) {
      for (let i = 0; i < 8; i++) {
        const x = 40 + i * 190 + ((row * 47 + lt * 9) % 190);
        waveCrest(g, x, yy - 1, 54 + (i % 3) * 12, 10 + (i % 2) * 5, 0.84, i + row);
      }
    }
  }

  // Seigaiha (blue-ocean-wave) pattern in the near water: rows of overlapping
  // arcs, kept faint so the flat Prussian bands still read.
  for (let row = 0; row < 3; row++) {
    const cy = 682 + row * 20;
    for (let i = 0; i < 32; i++) {
      const cx = i * 48 + (row % 2) * 24;
      polyline(g, arcPts(cx, cy, 23, Math.PI, TAU, 12), 0.6, C.aiL, 0.18);
      polyline(g, arcPts(cx, cy, 18, Math.PI, TAU, 10), 0.45, C.beroPale, 0.15);
    }
  }

  // Two larger curling crests: the decorative wave that says ukiyo-e water.
  bigWave(g, 646, 706, 156, 30, 2.1);
  bigWave(g, 1128, 716, 120, 22, 4.4);

  // Two boats; the near one sits in the gap between Fuji and the rider.
  drawBoat(g, 560, 626, 0.92, 2.3);
  drawBoat(g, 186, 618, 0.78, 1.6, true);
  drawBoat(g, 802, 592, 0.5, 5.2, true);

  // A low rain veil over the horizon: flat bands, not a glow.
  rect(g, 0, 522, 1500, 42, C.paperL, 0.1);
  for (let i = 0; i < 4; i++) {
    line(g, 0, 528 + i * 9, 1500, 529 + i * 9, 1.2, C.paperL, 0.08);
  }

  // Foam at the shore.
  for (let i = 0; i < 20; i++) {
    const x = i * 79 + 12;
    curve(g, [
      {x: x - 22, y: y1 - 7},
      {x, y: y1 - 12 - (i % 3) * 2},
      {x: x + 24, y: y1 - 6},
    ], 1.8, C.foam, 0.6);
    disc(g, x + 8, y1 - 10, 1.2, C.foam, 0.5);
  }

  leapingCarp(g, lt);
}

export default {paintSky, paintFuji, paintRanges, paintSea, cloudBand};
