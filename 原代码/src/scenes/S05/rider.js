// S05 · 宋代山水的鹈鹕与木骨山车。
//
// 不调用中性木偶，也不只是给 `drawInkPelican` 换黑白灰：
// 逐关节读取舞台传入的 PelicanPose（已经是本画幅坐标），用与山同笔的墨重画。
//
//   躯干 = 绢上薄粉 + 一笔顿挫背线 + 背脊点苔
//   颈   = 一笔 S 形，上浓下淡，不封口
//   喙   = 赭石淡染 + 焦墨喙脊 + 一点钩甲；喉囊淡朱砂（全画最暖的一块）
//   翼   = 覆羽短披麻、初级飞羽长撇、翼尖两根指羽压把
//   车   = 竹节车架（双线 + 竹节环 + 藤扎）、铁箍木轮 16 辐、木踏板、铜铃、
//          车前鱼篓（篓口扣斗笠）、后架小包袱、车头小葫芦。
//
// pose 只读：不重算、不改 pose；所有笔触只由 pose、localT 与固定种子决定。
import {INK_FIVE, MINERAL, withAlpha} from '../../kit/ink/palette.js';
import {stroke, dot, contour} from '../../kit/ink/brush.js';
import {washPoly, softFill} from '../../kit/ink/wash.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {smoothPath, resample, bboxOf, blobPoints, TAU, clamp, lerp} from '../../kit/ink/geometry.js';
import {SILK, INK, MIN, SEED, BEATS} from './palette.js';
import {veil, flick, clamp01, easeOut} from './inkx.js';

const PAPER = SILK.bright;
const WARM = '#E7D3AC';
const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;

const TAU2 = Math.PI * 2;

const norm = (a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {x: -dy / len, y: dx / len, len};
};

function widthProfile(arr) {
  return (t) => {
    const x = clamp01(t) * (arr.length - 1);
    const i = Math.min(arr.length - 1, Math.floor(x));
    const j = Math.min(arr.length - 1, i + 1);
    return lerp(arr[i], arr[j], x - i);
  };
}

function circlePts(cx, cy, r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU2;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

// ---------------------------------------------------------------------------
// 地面
// ---------------------------------------------------------------------------
function drawGround(g, pose) {
  for (const w of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    const y = w.y + w.r + 1;
    veil(g, w.x + 2, y, 34, 5, 0.20, INK_D);
  }
  const mid = (pose.bike.rearWheel.x + pose.bike.frontWheel.x) / 2;
  const y = (pose.bike.rearWheel.y + pose.bike.rearWheel.r);
  veil(g, mid, y + 3, 78, 4, 0.10, INK_D);
}

function drawDust(g, pose, lt) {
  const rear = pose.bike.rearWheel;
  for (let i = 0; i < 5; i++) {
    const u = ((lt * 0.9 + i * 0.21) % 1);
    const x = rear.x - 16 - u * 54;
    const y = rear.y + rear.r - 2 - u * 8 - hashUnit(SEED.rider, i, 1) * 5;
    stroke(g, [
      {x, y},
      {x: x - 6 - u * 8, y: y - 1.2},
      {x: x - 14 - u * 12, y: y + 0.4},
    ], {
      width: [0.8, 1.3, 0.3], color: INK_D, alpha: 0.18 * (1 - u * 0.7),
      seed: SEED.rider + ':dust' + i, taperIn: 0.1, taperOut: 0.6, dry: 0.5,
    });
  }
}

// ---------------------------------------------------------------------------
// 木轮
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, far) {
  const {x, y, r, angle} = wheel;
  const a = far ? 0.55 : 1;
  // 铁箍（外）与木圈（内）
  stroke(g, circlePts(x, y, r - 2.2, 40), {
    width: [7.2, 8.2, 7.2], color: INK_J, alpha: 0.84 * a, seed: SEED.rider + ':tyre',
    taperIn: 0, taperOut: 0, dry: 0.18, wet: 0.22, jitter: 0.1, closed: true,
  });
  stroke(g, circlePts(x, y, r - 7.4, 40), {
    width: [1.6, 2.2, 1.6], color: MIN.zheDeep, alpha: 0.8 * a, seed: SEED.rider + ':rim',
    taperIn: 0, taperOut: 0, dry: 0.3, jitter: 0.14, closed: true,
  });
  // 木圈的两处接头
  for (let k = 0; k < 2; k++) {
    const ang = angle * 0.2 + k * Math.PI + 0.7;
    const px = x + Math.cos(ang) * (r - 6.2);
    const py = y + Math.sin(ang) * (r - 6.2);
    stroke(g, [
      {x: px - Math.sin(ang) * 2.8, y: py + Math.cos(ang) * 2.8},
      {x: px + Math.sin(ang) * 2.8, y: py - Math.cos(ang) * 2.8},
    ], {
      width: [1.8, 1.4], color: INK_J, alpha: 0.64 * a, seed: SEED.rider + ':joint' + k,
      taperIn: 0.1, taperOut: 0.2,
    });
  }
  // 16 辐：随轮角转
  const n = 16;
  for (let i = 0; i < n; i++) {
    const ang = angle + (i / n) * TAU2;
    const hubR = 5.2;
    const rimR = r - 9.2;
    const x0 = x + Math.cos(ang) * hubR;
    const y0 = y + Math.sin(ang) * hubR;
    const x1 = x + Math.cos(ang) * rimR;
    const y1 = y + Math.sin(ang) * rimR;
    const bend = (hashUnit(SEED.rider, i, 3) - 0.5) * 1.4;
    stroke(g, [
      {x: x0, y: y0},
      {x: (x0 + x1) / 2 - Math.sin(ang) * bend, y: (y0 + y1) / 2 + Math.cos(ang) * bend},
      {x: x1, y: y1},
    ], {
      width: [1.5, 1.1, 0.4], color: MIN.zheDeep, alpha: 0.72 * a,
      seed: SEED.rider + ':spoke' + i, taperIn: 0.02, taperOut: 0.15, dry: 0.25, jitter: 0.12,
    });
  }
  // 毂：铜盘
  stroke(g, circlePts(x, y, 5.6, 14), {
    width: [2.2, 2.6, 2.2], color: INK_J, alpha: 0.76 * a, seed: SEED.rider + ':hub',
    taperIn: 0, taperOut: 0, closed: true, dry: 0.2,
  });
  dot(g, x, y, 1.8, {color: MINERAL.jin, alpha: 0.5 * a, seed: SEED.rider + ':hubc'});
}

