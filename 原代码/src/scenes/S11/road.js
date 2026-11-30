// S11 · bank, Tokaido road, stone causeway rail and the framing pines.
//
// The road is not a decorative ribbon: its top edge is literally groundYAt(x),
// the same curve the stage uses for the two-wheel fit. Stones, ruts and puddles
// are all offset from that curve, so the probe hill bends them together.
import {C, L, SEED} from './palette.js';
import {
  TAU, clamp, clamp01, lerp, fill, rect, line, segs, polyline, curve,
  carvedLine, disc, ring, ellipsePts, blobPts, atLine, smoothOpen,
  add, sub, mul, unitOf, normalOf,
} from './geo.js';
import {hashUnit} from '../../kit/prng.js';
import {rainIntensity} from './weather.js';

const ROAD = '#C8A97A';
const ROAD_D = '#A48156';
const ROAD_L = '#DCC28F';
const ROAD_W = '#D2B383';

function groundPts(groundAt, from = -24, to = 1524, step = 7) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundAt(x)});
  return pts;
}

// ---------------------------------------------------------------------------
// Bank / shore
// ---------------------------------------------------------------------------
function reeds(g, x0, x1, count, groundAt, lt, seed, gust) {
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const x = lerp(x0, x1, u) + (hashUnit(seed, i, 1) - 0.5) * 12;
    const y0 = groundAt(x) - 2;
    const h = 52 + hashUnit(seed, i, 2) * 62;
    const sway = (0.08 + 0.22 * gust) * Math.sin(lt * 1.9 + i * 1.37) + (hashUnit(seed, i, 3) - 0.5) * 0.14;
    const tip = {x: x + sway * h, y: y0 - h};
    curve(g, [
      {x, y: y0},
      {x: x + sway * h * 0.32, y: y0 - h * 0.55},
      tip,
    ], 1.5, C.grassD, 0.85);
    curve(g, [
      {x: x + 1.2, y: y0},
      {x: x + 1.2 + sway * h * 0.3, y: y0 - h * 0.55},
      {x: tip.x + 1.4, y: tip.y + 1},
    ], 0.6, C.grassL, 0.65);
    // Seed head
    fill(g, ellipsePts(tip.x, tip.y, 2.6, 7.2, sway * 1.6, 10), C.strawD, 0.8);
    line(g, tip.x, tip.y - 1, tip.x + sway * 7, tip.y - 3, 0.6, C.straw, 0.55);
  }
}

function rock(g, x, y, rx, ry, seed) {
  const pts = blobPts(x, y, rx, ry, seed, 14);
  fill(g, pts, C.stoneD, 0.95);
  polyline(g, pts, 1.2, C.ink, 0.55, true);
  // Lit top facets.
  fill(g, pts.slice(0, 7).map((p) => ({x: lerp(p.x, x, 0.3), y: lerp(p.y, y - ry * 0.3, 0.2)})), C.stone, 0.55);
  for (let i = 0; i < 4; i++) {
    line(g, x - rx * 0.4 + i * rx * 0.24, y - ry * 0.2, x - rx * 0.2 + i * rx * 0.24, y + ry * 0.3, 0.7, C.stoneL, 0.35);
  }
  // Moss cap and foam foot.
  fill(g, blobPts(x - rx * 0.22, y - ry * 0.5, rx * 0.44, ry * 0.24, seed + 2, 10), C.mal, 0.7);
  curve(g, [
    {x: x - rx, y: y + ry * 0.72},
    {x, y: y + ry * 0.96},
    {x: x + rx, y: y + ry * 0.7},
  ], 1.3, C.foam, 0.55);
}

