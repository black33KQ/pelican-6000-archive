// S11 · the ukiyo-e pelican and the Tokaido touring bicycle.
//
// This is not the neutral rig with a new colour: every contour comes from the
// stage pose, but it is redrawn as a woodblock print — carved ink keylines,
// flat colour blocks, a straw mino and kasa, a furoshiki bundle, a rolled
// janome umbrella, wooden 12-spoke wheels and a lacquered indigo frame.
//
// The kasa gag lives here too: at localT 2.0 the wind lifts it off the pelican's
// head; it hovers ahead of the rider through the high-light bars and lands back
// exactly on the 6.0 s downbeat.
import {C, SEED} from './palette.js';
import {drawKasa} from './props.js';
import {
  TAU, clamp, clamp01, lerp, smoothstep01, fill, fillSmooth, rect, line, segs,
  polyline, curve, carvedLine, carvedClosed, disc, ring, ellipsePts, circlePts,
  arcPts, leafPts, petalPts, atLine, add, sub, mul, unitOf, normalOf, bez2,
  smoothOpen, smoothClosed, blobPts,
} from './geo.js';
import {hashUnit} from '../../kit/prng.js';

// ---------------------------------------------------------------------------
// helpers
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

function limb(g, a, b, w0, w1, color, alpha = 1, ink = true) {
  const q = tapered(a, b, w0, w1);
  fill(g, q, color, alpha);
  if (ink) polyline(g, q, 0.7, C.ink, 0.62 * alpha, true);
}

function plume(g, f, fillColor, edgeColor, alpha = 1, tipColor = null, widthScale = 1) {
  if (!f || !f.base || !f.tip) return;
  const ctrl = f.ctrl ?? atLine([f.base, f.tip], 0.5);
  const w = (f.width ?? 7) * 0.55 * widthScale;
  const d = sub(f.tip, f.base);
  const n = normalOf(d);
  const a = bez2(f.base, add(ctrl, mul(n, w)), f.tip, 8);
  const b = bez2(f.tip, add(ctrl, mul(n, -w)), f.base, 8);
  const shape = a.concat(b.slice(1, -1));
  fill(g, shape, fillColor, alpha);
  polyline(g, shape, 0.65, edgeColor, 0.72 * alpha, true);
  line(g, f.base.x, f.base.y, f.tip.x, f.tip.y, 0.45, edgeColor, 0.32 * alpha);
  if (tipColor) {
    fill(g, ellipsePts(f.tip.x, f.tip.y, (f.width ?? 7) * 0.55, (f.width ?? 7) * 0.3, Math.atan2(d.y, d.x), 10), tipColor, 0.55 * alpha);
  }
}

function inkShape(g, pts, fillColor, w = 1.2, alpha = 1) {
  if (!pts || pts.length < 3) return;
  fill(g, pts, fillColor, alpha);
  carvedClosed(g, pts, w, C.ink, 0.65 * alpha, 1.7);
}

// ---------------------------------------------------------------------------
// Wheels / frame / luggage
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, far) {
  if (!wheel) return;
  const {x, y, r, angle} = wheel;
  const a = far ? 0.88 : 1;
  // Tyre
  ring(g, x, y, r - 2.6, 5.6, C.ink, 0.94 * a);
  ring(g, x, y, r - 5.4, 1.3, C.inkSoft, 0.6 * a);
  // Tread ticks
  const tread = [];
  for (let i = 0; i < 20; i++) {
    const t = angle + (i / 20) * TAU;
    tread.push([x + Math.cos(t) * (r - 4.2), y + Math.sin(t) * (r - 4.2), x + Math.cos(t) * (r - 0.8), y + Math.sin(t) * (r - 0.8)]);
  }
  segs(g, tread, 0.7, C.inkSoft, 0.55 * a);
  // Wooden rim
  ring(g, x, y, r - 9.5, 3.8, C.woodL, 0.98 * a);
  ring(g, x, y, r - 8.1, 1.0, C.ink, 0.55 * a);
  ring(g, x, y, r - 12.0, 1.4, C.strawD, 0.8 * a);
  // Rim blocks / grain
  const grain = [];
  for (let i = 0; i < 12; i++) {
    const t = angle + (i / 12) * TAU + 0.13;
    grain.push([x + Math.cos(t) * (r - 11.3), y + Math.sin(t) * (r - 11.3), x + Math.cos(t) * (r - 8.8), y + Math.sin(t) * (r - 8.8)]);
  }
  segs(g, grain, 0.6, C.straw, 0.6 * a);
  // 12 wooden spokes
  const spokes = [];
  for (let i = 0; i < 12; i++) {
    const t = angle + (i / 12) * TAU;
    spokes.push([x + Math.cos(t) * 6, y + Math.sin(t) * 6, x + Math.cos(t) * (r - 12.5), y + Math.sin(t) * (r - 12.5)]);
  }
  segs(g, spokes, 1.7, C.woodD, 0.92 * a);
  segs(g, spokes.map((s) => [s[0] + 0.8, s[1] + 0.9, s[2] + 0.8, s[3] + 0.9]), 0.55, C.strawL, 0.5 * a);
  // Hub
  disc(g, x, y, 6.2, C.aiD, 0.96 * a);
  disc(g, x, y, 4.6, C.beni, 0.96 * a);
  disc(g, x - 1.2, y - 1.3, 1.1, C.paperL, 0.8 * a);
  ring(g, x, y, 6.2, 0.8, C.ink, 0.75 * a, 16);
}

