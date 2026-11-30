// S13 · 呐喊 —— 天空、漩涡、远山与远镇
//
// 静态底板：一次性画出血红/橘/硫黄的底色、1500 笔短排线与长撕带；
// 逐帧层：14 条流体长带 + 两个漩涡 + 尖叫辉光 + 3 只海鸥。
// 所有相位都是 localT / dist 的解析函数；随机只来自固定种子 hashUnit。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {
  TAU, clamp, clamp01, lerp, rgba, smoothstep01, skyFlowAngle,
  wavyRingPoints, tracePolyline, hillTopY,
} from './geo.js';
import {paintAt, paintArc, paintDot, paintStroke, fillPoly, strokePoly, hatchPoly, dryBrushLine} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/sky/' + salt, i, k);
const SKY_BOTTOM = 566;

const BANDS = Object.freeze([
  Object.freeze({y: 24, w: 20, dark: C.sky0, mid: C.sky1, hi: C.sky2, amp: 8, k: 0.0041, sp: 0.9}),
  Object.freeze({y: 58, w: 17, dark: C.sky1, mid: C.sky2, hi: C.sky3, amp: 10, k: 0.0035, sp: -0.8}),
  Object.freeze({y: 94, w: 21, dark: C.sky2, mid: C.sky3, hi: C.sky4, amp: 12, k: 0.0048, sp: 1.1}),
  Object.freeze({y: 132, w: 15, dark: C.sky2, mid: C.sky3, hi: C.sky5, amp: 13, k: 0.0039, sp: -1.2}),
  Object.freeze({y: 174, w: 19, dark: C.sky3, mid: C.sky4, hi: C.sky5, amp: 15, k: 0.0044, sp: 1.0}),
  Object.freeze({y: 218, w: 13, dark: C.violet0, mid: C.sky4, hi: C.sky6, amp: 16, k: 0.0052, sp: -0.9}),
  Object.freeze({y: 262, w: 18, dark: C.sky3, mid: C.sky5, hi: C.sky7, amp: 17, k: 0.0037, sp: 1.3}),
  Object.freeze({y: 308, w: 14, dark: C.violet1, mid: C.sky5, hi: C.sky7, amp: 18, k: 0.0047, sp: -1.1}),
  Object.freeze({y: 352, w: 20, dark: C.sky4, mid: C.sky6, hi: C.sky8, amp: 18, k: 0.0042, sp: 1.15}),
  Object.freeze({y: 398, w: 13, dark: C.violet0, mid: C.sky6, hi: C.sky8, amp: 16, k: 0.0053, sp: -0.7}),
  Object.freeze({y: 438, w: 17, dark: C.sky5, mid: C.sky7, hi: C.sky9, amp: 15, k: 0.0036, sp: 1.25}),
  Object.freeze({y: 476, w: 22, dark: C.teal0, mid: C.sky7, hi: C.sky9, amp: 13, k: 0.0046, sp: -1.0}),
  Object.freeze({y: 512, w: 15, dark: C.sky7, mid: C.sky8, hi: C.sky9, amp: 11, k: 0.0055, sp: 1.05}),
  Object.freeze({y: 545, w: 19, dark: C.sky8, mid: C.sky9, hi: C.cream, amp: 8, k: 0.0061, sp: -0.8}),
]);

// ---------------------------------------------------------------------------
// 静态底板
// ---------------------------------------------------------------------------
function paintSkyGradient(g) {
  const gr = g.createLinearGradient(0, 0, 0, 590);
  gr.addColorStop(0, C.sky0);
  gr.addColorStop(0.12, C.sky1);
  gr.addColorStop(0.28, C.sky2);
  gr.addColorStop(0.44, C.sky4);
  gr.addColorStop(0.60, C.sky5);
  gr.addColorStop(0.75, C.sky7);
  gr.addColorStop(0.88, C.sky8);
  gr.addColorStop(1, C.sky9);
  g.fillStyle = gr;
  g.fillRect(0, 0, PLAN.width, 600);
}

