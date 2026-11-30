// S07 · 骑手：抄本里的"神鸟"与"石轮车"。
//
// 关键：不是给默认木偶换颜色，而是把 pose 的每一个关节重新"画"成抄本的语言：
//   线：2.2–2.6 单位粗匀墨线，两遍落墨，偶有断笔；
//   面：平涂四色（纸白 / 淡青 / 赭 / 朱红），色压线（溢色 1 单位）；
//   器：车轮 = 历石（20 枚日符刻度 + 8 根日芒 + 玉毂），车架 = 骨木构件 + T 形石榫，
//       车把 = 羽蛇把横杆（两端各一颗蛇头），下管挂一枚名字字格。
//
// 贴地：先按 pose 的两个轮心做"刚体重定位"（轮心 → 各自接地点），
// 接缝处（平地、斜率 0）该变换严格等于恒等，所以左右两块拼得上。

import {BLUE, INK, JADE, OCHRE, PAPER, RED, SEED} from './palette.js';
import {
  at, circlePts, clamp01, fill, hashUnit, lerp, ribbon, segs, stroke,
} from './geo.js';
import {dot} from './glyphs.js';
import {groundYAt, slopeAt} from './terrain.js';

// ---------------------------------------------------------------------------
// 贴地重定位
// ---------------------------------------------------------------------------
/** 轮心落在坡上的"正确高度"：解一次切点（迭代两次就够）。 */
function wheelCenterY(cx, r) {
  let th = Math.atan(slopeAt(cx));
  let xc = cx + r * Math.sin(th);
  th = Math.atan(slopeAt(xc));
  xc = cx + r * Math.sin(th);
  return groundYAt(xc) - r * Math.cos(th);
}

function fitOf(pose) {
  const rear = pose.bike.rearWheel;
  const front = pose.bike.frontWheel;
  const r = rear.r ?? pose.bike.wheelRadius ?? 60;
  const ty0 = wheelCenterY(rear.x, r);
  const ty1 = wheelCenterY(front.x, r);
  const dy0 = ty0 - rear.y;
  const dy1 = ty1 - front.y;
  if (Math.abs(dy0) < 1e-9 && Math.abs(dy1) < 1e-9) {
    return {ax: rear.x, ay: rear.y, tx: rear.x, ty: rear.y, rot: 0, sc: 1, identity: true};
  }
  const dx = front.x - rear.x;
  const dya = front.y - rear.y;
  const dyt = ty1 - ty0;
  const sc = Math.hypot(dx, dyt) / (Math.hypot(dx, dya) || 1);
  const rot = Math.atan2(dyt, dx) - Math.atan2(dya, dx);
  return {ax: rear.x, ay: rear.y, tx: rear.x, ty: ty0, rot, sc, identity: false};
}

function applyFit(g, pose) {
  const f = fitOf(pose);
  if (f.identity) return;
  g.translate(f.tx, f.ty);
  g.rotate(f.rot);
  g.scale(f.sc, f.sc);
  g.translate(-f.ax, -f.ay);
}

// ---------------------------------------------------------------------------
// 笔（本地小工具）
// ---------------------------------------------------------------------------
/** 沿中心线 + 逐点半宽，做一条"有厚度的带"（保留 rig 自己的收放）。 */
function tape(g, path, widths, color, alpha, k = 1) {
  if (!path || path.length < 2) return;
  const left = [];
  const right = [];
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    const w = Math.max(0.6, (widths[Math.min(widths.length - 1, i)] ?? 4) * k);
    left.push({x: path[i].x + (nx / len) * w * 0.5, y: path[i].y + (ny / len) * w * 0.5});
    right.push({x: path[i].x - (nx / len) * w * 0.5, y: path[i].y - (ny / len) * w * 0.5});
  }
  fill(g, left.concat(right.reverse()), color, alpha);
}

/** 闭合轮廓：两遍墨（主笔 + 一道偏移的细笔）。 */
function inkOutline(g, pts, w, seed, alpha = 0.92) {
  if (!pts || pts.length < 3) return;
  stroke(g, pts.concat([pts[0]]), w, INK.base, alpha, true);
  stroke(g, pts.map((p) => ({x: p.x + 0.55, y: p.y + 0.7})).concat([{x: pts[0].x + 0.55, y: pts[0].y + 0.7}]),
    Math.max(0.4, w * 0.34), INK.soft, alpha * 0.2, true);
  void seed;
}

/** 开放轮廓。 */
function inkOpen(g, pts, w, seed, alpha = 0.9) {
  if (!pts || pts.length < 2) return;
  stroke(g, pts, w, INK.base, alpha);
  stroke(g, pts.map((p) => ({x: p.x + 0.5, y: p.y + 0.6})), Math.max(0.35, w * 0.32), INK.soft, alpha * 0.18);
  void seed;
}

/** 一片羽：基—中—尖，两侧各鼓一点，尖端收成"羽眼"。 */
function feather(g, base, ctrl, tip, w, color, alpha, seed, i) {
  if (!base || !tip) return;
  const c = ctrl ?? at(base, tip, 0.5);
  const dir = {x: tip.x - base.x, y: tip.y - base.y};
  const len = Math.hypot(dir.x, dir.y) || 1;
  const nx = -dir.y / len;
  const ny = dir.x / len;
  const wob = (hashUnit(seed, i, 1) - 0.5) * 0.8;
  const w2 = w * (1 + wob);
  const p0 = base;
  const p1 = {x: c.x + nx * w2, y: c.y + ny * w2};
  const p2 = {x: tip.x - nx * w2 * 0.25, y: tip.y - ny * w2 * 0.25};
  const p3 = {x: tip.x, y: tip.y};
  const p4 = {x: tip.x + nx * w2 * 0.25, y: tip.y + ny * w2 * 0.25};
  const p5 = {x: c.x - nx * w2, y: c.y - ny * w2};
  const plate = [p0, p1, p2, p3, p4, p5];
  fill(g, plate, color, alpha);
  stroke(g, plate, 0.95, INK.base, Math.min(1, alpha + 0.14), true);
  // 羽轴
  inkOpen(g, [p0, at(p0, p3, 0.45), p3], 0.6, seed + ':q', 0.33);
  void p2;
  void p4;
}

