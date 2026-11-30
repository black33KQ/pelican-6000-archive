// S03 · 鹈鹕与自行车的拓片重绘（逐关节读舞台传入的 pose，不重解姿态）。
//
// 这不是「给中性鹈鹕换色」：鹈鹕与车都被当成石匠刻出来的浮雕——
//   阳刻实心（受墨少的凸面）+ 刻壁（凸面边缘没吃到墨）+ 阴刻槽（刻进去的沟）。
// 一套画法交给 carver，墨层与破洞里的石层各跑一次：几何一字不差，只有材质不同。
// 羽不是一片片画的，是一排排刻的；辐、链、齿、缰都是槽；车架上还刻了云雷纹。
// 把手上加一枚铜铃（第 3 小节强拍 4.00 s 摇响），座后挑一面小幡。
import {TAU, clamp} from '../../kit/ink/geometry.js';
import {BEATS, SEED} from './palette.js';

const WALL = 2.6;
const WALL_FAR = 2.0;

function bandPoly(pts, widths) {
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const w = (widths[i] ?? widths[0]) * 0.5;
    left.push({x: pts[i].x + nx * w, y: pts[i].y + ny * w});
    right.push({x: pts[i].x - nx * w, y: pts[i].y - ny * w});
  }
  return left.concat(right.reverse());
}

function circlePts(cx, cy, r, n = 34, phase = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * TAU;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

/** 回纹（云雷纹）：一个小方螺旋，汉代车器上就有。 */
function meander(K, x, y, angle, size, seed) {
  const g = K.g;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const s = size;
  const pts = [
    {x: -s, y: s}, {x: -s, y: -s}, {x: s, y: -s}, {x: s, y: s * 0.4},
    {x: -s * 0.42, y: s * 0.4}, {x: -s * 0.42, y: -s * 0.42}, {x: s * 0.42, y: -s * 0.42},
  ];
  K.cut( pts, {w: Math.max(0.7, s * 0.2), a: 0.55});
  g.restore();
}

/** 刻壁轮：白刻壁 + 实心轮辋 + 内刻槽 + 白辐 + 毂。 */
function reliefWheel(K, wheel, {seed, spokes = 12, far = false}) {
  const g = K.g;
  const {x, y, r, angle} = wheel;
  const face = far ? K.mat.faceFar : K.mat.face;
  const wallA = far ? 0.7 : 0.92;
  // 外刻壁
  K.line( circlePts(x, y, r, 40), {w: WALL * 2, a: wallA, close: true});
  // 轮辋（实心）
  K.line( circlePts(x, y, r - 2.0, 40), {w: 5.4, color: face, a: 1, close: true});
  // 内刻槽
  K.line( circlePts(x, y, r - 5.6, 36), {w: 1.5, a: far ? 0.4 : 0.68, close: true});
  // 辐
  for (let i = 0; i < spokes; i++) {
    const a = angle + (i / spokes) * TAU;
    K.line( [
      {x: x + Math.cos(a) * 8.5, y: y + Math.sin(a) * 8.5},
      {x: x + Math.cos(a) * (r - 7.0), y: y + Math.sin(a) * (r - 7.0)},
    ], {w: far ? 1.1 : 1.7, a: far ? 0.45 : 0.88});
  }
  // 毂
  K.mass( circlePts(x, y, 7.4, 14), {face, wallW: 1.9, wallA: far ? 0.6 : 0.9});
  K.line( circlePts(x, y, 3.0, 10), {w: 1.4, a: far ? 0.4 : 0.8, close: true});
  g.save();
  g.globalAlpha *= far ? 0.4 : 0.9;
  g.fillStyle = K.mat.paper;
  g.beginPath();
  g.arc(x, y, 1.3, 0, TAU);
  g.fill();
  g.restore();
  // 轮上的石花
  K.specks( circlePts(x, y, r - 2, 22), {count: far ? 2 : 4, seed: seed + ':sp', maxR: 2.0, a: 0.35, clip: true});
}

/** 一根管：刻壁 + 实心 + 中线白槽。 */
function tube(K, a, b, w, {seed, far = false, grooveA = 0.5}) {
  const g = K.g;
  const face = far ? K.mat.faceFar : K.mat.face;
  const wallA = far ? 0.62 : 0.92;
  const lw = Math.max(2.0, w);
  g.save();
  g.globalAlpha *= wallA;
  g.strokeStyle = K.mat.paper;
  g.lineWidth = lw + WALL * 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
  g.save();
  g.strokeStyle = face;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
  if (grooveA > 0) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    K.cut( [{x: a.x + (b.x - a.x) * 0.16, y: a.y + (b.y - a.y) * 0.16}, {x: mx, y: my}, {x: b.x - (b.x - a.x) * 0.16, y: b.y - (b.y - a.y) * 0.16}], {
      w: Math.max(0.8, lw * 0.24), a: grooveA * (far ? 0.6 : 1),
    });
  }
}

