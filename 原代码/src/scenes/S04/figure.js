// S04 · 唐代白描 —— 仕女行列（本块的主角配角）。
//
// 每一位仕女都用一套"归一化骨骼"描述：原点在两脚之间的地面上，y 向下，身高 = 1.0。
// 绘制时统一乘 h 换成版块单位——**必须在版块单位里下笔**，因为 F5 的笔有
// minWidth/ribbon 下限（0.35/0.12 单位），在缩放上下文里会被放大成一坨墨。
//
// 五官比例（归一化，y 为负向上）：
//   -1.000 头顶（高髻再高 0.09）  -0.930 眉  -0.915 眼  -0.893 鼻端  -0.872 唇
//   -0.858 下颌  -0.800 肩  -0.750 胸  -0.638 高腰束带  -0.560 胯  -0.024 裙摆
//
// 动作全部是 localT 与骑手 localX 的纯函数：
//   turn  = 风到 + 骑手到 → 转头（每个位置延迟不同，于是成"转头波"）
//   fanUp = 风强过阈 → 举团扇遮面
//   wind  → 披帛、裙裾、步摇
import {INK} from './palette.js';
import {
  TAU, clamp01, lerp, line, outline, ring, arc, dab, solid, streamer, gust01,
  PRESS_LANCE, PRESS_SILK, PRESS_IRON,
} from './geo.js';
import {LADIES} from './composition.js';

/** 归一化笔宽（乘 h 变成版块单位）。 */
const W = Object.freeze({
  contour: 0.0105,
  fold: 0.0062,
  fine: 0.0058,
  hair: 0.0082,
  sash: 0.0082,
});

/** 一位仕女在某一帧的姿态（纯函数：localT + 骑手 localX）。 */
export function ladyPose(spec, localT, riderLocalX) {
  const wind = gust01(localT, spec.x);
  const near = clamp01((riderLocalX - spec.x + 210) / 300);
  const nearEase = near * near * (3 - 2 * near);
  const turn = clamp01(0.62 * wind + 0.55 * nearEase);
  const gate = clamp01((wind - 0.4) / 0.34);
  const fanUp = gate * gate * (3 - 2 * gate);
  const bob = Math.sin(localT * 1.6 + spec.phase) * 0.0035 * (0.4 + wind);
  return {wind, turn, fanUp, bob, lean: wind * 0.024 + nearEase * 0.012};
}

/**
 * 画笔适配器：把所有"归一化坐标 + 归一化笔宽"翻译成版块单位的 draw 调用。
 * 这是本文件唯一碰 canvas 的地方，helper 函数只产出归一化的点列。
 */
function brush(g, spec, lean) {
  const k = spec.h;
  const ca = Math.cos(lean);
  const sa = Math.sin(lean);
  const P = (x, y) => ({x: spec.x + (x * ca - y * sa) * k, y: spec.y + (x * sa + y * ca) * k});
  const PP = (pts) => pts.map((p) => P(p.x, p.y));
  return {
    k,
    P,
    PP,
    ln(pts, o = {}) {
      return line(g, PP(pts), {...o, w: (o.w ?? W.fold) * k});
    },
    out(pts, o = {}) {
      return outline(g, PP(pts), {...o, w: (o.w ?? W.contour) * k});
    },
    ringp(cx, cy, r, o = {}) {
      const c = P(cx, cy);
      return ring(g, c.x, c.y, r * k, {...o, w: (o.w ?? W.contour) * k});
    },
    arcp(cx, cy, r, a0, a1, o = {}) {
      const c = P(cx, cy);
      return arc(g, c.x, c.y, r * k, a0, a1, {...o, w: (o.w ?? W.fine) * k, steps: o.steps});
    },
    dabp(x, y, r, o = {}) {
      const c = P(x, y);
      return dab(g, c.x, c.y, r * k, o);
    },
    solidp(pts, o = {}) {
      return solid(g, PP(pts), o);
    },
  };
}

// ---------------------------------------------------------------------------
// 裙
// ---------------------------------------------------------------------------