// ---------------------------------------------------------------------------
// 车轮（历石）
// ---------------------------------------------------------------------------
function drawWheel(g, w, wheelAngle, far) {
  if (!w) return;
  const a = far ? 0.62 : 1;
  const r = w.r;
  const {x, y} = w;
  // 胎：一圈粗墨（"石轮"的边）
  stroke(g, circlePts(x, y, r - 3.4, 40), 6.6, INK.base, 0.82 * a, true);
  // 轮缘：赭石带 + 上下两道朱线
  stroke(g, circlePts(x, y, r - 9.5, 40), 5.2, OCHRE.base, 0.55 * a, true);
  stroke(g, circlePts(x, y, r - 12.4, 40), 0.9, RED.base, 0.5 * a, true);
  // 20 枚日符刻度（随轮转）
  const ticks = [];
  for (let i = 0; i < 20; i++) {
    const ang = wheelAngle + (i / 20) * Math.PI * 2;
    const r0 = r - 16.5;
    const r1 = r - 12.2;
    ticks.push([x + Math.cos(ang) * r0, y + Math.sin(ang) * r0, x + Math.cos(ang) * r1, y + Math.sin(ang) * r1]);
  }
  segs(g, ticks, 1.6, INK.base, 0.5 * a);
  // 8 根日芒：直芒（两折的芒在缩到 1080p 时会读成"随机黑棍"，直芒才像石雕）
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const ang = wheelAngle + (i / 8) * Math.PI * 2;
    const r0 = r * 0.22;
    const r1 = r - 17;
    rays.push([x + Math.cos(ang) * r0, y + Math.sin(ang) * r0, x + Math.cos(ang) * r1, y + Math.sin(ang) * r1]);
  }
  segs(g, rays, 2.5, INK.base, 0.55 * a);
  segs(g, rays.map((s) => [s[0] + 0.9, s[1] + 1.0, s[2] + 0.9, s[3] + 1.0]), 1.1, OCHRE.light, 0.34 * a);
  // 玉毂 + 卷云
  fill(g, circlePts(x, y, 9.5, 14), JADE.base, 0.6 * a);
  stroke(g, circlePts(x, y, 9.5, 14), 1.6, INK.base, 0.75 * a, true);
  fill(g, circlePts(x, y, 4.6, 10), JADE.light, 0.55 * a);
  const curl = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const ang = u * Math.PI * 3.2 + wheelAngle * 2;
    curl.push({x: x + Math.cos(ang) * (1.6 + u * 2.6), y: y + Math.sin(ang) * (1.6 + u * 2.6)});
  }
  stroke(g, curl, 0.7, INK.base, 0.5 * a);
}

// ---------------------------------------------------------------------------
// 车架 / 传动 / 鞍 / 把
// ---------------------------------------------------------------------------
function drawFrame(g, bike) {
  const tubes = bike.tubes ?? [];
  // 管：先墨（外轮廓），再赭（内芯），最后一道朱线（"木纹"）
  for (const t of tubes) {
    if (!t || !t.a || !t.b) continue;
    const w = t.w ?? 6;
    stroke(g, [t.a, t.b], w + 3.0, INK.base, 0.75);
    stroke(g, [t.a, t.b], w, OCHRE.base, 0.6);
    stroke(g, [t.a, {x: (t.a.x + t.b.x) / 2, y: (t.a.y + t.b.y) / 2}], Math.max(1.0, w * 0.3), OCHRE.light, 0.4);
  }
  // T 形石榫：每个接头三笔（横一 + 竖二）
  const joints = [bike.rearHub, bike.bottomBracket, bike.seatCluster, bike.headTubeTop, bike.headTube, bike.stemClamp];
  for (const j of joints) {
    if (!j) continue;
    segs(g, [
      [j.x - 6, j.y - 1.6, j.x + 6, j.y - 1.6],
      [j.x - 4, j.y - 1.6, j.x - 4, j.y + 4],
      [j.x + 4, j.y - 1.6, j.x + 4, j.y + 4],
    ], 1.6, INK.base, 0.55);
    dot(g, j.x, j.y + 1.4, 1.8, 0.4);
  }
}

function drawDrive(g, bike) {
  const chain = bike.chain;
  if (chain && chain.points && chain.points.length > 6) {
    stroke(g, chain.points.concat([chain.points[0]]), 2.2, RED.deep, 0.5);
    stroke(g, chain.points.concat([chain.points[0]]), 0.8, INK.base, 0.35);
  }
  const ring = bike.chainring;
  if (ring) {
    // 石盘（链轮）：一圈墨 + 一圈赭 + 8 枚齿
    stroke(g, circlePts(ring.x, ring.y, ring.r, 24), 2.2, INK.base, 0.6, true);
    stroke(g, circlePts(ring.x, ring.y, ring.r - 2.6, 24), 2.4, OCHRE.base, 0.5, true);
    const teeth = [];
    for (let i = 0; i < 8; i++) {
      const a = (ring.angle ?? 0) + (i / 8) * Math.PI * 2;
      teeth.push([ring.x + Math.cos(a) * (ring.r - 1), ring.y + Math.sin(a) * (ring.r - 1),
        ring.x + Math.cos(a) * (ring.r + 2.4), ring.y + Math.sin(a) * (ring.r + 2.4)]);
    }
    segs(g, teeth, 1.4, INK.base, 0.45);
  }
  const cog = bike.cog;
  if (cog) {
    stroke(g, circlePts(cog.x, cog.y, cog.r, 16), 1.6, INK.base, 0.5, true);
    stroke(g, circlePts(cog.x, cog.y, cog.r - 2, 16), 1.6, OCHRE.deep, 0.4, true);
  }
}

