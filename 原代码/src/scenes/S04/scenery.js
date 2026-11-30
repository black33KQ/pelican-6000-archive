// S04 · 唐代白描 —— 景物层：生宣、地线、河堤、水波、汀草、太湖石、兰草、卷云、仙鹤。
//
// 全部按"背景（在骑手后面）"画。唯一进 `drawForeground` 的是最前排的几丛汀草与苔点，
// 因为接缝区只允许低矮地面纹理，而这两样正好是最低的。
//
// 笔法分工（白描"十八描"里挑三种）：
//   铁线描（等宽、不颤）  石缝、石骨
//   兰叶描（提按、出锋）  兰叶、云头、水波、仙鹤
//   游丝描（极细、匀）    花蕊、土坡细线、鹤腿
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';
import {drawPaper as paintPaper, paperSpec} from '../../kit/ink/index.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {INK, PAPER, SEED} from './palette.js';
import {ROCK, STONE, CLOUDS, CRANES, WATER_ROWS, TUFTS, MOSS, PETALS} from './composition.js';
import {
  TAU, clamp01, lerp, line, outline, ring, arc, dab, gust01, groundSamples,
  PRESS_LANCE, PRESS_IRON, PRESS_BAR,
} from './geo.js';

// ---------------------------------------------------------------------------
// 纸
// ---------------------------------------------------------------------------

const PAPER_SPEC = paperSpec(PAPER.kind, {
  width: PANEL_WIDTH,
  height: PANEL_HEIGHT,
  seed: PAPER.seed,
  density: 1,
  stain: 0.55,
  vignette: 0.72,
  fiber: 1.15,
  grain: 1,
});

/** 生宣：一张纸铺满整幅（Chromium 里是缓存好的位图，回放与位图逐像素一致）。 */
export function drawPaper(g) {
  paintPaper(g, PAPER_SPEC);
  g.save();
  g.globalAlpha = 0.55;
  const edge = g.createLinearGradient(0, PANEL_HEIGHT - 170, 0, PANEL_HEIGHT);
  edge.addColorStop(0, 'rgba(227,216,196,0)');
  edge.addColorStop(1, 'rgba(227,216,196,0.5)');
  g.fillStyle = edge;
  g.fillRect(0, PANEL_HEIGHT - 170, PANEL_WIDTH, 170);
  g.restore();
}

// ---------------------------------------------------------------------------
// 地线 / 河堤 / 水波 / 草
// ---------------------------------------------------------------------------

/**
 * 标准地线。**这是本幅的"路"**：舞台用同一条 groundYAt 让双轮接地，所以这里
 * 不能在 y 上加任何抖动（只能在笔宽上抖），否则轮胎就会离地或埋进土里。
 */
export function drawGround(g, groundYAt) {
  const pts = groundSamples(groundYAt, {from: -40, to: PANEL_WIDTH + 40, step: 8});
  line(g, pts, {w: 2.5, tone: INK.nong, a: 0.94, seed: SEED.ground + ':main', press: PRESS_BAR, taperIn: 0.01, taperOut: 0.01, jitter: 0.05});
  line(g, groundSamples(groundYAt, {from: -20, to: PANEL_WIDTH + 20, step: 8}).map((p) => ({x: p.x, y: p.y + 2.6})), {
    w: 0.9, tone: INK.dan, a: 0.26, seed: SEED.ground + ':echo', taperIn: 0.06, taperOut: 0.1, jitter: 0.3,
  });
  for (let i = 0; i < 6; i++) {
    const x = 210 + i * 216;
    const y = groundYAt(x);
    line(g, [{x: x - 8, y: y + 1.2}, {x, y: y - 1.6}, {x: x + 10, y: y + 1.8}], {
      w: 3.2, tone: INK.jiao, a: 0.4, seed: SEED.ground + ':knot' + i, taperIn: 0.32, taperOut: 0.55, jitter: 0.12,
    });
  }
  return pts;
}

