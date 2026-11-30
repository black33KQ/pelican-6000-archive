// S01 · 岩画画家：一个圆头、白袍、红描的塔西里人。
//
// 他是本块的"活人"：3.4 s 抬头看呆，笔停在半空；4.3 s 起凭手感把路过的
// 鹈鹕画下来；5.82 s 按下手印；6.2 s 才回头发现真鹈鹕就在身边；7.1 s 举笔致意。
// 身体前倾/回正、头部朝向、手臂 IK、笔尖位置全部由 localT 决定。
import {PIG, ROCK, LAYOUT, SEED} from './palette.js';
import {
  TAU, brushLine, brushStroke, clamp01, daub, dot, freeBlob, smoothClosed, smoothstep01,
  twoBone, window01, withPaint,
} from './brushes.js';
import {brushTipAt, glyphProgress} from './glyph.js';
import {hashUnit} from '../../kit/prng.js';

const P = LAYOUT.painter;
const BRUSH_LEN = 116;

function drawLimb(g, a, b, c, opts) {
  const {w0, w1, w2, color, ink, alpha, seed} = opts;
  brushStroke(g, [a, b, c], {w0: w0 + 5, w1: w1 + 4, color: ink, alpha: alpha * 0.55, blend: 'multiply', seed: seed + '/edge', jitter: 0.16});
  brushStroke(g, [a, b, c], {w0, w1, color, alpha: alpha * 0.94, blend: 'source-over', seed, jitter: 0.12});
  brushStroke(g, [b, c], {w0: w1, w1: w2, color: ink, alpha: alpha * 0.28, blend: 'multiply', seed: seed + '/shade', jitter: 0.2});
}

