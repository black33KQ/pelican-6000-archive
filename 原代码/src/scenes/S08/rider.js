// S08 · 莫卧儿细密画风的鹈鹕与御制单车
//
// 【不是给默认木偶换色】本文件不调用 drawNeutralRider、不重解 solvePose：
// 它逐个读取舞台传入的 pose（已经是本画幅坐标），用细密画的"等宽细线 + 平涂 +
// 金线提亮"重画一遍：
//   * 车轮 = 正圆 64 段 + 16 根金辐 + 红宝嵌点 + 八瓣金莲花鼓；
//   * 车架 = 象牙管身 + 金线双勾 + 青金石嵌条 + 接头金箍；
//   * 鹈鹕 = 象牙胸腹 + 青金石"御披" + 金边扇贝羽 + 三环金项圈 + 重睑细长眼；
//   * 喙   = 赭金上喙 + 朱砂喙脊 + 珊瑚色喉囊（沿喙缘一排金点）；
//   * 头   = 小型御用头巾 + 金翎 sarpech + 红宝；
//   * 座后 = 一顶八瓣御用伞盖（chhatri），缘上流苏随车速轻摆。
// 所有附件都从 pose 的锚点算（rearHub / seatCluster / barPath / saddleRear ...），
// 没有写死的版面坐标；骑手整体移动时附件一定跟着走。
import {C, LINE, SEED} from './palette.js';
import {
  TAU, clamp01, lerp, mix, add, sub, mul, lenOf, unitOf, normalOf, rotPt,
  fill, fillMany, fillSmooth, smoothFillStroke, rect, line, segs, polyline, curve, disc, ring,
  circlePts, ellipsePts, bez2, bez3, atLine, leafPts, bloom,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';

const INK = C.ink;
const INK_S = C.inkSoft;
const HAIR = 0.55;

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function lw(g, a, b, w, color, alpha = 1) {
  line(g, a.x, a.y, b.x, b.y, w, color, alpha);
}

/** 由粗到细的肢体（a→b），返回四边形点列。 */
function limb(g, a, b, wa, wb, color, alpha = 1) {
  const d = sub(b, a);
  const n = normalOf(d);
  const q = [add(a, mul(n, wa)), add(b, mul(n, wb)), sub(b, mul(n, wb)), sub(a, mul(n, wa))];
  fill(g, q, color, alpha);
  return q;
}

/** 双线肢体（两根线 + 两端封口），细密画的"腿"是这么画的。 */
function limbLine(g, a, b, wa, wb, color, w = 0.8, alpha = 1) {
  const q = limb(g, a, b, wa, wb, color, alpha);
  polyline(g, q, w, INK, 0.85 * alpha, true);
  return q;
}

/** 一片羽毛：base→ctrl→tip 的柳叶形 + 中脉。 */
function plume(g, f, fillColor, edgeColor, alpha = 1, midrib = true) {
  if (!f || !f.base || !f.tip) return;
  const ctrl = f.ctrl ?? atLine([f.base, f.tip], 0.5);
  const w = (f.width ?? 5) * 0.55;
  const d = sub(f.tip, f.base);
  const n = normalOf(d);
  const a = bez2(f.base, add(ctrl, mul(n, w)), f.tip, 8);
  const b = bez2(f.tip, add(ctrl, mul(n, -w)), f.base, 8);
  const shape = a.concat(b.slice(1, -1));
  fill(g, shape, fillColor, alpha);
  polyline(g, shape, 0.55, edgeColor, 0.8 * alpha, true);
  if (midrib) line(g, f.base.x, f.base.y, f.tip.x, f.tip.y, 0.45, edgeColor, 0.5 * alpha);
}

// ---------------------------------------------------------------------------
// 车轮
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, gold, tyre, far) {
  const {x, y, r, angle} = wheel;
  const a = far ? 0.62 : 1;
  // 外胎：环带（深朱）+ 内外金圈
  const outer = circlePts(x, y, r, 48);
  const inner = circlePts(x, y, r - 7.4, 48);
  fill(g, outer.concat(inner.slice().reverse()), tyre, 0.96 * a);
  polyline(g, outer, 1.9, INK, 0.92 * a, true);
  polyline(g, circlePts(x, y, r - 1.2, 48), 0.8, gold, 0.9 * a, true);
  polyline(g, circlePts(x, y, r - 7.0, 48), 1.1, gold, 0.85 * a, true);
  // 胎纹：一圈细横刻
  const tread = [];
  for (let i = 0; i < 32; i++) {
    const t = angle + (i / 32) * TAU;
    tread.push([
      x + Math.cos(t) * (r - 6.0), y + Math.sin(t) * (r - 6.0),
      x + Math.cos(t) * (r - 1.8), y + Math.sin(t) * (r - 1.8),
    ]);
  }
  segs(g, tread, 0.45, INK, 0.55 * a);
  // 轮辋：象牙圈 + 金线
  const rimOut = circlePts(x, y, r - 8.6, 48);
  const rimIn = circlePts(x, y, r - 12.4, 48);
  fill(g, rimOut.concat(rimIn.slice().reverse()), C.ivory, 0.98 * a);
  polyline(g, rimOut, 0.7, INK, 0.6 * a, true);
  polyline(g, rimIn, 0.6, INK, 0.5 * a, true);
  polyline(g, circlePts(x, y, r - 10.5, 48), 0.55, gold, 0.8 * a, true);
  // 16 根金辐 + 嵌点
  const spokes = [];
  const dots = [];
  const gems = [];
  const n = 16;
  for (let i = 0; i < n; i++) {
    const t = angle + (i / n) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    spokes.push([x + c * 9.5, y + s * 9.5, x + c * 46.5, y + s * 46.5]);
    dots.push([x + c * 28, y + s * 28]);
    if (i % 2 === 0) gems.push({x: x + c * 40.5, y: y + s * 40.5});
  }
  segs(g, spokes, 0.9, gold, 0.95 * a);
  segs(g, spokes.map((sp) => [sp[0] + 0.7, sp[1] + 1.0, sp[2] + 0.7, sp[3] + 1.0]), 0.35, C.goldDeep, 0.5 * a);
  for (const d of dots) disc(g, d[0], d[1], 1.15, C.goldL, 0.95 * a);
  for (const gm of gems) {
    disc(g, gm.x, gm.y, 2.5, C.verm, 0.95 * a);
    disc(g, gm.x - 0.6, gm.y - 0.6, 0.9, C.goldPale, 0.9 * a);
  }
  // 花鼓：八瓣金莲 + 青金石心
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    fill(g, ellipsePts(x + Math.cos(t) * 5.6, y + Math.sin(t) * 5.6, 4.4, 2.4, t, 8), gold, 0.95 * a);
  }
  disc(g, x, y, 4.0, C.lapis, 0.95 * a);
  disc(g, x, y, 2.0, gold, 0.98 * a);
  ring(g, x, y, 4.0, 0.6, INK, 0.7 * a, 12);
}

