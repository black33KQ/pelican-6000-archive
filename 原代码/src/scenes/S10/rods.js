// S10 · 三根细竹操纵杆（cempurit / tuding）与达朗的手。
//
// 杆从傀儡的头、近翅、髋部垂下，在左下方汇成一束，握在一只柔和的皮影大手里。
// 杆先画、手再画、傀儡最后画：杆被身体/车轮遮住，手握住杆，傀儡压在手前面。
import {
  C, TAU, clamp, clamp01, lerp, rgba,
} from './palette.js';
import {
  gestureEnvelope, handAlpha, handCurl, thumbUp,
} from './motion.js';
import {bambooRod, pin} from './fx.js';

function rodSpecs(pose, ctx, q, env) {
  const p = pose?.pelican;
  if (!p?.hip || !p?.head || !p?.wingNear?.wrist) return null;
  const ground = Number.isFinite(ctx?.groundY) ? ctx.groundY : 840;
  const t = Number.isFinite(q) ? q : 0;
  const sway = env * (3.2 * Math.sin(t * 2.15) + 1.4 * Math.sin(t * 5.3 + 0.8));
  const sway2 = env * (2.4 * Math.sin(t * 2.15 + 1.7) + 1.0 * Math.sin(t * 4.1));
  const hub = {x: p.hip.x - 208 + sway, y: ground + 15};
  return [
    {
      id: 0,
      top: {x: p.hip.x - 16, y: p.hip.y + 5},
      base: {x: hub.x, y: hub.y},
      width: 3.6,
      bend: 6 + sway2,
    },
    {
      id: 1,
      top: {x: p.wingNear.wrist.x - 3, y: p.wingNear.wrist.y + 3},
      base: {x: hub.x + 34 + sway2, y: hub.y + 2},
      width: 2.9,
      bend: -8 + sway2,
    },
    {
      id: 2,
      top: {x: p.head.x - (p.head.r ?? 14) * 0.68, y: p.head.y + 1},
      base: {x: hub.x + 15 - sway2, y: hub.y - 1},
      width: 2.7,
      bend: 4 + sway2 * 0.5,
    },
  ];
}

function drawFerrule(g, base, alpha) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = rgba(C.leather0, 0.9);
  g.beginPath();
  g.ellipse(base.x, base.y - 1, 4.4, 3.0, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.62);
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = rgba(C.amberPale, 0.35);
  g.beginPath();
  g.ellipse(base.x, base.y - 2, 2.0, 1.2, 0, 0, TAU);
  g.fill();
  g.restore();
}

export function drawRods(g, pose, ctx, q, env) {
  const specs = rodSpecs(pose, ctx, q, env);
  if (!specs) return;
  for (const s of specs) {
    bambooRod(g, s.top, s.base, s.bend, s.width, 0.95);
    drawFerrule(g, s.base, 0.9);
    // 杆顶的皮革套环（被傀儡遮住大半，只在关节附近露一点）
    g.save();
    g.strokeStyle = rgba(C.leather0, 0.85);
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(s.top.x, s.top.y, 4.2, 0, TAU);
    g.stroke();
    g.restore();
  }
}