function drawSaddle(g, bike) {
  const seat = bike.seatPath;
  const top = bike.saddleTop;
  if (!top) return;
  // 鞍：石鞍（梯形 + 席纹 + 朱边）
  const pad = [
    {x: top.x - 30, y: top.y - 2}, {x: top.x + 24, y: top.y - 4}, {x: top.x + 30, y: top.y + 6},
    {x: top.x - 34, y: top.y + 8},
  ];
  fill(g, pad, OCHRE.deep, 0.5);
  stroke(g, pad, 1.8, INK.base, 0.72, true);
  const hatch = [];
  for (let i = 0; i < 6; i++) {
    const x = top.x - 26 + i * 9;
    hatch.push([x, top.y - 1, x + 5, top.y + 7]);
    hatch.push([x + 5, top.y - 1, x, top.y + 7]);
  }
  segs(g, hatch, 0.55, PAPER.bright, 0.25);
  fillRectLocal(g, top.x - 34, top.y + 6.4, 64, 2.2, RED.base, 0.42);
  // 坐垫前的小"羽饰"
  for (let i = 0; i < 3; i++) {
    stroke(g, [{x: top.x + 24 - i * 3, y: top.y - 2}, {x: top.x + 30 - i * 4, y: top.y - 8 - i * 2}, {x: top.x + 34 - i * 4, y: top.y - 4 - i * 2}], 1.1, JADE.base, 0.4);
  }
  if (seat && seat.length > 1) stroke(g, [seat[0], seat[1]], 3.2, OCHRE.deep, 0.5);
}