function fender(g, wheel, front) {
  if (!wheel) return;
  const {x, y, r} = wheel;
  const a0 = front ? Math.PI * 1.02 : Math.PI * 1.06;
  const a1 = front ? Math.PI * 1.93 : Math.PI * 1.9;
  const arc = arcPts(x, y, r + 7.2, a0, a1, 24);
  polyline(g, arc, 7.2, C.ai, 0.9);
  polyline(g, arc, 2.0, C.paperL, 0.55);
  polyline(g, arc.map((p) => ({x: p.x, y: p.y + 3})), 1.0, C.ink, 0.4);
  // Brackets
  line(g, arc[4].x, arc[4].y, x - 6, y - 3, 1.2, C.inkSoft, 0.6);
  line(g, arc[arc.length - 5].x, arc[arc.length - 5].y, x + 4, y - 3, 1.2, C.inkSoft, 0.6);
}

function drawTube(g, t) {
  if (!t || !t.a || !t.b) return;
  const kind = t.kind;
  const color =
    kind === 'chainStay' || kind === 'seatStay' || kind === 'fork' ? C.woodD :
    kind === 'seatPost' ? C.wood : C.aiD;
  const w = Math.max(2.4, t.w ?? 5);
  const q = tapered(t.a, t.b, w + 1.7, w * 0.9 + 1.7);
  fill(g, q, color, 0.97);
  polyline(g, q, 0.8, C.ink, 0.72, true);
  const d = unitOf(sub(t.b, t.a));
  const n = normalOf(d);
  const off = w * 0.26;
  line(g, t.a.x + n.x * off, t.a.y + n.y * off, t.b.x + n.x * off, t.b.y + n.y * off, 0.6, C.cream, 0.55);
  // Brass ferrules at the joints.
  disc(g, t.a.x, t.a.y, 2.4, C.ochre, 0.85);
  disc(g, t.b.x, t.b.y, 2.2, C.ochre, 0.8);
}

function drawFrame(g, bike) {
  // Fenders first, so the frame sits in front of them.
  fender(g, bike.rearWheel, false);
  fender(g, bike.frontWheel, true);
  // Tubes
  for (const t of bike.tubes ?? []) drawTube(g, t);
  // Head tube / stem / handlebar
  if (bike.barPath) {
    curve(g, bike.barPath, 3.8, C.aiD, 0.98);
    curve(g, bike.barPath, 1.2, C.paperL, 0.5);
    line(g, bike.handlebarGrip.x, bike.handlebarGrip.y, bike.gripEnd.x, bike.gripEnd.y, 7.0, C.wood, 0.96);
    line(g, bike.handlebarGrip.x + 1, bike.handlebarGrip.y - 1, bike.gripEnd.x, bike.gripEnd.y - 1, 2.0, C.strawL, 0.6);
  }
  if (bike.forkPath) curve(g, bike.forkPath, 3.2, C.woodD, 0.95);
  // Chainring + crank + chain
  const cr = bike.chainring;
  if (cr) {
    disc(g, cr.x, cr.y, cr.r, C.inkSoft, 0.95);
    ring(g, cr.x, cr.y, cr.r, 1.2, C.ink, 0.75, 28);
    for (let i = 0; i < 22; i++) {
      const t = (i / 22) * TAU + (cr.angle ?? 0);
      line(g, cr.x + Math.cos(t) * cr.r, cr.y + Math.sin(t) * cr.r, cr.x + Math.cos(t) * (cr.r + 2.2), cr.y + Math.sin(t) * (cr.r + 2.2), 1.0, C.straw, 0.7);
    }
    ring(g, cr.x, cr.y, cr.r - 5, 1.0, C.ochre, 0.7, 24);
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * TAU + (cr.angle ?? 0);
      line(g, cr.x, cr.y, cr.x + Math.cos(t) * (cr.r - 4), cr.y + Math.sin(t) * (cr.r - 4), 1.5, C.ochre, 0.8);
    }
    disc(g, cr.x, cr.y, 3.2, C.ochre, 0.95);
  }
  if (bike.chain && bike.chain.points) {
    polyline(g, bike.chain.points, 2.2, C.ink, 0.75);
    polyline(g, bike.chain.points, 0.8, C.straw, 0.45);
    const dots = [];
    for (let i = 0; i < bike.chain.points.length; i += 3) dots.push(bike.chain.points[i]);
    for (const p of dots) disc(g, p.x, p.y, 0.7, C.ochre, 0.6);
  }
  if (bike.cog) {
    ring(g, bike.cog.x, bike.cog.y, bike.cog.r, 1.6, C.ink, 0.7, 16);
    ring(g, bike.cog.x, bike.cog.y, bike.cog.r - 2.6, 0.8, C.straw, 0.55, 16);
  }
  // Rear rack
  const rackA = bike.seatCluster;
  const rackB = {x: bike.rearHub.x - 18, y: bike.rearHub.y - 54};
  if (rackA && rackB) {
    line(g, rackA.x, rackA.y, rackB.x, rackB.y, 2.2, C.woodD, 0.9);
    line(g, rackA.x - 4, rackA.y + 2, rackB.x - 4, rackB.y + 2, 1.0, C.straw, 0.5);
    line(g, bike.rearHub.x, bike.rearHub.y, rackB.x, rackB.y, 2.2, C.woodD, 0.9);
  }
  // Bell on the bar
  if (bike.barApex) {
    disc(g, bike.barApex.x + 6, bike.barApex.y - 2, 4.2, C.ochre, 0.95);
    disc(g, bike.barApex.x + 5.2, bike.barApex.y - 3, 1.4, C.paperL, 0.75);
    ring(g, bike.barApex.x + 6, bike.barApex.y - 2, 4.2, 0.7, C.ink, 0.55, 12);
  }
  // Joint bosses
  for (const p of [bike.rearHub, bike.bottomBracket, bike.seatCluster, bike.headTube, bike.headTubeTop, bike.stemClamp, bike.frontHub]) {
    if (!p) continue;
    disc(g, p.x, p.y, 3.4, C.ochre, 0.92);
    disc(g, p.x, p.y, 1.4, C.aiD, 0.7);
  }
}

