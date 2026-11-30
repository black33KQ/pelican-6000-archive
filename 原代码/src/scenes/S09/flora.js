// S09 · 枯荷：翻卷破叶、两折叶柄、一支折断的莲蓬。
//
// 全部由 localT 解析：叶面绕叶柄连接点极慢地摆（±0.014 rad），叶柄随叶面高度线性地弯；
// 莲蓬小半拍相位差。没有跨帧状态。
//
// 墨法：叶面是整幅最重的一块墨（inkMass 焦墨 0.95），叶脉不是深线，而是用纸色
// 「留」出来的——叶是墨，脉是纸。这是八大山人湿叶最典型的处理，也让大片黑里透气。
import {stroke, dot} from '../../kit/ink/brush.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {wetBloom} from '../../kit/ink/wash.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {INK, PAPER, SEED} from './palette.js';
import {inkMass, inkStroke, flyingWhite, edgeFlicks, paperVeins} from './inkx.js';

/** 叶心（版块坐标）。 */
export const LEAF_C = Object.freeze({x: 900, y: 344, rx: 156, ry: 90});

/** 叶柄：从地线两折上来，连到叶背的右下。 */
export const STEM_BASE = Object.freeze({x: 1016, y: 840});
export const STEM_JOINT = Object.freeze({x: 974, y: 404});

/** 莲蓬：第二根折断的柄。 */
export const POD = Object.freeze({
  base: Object.freeze({x: 1122, y: 840}),
  bend: Object.freeze({x: 1152, y: 690}),
  tip: Object.freeze({x: 1142, y: 606}),
  center: Object.freeze({x: 1138, y: 578}),
  seeds: Object.freeze([
    {x: 1122, y: 568}, {x: 1133, y: 564}, {x: 1144, y: 564}, {x: 1155, y: 568},
    {x: 1128, y: 578}, {x: 1140, y: 577}, {x: 1152, y: 578},
  ]),
});

/** 叶缘（局部坐标，相对 LEAF_C；右上有一道撕口，右下有一处缺口）。 */
export const LEAF_OUTLINE = Object.freeze([
  [-158, 10], [-152, -18], [-132, -44], [-104, -62], [-72, -76], [-36, -86], [0, -90],
  [36, -88], [68, -80], [92, -68],
  [104, -50], [86, -34], [98, -10], [118, -26], [140, -16], [152, 6],
  [150, 30], [136, 50], [112, 64], [88, 70],
  [74, 56], [62, 70],
  [38, 76], [24, 62], [8, 76],
  [-22, 80],
  [-36, 64], [-50, 76],
  [-80, 68], [-108, 54], [-134, 34], [-150, 24],
]);

const leafPts = () => LEAF_OUTLINE.map(([x, y]) => ({x: LEAF_C.x + x, y: LEAF_C.y + y}));

/** 叶片摆动：两个不同周期的慢正弦相加，峰值 ±1。 */
export function leafSway(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const a = Math.sin(t * 1.18);
  const b = Math.sin(t * 0.57 + 1.1);
  const sway = (a * 0.58 + b * 0.42) * 0.9;
  return {
    sway,
    bend: sway * 4.4,
    angle: sway * 0.014,
    breathe: 0.5 + 0.5 * Math.sin(t * 1.9 + 0.4),
  };
}

/** 局部叶点 → 版块坐标（含摆动）。 */
export function leafPoint(localX, localY, sway) {
  const s = sway ?? {bend: 0, angle: 0};
  const px = LEAF_C.x + localX;
  const py = LEAF_C.y + localY;
  const dx = px - STEM_JOINT.x;
  const dy = py - STEM_JOINT.y;
  const c = Math.cos(s.angle);
  const sn = Math.sin(s.angle);
  return {
    x: STEM_JOINT.x + s.bend + dx * c - dy * sn,
    y: STEM_JOINT.y + dx * sn + dy * c,
  };
}

/** 墨滴起点：叶缘最低处（局部 10,78）。 */
export function dropAnchor(localT) {
  return leafPoint(10, 78, leafSway(localT));
}

