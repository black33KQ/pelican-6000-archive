// S12 · 星月夜 —— 焰状丝柏（静态主干 + 每帧火舌）
//
// v2 重建。上一版是"七根绿色三角形 + 稀疏短杠"，读起来像一棵扁平的海带。
// 这一版把丝柏当成一团**向上卷的黑色火焰**：
//   * 一条中脊 + 一条锯齿状的外轮廓，形成连续的火体（不是 7 个独立三角）；
//   * 六条火舌从主干两侧窜出去，越靠上越细，形成多峰的火冠；
//   * 620 笔深绿厚涂在剪影内部按"向上、向内卷"的流线堆叠，
//     右缘（朝月一侧）压 90 笔灰绿高光，底部压 60 笔暖褐树皮；
//   * 每帧再叠 120 笔舌尖火舌：全局微风 + 骑手经过时的局部风，
//     骑手靠近时整棵树的火舌向左后方倒，并甩出十几粒绿屑。
// 颜色以 cyp0/cyp1 为主，只有边缘与舌尖用 cyp5/cyp6，
// 这样它在夜空里永远是一块"比夜更夜"的剪影。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, SEED, PLAN, CYP_TONES} from './palette.js';
import {
  clamp, clamp01, smoothstep01, lerp, TAU, quadAt, groundYAt,
} from './geo.js';
import {paintAt, paintAtShaded} from './strokes.js';
import {layerCache} from './cache.js';

const H = (salt, i, k) => hashUnit(SEED + '/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const CP = PLAN.cypress;

/** 中脊：从根部向上收，带一点 S 形摆动。 */
function spineX(y) {
  const u = clamp01((834 - y) / (834 - CP.tipY));
  return CP.baseX - 24 * u + 13 * Math.sin(u * 5.1 + 0.35) + 4 * Math.sin(u * 12 - 0.8);
}

/** 半宽：越往上越窄，叠 5 个锯齿。 */
function halfWidth(y) {
  const u = clamp01((834 - y) / (834 - CP.tipY));
  // 比上一版宽得多：中段仍然有 45–50 的实体，火舌只从实体边缘窜出去，
  // 这样整棵树是一团连续的火，而不是七片分开的叶子。
  const base = 82 * Math.pow(1 - u, 0.58) + 3.0;
  const serr = 0.78 + 0.30 * Math.abs(Math.sin(u * 17 + 0.7)) + 0.06 * Math.sin(u * 33 + 2.0);
  const wobble = 1 + 0.07 * Math.sin(u * 29 + 2.1);
  return Math.max(2, base * serr * wobble);
}

/** 主剪影：左右边缘各 64 个点。 */
function buildBody() {
  const left = [];
  const right = [];
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    const y = lerp(834, CP.tipY, u);
    const sx = spineX(y);
    const hw = halfWidth(y);
    left.push({x: sx - hw, y});
    right.push({x: sx + hw, y});
  }
  return {left, right};
}

const BODY = buildBody();

/** 六条火舌：base → tip，宽度从 base 收到 1.5。 */
const TONGUE_DEF = Object.freeze([
  {bx: 1138, by: 720, tx: 1104, ty: 520, w0: 28, bow: -30},
  {bx: 1142, by: 590, tx: 1116, ty: 352, w0: 24, bow: -22},
  {bx: 1150, by: 452, tx: 1138, ty: 212, w0: 18, bow: -12},
  {bx: 1168, by: 740, tx: 1156, ty: 42, w0: 36, bow: 16},
  {bx: 1210, by: 646, tx: 1250, ty: 442, w0: 26, bow: 24},
  {bx: 1206, by: 500, tx: 1234, ty: 292, w0: 21, bow: 18},
  {bx: 1198, by: 370, tx: 1216, ty: 172, w0: 15, bow: -6},
]);