// ---------------------------------------------------------------------------
// 竹节车架
// ---------------------------------------------------------------------------
function bamboo(g, a, b, w, o = {}) {
  const {alpha = 0.9, seed = 'tube', joints = 0, wash = MIN.hua, washA = 0.16} = o;
  const nrm = norm(a, b);
  const off = w * 0.5;
  stroke(g, [a, b], {
    width: [w * 0.9, w * 0.9], color: wash, alpha: washA, seed: seed + ':w',
    taperIn: 0.02, taperOut: 0.02, wet: 0.24,
  });
  for (const side of [-1, 1]) {
    stroke(g, [
      {x: a.x + nrm.x * off * side, y: a.y + nrm.y * off * side},
      {x: b.x + nrm.x * off * side, y: b.y + nrm.y * off * side},
    ], {
      width: [2.1, 2.5, 1.4], color: side < 0 ? INK_J : INK_N,
      alpha: alpha * (side < 0 ? 0.9 : 0.72),
      seed: seed + ':e' + side, taperIn: 0.04, taperOut: 0.16, dry: 0.22, jitter: 0.10,
    });
  }
  // 竹管中心的一道浓墨：远看是一根深色的竿，不是两根浅线。
  stroke(g, [a, b], {
    width: [w * 0.42, w * 0.42], color: INK_N, alpha: alpha * 0.62,
    seed: seed + ':core', taperIn: 0.04, taperOut: 0.1, dry: 0.26, jitter: 0.08,
  });
  const cnt = joints || Math.max(1, Math.round(nrm.len / 46));
  for (let k = 1; k <= cnt; k++) {
    const t = k / (cnt + 1);
    const px = lerp(a.x, b.x, t);
    const py = lerp(a.y, b.y, t);
    const half = off * 1.1;
    stroke(g, [
      {x: px - nrm.x * half, y: py - nrm.y * half},
      {x: px + (b.x - a.x) / (nrm.len || 1) * 0.6, y: py + (b.y - a.y) / (nrm.len || 1) * 0.6},
      {x: px + nrm.x * half, y: py + nrm.y * half},
    ], {
      width: [2.0, 2.4, 2.0], color: INK_J, alpha: alpha * 0.88,
      seed: seed + ':j' + k, taperIn: 0.12, taperOut: 0.2, dry: 0.36, jitter: 0.12,
    });
  }
  for (const at of [0.04, 0.96]) {
    const cx = lerp(a.x, b.x, at);
    const cy = lerp(a.y, b.y, at);
    for (let k = -1; k <= 1; k++) {
      const sh = k * 0.7;
      stroke(g, [
        {x: cx - nrm.x * off * 1.2 + sh, y: cy - nrm.y * off * 1.2 + sh},
        {x: cx + nrm.x * off * 1.2 + sh, y: cy + nrm.y * off * 1.2 + sh},
      ], {
        width: [1.0, 0.8], color: MIN.zhe, alpha: 0.5 * alpha,
        seed: seed + ':lace' + k + ':' + at, taperIn: 0.1, taperOut: 0.3, dry: 0.3,
      });
    }
  }
}