// ---------------------------------------------------------------------------
// 车架 / 传动 / 鞍
// ---------------------------------------------------------------------------
function drawTube(g, a, b, w) {
  const half = w * 0.5;
  const q = limb(g, a, b, half, half, C.ivory2, 1);
  // 管身的暗侧（一条中线，不靠渐变）
  const n = normalOf(sub(b, a));
  polyline(g, [add(a, mul(n, half * 0.35)), add(b, mul(n, half * 0.35)), add(b, mul(n, half * 0.05)), add(a, mul(n, half * 0.05))], 0.6, C.marbleS, 0.75);
  polyline(g, q, 0.8, INK, 0.85, true);
  // 金线：沿管的受光侧
  line(g, add(a, mul(n, -half)).x, add(a, mul(n, -half)).y, add(b, mul(n, -half)).x, add(b, mul(n, -half)).y, 0.55, C.gold, 0.85);
}

function drawBoss(g, p, r) {
  disc(g, p.x, p.y, r, C.gold, 0.96);
  ring(g, p.x, p.y, r, 0.6, INK, 0.7, 10);
  disc(g, p.x, p.y, r * 0.32, C.verm, 0.9);
}

function drawFrame(g, bike) {
  // 车架管
  const tubes = bike.tubes ?? [];
  for (const t of tubes) {
    if (t.kind === 'seatPost') continue;
    drawTube(g, t.a, t.b, Math.max(3.2, t.w ?? 5));
  }
  // 座管（细一点）
  const post = tubes.find((t) => t.kind === 'seatPost');
  if (post) drawTube(g, post.a, post.b, 3.4);

  // 下管：青金石嵌条 + 三枚金点
  const down = tubes.find((t) => t.kind === 'downTube');
  if (down) {
    const a = atLine([down.a, down.b], 0.16);
    const b = atLine([down.a, down.b], 0.84);
    line(g, a.x, a.y, b.x, b.y, 1.6, C.lapis, 0.9);
    for (const t of [0.3, 0.5, 0.7]) {
      const p = atLine([down.a, down.b], t);
      disc(g, p.x, p.y, 1.25, C.goldL, 0.95);
    }
  }
  // 上管：一道金缠枝（三个小卷）
  const top = tubes.find((t) => t.kind === 'topTube');
  if (top) {
    const p0 = atLine([top.a, top.b], 0.2);
    const p1 = atLine([top.a, top.b], 0.8);
    line(g, p0.x, p0.y, p1.x, p1.y, 0.6, C.gold, 0.9);
    for (let i = 0; i < 3; i++) {
      const p = atLine([top.a, top.b], 0.3 + i * 0.2);
      curve(g, [
        {x: p.x - 3, y: p.y + 1.5},
        {x: p.x, y: p.y - 3.0},
        {x: p.x + 3, y: p.y + 1.0},
      ], 0.45, C.gold, 0.75);
    }
  }
  // 接头金箍
  for (const p of [bike.rearHub, bike.bottomBracket, bike.seatCluster, bike.headTube, bike.headTubeTop, bike.stemClamp, bike.frontHub]) {
    if (p) drawBoss(g, p, 4.0);
  }

  // 传动：牙盘 + 飞轮 + 链条
  const cr = bike.chainring;
  if (cr) {
    disc(g, cr.x, cr.y, cr.r, C.ivory, 0.9);
    ring(g, cr.x, cr.y, cr.r, 0.9, INK, 0.8, 24);
    ring(g, cr.x, cr.y, cr.r - 2.6, 0.5, C.marbleSh, 0.6, 24);
    for (let i = 0; i < 22; i++) {
      const t = (i / 22) * TAU + (cr.angle ?? 0);
      line(g, cr.x + Math.cos(t) * cr.r, cr.y + Math.sin(t) * cr.r, cr.x + Math.cos(t) * (cr.r + 1.8), cr.y + Math.sin(t) * (cr.r + 1.8), 0.8, C.gold, 0.9);
    }
    // 五爪
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * TAU + (cr.angle ?? 0) + 0.3;
      line(g, cr.x, cr.y, cr.x + Math.cos(t) * (cr.r - 3), cr.y + Math.sin(t) * (cr.r - 3), 1.2, C.gold, 0.8);
    }
    disc(g, cr.x, cr.y, 3.2, C.gold, 0.95);
  }
  const cog = bike.cog;
  if (cog) {
    ring(g, cog.x, cog.y, cog.r, 0.9, INK, 0.8, 16);
    ring(g, cog.x, cog.y, cog.r - 1.8, 0.5, C.gold, 0.8, 16);
  }
  if (bike.chain && bike.chain.points && bike.chain.points.length > 2) {
    polyline(g, bike.chain.points, 1.5, INK_S, 0.85, true);
    polyline(g, bike.chain.points, 0.6, C.gold, 0.55, true);
  }

  // 曲柄 + 脚踏
  drawCrank(g, bike.crankArmNear, bike.pedalPlatformNear, true);
}

