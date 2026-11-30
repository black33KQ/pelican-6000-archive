// S13 · 呐喊 —— 桥上那个"呐喊者"（被鹈鹕的叫声吓到的路人）
//
// 这是本块的第二主角，也是梗的核心：它一开始保持《呐喊》里经典的抱颊/O 嘴，
// 当鹈鹕逼近并尖叫时，双手从脸颊滑到耳朵、身体后仰、嘴张得更大——"呐喊者"
// 变成了"被喊声吓到的人"。所有反应都是 localT 与骑手 localX 的解析函数。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {
  TAU, clamp01, lerp, clamp, smoothstep01, rotateAround, wavyRingPoints, tracePolyline,
  groundYAt, figurePanicAt, screamAt,
} from './geo.js';
import {paintAt, paintArc, paintDot, paintStroke, fillPoly, strokePoly, hatchPoly, roughOutline, dryBrushLine} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/figure/' + salt, i, k);

function groundAt(ctx, x) {
  return typeof ctx?.groundYAt === 'function' ? ctx.groundYAt(x) : groundYAt(x);
}

/** 小工具：围绕髋部旋转（后仰）后平移到版块坐标。 */
function makeTransform(x0, feetY, lean) {
  const hip = {x: x0, y: feetY - 120};
  return (p) => rotateAround({x: x0 + p.x, y: feetY + p.y}, hip, lean);
}

// ---------------------------------------------------------------------------
// 光晕：一圈圈橙黄/暗红的"噪音"轮廓
// ---------------------------------------------------------------------------
function drawAura(g, T, scream, panic, localT) {
  const head = T({x: 2, y: -286});
  const n = 7;
  for (let k = 0; k < n; k++) {
    const r = 58 + k * 23 + 10 * scream + 3 * Math.sin(localT * 1.4 + k);
    const pts = wavyRingPoints(head.x, head.y + 18, r, {
      n: 38, amp: 4.2 + 5.0 * panic + 1.6 * scream, phase: k * 0.7 + localT * 0.55, harmonic: 4 + (k % 2),
    });
    const col = k % 3 === 0 ? C.aura2 : k % 3 === 1 ? C.aura1 : C.aura0;
    strokePoly(g, pts, 1.4 + 1.8 * panic, col, 0.12 + 0.28 * panic + 0.08 * scream, true);
    if (k % 3 === 0) {
      const dark = pts.map((q) => ({x: q.x + 1.8, y: q.y + 2.2}));
      strokePoly(g, dark, 0.9, C.figBody0, 0.35 * panic + 0.08, true);
    }
  }
  // 头顶外的一圈短笔，像被声浪掀起的头发/蒸汽。
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI + (Math.PI * i) / 25;
    const r = 80 + 30 * H('tuft-r', i, 0) + 16 * scream;
    const x = head.x + Math.cos(a) * r;
    const y = head.y + Math.sin(a) * r * 1.05 + 12;
    paintAt(g, x, y, a + Math.PI / 2 + 0.5 * Math.sin(localT * 2 + i), 12 + 22 * H('tuft-l', i, 1),
      2.4 * Math.sin(i + localT), 1.3 + 2.0 * H('tuft-w', i, 2),
      i % 3 === 0 ? C.aura2 : i % 3 === 1 ? C.aura1 : C.aura0, null, 0.18 + 0.34 * panic);
  }
}

// ---------------------------------------------------------------------------
// 长袍
// ---------------------------------------------------------------------------
function robeOutline(T, localT, scream, panic) {
  const hem = 4 + 6 * scream;
  const flutter = 4 + 6 * panic;
  const pts = [
    {x: -40, y: -254}, {x: -18, y: -264}, {x: 16, y: -262}, {x: 46, y: -248},
    {x: 60, y: -214}, {x: 74, y: -152}, {x: 84, y: -72},
    {x: 90 + flutter * Math.sin(localT * 2.1 + 0.4), y: -6 + hem * Math.sin(localT * 3.1)},
    {x: 62, y: 2 + hem * 0.6}, {x: 30, y: 6}, {x: 2, y: 3},
    {x: -28, y: 6}, {x: -60, y: 2 + hem * 0.5},
    {x: -88 - flutter * Math.sin(localT * 2.4 + 1.3), y: -8 - hem * 0.8 * Math.sin(localT * 2.7)},
    {x: -82, y: -72}, {x: -68, y: -152}, {x: -54, y: -214},
  ];
  return pts.map(T);
}

