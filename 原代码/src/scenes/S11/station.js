// S11 · the Tokaido post-station: thatched teahouse, keeper, cat, travellers.
//
// Everything is drawn from the same panel-local layout and from the live
// groundYAt() curve, so on the probe hill the house, bench, feet and steps rise
// together with the road. Reactions are functions of localT / riderLocalX only.
import {C, L, SEED} from './palette.js';
import {drawKasa, drawUmbrella, drawLantern} from './props.js';
import {gustEnvelope, rainIntensity} from './weather.js';
import {
  TAU, clamp, clamp01, lerp, smoothstep01, fill, rect, line, segs, polyline,
  curve, carvedLine, disc, ring, ellipsePts, blobPts, atLine, add, sub, mul,
  unitOf, normalOf,
} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

// ---------------------------------------------------------------------------
// small figure helpers
// ---------------------------------------------------------------------------
function tapered(a, b, w0, w1) {
  const d = unitOf(sub(b, a));
  const n = normalOf(d);
  return [
    add(a, mul(n, w0 * 0.5)),
    add(b, mul(n, w1 * 0.5)),
    sub(b, mul(n, w1 * 0.5)),
    sub(a, mul(n, w0 * 0.5)),
  ];
}

function limb(g, a, b, w0, w1, color, alpha = 1) {
  const q = tapered(a, b, w0, w1);
  fill(g, q, color, alpha);
  polyline(g, q, 0.65, C.ink, 0.5 * alpha, true);
}

function sleeveArm(g, shoulder, hand, bend, w0, w1, color, alpha, skin) {
  const mid = {x: (shoulder.x + hand.x) / 2, y: (shoulder.y + hand.y) / 2};
  const d = sub(hand, shoulder);
  const n = normalOf(unitOf(d));
  const elbow = add(mid, mul(n, bend));
  // Wide kimono sleeve from shoulder to elbow, narrow forearm to the hand.
  limb(g, shoulder, elbow, w0, w0 * 0.72, color, alpha);
  limb(g, elbow, hand, w0 * 0.6, w1, color, alpha);
  disc(g, hand.x, hand.y, w1 * 0.55, skin, 0.95);
  polyline(g, ellipsePts(hand.x, hand.y, w1 * 0.62, w1 * 0.48, 0, 10), 0.5, C.ink, 0.45, true);
  return elbow;
}

function face(g, x, y, r, skin, mode, seed) {
  // Head is drawn in local rotated space by the caller where needed.
  fill(g, ellipsePts(x, y, r * 0.9, r, 0, 16), skin, 1);
  polyline(g, ellipsePts(x, y, r * 0.9, r, 0, 16), 0.7, C.ink, 0.5, true);
  // Hair cap: a dark crescent over the top.
  fill(g, [
    {x: x - r * 0.95, y: y - r * 0.15},
    {x: x - r * 0.7, y: y - r * 0.95},
    {x: x, y: y - r * 1.12},
    {x: x + r * 0.72, y: y - r * 0.92},
    {x: x + r * 0.95, y: y - r * 0.1},
    {x: x + r * 0.5, y: y - r * 0.5},
    {x: x, y: y - r * 0.64},
    {x: x - r * 0.55, y: y - r * 0.45},
  ], C.ink, 0.92);
  // Eyes: small ink dashes, pupils shift with the mode.
  const dy = mode === 'up' ? -1.4 : mode === 'down' ? 1.2 : 0;
  // Eyebrows, eyes and pupils; at 12–15 units these still read at 1080p.
  curve(g, [{x: x - r * 0.62, y: y + dy - r * 0.2}, {x: x - r * 0.36, y: y + dy - r * 0.36}, {x: x - r * 0.12, y: y + dy - r * 0.22}], 1.0, C.ink, 0.72);
  curve(g, [{x: x + r * 0.12, y: y + dy - r * 0.22}, {x: x + r * 0.36, y: y + dy - r * 0.36}, {x: x + r * 0.62, y: y + dy - r * 0.2}], 1.0, C.ink, 0.72);
  line(g, x - r * 0.55, y + dy, x - r * 0.2, y + dy - 0.8, 1.5, C.ink, 0.92);
  line(g, x + r * 0.2, y + dy - 0.8, x + r * 0.55, y + dy, 1.5, C.ink, 0.92);
  disc(g, x - r * 0.36, y + dy - 0.2, 1.15, C.ink, 0.9);
  disc(g, x + r * 0.36, y + dy - 0.2, 1.15, C.ink, 0.9);
  // Nose tick, mouth, cheek.
  line(g, x, y + r * 0.2, x, y + r * 0.42, 0.65, C.inkSoft, 0.5);
  if (mode === 'open') {
    fill(g, ellipsePts(x - r * 0.12, y + r * 0.58, r * 0.16, r * 0.12, 0, 8), C.beniD, 0.8);
  } else {
    line(g, x - r * 0.14, y + r * 0.58, x + r * 0.14, y + r * 0.58, 0.95, C.beniD, 0.75);
  }
  fill(g, ellipsePts(x - r * 0.58, y + r * 0.34, r * 0.18, r * 0.09, 0, 8), C.beniL, 0.35);
  fill(g, ellipsePts(x + r * 0.58, y + r * 0.34, r * 0.18, r * 0.09, 0, 8), C.beniL, 0.35);
}

