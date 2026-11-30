// S14 · T-1415 cross-frame conduction.
//
// T-1415 joins S14 (silver-nitrate Nosferatu) to S15 (P1 phosphor oscilloscope)
// at seam 15, t = 117.000 s. The physical cut is untouched: the 10-unit gutter
// and its gold edges are still drawn by the stage after both plates. What this
// module adds is the charge that crosses that cut: as the iron bicycle's leading
// wheel reaches the right frame, the cold silver image starts to leak P1-green
// filaments, sparks and a charged edge along the frame. They line up with the
// phosphor rails S15 draws on its left edge (same RAIL_Y table).
//
// The rig never moves: skeleton, ground 840, slope 0 and V_STD are untouched.
// Only additive light is laid over the plate. The discharge is deliberately kept
// inside the last ~70 units of the plate (x >= 1430) so S14 keeps its own art:
// it should read as the frame itself being charged, not as S15's vector style
// bleeding into the nitrate print.
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {TAU, clamp01, finite, smoothstep, staticRng} from './motion.js';

/**
 * Rail heights shared with src/scenes/S15/intake.js.
 * The two modules must stay in sync by hand: F4-06 forbids cross-scene imports,
 * so this little table is deliberately duplicated (226..838 covers the wall,
 * the rider's body line and the 840 baseline).
 */
export const RAIL_Y = Object.freeze([226, 330, 438, 548, 660, 764, 838]);

const EDGE_X = PANEL_WIDTH;

const SILVER = [156, 201, 196];
const GREEN = [110, 255, 158];
const HOT = [236, 255, 226];

const mix = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp01(a).toFixed(4) + ')';
const smoothstep01 = (x) => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

/**
 * Charge on the S14 side. 0 until the rider is ~200 units from the right frame,
 * ramps up with localX, takes a short surge on the 8.0 s beat, then decays after
 * the crossing so the silver plate goes quiet again (the current has left).
 */
export function chargeAt(localX, localT) {
  const x = finite(localX, 0);
  const t = finite(localT, 0);
  const approach = smoothstep(1300, 1468, x);
  if (approach <= 0) return 0;
  const tail = 1 - smoothstep(8.06, 8.94, t);
  if (tail <= 0) return 0;
  const surge = 0.24 * Math.exp(-(((t - 8.0) / 0.22) ** 2));
  const breath = 0.94 + 0.06 * Math.sin(t * 3.1 + 1.1);
  return clamp01((approach * tail) * breath + surge * approach);
}

/** A tiny deterministic vertical wobble shared by every filament. */
function wob(t, phase, amp) {
  return (Math.sin(t * 6.4 + phase) * 0.62 + Math.sin(t * 11.7 + phase * 1.7) * 0.38) * amp;
}

/** One jagged arc from the wall into the frame; the last point is always x=1500. */
function arcPoints(x0, y0, y1, t, phase, spread, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = x0 + (EDGE_X - x0) * u;
    const bend = i === 0 || i === steps ? 0 : 1;
    const off = bend * (Math.sin(t * 6.3 + phase + i * 2.15) * spread * (0.35 + 0.65 * Math.sin(Math.PI * u)));
    pts.push({x, y: y0 + (y1 - y0) * u + off});
  }
  return pts;
}

/**
 * A high-voltage branch anchored on the frame: the arc leaves x=1500, kinks
 * leftward with 3-4 sharp elbows, and sprouts two forks. Deterministic seed,
 * animated only by a small sine so the shape never strobes.
 */
function branchBolt(y, len, t, seed) {
  const rng = staticRng('s14-conduit-bolt-' + seed);
  const kink = (s) => (rng() - 0.5) * 2 * s + Math.sin(t * 6.1 + seed * 2.3 + rng() * 6.28) * 1.2;
  const p0 = {x: EDGE_X, y: y + Math.sin(t * 4.2 + seed) * 1.2};
  const p1 = {x: EDGE_X - len * 0.2, y: y + kink(3.6)};
  const p2 = {x: EDGE_X - len * 0.48, y: y + kink(5.4)};
  const p3 = {x: EDGE_X - len * 0.74, y: y + kink(3.8)};
  const p4 = {x: EDGE_X - len, y: y + kink(6.2)};
  return {main: [p0, p1, p2, p3, p4], forks: [
    [p1, {x: p1.x - 9 - rng() * 7, y: p1.y - 9 - rng() * 10}],
    [p2, {x: p2.x - 11 - rng() * 8, y: p2.y + 10 + rng() * 9}],
    [p3, {x: p3.x - 6 - rng() * 6, y: p3.y - 7 - rng() * 8}],
  ]};
}

