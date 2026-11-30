// The gallery room: wall face, picture rail, track lights, wainscot, floor,
// entrance/title plaque, bench, and the right-hand hall (doorway + lamp + plant).
import {BAY, C, F, L, WALL_FRAMES} from './palette.js';
import {drawTracked, rgba, TAU} from './mathx.js';

const PANEL_W = L.panelW;
const BAY_CX = BAY.cx;
const WALL_FRAME_CENTERS = WALL_FRAMES.map((f) => f.x + f.w / 2);

function wallGradient(g) {
  const grad = g.createLinearGradient(0, 0, 0, L.groundY);
  grad.addColorStop(0, '#0A100E');
  grad.addColorStop(0.1, C.wallDeep);
  grad.addColorStop(0.32, C.wall);
  grad.addColorStop(0.66, C.wallMid);
  grad.addColorStop(0.9, C.wallDeep);
  grad.addColorStop(1, '#101713');
  return grad;
}

function drawWallFace(g) {
  g.save();
  g.fillStyle = wallGradient(g);
  g.fillRect(0, 0, PANEL_W, L.groundY);

  // Vertical panel joints every 340 units; very low contrast so they read only
  // as wall structure, never as frames.
  g.strokeStyle = rgba('#000000', 0.18);
  g.lineWidth = 1.2;
  for (let x = 380; x < PANEL_W; x += 340) {
    g.beginPath();
    g.moveTo(x, 96);
    g.lineTo(x, 620);
    g.stroke();
  }

  // Soft warm washes from the track lights above the wall.
  const pools = [
    {x: 200, r: 260, a: 0.1},
    {x: 640, r: 330, a: 0.12},
    {x: 1070, r: 340, a: 0.1},
    {x: 1480, r: 300, a: 0.09},
    {x: 1594, r: 260, a: 0.13},
    {x: 1950, r: 300, a: 0.06},
  ];
  for (const p of pools) {
    const grad = g.createRadialGradient(p.x, 180, 10, p.x, 300, p.r);
    grad.addColorStop(0, rgba(C.goldHi, p.a));
    grad.addColorStop(0.55, rgba(C.gold, p.a * 0.35));
    grad.addColorStop(1, rgba(C.gold, 0));
    g.fillStyle = grad;
    g.fillRect(p.x - p.r, 40, p.r * 2, 560);
  }

  // Vignette toward both ends of the room.
  const leftVig = g.createLinearGradient(0, 0, 240, 0);
  leftVig.addColorStop(0, rgba('#050706', 0.66));
  leftVig.addColorStop(1, rgba('#050706', 0));
  g.fillStyle = leftVig;
  g.fillRect(0, 0, 240, L.groundY);
  const rightVig = g.createLinearGradient(PANEL_W - 260, 0, PANEL_W, 0);
  rightVig.addColorStop(0, rgba('#050706', 0));
  rightVig.addColorStop(1, rgba('#050706', 0.6));
  g.fillStyle = rightVig;
  g.fillRect(PANEL_W - 260, 0, 260, L.groundY);
  g.restore();
}

function drawValance(g) {
  g.save();
  // Dark valance / ceiling shadow across the top.
  const grad = g.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#050807');
  grad.addColorStop(0.55, '#0B1210');
  grad.addColorStop(1, rgba('#0B1210', 0.2));
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_W, 96);
  // Picture rail: a warm brass line at y = 80 with a shadow below.
  g.fillStyle = rgba('#000000', 0.5);
  g.fillRect(0, 80, PANEL_W, 7);
  g.fillStyle = C.goldDeep;
  g.fillRect(0, 78.4, PANEL_W, 2.4);
  g.fillStyle = rgba(C.goldHi, 0.72);
  g.fillRect(0, 78.4, PANEL_W, 0.8);
  g.restore();
}