// ---------------------------------------------------------------------------
// Stone lantern on the causeway
// ---------------------------------------------------------------------------
function paintStoneLantern(g, groundAt, x) {
  const base = groundAt(x);
  // Base plinth
  fill(g, [{x: x - 15, y: base}, {x: x + 15, y: base}, {x: x + 12, y: base - 8}, {x: x - 12, y: base - 8}], C.stoneD, 0.95);
  line(g, x - 14, base - 3, x + 14, base - 3, 0.7, C.ink, 0.5);
  // Pillar
  fill(g, [{x: x - 5, y: base - 8}, {x: x + 5, y: base - 8}, {x: x + 4, y: base - 38}, {x: x - 4, y: base - 38}], C.stone, 0.95);
  polyline(g, [{x: x - 5, y: base - 8}, {x: x + 5, y: base - 8}, {x: x + 4, y: base - 38}, {x: x - 4, y: base - 38}], 0.7, C.ink, 0.55, true);
  // Light box with a warm paper window (no glow, just a pale block).
  fill(g, [{x: x - 12, y: base - 38}, {x: x + 12, y: base - 38}, {x: x + 10, y: base - 60}, {x: x - 10, y: base - 60}], C.stoneL, 0.95);
  fill(g, [{x: x - 6, y: base - 42}, {x: x + 6, y: base - 42}, {x: x + 5, y: base - 56}, {x: x - 5, y: base - 56}], C.cream, 0.7);
  polyline(g, [{x: x - 12, y: base - 38}, {x: x + 12, y: base - 38}, {x: x + 10, y: base - 60}, {x: x - 10, y: base - 60}], 0.8, C.ink, 0.55, true);
  line(g, x - 8, base - 46, x + 8, base - 46, 0.5, C.stoneD, 0.4);
  // Roof and finial.
  fill(g, [{x: x - 20, y: base - 60}, {x: x + 20, y: base - 60}, {x: x + 12, y: base - 68}, {x: x - 12, y: base - 68}], C.stone, 0.95);
  polyline(g, [{x: x - 20, y: base - 60}, {x: x + 20, y: base - 60}, {x: x + 12, y: base - 68}, {x: x - 12, y: base - 68}], 0.7, C.ink, 0.55, true);
  disc(g, x, base - 70, 3.0, C.stoneD, 0.9);
  line(g, x, base - 70, x, base - 76, 1.2, C.stoneD, 0.8);
  // Moss and grass at the foot.
  fill(g, blobPts(x - 7, base - 6, 8, 4, 2.4, 9), C.mal, 0.45);
  line(g, x - 18, base, x - 22, base - 12, 0.8, C.grassD, 0.5);
  line(g, x + 16, base, x + 20, base - 10, 0.8, C.grassD, 0.5);
}

// ---------------------------------------------------------------------------
// Milestone
// ---------------------------------------------------------------------------
function paintMilestone(g, groundAt) {
  const x = L.milestone.x;
  const base = groundAt(x);
  // A little stone slab roof over the ichirizuka marker.
  fill(g, [{x: x - 22, y: base - 78}, {x: x + 22, y: base - 80}, {x: x + 17, y: base - 88}, {x: x - 17, y: base - 86}], C.stone, 0.95);
  polyline(g, [{x: x - 22, y: base - 78}, {x: x + 22, y: base - 80}, {x: x + 17, y: base - 88}, {x: x - 17, y: base - 86}], 0.8, C.ink, 0.55, true);
  // Pillar.
  fill(g, [
    {x: x - 10, y: base - 80},
    {x: x - 9, y: base - 6},
    {x: x + 9, y: base - 5},
    {x: x + 10, y: base - 81},
  ], C.stone, 0.96);
  polyline(g, [
    {x: x - 10, y: base - 80},
    {x: x - 9, y: base - 6},
    {x: x + 9, y: base - 5},
    {x: x + 10, y: base - 81},
  ], 0.9, C.ink, 0.55, true);
  // Weathering / moss, deliberately no inscription (the print has one text only).
  for (let i = 0; i < 5; i++) {
    line(g, x - 6 + i * 3, base - 68 + i * 9, x - 2 + i * 3, base - 64 + i * 9, 0.6, C.stoneD, 0.35);
  }
  fill(g, blobPts(x - 3, base - 18, 8, 5, 1.2, 10), C.mal, 0.5);
  for (let i = 0; i < 3; i++) {
    line(g, x - 12 + i * 5, base - 2, x - 15 + i * 5, base - 12, 0.7, C.grassD, 0.6);
  }
}

// ---------------------------------------------------------------------------
// Teahouse
// ---------------------------------------------------------------------------
function paintFoundation(g, groundAt) {
  const x0 = L.teahouse.x0;
  const x1 = L.teahouse.x1;
  const top = L.teahouse.floor;
  const pts = [{x: x0, y: top}, {x: x1, y: top}];
  for (let x = x1; x >= x0; x -= 20) pts.push({x, y: groundAt(x) + 2});
  fill(g, pts, C.stone, 0.97);
  // Stone blocks.
  for (let y = top + 10; y < groundAt(1080); y += 16) {
    line(g, x0 + 2, y, x1 - 2, y + 1, 0.55, C.stoneD, 0.35);
  }
  for (let i = 0; i < 9; i++) {
    const x = x0 + 12 + i * 34;
    line(g, x, top + 3, x + 2, groundAt(x) - 2, 0.55, C.stoneD, 0.3);
  }
  polyline(g, pts, 1.0, C.ink, 0.5);
  // Moss along the foot.
  for (let i = 0; i < 8; i++) {
    const x = x0 + 10 + i * 38;
    fill(g, blobPts(x, groundAt(x) - 2, 14, 4, i + 2, 10), C.mal, 0.35);
  }
}