/** 把手上的一枚铜铃。 */
function bell(K, grip, t) {
  const g = K.g;
  const bx = grip.x + 5.5;
  const by = grip.y - 4.5;
  K.mass( circlePts(bx, by, 4.6, 12), {face: K.mat.face, wallW: 1.7, wallA: 0.9});
  K.cut( circlePts(bx, by, 2.4, 10), {w: 1.0, a: 0.6, close: true});
  K.cut( [{x: bx, y: by + 1}, {x: bx + 0.6, y: by + 3.4}], {w: 1.2, a: 0.7});
  // 摇铃的几道短线（4.00 s 起 1.15 s 内）
  const ring = t >= BEATS.bell && t <= BEATS.bell + 1.15;
  if (ring) {
    for (let i = 0; i < 3; i++) {
      const a = -2.4 + i * 0.32;
      K.cut( [
        {x: bx + Math.cos(a) * 7, y: by + Math.sin(a) * 7},
        {x: bx + Math.cos(a) * 10.5, y: by + Math.sin(a) * 10.5},
      ], {w: 1.2, a: 0.55});
    }
  }
}

/** 座后短杆挑的一面小幡：窄长的燕尾旗，按 localT 平稳飘。 */
function drawFlag(K, bike, t, seed) {
  const g = K.g;
  const r = bike.saddleRear;
  if (!r) return;
  const foot = {x: r.x - 2, y: r.y + 6};
  const top = {x: r.x - 12, y: r.y - 52};
  // 短杆
  tube(K, foot, top, 2.4, {seed: seed + ':pole', grooveA: 0.2});
  // 杆头的小铜饰
  K.mass( circlePts(top.x, top.y - 1.5, 2.4, 10), {face: K.mat.face, wallW: 1.2, wallA: 0.85});
  // 幡：窄长的竖旗，右下角收成燕尾；飘动量只读 localT
  const fl = Math.sin(t * 5.2 + 0.7) * 2.6 + Math.sin(t * 9.1 + 1.4) * 1.0;
  const pts = [
    {x: top.x + 1.0, y: top.y + 2.0},
    {x: top.x - 20, y: top.y + 7.0 + fl},
    {x: top.x - 17, y: top.y + 14.0 + fl * 0.6},
    {x: top.x - 21, y: top.y + 24.0 + fl * 0.9},
    {x: top.x - 16, y: top.y + 25.0 + fl * 0.9},
    {x: top.x - 19, y: top.y + 42.0 + fl * 1.2},
    {x: top.x + 1.0, y: top.y + 38.0 + fl * 0.4},
  ];
  K.mass( pts, {face: K.mat.face, wallW: 1.9, wallA: 0.9});
  // 两道沟：幡面不是一块死黑
  K.cut( [
    {x: top.x - 3, y: top.y + 8.0 + fl * 0.2},
    {x: top.x - 15, y: top.y + 10.0 + fl * 0.5},
  ], {w: 1.0, a: 0.42});
  K.cut( [
    {x: top.x - 2, y: top.y + 18.0 + fl * 0.3},
    {x: top.x - 17, y: top.y + 19.0 + fl * 0.6},
  ], {w: 0.9, a: 0.32});
  // 幡面上两粒石花
  K.specks( pts, {count: 2, seed: seed + ':spk', maxR: 1.2, a: 0.32, clip: true});
}

