// S13 · 呐喊 —— 深靛紫峡湾（静态底 + 逐帧流纹/碎反射）
//
// 水面被压成三条冷色带：靠近岸线的蓝绿、主水体的靛紫、前景的近黑紫。
// 血红天空的反射不是镜像，而是被撕成横向碎片的暖色短笔——这是表现主义
// 而不是写实倒影的关键。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {
  TAU, clamp01, lerp, rgba, waterFlowAngle, wavyRingPoints, tracePolyline, hillTopY,
} from './geo.js';
import {paintAt, paintArc, paintDot, paintStroke, fillPoly, strokePoly, dryBrushLine} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/water/' + salt, i, k);
const WATER_TOP = 558;
const WATER_BOTTOM = 842;

// ---------------------------------------------------------------------------
// 静态底板
// ---------------------------------------------------------------------------
function paintWaterGradient(g) {
  const gr = g.createLinearGradient(0, WATER_TOP, 0, WATER_BOTTOM);
  gr.addColorStop(0, C.water4);
  gr.addColorStop(0.10, C.water2);
  gr.addColorStop(0.38, C.water3);
  gr.addColorStop(0.66, C.water1);
  gr.addColorStop(1, C.water0);
  // 水面的顶边跟着远山山脊走，避免一条横贯画面的硬直线。
  g.beginPath();
  g.moveTo(-60, hillTopY(-60) + 7);
  for (let x = -48; x <= PLAN.width + 60; x += 12) g.lineTo(x, hillTopY(x) + 7);
  g.lineTo(PLAN.width + 60, WATER_BOTTOM + 6);
  g.lineTo(-60, WATER_BOTTOM + 6);
  g.closePath();
  g.fillStyle = gr;
  g.fill();
}

function paintWaterHatch(g) {
  for (let i = 0; i < 1250; i++) {
    const x = -30 + 1560 * H('x', i, 0);
    const y = WATER_TOP + 4 + 278 * Math.pow(H('y', i, 1), 1.12);
    const a = waterFlowAngle(x, y, 0) + (H('a', i, 2) - 0.5) * 0.85;
    const len = 10 + 78 * Math.pow(H('l', i, 3), 1.3);
    const w = 1.2 + 5.6 * H('w', i, 4);
    const depth = clamp01((y - WATER_TOP) / 280);
    const warm = H('warm', i, 5) < 0.30 * (1 - depth) + 0.05;
    const col = warm
      ? (i % 3 === 0 ? C.reflect1 : i % 3 === 1 ? C.reflect2 : C.reflect3)
      : (i % 4 === 0 ? C.water4 : i % 4 === 1 ? C.water3 : i % 4 === 2 ? C.water2 : C.water1);
    paintAt(g, x, y, a, len, (H('b', i, 6) - 0.5) * 6, w, col, H('hi', i, 7) > 0.82 ? C.waterHi : null,
      0.08 + 0.30 * H('o', i, 8));
  }
}

function paintReflections(g) {
  for (let i = 0; i < 110; i++) {
    const x = -20 + 1540 * H('rx', i, 0);
    const y = WATER_TOP + 8 + 220 * Math.pow(H('ry', i, 1), 1.2);
    const len = 16 + 120 * H('rl', i, 2);
    const thick = 1.2 + 3.8 * H('rw', i, 3);
    const warm = H('rwarm', i, 4) < 0.62;
    const col = warm
      ? (i % 3 === 0 ? C.reflect0 : i % 3 === 1 ? C.reflect1 : C.reflect2)
      : (i % 2 ? C.waterHi : C.water4);
    paintAt(g, x, y, (H('ra', i, 5) - 0.5) * 0.10, len, (H('rb', i, 6) - 0.5) * 3.2,
      thick, col, null, 0.12 + 0.34 * H('ro', i, 7) * (1 - (y - WATER_TOP) / 320));
  }
}