function paintWall(g, lt) {
  const T = L.teahouse;
  const x0 = T.x0 + 22;
  const x1 = T.x1 - 22;
  // Paper wall.
  rect(g, x0, T.wallTop + 8, x1 - x0, T.floor - T.wallTop - 8, C.paperL, 0.96);
  rect(g, x0, T.floor - 42, x1 - x0, 42, C.wood, 0.85);
  // Shoji grid.
  for (let x = x0 + 14; x < x1; x += 32) line(g, x, T.wallTop + 10, x, T.floor - 44, 0.65, C.woodD, 0.45);
  for (let y = T.wallTop + 28; y < T.floor - 44; y += 24) line(g, x0, y, x1, y, 0.6, C.woodD, 0.4);
  // Open door, a dark interior with a shelf and jars.
  const dx0 = 1036;
  const dx1 = 1118;
  rect(g, dx0, T.wallTop + 14, dx1 - dx0, T.floor - T.wallTop - 56, C.aiD, 0.92);
  rect(g, dx0 + 8, T.wallTop + 30, dx1 - dx0 - 16, 5, C.wood, 0.7);
  for (let i = 0; i < 3; i++) {
    fill(g, ellipsePts(dx0 + 18 + i * 22, T.wallTop + 24, 5, 8, 0, 12), i === 1 ? C.beni : C.strawD, 0.7);
  }
  // Window at the right bay.
  rect(g, 1148, T.wallTop + 20, 76, 64, C.paperL, 0.9);
  for (let x = 1152; x <= 1222; x += 14) line(g, x, T.wallTop + 22, x, T.wallTop + 82, 0.7, C.woodD, 0.55);
  for (let y = T.wallTop + 24; y <= 82 + T.wallTop; y += 14) line(g, 1150, y, 1222, y, 0.65, C.woodD, 0.45);
  polyline(g, [{x: 1148, y: T.wallTop + 20}, {x: 1224, y: T.wallTop + 20}, {x: 1224, y: T.wallTop + 84}, {x: 1148, y: T.wallTop + 84}], 0.9, C.ink, 0.5, true);

  // Noren: three indigo panels with one white wave crest.
  const norenTop = T.wallTop + 14;
  for (let i = 0; i < 3; i++) {
    const x = 1040 + i * 24;
    const sway = Math.sin(lt * 1.7 + i * 0.8) * (0.8 + 0.5 * gustEnvelope(lt));
    fill(g, [
      {x, y: norenTop},
      {x: x + 21, y: norenTop},
      {x: x + 21 + sway * 0.3, y: norenTop + 66},
      {x: x + 12, y: norenTop + 69 + sway * 0.2},
      {x: x + 2, y: norenTop + 67 - sway * 0.15},
    ], C.ai, 0.94);
    polyline(g, [
      {x, y: norenTop},
      {x: x + 21, y: norenTop},
      {x: x + 21 + sway * 0.3, y: norenTop + 66},
      {x: x + 12, y: norenTop + 69 + sway * 0.2},
      {x: x + 2, y: norenTop + 67 - sway * 0.15},
    ], 0.75, C.ink, 0.55, true);
  }
  // The crest: a white disc and a dark wave, no characters.
  disc(g, 1082, norenTop + 33, 8.5, C.paperL, 0.9);
  ring(g, 1082, norenTop + 33, 8.5, 0.6, C.aiD, 0.55, 16);
  for (let k = 0; k < 3; k++) {
    curve(g, [
      {x: 1075 + k * 1.2, y: norenTop + 35 - k * 2.0},
      {x: 1082, y: norenTop + 31 - k * 2.0},
      {x: 1089 - k * 1.2, y: norenTop + 35 - k * 2.0},
    ], 0.65, C.aiD, 0.62);
  }
  // A narrow wooden signboard with an abstract tea-leaf mark (no text).
  fill(g, [{x: 1232, y: T.wallTop + 10}, {x: 1248, y: T.wallTop + 14}, {x: 1246, y: T.wallTop + 70}, {x: 1230, y: T.wallTop + 66}], C.wood, 0.9);
  polyline(g, [{x: 1232, y: T.wallTop + 10}, {x: 1248, y: T.wallTop + 14}, {x: 1246, y: T.wallTop + 70}, {x: 1230, y: T.wallTop + 66}], 0.7, C.ink, 0.5, true);
  fill(g, ellipsePts(1239, T.wallTop + 38, 4, 9, 0.4, 10), C.paperL, 0.65);
}

function paintRoof(g, lt) {
  const T = L.teahouse;
  const roof = [
    {x: 910, y: T.eave},
    {x: 932, y: 616},
    {x: 952, y: 582},
    {x: 972, y: 550},
    {x: 992, y: 526},
    {x: 1016, y: T.ridge},
    {x: 1104, y: T.ridge - 2},
    {x: 1188, y: T.ridge},
    {x: 1214, y: 526},
    {x: 1236, y: 552},
    {x: 1258, y: 586},
    {x: 1280, y: 620},
    {x: 1292, y: T.eave},
    {x: 1260, y: T.eave + 12},
    {x: 942, y: T.eave + 12},
  ];
  // A 1.5-unit colour offset under the roof, like a hand-registered block.
  fill(g, roof.map((p) => ({x: p.x + 1.5, y: p.y + 1.2})), C.strawD, 0.2);
  fill(g, roof, C.straw, 0.98);
  // Thatch tone blocks: broad woven patches, not a smooth gradient.
  fill(g, [{x: 952, y: 582}, {x: 992, y: 526}, {x: 1016, y: T.ridge}, {x: 1100, y: T.ridge - 2}, {x: 1060, y: 610}, {x: 1000, y: 628}], C.strawD, 0.22);
  fill(g, [{x: 1188, y: T.ridge}, {x: 1214, y: 526}, {x: 1236, y: 552}, {x: 1200, y: 610}, {x: 1140, y: 620}], C.strawD, 0.17);
  fill(g, [{x: 972, y: 550}, {x: 1016, y: T.ridge}, {x: 1104, y: T.ridge - 2}, {x: 1080, y: 590}, {x: 1010, y: 600}], C.strawL, 0.18);
  carvedLine(g, roof.concat([roof[0]]), 2.2, C.ink, 0.82, 3.7, false);
  polyline(g, roof.map((p) => ({x: p.x + 0.8, y: p.y + 0.8})), 0.5, C.strawD, 0.45, true);
  // Three woven bands across the thatch.
  for (let k = 1; k <= 3; k++) {
    const t = k / 4;
    const row = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = lerp(920, 1284, u);
      const y = lerp(T.eave + 8, T.ridge + 8, t) + Math.sin(u * Math.PI) * (6 + t * 9);
      row.push({x, y});
    }
    curve(g, row, 1.2, k === 2 ? C.strawL : C.strawD, 0.4);
  }
  // Long straw strands following both slopes.
  for (let i = 0; i < 118; i++) {
    const u = hashUnit(SEED.station, i, 1);
    const side = u < 0.5 ? -1 : 1;
    const t = hashUnit(SEED.station, i, 2);
    const topX = 1016 + (1188 - 1016) * hashUnit(SEED.station, i, 3);
    const topY = T.ridge + 2 + t * 18;
    const endX = topX + side * (66 + t * 160);
    const endY = 606 + t * 42;
    line(g, topX, topY, endX, endY, 0.8, i % 3 === 0 ? C.strawL : C.strawD, 0.42);
  }
  // Ridge cap: a thick bamboo-bound ridge with crossed ends.
  fill(g, [{x: 1004, y: T.ridge - 9}, {x: 1200, y: T.ridge - 9}, {x: 1204, y: T.ridge + 8}, {x: 1000, y: T.ridge + 8}], C.strawD, 0.95);
  fill(g, [{x: 1008, y: T.ridge - 9}, {x: 1196, y: T.ridge - 9}, {x: 1196, y: T.ridge - 4}, {x: 1008, y: T.ridge - 4}], C.strawL, 0.45);
  line(g, 1004, T.ridge - 3, 1200, T.ridge - 3, 1.4, C.ink, 0.55);
  for (const x of [1014, 1188]) {
    line(g, x - 8, T.ridge - 22, x + 8, T.ridge + 14, 1.7, C.woodD, 0.82);
    line(g, x + 8, T.ridge - 22, x - 8, T.ridge + 14, 1.7, C.woodD, 0.82);
    disc(g, x, T.ridge - 1, 2.6, C.strawL, 0.75);
    line(g, x - 4, T.ridge - 12, x + 4, T.ridge + 8, 0.7, C.straw, 0.55);
  }
  // A small ridge vent with a dark mouth.
  fill(g, [{x: 1078, y: T.ridge - 2}, {x: 1120, y: T.ridge - 2}, {x: 1116, y: T.ridge + 12}, {x: 1082, y: T.ridge + 12}], C.woodD, 0.65);
  line(g, 1082, T.ridge + 4, 1116, T.ridge + 4, 0.8, C.ink, 0.45);
  // Eave shadow, rafters and a second thatch lip.
  fill(g, [{x: 916, y: T.eave}, {x: 1286, y: T.eave}, {x: 1260, y: T.eave + 13}, {x: 942, y: T.eave + 13}], C.ink, 0.24);
  for (let x = 942; x < 1280; x += 18) {
    line(g, x, T.eave + 2, x, T.eave + 12, 1.0, C.woodD, 0.65);
  }
  for (let x = 940; x < 1284; x += 9) {
    line(g, x, T.eave + 12, x - 2, T.eave + 17, 0.7, C.straw, 0.45);
  }
  // Moss patches on the old thatch.
  for (let i = 0; i < 9; i++) {
    const x = 956 + i * 38;
    fill(g, blobPts(x, 594 + (i % 3) * 17, 10, 3.4, i + 2, 10), C.mal, 0.26);
  }
  // A little smoke from the ridge vent? No: steam belongs at the kettle.
}

