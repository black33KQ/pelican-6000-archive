// S13 · 呐喊 —— 斜向木桥栏、水平桥面与「呐喊」木牌
//
// 关键空间约定（见 brief 与 02 文档 X1/X9）：
//   * 斜向桥栏是背景透视装饰，不是骑行道路；
//   * 骑行桥面始终横向贯通，顶边逐点调用 ctx.groundYAt（= 本块 groundYAt），
//     左右接缝区严格 840 / 斜率 0；
//   * 木牌「呐喊」是画面内唯一文字，挂在桥栏上，随 localT 轻摆。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {
  TAU, clamp01, groundYAt, railY, RAIL_ANGLE, signSwayAt, tracePolyline, lerp,
} from './geo.js';
import {
  paintAt, paintArc, paintDot, paintStroke, fillPoly, strokePoly, hatchPoly, dryBrushLine, roughGlyph,
} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/bridge/' + salt, i, k);

function groundAt(ctx, x) {
  return typeof ctx?.groundYAt === 'function' ? ctx.groundYAt(x) : groundYAt(x);
}

// ---------------------------------------------------------------------------
// 桥面（静态）
// ---------------------------------------------------------------------------
function deckPath(g, ctx, extra) {
  const pts = [];
  for (let x = -48; x <= PLAN.width + 48; x += 14) pts.push({x, y: groundAt(ctx, x) + extra});
  return pts;
}

function paintDeck(g, ctx) {
  // 深色底：从桥面顶边一直压到画布底。
  const top = [];
  for (let x = -48; x <= PLAN.width + 48; x += 12) top.push({x, y: groundAt(ctx, x) + 1});
  const poly = [...top, {x: PLAN.width + 48, y: PLAN.height + 10}, {x: -48, y: PLAN.height + 10}];
  fillPoly(g, poly, C.deck0, 1);

  // 6 层木板：每块板单独落笔，长度/厚薄/色阶都不同，避免"砖墙式"网格。
  const rows = [
    {o: 6, w: 25, c: C.deck3, alpha: 0.95},
    {o: 32, w: 26, c: C.deck2, alpha: 0.96},
    {o: 59, w: 28, c: C.deck2, alpha: 0.95},
    {o: 88, w: 30, c: C.deck1, alpha: 0.96},
    {o: 119, w: 32, c: C.deck1, alpha: 0.95},
    {o: 152, w: 36, c: C.deck0, alpha: 0.96},
  ];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    let x = -50 + 70 * H('plank-start', r, 0);
    let seg = 0;
    while (x < PLAN.width + 50) {
      const len = 168 + 268 * H('plank-len', r, seg);
      const x2 = x + len;
      const yA = groundAt(ctx, x) + row.o + (H('plank-y', r, seg) - 0.5) * 1.2;
      const yB = groundAt(ctx, x2) + row.o + (H('plank-y2', r, seg) - 0.5) * 1.2;
      const midY = (yA + yB) / 2 + 1.0;
      const warm = r < 2 && H('plank-warm', r, seg) > 0.90;
      g.globalAlpha = row.alpha;
      g.strokeStyle = warm ? C.deckHi : row.c;
      g.lineWidth = row.w * 0.92;
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x, yA);
      g.quadraticCurveTo((x + x2) / 2, midY, x2, yB);
      g.stroke();
      g.globalAlpha = 1;
      // 板端的深缝 + 钉子
      paintStroke(g, x2, yB - row.w * 0.42, x2 + (H('plank-seam', r, seg) - 0.5) * 3, yB + row.w * 0.42,
        1.1 + 0.8 * H('plank-seamw', r, seg), C.deck0, 0.45, 'butt');
      if (H('plank-nail', r, seg) > 0.42) {
        paintDot(g, x2 - 5, yB - row.w * 0.16, 1.0, C.nail, 0.7);
        paintDot(g, x2 - 5.4, yB - row.w * 0.20, 0.4, C.nailHi, 0.5);
      }
      // 木纹：沿板面两笔暖色干刷 + 偶尔一个节疤
      if (H('plank-grain', r, seg) > 0.34) {
        paintAt(g, x + len * (0.10 + 0.24 * H('plank-gu', r, seg)), yA - row.w * 0.14,
          0.006 + (H('plank-ga', r, seg) - 0.5) * 0.018, len * (0.44 + 0.30 * H('plank-gl', r, seg)),
          0.5, 1.0 + 1.8 * H('plank-gw', r, seg), r < 2 ? C.deckHi : C.deckWarm, null,
          0.08 + 0.12 * H('plank-go', r, seg));
      }
      if (H('plank-knot', r, seg) > 0.86) {
        const kx = x + len * (0.3 + 0.4 * H('plank-kx', r, seg));
        paintDot(g, kx, yA + 2, 1.6 + 2.0 * H('plank-kr', r, seg), C.deck0, 0.45);
        paintDot(g, kx - 0.6, yA + 1.2, 0.7, C.deckHi, 0.35);
      }
      x = x2 + 1 + 3 * H('plank-gap', r, seg);
      seg++;
    }
  }
  // 桥面顶边的暖色高光 + 深色压边
  const edge = [];
  for (let x = -48; x <= PLAN.width + 48; x += 18) edge.push({x, y: groundAt(ctx, x) + 1});
  strokePoly(g, edge, 5.4, C.deck0, 0.95, false);
  const rim = edge.map((p) => ({x: p.x, y: p.y - 2.1}));
  strokePoly(g, rim, 1.6, C.deckWarm, 0.55, false);
  const rimHi = edge.map((p) => ({x: p.x, y: p.y - 3.2}));
  strokePoly(g, rimHi, 0.8, C.reflect3, 0.38, false);
  // 桥面下方一条冷紫影，避免整块变"平涂巧克力"。
  const shade = edge.map((p) => ({x: p.x, y: p.y + 10}));
  strokePoly(g, shade, 2.6, C.violet1, 0.22, false);
}