export function paintShore(g, groundAt, lt) {
  const top = [];
  const bottom = [];
  for (let x = -24; x <= 1524; x += 10) {
    top.push({x, y: L.bankTop + Math.sin(x * 0.021) * 2.4 + Math.sin(x * 0.073 + 1.1) * 1.1});
    bottom.push({x, y: groundAt(x) + 3});
  }
  const bank = top.concat(bottom.slice().reverse());
  fill(g, bank, C.grass, 1);
  // Flat ink/colour bands across the bank.
  const band = top.map((p) => ({x: p.x, y: p.y + 16}));
  polyline(g, band, 10, C.grassD, 0.28);
  const low = top.map((p) => ({x: p.x, y: p.y + 38}));
  polyline(g, low, 18, C.grassL, 0.16);
  // Shoreline keyline.
  carvedLine(g, top, 1.8, C.ink, 0.62, 3.1, false);
  curve(g, top.map((p) => ({x: p.x, y: p.y + 4})), 2.6, C.foam, 0.55);
  // Grass texture.
  const blades = [];
  for (let i = 0; i < 160; i++) {
    const x = hashUnit(SEED.shore, i, 1) * 1500;
    const y = L.bankTop + 10 + hashUnit(SEED.shore, i, 2) * (groundAt(x) - L.bankTop - 14);
    const h = 4 + hashUnit(SEED.shore, i, 3) * 10;
    const lean = (hashUnit(SEED.shore, i, 4) - 0.5) * 4;
    blades.push([x, y, x + lean, y - h]);
  }
  segs(g, blades, 0.8, C.grassD, 0.5);
  // Broad moss / earth patches.
  for (let i = 0; i < 7; i++) {
    const x = 70 + i * 208 + (hashUnit(SEED.shore, i, 5) - 0.5) * 40;
    const y = L.bankTop + 24 + hashUnit(SEED.shore, i, 6) * 46;
    fill(g, blobPts(x, y, 42 + hashUnit(SEED.shore, i, 7) * 30, 9 + hashUnit(SEED.shore, i, 8) * 5, i + 1, 12), i % 2 ? C.grassD : C.grassL, 0.16);
  }

  // Rocks and reeds (kept clear of the 120-unit seam bands).
  rock(g, 515, L.bankTop + 78, 30, 17, 2.1);
  rock(g, 905, L.bankTop + 72, 24, 13, 4.3);
  rock(g, 1148, L.bankTop + 84, 34, 18, 6.1);
  rock(g, 1266, L.bankTop + 54, 20, 11, 7.7);

  const gust = 0.2 + 0.8 * gustEnv(lt);
  reeds(g, 152, 272, 9, groundAt, lt, SEED.shore + ':L', gust);
  reeds(g, 1236, 1344, 8, groundAt, lt, SEED.shore + ':R', gust);

  // Pampas grass and tiny field flowers: two cheap, very Tokaido details.
  for (const px of [636, 1120, 1308]) {
    const baseY = groundAt(px) - 2;
    for (let i = 0; i < 5; i++) {
      const x = px + (hashUnit(SEED.shore, px | 0, i + 31) - 0.5) * 18;
      const h = 34 + hashUnit(SEED.shore, px | 0, i + 41) * 26;
      const sway = Math.sin(lt * 1.5 + i * 1.2) * (2 + gust * 4);
      curve(g, [{x, y: baseY}, {x: x + sway * 0.3, y: baseY - h * 0.55}, {x: x + sway, y: baseY - h}], 1.0, C.grassD, 0.8);
      fill(g, ellipsePts(x + sway, baseY - h, 3.2, 6.8, sway * 0.04, 10), C.strawL, 0.65);
      line(g, x + sway - 2, baseY - h + 2, x + sway + 3, baseY - h - 4, 0.5, C.straw, 0.5);
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = 26 + hashUnit(SEED.shore, i, 51) * 1440;
    const y = L.bankTop + 14 + hashUnit(SEED.shore, i, 52) * (groundAt(x) - L.bankTop - 24);
    disc(g, x, y, 1.2, i % 3 === 0 ? C.beniL : C.paperL, 0.6);
    line(g, x, y, x, y + 3, 0.5, C.grassD, 0.5);
  }

  // A low stone edge at the waterline, only where the bank meets the bay.
  for (let i = 0; i < 20; i++) {
    const x = i * 78 + 8;
    const y = L.bankTop + 2;
    fill(g, [
      {x: x - 30, y},
      {x: x + 28, y: y - 1},
      {x: x + 24, y: y + 6},
      {x: x - 26, y: y + 5},
    ], C.stone, 0.55);
    line(g, x - 24, y + 3, x + 22, y + 3, 0.6, C.stoneD, 0.35);
  }
}

function gustEnv(lt) {
  // Shared with weather/rider: a single 2.0–6.0 s gust envelope.
  const up = clamp01((lt - 1.85) / 0.55);
  const down = clamp01((5.9 - lt) / 0.65);
  return Math.min(1, up, down);
}

// ---------------------------------------------------------------------------
// Road
// ---------------------------------------------------------------------------
export function paintRoad(g, groundAt, lt) {
  const pts = groundPts(groundAt);
  const shape = pts.concat([{x: 1524, y: 1010}, {x: -24, y: 1010}]);
  fill(g, shape, ROAD, 1);
  // Flat earth bands: no gradient, just warm/cool printed strips.
  const bandA = pts.map((p, i) => ({x: p.x, y: p.y + 54 + Math.sin(i * 0.4) * 2}));
  curve(g, bandA, 22, ROAD_D, 0.16);
  const bandB = pts.map((p) => ({x: p.x, y: p.y + 108}));
  curve(g, bandB, 40, ROAD_W, 0.2);
  const bandC = pts.map((p) => ({x: p.x, y: p.y + 166}));
  curve(g, bandC, 60, ROAD_D, 0.12);
  carvedLine(g, pts, 2.4, C.ink, 0.86, 2.1, false);

  // Stone edging, one hand-cut block at a time. Outside the causeway it is a
  // low 12-unit curb; on the causeway it becomes a 24-unit paved deck. This
  // keeps the road reading as a Tokaido dirt road, not a brick wall.
  const step = 30;
  for (let x = -24; x < 1524; x += step) {
    const x2 = x + step;
    const y0 = groundAt(x);
    const y1 = groundAt(x2);
    const onBridge = x >= L.bridge.x0 - 20 && x < L.bridge.x1;
    const top = 4;
    const h = onBridge ? 24 : 12;
    const quad = [
      {x, y: y0 + top},
      {x: x2, y: y1 + top},
      {x: x2 + (onBridge ? 1.4 : 0), y: y1 + top + h + (onBridge ? 1.2 : 0)},
      {x, y: y0 + top + h},
    ];
    const light = Math.floor((x + 600) / step) % 3 === 0;
    fill(g, quad, light ? (onBridge ? C.stoneL : C.stone) : C.stoneD, onBridge ? 0.82 : 0.42);
    polyline(g, quad, 0.6, C.ink, onBridge ? 0.45 : 0.28, true);
    // Joint + a moss streak.
    line(g, x + 7, y0 + top + 4, x + 9, y0 + top + h - 3, 0.5, C.stoneD, 0.32);
    if (onBridge && x % 60 === 0) {
      line(g, x + 2, y0 + top + h - 3, x + 26, y1 + top + h - 4, 0.7, C.malD, 0.3);
      disc(g, x + 12, y0 + top + h * 0.5, 0.8, C.stoneL, 0.4);
    }
  }
  // A thin grass verge and uneven edge, so the stones do not read as a wall.
  for (let x = 0; x < 1500; x += 18) {
    const y = groundAt(x) + 2.4;
    const h = 3 + hashUnit(SEED.road, x | 0, 13) * 7;
    line(g, x, y, x + (hashUnit(SEED.road, x | 0, 14) - 0.5) * 5, y - h, 0.7, C.grassD, 0.38);
  }

  // Two wheel ruts, following the same curve.
  for (const off of [64, 98]) {
    const rut = pts.map((p) => ({x: p.x, y: p.y + off}));
    curve(g, rut, 4.2, ROAD_D, 0.4);
    curve(g, rut.map((p) => ({x: p.x, y: p.y - 2.2})), 1.2, ROAD_L, 0.34);
  }

  // Puddles with slow rain rings.
  const rain = rainIntensity(lt);
  if (rain > 0.12) {
    const puddleXs = [428, 604, 778, 966, 1168, 1362];
    for (let i = 0; i < puddleXs.length; i++) {
      const x = puddleXs[i];
      const y = groundAt(x) + 74 + (i % 2) * 14;
      const rx = 30 + hashUnit(SEED.road, i, 1) * 26;
      const ry = 4.6 + hashUnit(SEED.road, i, 2) * 3.0;
      fill(g, ellipsePts(x, y, rx, ry, 0, 24), C.beroPale, 0.5);
      polyline(g, ellipsePts(x, y, rx, ry, 0, 24), 0.9, C.inkSoft, 0.4, true);
      polyline(g, ellipsePts(x, y, rx * 0.92, ry * 0.82, 0, 24), 0.5, C.bero, 0.28, true);
      fill(g, ellipsePts(x - rx * 0.22, y - 1.6, rx * 0.48, ry * 0.34, 0, 14), C.paperL, 0.42);
      line(g, x - rx * 0.8, y + ry * 0.35, x + rx * 0.7, y + ry * 0.35, 0.5, C.bero, 0.3);
      for (let k = 0; k < 3; k++) {
        const u = ((lt * 0.55 + k * 0.26 + i * 0.07) % 1);
        const r = 4 + u * rx * 0.8;
        if (r < rx) {
          polyline(g, ellipsePts(x, y, r, r * 0.18, 0, 20), 0.6, C.paperL, 0.45 * (1 - u));
        }
      }
    }
  }

  // Pebbles and low grass along the verges.
  const pebbles = [];
  for (let i = 0; i < 90; i++) {
    const x = hashUnit(SEED.road, i, 7) * 1500;
    const y = groundAt(x) + 8 + hashUnit(SEED.road, i, 8) * 140;
    const rx = 1.2 + hashUnit(SEED.road, i, 9) * 3.6;
    const ry = rx * (0.4 + hashUnit(SEED.road, i, 10) * 0.4);
    fill(g, blobPts(x, y, rx, ry, i + 2, 7), i % 3 === 0 ? C.stoneL : ROAD_D, 0.45);
  }
  segs(g, pebbles, 0.5, C.inkFaint, 0.18);
  for (let i = 0; i < 28; i++) {
    const x = 16 + i * 53 + (hashUnit(SEED.road, i, 11) - 0.5) * 18;
    const y = groundAt(x) + 3;
    const h = 5 + hashUnit(SEED.road, i, 12) * 9;
    for (let k = 0; k < 3; k++) {
      line(g, x + k * 2 - 2, y, x + (k - 1) * 4, y - h, 0.8, C.grassD, 0.45);
    }
  }

  // A short paved approach in front of the teahouse and a few hoof prints.
  for (let i = 0; i < 7; i++) {
    const x = 1004 + i * 36;
    const y = groundAt(x) + 12;
    fill(g, [
      {x, y},
      {x: x + 31, y: y + 1},
      {x: x + 30, y: y + 22},
      {x: x + 2, y: y + 21},
    ], i % 2 ? C.stone : C.stoneL, 0.55);
    polyline(g, [
      {x, y},
      {x: x + 31, y: y + 1},
      {x: x + 30, y: y + 22},
      {x: x + 2, y: y + 21},
    ], 0.5, C.stoneD, 0.35, true);
  }
  for (let i = 0; i < 22; i++) {
    const x = 80 + i * 64 + (hashUnit(SEED.road, i, 41) - 0.5) * 22;
    const y = groundAt(x) + 34 + hashUnit(SEED.road, i, 42) * 56;
    fill(g, ellipsePts(x, y, 3.2, 1.6, 0.2, 8), ROAD_D, 0.35);
    fill(g, ellipsePts(x + 4, y + 2.2, 2.6, 1.4, 0.2, 8), ROAD_D, 0.28);
  }
  // Fallen pine needles near the left tree.
  for (let i = 0; i < 34; i++) {
    const x = 120 + hashUnit(SEED.road, i, 51) * 260;
    const y = groundAt(x) + 8 + hashUnit(SEED.road, i, 52) * 24;
    line(g, x, y, x + 5 + hashUnit(SEED.road, i, 53) * 6, y + 1.5, 0.55, C.malD, 0.4);
  }

  // Loose gravel, dry tufts and a few larger stones in the near road. These
  // sit between the last rut and the bank, where the plate was still blank.
  for (let i = 0; i < 110; i++) {
    const x = hashUnit(SEED.road, i, 61) * 1500;
    const y = groundAt(x) + 100 + hashUnit(SEED.road, i, 62) * 32;
    const rx = 0.9 + hashUnit(SEED.road, i, 63) * 2.4;
    const ry = rx * (0.42 + hashUnit(SEED.road, i, 64) * 0.34);
    fill(g, blobPts(x, y, rx, ry, i + 5, 7), i % 4 === 0 ? C.stoneL : ROAD_D, 0.32);
    if (i % 7 === 0) line(g, x - 1, y + 1, x + 1.4, y + 3, 0.5, C.inkFaint, 0.16);
  }
  for (let i = 0; i < 7; i++) {
    const x = 120 + hashUnit(SEED.road, i, 71) * 860 + (i > 3 ? 360 : 0);
    const y = groundAt(x) + 112 + hashUnit(SEED.road, i, 72) * 14;
    const rx = 5 + hashUnit(SEED.road, i, 73) * 7;
    fill(g, blobPts(x, y, rx, rx * 0.42, i + 3, 9), i % 2 ? C.stone : C.stoneL, 0.5);
    polyline(g, blobPts(x, y, rx, rx * 0.42, i + 3, 9), 0.6, C.stoneD, 0.4, true);
    line(g, x - rx * 0.4, y - 1, x + rx * 0.5, y, 0.5, C.inkFaint, 0.25);
  }
  for (let i = 0; i < 9; i++) {
    const x = 80 + hashUnit(SEED.road, i, 81) * 1360;
    const y = groundAt(x) + 104 + hashUnit(SEED.road, i, 82) * 18;
    const h = 4 + hashUnit(SEED.road, i, 83) * 7;
    for (let k = 0; k < 5; k++) {
      const lean = (k - 2) * 2.4;
      line(g, x, y, x + lean * (0.7 + k * 0.1), y - h * (0.7 + (k % 2) * 0.3), 0.65, k % 2 ? C.grassD : C.grass, 0.42);
    }
  }

  // A low, darker foreground bank: keeps the eye on the road and stops the
  // bottom 40 units from reading as an empty tan field. It never grows taller
  // than 16 units, so both seam bands remain low ground texture only.
  const bankTop = [];
  for (let x = -24; x <= 1524; x += 16) {
    bankTop.push({x, y: 962 + Math.sin(x * 0.028 + 1.2) * 5 + Math.sin(x * 0.09) * 2});
  }
  const bank = bankTop.concat([{x: 1524, y: 1004}, {x: -24, y: 1004}]);
  fill(g, bank, ROAD_D, 0.28);
  carvedLine(g, bankTop, 1.1, C.inkSoft, 0.28, 5.1, false);
  const lowGrass = [];
  for (let i = 0; i < 90; i++) {
    const x = hashUnit(SEED.road, i, 21) * 1500;
    const y = 962 + hashUnit(SEED.road, i, 22) * 34;
    const h = 3 + hashUnit(SEED.road, i, 23) * 13;
    const lean = (hashUnit(SEED.road, i, 24) - 0.5) * 5;
    lowGrass.push([x, y, x + lean, y - h]);
  }
  segs(g, lowGrass, 0.75, C.grassD, 0.4);
  for (let i = 0; i < 16; i++) {
    const x = 24 + i * 96 + (hashUnit(SEED.road, i, 25) - 0.5) * 30;
    const y = 972 + hashUnit(SEED.road, i, 26) * 22;
    fill(g, blobPts(x, y, 4 + hashUnit(SEED.road, i, 27) * 7, 2 + hashUnit(SEED.road, i, 28) * 3, i + 1, 8), i % 3 === 0 ? C.stone : ROAD_D, 0.4);
  }
}

// ---------------------------------------------------------------------------
// Stone causeway rail
// ---------------------------------------------------------------------------
export function paintBridgeRail(g, groundAt) {
  const railPts = [];
  for (let x = 398; x <= 924; x += 16) railPts.push({x, y: groundAt(x) - 50});
  // Rail: a carved stone ribbon with a pale top edge.
  carvedLine(g, railPts, 9.2, C.stone, 0.94, 3.3, false);
  polyline(g, railPts, 1.0, C.ink, 0.45);
  polyline(g, railPts.map((p) => ({x: p.x, y: p.y - 3.2})), 1.5, C.stoneL, 0.42);
  // Posts.
  for (let x = 400; x <= 920; x += 65) {
    const base = groundAt(x) - 18;
    const top = groundAt(x) - 54;
    fill(g, [
      {x: x - 5.5, y: base},
      {x: x - 5, y: top},
      {x: x + 5, y: top},
      {x: x + 5.5, y: base},
    ], C.stone, 0.96);
    polyline(g, [
      {x: x - 5.5, y: base},
      {x: x - 5, y: top},
      {x: x + 5, y: top},
      {x: x + 5.5, y: base},
    ], 0.9, C.ink, 0.5, true);
    fill(g, ellipsePts(x, top - 1, 7.2, 2.6, 0, 14), C.stoneL, 0.8);
    polyline(g, ellipsePts(x, top - 1, 7.2, 2.6, 0, 14), 0.6, C.ink, 0.35, true);
    fill(g, ellipsePts(x - 3, top - 1.4, 4.2, 1.4, 0, 12), C.mal, 0.5);
    line(g, x - 2, base - 4, x - 1, top + 6, 0.6, C.stoneD, 0.3);
  }
  // Low curb at the foot.
  const curb = [];
  for (let x = 392; x <= 928; x += 14) curb.push({x, y: groundAt(x) - 16});
  polyline(g, curb, 5, C.stoneD, 0.55);
}

// ---------------------------------------------------------------------------
// Pines
// ---------------------------------------------------------------------------
function taperedRibbon(pts, w0, w1) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const nrm = normalOf(unitOf(sub(b, a)));
    const w = lerp(w0, w1, i / (n - 1));
    left.push(add(pts[i], mul(nrm, w * 0.5)));
    right.push(sub(pts[i], mul(nrm, w * 0.5)));
  }
  return left.concat(right.reverse());
}

