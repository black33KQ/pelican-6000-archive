// S05 · 松与草：宋画里最见笔性的两样东西。
//
// 松不画"圣诞树"：一根有转折的干、八九根互生的枝、每根枝再分两叉，
// 枝端扇形排开的松针（7–11 根），针与针之间留白；远松只留三笔。
// 草只画贴地的几撇，不画草丛的体积。
//
// 全部由 (x, y, h, lean, seed) 决定；抖动走 hashUnit，纯函数。
import {INK_FIVE, MINERAL, withAlpha} from '../../kit/ink/palette.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {washPoly, washBlob} from '../../kit/ink/wash.js';
import {clamp, lerp, smoothPath} from '../../kit/ink/geometry.js';

const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;

const TAU = Math.PI * 2;

/** 干：从根到梢，带一个 S 形转折；返回中心线。 */
function trunkLine(spec, steps = 16) {
  const {x, y, h, lean, seed} = spec;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sway = Math.sin(t * Math.PI * 1.35) * h * 0.030 * (hashUnit(seed, 3, 1) > 0.5 ? 1 : -1);
    pts.push({
      x: x + lean * h * t + sway * (0.35 + t),
      y: y - h * t,
    });
  }
  return pts;
}

/** 一根枝：从干上某点向外，梢略上挑；下层的枝再压一点（droop）。 */
function branchLine(p0, dir, len, droop, seed) {
  const lift = len * (0.16 + hashUnit(seed, 1, 1) * 0.18);
  const tip = {
    x: p0.x + dir * len * (0.82 + hashUnit(seed, 1, 2) * 0.18),
    y: p0.y - lift + droop,
  };
  const mid = {
    x: (p0.x + tip.x) * 0.5 + dir * len * 0.08,
    y: (p0.y + tip.y) * 0.5 - len * 0.05,
  };
  return [p0, mid, tip];
}

/** 一根短针：从 base 向外，略微下弯。 */
function needle(g, bx, by, a, len, o) {
  const ex = bx + Math.cos(a) * len;
  const ey = by + Math.sin(a) * len + len * 0.10;
  stroke(g, [
    {x: bx, y: by},
    {x: (bx + ex) * 0.5 + Math.cos(a + 0.12) * len * 0.18, y: (by + ey) * 0.5 + Math.sin(a + 0.12) * len * 0.18},
    {x: ex, y: ey},
  ], {
    width: [o.w, o.w * 0.8, 0.3], color: o.color,
    alpha: o.alpha * (0.55 + 0.45 * o.grain),
    seed: o.seed, taperIn: 0.05, taperOut: 0.7, dry: 0.34, wet: 0.06, jitter: 0.14, smooth: true,
  });
}

/** 扇形松针：两排——外排长、内排短，叠出"团"的厚度。 */
function needleFan(g, tip, dir, size, o) {
  const {alpha = 0.62, color = INK_N, seed = 'needle'} = o;
  const baseA = dir < 0 ? Math.PI * 1.05 : -Math.PI * 0.05;
  const n = 9 + Math.floor(hashUnit(seed, 1, 2) * 5);
  // 暗底：一团很淡的墨，让针叶有厚度
  if (size > 10) {
    washBlob(g, {
      x: tip.x, y: tip.y - size * 0.10, rx: size * 0.85, ry: size * 0.55,
      rot: baseA * 0.1, seed: seed + ':mass', color, alpha: alpha * 0.24,
      layers: 1, rim: 0, edge: 0.15, blotches: 1, granulation: 0.1,
    });
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const a = baseA + (u - 0.5) * 1.6;
    const len = size * (0.68 + 0.58 * hashUnit(seed, i, 3));
    needle(g, tip.x + (hashUnit(seed, i, 4) - 0.5) * size * 0.2,
      tip.y + (hashUnit(seed, i, 5) - 0.5) * size * 0.16, a, len, {
        w: 1.25 + hashUnit(seed, i, 6) * 0.85,
        color, alpha, grain: hashUnit(seed, i, 7), seed: seed + ':n' + i,
      });
  }
  // 内排：短针，压在针根
  for (let i = 0; i < Math.max(3, n - 3); i++) {
    const u = (i + 0.5) / Math.max(3, n - 3);
    const a = baseA + (u - 0.5) * 1.25;
    needle(g, tip.x, tip.y + size * 0.05, a, size * (0.35 + 0.22 * hashUnit(seed, i, 8)), {
      w: 0.9, color, alpha: alpha * 0.72, grain: hashUnit(seed, i, 9), seed: seed + ':in' + i,
    });
  }
  dot(g, tip.x, tip.y + size * 0.04, size * 0.09, {
    color, alpha: alpha * 0.36, seed: seed + ':base', wet: 0.3,
  });
}