// ---------------------------------------------------------------------------
// 桥栏（静态）
// ---------------------------------------------------------------------------
function railLine(g, offset, width, color, alpha) {
  const pts = [];
  for (let x = PLAN.rail.x0 - 40; x <= PLAN.rail.x1 + 40; x += 26) {
    pts.push({x, y: railY(x) + offset + 1.1 * Math.sin(x * 0.013 + offset * 0.2)});
  }
  strokePoly(g, pts, width, color, alpha, false);
  return pts;
}

function paintRail(g) {
  // 栏杆后的暗影，让斜线从天空/水面里"拔"出来。
  const shadow = [];
  for (let x = PLAN.rail.x0 - 40; x <= PLAN.rail.x1 + 40; x += 30) shadow.push({x, y: railY(x) + 18});
  strokePoly(g, shadow, 18, C.rail0, 0.28, false);

  // 双横杆：底暗、身、亮边。
  railLine(g, 0, 16, C.rail0, 0.92);
  railLine(g, 0, 11, C.rail1, 0.96);
  railLine(g, -3.2, 2.2, C.railHi, 0.62);
  railLine(g, -5.0, 0.9, C.railGlow, 0.42);
  railLine(g, PLAN.rail.gap, 10, C.rail0, 0.9);
  railLine(g, PLAN.rail.gap, 6.5, C.rail2, 0.92);
  railLine(g, PLAN.rail.gap - 2.2, 1.3, C.railHi, 0.45);

  // 立柱：沿斜线每隔 116 单位；上端接横杆，下端 78 单位。
  for (let x = PLAN.rail.x0 + 40; x <= PLAN.rail.x1 - 20; x += PLAN.rail.postStep) {
    const y = railY(x);
    const lean = (H('post-lean', Math.round(x), 0) - 0.5) * 0.08;
    paintAt(g, x, y - 2, Math.PI / 2 + lean, PLAN.rail.postDrop + 4, (H('post-b', Math.round(x), 1) - 0.5) * 2.4,
      9.5, C.rail0, null, 0.95);
    paintAt(g, x - 1.1, y - 1, Math.PI / 2 + lean, PLAN.rail.postDrop - 2, 0,
      6.2, C.rail2, null, 0.95);
    paintAt(g, x - 2.1, y, Math.PI / 2 + lean, PLAN.rail.postDrop - 10, 0,
      1.6, C.railHi, null, 0.55);
    // 铁箍 / 斜撑
    paintAt(g, x - 5, y + 16, RAIL_ANGLE + 0.55, 12, 0, 1.2, C.railGlow, null, 0.35);
    paintDot(g, x - 2.4, y + 3, 1.2, C.railGlow, 0.55);
  }
  // 栏杆木纹：沿斜线 60 笔长短不一的干笔。
  for (let i = 0; i < 70; i++) {
    const x = PLAN.rail.x0 + (PLAN.rail.x1 - PLAN.rail.x0) * H('grain-u', i, 0);
    const y = railY(x) + (H('grain-o', i, 1) - 0.5) * 8;
    paintAt(g, x, y, RAIL_ANGLE + (H('grain-a', i, 2) - 0.5) * 0.10, 18 + 60 * H('grain-l', i, 3),
      (H('grain-b', i, 4) - 0.5) * 2, 0.8 + 1.2 * H('grain-w', i, 5),
      i % 3 === 0 ? C.railHi : C.rail0, null, 0.15 + 0.2 * H('grain-o2', i, 6));
  }
}

