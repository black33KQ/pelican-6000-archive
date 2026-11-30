// S01 · 岩石上的旧岩画：太阳螺旋、手印、长颈鹿、鸵鸟、舞者、旧神像、
// 点饰与褪色残影。全部静态，烘焙进岩壁缓存。
//
// 图式取自塔西里／撒哈拉牧牛期的公共视觉母题：白身红描的琴角牛、圆头人物、
// 长颈鹿、鸵鸟、正面手印、同心太阳螺旋。具体造型、构图与笔触均为本工程原创。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {PIG, ROCK, LAYOUT, SEED} from './palette.js';
import {
  TAU, arcPoints, brushLine, brushStroke, chips, clamp01, daub, dot, freeBlob, handprint,
  smoothClosed, smoothOpen, withPaint, wobbleRing,
} from './brushes.js';
import {groundYAt} from './terrain.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

/** 同心太阳螺旋 + 放射短线。 */
export function drawSun(g, cx, cy, r, seed, opts = {}) {
  const {alpha = 0.62, rings = 3, rays = 14, color = PIG.redDeep, old = false} = opts;
  for (let k = 0; k < rings; k++) {
    const rr = r * (1 - k * 0.29);
    wobbleRing(g, cx, cy, rr, (old ? 2.0 : 3.2) - k * 0.55, color,
      alpha * (0.92 - k * 0.14), 'multiply', seed + '/ring' + k, 0.028, 44);
  }
  dot(g, cx, cy, r * (old ? 0.09 : 0.12), color, alpha * 0.9, 'multiply');
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU + 0.11;
    const r0 = r * (1.07 + hashUnit(seed + '/r0', i, 1) * 0.03);
    const r1 = r * (1.22 + hashUnit(seed + '/r1', i, 2) * 0.14);
    brushLine(g, {x: cx + Math.cos(a) * r0, y: cy + Math.sin(a) * r0},
      {x: cx + Math.cos(a) * r1, y: cy + Math.sin(a) * r1}, {
        w0: old ? 1.6 : 2.6, w1: 0.7, color, alpha: alpha * (0.52 + hashUnit(seed + '/ra', i, 3) * 0.3),
        seed: seed + '/ray' + i, jitter: 0.2, bow: 0.04,
      });
    if (i % 2 === 0) {
      dot(g, cx + Math.cos(a + 0.12) * r * 1.4, cy + Math.sin(a + 0.12) * r * 1.4,
        1.4, color, alpha * 0.4, 'multiply');
    }
  }
  // 风化：环内吃掉的浅色斑点。
  const box = {x0: cx - r * 1.2, y0: cy - r * 1.2, x1: cx + r * 1.2, y1: cy + r * 1.2};
  chips(g, seed + '/wear', 26, box, ROCK.calcite, 0.16, 0.6, 1.8);
}

function paintWash(g, cx, cy, rx, ry, rot, seed, color, alpha) {
  withPaint(g, {color, alpha, blend: 'multiply'}, (c) => {
    freeBlob(c, cx, cy, rx, ry, rot, seed, 0.2, 22);
    c.fill();
  });
}