function drawRobe(g, T, localT, scream, panic) {
  const body = robeOutline(T, localT, scream, panic);
  fillPoly(g, body, C.figBody1, 1);
  hatchPoly(g, body, {
    colors: [C.figBody0, C.figBody1, C.figBody2, C.figBodyHi], seed: SEED + '/robe', step: 10,
    angle: 1.35, angleJitter: 0.5, length: [18, 46], width: [2, 5.6], alpha: 0.42,
    toneFn: (u, v) => 0.14 + 0.34 * (1 - v) + 0.20 * Math.abs(u - 0.5) + 0.08 * Math.sin(u * 13 + localT),
  });
  // 袍褶：沿身体竖向的粗笔
  for (let i = 0; i < 16; i++) {
    const u = (i + 0.5) / 16;
    const x = lerp(-74, 74, u);
    const top = -242 + 12 * Math.abs(u - 0.5) * 3;
    const a = T({x, y: top});
    const b = T({x: x * 1.16 + 6 * Math.sin(localT + i), y: -8});
    paintAt(g, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), Math.hypot(b.x - a.x, b.y - a.y) * (0.72 + 0.22 * H('fold-l', i, 0)),
      (H('fold-b', i, 1) - 0.5) * 8, 2.0 + 3.4 * H('fold-w', i, 2),
      i % 3 === 0 ? C.figBodyHi : i % 3 === 1 ? C.figBody0 : C.figBody2, null, 0.26 + 0.22 * H('fold-o', i, 3));
  }
  roughOutline(g, body, {color: C.figBody0, width: 3.2, alpha: 0.88, seed: SEED + '/robe-line', amp: 2.8, step: 2, passes: 2});
  // 左侧的冷蓝边光（天空/水面反光）
  for (let k = 2; k < body.length - 2; k += 5) {
    if (body[k].x > body[k - 1].x) continue;
    const a = body[k - 1];
    const b = body[k + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    paintAt(g, body[k].x + 1.2, body[k].y, ang, 9, 1.2, 1.4, C.figBodyHi, null, 0.28);
  }
}

