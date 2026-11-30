// S01 · 塔西里牧牛期的牛：一体剪影 + 琴形角 + 正面大眼。
//
// 造型原则（沿用本主题已验收的旧版牛群骨架，按 3:2 版块重排）：
//   * 身体 + 颈 + 头是一条连续轮廓，不是"身体上插一根脖子"；
//   * 肩高 H、体长 1.35H、腿 ≈0.5H、头长 0.27H、琴形角 0.4–0.6H；
//   * 一整块矿物色，内部只有背脊、肩胛、腹线几笔，靠点饰/露底/颗粒统一质感；
//   * 头随警觉度抬起；脚底与 groundYAt 同源。
import {PIG, ROCK} from './palette.js';
import {
  TAU, brushLine, brushStroke, chips, clamp01, daub, dot, lerp, smoothClosed,
  smoothstep01, withPaint,
} from './brushes.js';
import {groundYAt} from './terrain.js';
import {hashUnit} from '../../kit/prng.js';

const LEG_X = [-0.36, -0.24, 0.22, 0.34];

function toneOf(spec) {
  if (spec.tone === 'red') {
    return {
      fill: '#A64A28', fillA: 0.78, ink: '#6E2C18', inkA: 0.48,
      detail: '#F0E0C4', detailA: 0.34, limb: '#7A3420', horn: '#6E2C18',
      blend: 'source-over', silhouette: true, backLight: '#E0B07E',
    };
  }
  if (spec.tone === 'ochre') {
    return {
      fill: '#C98D3E', fillA: 0.78, ink: '#7A3A22', inkA: 0.5,
      detail: '#F0E2C6', detailA: 0.36, limb: '#7A3A22', horn: '#5B3A28',
      blend: 'source-over', silhouette: true, backLight: '#F0D09A',
    };
  }
  return {
    fill: '#F3E7CF', fillA: 0.76, ink: '#A5442A', inkA: 0.56,
    detail: '#A5442A', detailA: 0.42, limb: '#8A4526', horn: '#7A3A22',
    blend: 'source-over', silhouette: false, backLight: '#FFF8E8',
  };
}

/** 单头牛的警觉度 0..1：骑手接近 + 本牛的反应节拍；离场时缓缓低头。 */
export function alertFor(spec, localX, localT) {
  const headX = spec.x + spec.len * 0.5;
  const lead = spec.bull ? 260 : 300;
  const width = spec.bull ? 240 : 220;
  const approach = smoothstep01((localX - (headX - lead)) / width);
  const wakeAt = spec.bull ? 1.9 : spec.id === 'calf' ? 2.25 : 0.85 + spec.rank * 0.1;
  const wake = smoothstep01((localT - wakeAt) / 0.62);
  const settle = 1 - smoothstep01((localT - (6.65 + spec.rank * 0.04)) / 0.75);
  return clamp01(approach * (0.32 + 0.68 * wake) * settle);
}

const LEG_X_REF = LEG_X;

function legPath(spec, lx, front, b) {
  const {x, len: L, h: H} = spec;
  const top = {x: x + lx * L, y: b - 0.50 * H};
  const knee = {x: top.x + (front ? 0.022 : -0.018) * L, y: b - 0.24 * H};
  const hoof = {x: top.x + (front ? 0.04 : -0.034) * L, y: b - 0.006 * H};
  return {top, knee, hoof};
}

/** 静态部分：影 + 四条腿 + 尾巴。 */
function drawBovineBase(g, spec) {
  const {id} = spec;
  const H = spec.h;
  const t = toneOf(spec);
  const b = groundYAt(spec.x);

  daub(g, spec.x, b + 3, 0.42 * spec.len, 5.5, 0, id + '/shadow', {
    color: PIG.umber, alpha: 0.18, blend: 'multiply', wobble: 0.3,
  });

  for (let i = 0; i < LEG_X_REF.length; i++) {
    const p = legPath(spec, LEG_X_REF[i], LEG_X_REF[i] > 0, b);
    const far = i < 2;
    const w = (far ? 0.08 : 0.1) * H;
    brushStroke(g, [p.top, p.knee, p.hoof], {
      w0: w, w1: w * 0.52, color: far ? PIG.umber : t.limb, alpha: far ? 0.4 : 0.9,
      blend: 'source-over', seed: id + '/leg' + i, jitter: 0.14,
    });
    dot(g, p.knee.x, p.knee.y, w * 0.46, t.limb, far ? 0.24 : 0.45, 'multiply');
    daub(g, p.hoof.x, p.hoof.y - 1.4, w * 0.86, w * 0.5, 0, id + '/hoof' + i, {
      color: '#3A2A1E', alpha: far ? 0.45 : 0.8, blend: 'multiply', wobble: 0.25,
    });
  }

  const tailTop = {x: spec.x - 0.48 * spec.len, y: b - 0.80 * H};
  const tailEnd = {x: spec.x - 0.56 * spec.len, y: b - 0.32 * H};
  brushStroke(g, [tailTop, {x: tailTop.x - 0.03 * spec.len, y: b - 0.55 * H}, tailEnd], {
    w0: 0.03 * H, w1: 0.012 * H, color: t.limb, alpha: 0.85, blend: 'source-over', seed: id + '/tail', jitter: 0.3,
  });
  daub(g, tailEnd.x, tailEnd.y, 0.03 * H, 0.05 * H, 0.4, id + '/tuft', {
    color: '#3A2A1E', alpha: 0.62, blend: 'multiply', wobble: 0.35,
  });
}