function drawFrame(g, bike) {
  for (const tube of bike.tubes) {
    const wash = tube.kind === 'seatStay' || tube.kind === 'chainStay' ? MIN.zhe : MIN.hua;
    bamboo(g, tube.a, tube.b, tube.w, {
      alpha: 0.94, seed: SEED.rider + ':t' + tube.kind, wash, washA: tube.kind === 'fork' ? 0.1 : 0.16,
      joints: tube.kind === 'fork' ? 0 : undefined,
    });
  }
  const bar = bike.barPath;
  if (bar && bar.length > 2) {
    stroke(g, bar, {
      width: [3.4, 4.0, 3.0], color: MIN.zheDeep, alpha: 0.92, seed: SEED.rider + ':bar',
      taperIn: 0.05, taperOut: 0.2, dry: 0.2, wet: 0.18, jitter: 0.1, smooth: true,
    });
    stroke(g, bar, {
      width: [1.1, 1.3, 0.8], color: INK_J, alpha: 0.62, seed: SEED.rider + ':barl',
      taperIn: 0.1, taperOut: 0.3, dry: 0.3, smooth: true,
    });
    const gEnd = bar[bar.length - 1];
    const gPrev = bar[bar.length - 2];
    if (gEnd && gPrev) {
      const nn = norm(gPrev, gEnd);
      stroke(g, [
        {x: gEnd.x - nn.x * 3.2, y: gEnd.y - nn.y * 3.2},
        {x: gEnd.x + nn.x * 3.2, y: gEnd.y + nn.y * 3.2},
      ], {
        width: [5.0, 4.0], color: MIN.zhe, alpha: 0.46, seed: SEED.rider + ':grip',
        taperIn: 0.1, taperOut: 0.2, dry: 0.3,
      });
    }
  }
  // 链条：一串细点
  const ch = bike.chain;
  if (ch && ch.points && ch.points.length > 3) {
    const pts = resample(ch.points, 8, true);
    for (let i = 0; i < pts.length; i++) {
      dot(g, pts[i].x, pts[i].y, 0.8, {color: INK_J, alpha: 0.4, seed: SEED.rider + ':ch' + i});
    }
  }
  // 齿盘：木齿盘
  const cr = bike.chainring;
  if (cr) {
    stroke(g, circlePts(cr.x, cr.y, cr.r, 16), {
      width: [1.8, 2.1, 1.8], color: INK_N, alpha: 0.72, seed: SEED.rider + ':cr',
      taperIn: 0, taperOut: 0, closed: true, dry: 0.2,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU2 + 0.2;
      stroke(g, [
        {x: cr.x + Math.cos(a) * (cr.r - 2), y: cr.y + Math.sin(a) * (cr.r - 2)},
        {x: cr.x + Math.cos(a) * (cr.r + 2.2), y: cr.y + Math.sin(a) * (cr.r + 2.2)},
      ], {
        width: [1.4, 0.8], color: INK_N, alpha: 0.6, seed: SEED.rider + ':tooth' + i,
        taperIn: 0.1, taperOut: 0.3,
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU2;
      stroke(g, [{x: cr.x, y: cr.y}, {x: cr.x + Math.cos(a) * cr.r * 0.8, y: cr.y + Math.sin(a) * cr.r * 0.8}], {
        width: [1.4, 1.0, 0.4], color: INK_N, alpha: 0.4,
        seed: SEED.rider + ':spider' + i, taperIn: 0.05, taperOut: 0.3,
      });
    }
  }
}

function drawCrankPedal(g, bike, near) {
  const arm = near ? bike.crankArmNear : bike.crankArmFar;
  const plat = near ? bike.pedalPlatformNear : bike.pedalPlatformFar;
  if (!arm || !plat) return;
  const a = near ? 0.88 : 0.55;
  stroke(g, [arm.a, arm.b], {
    width: [3.2, 2.8, 2.0], color: INK_N, alpha: a, seed: SEED.rider + (near ? ':crankN' : ':crankF'),
    taperIn: 0.05, taperOut: 0.1, dry: 0.2, wet: 0.1,
  });
  const p = [
    {x: plat.topA.x, y: plat.topA.y}, {x: plat.topB.x, y: plat.topB.y},
    {x: plat.topB.x + 1, y: plat.topB.y + plat.thickness}, {x: plat.topA.x + 1, y: plat.topA.y + plat.thickness},
  ];
  washPoly(g, p, {color: MIN.zhe, alpha: 0.36 * a, seed: SEED.rider + ':ped' + near, mottleCount: 2, tide: 0});
  for (let i = 0; i < 2; i++) {
    stroke(g, [
      {x: plat.topA.x, y: plat.topA.y + i * 2.2},
      {x: plat.topB.x, y: plat.topB.y + i * 2.2},
    ], {
      width: [1.2, 1.4, 1.0], color: INK_J, alpha: 0.56 * a,
      seed: SEED.rider + ':pedo' + near + i, taperIn: 0.05, taperOut: 0.15, dry: 0.3,
    });
  }
  dot(g, plat.x, plat.y, 1.5, {color: MINERAL.jin, alpha: 0.46 * a, seed: SEED.rider + ':axle' + near});
}

// ---------------------------------------------------------------------------
// 车上小物
// ---------------------------------------------------------------------------
function drawAccessories(g, bike, lt) {
  const apex = bike.barApex ?? bike.handlebarGrip;
  const bell = {x: apex.x + 3, y: apex.y + 11};
  // 铜铃
  stroke(g, [{x: bell.x, y: bell.y - 8}, {x: bell.x, y: bell.y - 3.5}], {
    width: [0.8, 0.6], color: INK_J, alpha: 0.6, seed: SEED.rider + ':bstrap',
    taperIn: 0.1, taperOut: 0.2,
  });
  const dome = circlePts(bell.x, bell.y, 4.2, 12).map((p) => ({x: p.x, y: p.y * 0.86 + bell.y * 0.14}));
  washPoly(g, dome, {color: MINERAL.jin, alpha: 0.32, seed: SEED.rider + ':bell', mottleCount: 2, tide: 0});
  stroke(g, dome, {
    width: [1.2, 1.4, 1.2], color: INK_J, alpha: 0.72, seed: SEED.rider + ':bello',
    taperIn: 0, taperOut: 0, closed: true, dry: 0.2,
  });
  dot(g, bell.x, bell.y + 1.7, 0.9, {color: INK_J, alpha: 0.7, seed: SEED.rider + ':clap'});
  // 铃下的一小段红绳
  stroke(g, [
    {x: bell.x + 1, y: bell.y + 3},
    {x: bell.x + 2.5, y: bell.y + 9},
    {x: bell.x + 1.2, y: bell.y + 14},
  ], {
    width: [1.2, 0.9, 0.3], color: MINERAL.zhusha, alpha: 0.55,
    seed: SEED.rider + ':tassel', taperIn: 0.05, taperOut: 0.7,
  });

  // 车前鱼篓：挂在车头前叉上
  const front = bike.frontWheel;
  const bx = front.x + 27;
  const by = front.y - 76;
  const bw = 15;
  const bh = 24;
  const basket = [
    {x: bx - bw, y: by - bh}, {x: bx + bw, y: by - bh},
    {x: bx + bw * 0.82, y: by}, {x: bx - bw * 0.82, y: by},
  ];
  stroke(g, [{x: bx - 3, y: by - bh - 13}, {x: bx - 5, y: by - bh}], {
    width: [0.8, 0.6], color: MIN.zhe, alpha: 0.6, seed: SEED.rider + ':bstrap2',
    taperIn: 0.1, taperOut: 0.2,
  });
  washPoly(g, basket, {color: MIN.zhe, alpha: 0.28, seed: SEED.rider + ':basket', mottleCount: 4, tide: 0.4});
  stroke(g, basket, {
    width: [1.3, 1.5, 1.3, 1.1, 1.3, 1.3], color: INK_J, alpha: 0.64,
    seed: SEED.rider + ':basketo', taperIn: 0.05, taperOut: 0.1, closed: true, dry: 0.28,
  });
  for (let i = 0; i < 4; i++) {
    const yy = by - bh + 3 + i * 4.8;
    stroke(g, [{x: bx - bw * (0.86 - i * 0.02), y: yy}, {x: bx + bw * (0.86 - i * 0.02), y: yy}], {
      width: [0.7, 0.5], color: MIN.zheDeep, alpha: 0.4, seed: SEED.rider + ':weave' + i,
      taperIn: 0.1, taperOut: 0.3, dry: 0.3,
    });
  }
  // 篓口一尾鱼（只露尾巴）
  stroke(g, [
    {x: bx - 1, y: by - bh},
    {x: bx - 6, y: by - bh - 7},
    {x: bx - 13, y: by - bh - 8},
  ], {
    width: [2.8, 2.4, 1.1], color: INK_Z, alpha: 0.64, seed: SEED.rider + ':fish',
    taperIn: 0.02, taperOut: 0.5, dry: 0.3,
  });
  stroke(g, [{x: bx - 12, y: by - bh - 9}, {x: bx - 17, y: by - bh - 12}], {
    width: [1.5, 0.4], color: INK_Z, alpha: 0.5, seed: SEED.rider + ':fishtail',
    taperIn: 0.05, taperOut: 0.6,
  });
  // 斗笠：扣在篓上
  const hatX = bx + 1;
  const hatY = by - bh - 2;
  const hatPts = [
    {x: hatX - 22, y: hatY}, {x: hatX - 10, y: hatY - 9}, {x: hatX + 1, y: hatY - 12},
    {x: hatX + 11, y: hatY - 9}, {x: hatX + 22, y: hatY + 1},
    {x: hatX, y: hatY + 4},
  ];
  washPoly(g, hatPts, {color: MIN.zheLight, alpha: 0.32, seed: SEED.rider + ':hat', mottleCount: 3, tide: 0.3});
  stroke(g, hatPts, {
    width: [1.4, 1.6, 1.6, 1.6, 1.4, 0.9, 1.4], color: INK_J, alpha: 0.68,
    seed: SEED.rider + ':hato', taperIn: 0.05, taperOut: 0.1, closed: true, dry: 0.3,
  });
  for (let i = 0; i < 3; i++) {
    stroke(g, [{x: hatX + 1, y: hatY - 11}, {x: hatX - 12 + i * 12, y: hatY + 1.6}], {
      width: [0.6, 0.4], color: INK_Z, alpha: 0.3, seed: SEED.rider + ':hatr' + i,
      taperIn: 0.1, taperOut: 0.4,
    });
  }
  // 车头的小葫芦
  const gx = bike.headTube?.x ?? front.x - 18;
  const gy = bike.headTube?.y ?? front.y - 40;
  const gourd = [
    {x: gx - 4, y: gy + 4}, {x: gx - 7, y: gy + 11}, {x: gx - 3, y: gy + 17},
    {x: gx + 3, y: gy + 17}, {x: gx + 7, y: gy + 11}, {x: gx + 4, y: gy + 4},
  ];
  washPoly(g, gourd, {color: MIN.zheLight, alpha: 0.3, seed: SEED.rider + ':gourd', mottleCount: 2, tide: 0.2});
  stroke(g, gourd, {
    width: [0.9, 1.1, 0.8], color: INK_J, alpha: 0.5, seed: SEED.rider + ':gourdo',
    taperIn: 0.05, taperOut: 0.1, closed: true, dry: 0.3,
  });
  // 后架小包袱
  const seat = bike.seat;
  const bx2 = seat.x - 20;
  const by2 = seat.y + 12;
  const pack = [
    {x: bx2 - 13, y: by2 - 8}, {x: bx2 + 10, y: by2 - 9}, {x: bx2 + 13, y: by2 + 6},
    {x: bx2 - 11, y: by2 + 7},
  ];
  washPoly(g, pack, {color: MIN.zhe, alpha: 0.24, seed: SEED.rider + ':pack', mottleCount: 3, tide: 0.3});
  stroke(g, pack, {
    width: [1.2, 1.4, 1.2], color: INK_J, alpha: 0.54, seed: SEED.rider + ':packo',
    taperIn: 0.05, taperOut: 0.1, closed: true, dry: 0.32,
  });
  stroke(g, [{x: bx2 - 9, y: by2 - 2}, {x: bx2 + 9, y: by2 - 1}], {
    width: [0.8, 0.6], color: MIN.zheDeep, alpha: 0.4, seed: SEED.rider + ':packstrap',
    taperIn: 0.1, taperOut: 0.3,
  });
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function drawFarWing(g, wing) {
  if (!wing || !wing.outline) return;
  const pts = wing.outline;
  washPoly(g, pts, {color: INK_D, alpha: 0.1, seed: SEED.rider + ':fw', mottleCount: 4, tide: 0.2});
  stroke(g, [...pts, pts[0]], {
    width: [1.2, 1.4, 1.1], color: INK_Z, alpha: 0.34, seed: SEED.rider + ':fwo',
    taperIn: 0, taperOut: 0, dry: 0.35, closed: true,
  });
}

function drawFarLeg(g, leg) {
  if (!leg) return;
  const col = INK_Z;
  stroke(g, [leg.hip, leg.knee, leg.ankle], {
    width: [3.2, 2.8, 2.0], color: col, alpha: 0.4, seed: SEED.rider + ':fleg',
    taperIn: 0.05, taperOut: 0.2, dry: 0.3, jitter: 0.14, smooth: true,
  });
  if (leg.foot && leg.foot.outline) {
    washPoly(g, leg.foot.outline, {color: MIN.zhe, alpha: 0.12, seed: SEED.rider + ':ffoot', mottleCount: 2, tide: 0});
    stroke(g, [...leg.foot.outline, leg.foot.outline[0]], {
      width: [1.0, 1.1, 0.9], color: col, alpha: 0.32, seed: SEED.rider + ':ffooto',
      taperIn: 0, taperOut: 0, closed: true, dry: 0.35,
    });
  }
}

function drawTail(g, tail) {
  if (!tail || !tail.feathers) return;
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    stroke(g, [f.base, f.ctrl, f.tip], {
      width: [4.4 - i * 0.4, 3.2 - i * 0.3, 0.8], color: i < 2 ? INK_J : INK_N,
      alpha: 0.74 - i * 0.08, seed: SEED.rider + ':tail' + i,
      taperIn: 0.05, taperOut: 0.55, dry: 0.35, wet: 0.1, jitter: 0.16, smooth: true,
    });
  }
}

function drawBody(g, pel) {
  const body = pel.body;
  if (!body || !body.smooth) return;
  const poly = body.smooth;
  const box = bboxOf(poly);
  // 薄粉：先把山挡住
  g.save();
  smoothPath(g, poly, true);
  g.fillStyle = withAlpha(PAPER, 0.93);
  g.fill();
  g.restore();
  // 体积：上亮下暖
  g.save();
  smoothPath(g, poly, true);
  g.clip();
  const grad = g.createLinearGradient(0, box.y, 0, box.y + box.h);
  grad.addColorStop(0, withAlpha(PAPER, 0.6));
  grad.addColorStop(0.42, withAlpha(WARM, 0.32));
  grad.addColorStop(1, withAlpha(MIN.zheLight, 0.36));
  g.fillStyle = grad;
  g.fillRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8);
  veil(g, box.x + box.w * 0.45, box.y + box.h * 0.88, box.w * 0.44, box.h * 0.24, 0.2, INK_D);
  // 背：一条暗带
  if (body.backLine && body.backLine.length > 4) {
    const cx = box.x + box.w * 0.5;
    const cy = box.y + box.h * 0.66;
    const inner = body.backLine.map((p) => ({x: p.x + (cx - p.x) * 0.38, y: p.y + (cy - p.y) * 0.38}));
    washPoly(g, [...body.backLine, ...inner.slice().reverse()], {
      color: INK_Z, alpha: 0.32, seed: SEED.rider + ':backband', mottleCount: 8, tide: 0.2,
    });
    stroke(g, body.backLine.map((p) => ({x: p.x, y: p.y + 3})), {
      width: [7, 10, 7, 3], color: INK_N, alpha: 0.18, seed: SEED.rider + ':backband2',
      taperIn: 0.05, taperOut: 0.4, dry: 0.2, wet: 0.3, smooth: true,
    });
  }
  // 与山同笔：几道披麻羽纹
  for (let i = 0; i < 7; i++) {
    const u = (i + 0.5) / 7;
    const x = box.x + box.w * (0.18 + 0.64 * u);
    const y = box.y + box.h * (0.22 + 0.12 * Math.sin(i * 2.1));
    stroke(g, [{x, y}, {x: x + 5, y: y + box.h * 0.18}, {x: x + 9, y: y + box.h * 0.34}], {
      width: [1.6, 1.3, 0.6], color: INK_D, alpha: 0.26, seed: SEED.rider + ':bodyhemp' + i,
      taperIn: 0.1, taperOut: 0.4, dry: 0.35,
    });
  }
  // 羽片
  const rows = body.featherRows;
  if (Array.isArray(rows)) {
    for (let r = 0; r < rows.length; r++) {
      const items = rows[r] && rows[r].items;
      if (!Array.isArray(items)) continue;
      for (let i = 0; i < items.length; i += 1) {
        const f = items[i];
        if (!f || !f.base || !f.tip) continue;
        if (hashUnit(SEED.rider, r, i) < 0.22) continue;
        stroke(g, [f.base, f.ctrl ?? f.base, f.tip], {
          width: [Math.max(1.4, (f.width || 5) * 0.42), 1.1, 0.3],
          color: INK_Z, alpha: 0.42, seed: SEED.rider + ':fr' + r + ':' + i,
          taperIn: 0.05, taperOut: 0.55, dry: 0.32,
        });
      }
    }
  }
  g.restore();
  // 背线：一笔焦墨
  if (body.backLine && body.backLine.length > 3) {
    stroke(g, body.backLine, {
      width: [4.0, 5.0, 3.6, 2.0], color: INK_J, alpha: 0.92, seed: SEED.rider + ':back',
      taperIn: 0.04, taperOut: 0.38, dry: 0.24, wet: 0.14, jitter: 0.14, smooth: true, belly: 0.2,
    });
  }
  // 轮廓：断续，腹线更淡
  const n = poly.length;
  for (let i = 0; i < 8; i++) {
    const seg = [];
    const per = Math.ceil(n / 8);
    for (let k = 0; k <= per; k++) seg.push(poly[(i * per + k) % n]);
    const isBelly = i >= 4 && i <= 6;
    if (hashUnit(SEED.rider, i, 9) < 0.12) continue;
    stroke(g, seg, {
      width: [isBelly ? 2.2 : 3.4, isBelly ? 2.6 : 4.0, isBelly ? 1.4 : 2.0],
      color: isBelly ? INK_Z : INK_J, alpha: isBelly ? 0.55 : 0.88,
      seed: SEED.rider + ':bodye' + i, taperIn: 0.06, taperOut: 0.3, dry: 0.26, jitter: 0.12, smooth: true,
    });
  }
  // 背脊点苔
  if (body.backLine && body.backLine.length > 6) {
    const line = body.backLine;
    for (let i = 0; i < 6; i++) {
      const p = line[Math.min(line.length - 1, Math.round((0.2 + i * 0.13) * (line.length - 1)))];
      dot(g, p.x + (hashUnit(SEED.rider, i, 11) - 0.5) * 5, p.y + 2 + hashUnit(SEED.rider, i, 12) * 4,
        1.5 + hashUnit(SEED.rider, i, 13) * 1.4, {
          color: INK_J, alpha: 0.5, seed: SEED.rider + ':moss' + i, wet: 0.3,
        });
    }
  }
  // 肩羽
  if (body.scapulars) {
    for (let i = 0; i < body.scapulars.length; i++) {
      const f = body.scapulars[i];
      stroke(g, [f.base, f.ctrl, f.tip], {
        width: [2.4, 1.8, 0.5], color: INK_Z, alpha: 0.42, seed: SEED.rider + ':scap' + i,
        taperIn: 0.05, taperOut: 0.5, dry: 0.3, smooth: true,
      });
    }
  }
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || !nd.widths) return;
  const prof = widthProfile(nd.widths);
  stroke(g, nd.path, {
    width: (t) => prof(t) * 2.12, color: PAPER, alpha: 0.95, seed: SEED.rider + ':neckfill',
    taperIn: 0.02, taperOut: 0.06, wet: 0.2, jitter: 0.02, smooth: true,
  });
  const back = nd.path.map((p, i) => ({x: p.x - nd.widths[i] * 0.46, y: p.y - nd.widths[i] * 0.16}));
  const front = nd.path.map((p, i) => ({x: p.x + nd.widths[i] * 0.42, y: p.y + nd.widths[i] * 0.2}));
  stroke(g, back, {
    width: (t) => 1.5 + prof(t) * 0.2, color: INK_J, alpha: 0.82,
    seed: SEED.rider + ':neckb', taperIn: 0.06, taperOut: 0.28, dry: 0.26, smooth: true,
  });
  stroke(g, front, {
    width: (t) => 1.3 + prof(t) * 0.16, color: INK_N, alpha: 0.5,
    seed: SEED.rider + ':neckf', taperIn: 0.1, taperOut: 0.3, dry: 0.3, smooth: true,
  });
  stroke(g, nd.path.map((p, i) => ({x: p.x + nd.widths[i] * 0.1, y: p.y + nd.widths[i] * 0.05})), {
    width: (t) => prof(t) * 0.9, color: INK_D, alpha: 0.2, seed: SEED.rider + ':necksh',
    taperIn: 0.2, taperOut: 0.3, wet: 0.3, smooth: true,
  });
  for (let i = 0; i < 2; i++) {
    const k = 0.3 + i * 0.22;
    const a = nd.path[Math.round(k * (nd.path.length - 1))];
    const b = nd.path[Math.round((k + 0.08) * (nd.path.length - 1))];
    flick(g, {x: a.x + 6, y: a.y}, {x: b.x + 9, y: b.y + 2}, {
      w: 1.0, color: INK_D, alpha: 0.35, seed: SEED.rider + ':neckline' + i, dry: 0.4,
    });
  }
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd || !hd.smooth) return;
  const pts = hd.smooth;
  g.save();
  smoothPath(g, pts, true);
  g.fillStyle = withAlpha(PAPER, 0.82);
  g.fill();
  g.restore();
  stroke(g, [...pts, pts[0]], {
    width: [2.8, 3.4, 2.2], color: INK_J, alpha: 0.9, seed: SEED.rider + ':heado',
    taperIn: 0, taperOut: 0, dry: 0.2, jitter: 0.1, closed: true,
  });
  const eye = hd.eye;
  if (eye) {
    g.save();
    g.beginPath();
    g.arc(eye.x, eye.y, eye.r * 1.5, 0, TAU2);
    g.fillStyle = withAlpha(MIN.zhe, 0.14);
    g.fill();
    g.restore();
    dot(g, eye.x, eye.y, eye.r * 0.78, {color: INK_J, alpha: 0.92, seed: SEED.rider + ':eye', wet: 0.15});
    dot(g, eye.x - eye.r * 0.3, eye.y - eye.r * 0.34, eye.r * 0.24, {
      color: PAPER, alpha: 0.9, seed: SEED.rider + ':eyehi',
    });
    stroke(g, [
      {x: eye.x - eye.r * 1.3, y: eye.y - eye.r * 0.2},
      {x: eye.x - eye.r * 0.4, y: eye.y - eye.r * 0.72},
    ], {
      width: [0.9, 0.5], color: INK_Z, alpha: 0.5, seed: SEED.rider + ':brow',
      taperIn: 0.1, taperOut: 0.5,
    });
  }
  if (pel.crest && pel.crest.plumes) {
    for (let i = 0; i < pel.crest.plumes.length; i++) {
      const f = pel.crest.plumes[i];
      stroke(g, [f.base, f.ctrl, f.tip], {
        width: [2.0, 1.4, 0.3], color: INK_N, alpha: 0.52 - i * 0.07,
        seed: SEED.rider + ':crest' + i, taperIn: 0.05, taperOut: 0.6, dry: 0.5, smooth: true,
      });
    }
  }
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  const top = bd.topOutline;
  const gape = bd.gape;
  if (top && gape && top.length > 3 && gape.length > 3) {
    const poly = [...top, ...gape.slice().reverse()];
    washPoly(g, poly, {color: MIN.zhe, alpha: 0.48, seed: SEED.rider + ':beak', mottleCount: 3, tide: 0.3});
    washPoly(g, poly, {color: PAPER, alpha: 0.14, seed: SEED.rider + ':beakhi', mottleCount: 2, tide: 0});
    stroke(g, [...poly, poly[0]], {
      width: [1.8, 2.2, 1.4], color: INK_J, alpha: 0.68, seed: SEED.rider + ':beake',
      taperIn: 0, taperOut: 0, dry: 0.26, closed: true, jitter: 0.12,
    });
  }
  if (top) {
    stroke(g, top, {
      width: [3.2, 3.8, 2.4, 1.2], color: INK_J, alpha: 0.94, seed: SEED.rider + ':beakd',
      taperIn: 0.02, taperOut: 0.2, dry: 0.18, jitter: 0.1, smooth: true, belly: 0.16,
    });
    const tipP = top[top.length - 1];
    stroke(g, [
      {x: tipP.x - 4, y: tipP.y},
      {x: tipP.x + 0.6, y: tipP.y + 4.2},
      {x: tipP.x - 2.6, y: tipP.y + 5.4},
    ], {
      width: [2.2, 1.8, 0.5], color: INK_J, alpha: 0.86, seed: SEED.rider + ':beakhook',
      taperIn: 0.05, taperOut: 0.5, dry: 0.2, smooth: true,
    });
    const nk = top[Math.round(top.length * 0.22)];
    dot(g, nk.x, nk.y + 1.6, 1.1, {color: INK_J, alpha: 0.5, seed: SEED.rider + ':nostril', wet: 0.2});
  }
  if (bd.ridge) {
    stroke(g, bd.ridge, {
      width: [0.9, 1.1, 0.6], color: MIN.zheDeep, alpha: 0.4, seed: SEED.rider + ':ridge',
      taperIn: 0.1, taperOut: 0.3, dry: 0.3, smooth: true,
    });
  }
  if (bd.hookTip) {
    stroke(g, [bd.tip, bd.hookTip], {
      width: [2.2, 0.9], color: INK_J, alpha: 0.8, seed: SEED.rider + ':hook',
      taperIn: 0.1, taperOut: 0.4,
    });
  }
  // 喉囊：淡朱砂，全画最暖的一块
  const pouch = bd.pouch;
  if (pouch && pouch.outline) {
    const pc = {x: pouch.outline[0].x, y: pouch.outline[0].y};
    const smallP = pouch.outline.map((p) => ({x: pc.x + (p.x - pc.x) * 0.86, y: pc.y + (p.y - pc.y) * 0.8}));
    washPoly(g, smallP, {color: MIN.zhu, alpha: 0.22, seed: SEED.rider + ':pouch', mottleCount: 5, tide: 0.35});
    washPoly(g, pouch.outline, {color: MIN.zheLight, alpha: 0.17, seed: SEED.rider + ':pouch2', mottleCount: 3, tide: 0});
    stroke(g, [...smallP, smallP[0]], {
      width: [1.8, 2.2, 1.6], color: MIN.zhuDeep, alpha: 0.44, seed: SEED.rider + ':poucho',
      taperIn: 0, taperOut: 0, dry: 0.3, closed: true, jitter: 0.14,
    });
    if (pouch.inner) {
      stroke(g, pouch.inner, {
        width: [1.0, 1.3, 0.7], color: MIN.zhuDeep, alpha: 0.26, seed: SEED.rider + ':pouchi',
        taperIn: 0.1, taperOut: 0.4, dry: 0.35, smooth: true,
      });
    }
    for (let i = 0; i < 3; i++) {
      const p = pouch.outline[Math.round((0.3 + i * 0.18) * (pouch.outline.length - 1))];
      dot(g, p.x + 2, p.y + 6, 1.0, {color: MIN.zhuDeep, alpha: 0.35, seed: SEED.rider + ':pouchd' + i, wet: 0.3});
    }
  }
}