/**
 * 主入口：pose 已是本画幅坐标。
 * @param {object} K carver（绑定了 2D 上下文与材质）
 * @param {object} pose PelicanPose v2（transformPose 之后）
 * @param {object} ctx 舞台上下文（只用 localT）
 */
export function drawTuoRider(K, pose, ctx) {
  const g = K.g;
  if (!pose || !pose.bike || !pose.pelican) return;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const t = clamp(lt, -1, 8);
  const bike = pose.bike;
  const pel = pose.pelican;
  const seed = SEED.rig;
  const tail = pel.tail?.feathers ?? [];
  const crest = pel.crest?.plumes ?? [];
  const bodyPoly = pel.body?.smooth ?? [];
  const neck = pel.neckDetail;
  const head = pel.headDetail;
  const beak = pel.beakDetail;
  const pouch = beak?.pouch ?? null;
  const wingN = pel.wingNear;
  const wingF = pel.wingFar;

  // ---- 轮 ----
  reliefWheel(K, bike.rearWheel, {seed: seed + ':rw'});
  reliefWheel(K, bike.frontWheel, {seed: seed + ':fw'});

  // ---- 远侧曲柄/踏板（在车架后）----
  if (bike.crankArmFar) tube(K, bike.crankArmFar.a, bike.crankArmFar.b, 4.2, {seed: seed + ':cf', far: true, grooveA: 0.2});
  if (bike.pedalPlatformFar) {
    const p = bike.pedalPlatformFar;
    tube(K, {x: p.topA.x, y: p.topA.y}, {x: p.topB.x, y: p.topB.y}, 3.4, {seed: seed + ':pf', far: true, grooveA: 0});
  }

  // ---- 车架 ----
  const tubes = Array.isArray(bike.tubes) ? bike.tubes : [];
  for (const tb of tubes) tube(K, tb.a, tb.b, tb.w ?? 5, {seed: seed + ':tube:' + tb.kind});
  // 车架上的云雷纹（下管 / 上管各一个）
  for (const tb of tubes) {
    if (tb.kind !== 'downTube' && tb.kind !== 'topTube') continue;
    const ang = Math.atan2(tb.b.y - tb.a.y, tb.b.x - tb.a.x);
    const k = tb.kind === 'downTube' ? 0.44 : 0.6;
    meander(K, tb.a.x + (tb.b.x - tb.a.x) * k, tb.a.y + (tb.b.y - tb.a.y) * k, ang, 3.0, seed + tb.kind);
  }
  // 车把
  if (Array.isArray(bike.barPath) && bike.barPath.length > 1) {
    for (let i = 1; i < bike.barPath.length; i++) {
      tube(K, bike.barPath[i - 1], bike.barPath[i], 4.4, {seed: seed + ':bar' + i, grooveA: 0.35});
    }
  }
  // 座
  if (bike.saddleRear && bike.saddleNose) {
    const r = bike.saddleRear;
    const n = bike.saddleNose;
    const top = bike.saddleTop ?? {x: (r.x + n.x) / 2, y: r.y};
    K.mass( [
      {x: r.x - 2, y: r.y - 6}, {x: top.x, y: top.y - 8}, {x: n.x + 3, y: n.y - 4},
      {x: n.x + 1, y: n.y + 4}, {x: top.x, y: top.y + 3}, {x: r.x - 4, y: r.y + 3},
    ], {wallW: 2.2, wallA: 0.9, smooth: true, smoothK: 3});
    K.cut( [{x: r.x + 4, y: top.y - 4}, {x: n.x - 6, y: n.y - 2}], {w: 1.1, a: 0.5});
    K.cut( [{x: r.x + 6, y: top.y + 1}, {x: n.x - 8, y: n.y + 2}], {w: 1.0, a: 0.35});
    // 座后小幡（在鹈鹕躯干之下，尾巴之上）
    drawFlag(K, bike, t, seed + ':flag');
  }
  // 链盘 + 齿 + 链
  if (bike.chainring) {
    const cr = bike.chainring;
    K.line( circlePts(cr.x, cr.y, cr.r, 26), {w: WALL * 1.7, a: 0.9, close: true});
    K.line( circlePts(cr.x, cr.y, cr.r, 26), {w: 4.2, color: K.mat.face, close: true});
    K.line( circlePts(cr.x, cr.y, cr.r - 2.4, 22), {w: 1.2, a: 0.6, close: true});
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + (cr.angle ?? 0);
      K.line( [
        {x: cr.x + Math.cos(a) * (cr.r + 0.6), y: cr.y + Math.sin(a) * (cr.r + 0.6)},
        {x: cr.x + Math.cos(a) * (cr.r + 3.4), y: cr.y + Math.sin(a) * (cr.r + 3.4)},
      ], {w: 1.8, a: 0.75});
    }
  }
  if (bike.chain && Array.isArray(bike.chain.points) && bike.chain.points.length > 2) {
    const cp = bike.chain.points;
    // 白点链：每 ~3.2 单位一点
    let carry = 0;
    for (let i = 1; i < cp.length; i++) {
      const a = cp[i - 1];
      const b = cp[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      carry += d;
      const n = Math.max(1, Math.round(d / 3.2));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        g.save();
        g.globalAlpha *= 0.7;
        g.fillStyle = K.mat.paper;
        g.beginPath();
        g.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 1.0, 0, TAU);
        g.fill();
        g.restore();
      }
    }
  }

  // ---- 远翼 / 远腿（在身体后）----
  if (wingF) drawWing(K, wingF, {seed: seed + ':wf', far: true});
  if (pel.legFar) drawLeg(K, pel.legFar, {seed: seed + ':lf', far: true});

  // ---- 尾羽（身体后：每根都做成实心羽，白缘分得开）----
  if (tail.length) {
    const root = pel.tail?.root ?? tail[0].base;
    for (let i = 0; i < tail.length; i++) {
      const f = tail[i];
      // 尾羽整体下垂一点（汉画里的尾是垂的，不是平伸的扇子）
      const rot = 0.22;
      const cr = Math.cos(rot);
      const srr = Math.sin(rot);
      const drop = (p) => ({
        x: f.base.x + (p.x - f.base.x) * cr - (p.y - f.base.y) * srr,
        y: f.base.y + (p.x - f.base.x) * srr + (p.y - f.base.y) * cr,
      });
      const tip = drop(f.tip);
      const ctrl = drop(f.ctrl ?? {x: (f.base.x + f.tip.x) / 2, y: (f.base.y + f.tip.y) / 2});
      const wide = Math.max(3.0, (f.width ?? 10) * 0.44);
      K.mass( bandPoly([f.base, ctrl, tip], [wide, wide * 0.7, 1.2]), {
        face: K.mat.face, wallW: 1.6, wallA: 0.8, faceA: 0.96, smooth: true, smoothK: 3,
      });
      K.cut( [f.base, ctrl, tip], {w: 1.0, a: 0.32, smooth: true});
    }
    K.specks( [root, tail[0].tip, tail[tail.length - 1].tip], {count: 0, seed: seed + ':tsp'});
  }

  // ---- 躯干 ----
  if (bodyPoly.length > 2) {
    K.mass( bodyPoly, {wallW: WALL, wallA: 0.94, smooth: true, smoothK: 4});
    // 背脊：一道粗白槽
    if (pel.body?.backLine?.length > 2) {
      K.groove( pel.body.backLine, {w: 2.4, a: 0.55, smooth: true, smoothK: 4, shadow: 0.8});
    }
    // 羽排：每排只刻一条扇贝线（汉匠刻羽是「排」，不是「片」），再点几刀短刻
    const rows = pel.body?.featherRows ?? [];
    for (let r = 0; r < rows.length; r++) {
      const items = rows[r].items ?? [];
      if (items.length > 1) {
        K.cut( items.map((f) => f.tip), {w: 1.5 - r * 0.15, a: 0.42 - r * 0.07, smooth: true});
      }
      for (let i = 0; i < items.length; i += 2) {
        const f = items[i];
        K.cut( [f.base, f.ctrl, f.tip], {w: 0.95, a: 0.22 - r * 0.03});
      }
    }
    const sc = pel.body?.scapulars ?? [];
    for (let i = 0; i < sc.length; i++) {
      K.cut( [sc[i].base, sc[i].ctrl, sc[i].tip], {w: 1.4, a: 0.48});
    }
    // 体侧三道长流刻线：从肩到臀，顺着体轴（石匠刻体块的习惯）
    if (bodyPoly.length > 3) {
      let minX = 1e9;
      let maxX = -1e9;
      let minY = 1e9;
      let maxY = -1e9;
      for (const p of bodyPoly) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
      g.save();
      g.beginPath();
      g.moveTo(bodyPoly[0].x, bodyPoly[0].y);
      for (let i = 1; i < bodyPoly.length; i++) g.lineTo(bodyPoly[i].x, bodyPoly[i].y);
      g.closePath();
      g.clip();
      for (let i = 0; i < 3; i++) {
        const y0 = minY + 20 + i * 15;
        K.cut( [
          {x: minX + 8, y: y0 + 6},
          {x: minX + (maxX - minX) * 0.4, y: y0},
          {x: maxX - 8, y: y0 + 5},
        ], {w: 1.0, a: 0.2, smooth: true});
      }
      g.restore();
    }
    K.specks( bodyPoly, {count: 9, seed: seed + ':bsp', maxR: 2.4, a: 0.34});
    K.flakeEdge( bodyPoly, {count: 4, seed: seed + ':bflk', minR: 1.0, maxR: 2.4, a: 0.75});
    K.chiselTicks( bodyPoly, {count: 7, seed: seed + ':bch', len: 5, a: 0.4});
  }

  // ---- 近腿 + 蹼足（压住踏板）----
  if (bike.pedalPlatformNear) {
    const p = bike.pedalPlatformNear;
    tube(K, {x: p.topA.x, y: p.topA.y}, {x: p.topB.x, y: p.topB.y}, 3.8, {seed: seed + ':pn', grooveA: 0.4});
  }
  if (bike.crankArmNear) tube(K, bike.crankArmNear.a, bike.crankArmNear.b, 5.0, {seed: seed + ':cn', grooveA: 0.45});
  if (pel.legNear) drawLeg(K, pel.legNear, {seed: seed + ':ln', far: false});

  // ---- 颈 ----
  if (neck && Array.isArray(neck.path) && neck.path.length > 2) {
    const widths = (neck.widths ?? []).map((w) => Math.max(6, w * 0.9));
    K.mass( bandPoly(neck.path, widths), {wallW: 2.2, wallA: 0.9, smooth: true, smoothK: 3});
    // 颈内一道细白槽 + 颈后一列短覆羽（汉匠：颈毛是一排刻痕）
    const inner = neck.path.map((p, i) => {
      const a = neck.path[Math.max(0, i - 1)];
      const b = neck.path[Math.min(neck.path.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      const w = (widths[i] ?? 10) * 0.34;
      return {x: p.x - (dy / l) * w, y: p.y + (dx / l) * w};
    });
    K.cut( inner, {w: 1.2, a: 0.42, smooth: true});
    const cov = neck.coverts ?? [];
    for (let i = 0; i < cov.length; i++) {
      const f = cov[i];
      K.cut( [f.base, f.ctrl, f.tip], {w: 1.1, a: 0.4});
    }
    if (neck.from && neck.to) K.cut( [{x: neck.from.x, y: neck.from.y - 1}, {x: neck.from.x + 3, y: neck.from.y + 2}], {w: 1.4, a: 0.5});
  }

  // ---- 头 ----
  if (head?.smooth?.length > 2) {
    K.mass( head.smooth, {wallW: 2.3, wallA: 0.92, smooth: true, smoothK: 3});
    const eye = head.eye;
    if (eye) {
      K.line( circlePts(eye.x, eye.y, eye.r * 0.95, 12), {w: 1.6, a: 0.9, close: true});
      g.save();
      g.globalAlpha *= 0.95;
      g.fillStyle = K.mat.paper;
      g.beginPath();
      g.arc(eye.x, eye.y, eye.r * 0.66, 0, TAU);
      g.fill();
      g.fillStyle = K.mat.pit;
      g.beginPath();
      g.arc(eye.x + 0.4, eye.y - 0.2, eye.r * 0.3, 0, TAU);
      g.fill();
      g.restore();
    }
    // 进贤冠：低冠、后倾、两道梁
    g.save();
    g.translate(head.x ?? pel.head.x, head.y ?? pel.head.y);
    g.rotate((head.angle ?? 0) * 0.6);
    const r = head.r ?? pel.head.r ?? 22;
    // 低进贤冠：帽口压在额上，冠体后倾，两道梁
    const hat = [
      {x: -r * 0.92, y: -r * 0.44}, {x: -r * 0.78, y: -r * 1.16}, {x: r * 0.1, y: -r * 1.3},
      {x: r * 0.66, y: -r * 0.9}, {x: r * 0.62, y: -r * 0.42},
    ];
    K.mass( hat, {wallW: 1.9, wallA: 0.9, smooth: true, smoothK: 3});
    K.cut( [{x: -r * 0.86, y: -r * 0.52}, {x: r * 0.6, y: -r * 0.5}], {w: 1.5, a: 0.7});
    K.cut( [{x: -r * 0.7, y: -r * 0.82}, {x: r * 0.5, y: -r * 0.88}], {w: 1.2, a: 0.5});
    K.cut( [{x: -r * 0.62, y: -r * 1.04}, {x: r * 0.42, y: -r * 1.1}], {w: 1.0, a: 0.4});
    // 冠缨（颌下一道）
    K.cut( [{x: -r * 0.9, y: -r * 0.4}, {x: -r * 0.5, y: r * 0.5}, {x: 0.2 * r, y: r * 0.72}], {w: 1.1, a: 0.35, smooth: true});
    g.restore();
  }

  // ---- 喙 + 喉囊 ----
  if (beak?.topOutline?.length > 2) {
    K.mass( beak.topOutline, {wallW: 2.2, wallA: 0.92, smooth: true, smoothK: 3});
    // 喙缝（gape）：一道白槽，把上下喙分开
    if (Array.isArray(beak.gape) && beak.gape.length > 2) {
      K.groove( beak.gape, {w: 1.5, a: 0.75, smooth: true, smoothK: 3, shadow: 0.6});
    }
    // 喙脊
    if (Array.isArray(beak.ridge) && beak.ridge.length > 2) {
      K.cut( beak.ridge, {w: 1.1, a: 0.4, smooth: true});
    }
    // 鼻孔
    if (beak.center) {
      g.save();
      g.globalAlpha *= 0.6;
      g.fillStyle = K.mat.paper;
      g.beginPath();
      g.arc(beak.center.x - 6, beak.center.y + 1, 1.1, 0, TAU);
      g.fill();
      g.restore();
    }
    // 钩尖
    if (beak.hookTip) {
      K.cut( [beak.hookTip, {x: beak.hookTip.x - 3.4, y: beak.hookTip.y - 1.4}], {w: 2.0, a: 0.85});
    }
  }
  if (pouch && Array.isArray(pouch.outline) && pouch.outline.length > 2) {
    K.mass( pouch.outline, {wallW: 2.2, wallA: 0.92, smooth: true, smoothK: 4});
    // 袋内三道下垂白槽（裁在袋形里，绝不漏到袋外）
    g.save();
    g.beginPath();
    g.moveTo(pouch.outline[0].x, pouch.outline[0].y);
    for (let i = 1; i < pouch.outline.length; i++) g.lineTo(pouch.outline[i].x, pouch.outline[i].y);
    g.closePath();
    g.clip();
    for (let i = 0; i < 3; i++) {
      const bx = pouch.x - pouch.rx * 0.62 + i * pouch.rx * 0.52;
      K.cut( [
        {x: bx + 2, y: pouch.y - pouch.ry * 0.9},
        {x: bx + 3.2, y: pouch.y - pouch.ry * 0.35},
        {x: bx + 5.4, y: pouch.y + pouch.ry * 0.15},
      ], {w: 1.3, a: 0.42, smooth: true});
    }
    K.specks( pouch.outline, {count: 3, seed: seed + ':psp', maxR: 1.8, a: 0.32, clip: true});
    g.restore();
  }

  // ---- 近翼（压在躯干上，伸到车把）----
  if (wingN) drawWing(K, wingN, {seed: seed + ':wn', far: false});

  // ---- 冠羽（白刻线）----
  for (let i = 0; i < crest.length; i++) {
    const f = crest[i];
    K.cut( [f.base, f.ctrl ?? {x: (f.base.x + f.tip.x) / 2, y: (f.base.y + f.tip.y) / 2}, f.tip], {
      w: 2.0 - i * 0.16, a: 0.75 - i * 0.08, smooth: true,
    });
    K.cut( [f.base, f.ctrl ?? {x: (f.base.x + f.tip.x) / 2, y: (f.base.y + f.tip.y) / 2}, f.tip].map((p) => ({x: p.x + 1.2, y: p.y + 0.9})), {
      w: 0.8, a: 0.3, smooth: true,
    });
  }

  // ---- 铜铃 ----
  if (bike.handlebarGrip) bell(K, bike.handlebarGrip, t);
}

/** 翼：实心 + 刻壁；覆羽是形内的排槽，初级飞羽是伸出去的实心羽。 */
function drawWing(K, wing, {seed, far = false}) {
  const g = K.g;
  const face = far ? K.mat.faceFar : K.mat.face;
  const wallW = far ? WALL_FAR : WALL + 0.4;
  const a = far ? 0.85 : 1;
  const outline = wing.outline;
  if (!Array.isArray(outline) || outline.length < 3) return;
  const clipToOutline = () => {
    g.beginPath();
    g.moveTo(outline[0].x, outline[0].y);
    for (let i = 1; i < outline.length; i++) g.lineTo(outline[i].x, outline[i].y);
    g.closePath();
    g.clip();
  };

  K.mass( outline, {face, wallW, wallA: far ? 0.62 : 0.95, faceA: a, smooth: true, smoothK: 3});

  // 形内：覆羽三排 + 翼上云气卷 + 指羽
  g.save();
  clipToOutline();
  for (let i = 0; i < (wing.coverts?.length ?? 0); i++) {
    const f = wing.coverts[i];
    K.cut( [f.base, f.ctrl, f.tip], {w: 1.1, a: far ? 0.25 : 0.5});
  }
  if (wing.shoulder && wing.elbow && wing.wrist) {
    // 翼内只留两道顺着翼骨的长流刻线（不要织成网格）
    for (let r = 0; r < 2; r++) {
      const off = 10 + r * 12;
      const steps = 8;
      const row = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = t < 0.5
          ? {x: wing.shoulder.x + (wing.elbow.x - wing.shoulder.x) * t * 2, y: wing.shoulder.y + (wing.elbow.y - wing.shoulder.y) * t * 2}
          : {x: wing.elbow.x + (wing.wrist.x - wing.elbow.x) * (t - 0.5) * 2, y: wing.elbow.y + (wing.wrist.y - wing.elbow.y) * (t - 0.5) * 2};
        row.push({x: p.x + off * 0.45, y: p.y + off});
      }
      K.cut( row, {w: 1.1, a: far ? 0.16 : 0.3, smooth: true});
    }
    // 肩上的云气卷（与整幅同一种语言）
    K.cut( [
      {x: wing.elbow.x - 4, y: wing.elbow.y - 2},
      {x: wing.elbow.x - 9, y: wing.elbow.y - 9},
      {x: wing.elbow.x - 2, y: wing.elbow.y - 13},
      {x: wing.elbow.x + 3, y: wing.elbow.y - 7},
    ], {w: 1.2, a: far ? 0.2 : 0.42, smooth: true});
  }
  g.restore();

  // 初级飞羽：伸出翼尖的实心羽（带白缘），这样才读得出是「翼」不是「兜」
  const prim = wing.primaries ?? [];
  for (let i = 0; i < prim.length; i++) {
    if (i % 2 === 1 && i < prim.length - 1) continue;
    const f = prim[i];
    const base = {x: f.base.x + (f.tip.x - f.base.x) * 0.28, y: f.base.y + (f.tip.y - f.base.y) * 0.28};
    // 羽尖向后拉长 1.5 倍：翼尖要垂到尾根，才读成「收起的翼」而不是「兜」
    const tip = {
      x: f.base.x + (f.tip.x - f.base.x) * 1.55,
      y: f.base.y + (f.tip.y - f.base.y) * 1.55,
    };
    const ctrl = mixP(base, tip);
    const wide = Math.max(3.4, (f.width ?? 5) * 0.8);
    K.mass( bandPoly([base, ctrl, tip], [wide, wide * 0.7, 1.1]), {
      face, wallW: far ? 1.1 : 1.5, wallA: far ? 0.55 : 0.8, faceA: a, smooth: true, smoothK: 3,
    });
    K.cut( [base, ctrl, tip], {w: 0.9, a: far ? 0.2 : 0.4, smooth: true});
  }
  // 抓把的指羽
  if (Array.isArray(wing.gripFeathers)) {
    for (let i = 0; i < wing.gripFeathers.length; i++) {
      const f = wing.gripFeathers[i];
      K.mass( bandPoly([f.base, f.ctrl, f.tip], [4.2, 3.0, 1.0]), {face, wallW: 1.2, wallA: 0.7, faceA: a, smooth: true, smoothK: 3});
    }
  }
  // 前缘：一道加粗白槽，把翼从身体上分开
  if (wing.shoulder && wing.wrist) {
    K.groove( [wing.shoulder, wing.elbow ?? wing.wrist, wing.wrist], {w: 2.1, a: far ? 0.35 : 0.62, smooth: true, smoothK: 3, shadow: 0.6});
  }
}