function buildTongues() {
  return TONGUE_DEF.map((t) => {
    const p0 = {x: t.bx, y: t.by};
    const p1 = {x: t.tx, y: t.ty};
    const mx = (p0.x + p1.x) / 2;
    const my = (p0.y + p1.y) / 2;
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const pc = {x: mx - (dy / len) * t.bow, y: my + (dx / len) * t.bow};
    const pts = [];
    for (let i = 0; i <= 14; i++) pts.push(quadAt(p0, pc, p1, i / 14));
    return {...t, p0, p1, pc, pts};
  });
}

const TONGUES = buildTongues();

/** 主剪影：只加一条闭合路径。 */
function bodyPath(g) {
  g.moveTo(BODY.left[0].x, BODY.left[0].y);
  for (let i = 1; i < BODY.left.length; i++) g.lineTo(BODY.left[i].x, BODY.left[i].y);
  for (let i = BODY.right.length - 1; i >= 0; i--) g.lineTo(BODY.right[i].x, BODY.right[i].y);
  g.closePath();
}

/** 单条火舌：两端尖的火焰形，单独成一条闭合路径。 */
function tonguePath(g, t) {
  const n = t.pts.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const a = t.pts[Math.max(0, i - 1)];
    const b = t.pts[Math.min(n - 1, i + 1)];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const w = (t.w0 * Math.pow(1 - u, 0.62) + 0.6) * (u < 0.08 ? 0.6 + u * 5 : 1);
    left.push({x: t.pts[i].x + nx * w, y: t.pts[i].y + ny * w});
    right.push({x: t.pts[i].x - nx * w, y: t.pts[i].y - ny * w});
  }
  g.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) g.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
}

// ---------------------------------------------------------------------------
// 静态层笔触
// ---------------------------------------------------------------------------
function buildCoreStrokes() {
  const out = [];
  for (let i = 0; i < 780; i++) {
    const u = H('core', i, 0);
    const y = lerp(834, CP.tipY + 14, Math.pow(u, 0.88));
    const sx = spineX(y);
    const hw = halfWidth(y);
    const lateral = (H('core', i, 1) - 0.5) * 1.94;
    const x = sx + lateral * hw;
    const edge = Math.abs(lateral);
    const rightSide = lateral > 0;
    const sway = 0.34 * Math.sin(y * 0.024 + x * 0.012 + 0.7);
    const a = -Math.PI / 2 + sway + (H('core', i, 2) - 0.5) * 0.34;
    const l = 15 + 26 * H('core', i, 3);
    const w = 2.4 + 5.6 * H('core', i, 4);
    // 色阶：大部分是 cyp1/cyp2 的深绿，只有边缘和少数受光笔提亮
    const roll = H('core', i, 5);
    let tone;
    if (y > 792) tone = 0;
    else if (roll < 0.50) tone = 1;
    else if (roll < 0.78) tone = 2;
    else if (roll < 0.92) tone = 3;
    else tone = 4;
    let color = CYP_TONES[tone][Math.floor(H('core', i, 6) * 3)];
    let ridge = null;
    if (y > 792 && H('core', i, 7) > 0.55) color = H('core', i, 8) > 0.5 ? C.cypWarm : C.cypBark;
    if (edge > 0.74) {
      color = rightSide ? (H('core', i, 9) > 0.58 ? C.cyp5 : C.cyp4) : (H('core', i, 9) > 0.55 ? C.cyp3 : C.cyp2);
      ridge = rightSide && H('core', i, 10) > 0.55 ? C.cyp6 : null;
    } else if (H('core', i, 11) > 0.93) {
      ridge = C.cyp4;
    }
    out.push({x, y, a, l, w, color, ridge, al: 0.52 + 0.3 * H('core', i, 12)});
  }
  // 横向短笔：切断"竖条海带"的纹理，让树体像揉过的颜料
  for (let i = 0; i < 170; i++) {
    const u = H('cross', i, 0);
    const y = lerp(826, CP.tipY + 30, Math.pow(u, 0.85));
    const sx = spineX(y);
    const hw = halfWidth(y);
    const x = sx + (H('cross', i, 1) - 0.5) * 1.7 * hw;
    const a = -Math.PI / 2 + (H('cross', i, 2) > 0.5 ? 0.9 : -0.9) + (H('cross', i, 3) - 0.5) * 0.4;
    out.push({
      x, y, a, l: 8 + 16 * H('cross', i, 4), w: 1.8 + 2.8 * H('cross', i, 5),
      color: H('cross', i, 6) > 0.7 ? C.cyp2 : H('cross', i, 6) > 0.3 ? C.cyp1 : C.cyp0,
      ridge: H('cross', i, 7) > 0.82 ? C.cyp3 : null,
      al: 0.35 + 0.25 * H('cross', i, 8),
    });
  }
  return out;
}

