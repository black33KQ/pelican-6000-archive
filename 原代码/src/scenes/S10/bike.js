// S10 · 爪哇皮影自行车：镂空雕花车轮、皮革车架、链与曲柄。
//
// 所有锚点直接来自 stage 传入的 pose.bike（已是 panel 坐标，且经过双轮贴地）。
// 车轮辐条的视觉角度读抽帧时间（10 fps），轮胎/轮心/车架仍用 raw pose。
import {
  C, TAU, clamp, clamp01, lerp, rgba,
} from './palette.js';
import {quantizedWheelAngle} from './motion.js';
import {pin, tracePoly} from './fx.js';

function tube(g, a, b, w, alpha = 1) {
  if (!a || !b) return;
  g.save();
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = w + 1.8;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = C.leather2;
  g.lineWidth = w;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.48);
  g.lineWidth = Math.max(0.55, w * 0.24);
  g.stroke();
  g.restore();
}

function contactShadow(g, wheel, groundY) {
  if (!wheel) return;
  g.save();
  g.globalAlpha = 0.30;
  g.fillStyle = rgba(C.shadow, 0.85);
  g.beginPath();
  g.ellipse(wheel.x, groundY + 2.6, 23, 2.7, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 0.16;
  g.beginPath();
  g.ellipse(wheel.x, groundY + 3.4, 38, 4.0, 0, 0, TAU);
  g.fill();
  g.restore();
}

function drawWheel(g, wheel, ctx, groundY, far = false) {
  if (!wheel) return;
  const {x, y, r} = wheel;
  const angle = quantizedWheelAngle(wheel, ctx);
  const rr = Math.max(10, r);
  g.save();
  // 接触影
  contactShadow(g, wheel, groundY);

  // 轮胎：外径严格 = r，绝不越过地线。
  g.fillStyle = rgba(C.leather0, 0.97);
  g.beginPath();
  g.arc(x, y, rr, 0, TAU);
  g.fill();

  // 胎内缘的透光缝
  const inner = rr - 6.8;
  const disc = g.createRadialGradient(x - rr * 0.2, y - rr * 0.25, rr * 0.05, x, y, inner);
  disc.addColorStop(0, rgba(C.clothHot, far ? 0.46 : 0.60));
  disc.addColorStop(0.5, rgba(C.amberPale, far ? 0.42 : 0.55));
  disc.addColorStop(0.92, rgba(C.amber, far ? 0.46 : 0.60));
  disc.addColorStop(1, rgba(C.amberDeep, 0.75));
  g.fillStyle = disc;
  g.beginPath();
  g.arc(x, y, inner, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.clothHot, 0.55);
  g.lineWidth = 1.0;
  g.stroke();

  // 轮圈金线
  g.strokeStyle = rgba(C.gold, 0.82);
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, rr - 1.4, 0, TAU);
  g.stroke();
  g.strokeStyle = rgba(C.leather0, 0.85);
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(x, y, rr - 3.2, 0, TAU);
  g.stroke();

  // 胎侧的 16 枚金珠（跟着轮子转）
  g.fillStyle = rgba(C.goldPale, 0.55);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = angle + (i / 16) * TAU;
    const bx = x + Math.cos(a) * (rr - 4.2);
    const by = y + Math.sin(a) * (rr - 4.2);
    g.moveTo(bx + 0.9, by);
    g.arc(bx, by, 0.9, 0, TAU);
  }
  g.fill();

  // 八根雕花辐条 + 八枚透光花瓣孔
  for (let i = 0; i < 8; i++) {
    const a = angle + (i / 8) * TAU;
    const a2 = a + TAU / 16;
    const r0 = 9.5;
    const r1 = inner - 2.2;
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = rgba(C.leather0, 0.96);
    g.lineWidth = 2.9;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.44);
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();

    const cx = x + Math.cos(a2) * (inner * 0.58);
    const cy = y + Math.sin(a2) * (inner * 0.58);
    g.save();
    g.fillStyle = rgba(C.clothHot, 0.72);
    g.beginPath();
    g.ellipse(cx, cy, 4.2, 2.1, a2 + Math.PI / 2, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.leather0, 0.65);
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }

  // 花毂：八瓣花 + 亮芯
  const hubR = 10.5;
  g.fillStyle = rgba(C.leather0, 0.96);
  g.beginPath();
  g.arc(x, y, hubR, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.75);
  g.lineWidth = 1.1;
  g.stroke();
  g.fillStyle = rgba(C.amberPale, 0.62);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = angle + (i / 8) * TAU;
    g.ellipse(x + Math.cos(a) * 5.4, y + Math.sin(a) * 5.4, 2.5, 1.4, a, 0, TAU);
  }
  g.fill();
  g.fillStyle = rgba(C.clothHot, 0.9);
  g.beginPath();
  g.arc(x, y, 2.6, 0, TAU);
  g.fill();
  g.restore();
}

