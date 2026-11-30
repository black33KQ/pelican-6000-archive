// S01 · 画家正在画的"第一幅鹈鹕骑车岩画"。
//
// 3.2–4.0 s：炭条起稿（细、快、带重复线）；4.0 s 画家看呆，笔停。
// 4.3–5.8 s：赭石上色——后轮、车架、鹈鹕、点睛；5.82 s 按下手印签名。
// 前轮借用了岩壁上原有的小太阳螺旋（静态层），这是本块的核心双关：
// 撒哈拉最早的"车轮"，本来就是太阳。
//
// 画面只由 localT 决定；笔尖位置也由同一套进度计算，供画家手臂 IK 使用。
import {PIG, BEATS, LAYOUT, SEED} from './palette.js';
import {
  TAU, arcPoints, brushStroke, clamp01, dot, handprint, smoothClosed, smoothstep01, withPaint,
} from './brushes.js';
import {hashUnit} from '../../kit/prng.js';

const G = LAYOUT.glyph;

function ellipsePts(cx, cy, rx, ry, rot = 0, n = 40) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push({x: cx + x * c - y * s, y: cy + x * s + y * c});
  }
  return pts;
}

/** 折线按比例截断，返回前缀 + 插值末点。 */
export function partialPolyline(pts, p) {
  if (!pts || pts.length < 2) return pts ? pts.slice() : [];
  const u = clamp01(p);
  if (u <= 0) return [pts[0]];
  if (u >= 1) return pts.slice();
  let total = 0;
  const lens = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lens.push(l);
    total += l;
  }
  const target = total * u;
  let acc = 0;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const l = lens[i - 1];
    if (acc + l >= target) {
      const k = (target - acc) / (l || 1);
      out.push({x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k});
      return out;
    }
    out.push(pts[i]);
    acc += l;
  }
  return out;
}

const REAR_TOP = {x: G.rear.x, y: G.rear.y - G.rear.r};
const FRONT_TOP = {x: G.front.x, y: G.front.y - G.front.r};

/** 起稿用的关键路径（顺序即笔尖移动顺序）。 */
function sketchPaths() {
  const body = ellipsePts(G.body.x, G.body.y, G.body.rx, G.body.ry, -0.12, 30);
  return [
    {kind: 'arc', pts: arcPoints(G.rear.x, G.rear.y, G.rear.r, -Math.PI / 2, -Math.PI / 2 + TAU, 46), w: 3.4, alpha: 0.54},
    {kind: 'line', pts: [{x: G.rear.x, y: G.rear.y}, G.bb, G.headTube, {x: G.front.x, y: G.front.y}], w: 3.6, alpha: 0.56},
    {kind: 'line', pts: [G.bb, G.seat, G.headTube, {x: G.bar.x, y: G.bar.y}], w: 3.4, alpha: 0.52},
    {kind: 'line', pts: [G.seat, {x: G.seat.x - 10, y: G.seat.y - 5}, {x: G.seat.x + 14, y: G.seat.y - 3}], w: 4.0, alpha: 0.46},
    {kind: 'body', pts: body, w: 3.4, alpha: 0.56},
    {kind: 'line', pts: [{x: G.body.x + 18, y: G.body.y - 12}, {x: G.neck.x, y: G.neck.y}, {x: G.head.x - 4, y: G.head.y + 5}], w: 3.6, alpha: 0.55},
    {kind: 'head', pts: ellipsePts(G.head.x, G.head.y, G.head.r, G.head.r * 0.86, 0.1, 22), w: 3.2, alpha: 0.52},
    {kind: 'line', pts: [{x: G.head.x + 8, y: G.head.y + 3}, {x: G.beakTip.x - 18, y: G.beakTip.y - 2}, G.beakTip], w: 3.8, alpha: 0.54},
    {kind: 'line', pts: [{x: G.beakTip.x - 8, y: G.beakTip.y + 2}, {x: 1094, y: 486}, {x: 1058, y: 480}], w: 3.2, alpha: 0.46},
    {kind: 'line', pts: [{x: G.body.x - 6, y: G.body.y + 22}, {x: 1002, y: 570}, {x: 1008, y: 642}], w: 3.2, alpha: 0.46},
    {kind: 'line', pts: [{x: G.body.x + 14, y: G.body.y + 18}, {x: 1020, y: 570}, {x: 1024, y: 606}], w: 3.2, alpha: 0.46},
  ];
}

