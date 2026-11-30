// S09 · 鹈鹕与自行车的八大山人写意重绘。
//
// 【不是换色】本文件不调用中性木偶、不重解 pose：逐关节读取舞台传入的
// PelicanPose（已变换到本画幅坐标），用「减笔 + 泼墨 + 飞白」重新造型：
//   · 车轮 = 一笔焦墨圆（留 2 处缺口）+ 6 根实心粗辐 + 轮心一点；
//   · 车架 = 每管一笔实心提按（不是 3 根平行细线），起笔顿、收笔枯；
//   · 鸟身 = 纸白身体 + 沿背线压下去的一条实心焦墨带 + 纸色擦出的白腹；
//   · 颈 = 一笔 26→14 的浓墨带；头 = 墨帽 + 留白喉颊；喙 = 焦墨上喙 + 淡墨喉囊；
//   · 白眼 = 纸白眼眶 12 单位 + 焦墨瞳子顶在上沿（全块的「光源」）；
//   · 腿/尾/冠/飞羽 = 干笔破锋，起收笔真留白。
// 所有笔触只由 pose、ctx.localT 与固定种子决定；同一帧任意顺序渲染像素一致。
import {hashUnit} from '../../kit/ink/prng.js';
import {stroke, dot, circle} from '../../kit/ink/brush.js';
import {smoothPath, blobPoints, clamp} from '../../kit/ink/geometry.js';
import {wetBloom} from '../../kit/ink/wash.js';
import {INK, PAPER, SEED} from './palette.js';
import {inkMass, inkStroke, flyingWhite} from './inkx.js';
import {drawWhiteEye, blinkPulse, gazeState} from './creatures.js';

const R = SEED.rider;
const RIDER_BLINK = Object.freeze([2.85, 6.4]);

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function bbox(points) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return {x: x0, y: y0, w: x1 - x0, h: y1 - y0, x1, y1};
}

function neckWidth(widths, k = 1) {
  return (t) => {
    const x = Math.max(0, Math.min(1, t)) * (widths.length - 1);
    const i = Math.floor(x);
    const j = Math.min(widths.length - 1, i + 1);
    return (widths[i] + (widths[j] - widths[i]) * (x - i)) * k;
  };
}

function lerpPt(a, b, t) {
  return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t};
}

/** 闭折线里「最低点」附近的一段（用来画腹线而不必猜绕向）。 */
function bottomWindow(points, fraction = 0.14) {
  const n = points.length;
  let idx = 0;
  let best = -Infinity;
  for (let i = 0; i < n; i++) {
    if (points[i].y > best) {
      best = points[i].y;
      idx = i;
    }
  }
  const span = Math.max(3, Math.round(n * fraction));
  const out = [];
  for (let k = -span; k <= span; k++) out.push(points[(idx + k + n * 2) % n]);
  return out;
}

