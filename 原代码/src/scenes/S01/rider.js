// S01 · 活的鹈鹕与自行车：用撒哈拉岩画的矿物颜料语言重绘舞台传入的 pose。
//
// 不调用中性木偶，也不"换色"：逐关节读取 PelicanPose（已是版块坐标），
// 用高岭白厚涂、红赭断续轮廓、黄赭喙/腿、炭褐辐条与喙脊重新造型。
// 所有关节（轮心、轮半径、踏板、握把、髋、肩、头）严格贴合 pose；跨缝两侧
// 由同一个世界坐标算出，因此位置完全对齐。
import {PIG, SEED} from './palette.js';
import {
  TAU, bandPath, brushLine, brushStroke, clamp01, daub, dot, freeBlob, resamplePoints,
  smoothClosed, withPaint,
} from './brushes.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

const INK = PIG.red;
const INK_DEEP = PIG.redDeep;
const WHITE = '#F2E6CD';
const WHITE_WARM = '#E4CDA8';

function polyPath(g, pts, closed = true) {
  if (!pts || pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (closed) g.closePath();
}

function fillPts(g, pts, color, alpha, blend = 'source-over') {
  if (!pts || pts.length < 3) return;
  withPaint(g, {color, alpha, blend}, (c) => {
    polyPath(c, pts, true);
    c.fill();
  });
}

/** 断续粗轮廓：颜料边缘积色，也会缺一块。 */
function brokenEdge(g, pts, opts = {}) {
  const {color = INK, alpha = 0.74, width = 3.6, seed = 'edge', runs = 9, skip = 0.12, blend = 'multiply'} = opts;
  const n = pts.length;
  const per = Math.ceil(n / runs);
  for (let r = 0; r < runs; r++) {
    if (hashUnit(seed, r, 1) < skip) continue;
    const a = r * per;
    const seg = pts.slice(a, Math.min(n, a + per + 1));
    if (seg.length < 2) continue;
    withPaint(g, {color, alpha: alpha * (0.7 + 0.36 * hashUnit(seed, r, 2)), blend}, (c) => {
      c.beginPath();
      c.moveTo(seg[0].x, seg[0].y);
      for (let i = 1; i < seg.length; i++) c.lineTo(seg[i].x, seg[i].y);
      c.lineWidth = width * (0.7 + 0.6 * hashUnit(seed, r, 3));
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.stroke();
    });
  }
}

/** 形内颜料不匀 + 露底。 */
function wearInside(g, pts, seed, washes, chipsCount) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  g.save();
  polyPath(g, pts, true);
  g.clip();
  withPaint(g, {color: WHITE_WARM, alpha: 0.14, blend: 'multiply'}, (c) => {
    for (let i = 0; i < washes; i++) {
      const x = x0 + (x1 - x0) * ((i + 0.5) / washes);
      c.beginPath();
      c.ellipse(x, (y0 + y1) / 2, (x1 - x0) / washes * 0.6, (y1 - y0) * 0.42, 0, 0, TAU);
      c.fill();
    }
  });
  withPaint(g, {color: '#DCC4A0', alpha: 0.48, blend: 'source-over'}, (c) => {
    for (let i = 0; i < chipsCount; i++) {
      const x = x0 + (x1 - x0) * hashUnit(seed, i, 5);
      const y = y0 + (y1 - y0) * hashUnit(seed, i, 6);
      c.beginPath();
      c.arc(x, y, 0.7 + hashUnit(seed, i, 7) * 1.9, 0, TAU);
      c.fill();
    }
  });
  g.restore();
}