function paintVeranda(g) {
  const T = L.teahouse;
  // Deck
  rect(g, 948, T.floor - 4, 306, 10, C.woodL, 0.95);
  for (let x = 952; x < 1254; x += 18) line(g, x, T.floor - 3, x, T.floor + 5, 0.55, C.woodD, 0.45);
  line(g, 948, T.floor - 4, 1254, T.floor - 4, 1.4, C.ink, 0.55);
  line(g, 948, T.floor + 6, 1254, T.floor + 6, 1.6, C.ink, 0.55);
  // Bench
  fill(g, [{x: 996, y: 770}, {x: 1082, y: 770}, {x: 1080, y: 778}, {x: 998, y: 778}], C.wood, 0.95);
  polyline(g, [{x: 996, y: 770}, {x: 1082, y: 770}, {x: 1080, y: 778}, {x: 998, y: 778}], 0.8, C.ink, 0.55, true);
  line(g, 1004, 778, 1004, 792, 2.4, C.woodD, 0.8);
  line(g, 1074, 778, 1074, 792, 2.4, C.woodD, 0.8);
  fill(g, [{x: 1002, y: 766}, {x: 1076, y: 766}, {x: 1074, y: 771}, {x: 1004, y: 771}], C.beni, 0.45);
  // Stone step down to the road at the right end.
  for (let i = 0; i < 3; i++) {
    fill(g, [{x: 1220 + i * 4, y: L.teahouse.floor + 10 + i * 14}, {x: 1258 - i * 3, y: L.teahouse.floor + 9 + i * 14}, {x: 1256 - i * 3, y: L.teahouse.floor + 20 + i * 14}, {x: 1222 + i * 4, y: L.teahouse.floor + 21 + i * 14}], C.stone, 0.85);
    line(g, 1222 + i * 4, L.teahouse.floor + 20 + i * 14, 1256 - i * 3, L.teahouse.floor + 20 + i * 14, 0.6, C.ink, 0.4);
  }
}

function paintTeaSet(g, lt) {
  // Tray
  fill(g, [{x: 1120, y: 770}, {x: 1172, y: 769}, {x: 1176, y: 776}, {x: 1124, y: 777}], C.woodL, 0.95);
  polyline(g, [{x: 1120, y: 770}, {x: 1172, y: 769}, {x: 1176, y: 776}, {x: 1124, y: 777}], 0.6, C.ink, 0.5, true);
  // Teapot
  fill(g, ellipsePts(1142, 762, 10, 7, -0.1, 14), C.aiD, 0.9);
  fill(g, ellipsePts(1142, 759, 8, 4, 0, 12), C.woodD, 0.9);
  curve(g, [{x: 1152, y: 760}, {x: 1162, y: 754}, {x: 1158, y: 748}], 1.2, C.aiD, 0.85);
  curve(g, [{x: 1132, y: 760}, {x: 1126, y: 754}, {x: 1128, y: 748}], 1.0, C.aiD, 0.8);
  disc(g, 1142, 753, 1.6, C.straw, 0.9);
  // Cups
  for (const x of [1160, 1168]) {
    fill(g, ellipsePts(x, 769, 3.6, 2.6, 0, 10), C.cream, 0.95);
    polyline(g, ellipsePts(x, 769, 3.6, 2.6, 0, 10), 0.5, C.ink, 0.45, true);
    fill(g, ellipsePts(x, 768, 1.8, 1.1, 0, 8), C.tea ?? C.ochre, 0.8);
  }
  // Steam from the pot: three curls, all pure localT.
  for (let i = 0; i < 3; i++) {
    const ph = lt * 0.7 + i * 0.8;
    const x = 1141 + i * 3;
    const pts = [];
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      pts.push({x: x + Math.sin(ph + u * 3.1) * 3.3, y: 748 - u * 30});
    }
    curve(g, pts, 0.7, C.paperL, 0.45 - i * 0.08);
  }
  // Brazier and kettle at the right end of the veranda.
  fill(g, [{x: 1186, y: 776}, {x: 1214, y: 776}, {x: 1210, y: 788}, {x: 1190, y: 788}], C.woodD, 0.9);
  polyline(g, [{x: 1186, y: 776}, {x: 1214, y: 776}, {x: 1210, y: 788}, {x: 1190, y: 788}], 0.6, C.ink, 0.55, true);
  fill(g, ellipsePts(1200, 772, 8, 6, 0, 12), C.ink, 0.88);
  fill(g, ellipsePts(1200, 768, 6.5, 2.2, 0, 12), C.stoneD, 0.8);
  curve(g, [{x: 1208, y: 770}, {x: 1216, y: 764}, {x: 1212, y: 757}], 1.0, C.ink, 0.6);
  for (let i = 0; i < 2; i++) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      pts.push({x: 1200 + Math.sin(lt * 0.9 + i * 1.7 + u * 3) * 4, y: 764 - u * 26});
    }
    curve(g, pts, 0.6, C.paperL, 0.32 - i * 0.06);
  }
}

