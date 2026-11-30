// S09 · 本块自己的墨法笔：把共用工具包的「湿笔淡墨」再往八大山人推一步。
//
// 共用 kit 的 washPoly() 是"淡墨罩染"的渐变，适合远山/雾气；八大山人的墨是
// 一块块压得住纸的黑。所以本文件只做四件事：
//   inkMass()    —— 硬边实心墨块（受光方向可控 + 积墨池 + 颗粒 + 飞白缺口）
//   inkStroke()  —— 实心提按笔（不拆成多根平行细线；飞白由单独的 accent 笔负责）
//   edgeFlicks() —— 用纸色从墨块边缘"咬"出缺口
//   paperVeins() —— 纸色叶脉（叶是墨，脉是纸）
// 所有函数只依赖传入的 seed 与几何，纯函数、无状态。
import {smoothPath, bboxOf, clamp} from '../../kit/ink/geometry.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {PAPER} from './palette.js';

/**
 * 硬边实心墨块。
 * lightDir = 光来的方向（单位向量，默认左上），gradient 从受光侧 0.62α 压到背光侧 α。
 * @param {CanvasRenderingContext2D} g
 * @param {Array<{x,y}>} poly
 */
export function inkMass(g, poly, opts = {}) {
  if (!poly || poly.length < 3) return null;
  const bb = bboxOf(poly);
  const {
    color, alpha = 0.92, seed = 'mass', pools = 3, granulation = 0.55,
    paper = PAPER.base, voids = 2, edge = true,
    lightDir = {x: -0.8, y: -0.6}, light = 0.55,
  } = opts;
  const halfW = Math.max(1, bb.w / 2);
  const halfH = Math.max(1, bb.h / 2);

  g.save();
  smoothPath(g, poly, true);
  g.clip();
  // 1) 大面积：沿受光方向从浅到深，硬边由 clip 负责
  const c0 = {x: bb.x + bb.w / 2 + lightDir.x * halfW, y: bb.y + bb.h / 2 + lightDir.y * halfH};
  const c1 = {x: bb.x + bb.w / 2 - lightDir.x * halfW, y: bb.y + bb.h / 2 - lightDir.y * halfH};
  const grad = g.createLinearGradient(c0.x, c0.y, c1.x, c1.y);
  grad.addColorStop(0, withAlpha(color, alpha * light));
  grad.addColorStop(0.55, withAlpha(color, alpha * (0.82 + 0.1 * (1 - light))));
  grad.addColorStop(1, withAlpha(color, alpha));
  g.fillStyle = grad;
  g.fillRect(bb.x - 2, bb.y - 2, bb.w + 4, bb.h + 4);
  // 2) 积墨池：背光侧 2–4 团更深的墨
  for (let i = 0; i < pools; i++) {
    const t = hashUnit(seed, i, 81);
    const px = bb.x + bb.w * (0.15 + 0.7 * hashUnit(seed, i, 82));
    const py = bb.y + bb.h * (0.15 + 0.7 * hashUnit(seed, i, 83));
    const pr = Math.max(bb.w, bb.h) * (0.14 + 0.2 * t);
    const pool = g.createRadialGradient(px, py, 0, px, py, pr);
    pool.addColorStop(0, withAlpha(color, alpha * (0.16 + 0.14 * t)));
    pool.addColorStop(0.65, withAlpha(color, alpha * 0.06));
    pool.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = pool;
    g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // 3) 纸口飞白：1–3 条极窄的纸色干笔，只在墨块内部
  const vcount = Math.max(0, voids | 0);
  for (let i = 0; i < vcount; i++) {
    const a = hashUnit(seed, i, 91) * Math.PI * 2;
    const cx = bb.x + bb.w * (0.2 + 0.6 * hashUnit(seed, i, 92));
    const cy = bb.y + bb.h * (0.2 + 0.6 * hashUnit(seed, i, 93));
    const len = Math.max(bb.w, bb.h) * (0.2 + 0.25 * hashUnit(seed, i, 94));
    stroke(g, [
      {x: cx - Math.cos(a) * len * 0.5, y: cy - Math.sin(a) * len * 0.35},
      {x: cx, y: cy},
      {x: cx + Math.cos(a) * len * 0.55, y: cy + Math.sin(a) * len * 0.4},
    ], {
      width: Math.max(1.2, Math.min(5, Math.max(bb.w, bb.h) * 0.02)),
      color: paper, alpha: 0.32 + 0.3 * hashUnit(seed, i, 95),
      seed: seed + ':v' + i, taperIn: 0.2, taperOut: 0.55, dry: 0.7, jitter: 0.3,
    });
  }
  // 4) 颗粒：很少、很淡，只在墨块里（不能变成噪点）
  const count = Math.round(clamp(bb.w * bb.h * 0.006, 12, 220));
  for (let i = 0; i < count; i++) {
    const x = bb.x + bb.w * hashUnit(seed, i, 11);
    const y = bb.y + bb.h * hashUnit(seed, i, 12);
    const r = 0.3 + 1.1 * hashUnit(seed, i, 13);
    dot(g, x, y, r, {
      color, alpha: alpha * granulation * (0.05 + 0.09 * hashUnit(seed, i, 14)),
      seed: seed + ':g' + i, ring: 0, squash: 0.8,
    });
  }
  g.restore();

  // 5) 靠背光侧压一道边缘：让墨块的轮廓"咬"住纸（不是投影，是重按）
  if (edge) {
    const n = poly.length;
    const start = Math.floor(hashUnit(seed, 6, 41) * n);
    const span = Math.max(5, Math.round(n * 0.45));
    const loop = [];
    for (let i = 0; i <= span; i++) loop.push(poly[(start + i) % n]);
    g.save();
    smoothPath(g, poly, true);
    g.clip();
    stroke(g, loop, {
      width: clamp(Math.max(bb.w, bb.h) * 0.035, 2.5, 9),
      color, alpha: alpha * 0.5, seed: seed + ':tide',
      taperIn: 0.08, taperOut: 0.3, dry: 0, wet: 0.1, jitter: 0.2,
    });
    g.restore();
  }
  return {x: bb.x, y: bb.y, w: bb.w, h: bb.h};
}

/** 实心提按笔：dry 0（一条实带 + 圆头），靠 press / width 做书写感。 */
export function inkStroke(g, pts, opts = {}) {
  return stroke(g, pts, {
    dry: 0, wet: opts.wet ?? 0.12, jitter: 0.12, taperIn: 0.03, taperOut: 0.18,
    ...opts,
  });
}

/** 飞白：单独一条干笔，只在需要"枯"的地方出现（宽 8 以上才好看）。 */
export function flyingWhite(g, pts, opts = {}) {
  return stroke(g, pts, {
    dry: 0.55, wet: 0.05, jitter: 0.2, taperIn: 0.05, taperOut: 0.55,
    ...opts,
  });
}

/**
 * 纸口/飞白缺口：用纸色从墨块边缘向里（或向外）咬几口。
 * 只画 2–4 笔、每笔很短——多了就变成"白色装饰"。
 */
export function edgeFlicks(g, poly, opts = {}) {
  const {
    seed = 'flick', paper = PAPER.base, count = 3, len = 12,
    width = 5, alpha = 0.7, inward = true, from = 0.15, to = 0.85,
  } = opts;
  const n = poly.length;
  for (let i = 0; i < count; i++) {
    const k = Math.floor((from + (to - from) * ((i + 0.5) / count)) * n) % n;
    const p = poly[k];
    const q = poly[(k + 1) % n];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -(dy / d) * (inward ? 1 : -1);
    const ny = (dx / d) * (inward ? 1 : -1);
    const l = len * (0.6 + 0.8 * hashUnit(seed, i, 1));
    stroke(g, [
      {x: p.x - (dx / d) * 2, y: p.y - (dy / d) * 2},
      {x: p.x + nx * l * 0.5, y: p.y + ny * l * 0.5},
      {x: p.x + nx * l, y: p.y + ny * l},
    ], {
      width: width * (0.6 + 0.6 * hashUnit(seed, i, 2)), color: paper,
      alpha: alpha * (0.55 + 0.45 * hashUnit(seed, i, 3)),
      seed: seed + ':f' + i, taperIn: 0.1, taperOut: 0.65, dry: 0.6, jitter: 0.3,
    });
  }
}

/**
 * 叶脉：从叶背连接点放射的纸色细笔（让墨块里透出叶的结构）。
 * 用纸色而不是深色，是八大山人湿叶的常见处理：脉是纸，叶是墨。
 */
export function paperVeins(g, joint, spec = {}) {
  const {
    seed = 'vein', count = 10, a0 = -2.6, a1 = 0.5, r = 120, squash = 0.62,
    width = 3.2, alpha = 0.42, paper = PAPER.base, bend = 4,
  } = spec;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const ang = a0 + (a1 - a0) * u;
    const rr = r * (0.78 + 0.26 * hashUnit(seed, i, 1));
    const mid = {
      x: joint.x + Math.cos(ang) * rr * 0.52 + Math.sin(ang) * bend,
      y: joint.y + Math.sin(ang) * rr * 0.52 * squash - bend * 0.5,
    };
    const end = {
      x: joint.x + Math.cos(ang) * rr,
      y: joint.y + Math.sin(ang) * rr * squash,
    };
    stroke(g, [joint, mid, end], {
      width: (t) => width * (0.5 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 0.92))),
      color: paper, alpha: alpha * (0.7 + 0.3 * hashUnit(seed, i, 2)),
      seed: seed + ':' + i, taperIn: 0.05, taperOut: 0.55, dry: 0.55, jitter: 0.24,
      smooth: true,
    });
  }
}

/** 墨线松烟点（苔点/落墨点）。 */
export function speck(g, x, y, r, opts = {}) {
  return dot(g, x, y, r, {ring: 0.12, squash: 0.82, wet: 0.22, ...opts});
}

export {clamp, withAlpha};
export default {inkMass, inkStroke, flyingWhite, edgeFlicks, paperVeins, speck};