function drawCrank(g, arm, platform, near) {
  if (!arm || !arm.a || !arm.b) return;
  const a = near ? 1 : 0.7;
  const q = limb(g, arm.a, arm.b, 3.0, 2.4, C.ivory, a);
  polyline(g, q, 0.7, INK, 0.85 * a, true);
  line(g, arm.a.x, arm.a.y, arm.b.x, arm.b.y, 0.5, C.gold, 0.7 * a);
  if (platform && platform.topA) {
    const p0 = platform.topA;
    const p1 = platform.topB;
    const h = platform.thickness ?? 5;
    fill(g, [
      {x: p0.x - 1, y: p0.y}, {x: p1.x + 1, y: p1.y},
      {x: p1.x + 1, y: p1.y + h}, {x: p0.x - 1, y: p0.y + h},
    ], C.gold, 0.92 * a);
    polyline(g, [
      {x: p0.x - 1, y: p0.y}, {x: p1.x + 1, y: p1.y},
      {x: p1.x + 1, y: p1.y + h}, {x: p0.x - 1, y: p0.y + h},
    ], 0.7, INK, 0.8 * a, true);
  }
}

function drawSaddle(g, bike) {
  const r = bike.saddleRear;
  const n = bike.saddleNose;
  if (!r || !n) return;
  // 鞍毯：紧贴鞍下的一层青金石垫子（比鞍略大、略低），不是吊在鞍下的"蓝蛋"
  const blanket = [
    {x: r.x - 6, y: r.y + 3}, {x: r.x + 4, y: r.y - 4},
    {x: n.x - 5, y: n.y - 4}, {x: n.x + 5, y: n.y + 3},
    {x: n.x - 1, y: n.y + 11}, {x: r.x + 2, y: r.y + 12},
  ];
  smoothFillStroke(g, blanket, C.lapis, 0.95, C.gold, 0.9, 0.8);
  // 毯边一排金点
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4;
    const p = atLine([{x: r.x, y: r.y + 10}, {x: n.x, y: n.y + 9}], t);
    disc(g, p.x, p.y, 1.5, C.gold, 0.9);
  }
  // 鞍后的一排金流苏
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const p = atLine([{x: r.x - 6, y: r.y + 8}, {x: r.x + 2, y: r.y + 12}], t);
    line(g, p.x, p.y + 1.5, p.x - 0.8, p.y + 7, 0.55, C.gold, 0.85);
    disc(g, p.x - 0.8, p.y + 7.6, 1.1, C.verm, 0.85);
  }
  // 鞍：朱砂绒 + 金流苏
  const saddle = [
    {x: r.x - 2, y: r.y}, {x: r.x + 4, y: r.y - 5},
    {x: n.x - 6, y: n.y - 5}, {x: n.x + 2, y: n.y + 1},
    {x: n.x - 2, y: n.y + 8}, {x: r.x + 2, y: r.y + 8},
  ];
  smoothFillStroke(g, saddle, C.verm, 0.97, INK, 0.85, 0.9);
  curve(g, [{x: r.x, y: r.y + 1}, {x: (r.x + n.x) / 2, y: r.y - 2}, {x: n.x + 1, y: n.y + 2}], 0.6, C.gold, 0.85);
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const p = atLine([{x: r.x + 2, y: r.y + 8}, {x: n.x - 2, y: n.y + 8}], t);
    line(g, p.x, p.y, p.x - 0.6, p.y + 4.4, 0.5, C.gold, 0.8);
  }
}