function paintBroadTears(g) {
  // 30 条又长又宽的撕带：让底色不是平滑渐变，而是"被扯开的颜料"。
  for (let i = 0; i < 34; i++) {
    const y = 18 + 528 * Math.pow(H('tear-y', i, 0), 0.86);
    const x = -60 + 1620 * H('tear-x', i, 1);
    const len = 220 + 720 * H('tear-l', i, 2);
    const a = -0.05 + 0.10 * (H('tear-a', i, 3) - 0.5);
    const color = i % 5 === 0 ? C.violet1 : i % 5 === 1 ? C.sky4 : i % 5 === 2 ? C.sky6 : i % 5 === 3 ? C.sky8 : C.sky3;
    paintAt(g, x, y, a, len, (H('tear-b', i, 4) - 0.5) * 18, 18 + 30 * H('tear-w', i, 5),
      color, null, 0.10 + 0.14 * H('tear-o', i, 6));
  }
}

function paintSkyHatch(g) {
  const colors = [C.sky1, C.sky2, C.sky3, C.sky4, C.sky5, C.sky6, C.sky7, C.sky8, C.sky9, C.violet1, C.teal0];
  for (let i = 0; i < 1650; i++) {
    const x = -24 + (PLAN.width + 48) * H('x', i, 0);
    const y = 6 + 548 * Math.pow(H('y', i, 1), 1.08);
    const flow = skyFlowAngle(x, y, 0);
    const a = flow + (H('ang', i, 2) - 0.5) * 0.72;
    const len = 12 + 76 * Math.pow(H('len', i, 3), 1.35);
    const w = 1.6 + 7.4 * H('w', i, 4);
    const tone = clamp01(y / 560 + (H('tone', i, 5) - 0.5) * 0.42);
    const idx = Math.min(colors.length - 1, Math.max(0, Math.round(tone * (colors.length - 1))));
    const col = colors[idx];
    paintAt(g, x, y, a, len, (H('bend', i, 6) - 0.5) * 8, w, col,
      H('hi', i, 7) > 0.76 ? C.cream : null, 0.10 + 0.34 * H('alpha', i, 8));
  }
  // 长绸带：沿着流场串 5 笔，形成连续的"河"。
  for (let i = 0; i < 130; i++) {
    const x0 = -20 + 1540 * H('rib-x', i, 0);
    const y0 = 16 + 530 * H('rib-y', i, 1);
    const a0 = skyFlowAngle(x0, y0, 0) + (H('rib-a', i, 2) - 0.5) * 0.4;
    let x = x0;
    let y = y0;
    for (let k = 0; k < 5; k++) {
      const a = a0 + (H('rib-j', i, k + 10) - 0.5) * 0.5;
      const len = 34 + 58 * H('rib-l', i, k + 3);
      paintAt(g, x, y, a, len, (H('rib-b', i, k + 4) - 0.5) * 7, 3 + 6 * H('rib-w', i, k + 5),
        i % 4 === 0 ? C.sky9 : i % 4 === 1 ? C.sky6 : i % 4 === 2 ? C.sky4 : C.violet1,
        null, 0.12 + 0.2 * H('rib-o', i, k + 6));
      x += Math.cos(a) * len * 0.8;
      y += Math.sin(a) * len * 0.8;
    }
  }
}