const CORE = buildCoreStrokes();

function buildBark() {
  const out = [];
  for (let i = 0; i < 58; i++) {
    const x = CP.baseX - 58 + 116 * H('bark', i, 0);
    const y = 806 + 34 * H('bark', i, 1);
    out.push({
      x, y,
      a: -1.5 + (H('bark', i, 2) - 0.5) * 0.5,
      l: 10 + 24 * H('bark', i, 3),
      w: 3 + 4 * H('bark', i, 4),
      color: H('bark', i, 5) > 0.55 ? C.cypWarm : H('bark', i, 5) > 0.25 ? C.cypBark : C.cyp2,
      ridge: H('bark', i, 6) > 0.7 ? '#8A7248' : null,
      al: 0.5 + 0.3 * H('bark', i, 7),
    });
  }
  return out;
}

const BARK = buildBark();

/** 火舌内部的亮脊：让每一条火舌在深绿里读得出来。 */
function buildFlameRidges() {
  const out = [];
  for (let ti = 0; ti < TONGUES.length; ti++) {
    const t = TONGUES[ti];
    for (let i = 0; i < 16; i++) {
      const u = 0.06 + 0.9 * H('fridge', ti * 31 + i, 0);
      const idx = Math.round(u * 14);
      const p = t.pts[idx];
      const a = Math.atan2(t.pts[Math.min(14, idx + 1)].y - t.pts[Math.max(0, idx - 1)].y,
        t.pts[Math.min(14, idx + 1)].x - t.pts[Math.max(0, idx - 1)].x);
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      const w = t.w0 * Math.pow(1 - u, 0.62);
      const off = (H('fridge', ti * 31 + i, 1) - 0.5) * 1.3 * w;
      out.push({
        x: p.x + nx * off, y: p.y + ny * off, a: a + (H('fridge', ti * 31 + i, 2) - 0.5) * 0.3,
        l: 16 + 26 * H('fridge', ti * 31 + i, 3),
        w: 1.9 + 2.3 * H('fridge', ti * 31 + i, 4),
        color: u > 0.78 ? C.cyp6 : u > 0.52 ? C.cyp5 : C.cyp4,
        ridge: u > 0.7 && H('fridge', ti * 31 + i, 5) > 0.45 ? C.cyp6 : null,
        al: 0.34 + 0.3 * H('fridge', ti * 31 + i, 6),
      });
    }
  }
  // 主干里的三条内卷 S 脊
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 22; i++) {
      const u = 0.05 + 0.9 * (i / 21);
      const y = lerp(834, CP.tipY + 20, u);
      const sx = spineX(y);
      const hw = halfWidth(y);
      const x = sx + (k - 1) * hw * 0.42 + 5 * Math.sin(u * 7 + k * 2);
      out.push({
        x, y, a: -Math.PI / 2 + 0.3 * Math.sin(u * 9 + k), l: 14 + 18 * H('sridge', k * 30 + i, 0),
        w: 2.0 + 2.0 * H('sridge', k * 30 + i, 1),
        color: k === 1 ? C.cyp4 : C.cyp3,
        ridge: H('sridge', k * 30 + i, 2) > 0.6 ? C.cyp5 : null,
        al: 0.28 + 0.24 * H('sridge', k * 30 + i, 3),
      });
    }
  }
  // 根部的暖褐：树皮与地面反光
  for (let i = 0; i < 34; i++) {
    const u = H('rootwarm', i, 0);
    const y = 790 + 46 * H('rootwarm', i, 1);
    const x = CP.baseX - 62 + 124 * u;
    out.push({
      x, y, a: -1.4 + (H('rootwarm', i, 2) - 0.5) * 0.6, l: 9 + 20 * H('rootwarm', i, 3),
      w: 2.4 + 3.2 * H('rootwarm', i, 4),
      color: H('rootwarm', i, 5) > 0.6 ? C.cypWarm : H('rootwarm', i, 5) > 0.3 ? C.cypBark : C.cyp2,
      ridge: H('rootwarm', i, 6) > 0.7 ? '#8A7248' : null,
      al: 0.35 + 0.3 * H('rootwarm', i, 7),
    });
  }
  return out;
}