function fillRectLocal(g, x, y, w, h, color, alpha) {
  g.save();
  g.globalAlpha *= clamp01(alpha);
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** 羽蛇把横杆：一条杆 + 两端各一颗蛇头。 */
function drawSerpentBar(g, bike) {
  const bar = bike.barPath;
  if (!bar || bar.length < 3) return;
  // 杆身
  ribbon(g, bar, 7.0, OCHRE.base, 0.6, {seed: SEED.bike + ':bar', taper: 0.12, swell: 0.2});
  inkOpen(g, bar, 2.0, SEED.bike + ':barl', 0.7);
  // 杆身一道朱
  ribbon(g, bar.map((p) => ({x: p.x, y: p.y - 1.6})), 1.6, RED.base, 0.5, {seed: SEED.bike + ':barr', taper: 0.2});
  // 尾端（近端）：一颗蛇头，朝后
  const tail = bar[0];
  serpHead(g, {x: tail.x - 4, y: tail.y + 2}, -2.5);
  // 首端（远端）：一颗蛇头，朝前上
  const end = bar[bar.length - 1];
  serpHead(g, {x: end.x + 6, y: end.y + 1}, 0.35);
}

/** 一枚小蛇头：楔形头 + 上颚 + 眼 + 两枚獠牙 + 一根羽。 */
function serpHead(g, p, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const R = (u, v) => ({x: p.x + u * c - v * s, y: p.y + u * s + v * c});
  const head = [R(-4, -5), R(9, -6), R(14, -1), R(9, 4), R(-2, 5)];
  fill(g, head, OCHRE.light, 0.6);
  stroke(g, head, 1.4, INK.base, 0.75, true);
  // 上颚张开
  const jaw = [R(8, 2), R(15, 5), R(10, 8), R(2, 5)];
  fill(g, jaw, RED.base, 0.4);
  stroke(g, jaw, 1.0, INK.base, 0.6, true);
  // 眼 + 獠牙
  const ey = R(4, -1.4);
  dot(g, ey.x, ey.y, 1.9, 0.75);
  segs(g, [
    [R(10, 4).x, R(10, 4).y, R(12, 6).x, R(12, 6).y],
    [R(7, 4).x, R(7, 4).y, R(8, 7).x, R(8, 7).y],
  ], 0.8, PAPER.bright, 0.7);
  // 头顶一根羽
  stroke(g, [R(-2, -5), R(-8, -10), R(-6, -15)], 1.6, JADE.base, 0.5);
}

/** 下管上的"名字字格"：鹈鹕的头 + 三枚点（专属签名）。 */
function drawGlyphPlate(g, bike) {
  const tubes = bike.tubes ?? [];
  const down = tubes.find((t) => t && t.kind === 'downTube');
  const a = down ? at(down.a, down.b, 0.46) : null;
  if (!a) return;
  const box = {x: a.x - 17, y: a.y - 30, w: 34, h: 24};
  // 底面：一块暖白的"贴片"（带朱红内框，读作字格而不是车架上的洞）
  fill(g, [
    {x: box.x + 1, y: box.y + 3}, {x: box.x + box.w - 1, y: box.y + 1},
    {x: box.x + box.w, y: box.y + box.h - 1}, {x: box.x, y: box.y + box.h + 1},
  ], PAPER.bright, 0.88);
  stroke(g, [
    {x: box.x + 1, y: box.y + 3}, {x: box.x + box.w - 1, y: box.y + 1},
    {x: box.x + box.w, y: box.y + box.h - 1}, {x: box.x, y: box.y + box.h + 1},
  ], 1.4, INK.base, 0.66, true);
  segs(g, [
    [box.x + 3, box.y + 5, box.x + box.w - 3, box.y + 3.4],
    [box.x + 3, box.y + box.h - 2, box.x + box.w - 3, box.y + box.h - 3.4],
  ], 0.8, RED.base, 0.4);
  // 鸟头（粗喙 + 眼 + 冠）
  const hx = box.x + 11;
  const hy = box.y + 10;
  fill(g, circlePts(hx, hy, 6.2, 10), PAPER.base, 0.9);
  stroke(g, circlePts(hx, hy, 6.2, 10), 1.0, INK.base, 0.7, true);
  fill(g, [{x: hx + 4, y: hy - 2}, {x: hx + 15, y: hy + 0.5}, {x: hx + 4, y: hy + 3.4}], OCHRE.light, 0.85);
  stroke(g, [{x: hx + 4, y: hy - 2}, {x: hx + 15, y: hy + 0.5}, {x: hx + 4, y: hy + 3.4}], 0.9, INK.base, 0.7, true);
  dot(g, hx + 1.4, hy - 1.2, 1.5, 0.8);
  segs(g, [[hx - 2, hy - 5.4, hx - 1, hy - 9], [hx + 1, hy - 5.8, hx + 2.4, hy - 9.4], [hx + 3, hy - 5, hx + 5, hy - 8]], 1.0, JADE.base, 0.55);
  // 三枚点（计数）
  for (let i = 0; i < 3; i++) dot(g, box.x + 8 + i * 6, box.y + box.h - 6, 1.7, 0.5);
}

function drawCrank(g, arm, plat, near) {
  if (!arm || !arm.a || !arm.b) return;
  const a = near ? 1 : 0.6;
  // 曲柄：一块四瓣石盘的"柄"
  stroke(g, [arm.a, arm.b], 4.2, OCHRE.deep, 0.55 * a);
  stroke(g, [arm.a, arm.b], 1.6, INK.base, 0.6 * a);
  fill(g, circlePts(arm.a.x, arm.a.y, 9, 12), OCHRE.base, 0.5 * a);
  stroke(g, circlePts(arm.a.x, arm.a.y, 9, 12), 1.2, INK.base, 0.6 * a, true);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    fill(g, circlePts(arm.a.x + Math.cos(ang) * 5.4, arm.a.y + Math.sin(ang) * 5.4, 2.4, 6), RED.base, 0.4 * a);
  }
  if (!plat) return;
  // 踏板：一块薄石片（用 topA/topB 定位）
  const A = plat.topA;
  const B = plat.topB;
  if (!A || !B) return;
  const slab = [
    {x: A.x, y: A.y - 1.2}, {x: B.x, y: B.y - 1.2}, {x: B.x, y: B.y + 2.4}, {x: A.x, y: A.y + 2.4},
  ];
  fill(g, slab, OCHRE.pale, 0.55 * a);
  stroke(g, slab, 1.1, INK.base, 0.65 * a, true);
  segs(g, [[A.x + 2, A.y + 0.6, B.x - 2, B.y + 0.6]], 0.7, RED.base, 0.4 * a);
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function drawBody(g, pel) {
  const body = pel.body;
  if (!body || !body.smooth || body.smooth.length < 6) return;
  const poly = body.smooth;
  // 底色：纸白（略暖）
  fill(g, poly, PAPER.bright, 0.96);
  spillLocal(g, poly, PAPER.bright, 0.2, 1.014);
  // 背披：沿 backLine 的一条窄带（只压住背脊，不把白身盖成"蓝蛋"）
  if (body.backLine && body.backLine.length > 4) {
    const b1 = body.backLine;
    const mid0 = poly.reduce((acc, p) => ({x: acc.x + p.x / poly.length, y: acc.y + p.y / poly.length}), {x: 0, y: 0});
    const innerPts = b1.map((p, i) => {
      const u = i / Math.max(1, b1.length - 1);
      const k = 0.24 + 0.16 * Math.sin(u * Math.PI);
      return {x: p.x + (mid0.x - p.x) * k, y: p.y + (mid0.y - p.y) * k};
    });
    const mantle = b1.concat(innerPts.slice().reverse());
    fill(g, mantle, BLUE.pale, 0.36);
    // 披羽：两片"瓦"（贴背的短弧；抄本只画大片的，不画一排小记号）
    for (let i = 0; i < 2; i++) {
      const t = 0.3 + i * 0.3;
      const p = b1[Math.min(b1.length - 1, Math.round(t * (b1.length - 1)))];
      const p2 = b1[Math.min(b1.length - 1, Math.round((t + 0.2) * (b1.length - 1)))];
      const arcPts = [];
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        arcPts.push({
          x: lerp(p.x, p2.x, u) + Math.sin(u * Math.PI) * 2,
          y: lerp(p.y, p2.y, u) + 10 + Math.sin(u * Math.PI) * 7,
        });
      }
      stroke(g, arcPts, 1.0, INK.base, 0.26);
    }
    inkOpen(g, b1, 1.5, SEED.rider + ':bl', 0.55);
  }
  // 腹下的一点暖影
  const bb = poly.reduce((acc, p) => ({
    x0: Math.min(acc.x0, p.x), x1: Math.max(acc.x1, p.x),
    y0: Math.min(acc.y0, p.y), y1: Math.max(acc.y1, p.y),
  }), {x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9});
  fill(g, [
    {x: bb.x0 + (bb.x1 - bb.x0) * 0.24, y: bb.y1},
    {x: bb.x1 - (bb.x1 - bb.x0) * 0.3, y: bb.y1},
    {x: bb.x1 - (bb.x1 - bb.x0) * 0.26, y: bb.y1 - 12},
    {x: bb.x0 + (bb.x1 - bb.x0) * 0.3, y: bb.y1 - 8},
  ], OCHRE.pale, 0.18);
  // 轮廓：两遍墨（主角身上不许断笔）
  inkOutline(g, poly, 3.0, SEED.rider + ':body', 0.95);
  // 腹侧三根极淡的羽线
  for (let i = 0; i < 3; i++) {
    const y = bb.y1 - 10 - i * 7;
    const x0 = bb.x0 + (bb.x1 - bb.x0) * (0.3 + i * 0.05);
    stroke(g, [{x: x0, y}, {x: x0 + (bb.x1 - bb.x0) * 0.22, y: y - 2}], 0.55, OCHRE.deep, 0.22);
  }
}