// ---------------------------------------------------------------------------
// Dust & contact
// ---------------------------------------------------------------------------
function drawDust(g, pose, localT) {
  const rear = pose.bike.rearWheel;
  const gy = rear.y + rear.r;
  const t = clamp01(localT);
  const puffs = [
    {dx: 12, dy: 5, r: 5, a: 0.3, n: 3},
    {dx: 30, dy: 10, r: 8, a: 0.25, n: 4},
    {dx: 54, dy: 18, r: 11, a: 0.2, n: 4},
    {dx: 84, dy: 28, r: 14, a: 0.15, n: 5},
    {dx: 122, dy: 42, r: 17, a: 0.1, n: 5},
  ];
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const bob = Math.sin(t * 2.1 + i * 1.6) * 2.2;
    const x = rear.x - p.dx;
    const y = gy - p.dy - bob;
    withPaint(g, {color: PIG.ochre, alpha: p.a, blend: 'multiply'}, (c) => {
      for (let k = 0; k < p.n; k++) {
        const a = (k / p.n) * TAU + i * 0.7;
        const rr = p.r * (0.35 + 0.55 * (hashSigned('dust', i * 7 + k, 2) * 0.5 + 0.5));
        c.beginPath();
        c.arc(x + Math.cos(a) * p.r * 0.85, y + Math.sin(a) * p.r * 0.5, rr, 0, TAU);
        c.fill();
      }
    });
  }
  // 轮印：一串赭色短线
  for (let i = 0; i < 7; i++) {
    const x = rear.x - 22 - i * 20;
    brushLine(g, {x, y: gy + 1.2}, {x: x - 10, y: gy + 1.5}, {
      w0: 3.2, w1: 1.2, color: PIG.redDeep, alpha: 0.24 * (1 - i / 8), blend: 'multiply',
      seed: 'wheelprint' + i, bow: 0.02,
    });
  }
  // 速度线
  for (let i = 0; i < 3; i++) {
    const y = gy - 38 - i * 27;
    brushLine(g, {x: rear.x - 24, y}, {x: rear.x - 52 - i * 8, y: y + 1.4}, {
      w0: 2.0, w1: 0.7, color: PIG.red, alpha: 0.13, seed: 'speed' + i, bow: 0.01,
    });
  }
  // 接地影
  for (const wheel of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    daub(g, wheel.x, wheel.y + wheel.r + 1.2, wheel.r * 0.62, 3.0, 0, 'contact/' + wheel.x, {
      color: PIG.umber, alpha: 0.2, blend: 'multiply', wobble: 0.3,
    });
  }
}

// ---------------------------------------------------------------------------
// Bicycle
// ---------------------------------------------------------------------------
function drawWheel(g, w, seed) {
  const r = w.r;
  withPaint(g, {color: PIG.charcoal, alpha: 0.88, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(w.x, w.y, r - 4.4, 0, TAU);
    c.lineWidth = 8.6;
    c.stroke();
  });
  withPaint(g, {color: PIG.umber, alpha: 0.5, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(w.x, w.y, r - 1.2, 0, TAU);
    c.lineWidth = 3.2;
    c.stroke();
  });
  withPaint(g, {color: PIG.red, alpha: 0.82, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.arc(w.x, w.y, r - 11.5, 0, TAU);
    c.lineWidth = 2.8;
    c.stroke();
  });
  withPaint(g, {color: PIG.yellowLight, alpha: 0.25, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.arc(w.x, w.y, r - 10.0, Math.PI * 1.05, Math.PI * 1.55);
    c.lineWidth = 1.6;
    c.stroke();
  });
  for (let i = 0; i < 10; i++) {
    const a = w.angle + (i / 10) * TAU;
    brushLine(g, {x: w.x + Math.cos(a) * 7, y: w.y + Math.sin(a) * 7},
      {x: w.x + Math.cos(a) * (r - 14.5), y: w.y + Math.sin(a) * (r - 14.5)}, {
        w0: 3.0, w1: 1.5, color: PIG.umber, alpha: 0.62, blend: 'multiply',
        seed: seed + '/spoke' + i, bow: 0.04,
      });
  }
  daub(g, w.x, w.y, 7.0, 6.4, 0, seed + '/hub', {color: PIG.redDeep, alpha: 0.9, wobble: 0.22});
  dot(g, w.x, w.y, 2.4, PIG.charcoal, 0.7, 'multiply');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.31;
    dot(g, w.x + Math.cos(a) * (r - 7.6), w.y + Math.sin(a) * (r - 7.6), 1.5, PIG.redDeep, 0.5, 'multiply');
  }
}