const FLAME_RIDGES = buildFlameRidges();

/** 静态丝柏：剪影 + 内部厚涂 + 右缘高光 + 火舌。 */
export function paintCypressBase(g) {
  // 主剪影单独填充；火舌也各自填充。不能用一条"并集路径" + nonzero：
  // 火舌与主干重叠处绕向相反时会被挖成洞，天空的光就会从树里穿过去。
  g.beginPath();
  bodyPath(g);
  g.fillStyle = '#08120B';
  g.fill();
  for (let ti = 0; ti < TONGUES.length; ti++) {
    g.beginPath();
    tonguePath(g, TONGUES[ti]);
    g.fillStyle = ti % 2 === 0 ? '#0A160E' : '#0D1A11';
    g.fill();
  }
  // 主干内部厚涂
  g.save();
  g.beginPath();
  bodyPath(g);
  g.clip();
  for (const s of CORE) paintAt(g, s.x, s.y, s.a, s.l, 2.2, s.w, s.color, s.ridge, s.al);
  for (const b of BARK) paintAt(g, b.x, b.y, b.a, b.l, 1.4, b.w, b.color, b.ridge, b.al);
  g.restore();
  // 每条火舌单独裁切，各自有内部厚涂
  for (const t of TONGUES) {
    g.save();
    g.beginPath();
    tonguePath(g, t);
    g.clip();
    for (let i = 0; i < 40; i++) {
      const u = 0.04 + 0.94 * H('tstroke', i, 0);
      const idx = Math.round(u * 14);
      const p = t.pts[idx];
      const a = Math.atan2(t.pts[Math.min(14, idx + 1)].y - t.pts[Math.max(0, idx - 1)].y,
        t.pts[Math.min(14, idx + 1)].x - t.pts[Math.max(0, idx - 1)].x);
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      const w = t.w0 * Math.pow(1 - u, 0.62);
      const off = (H('toff', i, 0) - 0.5) * 1.5 * w;
      const tone = u > 0.82 ? 3 : u > 0.55 ? 2 : 1;
      paintAt(g, p.x + nx * off, p.y + ny * off, a + (H('ta', i, 0) - 0.5) * 0.5,
        8 + 16 * H('tl', i, 0), 2.0, 2.2 + 2.8 * H('tw', i, 0),
        CYP_TONES[tone][Math.floor(H('tt', i, 0) * 3)],
        H('th', i, 0) > 0.8 ? C.cyp5 : null, 0.5 + 0.3 * H('ta2', i, 0));
    }
    g.restore();
  }
  // 火舌内部的亮脊：短笔，贴着舌脊；不裁切也不会飞出树体太远
  for (const q of FLAME_RIDGES) {
    paintAt(g, q.x, q.y, q.a, q.l, 1.6, q.w, q.color, q.ridge, q.al);
  }

  // 右缘（朝月）的外轮廓高光：不是线，是 90 笔贴着边的短笔
  for (let i = 0; i < 92; i++) {
    const u = H('edge', i, 0);
    const y = lerp(826, CP.tipY + 8, Math.pow(u, 0.9));
    const sx = spineX(y);
    const hw = halfWidth(y);
    const x = sx + hw - 1.5;
    paintAt(g, x, y, -1.45 + (H('edge', i, 1) - 0.5) * 0.5, 6 + 12 * H('edge', i, 2), 1.2,
      1.6 + 2.2 * H('edge', i, 3),
      H('edge', i, 4) > 0.55 ? C.cyp5 : H('edge', i, 4) > 0.25 ? C.cyp4 : C.cyp3,
      H('edge', i, 5) > 0.6 ? C.cyp6 : null, 0.35 + 0.4 * H('edge', i, 6));
  }
  // 树脚阴影：在台地上压几笔
  for (let i = 0; i < 22; i++) {
    const x = CP.baseX - 64 + 128 * H('shadow', i, 0);
    const y = groundYAt(CP.baseX) + 2 + 8 * H('shadow', i, 1);
    paintAt(g, x, y, 0.02 + (H('shadow', i, 2) - 0.5) * 0.2, 12 + 20 * H('shadow', i, 3), 1.2,
      2.2 + 2.0 * H('shadow', i, 4), i % 2 ? '#1B2A1E' : '#243322', null, 0.42);
  }
  // 月光在左：丝柏在坡上拖出的一道斜影
  for (let i = 0; i < 30; i++) {
    const u = i / 29;
    const x = CP.baseX - 10 - 108 * u;
    const y = groundYAt(CP.baseX) + 3 + 6 * u + 2 * Math.sin(u * 8);
    paintAt(g, x, y, -0.08 + (H('cshadow', i, 0) - 0.5) * 0.2, 10 + 16 * H('cshadow', i, 1), 1.4,
      3.0 + 3.4 * H('cshadow', i, 2), i % 3 === 0 ? '#1A2A1D' : '#243624', null,
      0.28 * (1 - u * 0.5));
  }
}