// ---------------------------------------------------------------------------
// 叶柄
// ---------------------------------------------------------------------------
function drawStem(g, sway) {
  const b = sway.bend;
  const pts = [
    {x: STEM_BASE.x, y: STEM_BASE.y},
    {x: 1004 + b * 0.08, y: 742},
    {x: 992 + b * 0.26, y: 640},
    {x: 982 + b * 0.56, y: 528},
    {x: 974 + b * 0.86, y: 452},
    {x: STEM_JOINT.x + b, y: STEM_JOINT.y},
  ];
  wetBloom(g, pts, {width: 4, color: INK.jiao, alpha: 0.07, spread: 2});
  inkStroke(g, pts, {
    width: (t) => 10.2 - t * 5.0, color: INK.jiao, alpha: 0.94, seed: SEED.stem + ':main',
    taperIn: 0.02, taperOut: 0.16, wet: 0.16, jitter: 0.14, wobble: 0.35,
    press: [{t: 0, k: 1.15}, {t: 0.35, k: 0.9}, {t: 0.7, k: 1.08}, {t: 1, k: 0.82}],
    smooth: true,
  });
  // 伴笔：中段补一痕，让茎不是一根等宽管
  stroke(g, pts.slice(1, 5), {
    width: (t) => 2.6 - t * 1.6, color: INK.nong, alpha: 0.42, seed: SEED.stem + ':side',
    taperIn: 0.12, taperOut: 0.5, dry: 0.42, jitter: 0.2, smooth: true,
  });
  // 茎节与两笔小刺
  for (let i = 0; i < 2; i++) {
    const p = pts[1 + i * 2];
    dot(g, p.x, p.y, 2.4, {color: INK.jiao, alpha: 0.5, seed: SEED.stem + ':node' + i, squash: 0.7, wet: 0.2});
    stroke(g, [{x: p.x - 2, y: p.y}, {x: p.x - 7, y: p.y - 3}], {
      width: 1.2, color: INK.jiao, alpha: 0.5, seed: SEED.stem + ':thorn' + i,
      taperIn: 0.1, taperOut: 0.6, dry: 0.3,
    });
  }
}