function drawLuggage(g, bike) {
  if (!bike.rearHub) return;
  const cx = bike.rearHub.x - 28;
  const cy = bike.rearHub.y - 86;
  // Furoshiki bundle, a square of indigo cloth tied at the top.
  const bundle = [
    {x: cx - 22, y: cy - 18},
    {x: cx + 18, y: cy - 20},
    {x: cx + 23, y: cy + 14},
    {x: cx - 18, y: cy + 17},
  ];
  fill(g, bundle, C.ai, 0.96);
  polyline(g, bundle, 0.9, C.ink, 0.7, true);
  // White wave crest on the cloth.
  curve(g, [
    {x: cx - 12, y: cy + 3},
    {x: cx - 4, y: cy - 5},
    {x: cx + 4, y: cy + 3},
    {x: cx + 12, y: cy - 4},
  ], 1.3, C.paperL, 0.8);
  curve(g, [
    {x: cx - 14, y: cy + 8},
    {x: cx - 5, y: cy + 1},
    {x: cx + 5, y: cy + 9},
    {x: cx + 13, y: cy + 2},
  ], 0.8, C.paperL, 0.55);
  // Knot and cords.
  fill(g, ellipsePts(cx, cy - 22, 8, 4.6, -0.2, 12), C.aiD, 0.95);
  line(g, cx - 6, cy - 24, cx - 14, cy - 30, 1.2, C.paperL, 0.65);
  line(g, cx + 6, cy - 24, cx + 13, cy - 30, 1.2, C.paperL, 0.65);
  // A small gourd hanging from the knot.
  disc(g, cx + 15, cy - 30, 4.2, C.ochre, 0.9);
  disc(g, cx + 15, cy - 37, 3.0, C.ochre, 0.9);
  ring(g, cx + 15, cy - 30, 4.2, 0.5, C.ink, 0.55, 12);
  line(g, cx + 15, cy - 34, cx + 15, cy - 40, 0.8, C.beni, 0.7);

  // Rolled janome umbrella tied along the top tube.
  if (bike.seatCluster && bike.headTubeTop) {
    const a = {x: bike.seatCluster.x + 6, y: bike.seatCluster.y - 8};
    const b = {x: bike.headTubeTop.x - 2, y: bike.headTubeTop.y - 7};
    const d = unitOf(sub(b, a));
    const n = normalOf(d);
    const w = 4.6;
    const q = [
      add(a, mul(n, w)),
      add(b, mul(n, w)),
      sub(b, mul(n, w)),
      sub(a, mul(n, w)),
    ];
    fill(g, q, C.paperL, 0.9);
    polyline(g, q, 0.8, C.ink, 0.55, true);
    for (const u of [0.22, 0.5, 0.78]) {
      const p = atLine([a, b], u);
      line(g, p.x - n.x * w, p.y - n.y * w, p.x + n.x * w, p.y + n.y * w, 2.4, C.beni, 0.8);
    }
    line(g, a.x, a.y, b.x, b.y, 0.7, C.strawD, 0.5);
  }
}

function drawSaddle(g, bike) {
  if (!bike.saddleRear || !bike.saddleNose) return;
  const r = bike.saddleRear;
  const n = bike.saddleNose;
  // Blanket under the saddle.
  fill(g, [
    {x: r.x - 3, y: r.y + 5},
    {x: r.x + 3, y: r.y - 2},
    {x: n.x - 4, y: n.y - 2},
    {x: n.x + 5, y: n.y + 5},
    {x: n.x - 2, y: n.y + 12},
    {x: r.x + 2, y: r.y + 12},
  ], C.paperL, 0.9);
  // Saddle.
  const saddle = [
    {x: r.x - 2, y: r.y},
    {x: r.x + 3, y: r.y - 5},
    {x: n.x - 5, y: n.y - 4},
    {x: n.x + 1, y: n.y + 1},
    {x: n.x - 2, y: n.y + 7},
    {x: r.x + 2, y: r.y + 8},
  ];
  fill(g, saddle, C.beni, 0.98);
  polyline(g, saddle, 0.9, C.ink, 0.7, true);
  line(g, r.x, r.y + 1, n.x, n.y + 1, 0.7, C.strawL, 0.55);
  for (let i = 0; i < 5; i++) {
    const p = atLine([{x: r.x + 1, y: r.y + 8}, {x: n.x - 2, y: n.y + 7}], (i + 0.5) / 5);
    line(g, p.x, p.y, p.x - 0.5, p.y + 4, 0.5, C.ochre, 0.7);
  }
}

// ---------------------------------------------------------------------------
// Pelican
// ---------------------------------------------------------------------------
function drawTail(g, pel, far = false) {
  const tail = pel.tail;
  if (!tail) return;
  const a = far ? 0.65 : 1;
  const root = tail.root;
  // A compact pelican tail, not a peacock fan: each plume is pulled back
  // towards the root and narrowed. The warm cream / Prussian tip keeps it
  // inside the print palette while leaving the rear wheel readable.
  const K = 0.4;
  for (let i = tail.feathers.length - 1; i >= 0; i--) {
    const f = tail.feathers[i];
    const base = {x: lerp(root.x, f.base.x, 0.8), y: lerp(root.y, f.base.y, 0.8)};
    const tip = {x: lerp(root.x, f.tip.x, K), y: lerp(root.y, f.tip.y, K) + 19};
    const ctrl = {x: lerp(root.x, f.ctrl.x, 0.62), y: lerp(root.y, f.ctrl.y, 0.62) + 10};
    plume(g, {base, ctrl, tip, width: (f.width ?? 11) * 0.58}, C.paperL, C.inkSoft, 0.95 * a, C.bero, 0.8);
  }
  // A dark rump patch integrates the fan with the body.
  fill(g, ellipsePts(root.x + 5, root.y + 5, 12, 6.5, 0.1, 14), C.paperD, 0.28 * a);
}