function strokePolys(g, polys, style) {
  if (!polys.length) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = style.color;
  g.lineWidth = style.width;
  g.globalAlpha = style.alpha;
  if (style.blur) {
    g.shadowColor = style.color;
    g.shadowBlur = style.blur;
  }
  g.beginPath();
  for (const pts of polys) {
    if (pts.length < 2) continue;
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  }
  g.stroke();
  g.restore();
}

/** Three-pass phosphor stroke: wide haze, mid body, hot core. */
function beam(g, polys, E, {width = 1.25, alpha = 0.62, hot = true} = {}) {
  if (!polys.length || E < 0.01) return;
  const body = mix(SILVER, GREEN, Math.min(1, E * 1.35));
  const core = mix(GREEN, HOT, 0.15 + 0.55 * E);
  strokePolys(g, polys, {color: rgba(body, 0.2 * E * alpha), width: width * 4.8, alpha: 0.42 * E + 0.08, blur: 15});
  strokePolys(g, polys, {color: rgba(body, 0.7 * E * alpha), width: width * 1.55, alpha: 0.45 * E + 0.14, blur: 6});
  strokePolys(g, polys, {color: rgba(body, 0.88 * E * alpha), width: width * 0.85, alpha: 0.5 * E + 0.2, blur: 0.8});
  if (hot) strokePolys(g, polys, {color: rgba(core, 0.62 * E * alpha), width: width * 0.34, alpha: 0.42 * E + 0.06, blur: 1.4});
}

// ---------------------------------------------------------------------------
// back pass: ambient wash + charged frame edge (behind the rider)
// ---------------------------------------------------------------------------
export function drawConduitBack(g, pose, ctx) {
  const t = finite(ctx?.localT, 0);
  const E = chargeAt(ctx?.localX, t);
  if (E < 0.012) return 'S14';
  const Er = Math.pow(E, 1.35);

  // 1) A narrow cold-green wash hugging the last 100 units of wall and floor.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const wash = g.createLinearGradient(1398, 0, EDGE_X + 6, 0);
  wash.addColorStop(0, rgba(mix(SILVER, GREEN, 0.4), 0));
  wash.addColorStop(0.55, rgba(GREEN, 0.018 * Er));
  wash.addColorStop(0.88, rgba(GREEN, 0.045 * Er));
  wash.addColorStop(1, rgba(mix(GREEN, HOT, 0.35), 0.082 * Er));
  g.fillStyle = wash;
  g.fillRect(1398, 170, EDGE_X - 1398 + 10, 740);
  // A low pool of light where the floor meets the frame.
  const pool = g.createRadialGradient(EDGE_X - 18, GROUND_Y - 3, 3, EDGE_X - 18, GROUND_Y - 3, 92);
  pool.addColorStop(0, rgba(GREEN, 0.1 * Er));
  pool.addColorStop(0.55, rgba(GREEN, 0.032 * Er));
  pool.addColorStop(1, rgba(GREEN, 0));
  g.fillStyle = pool;
  g.fillRect(1390, 720, 120, 160);
  g.restore();

  // 2) St Elmo's fire on the frame: a handful of fine, unequal hairs, each
  //    with a little branch, so the edge looks alive rather than stitched.
  const rng = staticRng('s14-conduit-hairs');
  const hairs = [];
  for (let i = 0; i < 5; i++) {
    const x = EDGE_X - 2 - rng() * 10;
    const y0 = 240 + ((i * 97 + rng() * 71) % 590);
    const len = 7 + rng() * 23;
    const lean = (rng() - 0.5) * 9;
    const pts = [];
    for (let k = 0; k <= 2; k++) {
      const u = k / 2;
      pts.push({
        x: x + lean * u + Math.sin(t * 7.1 + i * 1.9 + u * 2.6) * 1.6 * u,
        y: y0 + len * u,
      });
    }
    hairs.push(pts);
    if (i % 2 === 0) {
      hairs.push([
        {x: x + lean * 0.5, y: y0 + len * 0.45},
        {x: x + lean * 0.5 + 4 + rng() * 4, y: y0 + len * 0.62},
        {x: x + lean * 0.5 + 6 + rng() * 5, y: y0 + len * 0.82},
      ]);
    }
  }
  beam(g, hairs, E, {width: 0.68, alpha: 0.38});

  // 3) Three short seep traces behind the rider: the silver image is already
  //    leaking where the frame will be struck. They stay within 30 units of it.
  const traces = [];
  for (let i = 0; i < 3; i++) {
    const y = 606 + i * 82;
    traces.push(arcPoints(1470 + i * 5, y + Math.sin(t * 3.3 + i) * 2, y + Math.sin(t * 4.1 + i) * 3, t, i * 1.7, 2.4, 4));
    traces.push([
      {x: 1477 + i * 4, y: y + 0.5},
      {x: 1487 + i * 3, y: y - 8 - i * 2},
      {x: 1495 + i * 2, y: y - 15 - i * 2.5},
    ]);
  }
  beam(g, traces, E, {width: 0.8, alpha: 0.4});

  return 'S14';
}