/** 长颈鹿：高挑、长颈、小头、双角，白身红点。 */
function drawGiraffe(g) {
  const {x, h, len} = LAYOUT.giraffe;
  const b = groundYAt(x);
  const bodyY = b - h * 0.48;
  const bx = x + len * 0.15;

  // 腿（四条细长腿，前腿略直，后腿有膝）
  for (let i = 0; i < 4; i++) {
    const fx = x - len * 0.3 + (i % 2) * len * 0.56 + (i > 1 ? 10 : 0);
    const top = {x: fx, y: bodyY + 16};
    const knee = {x: fx + (i > 1 ? 10 : -5), y: b - h * 0.2};
    const hoof = {x: fx + (i > 1 ? 15 : -9), y: b - 2};
    brushStroke(g, [top, knee, hoof], {
      w0: i < 2 ? 8.2 : 10.0, w1: 4.2, color: i < 2 ? PIG.umber : PIG.redDeep,
      alpha: i < 2 ? 0.42 : 0.66, seed: 'giraffe/leg' + i, jitter: 0.18,
      blend: 'multiply',
    });
    dot(g, hoof.x, hoof.y - 1, 2.4, PIG.charcoal, 0.45, 'multiply');
  }

  // 躯干（长椭圆，前高后低）
  withPaint(g, {color: PIG.white, alpha: 0.66, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(bx, bodyY, len * 0.38, h * 0.095, -0.07, 0, TAU);
    c.fill();
  });
  wobbleRing(g, bx, bodyY, len * 0.37, 3.6, PIG.red, 0.56, 'multiply', 'giraffe/bodyEdge', 0.055, 44);
  // 尾巴
  brushStroke(g, [
    {x: bx - len * 0.36, y: bodyY - 8},
    {x: bx - len * 0.46, y: bodyY + h * 0.18},
    {x: bx - len * 0.4, y: b - h * 0.18},
  ], {w0: 3.6, w1: 1.2, color: PIG.redDeep, alpha: 0.5, seed: 'giraffe/tail', jitter: 0.3});

  // 颈：从肩到头的长 S 曲线
  const neck = [
    {x: bx + len * 0.3, y: bodyY - 18},
    {x: bx + len * 0.38, y: bodyY - h * 0.2},
    {x: bx + len * 0.46, y: bodyY - h * 0.37},
    {x: bx + len * 0.52, y: bodyY - h * 0.44},
  ];
  const widths = [34, 26, 18, 12];
  withPaint(g, {color: PIG.white, alpha: 0.68, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.moveTo(neck[0].x - widths[0] / 2, neck[0].y);
    for (let i = 1; i < neck.length; i++) c.lineTo(neck[i].x - widths[i] / 2, neck[i].y);
    for (let i = neck.length - 1; i >= 0; i--) c.lineTo(neck[i].x + widths[i] / 2, neck[i].y);
    c.closePath();
    c.fill();
  });
  for (const side of [-1, 1]) {
    withPaint(g, {color: PIG.red, alpha: 0.5, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.moveTo(neck[0].x + side * widths[0] / 2, neck[0].y);
      for (let i = 1; i < neck.length; i++) c.lineTo(neck[i].x + side * widths[i] / 2, neck[i].y);
      c.lineWidth = 2.4;
      c.stroke();
    });
  }

  // 头：小、长口鼻、双角、耳
  const hx = neck[3].x + 10;
  const hy = neck[3].y - 6;
  withPaint(g, {color: PIG.white, alpha: 0.74, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(hx, hy, 18, 9, 0.18, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.red, alpha: 0.62, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(hx, hy, 18, 9, 0.18, 0, TAU);
    c.lineWidth = 2.2;
    c.stroke();
  });
  for (let i = 0; i < 2; i++) {
    brushLine(g, {x: hx - 3 + i * 8, y: hy - 8}, {x: hx - 2 + i * 8, y: hy - 22}, {
      w0: 3.8, w1: 1.4, color: PIG.umber, alpha: 0.66, seed: 'giraffe/horn' + i, jitter: 0.2,
    });
    dot(g, hx - 2 + i * 8, hy - 22, 2.6, PIG.redDeep, 0.66, 'multiply');
  }
  brushLine(g, {x: hx - 13, y: hy - 4}, {x: hx - 25, y: hy - 11}, {
    w0: 5.2, w1: 1.4, color: PIG.red, alpha: 0.5, seed: 'giraffe/ear', jitter: 0.2,
  });
  dot(g, hx + 9, hy - 2, 2.0, PIG.charcoal, 0.66, 'multiply');
  // 口鼻
  withPaint(g, {color: PIG.red, alpha: 0.34, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(hx + 13, hy + 2, 7, 4, 0.18, 0, TAU);
    c.fill();
  });

  // 斑纹：身体 + 颈部红点
  for (let i = 0; i < 22; i++) {
    if (i < 14) {
      const u = hashUnit('giraffe/spotU', i, 1);
      const v = hashUnit('giraffe/spotV', i, 2);
      dot(g, bx - len * 0.28 + u * len * 0.6, bodyY - h * 0.06 + v * h * 0.11,
        2.2 + (i % 4) * 0.8, PIG.red, 0.44, 'multiply');
    } else {
      const nu = hashUnit('giraffe/neckU', i, 3);
      dot(g, neck[0].x + nu * (neck[3].x - neck[0].x) + 6,
        neck[0].y + nu * (neck[3].y - neck[0].y) + 4,
        2.0 + (i % 3) * 0.6, PIG.redDeep, 0.36, 'multiply');
    }
  }
}

/** 鸵鸟：长颈、长腿、白身红颈、炭色翼羽。 */
function drawOstrich(g) {
  const {x, h} = LAYOUT.ostrich;
  const b = groundYAt(x);
  const bodyY = b - h * 0.44;

  // 腿：长、粗、两段
  for (let i = 0; i < 2; i++) {
    const fx = x + (i === 0 ? -11 : 13);
    brushStroke(g, [
      {x: fx, y: bodyY + 14},
      {x: fx + (i ? 12 : -8), y: b - h * 0.22},
      {x: fx + (i ? 18 : -14), y: b - 2},
    ], {w0: 8.4, w1: 4.0, color: PIG.redDeep, alpha: i ? 0.6 : 0.44, seed: 'ostrich/leg' + i, jitter: 0.22});
    dot(g, fx + (i ? 18 : -14), b - 3, 3.0, PIG.charcoal, 0.55, 'multiply');
  }

  // 尾羽：五束，白/炭相间
  for (let i = 0; i < 6; i++) {
    brushStroke(g, [
      {x: x - 22, y: bodyY - 10 + i * 2.5},
      {x: x - 48 - i * 3, y: bodyY - 30 - i * 4},
      {x: x - 62 - i * 2, y: bodyY - 16 - i * 7},
    ], {
      w0: 5.4, w1: 1.2, color: i % 2 ? PIG.white : PIG.charcoalSoft,
      alpha: i % 2 ? 0.55 : 0.3, blend: i % 2 ? 'source-over' : 'multiply',
      seed: 'ostrich/tail' + i, jitter: 0.3,
    });
  }

  // 躯干：白 + 炭色翼 + 红边
  withPaint(g, {color: PIG.white, alpha: 0.7, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(x, bodyY, 38, 25, -0.12, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.charcoal, alpha: 0.24, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(x - 6, bodyY - 3, 24, 14, -0.3, 0, TAU);
    c.fill();
  });
  wobbleRing(g, x, bodyY, 37, 3.2, PIG.red, 0.52, 'multiply', 'ostrich/bodyEdge', 0.045, 38);

  // 颈：长 S 形，红赭，末端有头
  const neck = [
    {x: x + 15, y: bodyY - 15},
    {x: x + 34, y: bodyY - 56},
    {x: x + 24, y: bodyY - 100},
    {x: x + 32, y: bodyY - 126},
  ];
  brushStroke(g, neck, {w0: 11, w1: 4.6, color: PIG.red, alpha: 0.7, seed: 'ostrich/neck', jitter: 0.16});
  brushStroke(g, neck, {w0: 4.8, w1: 2.2, color: PIG.yellowLight, alpha: 0.32, blend: 'source-over', seed: 'ostrich/neckHi', jitter: 0.2});
  // 头 + 喙
  withPaint(g, {color: PIG.red, alpha: 0.78, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(x + 33, bodyY - 130, 8.4, 6.2, 0.1, 0, TAU);
    c.fill();
  });
  dot(g, x + 36, bodyY - 132, 2.2, PIG.charcoal, 0.7, 'multiply');
  brushLine(g, {x: x + 40, y: bodyY - 129}, {x: x + 53, y: bodyY - 124}, {
    w0: 4.6, w1: 1.4, color: PIG.yellow, alpha: 0.75, seed: 'ostrich/beak', jitter: 0.15,
  });
  // 颈根点饰
  for (let i = 0; i < 5; i++) {
    dot(g, x + 6 + i * 6, bodyY - 26 - i * 9, 1.6, PIG.redDeep, 0.4, 'multiply');
  }
}

/** 一只旧岩画羚羊：白身红描、长角后掠，飘在岩壁上部。 */
function drawAntelope(g) {
  const cx = 524;
  const cy = 446;
  const bodyPts = [
    {x: cx - 46, y: cy - 10},
    {x: cx - 32, y: cy - 26},
    {x: cx - 8, y: cy - 31},
    {x: cx + 18, y: cy - 27},
    {x: cx + 34, y: cy - 15},
    {x: cx + 30, y: cy + 4},
    {x: cx + 8, y: cy + 13},
    {x: cx - 20, y: cy + 12},
    {x: cx - 40, y: cy + 4},
  ];
  // 腿（四条细线）
  for (let i = 0; i < 4; i++) {
    const lx = cx - 30 + i * 20;
    brushStroke(g, [
      {x: lx, y: cy + 8},
      {x: lx + (i % 2 ? 6 : -4), y: cy + 28},
      {x: lx + (i % 2 ? 10 : -8), y: cy + 48},
    ], {w0: 4.2, w1: 1.8, color: PIG.redDeep, alpha: 0.34, seed: 'antelope/leg' + i, jitter: 0.25});
  }
  withPaint(g, {color: PIG.white, alpha: 0.44, blend: 'source-over'}, (c) => {
    smoothClosed(c, bodyPts);
    c.fill();
  });
  withPaint(g, {color: PIG.red, alpha: 0.4, blend: 'multiply'}, (c) => {
    smoothClosed(c, bodyPts);
    c.lineWidth = 2.2;
    c.stroke();
  });
  // 颈与头
  const neck = [{x: cx + 24, y: cy - 18}, {x: cx + 48, y: cy - 44}, {x: cx + 64, y: cy - 56}];
  brushStroke(g, neck, {w0: 13, w1: 7, color: PIG.white, alpha: 0.48, blend: 'source-over', seed: 'antelope/neck', jitter: 0.1});
  brushStroke(g, neck, {w0: 15, w1: 8, color: PIG.red, alpha: 0.34, blend: 'multiply', seed: 'antelope/neckEdge', jitter: 0.2});
  withPaint(g, {color: PIG.white, alpha: 0.5, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(cx + 68, cy - 60, 11, 6.5, 0.18, 0, TAU);
    c.fill();
  });
  withPaint(g, {color: PIG.red, alpha: 0.42, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(cx + 68, cy - 60, 11, 6.5, 0.18, 0, TAU);
    c.lineWidth = 1.8;
    c.stroke();
  });
  dot(g, cx + 72, cy - 62, 1.6, PIG.charcoal, 0.55, 'multiply');
  // 长角：向后上方掠，末端微微内卷（Tassili 羚羊）
  for (const side of [0, 1]) {
    const off = side * 4;
    brushStroke(g, [
      {x: cx + 64 + off, y: cy - 66},
      {x: cx + 46 + off, y: cy - 92},
      {x: cx + 22 + off, y: cy - 104},
      {x: cx + 12 + off, y: cy - 96},
    ], {w0: 3.2, w1: 0.8, color: side ? PIG.umber : PIG.redDeep, alpha: side ? 0.3 : 0.55,
      blend: side ? 'multiply' : 'source-over', seed: 'antelope/horn' + side, jitter: 0.16});
  }
  // 尾
  brushLine(g, {x: cx - 44, y: cy - 6}, {x: cx - 56, y: cy + 4}, {
    w0: 3.0, w1: 1.0, color: PIG.red, alpha: 0.34, seed: 'antelope/tail', jitter: 0.3,
  });
}

/** 舞者：一排手拉手的圆头小人。 */
function drawDancers(g) {
  const {x, y, n, gap, h} = LAYOUT.dancers;
  for (let i = 0; i < n; i++) {
    const cx = x + i * gap;
    const cy = y - Math.sin((i / (n - 1)) * Math.PI) * 6;
    const tone = i % 2 === 0 ? PIG.white : PIG.red;
    const ink = i % 2 === 0 ? PIG.redDeep : PIG.umber;
    const a = i % 2 === 0 ? 0.62 : 0.5;
    // 身体
    withPaint(g, {color: tone, alpha: a, blend: 'source-over'}, (c) => {
      c.beginPath();
      c.moveTo(cx - h * 0.09, cy + h * 0.12);
      c.lineTo(cx + h * 0.09, cy + h * 0.12);
      c.lineTo(cx + h * 0.15, cy + h * 0.62);
      c.lineTo(cx, cy + h * 0.7);
      c.lineTo(cx - h * 0.15, cy + h * 0.62);
      c.closePath();
      c.fill();
    });
    withPaint(g, {color: ink, alpha: 0.5, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.moveTo(cx - h * 0.09, cy + h * 0.12);
      c.lineTo(cx + h * 0.09, cy + h * 0.12);
      c.lineTo(cx + h * 0.15, cy + h * 0.62);
      c.lineTo(cx, cy + h * 0.7);
      c.lineTo(cx - h * 0.15, cy + h * 0.62);
      c.closePath();
      c.lineWidth = 2;
      c.stroke();
    });
    // 头
    dot(g, cx, cy, h * 0.115, tone, a, 'source-over');
    dot(g, cx, cy, h * 0.115, ink, 0.55, 'multiply');
    dot(g, cx, cy, h * 0.082, tone, a, 'source-over');
    // 腿
    for (const side of [-1, 1]) {
      brushLine(g, {x: cx + side * h * 0.05, y: cy + h * 0.68}, {x: cx + side * h * 0.13, y: cy + h * 0.96}, {
        w0: 2.6, w1: 1.2, color: ink, alpha: 0.55, seed: 'dancer' + i + '/' + side, jitter: 0.2,
      });
    }
    // 手拉手
    if (i < n - 1) {
      brushLine(g, {x: cx + h * 0.14, y: cy + h * 0.3}, {x: cx + gap - h * 0.14, y: cy + h * 0.3}, {
        w0: 2.0, w1: 2.0, color: ink, alpha: 0.4, seed: 'dancerLink' + i, jitter: 0.3,
      });
    }
  }
}

/** 右缘旧神像残影：大圆头、举手、细长袍，只是很淡的一层旧颜料。 */
function drawGhost(g) {
  const {x, y, h} = LAYOUT.ghost;
  const ink = PIG.charcoal;
  // 细长袍：很淡的赭色 + 断续轮廓
  withPaint(g, {color: PIG.red, alpha: 0.055, blend: 'multiply'}, (c) => {
    smoothClosed(c, [
      {x: x - 18, y: y + 50},
      {x: x + 18, y: y + 50},
      {x: x + 30, y: y + h * 0.52},
      {x: x + 14, y: y + h * 0.72},
      {x: x - 16, y: y + h * 0.72},
      {x: x - 28, y: y + h * 0.5},
    ]);
    c.fill();
  });
  brushStroke(g, [
    {x: x - 18, y: y + 50},
    {x: x - 28, y: y + h * 0.5},
    {x: x - 16, y: y + h * 0.72},
  ], {w0: 2.4, w1: 1.4, color: ink, alpha: 0.12, blend: 'multiply', seed: 'ghost/left', jitter: 0.3});
  brushStroke(g, [
    {x: x + 18, y: y + 50},
    {x: x + 30, y: y + h * 0.52},
    {x: x + 14, y: y + h * 0.72},
  ], {w0: 2.4, w1: 1.4, color: ink, alpha: 0.12, blend: 'multiply', seed: 'ghost/right', jitter: 0.3});
  // 大圆头：只有一圈点凿和一道淡红弧
  withPaint(g, {color: PIG.red, alpha: 0.06, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(x, y + 16, 44, 0, TAU);
    c.fill();
  });
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * TAU;
    const rr = 44 + hashSigned('ghost/r', i, 1) * 2.8;
    dot(g, x + Math.cos(a) * rr, y + 16 + Math.sin(a) * rr, 1.2 + (i % 3) * 0.35, ink, 0.2, 'multiply');
  }
  withPaint(g, {color: ink, alpha: 0.1, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.arc(x, y + 16, 44, Math.PI * 1.05, Math.PI * 1.95);
    c.lineWidth = 2.2;
    c.stroke();
  });
  // 细长手臂上举
  for (const side of [-1, 1]) {
    brushStroke(g, [
      {x: x + side * 18, y: y + 58},
      {x: x + side * 40, y: y + 10},
      {x: x + side * 46, y: y - 26},
    ], {w0: 4.8, w1: 1.8, color: ink, alpha: 0.12, blend: 'multiply', seed: 'ghost/arm' + side, jitter: 0.3});
  }
  // 细腿
  for (const side of [-1, 1]) {
    brushLine(g, {x: x + side * 10, y: y + h * 0.7}, {x: x + side * 18, y: y + h * 0.98}, {
      w0: 3.6, w1: 1.6, color: ink, alpha: 0.1, seed: 'ghost/leg' + side, jitter: 0.3,
    });
  }
}

/** 远处的一群旧岩画飞鸟（V 形），和活的小鸟区分开。 */
function drawFlock(g) {
  const specs = [
    {x: 806, y: 292, s: 7}, {x: 836, y: 270, s: 5.5}, {x: 862, y: 306, s: 6.5},
    {x: 894, y: 278, s: 5}, {x: 918, y: 316, s: 4.5}, {x: 938, y: 288, s: 4},
  ];
  for (let i = 0; i < specs.length; i++) {
    const b = specs[i];
    brushLine(g, {x: b.x - b.s, y: b.y + b.s * 0.35}, {x: b.x, y: b.y - b.s * 0.2}, {
      w0: 1.8, w1: 0.8, color: i % 2 ? PIG.redDeep : PIG.charcoal, alpha: 0.28,
      seed: 'flock/a' + i, jitter: 0.3,
    });
    brushLine(g, {x: b.x, y: b.y - b.s * 0.2}, {x: b.x + b.s, y: b.y + b.s * 0.35}, {
      w0: 1.8, w1: 0.8, color: i % 2 ? PIG.redDeep : PIG.charcoal, alpha: 0.28,
      seed: 'flock/b' + i, jitter: 0.3,
    });
  }
}

/** 旧岩画残影：右缘一头残牛、一道旧太阳。 */
function drawFaintRemnants(g) {
  // 残牛（只有后半身和一只角）
  withPaint(g, {color: PIG.red, alpha: 0.12, blend: 'multiply'}, (c) => {
    smoothClosed(c, [
      {x: 1410, y: 640},
      {x: 1460, y: 630},
      {x: 1480, y: 660},
      {x: 1470, y: 720},
      {x: 1420, y: 735},
      {x: 1400, y: 700},
    ]);
    c.fill();
  });
  for (let i = 0; i < 3; i++) {
    brushLine(g, {x: 1412 + i * 22, y: 730}, {x: 1408 + i * 22, y: 806}, {
      w0: 5.4, w1: 2.2, color: PIG.redDeep, alpha: 0.15, seed: 'faint/leg' + i, jitter: 0.3,
    });
  }
  drawSun(g, 1452, 500, 30, 'faint/sun', {alpha: 0.12, rings: 2, rays: 8, old: true});
}

/** 点饰、刻线、小十字——塔西里常见的边角记号（不是文字）。 */
function drawMarks(g) {
  // 红点带
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 7; i++) {
      dot(g, 412 + i * 17, 300 + r * 9, 2.2 + (i % 3) * 0.5, PIG.redDeep, 0.34, 'multiply');
    }
  }
  for (let i = 0; i < 5; i++) {
    dot(g, 836 + i * 13, 372 - (i % 2) * 4, 2.0, PIG.red, 0.3, 'multiply');
  }
  // 小十字
  for (let i = 0; i < 4; i++) {
    const x = 566 + i * 19;
    const y = 344 + (i % 2) * 6;
    brushLine(g, {x: x - 3, y}, {x: x + 3, y}, {w0: 1.6, w1: 1.4, color: PIG.redDeep, alpha: 0.3, seed: 'cross' + i, jitter: 0.2});
    brushLine(g, {x, y: y - 3}, {x, y: y + 3}, {w0: 1.6, w1: 1.4, color: PIG.redDeep, alpha: 0.3, seed: 'crossv' + i, jitter: 0.2});
  }
  // 一道点凿的旧分界线（只在左段，低矮）
  for (let i = 0; i < 16; i++) {
    dot(g, 40 + i * 20, 760 + Math.sin(i / 3) * 3, 1.1, PIG.charcoal, 0.12, 'multiply');
  }
}