function drawTrackLights(g, localT) {
  // Deliberately none above the title lettering (x 687..1097).
  const xs = [170, 540, 1170, 1470, 1950];
  g.save();
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    // Stem + can, tucked under the valance.
    g.fillStyle = '#0C0F0D';
    g.fillRect(x - 2, 16, 4, 26);
    g.fillStyle = '#20251F';
    g.beginPath();
    g.moveTo(x - 12, 42);
    g.lineTo(x + 12, 42);
    g.lineTo(x + 7.4, 58);
    g.lineTo(x - 7.4, 58);
    g.closePath();
    g.fill();
    g.fillStyle = rgba(C.warm, 0.85);
    g.beginPath();
    g.ellipse(x, 58, 7, 2.4, 0, 0, TAU);
    g.fill();
    // The cone: a soft triangle that fades out before the frames.
    const cone = g.createLinearGradient(0, 58, 0, 560);
    cone.addColorStop(0, rgba(C.warm, 0.12));
    cone.addColorStop(0.5, rgba(C.warm, 0.04));
    cone.addColorStop(1, rgba(C.warm, 0));
    g.fillStyle = cone;
    g.beginPath();
    g.moveTo(x - 8, 58);
    g.lineTo(x + 8, 58);
    g.lineTo(x + 148 + (i % 2) * 18, 560);
    g.lineTo(x - 148 - (i % 2) * 18, 560);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawWainscot(g) {
  g.save();
  const top = 620;
  // Chair rail.
  g.fillStyle = C.wainscotHi;
  g.fillRect(0, top - 8, PANEL_W, 8);
  g.fillStyle = rgba(C.gold, 0.55);
  g.fillRect(0, top - 8, PANEL_W, 1.2);
  const grad = g.createLinearGradient(0, top, 0, L.groundY);
  grad.addColorStop(0, '#392C21');
  grad.addColorStop(0.18, C.wainscot);
  grad.addColorStop(0.7, C.wainscotDeep);
  grad.addColorStop(1, '#100C09');
  g.fillStyle = grad;
  g.fillRect(0, top, PANEL_W, L.groundY - top);
  // Vertical raised panels.
  for (let x = 110; x < PANEL_W; x += 300) {
    g.fillStyle = rgba('#000000', 0.16);
    g.fillRect(x, top + 26, 260, 126);
    g.fillStyle = rgba(C.wainscotHi, 0.22);
    g.fillRect(x + 2, top + 28, 256, 2);
  }
  // Baseboard + brass line.
  g.fillStyle = '#0C0907';
  g.fillRect(0, 820, PANEL_W, 20);
  g.fillStyle = rgba(C.gold, 0.34);
  g.fillRect(0, 820, PANEL_W, 1.4);
  g.restore();
}

function drawFloor(g) {
  g.save();
  const grad = g.createLinearGradient(0, L.groundY, 0, L.panelH);
  grad.addColorStop(0, '#2E322A');
  grad.addColorStop(0.16, '#20241E');
  grad.addColorStop(0.55, C.floor);
  grad.addColorStop(1, C.floorDeep);
  g.fillStyle = grad;
  g.fillRect(0, L.groundY, PANEL_W, L.panelH - L.groundY);

  // Polished-stone sheen: a warm reflection band under the lit wall and bay.
  const band = g.createLinearGradient(0, L.groundY, 0, 972);
  band.addColorStop(0, rgba(C.goldHi, 0.2));
  band.addColorStop(0.42, rgba(C.gold, 0.07));
  band.addColorStop(1, rgba(C.gold, 0));
  g.fillStyle = band;
  g.fillRect(0, L.groundY, PANEL_W, 120);

  // A few long, faint floor joints.
  g.strokeStyle = rgba('#000000', 0.28);
  g.lineWidth = 1;
  for (const y of [884, 928, 976]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PANEL_W, y);
    g.stroke();
  }
  g.strokeStyle = rgba(C.goldPale, 0.05);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 886.2);
  g.lineTo(PANEL_W, 886.2);
  g.stroke();

  // Warm reflections: the bay's light pool dominates, the frame columns add
  // long, very faint brass streaks. All in one pass so the floor reads polished.
  const bayRefl = g.createRadialGradient(BAY_CX, L.groundY + 6, 6, BAY_CX, L.groundY + 18, 230);
  bayRefl.addColorStop(0, rgba(C.warm, 0.2));
  bayRefl.addColorStop(0.45, rgba(C.gold, 0.07));
  bayRefl.addColorStop(1, rgba(C.gold, 0));
  g.fillStyle = bayRefl;
  g.fillRect(BAY_CX - 230, L.groundY, 460, 120);
  for (const f of WALL_FRAME_CENTERS) {
    const streak = g.createLinearGradient(0, L.groundY, 0, L.groundY + 74);
    streak.addColorStop(0, rgba(C.goldHi, 0.075));
    streak.addColorStop(1, rgba(C.goldHi, 0));
    g.fillStyle = streak;
    g.fillRect(f - 1.6, L.groundY + 1, 3.2, 74);
  }

  // Ground line: the contract's 840 stays visible as a warm brass base.
  g.fillStyle = rgba(C.gold, 0.6);
  g.fillRect(0, L.groundY - 1, PANEL_W, 2);
  g.fillStyle = rgba('#000000', 0.5);
  g.fillRect(0, L.groundY + 1, PANEL_W, 3);
  g.restore();
}