export function paintBridgeBase(g, ctx) {
  g.save();
  paintRail(g);
  paintDeck(g, ctx);
  g.restore();
}

// ---------------------------------------------------------------------------
// 逐帧：桥栏亮边与木牌
// ---------------------------------------------------------------------------
function paintSign(g, localT, scream) {
  const hingeX = PLAN.sign.x;
  const hingeY = railY(hingeX);
  const angle = signSwayAt(localT, scream);
  const w = PLAN.sign.w;
  const h = PLAN.sign.h;
  const lift = PLAN.sign.lift;
  g.save();
  g.translate(hingeX, hingeY);
  g.rotate(angle);

  // 两根吊杆：从横杆一直顶到木牌底边（不能悬空）。
  const pegLen = lift - h * 0.5 + 2;
  for (const px of [-w * 0.34, w * 0.34]) {
    paintAt(g, px, 2, -Math.PI / 2, pegLen, 0, 6.6, C.rail0, null, 0.95);
    paintAt(g, px - 1.1, 1, -Math.PI / 2, pegLen - 1, 0, 4.0, C.rail2, null, 0.95);
    paintAt(g, px - 2.2, 0, -Math.PI / 2, pegLen - 8, 0, 1.4, C.railGlow, null, 0.55);
    paintDot(g, px, 2, 2.2, C.railGlow, 0.6);
    // 牌底的铁托架
    const bracketY = -lift + h * 0.5 - 2;
    paintStroke(g, px - 8, bracketY, px + 8, bracketY, 2.0, C.rail0, 0.8);
    paintDot(g, px, bracketY, 1.5, C.railGlow, 0.55);
  }
  // 木牌在横杆上的投影
  paintAt(g, 0, 2, 0.02, w * 0.9, 2.0, 5.0, C.rail0, null, 0.22);

  // 木牌本体：上下边略微起伏，不用圆角矩形（避免"现代标签卡"）。
  const cy = -lift;
  const topY = cy - h / 2;
  const botY = cy + h / 2;
  const board = [
    {x: -w / 2 - 3, y: topY + 8},
    {x: -w / 2 + 8, y: topY - 2},
    {x: w / 2 - 6, y: topY + 3},
    {x: w / 2 + 2, y: topY + 12},
    {x: w / 2 - 1, y: botY - 8},
    {x: w / 2 - 12, y: botY + 3},
    {x: -w / 2 + 10, y: botY - 1},
    {x: -w / 2 - 2, y: botY - 12},
  ];
  fillPoly(g, board, C.board0, 1);
  // 板面内部：深棕木纹 + 边缘亮漆
  hatchPoly(g, board, {
    colors: [C.board0, C.board1, C.boardHi], seed: SEED + '/sign-hatch', step: 13,
    angle: 0.02, angleJitter: 0.25, length: [22, 64], width: [1.6, 4.2], alpha: 0.34,
    toneFn: (u, v) => 0.28 + 0.42 * Math.abs(v - 0.5) * 1.1 + 0.10 * Math.sin(u * 11),
  });
  strokePoly(g, board, 2.4, C.boardEdge, 0.55, true);
  // 四角的小铁钉
  for (const [dx, dy] of [[-w * 0.40, -h * 0.38], [w * 0.40, -h * 0.38], [-w * 0.40, h * 0.38], [w * 0.40, h * 0.38]]) {
    paintDot(g, dx, cy + dy, 2.0, C.rail0, 0.9);
    paintDot(g, dx - 0.5, cy + dy - 0.5, 0.8, C.reflect3, 0.6);
  }

  // 两个汉字：稍微错位，像手写漆字。
  roughGlyph(g, '呐', -w * 0.235, cy - 4, 54, C.paint0, C.paintShadow, SEED + '/glyph/na');
  roughGlyph(g, '喊', w * 0.235, cy + 3, 54, C.paint1, C.paintShadow, SEED + '/glyph/han');

  // 右下角无字朱印（只画边框与一道刻痕，不写任何文字）。
  const sx = w * 0.37;
  const sy = cy + h * 0.31;
  g.globalAlpha = 0.88;
  g.fillStyle = C.seal;
  g.fillRect(sx - 12, sy - 12, 24, 24);
  g.globalAlpha = 1;
  g.globalAlpha = 0.72;
  g.strokeStyle = C.sealHi;
  g.lineWidth = 1.2;
  g.strokeRect(sx - 10.5, sy - 10.5, 21, 21);
  g.globalAlpha = 1;
  // 印里一道弯曲的刻痕，像被磨掉的字。
  paintAt(g, sx - 6, sy - 2, -0.6, 12, 2.2, 1.6, C.paint0, null, 0.55);
  paintAt(g, sx - 1, sy + 4, 0.2, 9, -1.6, 1.3, C.paint0, null, 0.42);

  // 木牌底部的一小段磨损高光
  paintAt(g, -w * 0.30, botY - 5, 0.02, w * 0.34, 0, 2.2, C.deckWarm, null, 0.32);
  g.restore();
}