function pineSpray(g, cx, cy, rx, ry, seed, sway = 0, alpha = 1) {
  const x = cx + sway;
  const seedN = hashUnit(seed, 0, 0) * 17;
  // Three overlapping flat needle pads, not one smooth blob.
  const pads = [
    {x: x - rx * 0.12, y: cy + ry * 0.16, rx: rx * 0.72, ry: ry * 0.72, c: C.malD, a: 0.84},
    {x: x + rx * 0.24, y: cy - ry * 0.08, rx: rx * 0.54, ry: ry * 0.58, c: C.mal, a: 0.68},
    {x: x - rx * 0.30, y: cy - ry * 0.26, rx: rx * 0.42, ry: ry * 0.44, c: C.malL, a: 0.44},
  ];
  for (let k = 0; k < pads.length; k++) {
    const p = pads[k];
    const pts = blobPts(p.x, p.y, p.rx, p.ry, seedN + k * 1.3, 17);
    fill(g, pts, p.c, p.a * alpha);
    polyline(g, pts, 0.85, C.ink, 0.42 * alpha, true);
  }
  // Needles: short interior strokes plus long tips that break the silhouette.
  const needles = [];
  const tips = [];
  for (let i = 0; i < 96; i++) {
    const a = hashUnit(seed, i, 1) * TAU;
    const r0 = 0.24 + hashUnit(seed, i, 2) * 0.3;
    const r1 = 0.84 + hashUnit(seed, i, 3) * 0.4;
    const px = x + Math.cos(a) * rx * r0;
    const py = cy + Math.sin(a) * ry * r0;
    tips.push([px, py, x + Math.cos(a) * rx * r1, cy + Math.sin(a) * ry * r1]);
    if (i % 2 === 0) needles.push([px, py, x + Math.cos(a) * rx * (r0 + 0.28), cy + Math.sin(a) * ry * (r0 + 0.28)]);
  }
  segs(g, tips, 0.85, C.malD, 0.7 * alpha);
  segs(g, needles, 0.55, C.malL, 0.55 * alpha);
  // A few long needles break the pad silhouette: the cheap cue that says
  // "pine" instead of "broccoli".
  const longTips = [];
  for (let i = 0; i < 16; i++) {
    const a = hashUnit(seed, i, 21) * TAU;
    const r0 = 0.5 + hashUnit(seed, i, 22) * 0.2;
    const r1 = 1.04 + hashUnit(seed, i, 23) * 0.12;
    longTips.push([x + Math.cos(a) * rx * r0, cy + Math.sin(a) * ry * r0, x + Math.cos(a) * rx * r1, cy + Math.sin(a) * ry * r1]);
  }
  segs(g, longTips, 0.9, C.malD, 0.52 * alpha);
  // Hanging needle strands under the pad.
  for (let i = 0; i < 5; i++) {
    const px = x + (i - 2) * rx * 0.2;
    const len = ry * (0.55 + hashUnit(seed, i, 11) * 0.5);
    curve(g, [
      {x: px - 3, y: cy + ry * 0.18},
      {x: px, y: cy + ry * 0.5},
      {x: px + 3, y: cy + ry * 0.18 + len},
    ], 0.85, C.malD, 0.55 * alpha);
  }
}