/** 河堤：地线下 7–25 单位是一层薄土，再下才是水（岸线一道断续长笔）。 */
export function drawSoil(g, groundYAt) {
  for (let i = 0; i < 40; i++) {
    const x = -20 + i * 40 + hashUnit(SEED.soil, i, 1) * 24;
    const y = groundYAt(x) + 7 + hashUnit(SEED.soil, i, 2) * 18;
    const len = 10 + hashUnit(SEED.soil, i, 3) * 18;
    line(g, [{x, y}, {x: x + len * 0.8, y: y + len * 0.5}], {
      w: 1.0 + hashUnit(SEED.soil, i, 4) * 0.8,
      tone: INK.dan,
      a: 0.12 + hashUnit(SEED.soil, i, 5) * 0.1,
      seed: SEED.soil + ':h' + i,
      taperIn: 0.3,
      taperOut: 0.65,
      jitter: 0.24,
    });
  }
  for (const [x0, x1] of [[-20, 604], [660, PANEL_WIDTH + 20]]) {
    line(g, groundSamples(groundYAt, {from: x0, to: x1, step: 12}).map((p) => ({x: p.x, y: p.y + 27})), {
      w: 1.5, tone: INK.zhong, a: 0.32, seed: SEED.soil + ':bank' + x0, press: PRESS_LANCE, taperIn: 0.03, taperOut: 0.06, jitter: 0.26,
    });
  }
}

/** 水波：五排长弧 + 鱼鳞短纹 + 远岸一条断续线（让下三分之一不是一片空白）。 */
export function drawWater(g, localT = 0) {
  // 远岸：一条断续的长线 + 十来笔芦苇，压在最后一排波纹之下。
  const shoreY = 986;
  for (const [x0, x1] of [[-20, 520], [590, 1080], [1150, PANEL_WIDTH + 20]]) {
    line(g, groundSamples(() => shoreY, {from: x0, to: x1, step: 14}), {
      w: 1.2, tone: INK.zhong, a: 0.26, seed: SEED.water + ':shore' + x0, press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.06, jitter: 0.3,
    });
  }
  for (let i = 0; i < 14; i++) {
    const x = 40 + i * 106 + hashUnit(SEED.water, i, 31) * 40;
    const h = 12 + hashUnit(SEED.water, i, 32) * 20;
    for (let k = 0; k < 3; k++) {
      line(g, [
        {x: x + k * 3, y: shoreY},
        {x: x + k * 3 + 2.5 + hashUnit(SEED.water, i, k) * 4, y: shoreY - h * (0.6 + k * 0.2)},
      ], {w: 1.1, tone: INK.dan, a: 0.34, seed: SEED.water + ':reed' + i + k, taperIn: 0.05, taperOut: 0.8, jitter: 0.2});
    }
  }
  for (let r = 0; r < WATER_ROWS.length; r++) {
    const row = WATER_ROWS[r];
    const pts = [];
    const n = 52;
    const drift = localT * 0.18 + row.phase;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const env = Math.sin(Math.PI * clamp01(t)) ** 0.5;
      pts.push({
        x: -30 + t * (PANEL_WIDTH + 60),
        y: row.y + Math.sin(t * TAU * row.waves + drift) * row.amp * env,
      });
    }
    line(g, pts, {
      w: row.w * 1.25, tone: r < 2 ? INK.zhong : INK.dan, a: row.a * 1.15, seed: SEED.water + ':r' + r,
      taperIn: 0.04, taperOut: 0.07, press: PRESS_LANCE, jitter: 0.14,
    });
    const scales = 6 + (r % 3);
    for (let k = 0; k < scales; k++) {
      const t = (k + 0.55 + hashUnit(SEED.water, r, k) * 0.3) / (scales + 0.4);
      arc(g, -30 + t * (PANEL_WIDTH + 60), row.y + 6 + hashUnit(SEED.water, r, k + 9) * 5,
        6 + hashUnit(SEED.water, r, k + 17) * 5, Math.PI * 1.04, Math.PI * 1.96, {
          w: 1.0, tone: INK.dan, a: row.a * 0.8, seed: SEED.water + ':s' + r + k, jitter: 0.2,
        });
    }
  }
}

/** 一丛汀草：三到五片叶，一律向右倒。 */
function tuft(g, x, baseY, h, wind, seed) {
  const blades = 3 + Math.round(hashUnit(seed, 0, 1) * 2);
  for (let i = 0; i < blades; i++) {
    const spread = (i - (blades - 1) / 2) * (3.4 + h * 0.22);
    const hh = h * (0.68 + hashUnit(seed, i, 2) * 0.5);
    line(g, [
      {x, y: baseY},
      {x: x + spread * 0.4 + wind * hh * 0.18, y: baseY - hh * 0.6},
      {x: x + spread + wind * hh * 0.5 + hashUnit(seed, i, 3) * 2, y: baseY - hh + Math.abs(spread) * 0.16},
    ], {
      w: 1.9 + hashUnit(seed, i, 4) * 1.0,
      tone: INK.zhong,
      a: 0.5 + hashUnit(seed, i, 5) * 0.22,
      seed: seed + ':b' + i,
      taperIn: 0.04,
      taperOut: 0.5,
      jitter: 0.16,
    });
  }
}