// ---------------------------------------------------------------------------
// 接地：两点湿墨 + 一痕极淡的拖影
// ---------------------------------------------------------------------------
function drawGroundMarks(g, pose, ctx) {
  const wheels = [pose.bike.rearWheel, pose.bike.frontWheel];
  for (let i = 0; i < wheels.length; i++) {
    const w = wheels[i];
    dot(g, w.x - 1.5, w.y + w.r - 0.8, 6.4, {
      color: INK.jiao, alpha: 0.2, seed: R + ':contact' + i, squash: 0.2, ring: 0.1, wet: 0.3,
    });
    stroke(g, [
      {x: w.x - 14, y: w.y + w.r + 1.4},
      {x: w.x + 2, y: w.y + w.r + 1.2},
      {x: w.x + 16, y: w.y + w.r + 1.5},
    ], {
      width: (t) => 2.6 - t * 1.6, color: INK.dan, alpha: 0.16, seed: R + ':ref' + i,
      taperIn: 0.15, taperOut: 0.3, dry: 0.5, jitter: 0.2,
    });
  }
  // 速度：两笔极淡干笔在车后（速度越快越淡越长）
  const speed = Number.isFinite(ctx?.speedRatio) ? clamp(ctx.speedRatio, 0, 2) : 1;
  if (speed > 0.45) {
    const rear = pose.bike.rearWheel;
    for (let i = 0; i < 2; i++) {
      const y = rear.y - 26 + i * 22;
      const len = 26 + speed * 34;
      stroke(g, [
        {x: rear.x - len, y: y + 1},
        {x: rear.x - len * 0.55, y},
        {x: rear.x - len * 0.22, y: y + 1.4},
      ], {
        width: (t) => 1.0 + t * 1.4, color: INK.dan, alpha: 0.08 + i * 0.02,
        seed: R + ':speed' + i, taperIn: 0.35, taperOut: 0.25, dry: 0.65, jitter: 0.3,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 车轮：一笔焦墨圆 + 6 根实心粗辐
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, angle, far, key) {
  const {x, y, r} = wheel;
  const a = far ? 0.5 : 1;
  // 一笔圆：故意留 0.06 的空口，靠内圈细线兜住
  const start = angle * 0.12 + 0.22;
  const pts = [];
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const ang = start + (i / steps) * Math.PI * 2 * 0.94;
    const rr = r - 4.2 + (hashUnit(R + key, i, 1) - 0.5) * 1.2;
    pts.push({x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr});
  }
  wetBloom(g, [...pts, pts[0]], {width: 3, color: INK.jiao, alpha: 0.06, spread: 2});
  inkStroke(g, pts, {
    width: (t) => 13.2 - t * 4.6, color: INK.jiao, alpha: 0.96 * a, seed: R + ':tyre' + key,
    taperIn: 0.02, taperOut: 0.14, wet: 0.12, jitter: 0.1, wobble: 0.4,
    press: [{t: 0, k: 0.8}, {t: 0.3, k: 1.25}, {t: 0.7, k: 0.95}, {t: 1, k: 1.1}],
  });
  // 内圈：一条细线，兜住干笔的缺口
  circle(g, x, y, r - 4.6, {
    width: 1.4, color: INK.jiao, alpha: 0.55 * a, seed: R + ':rim' + key,
    dry: 0, jitter: 0.05, rough: 0.008, taperIn: 0, taperOut: 0,
  });
  // 辐条：6 根，近处粗、远处细（提按实笔，不是灰线）
  for (let i = 0; i < 6; i++) {
    const ang = angle + (i / 6) * Math.PI * 2 + 0.24;
    const x0 = x + Math.cos(ang) * 5.4;
    const y0 = y + Math.sin(ang) * 5.4;
    const x1 = x + Math.cos(ang) * (r - 10);
    const y1 = y + Math.sin(ang) * (r - 10);
    const bend = (hashUnit(R + key, i, 3) - 0.5) * 2.0;
    inkStroke(g, [
      {x: x0, y: y0},
      {x: (x0 + x1) / 2 - Math.sin(ang) * bend, y: (y0 + y1) / 2 + Math.cos(ang) * bend},
      {x: x1, y: y1},
    ], {
      width: (t) => 5.4 - t * 3.2, color: INK.jiao, alpha: 0.7 * a,
      seed: R + ':spoke' + key + i, taperIn: 0.02, taperOut: 0.4, jitter: 0.14,
      press: [{t: 0, k: 1.2}, {t: 0.5, k: 0.95}, {t: 1, k: 0.75}],
    });
  }
  // 轮心：一点浓墨
  dot(g, x, y, 5.2, {color: INK.jiao, alpha: 0.9 * a, seed: R + ':hub' + key, squash: 0.9, wet: 0.2});
  // 轮胎压地的一笔
  stroke(g, [{x: x - 9, y: y + r - 1.0}, {x: x + 9, y: y + r - 1.2}], {
    width: 3.6, color: INK.jiao, alpha: 0.3 * a, seed: R + ':press' + key,
    taperIn: 0.2, taperOut: 0.2, dry: 0.2,
  });
}

// ---------------------------------------------------------------------------
// 车架：每管一笔
// ---------------------------------------------------------------------------
function drawTube(g, a, b, w, key, alpha) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bend = (hashUnit(R, key.length, key.charCodeAt(0)) - 0.5) * 1.8;
  const mid = {x: (a.x + b.x) / 2 + nx * bend, y: (a.y + b.y) / 2 + ny * bend};
  inkStroke(g, [a, mid, b], {
    width: (t) => w * (0.72 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.05))),
    color: INK.jiao, alpha, seed: R + ':tube:' + key,
    taperIn: 0.03, taperOut: 0.2, jitter: 0.1, smooth: true,
  });
}

function drawFrame(g, bike) {
  for (const tube of bike.tubes) {
    if (!tube || !tube.a || !tube.b) continue;
    const key = tube.kind;
    const alpha = key === 'chainStay' || key === 'seatStay' ? 0.78 : key === 'stem' || key === 'seatPost' ? 0.82 : 0.94;
    drawTube(g, tube.a, tube.b, (tube.w || 4) * 1.6, key, alpha);
  }
  // 牙盘：一个小圈 + 一点，不画齿（减笔）
  if (bike.chainring) {
    circle(g, bike.chainring.x, bike.chainring.y, bike.chainring.r * 0.92, {
      width: 2.6, color: INK.jiao, alpha: 0.42, seed: R + ':chainring',
      dry: 0.4, taperIn: 0, taperOut: 0, rough: 0.02,
    });
    dot(g, bike.chainring.x, bike.chainring.y, 3.0, {color: INK.jiao, alpha: 0.6, seed: R + ':bb'});
  }
  // 链条：只留一痕（从牙盘到后轴）
  if (bike.chainring && bike.rearHub) {
    stroke(g, [
      {x: bike.chainring.x, y: bike.chainring.y - bike.chainring.r},
      {x: bike.rearHub.x, y: bike.rearHub.y - 7},
    ], {
      width: 1.4, color: INK.jiao, alpha: 0.3, seed: R + ':chain', taperIn: 0.1, taperOut: 0.2, dry: 0.3,
    });
    stroke(g, [
      {x: bike.chainring.x, y: bike.chainring.y + bike.chainring.r},
      {x: bike.rearHub.x, y: bike.rearHub.y + 7},
    ], {
      width: 1.2, color: INK.jiao, alpha: 0.24, seed: R + ':chain2', taperIn: 0.1, taperOut: 0.2, dry: 0.4,
    });
  }
  // 车把：一笔弯过去
  if (bike.barPath && bike.barPath.length > 2) {
    inkStroke(g, bike.barPath, {
      width: (t) => 8.4 - t * 2.8, color: INK.jiao, alpha: 0.95,
      seed: R + ':bar', taperIn: 0.03, taperOut: 0.2, jitter: 0.12, smooth: true,
    });
    if (bike.gripEnd) {
      dot(g, bike.gripEnd.x, bike.gripEnd.y, 3.4, {color: INK.jiao, alpha: 0.7, seed: R + ':gripEnd'});
    }
  }
  // 座：一团焦墨 + 一笔压顶
  if (bike.saddleTop) {
    const seat = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      seat.push({x: bike.saddleTop.x + Math.cos(a) * 23, y: bike.saddleTop.y + 2 + Math.sin(a) * 7.4});
    }
    inkMass(g, seat, {
      color: INK.jiao, alpha: 0.88, seed: R + ':seat',
      pools: 2, granulation: 0.2, voids: 0, edge: false,
      lightDir: {x: -1, y: -0.4}, light: 0.7,
    });
    inkStroke(g, seat.slice(0, 10), {
      width: (t) => 3.4 - t * 1.2, color: INK.jiao, alpha: 0.8, seed: R + ':seatO',
      taperIn: 0.05, taperOut: 0.4, jitter: 0.16,
    });
    inkStroke(g, [
      {x: bike.saddleTop.x + 8, y: bike.saddleTop.y + 2},
      {x: bike.saddleTop.x + 28, y: bike.saddleTop.y + 5},
    ], {
      width: (t) => 5.2 - t * 2.0, color: INK.jiao, alpha: 0.7, seed: R + ':seatNose',
      taperIn: 0.05, taperOut: 0.4,
    });
  }
}

