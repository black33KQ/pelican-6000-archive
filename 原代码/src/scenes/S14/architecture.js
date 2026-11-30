// S14 · the expressionist castle: back wall, moon lancet, pointed arch, stone
// stair, carved dedication tablet, iron door, candle, bats and haze.
//
// All geometry is panel space (1500 x 1000). The main arch is deliberately
// asymmetric; the stair climbs under it toward the right wall where the tablet
// hangs. The wall behind the stairs is kept pale so the rider's shadow reads.
import {C, FONT_TITLE, FONT_YEAR, PLAQUE, TITLE_ZH, YEAR_ZH} from './palette.js';
import {TAU, clamp01, finite, smoothstep, staticRng, wobble} from './motion.js';

const ARCH = Object.freeze({
  left: 390,
  right: 1116,
  apexX: 752,
  apexY: 168,
  springY: 760,
  inset: 26,
});

const WIN = Object.freeze({
  left: 126,
  right: 362,
  apexX: 244,
  apexY: 116,
  springY: 318,
  bottom: 758,
});

function qpt(a, b, c, t) {
  const u = 1 - t;
  return {x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y};
}

function archSamples(inset, n = 34) {
  const L = {x: ARCH.left + inset, y: ARCH.springY};
  const R = {x: ARCH.right - inset, y: ARCH.springY};
  const A = {x: ARCH.apexX, y: ARCH.apexY + inset};
  const cL = {x: ARCH.left + inset + 54, y: ARCH.springY - 380};
  const cR = {x: ARCH.right - inset - 54, y: ARCH.springY - 380};
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i++) left.push(qpt(L, cL, A, i / n));
  for (let i = 0; i <= n; i++) right.push(qpt(A, cR, R, i / n));
  return {left, right, springL: L, springR: R, apex: A};
}

function archPath(g, inset, closeBottom = false) {
  const s = archSamples(inset);
  g.beginPath();
  if (closeBottom) {
    g.moveTo(s.springL.x, 856);
    g.lineTo(s.springL.x, s.springL.y);
  } else {
    g.moveTo(s.springL.x, s.springL.y);
  }
  s.left.forEach((p, i) => (i === 0 ? g.lineTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  s.right.forEach((p) => g.lineTo(p.x, p.y));
  if (closeBottom) {
    g.lineTo(s.springR.x, 856);
    g.closePath();
  }
}

function windowPath(g, inset, closeBottom = true) {
  const l = WIN.left + inset;
  const r = WIN.right - inset;
  const s = WIN.springY;
  const a = {x: WIN.apexX, y: WIN.apexY + inset};
  g.beginPath();
  if (closeBottom) {
    g.moveTo(l, WIN.bottom);
    g.lineTo(l, s);
  } else {
    g.moveTo(l, s);
  }
  g.quadraticCurveTo(l + 4, 190, a.x, a.y);
  g.quadraticCurveTo(r - 4, 190, r, s);
  if (closeBottom) {
    g.lineTo(r, WIN.bottom);
    g.closePath();
  }
}

function line(g, x1, y1, x2, y2) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function quad(g, p0, p1, p2) {
  g.beginPath();
  g.moveTo(p0.x, p0.y);
  g.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  g.stroke();
}

// ---------------------------------------------------------------------------
// wall + masonry + vault
// ---------------------------------------------------------------------------
function wallBase(g) {
  const grad = g.createLinearGradient(0, 0, 0, 1000);
  grad.addColorStop(0, '#03070A');
  grad.addColorStop(0.26, '#0A141A');
  grad.addColorStop(0.48, '#101C23');
  grad.addColorStop(0.72, '#081016');
  grad.addColorStop(1, '#020406');
  g.fillStyle = grad;
  g.fillRect(-40, -40, 1580, 1080);
  // Large, soft plaster stains: the wall is painted scenery, not a flat fill.
  const rng = staticRng('wall-plaster');
  for (let i = 0; i < 10; i++) {
    const x = rng() * 1500;
    const y = 60 + rng() * 760;
    const r = 90 + rng() * 230;
    const pale = rng() > 0.5;
    const spot = g.createRadialGradient(x, y, 4, x, y, r);
    spot.addColorStop(0, pale ? 'rgba(120,144,150,0.05)' : 'rgba(2,5,7,0.10)');
    spot.addColorStop(1, pale ? 'rgba(120,144,150,0)' : 'rgba(2,5,7,0)');
    g.fillStyle = spot;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.45 + rng() * 0.4), rng() * 2, 0, TAU);
    g.fill();
  }
}

function masonry(g, ctx) {
  const rng = staticRng('wall-courses');
  g.save();
  g.lineWidth = 1.1;
  let count = 0;
  let y = -8;
  while (y < 870) {
    const h = 54 + rng() * 34;
    let x = -60 - rng() * 70;
    while (x < 1560) {
      const w = 74 + rng() * 96;
      const skew = (rng() - 0.5) * 9;
      const skew2 = (rng() - 0.5) * 5;
      g.strokeStyle = 'rgba(96,116,124,' + (0.19 + rng() * 0.09).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y + skew);
      g.lineTo(x + w, y + h + skew2);
      g.lineTo(x, y + h);
      g.closePath();
      g.stroke();
      if (count % 11 === 0) {
        g.fillStyle = 'rgba(150,170,176,0.045)';
        g.fill();
      }
      // A few dark mortar pits.
      if (count % 7 === 0 && rng() > 0.45) {
        g.fillStyle = 'rgba(2,5,7,0.34)';
        const px = x + w * (0.2 + rng() * 0.6);
        const py = y + h * (0.25 + rng() * 0.5);
        g.fillRect(px, py, 2 + rng() * 5, 1 + rng() * 2);
      }
      x += w + 2 + rng() * 5;
      count++;
    }
    y += h + 2 + rng() * 4;
  }
  g.restore();
}

function vault(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();
  // Three receding pointed vault ribs behind the main arch.
  const rings = [
    {l: 270, r: 1236, apex: 34, a: 0.16, w: 7},
    {l: 304, r: 1202, apex: 68, a: 0.2, w: 5},
    {l: 338, r: 1168, apex: 104, a: 0.24, w: 3.2},
  ];
  for (const ring of rings) {
    g.strokeStyle = 'rgba(96,116,124,' + ring.a + ')';
    g.lineWidth = ring.w;
    g.beginPath();
    g.moveTo(ring.l, 300);
    g.quadraticCurveTo(ring.l + 120, ring.apex + 90, 752, ring.apex);
    g.quadraticCurveTo(1380 - ring.r + 1186, ring.apex + 90, ring.r, 300);
    g.stroke();
  }
  // A heavy cornice line, slightly crooked.
  g.strokeStyle = 'rgba(4,7,9,0.8)';
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(-20, 104);
  g.lineTo(390, 100);
  g.lineTo(752, 96);
  g.lineTo(1116, 102);
  g.lineTo(1520, 108);
  g.stroke();
  g.strokeStyle = 'rgba(128,148,154,0.2)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-20, 97);
  g.lineTo(390, 93);
  g.lineTo(752, 89);
  g.lineTo(1116, 95);
  g.lineTo(1520, 101);
  g.stroke();
  // Diagonal bay ribs from the cornice toward the arch shoulders.
  g.strokeStyle = 'rgba(70,88,96,0.18)';
  g.lineWidth = 9;
  quad(g, {x: 110, y: 108}, {x: 260, y: 220}, {x: 392, y: 620});
  quad(g, {x: 1390, y: 108}, {x: 1240, y: 220}, {x: 1114, y: 620});
  g.strokeStyle = 'rgba(150,168,172,0.1)';
  g.lineWidth = 1.6;
  quad(g, {x: 118, y: 108}, {x: 268, y: 220}, {x: 400, y: 620});
  quad(g, {x: 1382, y: 108}, {x: 1232, y: 220}, {x: 1106, y: 620});
  g.restore();
}