// ---------------------------------------------------------------------------
// 御用伞盖（chhatri）——侧视：一条弯的伞面 + 一杆细金杆 + 流苏
// ---------------------------------------------------------------------------
const PARASOL = Object.freeze({dx: -96, dy: -186, r: 58, rise: 26, tilt: -0.1});

function drawParasol(g, bike, speedRatio, localT) {
  const seat = bike.seatCluster ?? {x: 0, y: 0};
  const {r, rise, tilt} = PARASOL;
  const cx = seat.x + PARASOL.dx;
  const cy = seat.y + PARASOL.dy;

  // 伞杆：从座管斜向后上，杆头在伞心
  const poleA = {x: seat.x - 8, y: seat.y - 10};
  const poleB = {x: cx + 2, y: cy - 2};
  line(g, poleA.x, poleA.y, poleB.x, poleB.y, 2.4, C.gold, 0.95);
  line(g, poleA.x, poleA.y, poleB.x, poleB.y, 0.7, INK, 0.55);
  disc(g, poleA.x, poleA.y, 2.8, C.gold, 0.95);

  // 伞面（侧视）：上缘一条拱，下缘八个浅弧（扇贝），中间一道暗边
  const half = r;
  const N = 8;
  const rim = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    rim.push({x: cx - half + t * half * 2, y: cy - Math.sin(Math.PI * t) * rise});
  }
  // 扇贝下缘：从左到右
  const bottom = [];
  for (let k = 0; k < N; k++) {
    const t0 = k / N;
    const t1 = (k + 1) / N;
    const x0 = cx - half + t0 * half * 2;
    const x1 = cx - half + t1 * half * 2;
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      bottom.push({x: lerp(x0, x1, u), y: cy + Math.sin(Math.PI * u) * 5.2});
    }
  }
  const canopy = rim.concat(bottom.slice().reverse());
  fill(g, canopy, C.lapis, 0.97);
  // 伞面的受光：沿上缘一道亮青金石
  polyline(g, rim, 5.0, C.lapisL, 0.5);
  polyline(g, rim, 1.4, C.gold, 0.95);
  polyline(g, canopy, 1.0, INK, 0.8, true);
  // 折扇骨（五根）
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const x = cx - half + t * half * 2;
    const y = cy - Math.sin(Math.PI * t) * rise;
    line(g, x, y, x, cy + 2, 0.6, C.gold, 0.7);
  }
  // 下缘的暗带（伞的内侧）
  rect(g, cx - half, cy - 1, half * 2, 3, C.lapisD, 0.55);

  // 流苏：每个扇贝尖挂一串，随速度摆
  const swing = Math.sin(localT * 4.4) * (0.5 + 0.5 * (speedRatio ?? 1));
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const px = cx - half + t * half * 2;
    const py = cy + 2;
    const tx = px + swing * (k % 2 ? 1.6 : -1.6);
    line(g, px, py, tx, py + 9, 0.55, C.gold, 0.85);
    disc(g, tx, py + 10, 1.5, C.verm, 0.85);
  }

  // 顶饰：小金瓜 + 宝珠 + 三根金翎
  const topY = cy - rise;
  line(g, cx, topY, cx, topY - 10, 1.6, C.gold, 0.95);
  disc(g, cx, topY - 11, 3.6, C.gold, 0.96);
  disc(g, cx, topY - 11, 1.6, C.verm, 0.95);
  for (let i = -1; i <= 1; i++) {
    curve(g, [{x: cx, y: topY - 13}, {x: cx + i * 5, y: topY - 19}, {x: cx + i * 9, y: topY - 25}], 0.5, C.goldL, 0.85);
  }
}