function drawFrame(g, bike) {
  for (const t of bike.tubes) {
    const w = Math.max(4.8, t.w * 1.05 + 3.4);
    brushStroke(g, [t.a, t.b], {
      w0: w + 3.6, w1: (w + 3.6) * 0.84, color: PIG.umber, alpha: 0.46, blend: 'multiply',
      seed: 'tubeEdge/' + t.kind, jitter: 0.14, bow: 0.06,
    });
    brushStroke(g, [t.a, t.b], {
      w0: w, w1: w * 0.84, color: INK_DEEP, alpha: 0.92, blend: 'multiply',
      seed: 'tube/' + t.kind, jitter: 0.12, bow: 0.06,
    });
    const dx = t.b.x - t.a.x;
    const dy = t.b.y - t.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    brushStroke(g, [
      {x: t.a.x + nx * 1.5, y: t.a.y + ny * 1.5},
      {x: t.b.x + nx * 1.5, y: t.b.y + ny * 1.5},
    ], {w0: 1.7, w1: 1.1, color: '#D9A06E', alpha: 0.48, blend: 'source-over', seed: 'tubehi/' + t.kind, jitter: 0.3});
  }
  brushStroke(g, bike.barPath, {
    w0: 6.2, w1: 4.2, color: INK_DEEP, alpha: 0.92, seed: 'bar', jitter: 0.14, bow: 0.04,
  });
  brushStroke(g, bike.barPath.map((p) => ({x: p.x, y: p.y - 1.2})), {
    w0: 1.8, w1: 1.2, color: PIG.yellowLight, alpha: 0.38, blend: 'source-over', seed: 'barhi', jitter: 0.3,
  });
  daub(g, bike.gripEnd.x, bike.gripEnd.y, 4.8, 3.8, 0, 'gripEnd', {color: PIG.umber, alpha: 0.85, wobble: 0.25});
  withPaint(g, {color: PIG.ochreBrown, alpha: 0.9, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.moveTo(bike.saddleRear.x, bike.saddleRear.y);
    c.quadraticCurveTo(bike.saddleTop.x, bike.saddleTop.y - 4, bike.saddleNose.x, bike.saddleNose.y);
    c.lineTo(bike.saddleNose.x + 1, bike.saddleNose.y + 7);
    c.quadraticCurveTo(bike.saddleTop.x, bike.saddleTop.y + 4, bike.saddleRear.x - 2, bike.saddleRear.y + 6);
    c.closePath();
    c.fill();
  });
  // 链条：一排小点
  withPaint(g, {color: PIG.charcoal, alpha: 0.6, blend: 'multiply'}, (c) => {
    const pts = bike.chain.points;
    for (let i = 0; i < pts.length; i += 2) {
      c.beginPath();
      c.arc(pts[i].x, pts[i].y, 1.4, 0, TAU);
      c.fill();
    }
  });
  // 链盘
  withPaint(g, {color: PIG.umber, alpha: 0.72, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(bike.chainring.x, bike.chainring.y, bike.chainring.r, 0, TAU);
    c.lineWidth = 3.2;
    c.stroke();
  });
  for (let i = 0; i < 8; i++) {
    const a = bike.chainring.angle + (i / 8) * TAU;
    dot(g, bike.chainring.x + Math.cos(a) * (bike.chainring.r + 1.8), bike.chainring.y + Math.sin(a) * (bike.chainring.r + 1.8),
      1.5, PIG.charcoal, 0.6, 'multiply');
  }
  brushStroke(g, [bike.crankArmFar.a, bike.crankArmFar.b], {
    w0: 4.8, w1: 3.6, color: PIG.umber, alpha: 0.44, seed: 'crankFar', bow: 0.02,
  });
  brushStroke(g, [bike.crankArmNear.a, bike.crankArmNear.b], {
    w0: 5.8, w1: 4.0, color: INK_DEEP, alpha: 0.86, seed: 'crankNear', bow: 0.02,
  });
  for (const [platform, seed, alpha] of [
    [bike.pedalPlatformFar, 'pedalFar', 0.55],
    [bike.pedalPlatformNear, 'pedalNear', 0.88],
  ]) {
    brushLine(g, platform.topA, platform.topB, {
      w0: 4.6, w1: 3.4, color: PIG.charcoal, alpha, blend: 'multiply', seed: seed + '/top',
    });
    brushLine(g, {x: platform.x, y: platform.y - 2}, {x: platform.x, y: platform.y + 3}, {
      w0: 2.6, w1: 2.2, color: PIG.umber, alpha, seed: seed + '/axle',
    });
  }
}

