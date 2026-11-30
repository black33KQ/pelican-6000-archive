// S14 · the warped stone corridor floor.
//
// The road surface is drawn from ctx.groundYAt (the runtime curve the two-wheel
// fit actually rides on), never from a second hand-written profile. Seam zones are
// exactly flat because groundYAt is flat there.
import {C} from './palette.js';
import {TAU, clamp01, finite, groundSlopeAt, groundYAt, staticRng} from './motion.js';

const FLOOR_BOTTOM = 1030;

export function groundOf(ctx) {
  return typeof ctx?.groundYAt === 'function' ? ctx.groundYAt : groundYAt;
}

function pointsOf(ground, from, to, step) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: ground(x)});
  return pts;
}

function tracePolyline(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
}

/** A soft wet patch laid along the road slope. */
function puddle(g, x, rx, ry, alpha, t) {
  const ground = groundYAt;
  const y = ground(x) + 18 + ry * 0.25;
  const rot = groundSlopeAt(x);
  g.save();
  const grad = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
  grad.addColorStop(0, 'rgba(158,181,184,' + (0.22 * alpha).toFixed(3) + ')');
  grad.addColorStop(0.55, 'rgba(104,128,134,' + (0.12 * alpha).toFixed(3) + ')');
  grad.addColorStop(1, 'rgba(60,80,88,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(196,214,214,' + (0.13 * alpha).toFixed(3) + ')';
  g.lineWidth = 1.1;
  g.beginPath();
  g.ellipse(x, y - 0.6, rx * 0.94, ry * 0.82, rot, 0, TAU);
  g.stroke();
  // Two cold reflection slivers, drifting very slowly.
  g.globalAlpha = 0.5 * alpha;
  g.strokeStyle = 'rgba(210,228,228,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    const ox = Math.sin(t * 0.6 + i * 2.1) * rx * 0.22 + (i - 0.5) * rx * 0.3;
    g.beginPath();
    g.moveTo(x + ox, y - ry * 0.1);
    g.lineTo(x + ox + rx * 0.06, y + ry * 0.5);
    g.stroke();
  }
  g.restore();
}

