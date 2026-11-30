// The 21st cell: not a picture but a live, empty press bay. A brass lintel,
// a green velvet recess, one high-backed empty chair, a desk with five unbranded
// microphones, a name card and a bicycle bell (the last-beat wink).
import {BAY, C, F} from './palette.js';
import {clamp01, drawTracked, fillCircle, rgba, TAU} from './mathx.js';

const CX = BAY.cx;

/** The rider's wake hits the desk at ~174.2 s; a short, damped shudder. */
function passWake(localT) {
  const t = (Number.isFinite(localT) ? localT : 0) - 9.12;
  if (t < 0 || t > 1.15) return 0;
  return Math.exp(-2.4 * t) * Math.sin(17 * t) * Math.min(1, t / 0.07);
}

function bayShell(g) {
  const x = BAY.x;
  const w = BAY.w;
  const top = BAY.y;
  const bottom = BAY.y + BAY.h;
  g.save();

  // Outer archivolt / frame around the bay (dark wood + brass edge).
  g.fillStyle = '#0C0A07';
  g.fillRect(x - 8, top - 6, w + 16, bottom - top + 12);
  const wood = g.createLinearGradient(x, top, x + w, bottom);
  wood.addColorStop(0, '#33261A');
  wood.addColorStop(0.5, '#1E150E');
  wood.addColorStop(1, '#120C08');
  g.fillStyle = wood;
  g.fillRect(x - 4, top - 2, w + 8, bottom - top + 6);
  g.strokeStyle = rgba(C.goldDeep, 0.9);
  g.lineWidth = 2;
  g.strokeRect(x - 4, top - 2, w + 8, bottom - top + 4);

  // Recess interior.
  const back = g.createLinearGradient(x, BAY.lintelY, x, bottom);
  back.addColorStop(0, '#0D1A16');
  back.addColorStop(0.45, C.velvet);
  back.addColorStop(1, '#0A1210');
  g.fillStyle = back;
  g.fillRect(x + 6, BAY.lintelY, w - 12, bottom - BAY.lintelY);

  // Velvet folds.
  for (let i = 0; i < 9; i++) {
    const fx = x + 10 + ((w - 20) * i) / 8;
    const fold = g.createLinearGradient(fx - 9, 0, fx + 9, 0);
    fold.addColorStop(0, rgba('#000000', 0));
    fold.addColorStop(0.42, rgba(C.velvetHi, 0.16));
    fold.addColorStop(0.58, rgba('#000000', 0.22));
    fold.addColorStop(1, rgba('#000000', 0));
    g.fillStyle = fold;
    g.fillRect(fx - 9, BAY.lintelY, 18, bottom - BAY.lintelY);
  }

  // Warm pool of light behind the chair.
  const pool = g.createRadialGradient(CX, 610, 12, CX, 660, 210);
  pool.addColorStop(0, rgba(C.warm, 0.34));
  pool.addColorStop(0.55, rgba(C.gold, 0.1));
  pool.addColorStop(1, rgba(C.gold, 0));
  g.fillStyle = pool;
  g.fillRect(x + 6, BAY.lintelY, w - 12, bottom - BAY.lintelY);

  // Jamb shadows at the sides.
  const jl = g.createLinearGradient(x, 0, x + 34, 0);
  jl.addColorStop(0, rgba('#000000', 0.5));
  jl.addColorStop(1, rgba('#000000', 0));
  g.fillStyle = jl;
  g.fillRect(x + 6, BAY.lintelY, 34, bottom - BAY.lintelY);
  const jr = g.createLinearGradient(x + w - 34, 0, x + w, 0);
  jr.addColorStop(0, rgba('#000000', 0));
  jr.addColorStop(1, rgba('#000000', 0.5));
  g.fillStyle = jr;
  g.fillRect(x + w - 40, BAY.lintelY, 34, bottom - BAY.lintelY);

  // Lintel: brass beam + engraved black plate.
  const lintel = g.createLinearGradient(0, top, 0, BAY.lintelY);
  lintel.addColorStop(0, '#6E5520');
  lintel.addColorStop(0.35, C.goldHi);
  lintel.addColorStop(0.62, C.gold);
  lintel.addColorStop(1, '#3A2C14');
  g.fillStyle = lintel;
  g.fillRect(x + 4, top, w - 8, BAY.lintelY - top);
  g.fillStyle = rgba('#000000', 0.55);
  g.fillRect(x + 12, top + 5, w - 24, BAY.lintelY - top - 10);
  g.strokeStyle = rgba(C.goldHi, 0.75);
  g.lineWidth = 0.8;
  g.strokeRect(x + 12.5, top + 5.5, w - 25, BAY.lintelY - top - 11);

  // Top inner shadow.
  const inner = g.createLinearGradient(0, BAY.lintelY, 0, BAY.lintelY + 34);
  inner.addColorStop(0, rgba('#000000', 0.5));
  inner.addColorStop(1, rgba('#000000', 0));
  g.fillStyle = inner;
  g.fillRect(x + 6, BAY.lintelY, w - 12, 34);
  g.restore();
}