function drawBody(g, pel) {
  const body = pel.body;
  if (!body || !body.smooth) return;
  // A faint offset colour block under the body: the print is hand-registered.
  fillSmooth(g, body.outline.map((p) => ({x: p.x + 1.2, y: p.y + 1.0})), C.paperD, 0.18);
  fillSmooth(g, body.outline, C.cream, 1);
  // Flat belly shadow, clipped to the body.
  g.save();
  g.beginPath();
  g.moveTo(body.smooth[0].x, body.smooth[0].y);
  for (let i = 1; i < body.smooth.length; i++) g.lineTo(body.smooth[i].x, body.smooth[i].y);
  g.closePath();
  g.clip();
  fill(g, ellipsePts(pel.hip.x + 3, pel.hip.y + 10, 46, 20, 0.05, 20), C.beroPale, 0.2);
  fill(g, ellipsePts(pel.hip.x + 8, pel.hip.y + 14, 32, 12, 0.05, 18), C.paperD, 0.22);
  fill(g, ellipsePts(pel.shoulder.x - 16, pel.shoulder.y + 20, 24, 28, -0.2, 18), C.paperD, 0.16);
  g.restore();
  // Scalloped feather rows.
  for (let row = 0; row < body.featherRows.length; row++) {
    for (const f of body.featherRows[row].items) {
      const c = f.ctrl ?? atLine([f.base, f.tip], 0.5);
      curve(g, [f.base, c, f.tip], 0.8, C.inkSoft, 0.5 - row * 0.06);
      curve(g, [f.base, c, f.tip].map((p) => ({x: p.x, y: p.y - 1.2})), 0.5, C.paperL, 0.35);
    }
  }
  // Scapulars: indigo-tipped feathers along the back.
  for (const s of body.scapulars ?? []) {
    // A Prussian-blue mantle over the shoulder: the one cool colour block that
    // separates the white bird from the white clouds.
    plume(g, s, C.beroL, C.inkSoft, 0.88, C.beroD, 0.9);
  }
  // Mino cape: a short straw rain cape over the shoulders and upper back.
  drawMino(g, pel);
  // Back line, the most important silhouette stroke.
  carvedLine(g, body.backLine, 1.6, C.ink, 0.72, 2.1, false);
  // Final body keyline.
  carvedClosed(g, body.smooth, 1.5, C.ink, 0.9, 3.1);
  // A tiny vermilion publisher stamp on the rump, like a print mark.
  fill(g, [{x: pel.hip.x - 20, y: pel.hip.y - 4}, {x: pel.hip.x - 12, y: pel.hip.y - 5}, {x: pel.hip.x - 11, y: pel.hip.y + 3}, {x: pel.hip.x - 19, y: pel.hip.y + 4}], C.beni, 0.55);
  line(g, pel.hip.x - 18, pel.hip.y - 2, pel.hip.x - 13, pel.hip.y - 2, 0.6, C.paperL, 0.7);
}

function drawMino(g, pel) {
  const body = pel.body;
  if (!body || !body.backLine || body.backLine.length < 5) return;
  const back = body.backLine;
  // Only the shoulder half: a short rain cape (mino) thrown over the back.
  const from = Math.floor(back.length * 0.34);
  const to = Math.floor(back.length * 0.98);
  const spine = back.slice(from, to);
  const upper = spine.map((p) => ({x: p.x - 1, y: p.y - 2}));
  const lower = spine.map((p) => ({x: p.x + 6, y: p.y + 22}));
  const cape = upper.concat(lower.slice().reverse());
  fill(g, cape, C.strawD, 0.92);
  // A lighter shoulder plane.
  fill(g, upper.concat(upper.map((p) => ({x: p.x + 2, y: p.y + 9})).reverse()), C.straw, 0.55);
  polyline(g, cape, 0.9, C.ink, 0.62, true);
  // A long straw fringe below the cape edge: this is what makes it read as a
  // rain cape rather than a saddle blanket.
  for (let i = 0; i < 18; i++) {
    const t = (i + 0.5) / 18;
    const p = atLine(spine, 0.04 + t * 0.9);
    const len = 9 + hashUnit(SEED.rider, i, 31) * 9;
    line(g, p.x + 4, p.y + 22, p.x + 3 + (i % 3) - 1, p.y + 22 + len, 0.85, i % 2 ? C.strawL : C.straw, 0.65);
    if (i % 3 === 0) line(g, p.x + 5, p.y + 22, p.x + 7, p.y + 25 + len * 0.6, 0.5, C.strawD, 0.5);
  }
  // Red tie at the neck.
  const n = spine[spine.length - 1];
  line(g, n.x - 4, n.y + 3, n.x + 4, n.y + 6, 2.0, C.beni, 0.82);
  disc(g, n.x, n.y + 5, 1.9, C.beniD, 0.9);
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || nd.path.length < 3) return;
  const path = nd.path;
  const widths = nd.widths;
  const left = [];
  const right = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const n = normalOf(unitOf(sub(b, a)));
    left.push(add(path[i], mul(n, widths[i])));
    right.push(sub(path[i], mul(n, widths[i])));
  }
  const shape = left.concat(right.slice().reverse());
  fill(g, shape, C.cream, 1);
  // Flat side shadow.
  fill(g, right.concat(right.map((p) => ({x: p.x + 2, y: p.y + 1})).reverse()), C.paperD, 0.25);
  polyline(g, left, 1.0, C.ink, 0.78);
  polyline(g, right, 0.8, C.ink, 0.6);
  polyline(g, left.map((p, i) => ({x: lerp(p.x, path[i].x, 0.3), y: lerp(p.y, path[i].y, 0.3)})), 2.3, C.beroL, 0.45);
  // Neck covert feathers.
  for (const cv of nd.coverts ?? []) {
    const c = cv.ctrl ?? atLine([cv.base, cv.tip], 0.5);
    curve(g, [cv.base, c, cv.tip], 0.7, C.inkSoft, 0.55);
  }
  // A red neck cord, visible when the cape shifts.
  const base = path[2];
  if (base) {
    const w = widths[2];
    curve(g, [{x: base.x - w, y: base.y + 4}, {x: base.x, y: base.y + 9}, {x: base.x + w, y: base.y + 4}], 1.5, C.beni, 0.7);
  }
}