function drawNearWing(g, wing, bodyPoly) {
  if (!wing || !wing.outline) return;
  const pts = wing.outline;
  const bb = bboxOf(pts);
  const cy = bb.y + bb.h * 0.5;
  g.save();
  if (bodyPoly && bodyPoly.length > 3) {
    smoothPath(g, bodyPoly, true);
    g.clip();
  }
  washPoly(g, pts, {color: INK_Z, alpha: 0.38, seed: SEED.rider + ':nw', mottleCount: 5, tide: 0.24});
  washPoly(g, pts, {color: MIN.hua, alpha: 0.13, seed: SEED.rider + ':nwc', mottleCount: 3, tide: 0});
  g.restore();
  const front = pts.filter((p) => p.x > bb.x + bb.w * 0.62);
  if (front.length > 1) {
    const fs = front.slice().sort((a, b) => a.y - b.y);
    stroke(g, fs, {
      width: [5.0, 7.0, 3.0], color: PAPER, alpha: 0.55, seed: SEED.rider + ':nwf',
      taperIn: 0.1, taperOut: 0.5, dry: 0.4, wet: 0.2, smooth: true,
    });
  }
  const lower = pts.filter((p) => p.y > cy - bb.h * 0.06);
  if (lower.length > 2) {
    const sorted = lower.slice().sort((a, b) => a.x - b.x);
    stroke(g, sorted, {
      width: [1.8, 3.2, 2.6, 0.8], color: INK_J, alpha: 0.82, seed: SEED.rider + ':nwt',
      taperIn: 0.06, taperOut: 0.3, dry: 0.24, jitter: 0.1, smooth: true,
    });
  }
  if (wing.coverts) {
    for (let i = 0; i < wing.coverts.length; i++) {
      const f = wing.coverts[i];
      stroke(g, [f.base, f.ctrl, f.tip], {
        width: [3.0, 2.2, 0.5], color: INK_N, alpha: 0.62, seed: SEED.rider + ':cov' + i,
        taperIn: 0.04, taperOut: 0.5, dry: 0.34, smooth: true,
      });
    }
  }
  if (wing.primaries) {
    for (let i = 0; i < wing.primaries.length; i++) {
      const f = wing.primaries[i];
      stroke(g, [f.base, f.ctrl, f.tip], {
        width: [4.4, 3.4, 0.7], color: i < 2 ? INK_J : INK_N, alpha: 0.92 - i * 0.05,
        seed: SEED.rider + ':prim' + i, taperIn: 0.03, taperOut: 0.55, dry: 0.4, wet: 0.08, smooth: true,
      });
    }
  }
  if (wing.gripFeathers) {
    for (let i = 0; i < Math.min(2, wing.gripFeathers.length); i++) {
      const f = wing.gripFeathers[i];
      stroke(g, [f.base, f.ctrl, f.tip], {
        width: [2.2, 1.6, 0.4], color: INK_J, alpha: 0.62, seed: SEED.rider + ':grip' + i,
        taperIn: 0.05, taperOut: 0.4, dry: 0.3, smooth: true,
      });
    }
  }
}