function drawSpotCone(g, localT) {
  const x = BAY.x;
  const w = BAY.w;
  g.save();
  // Penumbra first, then the core — a hard triangle reads as a graphic wedge.
  const pen = g.createLinearGradient(0, BAY.lintelY, 0, 820);
  pen.addColorStop(0, rgba(C.warm, 0.09));
  pen.addColorStop(0.55, rgba(C.warm, 0.035));
  pen.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = pen;
  g.beginPath();
  g.moveTo(CX - 40, BAY.lintelY);
  g.lineTo(CX + 40, BAY.lintelY);
  g.lineTo(CX + 150, 820);
  g.lineTo(CX - 150, 820);
  g.closePath();
  g.fill();
  const cone = g.createLinearGradient(0, BAY.lintelY, 0, 800);
  cone.addColorStop(0, rgba(C.warm, 0.16));
  cone.addColorStop(0.6, rgba(C.warm, 0.06));
  cone.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = cone;
  g.beginPath();
  g.moveTo(CX - 24, BAY.lintelY);
  g.lineTo(CX + 24, BAY.lintelY);
  g.lineTo(CX + 112, 800);
  g.lineTo(CX - 112, 800);
  g.closePath();
  g.fill();
  // A soft elliptical core where the beam lands on the chair/desk.
  const land = g.createRadialGradient(CX, 640, 6, CX, 660, 120);
  land.addColorStop(0, rgba(C.warm, 0.1));
  land.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = land;
  g.fillRect(CX - 120, 520, 240, 260);
  // Pool on the floor.
  const pool = g.createRadialGradient(CX, 834, 10, CX, 834, 140);
  pool.addColorStop(0, rgba(C.warm, 0.22));
  pool.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = pool;
  g.fillRect(x + 8, 812, w - 16, 28);
  g.restore();
}