function paintCurrents(g) {
  const centers = [
    {x: 640, y: 708, r: 200, dir: 1},
    {x: 1138, y: 690, r: 156, dir: -1},
    {x: 286, y: 748, r: 118, dir: 1},
  ];
  for (const c of centers) {
    for (let k = 1; k <= 7; k++) {
      const pts = wavyRingPoints(c.x, c.y, (c.r * k) / 7, {
        n: 40, amp: 2.3 + k * 0.4, phase: k * 0.8 * c.dir, harmonic: 3 + (k % 2),
      });
      strokePoly(g, pts, 1.2 + (k % 3) * 0.9, k % 2 ? C.waterHi : C.violet2, 0.10 + 0.06 * (k % 3), true);
    }
  }
}

export function paintWaterBase(g) {
  g.save();
  paintWaterGradient(g);
  paintWaterHatch(g);
  paintReflections(g);
  paintCurrents(g);
  // 岸线附近的一条冷亮边（水与山的交界）。
  for (let i = 0; i < 70; i++) {
    const x = -20 + 1540 * H('shore-x', i, 0);
    paintAt(g, x, WATER_TOP + 3 + 7 * H('shore-y', i, 1), -0.02 + 0.04 * H('shore-a', i, 2),
      12 + 42 * H('shore-l', i, 3), 0, 1.2 + 1.8 * H('shore-w', i, 4),
      i % 3 ? C.waterHi : C.reflect3, null, 0.16 + 0.18 * H('shore-o', i, 5));
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 逐帧流纹
// ---------------------------------------------------------------------------
function drawCurrentRibbon(g, pts, width, color, alpha) {
  g.globalAlpha = clamp01(alpha);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (!tracePolyline(g, pts, false)) return;
  g.stroke();
  g.globalAlpha = 1;
}

export function drawWaterLive(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const dist = Number.isFinite(ctx?.dist) ? ctx.dist : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  const phase = localT * 0.72 + dist * 0.0041;
  g.save();
  g.beginPath();
  g.rect(-8, WATER_TOP + 1, PLAN.width + 16, 284);
  g.clip();
  // 18 条长流纹
  for (let i = 0; i < 18; i++) {
    const baseY = WATER_TOP + 14 + (275 * i) / 17 + 8 * Math.sin(i * 1.3);
    const amp = (2.2 + 2.4 * (i % 4)) * (1 + 0.55 * scream);
    const pts = [];
    for (let x = -40; x <= PLAN.width + 40; x += 46) {
      const y = baseY + amp * Math.sin(x * (0.006 + 0.0012 * (i % 3)) + phase * (i % 2 ? -1 : 1) + i) +
        amp * 0.4 * Math.sin(x * 0.017 - phase * 0.7 + i * 2.2);
      pts.push({x, y});
    }
    const dark = i % 4 === 0 ? C.violet1 : i % 4 === 1 ? C.water0 : i % 4 === 2 ? C.water3 : C.water1;
    drawCurrentRibbon(g, pts, 5 + 4 * (i % 3), dark, 0.14 + 0.08 * (i % 4));
    if (i % 3 === 0) {
      const hi = pts.map((p) => ({x: p.x, y: p.y - 1.5}));
      drawCurrentRibbon(g, hi, 1.4, i % 2 ? C.waterHi : C.reflect3, 0.18 + 0.2 * scream);
    }
  }
  // 30 笔横向碎反射（随 localT 漂移）
  for (let i = 0; i < 30; i++) {
    const y = WATER_TOP + 16 + 226 * Math.pow(H('live-ry', i, 0), 1.15);
    const drift = 16 * Math.sin(localT * 0.9 + i * 1.7) + (dist * 0.03) % 40;
    const x = ((H('live-rx', i, 1) * 1560 + drift + 1600) % 1600) - 50;
    const len = 18 + 96 * H('live-rl', i, 2);
    const a = (H('live-ra', i, 3) - 0.5) * 0.08;
    paintAt(g, x, y, a, len, (H('live-rb', i, 4) - 0.5) * 2.4, 1.5 + 3.4 * H('live-rw', i, 5),
      i % 3 === 0 ? C.reflect2 : i % 3 === 1 ? C.reflect1 : C.reflect0, null,
      0.16 + 0.26 * scream + 0.1 * H('live-ro', i, 6));
  }
  // 三个漩涡的动画臂
  const spots = [
    {x: 640, y: 708, r: 190, dir: 1},
    {x: 1138, y: 690, r: 145, dir: -1},
    {x: 286, y: 748, r: 104, dir: 1},
  ];
  for (let s = 0; s < spots.length; s++) {
    const q = spots[s];
    for (let arm = 0; arm < 2; arm++) {
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const u = k / 20;
        const a = phase * 0.9 * q.dir + arm * Math.PI + u * 2.8 * q.dir + s;
        const r = q.r * (0.12 + 0.82 * u);
        pts.push({x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r * 0.30});
      }
      strokePoly(g, pts, 1.6 + 1.4 * scream, s % 2 ? C.waterHi : C.reflect2, 0.16 + 0.18 * scream, false);
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 逐帧：汽船 / 白帆（画在 rail 之前，属于中景）
// ---------------------------------------------------------------------------
export function drawBoats(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  const bob = 1.6 * Math.sin(localT * 1.15 + 0.4);
  const B = PLAN.boat;
  g.save();
  // 船体
  const hull = [
    {x: B.x - 52, y: B.y + 2 + bob},
    {x: B.x + 46, y: B.y - 2 + bob},
    {x: B.x + 34, y: B.y + 15 + bob},
    {x: B.x - 38, y: B.y + 17 + bob},
  ];
  fillPoly(g, hull, C.deck0, 0.96);
  strokePoly(g, hull, 2.4, C.railHi, 0.72, true);
  // 船舱与烟囱
  g.globalAlpha = 0.95;
  g.fillStyle = C.cream;
  g.fillRect(B.x - 24, B.y - 16 + bob, 46, 15);
  g.globalAlpha = 1;
  paintStroke(g, B.x - 24, B.y - 1 + bob, B.x + 22, B.y - 1 + bob, 1.2, C.deck0, 0.7);
  g.globalAlpha = 0.95;
  g.fillStyle = C.reflect0;
  g.fillRect(B.x - 4, B.y - 34 + bob, 9, 19);
  g.globalAlpha = 1;
  paintDot(g, B.x + 0.5, B.y - 36 + bob, 2.2, C.deck0, 0.85);
  // 烟：三团向上漂的灰色笔触，随 localT 与尖叫改变速度。
  for (let k = 0; k < 4; k++) {
    const u = (localT * 0.13 + k * 0.26) % 1;
    const x = B.x + 2 + u * (18 + 20 * scream) + Math.sin(u * 5 + k) * 5;
    const y = B.y - 38 + bob - u * (34 + 26 * scream);
    paintAt(g, x, y, -1.35 + 0.5 * Math.sin(u * 6 + k), 10 + 16 * u, 3 * Math.sin(u * 4 + k),
      4 + 5 * u, k % 2 ? C.waterHi : C.violet2, null, 0.18 * (1 - u * 0.6));
  }
  // 白帆
  const S = PLAN.sail;
  const bob2 = 1.2 * Math.sin(localT * 1.4 + 2.1);
  g.globalAlpha = 0.9;
  g.strokeStyle = C.cream;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(S.x, S.y + 18 + bob2);
  g.lineTo(S.x, S.y - 42 + bob2);
  g.stroke();
  g.globalAlpha = 1;
  fillPoly(g, [
    {x: S.x + 1, y: S.y - 40 + bob2},
    {x: S.x + 30, y: S.y + 4 + bob2},
    {x: S.x + 1, y: S.y + 8 + bob2},
  ], C.cream, 0.82);
  fillPoly(g, [
    {x: S.x - 1, y: S.y - 31 + bob2},
    {x: S.x - 23, y: S.y + 3 + bob2},
    {x: S.x - 1, y: S.y + 6 + bob2},
  ], C.waterHi, 0.55);
  paintStroke(g, S.x - 28, S.y + 15 + bob2, S.x + 32, S.y + 15 + bob2, 3.2, C.deck0, 0.9);
  g.restore();
}

export default {paintWaterBase, drawWaterLive, drawBoats};