export function paintSkyBase(g) {
  g.save();
  paintSkyGradient(g);
  paintBroadTears(g);
  paintSkyHatch(g);
  // 纸纹（只在天空区域；整块的细纹由 plate 的前景层统一罩）。
  for (let i = 0; i < 900; i++) {
    const x = PLAN.width * H('grain-x', i, 0);
    const y = 560 * H('grain-y', i, 1);
    paintDot(g, x, y, 0.5 + 1.1 * H('grain-r', i, 2),
      i % 3 === 0 ? C.cream : i % 3 === 1 ? C.sky0 : C.sky5, 0.018 + 0.028 * H('grain-o', i, 3));
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 逐帧：流体长带
// ---------------------------------------------------------------------------
function ribbonPoints(band, localT, scream, dist, i) {
  const pts = [];
  const phase = localT * (0.38 + 0.06 * (i % 4)) + dist * 0.0023;
  const amp = band.amp * (0.72 + 0.55 * scream) * (1 + 0.14 * Math.sin(localT * 0.7 + i));
  for (let x = -40; x <= PLAN.width + 40; x += 34) {
    const y = band.y +
      amp * Math.sin(x * band.k + phase * band.sp + i * 0.73) +
      amp * 0.42 * Math.sin(x * band.k * 2.37 - phase * 0.61 + i * 1.9) +
      amp * 0.16 * Math.sin(x * 0.031 + localT * 2.2 + i);
    pts.push({x, y});
  }
  return pts;
}

function drawRibbon(g, pts, width, color, alpha) {
  g.globalAlpha = clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (!tracePolyline(g, pts, false)) return;
  g.stroke();
  g.globalAlpha = 1;
}

function drawBands(g, localT, scream, dist) {
  for (let i = 0; i < BANDS.length; i++) {
    const b = BANDS[i];
    const pts = ribbonPoints(b, localT, scream, dist, i);
    drawRibbon(g, pts, b.w * 1.75, b.dark, 0.30 + 0.18 * scream);
    drawRibbon(g, pts, b.w, b.mid, 0.42 + 0.20 * scream);
    // 亮脊：整体上移 2 个单位的一条细带。
    const hi = pts.map((p) => ({x: p.x, y: p.y - 2.1 - (i % 3) * 0.6}));
    drawRibbon(g, hi, Math.max(1.2, b.w * 0.19), b.hi, 0.32 + 0.26 * scream);
    // 每带 3 笔撕裂短笔（固定位置，随局部相位扭动）。
    for (let k = 0; k < 3; k++) {
      const u = (k + 0.35 + 0.3 * H('band-u', i, k)) / 3;
      const p = pts[Math.min(pts.length - 1, Math.floor(u * pts.length))];
      const a = -0.25 + 0.7 * H('band-a', i, k) + 0.08 * Math.sin(localT * 2.4 + k);
      paintAt(g, p.x, p.y - 3, a, 16 + 32 * H('band-l', i, k), (H('band-b', i, k) - 0.5) * 8,
        2.2 + 2.6 * scream, i % 3 === 0 ? C.cream : b.hi, null, 0.22 + 0.3 * scream);
    }
  }
}

// ---------------------------------------------------------------------------
// 逐帧：漩涡
// ---------------------------------------------------------------------------
function drawVortex(g, cx, cy, R, phase, scream, dir, localT) {
  const pulse = 1 + 0.06 * scream * Math.sin(localT * 3.2);
  // 暗底
  g.globalAlpha = 0.26;
  g.fillStyle = C.violet0;
  g.beginPath();
  g.ellipse(cx, cy, R * 1.04 * pulse, R * 0.86 * pulse, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  // 9 圈等相位环
  for (let k = 1; k <= 9; k++) {
    const r = (R * k) / 9 * (1 + 0.03 * Math.sin(k * 1.7 + phase * dir));
    const pts = wavyRingPoints(cx, cy, r, {
      n: 44, amp: 2.4 + 3.8 * scream + k * 0.25, phase: phase * dir + k * 0.62, harmonic: 3 + (k % 2),
    });
    const col = k % 3 === 0 ? C.sky9 : k % 3 === 1 ? C.violet2 : C.sky6;
    strokePoly(g, pts, 2.2 + (k % 4) * 1.1 + 1.2 * scream, col, 0.30 + 0.10 * (k % 3) + 0.16 * scream, true);
  }
  // 三条螺旋臂
  for (let arm = 0; arm < 3; arm++) {
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const u = k / 28;
      const r = R * (0.13 + 0.83 * u);
      const a = phase * dir * 1.25 + arm * (TAU / 3) + u * 3.55 * dir;
      pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.92});
    }
    strokePoly(g, pts, 2.0 + 1.6 * scream, arm === 0 ? C.cream : C.sky7, 0.34 + 0.2 * scream, false);
    dryBrushLine(g, pts, {color: C.sky9, width: 1.2, alpha: 0.24 + 0.2 * scream, seed: 'vortex-dry' + arm, every: 4});
  }
  // 眼心：一小块冷紫 + 一枚黄点
  g.globalAlpha = 0.5;
  g.fillStyle = C.violet0;
  g.beginPath();
  g.ellipse(cx, cy, R * 0.19, R * 0.15, phase * 0.2, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  paintDot(g, cx + Math.cos(phase) * 3.2, cy + Math.sin(phase) * 2.3, 3.2 + 1.2 * scream, C.cream, 0.65);
}

function drawBirds(g, localT, scream) {
  const base = [
    {x: 196, y: 112, s: 1.0},
    {x: 242, y: 92, s: 0.72},
    {x: 286, y: 126, s: 0.55},
  ];
  for (let i = 0; i < base.length; i++) {
    const b = base[i];
    const flap = 0.35 + 0.3 * Math.sin(localT * 5.4 + i * 1.7);
    const x = b.x + localT * (2.2 + i * 0.3) + scream * 4 * Math.sin(i + localT);
    const y = b.y + 2.4 * Math.sin(localT * 1.3 + i);
    const w = 9 * b.s;
    g.globalAlpha = 0.72;
    g.strokeStyle = C.violet0;
    g.lineWidth = 2.2 * b.s;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - w, y + 2 * flap);
    g.quadraticCurveTo(x - w * 0.45, y - 3.2 * flap, x, y);
    g.quadraticCurveTo(x + w * 0.45, y - 3.2 * flap, x + w, y + 2 * flap);
    g.stroke();
    g.globalAlpha = 1;
  }
}