function skirt(B, spec, pose) {
  const sway = pose.wind * 0.03;
  const hemY = -0.022;
  const flare = spec.maid ? 0.16 : 0.196;
  // 钟形裙：腰窄、摆宽，迎风侧（右）被压得略收，背风侧（左）扬起。
  const left = [
    {x: -0.07, y: -0.645},
    {x: -0.104, y: -0.52},
    {x: -0.132, y: -0.38},
    {x: -flare * 0.92, y: -0.2},
    {x: -flare - sway * 0.6, y: hemY},
  ];
  const right = [
    {x: 0.07, y: -0.645},
    {x: 0.1, y: -0.52},
    {x: 0.122 - sway * 0.4, y: -0.38},
    {x: flare * 0.9 - sway * 0.9, y: -0.2},
    {x: flare * 0.94 - sway * 1.3, y: hemY},
  ];
  const hem = [
    {x: -flare - sway * 0.6, y: hemY},
    {x: -flare * 0.45, y: hemY + 0.014},
    {x: 0.004, y: hemY + 0.018},
    {x: flare * 0.48, y: hemY + 0.012},
    {x: flare * 0.94 - sway * 1.3, y: hemY},
  ];
  B.ln(left, {w: W.contour, tone: INK.nong, a: 0.88, seed: spec.seed + ':sl', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.05, step: 4});
  B.ln(right, {w: W.contour, tone: INK.nong, a: 0.78, seed: spec.seed + ':sr', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.05, step: 4});
  B.ln(hem, {w: W.contour * 0.95, tone: INK.nong, a: 0.72, seed: spec.seed + ':hem', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.05, step: 4});
  // 裙门：正中的两道竖线（唐裙前后各有裙门，是最好认的结构线）。
  for (let i = 0; i < 2; i++) {
    const dx = (i === 0 ? -0.012 : 0.014) + sweep(Math.sin(spec.phase) * 0.004, pose);
    B.ln([{x: dx, y: -0.62}, {x: dx - 0.004, y: -0.4}, {x: dx + 0.002, y: -0.2}, {x: dx - 0.002, y: hemY + 0.01}], {
      w: W.fold * 0.9, tone: INK.zhong, a: 0.4, seed: spec.seed + ':panel' + i, taperIn: 0.1, taperOut: 0.3,
    });
  }
  // 裙褶：从腰散到摆的弧，迎风侧更密。
  const folds = spec.maid ? 8 : 12;
  for (let i = 0; i < folds; i++) {
    const tt = (i + 0.5) / folds;
    const x0 = lerp(-0.062, 0.062, tt);
    const x1 = lerp(-flare, flare * 0.94, tt) - sway * (0.2 + tt * 0.7);
    const bow = (tt - 0.5) * 0.06 + Math.sin(tt * 5.1 + spec.phase) * 0.006;
    B.ln([
      {x: x0, y: -0.63},
      {x: lerp(x0, x1, 0.42) + bow, y: -0.42},
      {x: lerp(x0, x1, 0.78) + bow * 0.4, y: -0.2},
      {x: x1, y: hemY + 0.005},
    ], {
      tone: i % 3 === 0 ? INK.zhong : INK.dan,
      a: 0.3 + (i % 3 === 0 ? 0.18 : 0),
      seed: spec.seed + ':f' + i,
      taperIn: 0.1,
      taperOut: 0.45,
    });
  }
  // 裙摆上的风势线：三笔向右横扫的短弧。
  for (let i = 0; i < 3; i++) {
    const y = hemY - 0.022 - i * 0.02;
    B.ln([
      {x: -flare * 0.85 + i * 0.03, y},
      {x: -0.04 + i * 0.05, y: y + 0.01},
      {x: flare * 0.7 + i * 0.06 - sway, y: y + 0.002},
    ], {w: W.fold * 0.8, a: 0.18 + pose.wind * 0.14, seed: spec.seed + ':w' + i});
  }
  // 履：裙摆下露出的两只小尖头鞋。
  for (let i = 0; i < 2; i++) {
    const fx = i === 0 ? -0.062 : 0.03;
    B.out([
      {x: fx - 0.02, y: -0.004},
      {x: fx, y: -0.026},
      {x: fx + 0.03, y: -0.012},
      {x: fx + 0.022, y: 0.0},
      {x: fx - 0.016, y: 0.001},
    ], {w: W.fine * 1.15, tone: INK.zhong, a: 0.5, seed: spec.seed + ':shoe' + i, jitter: 0.05, minScale: 0.5});
  }
}