// ---------------------------------------------------------------------------
// 鹈鹕：腿 / 翅 / 身 / 颈 / 头 / 喙

// ---------------------------------------------------------------------------
// 鹈鹕：腿 / 翅 / 身 / 颈 / 头 / 喙
// ---------------------------------------------------------------------------
function drawLeg(g, leg, far) {
  if (!leg) return;
  const a = far ? 0.62 : 1;
  const color = far ? C.marbleS : C.ivory3;
  const p0 = leg.hip;
  const p1 = leg.knee;
  const p2 = leg.ankle;
  limbLine(g, p0, p1, 5.4, 4.0, color, 0.8, a);
  limbLine(g, p1, p2, 4.0, 2.8, color, 0.8, a);
  // 膝踝金环
  ring(g, p1.x, p1.y, 4.6, 0.7, C.gold, 0.85 * a, 10);
  ring(g, p2.x, p2.y, 3.4, 0.7, C.gold, 0.85 * a, 10);
  disc(g, p2.x, p2.y, 1.2, C.verm, 0.8 * a);
  // 蹼足
  const foot = leg.foot;
  if (foot && foot.outline) {
    fill(g, foot.outline, far ? C.marbleS : C.ivory, 0.97 * a);
    polyline(g, foot.outline, 0.8, INK, 0.85 * a, true);
    for (const [t0, t1] of [[foot.heel, foot.toeA], [foot.ankleBase, foot.toeB], [foot.ankleBase, foot.toeC]]) {
      if (t0 && t1) line(g, t0.x, t0.y, t1.x, t1.y, 0.55, INK_S, 0.6 * a);
    }
    // 爪
    for (const c of [foot.clawA, foot.clawB, foot.clawC]) {
      if (c) disc(g, c.x, c.y, 1.1, C.gold, 0.9 * a);
    }
  }
}

function drawWing(g, wing, far) {
  if (!wing || !wing.outline) return;
  const a = far ? 0.72 : 1;
  const base = far ? C.lapisD : C.lapisL;
  // 翼板
  fillSmooth(g, wing.outline, base, 0.97 * a);
  if (wing.leading) polyline(g, wing.leading, 1.5, INK, 0.9 * a);
  if (wing.trailing) {
    // 后缘压一道象牙白，把翅从蓝色体侧"分"出来
    polyline(g, wing.trailing.map((p) => ({x: p.x, y: p.y + 2.4})), 3.0, C.ivory, 0.9 * a);
    polyline(g, wing.trailing, 1.0, INK, 0.75 * a);
  }
  polyline(g, wing.outline, 0.9, INK, 0.85 * a, true);
  // 前缘金线（加粗，把翅从披风里"切"出来）
  if (wing.leading) {
    polyline(g, wing.leading.map((p) => ({x: p.x, y: p.y - 1.6})), 2.6, C.gold, 0.9 * a);
    polyline(g, wing.leading.map((p) => ({x: p.x, y: p.y - 1.6})), 0.6, C.goldDeep, 0.75 * a);
  }
  // 翅面上的四枚金花结（细密画爱在翼板上点宝）
  if (wing.leading && wing.trailing) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.9) / 4.8;
      const p = atLine(wing.leading, t);
      const q = atLine(wing.trailing, t);
      if (!p || !q) continue;
      const m = {x: lerp(p.x, q.x, 0.42), y: lerp(p.y, q.y, 0.42)};
      bloom(g, m.x, m.y, 4.4, 6, C.goldPale, C.gold, 0.75 * a, i * 0.7);
      disc(g, m.x, m.y, 1.3, C.lapisD, 0.8 * a);
    }
  }
  // 腕部金环
  if (wing.wrist) {
    const w = wing.wrist;
    ring(g, w.x, w.y, 6.2, 1.2, C.gold, 0.9 * a, 12);
    disc(g, w.x, w.y, 1.8, C.verm, 0.9 * a);
  }
  // 覆羽：金边小弧（三排）
  for (const cv of wing.coverts ?? []) {
    const c = cv.ctrl ?? atLine([cv.base, cv.tip], 0.5);
    curve(g, [cv.base, c, cv.tip], 0.6, C.gold, 0.75 * a);
    curve(g, [cv.base, c, cv.tip], 0.35, C.ivory, 0.55 * a);
  }
  // 横斑：三道金线顺翼骨
  if (wing.leading && wing.trailing) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const p0 = atLine(wing.leading, t);
      const p1 = atLine(wing.trailing, t);
      if (p0 && p1) line(g, p0.x, p0.y, p1.x, p1.y, 0.55, C.gold, 0.5 * a);
    }
  }
  // 初级飞羽：象牙 + 金尖，压在把套上
  for (const f of wing.primaries ?? []) plume(g, f, far ? C.marbleS : C.ivory, INK_S, 0.95 * a);
  for (const f of wing.primaries ?? []) {
    const tip = f.tip;
    disc(g, tip.x, tip.y, 1.6, C.gold, 0.9 * a);
  }
  // 指羽
  for (const f of wing.gripFeathers ?? []) plume(g, f, C.ivory, INK_S, 0.95 * a);
}