export function drawBridgeLive(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  g.save();
  // 尖叫时桥栏上缘的橙色边光被"点亮"。
  if (scream > 0.01) {
    const pts = [];
    for (let x = PLAN.rail.x0; x <= PLAN.rail.x1; x += 24) pts.push({x, y: railY(x) - 4.2});
    strokePoly(g, pts, 1.2 + 1.8 * scream, C.railGlow, 0.18 + 0.40 * scream, false);
  }
  paintSign(g, localT, scream);
  g.restore();
}

// ---------------------------------------------------------------------------
// 逐帧：桥面微光 / 木屑（很轻，保持路面在动）
// ---------------------------------------------------------------------------
export function drawRoadLive(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const dist = Number.isFinite(ctx?.dist) ? ctx.dist : 0;
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : 0);
  const shift = (dist * 0.16) % 200;
  g.save();
  // 随骑手一起流过桥面的暖色反光。
  for (let i = 0; i < 16; i++) {
    const x = ((i * 127 + shift) % 1600) - 60;
    const gy = groundAt(ctx, x);
    paintAt(g, x, gy + 12 + 10 * (i % 4), 0.01 + (H('road-a', i, 0) - 0.5) * 0.04,
      18 + 46 * H('road-l', i, 1), 0.8, 1.6 + 2.4 * H('road-w', i, 2),
      i % 3 === 0 ? C.deckWarm : C.deckHi, null, 0.16 + 0.18 * scream);
  }
  // 尖叫震落的木屑 / 尘点。
  if (scream > 0.16) {
    for (let i = 0; i < 22; i++) {
      const x = -20 + 1560 * H('dust-x', i, 0);
      const gy = groundAt(ctx, x);
      const lift = (localT * (20 + 30 * H('dust-s', i, 1)) + 60 * H('dust-p', i, 2)) % 90;
      paintDot(g, x + 6 * Math.sin(localT * 2 + i), gy - lift, 0.7 + 1.2 * H('dust-r', i, 3),
        i % 2 ? C.deckWarm : C.sky9, scream * 0.24 * (1 - lift / 90));
    }
  }
  g.restore();
}

export default {paintBridgeBase, drawBridgeLive, drawRoadLive};