// ---------------------------------------------------------------------------
// moon lancet
// ---------------------------------------------------------------------------
function drawWindow(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();

  // Stone surround.
  windowPath(g, -16, true);
  g.fillStyle = '#080F14';
  g.fill();
  windowPath(g, -16, true);
  g.strokeStyle = 'rgba(150,172,176,0.45)';
  g.lineWidth = 2.6;
  g.stroke();
  windowPath(g, -22, true);
  g.strokeStyle = 'rgba(90,112,120,0.35)';
  g.lineWidth = 5;
  g.stroke();

  // Glass.
  windowPath(g, 0, true);
  g.save();
  g.clip();
  const glass = g.createLinearGradient(0, 140, 0, WIN.bottom);
  glass.addColorStop(0, '#D2E2E0');
  glass.addColorStop(0.3, '#A9BFBF');
  glass.addColorStop(0.66, '#6C8187');
  glass.addColorStop(1, '#33444C');
  g.fillStyle = glass;
  g.fillRect(WIN.left - 20, 90, WIN.right - WIN.left + 40, WIN.bottom - 90);

  // Moon halo, disc, craters.
  const halo = g.createRadialGradient(250, 238, 8, 250, 238, 150);
  halo.addColorStop(0, 'rgba(228,244,242,0.32)');
  halo.addColorStop(0.38, 'rgba(200,224,224,0.14)');
  halo.addColorStop(1, 'rgba(160,190,194,0)');
  g.fillStyle = halo;
  g.fillRect(90, 90, 300, 300);
  g.fillStyle = '#F0F8F6';
  g.beginPath();
  g.arc(250, 238, 50, 0, TAU);
  g.fill();
  const moonHalo = g.createRadialGradient(250, 238, 40, 250, 238, 96);
  moonHalo.addColorStop(0, 'rgba(240,250,246,0.22)');
  moonHalo.addColorStop(0.5, 'rgba(220,240,236,0.1)');
  moonHalo.addColorStop(1, 'rgba(200,224,222,0)');
  g.fillStyle = moonHalo;
  g.fillRect(140, 130, 220, 220);
  g.fillStyle = 'rgba(160,178,178,0.35)';
  for (const crater of [[236, 226, 9], [262, 250, 6], [244, 258, 4]]) {
    g.beginPath();
    g.arc(crater[0], crater[1], crater[2], 0, TAU);
    g.fill();
  }

  // Leaded glazing: vertical and diagonal bars.
  g.strokeStyle = 'rgba(24,34,40,0.42)';
  g.lineWidth = 1.2;
  for (let x = WIN.left + 18; x < WIN.right; x += 26) line(g, x, 220, x, WIN.bottom);
  for (let i = 0; i < 6; i++) {
    const y = 340 + i * 66;
    line(g, WIN.left + 6, y, WIN.right - 6, y - 10);
  }

  // Glass dirt: long vertical streaks, a dirty bottom and a diagonal sheen.
  for (let i = 0; i < 5; i++) {
    const x = WIN.left + 24 + i * 31;
    g.fillStyle = 'rgba(8,14,18,' + (0.05 + i * 0.012).toFixed(3) + ')';
    g.fillRect(x, 330, 3 + (i % 2) * 2, 300 + (i % 3) * 40);
  }
  const dirty = g.createLinearGradient(0, 620, 0, WIN.bottom);
  dirty.addColorStop(0, 'rgba(4,8,10,0)');
  dirty.addColorStop(1, 'rgba(4,8,10,0.3)');
  g.fillStyle = dirty;
  g.fillRect(WIN.left, 600, WIN.right - WIN.left, WIN.bottom - 600);
  g.strokeStyle = 'rgba(228,244,240,0.16)';
  g.lineWidth = 8;
  line(g, WIN.left + 20, 300, WIN.right - 20, 560);
  g.strokeStyle = 'rgba(228,244,240,0.08)';
  g.lineWidth = 3;
  line(g, WIN.left + 20, 300, WIN.right - 20, 560);

  // Broken pane: a jagged hole, with two shards still hanging.
  g.fillStyle = '#060A0D';
  g.beginPath();
  g.moveTo(296, 536);
  g.lineTo(328, 512);
  g.lineTo(338, 566);
  g.lineTo(322, 608);
  g.lineTo(300, 588);
  g.lineTo(306, 558);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(206,224,224,0.32)';
  g.beginPath();
  g.moveTo(322, 512);
  g.lineTo(338, 530);
  g.lineTo(330, 520);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(312, 606);
  g.lineTo(326, 616);
  g.lineTo(318, 624);
  g.closePath();
  g.fill();
  g.restore();

  // Tracery: central mullion, transom, two sub-arches, quatrefoil.
  g.strokeStyle = '#080F14';
  g.lineWidth = 11;
  line(g, WIN.apexX, 236, WIN.apexX, WIN.bottom);
  line(g, WIN.left + 8, 520, WIN.right - 8, 520);
  g.lineWidth = 9;
  quad(g, {x: WIN.left + 14, y: 520}, {x: WIN.left + 26, y: 400}, {x: WIN.apexX, y: 352});
  quad(g, {x: WIN.apexX, y: 352}, {x: WIN.right - 26, y: 400}, {x: WIN.right - 14, y: 520});
  g.lineWidth = 4.5;
  g.beginPath();
  g.arc(WIN.apexX, 294, 34, 0, TAU);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    g.beginPath();
    g.arc(WIN.apexX + Math.cos(a) * 20, 294 + Math.sin(a) * 20, 15, 0, TAU);
    g.stroke();
  }
  // Moon-side highlight on the tracery and the right jamb.
  g.strokeStyle = 'rgba(190,212,212,0.16)';
  g.lineWidth = 1.6;
  quad(g, {x: WIN.left + 8, y: 520}, {x: WIN.left + 20, y: 400}, {x: WIN.apexX - 2, y: 350});
  line(g, WIN.apexX - 4, 240, WIN.apexX - 4, 514);

  // Sill.
  g.fillStyle = '#0A1014';
  g.fillRect(WIN.left - 22, WIN.bottom, WIN.right - WIN.left + 44, 28);
  g.fillStyle = 'rgba(150,170,174,0.24)';
  g.fillRect(WIN.left - 18, WIN.bottom - 2, WIN.right - WIN.left + 36, 4);
  g.fillStyle = 'rgba(3,6,8,0.7)';
  g.fillRect(WIN.left - 18, WIN.bottom + 24, WIN.right - WIN.left + 36, 7);
  g.restore();
}