function drawCrest(g, pel, hide) {
  const crest = pel.crest;
  if (!crest || !crest.plumes || hide) return;
  for (let i = 0; i < crest.plumes.length; i++) {
    const f = crest.plumes[i];
    const fillC = i === 1 ? C.beniL : C.straw;
    plume(g, f, fillC, C.ink, 0.9, C.beniD, 0.95);
  }
  disc(g, crest.root.x, crest.root.y, 2.8, C.beni, 0.9);
  disc(g, crest.root.x - 0.8, crest.root.y - 0.8, 1.0, C.paperL, 0.7);
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd || !hd.smooth) return;
  fill(g, hd.smooth, C.cream, 1);
  // Warm cheek block.
  fill(g, ellipsePts(pel.head.x - 4, pel.head.y + 5, 7, 4.2, 0.2, 12), C.beniL, 0.22);
  carvedClosed(g, hd.smooth, 1.2, C.ink, 0.85, 2.2);
  // Eye: almond, heavy upper lid, red corner.
  const eye = hd.eye ?? {x: pel.head.x + 8, y: pel.head.y - 6, r: 4.6};
  const er = eye.r ?? 4.6;
  fill(g, ellipsePts(eye.x, eye.y, er * 1.15, er * 0.68, -0.1, 12), C.paperL, 1);
  fill(g, ellipsePts(eye.x + er * 0.08, eye.y + er * 0.02, er * 0.72, er * 0.54, -0.08, 12), C.ink, 0.96);
  disc(g, eye.x + er * 0.3, eye.y - er * 0.2, er * 0.18, C.white, 0.9);
  curve(g, [
    {x: eye.x - er * 1.25, y: eye.y - er * 0.1},
    {x: eye.x, y: eye.y - er * 0.9},
    {x: eye.x + er * 1.22, y: eye.y - er * 0.18},
  ], 1.6, C.ink, 0.95);
  line(g, eye.x + er * 1.12, eye.y - er * 0.2, eye.x + er * 1.9, eye.y - er * 0.7, 0.8, C.ink, 0.8);
  line(g, eye.x + er * 1.45, eye.y + er * 0.1, eye.x + er * 1.9, eye.y + er * 0.5, 0.9, C.beni, 0.7);
  // Headband, always present under the kasa.
  const r = pel.head.r ?? 23;
  curve(g, [
    {x: pel.head.x - r * 0.9, y: pel.head.y - r * 0.55},
    {x: pel.head.x, y: pel.head.y - r * 0.82},
    {x: pel.head.x + r * 0.82, y: pel.head.y - r * 0.45},
  ], 1.5, C.beni, 0.8);
  disc(g, pel.head.x - r * 0.85, pel.head.y - r * 0.5, 2.0, C.beniD, 0.85);
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  // Gular pouch first.
  if (bd.pouch && bd.pouch.outline) {
    fill(g, bd.pouch.outline, C.rose, 0.98);
    polyline(g, bd.pouch.outline, 0.9, C.beniD, 0.75, true);
    if (bd.pouch.inner) polyline(g, bd.pouch.inner, 0.6, C.beniD, 0.45);
    // Flat darker underside.
    fill(g, ellipsePts(bd.pouch.x - 4, bd.pouch.y - 2, 13, 5.2, -0.18, 12), C.beniD, 0.25);
    // Two throat folds.
    curve(g, [{x: bd.pouch.throat.x + 1, y: bd.pouch.throat.y + 4}, {x: bd.pouch.x - 12, y: bd.pouch.y - 4}, {x: bd.pouch.x - 22, y: bd.pouch.y - 10}], 0.8, C.beniD, 0.55);
    for (let i = 0; i < 4; i++) {
      disc(g, bd.pouch.throat.x + i * 7 - 3, bd.pouch.throat.y + 10 + i * 2, 0.8, C.paperL, 0.35);
    }
  }
  // Upper mandible.
  if (bd.topOutline) {
    fill(g, bd.topOutline, C.ochre, 0.98);
    polyline(g, bd.topOutline, 1.1, C.ink, 0.9, true);
    if (bd.ridge) polyline(g, bd.ridge, 1.3, C.beni, 0.85);
    // Gape dots and hook.
    if (bd.gape) {
      for (let i = 2; i < bd.gape.length - 2; i += 2) disc(g, bd.gape[i].x, bd.gape[i].y, 0.8, C.paperL, 0.8);
    }
    if (bd.tip && bd.hookTip) {
      line(g, bd.tip.x, bd.tip.y, bd.hookTip.x, bd.hookTip.y, 1.3, C.ink, 0.85);
      disc(g, bd.hookTip.x, bd.hookTip.y, 1.5, C.beniD, 0.9);
    }
    // Nostril and base ring.
    disc(g, pel.beak.x + 6, pel.beak.y - 4, 1.1, C.ink, 0.7);
    if (bd.ridge && bd.gape) {
      line(g, bd.ridge[0].x, bd.ridge[0].y, bd.gape[0].x, bd.gape[0].y, 1.8, C.ochre, 0.8);
    }
  }
}