export function drawWheels(g, pose, ctx) {
  if (!pose?.bike) return;
  const groundY = Number.isFinite(ctx?.groundY) ? ctx.groundY : 840;
  drawWheel(g, pose.bike.rearWheel, ctx, groundY, false);
  drawWheel(g, pose.bike.frontWheel, ctx, groundY, false);
}

function drawPedal(g, p, far = false) {
  if (!p) return;
  const a = p.topA;
  const b = p.topB;
  if (!a || !b) return;
  g.save();
  g.globalAlpha = far ? 0.8 : 1;
  g.fillStyle = rgba(C.leather0, 0.95);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(b.x - 0.8, b.y + 5.2);
  g.lineTo(a.x + 0.6, a.y + 5.2);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.gold, far ? 0.38 : 0.62);
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();
}

export function drawFarDrive(g, pose, ctx) {
  const bike = pose?.bike;
  if (!bike?.bottomBracket || !bike.pedalFar) return;
  const far = true;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = rgba(C.leather0, 0.9);
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(bike.bottomBracket.x, bike.bottomBracket.y);
  g.lineTo(bike.pedalFar.x, bike.pedalFar.y);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.30);
  g.lineWidth = 0.7;
  g.stroke();
  g.restore();
  drawPedal(g, bike.pedalPlatformFar, far);
}

function drawChain(g, bike) {
  const pts = bike.chain?.points;
  if (!pts || pts.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = rgba(C.leather0, 0.92);
  g.lineWidth = 2.0;
  tracePoly(g, pts, false);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.52);
  g.lineWidth = 0.8;
  g.setLineDash([2.2, 2.2]);
  g.lineDashOffset = -(bike.rearWheel?.angle ?? 0) * 3;
  g.stroke();
  g.restore();
}

function drawChainring(g, bike, angle) {
  const ring = bike.chainring;
  if (!ring) return;
  g.save();
  g.fillStyle = rgba(C.leather0, 0.95);
  g.beginPath();
  g.arc(ring.x, ring.y, ring.r, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.66);
  g.lineWidth = 1.0;
  g.stroke();
  g.strokeStyle = rgba(C.amberPale, 0.5);
  g.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = angle + (i / 12) * TAU;
    g.beginPath();
    g.moveTo(ring.x + Math.cos(a) * (ring.r + 0.2), ring.y + Math.sin(a) * (ring.r + 0.2));
    g.lineTo(ring.x + Math.cos(a) * (ring.r + 2.0), ring.y + Math.sin(a) * (ring.r + 2.0));
    g.stroke();
  }
  // 齿盘内的透光孔
  g.fillStyle = rgba(C.clothHot, 0.46);
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = angle + (i / 5) * TAU;
    g.ellipse(ring.x + Math.cos(a) * ring.r * 0.55, ring.y + Math.sin(a) * ring.r * 0.55, 1.8, 1.1, a, 0, TAU);
  }
  g.fill();
  g.restore();
}