// ---------------------------------------------------------------------------
// Keeper
// ---------------------------------------------------------------------------
function paintKeeper(g, lt) {
  const x = L.keeper.x;
  const floor = L.keeper.base;
  const gst = gustEnvelope(lt);
  const point = smoothstep01((lt - 2.18) / 0.72) * (1 - smoothstep01((lt - 5.72) / 0.6));
  const bow = smoothstep01((lt - 6.05) / 0.55);
  const tiptoe = point * 5;
  const base = floor - tiptoe;
  const lean = point * 3.0 - bow * 1.8;
  const headY = base - 116;
  const headTilt = point * 0.22 - bow * 0.24;

  // Geta / sandals on the veranda.
  for (const dx of [-10, 10]) {
    fill(g, [{x: x + dx - 8, y: base + 1}, {x: x + dx + 8, y: base + 1}, {x: x + dx + 7, y: base + 3}, {x: x + dx - 7, y: base + 3}], C.woodD, 0.9);
    line(g, x + dx - 4, base + 3, x + dx - 4, base + 5, 1.2, C.wood, 0.8);
    line(g, x + dx + 4, base + 3, x + dx + 4, base + 5, 1.2, C.wood, 0.8);
    fill(g, ellipsePts(x + dx, base - 1, 6, 3, 0, 12), C.cream, 0.7);
  }

  // Kimono body, leaning with the gust. A wider skirt and a pale front panel
  // keep her from reading as a blue triangle.
  const shoulderY = base - 96;
  const body = [
    {x: x - 22 + lean, y: shoulderY},
    {x: x + 22 + lean, y: shoulderY},
    {x: x + 31, y: base - 2},
    {x: x + 18, y: base},
    {x: x + 6, y: base - 3},
    {x: x - 8, y: base},
    {x: x - 31, y: base - 2},
  ];
  fill(g, body, C.ai, 0.96);
  polyline(g, body, 1.0, C.ink, 0.68, true);
  // Cream inner collar, pale front panel and a vermilion obi.
  fill(g, [{x: x - 9 + lean, y: shoulderY - 1}, {x: x + 8 + lean, y: shoulderY - 1}, {x: x + 2 + lean, y: shoulderY + 22}, {x: x - 3 + lean, y: shoulderY + 22}], C.paperL, 0.9);
  fill(g, [{x: x - 14, y: shoulderY + 18}, {x: x + 16, y: shoulderY + 18}, {x: x + 20, y: base - 4}, {x: x - 22, y: base - 4}], C.aiL, 0.28);
  fill(g, [{x: x - 25, y: base - 52}, {x: x + 25, y: base - 52}, {x: x + 27, y: base - 38}, {x: x - 27, y: base - 38}], C.beni, 0.92);
  line(g, x - 25, base - 45, x + 25, base - 45, 0.8, C.beniD, 0.6);
  // Apron / front panel and a small wave pattern at the hem.
  fill(g, [{x: x - 14, y: base - 38}, {x: x + 12, y: base - 38}, {x: x + 20, y: base - 5}, {x: x - 22, y: base - 5}], C.aiD, 0.5);
  for (let i = 0; i < 4; i++) {
    const px = x - 18 + i * 11;
    curve(g, [{x: px, y: base - 16}, {x: px + 3, y: base - 22}, {x: px + 6, y: base - 16}], 0.6, C.paperL, 0.3);
  }

  // Arms: one holds a tray; during the gust the other points up at the hat.
  const shoulderL = {x: x - 18 + lean, y: shoulderY + 6};
  const shoulderR = {x: x + 18 + lean, y: shoulderY + 6};
  const trayHand = {x: x + 35, y: base - 62 - point * 3};
  const pointHand = {x: x + 24, y: base - 140 + bow * 55};
  // Right (near) arm to tray.
  sleeveArm(g, shoulderR, trayHand, 9, 15, 7.4, C.ai, 0.97, C.cream);
  // Left arm: down/calm or up/point.
  const leftHand = point > 0.1 ? pointHand : {x: x - 30, y: base - 58};
  sleeveArm(g, shoulderL, leftHand, point > 0.1 ? -14 : -8, 15, 7.2, C.ai, 0.97, C.cream);
  // A cream sleeve cuff at the raised wrist.
  if (point > 0.1) {
    fill(g, ellipsePts(leftHand.x, leftHand.y + 3, 4.6, 3.2, -0.2, 10), C.paperL, 0.9);
    disc(g, leftHand.x + 1, leftHand.y - 1, 2.4, C.cream, 0.98);
    // The pointing finger aims past the eaves at the drifting kasa.
    line(g, leftHand.x + 1, leftHand.y - 1, leftHand.x + 9, leftHand.y - 10, 1.4, C.cream, 0.92);
    line(g, leftHand.x + 2, leftHand.y, leftHand.x + 9, leftHand.y - 9, 0.5, C.inkSoft, 0.45);
  }

  // Head in a rotated local frame.
  g.save();
  g.translate(x + lean * 0.7, headY);
  g.rotate(headTilt);
  // Neck and head.
  fill(g, [{x: -5, y: 12}, {x: 5, y: 12}, {x: 4, y: 20}, {x: -4, y: 20}], C.cream, 0.95);
  fill(g, ellipsePts(0, 0, 13, 15, 0, 16), C.cream, 1);
  // Hair: a dark cap, a bun at the back, a side lock.
  fill(g, [
    {x: -13, y: -2}, {x: -12, y: -11}, {x: -3, y: -16}, {x: 7, y: -14}, {x: 13, y: -5},
    {x: 12, y: 3}, {x: 5, y: -4}, {x: -4, y: -5}, {x: -10, y: 3},
  ], C.ink, 0.96);
  disc(g, -12, -7, 6.5, C.ink, 0.96);
  disc(g, -12, -7, 3.4, C.inkSoft, 0.7);
  line(g, -10, -9, -14, -14, 1.0, C.ink, 0.8);
  // Face.
  const mode = point > 0.45 ? 'up' : bow > 0.4 ? 'down' : 'open';
  face(g, 0, 0, 12, C.cream, mode, 1.2);
  // Towel headband and a small knot.
  fill(g, [{x: -13, y: -10}, {x: 13, y: -10}, {x: 13, y: -6}, {x: -13, y: -6}], C.paperL, 0.9);
  line(g, -13, -8, 13, -8, 0.6, C.ink, 0.35);
  fill(g, ellipsePts(12, -9, 3.2, 2.2, 0.2, 8), C.paperL, 0.9);
  g.restore();

  // Tray: held level when calm, tilted during the reach.
  const trayTilt = point * 0.2 - bow * 0.05;
  g.save();
  g.translate(trayHand.x, trayHand.y + 3);
  g.rotate(trayTilt);
  fill(g, [{x: -19, y: -3}, {x: 19, y: -4}, {x: 21, y: 3}, {x: -21, y: 4}], C.woodL, 0.96);
  polyline(g, [{x: -19, y: -3}, {x: 19, y: -4}, {x: 21, y: 3}, {x: -21, y: 4}], 0.6, C.ink, 0.55, true);
  // Teapot on the tray.
  fill(g, ellipsePts(-3, -8, 7, 5, -0.1, 12), C.aiD, 0.95);
  fill(g, ellipsePts(-3, -11, 5, 2.4, 0, 10), C.woodD, 0.95);
  curve(g, [{x: 3, y: -8}, {x: 10, y: -13}, {x: 8, y: -17}], 1.0, C.aiD, 0.9);
  disc(g, -3, -13, 1.2, C.straw, 0.9);
  // Cup.
  fill(g, ellipsePts(9, -4, 3, 2.2, 0, 10), C.cream, 0.95);
  polyline(g, ellipsePts(9, -4, 3, 2.2, 0, 10), 0.5, C.ink, 0.45, true);
  g.restore();

  // The near hand grips the lip of the tray; without it the board floats in
  // front of the noren.
  fill(g, ellipsePts(trayHand.x + 15, trayHand.y + 7, 5.8, 3.8, 0.25, 10), C.cream, 0.98);
  polyline(g, ellipsePts(trayHand.x + 15, trayHand.y + 7, 5.8, 3.8, 0.25, 10), 0.65, C.ink, 0.65, true);
  for (let i = 0; i < 3; i++) {
    line(g, trayHand.x + 12 + i * 2.6, trayHand.y + 4, trayHand.x + 11 + i * 2.8, trayHand.y + 10, 0.6, C.beniD, 0.42);
  }
  // Cream sleeve cuff of the serving arm.
  fill(g, [
    {x: trayHand.x + 20, y: trayHand.y + 11},
    {x: trayHand.x + 10, y: trayHand.y + 9},
    {x: trayHand.x + 8, y: trayHand.y + 15},
    {x: trayHand.x + 19, y: trayHand.y + 16},
  ], C.paperL, 0.8);

  // Steam follows the tray.
  for (let i = 0; i < 2; i++) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      pts.push({x: trayHand.x - 4 + Math.sin(lt * 0.8 + i * 1.3 + u * 3) * 3, y: trayHand.y - 12 - u * 22});
    }
    curve(g, pts, 0.6, C.paperL, 0.28 - i * 0.06);
  }

  // A tiny sweat / surprise tick at the temple during the reach.
  if (point > 0.7) {
    line(g, x + lean * 0.7 + 15, headY - 12, x + lean * 0.7 + 18, headY - 5, 1.0, C.inkSoft, 0.45);
  }
}