function drawChair(g) {
  const x = CX;
  const half = BAY.chairHalfW;
  const top = BAY.chairBackTop;
  const bottom = BAY.chairBackBottom;
  g.save();

  // Back shadow on the velvet.
  g.fillStyle = rgba('#000000', 0.45);
  g.beginPath();
  g.ellipse(x + 10, bottom - 4, half + 20, 15, 0, 0, TAU);
  g.fill();

  // The chair is turned a couple of degrees — enough to read as furniture,
  // not as a mirror.
  g.save();
  g.translate(x, bottom);
  g.rotate(-0.022);
  g.translate(-x, -bottom);

  // Outer wood back: a solid walnut frame with a straight crown, not an arch.
  const back = g.createLinearGradient(x - half, top, x + half, bottom);
  back.addColorStop(0, '#80582F');
  back.addColorStop(0.42, '#5A3E24');
  back.addColorStop(1, '#2A1B10');
  g.fillStyle = back;
  g.beginPath();
  g.moveTo(x - half, bottom);
  g.lineTo(x - half, top + 16);
  g.quadraticCurveTo(x - half, top, x - half + 16, top);
  g.lineTo(x + half - 16, top);
  g.quadraticCurveTo(x + half, top, x + half, top + 16);
  g.lineTo(x + half, bottom);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba('#1A100A', 0.9);
  g.lineWidth = 1.4;
  g.stroke();

  // Top rail: a lighter carved crest with a brass cap.
  const rail = g.createLinearGradient(0, top, 0, top + 20);
  rail.addColorStop(0, '#A97A45');
  rail.addColorStop(0.45, '#7A5330');
  rail.addColorStop(1, '#4A2F1B');
  g.fillStyle = rail;
  g.beginPath();
  g.moveTo(x - half + 3, top + 3);
  g.lineTo(x + half - 3, top + 3);
  g.lineTo(x + half - 6, top + 21);
  g.lineTo(x - half + 6, top + 21);
  g.closePath();
  g.fill();
  g.fillStyle = rgba(C.goldHi, 0.65);
  g.fillRect(x - half + 5, top + 2, half * 2 - 10, 1.4);
  // Side stiles get a warm edge highlight.
  g.fillStyle = rgba('#C08A55', 0.5);
  g.fillRect(x - half + 1.2, top + 22, 2.2, bottom - top - 26);
  g.fillStyle = rgba('#000000', 0.3);
  g.fillRect(x + half - 3.4, top + 22, 2.2, bottom - top - 26);

  // Upholstered inset.
  const inset = 13;
  const vtop = top + 27;
  const vbottom = bottom - 10;
  const vgrad = g.createLinearGradient(x, vtop, x, vbottom);
  vgrad.addColorStop(0, '#2F6051');
  vgrad.addColorStop(0.3, '#1E4036');
  vgrad.addColorStop(1, '#0E1E19');
  g.fillStyle = vgrad;
  g.beginPath();
  g.moveTo(x - half + inset, vbottom);
  g.lineTo(x - half + inset, vtop + 8);
  g.quadraticCurveTo(x - half + inset + 8, vtop, x, vtop);
  g.quadraticCurveTo(x + half - inset - 8, vtop, x + half - inset, vtop + 8);
  g.lineTo(x + half - inset, vbottom);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.goldDeep, 0.5);
  g.lineWidth = 0.8;
  g.stroke();

  // A warm rake of light from the spot, on the velvet only.
  const lit = g.createLinearGradient(x - half, vtop, x + half, vbottom);
  lit.addColorStop(0, rgba(C.goldPale, 0.16));
  lit.addColorStop(0.45, rgba(C.goldPale, 0.03));
  lit.addColorStop(1, rgba('#000000', 0.12));
  g.fillStyle = lit;
  g.fillRect(x - half + inset, vtop, half * 2 - inset * 2, vbottom - vtop);

  // Tufting buttons + soft creases (three is enough at this scale).
  for (const [bx, by] of [
    [x - 21, vtop + 26],
    [x + 21, vtop + 26],
    [x, vtop + 58],
  ]) {
    g.fillStyle = rgba('#08120E', 0.72);
    g.beginPath();
    g.arc(bx, by, 2.0, 0, TAU);
    g.fill();
    g.strokeStyle = rgba('#08120E', 0.32);
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(bx - 12, by + 7);
    g.quadraticCurveTo(bx, by + 12, bx + 12, by + 7);
    g.stroke();
    g.strokeStyle = rgba(C.goldPale, 0.18);
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(bx - 10, by - 4);
    g.quadraticCurveTo(bx, by - 7, bx + 10, by - 4);
    g.stroke();
  }
  // Brass studs along the inner edge of the frame.
  for (let i = 0; i < 6; i++) {
    const sy = vtop + 10 + (i / 5) * (vbottom - vtop - 16);
    for (const sx of [x - half + inset - 3.2, x + half - inset + 3.2]) {
      fillCircle(g, {x: sx, y: sy}, 1.15, rgba(C.goldHi, 0.85), 1);
    }
  }

  // Turned finials at the crest.
  for (const fx of [x - half + 2, x + half - 2]) {
    fillCircle(g, {x: fx, y: top + 1.6}, 3.4, '#6A4A2C', 1);
    fillCircle(g, {x: fx - 0.7, y: top + 0.8}, 1.8, rgba(C.goldHi, 0.95), 1);
  }

  // Armrests: two short bars reaching out from the stiles, visible above the
  // desk line. Their supports are hidden by the desk, as they would be in life.
  for (const side of [-1, 1]) {
    const ax0 = x + side * (half - 2);
    const ax1 = x + side * (half + 26);
    g.strokeStyle = '#5A3E24';
    g.lineWidth = 4.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ax0, 686);
    g.quadraticCurveTo((ax0 + ax1) / 2, 688.5, ax1, 692);
    g.stroke();
    g.strokeStyle = rgba('#C08A55', 0.55);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(ax0, 684.2);
    g.quadraticCurveTo((ax0 + ax1) / 2, 686.4, ax1, 689.8);
    g.stroke();
    fillCircle(g, {x: ax1, y: 692.4}, 3.4, '#6A4A2C', 1);
    fillCircle(g, {x: ax1 - 0.5, y: 691.4}, 1.5, rgba(C.goldHi, 0.7), 1);
  }

  // Rim light on the crest, from the spot above.
  g.strokeStyle = rgba(C.goldPale, 0.6);
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(x - half + 7, top + 3.2);
  g.lineTo(x + half - 7, top + 3.2);
  g.stroke();
  g.restore();
  g.restore();
}