// ---------------------------------------------------------------------------
// 每帧火舌
// ---------------------------------------------------------------------------
function buildFlames() {
  const out = [];
  for (let ti = 0; ti < TONGUES.length; ti++) {
    for (let i = 0; i < 18; i++) {
      const u = 0.12 + 0.86 * H('flame', ti * 29 + i, 0);
      const idx = Math.round(u * 14);
      const p = TONGUES[ti].pts[idx];
      const a = Math.atan2(TONGUES[ti].pts[Math.min(14, idx + 1)].y - TONGUES[ti].pts[Math.max(0, idx - 1)].y,
        TONGUES[ti].pts[Math.min(14, idx + 1)].x - TONGUES[ti].pts[Math.max(0, idx - 1)].x);
      out.push({
        ti, u, x: p.x, y: p.y, a,
        l: 10 + 22 * H('flame', ti * 29 + i, 1),
        w: 2.0 + 3.2 * H('flame', ti * 29 + i, 2),
        side: H('flame', ti * 29 + i, 3) > 0.5 ? 1 : -1,
        ph: H('flame', ti * 29 + i, 4) * TAU,
        tone: u > 0.76 ? 4 : u > 0.5 ? 3 : 2,
        hi: H('flame', ti * 29 + i, 5) > 0.55,
      });
    }
  }
  // 冠顶的 24 笔：最高的几簇火焰
  for (let i = 0; i < 24; i++) {
    const x = 1124 + 70 * H('crown', i, 0);
    const y = 48 + 108 * H('crown', i, 1);
    out.push({
      ti: 3, u: 0.92, x, y, a: -1.5 + (H('crown', i, 2) - 0.5) * 0.4,
      l: 8 + 18 * H('crown', i, 3), w: 1.8 + 2.6 * H('crown', i, 4),
      side: H('crown', i, 5) > 0.5 ? 1 : -1, ph: H('crown', i, 6) * TAU,
      tone: H('crown', i, 7) > 0.5 ? 4 : 3, hi: H('crown', i, 8) > 0.4,
    });
  }
  return out;
}