function drawTitle(g) {
  g.save();
  // Soft halo behind the brass lettering.
  const halo = g.createRadialGradient(L.titleX, 44, 20, L.titleX, 44, 300);
  halo.addColorStop(0, rgba(C.goldHi, 0.1));
  halo.addColorStop(1, rgba(C.goldHi, 0));
  g.fillStyle = halo;
  g.fillRect(L.titleX - 320, 6, 640, 96);

  // A soft dark backing so the brass lettering holds against the valance.
  const backing = g.createRadialGradient(L.titleX, 48, 20, L.titleX, 48, 330);
  backing.addColorStop(0, rgba('#050706', 0.5));
  backing.addColorStop(1, rgba('#050706', 0));
  g.fillStyle = backing;
  g.fillRect(L.titleX - 330, 12, 660, 76);
  const font = '600 34px ' + F.serif;
  drawTracked(g, '尾声 · 二十份答卷', L.titleX + 2.2, L.titleY + 3, {
    font,
    fill: rgba('#000000', 0.62),
    align: 'center',
    tracking: 6,
  });
  const gold = g.createLinearGradient(0, L.titleY - 28, 0, L.titleY + 6);
  gold.addColorStop(0, C.goldPale);
  gold.addColorStop(0.42, C.goldHi);
  gold.addColorStop(0.72, C.gold);
  gold.addColorStop(1, C.goldDeep);
  g.fillStyle = gold;
  drawTracked(g, '尾声 · 二十份答卷', L.titleX, L.titleY, {
    font,
    fill: g.fillStyle,
    align: 'center',
    tracking: 6,
  });

  // Hairline rule + end diamonds.
  g.fillStyle = rgba(C.gold, 0.62);
  g.fillRect(L.titleX - 205, 71.5, 410, 1.1);
  for (const dx of [-211, 211]) {
    g.save();
    g.translate(L.titleX + dx, 72);
    g.rotate(Math.PI / 4);
    g.fillStyle = rgba(C.goldHi, 0.8);
    g.fillRect(-2.6, -2.6, 5.2, 5.2);
    g.restore();
  }
  g.restore();
}

function drawBench(g) {
  const x = L.benchX;
  const w = L.benchW;
  g.save();
  // Shadow.
  g.fillStyle = rgba('#000000', 0.4);
  g.beginPath();
  g.ellipse(x + w / 2, 842, w * 0.56, 12, 0, 0, TAU);
  g.fill();
  // Legs.
  g.fillStyle = '#1B140E';
  g.fillRect(x + 18, 796, 12, 46);
  g.fillRect(x + w - 30, 796, 12, 46);
  // Seat slab.
  const seat = g.createLinearGradient(0, 776, 0, 800);
  seat.addColorStop(0, '#4A3624');
  seat.addColorStop(1, '#241A12');
  g.fillStyle = seat;
  g.fillRect(x, 776, w, 26);
  g.fillStyle = rgba(C.gold, 0.5);
  g.fillRect(x, 776, w, 1.6);
  // A folded catalogue left on the bench.
  g.fillStyle = '#D9CBAC';
  g.fillRect(x + w - 92, 770, 52, 7);
  g.fillStyle = rgba('#8A6B2A', 0.75);
  g.fillRect(x + w - 88, 772, 44, 1);
  g.restore();
}

