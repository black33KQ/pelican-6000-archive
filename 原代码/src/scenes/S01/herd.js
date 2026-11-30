// S01 · 动态层的岩画牧群、牧人与小鸟。
//
// 牛在 bovine.js（一体剪影 + 琴形角）；本文件负责牧群编排、牧人反应与
// 从牛背飞向太阳的小鸟。所有运动只由 localT / localX 决定。
import {GROUND_Y} from '../../kit/constants.js';
import {PIG, ROCK, BEATS, LAYOUT, SEED} from './palette.js';
import {TAU, brushLine, brushStroke, clamp01, daub, dot, smoothClosed, smoothstep01, withPaint} from './brushes.js';
import {drawBovine, alertFor} from './bovine.js';
import {groundYAt} from './terrain.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

/** 牧人：圆头、白袍、红描、持杖；第 2 拍抬手。 */
function drawHerder(g, localT) {
  const {x, h, tone} = LAYOUT.herder;
  const b = groundYAt(x);
  const ink = PIG.redDeep;
  const fill = tone === 'white' ? PIG.white : PIG.red;
  const headY = b - 0.88 * h;
  const look = smoothstep01((localT - 1.0) / 0.55);
  const raise = smoothstep01((localT - 2.0) / 0.4) * (1 - smoothstep01((localT - 5.0) / 0.7));

  daub(g, x, b + 2.5, 0.2 * h, 4.6, 0, 'herder/shadow', {color: PIG.umber, alpha: 0.16, wobble: 0.3});

  for (const side of [-1, 1]) {
    brushStroke(g, [
      {x: x + side * 0.06 * h, y: b - 0.26 * h},
      {x: x + side * 0.08 * h, y: b - 0.14 * h},
      {x: x + side * 0.1 * h, y: b - 0.01 * h},
    ], {w0: 0.07 * h, w1: 0.045 * h, color: ink, alpha: 0.82, blend: 'source-over', seed: 'herder/leg' + side, jitter: 0.12});
    daub(g, x + side * 0.1 * h, b - 1, 0.05 * h, 0.018 * h, 0, 'herder/foot' + side, {
      color: '#3A2A1E', alpha: 0.6, blend: 'multiply', wobble: 0.3,
    });
  }

  withPaint(g, {color: fill, alpha: 0.9, blend: 'source-over'}, (c) => {
    smoothClosed(c, [
      {x: x - 0.11 * h, y: headY + 0.12 * h},
      {x: x + 0.11 * h, y: headY + 0.12 * h},
      {x: x + 0.1 * h, y: b - 0.3 * h},
      {x: x + 0.15 * h, y: b - 0.16 * h},
      {x: x - 0.14 * h, y: b - 0.16 * h},
      {x: x - 0.09 * h, y: b - 0.3 * h},
    ]);
    c.fill();
  });
  withPaint(g, {color: ink, alpha: 0.36, blend: 'multiply'}, (c) => {
    smoothClosed(c, [
      {x: x - 0.11 * h, y: headY + 0.12 * h},
      {x: x + 0.11 * h, y: headY + 0.12 * h},
      {x: x + 0.1 * h, y: b - 0.3 * h},
      {x: x + 0.15 * h, y: b - 0.16 * h},
      {x: x - 0.14 * h, y: b - 0.16 * h},
      {x: x - 0.09 * h, y: b - 0.3 * h},
    ]);
    c.lineWidth = 2;
    c.stroke();
  });
  for (let i = 0; i < 4; i++) {
    dot(g, x + (i - 1.5) * 0.05 * h, b - 0.24 * h, 0.012 * h, ink, 0.42, 'multiply');
  }

  withPaint(g, {color: fill, alpha: 0.95, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.arc(x, headY, 0.125 * h, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: ink, alpha: 0.6, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(x, headY, 0.126 * h, Math.PI * 1.02, Math.PI * 1.98);
    c.lineWidth = Math.max(1.8, 0.014 * h);
    c.stroke();
  });
  // 眼：望向骑手（右侧）
  const eyeShift = 0.006 * h * look;
  dot(g, x - 0.037 * h + eyeShift, headY + 0.005 * h, 0.014 * h, PIG.charcoal, 0.82, 'source-over');
  dot(g, x + 0.037 * h + eyeShift, headY + 0.005 * h, 0.014 * h, PIG.charcoal, 0.82, 'source-over');
  brushLine(g, {x: x - 0.05 * h, y: headY + 0.035 * h}, {x: x + 0.05 * h, y: headY + 0.03 * h}, {
    w0: 0.008 * h, w1: 0.006 * h, color: ink, alpha: 0.5, seed: 'herder/mouth',
  });
  dot(g, x, headY - 0.12 * h, 0.026 * h, PIG.charcoal, 0.55, 'multiply');

  const shoulderY = headY + 0.13 * h;
  brushStroke(g, [
    {x: x - 0.09 * h, y: shoulderY},
    {x: x - 0.15 * h, y: shoulderY + 0.1 * h},
    {x: x - 0.12 * h, y: shoulderY + 0.2 * h},
  ], {w0: 0.05 * h, w1: 0.034 * h, color: fill, alpha: 0.92, blend: 'source-over', seed: 'herder/armL', jitter: 0.16});
  brushLine(g, {x: x - 0.13 * h, y: b - 0.02 * h}, {x: x - 0.1 * h, y: headY - 0.12 * h}, {
    w0: 0.014 * h, w1: 0.008 * h, color: PIG.umber, alpha: 0.7, seed: 'herder/staff', jitter: 0.12,
  });

  const r1 = {x: x + 0.09 * h, y: shoulderY};
  const r2 = {x: x + 0.11 * h + raise * 0.1 * h, y: shoulderY + 0.08 * h - raise * 0.12 * h};
  const r3 = {x: x + 0.13 * h + raise * 0.18 * h, y: shoulderY + 0.15 * h - raise * 0.26 * h};
  brushStroke(g, [r1, r2, r3], {
    w0: 0.05 * h, w1: 0.03 * h, color: fill, alpha: 0.92, blend: 'source-over',
    seed: 'herder/armR', jitter: 0.16,
  });
  dot(g, r3.x, r3.y, 0.026 * h, fill, 0.9, 'source-over');
  dot(g, r3.x, r3.y, 0.026 * h, ink, 0.4, 'multiply');
  if (raise > 0.02) {
    brushLine(g, {x: r3.x - 0.01 * h, y: r3.y + 0.05 * h}, {x: r3.x + 0.15 * h * raise, y: r3.y - 0.32 * h * raise}, {
      w0: 0.012 * h, w1: 0.007 * h, color: PIG.umber, alpha: 0.65 * raise, seed: 'herder/raiseStaff', jitter: 0.14,
    });
  }
}

/** 小鸟：牛背 → 太阳顶。 */
export function drawBird(g, localT) {
  const from = {x: 328, y: 684};
  const ctrl = {x: 618, y: 330};
  const to = {x: 700, y: 146};
  const u = smoothstep01((localT - BEATS.birdLaunch) / 1.3);
  const px = (1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * ctrl.x + u * u * to.x;
  const py = (1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * ctrl.y + u * u * to.y;
  const vx = 2 * (1 - u) * (ctrl.x - from.x) + 2 * u * (to.x - ctrl.x);
  const vy = 2 * (1 - u) * (ctrl.y - from.y) + 2 * u * (to.y - ctrl.y);
  const ang = Math.atan2(vy, vx);
  const flying = localT > BEATS.birdLaunch && localT < 3.95 ? 1 : 0;
  const flap = flying ? Math.sin((localT - BEATS.birdLaunch) * 26) : 0;
  const wing = flying ? 0.55 + 0.45 * flap : 0.08;

  g.save();
  g.translate(px, py);
  g.rotate(flying ? ang : -0.05);
  withPaint(g, {color: PIG.white, alpha: 0.9, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(0, 0, 14, 7.2, 0, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.5, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(0, 0, 14, 7.2, 0, 0, TAU);
    c.lineWidth = 2;
    c.stroke();
  });
  withPaint(g, {color: PIG.red, alpha: 0.66 * (flying ? 1 : 0.7), blend: 'multiply'}, (c) => {
    c.beginPath();
    c.moveTo(-2, -2);
    c.quadraticCurveTo(-22, -6 - wing * 18, -30, 3 - wing * 10);
    c.quadraticCurveTo(-16, 5, -2, 3);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(-2, 1);
    c.quadraticCurveTo(-20, 8 + wing * 12, -28, 2 + wing * 8);
    c.quadraticCurveTo(-15, 8, -2, 4);
    c.closePath();
    c.fill();
  });
  dot(g, 13, -3, 5.4, PIG.white, 0.95, 'source-over');
  dot(g, 13.5, -2.4, 2.0, PIG.charcoal, 0.8, 'multiply');
  withPaint(g, {color: PIG.yellow, alpha: 0.86, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.moveTo(17, -3.5);
    c.lineTo(25, -1.4);
    c.lineTo(17, 0.2);
    c.closePath();
    c.fill();
  });
  brushLine(g, {x: -13, y: 0}, {x: -24, y: -4}, {w0: 5, w1: 1.2, color: PIG.redDeep, alpha: 0.5, seed: 'bird/tail', jitter: 0.3});
  g.restore();
}

/** 动态层总入口：牧群 + 牧人 + 小鸟。 */
export function drawHerd(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : -5 + 188.75 * localT;
  for (const spec of LAYOUT.herd) {
    const alert = alertFor(spec, localX, localT);
    const follow = clamp01((localX - spec.x + 120) / 260) * 2 - 1;
    drawBovine(g, spec, alert, follow);
  }
  drawHerder(g, localT);
  drawBird(g, localT);
}

export default drawHerd;