function drawMic(g, x, y, h, lean) {
  g.save();
  g.strokeStyle = '#0C0C0B';
  g.lineWidth = 2.1;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.sin(lean) * h, y - Math.cos(lean) * h);
  g.stroke();
  const hx = x + Math.sin(lean) * h;
  const hy = y - Math.cos(lean) * h;
  // Head.
  g.save();
  g.translate(hx, hy);
  g.rotate(lean * 0.6);
  g.fillStyle = '#1A1B1A';
  g.beginPath();
  g.ellipse(0, 0, 6.4, 8.6, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba('#D8D2C4', 0.35);
  g.lineWidth = 0.55;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(-5.2, i * 2.4);
    g.lineTo(5.2, i * 2.4);
    g.stroke();
  }
  g.strokeStyle = rgba(C.goldHi, 0.5);
  g.lineWidth = 0.7;
  g.beginPath();
  g.ellipse(0, 0, 6.4, 8.6, 0, -1.2, 1.4);
  g.stroke();
  g.restore();
  // Clip + base.
  fillCircle(g, {x: hx, y: hy + 8.2}, 1.5, C.goldDeep, 0.9);
  g.fillStyle = '#151310';
  g.fillRect(x - 4.4, y - 1.2, 8.8, 2.4);
  g.restore();
}