// ---------------------------------------------------------------------------
// Cat
// ---------------------------------------------------------------------------
function paintCat(g, lt) {
  const x = L.cat.x;
  const y = L.cat.y;
  const gst = gustEnvelope(lt);
  const look = smoothstep01((lt - 2.0) / 0.6) * (1 - smoothstep01((lt - 5.8) / 0.7));
  const tailSway = Math.sin(lt * 1.8) * 4 + gst * 3;
  g.save();
  g.translate(x, y);
  // Tail
  curve(g, [{x: 12, y: -8}, {x: 24, y: -14}, {x: 26 + tailSway, y: -26}, {x: 20 + tailSway, y: -34}], 4.2, C.beniL, 0.95);
  // Body (sitting)
  fill(g, [
    {x: -11, y: -4}, {x: -13, y: -20}, {x: -6, y: -30}, {x: 7, y: -30},
    {x: 14, y: -20}, {x: 12, y: -4}, {x: 6, y: 0}, {x: -6, y: 0},
  ], C.cream, 0.97);
  polyline(g, [
    {x: -11, y: -4}, {x: -13, y: -20}, {x: -6, y: -30}, {x: 7, y: -30},
    {x: 14, y: -20}, {x: 12, y: -4}, {x: 6, y: 0}, {x: -6, y: 0},
  ], 0.8, C.ink, 0.55, true);
  // Patches.
  fill(g, blobPts(-5, -21, 7, 5, 1.1, 10), C.beniL, 0.75);
  fill(g, blobPts(7, -12, 5, 4, 2.2, 10), C.inkSoft, 0.55);
  // Head, tilted up when looking at the hat.
  g.save();
  g.translate(0, -34);
  g.rotate(-look * 0.18);
  fill(g, ellipsePts(0, 0, 10, 9, 0, 16), C.cream, 1);
  // Ears.
  fill(g, [{x: -9, y: -4}, {x: -12, y: -14}, {x: -3, y: -9}], C.cream, 1);
  fill(g, [{x: 9, y: -4}, {x: 12, y: -14}, {x: 3, y: -9}], C.cream, 1);
  polyline(g, [{x: -9, y: -4}, {x: -12, y: -14}, {x: -3, y: -9}], 0.6, C.ink, 0.55, true);
  polyline(g, [{x: 9, y: -4}, {x: 12, y: -14}, {x: 3, y: -9}], 0.6, C.ink, 0.55, true);
  fill(g, [{x: -8, y: -6}, {x: -10, y: -12}, {x: -4, y: -8}], C.beniL, 0.8);
  fill(g, [{x: 8, y: -6}, {x: 10, y: -12}, {x: 4, y: -8}], C.beniL, 0.8);
  // Eyes: two ink dots, pupils higher when looking up.
  const ey = look > 0.4 ? -1.6 : 0.2;
  disc(g, -4, ey, 1.5, C.ink, 0.9);
  disc(g, 4, ey, 1.5, C.ink, 0.9);
  disc(g, -4.4, ey - 0.5, 0.5, C.white, 0.8);
  disc(g, 3.6, ey - 0.5, 0.5, C.white, 0.8);
  // Nose + whiskers.
  fill(g, [{x: -1.4, y: 3}, {x: 1.4, y: 3}, {x: 0, y: 4.6}], C.beni, 0.85);
  line(g, -4, 4, -12, 2, 0.5, C.ink, 0.4);
  line(g, -4, 5, -11, 7, 0.5, C.ink, 0.4);
  line(g, 4, 4, 12, 2, 0.5, C.ink, 0.4);
  line(g, 4, 5, 11, 7, 0.5, C.ink, 0.4);
  g.restore();
  // White bib and paws.
  fill(g, [{x: -6, y: -20}, {x: 0, y: -24}, {x: 6, y: -20}, {x: 3, y: -6}, {x: -3, y: -6}], C.white, 0.8);
  fill(g, ellipsePts(-7, -2, 4.2, 2.4, 0, 10), C.cream, 1);
  fill(g, ellipsePts(7, -2, 4.2, 2.4, 0, 10), C.cream, 1);
  g.restore();
}