/** 迎风的一点点整体偏移（让 12 个褶子不是死板对称）。 */
function sweep(v, pose) {
  return v + pose.wind * 0.004;
}

// ---------------------------------------------------------------------------
// 襦（短上衣）与束带
// ---------------------------------------------------------------------------

const PRESS_BAR_FIG = Object.freeze([
  {t: 0, k: 0.7},
  {t: 0.06, k: 1.15},
  {t: 0.5, k: 0.85},
  {t: 0.94, k: 1.1},
  {t: 1, k: 0.6},
]);

function robe(B, spec) {
  const sh = spec.maid ? 0.078 : 0.088;
  // 肩线：从左肩过颈后到右肩。
  B.ln([
    {x: -sh, y: -0.792},
    {x: -sh * 0.5, y: -0.818},
    {x: 0, y: -0.822},
    {x: sh * 0.5, y: -0.815},
    {x: sh, y: -0.788},
  ], {w: W.contour, tone: INK.nong, a: 0.8, seed: spec.seed + ':sh', press: PRESS_LANCE, taperIn: 0.06, taperOut: 0.06, step: 4});
  // 襦的侧缝：从腋下收到高腰（短襦只到胸下）。
  for (const sx of [-1, 1]) {
    B.ln([
      {x: sx * sh * 0.94, y: -0.79},
      {x: sx * 0.076, y: -0.72},
      {x: sx * 0.068, y: -0.655},
    ], {w: W.contour * 0.75, tone: INK.nong, a: 0.6, seed: spec.seed + ':seam' + sx, press: PRESS_LANCE, taperIn: 0.06, taperOut: 0.2, step: 4});
  }
  // 高腰束带。
  B.ln([
    {x: -0.072, y: -0.652},
    {x: 0, y: -0.638},
    {x: 0.072, y: -0.65},
  ], {w: W.contour * 1.05, tone: INK.nong, a: 0.82, seed: spec.seed + ':belt', press: PRESS_BAR_FIG, taperIn: 0.08, taperOut: 0.08, step: 4});
  // 束带的结与两条垂带。
  B.out([
    {x: 0.004, y: -0.645},
    {x: 0.024, y: -0.632},
    {x: 0.02, y: -0.612},
    {x: 0.0, y: -0.622},
  ], {w: W.fine * 0.9, tone: INK.zhong, a: 0.55, seed: spec.seed + ':knot', jitter: 0.08, minScale: 0.5});
  B.ln([{x: 0.014, y: -0.622}, {x: 0.03, y: -0.58}, {x: 0.016, y: -0.54}], {
    w: W.fold, tone: INK.zhong, a: 0.55, seed: spec.seed + ':knotTail', press: PRESS_LANCE, taperIn: 0.1, taperOut: 0.7,
  });
  // 交领：右衽压左衽（唐制）。
  B.ln([{x: -sh * 0.56, y: -0.815}, {x: -0.014, y: -0.7}, {x: 0.018, y: -0.662}], {
    w: W.fold * 1.3, tone: INK.zhong, a: 0.72, seed: spec.seed + ':colL', press: PRESS_LANCE, taperIn: 0.1, taperOut: 0.35,
  });
  B.ln([{x: sh * 0.54, y: -0.81}, {x: 0.028, y: -0.706}, {x: 0.026, y: -0.662}], {
    w: W.fold * 1.3, tone: INK.zhong, a: 0.5, seed: spec.seed + ':colR', press: PRESS_LANCE, taperIn: 0.1, taperOut: 0.35,
  });
  // 帔（披在肩上的宽帛）：贴着肩背走一道，胸前再压一道。
  B.ln([
    {x: -sh * 1.02, y: -0.783},
    {x: -sh * 0.4, y: -0.812},
    {x: 0.02, y: -0.808},
    {x: sh * 0.86, y: -0.782},
  ], {w: W.sash * 1.1, tone: INK.zhong, a: 0.55, seed: spec.seed + ':pei', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.15, step: 4});
  B.ln([
    {x: -sh * 1.02, y: -0.766},
    {x: -sh * 0.4, y: -0.795},
    {x: 0.02, y: -0.791},
    {x: sh * 0.86, y: -0.765},
  ], {w: W.sash * 0.8, tone: INK.dan, a: 0.42, seed: spec.seed + ':pei2', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.15, step: 4});
  // 胸前衣纹三笔。
  for (let i = 0; i < 3; i++) {
    B.ln([
      {x: -0.05 + i * 0.012, y: -0.79 + i * 0.006},
      {x: -0.03 + i * 0.014, y: -0.75 + i * 0.004},
      {x: -0.012 + i * 0.012, y: -0.71 + i * 0.004},
    ], {a: 0.28, seed: spec.seed + ':chest' + i});
  }
}