export function drawTufts(g, localT) {
  for (const t of TUFTS) tuft(g, t.x, GROUND_Y + 1, t.h, 0.25 + gust01(localT, t.x) * 0.75, t.seed);
}

export function drawMoss(g, localT) {
  for (const m of MOSS) {
    const wind = gust01(localT, m.x);
    dab(g, m.x + wind * 1.5, m.y, m.r, {tone: INK.zhong, a: 0.45, seed: m.seed, squash: 0.6, rot: wind * 0.4});
  }
}

// ---------------------------------------------------------------------------
// 太湖石
// ---------------------------------------------------------------------------

export function drawRock(g, localT) {
  const {x, y, w, h, holes, seed} = ROCK;
  const wind = gust01(localT, x);
  // 太湖石的要害是"瘦、皱、漏、透"：轮廓必须有深进去的窝（不是一圈起伏），
  // 身上要有几道短皴（不是一条到底的木纹），洞要有石眼（双圈）。
  const pts = [];
  const n = 22;
  // 三个"窝"的索引：右上、左中、右下一带，位置写死（不随机），保证外形稳定。
  const bays = [3, 10, 16, 19];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const bay = bays.includes(i) ? 1 - 0.3 - hashUnit(seed, i, 3) * 0.08 : 1;
    const spike = i === 6 || i === 13 ? 1.1 : 1;
    const rx = (w / 2) * (0.74 + hashUnit(seed, i, 1) * 0.36) * bay * spike;
    const ry = (h / 2) * (0.8 + hashUnit(seed, i, 2) * 0.3) * (i === 0 ? 1.06 : 1);
    const taper = 1 - Math.max(0, -Math.sin(a)) * 0.3;
    pts.push({
      x: x + Math.cos(a) * rx * taper + wind * 2 * (1 - Math.sin(a)),
      y: y - h * 0.56 + Math.sin(a) * ry,
    });
  }
  outline(g, pts, {w: 2.2, tone: INK.zhong, a: 0.9, seed: seed + ':out', jitter: 0.06});
  // 短皴：几段有起有收的折线，分上下两组，不贯穿全石。
  const folds = [
    {bx: -w * 0.2, y0: -0.14, y1: -0.42},
    {bx: w * 0.06, y0: -0.2, y1: -0.48},
    {bx: -w * 0.1, y0: -0.52, y1: -0.76},
    {bx: w * 0.12, y0: -0.58, y1: -0.84},
    {bx: -w * 0.24, y0: -0.62, y1: -0.88},
  ];
  for (let i = 0; i < folds.length; i++) {
    const fd = folds[i];
    const bx = x + fd.bx;
    const yA = y + h * fd.y0;
    const yB = y + h * fd.y1;
    line(g, [
      {x: bx, y: yA},
      {x: bx + 7, y: yA + (yB - yA) * 0.34},
      {x: bx - 5, y: yA + (yB - yA) * 0.68},
      {x: bx + 3, y: yB},
    ], {w: 1.2, tone: INK.dan, a: 0.46, seed: seed + ':fold' + i, taperIn: 0.24, taperOut: 0.46, jitter: 0.18, step: 2.6});
  }
  // 两条横向"台阶"：把长石分成三段，这是瘦石最省笔墨的分节法。
  for (let i = 0; i < 2; i++) {
    const yy = y - h * (0.36 + i * 0.3);
    line(g, [
      {x: x - w * 0.24, y: yy + 3},
      {x: x - w * 0.04, y: yy - 1.5},
      {x: x + w * 0.2, y: yy + 2},
    ], {w: 1.05, tone: INK.dan, a: 0.34, seed: seed + ':ledge' + i, taperIn: 0.3, taperOut: 0.5});
  }
  for (let i = 0; i < holes.length; i++) {
    const hole = holes[i];
    const ringPts = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      ringPts.push({
        x: hole.x + Math.cos(a) * hole.rx * (0.86 + hashUnit(seed + ':h' + i, k, 1) * 0.28),
        y: hole.y + Math.sin(a) * hole.ry * (0.86 + hashUnit(seed + ':h' + i, k, 2) * 0.28),
      });
    }
    outline(g, ringPts, {w: 1.4, tone: INK.zhong, a: 0.7, seed: seed + ':hole' + i});
    // 石眼：大洞再套一圈，显出"透"进去的深度。
    if (hole.rx >= 10) {
      const rim = ringPts.map((p) => ({x: hole.x + (p.x - hole.x) * 0.62, y: hole.y + (p.y - hole.y) * 0.62}));
      outline(g, rim, {w: 1.0, tone: INK.dan, a: 0.5, seed: seed + ':holein' + i});
    }
  }
  for (let i = 0; i < 4; i++) {
    dab(g, x - 18 + i * 13, y - h * 0.98 + (i % 2) * 5, 2.4, {tone: INK.jiao, a: 0.4, seed: seed + ':m' + i, squash: 0.55});
  }
}