function spillLocal(g, pts, color, alpha, k) {
  const b = pts.reduce((acc, p) => ({
    x0: Math.min(acc.x0, p.x), x1: Math.max(acc.x1, p.x), y0: Math.min(acc.y0, p.y), y1: Math.max(acc.y1, p.y),
  }), {x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9});
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  fill(g, pts.map((p) => ({x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k})), color, alpha);
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || !nd.widths) return;
  const path = nd.path;
  const widths = nd.widths;
  // 逐点法线（后面要用很多次）
  const nrm = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nrm.push({x: nx / l, y: ny / l});
  }

  // 1) 肩口：颈根往身体里补一块"喇叭口"——不然颈就是一根插在蛋上的管子
  const p0 = path[0];
  const n0 = nrm[0];
  const w0 = widths[0];
  const tan0 = {x: path[1].x - p0.x, y: path[1].y - p0.y};
  const tl = Math.hypot(tan0.x, tan0.y) || 1;
  const back = {x: -tan0.x / tl, y: -tan0.y / tl};
  const eR = {x: p0.x + n0.x * w0 * 0.5, y: p0.y + n0.y * w0 * 0.5};
  const eL = {x: p0.x - n0.x * w0 * 0.5, y: p0.y - n0.y * w0 * 0.5};
  const fR = {x: eR.x + n0.x * 8 + back.x * 11, y: eR.y + n0.y * 8 + back.y * 11};
  const fL = {x: eL.x - n0.x * 8 + back.x * 11, y: eL.y - n0.y * 8 + back.y * 11};
  fill(g, [eL, eR, fR, {x: (fR.x + fL.x) * 0.5, y: (fR.y + fL.y) * 0.5}, fL], PAPER.bright, 0.95);
  stroke(g, [eL, fL], 2.2, INK.base, 0.88);
  stroke(g, [eR, fR], 1.5, INK.base, 0.6);

  // 2) 颈：纸白带 + 背侧（左侧）一条淡青 + 前侧一道灰影
  tape(g, path, widths, PAPER.bright, 0.97);
  const stripPath = [];
  const stripW = [];
  for (let i = 1; i < path.length; i++) {
    const u = i / (path.length - 1);
    if (u > 0.62) break;
    stripPath.push({x: path[i].x - nrm[i].x * widths[i] * 0.24, y: path[i].y - nrm[i].y * widths[i] * 0.24});
    stripW.push(widths[i] * 0.34 * (1 - u * 0.5));
  }
  if (stripPath.length > 1) tape(g, stripPath, stripW, BLUE.pale, 0.3);
  const shadPath = [];
  const shadW = [];
  for (let i = 1; i < path.length - 1; i++) {
    shadPath.push({x: path[i].x + nrm[i].x * widths[i] * 0.3, y: path[i].y + nrm[i].y * widths[i] * 0.3});
    shadW.push(widths[i] * 0.26);
  }
  if (shadPath.length > 1) tape(g, shadPath, shadW, INK.base, 0.08);

  // 3) 两侧墨线：正对行进方向的一侧（+法线）压重，背侧放轻
  const left = [];
  const right = [];
  for (let i = 0; i < path.length; i++) {
    const w = widths[i] * 0.5;
    left.push({x: path[i].x + nrm[i].x * w, y: path[i].y + nrm[i].y * w});
    right.push({x: path[i].x - nrm[i].x * w, y: path[i].y - nrm[i].y * w});
  }
  inkOpen(g, left, 2.3, SEED.rider + ':nl', 0.92);
  inkOpen(g, right, 1.5, SEED.rider + ':nr', 0.55);

  // 4) 两道颈纹（斜一点、淡一点——三道横纹会读成"条纹袜子"）
  for (let i = 0; i < 2; i++) {
    const k = Math.round((0.5 + i * 0.24) * (path.length - 1));
    const p = path[k];
    const w = widths[k] * 0.4;
    const nx = nrm[k].x;
    const ny = nrm[k].y;
    stroke(g, [
      {x: p.x + nx * w + ny * 2, y: p.y + ny * w - nx * 2},
      {x: p.x - nx * w + ny * 2, y: p.y - ny * w - nx * 2},
    ], 0.6, INK.base, 0.22);
  }

  // 5) 项饰：一圈玉珠 + 一枚朱红垂饰（抄本的项链）
  const ci = Math.round(path.length * 0.12);
  const cp = path[ci];
  const cw = widths[ci] * 0.5;
  for (let i = -2; i <= 2; i++) {
    const u = i / 2;
    dot(g, cp.x + u * cw * 1.6, cp.y + Math.abs(u) * 2.4, 2.6, 0.55, {color: JADE.light});
  }
  fill(g, circlePts(cp.x, cp.y + cw * 0.72, 3.4, 8), RED.base, 0.6);
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd || !hd.smooth) return;
  const pts = hd.smooth;
  fill(g, pts, PAPER.bright, 0.96);
  // 头顶一抹青：沿颅顶轮廓的一条窄带（不做成"红帽子"，也不出轮廓）
  const eye = hd.eye;
  if (eye) {
    const bb = pts.reduce((acc, p) => ({
      x0: Math.min(acc.x0, p.x), x1: Math.max(acc.x1, p.x),
      y0: Math.min(acc.y0, p.y), y1: Math.max(acc.y1, p.y),
    }), {x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9});
    const ccx = (bb.x0 + bb.x1) * 0.5;
    const ccy = (bb.y0 + bb.y1) * 0.5;
    const crown = pts.filter((p) => p.y < bb.y0 + (bb.y1 - bb.y0) * 0.54);
    if (crown.length > 3) {
      const inner = crown.map((p) => ({x: p.x + (ccx - p.x) * 0.26, y: p.y + (ccy - p.y) * 0.26}));
      fill(g, crown.concat(inner.slice().reverse()), BLUE.pale, 0.34);
      stroke(g, inner, 1.0, BLUE.base, 0.16);
    }
    // 颊上一小块赭（抄本的"颊彩"）
    fill(g, [
      {x: eye.x + 2, y: eye.y + 8}, {x: eye.x + 16, y: eye.y + 6},
      {x: eye.x + 16, y: eye.y + 18}, {x: eye.x + 2, y: eye.y + 18},
    ], OCHRE.pale, 0.3);
  }
  inkOutline(g, pts, 2.4, SEED.rider + ':head', 0.95);
  // 眉脊：一道重墨（把鹈鹕的圆头压成"斜额")
  if (eye) {
    stroke(g, [{x: eye.x - 24, y: eye.y - 12}, {x: eye.x - 4, y: eye.y - 16}, {x: eye.x + 12, y: eye.y - 8}], 2.0, INK.base, 0.7);
    // 眼：杏仁 + 黑瞳 + 红上睑
    const er = eye.r ?? 5;
    const almond = [
      {x: eye.x - er * 2.2, y: eye.y}, {x: eye.x - er * 0.8, y: eye.y - er},
      {x: eye.x + er * 1.4, y: eye.y - er * 0.7}, {x: eye.x + er * 1.9, y: eye.y + er * 0.2},
      {x: eye.x + er * 0.4, y: eye.y + er * 0.9}, {x: eye.x - er * 1.4, y: eye.y + er * 0.8},
    ];
    fill(g, almond, PAPER.bright, 0.9);
    stroke(g, almond, 1.1, INK.base, 0.82, true);
    fill(g, circlePts(eye.x, eye.y, er * 0.62, 10), INK.base, 0.9);
    stroke(g, circlePts(eye.x - er * 0.1, eye.y - er * 0.12, er * 0.24, 6), PAPER.bright, 0.9, true);
    // 上睑一道朱 + 眼后一枚 IK' 卷（"风/呼吸"）
    stroke(g, [{x: eye.x - er * 1.6, y: eye.y - er * 1.05}, {x: eye.x + er * 1.5, y: eye.y - er * 0.9}], 0.9, RED.base, 0.55);
    const ik = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      ik.push({x: eye.x - er * 2.3 - u * 3.4, y: eye.y - er * 0.2 + Math.sin(u * 4.4) * er * 0.55});
    }
    stroke(g, ik, 1.0, INK.base, 0.55);
  }
  // 冠：格查尔羽（玉底 + 朱尖 + 羽眼）——放大到一眼就能认出"冠"
  const crest = pel.crest;
  if (crest && crest.plumes && crest.plumes.length) {
    const pl = crest.plumes;
    const root = pl[0].base;
    // 三根长的"主冠羽"：从冠根扇形展开（方向随头部的 pose 走，长度给足才认得出）
    const d0 = {x: pl[0].tip.x - root.x, y: pl[0].tip.y - root.y};
    const l0 = Math.hypot(d0.x, d0.y) || 1;
    const dir0 = {x: d0.x / l0, y: d0.y / l0};
    for (let i = 0; i < 3; i++) {
      const ang = (i - 1) * 0.33;
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      const dx = dir0.x * cs - dir0.y * sn;
      const dy = dir0.x * sn + dir0.y * cs;
      const len = 30 - Math.abs(i - 1) * 4;
      const tip = {x: root.x + dx * len, y: root.y + dy * len};
      const mid = {
        x: root.x + dx * len * 0.55 + dy * 4.2,
        y: root.y + dy * len * 0.55 - dx * 4.2,
      };
      feather(g, {x: root.x + dx * 4, y: root.y + dy * 4}, mid, tip, 7.4, JADE.base, 0.46, SEED.rider + ':bigcrest', i);
      fill(g, [{x: mid.x, y: mid.y}, tip, {x: mid.x + 5, y: mid.y + 3}], RED.base, 0.36);
    }
    // 再补 3 片短羽（插在两片之间），扇面才满
    const fillers = [];
    for (let i = 0; i < pl.length - 1 && i < 3; i++) {
      const a = pl[i];
      const b = pl[i + 1];
      if (!a || !b || !a.base || !b.base) continue;
      fillers.push({
        base: {x: (a.base.x + b.base.x) * 0.5, y: (a.base.y + b.base.y) * 0.5},
        tip: {x: (a.tip.x + b.tip.x) * 0.5, y: (a.tip.y + b.tip.y) * 0.5},
      });
    }
    for (let i = 0; i < fillers.length; i++) {
      const f = fillers[i];
      const mid = at(f.base, f.tip, 0.5);
      feather(g, f.base, mid, at(mid, f.tip, 0.92), 6.2, JADE.light, 0.4, SEED.rider + ':crestf', i);
    }
    for (let i = 0; i < pl.length; i++) {
      const f = pl[i];
      if (!f || !f.base || !f.tip) continue;
      const mid = f.ctrl ?? at(f.base, f.tip, 0.5);
      const tipC = {x: f.tip.x + (f.tip.x - mid.x) * 0.34, y: f.tip.y + (f.tip.y - mid.y) * 0.34};
      feather(g, f.base, mid, tipC, 8.4 - i * 0.7, JADE.base, 0.5, SEED.rider + ':crest', i);
      // 羽尖朱红
      fill(g, [{x: mid.x, y: mid.y}, {x: tipC.x, y: tipC.y}, {x: mid.x + 6, y: mid.y + 4}], RED.base, 0.4);
      dot(g, at(mid, tipC, 0.7).x, at(mid, tipC, 0.7).y, 2.2, 0.42);
    }
    // 冠根：一道贴着头顶的薄朱线 + 三枚玉珠（不是一条"帽檐"）
    const band = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      band.push({x: root.x - 12 + u * 24, y: root.y + 2 + Math.sin(u * Math.PI) * -5});
    }
    stroke(g, band, 2.4, RED.base, 0.32);
    for (let i = 0; i < 3; i++) dot(g, root.x - 7 + i * 7, root.y - 4, 2.3, 0.5, {color: JADE.light});
  }
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  const pouch = bd.pouch;
  const bill = bd.topOutline;
  const gape = bd.gape;

  // 1) 喉囊：朱红 + 袋底积色 + 四道囊褶 + 袋底水光（不是一块红气球）
  if (pouch && pouch.outline && pouch.outline.length > 4) {
    const out = pouch.outline;
    const n = out.length;
    fill(g, out, RED.base, 0.68);
    // 袋底积色（三层同心柔暗，**往囊里收**，不能漏到轮廓外）
    const deep = pouch.deepest;
    if (deep) {
      const inX = deep.x - 3;
      const inY = deep.y - 12;
      fill(g, circlePts(inX, inY, 13, 14), RED.deep, 0.07);
      fill(g, circlePts(inX, inY, 8, 12), RED.deep, 0.07);
      fill(g, circlePts(inX, inY, 4, 10), RED.deep, 0.07);
    }
    // 囊褶：从喙根向袋底散开的四道
    const hub = {x: out[0].x, y: out[0].y};
    for (let i = 0; i < 4; i++) {
      const t = 0.34 + i * 0.17;
      const q = out[Math.min(n - 1, Math.round(t * (n - 1)))];
      const midP = {x: (hub.x + q.x) * 0.5 + 3, y: (hub.y + q.y) * 0.5 + 2};
      stroke(g, [at(hub, q, 0.22), midP, q], 1.0, RED.deep, 0.3);
    }
    // 袋底两道水光（抄本里"囊中有水"就这么两笔）
    if (deep) {
      for (let i = 0; i < 2; i++) {
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          pts.push({x: deep.x - 14 + u * 26, y: deep.y - 14 + i * 5 + Math.sin(u * 6.2 + i) * 2});
        }
        stroke(g, pts, 1.0, PAPER.bright, 0.2);
      }
    }
    inkOutline(g, out, 2.1, SEED.rider + ':pouch', 0.9);
    // 袋底那道"重朱"（只压中段，不绕一整圈）
    const rim = out.slice(Math.floor(n * 0.34), Math.floor(n * 0.88));
    if (rim.length > 2) stroke(g, rim, 3.0, RED.deep, 0.38);
  }

  // 2) 上喙：赭石的长板 + 下缘压深 + 喙脊 + 喙尖的"石钮"
  if (!bill || bill.length < 4) return;
  fill(g, bill, OCHRE.light, 0.86);
  fill(g, bill.slice(0, Math.max(4, Math.floor(bill.length * 0.62))), OCHRE.base, 0.14);
  inkOutline(g, bill, 2.1, SEED.rider + ':bill', 0.9);
  if (gape && gape.length > 2) {
    stroke(g, gape, 1.4, INK.base, 0.66);
    stroke(g, gape.map((p) => ({x: p.x, y: p.y + 1.4})), 0.6, RED.base, 0.32);
  }
  const ridge = bill.slice(0, Math.max(3, Math.floor(bill.length * 0.55)));
  inkOpen(g, ridge, 1.6, SEED.rider + ':ridge', 0.9);
  stroke(g, ridge.map((p) => ({x: p.x, y: p.y + 1.9})), 0.6, PAPER.bright, 0.5);
  // 喙尖：一枚圆的"石钮" + 一道短钩（不再是钓鱼钩）
  const hook = bill[bill.length - 1];
  if (hook) {
    fill(g, circlePts(hook.x - 1.5, hook.y + 1.6, 3.4, 8), OCHRE.deep, 0.34);
    stroke(g, circlePts(hook.x - 1.5, hook.y + 1.6, 3.4, 8), 0.9, INK.base, 0.6, true);
    stroke(g, [{x: hook.x - 6, y: hook.y - 1.6}, {x: hook.x - 1, y: hook.y + 1}, {x: hook.x - 2.5, y: hook.y + 3.4}], 1.2, INK.base, 0.7);
  }
  // 鼻孔：喙脊前段一道短缝 + 一点深色
  const np = bill[Math.round(bill.length * 0.25)];
  segs(g, [[np.x + 1, np.y + 2, np.x + 6, np.y + 3]], 0.8, INK.base, 0.6);
  // 喙根的朱红环（"箍"）
  fillRectLocal(g, bill[0].x - 4, bill[0].y - 4, 8, 7, RED.base, 0.45);
}