export function drawBikeMain(g, pose, ctx) {
  const bike = pose?.bike;
  if (!bike) return;
  const angle = quantizedWheelAngle(bike.rearWheel, ctx);
  const crank = Number.isFinite(bike.crank?.angle) ? bike.crank.angle : angle;

  drawChain(g, bike);

  // 后飞轮
  if (bike.cog) {
    g.save();
    g.fillStyle = rgba(C.leather0, 0.95);
    g.beginPath();
    g.arc(bike.cog.x, bike.cog.y, bike.cog.r + 1.0, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.6);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // 车架
  const lines = bike.frameLines ?? [];
  for (const line of lines) {
    const w =
      line.kind === 'chainTop' || line.kind === 'chainBottom'
        ? 1.6
        : line.kind === 'headTube'
          ? 4.6
          : line.kind === 'stem' || line.kind === 'seatPost'
            ? 3.0
            : 3.9;
    if (line.kind === 'chainTop' || line.kind === 'chainBottom') continue;
    tube(g, {x: line.x1, y: line.y1}, {x: line.x2, y: line.y2}, w);
  }

  // 车架关节片
  if (bike.bottomBracket) {
    g.save();
    g.fillStyle = rgba(C.leather0, 0.96);
    g.beginPath();
    g.arc(bike.bottomBracket.x, bike.bottomBracket.y, 7.2, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.7);
    g.lineWidth = 1.1;
    g.stroke();
    g.fillStyle = rgba(C.amberPale, 0.55);
    g.beginPath();
    g.arc(bike.bottomBracket.x, bike.bottomBracket.y, 2.4, 0, TAU);
    g.fill();
    g.restore();
  }
  for (const hub of [bike.rearHub, bike.frontHub]) {
    if (!hub) continue;
    pin(g, hub.x, hub.y, 4.6, {tint: C.gold});
  }

  // 鞍座
  const seat = bike.seatPath;
  if (seat && seat.length >= 2) {
    g.save();
    tracePoly(g, seat, false);
    g.strokeStyle = rgba(C.leather0, 0.9);
    g.lineWidth = 10.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
    g.strokeStyle = rgba(C.indigo, 0.75);
    g.lineWidth = 7.0;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.55);
    g.lineWidth = 1.0;
    g.stroke();
    g.restore();
  }

  // 车把
  const bar = bike.barPath;
  if (bar && bar.length >= 2) {
    g.save();
    tracePoly(g, bar, false);
    g.strokeStyle = rgba(C.leather0, 0.95);
    g.lineWidth = 5.0;
    g.lineCap = 'round';
    g.stroke();
    g.strokeStyle = C.leather3;
    g.lineWidth = 3.1;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.62);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }

  // 车把缠皮/金箍：让近翅的握持关系读得出来
  if (bike.handlebarGrip) {
    const gp = bike.handlebarGrip;
    g.save();
    g.fillStyle = rgba(C.leather0, 0.95);
    g.beginPath();
    g.ellipse(gp.x, gp.y, 6.2, 3.4, 0.15, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.7);
    g.lineWidth = 0.9;
    g.stroke();
    g.strokeStyle = rgba(C.amberPale, 0.35);
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(gp.x - 5, gp.y - 0.5);
    g.lineTo(gp.x + 5, gp.y + 0.5);
    g.stroke();
    g.restore();
  }

  drawChainring(g, bike, crank);

  // 近侧曲柄 + 踏板
  if (bike.bottomBracket && bike.pedalNear) {
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = rgba(C.leather0, 0.96);
    g.lineWidth = 3.8;
    g.beginPath();
    g.moveTo(bike.bottomBracket.x, bike.bottomBracket.y);
    g.lineTo(bike.pedalNear.x, bike.pedalNear.y);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.48);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  drawPedal(g, bike.pedalPlatformNear, false);

  // 车铃（黄铜小铃）：小巧的时代道具，不影响骨架
  if (bar && bar.length > 3) {
    const b = bar[3];
    g.save();
    g.fillStyle = rgba(C.gold, 0.88);
    g.beginPath();
    g.arc(b.x + 5, b.y - 4, 2.8, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.leather0, 0.8);
    g.lineWidth = 0.6;
    g.stroke();
    g.strokeStyle = rgba(C.goldDeep, 0.8);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(b.x + 7.5, b.y - 3);
    g.lineTo(b.x + 10.5, b.y - 7.5);
    g.stroke();
    g.restore();
  }
}

export {drawPedal};