// ---------------------------------------------------------------------------
// arch interior + stair
// ---------------------------------------------------------------------------
function stairGeometry() {
  const steps = 15;
  const x0 = 470;
  const y0 = 842;
  const x1 = 1020;
  const y1 = 452;
  const run = (x1 - x0) / steps;
  const rise = (y0 - y1) / steps;
  const list = [];
  for (let i = 0; i < steps; i++) list.push({x: x0 + i * run, y: y0 - i * rise, run, rise});
  return {list, x0, y0, x1, y1, run, rise};
}

function drawStair(g) {
  const {list, x1} = stairGeometry();
  g.save();

  // Solid mass under the flight, and a thick stringer along its edge.
  g.beginPath();
  g.moveTo(list[0].x - 30, 900);
  g.lineTo(list[0].x, list[0].y);
  for (const s of list) {
    g.lineTo(s.x + s.run, s.y);
    g.lineTo(s.x + s.run, s.y - s.rise);
  }
  g.lineTo(x1 + 70, list[list.length - 1].y - list[list.length - 1].rise);
  g.lineTo(x1 + 70, 900);
  g.closePath();
  const mass = g.createLinearGradient(0, 430, 0, 900);
  mass.addColorStop(0, '#0C151B');
  mass.addColorStop(0.5, '#081016');
  mass.addColorStop(1, '#03070A');
  g.fillStyle = mass;
  g.fill();

  // Four staggered courses on the stair cheek, so the mass reads as masonry.
  g.strokeStyle = 'rgba(118,142,148,0.14)';
  g.lineWidth = 1;
  for (let row = 1; row <= 4; row++) {
    const d = row * 24;
    g.beginPath();
    g.moveTo(list[0].x - 20, list[0].y + d);
    for (const s of list) {
      g.lineTo(s.x + s.run, s.y + d);
      g.lineTo(s.x + s.run, s.y - s.rise + d);
    }
    g.lineTo(x1 + 50, list[list.length - 1].y - list[list.length - 1].rise + d);
    g.stroke();
    for (let i = 0; i < list.length; i += 2) {
      const s = list[i];
      g.beginPath();
      g.moveTo(s.x + 8, s.y + d - 2);
      g.lineTo(s.x + 8, s.y + d + 22);
      g.stroke();
    }
  }

  // Stringer: a 20-unit band following the nose line, with a cold top edge.
  g.strokeStyle = '#1A2830';
  g.lineWidth = 22;
  g.lineJoin = 'miter';
  g.beginPath();
  g.moveTo(list[0].x + 4, list[0].y + 26);
  for (const s of list) {
    g.lineTo(s.x + s.run, s.y + 26);
    g.lineTo(s.x + s.run, s.y - s.rise + 26);
  }
  g.stroke();
  g.strokeStyle = 'rgba(126,150,156,0.28)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(list[0].x + 6, list[0].y + 16);
  for (const s of list) {
    g.lineTo(s.x + s.run, s.y + 16);
    g.lineTo(s.x + s.run, s.y - s.rise + 16);
  }
  g.stroke();

  // Steps: a pale worn tread and a black riser for every one.
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    // Riser face.
    g.fillStyle = '#0B151B';
    g.beginPath();
    g.moveTo(s.x + s.run - 9, s.y - 1);
    g.lineTo(s.x + s.run, s.y - 1);
    g.lineTo(s.x + s.run, s.y - s.rise + 1);
    g.lineTo(s.x + s.run - 9, s.y - s.rise + 1);
    g.closePath();
    g.fill();
    // Tread top: a shallow parallelogram.
    g.fillStyle = 'rgba(128,148,154,0.82)';
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.lineTo(s.x + s.run, s.y);
    g.lineTo(s.x + s.run - 8, s.y - 6);
    g.lineTo(s.x - 8, s.y - 6);
    g.closePath();
    g.fill();
    // Bright nose line.
    g.strokeStyle = 'rgba(206,224,224,0.8)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(s.x, s.y - 0.6);
    g.lineTo(s.x + s.run, s.y - 0.6);
    g.stroke();
    // Shadow under the nose.
    g.strokeStyle = 'rgba(2,5,7,0.9)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(s.x - 2, s.y + 3);
    g.lineTo(s.x + s.run, s.y + 3);
    g.stroke();
  }

  // A short iron handrail only on the upper flight, clear of the rider.
  const railTop = {x: 858, y: 526};
  const railBot = {x: 1034, y: 352};
  g.strokeStyle = 'rgba(4,8,10,0.98)';
  g.lineWidth = 5;
  line(g, railTop.x, railTop.y, railBot.x, railBot.y);
  g.strokeStyle = 'rgba(190,212,214,0.4)';
  g.lineWidth = 1.3;
  line(g, railTop.x, railTop.y - 2, railBot.x, railBot.y - 2);
  for (let i = 0; i <= 6; i += 2) {
    const x = railTop.x + ((railBot.x - railTop.x) * i) / 6;
    const yTop = railTop.y + ((railBot.y - railTop.y) * i) / 6;
    const s = list[Math.min(list.length - 1, Math.round((x - list[0].x) / list[0].run))];
    g.strokeStyle = 'rgba(5,9,11,0.9)';
    g.lineWidth = 2.2;
    line(g, x, yTop + 2, x + 3, Math.min(880, s.y + 6));
  }

  // A cold slit of light from the landing door.
  g.beginPath();
  g.moveTo(1034, 450);
  g.lineTo(1034, 406);
  g.quadraticCurveTo(1054, 372, 1074, 406);
  g.lineTo(1074, 450);
  g.closePath();
  g.fillStyle = '#04080B';
  g.fill();
  g.strokeStyle = 'rgba(176,198,202,0.42)';
  g.lineWidth = 1.8;
  g.stroke();
  g.fillStyle = 'rgba(180,218,214,0.2)';
  g.fillRect(1042, 412, 24, 38);
  g.fillStyle = 'rgba(214,240,236,0.28)';
  g.fillRect(1051, 416, 3, 30);

  // Moonlight lying across three treads.
  g.save();
  g.beginPath();
  g.moveTo(600, 470);
  g.lineTo(760, 470);
  g.lineTo(900, 850);
  g.lineTo(700, 850);
  g.closePath();
  g.clip();
  g.fillStyle = 'rgba(214,236,232,0.06)';
  g.fillRect(520, 420, 480, 440);
  g.restore();

  g.restore();
}