function drawTail(g, pel) {
  const tail = pel.tail;
  if (!tail || !tail.feathers) return;
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    if (!f || !f.base || !f.tip) continue;
    const base = f.base;
    const ctrl = f.ctrl ?? at(f.base, f.tip, 0.5);
    // 尾羽：玉青的宽片（太细会读成一把草）
    const w = Math.max(7.2, (f.width ?? 8) * 1.5);
    feather(g, base, ctrl, f.tip, w * 0.5, BLUE.pale, 0.52, SEED.rider + ':tail', i);
    // 第二层：短一截的深青，压在羽根
    feather(g, base, ctrl, at(base, f.tip, 0.62), 3.0, BLUE.deep, 0.22, SEED.rider + ':tail2', i + 9);
    // 羽尖一点墨
    stroke(g, [at(base, f.tip, 0.86), f.tip], 1.0, INK.base, 0.4);
  }
}

function drawWing(g, wing, far) {
  if (!wing || !wing.outline || wing.outline.length < 4) return;
  const a = far ? 0.6 : 1;
  // 翼板：淡青（平涂，不做半透明——半透明会让白腹透成鱼肚）
  fill(g, wing.outline, BLUE.pale, 0.62 * a);
  fill(g, wing.outline, BLUE.base, 0.10 * a);
  // 腕上玉环
  if (wing.wrist) {
    fill(g, circlePts(wing.wrist.x, wing.wrist.y, 6.4, 10), JADE.base, 0.5 * a);
    stroke(g, circlePts(wing.wrist.x, wing.wrist.y, 6.4, 10), 1.1, INK.base, 0.6 * a, true);
  }
  // 前缘一道重墨
  if (wing.leading && wing.leading.length > 2) inkOpen(g, wing.leading, 2.0, SEED.rider + ':wl', 0.85 * a);
  // 后缘
  if (wing.trailing && wing.trailing.length > 2) stroke(g, wing.trailing, 3.0, BLUE.base, 0.22 * a);
  inkOutline(g, wing.outline, 2.1, SEED.rider + ':wing', 0.9 * a);
  // 覆羽：五片"鳞"（短弧 + 一道细双线；只画一道会读成"圆点"）
  if (wing.coverts) {
    for (let i = 0; i < wing.coverts.length; i++) {
      const c = wing.coverts[i];
      if (!c || !c.base || !c.tip) continue;
      const mid = c.ctrl ?? at(c.base, c.tip, 0.5);
      const ex = {x: c.tip.x + (c.tip.x - c.base.x) * 0.3, y: c.tip.y + (c.tip.y - c.base.y) * 0.3};
      stroke(g, [c.base, mid, ex], 1.5, INK.base, 0.34 * a);
      stroke(g, [at(c.base, ex, 0.3), at(mid, ex, 0.52), at(ex, c.tip, 0.2)], 0.6, INK.soft, 0.22 * a);
    }
  }
  // 初级飞羽：五根"手指"，压在把上
  if (wing.primaries) {
    for (let i = 0; i < wing.primaries.length; i++) {
      const f = wing.primaries[i];
      if (!f || !f.base || !f.tip) continue;
      const mid = f.ctrl ?? at(f.base, f.tip, 0.5);
      // 指节处的折角（抄本的羽毛是"折"的，不是弧的）
      const kx = mid.x + (f.tip.x - f.base.x) * 0.08;
      const ky = mid.y + (f.tip.y - f.base.y) * 0.08;
      const len = Math.hypot(f.tip.x - f.base.x, f.tip.y - f.base.y) || 1;
      const nx = -(f.tip.y - f.base.y) / len;
      const ny = (f.tip.x - f.base.x) / len;
      const ww = (i < 2 ? 6.4 : 5.2) * a;
      const plate = [
        f.base,
        {x: kx + nx * ww, y: ky + ny * ww},
        {x: f.tip.x + nx * ww * 0.4, y: f.tip.y + ny * ww * 0.4},
        {x: f.tip.x, y: f.tip.y},
        {x: f.tip.x - nx * ww * 0.5, y: f.tip.y - ny * ww * 0.5},
        {x: kx - nx * ww, y: ky - ny * ww},
      ];
      fill(g, plate, BLUE.base, 0.30 * a);
      stroke(g, plate, 1.5, INK.base, 0.78 * a, true);
      stroke(g, [f.base, {x: kx, y: ky}, f.tip], 0.6, INK.soft, 0.35 * a);
      // 指尖一枚朱点
      dot(g, f.tip.x, f.tip.y, 1.4, 0.35 * a);
    }
  }
}