function drawDoorway(g) {
  const x = L.doorX;
  const w = L.doorW;
  const top = L.doorTop;
  g.save();
  // Wall opening with an arched head.
  const glow = g.createLinearGradient(x, top, x, L.groundY);
  glow.addColorStop(0, '#241B12');
  glow.addColorStop(0.35, '#5A4426');
  glow.addColorStop(0.78, '#A9853A');
  glow.addColorStop(1, '#D9B75E');
  g.fillStyle = glow;
  g.beginPath();
  g.moveTo(x, L.groundY);
  g.lineTo(x, top + w / 2);
  g.quadraticCurveTo(x + w / 2, top - 18, x + w, top + w / 2);
  g.lineTo(x + w, L.groundY);
  g.closePath();
  g.fill();
  // Inner falloff: the opening is a bright but not blown-out void.
  const inner = g.createLinearGradient(x, top, x, L.groundY);
  inner.addColorStop(0, rgba(C.warm, 0.72));
  inner.addColorStop(0.6, rgba(C.goldHi, 0.4));
  inner.addColorStop(1, rgba(C.goldHi, 0.12));
  g.fillStyle = inner;
  g.beginPath();
  g.moveTo(x + 12, L.groundY);
  g.lineTo(x + 12, top + w / 2 + 8);
  g.quadraticCurveTo(x + w / 2, top + 2, x + w - 12, top + w / 2 + 8);
  g.lineTo(x + w - 12, L.groundY);
  g.closePath();
  g.fill();
  // Corridor depth: two dark reveals inside the opening + a stone threshold.
  g.fillStyle = rgba('#120C08', 0.55);
  g.fillRect(x + 16, top + w / 2, 10, L.groundY - (top + w / 2));
  g.fillRect(x + w - 26, top + w / 2, 10, L.groundY - (top + w / 2));
  g.fillStyle = rgba('#2E2418', 0.85);
  g.fillRect(x + 14, L.groundY - 12, w - 28, 12);
  g.fillStyle = rgba(C.gold, 0.35);
  g.fillRect(x + 14, L.groundY - 12, w - 28, 1.2);

  // Frame / jambs.
  g.strokeStyle = '#241A12';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(x, L.groundY);
  g.lineTo(x, top + w / 2);
  g.quadraticCurveTo(x + w / 2, top - 18, x + w, top + w / 2);
  g.lineTo(x + w, L.groundY);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 1.6;
  g.stroke();
  // Light spilling onto the floor.
  const spill = g.createRadialGradient(x + w / 2, L.groundY, 8, x + w / 2, L.groundY, 240);
  spill.addColorStop(0, rgba(C.warm, 0.24));
  spill.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = spill;
  g.fillRect(x - 240, L.groundY - 10, w + 480, 110);
  g.restore();
}

function drawLamp(g) {
  const x = L.lampX;
  g.save();
  // Warm halo.
  const halo = g.createRadialGradient(x, 520, 6, x, 520, 180);
  halo.addColorStop(0, rgba(C.warm, 0.3));
  halo.addColorStop(0.5, rgba(C.gold, 0.08));
  halo.addColorStop(1, rgba(C.gold, 0));
  g.fillStyle = halo;
  g.fillRect(x - 180, 340, 360, 360);
  // Pole + base.
  g.fillStyle = '#2A2118';
  g.fillRect(x - 2.4, 566, 4.8, 274);
  g.fillStyle = C.goldDeep;
  g.beginPath();
  g.ellipse(x, 840, 22, 5, 0, 0, TAU);
  g.fill();
  // Shade: a warm drum with a soft rim, not a flat yellow block.
  const shade = g.createLinearGradient(0, 506, 0, 566);
  shade.addColorStop(0, '#F4E3B2');
  shade.addColorStop(0.38, '#D9B75E');
  shade.addColorStop(0.8, '#8A6B2A');
  shade.addColorStop(1, '#4A3512');
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(x - 26, 506);
  g.lineTo(x + 26, 506);
  g.quadraticCurveTo(x + 38, 534, x + 32, 562);
  g.lineTo(x - 32, 562);
  g.quadraticCurveTo(x - 38, 534, x - 26, 506);
  g.closePath();
  g.fill();
  g.fillStyle = rgba('#FFF6E2', 0.82);
  g.beginPath();
  g.ellipse(x, 562, 32, 3.6, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.goldHi, 0.6);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 26, 507);
  g.lineTo(x + 26, 507);
  g.stroke();
  const glow = g.createRadialGradient(x, 548, 10, x, 548, 70);
  glow.addColorStop(0, rgba(C.warm, 0.2));
  glow.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = glow;
  g.fillRect(x - 70, 478, 140, 140);
  g.restore();
}