function drawArchInterior(g, ctx) {
  g.save();
  archPath(g, ARCH.inset, true);
  g.clip();

  // Pale stair-hall wall: this is the surface the shadow is projected onto.
  const wall = g.createLinearGradient(430, 160, 1100, 880);
  wall.addColorStop(0, '#A3B6B8');
  wall.addColorStop(0.26, '#7C9096');
  wall.addColorStop(0.56, '#4E626B');
  wall.addColorStop(0.82, '#2A3942');
  wall.addColorStop(1, '#131E25');
  g.fillStyle = wall;
  g.fillRect(360, 120, 800, 780);

  // Faint blocks inside the hall.
  const rng = staticRng('inner-courses');
  g.strokeStyle = 'rgba(206,224,224,0.12)';
  g.lineWidth = 1;
  let y = 230;
  while (y < 830) {
    const h = 54 + rng() * 26;
    let x = 380 - rng() * 60;
    while (x < 1140) {
      const w = 84 + rng() * 80;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y + (rng() - 0.5) * 4);
      g.lineTo(x + w, y + h);
      g.lineTo(x, y + h);
      g.closePath();
      g.stroke();
      if (rng() > 0.86) {
        g.fillStyle = 'rgba(4,8,11,0.16)';
        g.fill();
      }
      x += w + 3;
    }
    y += h + 2;
  }

  // A narrow arrow-slit high in the right-hand wall, cold and faint.
  g.fillStyle = 'rgba(3,7,10,0.8)';
  g.beginPath();
  g.moveTo(884, 470);
  g.lineTo(884, 356);
  g.quadraticCurveTo(902, 330, 920, 356);
  g.lineTo(920, 470);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(170,210,206,0.16)';
  g.fillRect(895, 366, 14, 92);
  g.fillStyle = 'rgba(216,240,236,0.2)';
  g.fillRect(900, 372, 3, 78);
  g.strokeStyle = 'rgba(188,210,212,0.28)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(884, 470);
  g.lineTo(884, 356);
  g.quadraticCurveTo(902, 330, 920, 356);
  g.lineTo(920, 470);
  g.stroke();

  // The moon's wedge from the lancet, thrown across the hall.
  g.save();
  g.beginPath();
  g.moveTo(470, 236);
  g.lineTo(700, 236);
  g.lineTo(1010, 800);
  g.lineTo(600, 800);
  g.closePath();
  g.clip();
  const wedge = g.createLinearGradient(500, 240, 900, 800);
  wedge.addColorStop(0, 'rgba(226,244,240,0.10)');
  wedge.addColorStop(0.5, 'rgba(210,232,228,0.05)');
  wedge.addColorStop(1, 'rgba(190,216,214,0)');
  g.fillStyle = wedge;
  g.fillRect(440, 220, 620, 600);
  g.restore();

  // A soft gallery shadow under the crown of the arch.
  g.strokeStyle = 'rgba(3,7,10,0.4)';
  g.lineWidth = 36;
  archPath(g, ARCH.inset + 4, false);
  g.stroke();

  drawStair(g);

  // Cold haze at the foot of the stair.
  const haze = g.createRadialGradient(720, 800, 20, 720, 800, 360);
  haze.addColorStop(0, 'rgba(196,220,220,0.12)');
  haze.addColorStop(0.5, 'rgba(160,190,194,0.06)');
  haze.addColorStop(1, 'rgba(120,150,154,0)');
  g.fillStyle = haze;
  g.fillRect(360, 540, 800, 340);

  g.restore();
}

function drawArchMolding(g) {
  const s = archSamples(ARCH.inset, 40);
  g.save();

  // A heavy, near-black stone band, edged with moonlight.
  archPath(g, ARCH.inset, false);
  g.strokeStyle = '#080F14';
  g.lineWidth = 64;
  g.stroke();
  archPath(g, ARCH.inset, false);
  g.strokeStyle = 'rgba(38,54,62,0.85)';
  g.lineWidth = 52;
  g.stroke();

  // Outer lip (moon side) and inner lip (dark side).
  archPath(g, 0, false);
  g.strokeStyle = 'rgba(150,174,178,0.5)';
  g.lineWidth = 3.6;
  g.stroke();
  archPath(g, 0, false);
  g.strokeStyle = 'rgba(214,232,230,0.22)';
  g.lineWidth = 1.2;
  g.stroke();
  archPath(g, ARCH.inset * 2, false);
  g.strokeStyle = 'rgba(4,7,9,0.95)';
  g.lineWidth = 7;
  g.stroke();
  archPath(g, ARCH.inset * 2 + 4, false);
  g.strokeStyle = 'rgba(176,198,200,0.32)';
  g.lineWidth = 1.4;
  g.stroke();

  // An inner order, so the portal has real depth.
  archPath(g, ARCH.inset + 12, false);
  g.strokeStyle = 'rgba(4,8,10,0.7)';
  g.lineWidth = 3;
  g.stroke();
  archPath(g, ARCH.inset + 15, false);
  g.strokeStyle = 'rgba(140,166,170,0.22)';
  g.lineWidth = 1;
  g.stroke();

  // Voussoirs: radial joints across the band.
  g.strokeStyle = 'rgba(2,5,7,0.7)';
  g.lineWidth = 2.2;
  for (const side of [s.left, s.right]) {
    for (let i = 3; i < side.length - 2; i += 3) {
      const a = side[i - 1];
      const b = side[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const p = side[i];
      g.beginPath();
      g.moveTo(p.x - nx * 32, p.y - ny * 32);
      g.lineTo(p.x + nx * 32, p.y + ny * 32);
      g.stroke();
      // Every third joint gets a cold chipped face.
      if (i % 9 === 0) {
        g.strokeStyle = 'rgba(176,200,202,0.18)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(p.x - nx * 30, p.y - ny * 30);
        g.lineTo(p.x - nx * 18, p.y - ny * 18);
        g.stroke();
        g.strokeStyle = 'rgba(2,5,7,0.7)';
        g.lineWidth = 2.2;
      }
    }
  }

  // Keystone with a bat relief.
  g.fillStyle = '#3B4D55';
  g.beginPath();
  g.moveTo(716, 134);
  g.lineTo(788, 134);
  g.lineTo(780, 210);
  g.lineTo(724, 210);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(190,212,212,0.4)';
  g.lineWidth = 1.8;
  g.stroke();
  g.strokeStyle = 'rgba(4,8,10,0.7)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(726, 146);
  g.lineTo(778, 146);
  g.stroke();
  // Bat.
  g.fillStyle = 'rgba(3,6,8,0.95)';
  g.beginPath();
  g.moveTo(752, 158);
  g.quadraticCurveTo(736, 148, 726, 166);
  g.quadraticCurveTo(742, 166, 750, 178);
  g.quadraticCurveTo(758, 166, 774, 166);
  g.quadraticCurveTo(764, 148, 752, 158);
  g.fill();
  g.strokeStyle = 'rgba(196,218,218,0.25)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(752, 158);
  g.lineTo(744, 166);
  g.moveTo(752, 158);
  g.lineTo(762, 166);
  g.stroke();

  // Spandrel quatrefoils, recessed into the wall.
  for (const cx of [448, 1058]) {
    g.fillStyle = 'rgba(3,7,10,0.5)';
    g.beginPath();
    g.arc(cx, 474, 30, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(150,174,178,0.34)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, 474, 29, 0, TAU);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 17, 474 + Math.sin(a) * 17, 13, 0, TAU);
      g.stroke();
    }
  }

  // Cracks radiating from the shoulders.
  g.strokeStyle = 'rgba(2,5,7,0.7)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(1084, 604);
  g.lineTo(1112, 560);
  g.lineTo(1102, 512);
  g.lineTo(1132, 474);
  g.stroke();
  g.beginPath();
  g.moveTo(432, 556);
  g.lineTo(404, 512);
  g.lineTo(414, 470);
  g.stroke();

  g.restore();
}