function drawLeg(g, leg, far) {
  if (!leg || !leg.hip || !leg.knee || !leg.ankle) return;
  const a = far ? 0.62 : 1;
  // 两段腿：赭石，两侧压墨
  for (const [p, q, w] of [[leg.hip, leg.knee, 7.0], [leg.knee, leg.ankle, 5.0]]) {
    const nx = -(q.y - p.y);
    const ny = q.x - p.x;
    const l = Math.hypot(nx, ny) || 1;
    const off = {x: (nx / l) * w * 0.5, y: (ny / l) * w * 0.5};
    fill(g, [
      {x: p.x + off.x, y: p.y + off.y}, {x: q.x + off.x, y: q.y + off.y},
      {x: q.x - off.x, y: q.y - off.y}, {x: p.x - off.x, y: p.y - off.y},
    ], OCHRE.base, 0.62 * a);
    stroke(g, [{x: p.x + off.x, y: p.y + off.y}, {x: q.x + off.x, y: q.y + off.y}], 1.2, INK.base, 0.72 * a);
    stroke(g, [{x: p.x - off.x, y: p.y - off.y}, {x: q.x - off.x, y: q.y - off.y}], 1.0, INK.base, 0.6 * a);
  }
  // 膝、踝的关节
  fill(g, circlePts(leg.knee.x, leg.knee.y, 3.4, 8), OCHRE.light, 0.5 * a);
  stroke(g, circlePts(leg.knee.x, leg.knee.y, 3.4, 8), 0.8, INK.base, 0.6 * a, true);
  // 踝上一道玉环
  fill(g, circlePts(leg.ankle.x, leg.ankle.y - 2, 4.4, 8), JADE.base, 0.5 * a);
  stroke(g, circlePts(leg.ankle.x, leg.ankle.y - 2, 4.4, 8), 0.8, INK.base, 0.6 * a, true);
  // 蹼足：三瓣
  const foot = leg.foot;
  if (foot && foot.outline) {
    fill(g, foot.outline, OCHRE.pale, 0.5 * a);
    stroke(g, foot.outline, 1.2, INK.base, 0.75 * a, true);
    for (const [p, q] of [[foot.heel, foot.ball], [foot.ball, foot.toeA], [foot.ball, foot.toeB], [foot.ball, foot.toeC]]) {
      if (!p || !q) continue;
      stroke(g, [p, q], 0.7, INK.soft, 0.45 * a);
    }
    const toes = [];
    for (const [p, q] of [[foot.toeA, foot.clawA], [foot.toeB, foot.clawB], [foot.toeC, foot.clawC]]) {
      if (!p || !q) continue;
      toes.push([p.x, p.y, q.x, q.y]);
    }
    segs(g, toes, 1.1, INK.base, 0.6 * a);
  }
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
export function drawCodexRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const bike = pose.bike;
  const pel = pose.pelican;
  const wheelAngle = bike.meta && Number.isFinite(bike.meta.wheelAngle) ? bike.meta.wheelAngle : (bike.rearWheel.angle ?? 0);

  g.save();
  applyFit(g, pose);

  // 远端
  drawLeg(g, pel.legFar, true);
  drawWing(g, pel.wingFar, true);
  drawCrank(g, bike.crankArmFar, bike.pedalPlatformFar, false);

  // 车
  drawWheel(g, bike.rearWheel, wheelAngle, false);
  drawWheel(g, bike.frontWheel, wheelAngle, false);
  drawFrame(g, bike);
  drawDrive(g, bike);
  drawCrank(g, bike.crankArmNear, bike.pedalPlatformNear, true);
  drawSaddle(g, bike);
  drawGlyphPlate(g, bike);
  drawSerpentBar(g, bike);

  // 鸟
  drawTail(g, pel);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawHead(g, pel);
  drawBeak(g, pel);
  drawWing(g, pel.wingNear, false);
  drawLeg(g, pel.legNear, false);

  g.restore();
  void ctx;
}

export default drawCodexRider;