function drawNearLeg(g, leg) {
  if (!leg) return;
  stroke(g, [leg.hip, leg.knee], {
    width: [6.0, 4.8, 3.4], color: INK_N, alpha: 0.2, seed: SEED.rider + ':thighw',
    taperIn: 0.05, taperOut: 0.2, wet: 0.3,
  });
  stroke(g, [leg.hip, leg.knee, leg.ankle], {
    width: [5.2, 4.2, 2.8], color: INK_J, alpha: 0.86, seed: SEED.rider + ':leg',
    taperIn: 0.04, taperOut: 0.16, dry: 0.22, jitter: 0.14, smooth: true,
  });
  dot(g, leg.knee.x, leg.knee.y, 2.4, {color: INK_J, alpha: 0.5, seed: SEED.rider + ':knee', wet: 0.2});
  dot(g, leg.ankle.x, leg.ankle.y, 2.0, {color: INK_J, alpha: 0.45, seed: SEED.rider + ':ankle', wet: 0.2});
  const foot = leg.foot;
  if (foot && foot.outline) {
    const c = leg.ankle || {x: 0, y: 0};
    const small = foot.outline.map((p) => ({x: c.x + (p.x - c.x) * 0.8, y: c.y + (p.y - c.y) * 0.78}));
    washPoly(g, small, {color: MIN.zhe, alpha: 0.2, seed: SEED.rider + ':foot', mottleCount: 3, tide: 0.3});
    stroke(g, [...small, small[0]], {
      width: [1.6, 2.0, 1.4], color: INK_J, alpha: 0.74, seed: SEED.rider + ':footo',
      taperIn: 0, taperOut: 0, dry: 0.26, closed: true, jitter: 0.14,
    });
    for (const [a, b] of [[foot.heel, foot.ball], [foot.ball, foot.toeA], [foot.ball, foot.toeB], [foot.ball, foot.toeC]]) {
      if (!a || !b) continue;
      stroke(g, [a, b], {
        width: [1.1, 0.9, 0.5], color: MIN.zheDeep, alpha: 0.35,
        seed: SEED.rider + ':toe', taperIn: 0.1, taperOut: 0.3,
      });
    }
    for (const [a, b] of [[foot.toeA, foot.clawA], [foot.toeB, foot.clawB], [foot.toeC, foot.clawC]]) {
      if (!a || !b) continue;
      stroke(g, [a, b], {
        width: [0.9, 0.3], color: INK_J, alpha: 0.55,
        seed: SEED.rider + ':claw', taperIn: 0.05, taperOut: 0.5,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 铜铃的余韵
// ---------------------------------------------------------------------------
function drawBellRipple(g, bike, lt) {
  const apex = bike.barApex ?? bike.handlebarGrip;
  const bell = {x: apex.x + 3, y: apex.y + 11};
  const u = (lt - BEATS.bell) / 0.7;
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 2; i++) {
    const v = clamp01(u * 1.15 - i * 0.22);
    if (v <= 0 || v >= 1) continue;
    const r = 7 + easeOut(v) * 30;
    g.save();
    g.beginPath();
    g.arc(bell.x, bell.y, r, -1.0, 1.0);
    g.strokeStyle = withAlpha(INK_Z, (1 - v) * 0.38);
    g.lineWidth = 1.3 - v * 0.7;
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
export function drawSongRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const pel = pose.pelican;
  const bike = pose.bike;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 4;
  drawGround(g, pose);
  drawDust(g, pose, lt);

  drawFarWing(g, pel.wingFar);
  drawFarLeg(g, pel.legFar);
  drawWheel(g, bike.rearWheel, false);
  drawWheel(g, bike.frontWheel, false);
  drawFrame(g, bike);
  drawCrankPedal(g, bike, false);

  drawTail(g, pel.tail);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawHead(g, pel);
  drawBeak(g, pel);
  drawNearWing(g, pel.wingNear, pel.body && pel.body.smooth);
  drawCrankPedal(g, bike, true);
  drawNearLeg(g, pel.legNear);
  drawAccessories(g, bike, lt);
  drawBellRipple(g, bike, lt);
}

export default drawSongRider;