// ---------------------------------------------------------------------------
// 手臂与手
// ---------------------------------------------------------------------------

function hand(B, x, y, ang, seed, a) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const p = (dx, dy) => ({x: x + dx * c - dy * s, y: y + dx * s + dy * c});
  B.out([p(-0.011, -0.006), p(0.002, -0.011), p(0.013, -0.004), p(0.01, 0.008), p(-0.004, 0.009), p(-0.012, 0.003)], {
    w: W.fine, tone: INK.zhong, a, seed: seed + ':h', jitter: 0.06, minScale: 0.5,
  });
  B.ln([p(0.004, -0.008), p(0.006, 0.002)], {w: W.fine * 0.7, tone: INK.zhong, a: a * 0.6, seed: seed + ':hf', taperIn: 0.2, taperOut: 0.3});
}

/** 一只手臂：肩→肘→腕，宽袖从肘垂下；u = 抬手插值。 */
function arm(B, o) {
  const elbow = {x: lerp(o.elbows[0].x, o.elbows[1].x, o.u), y: lerp(o.elbows[0].y, o.elbows[1].y, o.u)};
  const wrist = {x: lerp(o.hands[0].x, o.hands[1].x, o.u), y: lerp(o.hands[0].y, o.hands[1].y, o.u)};
  const far = o.far;
  const a = o.a ?? 0.8;
  B.ln([o.shoulder, elbow, wrist], {
    w: W.contour * 0.92, tone: far ? INK.dan : INK.nong, a: far ? a * 0.7 : a,
    seed: o.seed + ':arm', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.08, step: 4,
  });
  const drop = far ? 0.1 : 0.13;
  const sleeve = [
    elbow,
    {x: elbow.x - 0.042 + (wrist.x - elbow.x) * 0.25, y: elbow.y + drop * 0.62},
    {x: wrist.x - 0.03, y: wrist.y + drop},
    {x: wrist.x + 0.02, y: wrist.y + drop * 0.62},
    wrist,
  ];
  B.ln(sleeve, {
    w: W.contour * 0.8, tone: far ? INK.dan : INK.zhong, a: far ? a * 0.55 : a * 0.72,
    seed: o.seed + ':sleeve', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.1, step: 4,
  });
  for (let i = 0; i < 2; i++) {
    B.ln([
      {x: lerp(elbow.x, wrist.x, 0.3) + i * 0.008, y: lerp(elbow.y, wrist.y, 0.3) + 0.028},
      {x: lerp(elbow.x, wrist.x, 0.6) + i * 0.01, y: lerp(elbow.y, wrist.y, 0.6) + 0.042},
      {x: lerp(elbow.x, wrist.x, 0.9) + i * 0.008, y: lerp(elbow.y, wrist.y, 0.9) + 0.028},
    ], {a: far ? 0.2 : 0.32, seed: o.seed + ':sl' + i});
  }
  return wrist;
}