// ---------------------------------------------------------------------------
// Pelican
// ---------------------------------------------------------------------------
function drawFarSide(g, pel) {
  fillPts(g, pel.wingFar.outline, PIG.white, 0.5);
  brokenEdge(g, pel.wingFar.outline, {color: INK_DEEP, alpha: 0.36, width: 2.6, seed: 'wingFar/edge', runs: 7});
  for (let i = 0; i < pel.wingFar.primaries.length; i++) {
    const f = pel.wingFar.primaries[i];
    brushStroke(g, [f.base, f.ctrl, f.tip], {
      w0: f.width, w1: f.width * 0.4, color: INK_DEEP, alpha: 0.32, seed: 'wingFar/pri' + i, jitter: 0.3,
    });
  }
  const leg = pel.legFar;
  brushStroke(g, [leg.hip, leg.knee, leg.ankle], {
    w0: 12, w1: 7.4, color: PIG.umber, alpha: 0.5, blend: 'multiply', seed: 'farLeg', jitter: 0.18,
  });
  if (leg.foot) fillPts(g, leg.foot.outline, PIG.ochreBrown, 0.5, 'multiply');
}

function drawBody(g, pel) {
  const body = pel.body;
  const pts = body.smooth && body.smooth.length ? body.smooth : body.outline;

  // 颜料渗开的底晕
  withPaint(g, {color: PIG.yellow, alpha: 0.07, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(pel.hip.x + 5, pel.hip.y - 12, 94, 68, -0.12, 0, TAU);
    c.fill();
  });

  // 厚涂白身 + 红边
  brushStroke(g, pts, {w0: 9.5, w1: 9.5, color: PIG.redDeep, alpha: 0.3, blend: 'multiply', seed: 'body/halo', jitter: 0.1});
  fillPts(g, pts, WHITE, 0.9);
  wearInside(g, pts, 'body/wear', 5, 16);
  brokenEdge(g, pts, {color: INK, alpha: 0.88, width: 5.2, seed: 'body/edge', runs: 12});

  // 背线：岩画最讲究的一条轮廓
  brushStroke(g, body.backLine, {
    w0: 5.6, w1: 3.0, color: INK_DEEP, alpha: 0.8, seed: 'body/back', jitter: 0.18, bow: 0.03,
  });
  // 背脊点饰
  const back = body.backLine;
  for (let i = 1; i < back.length - 1; i += 2) {
    dot(g, back[i].x, back[i].y - 5.2, 1.9, PIG.redDeep, 0.5, 'multiply');
  }
  // 覆羽
  for (let r = 0; r < body.featherRows.length; r++) {
    const row = body.featherRows[r];
    for (let i = 0; i < row.items.length; i++) {
      const f = row.items[i];
      brushStroke(g, [f.base, f.ctrl, f.tip], {
        w0: f.width, w1: f.width * 0.5, color: INK, alpha: 0.2 - r * 0.04,
        seed: 'feather/' + r + '/' + i, jitter: 0.25,
      });
    }
  }
  for (let i = 0; i < body.scapulars.length; i++) {
    const s = body.scapulars[i];
    brushStroke(g, [s.base, s.ctrl, s.tip], {
      w0: s.width, w1: s.width * 0.4, color: INK_DEEP, alpha: 0.26, seed: 'scap/' + i, jitter: 0.25,
    });
  }
  // 侧腹点饰
  const n = pts.length;
  withPaint(g, {color: PIG.redDeep, alpha: 0.6, blend: 'multiply'}, (c) => {
    for (let i = 0; i < 9; i++) {
      const t = 0.2 + (i / 8) * 0.46;
      const p = pts[Math.floor(t * n) % n];
      c.beginPath();
      c.arc(p.x * 0.84 + pel.hip.x * 0.16, p.y * 0.84 + pel.hip.y * 0.16, 2.2, 0, TAU);
      c.fill();
    }
  });
  // 腹部一笔暗赭
  brushStroke(g, [
    {x: pel.hip.x - 36, y: pel.hip.y + 14},
    {x: pel.hip.x - 6, y: pel.hip.y + 24},
    {x: pel.shoulder.x + 10, y: pel.shoulder.y + 18},
  ], {w0: 10, w1: 4.5, color: PIG.ochreBrown, alpha: 0.2, seed: 'belly', jitter: 0.3});
  // 湿颜料高光：只点在背脊与胸前
  withPaint(g, {color: PIG.wet, alpha: 0.16, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(pel.shoulder.x - 10, pel.shoulder.y + 6, 28, 9, -0.35, 0, TAU);
    c.fill();
  });
}