/**
 * 画一株松。
 * @param {object} spec {x,y,h,lean,seed}
 * @param {object} o {alpha, color, needleColor, needleScale, tiers}
 */
export function drawPine(g, spec, o = {}) {
  const {x, y, h, lean = 0, seed = 'pine'} = spec;
  const {
    alpha = 0.8, color = INK_N, needleColor = INK_Z,
    needleScale = 1, tiers = 0,
  } = o;
  const trunk = trunkLine(spec, 18);
  const wBase = Math.max(2.4, h * 0.038);
  const wTop = Math.max(0.6, h * 0.005);
  // 干：先赭石，再压重墨。
  stroke(g, trunk, {
    width: [wBase * 1.15, wBase * 0.86, wTop * 1.6], color: MINERAL.zheshi, alpha: alpha * 0.32,
    seed: seed + ':tw', taperIn: 0.01, taperOut: 0.2, wet: 0.25, smooth: true,
  });
  stroke(g, trunk, {
    width: [wBase, wBase * 0.64, wTop], color, alpha: alpha * 0.96,
    seed: seed + ':t', taperIn: 0.01, taperOut: 0.3, dry: 0.34, wet: 0.12, jitter: 0.16, smooth: true,
  });
  // 干上的鳞纹
  const scales = Math.max(5, Math.round(h / 26));
  for (let i = 0; i < scales; i++) {
    const t = 0.10 + i * (0.78 / scales);
    const p = trunk[Math.min(trunk.length - 1, Math.round(t * (trunk.length - 1)))];
    const dir = i % 2 === 0 ? 1 : -1;
    stroke(g, [
      {x: p.x - dir * wBase * 0.34, y: p.y},
      {x: p.x + dir * wBase * 0.40, y: p.y - wBase * 0.24},
    ], {
      width: [0.9, 0.5], color, alpha: alpha * 0.42, seed: seed + ':sc' + i,
      taperIn: 0.1, taperOut: 0.4, dry: 0.3,
    });
  }

  // 枝：从下往上，左右互生；每根枝再分一叉。
  const count = tiers || Math.max(6, Math.round(h / 20));
  for (let i = 0; i < count; i++) {
    const t = 0.20 + (i / Math.max(1, count - 1)) * 0.72;
    const p = trunk[Math.min(trunk.length - 1, Math.round(t * (trunk.length - 1)))];
    const dir = i % 2 === 0 ? 1 : -1;
    const len = h * (0.26 - Math.abs(t - 0.55) * 0.16) * (0.82 + hashUnit(seed, i, 8) * 0.34);
    const droop = t < 0.4 ? h * 0.02 : 0;
    const br = branchLine(p, dir, len, droop, seed + ':b' + i);
    stroke(g, br, {
      width: [wBase * 0.60, wBase * 0.38, wTop * 0.8], color, alpha: alpha * 0.88,
      seed: seed + ':br' + i, taperIn: 0.02, taperOut: 0.45, dry: 0.32, jitter: 0.14, smooth: true,
    });
    // 枝端
    const tip = br[2];
    const size = h * (0.115 + hashUnit(seed, i, 9) * 0.035) * needleScale;
    needleFan(g, tip, dir, size, {alpha: alpha * 0.92, color: needleColor, seed: seed + ':f' + i});
    // 枝中：分叉，一枝向上、一枝向外
    const mid = br[1];
    const subLen = len * 0.52;
    const sub = [
      mid,
      {x: mid.x + dir * subLen * 0.38, y: mid.y - subLen * 0.38},
      {x: mid.x + dir * subLen * 0.74, y: mid.y - subLen * 0.66},
    ];
    stroke(g, sub, {
      width: [wBase * 0.34, wBase * 0.20, wTop * 0.5], color, alpha: alpha * 0.6,
      seed: seed + ':sub' + i, taperIn: 0.05, taperOut: 0.5, dry: 0.34, smooth: true,
    });
    needleFan(g, sub[2], dir, size * 0.72, {alpha: alpha * 0.76, color: needleColor, seed: seed + ':fs' + i});
    // 枝中第二团
    needleFan(g, mid, dir, size * 0.62, {alpha: alpha * 0.62, color: needleColor, seed: seed + ':fm' + i});
  }
  // 树冠顶：四团，中间高、两侧低
  const top = trunk[trunk.length - 1];
  for (let i = 0; i < 4; i++) {
    const dir = i === 0 ? -1 : i === 3 ? 1 : (i === 1 ? -1 : 1);
    const dx = (i - 1.5) * h * 0.055;
    needleFan(g, {x: top.x + dx, y: top.y + Math.abs(i - 1.5) * h * 0.012}, dir,
      h * 0.075 * needleScale, {alpha: alpha * 0.76, color: needleColor, seed: seed + ':top' + i});
  }
  // 根
  if (h > 80) {
    for (let i = 0; i < 2; i++) {
      const dir = i === 0 ? -1 : 1;
      stroke(g, [
        {x: x, y: y + 1},
        {x: x + dir * h * 0.10, y: y + 3 + i * 2},
        {x: x + dir * h * 0.18, y: y + 1.5},
      ], {
        width: [wBase * 0.5, wBase * 0.32, 0.4], color, alpha: alpha * 0.4,
        seed: seed + ':root' + i, taperIn: 0.05, taperOut: 0.7, dry: 0.4, smooth: true,
      });
    }
  }
}