// ---------------------------------------------------------------------------
// front pass: bolts to the frame, charged wheel rim, sparks, the grounding bead
// ---------------------------------------------------------------------------
export function drawConduitFront(g, pose, ctx) {
  const t = finite(ctx?.localT, 0);
  const E = chargeAt(ctx?.localX, t);
  if (E < 0.035) return 'S14';
  const Er = Math.pow(E, 1.25);

  // 1) Four short bolts hitting the frame at irregular heights: three wall
  //    heights plus the 840 ground line. The cuts are staggered and slightly
  //    sagging so they read as arcs, not as a graticule. Each lands on a small
  //    contact flare against the gold frame edge.
  // 0) The live edge: a broken phosphor line on the last 3 units of the plate,
  //    directly opposite S15's rail across the 10-unit gold cut. Alternating
  //    bright segments keep it from reading as a neon tube.
  const edgeSegs = [
    [206, 322, 0.9],
    [346, 470, 0.55],
    [492, 604, 0.8],
    [626, 742, 0.6],
    [768, 836, 0.95],
  ];
  for (let s = 0; s < edgeSegs.length; s++) {
    const [y0, y1, a] = edgeSegs[s];
    const x = EDGE_X - 2.4 + Math.sin(t * 5.1 + s * 1.4) * 0.35;
    const seg = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      seg.push({x: x + Math.sin(t * 7.3 + s + u * 2.1) * 0.25, y: y0 + (y1 - y0) * u});
    }
    beam(g, [seg], E, {width: 0.78, alpha: 0.46 * a});
  }

  // 1) Four branching bolts leaving the frame at the same heights as S15's
  //    phosphor sockets, plus one long crawler. Sharp elbows + forks = high
  //    voltage; no regular wave, so it never reads as a graticule.
  const bolts = [];
  const heights = [RAIL_Y[1], RAIL_Y[3], RAIL_Y[5], RAIL_Y[6]];
  const lens = [46, 58, 50, 64];
  for (let i = 0; i < heights.length; i++) {
    const b = branchBolt(heights[i], lens[i], t, i + 1);
    bolts.push(b.main);
    for (const f of b.forks) bolts.push(f);
    const root = g.createRadialGradient(EDGE_X - lens[i], heights[i], 0.4, EDGE_X - lens[i], heights[i], 8);
    root.addColorStop(0, rgba(GREEN, 0.1 * E));
    root.addColorStop(1, rgba(GREEN, 0));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = root;
    g.fillRect(EDGE_X - lens[i] - 9, heights[i] - 9, 19, 19);
    g.restore();
    const flare = g.createRadialGradient(EDGE_X - 1.4, heights[i], 0.3, EDGE_X - 1.4, heights[i], 7.4);
    flare.addColorStop(0, rgba(HOT, 0.7 * E));
    flare.addColorStop(0.4, rgba(GREEN, 0.24 * E));
    flare.addColorStop(1, rgba(GREEN, 0));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = flare;
    g.fillRect(EDGE_X - 10, heights[i] - 9, 11, 18);
    g.restore();
  }
  const crawler = branchBolt(684, 94, t + 0.8, 9);
  bolts.push(crawler.main, crawler.forks[0]);
  beam(g, bolts, E, {width: 1.02, alpha: 0.66});

  // 2) Floor crackle along the standard 840 line: the current runs on the ground
  //    into S15's baseline. Short, broken, with two bright contact points.
  const floor = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    floor.push({
      x: 1438 + (EDGE_X - 1438) * u,
      y: GROUND_Y - 1.3 + Math.sin(t * 8.6 + u * 9.1) * 1.5 * (0.35 + 0.65 * u),
    });
  }
  beam(g, [floor], E, {width: 1.05, alpha: 0.62});

  // 3) The leading wheel rim is already touching the next frame: a crescent of
  //    P1 light on the tyre, then two short bolts to the cut.
  const fw = pose?.bike?.frontWheel;
  const rim = [];
  if (fw && fw.x + fw.r > 1430) {
    const r = (fw.r ?? 60) + 1.4;
    for (let k = 0; k <= 10; k++) {
      const a = -0.72 + (1.44 * k) / 10;
      rim.push({x: fw.x + Math.cos(a) * r, y: fw.y + Math.sin(a) * r});
    }
  }
  if (rim.length) beam(g, [rim], E, {width: 1.0, alpha: 0.55});
  if (fw) {
    const fromWheel = [];
    for (let i = 0; i < 2; i++) {
      const a = -0.38 + i * 0.76;
      const sx = fw.x + Math.cos(a) * (fw.r + 2);
      const sy = fw.y + Math.sin(a) * (fw.r + 2);
      fromWheel.push(arcPoints(sx, sy, 770 + i * 58, t + 0.4, 9 + i, 2.6, 3));
    }
    beam(g, fromWheel, E, {width: 0.9, alpha: 0.5});
  }

  // 4) The grounding bead: one charge runs down the frame from localT 7.28 to
  //    8.02 and dies exactly on the 840 baseline, where S15's baseline coupler
  //    takes over. This is the only moving highlight on the S14 side.
  if (t > 7.26 && t < 8.08) {
    const u = clamp01((t - 7.26) / 0.76);
    const life = smoothstep(7.26, 7.38, t) * (1 - smoothstep(7.99, 8.08, t));
    const y = 318 + (GROUND_Y - 318) * smoothstep01(u);
    const trail = 26 + 44 * u;
    const x = EDGE_X - 3 + Math.sin(t * 9.2) * 1.0;
    beam(g, [[
      {x: x + Math.sin(t * 7.7) * 0.6, y: y - trail},
      {x: x + Math.sin(t * 8.3 + 1.1) * 0.4, y: y - trail * 0.5},
      {x, y},
    ]], E * life, {width: 1.3, alpha: 0.72});
    g.save();
    g.globalCompositeOperation = 'lighter';
    const bead = g.createRadialGradient(x - 1, y, 0.4, x - 1, y, 11);
    bead.addColorStop(0, rgba(HOT, 0.85 * E * life));
    bead.addColorStop(0.3, rgba(GREEN, 0.42 * E * life));
    bead.addColorStop(1, rgba(GREEN, 0));
    g.fillStyle = bead;
    g.fillRect(x - 13, y - 13, 26, 26);
    g.restore();
  }

  // 5) Beak contact spark, only while the tip is actually near the frame.
  const tip = pose?.pelican?.beakDetail?.tip;
  if (tip && Number.isFinite(tip.x) && Math.abs(tip.x - EDGE_X) < 30) {
    const k = clamp01(1 - Math.abs(tip.x - EDGE_X) / 30) * E;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(EDGE_X - 3, tip.y, 0.5, EDGE_X - 3, tip.y, 20);
    halo.addColorStop(0, rgba(HOT, 0.42 * k));
    halo.addColorStop(0.35, rgba(GREEN, 0.2 * k));
    halo.addColorStop(1, rgba(GREEN, 0));
    g.fillStyle = halo;
    g.fillRect(EDGE_X - 26, tip.y - 24, 28, 48);
    g.restore();
  }

  // 6) Sparks: deterministic, hugging the frame only.
  g.save();
  g.globalCompositeOperation = 'lighter';
  const srng = staticRng('s14-conduit-sparks');
  for (let i = 0; i < 9; i++) {
    const u = 0.35 + srng() * 0.62;
    const y = 320 + srng() * 520;
    const x = 1452 + (EDGE_X - 1452) * u;
    const s = 0.55 + srng() * 0.95;
    const a = Er * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 9.2 + i * 1.9)));
    g.fillStyle = rgba(HOT, a);
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.fill();
  }
  g.restore();

  return 'S14';
}