// ---------------------------------------------------------------------------
// 头 / 发 / 五官
// ---------------------------------------------------------------------------

function head(B, spec, pose) {
  const turn = pose.turn;
  const hx = turn * 0.014;
  const rot = turn * 0.34;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const neckY = -0.845;
  const P = (x, y) => ({x: hx + x * c - (y - neckY) * s, y: neckY + x * s + (y - neckY) * c});

  // 颈
  B.ln([P(-0.014, -0.818), P(-0.016, -0.842), P(-0.012, -0.86)], {w: W.fine, tone: INK.zhong, a: 0.68, seed: spec.seed + ':nkL', press: PRESS_SILK, taperIn: 0.1, taperOut: 0.2});
  B.ln([P(0.016, -0.816), P(0.018, -0.842), P(0.012, -0.862)], {w: W.fine, tone: INK.zhong, a: 0.5, seed: spec.seed + ':nkR', press: PRESS_SILK, taperIn: 0.1, taperOut: 0.2});

  // 脸：鹅蛋
  B.out([
    P(-0.030, -0.905), P(-0.034, -0.884), P(-0.026, -0.867), P(0.000, -0.856),
    P(0.028, -0.866), P(0.036, -0.886), P(0.032, -0.906), P(0.000, -0.932),
  ], {w: W.contour * 0.8, tone: INK.nong, a: 0.8, seed: spec.seed + ':face', jitter: 0.03, minScale: 0.55});

  // 五官
  for (const sx of [-1, 1]) {
    const ex = sx * 0.017 + turn * 0.012;
    const b = P(ex, -0.921);
    B.ln([P(ex - sx * 0.008, -0.922), {x: b.x, y: b.y - 0.002}, P(ex + sx * 0.007, -0.9215)], {
      w: W.fine * 0.8, tone: INK.nong, a: 0.66, seed: spec.seed + ':brow' + sx, taperIn: 0.25, taperOut: 0.45,
    });
    const e = P(ex, -0.908);
    B.ln([{x: e.x - 0.008, y: e.y}, {x: e.x - 0.002, y: e.y - 0.004}, {x: e.x + 0.008, y: e.y + 0.001}], {
      w: W.fine * 1.15, tone: INK.jiao, a: 0.78, seed: spec.seed + ':eye' + sx, taperIn: 0.2, taperOut: 0.35,
    });
    B.dabp(ex + 0.001, -0.9085, 0.0034, {tone: INK.jiao, a: 0.85, seed: spec.seed + ':pupil' + sx, squash: 0.9, ring: 0});
  }
  B.ln([P(-0.004, -0.908), P(0.002, -0.893), P(-0.006, -0.891)], {
    w: W.fine * 0.9, tone: INK.zhong, a: 0.55, seed: spec.seed + ':nose', taperIn: 0.2, taperOut: 0.4,
  });
  B.ln([P(-0.008, -0.874), P(0.000, -0.871), P(0.008, -0.874)], {
    w: W.fine * 1.2, tone: INK.zhong, a: 0.68, seed: spec.seed + ':lip', taperIn: 0.25, taperOut: 0.3,
  });
  if (!spec.maid) {
    B.dabp(turn * 0.005, -0.941, 0.005, {tone: INK.jiao, a: 0.55, seed: spec.seed + ':dian', squash: 1.1, ring: 0.7});
  }
  B.arcp(0.030, -0.9, 0.009, -1.1, 1.1, {w: W.fine * 0.8, tone: INK.zhong, a: 0.4, seed: spec.seed + ':ear', jitter: 0.2, steps: 8});

  // 头发：实心浓墨（白描里唯一允许的"面"）。
  const hair = [
    P(-0.036, -0.9), P(-0.04, -0.928), P(-0.03, -0.958), P(-0.008, -0.972),
    P(0.018, -0.968), P(0.036, -0.944), P(0.038, -0.916),
    P(0.03, -0.928), P(0.012, -0.938), P(-0.012, -0.936), P(-0.03, -0.922),
  ];
  B.solidp(hair, {tone: INK.nong, a: 0.93});
  B.out(hair, {w: W.hair * 0.8, tone: INK.jiao, a: 0.5, seed: spec.seed + ':hairline', jitter: 0.05, minScale: 0.55});
  // 高髻
  const bunH = spec.maid ? 0.05 : 0.072;
  const bunW = spec.maid ? 0.036 : 0.046;
  const bun = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    bun.push(P(Math.cos(a) * bunW * (1 + Math.sin(a) * 0.08), -0.973 - bunH * 0.5 + Math.sin(a) * bunH * 0.5));
  }
  B.solidp(bun, {tone: INK.nong, a: 0.93});
  B.out(bun, {w: W.hair * 0.8, tone: INK.jiao, a: 0.45, seed: spec.seed + ':bun', jitter: 0.05});
  B.ln([P(-0.004, -0.968), P(-0.006, -0.945), P(-0.016, -0.936)], {w: W.fine * 0.9, tone: INK.jiao, a: 0.4, seed: spec.seed + ':part', taperIn: 0.1, taperOut: 0.5});
  // 步摇：一根簪 + 一粒坠，随风摆。
  if (!spec.maid) {
    const sway = pose.wind * 0.016 + 0.004;
    B.ln([P(-0.03, -0.952), P(-0.055, -0.958)], {w: W.fine * 0.8, tone: INK.jiao, a: 0.55, seed: spec.seed + ':pin', taperIn: 0.1, taperOut: 0.4});
    B.ln([P(-0.052, -0.956), P(-0.058 + sway, -0.9), P(-0.062 + sway * 1.5, -0.866)], {
      w: W.fine * 0.7, tone: INK.zhong, a: 0.45, seed: spec.seed + ':yao', taperIn: 0.1, taperOut: 0.4,
    });
    B.dabp(-0.062 + sway * 1.5, -0.856, 0.005, {tone: INK.jiao, a: 0.5, seed: spec.seed + ':bead', squash: 1});
  }
}