export function drawFloor(g, ctx) {
  const ground = groundOf(ctx);
  const t = finite(ctx?.localT, 0);
  const pts = pointsOf(ground, -90, 1590, 6);
  g.save();

  // Body of the floor: a cool stone gradient, darker toward the audience.
  const grad = g.createLinearGradient(0, 760, 0, FLOOR_BOTTOM);
  grad.addColorStop(0, '#0D151B');
  grad.addColorStop(0.32, '#0A1117');
  grad.addColorStop(1, '#030609');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.lineTo(1590, FLOOR_BOTTOM);
  g.lineTo(-90, FLOOR_BOTTOM);
  g.closePath();
  g.fill();

  // Four staggered slab rows, every one sampled from the same ground curve.
  const rows = [
    {d0: 4, d1: 18, step: 62, skew: 0.0, w: 1.5, a: 0.42},
    {d0: 20, d1: 44, step: 84, skew: 0.5, w: 1.2, a: 0.3},
    {d0: 48, d1: 80, step: 104, skew: 0.2, w: 1.1, a: 0.24},
    {d0: 86, d1: 128, step: 138, skew: 0.7, w: 1.0, a: 0.18},
  ];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    g.strokeStyle = 'rgba(74,96,104,' + row.a + ')';
    g.lineWidth = row.w;
    tracePolyline(g, pts.map((p) => ({x: p.x, y: p.y + row.d0})));
    g.stroke();
    // Vertical joints between this row and the next, staggered per row.
    const offset = (r * 37) % 91;
    for (let x = -60 + offset; x < 1570; x += row.step) {
      const drift = Math.sin(x * 0.037 + r * 2.1) * 5 + row.skew * 8;
      const y0 = ground(x) + row.d0;
      const y1 = ground(x + drift) + row.d1;
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x + drift, y1);
      g.stroke();
    }
    // A few cold glints on the near edge of the row.
    g.strokeStyle = 'rgba(150,174,178,' + (row.a * 0.55) + ')';
    for (let i = 0; i < 7; i++) {
      const x = -20 + ((i * 211 + r * 83) % 1540);
      g.beginPath();
      g.moveTo(x, ground(x) + row.d0 + 0.4);
      g.lineTo(x + 14 + (i % 3) * 6, ground(x + 14) + row.d0 + 0.4);
      g.stroke();
    }
  }

  // A narrow moonlit surface band, so the road reads as a plane.
  const surface = g.createLinearGradient(0, 770, 0, 900);
  surface.addColorStop(0, 'rgba(92,116,124,0.30)');
  surface.addColorStop(0.35, 'rgba(52,72,80,0.16)');
  surface.addColorStop(1, 'rgba(10,16,20,0)');
  g.fillStyle = surface;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].x, pts[i].y + 26);
  g.closePath();
  g.fill();

  // The moonlit top edge: a pale line and a dark lip under it.
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(202,222,222,0.42)';
  g.lineWidth = 2.1;
  tracePolyline(g, pts);
  g.stroke();
  g.strokeStyle = 'rgba(236,248,244,0.14)';
  g.lineWidth = 0.9;
  tracePolyline(g, pts.map((p) => ({x: p.x, y: p.y - 1.2})));
  g.stroke();
  g.strokeStyle = 'rgba(4,7,10,0.85)';
  g.lineWidth = 3.2;
  tracePolyline(g, pts.map((p) => ({x: p.x, y: p.y + 4.2})));
  g.stroke();
  g.strokeStyle = 'rgba(220,236,235,0.16)';
  g.lineWidth = 0.9;
  tracePolyline(g, pts.map((p) => ({x: p.x, y: p.y + 1.1})));
  g.stroke();

  // Wet patches: three, placed on the climb and the flat.
  puddle(g, 402, 92, 11, 1.0, t);
  puddle(g, 742, 138, 14, 0.9, t + 1.4);
  puddle(g, 1046, 84, 9, 0.8, t + 2.6);

  // Hairline cracks, deterministic layout.
  g.strokeStyle = 'rgba(3,6,8,0.7)';
  g.lineWidth = 1.1;
  const cracks = [
    [180, 40, 260, 66, 310, 52],
    [560, 92, 640, 120, 700, 104],
    [1180, 55, 1240, 86, 1320, 70],
  ];
  for (const c of cracks) {
    g.beginPath();
    g.moveTo(c[0], ground(c[0]) + 10);
    g.quadraticCurveTo(c[2], ground(c[2]) + c[3], c[4], ground(c[4]) + c[5]);
    g.stroke();
  }

  // Sparse pale grit on the slabs, seeded and static (no per-frame flicker).
  const rng = staticRng('floor-grit');
  g.fillStyle = 'rgba(176,196,198,0.22)';
  for (let i = 0; i < 48; i++) {
    const x = rng() * 1500;
    const d = 6 + rng() * 80;
    const w = 0.7 + rng() * 2.2;
    g.fillRect(x, ground(x) + d, w, 0.8 + rng() * 0.7);
  }

  // Very low foreground step, below the wheels, gives the floor an edge.
  g.fillStyle = 'rgba(4,8,11,0.9)';
  g.beginPath();
  g.moveTo(-90, 942);
  for (let x = -90; x <= 1590; x += 40) {
    g.lineTo(x, 938 + Math.sin(x * 0.004 + 1.2) * 6);
  }
  g.lineTo(1590, FLOOR_BOTTOM);
  g.lineTo(-90, FLOOR_BOTTOM);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(110,132,138,0.16)';
  g.lineWidth = 1.2;
  for (let x = -60; x < 1580; x += 130) {
    g.beginPath();
    g.moveTo(x, 942 + Math.sin(x * 0.004 + 1.2) * 6);
    g.lineTo(x + 60, 962 + Math.sin((x + 60) * 0.004 + 1.2) * 5);
    g.stroke();
  }

  g.restore();
  return clamp01(1);
}

export default drawFloor;