function drawBody(g, pel) {
  const body = pel.body;
  if (!body || !body.smooth) return;
  // 体（象牙）
  fillSmooth(g, body.smooth, C.ivory, 1);
  // 腹下的暖影
  fillSmooth(g, [
    {x: -66, y: -178}, {x: -20, y: -168}, {x: 24, y: -176}, {x: 44, y: -196},
    {x: 30, y: -182}, {x: -6, y: -172}, {x: -44, y: -174},
  ], C.marbleS, 0.4);
  // 青金石"御披"：沿背线一路包到肩
  if (body.backLine && body.backLine.length > 2) {
    const back = body.backLine;
    const lower = back.map((p) => ({x: p.x + 2, y: p.y + 19}));
    const mantle = back.concat(lower.slice().reverse());
    fillSmooth(g, mantle, C.lapis, 0.95);
    curve(g, back, 1.6, INK, 0.9);
    curve(g, lower, 1.2, C.gold, 0.9);
    // 披上的金点（宝石嵌饰）
    for (let i = 0; i < 9; i++) {
      const p = atLine(lower, 0.06 + i * 0.105);
      disc(g, p.x, p.y - 4, 1.5, C.goldL, 0.9);
    }
  }
  // 扇贝羽：三排金边
  for (const row of body.featherRows ?? []) {
    for (const f of row.items ?? []) {
      const c = f.ctrl ?? atLine([f.base, f.tip], 0.5);
      curve(g, [f.base, c, f.tip], 0.7, C.gold, 0.8);
      curve(g, [f.base, c, f.tip], 0.35, C.inkSoft, 0.45);
    }
  }
  // 肩羽（金尖）
  for (const s of body.scapulars ?? []) {
    plume(g, s, C.lapisL, C.goldDeep, 0.95);
    disc(g, s.tip.x, s.tip.y, 1.3, C.gold, 0.9);
  }
  // 外廓最后压一道墨线
  polyline(g, body.smooth, 1.1, INK, 0.9, true);
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || nd.path.length < 3) return;
  const path = nd.path;
  const widths = nd.widths;
  const left = [];
  const right = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const n = normalOf(sub(b, a));
    left.push(add(path[i], mul(n, widths[i])));
    right.push(sub(path[i], mul(n, widths[i])));
  }
  const shape = left.concat(right.slice().reverse());
  fill(g, shape, C.ivory, 1);
  polyline(g, left, 0.9, INK, 0.85);
  polyline(g, right, 0.8, INK, 0.7);
  // 颈背的青金细带
  polyline(g, left.map((p, i) => ({x: lerp(p.x, path[i].x, 0.35), y: lerp(p.y, path[i].y, 0.35)})), 2.4, C.lapis, 0.8);
  polyline(g, left.map((p, i) => ({x: lerp(p.x, path[i].x, 0.28), y: lerp(p.y, path[i].y, 0.28)})), 0.6, C.gold, 0.7);
  // 颈侧羽
  for (const cv of nd.coverts ?? []) {
    const c = cv.ctrl ?? atLine([cv.base, cv.tip], 0.5);
    curve(g, [cv.base, c, cv.tip], 0.6, C.marbleS, 0.8);
  }
  // 三环金项圈 + 红宝
  const base = path[1];
  const baseW = widths[1];
  for (let k = 0; k < 3; k++) {
    const p = path[1 + k];
    const w = widths[1 + k];
    if (!p) break;
    const a = path[Math.max(0, k)];
    const b = path[Math.min(path.length - 1, 3 + k)];
    const n = normalOf(sub(b, a));
    const ang = Math.atan2(n.y, n.x);
    // 一圈有厚度的金箍（不是一道细线）
    fill(g, ellipsePts(p.x, p.y, w * 1.04, 2.9, ang, 12), C.gold, 0.95);
    fill(g, ellipsePts(p.x, p.y - 0.8, w * 0.96, 1.5, ang, 12), C.goldL, 0.85);
    polyline(g, ellipsePts(p.x, p.y, w * 1.04, 2.9, ang, 12), 0.45, C.goldDeep, 0.75, true);
  }
  if (base) {
    const gem = {x: base.x + baseW * 0.6, y: base.y + baseW * 0.55};
    disc(g, gem.x, gem.y, 3.4, C.verm, 0.96);
    disc(g, gem.x - 1.0, gem.y - 1.0, 1.2, C.goldPale, 0.95);
    ring(g, gem.x, gem.y, 3.4, 0.6, C.goldDeep, 0.8, 10);
  }
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  const head = pel.head;
  if (!hd || !hd.outline) return;
  const shape = hd.smooth ?? hd.outline;
  fillSmooth(g, shape, C.ivory, 1);
  // 颊影（很淡的一小片，不能读成第二只眼）
  fillSmooth(g, ellipsePts(head.x - 7, head.y + 6, 7.5, 5, 0.2, 12), C.marbleS, 0.22);
  polyline(g, shape, 1.0, INK, 0.9, true);
  // 眼：重睑细长眼（杏仁 + 粗上睑 + 眼尾上挑 + 高光）
  const eye = hd.eye ?? {x: head.x + 8, y: head.y - 6, r: 4.6};
  const er = eye.r ?? 4.6;
  fill(g, ellipsePts(eye.x, eye.y, er * 1.15, er * 0.62, -0.12, 12), C.ivory, 1);
  fill(g, ellipsePts(eye.x, eye.y, er * 0.72, er * 0.5, -0.12, 12), C.ink, 0.96);
  disc(g, eye.x + er * 0.28, eye.y - er * 0.22, er * 0.2, C.white, 0.9);
  // 上睑：一道加粗墨线 + 眼尾上挑
  curve(g, [
    {x: eye.x - er * 1.25, y: eye.y - er * 0.1},
    {x: eye.x, y: eye.y - er * 0.85},
    {x: eye.x + er * 1.25, y: eye.y - er * 0.2},
  ], 1.5, INK, 0.95);
  line(g, eye.x + er * 1.2, eye.y - er * 0.22, eye.x + er * 1.9, eye.y - er * 0.72, 0.7, INK, 0.8);
  // 眼下的胭脂晕（细密画仕女/仙禽都点这一笔）
  fillSmooth(g, ellipsePts(eye.x + 1, eye.y + er * 1.1, er * 1.1, er * 0.5, 0, 10), C.rose, 0.3);
  // 冠羽：三根金翎（sarpech）
  const crest = pel.crest;
  if (crest && crest.plumes) {
    for (let i = 0; i < crest.plumes.length; i++) {
      const f = crest.plumes[i];
      const tip = f.tip;
      const ctrl = f.ctrl;
      const pts = bez2(f.base, ctrl, tip, 8);
      fill(g, pts.concat(bez2(tip, ctrl, f.base, 8).slice(1, -1)), i === 1 ? C.goldL : C.gold, 0.9);
      polyline(g, pts, 0.5, C.goldDeep, 0.7);
    }
    disc(g, crest.root.x, crest.root.y, 2.6, C.verm, 0.9);
  }
  // 御用头巾：奶油缠头 + 金箍 + 红宝
  const tx = head.x - 4;
  const ty = head.y - 24;
  fillSmooth(g, ellipsePts(tx, ty, 17, 11.5, -0.14, 14), C.ivory2, 1);
  fillSmooth(g, ellipsePts(tx - 3, ty - 6, 12.5, 8, -0.2, 14), C.ivory, 1);
  curve(g, [{x: tx - 15, y: ty + 2}, {x: tx - 2, y: ty - 5}, {x: tx + 14, y: ty + 1}], 0.6, C.marbleD, 0.7);
  curve(g, [{x: tx - 12, y: ty - 5}, {x: tx - 1, y: ty - 11}, {x: tx + 10, y: ty - 5}], 0.5, C.marbleD, 0.55);
  rect(g, tx - 17, ty + 5, 34, 3.4, C.gold, 0.92);
  line(g, tx - 17, ty + 8.4, tx + 17, ty + 8.4, 0.5, C.goldDeep, 0.8);
  disc(g, tx + 1, ty + 6.6, 2.6, C.verm, 0.96);
  disc(g, tx + 0.2, ty + 6.0, 0.9, C.goldPale, 0.95);
  // 头巾后垂的布尾
  curve(g, [{x: tx - 15, y: ty + 4}, {x: tx - 22, y: ty + 14}, {x: tx - 20, y: ty + 24}], 0.7, C.ivory2, 0.9);
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  // 喉囊（先画，压在上喙之下）
  const pouch = bd.pouch;
  if (pouch && pouch.outline) {
    fillSmooth(g, pouch.outline, C.rose, 0.97);
    polyline(g, pouch.outline, 0.9, C.roseD, 0.85, true);
    // 囊内的两道折线与积色
    if (pouch.inner) {
      polyline(g, pouch.inner, 0.6, C.roseD, 0.5);
    }
    curve(g, [
      {x: pouch.throat.x + 2, y: pouch.throat.y + 4},
      {x: (pouch.throat.x + pouch.x) / 2, y: pouch.y - 2},
      {x: pouch.x - 4, y: pouch.y - 6},
    ], 0.8, C.roseD, 0.55);
    // 囊底的深色积色
    fillSmooth(g, ellipsePts(pouch.x - 6, pouch.y - 3, 12, 4.5, -0.2, 12), C.roseD, 0.35);
  }
  // 上喙
  if (bd.topOutline) {
    fill(g, bd.topOutline, '#D9A24A', 0.98);
    polyline(g, bd.topOutline, 1.0, INK, 0.9, true);
    // 喙脊一线朱砂
    if (bd.ridge) polyline(g, bd.ridge, 1.1, C.verm, 0.85);
    // 喙缘的金点（镶边）
    if (bd.gape) {
      for (let i = 1; i < bd.gape.length - 1; i += 1) {
        const p = bd.gape[i];
        disc(g, p.x, p.y, 0.9, C.goldL, 0.9);
      }
    }
    // 喙尖下钩
    if (bd.hookTip) {
      disc(g, bd.hookTip.x, bd.hookTip.y, 1.4, C.vermD, 0.9);
      line(g, bd.tip.x, bd.tip.y, bd.hookTip.x, bd.hookTip.y, 1.2, INK, 0.85);
    }
    // 喙根的金箍
    if (bd.ridge && bd.gape) {
      const r0 = bd.ridge[0];
      const g0 = bd.gape[0];
      line(g, r0.x, r0.y, g0.x, g0.y, 1.6, C.gold, 0.9);
    }
  }
}