function pineBranch(g, pts, w0, w1, seed) {
  const shape = taperedRibbon(pts, w0, w1);
  fill(g, shape, C.woodD, 0.96);
  polyline(g, shape, 0.9, C.ink, 0.45, true);
  // Bark: short dry strokes along the branch.
  for (let i = 0; i < 16; i++) {
    const p = atLine(pts, hashUnit(seed, i, 1));
    const w = (w0 + w1) * 0.22;
    line(g, p.x - w, p.y - 2, p.x + w, p.y + 2, 0.6, C.wood, 0.4);
  }
}

function pineTree(g, cfg, lt, gust) {
  const sway = Math.sin(lt * 0.9 + hashUnit(cfg.seed, 0, 0) * TAU) * 0.7 + gust * 2.2;
  const trunk = smoothOpen(cfg.trunk.map((p) => ({x: p.x + (p.y < 600 ? sway : 0), y: p.y})), 5);
  const shape = taperedRibbon(trunk, cfg.w0, cfg.w1);
  fill(g, shape, C.woodD, 0.97);
  polyline(g, shape, 1.0, C.ink, 0.5, true);
  // Bark plates.
  for (let i = 0; i < 34; i++) {
    const p = atLine(trunk, hashUnit(cfg.seed, i, 2));
    const w = lerp(cfg.w0, cfg.w1, i / 34) * 0.36;
    line(g, p.x - w, p.y - 2, p.x + w, p.y + 1.5, 0.65, C.wood, 0.45);
  }
  for (const br of cfg.branches) {
    const pts = smoothOpen(br.pts, 5);
    pineBranch(g, pts, br.w0, br.w1, cfg.seed + br.seed);
    const end = pts[pts.length - 1];
    if (br.spray) pineSpray(g, end.x, end.y, br.spray[0], br.spray[1], cfg.seed + br.seed + 1, sway * 0.6, 0.98);
  }
  cfg.sprays.forEach((sp, i) => {
    pineSpray(g, sp.x, sp.y, sp.rx, sp.ry, cfg.seed + i * 1.7, sway * (0.3 + i * 0.06), 0.94);
  });
}