export function drawStone(g, localT) {
  const {x0, x1, y: gy, h, legTop, legs, seed} = STONE;
  const slab = [
    {x: x0 - 4, y: gy - h},
    {x: x0 + 6, y: gy - h - 5},
    {x: x1 - 6, y: gy - h - 5},
    {x: x1 + 4, y: gy - h},
  ];
  line(g, slab, {w: 2.0, tone: INK.zhong, a: 0.8, seed: seed + ':top', press: PRESS_IRON, taperIn: 0.04, taperOut: 0.04, jitter: 0.05});
  line(g, [{x: x0 + 2, y: gy - h}, {x: x1 - 2, y: gy - h}], {w: 1.0, tone: INK.dan, a: 0.45, seed: seed + ':under', taperIn: 0.05, taperOut: 0.05});
  // 两条腿（上宽下窄，落在 840 上）。
  for (let i = 0; i < legs.length; i++) {
    const lx = legs[i];
    line(g, [{x: lx - 7, y: gy - h}, {x: lx - 5, y: gy}], {w: 1.7, tone: INK.zhong, a: 0.72, seed: seed + ':lL' + i, press: PRESS_IRON, taperIn: 0.03, taperOut: 0.05, jitter: 0.06});
    line(g, [{x: lx + 7, y: gy - h}, {x: lx + 5, y: gy}], {w: 1.2, tone: INK.zhong, a: 0.55, seed: seed + ':lR' + i, press: PRESS_IRON, taperIn: 0.03, taperOut: 0.05, jitter: 0.06});
  }
  // 台面上的一件小物：一只白描小盏（两条弧 + 一圈足）。
  const cx = (x0 + x1) / 2 + 14;
  arc(g, cx, gy - h - 5, 9, Math.PI * 0.98, Math.PI * 2.02, {w: 1.3, tone: INK.zhong, a: 0.7, seed: seed + ':cup', jitter: 0.1});
  line(g, [{x: cx - 9, y: gy - h - 5}, {x: cx - 6, y: gy - h - 1}, {x: cx + 6, y: gy - h - 1}, {x: cx + 9, y: gy - h - 5}], {
    w: 1.1, tone: INK.zhong, a: 0.62, seed: seed + ':foot', taperIn: 0.08, taperOut: 0.08, jitter: 0.1,
  });
}

// ---------------------------------------------------------------------------
// 落花（随风飘过户的几片花瓣，从画面外吹来）
// ---------------------------------------------------------------------------

/**
 * 六片花瓣：位置只在"风强"这一个量上漂移（风大向左上翻，风小垂落），
 * 旋转与上下浮动各带一条固定相位的行波——不积分、不记忆，因此可乱序渲染。
 */
export function drawPetals(g, localT) {
  for (let i = 0; i < PETALS.length; i++) {
    const p = PETALS[i];
    const w = gust01(localT, p.x);
    const drift = Math.sin(localT * 0.7 + p.phase) * 9;
    const x = p.x - w * p.travel + drift;
    const y = p.y + Math.sin(localT * 1.15 + p.phase * 1.7) * (4 + w * 7) - w * 16;
    const ang = p.a + Math.sin(localT * 0.9 + p.phase) * 0.5 + w * 1.1;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const rot2 = (dx, dy) => ({x: x + dx * c - dy * s, y: y + dx * s + dy * c});
    const shape = [rot2(0, 0), rot2(-p.w * 0.7, -p.len * 0.34), rot2(-p.w * 0.3, -p.len * 0.92), rot2(0, -p.len),
      rot2(p.w * 0.3, -p.len * 0.92), rot2(p.w * 0.7, -p.len * 0.34)];
    outline(g, shape, {w: 1.15, tone: INK.zhong, a: 0.5 + w * 0.16, seed: p.seed, jitter: 0.05, minScale: 0.5});
  }
}