function drawWing(g, wing, far) {
  if (!wing || !wing.outline) return;
  const a = far ? 0.82 : 1;
  fillSmooth(g, wing.outline, far ? C.paperD : C.paperL, 0.98 * a);
  // Flat inner shade.
  fillSmooth(g, wing.outline.map((p) => ({x: lerp(p.x, wing.wrist.x, 0.2), y: p.y + 2})), C.paperD, 0.16 * a);
  if (wing.trailing) {
    // A dark indigo band then a cream cut, separating the wing from the body.
    polyline(g, wing.trailing, 5.0, C.beroL, 0.4 * a);
    polyline(g, wing.trailing.map((p) => ({x: p.x, y: p.y + 3})), 2.0, C.paperL, 0.8 * a);
    polyline(g, wing.trailing, 1.0, C.ink, 0.6 * a);
  }
  if (wing.leading) {
    polyline(g, wing.leading, 2.4, C.ink, 0.82 * a);
    polyline(g, wing.leading.map((p) => ({x: p.x, y: p.y - 1.8})), 0.9, C.cream, 0.6 * a);
  }
  polyline(g, wing.outline, 0.9, C.ink, 0.8 * a, true);
  // Covert rows.
  for (const cv of wing.coverts ?? []) {
    const c = cv.ctrl ?? atLine([cv.base, cv.tip], 0.5);
    curve(g, [cv.base, c, cv.tip], 0.85, far ? C.inkSoft : C.bero, 0.62 * a);
    curve(g, [cv.base, c, cv.tip].map((p) => ({x: p.x, y: p.y - 1.1})), 0.45, C.paperL, 0.35 * a);
  }
  // Two tertial folds across the folded wing, so the white mass reads as
  // layered feathers rather than a bag laid over the saddle.
  if (wing.wrist && wing.trailing && wing.trailing.length > 2) {
    for (let k = 0; k < 2; k++) {
      const a0 = wing.trailing[Math.min(wing.trailing.length - 1, 3 + k * 3)];
      const b0 = wing.wrist;
      if (!a0 || !b0) continue;
      curve(g, [
        {x: lerp(b0.x, a0.x, 0.35), y: lerp(b0.y, a0.y, 0.35) + k * 2},
        {x: lerp(b0.x, a0.x, 0.68), y: lerp(b0.y, a0.y, 0.68) + 3},
        {x: lerp(b0.x, a0.x, 0.96), y: lerp(b0.y, a0.y, 0.96) - 1},
      ], 0.6, C.beroL, 0.4 * a);
    }
  }
  // Primaries over the grip.
  for (const f of wing.primaries ?? []) {
    plume(g, f, far ? C.paperD : C.paperL, C.inkSoft, 0.95 * a, C.bero, 0.9);
  }
  for (const f of wing.gripFeathers ?? []) {
    plume(g, f, C.paperL, C.inkSoft, 0.95 * a, C.beni, 0.8);
  }
  // Wrist cuff.
  if (wing.wrist) {
    disc(g, wing.wrist.x, wing.wrist.y, 6.2, C.beni, 0.55 * a);
    ring(g, wing.wrist.x, wing.wrist.y, 6.2, 0.8, C.ochre, 0.8 * a, 14);
    disc(g, wing.wrist.x, wing.wrist.y, 1.6, C.ochre, 0.9);
  }
}

// A dusty pelican pink, not a bicycle orange: the near leg crosses the indigo
// down tube, and an orange limb immediately reads as a second frame tube.
const LEG = '#C08E76';
const LEG_D = '#9A6854';
const FOOT = '#D6AC93';