function drawCrankPedal(g, bike, near) {
  const arm = near ? bike.crankArmNear : bike.crankArmFar;
  const plat = near ? bike.pedalPlatformNear : bike.pedalPlatformFar;
  if (!arm || !plat) return;
  const a = near ? 0.92 : 0.3;
  inkStroke(g, [arm.a, arm.b], {
    width: (t) => (near ? 7.4 : 4.8) - t * 3.4, color: INK.jiao, alpha: a,
    seed: R + (near ? ':crankN' : ':crankF'), taperIn: 0.03, taperOut: 0.2, jitter: 0.12,
  });
  inkStroke(g, [plat.topA, plat.topB], {
    width: near ? 7.0 : 4.0, color: INK.jiao, alpha: near ? 0.95 : 0.34,
    seed: R + (near ? ':pedalN' : ':pedalF'), taperIn: 0.06, taperOut: 0.2,
  });
  dot(g, plat.x, plat.y, 2.0, {color: INK.jiao, alpha: 0.55 * a, seed: R + (near ? ':axleN' : ':axleF')});
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function drawTail(g, pel) {
  const tail = pel.tail;
  if (!tail || !Array.isArray(tail.feathers)) return;
  const n = Math.min(3, tail.feathers.length);
  for (let i = 0; i < n; i++) {
    const f = tail.feathers[i];
    if (!f || !f.base || !f.tip) continue;
    // 三笔扁羽：起笔按下去、收笔提起（实笔，不是三根发丝）；
    // 尾羽只到全长的 0.78，太长就成了三根胡须。
    const ctrl = f.ctrl || f.base;
    const tip = {x: f.base.x + (f.tip.x - f.base.x) * 0.78, y: f.base.y + (f.tip.y - f.base.y) * 0.78};
    const mid2 = {x: f.base.x + (ctrl.x - f.base.x) * 0.78, y: f.base.y + (ctrl.y - f.base.y) * 0.78};
    inkStroke(g, [f.base, mid2, tip], {
      width: (t) => 17.0 - i * 1.8 - t * 9.2,
      color: INK.jiao, alpha: 0.93 - i * 0.07,
      seed: R + ':tail' + i, taperIn: 0.04, taperOut: 0.36, jitter: 0.16,
      press: [{t: 0, k: 1.16}, {t: 0.42, k: 0.94}, {t: 1, k: 0.82}],
    });
    // 羽间纸口：三根羽毛彼此分开（八大山人的尾羽是并排的三撇）
    if (i < n - 1) {
      stroke(g, [
        {x: f.base.x + 2, y: f.base.y + 3},
        {x: (f.base.x + tip.x) / 2 + 1, y: (f.base.y + tip.y) / 2 + 4},
        {x: tip.x - 3, y: tip.y + 3},
      ], {
        width: 1.9, color: PAPER.base, alpha: 0.34, seed: R + ':tailGap' + i,
        taperIn: 0.12, taperOut: 0.55, dry: 0.5, jitter: 0.2,
      });
    }
  }
}

function drawFarWing(g, wing) {
  if (!wing || !wing.outline) return;
  stroke(g, wing.outline, {
    width: 2.0, color: INK.zhong, alpha: 0.24, seed: R + ':farwing',
    closed: true, taperIn: 0, taperOut: 0, dry: 0.42, jitter: 0.16,
  });
}

function drawFarLeg(g, leg) {
  if (!leg || !leg.hip) return;
  stroke(g, [leg.hip, leg.knee, leg.ankle], {
    width: (t) => 4.2 - t * 2.0, color: INK.zhong, alpha: 0.34,
    seed: R + ':farleg', taperIn: 0.04, taperOut: 0.3, dry: 0.3, jitter: 0.16, smooth: true,
  });
  if (leg.foot && leg.foot.outline) {
    stroke(g, leg.foot.outline, {
      width: 1.6, color: INK.jiao, alpha: 0.26, seed: R + ':farfoot',
      closed: true, taperIn: 0, taperOut: 0, dry: 0.4, jitter: 0.2,
    });
  }
}

function drawBody(g, pel) {
  const body = pel.body && pel.body.smooth;
  if (!body || body.length < 6) return;
  const bb = bbox(body);

  // 湿边：先让墨从轮廓外洇开一圈（生宣吃墨），身体才不是"剪"下来的
  wetBloom(g, [...body, body[0]], {width: 5, color: INK.nong, alpha: 0.07, spread: 2.4});
  // 纸白：0.90，纸纹与旧气仍透出来（不是一块白色贴纸）
  g.save();
  smoothPath(g, body, true);
  g.fillStyle = PAPER.base;
  g.globalAlpha = 0.9;
  g.fill();
  g.restore();

  // 背脊：只压住背的上半（宽 0.5 h），腹侧整片留纸——Bada 的鸟是「半身墨」，
  // 不是一只黑蛋。干笔的笔毛带自己露出纸口，背羽的质感就出来了。
  const bl = pel.body.backLine;
  const bc = {x: bb.x + bb.w * 0.5, y: bb.y + bb.h * 0.5};
  g.save();
  smoothPath(g, body, true);
  g.clip();
  if (bl && bl.length > 3) {
    const inward = bl.map((p) => ({x: p.x + (bc.x - p.x) * 0.26, y: p.y + (bc.y - p.y) * 0.26}));
    flyingWhite(g, inward, {
      width: Math.max(40, bb.h * 0.5), color: INK.jiao, alpha: 0.95,
      seed: R + ':backband', taperIn: 0.04, taperOut: 0.2,
      press: [{t: 0, k: 0.9}, {t: 0.35, k: 1.16}, {t: 0.75, k: 0.94}, {t: 1, k: 1.06}],
      smooth: true, jitter: 0.12,
    });
    // 再补一笔实心：把飞白里最大的空洞盖住，但保留笔毛与纸口
    inkStroke(g, inward.slice(2, inward.length - 2), {
      width: Math.max(22, bb.h * 0.26), color: INK.jiao, alpha: 0.9,
      seed: R + ':backband2', taperIn: 0.1, taperOut: 0.22,
      smooth: true, jitter: 0.18,
    });
    // 背上的三笔飞白：从肩到尾，越往后越枯（羽毛的方向）
    for (let i = 0; i < 3; i++) {
      const k0 = 0.12 + i * 0.1;
      const seg = inward.slice(Math.round(k0 * (inward.length - 1)), Math.round((k0 + 0.46) * (inward.length - 1)));
      if (seg.length > 2) {
        flyingWhite(g, seg.map((p) => ({x: p.x, y: p.y + 6 + i * 9})), {
          width: 9 - i * 1.4, color: PAPER.base, alpha: 0.2 + i * 0.03,
          seed: R + ':backFeather' + i, taperIn: 0.1, taperOut: 0.55, jitter: 0.3,
        });
      }
    }
  }
  // 肩部再补一块湿墨，让背不是一条等宽带（只落在肩，不压腹）
  const shoulder = body.slice(Math.floor(body.length * 0.08), Math.floor(body.length * 0.24));
  if (shoulder.length > 2) {
    inkStroke(g, shoulder, {
      width: 32, color: INK.jiao, alpha: 0.34, seed: R + ':shoulderMass',
      taperIn: 0.22, taperOut: 0.5, smooth: true, jitter: 0.2,
    });
  }
  // 腹：纸色从下往上擦出一大块白腹（白是纸）
  const bellyY = bb.y + bb.h * 0.66;
  const bellyShape = blobPoints({
    x: bb.x + bb.w * 0.48, y: bellyY + bb.h * 0.26,
    rx: bb.w * 0.52, ry: bb.h * 0.34,
    seed: R + ':bellycut', points: 26, rough: 0.12,
  });
  inkMass(g, bellyShape, {
    color: PAPER.base, alpha: 0.97, seed: R + ':belly',
    pools: 1, granulation: 0.04, voids: 0, edge: false,
    lightDir: {x: 0, y: 1}, light: 0.9,
  });
  g.restore();

  // 腹线：只留两段，断续
  const belly = bottomWindow(body, 0.16);
  if (belly.length > 4) {
    stroke(g, belly.slice(0, Math.ceil(belly.length * 0.62)), {
      width: (t) => 5.0 - t * 2.4, color: INK.nong, alpha: 0.6,
      seed: R + ':bellyline', taperIn: 0.08, taperOut: 0.35, dry: 0.36, jitter: 0.16, smooth: true,
    });
  }
  // 背线：一笔实心重墨压在已黑的背上，把轮廓咬死
  if (bl && bl.length > 3) {
    inkStroke(g, bl, {
      width: (t) => 8.2 - t * 4.2, color: INK.jiao, alpha: 0.96,
      seed: R + ':back', taperIn: 0.02, taperOut: 0.28, jitter: 0.12, smooth: true,
    });
  }
  // 腹的白边上三笔纸色干擦，把椭圆的边打毛
  for (let i = 0; i < 3; i++) {
    const y0 = bellyY + bb.h * (0.06 + i * 0.07);
    stroke(g, [
      {x: bb.x + bb.w * (0.16 + i * 0.04), y: y0},
      {x: bb.x + bb.w * 0.5, y: y0 - 2.5},
      {x: bb.x + bb.w * (0.82 - i * 0.05), y: y0 + 1.5},
    ], {
      width: 4.6, color: PAPER.base, alpha: 0.3,
      seed: R + ':bellybreak' + i, taperIn: 0.2, taperOut: 0.4, dry: 0.55, jitter: 0.3,
    });
  }
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || !nd.widths) return;
  wetBloom(g, nd.path, {width: 5, color: INK.jiao, alpha: 0.07, spread: 2.2});
  stroke(g, nd.path, {
    width: (t) => neckWidth(nd.widths, 0.86)(t) * (1.02 - 0.14 * t),
    color: INK.jiao, alpha: 0.96, smooth: true, spline: 9,
    seed: R + ':neck', taperIn: 0.02, taperOut: 0.08, wet: 0.1, jitter: 0.05,
  });
  // 颈的亮面：前缘一笔纸白（让脖子不是一根黑管；白在前缘，光从左上来）
  const nd2 = nd.path;
  const front = nd2.map((p, i) => {
    const q = nd2[Math.min(nd2.length - 1, i + 1)];
    const r0 = nd2[Math.max(0, i - 1)];
    const dx = q.x - r0.x;
    const dy = q.y - r0.y;
    const d = Math.hypot(dx, dy) || 1;
    return {x: p.x - (dy / d) * 4.6, y: p.y + (dx / d) * 4.6};
  });
  stroke(g, front.slice(1, Math.ceil(front.length * 0.86)), {
    width: (t) => 3.8 - t * 2.2, color: PAPER.base, alpha: 0.3,
    seed: R + ':neckHi', taperIn: 0.12, taperOut: 0.5, dry: 0.55, jitter: 0.3, smooth: true,
  });
  // 颈后缘：两笔枯笔压出羽毛的走向（颈是笔写出来的，不是管子）
  for (let i = 0; i < 2; i++) {
    const k0 = 0.16 + i * 0.2;
    const seg = nd2.slice(Math.round(k0 * (nd2.length - 1)), Math.round((k0 + 0.34) * (nd2.length - 1)));
    if (seg.length > 1) {
      flyingWhite(g, seg.map((p, j) => ({x: p.x + 4 + j * 0.4, y: p.y - 3})), {
        width: 5.6 - i * 1.2, color: INK.jiao, alpha: 0.42,
        seed: R + ':neckDry' + i, taperIn: 0.1, taperOut: 0.6, jitter: 0.3,
      });
    }
  }
  // 颈根两笔短羽，压进肩
  for (let i = 0; i < 2; i++) {
    const k = 0.08 + i * 0.07;
    const a = nd.path[Math.round(k * (nd.path.length - 1))];
    flyingWhite(g, [
      {x: a.x - 11, y: a.y + 2},
      {x: a.x - 2, y: a.y + 11},
      {x: a.x + 9, y: a.y + 14},
    ], {
      width: (t) => 6.4 - t * 4.0, color: INK.jiao, alpha: 0.5,
      seed: R + ':ruff' + i, taperIn: 0.1, taperOut: 0.5,
    });
  }
}