/** 四根手指 + 拇指的柔和影子；指节用 10 fps 的微动。 */
function drawHandShape(g, x, y, alpha, t, thumb) {
  const curl = handCurl(t);
  const lift = thumb;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = rgba(C.shadow, 0.64);
  g.strokeStyle = rgba(C.amberPale, 0.10);
  g.lineWidth = 1.2;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // 手腕：向下渐隐到台面以下
  const wrist = g.createLinearGradient(x, y + 48, x - 44, 1010);
  wrist.addColorStop(0, rgba(C.shadow, 0.62));
  wrist.addColorStop(0.7, rgba(C.shadow, 0.34));
  wrist.addColorStop(1, rgba(C.shadow, 0));
  g.fillStyle = wrist;
  g.beginPath();
  g.moveTo(x - 20, y + 40);
  g.quadraticCurveTo(x - 38, y + 96, x - 54, 1006);
  g.lineTo(x - 6, 1006);
  g.quadraticCurveTo(x + 6, y + 90, x + 24, y + 38);
  g.closePath();
  g.fill();

  // 手掌：一个结实的掌背
  g.fillStyle = rgba(C.shadow, 0.66);
  g.beginPath();
  g.ellipse(x + 8, y + 24, 30, 40, -0.12, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.amberPale, 0.12);
  g.stroke();

  // 四根手指：从掌右手边绕出来，扣住杆束
  const fingers = [
    {yy: -10, len: 24, w: 12.0, curl: 0.55},
    {yy: 3, len: 27, w: 13.0, curl: 0.78},
    {yy: 16, len: 25, w: 12.2, curl: 0.96},
    {yy: 28, len: 21, w: 10.6, curl: 1.05},
  ];
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const c = curl * f.curl;
    const x0 = x + 24;
    const x1 = x + 40;
    const y0 = y + f.yy;
    const y1 = y0 + 2 + c * 2;
    const x2 = x - 4;
    const y2 = y0 + 10 + c * 3;
    g.strokeStyle = rgba(C.shadow, 0.66);
    g.lineWidth = f.w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x1, y1, x2, y2);
    g.stroke();
    // 指尖的暗芯
    g.strokeStyle = rgba(C.leather0, 0.35);
    g.lineWidth = f.w * 0.4;
    g.beginPath();
    g.moveTo(x0 + 3, y0 + 1);
    g.quadraticCurveTo(x1 - 2, y1 + 1, x2, y2 + 1);
    g.stroke();
  }

  // 拇指：竖起来时是一个明确的"赞"
  if (lift < 0.98) {
    g.save();
    g.globalAlpha = alpha * (1 - lift);
    g.strokeStyle = rgba(C.shadow, 0.66);
    g.lineWidth = 18;
    g.beginPath();
    g.moveTo(x + 8, y - 12);
    g.quadraticCurveTo(x - 10, y - 2, x - 6, y + 14);
    g.stroke();
    g.restore();
  }
  if (lift > 0.02) {
    g.save();
    g.globalAlpha = alpha * lift;
    g.strokeStyle = rgba(C.shadow, 0.68);
    g.lineWidth = 19;
    g.beginPath();
    g.moveTo(x + 8, y - 10);
    g.quadraticCurveTo(x + 4, y - 34, x + 20, y - 46);
    g.lineTo(x + 22, y - 58);
    g.stroke();
    // 拇指尖的圆头
    g.fillStyle = rgba(C.shadow, 0.68);
    g.beginPath();
    g.arc(x + 22, y - 58, 9.5, 0, TAU);
    g.fill();
    g.restore();
  }

  // 腕上的铜环/木珠：傀儡师的操纵环
  g.globalAlpha = alpha * 0.6;
  g.strokeStyle = rgba(C.goldDeep, 0.7);
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(x - 30, y + 86, 8, 2.4, 0.25, 0, TAU);
  g.stroke();
  g.restore();
}

export function drawDalangHand(g, pose, ctx, q, env) {
  const alpha = handAlpha(ctx?.localX, ctx?.localT);
  if (alpha <= 0.012) return;
  const specs = rodSpecs(pose, ctx, q, env);
  if (!specs) return;
  const t = Number.isFinite(q) ? q : 0;
  const hub = specs[0].base;
  const bob = Math.sin(t * 2.3) * 1.4;
  const x = hub.x + 18;
  const y = hub.y - 34 + bob;
  drawHandShape(g, x, y, alpha, t, thumbUp(ctx?.localT));
  // 掌心压住杆束的暗部
  g.save();
  g.globalAlpha = alpha * 0.5;
  g.fillStyle = rgba(C.shadow, 0.4);
  g.beginPath();
  g.ellipse(x + 27, y + 16, 8, 12, -0.2, 0, TAU);
  g.fill();
  g.restore();
  // 手腕末端的一枚木珠/铜环（让它看起来像"傀儡师的手"而不是一团影子）
  g.save();
  g.globalAlpha = alpha * 0.55;
  g.strokeStyle = rgba(C.goldDeep, 0.7);
  g.lineWidth = 1.0;
  g.beginPath();
  g.ellipse(x - 40, y + 108, 7, 2.2, 0.25, 0, TAU);
  g.stroke();
  g.restore();
}

export {rodSpecs};