// ---------------------------------------------------------------------------
// Travellers
// ---------------------------------------------------------------------------
function pedestrian(g, cfg) {
  const {x, base, h, coat, coat2, skin, seed} = cfg;
  const crouch = cfg.crouch ?? 0;
  const bob = cfg.bob ?? 0;
  const y0 = base - crouch * 10 + bob;
  const shoulderY = y0 - h * 0.68;
  const headY = y0 - h * 0.83;
  // Legs / sandals.
  const legSpread = h * 0.16;
  limb(g, {x: x - legSpread, y: y0 - h * 0.24}, {x: x - legSpread - 2, y: y0}, 7, 5, C.inkSoft, 0.92);
  limb(g, {x: x + legSpread, y: y0 - h * 0.24}, {x: x + legSpread + 2, y: y0}, 7, 5, C.inkSoft, 0.92);
  fill(g, ellipsePts(x - legSpread - 3, y0 + 1, 6, 2.4, 0, 10), C.strawD, 0.85);
  fill(g, ellipsePts(x + legSpread + 3, y0 + 1, 6, 2.4, 0, 10), C.strawD, 0.85);
  // Kimono: shoulders to hem.
  const hem = y0 - h * 0.2;
  const body = [
    {x: x - h * 0.17, y: shoulderY},
    {x: x + h * 0.17, y: shoulderY},
    {x: x + h * 0.22, y: hem + h * 0.08},
    {x: x + h * 0.15, y: hem},
    {x: x - h * 0.15, y: hem},
    {x: x - h * 0.22, y: hem + h * 0.08},
  ];
  fill(g, body, coat, 0.96);
  polyline(g, body, 0.9, C.ink, 0.62, true);
  // Coat overlap and sash.
  fill(g, [{x: x - h * 0.08, y: shoulderY + 2}, {x: x + h * 0.06, y: shoulderY + 2}, {x: x + h * 0.09, y: hem + 2}, {x: x - h * 0.02, y: hem + 2}], coat2, 0.7);
  fill(g, [{x: x - h * 0.2, y: y0 - h * 0.3}, {x: x + h * 0.2, y: y0 - h * 0.3}, {x: x + h * 0.18, y: y0 - h * 0.24}, {x: x - h * 0.18, y: y0 - h * 0.24}], C.beni, 0.8);
  // Arms.
  const armUp = cfg.armUp ?? 0;
  const pointHand = {x: x + h * 0.24, y: y0 - h * 0.86};
  const restL = {x: x - h * 0.23, y: y0 - h * 0.3};
  const restR = {x: x + h * 0.23, y: y0 - h * 0.28};
  sleeveArm(g, {x: x - h * 0.15, y: shoulderY + 3}, armUp > 0.4 ? {x: x - h * 0.02, y: y0 - h * 0.95} : restL, -6, 8, 4.5, coat, 0.96, skin);
  sleeveArm(g, {x: x + h * 0.15, y: shoulderY + 3}, armUp > 0.7 ? pointHand : restR, 6, 8, 4.5, coat, 0.96, skin);
  // Head.
  g.save();
  g.translate(x + (cfg.faceShift ?? 0), headY);
  g.rotate((cfg.faceTilt ?? 0));
  fill(g, [{x: -3, y: 9}, {x: 3, y: 9}, {x: 3, y: 14}, {x: -3, y: 14}], skin, 0.92);
  face(g, 0, 0, h * 0.105, skin, cfg.faceMode ?? 'right', seed);
  // Headband.
  fill(g, [{x: -h * 0.105, y: -h * 0.09}, {x: h * 0.105, y: -h * 0.09}, {x: h * 0.1, y: -h * 0.065}, {x: -h * 0.1, y: -h * 0.065}], C.paperL, 0.8);
  fill(g, ellipsePts(h * 0.105, -h * 0.08, 3, 2, 0.2, 8), C.paperL, 0.85);
  g.restore();
  // Backpack / bundle.
  if (cfg.pack) {
    fill(g, [{x: x - h * 0.3, y: shoulderY + 6}, {x: x - h * 0.12, y: shoulderY + 3}, {x: x - h * 0.14, y: y0 - h * 0.3}, {x: x - h * 0.34, y: y0 - h * 0.27}], C.strawD, 0.9);
    polyline(g, [{x: x - h * 0.3, y: shoulderY + 6}, {x: x - h * 0.12, y: shoulderY + 3}, {x: x - h * 0.14, y: y0 - h * 0.3}, {x: x - h * 0.34, y: y0 - h * 0.27}], 0.7, C.ink, 0.55, true);
    line(g, x - h * 0.22, shoulderY + 8, x - h * 0.24, y0 - h * 0.3, 0.7, C.ink, 0.4);
  }
  // Staff.
  if (cfg.staff) {
    line(g, x + h * 0.27, y0 - h * 0.9, x + h * 0.34, y0 + 1, 2.0, C.woodD, 0.9);
    line(g, x + h * 0.27, y0 - h * 0.9, x + h * 0.28, y0 - h * 0.92, 0.7, C.straw, 0.6);
  }
  // Sandals below the hem, so the figures stand on the road instead of
  // dissolving into it.
  if (!cfg.noFeet) {
    for (const dx of [-legSpread, legSpread]) {
      fill(g, ellipsePts(x + dx, y0 + 1, 6.2, 2.6, 0, 10), C.strawD, 0.88);
      line(g, x + dx - 4, y0 - 1, x + dx - 2, y0 + 3, 0.9, C.cream, 0.75);
      line(g, x + dx + 4, y0 - 1, x + dx + 2, y0 + 3, 0.9, C.cream, 0.75);
    }
  }
}