/** 小松（峰顶/石台/远坡）：三笔干、两团针。 */
export function drawPineMini(g, spec, o = {}) {
  const {x, y, h, seed = 'mini'} = spec;
  const {alpha = 0.62, color = INK_N} = o;
  stroke(g, [
    {x, y},
    {x: x + (hashUnit(seed, 1, 1) - 0.5) * h * 0.14, y: y - h * 0.55},
    {x: x + (hashUnit(seed, 1, 2) - 0.5) * h * 0.22, y: y - h},
  ], {
    width: [Math.max(1.2, h * 0.055), Math.max(0.8, h * 0.03), 0.35], color, alpha,
    seed: seed + ':t', taperIn: 0.02, taperOut: 0.5, dry: 0.34, jitter: 0.2, smooth: true,
  });
  for (let i = 0; i < 2; i++) {
    const yy = y - h * (0.45 + i * 0.28);
    const dir = i === 0 ? -1 : 1;
    const len = h * (0.34 - i * 0.05);
    stroke(g, [
      {x: x - dir * h * 0.03, y: yy},
      {x: x + dir * len * 0.55, y: yy - h * 0.06},
      {x: x + dir * len, y: yy - h * 0.03},
    ], {
      width: [Math.max(0.8, h * 0.028), Math.max(0.5, h * 0.018), 0.2], color, alpha: alpha * 0.9,
      seed: seed + ':b' + i, taperIn: 0.05, taperOut: 0.6, dry: 0.4,
    });
    for (let k = 0; k < 4; k++) {
      const u = (k + 0.5) / 4;
      const bx = x + dir * len * (0.55 + u * 0.42);
      const by = yy - h * (0.05 + u * 0.03);
      stroke(g, [{x: bx, y: by}, {x: bx + dir * h * 0.10, y: by - h * (0.08 + u * 0.05)}], {
        width: [Math.max(0.5, h * 0.014), 0.2], color, alpha: alpha * 0.7,
        seed: seed + ':n' + i + ':' + k, taperIn: 0.1, taperOut: 0.7,
      });
    }
  }
}