function rightWallWash(g) {
  g.save();
  const wash = g.createLinearGradient(1000, 0, 1520, 0);
  wash.addColorStop(0, 'rgba(150,176,180,0)');
  wash.addColorStop(0.35, 'rgba(162,188,190,0.16)');
  wash.addColorStop(0.72, 'rgba(178,204,204,0.24)');
  wash.addColorStop(1, 'rgba(150,176,180,0.08)');
  g.fillStyle = wash;
  g.fillRect(1000, 110, 520, 760);
  const top = g.createLinearGradient(0, 140, 0, 620);
  top.addColorStop(0, 'rgba(202,224,224,0.14)');
  top.addColorStop(0.55, 'rgba(180,206,208,0.07)');
  top.addColorStop(1, 'rgba(140,170,174,0)');
  g.fillStyle = top;
  g.fillRect(1000, 140, 520, 520);
  // A hard moon-spill on the right pier: the pale surface the wall shadow reads on.
  const spill = g.createLinearGradient(978, 0, 1268, 0);
  spill.addColorStop(0, 'rgba(200,222,220,0)');
  spill.addColorStop(0.18, 'rgba(200,222,220,0.24)');
  spill.addColorStop(0.62, 'rgba(188,212,212,0.34)');
  spill.addColorStop(0.86, 'rgba(180,206,206,0.20)');
  spill.addColorStop(1, 'rgba(170,198,198,0)');
  g.fillStyle = spill;
  g.fillRect(978, 130, 290, 610);
  const spillV = g.createLinearGradient(0, 130, 0, 760);
  spillV.addColorStop(0, 'rgba(210,230,228,0.12)');
  spillV.addColorStop(0.55, 'rgba(200,222,220,0.03)');
  spillV.addColorStop(1, 'rgba(180,206,206,0)');
  g.fillStyle = spillV;
  g.fillRect(978, 130, 290, 630);
  g.strokeStyle = 'rgba(220,238,234,0.12)';
  g.lineWidth = 1.6;
  line(g, 1004, 138, 1004, 720);
  // A focused spill where the arch throws its light onto the right pier: this is
  // the patch of wall the giant shadow's head and claw are read against.
  const halo = g.createRadialGradient(1036, 356, 8, 1036, 356, 168);
  halo.addColorStop(0, 'rgba(206,228,224,0.22)');
  halo.addColorStop(0.55, 'rgba(192,216,214,0.10)');
  halo.addColorStop(1, 'rgba(180,206,206,0)');
  g.fillStyle = halo;
  g.fillRect(868, 188, 340, 340);
  g.restore();
}