function drawProps(g, x, localT) {
  // 颜料贝壳：红赭
  withPaint(g, {color: PIG.kaolin, alpha: 0.82, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(x - 24, 812, 15, 8.5, -0.18, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.5, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(x - 24, 812, 15, 8.5, -0.18, 0, TAU);
    c.lineWidth = 1.6;
    c.stroke();
  });
  daub(g, x - 24, 810, 7.5, 3.4, -0.18, 'painter/redPigment', {
    color: PIG.red, alpha: 0.8, blend: 'source-over', wobble: 0.3,
  });
  // 白垩块
  daub(g, x + 12, 830, 9, 6, 0.2, 'painter/chalk', {
    color: PIG.white, alpha: 0.86, blend: 'source-over', wobble: 0.34,
  });
  dot(g, x + 10, 828, 2.4, PIG.whiteDeep, 0.5, 'multiply');
  // 黄赭小碟
  withPaint(g, {color: PIG.umber, alpha: 0.55, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(x + 46, 816, 12, 5.2, 0.08, 0, TAU);
    c.fill();
  });
  daub(g, x + 46, 814, 6.4, 2.4, 0, 'painter/yellowPigment', {
    color: PIG.yellow, alpha: 0.72, blend: 'source-over', wobble: 0.3,
  });
  // 笔束：三根细杆 + 红笔头
  for (let i = 0; i < 3; i++) {
    const bx = x + 28 + i * 7;
    const topX = bx - 12 - i * 3;
    brushLine(g, {x: bx, y: 836}, {x: topX, y: 780 - i * 8}, {
      w0: 2.2, w1: 1.2, color: PIG.umber, alpha: 0.66, seed: 'painter/brush' + i, jitter: 0.16,
    });
    daub(g, topX, 780 - i * 8, 2.6, 4.4, -0.3, 'painter/brushTip' + i, {
      color: i === 1 ? PIG.red : PIG.charcoal, alpha: 0.62, blend: 'multiply', wobble: 0.3,
    });
  }
  // 笔洗：一小涡带赭的水（岩壁凹处）
  withPaint(g, {color: PIG.red, alpha: 0.16, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(x + 62, 800, 13, 4.2, 0.05, 0, TAU);
    c.fill();
  });
}

export function drawPainter(g, localT) {
  const gp = glyphProgress(localT);
  const lean = gp.lean;
  const back = smoothstep01((localT - 6.05) / 0.55);
  const shift = P.lean * lean + back * 10 + smoothstep01((localT - 7.0) / 0.35) * 4;
  const x = P.x + shift;
  const hip = {x: P.x + shift * 0.55, y: P.hip - (lean + back) * 3};
  const shoulderY = P.shoulder - lean * 4 + back * 3;
  const head = {x: x + shift * 0.08, y: P.head - lean * 3 + back * 2 + Math.sin(localT * 1.1) * 0.7};
  const shoulderR = {x: x + 13, y: shoulderY};
  const shoulderL = {x: x - 13, y: shoulderY};

  // 落脚影
  daub(g, P.x, P.foot + 3, 34, 5.5, 0, 'painter/shadow', {
    color: PIG.umber, alpha: 0.2, blend: 'multiply', wobble: 0.3,
  });

  // 远侧腿（折在身下）
  drawLimb(g, {x: P.x - 10, y: hip.y + 4}, {x: P.x - 34, y: 814}, {x: P.x - 58, y: 836}, {
    w0: 13, w1: 10, w2: 6, color: PIG.white, ink: PIG.redDeep, alpha: 0.82, seed: 'painter/legFar',
  });
  daub(g, P.x - 60, 837, 8, 3.4, 0.1, 'painter/footFar', {color: PIG.white, alpha: 0.8, blend: 'source-over', wobble: 0.3});

  // 近侧腿（膝盖抬起）
  drawLimb(g, {x: P.x + 12, y: hip.y + 2}, {x: P.x + 38, y: 812}, {x: P.x + 58, y: 835}, {
    w0: 15, w1: 12, w2: 7, color: PIG.white, ink: PIG.redDeep, alpha: 0.9, seed: 'painter/legNear',
  });
  daub(g, P.x + 60, 836, 9, 3.6, -0.08, 'painter/footNear', {color: PIG.white, alpha: 0.9, blend: 'source-over', wobble: 0.28});
  dot(g, P.x + 38, 812, 4.2, PIG.redDeep, 0.5, 'multiply');

  // 远侧臂：托颜料贝壳
  const palette = {x: x - 38, y: 762};
  drawLimb(g, shoulderL, {x: x - 34, y: 730}, palette, {
    w0: 11, w1: 8, w2: 5, color: PIG.white, ink: PIG.redDeep, alpha: 0.8, seed: 'painter/armFar',
  });
  withPaint(g, {color: PIG.kaolin, alpha: 0.85, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(palette.x - 3, palette.y + 4, 15, 6.5, 0.16, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.42, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(palette.x - 3, palette.y + 4, 15, 6.5, 0.16, 0, TAU);
    c.lineWidth = 1.6;
    c.stroke();
  });
  daub(g, palette.x - 7, palette.y + 3, 5.5, 2.6, 0.16, 'painter/paletteRed', {
    color: PIG.red, alpha: 0.8, blend: 'source-over', wobble: 0.3,
  });
  dot(g, palette.x + 6, palette.y + 4, 2.2, PIG.yellow, 0.8, 'source-over');

  // 袍身
  withPaint(g, {color: PIG.white, alpha: 0.9, blend: 'source-over'}, (c) => {
    smoothClosed(c, [
      {x: shoulderL.x - 2, y: shoulderY - 2},
      {x: shoulderR.x + 2, y: shoulderY - 1},
      {x: hip.x + 24, y: hip.y + 12},
      {x: hip.x + 30, y: P.foot - 12},
      {x: hip.x - 28, y: P.foot - 10},
      {x: hip.x - 26, y: hip.y + 10},
    ]);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.55, blend: 'multiply'}, (c) => {
    smoothClosed(c, [
      {x: shoulderL.x - 2, y: shoulderY - 2},
      {x: shoulderR.x + 2, y: shoulderY - 1},
      {x: hip.x + 24, y: hip.y + 12},
      {x: hip.x + 30, y: P.foot - 12},
      {x: hip.x - 28, y: P.foot - 10},
      {x: hip.x - 26, y: hip.y + 10},
    ]);
    c.lineWidth = 2.2;
    c.stroke();
  });
  // 袍上的红赭腰带与点饰
  brushLine(g, {x: hip.x - 24, y: hip.y + 14}, {x: hip.x + 26, y: hip.y + 10}, {
    w0: 5, w1: 4, color: PIG.red, alpha: 0.52, blend: 'multiply', seed: 'painter/belt', jitter: 0.16,
  });
  for (let i = 0; i < 4; i++) {
    dot(g, hip.x - 15 + i * 11, hip.y + 28 + Math.sin(i) * 3, 2.0, PIG.redDeep, 0.4, 'multiply');
  }
  brushLine(g, {x: shoulderL.x + 6, y: shoulderY + 8}, {x: shoulderR.x - 4, y: shoulderY + 10}, {
    w0: 3.4, w1: 3, color: PIG.red, alpha: 0.4, blend: 'multiply', seed: 'painter/chest', jitter: 0.2,
  });

  // 头：圆头、正面眼、张口
  withPaint(g, {color: PIG.white, alpha: 0.96, blend: 'source-over'}, (c) => {
    freeBlob(c, head.x, head.y, P.headR, P.headR * 1.04, 0.02, 'painter/head', 0.035, 26);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.62, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(head.x, head.y, P.headR + 0.6, Math.PI * 1.02, Math.PI * 1.98);
    c.lineWidth = 2.4;
    c.stroke();
  });
  // 发髻 + 红赭额带
  daub(g, head.x + 1, head.y - P.headR - 4, 7, 4.6, 0.1, 'painter/topknot', {
    color: PIG.charcoalSoft, alpha: 0.5, blend: 'multiply', wobble: 0.3,
  });
  brushLine(g, {x: head.x - 15, y: head.y - 7}, {x: head.x + 15, y: head.y - 8.5}, {
    w0: 4.4, w1: 3.2, color: PIG.red, alpha: 0.58, blend: 'multiply', seed: 'painter/headband', jitter: 0.18,
  });
  // 视线：4.0 看左边的骑手；4.3–6.0 看画；6.2–7.0 看右边经过的骑手。
  const gazeLive = window01(localT, 3.2, 4.5);
  const gazeRight = window01(localT, 6.25, 7.15);
  const gazeLeft = window01(localT, 4.2, 6.15);
  const gx = -2.6 * gazeLive - 1.8 * gazeLeft + 2.8 * gazeRight;
  const gy = -1.2 * gazeLive - 1.8 * gazeLeft + 0.4 * gazeRight;
  dot(g, head.x - 7.2, head.y - 1.5, 2.7, PIG.charcoal, 0.9, 'source-over');
  dot(g, head.x + 7.2, head.y - 1.5, 2.7, PIG.charcoal, 0.9, 'source-over');
  dot(g, head.x - 7.2 + gx, head.y - 1.5 + gy, 1.0, '#FFFFFF', 0.55, 'source-over');
  dot(g, head.x + 7.2 + gx, head.y - 1.5 + gy, 1.0, '#FFFFFF', 0.55, 'source-over');
  // 鼻
  brushLine(g, {x: head.x, y: head.y - 0.5}, {x: head.x - 1.5, y: head.y + 5}, {
    w0: 1.4, w1: 1.0, color: PIG.umber, alpha: 0.4, seed: 'painter/nose', jitter: 0.15,
  });
  // 口：看呆时张开（O）
  const gasp = Math.max(window01(localT, 3.3, 4.45), window01(localT, 6.28, 6.95));
  if (gasp > 0.05) {
    withPaint(g, {color: PIG.umber, alpha: 0.55 * gasp, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(head.x, head.y + 11, 3.4, 4.2 * gasp + 1, 0, 0, TAU);
      c.fill();
    });
  } else {
    brushLine(g, {x: head.x - 4, y: head.y + 10}, {x: head.x + 4, y: head.y + 10}, {
      w0: 1.4, w1: 1.2, color: PIG.umber, alpha: 0.4, seed: 'painter/mouth', jitter: 0.2,
    });
  }

  // 近侧臂：握笔，跟随笔尖；4.0 s 定格时笔仍停在画上（不放下）。
  const tip = brushTipAt(localT);
  // 一条红赭额带，塔西里人物的标记。
  const active = tip.active;
  const hold = localT >= 3.86 && localT < 4.34;
  const useTip = active || hold;
  const brushLen = active ? BRUSH_LEN : hold ? 74 : 58;
  const dx = shoulderR.x - tip.x;
  const dy = shoulderR.y - tip.y;
  const dl = Math.hypot(dx, dy) || 1;
  let hand = {x: tip.x + (dx / dl) * brushLen, y: tip.y + (dy / dl) * brushLen};
  if (!useTip) {
    const restUp = smoothstep01((localT - 6.8) / 0.35);
    hand = {
      x: x + 26 + restUp * 12,
      y: 744 - restUp * 96 + Math.sin(localT * 1.3) * 0.8,
    };
  }
  const ik = twoBone(shoulderR, hand, 80, 74, 1);
  drawLimb(g, shoulderR, ik.elbow, ik.hand, {
    w0: 14, w1: 10.5, w2: 7, color: PIG.white, ink: PIG.redDeep, alpha: 0.95, seed: 'painter/armNear',
  });
  // 笔：从手到笔尖
  const bdx = tip.x - ik.hand.x;
  const bdy = tip.y - ik.hand.y;
  const bl = Math.hypot(bdx, bdy) || 1;
  const brushTip = useTip ? tip : {x: ik.hand.x + (bdx / bl) * 58, y: ik.hand.y + (bdy / bl) * 58};
  brushLine(g, ik.hand, brushTip, {
    w0: 3.2, w1: 2.2, color: PIG.charcoal, alpha: 0.78, seed: 'painter/brushStick', jitter: 0.12,
  });
  brushLine(g, ik.hand, {x: ik.hand.x + (bdx / bl) * 13, y: ik.hand.y + (bdy / bl) * 13}, {
    w0: 4.8, w1: 3.8, color: PIG.umber, alpha: 0.7, seed: 'painter/brushGrip', jitter: 0.2,
  });
  // 握笔的手：一颗清楚的白点 + 红边，别让笔杆吞掉手
  dot(g, ik.hand.x, ik.hand.y, 5.2, PIG.white, 0.96, 'source-over');
  dot(g, ik.hand.x, ik.hand.y, 5.2, PIG.redDeep, 0.42, 'multiply');
  dot(g, ik.hand.x + 1.2, ik.hand.y - 1.2, 2.2, PIG.kaolin, 0.7, 'source-over');
  const tipColor = tip.color === 'charcoal' ? PIG.charcoal : PIG.red;
  daub(g, brushTip.x, brushTip.y, 3.0, 5.6, Math.atan2(bdy, bdx) + Math.PI / 2, 'painter/bristles', {
    color: tipColor, alpha: useTip ? 0.82 : 0.5, blend: useTip ? 'source-over' : 'multiply', wobble: 0.36,
  });
  if (useTip) {
    dot(g, brushTip.x, brushTip.y, 1.6, tipColor, 0.6, 'multiply');
  }

  drawProps(g, P.x, localT);
}

export default drawPainter;