export function drawSkyLive(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const dist = Number.isFinite(ctx?.dist) ? ctx.dist : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  const phase = localT * 0.55 + dist * 0.0028;
  g.save();
  g.beginPath();
  g.rect(-8, -8, PLAN.width + 16, 574);
  g.clip();
  drawBands(g, localT, scream, dist);
  // 尖叫时天空的暖光（低透明，避免塑料渐变感）。
  if (scream > 0.01) {
    const gr = g.createRadialGradient(PLAN.vortexA.x - 60, PLAN.vortexA.y + 10, 20, PLAN.vortexA.x, PLAN.vortexA.y, 520);
    gr.addColorStop(0, rgba(C.sky9, 0.20 * scream));
    gr.addColorStop(0.45, rgba(C.sky6, 0.10 * scream));
    gr.addColorStop(1, rgba(C.sky3, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, PLAN.width, 566);
  }
  drawVortex(g, PLAN.vortexA.x, PLAN.vortexA.y, PLAN.vortexA.r, phase + 1.1, scream, 1, localT);
  drawVortex(g, PLAN.vortexB.x, PLAN.vortexB.y, PLAN.vortexB.r, phase * 1.35 - 0.4, scream, -1, localT + 2.0);
  drawBirds(g, localT, scream);
  g.restore();
}

// ---------------------------------------------------------------------------
// 远山 / 远镇 / 树（逐帧静态几何；很便宜）
// ---------------------------------------------------------------------------
function hillPoly(offset, bottom = 660) {
  const pts = [];
  for (let x = -50; x <= PLAN.width + 50; x += 18) {
    pts.push({x, y: hillTopY(x) + offset});
  }
  pts.push({x: PLAN.width + 50, y: bottom});
  pts.push({x: -50, y: bottom});
  return pts;
}

function drawTown(g) {
  // 远镇：教堂尖塔 + 低矮房屋 + 一点窗火；不画真实地标。
  const baseY = 544;
  for (let i = 0; i < 16; i++) {
    const x = 928 + i * 18 + (H('town-x', i, 0) - 0.5) * 6;
    const w = 8 + 7 * H('town-w', i, 1);
    const h = 8 + 19 * H('town-h', i, 2);
    const y = baseY - h + 4 * Math.sin(x / 44);
    g.globalAlpha = 0.92;
    g.fillStyle = C.town;
    g.fillRect(x, y, w, h + 14);
    if (H('town-lit', i, 3) > 0.48) {
      paintDot(g, x + w * 0.42, y + h * 0.5, 0.9, C.window, 0.55 + 0.3 * H('town-l', i, 4));
    }
    g.globalAlpha = 1;
  }
  // 教堂：瘦高塔身 + 尖顶 + 小十字（无宗教实指，只是峡湾小镇剪影）。
  const cx = 1038;
  g.globalAlpha = 0.94;
  g.fillStyle = C.town;
  g.fillRect(cx, 500, 12, 52);
  g.beginPath();
  g.moveTo(cx - 4, 502);
  g.lineTo(cx + 6, 472);
  g.lineTo(cx + 16, 502);
  g.closePath();
  g.fill();
  paintStroke(g, cx + 6, 466, cx + 6, 476, 1.6, C.town, 0.9);
  paintStroke(g, cx + 2, 470, cx + 10, 470, 1.4, C.town, 0.9);
  g.globalAlpha = 1;
}

function drawTrees(g) {
  const xs = [92, 148, 620, 676, 726, 780, 846, 890, 1258, 1306, 1364, 1420];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const h = 18 + 26 * H('tree-h', i, 0);
    const y = hillTopY(x) + 4;
    paintAt(g, x, y, -Math.PI / 2, h, (H('tree-b', i, 1) - 0.5) * 3, 2.4 + 1.8 * H('tree-w', i, 2),
      i % 2 ? C.tree : C.hill0, null, 0.65);
    for (let k = 0; k < 3; k++) {
      paintAt(g, x + (H('tree-sx', i, k) - 0.5) * 8, y - h * (0.4 + 0.2 * k), -0.9 + 0.5 * H('tree-sa', i, k),
        8 + 8 * H('tree-sl', i, k), 1.2, 1.2 + 1.3 * H('tree-sw', i, k), C.tree, null, 0.45);
    }
  }
}