function drawHead(g, pel, gaze, blink) {
  const hd = pel.headDetail;
  if (!hd || !hd.smooth) return;
  // 头放大 14%：Bada 的鸟「大头小身」；关节中心不变
  const hb0 = bbox(hd.smooth);
  const hc = {x: hb0.x + hb0.w * 0.5, y: hb0.y + hb0.h * 0.5};
  const HS = 1.2;
  const headPts = hd.smooth.map((p) => ({x: hc.x + (p.x - hc.x) * HS, y: hc.y + (p.y - hc.y) * HS}));

  wetBloom(g, [...headPts, headPts[0]], {width: 4, color: INK.jiao, alpha: 0.08, spread: 2.2});
  g.save();
  smoothPath(g, headPts, true);
  g.fillStyle = PAPER.base;
  g.globalAlpha = 0.97;
  g.fill();
  g.restore();

  const hb = bbox(headPts);
  g.save();
  smoothPath(g, headPts, true);
  g.clip();
  // 墨帽：一整块焦墨从头顶压下来，只留左下的喉颊
  const cap = blobPoints({
    x: hb.x + hb.w * 0.62, y: hb.y + hb.h * 0.3,
    rx: hb.w * 0.78, ry: hb.h * 0.62, rot: -0.25,
    seed: R + ':headcap', points: 26, rough: 0.06,
  });
  inkMass(g, cap, {
    color: INK.jiao, alpha: 0.96, seed: R + ':cap',
    pools: 2, granulation: 0.2, voids: 0, edge: false,
    lightDir: {x: -0.8, y: -0.6}, light: 0.7,
  });
  // 喉颊留白
  const cheek = blobPoints({
    x: hb.x + hb.w * 0.16, y: hb.y + hb.h * 0.84,
    rx: hb.w * 0.3, ry: hb.h * 0.22, rot: 0.15,
    seed: R + ':cheek', points: 18, rough: 0.1,
  });
  inkMass(g, cheek, {
    color: PAPER.base, alpha: 0.86, seed: R + ':cheek',
    pools: 1, granulation: 0.04, voids: 0, edge: false,
    lightDir: {x: 0, y: 1}, light: 0.9,
  });
  g.restore();

  // 眼眶：pose 眼径 5.6 → 放大到 12（Bada 的大眼）
  const eye = hd.eye;
  if (eye) {
    drawWhiteEye(g, {
      x: eye.x + 1.2, y: eye.y - 0.6, r: 11.5,
      look: gaze.rider, blink, press: gaze.snap,
      seed: SEED.riderEye, rot: -0.1,
    });
    // 眉骨：一笔短焦墨压在眼眶上
    inkStroke(g, [
      {x: eye.x - 13.5, y: eye.y - 1.2},
      {x: eye.x - 2.0, y: eye.y - 12.2},
      {x: eye.x + 11.8, y: eye.y - 11.2},
    ], {
      width: (t) => 4.2 - t * 2.0, color: INK.jiao, alpha: 0.9,
      seed: R + ':brow', taperIn: 0.04, taperOut: 0.5, jitter: 0.14, smooth: true,
    });
    // 眼下：一笔下颌线到喙基
    if (pel.beak) {
      inkStroke(g, [
        {x: eye.x - 10, y: eye.y + 13},
        {x: eye.x + 2, y: eye.y + 19},
        {x: pel.beak.x - 1, y: pel.beak.y + 9},
      ], {
        width: (t) => 3.2 - t * 1.6, color: INK.jiao, alpha: 0.5,
        seed: R + ':jaw', taperIn: 0.1, taperOut: 0.5, smooth: true,
      });
    }
  }
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  const pouch = bd.pouch;
  const base = pel.beak || {x: 0, y: 0};
  const L = Math.max(40, pel.beak && pel.beak.length ? pel.beak.length : 76);

  // 喉囊：中段向下鼓 13 单位（鹈鹕的招牌）
  if (pouch && pouch.outline && pouch.outline.length > 3) {
    const pouchPts = pouch.outline.map((p) => {
      const t = clamp((p.x - base.x) / (L * 0.97), 0, 1);
      const k = Math.sin(Math.PI * t);
      return {x: p.x + 2.6 * k, y: p.y + 13 * k};
    });
    g.save();
    smoothPath(g, pouchPts, true);
    g.fillStyle = PAPER.base;
    g.globalAlpha = 0.92;
    g.fill();
    g.restore();
    inkMass(g, pouchPts, {
      color: INK.dan, alpha: 0.2, seed: R + ':pouch',
      pools: 2, granulation: 0.2, voids: 0, edge: false,
      lightDir: {x: 0, y: 1}, light: 0.5,
    });
    inkStroke(g, pouchPts, {
      width: (t) => 2.2 + t * 1.6, color: INK.jiao, alpha: 0.62,
      seed: R + ':pouchO', closed: true, taperIn: 0, taperOut: 0, jitter: 0.18,
    });
    if (pouch.inner) {
      const innerPts = pouch.inner.map((p) => {
        const t = clamp((p.x - base.x) / (L * 0.97), 0, 1);
        const k = Math.sin(Math.PI * t);
        return {x: p.x + 1.4 * k, y: p.y + 8 * k};
      });
      stroke(g, innerPts, {
        width: 1.4, color: INK.nong, alpha: 0.34, seed: R + ':pouchI',
        taperIn: 0.1, taperOut: 0.4, dry: 0.35, smooth: true,
      });
    }
    // 喉囊上的湿点与两道折
    const n = pouchPts.length;
    for (let i = 0; i < 3; i++) {
      const p = pouchPts[Math.round((0.3 + i * 0.16) * (n - 1))];
      dot(g, p.x + 2, p.y + 5, 1.6, {color: INK.nong, alpha: 0.38, seed: R + ':pouchD' + i, wet: 0.25});
    }
    for (let i = 0; i < 2; i++) {
      const a = pouchPts[Math.round((0.3 + i * 0.22) * (n - 1))];
      const b = pouchPts[Math.round((0.48 + i * 0.22) * (n - 1))];
      stroke(g, [a, {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 7}, b], {
        width: 1.2, color: INK.nong, alpha: 0.28, seed: R + ':pouchFold' + i,
        taperIn: 0.1, taperOut: 0.4, dry: 0.45, smooth: true,
      });
    }
  }

  // 上喙：一整块焦墨 + 一根重脊
  if (bd.topOutline && bd.topOutline.length > 3) {
    wetBloom(g, [...bd.topOutline, bd.topOutline[0]], {width: 3, color: INK.jiao, alpha: 0.06, spread: 2});
    inkMass(g, bd.topOutline, {
      color: INK.jiao, alpha: 0.72, seed: R + ':beak',
      pools: 2, granulation: 0.2, voids: 0,
      lightDir: {x: 0, y: -1}, light: 0.8,
    });
    // 上喙的上缘：一笔干墨压住（喙是"写"出来的，不是填出来的）
    stroke(g, bd.topOutline.slice(0, Math.ceil(bd.topOutline.length * 0.55)), {
      width: (t) => 5.6 - t * 3.2, color: INK.jiao, alpha: 0.92, seed: R + ':beakO',
      taperIn: 0.03, taperOut: 0.4, dry: 0.24, jitter: 0.16, smooth: true,
    });
  }
  if (bd.ridge && bd.ridge.length > 1) {
    inkStroke(g, bd.ridge, {
      width: (t) => 7.2 - t * 5.0, color: INK.jiao, alpha: 0.98,
      seed: R + ':ridge', taperIn: 0.02, taperOut: 0.22, jitter: 0.1, smooth: true,
    });
  }
  if (bd.gape && bd.gape.length > 1) {
    stroke(g, bd.gape, {
      width: (t) => 3.2 - t * 1.4, color: INK.nong, alpha: 0.55,
      seed: R + ':gape', taperIn: 0.04, taperOut: 0.4, dry: 0.3, smooth: true,
    });
  }
  if (bd.tip && bd.hookTip) {
    inkStroke(g, [bd.tip, bd.hookTip], {
      width: (t) => 4.4 - t * 2.8, color: INK.jiao, alpha: 0.9,
      seed: R + ':hook', taperIn: 0.05, taperOut: 0.5,
    });
  }
  if (bd.ridge && bd.ridge.length > 6) {
    const p = bd.ridge[Math.round(bd.ridge.length * 0.24)];
    dot(g, p.x, p.y + 1.8, 1.4, {color: PAPER.base, alpha: 0.3, seed: R + ':nostril', wet: 0});
  }
}