/** 贴地草：几撇，不画体积。 */
export function drawGrass(g, x, y, h, seed, o = {}) {
  const {alpha = 0.4, color = INK_N} = o;
  const n = 5 + Math.floor(hashUnit(seed, 1, 1) * 4);
  for (let i = 0; i < n; i++) {
    const dir = (i / Math.max(1, n - 1) - 0.5) * 2;
    const len = h * (0.45 + hashUnit(seed, i, 2) * 0.65);
    const bend = dir * len * (0.25 + hashUnit(seed, i, 3) * 0.3);
    stroke(g, [
      {x: x + dir * h * 0.18, y},
      {x: x + dir * h * 0.28 + bend * 0.4, y: y - len * 0.6},
      {x: x + dir * h * 0.22 + bend, y: y - len},
    ], {
      width: [Math.max(0.7, h * 0.055), Math.max(0.4, h * 0.032), 0.15], color,
      alpha: alpha * (0.55 + 0.45 * hashUnit(seed, i, 4)),
      seed: seed + ':g' + i, taperIn: 0.03, taperOut: 0.78, dry: 0.32, smooth: true,
    });
  }
}

/** 一丛芦苇（水边）：比草高，叶更直。 */
export function drawReed(g, x, y, h, seed, o = {}) {
  const {alpha = 0.45, color = INK_Z} = o;
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * h * 0.07;
    const tipX = x + dx + (hashUnit(seed, i, 1) - 0.5) * h * 0.16;
    stroke(g, [
      {x: x + dx * 0.4, y},
      {x: x + dx, y: y - h * 0.55},
      {x: tipX, y: y - h * (0.82 + hashUnit(seed, i, 2) * 0.18)},
    ], {
      width: [h * 0.035, h * 0.022, 0.2], color, alpha: alpha * (0.6 + 0.4 * hashUnit(seed, i, 3)),
      seed: seed + ':r' + i, taperIn: 0.03, taperOut: 0.7, dry: 0.3, smooth: true,
    });
  }
}

/** 一块低矮的岸边石：给前景压角。 */
export function drawBankRock(g, spec, o = {}) {
  const {x, y, w, h, seed = 'rock'} = spec;
  const {alpha = 0.55, color = INK_Z} = o;
  const pts = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rx = w * (0.42 + hashUnit(seed, i, 1) * 0.14);
    const ry = h * (0.40 + hashUnit(seed, i, 2) * 0.16);
    pts.push({x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry * 0.6});
  }
  g.save();
  smoothPath(g, pts, true);
  g.fillStyle = withAlpha(MINERAL.zheshi, alpha * 0.18);
  g.fill();
  g.restore();
  stroke(g, [...pts, pts[0]], {
    width: [2.4, 2.8, 2.0], color, alpha: alpha * 0.7,
    seed: seed + ':o', taperIn: 0, taperOut: 0, dry: 0.34, jitter: 0.22, closed: true,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 0.8 + 0.4;
    stroke(g, [
      {x: x + Math.cos(a) * w * 0.12, y: y + Math.sin(a) * h * 0.10},
      {x: x + Math.cos(a) * w * 0.36, y: y + Math.sin(a) * h * 0.30 + 3},
    ], {
      width: [1.4, 0.7, 0.2], color, alpha: alpha * 0.42,
      seed: seed + ':c' + i, taperIn: 0.05, taperOut: 0.6, dry: 0.4,
    });
  }
}

export default {drawPine, drawPineMini, drawGrass, drawReed, drawBankRock};