// ---------------------------------------------------------------------------
// 头 / 脸
// ---------------------------------------------------------------------------
function drawHead(g, T, localT, scream, panic) {
  const center = T({x: 2 + 2 * Math.sin(panic * 2.1), y: -284 - 2 * panic});
  const tilt = -0.10 * panic + 0.02 * Math.sin(localT * 0.8);
  g.save();
  g.translate(center.x, center.y);
  g.rotate(tilt);

  // 脖子（压在长袍与头之间，避免下巴悬空）
  g.globalAlpha = 0.95;
  g.fillStyle = C.face0;
  g.beginPath();
  g.moveTo(-24, 30);
  g.quadraticCurveTo(-20, 78, 0, 92);
  g.quadraticCurveTo(20, 78, 25, 30);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
  g.globalAlpha = 0.6;
  g.strokeStyle = C.figBody0;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-24, 30);
  g.quadraticCurveTo(-22, 76, 0, 92);
  g.quadraticCurveTo(22, 76, 25, 30);
  g.stroke();
  g.globalAlpha = 1;
  // 颈部的暖光/暗面 / 下巴投影
  paintAt(g, -13, 58, 1.2, 28, 1, 4.6, C.face1, null, 0.45);
  paintAt(g, 14, 58, 1.95, 26, -1, 3.8, C.face2, null, 0.45);
  paintAt(g, 0, 38, 0.02, 22, 0, 4.0, C.face2, null, 0.28);

  // 颅骨形：上宽下窄、下巴尖，颧骨略突。
  const head = [
    {x: -31, y: -52}, {x: -12, y: -68}, {x: 12, y: -68}, {x: 33, y: -53},
    {x: 43, y: -26}, {x: 41, y: 8}, {x: 32, y: 36}, {x: 20, y: 59},
    {x: 3, y: 72}, {x: -13, y: 66}, {x: -29, y: 47}, {x: -38, y: 20},
    {x: -41, y: -8},
  ];
  fillPoly(g, head, C.face0, 1);
  hatchPoly(g, head, {
    colors: [C.face2, C.face0, C.face1, C.faceHi], seed: SEED + '/face', step: 7,
    angle: 1.5, angleJitter: 0.4, length: [12, 36], width: [1.8, 4.8], alpha: 0.5,
    toneFn: (u, v) => 0.20 + 0.48 * (1 - v) + 0.10 * Math.sin(u * 9),
  });
  roughOutline(g, head, {color: C.figBody0, width: 2.8, alpha: 0.8, seed: SEED + '/face-line', amp: 1.8, step: 2, passes: 2});

  // 左暗右暖的面部体积：让脸不是一张平涂的椭圆。
  paintAt(g, -31, 6, 1.35, 60, 3, 13, C.face2, null, 0.30);
  paintAt(g, 30, 8, 1.55, 52, -3, 10, C.faceHi, null, 0.24);
  paintAt(g, -10, 58, 0.3, 22, 2, 5.0, C.face2, null, 0.32);

  // 太阳穴/颧骨的阴影
  paintAt(g, -28, 10, 1.25, 34, 2, 3.6, C.face2, null, 0.32);
  paintAt(g, 29, 10, 1.9, 34, -2, 3.6, C.face2, null, 0.32);
  paintAt(g, -8, 48, 0.2, 22, -2, 2.0, C.face2, null, 0.28);

  // 空洞眼窝：大而深，瞳孔偏向骑手（画面左侧）。
  const eyeShift = -2.8 - 2.4 * panic;
  for (const s of [-1, 1]) {
    const ex = s * 17;
    const ey = -10;
    g.globalAlpha = 0.96;
    g.fillStyle = C.socket;
    g.beginPath();
    g.ellipse(ex, ey, 12.2, 16.0, s * 0.10, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    paintDot(g, ex + eyeShift * 0.35, ey + 1.5, 5.4, C.eyeWhite, 0.66);
    paintDot(g, ex + eyeShift, ey + 1.8, 2.5, C.pupil, 0.95);
    paintDot(g, ex + eyeShift - 1.0, ey + 0.6, 0.85, C.faceHi, 0.95);
    // 眼下的沟
    paintAt(g, ex - 7, ey + 19, 0.06, 16, -1.2, 1.2, C.face2, null, 0.5);
    // 上眼睑的一道暗边 + 焦虑的眉毛
    paintArc(g, ex, ey, 13, 3.35, 5.95, 1.6, C.figBody0, 0.55);
    paintAt(g, ex - 9, ey - 18, s < 0 ? -0.28 : 0.42, 18, s * 2.2, 2.4, C.figBody0, null, 0.6);
  }
  // 长鼻：一条向下弯的粗线 + 鼻翼 + 侧影
  paintStroke(g, 1, -2, -3, 22, 2.4, C.face2, 0.9);
  paintStroke(g, -3, 22, 5, 27, 1.6, C.face2, 0.65);
  paintAt(g, -5.5, 12, 1.35, 20, 1.2, 2.2, C.face2, null, 0.30);
  paintDot(g, -4.2, 24.5, 1.5, C.face2, 0.6);

  // 嘴：从 O 到更大的 O；panic 时张到极限。填深红口腔 + 黑边 + 一点舌根。
  const mouthRy = 9.5 + 17 * panic + 2.4 * scream * Math.sin(localT * 4.6);
  const mouthRx = 10.5 + 5.0 * panic;
  const my = 40;
  g.globalAlpha = 0.98;
  g.fillStyle = C.mouthIn;
  g.beginPath();
  g.ellipse(0, my, mouthRx, mouthRy, 0.02, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.globalAlpha = 0.8;
  g.strokeStyle = C.figBody0;
  g.lineWidth = 2.4;
  g.beginPath();
  g.ellipse(0, my, mouthRx + 1.6, mouthRy + 1.6, 0.02, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
  g.globalAlpha = 0.55;
  g.fillStyle = C.tongueFig;
  g.beginPath();
  g.ellipse(0, my + mouthRy * 0.42, mouthRx * 0.60, mouthRy * 0.34, 0.01, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  // 法令纹
  paintAt(g, -mouthRx - 5, my - 4, 1.2, 13, 1, 1.2, C.face2, null, 0.5);
  paintAt(g, mouthRx + 5, my - 4, 1.94, 13, -1, 1.2, C.face2, null, 0.5);

  // 额头的三道焦虑纹
  for (let k = 0; k < 3; k++) {
    paintAt(g, -18 + k * 4, -46 + k * 4.5, 0.08, 27 - k * 3, 2.2, 1.05, C.face2, null, 0.34 + 0.1 * panic);
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 手臂（袖子）/ 手（在头之后画，保证抱颊/捂耳看得见）
// ---------------------------------------------------------------------------
function armAnchors(T, panic) {
  // 双手先停在脸颊（经典抱颊），panic 过门槛后才滑到耳朵——"被吓到"的动作。
  const handT = smoothstep01((panic - 0.25) / 0.65);
  const handX = lerp(31, 44, handT);
  const handY = lerp(-248, -300, handT);
  const elbowX = lerp(64, 88, handT);
  const elbowY = lerp(-244, -268, handT);
  return [
    {s: -1, sh: T({x: -43, y: -238}), el: T({x: -elbowX, y: elbowY}), ha: T({x: -handX, y: handY})},
    {s: 1, sh: T({x: 43, y: -238}), el: T({x: elbowX, y: elbowY}), ha: T({x: handX, y: handY})},
  ];
}

function drawArms(g, T, panic) {
  const arms = armAnchors(T, panic);
  for (const a of arms) {
    // 袖子：深色描边 + 两段锥形笔，肘部略粗
    const a1 = Math.atan2(a.el.y - a.sh.y, a.el.x - a.sh.x);
    const l1 = Math.hypot(a.el.x - a.sh.x, a.el.y - a.sh.y) * 1.04;
    const a2 = Math.atan2(a.ha.y - a.el.y, a.ha.x - a.el.x);
    const l2 = Math.hypot(a.ha.x - a.el.x, a.ha.y - a.el.y) * 1.03;
    paintAt(g, a.sh.x, a.sh.y, a1, l1, 0, 21.0, C.figBody0, null, 0.85);
    paintAt(g, a.sh.x, a.sh.y, a1, l1, 0, 17.5, C.figBody1, null, 0.98);
    paintAt(g, a.el.x, a.el.y, a2, l2, 0, 17.0, C.figBody0, null, 0.8);
    paintAt(g, a.el.x, a.el.y, a2, l2, 0, 13.5, C.figBody2, null, 0.98);
    // 袖口的浅色翻边
    paintAt(g, lerp(a.el.x, a.ha.x, 0.82), lerp(a.el.y, a.ha.y, 0.82), a2 + Math.PI / 2,
      8, 0, 3.0, C.figBodyHi, null, 0.55);
    // 袖口 / 肘部亮褶
    paintAt(g, lerp(a.el.x, a.ha.x, 0.15), lerp(a.el.y, a.ha.y, 0.15),
      Math.atan2(a.ha.y - a.el.y, a.ha.x - a.el.x), 10, 0, 2.6, C.figBodyHi, null, 0.45);
    paintAt(g, a.el.x, a.el.y, Math.atan2(a.el.y - a.sh.y, a.el.x - a.sh.x) + 0.6, 12, 1, 2.0, C.figBody0, null, 0.4);
    // 肩头的冷蓝边光
    paintAt(g, a.sh.x - a.s * 3, a.sh.y + 2, a.s < 0 ? -1.1 : -2.0, 12, 1, 1.6, C.figBodyHi, null, 0.35);
  }
}

function drawHands(g, T, panic) {
  const arms = armAnchors(T, panic);
  for (const a of arms) {
    const hx = a.ha.x;
    const hy = a.ha.y;
    // 手掌：先在脸上压一块暗影，再叠苍白手掌，保证"手在脸上"而不是一对耳朵
    paintDot(g, hx + 1.8 * a.s, hy + 2.8, 14.0, C.face2, 0.38);
    g.save();
    g.translate(hx, hy);
    g.rotate(a.s * (0.16 + 0.10 * panic));
    g.globalAlpha = 1;
    g.fillStyle = C.face0;
    g.beginPath();
    g.ellipse(0, 0, 13.6, 15.8, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 0.85;
    g.strokeStyle = C.figBody0;
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(0, 0, 13.6, 15.8, 0, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
    // 掌心亮 + 指根阴影
    paintDot(g, -1.6 * a.s, -3.0, 4.8, C.faceHi, 0.55);
    paintAt(g, -6 * a.s, 4, 1.2, 10, 0, 2.2, C.face2, null, 0.30);
    // 4 根手指：朝上、略向内/外张开；panic 时张开更大
    for (let f = 0; f < 4; f++) {
      const spread = (f - 1.5) * (0.16 + 0.08 * panic) * a.s;
      const ang = -Math.PI / 2 + spread - 0.10 * a.s;
      const bx = (f - 1.5) * 4.6 * a.s;
      const by = -10.4 - Math.abs(f - 1.5) * 0.9;
      // 指缝暗影 + 苍白手指
      paintAt(g, bx, by + 1.4, ang, 17.0 - Math.abs(f - 1.5) * 2.0, a.s * 0.8, 4.6,
        C.figBody0, null, 0.65);
      paintAt(g, bx, by, ang, 16.0 - Math.abs(f - 1.5) * 1.9, a.s * 0.8, 3.5,
        f % 2 ? C.face1 : C.face0, C.faceHi, 0.96);
    }
    // 拇指：压向脸颊/耳前
    paintAt(g, -9 * a.s, 1.5, -0.55 * a.s + (a.s > 0 ? Math.PI : 0), 9.5, a.s * 1.2, 2.8, C.face0, C.faceHi, 0.95);
    // 手指投在脸上的阴影
    paintAt(g, 4 * a.s, -2, 1.25, 8, 0, 1.6, C.face2, null, 0.35);
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 完整呐喊者
// ---------------------------------------------------------------------------
export function drawScreamFigure(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const riderX = Number.isFinite(ctx?.localX) ? ctx.localX : 0;
  const scream = screamAt(localT);
  const panic = figurePanicAt(localT, riderX);
  const x0 = PLAN.figure.x;
  const feetY = groundAt(ctx, x0);
  const lean = 0.13 * panic;
  const T = makeTransform(x0, feetY, lean);

  g.save();
  // 脚下阴影
  g.globalAlpha = 0.35;
  g.fillStyle = C.figShadow;
  g.beginPath();
  g.ellipse(x0 + 3 * panic, feetY + 1, 70, 9, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    paintAt(g, x0 - 66 + i * 11, feetY + 1, (H('shadow-a', i, 0) - 0.5) * 0.14,
      14 + 22 * H('shadow-l', i, 1), 0, 2.4, C.figShadow, null, 0.22);
  }

  drawAura(g, T, scream, panic, localT);
  drawRobe(g, T, localT, scream, panic);
  drawArms(g, T, panic);
  drawHead(g, T, localT, scream, panic);
  drawHands(g, T, panic);

  // 袍子下摆被声浪掀起的几笔干刷
  if (scream > 0.2) {
    for (let i = 0; i < 8; i++) {
      const p = T({x: -84 + i * 24, y: -2});
      paintAt(g, p.x, p.y, 0.05 + 0.3 * Math.sin(localT * 2 + i), 12 + 18 * scream,
        4 * Math.sin(i), 1.6, i % 2 ? C.figBody2 : C.aura1, null, 0.30 * scream);
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 两个背身小人（对比：一个回头、一个继续走）
// ---------------------------------------------------------------------------
function drawWalker(g, x, feetY, scale, hat, ctx, panic, localT) {
  const s = scale;
  g.save();
  // 身体：一个窄长的深色斗篷
  const body = [
    {x: x - 18 * s, y: feetY - 128 * s},
    {x: x - 9 * s, y: feetY - 150 * s},
    {x: x + 10 * s, y: feetY - 150 * s},
    {x: x + 19 * s, y: feetY - 128 * s},
    {x: x + 23 * s, y: feetY - 18 * s},
    {x: x + 12 * s, y: feetY + 2},
    {x: x - 11 * s, y: feetY + 2},
    {x: x - 23 * s, y: feetY - 18 * s},
  ];
  fillPoly(g, body, C.figBody0, 0.94);
  paintAt(g, x - 13 * s, feetY - 120 * s, Math.PI / 2, 100 * s, 0, 2.4 * s, C.figBody2, null, 0.45);
  // 腿
  paintStroke(g, x - 7 * s, feetY - 10, x - 8 * s, feetY + 1, 3.2 * s, C.figBody0, 0.9);
  paintStroke(g, x + 7 * s, feetY - 10, x + 9 * s, feetY + 1, 3.2 * s, C.figBody0, 0.9);
  // 头（背向）
  const turn = hat ? clamp01((panic - 0.35) / 0.5) : 0;
  const hx = x + 2 * s + turn * 5 * s;
  const hy = feetY - 163 * s;
  paintDot(g, hx, hy, 12 * s, C.figBody0, 1);
  if (hat) {
    g.globalAlpha = 0.95;
    g.fillStyle = C.figBody0;
    g.fillRect(hx - 11 * s, hy - 22 * s, 22 * s, 15 * s);
    g.globalAlpha = 1;
    paintStroke(g, hx - 16 * s, hy - 7 * s, hx + 16 * s, hy - 7 * s, 2.4 * s, C.figBody0, 0.9);
    paintStroke(g, hx - 10 * s, hy - 13 * s, hx + 10 * s, hy - 13 * s, 1.2 * s, C.railGlow, 0.35);
  } else {
    paintAt(g, hx, hy - 7 * s, 0.2, 18 * s, 6 * s, 15 * s, C.figBody1, null, 0.9);
  }
  if (turn > 0.4) {
    paintDot(g, hx - 6 * s, hy + 1 * s, 4.6 * s, C.face0, 0.9);
    paintDot(g, hx - 7.6 * s, hy + 0.4 * s, 1.2 * s, C.socket, 0.95);
  }
  // 手里的伞/手杖
  paintStroke(g, x + 24 * s, feetY - 8, x + 27 * s, feetY - 118 * s, 1.4 * s, C.figBody0, 0.75);
  g.restore();
}

export function drawWalkers(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const riderX = Number.isFinite(ctx?.localX) ? ctx.localX : 0;
  const panic = figurePanicAt(localT, riderX);
  for (const w of PLAN.walkers) {
    drawWalker(g, w.x, groundAt(ctx, w.x), w.scale, w.hat, ctx, panic, localT);
  }
}

export default {drawScreamFigure, drawWalkers};