/** 身体 + 颈 + 头的一体轮廓。 */
function bovineSilhouette(spec, alert) {
  const {x, len: L, h: H} = spec;
  const b = groundYAt(spec.x);
  const a = lerp(1.16, -0.62, alert);
  const d = lerp(0.30, 0.17, alert) * H;
  const nb = {x: x + 0.06 * L, y: b - 0.92 * H};
  const u = {x: Math.cos(a), y: Math.sin(a)};
  const n = {x: -Math.sin(a), y: Math.cos(a)};
  const hc = {x: nb.x + u.x * d, y: nb.y + u.y * d};
  const w0 = 0.155 * H;
  const w1 = 0.1 * H;
  const at = (base, dir, w) => ({x: base.x + dir.x * w, y: base.y + dir.y * w});
  const mid = {x: (nb.x + hc.x) / 2, y: (nb.y + hc.y) / 2};
  const headLen = 0.27 * H;

  const pts = [
    {x: x - 0.5 * L, y: b - 0.745 * H},
    {x: x - 0.43 * L, y: b - 0.88 * H},
    {x: x - 0.25 * L, y: b - 0.9 * H},
    {x: x - 0.08 * L, y: b - 0.93 * H},
    {x: x + 0.04 * L, y: b - (0.94 + (spec.bull ? 0.035 : 0.008)) * H},
    at(nb, n, -w0 * 1.02),
    at(mid, n, -w0 * 0.86),
    at(at(hc, u, -0.045 * H), n, -w1),
    at(at(hc, u, 0.06 * H), n, -w1 * 1.06),
    at(at(hc, u, headLen * 0.66), n, -w1 * 0.6),
    at(hc, u, headLen),
    at(at(hc, u, headLen * 0.64), n, w1 * 0.64),
    at(at(hc, u, 0.09 * H), n, w1 * 0.92),
    at(at(hc, u, -0.02 * H), n, w1 * 1.04),
    at(mid, n, w0 * 0.78),
    {x: x + 0.315 * L, y: b - 0.735 * H},
    {x: x + 0.4 * L, y: b - 0.55 * H},
    {x: x + 0.29 * L, y: b - 0.445 * H},
    {x: x + 0.02 * L, y: b - 0.415 * H},
    {x: x - 0.22 * L, y: b - 0.445 * H},
    {x: x - 0.395 * L, y: b - 0.545 * H},
    {x: x - 0.47 * L, y: b - 0.64 * H},
  ];
  return {pts, hc, u, n, a, headLen, w1, nb, b};
}

function bboxOf(pts) {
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
  return {x0, y0, x1, y1};
}