/** 静态层总入口。ctx 可能是 mock，不依赖 localT。 */
export function drawStaticArt(g, ctx) {
  // 大面积的旧颜料晕（先铺，像几千年里反复画过）；压得很淡，避免像水渍。
  paintWash(g, 620, 520, 250, 210, -0.12, SEED.staticArt + '/wash1', PIG.red, 0.026);
  paintWash(g, 360, 640, 210, 170, 0.2, SEED.staticArt + '/wash2', PIG.ochreBrown, 0.022);
  paintWash(g, 1060, 540, 190, 180, -0.05, SEED.staticArt + '/wash3', PIG.kaolin, 0.032);
  // 画家作画的那块"磨平"岩面：不规则、略浅，给新岩画一个视觉底。
  paintWash(g, 1038, 548, 142, 118, -0.03, SEED.staticArt + '/glyphPatch', ROCK.calcite, 0.075);
  // 题记区的浅色平滑岩面（不规则的方解石磨面，不是字框）。
  paintWash(g, 210, 208, 190, 84, -0.04, SEED.staticArt + '/titleWash', ROCK.calcite, 0.085);

  // 旧岩画残影（最后景）
  drawGhost(g);
  drawFaintRemnants(g);
  drawFlock(g);

  // 中景旧岩画
  drawSun(g, LAYOUT.sun.x, LAYOUT.sun.y, LAYOUT.sun.r, SEED.staticArt + '/sun', {alpha: 0.66, rings: 3, rays: 16});
  drawSun(g, LAYOUT.glyph.front.x, LAYOUT.glyph.front.y, LAYOUT.glyph.front.r, SEED.staticArt + '/glyphSun', {alpha: 0.54, rings: 3, rays: 10, old: true});
  drawSun(g, 438, 322, 30, SEED.staticArt + '/smallSun', {alpha: 0.3, rings: 2, rays: 8, old: true});
  drawGiraffe(g);
  drawOstrich(g);
  drawAntelope(g);
  drawDancers(g);

  for (const hp of LAYOUT.handprints) {
    handprint(g, hp.x, hp.y, hp.s, hp.rot, PIG.redDeep, hp.alpha, hp.seed);
  }
  drawMarks(g);

  // 轻微的点凿颗粒，把旧岩画和岩面咬合。
  chips(g, SEED.staticArt + '/wearAll', 70, {x0: 0, y0: 0, x1: PANEL_WIDTH, y1: GROUND_Y}, ROCK.calcite, 0.12, 0.5, 2.2);
}

export default drawStaticArt;