function mixP(a, b) {
  return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
}

/** 腿：实心 + 关节鼓 + 蹼足三趾白槽。 */
function drawLeg(K, leg, {seed, far = false}) {
  const g = K.g;
  const face = far ? K.mat.faceFar : K.mat.face;
  const wallW = far ? WALL_FAR : 2.3;
  const a = far ? 0.8 : 1;
  if (leg.hip && leg.knee && leg.ankle) {
    K.mass( bandPoly([leg.hip, leg.knee, leg.ankle], [17, 12, 8]), {face, wallW, wallA: far ? 0.6 : 0.9, faceA: a, smooth: true, smoothK: 3});
    // 关节鼓
    for (const [j, r] of [[leg.knee, 7.0], [leg.ankle, 5.4]]) {
      K.mass( circlePts(j.x, j.y, r, 12), {face, wallW: wallW * 0.8, wallA: far ? 0.5 : 0.8, faceA: a});
    }
    K.cut( [leg.hip, leg.knee, leg.ankle], {w: 1.1, a: far ? 0.3 : 0.45, smooth: true});
  }
  const foot = leg.foot;
  if (foot?.outline?.length > 2) {
    K.mass( foot.outline, {face, wallW, wallA: far ? 0.55 : 0.88, faceA: a, smooth: true, smoothK: 3});
    for (const [k, toe] of [['a', foot.toeA], ['b', foot.toeB], ['c', foot.toeC]]) {
      if (!toe) continue;
      K.cut( [leg.ankle ?? foot.ball, toe], {w: 1.1, a: far ? 0.3 : 0.5});
    }
    if (foot.clawA) K.cut( [foot.toeA, foot.clawA], {w: 1.2, a: far ? 0.3 : 0.55});
  }
}

export default drawTuoRider;