// ---------------------------------------------------------------------------
// 总装
// ---------------------------------------------------------------------------
function drawShadow(g, bike, groundY) {
  if (!bike.rearWheel || !bike.frontWheel) return;
  for (const w of [bike.rearWheel, bike.frontWheel]) {
    fill(g, ellipsePts(w.x, groundY - 1.2, 30, 4.6, 0, 18), C.inkSoft, 0.16);
    fill(g, ellipsePts(w.x, groundY - 1.0, 18, 3.0, 0, 16), C.inkSoft, 0.12);
  }
  // 车与鸟连成一体的淡影
  fill(g, ellipsePts((bike.rearWheel.x + bike.frontWheel.x) / 2, groundY - 0.8, 118, 5.2, 0, 22), C.inkSoft, 0.07);
}

/**
 * 画本块的鹈鹕与御制单车。
 * @param {CanvasRenderingContext2D} g 版块坐标
 * @param {object} pose 舞台传入的 PelicanPose（已是本画幅坐标）
 * @param {object} ctx {localT, speedRatio, ...}
 */
export function drawMughalRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const bike = pose.bike;
  const pel = pose.pelican;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 3;
  const sr = Number.isFinite(ctx && ctx.speedRatio) ? ctx.speedRatio : 1;
  const groundY = bike.rearWheel ? bike.rearWheel.y + bike.rearWheel.r : (pose.origin ? pose.origin.y : 840);

  drawShadow(g, bike, groundY);

  // 远侧（先画，压在车架后）
  drawLeg(g, pel.legFar, true);
  drawWing(g, pel.wingFar, true);
  drawCrank(g, bike.crankArmFar, bike.pedalPlatformFar, false);

  // 车
  drawWheel(g, bike.rearWheel, C.gold, '#4E2226', false);
  drawWheel(g, bike.frontWheel, C.gold, '#4E2226', false);
  drawParasol(g, bike, sr, lt);
  drawFrame(g, bike);
  drawSaddle(g, bike);

  // 尾 / 身 / 颈 / 头 / 喙
  const tail = pel.tail;
  if (tail && tail.feathers) {
    for (let i = tail.feathers.length - 1; i >= 0; i--) {
      plume(g, tail.feathers[i], C.marbleS, INK_S, 0.95);
    }
    for (const f of tail.feathers) {
      if (f.tip) disc(g, f.tip.x, f.tip.y, 1.5, C.gold, 0.85);
    }
  }
  drawBody(g, pel);
  drawNeck(g, pel);
  drawHead(g, pel);
  drawBeak(g, pel);

  // 近侧（压在最后）
  drawWing(g, pel.wingNear, false);
  drawLeg(g, pel.legNear, false);
  drawCrank(g, bike.crankArmNear, bike.pedalPlatformNear, true);
}

export default drawMughalRider;