export function paintPines(g, lt) {
  const gust = 0.2 + 0.8 * gustEnv(lt);
  // Left pine: a leaning trunk with four branch sprays.
  pineTree(g, {
    seed: SEED.pine + ':left',
    trunk: [{x: 148, y: 850}, {x: 164, y: 700}, {x: 150, y: 560}, {x: 176, y: 440}, {x: 168, y: 342}],
    w0: 26,
    w1: 9,
    branches: [
      {pts: [{x: 160, y: 512}, {x: 226, y: 452}, {x: 300, y: 414}], w0: 8, w1: 2.6, seed: 2, spray: [62, 28]},
      {pts: [{x: 168, y: 430}, {x: 238, y: 372}, {x: 302, y: 334}], w0: 7, w1: 2.2, seed: 3, spray: [56, 26]},
    ],
    sprays: [
      {x: 226, y: 330, rx: 64, ry: 32},
      {x: 312, y: 300, rx: 62, ry: 30},
      {x: 376, y: 260, rx: 55, ry: 26},
      {x: 188, y: 254, rx: 48, ry: 24},
    ],
  }, lt, gust);

  // Right pine, kept inside x<=1370 so the right seam stays clear.
  pineTree(g, {
    seed: SEED.pine + ':right',
    trunk: [{x: 1322, y: 850}, {x: 1306, y: 730}, {x: 1330, y: 610}, {x: 1316, y: 506}],
    w0: 19,
    w1: 7,
    branches: [
      {pts: [{x: 1318, y: 690}, {x: 1272, y: 630}, {x: 1248, y: 592}], w0: 7, w1: 2.2, seed: 4, spray: [48, 22]},
      {pts: [{x: 1322, y: 600}, {x: 1348, y: 562}, {x: 1342, y: 530}], w0: 6, w1: 2, seed: 5, spray: [30, 16]},
    ],
    // The crown stops before x 1380: the right seam band may only carry paper,
    // sky, sea and low ground, never a high tree silhouette.
    sprays: [
      {x: 1290, y: 500, rx: 48, ry: 24},
      {x: 1332, y: 546, rx: 36, ry: 20},
      {x: 1266, y: 558, rx: 42, ry: 20},
    ],
  }, lt, gust);
}