function drawPlant(g) {
  const x = L.plantX;
  g.save();
  // Planter.
  const pot = g.createLinearGradient(0, 796, 0, 840);
  pot.addColorStop(0, '#3A2C20');
  pot.addColorStop(1, '#17110D');
  g.fillStyle = pot;
  g.beginPath();
  g.moveTo(x - 26, 800);
  g.lineTo(x + 26, 800);
  g.lineTo(x + 19, 840);
  g.lineTo(x - 19, 840);
  g.closePath();
  g.fill();
  g.fillStyle = rgba(C.gold, 0.3);
  g.fillRect(x - 26, 800, 52, 2);
  // Leaves: filled blades, dark green with a warm rim on the light side.
  const leaves = [
    {a: -2.16, l: 154, w: 21},
    {a: -1.76, l: 196, w: 24},
    {a: -1.38, l: 168, w: 20},
    {a: -2.48, l: 126, w: 16},
    {a: -1.02, l: 138, w: 17},
    {a: -1.95, l: 108, w: 15},
  ];
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i];
    const tx = x + Math.cos(leaf.a) * leaf.l;
    const ty = 808 + Math.sin(leaf.a) * leaf.l;
    const mx = x + Math.cos(leaf.a) * leaf.l * 0.45;
    const my = 808 + Math.sin(leaf.a) * leaf.l * 0.45;
    const nx = -Math.sin(leaf.a) * leaf.w;
    const ny = Math.cos(leaf.a) * leaf.w;
    const grad = g.createLinearGradient(x, 808, tx, ty);
    grad.addColorStop(0, '#1D3A2B');
    grad.addColorStop(1, i % 2 ? '#0E1F17' : '#14291E');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - nx * 0.14, 808 - ny * 0.14);
    g.quadraticCurveTo(mx + nx * 0.9, my + ny * 0.9, tx, ty);
    g.quadraticCurveTo(mx - nx * 0.7, my - ny * 0.7, x + nx * 0.14, 808 + ny * 0.14);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(C.goldHi, i === 1 ? 0.2 : 0.1);
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(x, 808);
    g.quadraticCurveTo(mx + nx * 0.5, my + ny * 0.5, tx, ty);
    g.stroke();
  }
  g.strokeStyle = rgba(C.goldHi, 0.14);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(x, 808);
  g.quadraticCurveTo(x - 30, 720, x - 60, 640);
  g.stroke();
  g.restore();
}

function drawWallWear(g, localT) {
  // A slow, very faint breathing of the wall light, tied to the beat, so the
  // held frames still feel alive without moving the camera.
  const pulse = 0.5 + 0.5 * Math.cos((Math.PI * localT) / 2);
  g.save();
  g.globalAlpha = 0.05 + 0.03 * pulse;
  const grad = g.createRadialGradient(L.wallCenter, 250, 60, L.wallCenter, 320, 900);
  grad.addColorStop(0, rgba(C.goldPale, 0.4));
  grad.addColorStop(1, rgba(C.goldPale, 0));
  g.fillStyle = grad;
  g.fillRect(0, 60, PANEL_W, 760);
  g.restore();
}

/** Everything behind the frames and the rider. */
export function drawRoom(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  drawWallFace(g);
  drawValance(g);
  drawTrackLights(g, localT);
  drawWainscot(g);
  drawDoorway(g);
  drawLamp(g);
  drawPlant(g);
  drawBench(g);
  drawFloor(g);
  drawWallWear(g, localT);
  drawTitle(g);
  return null;
}