const FLAMES = buildFlames();

/** 火冠外卷的三簇火舌：只画动态层，让丝柏的顶端"烧"起来。 */
function buildCurls() {
  const out = [];
  const bases = [
    {x: 1150, y: 52, dir: -0.8, n: 12},
    {x: 1128, y: 176, dir: -1.25, n: 10},
    {x: 1212, y: 238, dir: 1.05, n: 10},
  ];
  for (let b = 0; b < bases.length; b++) {
    for (let i = 0; i < bases[b].n; i++) {
      const u = i / bases[b].n;
      out.push({
        bx: bases[b].x, by: bases[b].y, dir: bases[b].dir,
        l: 10 + 26 * u, w: 1.8 + 2.4 * H('curl', b * 20 + i, 0),
        ph: H('curl', b * 20 + i, 1) * TAU,
        tone: u > 0.55 ? 4 : 3,
      });
    }
  }
  return out;
}

const CURLS = buildCurls();

/** 每帧火舌：全局风 + 骑手经过时的局部风，只作用于中上段。 */
export function drawCypressLive(g, ctx) {
  const lt = num(ctx.localT, 0);
  const rx = num(ctx.localX, 750);
  const wind = Math.exp(-(((rx - 1178) / 300) ** 2));
  const swayAmt = 22 * wind + 2.2;
  for (const f of FLAMES) {
    const nx = -Math.sin(f.a);
    const ny = Math.cos(f.a);
    const sway = (Math.sin(lt * 1.55 + f.u * 6.4 + f.ph) * swayAmt * 0.16 +
      wind * 30) * Math.pow(f.u, 1.5);
    const x = f.x + nx * f.side * 2.2 - sway;
    const y = f.y + ny * f.side * 2.2 - sway * 0.16;
    const a = f.a + f.side * 0.18 + sway * 0.006;
    paintAt(g, x, y, a, f.l, 2.2, f.w, CYP_TONES[f.tone][f.side > 0 ? 1 : 0],
      f.hi ? C.cyp6 : null, 0.52 + 0.3 * Math.sin(f.ph + lt * 0.7) ** 2);
  }
  // 火冠外卷：三簇短火舌，随微风左右舔舐
  for (const c of CURLS) {
    const sway = Math.sin(lt * 1.7 + c.ph) * (2.2 + wind * 12);
    const a = c.dir + sway * 0.012;
    paintAt(g, c.bx + Math.cos(a) * c.l * 0.5, c.by + Math.sin(a) * c.l * 0.5, a,
      c.l, 2.4, c.w, CYP_TONES[c.tone][1], c.tone > 3 ? C.cyp6 : null,
      0.42 + 0.25 * Math.sin(c.ph + lt) ** 2);
  }
  // 风卷起的绿屑
  if (wind > 0.16) {
    for (let i = 0; i < 14; i++) {
      const t = ((lt * 0.85 + i * 0.137) % 1);
      const ph = H('fly', i, 0) * TAU;
      const x = 1120 - t * 190 + Math.sin(ph + t * 5) * 20;
      const y = 120 + 560 * H('fly', i, 1) - t * 80;
      const a = -2.5 + Math.sin(ph + t * 4) * 0.6;
      paintAt(g, x, y, a, 7 + 12 * H('fly', i, 2), 2, 1.7 + 1.6 * H('fly', i, 3),
        i % 3 === 0 ? C.cyp5 : C.cyp4, i % 4 === 0 ? C.cyp6 : null,
        0.5 * wind * (1 - t * 0.6));
    }
  }
}

export const cypressStats = Object.freeze({tongues: TONGUES.length, core: CORE.length, flames: FLAMES.length});

export default {paintCypressBase, drawCypressLive};