// ---------------------------------------------------------------------------
// 披帛（吴带当风落在人身上）
// ---------------------------------------------------------------------------

function sash(B, spec, pose, back) {
  const wind = pose.wind;
  const s = spec.sash;
  const lift = wind * 0.05;
  if (back) {
    // 身后的一段：从右肩绕到左腰后，被风掀起一角。
    B.ln([
      {x: 0.08, y: -0.79},
      {x: 0.096 + lift * 0.4, y: -0.68},
      {x: 0.08 + lift * 0.9, y: -0.56},
      {x: 0.036 + lift * 1.5, y: -0.47},
    ], {w: W.sash, tone: INK.dan, a: 0.42, seed: spec.seed + ':sb', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.4});
    return;
  }
  // 身前的一段：一条从右肩垂到胯、再绕回左肩的 U 形帛带（画两条边 = 一条带）。
  const u = [
    {x: 0.082, y: -0.786},
    {x: 0.1 - lift * 0.3, y: -0.68},
    {x: 0.086 - lift * 0.8, y: -0.56},
    {x: 0.03 - lift * 1.2, y: -0.5},
    {x: -0.04 - lift * 1.5, y: -0.53},
    {x: -0.084 - lift * 1.6, y: -0.64},
    {x: -0.086 - lift * 1.4, y: -0.76},
  ];
  B.ln(u, {w: W.sash * 1.1, tone: INK.zhong, a: 0.6, seed: spec.seed + ':sf', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.2, step: 4});
  B.ln(u.map((p) => ({x: p.x + 0.011, y: p.y + 0.008})), {w: W.sash * 0.7, tone: INK.dan, a: 0.4, seed: spec.seed + ':sf2', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.25, step: 4});
  // 从胯处垂下来的长飘带（吴带当风的主角），随风拉成一条圆转的长弧。
  const tail = streamer({
    x: -0.04 - lift * 1.5, y: -0.53, len: 0.34 * s, wind,
    angDown: 1.62, angBack: 2.62, curl: 0.3, waves: 0.85, amp: 0.24, phase: spec.phase, n: 14,
  });
  B.ln(tail, {w: W.sash * 1.15, tone: INK.zhong, a: 0.55, seed: spec.seed + ':tail', press: PRESS_LANCE, taperIn: 0.03, taperOut: 0.5, dry: wind * 0.4, step: 4});
  // 肩上再飞出一条短带。
  const tail2 = streamer({
    x: -0.086 - lift * 1.4, y: -0.76, len: 0.3 * s, wind,
    angDown: 1.72, angBack: 2.78, curl: 0.26, waves: 0.9, amp: 0.26, phase: spec.phase + 1.7, n: 10,
  });
  B.ln(tail2, {w: W.sash * 0.9, tone: INK.dan, a: 0.42, seed: spec.seed + ':tail2', press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.6, dry: wind * 0.45, step: 4});
}