function drawLeg(g, leg, far) {
  if (!leg) return;
  const a = far ? 0.8 : 1;
  const color = far ? LEG_D : LEG;
  // A stylised knee pushed forward of the pose joint: the foot stays exactly on
  // the pedal, but the leg bends like a bird's leg instead of lying on the seat
  // tube. The far leg gets a smaller shift for parallax.
  const knee = {x: leg.knee.x + (far ? 6 : 14), y: leg.knee.y - 2};
  // Thigh + shin, with a feathered cuff at the hip. Kept thinner than a frame
  // tube and shaped like a bird's drumstick.
  limb(g, leg.hip, knee, 8.4, 5.2, color, a);
  limb(g, knee, leg.ankle, 5.2, 3.6, color, a);
  // A feathered trouser cuff where the leg leaves the body. A bird leg needs a
  // soft feather break, otherwise the pink limb reads as a brake cable.
  for (let i = 0; i < 5; i++) {
    const u = (i + 0.5) / 5;
    const bx = lerp(leg.hip.x, knee.x, 0.06 + u * 0.1) - 1.5;
    const by = lerp(leg.hip.y, knee.y, 0.06 + u * 0.1) + 2;
    const len = 9 + (i % 2) * 6 + u * 3;
    const tip = {x: bx - 4 + i * 2, y: by + len};
    fill(g, [
      {x: bx - 3.2, y: by},
      {x: bx + 2.8, y: by},
      {x: tip.x + 1.8, y: tip.y},
      {x: tip.x - 1.4, y: tip.y},
    ], C.paperL, 0.92 * a);
    polyline(g, [
      {x: bx - 3.2, y: by},
      {x: bx + 2.8, y: by},
      {x: tip.x + 1.8, y: tip.y},
      {x: tip.x - 1.4, y: tip.y},
    ], 0.55, C.inkSoft, 0.55 * a, true);
  }
  // Knee/ankle joints.
  disc(g, knee.x, knee.y, 4.4, color, a);
  ring(g, knee.x, knee.y, 4.4, 0.8, C.ink, 0.65 * a, 10);
  disc(g, knee.x - 1, knee.y - 1, 1.4, C.strawL, 0.5 * a);
  // Three scaly rings down the shin: this is the cue that reads "bird", not
  // "steel tube", even at 1:1.
  for (let i = 0; i < 3; i++) {
    const t = 0.24 + i * 0.2;
    const px = lerp(knee.x, leg.ankle.x, t);
    const py = lerp(knee.y, leg.ankle.y, t);
    const w = lerp(4.0, 3.2, t);
    line(g, px - w, py + 0.6, px + w, py - 0.4, 0.55, C.beniD, 0.42 * a);
  }
  // A straw gaiter on the shin and two feather tufts at the knee, so the limb
  // reads as a bird leg next to the wooden frame tubes.
  const gait = {x: lerp(knee.x, leg.ankle.x, 0.52), y: lerp(knee.y, leg.ankle.y, 0.52)};
  line(g, gait.x - 4.2, gait.y - 1.4, gait.x + 4.2, gait.y + 1.2, 3.2, C.strawD, 0.7 * a);
  line(g, gait.x - 4.0, gait.y - 2.0, gait.x + 4.0, gait.y + 0.6, 1.0, C.strawL, 0.5 * a);
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.5) / 3;
    const p = {x: lerp(leg.hip.x, knee.x, 0.78 + t * 0.12), y: lerp(leg.hip.y, knee.y, 0.78 + t * 0.12)};
    line(g, p.x - 2, p.y, p.x - 7, p.y + 7, 0.8, C.paperL, 0.5 * a);
  }
  disc(g, leg.ankle.x, leg.ankle.y, 3.0, color, a);
  // Ankle cord.
  line(g, leg.ankle.x - 4.5, leg.ankle.y, leg.ankle.x + 4.5, leg.ankle.y + 1, 1.5, C.beni, 0.85 * a);
  // Webbed foot.
  const foot = leg.foot;
  if (foot && foot.outline) {
    fill(g, foot.outline, FOOT, 0.98 * a);
    polyline(g, foot.outline, 1.25, C.ink, 0.85 * a, true);
    for (const pair of [[foot.ankleBase, foot.toeA], [foot.ankleBase, foot.toeB], [foot.ankleBase, foot.toeC]]) {
      if (pair[0] && pair[1]) line(g, pair[0].x, pair[0].y, pair[1].x, pair[1].y, 1.15, C.beniD, 0.72 * a);
    }
    if (foot.heel && foot.toeA) line(g, foot.heel.x, foot.heel.y + 1, foot.toeA.x, foot.toeA.y + 1, 0.7, C.inkSoft, 0.55 * a);
    line(g, foot.heel.x + 4, foot.heel.y - 1.2, foot.toeA.x - 3, foot.toeA.y - 0.8, 0.8, C.paperL, 0.45 * a);
    for (const c of [foot.clawA, foot.clawB, foot.clawC]) {
      if (c) disc(g, c.x, c.y, 1.6, C.ink, 0.75 * a);
    }
    // A small scale/sandal strap across the instep.
    if (foot.ankleBase && foot.ball) {
      line(g, foot.ankleBase.x, foot.ankleBase.y, foot.ball.x, foot.ball.y, 0.8, C.beni, 0.6 * a);
    }
  }
}

function drawCrank(g, bike, far) {
  const arm = far ? bike.crankArmFar : bike.crankArmNear;
  const platform = far ? bike.pedalPlatformFar : bike.pedalPlatformNear;
  if (!arm) return;
  const a = far ? 0.78 : 1;
  limb(g, arm.a, arm.b, 4.4, 3.2, C.woodD, a);
  if (platform && platform.topA && platform.topB) {
    const h = platform.thickness ?? 5;
    const q = [
      {x: platform.topA.x, y: platform.topA.y},
      {x: platform.topB.x, y: platform.topB.y},
      {x: platform.topB.x, y: platform.topB.y + h},
      {x: platform.topA.x, y: platform.topA.y + h},
    ];
    fill(g, q, C.wood, 0.96 * a);
    polyline(g, q, 0.7, C.ink, 0.65 * a, true);
  }
}

// ---------------------------------------------------------------------------
// Kasa flight
// ---------------------------------------------------------------------------
export function hatState(lt, head) {
  const t = Number.isFinite(lt) ? lt : 1.5;
  const base = {x: head.x - 1, y: head.y - 30};
  const t0 = 2.0;
  const t1 = 3.55;
  const t2 = 5.35;
  const t3 = 6.0;
  if (t <= t0 || t >= t3) {
    return {flying: false, x: base.x, y: base.y, rot: 0, scale: 1, u: 0};
  }
  // The kasa drifts a little ahead of the rider but is held left of the
  // tanzaku: at the widest flight the brim would otherwise brush the cartouche.
  const CAP_X = 1190;
  if (t < t1) {
    const e = smoothstep01((t - t0) / (t1 - t0));
    return {
      flying: true,
      x: Math.min(base.x + 135 * e + 8 * Math.sin(Math.PI * e), CAP_X),
      y: base.y - 176 * e - 18 * Math.sin(Math.PI * e),
      rot: 0.45 * e,
      scale: 1.02 + 0.3 * smoothstep01(clamp01(e * 3)),
      u: e,
    };
  }
  if (t < t2) {
    const h = t - t1;
    return {
      flying: true,
      x: Math.min(base.x + 135 + 9 * Math.sin(h * 2.2), CAP_X),
      y: base.y - 176 + 10 * Math.cos(h * 2.0),
      rot: 0.45 + 0.12 * Math.sin(h * 2.1),
      scale: 1.32 + 0.02 * Math.cos(h * 1.7),
      u: 0.5,
    };
  }
  const r = smoothstep01((t - t2) / (t3 - t2));
  return {
    flying: true,
    x: Math.min(base.x + 143 * (1 - r), CAP_X),
    y: base.y - 176 * (1 - r),
    rot: 0.45 * (1 - r),
    scale: 1.32 - 0.3 * smoothstep01(clamp01(r * 3)),
    u: 1 - r,
  };
}