function drawNearWing(g, pel) {
  const wing = pel.wingNear;
  if (!wing || !wing.outline) return;
  // 翼：一整块焦墨「手臂」，从肩扫到车把（不 clip 到身体——翼尖要伸到把套）
  wetBloom(g, [...wing.outline, wing.outline[0]], {width: 3, color: INK.jiao, alpha: 0.05, spread: 2});
  inkMass(g, wing.outline, {
    color: INK.jiao, alpha: 0.95, seed: R + ':wingMass',
    pools: 3, granulation: 0.35, voids: 1,
    lightDir: {x: -0.6, y: -0.8}, light: 0.86,
  });
  // 翼的上缘与下缘：两道纸口，把翼从背与腹里"挤"出来（窄，不然翼就没了）
  if (Array.isArray(wing.leading) && wing.leading.length > 2) {
    stroke(g, wing.leading, {
      width: 2.4, color: PAPER.base, alpha: 0.4, seed: R + ':wingLeadGap',
      taperIn: 0.08, taperOut: 0.3, dry: 0.4, smooth: true,
    });
  }
  if (Array.isArray(wing.trailing) && wing.trailing.length > 2) {
    stroke(g, wing.trailing, {
      width: (t) => 3.8 - t * 1.4, color: PAPER.base, alpha: 0.5,
      seed: R + ':wingTrailGap', taperIn: 0.1, taperOut: 0.35, dry: 0.45, smooth: true,
    });
  }
  // 覆羽：三笔短披（深墨压在翼上）
  if (Array.isArray(wing.coverts)) {
    for (let i = 0; i < Math.min(3, wing.coverts.length); i++) {
      const f = wing.coverts[i];
      stroke(g, [f.base, f.ctrl || f.base, f.tip], {
        width: (t) => 5.6 - t * 3.0, color: INK.jiao, alpha: 0.5,
        seed: R + ':cov' + i, taperIn: 0.04, taperOut: 0.45, dry: 0.4, smooth: true,
      });
    }
  }
  // 初级飞羽：四笔长撇，扫到把套
  if (Array.isArray(wing.primaries)) {
    const n = Math.min(4, wing.primaries.length);
    for (let i = 0; i < n; i++) {
      const f = wing.primaries[i];
      const tip = {
        x: f.base.x + (f.tip.x - f.base.x) * 1.06,
        y: f.base.y + (f.tip.y - f.base.y) * 1.06,
      };
      const ctrl = f.ctrl || lerpPt(f.base, tip, 0.5);
      flyingWhite(g, [f.base, ctrl, tip], {
        width: (t) => 16.0 - i * 1.4 - t * 11.0,
        color: INK.jiao, alpha: 0.96 - i * 0.05,
        seed: R + ':prim' + i, taperIn: 0.02, taperOut: 0.34, jitter: 0.14,
      });
      if (i < n - 1) {
        stroke(g, [
          {x: f.base.x + 3, y: f.base.y - 3},
          {x: ctrl.x + 3, y: ctrl.y - 3},
          {x: tip.x + 2, y: tip.y - 2},
        ], {
          width: 1.8, color: PAPER.base, alpha: 0.3,
          seed: R + ':primSep' + i, taperIn: 0.1, taperOut: 0.4, dry: 0.5, smooth: true,
        });
      }
    }
  }
  // 指羽压把：两笔短
  if (Array.isArray(wing.gripFeathers)) {
    for (let i = 0; i < Math.min(2, wing.gripFeathers.length); i++) {
      const f = wing.gripFeathers[i];
      flyingWhite(g, [f.base, f.ctrl || f.base, f.tip], {
        width: (t) => 5.0 - t * 3.6, color: INK.jiao, alpha: 0.72,
        seed: R + ':grip' + i, taperIn: 0.04, taperOut: 0.45,
      });
    }
  }
}