// ---------------------------------------------------------------------------
// 叶
// ---------------------------------------------------------------------------
function drawLeafMass(g, sway) {
  const b = sway.bend;
  const a = sway.angle;
  g.save();
  g.translate(STEM_JOINT.x + b, STEM_JOINT.y);
  g.rotate(a);
  g.translate(-STEM_JOINT.x, -STEM_JOINT.y);

  const poly = leafPts();
  // 0) 湿边：叶缘先洇开一圈，叶子才像长在纸上
  wetBloom(g, [...poly, poly[0]], {width: 8, color: INK.jiao, alpha: 0.08, spread: 2.2});
  // 1) 一整块焦墨：受光在上（叶面朝天），下缘压到近黑
  inkMass(g, poly, {
    color: INK.jiao, alpha: 0.95, seed: SEED.leaf + ':mass',
    pools: 5, granulation: 0.6, voids: 2,
    lightDir: {x: 0.1, y: -1}, light: 0.4,
  });
  // 2) 叶背翻卷：下缘一条较淡的墨带（把叶子的厚度读出来）
  const fold = [
    ...poly.slice(15, 22),
    ...poly.slice(22, 28).reverse().map((p) => ({x: p.x + (LEAF_C.x - p.x) * 0.12, y: p.y - 14})),
  ];
  inkMass(g, fold, {
    color: INK.zhong, alpha: 0.5, seed: SEED.leaf + ':fold',
    pools: 2, granulation: 0.3, voids: 0, edge: false,
    lightDir: {x: 0.4, y: -1}, light: 0.6,
  });
  // 3) 叶脉：纸色放射 11 道 + 一条主脉
  const joint = {x: LEAF_C.x + 74, y: LEAF_C.y + 58};
  paperVeins(g, joint, {
    seed: SEED.leafVein, count: 8, a0: -2.7, a1: 0.36,
    r: 142, squash: 0.56, width: 6.2, alpha: 0.46, bend: 6,
  });
  stroke(g, [joint, {x: LEAF_C.x + 20, y: LEAF_C.y - 42}, {x: LEAF_C.x - 88, y: LEAF_C.y - 64}], {
    width: (t) => 3.0 - t * 2.2, color: PAPER.base, alpha: 0.3, seed: SEED.leafVein + ':mid',
    taperIn: 0.05, taperOut: 0.55, dry: 0.55, jitter: 0.24, smooth: true,
  });
  // 4) 折痕：两道纸色干笔横过叶面（叶子被折过的痕）
  for (let i = 0; i < 2; i++) {
    const y = LEAF_C.y - 28 + i * 44;
    stroke(g, [
      {x: LEAF_C.x - 120 + i * 12, y: y + 6},
      {x: LEAF_C.x - 10, y: y - 8},
      {x: LEAF_C.x + 104 - i * 10, y: y + 8},
    ], {
      width: (t) => 3.4 - t * 1.6, color: PAPER.base, alpha: 0.16,
      seed: SEED.leaf + ':crease' + i, taperIn: 0.2, taperOut: 0.3, dry: 0.6, jitter: 0.3, smooth: true,
    });
  }

  // 5) 叶缘：五段重笔 + 两处飞白
  const loop = [...poly, poly[0]];
  const runs = [[0, 0.14], [0.2, 0.33], [0.39, 0.52], [0.57, 0.7], [0.75, 0.88], [0.92, 1.0]];
  for (let i = 0; i < runs.length; i++) {
    const a0 = Math.floor(runs[i][0] * (loop.length - 1));
    const a1 = Math.ceil(runs[i][1] * (loop.length - 1));
    stroke(g, loop.slice(a0, a1 + 1), {
      width: (t) => 7.2 - t * 3.0, color: INK.jiao, alpha: 0.9,
      seed: SEED.leaf + ':edge' + i, taperIn: 0.06, taperOut: 0.4, dry: 0.16,
      jitter: 0.24, wobble: 0.8, press: [{t: 0, k: 0.8}, {t: 0.4, k: 1.2}, {t: 1, k: 0.85}],
    });
  }
  flyingWhite(g, loop.slice(20, 28), {
    width: (t) => 7.0 - t * 4.0, color: INK.jiao, alpha: 0.5,
    seed: SEED.leaf + ':dry0', taperIn: 0.05, taperOut: 0.8, jitter: 0.3,
  });
  // 6) 五处「咬口」+ 四笔向外的毛边：湿叶的边是烂的，不是一条线
  edgeFlicks(g, poly, {
    seed: SEED.leaf + ':bite', paper: PAPER.base, count: 5, inward: true,
    len: 14, width: 7.0, alpha: 0.5, from: 0.06, to: 0.92,
  });
  for (let i = 0; i < 4; i++) {
    const k = 2 + i * 7;
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    stroke(g, [
      {x: p.x, y: p.y},
      {x: p.x + (dy / d) * (7 + i * 3), y: p.y - (dx / d) * (7 + i * 3)},
    ], {
      width: 5.0 - i * 0.6, color: INK.jiao, alpha: 0.4,
      seed: SEED.leaf + ':edgeHair' + i, taperIn: 0.05, taperOut: 0.7, dry: 0.6, jitter: 0.3,
    });
  }
  // 7) 叶缘毛边：四笔越过轮廓的枯笔
  for (let i = 0; i < 4; i++) {
    const k = 3 + i * 6;
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    stroke(g, [
      {x: p.x, y: p.y},
      {x: p.x - (dy / len) * (10 + i * 3), y: p.y + (dx / len) * (10 + i * 3)},
    ], {
      width: (t) => 2.6 - t * 2.0, color: INK.jiao, alpha: 0.36,
      seed: SEED.leaf + ':hair' + i, taperIn: 0.05, taperOut: 0.75, dry: 0.6, jitter: 0.3,
    });
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 莲蓬
// ---------------------------------------------------------------------------
function drawPod(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const bend = Math.sin(t * 1.05 + 2.2) * 1.6;
  const stalk = [
    {x: POD.base.x, y: POD.base.y},
    {x: POD.bend.x + bend * 0.3, y: POD.bend.y},
    {x: POD.tip.x + bend, y: POD.tip.y},
  ];
  inkStroke(g, stalk, {
    width: (t2) => 7.0 - t2 * 3.4, color: INK.jiao, alpha: 0.86, seed: SEED.pod + ':stem',
    taperIn: 0.03, taperOut: 0.2, jitter: 0.16, smooth: true,
  });
  const cx = POD.center.x + bend;
  const cy = POD.center.y;
  // 蓬身：上宽下窄的倒梯形，焦墨一块
  const podPoly = [
    {x: cx - 32, y: cy - 24}, {x: cx + 32, y: cy - 24}, {x: cx + 23, y: cy + 26},
    {x: cx + 8, y: cy + 36}, {x: cx - 8, y: cy + 36}, {x: cx - 23, y: cy + 26},
  ];
  inkMass(g, podPoly, {
    color: INK.jiao, alpha: 0.9, seed: SEED.pod + ':mass',
    pools: 2, granulation: 0.3, voids: 0,
    lightDir: {x: -0.6, y: -0.8}, light: 0.6,
  });
  inkStroke(g, [...podPoly, podPoly[0]], {
    width: (t2) => 3.4 - t2 * 1.4, color: INK.jiao, alpha: 0.9, seed: SEED.pod + ':edge',
    closed: true, taperIn: 0, taperOut: 0, jitter: 0.18,
  });
  // 蓬面：一条横棱 + 七个纸白莲子
  stroke(g, [{x: cx - 31, y: cy - 18}, {x: cx, y: cy - 24}, {x: cx + 31, y: cy - 18}], {
    width: 2.8, color: PAPER.base, alpha: 0.4, seed: SEED.pod + ':rim',
    taperIn: 0.05, taperOut: 0.2, dry: 0.4,
  });
  for (let i = 0; i < POD.seeds.length; i++) {
    const s = POD.seeds[i];
    g.save();
    g.fillStyle = PAPER.base;
    g.globalAlpha = 0.9;
    g.beginPath();
    g.ellipse(s.x + bend, s.y, 2.6, 2.0, 0.1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // 蓬顶残须
  for (let i = 0; i < 3; i++) {
    stroke(g, [
      {x: cx - 14 + i * 14, y: cy - 21},
      {x: cx - 17 + i * 15, y: cy - 30 - i},
    ], {
      width: 1.4, color: INK.jiao, alpha: 0.55, seed: SEED.pod + ':crown' + i,
      taperIn: 0.1, taperOut: 0.7, dry: 0.4,
    });
  }
}

// ---------------------------------------------------------------------------
// 总装
// ---------------------------------------------------------------------------
export function drawLotus(g, localT) {
  const sway = leafSway(localT);
  drawStem(g, sway);
  drawLeafMass(g, sway);
  drawPod(g, localT);
}

export default {drawLotus, leafSway, leafPoint, dropAnchor, LEAF_C, STEM_JOINT, POD};