function drawPetals(g, lt, hat, head) {
  // Maple / cherry scraps caught in the same gust. They swirl around the kasa.
  for (let i = 0; i < 7; i++) {
    const ph = hashUnit(SEED.petals, i, 1) * TAU;
    const u = (lt * 0.55 + hashUnit(SEED.petals, i, 2)) % 1;
    const r = 18 + hashUnit(SEED.petals, i, 3) * 54;
    const cx = lerp(head.x, hat.x, 0.55) + Math.cos(ph + u * TAU) * r;
    const cy = lerp(head.y - 10, hat.y, 0.55) + Math.sin(ph + u * TAU) * r * 0.6;
    const sz = 4 + hashUnit(SEED.petals, i, 4) * 5;
    const ang = ph + u * TAU * 1.4;
    const shape = i % 3 === 0 ? leafPts({x: cx, y: cy}, {x: cx + Math.cos(ang) * sz, y: cy + Math.sin(ang) * sz}, sz * 0.28, 0.25) : petalPts(cx, cy, sz, ang, i);
    fill(g, shape, i % 3 === 0 ? C.malL : i % 3 === 1 ? C.beniL : C.paperL, 0.8);
    polyline(g, shape, 0.45, C.beniD, 0.4, true);
  }
}

function drawHatAndWind(g, lt, pel, pose) {
  const head = pel.head;
  const hs = hatState(lt, head);
  const gust = smoothstep01(clamp01((lt - 1.7) / 0.6)) * (1 - smoothstep01(clamp01((lt - 5.9) / 0.6)));
  if (hs.flying) {
    // Wind curls from the bare crown up to the hat.
    for (let i = 0; i < 3; i++) {
      const u = i / 2;
      const pts = [
        {x: head.x + 10 + u * 4, y: head.y - 16 - u * 6},
        {x: lerp(head.x, hs.x, 0.45) + 12, y: lerp(head.y, hs.y, 0.45) - 14 + u * 6},
        {x: hs.x + 8, y: hs.y + 18 - u * 5},
      ];
      curve(g, pts, 0.8 + u * 0.2, C.paperL, 0.24);
      curve(g, pts.map((p) => ({x: p.x + 1.2, y: p.y + 1.2})), 0.45, C.inkSoft, 0.18);
    }
    drawPetals(g, lt, hs, head);
    // A thin red cord trailing from the kasa.
    curve(g, [
      {x: hs.x - 36, y: hs.y + 10},
      {x: hs.x - 50, y: hs.y + 24},
      {x: hs.x - 46 + Math.sin(lt * 2.2) * 8, y: hs.y + 40},
    ], 1.2, C.beni, 0.65);
    drawKasa(g, hs.x, hs.y, hs.rot, hs.scale, 1, true);
  } else {
    // The hat on the head has no chin cord crossing the eye; the red headband
    // under the brim carries the accent instead.
    drawKasa(g, hs.x, hs.y, 0.02 * Math.sin(lt * 1.7) * gust, 1.02, 1, false);
    curve(g, [
      {x: hs.x - 44, y: hs.y + 10},
      {x: hs.x - 34, y: hs.y + 30},
      {x: head.x - 18, y: head.y + 18},
    ], 0.9, C.beni, 0.5);
  }
}

function drawShadow(g, pose) {
  const o = pose.origin ?? {x: 0, y: 840};
  const slope = pose.slopeAngle ?? 0;
  g.save();
  g.translate(o.x, o.y);
  g.rotate(slope);
  fill(g, ellipsePts(0, -2, 122, 7.2, 0, 26), C.ink, 0.11);
  fill(g, ellipsePts(-84, -1.4, 36, 4.0, 0, 18), C.ink, 0.14);
  fill(g, ellipsePts(84, -1.4, 36, 4.0, 0, 18), C.ink, 0.14);
  g.restore();
}

export function drawUkiyoERider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  const bike = pose.bike;
  const pel = pose.pelican;

  drawShadow(g, pose);

  // Far side, behind the machine.
  drawCrank(g, bike, true);
  drawLeg(g, pel.legFar, true);
  drawWing(g, pel.wingFar, true);

  // Machine.
  drawWheel(g, bike.rearWheel, false);
  drawWheel(g, bike.frontWheel, false);
  drawFrame(g, bike);
  drawLuggage(g, bike);
  drawSaddle(g, bike);

  // Body.
  drawTail(g, pel);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawCrest(g, pel, false);
  drawHead(g, pel);
  drawBeak(g, pel);

  // Near side, in front.
  drawWing(g, pel.wingNear, false);
  drawCrank(g, bike, false);
  drawLeg(g, pel.legNear, false);

  drawHatAndWind(g, lt, pel, pose);
}

export default drawUkiyoERider;