export function drawHillsAndTown(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  g.save();
  const far = hillPoly(0, 660);
  fillPoly(g, far, C.hill0, 0.98);
  hatchPoly(g, far, {
    colors: [C.hill0, C.hill1, C.hill2], seed: SEED + '/hill-hatch', step: 18,
    angle: -0.12, angleJitter: 0.5, length: [26, 70], width: [2, 6], alpha: 0.34,
    toneFn: (u, v) => 0.25 + 0.55 * (1 - v) + 0.12 * Math.sin(u * 9 + localT * 0.6),
  });
  // 近岸的一条更暗的山脊（压在水线上）。
  const near = [];
  for (let x = -50; x <= PLAN.width + 50; x += 22) {
    near.push({x, y: hillTopY(x) + 16 + 4 * Math.sin(x / 57 + 0.6)});
  }
  near.push({x: PLAN.width + 50, y: 700});
  near.push({x: -50, y: 700});
  fillPoly(g, near, C.hill0, 0.55);
  drawTrees(g);
  drawTown(g);
  // 山脊上的一道烟黄色边光（尖叫时更亮）。
  const rim = [];
  for (let x = -30; x <= PLAN.width + 30; x += 20) rim.push({x, y: hillTopY(x) + 2});
  strokePoly(g, rim, 1.4 + 1.6 * scream, C.reflect2, 0.16 + 0.3 * scream, false);
  g.restore();
}

export default {paintSkyBase, drawSkyLive, drawHillsAndTown};