function drawNeckHead(g, pel) {
  const nd = pel.neckDetail;
  withPaint(g, {color: WHITE, alpha: 0.96, blend: 'source-over'}, (c) => {
    bandPath(c, nd.path, nd.widths, 'neck/fill', 0.05);
    c.fill();
  });
  withPaint(g, {color: INK, alpha: 0.64, blend: 'multiply'}, (c) => {
    bandPath(c, nd.path, nd.widths.map((w) => w + 4.0), 'neck/edge', 0.12);
    c.lineWidth = 2.6;
    c.stroke();
  });
  withPaint(g, {color: WHITE, alpha: 0.92, blend: 'source-over'}, (c) => {
    bandPath(c, nd.path, nd.widths.map((w) => Math.max(1, w - 1.8)), 'neck/in', 0.04);
    c.fill();
  });
  for (let i = 0; i < nd.coverts.length; i++) {
    const cv = nd.coverts[i];
    brushStroke(g, [cv.base, cv.ctrl, cv.tip], {
      w0: cv.width, w1: cv.width * 0.4, color: INK, alpha: 0.32, seed: 'neckcov/' + i, jitter: 0.3,
    });
  }
  // 颈根红点圈
  const base = nd.path[2];
  for (let i = 0; i < 5; i++) {
    dot(g, base.x - 10 + i * 5, base.y + 3 + (i % 2) * 2, 1.5, PIG.redDeep, 0.4, 'multiply');
  }

  const hd = pel.headDetail;
  const headPts = hd.smooth && hd.smooth.length ? hd.smooth : hd.outline;
  fillPts(g, headPts, WHITE, 0.97);
  brokenEdge(g, headPts, {color: INK, alpha: 0.72, width: 3.0, seed: 'head/edge', runs: 7});
  const eye = hd.eye;
  dot(g, eye.x, eye.y, eye.r * 1.55, PIG.kaolin, 0.94, 'source-over');
  dot(g, eye.x + 0.9, eye.y, eye.r * 0.86, PIG.charcoal, 0.96, 'source-over');
  dot(g, eye.x + 0.2, eye.y - 1.2, eye.r * 0.32, '#FFFFFF', 0.55, 'source-over');
  dot(g, eye.x - 1.8, eye.y + eye.r * 1.8, 2.3, PIG.red, 0.55, 'multiply');
  // 头顶一点湿光
  dot(g, hd.eye.x - 8, hd.eye.y - 10, 2.0, PIG.wet, 0.2, 'source-over');
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  // 喉囊
  withPaint(g, {color: PIG.red, alpha: 0.74, blend: 'source-over'}, (c) => {
    polyPath(c, bd.pouch.outline, true);
    c.fill();
  });
  withPaint(g, {color: PIG.redDeep, alpha: 0.55, blend: 'multiply'}, (c) => {
    polyPath(c, bd.pouch.outline, true);
    c.lineWidth = 2.8;
    c.stroke();
  });
  g.save();
  polyPath(g, bd.pouch.outline, true);
  g.clip();
  withPaint(g, {color: PIG.charcoalSoft, alpha: 0.3, blend: 'multiply'}, (c) => {
    for (let i = 0; i < 30; i++) {
      const p = bd.pouch.outline[Math.floor((i / 30) * bd.pouch.outline.length)];
      c.beginPath();
      c.arc(p.x + hashSigned('pouchdot', i, 1) * 13, p.y + hashSigned('pouchdot', i, 2) * 10,
        0.9 + ((i * 7) % 5) * 0.24, 0, TAU);
      c.fill();
    }
  });
  g.restore();
  // 上喙
  withPaint(g, {color: PIG.yellow, alpha: 0.9, blend: 'source-over'}, (c) => {
    polyPath(c, bd.topOutline, true);
    c.fill();
  });
  withPaint(g, {color: PIG.ochreBrown, alpha: 0.55, blend: 'multiply'}, (c) => {
    polyPath(c, bd.topOutline, true);
    c.lineWidth = 2.6;
    c.stroke();
  });
  brushStroke(g, bd.ridge, {
    w0: 3.4, w1: 1.8, color: PIG.charcoal, alpha: 0.7, seed: 'beak/ridge', jitter: 0.14,
  });
  brushStroke(g, bd.gape, {
    w0: 1.6, w1: 1.0, color: PIG.umber, alpha: 0.5, seed: 'beak/gape', jitter: 0.2,
  });
  dot(g, bd.hookTip.x, bd.hookTip.y, 2.8, PIG.charcoal, 0.85, 'source-over');
  dot(g, bd.tip.x, bd.tip.y, 1.8, PIG.yellowLight, 0.6, 'multiply');
  // 喙脊湿光
  brushStroke(g, bd.ridge.slice(2, 9), {
    w0: 1.0, w1: 0.6, color: PIG.wet, alpha: 0.4, blend: 'source-over', seed: 'beak/wet',
  });
}