function drawDesk(g, localT) {
  const x = BAY.deskX;
  const w = BAY.deskW;
  const y = BAY.deskY;
  const bottom = BAY.y + BAY.h;
  const wake = passWake(localT);
  g.save();
  // Desk shadow.
  g.fillStyle = rgba('#000000', 0.42);
  g.beginPath();
  g.ellipse(x + w / 2, bottom, w * 0.52, 9, 0, 0, TAU);
  g.fill();
  // Front panel.
  const front = g.createLinearGradient(0, y, 0, bottom);
  front.addColorStop(0, C.deskHi);
  front.addColorStop(0.12, C.desk);
  front.addColorStop(0.7, '#1E160F');
  front.addColorStop(1, C.deskDeep);
  g.fillStyle = front;
  g.fillRect(x, y, w, bottom - y);
  // Top edge + inlay.
  g.fillStyle = rgba(C.goldHi, 0.85);
  g.fillRect(x - 2, y - 2.2, w + 4, 2.6);
  g.fillStyle = rgba(C.gold, 0.35);
  g.fillRect(x + 10, y + 22, w - 20, 0.9);
  // Two recessed panels.
  g.fillStyle = rgba('#000000', 0.3);
  g.fillRect(x + 16, y + 34, w / 2 - 26, bottom - y - 52);
  g.fillRect(x + w / 2 + 10, y + 34, w / 2 - 26, bottom - y - 52);
  g.strokeStyle = rgba(C.goldDeep, 0.4);
  g.lineWidth = 0.8;
  g.strokeRect(x + 16.5, y + 34.5, w / 2 - 27, bottom - y - 53);
  g.strokeRect(x + w / 2 + 10.5, y + 34.5, w / 2 - 27, bottom - y - 53);

  // Name card.
  const cw = BAY.cardW;
  const ch = BAY.cardH;
  const cx = BAY.cx;
  const cy = BAY.cardY;
  g.save();
  g.translate(cx, cy + ch);
  g.rotate(wake * 0.055);
  g.translate(-cx, -(cy + ch));
  g.fillStyle = rgba('#000000', 0.45);
  g.fillRect(cx - cw / 2 + 2.4, cy + 2.6, cw, ch);
  const card = g.createLinearGradient(0, cy, 0, cy + ch);
  card.addColorStop(0, '#FBF3E2');
  card.addColorStop(1, C.card);
  g.fillStyle = card;
  g.fillRect(cx - cw / 2, cy, cw, ch);
  g.strokeStyle = C.cardRule;
  g.lineWidth = 0.8;
  g.strokeRect(cx - cw / 2 + 1.4, cy + 1.4, cw - 2.8, ch - 2.8);
  drawTracked(g, '鹈鹕（本人）', cx, cy + 19.2, {
    font: '600 14px ' + F.serif,
    fill: C.cardInk,
    align: 'center',
    tracking: 0.9,
  });
  // Card base bar.
  g.fillStyle = '#2A2118';
  g.fillRect(cx - cw / 2 - 3, cy + ch, cw + 6, 2.6);
  g.restore();

  // Five unbranded microphones.
  drawMic(g, cx - 82, y - 1, 58, -0.2);
  drawMic(g, cx - 42, y - 1, 70, -0.09);
  drawMic(g, cx, y - 1, 76, 0.02);
  drawMic(g, cx + 42, y - 1, 68, 0.1);
  drawMic(g, cx + 82, y - 1, 56, 0.21);

  // Glass of water on the right.
  g.fillStyle = rgba('#BFD8D2', 0.2);
  g.fillRect(cx + 96, y - 24, 15, 24);
  g.strokeStyle = rgba('#EAF6F2', 0.5);
  g.lineWidth = 0.9;
  g.strokeRect(cx + 96, y - 24, 15, 24);
  g.fillStyle = rgba('#DCEEE8', 0.22);
  g.fillRect(cx + 96, y - 13, 15, 13);
  // A folded answer sheet on the left, lifting a hair in the rider's wake.
  g.save();
  g.translate(cx - 101, y);
  g.rotate(wake * 0.09);
  g.fillStyle = '#E7DCC4';
  g.fillRect(-17, -7 - Math.abs(wake) * 2.2, 34, 7);
  g.fillStyle = rgba('#A99877', 0.9);
  g.fillRect(-14, -4.6 - Math.abs(wake) * 2.2, 28, 0.8);
  g.fillRect(-14, -2.6 - Math.abs(wake) * 2.2, 22, 0.8);
  g.restore();
  // The bicycle bell, set down as a paperweight — it rocks when the owner passes.
  g.save();
  g.translate(cx + 118, y - 2);
  g.rotate(wake * 0.22);
  fillCircle(g, {x: 0, y: -5}, 7.2, '#6E6A5E', 0.95);
  fillCircle(g, {x: 0, y: -6.4}, 5.6, '#B9B4A6', 0.95);
  fillCircle(g, {x: -2.6, y: -8.6}, 1.8, '#FFFFFF', 0.8);
  g.fillStyle = C.goldDeep;
  g.fillRect(4, -7.4, 7, 1.8);
  g.restore();
  g.restore();
}

/** Rim lights on the chair and desk that only exist during a flash. */
function drawBayFlashRim(g, i) {
  if (i <= 0.01) return;
  g.save();
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = clamp01(i) * 0.55;
  g.strokeStyle = C.flash;
  g.lineWidth = 1.6;
  const x = CX;
  const half = BAY.chairHalfW;
  g.beginPath();
  g.moveTo(x - half + 2, BAY.chairBackTop + 6);
  g.quadraticCurveTo(x, BAY.chairBackTop - 10, x + half - 2, BAY.chairBackTop + 6);
  g.stroke();
  g.fillStyle = rgba(C.flash, 0.22);
  g.fillRect(BAY.deskX - 2, BAY.deskY - 2, BAY.deskW + 4, 3);
  g.restore();
}

export function drawBay(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  bayShell(g);
  drawSpotCone(g, localT);
  drawChair(g);
  drawDesk(g, localT);
  // Lintel text last so it is never occluded by the beam gradients.
  drawTracked(g, '第 21 格 · 新闻发布会', CX, BAY.y + 25.5, {
    font: '600 16px ' + F.serif,
    fill: C.goldPale,
    align: 'center',
    tracking: 1.1,
  });
  // A tiny brass 21 on the right jamb.
  drawTracked(g, '21', BAY.x + BAY.w - 20, BAY.lintelY + 30, {
    font: '600 15px ' + F.serif,
    fill: rgba(C.goldHi, 0.75),
    align: 'center',
    tracking: 0.6,
  });
  return null;
}

export {drawBayFlashRim};