function drawNearLeg(g, leg) {
  if (!leg || !leg.hip) return;
  // 纸口：先描一圈纸白，腿从车架/曲柄前"让"出来（这是水墨的"挤白"，不是描边）
  stroke(g, [leg.hip, leg.knee, leg.ankle], {
    width: (t) => 12.0 - t * 4.2, color: PAPER.base, alpha: 0.92,
    seed: R + ':legGap', taperIn: 0.02, taperOut: 0.2, dry: 0, jitter: 0.12, smooth: true,
  });
  // 股：一笔从髋按下、到膝提起；胫：细一半再压到踝（鸟腿是细的）
  inkStroke(g, [leg.hip, lerpPt(leg.hip, leg.knee, 0.55), leg.knee], {
    width: (t) => 8.6 - t * 2.4, color: INK.jiao, alpha: 0.95,
    seed: R + ':legThigh', taperIn: 0.06, taperOut: 0.24, jitter: 0.14, smooth: true,
  });
  inkStroke(g, [leg.knee, leg.ankle], {
    width: (t) => 5.0 - t * 1.4, color: INK.jiao, alpha: 0.95,
    seed: R + ':legShin', taperIn: 0.04, taperOut: 0.18, jitter: 0.14, smooth: true,
  });
  dot(g, leg.knee.x, leg.knee.y, 3.6, {color: INK.jiao, alpha: 0.55, seed: R + ':knee', wet: 0.2});
  dot(g, leg.ankle.x, leg.ankle.y, 2.8, {color: INK.jiao, alpha: 0.5, seed: R + ':ankle', wet: 0.2});
  const foot = leg.foot;
  if (foot && foot.outline) {
    stroke(g, foot.outline, {
      width: 17, color: PAPER.base, alpha: 0.85, seed: R + ':footGap',
      closed: true, taperIn: 0, taperOut: 0, dry: 0, jitter: 0.1,
    });
    inkMass(g, foot.outline, {
      color: INK.jiao, alpha: 0.82, seed: R + ':foot',
      pools: 1, granulation: 0.2, voids: 0, edge: false,
      lightDir: {x: 0, y: -1}, light: 0.7,
    });
    inkStroke(g, foot.outline, {
      width: (t) => 3.0 - t * 1.2, color: INK.jiao, alpha: 0.85,
      seed: R + ':footO', closed: true, taperIn: 0, taperOut: 0, jitter: 0.16,
    });
    for (const pair of [[foot.heel, foot.ball], [foot.ball, foot.toeA], [foot.ball, foot.toeB], [foot.ball, foot.toeC]]) {
      if (!pair[0] || !pair[1]) continue;
      stroke(g, pair, {
        width: 1.3, color: PAPER.base, alpha: 0.3, seed: R + ':toe', taperIn: 0.1, taperOut: 0.4, dry: 0.4,
      });
    }
    for (const pair of [[foot.toeA, foot.clawA], [foot.toeB, foot.clawB], [foot.toeC, foot.clawC]]) {
      if (!pair[0] || !pair[1]) continue;
      stroke(g, pair, {
        width: (t) => 1.8 - t * 1.2, color: INK.jiao, alpha: 0.7,
        seed: R + ':claw', taperIn: 0.05, taperOut: 0.6,
      });
    }
  }
}