const SKETCH_PATHS = sketchPaths();

export function glyphProgress(localT) {
  const t = localT;
  // 4.0 s 定格前已经画了约一半身体：让定格画面里"正在画的鹈鹕"可读，
  // 4.35 s 之后继续把身体画完。
  const bodyEarly = smoothstep01((t - 3.62) / 0.44) * 0.48;
  const bodyLate = smoothstep01((t - 4.35) / 0.55) * 0.52;
  const headEarly = smoothstep01((t - 3.78) / 0.3) * 0.38;
  const headLate = smoothstep01((t - 4.9) / 0.45) * 0.62;
  return {
    sketch: smoothstep01((t - BEATS.sketchStart) / 0.8),
    rear: smoothstep01((t - 4.3) / 0.48),
    frame: smoothstep01((t - 4.85) / 0.5),
    body: Math.min(1, bodyEarly + bodyLate),
    head: Math.min(1, headEarly + headLate),
    eye: smoothstep01((t - 5.55) / 0.1),
    hand: smoothstep01((t - 5.82) / 0.08),
    splatter: smoothstep01((t - 5.9) / 0.3),
    lean: smoothstep01((t - 3.9) / 0.4) * (1 - smoothstep01((t - 6.0) / 0.4)),
  };
}

/** 笔尖位置与当前颜色（供画家手臂 IK）。 */
export function brushTipAt(localT) {
  const p = glyphProgress(localT);
  if (localT < BEATS.sketchStart) return {x: 1120, y: 640, color: 'none', active: false};
  if (p.sketch < 1) {
    const all = SKETCH_PATHS.reduce((acc, path) => acc.concat(path.pts), []);
    const idx = clamp01(p.sketch) * (all.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(all.length - 1, i0 + 1);
    const k = idx - i0;
    return {
      x: all[i0].x + (all[i1].x - all[i0].x) * k,
      y: all[i0].y + (all[i1].y - all[i0].y) * k,
      color: 'charcoal', active: true,
    };
  }
  if (localT < 4.28) {
    if (p.head > 0.02 && p.head < 0.99) {
      const path = [{x: G.neck.x, y: G.neck.y}, {x: G.head.x - 5, y: G.head.y + 6}, {x: G.head.x + 7, y: G.head.y + 2}, G.beakTip];
      const pt = partialPolyline(path, p.head);
      const last = pt[pt.length - 1];
      return {x: last.x, y: last.y, color: 'red', active: false};
    }
    if (p.body > 0.03 && p.body < 0.99) {
      const body = ellipsePts(G.body.x, G.body.y, G.body.rx, G.body.ry, -0.12, 30);
      const pt = partialPolyline(body, p.body);
      const last = pt[pt.length - 1];
      return {x: last.x, y: last.y, color: 'red', active: false};
    }
    return {x: G.beakTip.x - 4, y: G.beakTip.y - 3 - (localT - 4.0) * 18, color: 'none', active: false};
  }
  if (p.rear < 1) {
    const a = -Math.PI / 2 + TAU * p.rear;
    return {x: G.rear.x + Math.cos(a) * G.rear.r, y: G.rear.y + Math.sin(a) * G.rear.r, color: 'red', active: true};
  }
  if (p.frame < 1) {
    const path = [G.rear, G.bb, G.headTube, {x: G.front.x, y: G.front.y}];
    const pt = partialPolyline(path, p.frame);
    const last = pt[pt.length - 1];
    return {x: last.x, y: last.y, color: 'red', active: true};
  }
  if (p.body < 1) {
    const body = ellipsePts(G.body.x, G.body.y, G.body.rx, G.body.ry, -0.12, 30);
    const pt = partialPolyline(body, p.body);
    const last = pt[pt.length - 1];
    return {x: last.x, y: last.y, color: 'red', active: true};
  }
  if (p.head < 1) {
    const path = [{x: G.neck.x, y: G.neck.y}, {x: G.head.x - 5, y: G.head.y + 6}, {x: G.head.x + 7, y: G.head.y + 2}, G.beakTip];
    const pt = partialPolyline(path, p.head);
    const last = pt[pt.length - 1];
    return {x: last.x, y: last.y, color: 'red', active: true};
  }
  if (localT < 5.82) return {x: G.head.x + 4, y: G.head.y - 2, color: 'red', active: false};
  if (localT < 6.05) return {x: G.hand.x, y: G.hand.y, color: 'red', active: true};
  if (localT < 6.8) return {x: G.hand.x + 10, y: G.hand.y - 8, color: 'none', active: false};
  const sal = smoothstep01((localT - 6.9) / 0.4) * (1 - smoothstep01((localT - 7.5) / 0.3));
  return {x: G.hand.x + 20 + sal * 18, y: G.hand.y - 20 - sal * 72, color: 'none', active: false};
}

function drawSketch(g, p) {
  if (p <= 0) return;
  for (let i = 0; i < SKETCH_PATHS.length; i++) {
    const path = SKETCH_PATHS[i];
    const start = i * 0.035;
    const local = clamp01((p - start) / (1 - start));
    if (local <= 0) continue;
    const pts = partialPolyline(path.pts, local);
    brushStroke(g, pts, {
      w0: path.w, w1: path.w * 0.55, color: PIG.charcoal, alpha: path.alpha,
      blend: 'multiply', seed: 'glyph/sketch' + i, jitter: 0.34, core: 0,
    });
    // 炭条的粗糙重复线
    brushStroke(g, pts.map((q) => ({x: q.x - 1.2, y: q.y + 0.9})), {
      w0: path.w * 0.45, w1: path.w * 0.28, color: PIG.charcoalSoft, alpha: path.alpha * 0.4,
      blend: 'multiply', seed: 'glyph/sketchb' + i, jitter: 0.4,
    });
    // 炭条重复线：隔一段再来一笔浅的
    if (i % 3 === 0) {
      brushStroke(g, pts.map((q) => ({x: q.x + 1.4, y: q.y + 0.8})), {
        w0: 1.2, w1: 0.8, color: PIG.charcoalSoft, alpha: 0.14,
        blend: 'multiply', seed: 'glyph/sketchdup' + i, jitter: 0.4,
      });
    }
  }
}

function drawRearWheel(g, p) {
  if (p <= 0) return;
  const a0 = -Math.PI / 2;
  const a1 = a0 + TAU * p;
  const arc = arcPoints(G.rear.x, G.rear.y, G.rear.r, a0, a1, Math.max(4, Math.round(44 * p)));
  brushStroke(g, arc, {w0: 4.2, w1: 3.2, color: PIG.red, alpha: 0.86, blend: 'multiply', seed: 'glyph/rear/rim', jitter: 0.16});
  brushStroke(g, arc.map((q) => ({x: q.x, y: q.y + 1.2})), {
    w0: 1.6, w1: 1.2, color: PIG.redDeep, alpha: 0.5, blend: 'multiply', seed: 'glyph/rear/rim2', jitter: 0.3,
  });
  if (p > 0.82) {
    const spokes = Math.round(8 * clamp01((p - 0.82) / 0.18));
    for (let i = 0; i < spokes; i++) {
      const a = (i / 8) * TAU + 0.16;
      brushStroke(g, [
        {x: G.rear.x + Math.cos(a) * 7, y: G.rear.y + Math.sin(a) * 7},
        {x: G.rear.x + Math.cos(a) * (G.rear.r - 10), y: G.rear.y + Math.sin(a) * (G.rear.r - 10)},
      ], {w0: 2.4, w1: 1.2, color: PIG.umber, alpha: 0.62, blend: 'multiply', seed: 'glyph/rear/spoke' + i, jitter: 0.24});
    }
    dot(g, G.rear.x, G.rear.y, 4.4, PIG.redDeep, 0.8, 'multiply');
  }
}

function drawFramePaint(g, p) {
  if (p <= 0) return;
  const path = [G.rear, G.bb, G.headTube, {x: G.front.x, y: G.front.y}];
  const seg = partialPolyline(path, p);
  brushStroke(g, seg, {w0: 4.6, w1: 3.8, color: PIG.redDeep, alpha: 0.86, blend: 'multiply', seed: 'glyph/frame/1', jitter: 0.14});
  brushStroke(g, seg.map((q) => ({x: q.x - 1, y: q.y - 1})), {
    w0: 1.8, w1: 1.4, color: PIG.yellowLight, alpha: 0.42, blend: 'source-over', seed: 'glyph/frame/1h', jitter: 0.25,
  });
  if (p > 0.45) {
    const q = clamp01((p - 0.45) / 0.55);
    for (const [a, b, seed] of [
      [G.bb, G.seat, 'glyph/frame/seat'],
      [G.seat, G.headTube, 'glyph/frame/top'],
      [G.headTube, {x: G.bar.x, y: G.bar.y}, 'glyph/frame/bar'],
      [G.seat, {x: G.seat.x + 18, y: G.seat.y - 6}, 'glyph/frame/saddle'],
    ]) {
      const pts = partialPolyline([a, b], q);
      brushStroke(g, pts, {w0: 4.0, w1: 3.2, color: PIG.redDeep, alpha: 0.8, blend: 'multiply', seed, jitter: 0.16});
    }
    // 链盘与曲柄
    if (q > 0.5) {
      const cp = clamp01((q - 0.5) / 0.5);
      const ang = -Math.PI / 2 + TAU * cp;
      brushStroke(g, arcPoints(G.bb.x, G.bb.y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * cp, 22), {
        w0: 2.6, w1: 2.0, color: PIG.umber, alpha: 0.6, blend: 'multiply', seed: 'glyph/frame/ring', jitter: 0.2,
      });
      brushStroke(g, [{x: G.bb.x, y: G.bb.y}, {x: G.bb.x + Math.cos(ang) * 20, y: G.bb.y + Math.sin(ang) * 20}], {
        w0: 3.0, w1: 2.0, color: PIG.umber, alpha: 0.66, blend: 'multiply', seed: 'glyph/frame/crank', jitter: 0.16,
      });
    }
  }
}

function drawBodyPaint(g, p, headP) {
  const body = ellipsePts(G.body.x, G.body.y, G.body.rx, G.body.ry, -0.12, 34);
  if (p > 0) {
    withPaint(g, {color: PIG.white, alpha: 0.76 * clamp01(p * 1.2), blend: 'source-over'}, (c) => {
      c.beginPath();
      smoothClosed(c, body);
      c.fill();
    });
    const edge = partialPolyline(body, p);
    brushStroke(g, edge, {w0: 3.4, w1: 2.4, color: PIG.red, alpha: 0.82, blend: 'multiply', seed: 'glyph/body/edge', jitter: 0.18});
    // 背脊与翼
    if (p > 0.5) {
      const q = clamp01((p - 0.5) / 0.5);
      brushStroke(g, partialPolyline([{x: G.body.x - 26, y: G.body.y - 14}, {x: G.body.x - 2, y: G.body.y - 26}, {x: G.body.x + 24, y: G.body.y - 16}], q), {
        w0: 2.6, w1: 1.4, color: PIG.redDeep, alpha: 0.55, blend: 'multiply', seed: 'glyph/body/back', jitter: 0.24,
      });
      brushStroke(g, partialPolyline([{x: G.body.x - 4, y: G.body.y + 2}, {x: G.body.x + 20, y: G.body.y + 12}, {x: G.body.x + 34, y: G.body.y + 8}], q), {
        w0: 2.2, w1: 1.0, color: PIG.ochre, alpha: 0.45, blend: 'multiply', seed: 'glyph/body/wing', jitter: 0.26,
      });
      for (let i = 0; i < 3; i++) {
        dot(g, G.body.x + 6 + i * 7, G.body.y + 10, 1.4, PIG.redDeep, 0.35 * q, 'multiply');
      }
    }
  }
  if (headP > 0) {
    const neck = [{x: G.body.x + 22, y: G.body.y - 12}, {x: G.neck.x, y: G.neck.y}, {x: G.head.x - 6, y: G.head.y + 4}];
    brushStroke(g, partialPolyline(neck, headP), {
      w0: 11, w1: 7, color: PIG.white, alpha: 0.9 * headP, blend: 'source-over', seed: 'glyph/neck', jitter: 0.14,
    });
    brushStroke(g, partialPolyline(neck, headP), {
      w0: 14, w1: 9, color: PIG.red, alpha: 0.42 * headP, blend: 'multiply', seed: 'glyph/neck/edge', jitter: 0.2,
    });
    const head = ellipsePts(G.head.x, G.head.y, G.head.r, G.head.r * 0.86, 0.1, 22);
    if (headP > 0.08) {
      const hf = clamp01(headP / 0.45);
      withPaint(g, {color: PIG.white, alpha: 0.92 * hf, blend: 'source-over'}, (c) => {
        c.beginPath();
        smoothClosed(c, head);
        c.fill();
      });
      const hp = clamp01((headP - 0.08) / 0.92);
      brushStroke(g, partialPolyline(head, hp), {
        w0: 2.6, w1: 1.8, color: PIG.red, alpha: 0.78 * hf, blend: 'multiply', seed: 'glyph/head/edge', jitter: 0.2,
      });
      // 上喙
      const beak = [{x: G.head.x + 8, y: G.head.y + 2}, {x: G.head.x + 38, y: G.head.y + 4}, G.beakTip, {x: G.beakTip.x - 8, y: G.beakTip.y + 7}];
      brushStroke(g, partialPolyline(beak, hp), {
        w0: 4.6, w1: 2.2, color: PIG.yellow, alpha: 0.88 * hf, blend: 'source-over', seed: 'glyph/beak', jitter: 0.18,
      });
      brushStroke(g, partialPolyline(beak, hp), {
        w0: 1.8, w1: 0.9, color: PIG.umber, alpha: 0.5 * hf, blend: 'multiply', seed: 'glyph/beak/ridge', jitter: 0.3,
      });
      // 喉囊
      if (hp > 0.5) {
        withPaint(g, {color: PIG.red, alpha: 0.62, blend: 'multiply'}, (c) => {
          smoothClosed(c, [
            {x: 1080, y: 462},
            {x: 1098, y: 474},
            {x: 1104, y: 488},
            {x: 1088, y: 486},
            {x: 1074, y: 474},
          ]);
          c.fill();
        });
      }
      // 眼睛
      if (headP > 0.8) {
        dot(g, G.head.x + 4, G.head.y - 1, 2.6, PIG.kaolin, 0.9, 'source-over');
        dot(g, G.head.x + 5, G.head.y - 1, 1.5, PIG.charcoal, 0.9, 'source-over');
      }
    }
  }
}

function drawLegsPaint(g, p) {
  if (p <= 0) return;
  for (const [a, knee, b, seed] of [
    [{x: G.body.x - 4, y: G.body.y + 24}, {x: 1002, y: 570}, {x: 1008, y: 642}, 'glyph/legFar'],
    [{x: G.body.x + 14, y: G.body.y + 22}, {x: 1020, y: 570}, {x: 1024, y: 606}, 'glyph/legNear'],
  ]) {
    const pts = partialPolyline([a, knee, b], p);
    brushStroke(g, pts, {w0: 4.0, w1: 2.6, color: PIG.yellow, alpha: 0.8, blend: 'source-over', seed, jitter: 0.16});
    dot(g, knee.x, knee.y, 2.0, PIG.redDeep, 0.5 * p, 'multiply');
  }
}

function drawFreshHandprint(g, p) {
  if (p <= 0) return;
  g.save();
  g.globalAlpha = g.globalAlpha * p;
  handprint(g, G.hand.x, G.hand.y, 0.78, -0.15, PIG.red, 0.62, SEED.glyph + '/hand');
  g.restore();
  // 按压时的颜料飞溅
  if (p > 0.5) {
    for (let i = 0; i < 14; i++) {
      const a = hashUnit(SEED.glyph + '/sa', i, 1) * TAU;
      const r = 18 + hashUnit(SEED.glyph + '/sr', i, 2) * 34;
      dot(g, G.hand.x + Math.cos(a) * r, G.hand.y + Math.sin(a) * r * 0.8,
        0.8 + hashUnit(SEED.glyph + '/srr', i, 3) * 1.8, PIG.redDeep, 0.28 * (p - 0.5) * 2, 'multiply');
    }
  }
}

/** 画整幅"进行中"的岩画。 */
export function drawGlyph(g, localT) {
  const p = glyphProgress(localT);
  drawSketch(g, p.sketch);
  drawRearWheel(g, p.rear);
  drawFramePaint(g, p.frame);
  drawLegsPaint(g, p.frame * 0.8);
  drawBodyPaint(g, p.body, p.head);
  if (p.eye > 0) {
    dot(g, G.head.x + 4, G.head.y - 1, 1.8, PIG.charcoal, 0.88 * p.eye, 'source-over');
  }
  drawFreshHandprint(g, p.hand);
  // 新鲜颜料的湿光：只在高光处点几颗
  if (p.splatter > 0) {
    const wet = clamp01((p.splatter - 0.25) / 0.75);
    dot(g, G.rear.x - 30, G.rear.y - 16, 1.5, PIG.wet, 0.5 * wet, 'source-over');
    dot(g, G.body.x + 12, G.body.y - 18, 1.2, PIG.wet, 0.42 * wet, 'source-over');
    dot(g, 1088, 484, 1.0, PIG.wet, 0.36 * wet, 'source-over');
  }
}

export default drawGlyph;