// ---------------------------------------------------------------------------
// 手里的小物
// ---------------------------------------------------------------------------

function prop(B, spec, pose, wrist) {
  const seed = spec.seed + ':prop';
  const wind = pose.wind;
  if (spec.prop === 'fan' || spec.prop === 'fanSmall') {
    const r = spec.prop === 'fan' ? 0.058 : 0.044;
    const cx = wrist.x + 0.03;
    const cy = wrist.y + 0.022;
    B.ringp(cx, cy, r, {w: W.contour * 0.75, tone: INK.nong, a: 0.8, seed: seed + ':rim', rough: 0.012});
    B.ringp(cx, cy, r * 0.88, {w: W.fine * 0.6, tone: INK.dan, a: 0.32, seed: seed + ':rim2', rough: 0.01});
    for (let i = 0; i < 3; i++) {
      const a0 = -0.9 + i * 0.9 + wind * 0.1;
      B.arcp(cx, cy, r * (0.4 + i * 0.16), a0, a0 + 1.4, {w: W.fine * 0.55, tone: INK.dan, a: 0.28, seed: seed + ':curl' + i, steps: 8});
    }
    B.ln([{x: cx, y: cy + r}, {x: wrist.x + 0.002, y: wrist.y + 0.014}], {w: W.fine, tone: INK.nong, a: 0.65, seed: seed + ':handle', taperIn: 0.1, taperOut: 0.2});
    return;
  }
  if (spec.prop === 'parasol') {
    const top = {x: wrist.x + 0.075, y: -1.06};
    B.ln([{x: wrist.x, y: wrist.y}, {x: top.x, y: top.y + 0.06}], {
      w: W.fine * 2.4, tone: INK.zhong, a: 0.78, seed: seed + ':pole', press: PRESS_IRON, taperIn: 0.02, taperOut: 0.02,
    });
    const fc = {x: top.x + 0.028, y: top.y - 0.02 + wind * 0.016};
    const rx = 0.132;
    const ry = 0.078;
    const shape = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      shape.push({x: fc.x + Math.cos(a) * rx, y: fc.y + Math.sin(a) * ry});
    }
    B.out(shape, {w: W.contour * 0.95, tone: INK.nong, a: 0.82, seed: seed + ':fan', jitter: 0.04});
    B.out(shape.map((p) => ({x: fc.x + (p.x - fc.x) * 0.88, y: fc.y + (p.y - fc.y) * 0.88})), {
      w: W.fine * 0.7, tone: INK.dan, a: 0.4, seed: seed + ':fan2', jitter: 0.05,
    });
    for (let i = 0; i < 5; i++) {
      const ang = -0.35 + i * 0.36;
      B.ln([{x: fc.x, y: fc.y + ry * 0.5}, {x: fc.x + Math.cos(ang) * rx * 0.95, y: fc.y + Math.sin(ang) * ry * 0.95}], {
        w: W.fine * 0.5, tone: INK.dan, a: 0.3, seed: seed + ':fr' + i, taperIn: 0.3, taperOut: 0.2,
      });
    }
    B.dabp(fc.x, fc.y + ry * 0.5, 0.008, {tone: INK.zhong, a: 0.5, seed: seed + ':hub', squash: 0.9});
    return;
  }
  if (spec.prop === 'branch') {
    const bx = wrist.x + 0.008;
    const by = wrist.y - 0.012;
    for (let i = 0; i < 3; i++) {
      const a = -2.3 + i * 0.5 + wind * 0.1;
      const len = 0.085 + i * 0.018;
      B.ln([{x: bx, y: by}, {x: bx + Math.cos(a) * len, y: by + Math.sin(a) * len}], {
        w: W.fine * 0.8, tone: INK.zhong, a: 0.55, seed: seed + ':br' + i, taperIn: 0.1, taperOut: 0.6,
      });
      const fx = bx + Math.cos(a) * len;
      const fy = by + Math.sin(a) * len;
      for (let k = 0; k < 5; k++) {
        const ka = (k / 5) * TAU + i;
        B.ln([{x: fx, y: fy}, {x: fx + Math.cos(ka) * 0.01, y: fy + Math.sin(ka) * 0.01}], {
          w: W.fine * 0.75, tone: INK.zhong, a: 0.5, seed: seed + ':pt' + i + k, taperIn: 0.1, taperOut: 0.7,
        });
      }
      B.dabp(fx, fy, 0.0038, {tone: INK.jiao, a: 0.35, seed: seed + ':pc' + i, squash: 0.9});
    }
    return;
  }
  if (spec.prop === 'box') {
    const cx = wrist.x + 0.006;
    const cy = wrist.y - 0.002;
    B.ringp(cx, cy, 0.022, {w: W.fine * 1.05, tone: INK.zhong, a: 0.7, seed: seed + ':box', rough: 0.02});
    B.ln([{x: cx - 0.02, y: cy - 0.006}, {x: cx + 0.02, y: cy - 0.006}], {w: W.fine * 0.75, tone: INK.zhong, a: 0.5, seed: seed + ':lid', taperIn: 0.1, taperOut: 0.1});
  }
}