function drawDoor(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();
  // Stone surround.
  g.beginPath();
  g.moveTo(1128, 858);
  g.lineTo(1128, 534);
  g.quadraticCurveTo(1180, 486, 1244, 462);
  g.quadraticCurveTo(1314, 490, 1364, 534);
  g.lineTo(1364, 858);
  g.closePath();
  g.fillStyle = '#1B2730';
  g.fill();
  g.strokeStyle = 'rgba(150,170,174,0.18)';
  g.lineWidth = 2;
  g.stroke();

  // Wood leaf.
  g.beginPath();
  g.moveTo(1144, 858);
  g.lineTo(1144, 544);
  g.quadraticCurveTo(1192, 500, 1244, 478);
  g.quadraticCurveTo(1300, 502, 1348, 544);
  g.lineTo(1348, 858);
  g.closePath();
  const wood = g.createLinearGradient(1144, 0, 1348, 0);
  wood.addColorStop(0, '#0D1114');
  wood.addColorStop(0.4, '#080C0F');
  wood.addColorStop(1, '#05080A');
  g.fillStyle = wood;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(96,104,104,0.16)';
  g.lineWidth = 1.2;
  for (let x = 1150; x < 1350; x += 9) {
    g.beginPath();
    g.moveTo(x, 470);
    g.quadraticCurveTo(x + 2, 660, x - 1, 858);
    g.stroke();
  }
  // A faint warm slit at the threshold.
  const slit = g.createLinearGradient(0, 820, 0, 862);
  slit.addColorStop(0, 'rgba(201,154,91,0)');
  slit.addColorStop(0.72, 'rgba(201,154,91,0.09)');
  slit.addColorStop(1, 'rgba(240,201,138,0.22)');
  g.fillStyle = slit;
  g.fillRect(1144, 806, 204, 52);
  g.restore();

  // Three iron bands, rivets and two diagonal straps.
  g.strokeStyle = 'rgba(4,7,9,0.95)';
  g.lineWidth = 9;
  for (const y of [596, 690, 792]) {
    g.beginPath();
    g.moveTo(1142, y);
    g.lineTo(1350, y - 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(120,138,144,0.2)';
  g.lineWidth = 1.4;
  for (const y of [592, 686, 788]) line(g, 1144, y, 1348, y - 2);
  g.strokeStyle = 'rgba(5,9,11,0.9)';
  g.lineWidth = 6;
  line(g, 1150, 780, 1344, 604);
  line(g, 1150, 620, 1344, 500);
  g.strokeStyle = 'rgba(126,144,150,0.16)';
  g.lineWidth = 1.2;
  line(g, 1150, 776, 1344, 600);

  g.fillStyle = 'rgba(104,120,126,0.32)';
  for (const y of [596, 690, 792]) {
    for (let i = 0; i < 9; i++) {
      const x = 1168 + i * 21;
      g.beginPath();
      g.arc(x, y, 2.1, 0, TAU);
      g.fill();
    }
  }

  // Ring handle and plate.
  g.strokeStyle = 'rgba(5,9,11,0.95)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(1218, 716, 15, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(136,154,158,0.35)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(1218, 716, 15, Math.PI * 1.05, Math.PI * 1.7);
  g.stroke();
  g.fillStyle = 'rgba(6,10,12,0.9)';
  g.fillRect(1204, 686, 28, 12);
  g.fillStyle = 'rgba(120,136,142,0.24)';
  g.fillRect(1204, 686, 28, 1.4);

  // Keyhole.
  g.fillStyle = 'rgba(4,7,9,0.98)';
  g.beginPath();
  g.arc(1302, 706, 4.4, 0, TAU);
  g.fill();
  g.fillRect(1300, 708, 4, 12);
  g.strokeStyle = 'rgba(118,134,140,0.25)';
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(1302, 706, 6, 0, TAU);
  g.stroke();

  // Tympanum relief above the door apex: a small bat in a pointed panel.
  g.fillStyle = 'rgba(8,14,18,0.75)';
  g.beginPath();
  g.moveTo(1210, 462);
  g.lineTo(1244, 486);
  g.lineTo(1278, 462);
  g.lineTo(1262, 438);
  g.lineTo(1226, 438);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(160,182,186,0.16)';
  g.lineWidth = 1.1;
  g.stroke();
  g.fillStyle = 'rgba(150,170,176,0.13)';
  g.beginPath();
  g.moveTo(1244, 448);
  g.quadraticCurveTo(1230, 442, 1224, 454);
  g.quadraticCurveTo(1236, 454, 1243, 462);
  g.quadraticCurveTo(1250, 454, 1262, 454);
  g.quadraticCurveTo(1256, 442, 1244, 448);
  g.fill();

  // Soot above the candle + a long crack.
  g.save();
  const soot = g.createRadialGradient(1352, 540, 4, 1352, 540, 76);
  soot.addColorStop(0, 'rgba(2,4,5,0.3)');
  soot.addColorStop(1, 'rgba(2,4,5,0)');
  g.fillStyle = soot;
  g.fillRect(1270, 460, 170, 170);
  g.strokeStyle = 'rgba(3,6,8,0.55)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(1372, 410);
  g.lineTo(1358, 470);
  g.lineTo(1368, 520);
  g.stroke();
  g.restore();

  // Candle: iron bracket, wax stub, flame and warm halo.
  g.strokeStyle = 'rgba(6,10,12,0.95)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(1368, 576);
  g.lineTo(1352, 576);
  g.lineTo(1352, 590);
  g.stroke();
  g.fillStyle = '#B9C4C2';
  g.fillRect(1349, 590, 6, 16);
  g.fillStyle = 'rgba(201,154,91,0.85)';
  g.fillRect(1348, 602, 8, 4);
  const flameH = 15 + wobble(t, 9.2, 15.7, 1.1) * 2.4;
  const glow = g.createRadialGradient(1352, 598, 2, 1352, 598, 86);
  glow.addColorStop(0, 'rgba(240,201,138,0.20)');
  glow.addColorStop(0.35, 'rgba(201,154,91,0.09)');
  glow.addColorStop(1, 'rgba(201,154,91,0)');
  g.fillStyle = glow;
  g.fillRect(1260, 510, 190, 190);
  g.fillStyle = 'rgba(240,201,138,0.85)';
  g.beginPath();
  g.moveTo(1352, 598);
  g.quadraticCurveTo(1348 + wobble(t, 12, 19, 0.4) * 1.6, 592 - flameH * 0.55, 1352, 590 - flameH);
  g.quadraticCurveTo(1356 + wobble(t, 11, 17, 2.2) * 1.6, 592 - flameH * 0.5, 1352, 598);
  g.fill();
  g.fillStyle = 'rgba(255,244,214,0.9)';
  g.beginPath();
  g.ellipse(1352, 593 - flameH * 0.22, 1.4, Math.max(2, flameH * 0.3), 0, 0, TAU);
  g.fill();
  g.restore();
}

function drawPlaque(g, ctx) {
  const P = PLAQUE;
  g.save();

  // A small, hard cast shadow: a tablet set into the wall, not a hanging sign.
  g.fillStyle = 'rgba(2,5,7,0.36)';
  g.beginPath();
  g.moveTo(P.left - 14, P.bottom + 16);
  g.lineTo(P.left - 15, 206);
  g.lineTo(P.apexX - 12, 148);
  g.lineTo(P.right - 5, 210);
  g.lineTo(P.right - 5, P.bottom + 12);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(2,5,7,0.3)';
  g.beginPath();
  g.moveTo(P.left - 6, P.bottom + 8);
  g.lineTo(P.left - 7, 204);
  g.lineTo(P.apexX - 5, 150);
  g.lineTo(P.right + 2, 208);
  g.lineTo(P.right + 2, P.bottom + 6);
  g.closePath();
  g.fill();

  // A protruding stone sill and a small cornice, both part of the masonry.
  g.fillStyle = '#4B5F66';
  g.beginPath();
  g.moveTo(P.left - 6, P.bottom - 2);
  g.lineTo(P.right + 6, P.bottom - 2);
  g.lineTo(P.right + 2, P.bottom + 18);
  g.lineTo(P.left - 2, P.bottom + 18);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(206,224,220,0.45)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(P.left - 6, P.bottom - 2);
  g.lineTo(P.right + 6, P.bottom - 2);
  g.stroke();
  g.strokeStyle = 'rgba(2,5,7,0.7)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(P.left - 2, P.bottom + 18);
  g.lineTo(P.right + 2, P.bottom + 18);
  g.stroke();

  // Corbels: short pale stone brackets under the sill.
  for (const cx of [1150, 1286]) {
    g.fillStyle = '#4E6268';
    g.beginPath();
    g.moveTo(cx - 13, P.bottom + 16);
    g.lineTo(cx + 13, P.bottom + 16);
    g.lineTo(cx + 7, P.bottom + 34);
    g.lineTo(cx - 7, P.bottom + 30);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(198,218,216,0.34)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = 'rgba(2,5,7,0.35)';
    g.beginPath();
    g.moveTo(cx - 7, P.bottom + 31);
    g.lineTo(cx + 7, P.bottom + 35);
    g.lineTo(cx + 4, P.bottom + 42);
    g.lineTo(cx - 5, P.bottom + 38);
    g.closePath();
    g.fill();
  }

  // Wide limestone surround, cut from the same courses as the wall.
  g.beginPath();
  g.moveTo(P.left - 12, P.bottom + 6);
  g.lineTo(P.left - 12, 190);
  g.lineTo(P.apexX, P.apexY - 12);
  g.lineTo(P.right + 12, 190);
  g.lineTo(P.right + 12, P.bottom + 6);
  g.closePath();
  const surround = g.createLinearGradient(0, 150, 0, P.bottom);
  surround.addColorStop(0, '#83979A');
  surround.addColorStop(0.45, '#63777D');
  surround.addColorStop(1, '#3E5159');
  g.fillStyle = surround;
  g.fill();
  g.strokeStyle = 'rgba(2,5,7,0.9)';
  g.lineWidth = 3;
  g.stroke();

  // Chisel joints on the surround.
  g.strokeStyle = 'rgba(20,32,38,0.45)';
  g.lineWidth = 1.2;
  for (const jy of [206, 236, 272, 302]) {
    g.beginPath();
    g.moveTo(P.left - 12, jy);
    g.lineTo(P.left + 2, jy + 2);
    g.stroke();
    g.beginPath();
    g.moveTo(P.right - 2, jy + 2);
    g.lineTo(P.right + 12, jy);
    g.stroke();
  }
  // Cornice block above the apex.
  g.fillStyle = '#5A6E73';
  g.beginPath();
  g.moveTo(P.apexX - 46, P.apexY - 6);
  g.lineTo(P.apexX - 22, P.apexY - 30);
  g.lineTo(P.apexX + 22, P.apexY - 30);
  g.lineTo(P.apexX + 46, P.apexY - 6);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(206,224,220,0.4)';
  g.lineWidth = 1.2;
  g.stroke();

  // Moonlit top-left edge and shadowed lower-right edge of the surround.
  g.strokeStyle = 'rgba(220,236,232,0.55)';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(P.left - 10, P.bottom + 4);
  g.lineTo(P.left - 10, 192);
  g.lineTo(P.apexX, P.apexY - 10);
  g.stroke();
  g.strokeStyle = 'rgba(2,5,7,0.75)';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(P.right + 10, 192);
  g.lineTo(P.right + 10, P.bottom + 4);
  g.stroke();

  // Dark slate slab.
  g.beginPath();
  g.moveTo(P.innerLeft, P.innerBottom);
  g.lineTo(P.innerLeft, 206);
  g.lineTo(P.apexX, 154);
  g.lineTo(P.innerRight, 206);
  g.lineTo(P.innerRight, P.innerBottom);
  g.closePath();
  const slab = g.createLinearGradient(0, 160, 0, P.innerBottom);
  slab.addColorStop(0, '#32454E');
  slab.addColorStop(0.5, '#22323A');
  slab.addColorStop(1, '#16232A');
  g.fillStyle = slab;
  g.fill();

  // Mottled stone.
  const rng = staticRng('plaque-stone');
  g.save();
  g.clip();
  for (let i = 0; i < 20; i++) {
    const x = P.innerLeft + rng() * (P.innerRight - P.innerLeft);
    const y = 160 + rng() * 150;
    const r = 4 + rng() * 22;
    g.fillStyle = rng() > 0.5 ? 'rgba(160,182,184,0.03)' : 'rgba(2,5,7,0.06)';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.45, rng() * 3, 0, TAU);
    g.fill();
  }
  g.restore();

  // Bevels.
  g.strokeStyle = 'rgba(196,216,214,0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(P.innerLeft + 1, P.innerBottom - 1);
  g.lineTo(P.innerLeft + 1, 208);
  g.lineTo(P.apexX, 157);
  g.lineTo(P.innerRight - 1, 208);
  g.stroke();
  g.strokeStyle = 'rgba(2,5,7,0.8)';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(P.innerRight - 1, 208);
  g.lineTo(P.innerRight - 1, P.innerBottom);
  g.lineTo(P.innerLeft, P.innerBottom);
  g.stroke();

  // Chipped corners and moss.
  g.fillStyle = 'rgba(2,5,7,0.7)';
  g.beginPath();
  g.moveTo(P.innerLeft, 246);
  g.lineTo(P.innerLeft + 20, 258);
  g.lineTo(P.innerLeft + 6, 272);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(P.innerRight, 232);
  g.lineTo(P.innerRight - 24, 242);
  g.lineTo(P.innerRight - 6, 254);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(56,76,62,0.2)';
  g.beginPath();
  g.ellipse(P.innerLeft + 24, P.innerBottom - 12, 24, 7, -0.2, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(P.innerRight - 34, 218, 18, 6, 0.25, 0, TAU);
  g.fill();

  // A quatrefoil at the apex.
  g.strokeStyle = 'rgba(182,202,202,0.4)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    g.beginPath();
    g.arc(P.apexX + Math.cos(a) * 8, 184 + Math.sin(a) * 8, 7, 0, TAU);
    g.stroke();
  }

  // Rule between the name and the year.
  g.strokeStyle = 'rgba(176,198,198,0.22)';
  g.lineWidth = 1;
  line(g, P.titleX - 58, 291, P.titleX + 58, 291);

  // Carved pale letters on the dark slate.
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.letterSpacing = '3px';
  g.font = FONT_TITLE;
  g.fillStyle = 'rgba(2,5,7,0.85)';
  g.fillText(TITLE_ZH, P.titleX + 1.5, P.titleY + 1.9);
  g.fillStyle = 'rgba(126,150,152,0.55)';
  g.fillText(TITLE_ZH, P.titleX - 0.9, P.titleY - 0.9);
  g.fillStyle = '#DCE8E4';
  g.fillText(TITLE_ZH, P.titleX, P.titleY);
  g.strokeStyle = 'rgba(4,8,10,0.35)';
  g.lineWidth = 0.6;
  g.strokeText(TITLE_ZH, P.titleX, P.titleY);

  // Year line.
  g.font = FONT_YEAR;
  g.letterSpacing = '3.5px';
  g.fillStyle = 'rgba(2,5,7,0.7)';
  g.fillText(YEAR_ZH, P.yearX + 0.8, P.yearY + 0.9);
  g.fillStyle = 'rgba(186,206,204,0.72)';
  g.fillText(YEAR_ZH, P.yearX, P.yearY);
  g.letterSpacing = '0px';

  g.restore();
  return P;
}

function batShape(g, x, y, span, flap, alpha, hang) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = alpha;
  g.fillStyle = C.shadow;
  if (hang) {
    // Folded, hanging upside down.
    g.beginPath();
    g.ellipse(0, 0, 5.2, 8.4, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-1, -6);
    g.lineTo(-9, 4);
    g.lineTo(-4, 7);
    g.lineTo(0, 3);
    g.lineTo(4, 7);
    g.lineTo(9, 4);
    g.lineTo(1, -6);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(176,198,200,0.22)';
    g.beginPath();
    g.moveTo(-2, -7);
    g.lineTo(-4, -13);
    g.lineTo(0, -9);
    g.lineTo(4, -13);
    g.lineTo(2, -7);
    g.closePath();
    g.fill();
  } else {
    const w = span * (0.55 + 0.45 * Math.abs(flap));
    const tw = Math.sin(flap * TAU) * span * 0.12;
    g.beginPath();
    g.ellipse(0, 0, span * 0.11, span * 0.16, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-2, -1);
    g.quadraticCurveTo(-w * 0.55, -span * 0.22 + tw, -w, -span * 0.05 + tw);
    g.quadraticCurveTo(-w * 0.7, span * 0.06, -w * 0.55, span * 0.18);
    g.quadraticCurveTo(-w * 0.3, span * 0.04, -2, span * 0.05);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(2, -1);
    g.quadraticCurveTo(w * 0.55, -span * 0.22 - tw, w, -span * 0.05 - tw);
    g.quadraticCurveTo(w * 0.7, span * 0.06, w * 0.55, span * 0.18);
    g.quadraticCurveTo(w * 0.3, span * 0.04, 2, span * 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(184,204,206,0.2)';
    g.beginPath();
    g.moveTo(-2, -span * 0.08);
    g.lineTo(-3, -span * 0.22);
    g.lineTo(1, -span * 0.12);
    g.lineTo(4, -span * 0.22);
    g.lineTo(2, -span * 0.08);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawBats(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();
  // Hanging pair, swaying.
  batShape(g, 330, 86 + Math.sin(t * 0.9) * 2, 20, 0, 0.9, true);
  batShape(g, 356, 108 + Math.sin(t * 0.9 + 1.2) * 2, 16, 0, 0.8, true);
  batShape(g, 1112, 94 + Math.sin(t * 0.8 + 0.4) * 1.6, 18, 0, 0.65, true);

  // Flying flock: deterministic orbits, strongest in bars 2–3.
  const burst = smoothstep(1.9, 2.8, t) * (1 - smoothstep(5.6, 6.5, t));
  if (burst > 0.01) {
    const specs = [
      {cx: 700, cy: 226, rx: 210, ry: 70, sp: 0.62, ph: 0.4, size: 34},
      {cx: 830, cy: 176, rx: 260, ry: 54, sp: 0.48, ph: 2.1, size: 28},
      {cx: 618, cy: 288, rx: 160, ry: 46, sp: 0.75, ph: 4.0, size: 22},
      {cx: 912, cy: 248, rx: 180, ry: 58, sp: 0.56, ph: 5.1, size: 26},
      {cx: 520, cy: 190, rx: 130, ry: 40, sp: 0.7, ph: 3.2, size: 20},
    ];
    for (const s of specs) {
      const a = t * s.sp + s.ph;
      const x = s.cx + Math.sin(a) * s.rx;
      const y = s.cy + Math.sin(a * 1.7 + s.ph) * s.ry;
      const flap = Math.sin(t * 17 + s.ph * 3);
      batShape(g, x, y, s.size, flap, 0.5 + 0.4 * burst, false);
    }
    // The big one crosses above the tablet at the freeze.
    const bx = 1014 + 46 * Math.sin((t - 4) * 0.7 + 0.4);
    const by = 246 + 34 * Math.sin((t - 4) * 0.5 + 1.1);
    batShape(g, bx, by, 64, Math.sin(t * 14 + 1.7), 0.9 * burst, false);
  }

  // Dust / cobweb strands in the upper corners.
  g.strokeStyle = 'rgba(160,180,184,0.10)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(0, 20 + i * 15);
    g.quadraticCurveTo(60 + i * 8, 30 + i * 12, 130 + i * 6, 90 + i * 9);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// public: background pass
// ---------------------------------------------------------------------------
export function drawArchitecture(g, ctx) {
  wallBase(g);
  masonry(g, ctx);
  vault(g, ctx);
  drawWindow(g, ctx);
  drawArchInterior(g, ctx);
  drawArchMolding(g);
  rightWallWash(g);
  drawDoor(g, ctx);
  drawPlaque(g, ctx);
  drawBats(g, ctx);
  return 'S14';
}

export {drawPlaque};

// ---------------------------------------------------------------------------
// atmosphere: moonlight, dust, flying haze, mist
// ---------------------------------------------------------------------------
export function drawAtmosphere(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();

  // The moonbeam: a skewed parallelogram from the lancet to the floor.
  const beam = [
    {x: 142, y: 290},
    {x: 348, y: 300},
    {x: 848, y: 916},
    {x: 428, y: 906},
  ];
  g.save();
  g.beginPath();
  g.moveTo(beam[0].x, beam[0].y);
  for (let i = 1; i < beam.length; i++) g.lineTo(beam[i].x, beam[i].y);
  g.closePath();
  g.clip();
  const beamGrad = g.createLinearGradient(240, 280, 720, 920);
  beamGrad.addColorStop(0, 'rgba(206,232,230,0.17)');
  beamGrad.addColorStop(0.35, 'rgba(192,220,218,0.10)');
  beamGrad.addColorStop(0.75, 'rgba(176,206,206,0.065)');
  beamGrad.addColorStop(1, 'rgba(164,194,196,0.03)');
  g.fillStyle = beamGrad;
  g.fillRect(100, 240, 800, 700);
  // A hard cold edge on each side of the shaft.
  g.strokeStyle = 'rgba(226,246,242,0.14)';
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(beam[0].x, beam[0].y);
  g.lineTo(beam[3].x, beam[3].y);
  g.stroke();
  g.beginPath();
  g.moveTo(beam[1].x, beam[1].y);
  g.lineTo(beam[2].x, beam[2].y);
  g.stroke();
  // Three brighter shafts inside the beam.
  g.fillStyle = 'rgba(220,242,238,0.07)';
  for (let i = 0; i < 3; i++) {
    const x0 = 190 + i * 46;
    g.beginPath();
    g.moveTo(x0, 300);
    g.lineTo(x0 + 18, 300);
    g.lineTo(x0 + 340, 910);
    g.lineTo(x0 + 292, 910);
    g.closePath();
    g.fill();
  }
  // Dust motes suspended in the beam.
  const rng = staticRng('beam-dust');
  for (let i = 0; i < 44; i++) {
    const u = rng();
    const v = rng();
    const x = 170 + u * 560 + Math.sin(t * 0.35 + i) * 6;
    const y = 300 + v * 560 + Math.sin(t * 0.22 + i * 1.7) * 4;
    const r = 0.8 + rng() * 2.1;
    g.fillStyle = 'rgba(228,246,242,' + (0.14 + rng() * 0.38).toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();

  // Moon pool on the stones, low and elliptical.
  const pool = g.createRadialGradient(566, 826, 10, 566, 826, 250);
  pool.addColorStop(0, 'rgba(200,226,224,0.16)');
  pool.addColorStop(0.55, 'rgba(170,200,202,0.08)');
  pool.addColorStop(1, 'rgba(140,170,174,0)');
  g.fillStyle = pool;
  g.beginPath();
  g.ellipse(566, 826, 250, 44, -0.06, 0, TAU);
  g.fill();

  // A hard-edged moon pool lying on the road, sampled from the same curve.
  const ground = typeof ctx?.groundYAt === 'function' ? ctx.groundYAt : () => 840;
  g.save();
  g.beginPath();
  g.moveTo(300, ground(300));
  for (let x = 300; x <= 900; x += 16) g.lineTo(x, ground(x) + 1);
  for (let x = 900; x >= 300; x -= 16) g.lineTo(x, ground(x) + 26);
  g.closePath();
  g.clip();
  const poolWide = g.createLinearGradient(300, 0, 900, 0);
  poolWide.addColorStop(0, 'rgba(206,230,226,0)');
  poolWide.addColorStop(0.22, 'rgba(206,230,226,0.09)');
  poolWide.addColorStop(0.55, 'rgba(214,236,232,0.14)');
  poolWide.addColorStop(0.82, 'rgba(206,230,226,0.07)');
  poolWide.addColorStop(1, 'rgba(206,230,226,0)');
  g.fillStyle = poolWide;
  g.fillRect(300, 760, 600, 160);
  // Three long reflections of the lancet.
  g.fillStyle = 'rgba(232,248,244,0.09)';
  for (const rx of [430, 512, 610]) g.fillRect(rx, ground(rx) + 2, 3, 20);
  g.restore();
  g.strokeStyle = 'rgba(214,236,232,0.2)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(360, ground(360));
  for (let x = 360; x <= 820; x += 20) g.lineTo(x, ground(x));
  g.stroke();

  // Low mist along the corridor: five drifting puffs plus a band.
  const puffs = 5;
  for (let i = 0; i < puffs; i++) {
    const span = 1740;
    const x = ((i * 383 + t * 11) % span) - 120;
    const y = 792 + Math.sin(t * 0.7 + i * 1.9) * 12 + i * 7;
    const rx = 210 + (i % 3) * 70;
    const ry = 26 + (i % 2) * 12;
    const mist = g.createRadialGradient(x, y, 4, x, y, rx);
    mist.addColorStop(0, 'rgba(196,220,220,0.10)');
    mist.addColorStop(0.45, 'rgba(178,204,206,0.055)');
    mist.addColorStop(1, 'rgba(150,180,184,0)');
    g.fillStyle = mist;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  const band = g.createLinearGradient(0, 770, 0, 880);
  band.addColorStop(0, 'rgba(180,206,208,0)');
  band.addColorStop(0.45, 'rgba(188,212,214,0.07)');
  band.addColorStop(1, 'rgba(180,206,208,0)');
  g.fillStyle = band;
  g.fillRect(-20, 770, 1540, 120);

  g.restore();
}

/** Foreground haze (drawn after the rider, in front of the wheels). */
export function drawForegroundMist(g, ctx) {
  const t = finite(ctx?.localT, 0);
  g.save();
  for (let i = 0; i < 2; i++) {
    const x = ((i * 690 + t * 20) % 1600) + 60;
    const y = 930 + i * 30;
    const rx = 330 + i * 60;
    const ry = 40;
    const mist = g.createRadialGradient(x, y, 4, x, y, rx);
    mist.addColorStop(0, 'rgba(188,212,212,0.08)');
    mist.addColorStop(0.5, 'rgba(170,198,200,0.04)');
    mist.addColorStop(1, 'rgba(150,180,184,0)');
    g.fillStyle = mist;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

export {ARCH, WIN};