// ---------------------------------------------------------------------------
// 卷云
// ---------------------------------------------------------------------------

/**
 * 一团唐式卷云：云头是一个收进去的螺旋，云尾向右铺开。
 * 白描画云不渲染，只用一条线告诉观众"这里卷起来了"。
 */
function cloudHead(g, x, y, r, o) {
  const pts = [];
  const turns = 1.7;
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const a = -t * TAU * turns + (o.phase ?? 0);
    const rr = r * (1 - 0.58 * t);
    pts.push({x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.84});
  }
  line(g, pts, {w: o.w, tone: INK.dan, a: o.a, seed: o.seed, taperIn: 0.02, taperOut: 0.42, press: PRESS_LANCE, jitter: 0.12, step: 3.4});
  arc(g, x - r * 0.1, y + r * 0.62, r * 1.12, Math.PI * 1.02, Math.PI * 1.96, {
    w: o.w * 0.7, tone: INK.dan, a: o.a * 0.7, seed: o.seed + ':low', jitter: 0.2, steps: 14,
  });
}

export function drawClouds(g, localT) {
  for (const c of CLOUDS) {
    const wind = gust01(localT, c.x);
    const dx = Math.sin(localT * 0.3 + c.phase) * 5 + wind * 9;
    const dy = Math.cos(localT * 0.22 + c.phase) * 3;
    cloudHead(g, c.x + dx, c.y + dy, c.r, {w: 1.7, a: c.alpha, phase: c.phase, seed: c.seed + ':h'});
    for (let k = 1; k < c.curls; k++) {
      cloudHead(g, c.x + dx + c.r * (1.5 * k), c.y + dy + (k % 2 ? c.r * 0.3 : -c.r * 0.12), c.r * (0.66 - k * 0.12), {
        w: 1.25, a: c.alpha * 0.8, phase: c.phase + k * 0.9, seed: c.seed + ':h' + k,
      });
    }
    for (let t2 = 0; t2 < 2; t2++) {
      line(g, [
        {x: c.x + c.r * (2.2 + t2 * 0.4), y: c.y + c.r * (0.1 + t2 * 0.28) + dy},
        {x: c.x + c.r * (3.6 + t2 * 0.5) + dx * 0.5, y: c.y - c.r * (0.22 - t2 * 0.3) + dy},
        {x: c.x + c.r * (5.0 + t2 * 0.6) + dx * 0.8, y: c.y + c.r * (0.02 + t2 * 0.3) + dy},
        {x: c.x + c.r * (6.2 + t2 * 0.7) + dx, y: c.y - c.r * (0.1 - t2 * 0.24) + dy},
      ], {
        w: 1.0 - t2 * 0.2, tone: INK.dan, a: c.alpha * (0.6 - t2 * 0.16), seed: c.seed + ':tail' + t2,
        taperIn: 0.08, taperOut: 0.9, jitter: 0.24, step: 3.4,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 仙鹤
// ---------------------------------------------------------------------------

/**
 * 一只仙鹤（侧面飞行）。全程由 flap（−1..1）与 prox（被超车的接近度）驱动。
 * 白描画鹤：身一长圆、颈一长 S、翅一大折、腿两细线；初级飞羽的"墨尖"是鹤最
 * 认得出来的地方，所以只用这五小片做焦墨实心。
 */
function crane(g, spec, localT, riderLocalX) {
  const {x, y, s, phase, seed, veer} = spec;
  const prox = clamp01(1 - Math.abs(riderLocalX - x) / 430) ** 1.4;
  const cx = x + prox * veer * 22;
  const cy = y - prox * veer * 54;
  const bank = prox * veer * 0.3;
  const flap = Math.sin((localT * (1.4 + prox * 2.1) + phase) * TAU) * (0.5 + 0.5 * prox);
  const head = prox * veer;

  g.save();
  g.translate(cx, cy);
  g.rotate(bank * 0.3);
  g.scale(s, s);

  const body = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rx = 25 * (1 + Math.cos(a) * 0.12);
    const ry = 8.1 * (1 + Math.sin(a) * 0.16);
    body.push({x: Math.cos(a) * rx - 2, y: Math.sin(a) * ry - Math.cos(a) * 1.2});
  }
  outline(g, body, {w: 1.45, tone: INK.zhong, a: 0.85, seed: seed + ':body'});
  for (let i = 0; i < 3; i++) {
    line(g, [{x: -22, y: -1 + i * 2.2}, {x: -38 - i * 3, y: 1.5 + i * 4.5}], {
      w: 0.95, tone: INK.dan, a: 0.5, seed: seed + ':tail' + i, taperIn: 0.1, taperOut: 0.85,
    });
  }
  const up = flap * 15;
  line(g, [{x: 7, y: -4}, {x: -1, y: -13 - up * 0.5}, {x: -14, y: -22 - up}, {x: -28, y: -27 - up * 1.2}], {
    w: 1.7, tone: INK.zhong, a: 0.86, seed: seed + ':lead', taperIn: 0.06, taperOut: 0.22, press: PRESS_LANCE,
  });
  line(g, [{x: -28, y: -27 - up * 1.2}, {x: -20, y: -14 - up * 0.5}, {x: -7, y: -7}], {
    w: 1.15, tone: INK.zhong, a: 0.55, seed: seed + ':trail', taperIn: 0.1, taperOut: 0.3,
  });
  // 三根初级飞羽就够认：五根黑尖在这个尺寸（≈80 单位）会糊成一把梳子。
  for (let i = 0; i < 3; i++) {
    const k = i / 2;
    const bx = -27 + k * 11;
    const by = -27 - up * 1.1 + k * 5.5;
    const tx2 = bx - 20 - k * 6;
    const ty2 = by + 8 + k * 8;
    line(g, [{x: bx, y: by}, {x: (bx + tx2) / 2 - 1, y: (by + ty2) / 2 - 3}, {x: tx2, y: ty2}], {
      w: 1.6, tone: INK.dan, a: 0.6, seed: seed + ':pf' + i, taperIn: 0.04, taperOut: 0.45, press: PRESS_LANCE,
    });
    g.save();
    g.globalAlpha *= 0.85;
    g.fillStyle = INK.jiao;
    g.beginPath();
    g.ellipse(tx2 + 1.8, ty2 - 0.8, 2.5, 1.15, Math.atan2(ty2 - by, tx2 - bx), 0, TAU);
    g.fill();
    g.restore();
  }
  const neck = [
    {x: 17, y: -4},
    {x: 27, y: -15 - head * 3},
    {x: 28, y: -30 - head * 6},
    {x: 36, y: -38 - head * 5},
  ];
  line(g, neck, {w: 1.55, tone: INK.zhong, a: 0.9, seed: seed + ':neck', taperIn: 0.05, taperOut: 0.12, press: PRESS_LANCE});
  line(g, neck.map((p) => ({x: p.x + 2.1, y: p.y + 1.1})), {w: 0.85, tone: INK.zhong, a: 0.45, seed: seed + ':neck2', taperIn: 0.1, taperOut: 0.22});
  const hx = 40;
  const hy = -40 - head * 5;
  ring(g, hx, hy, 3.2, {w: 1.1, tone: INK.zhong, a: 0.9, seed: seed + ':head'});
  line(g, [{x: hx + 2.6, y: hy - 0.4}, {x: hx + 18, y: hy + 1.8}], {w: 1.05, tone: INK.zhong, a: 0.85, seed: seed + ':beak', taperIn: 0.05, taperOut: 0.7});
  dab(g, hx - 1, hy - 4.4, 1.6, {tone: INK.jiao, a: 0.5, seed: seed + ':crown', squash: 0.55});
  for (let i = 0; i < 2; i++) {
    line(g, [{x: -2, y: 4 + i * 2}, {x: -20 + i * 3, y: 7 + i * 3.5}, {x: -34 + i * 4, y: 8 + i * 5}], {
      w: 0.85, tone: INK.zhong, a: 0.55, seed: seed + ':leg' + i, taperIn: 0.05, taperOut: 0.5,
    });
  }
  g.restore();
}

export function drawCranes(g, localT, riderLocalX) {
  for (const c of CRANES) crane(g, c, localT, riderLocalX);
}

export default {
  drawPaper, drawGround, drawSoil, drawWater, drawTufts, drawMoss,
  drawRock, drawStone, drawPetals, drawClouds, drawCranes,
};