function drawCrest(g, pel) {
  const crest = pel.crest;
  if (!crest || !Array.isArray(crest.plumes)) return;
  const n = Math.min(2, crest.plumes.length);
  for (let i = 0; i < n; i++) {
    const f = crest.plumes[i];
    if (!f || !f.base || !f.tip) continue;
    flyingWhite(g, [f.base, f.ctrl || f.base, f.tip], {
      width: (t) => 3.0 - t * 2.2, color: INK.jiao, alpha: 0.7 - i * 0.1,
      seed: R + ':crest' + i, taperIn: 0.1, taperOut: 0.85,
    });
  }
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
export function drawXieyiRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const bike = pose.bike;
  const pel = pose.pelican;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const gaze = gazeState(localT);
  const blink = blinkPulse(localT, RIDER_BLINK, 0.2);

  drawGroundMarks(g, pose, ctx);
  drawFarWing(g, pel.wingFar);
  drawFarLeg(g, pel.legFar);

  drawWheel(g, bike.rearWheel, bike.rearWheel.angle, false, 'R');
  drawWheel(g, bike.frontWheel, bike.frontWheel.angle, false, 'F');
  drawFrame(g, bike);
  drawCrankPedal(g, bike, false);

  drawBody(g, pel);
  drawTail(g, pel);
  drawNeck(g, pel);
  drawCrest(g, pel);
  drawHead(g, pel, gaze, blink);
  drawBeak(g, pel);
  drawNearWing(g, pel);

  drawCrankPedal(g, bike, true);
  drawNearLeg(g, pel.legNear);
}

export default drawXieyiRider;