function drawCrestTail(g, pel) {
  for (let i = 0; i < pel.crest.plumes.length; i++) {
    const p = pel.crest.plumes[i];
    brushStroke(g, [p.base, p.ctrl, p.tip], {
      w0: p.width, w1: 0.8, color: INK, alpha: 0.66, seed: 'crest/' + i, jitter: 0.35,
    });
  }
  for (let i = 0; i < pel.tail.feathers.length; i++) {
    const f = pel.tail.feathers[i];
    brushStroke(g, [f.base, f.ctrl, f.tip], {
      w0: f.width, w1: 1.2, color: PIG.ochreBrown, alpha: 0.62, seed: 'tail/' + i, jitter: 0.28,
    });
    dot(g, f.tip.x, f.tip.y, 1.6, PIG.charcoal, 0.4, 'multiply');
  }
}

function drawWing(g, wing, opts) {
  const {seed, dark} = opts;
  const ink = dark ? INK_DEEP : INK;
  if (!dark) {
    withPaint(g, {color: PIG.umber, alpha: 0.16, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(wing.wrist.x - 28, wing.wrist.y + 9, 60, 35, -0.34, 0, TAU);
      c.fill();
    });
  }
  fillPts(g, wing.outline, dark ? WHITE : '#DFB985', dark ? 0.5 : 0.9);
  if (!dark) {
    g.save();
    polyPath(g, wing.outline, true);
    g.clip();
    withPaint(g, {color: PIG.ochreBrown, alpha: 0.13, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(wing.wrist.x - 34, wing.wrist.y + 24, 80, 30, -0.3, 0, TAU);
      c.fill();
    });
    withPaint(g, {color: WHITE, alpha: 0.34, blend: 'source-over'}, (c) => {
      c.beginPath();
      c.ellipse(wing.wrist.x - 40, wing.wrist.y - 4, 62, 20, -0.32, 0, TAU);
      c.fill();
    });
    g.restore();
  }
  brokenEdge(g, wing.outline, {color: ink, alpha: 0.86, width: 4.2, seed: seed + '/edge', runs: 10});
  brushStroke(g, wing.leading, {
    w0: 3.6, w1: 2.2, color: ink, alpha: 0.68, seed: seed + '/lead', jitter: 0.18,
  });
  withPaint(g, {color: '#EAD2A8', alpha: dark ? 0.2 : 0.5, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.moveTo(wing.leading[0].x, wing.leading[0].y - 1.6);
    for (let i = 1; i < wing.leading.length; i++) c.lineTo(wing.leading[i].x, wing.leading[i].y - 1.6);
    c.lineWidth = 1.3;
    c.lineCap = 'round';
    c.stroke();
  });
  brushStroke(g, wing.trailing, {
    w0: 2.6, w1: 1.4, color: PIG.umber, alpha: 0.42, seed: seed + '/trail', jitter: 0.3,
  });
  for (let i = 0; i < wing.coverts.length; i++) {
    const cv = wing.coverts[i];
    const bx = cv.base.x + (cv.tip.x - cv.base.x) * 0.18;
    const by = cv.base.y + (cv.tip.y - cv.base.y) * 0.18;
    brushStroke(g, [{x: bx, y: by}, cv.ctrl, cv.tip], {
      w0: cv.width * 0.86, w1: 1.2, color: ink, alpha: 0.3, seed: seed + '/cov' + i, jitter: 0.28,
    });
  }
  for (let i = 0; i < wing.primaries.length; i++) {
    const f = wing.primaries[i];
    const tip = {x: f.base.x + (f.tip.x - f.base.x) * 1.45, y: f.base.y + (f.tip.y - f.base.y) * 1.45};
    brushStroke(g, [f.base, f.ctrl, tip], {
      w0: f.width * 1.1, w1: f.width * 0.32, color: INK_DEEP, alpha: dark ? 0.32 : 0.62,
      seed: seed + '/pri' + i, jitter: 0.26,
    });
  }
  for (let i = 0; i < wing.gripFeathers.length; i++) {
    const f = wing.gripFeathers[i];
    brushStroke(g, [f.base, f.ctrl, f.tip], {
      w0: f.width * 1.5, w1: 1.0, color: PIG.umber, alpha: 0.72, seed: seed + '/grip' + i, jitter: 0.22,
    });
  }
  dot(g, wing.wrist.x, wing.wrist.y, dark ? 2.2 : 3.6, INK_DEEP, dark ? 0.3 : 0.5, 'multiply');
}