/** Foreground pine bough: the nearest dark shape in the plate. */
export function paintForegroundBough(g, lt) {
  const gust = 0.2 + 0.8 * gustEnv(lt);
  const sway = Math.sin(lt * 1.1 + 0.7) * 1.2 + gust * 3.4;
  const pts = smoothOpen([
    {x: 138, y: 246},
    {x: 240, y: 204},
    {x: 360, y: 158},
    {x: 474, y: 108},
    {x: 566, y: 58 + sway},
  ], 5);
  const shape = taperedRibbon(pts, 20, 5);
  fill(g, shape, C.woodD, 0.98);
  polyline(g, shape, 1.1, C.ink, 0.65, true);
  for (let i = 0; i < 18; i++) {
    const p = atLine(pts, hashUnit(SEED.pine, i, 91));
    line(g, p.x - 4, p.y - 2, p.x + 5, p.y + 2, 0.7, C.wood, 0.5);
  }
  pineSpray(g, 296, 176, 66, 30, SEED.pine + ':fg1', sway * 0.5, 1);
  pineSpray(g, 420, 122, 62, 28, SEED.pine + ':fg2', sway * 0.7, 1);
  pineSpray(g, 520, 78, 56, 26, SEED.pine + ':fg3', sway * 0.9, 1);
}

export default {paintShore, paintRoad, paintBridgeRail, paintPines, paintForegroundBough};