// ---------------------------------------------------------------------------
// 一位仕女
// ---------------------------------------------------------------------------

export function drawLady(g, spec, localT, riderLocalX) {
  const pose = ladyPose(spec, localT, riderLocalX);
  const B = brush(g, spec, pose.lean);
  sash(B, spec, pose, true);
  skirt(B, spec, pose);
  robe(B, spec);
  const farWrist = arm(B, {
    shoulder: {x: 0.058, y: -0.792},
    elbows: [{x: 0.088, y: -0.7}, {x: 0.05, y: -0.73}],
    hands: [{x: 0.072, y: -0.63}, {x: 0.028, y: -0.74}],
    u: spec.prop === 'branch' ? 0.25 : 0.05,
    seed: spec.seed + ':far',
    a: 0.6,
    far: true,
  });
  hand(B, farWrist.x, farWrist.y, 0.5, spec.seed + ':farhand', 0.42);
  const u = spec.prop === 'fan' ? pose.fanUp : spec.prop === 'fanSmall' ? pose.fanUp * 0.55 : 0.1;
  const nearWrist = arm(B, {
    shoulder: {x: -0.062, y: -0.79},
    elbows: [{x: -0.1, y: -0.7}, {x: -0.035, y: -0.762}],
    hands: [{x: -0.075, y: -0.625}, {x: 0.004, y: -0.842}],
    u,
    seed: spec.seed + ':near',
  });
  prop(B, spec, pose, nearWrist);
  hand(B, nearWrist.x, nearWrist.y, -0.3, spec.seed + ':nearhand', 0.78);
  head(B, spec, pose);
  sash(B, spec, pose, false);
  return pose;
}

/** 整列仕女。localX 是骑手在本幅的本地 x（用来决定谁在看他）。 */
export function drawLadies(g, localT, riderLocalX) {
  // 仕女是"后景"：整体压到 0.82，鹈鹕压过去时前后关系才立得住（白描靠墨阶分远近）。
  g.save();
  g.globalAlpha *= 0.82;
  for (const spec of LADIES) drawLady(g, spec, localT, riderLocalX);
  g.restore();
}

export default drawLadies;