function drawNearLeg(g, leg) {
  brushStroke(g, [leg.hip, leg.knee, leg.ankle], {
    w0: 15, w1: 9, color: '#7A4A2C', alpha: 0.55, blend: 'multiply', seed: 'nearLeg/edge', jitter: 0.14,
  });
  brushStroke(g, [leg.hip, leg.knee, leg.ankle], {
    w0: 12.5, w1: 7.4, color: PIG.yellow, alpha: 0.96, blend: 'source-over', seed: 'nearLeg', jitter: 0.12,
  });
  brushStroke(g, [leg.hip, leg.knee, leg.ankle], {
    w0: 7.5, w1: 4.4, color: PIG.yellowLight, alpha: 0.68, blend: 'source-over', seed: 'nearLegIn', jitter: 0.08,
  });
  dot(g, leg.knee.x, leg.knee.y, 4.4, PIG.redDeep, 0.66, 'multiply');
  dot(g, leg.ankle.x, leg.ankle.y, 3.6, PIG.redDeep, 0.62, 'multiply');
  const foot = leg.foot;
  fillPts(g, foot.outline, PIG.yellow, 0.92);
  brokenEdge(g, foot.outline, {color: PIG.redDeep, alpha: 0.6, width: 2.2, seed: 'foot/edge', runs: 6});
  brushLine(g, foot.toeA, foot.clawA, {w0: 2.4, w1: 1.4, color: PIG.charcoal, alpha: 0.75, seed: 'clawA'});
  brushLine(g, foot.toeB, foot.clawB, {w0: 2.2, w1: 1.2, color: PIG.charcoal, alpha: 0.65, seed: 'clawB'});
  brushLine(g, foot.toeC, foot.clawC, {w0: 2.0, w1: 1.2, color: PIG.charcoal, alpha: 0.6, seed: 'clawC'});
}

/** 画活的鹈鹕骑手（pose 已在版块坐标）。 */
export function drawPaintedRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const pel = pose.pelican;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 3;

  drawDust(g, pose, localT);
  drawFarSide(g, pel);
  drawWheel(g, pose.bike.rearWheel, 'rear');
  drawWheel(g, pose.bike.frontWheel, 'front');
  drawFrame(g, pose.bike);
  drawCrestTail(g, pel);
  drawBody(g, pel);
  drawNeckHead(g, pel);
  drawBeak(g, pel);
  drawWing(g, pel.wingNear, {seed: 'wingNear', dark: false});
  drawNearLeg(g, pel.legNear);
}

export default drawPaintedRider;