function paintTravellers(g, groundAt, lt, riderX) {
  const gst = gustEnvelope(lt);
  const point = smoothstep01((lt - 2.5) / 0.8);
  const bow = smoothstep01((lt - 6.2) / 0.6);
  const xa = 304;
  const xb = 350;
  const baseA = groundAt(xa);
  const baseB = groundAt(xb);
  // Umbrella: convex before the gust, inside-out during it.
  const flip = smoothstep01((lt - 2.12) / 0.55) * (1 - smoothstep01((lt - 5.65) / 0.8));
  drawUmbrella(g, 326, baseA - 136, 72, flip, 0.95, 2);
  // A and B under it.
  pedestrian(g, {
    x: xa, base: baseA, h: 118, coat: C.ai, coat2: C.aiL, skin: C.cream,
    seed: 1, faceMode: point > 0.4 ? 'up' : 'right', faceShift: 2, faceTilt: point * 0.08,
    crouch: 0.25 + gst * 0.35, bob: Math.sin(lt * 1.2) * 1.2, pack: true,
    armUp: point,
  });
  pedestrian(g, {
    x: xb, base: baseB, h: 110, coat: C.wood, coat2: C.woodL, skin: C.cream,
    seed: 2, faceMode: point > 0.5 ? 'up' : 'right', faceShift: 2, faceTilt: point * 0.12,
    crouch: 0.55 + gst * 0.45, bob: Math.sin(lt * 1.2 + 1.1) * 0.9,
    armUp: point > 0.55 ? 1 : 0,
  });
  // Umbrella pole and hand grip.
  line(g, xa + 13, baseA - 46, 326, baseA - 136, 3.0, C.woodD, 0.92);
  line(g, xa + 13.8, baseA - 46, 326.8, baseA - 136, 0.9, C.straw, 0.6);
  disc(g, xa + 13, baseA - 46, 3.0, C.cream, 0.95);
  // Drips from the inside-out umbrella.
  if (flip > 0.35) {
    for (let i = 0; i < 5; i++) {
      const x = 288 + i * 18;
      line(g, x, baseA - 116 + (i % 2) * 9, x - 2, baseA - 98 + (i % 2) * 9, 0.7, C.foam, 0.4 * flip);
    }
  }
  // Dog, low and small, at the far left of the group.
  const dx = L.dog.x;
  const db = groundAt(dx);
  fill(g, ellipsePts(dx, db - 12, 16, 8, 0, 14), C.cream, 0.97);
  fill(g, ellipsePts(dx + 14, db - 20, 7, 6, 0.1, 12), C.cream, 0.98);
  fill(g, [{x: dx + 10, y: db - 25}, {x: dx + 12, y: db - 34}, {x: dx + 17, y: db - 26}], C.cream, 0.98);
  fill(g, [{x: dx + 16, y: db - 25}, {x: dx + 20, y: db - 34}, {x: dx + 22, y: db - 24}], C.cream, 0.98);
  disc(g, dx + 17, db - 22, 1.2, C.ink, 0.85);
  fill(g, blobPts(dx - 4, db - 14, 6, 4, 3.2, 9), C.beniL, 0.7);
  line(g, dx - 1, db - 8, dx - 3, db, 1.5, C.cream, 0.95);
  line(g, dx + 10, db - 8, dx + 11, db, 1.5, C.cream, 0.95);
  curve(g, [{x: dx - 15, y: db - 16}, {x: dx - 22, y: db - 24}, {x: dx - 18, y: db - 31}], 2.2, C.cream, 0.95);
  // Little red collar.
  line(g, dx + 9, db - 16, dx + 17, db - 16, 1.0, C.beni, 0.8);

  // Traveller C on the right: straw kasa, staff, turns to look at the rider.
  const xc = 1280;
  const baseC = groundAt(xc);
  const turn = smoothstep01((lt - 6.15) / 0.55);
  pedestrian(g, {
    x: xc, base: baseC, h: 120, coat: C.beniD, coat2: C.beni, skin: C.cream,
    seed: 3, faceMode: 'up', faceShift: -2 * turn, faceTilt: -0.18 * turn,
    crouch: 0, bob: Math.sin(lt * 1.3 + 2.1) * 0.8, pack: true,
    armUp: turn, staff: true, noFeet: true,
  });
  // Straw sandals and bare ankles below the hem, so the figure is grounded.
  for (const dx of [-10, 10]) {
    fill(g, ellipsePts(xc + dx, baseC + 1, 7, 3.2, 0, 12), C.strawD, 0.9);
    line(g, xc + dx - 4, baseC - 2, xc + dx - 5, baseC + 5, 1.3, C.cream, 0.8);
    line(g, xc + dx + 4, baseC - 2, xc + dx + 5, baseC + 5, 1.3, C.cream, 0.8);
  }
  // A woven back-pack and a white travelling towel.
  fill(g, [{x: xc - 28, y: baseC - 84}, {x: xc - 10, y: baseC - 88}, {x: xc - 14, y: baseC - 44}, {x: xc - 31, y: baseC - 49}], C.strawD, 0.92);
  polyline(g, [{x: xc - 28, y: baseC - 84}, {x: xc - 10, y: baseC - 88}, {x: xc - 14, y: baseC - 44}, {x: xc - 31, y: baseC - 49}], 0.8, C.ink, 0.55, true);
  line(g, xc - 21, baseC - 82, xc - 23, baseC - 47, 0.9, C.strawL, 0.5);
  // A strap across the red coat: the pack is carried, not a plank behind him.
  line(g, xc - 20, baseC - 80, xc + 12, baseC - 64, 1.9, C.woodD, 0.8);
  line(g, xc - 20, baseC - 80, xc + 12, baseC - 64, 0.7, C.straw, 0.55);
  fill(g, [{x: xc - 12, y: baseC - 96}, {x: xc + 12, y: baseC - 98}, {x: xc + 10, y: baseC - 88}, {x: xc - 10, y: baseC - 90}], C.paperL, 0.85);
  drawKasa(g, xc - 4, baseC - 118, -0.06 + turn * 0.08, 0.66, 0.96, false);
  // Staff planted in the road, with a hand.
  line(g, xc + 26, baseC - 94, xc + 34, baseC + 2, 2.8, C.woodD, 0.92);
  line(g, xc + 26, baseC - 92, xc + 33, baseC - 2, 0.9, C.strawL, 0.55);
  disc(g, xc + 26, baseC - 94, 2.8, C.ochre, 0.9);
  // A pointing hand when turning.
  if (turn > 0.4) {
    line(g, xc - 8, baseC - 70, xc - 30, baseC - 102, 2.4, C.beniD, 0.85);
    disc(g, xc - 31, baseC - 103, 2.6, C.cream, 0.95);
  }
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------
export function paintStation(g, groundAt, lt, riderX) {
  paintMilestone(g, groundAt);
  paintStoneLantern(g, groundAt, 468);
  paintFoundation(g, groundAt);
  paintWall(g, lt);
  paintRoof(g, lt);
  paintVeranda(g);
  paintTeaSet(g, lt);
  drawLantern(g, L.lantern.x, L.lantern.y, Math.sin(lt * 1.6) * 2.2 + gustEnvelope(lt) * 4, 0.95);
  paintCat(g, lt);
  paintKeeper(g, lt);
  paintTravellers(g, groundAt, lt, riderX);
}

export default paintStation;