/** 动态主体：整只牛的剪影 + 细节 + 头 + 角。 */
function drawBovineFigure(g, spec, alert, follow = 0) {
  const {id} = spec;
  const H = spec.h;
  const t = toneOf(spec);
  const b = groundYAt(spec.x);
  const geo = bovineSilhouette(spec, alert);
  const pts = geo.pts;
  const box = bboxOf(pts);

  // 渗色底
  withPaint(g, {color: t.fill, alpha: t.fillA * 0.22, blend: 'multiply'}, (c) => {
    smoothClosed(c, pts.map((p) => ({x: p.x + 1.8, y: p.y + 1.2})));
    c.fill();
  });
  // 主色块
  withPaint(g, {color: t.fill, alpha: t.fillA, blend: t.blend}, (c) => {
    smoothClosed(c, pts);
    c.fill();
  });
  // 内部不匀 + 露底
  g.save();
  smoothClosed(g, pts);
  g.clip();
  withPaint(g, {color: t.silhouette ? '#6E2C18' : PIG.ochreBrown, alpha: 0.075, blend: 'multiply'}, (c) => {
    for (let i = 0; i < 4; i++) {
      const px = box.x0 + (box.x1 - box.x0) * (0.12 + 0.25 * i + hashUnit(id + '/wash', i, 1) * 0.08);
      const ph = (box.y1 - box.y0) * (0.2 + hashUnit(id + '/wash', i, 2) * 0.12);
      c.beginPath();
      c.ellipse(px, box.y1 - ph * 0.72, (box.x1 - box.x0) * 0.24, ph, 0, 0, TAU);
      c.fill();
    }
  });
  chips(g, id + '/wear', 22, box, t.silhouette ? '#B0764F' : '#DCC4A2', t.silhouette ? 0.2 : 0.34, 0.9, 3.1);
  chips(g, id + '/wear2', 5, box, '#C79A6E', 0.24, 2.8, 4.8);
  g.restore();

  // 断续粗轮廓
  const edge = pts;
  for (let r = 0; r < 9; r++) {
    if (hashUnit(id + '/edge', r, 1) < 0.12) continue;
    const per = Math.ceil(edge.length / 9);
    const seg = edge.slice(r * per, Math.min(edge.length, r * per + per + 1));
    if (seg.length < 2) continue;
    withPaint(g, {color: t.ink, alpha: t.inkA * (0.7 + 0.4 * hashUnit(id + '/edge', r, 2)), blend: 'multiply'}, (c) => {
      c.beginPath();
      c.moveTo(seg[0].x, seg[0].y);
      for (let i = 1; i < seg.length; i++) c.lineTo(seg[i].x, seg[i].y);
      c.lineWidth = Math.max(2.0, 0.016 * H) * (0.7 + 0.6 * hashUnit(id + '/edge', r, 3));
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.stroke();
    });
  }

  // 背脊高光
  const back = [];
  for (let i = 0; i < 8; i++) {
    const k = i / 7;
    const idx = 4 - Math.round(k * 4);
    const p = pts[Math.max(0, idx)];
    back.push({x: p.x, y: p.y + 3.6});
  }
  brushStroke(g, back, {
    w0: 0.018 * H, w1: 0.014 * H, color: t.backLight, alpha: 0.32, blend: 'source-over',
    seed: id + '/backHi', jitter: 0.3,
  });
  // 肩胛线
  brushStroke(g, [
    {x: spec.x + 0.22 * spec.len, y: b - 0.80 * H},
    {x: spec.x + 0.28 * spec.len, y: b - 0.64 * H},
    {x: spec.x + 0.29 * spec.len, y: b - 0.50 * H},
  ], {w0: 0.014 * H, w1: 0.008 * H, color: t.silhouette ? '#E7D3AE' : t.detail, alpha: 0.24, blend: 'source-over', seed: id + '/shoulder'});
  // 腹线
  brushStroke(g, [
    {x: spec.x - 0.02 * spec.len, y: b - 0.45 * H},
    {x: spec.x + 0.22 * spec.len, y: b - 0.47 * H},
  ], {w0: 0.014 * H, w1: 0.008 * H, color: '#3A2A1E', alpha: 0.15, blend: 'multiply', seed: id + '/belly'});

  if (spec.bull) {
    brushStroke(g, [
      {x: geo.nb.x + 0.10 * spec.len, y: b - 0.74 * H},
      {x: geo.nb.x + 0.16 * spec.len, y: b - 0.62 * H},
      {x: spec.x + 0.34 * spec.len, y: b - 0.50 * H},
    ], {w0: 0.05 * H, w1: 0.02 * H, color: '#6E2C18', alpha: 0.44, blend: 'multiply', seed: id + '/dewlap', jitter: 0.25});
  }

  // 侧腹点饰
  if (spec.dots > 0) {
    withPaint(g, {color: t.detail, alpha: t.detailA, blend: 'multiply'}, (c) => {
      for (let i = 0; i < spec.dots; i++) {
        const tx = lerp(-0.3, 0.2, (i + 0.6) / (spec.dots + 0.2));
        const ty = -0.58 - 0.06 * Math.sin(i * 1.9);
        c.beginPath();
        c.arc(spec.x + tx * spec.len, b + ty * H, Math.max(1.5, 0.016 * H), 0, TAU);
        c.fill();
      }
    });
  }

  // ---- 头 ----
  const skull = {x: geo.hc.x, y: geo.hc.y};
  brushLine(g, {
    x: skull.x + geo.u.x * 0.02 * H + geo.n.x * 0.06 * H,
    y: skull.y + geo.u.y * 0.02 * H + geo.n.y * 0.06 * H,
  }, {
    x: skull.x + geo.u.x * 0.19 * H + geo.n.x * 0.02 * H,
    y: skull.y + geo.u.y * 0.19 * H + geo.n.y * 0.02 * H,
  }, {w0: 0.014 * H, w1: 0.008 * H, color: t.ink, alpha: t.inkA * 0.7, blend: 'multiply', seed: id + '/jaw'});
  // 耳
  brushLine(g, {
    x: skull.x - geo.u.x * 0.06 * H - geo.n.x * 0.02 * H,
    y: skull.y - geo.u.y * 0.06 * H - geo.n.y * 0.02 * H,
  }, {
    x: skull.x - geo.u.x * 0.12 * H - geo.n.x * 0.11 * H,
    y: skull.y - geo.u.y * 0.12 * H - geo.n.y * 0.11 * H,
  }, {w0: 0.036 * H, w1: 0.012 * H, color: t.limb, alpha: 0.86, blend: 'source-over', seed: id + '/ear', jitter: 0.25});

  // 琴形角：从头顶后缘起，先向外上扬，尖端再向前内卷
  const Lh = spec.horn * H;
  const hornBase = {
    x: skull.x - geo.u.x * 0.02 * H - geo.n.x * 0.075 * H,
    y: skull.y - geo.u.y * 0.02 * H - geo.n.y * 0.075 * H,
  };
  const tilt = (geo.a - 0.12) * 0.16;
  const upx = Math.sin(tilt);
  const upy = -Math.cos(tilt);
  for (let k = 0; k < 2; k++) {
    const off = k === 0 ? 0 : -0.05 * H;
    const sc = k === 0 ? 1 : 0.9;
    const bx = hornBase.x + off;
    const by = hornBase.y - 0.01 * H;
    const p1 = {x: bx + upx * Lh * 0.34 - 0.22 * Lh * sc, y: by + upy * Lh * 0.34};
    const p2 = {x: bx + upx * Lh * 0.70 - 0.18 * Lh * sc, y: by + upy * Lh * 0.70};
    const p3 = {x: bx + upx * Lh * 0.94 + 0.04 * Lh * sc, y: by + upy * Lh * 0.94 + 0.14 * Lh};
    brushStroke(g, [{x: bx, y: by}, p1, p2, p3], {
      w0: 0.115 * H, w1: 0.013 * H, color: k === 0 ? t.horn : PIG.umber,
      alpha: k === 0 ? 0.96 : 0.36, blend: k === 0 ? 'source-over' : 'multiply',
      seed: id + '/horn' + k, jitter: 0.14,
    });
  }

  // 正面大眼
  const eye = {
    x: skull.x + geo.u.x * 0.06 * H + geo.n.x * 0.02 * H,
    y: skull.y + geo.u.y * 0.06 * H + geo.n.y * 0.02 * H,
  };
  dot(g, eye.x, eye.y, 0.036 * H, t.silhouette ? '#EADFC6' : PIG.kaolin, 0.94, 'source-over');
  dot(g, eye.x + follow * 0.011 * H, eye.y, 0.021 * H, PIG.charcoal, 0.95, 'source-over');
  dot(g, eye.x - 0.008 * H + follow * 0.011 * H, eye.y - 0.008 * H, 0.006 * H, '#FFFCF2', 0.5, 'source-over');
  // 口鼻
  const muzzle = {
    x: skull.x + geo.u.x * 0.175 * H + geo.n.x * 0.012 * H,
    y: skull.y + geo.u.y * 0.175 * H + geo.n.y * 0.012 * H,
  };
  withPaint(g, {color: t.silhouette ? '#E7D3AE' : '#FFF6E2', alpha: 0.5, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.ellipse(muzzle.x, muzzle.y, 0.045 * H, 0.032 * H, geo.a, 0, TAU);
    c.fill();
  });
  dot(g, muzzle.x + geo.n.x * 0.012 * H, muzzle.y + geo.n.y * 0.012 * H, 0.014 * H, '#3A2A1E', 0.6, 'multiply');
  dot(g, muzzle.x - geo.n.x * 0.012 * H + geo.u.x * 0.01 * H, muzzle.y - geo.n.y * 0.012 * H + geo.u.y * 0.01 * H, 0.012 * H, '#3A2A1E', 0.5, 'multiply');
}

export function drawBovine(g, spec, alert, follow) {
  drawBovineBase(g, spec);
  drawBovineFigure(g, spec, alert, follow);
}

export default drawBovine;
