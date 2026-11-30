// S02 · 人物图式：正面律的“人”
//
// 埃及画师画人的规矩（本块全部遵守）：
//   * 头侧、眼正：头的剪影是侧面，眼睛画成正面的大杏仁眼，眼线拉到太阳穴；
//   * 肩正、腰侧：两肩横平、胸口正面，腰以下转成侧面；
//   * 腿侧、脚平：一条腿在前一条在后，脚掌画成从内侧看的平面；
//   * 肤色分男女：男赭红、女淡黄；衣服只有亚麻白与少量色带。
//
// 这里是“可动的人”（祭司、扇者、竖琴手、拍手歌者、猫、蜣螂）；
// 完全静止的鹅群、供桌、神像在 props.js。

import {C, SEED} from './palette.js';
import {
  TAU, rgba, mix, fillPoly, strokePoly, inkPoly, line, disc, ell, ellLine, rect,
  arcPts, chaikin, clamp01, tapered, along,
} from './geom.js';
import {hashUnit} from '../../kit/prng.js';

const LW = (h) => 1.3 + h * 0.0042; // 轮廓随人物大小略变粗

// ---------------------------------------------------------------------------
// 局部坐标
// ---------------------------------------------------------------------------
function makeLocal(x, y0, h) {
  return {
    x,
    y0,
    h,
    p: (dx, dy) => ({x: x + dx * h, y: y0 + dy * h}),
    v: (dx, dy) => ({x: dx * h, y: dy * h}),
  };
}

function shadeOf(color, k = 0.22) {
  return mix(color, C.mudDeep, k);
}

// ---------------------------------------------------------------------------
// 零件
// ---------------------------------------------------------------------------
function limb(g, a, b, w0, w1, color, lw, alpha = 1) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.cos(ang + Math.PI / 2);
  const ny = Math.sin(ang + Math.PI / 2);
  const pts = [
    {x: a.x - nx * w0 / 2, y: a.y - ny * w0 / 2},
    {x: b.x - nx * w1 / 2, y: b.y - ny * w1 / 2},
    {x: b.x + nx * w1 / 2, y: b.y + ny * w1 / 2},
    {x: a.x + nx * w0 / 2, y: a.y + ny * w0 / 2},
  ];
  inkPoly(g, pts, color, C.ink, lw, alpha);
  return pts;
}

function hand(g, at, dirX, size, color, lw, alpha = 1) {
  // 手掌：一个扁椭圆 + 三根指缝
  ell(g, at.x, at.y, size * 0.62, size * 0.34, dirX > 0 ? 0 : Math.PI, color, alpha);
  ellLine(g, at.x, at.y, size * 0.62, size * 0.34, dirX > 0 ? 0 : Math.PI, lw, C.ink, alpha * 0.9);
  for (let i = 0; i < 3; i++) {
    const y = at.y + (i - 1) * size * 0.16;
    line(g, at.x + dirX * size * 0.2, y, at.x + dirX * size * 0.62, y, lw * 0.55, C.ink, alpha * 0.55);
  }
}

function foot(g, ankle, toe, h, color, lw, alpha = 1) {
  const w = h * 0.028;
  const pts = [
    {x: ankle.x - w * 0.5, y: ankle.y + h * 0.008},
    {x: toe.x, y: toe.y + h * 0.004},
    {x: toe.x + h * 0.004, y: toe.y + h * 0.016},
    {x: ankle.x - w * 0.2, y: ankle.y + h * 0.022},
  ];
  inkPoly(g, pts, color, C.ink, lw, alpha);
  // 凉鞋带
  line(g, ankle.x - w * 0.2, ankle.y + h * 0.006, ankle.x + w * 0.5, ankle.y + h * 0.014, lw * 0.8, C.gold, alpha * 0.8);
}

function collar(g, neck, h, alpha = 1) {
  const bands = [
    {r0: 0.030, r1: 0.040, c: C.blue},
    {r0: 0.040, r1: 0.047, c: C.gold},
    {r0: 0.047, r1: 0.055, c: C.red},
    {r0: 0.055, r1: 0.060, c: C.green},
  ];
  for (const b of bands) {
    const a0 = Math.PI * 0.18;
    const a1 = Math.PI * 0.82;
    g.save();
    g.globalAlpha = alpha * 0.92;
    g.strokeStyle = b.c;
    g.lineWidth = h * (b.r1 - b.r0);
    g.beginPath();
    g.arc(neck.x, neck.y + h * 0.004, h * (b.r0 + b.r1) * 0.5, a0, a1);
    g.stroke();
    g.restore();
  }
  // 项圈外缘墨线
  g.save();
  g.globalAlpha = alpha * 0.7;
  g.strokeStyle = C.ink;
  g.lineWidth = h * 0.0035;
  g.beginPath();
  g.arc(neck.x, neck.y + h * 0.004, h * 0.058, Math.PI * 0.16, Math.PI * 0.84);
  g.stroke();
  g.restore();
}

function wigBob(g, head, h, lw, color = C.ink, alpha = 1) {
  // 齐肩短发：后脑一大块，前缘停在眉梢（脸整条留给皮肤）
  const pts = [
    {x: head.x - h * 0.055, y: head.y - h * 0.062},
    {x: head.x + h * 0.004, y: head.y - h * 0.070},
    {x: head.x + h * 0.002, y: head.y - h * 0.020},
    {x: head.x - h * 0.014, y: head.y + h * 0.010},
    {x: head.x - h * 0.026, y: head.y + h * 0.058},
    {x: head.x - h * 0.056, y: head.y + h * 0.060},
    {x: head.x - h * 0.074, y: head.y + h * 0.026},
    {x: head.x - h * 0.078, y: head.y - h * 0.030},
  ];
  inkPoly(g, chaikin(pts, 1), color, C.ink, lw, alpha * 0.96);
  // 发丝
  for (let i = 0; i < 4; i++) {
    line(g, head.x - h * (0.060 - i * 0.008), head.y - h * 0.04, head.x - h * (0.064 - i * 0.006), head.y + h * 0.02, lw * 0.5, C.inkFaint, alpha * 0.5);
  }
}

function wigLong(g, head, h, lw, alpha = 1) {
  // 女式三束长发：垂到胸前，末端三缕
  const back = [
    {x: head.x - h * 0.06, y: head.y - h * 0.065},
    {x: head.x + h * 0.004, y: head.y - h * 0.072},
    {x: head.x + h * 0.002, y: head.y - h * 0.022},
    {x: head.x - h * 0.012, y: head.y + h * 0.012},
    {x: head.x - h * 0.016, y: head.y + h * 0.030},
  ];
  inkPoly(g, chaikin(back, 1), C.ink, C.ink, lw, alpha * 0.95);
  // 垂下的三束（在肩前）
  for (let k = 0; k < 3; k++) {
    const x0 = head.x - h * (0.028 - k * 0.012);
    const pts = [
      {x: x0, y: head.y + h * 0.02},
      {x: x0 - h * 0.012, y: head.y + h * 0.10},
      {x: x0 + h * 0.004, y: head.y + h * 0.17},
      {x: x0 + h * 0.016, y: head.y + h * 0.10},
      {x: x0 + h * 0.012, y: head.y + h * 0.03},
    ];
    inkPoly(g, pts, C.ink, C.ink, lw * 0.9, alpha * 0.95);
  }
}

function nemes(g, head, h, lw, alpha = 1) {
  // 法老头巾：蓝金条纹，后面一大块，两片垂到肩
  const back = [
    {x: head.x - h * 0.052, y: head.y - h * 0.070},
    {x: head.x + h * 0.002, y: head.y - h * 0.078},
    {x: head.x + h * 0.000, y: head.y - h * 0.024},
    {x: head.x - h * 0.012, y: head.y + h * 0.014},
    {x: head.x - h * 0.030, y: head.y + h * 0.040},
    {x: head.x - h * 0.052, y: head.y + h * 0.040},
    {x: head.x - h * 0.082, y: head.y + h * 0.010},
  ];
  inkPoly(g, chaikin(back, 1), C.blue, C.ink, lw, alpha * 0.96);
  // 条纹
  for (let i = 0; i < 5; i++) {
    const x = head.x - h * (0.070 - i * 0.016);
    line(g, x, head.y - h * 0.060, x + h * 0.006, head.y + h * 0.030, h * 0.007, C.gold, alpha * 0.85);
  }
  // 两片垂肩
  for (const sgn of [-1, 1]) {
    const x0 = head.x + sgn * h * 0.012;
    const pts = [
      {x: x0, y: head.y + h * 0.02},
      {x: x0 + sgn * h * 0.030, y: head.y + h * 0.03},
      {x: x0 + sgn * h * 0.040, y: head.y + h * 0.20},
      {x: x0 + sgn * h * 0.010, y: head.y + h * 0.21},
    ];
    inkPoly(g, pts, C.blue, C.ink, lw * 0.9, alpha * 0.94);
    for (let i = 0; i < 3; i++) {
      line(g, x0 + sgn * h * (0.014 + i * 0.010), head.y + h * 0.05, x0 + sgn * h * (0.016 + i * 0.010), head.y + h * 0.19, h * 0.004, C.gold, alpha * 0.8);
    }
  }
}

function uraeus(g, head, h, lw, alpha = 1) {
  // 额前圣蛇
  const bx = head.x + h * 0.030;
  const by = head.y - h * 0.052;
  const pts = chaikin([
    {x: bx, y: by + h * 0.012},
    {x: bx + h * 0.012, y: by - h * 0.004},
    {x: bx + h * 0.004, y: by - h * 0.018},
  ], 2);
  strokePoly(g, pts, h * 0.008, C.gold, alpha * 0.95, false);
  disc(g, bx + h * 0.004, by - h * 0.020, h * 0.008, C.red, alpha * 0.95);
}

// ---------------------------------------------------------------------------
// 头（侧头正眼）
// ---------------------------------------------------------------------------
function headProfile(g, head, h, lw, skin, alpha, opts) {
  const l = opts.local;
  const turn = opts.turn ?? 0;
  const pts = [
    {x: head.x - h * 0.042, y: head.y - h * 0.058},
    {x: head.x + h * 0.006, y: head.y - h * 0.066},
    {x: head.x + h * 0.044, y: head.y - h * 0.042},
    {x: head.x + h * 0.052, y: head.y - h * 0.014},
    {x: head.x + h * 0.060, y: head.y + h * 0.004},
    {x: head.x + h * 0.046, y: head.y + h * 0.012},
    {x: head.x + h * 0.040, y: head.y + h * 0.026},
    {x: head.x + h * 0.026, y: head.y + h * 0.046},
    {x: head.x - h * 0.006, y: head.y + h * 0.050},
    {x: head.x - h * 0.038, y: head.y + h * 0.020},
  ];
  const shaped = chaikin(pts, 1);
  inkPoly(g, shaped, skin, C.ink, lw, alpha);

  // 正面大杏仁眼
  const ex = head.x + h * 0.026 + h * 0.004 * turn;
  const ey = head.y - h * 0.004;
  const ew = h * 0.0225;
  const eh = h * 0.0105;
  ell(g, ex, ey, ew, eh, -0.06, C.white, alpha * 0.95);
  ellLine(g, ex, ey, ew, eh, -0.06, lw * 0.8, C.ink, alpha * 0.95);
  disc(g, ex + ew * 0.10, ey - eh * 0.02, eh * 0.82, C.ink, alpha * 0.95);
  disc(g, ex + ew * 0.02, ey - eh * 0.34, eh * 0.20, C.white, alpha * 0.65);
  // 眼线：从外眼角拉到太阳穴
  line(g, ex + ew * 0.9, ey - eh * 0.05, ex + ew * 1.95, ey - eh * 0.12, lw * 0.7, C.ink, alpha * 0.9);
  line(g, ex + ew * 0.9, ey - eh * 0.05, ex + ew * 1.5, ey + eh * 0.4, lw * 0.55, C.ink, alpha * 0.55);
  // 眉
  line(g, ex - ew * 0.55, ey - eh * 1.55, ex + ew * 1.45, ey - eh * 1.2, lw * 0.85, C.ink, alpha * 0.82);

  // 嘴
  line(g, head.x + h * 0.040, head.y + h * 0.024, head.x + h * 0.055, head.y + h * 0.021, lw * 0.7, C.redDeep, alpha * 0.85);
  // 鼻翼
  line(g, head.x + h * 0.052, head.y + h * 0.006, head.x + h * 0.047, head.y + h * 0.013, lw * 0.5, C.ink, alpha * 0.45);

  opts.onHead?.(head, h);
}

// ---------------------------------------------------------------------------
// 隼头（荷鲁斯）：还是那张正面的眼，但换成鸟的喙与羽领
// ---------------------------------------------------------------------------
function falconHead(g, head, h, lw, alpha = 1) {
  const p = (dx, dy) => ({x: head.x + dx * h, y: head.y + dy * h});
  // 羽领（颈后一圈，盖住人的脖子）
  const ruff = chaikin([
    p(-0.044, 0.002), p(-0.036, 0.048), p(0.006, 0.070), p(0.036, 0.040),
    p(0.030, 0.006), p(0.006, 0.022),
  ], 1);
  inkPoly(g, ruff, C.linen, C.ink, lw * 0.9, alpha * 0.95);
  for (let i = 0; i < 4; i++) {
    line(g, head.x + (-0.030 + i * 0.014) * h, head.y + 0.062 * h,
      head.x + (-0.026 + i * 0.014) * h, head.y + 0.040 * h, lw * 0.5, C.greenDeep, alpha * 0.5);
  }
  // 头骨
  const skull = chaikin([
    p(-0.036, -0.030), p(0.008, -0.040), p(0.040, -0.016), p(0.046, 0.008),
    p(0.022, 0.034), p(-0.024, 0.030), p(-0.042, 0.006),
  ], 1);
  inkPoly(g, skull, C.skinF, C.ink, lw, alpha);
  // 上喙（带钩）
  const upper = [
    p(0.036, -0.012), p(0.070, -0.006), p(0.076, 0.008), p(0.070, 0.016),
    p(0.064, 0.010), p(0.040, 0.008),
  ];
  inkPoly(g, upper, C.beak, C.ink, lw * 0.9, alpha * 0.96);
  line(g, p(0.070, 0.008).x, p(0.070, 0.008).y, p(0.074, 0.018).x, p(0.074, 0.018).y, lw * 0.8, C.ink, alpha * 0.75);
  // 下喙
  fillPoly(g, [p(0.038, 0.014), p(0.066, 0.016), p(0.062, 0.024), p(0.040, 0.022)], C.beakDeep, alpha * 0.9);
  // 正面大眼
  const ex = p(0.018, -0.008).x;
  const ey = p(0.018, -0.008).y;
  ell(g, ex, ey, h * 0.017, h * 0.011, -0.08, C.white, alpha * 0.95);
  ellLine(g, ex, ey, h * 0.017, h * 0.011, -0.08, lw * 0.7, C.ink, alpha * 0.85);
  disc(g, ex + h * 0.003, ey, h * 0.006, C.ink, alpha * 0.95);
  line(g, ex + h * 0.014, ey - h * 0.002, ex + h * 0.030, ey - h * 0.006, lw * 0.6, C.ink, alpha * 0.8);
  // 隼的颊纹
  line(g, p(0.028, 0.000).x, p(0.028, 0.000).y, p(0.030, 0.024).x, p(0.030, 0.024).y, h * 0.008, C.greenDeep, alpha * 0.7);
  // 金冠 + 圣蛇
  rect(g, head.x - h * 0.020, head.y - h * 0.040, h * 0.052, h * 0.010, C.gold, alpha * 0.9);
  line(g, head.x - h * 0.020, head.y - h * 0.030, head.x + h * 0.032, head.y - h * 0.030, lw * 0.6, C.ink, alpha * 0.5);
  const bx = head.x + h * 0.026;
  const by = head.y - h * 0.045;
  strokePoly(g, chaikin([{x: bx, y: by + h * 0.008}, {x: bx + h * 0.010, y: by - h * 0.004}, {x: bx + h * 0.004, y: by - h * 0.014}], 2), h * 0.007, C.goldDeep, alpha * 0.9, false);
  disc(g, bx + h * 0.004, by - h * 0.016, h * 0.006, C.red, alpha * 0.9);
}

// ---------------------------------------------------------------------------
// 主函数
// ---------------------------------------------------------------------------
/**
 * drawPerson(g, spec)
 *   x, y0        脚下/脚下基线
 *   h            站立身高（单位）
 *   skin         肤色
 *   cloth        亚麻白或裙色
 *   wig          'bob' | 'long' | 'bald' | 'nemes' | 'cap'
 *   pose         'stand' | 'walk' | 'kneel' | 'sit'
 *   armNear      'down' | 'forward' | 'raised' | 'clap' | 'harp' | 'censer' | 'bless'
 *   armFar       'down' | 'back' | 'forward' | 'raised'
 *   phase        0..1 循环相位（拍手/扇动）
 *   turn         0..1 转头看主角的权重
 *   cone         头顶香膏锥
 * 返回 {head, handNear, handFar, shoulder}
 */
export function drawPerson(g, spec) {
  const {
    x, y0, h, skin = C.skinM, cloth = C.linen, wig = 'bob', pose = 'stand',
    armNear = 'down', armFar = 'back', phase = 0, turn = 0, cone = false,
    alpha = 1, seed = 0,
  } = spec;
  const lw = LW(h);
  const L = makeLocal(x, y0, h);
  const shade = shadeOf(skin, 0.26);
  const clothShade = shadeOf(cloth, 0.16);

  // 关节点（按姿势）。h 是“站立身高”，头顶约在 −0.92h。
  let hip, shoulder, neck, head, kneeN, ankleN, kneeF, ankleF, toeN, toeF;
  if (pose === 'kneel') {
    hip = L.p(-0.01, -0.255);
    shoulder = L.p(-0.005, -0.600);
    neck = L.p(0.0, -0.630);
    head = L.p(0.014, -0.725);
    kneeN = L.p(0.075, -0.145);
    ankleN = L.p(-0.005, -0.028);
    kneeF = L.p(0.050, -0.150);
    ankleF = L.p(-0.035, -0.020);
    toeN = L.p(0.030, -0.004);
    toeF = L.p(-0.060, -0.002);
  } else if (pose === 'sit') {
    hip = L.p(-0.01, -0.190);
    shoulder = L.p(-0.005, -0.535);
    neck = L.p(0.0, -0.565);
    head = L.p(0.014, -0.660);
    kneeN = L.p(0.100, -0.165);
    ankleN = L.p(0.105, -0.030);
    kneeF = L.p(0.082, -0.170);
    ankleF = L.p(0.078, -0.025);
    toeN = L.p(0.140, -0.004);
    toeF = L.p(0.118, -0.002);
  } else if (pose === 'walk') {
    hip = L.p(0, -0.455);
    shoulder = L.p(0, -0.715);
    neck = L.p(0.004, -0.745);
    head = L.p(0.016, -0.840);
    kneeN = L.p(0.058, -0.225);
    ankleN = L.p(0.080, -0.035);
    kneeF = L.p(-0.048, -0.240);
    ankleF = L.p(-0.072, -0.038);
    toeN = L.p(0.140, -0.004);
    toeF = L.p(-0.002, -0.002);
  } else {
    hip = L.p(0, -0.455);
    shoulder = L.p(0, -0.715);
    neck = L.p(0.004, -0.745);
    head = L.p(0.016, -0.840);
    kneeN = L.p(0.032, -0.230);
    ankleN = L.p(0.044, -0.035);
    kneeF = L.p(-0.038, -0.235);
    ankleF = L.p(-0.055, -0.038);
    toeN = L.p(0.102, -0.004);
    toeF = L.p(0.014, -0.002);
  }

  // 转头：头绕着脖子轻微上抬 + 前移
  const headTurn = {x: head.x + h * 0.012 * turn, y: head.y - h * 0.007 * turn};
  const neckTurn = {x: neck.x + h * 0.004 * turn, y: neck.y};

  // 手臂：肩 → 肘 → 手（局部 dy 为正 = 向下）
  const shoulderN = {x: shoulder.x + h * 0.070, y: shoulder.y + h * 0.022};
  const shoulderF = {x: shoulder.x - h * 0.062, y: shoulder.y + h * 0.024};

  function armChain(mode, sh, ph) {
    const base = {
      down: {e: [0.080, 0.290], w: [0.066, 0.410]},
      back: {e: [-0.055, 0.170], w: [-0.048, 0.300]},
      forward: {e: [0.085, 0.130], w: [0.175, 0.050]},
      raised: {e: [0.072, -0.015], w: [0.022, -0.125]},
      clap: {e: [0.070, 0.170], w: [0.112, 0.062]},
      harp: {e: [0.080, 0.175], w: [0.155, 0.095]},
      censer: {e: [0.085, 0.125], w: [0.185, 0.020]},
      bless: {e: [0.078, 0.100], w: [0.140, -0.045]},
    }[mode] || {e: [0.080, 0.290], w: [0.066, 0.410]};
    let ex = base.e[0];
    let ey = base.e[1];
    let hx = base.w[0];
    let hy = base.w[1];
    if (mode === 'clap') {
      const swing = Math.sin(ph * TAU) * 0.018;
      hy += swing;
      hx += swing * 0.4;
    }
    if (mode === 'harp') hy += Math.sin(ph * TAU) * 0.010;
    if (mode === 'censer') hy += Math.sin(ph * TAU * 0.5) * 0.007;
    if (mode === 'raised') hx += Math.sin(ph * TAU * 0.5) * 0.012;
    return {
      elbow: {x: sh.x + h * ex, y: sh.y + h * ey},
      handPt: {x: sh.x + h * hx, y: sh.y + h * hy},
    };
  }

  const nearArm = armChain(armNear, shoulderN, phase);
  const farArm = armChain(armFar, shoulderF, phase * 0.8);
  const sheath = spec.dress === 'sheath';

  // ---- 远臂（在躯干后面）----
  limb(g, shoulderF, farArm.elbow, h * 0.034, h * 0.026, shade, lw, alpha);
  limb(g, farArm.elbow, farArm.handPt, h * 0.026, h * 0.020, shade, lw, alpha);
  hand(g, farArm.handPt, 1, h * 0.032, shade, lw * 0.9, alpha);

  // ---- 远腿 ----
  limb(g, hip, kneeF, h * 0.052, h * 0.032, shade, lw, alpha);
  limb(g, kneeF, ankleF, h * 0.032, h * 0.020, shade, lw, alpha);
  foot(g, ankleF, toeF, h, shadeOf(skin, 0.3), lw * 0.9, alpha);

  if (sheath) {
    // 女式筒裙：先画近腿，裙子整片盖住，只露脚
    limb(g, hip, kneeN, h * 0.052, h * 0.032, skin, lw, alpha);
    limb(g, kneeN, ankleN, h * 0.032, h * 0.020, skin, lw, alpha);
    foot(g, ankleN, toeN, h, skin, lw, alpha);
    const hemY = pose === 'sit'
      ? Math.min(kneeN.y, kneeF.y) + h * 0.030
      : Math.min(ankleN.y, ankleF.y) - h * 0.012;
    const dress = [
      {x: shoulder.x - h * 0.088, y: shoulder.y + h * 0.026},
      {x: shoulder.x + h * 0.092, y: shoulder.y + h * 0.024},
      {x: hip.x + h * 0.062, y: hip.y + h * 0.020},
      {x: ankleN.x + h * 0.052, y: hemY},
      {x: ankleF.x - h * 0.034, y: hemY},
      {x: hip.x - h * 0.058, y: hip.y + h * 0.020},
    ];
    inkPoly(g, dress, cloth, C.ink, lw, alpha * 0.96);
    for (let i = 0; i < 4; i++) {
      const t = 0.18 + i * 0.19;
      line(g, shoulder.x - h * 0.050 + h * 0.100 * t, shoulder.y + h * 0.060,
        hip.x - h * 0.040 + h * 0.080 * t, hemY - h * 0.02, lw * 0.6, clothShade, alpha * 0.65);
    }
    // 裙摆的一道暗边
    line(g, ankleF.x - h * 0.034, hemY, ankleN.x + h * 0.052, hemY, lw * 0.8, clothShade, alpha * 0.5);
  } else {
    // 男式：裸胸 + 短裙
    const torso = [
      {x: shoulder.x - h * 0.090, y: shoulder.y + h * 0.004},
      {x: shoulder.x + h * 0.094, y: shoulder.y + h * 0.006},
      {x: shoulder.x + h * 0.074, y: shoulder.y + h * 0.115},
      {x: hip.x + h * 0.062, y: hip.y + h * 0.004},
      {x: hip.x - h * 0.062, y: hip.y + h * 0.006},
    ];
    inkPoly(g, torso, skin, C.ink, lw, alpha * 0.98);
    // 胸线 / 腹线：两根极细的赭线（埃及画法靠线不靠明暗）
    line(g, shoulder.x + h * 0.040, shoulder.y + h * 0.050, shoulder.x + h * 0.014, shoulder.y + h * 0.120, lw * 0.6, shadeOf(skin, 0.35), alpha * 0.55);
    line(g, hip.x + h * 0.026, hip.y - h * 0.012, hip.x + h * 0.020, hip.y + h * 0.030, lw * 0.5, shadeOf(skin, 0.35), alpha * 0.45);
    // 锁骨 / 胸廓的一道横线
    line(g, shoulder.x - h * 0.060, shoulder.y + h * 0.030, shoulder.x + h * 0.062, shoulder.y + h * 0.026, lw * 0.45, shadeOf(skin, 0.3), alpha * 0.35);

    // 短裙（腰到膝上）
    const kilt = [
      {x: hip.x - h * 0.064, y: hip.y - h * 0.008},
      {x: hip.x + h * 0.070, y: hip.y - h * 0.010},
      {x: hip.x + h * 0.088, y: kneeN.y - h * 0.002},
      {x: hip.x - h * 0.076, y: kneeF.y + h * 0.004},
    ];
    inkPoly(g, kilt, cloth, C.ink, lw, alpha * 0.97);
    // 前襟的褶（扇形）
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      line(g, hip.x - h * 0.024 + h * 0.078 * t, hip.y - h * 0.004,
        hip.x - h * 0.046 + h * 0.120 * t, kneeN.y + h * 0.018, lw * 0.55, clothShade, alpha * 0.8);
    }
    // 腰带
    rect(g, hip.x - h * 0.066, hip.y - h * 0.017, h * 0.138, h * 0.013, C.gold, alpha * 0.75);
    line(g, hip.x - h * 0.066, hip.y - h * 0.004, hip.x + h * 0.072, hip.y - h * 0.004, lw * 0.6, C.ink, alpha * 0.5);

    // ---- 近腿 ----
    limb(g, hip, kneeN, h * 0.054, h * 0.033, skin, lw, alpha);
    limb(g, kneeN, ankleN, h * 0.033, h * 0.021, skin, lw, alpha);
    foot(g, ankleN, toeN, h, skin, lw, alpha);
    disc(g, kneeN.x, kneeN.y, h * 0.008, shadeOf(skin, 0.3), alpha * 0.6);
  }

  // ---- 颈 + 项圈 ----
  limb(g, neck, head, h * 0.042, h * 0.034, skin, lw, alpha);
  collar(g, {x: neck.x + h * 0.004, y: neck.y + h * 0.03}, h, alpha);

  // ---- 近臂 ----
  limb(g, shoulderN, nearArm.elbow, h * 0.034, h * 0.026, skin, lw, alpha);
  limb(g, nearArm.elbow, nearArm.handPt, h * 0.026, h * 0.021, skin, lw, alpha);
  hand(g, nearArm.handPt, 1, h * 0.032, skin, lw * 0.95, alpha);
  // 臂环
  line(g, shoulderN.x + (nearArm.elbow.x - shoulderN.x) * 0.55, shoulderN.y + (nearArm.elbow.y - shoulderN.y) * 0.55,
    shoulderN.x + (nearArm.elbow.x - shoulderN.x) * 0.55 + h * 0.006, shoulderN.y + (nearArm.elbow.y - shoulderN.y) * 0.55 + h * 0.020,
    lw * 1.1, C.gold, alpha * 0.8);

  // ---- 头 ----
  if (spec.headKind === 'falcon') {
    falconHead(g, headTurn, h, lw, alpha);
  } else {
    headProfile(g, headTurn, h, lw, skin, alpha, {local: L, turn, onHead: null});
    if (wig === 'bob') wigBob(g, headTurn, h, lw, C.ink, alpha);
    else if (wig === 'long') wigLong(g, headTurn, h, lw, alpha);
    else if (wig === 'nemes') {
      nemes(g, headTurn, h, lw, alpha);
      uraeus(g, headTurn, h, lw, alpha);
    } else if (wig === 'cap') {
      // 祭司的小圆帽
      ell(g, headTurn.x - h * 0.010, headTurn.y - h * 0.052, h * 0.045, h * 0.022, -0.12, C.linen, alpha * 0.95);
      ellLine(g, headTurn.x - h * 0.010, headTurn.y - h * 0.052, h * 0.045, h * 0.022, -0.12, lw, C.ink, alpha * 0.8);
    } else {
      // 光头：颅顶一道高光
      line(g, headTurn.x - h * 0.012, headTurn.y - h * 0.062, headTurn.x + h * 0.020, headTurn.y - h * 0.060, lw * 0.8, C.white, alpha * 0.35);
    }
    // 耳（没有头发遮住时）
    if (wig !== 'nemes' && wig !== 'long') {
      ell(g, headTurn.x - h * 0.020, headTurn.y + h * 0.005, h * 0.008, h * 0.013, 0, shadeOf(skin, 0.18), alpha * 0.95);
    }
  }

  // 香膏锥（歌者头顶的白色圆锥，埃及宴会标配）
  if (cone) {
    const cx = headTurn.x - h * 0.012;
    const cy = headTurn.y - h * 0.078;
    fillPoly(g, [
      {x: cx - h * 0.030, y: cy - h * 0.005},
      {x: cx + h * 0.028, y: cy - h * 0.005},
      {x: cx + h * 0.002, y: cy - h * 0.075},
    ], C.white, alpha * 0.92);
    strokePoly(g, [
      {x: cx - h * 0.030, y: cy - h * 0.005},
      {x: cx + h * 0.028, y: cy - h * 0.005},
      {x: cx + h * 0.002, y: cy - h * 0.075},
    ], lw * 0.8, C.ink, alpha * 0.6, true);
  }

  return {
    head: headTurn,
    shoulder: shoulderN,
    handNear: nearArm.handPt,
    handFar: farArm.handPt,
    hip,
  };
}

// ---------------------------------------------------------------------------
// 配角
// ---------------------------------------------------------------------------
/** 棕榈扇：长杆 + 五片叶；phase 决定扇动的角度。 */
export function drawFan(g, hand, h, phase, alpha = 1, lw = 2, lenScale = 1) {
  const ang = -Math.PI * 0.62 + Math.sin(phase * TAU) * 0.12;
  const len = h * 0.72 * lenScale;
  const tip = {x: hand.x + Math.cos(ang) * len, y: hand.y + Math.sin(ang) * len};
  // 杆
  strokePoly(g, [hand, tip], lw * 1.5, C.goldDeep, alpha * 0.9, false);
  strokePoly(g, [hand, tip], lw * 0.7, C.gold, alpha * 0.8, false);
  // 叶面：以 tip 为心，五片向外
  for (let i = 0; i < 5; i++) {
    const a = ang + (i - 2) * 0.16;
    const L = len * 0.42;
    const frond = chaikin([
      {x: tip.x, y: tip.y},
      {x: tip.x + Math.cos(a - 0.05) * L * 0.5, y: tip.y + Math.sin(a - 0.05) * L * 0.5},
      {x: tip.x + Math.cos(a) * L, y: tip.y + Math.sin(a) * L},
      {x: tip.x + Math.cos(a + 0.10) * L * 0.6, y: tip.y + Math.sin(a + 0.10) * L * 0.6},
    ], 1);
    inkPoly(g, frond, i % 2 ? C.green : C.greenLight, C.ink, lw * 0.8, alpha * 0.92);
  }
  // 扇柄上的金箍
  line(g, hand.x + Math.cos(ang) * h * 0.03, hand.y + Math.sin(ang) * h * 0.03,
    hand.x + Math.cos(ang) * h * 0.03 + Math.cos(ang + 1.57) * h * 0.012,
    hand.y + Math.sin(ang) * h * 0.03 + Math.sin(ang + 1.57) * h * 0.012, lw, C.gold, alpha * 0.8);
}

/** 香炉：金碗 + 三缕烟（烟由 phase 决定卷曲）。 */
export function drawCenser(g, hand, h, phase, alpha = 1, lw = 2) {
  const bx = hand.x + h * 0.02;
  const by = hand.y + h * 0.01;
  // 碗
  const bowl = arcPts(bx, by, h * 0.028, 0, Math.PI, 10, h * 0.028, h * 0.020);
  inkPoly(g, bowl.map((p) => ({x: p.x, y: by - (p.y - by) * 0.6})), C.gold, C.ink, lw * 0.8, alpha * 0.95);
  line(g, bx - h * 0.026, by, bx + h * 0.026, by, lw, C.ink, alpha * 0.7);
  // 三条烟
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const yy = by - h * (0.02 + t * 0.22);
      const xx = bx + Math.sin(t * 4.2 + phase * TAU + k * 1.1) * h * 0.022 * (0.3 + t);
      pts.push({x: xx, y: yy});
    }
    g.save();
    g.globalAlpha = alpha * 0.26;
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.lineWidth = h * 0.014;
    g.strokeStyle = rgba(C.white, 0.42);
    g.stroke();
    g.restore();
  }
}

/** 竖琴：弓形琴颈 + 五根弦 + 音箱。 */
export function drawHarp(g, base, h, phase, alpha = 1, lw = 2) {
  const x0 = base.x;
  const y0 = base.y;
  const top = {x: x0 + h * 0.08, y: y0 - h * 0.575};
  const botL = {x: x0 - h * 0.06, y: y0 - h * 0.02};
  const botR = {x: x0 + h * 0.30, y: y0 - h * 0.02};
  // 音箱（船形）
  const body = chaikin([
    botL, {x: x0 - h * 0.02, y: y0 + h * 0.01}, botR, {x: x0 + h * 0.19, y: y0 - h * 0.05},
  ], 2);
  inkPoly(g, body, C.goldDeep, C.ink, lw, alpha * 0.9);
  fillPoly(g, [
    {x: botL.x, y: botL.y - h * 0.012},
    {x: x0 - h * 0.02, y: y0 - h * 0.005},
    {x: botR.x, y: botR.y - h * 0.012},
  ], C.red, alpha * 0.7);
  // 弓形琴颈（外凸的大弧）
  const neck = chaikin([
    {x: x0 + h * 0.02, y: y0 - h * 0.03},
    {x: x0 + h * 0.32, y: y0 - h * 0.26},
    {x: x0 + h * 0.28, y: y0 - h * 0.48},
    top,
  ], 2);
  strokePoly(g, neck, h * 0.028, C.ink, alpha * 0.9, false);
  strokePoly(g, neck, h * 0.019, C.gold, alpha * 0.9, false);
  // 弦：从音箱散开，收到琴颈上
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const sx = x0 + h * (0.045 + t * 0.20);
    const sy = y0 - h * 0.045;
    const nx = x0 + h * (0.315 - t * 0.03);
    const ny = y0 - h * (0.30 + t * 0.16);
    const vib = Math.sin(phase * TAU * 2 + i) * h * 0.003;
    strokePoly(g, [{x: sx + vib, y: sy}, {x: nx, y: ny}], lw * 0.65, C.ink, alpha * 0.42, false);
  }
  // 琴头的莲花
  ell(g, top.x, top.y - h * 0.01, h * 0.022, h * 0.012, 0, C.blue, alpha * 0.9);
}

/** 拍板：两根象牙木片（一头穿绳），在手里开合。 */
export function drawClappers(g, hand, h, phase, alpha = 1, lw = 2) {
  const open = 0.30 + Math.abs(Math.sin(phase * TAU)) * 0.30;
  for (const sgn of [-1, 1]) {
    const a = -Math.PI * 0.42 + sgn * open;
    const len = h * 0.115;
    const w = h * 0.034;
    const tip = {x: hand.x + Math.cos(a) * len, y: hand.y + Math.sin(a) * len};
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const mid = {x: hand.x + Math.cos(a) * len * 0.5, y: hand.y + Math.sin(a) * len * 0.5};
    // 一片弯木片：根部窄、中段鼓、梢头圆
    const pts = [
      {x: hand.x + nx * w * 0.28, y: hand.y + ny * w * 0.28},
      {x: mid.x + nx * w * 0.62, y: mid.y + ny * w * 0.62},
      {x: tip.x + nx * w * 0.34, y: tip.y + ny * w * 0.34},
      {x: tip.x - nx * w * 0.34, y: tip.y - ny * w * 0.34},
      {x: mid.x - nx * w * 0.62, y: mid.y - ny * w * 0.62},
      {x: hand.x - nx * w * 0.28, y: hand.y - ny * w * 0.28},
    ];
    inkPoly(g, pts, C.linen, C.ink, lw * 0.8, alpha * 0.96);
    // 中段的红带 + 一道金线
    line(g, mid.x + nx * w * 0.55, mid.y + ny * w * 0.55, mid.x - nx * w * 0.55, mid.y - ny * w * 0.55, w * 0.30, C.red, alpha * 0.8);
    line(g, tip.x - nx * w * 0.3, tip.y - ny * w * 0.3, tip.x + nx * w * 0.35, tip.y + ny * w * 0.35, 1.0, C.goldDeep, alpha * 0.7);
  }
  // 穿绳
  disc(g, hand.x + 1.2, hand.y - 0.8, 1.4, C.redDeep, alpha * 0.85);
}

/** 猫：坐姿、红项圈、尾巴会摆。 */
export function drawCat(g, spec) {
  const {x, y, h = 62, phase = 0, look = 0, alpha = 1} = spec;
  const lw = 1.8;
  // 身体（坐姿的三角）
  const body = chaikin([
    {x: x - h * 0.30, y},
    {x: x - h * 0.34, y: y - h * 0.34},
    {x: x - h * 0.12, y: y - h * 0.56},
    {x: x + h * 0.16, y: y - h * 0.52},
    {x: x + h * 0.24, y: y - h * 0.18},
    {x: x + h * 0.14, y},
  ], 1);
  inkPoly(g, body, C.skinF, C.ink, lw, alpha * 0.96);
  // 胸口的白
  fillPoly(g, [
    {x: x - h * 0.02, y: y - h * 0.34},
    {x: x + h * 0.16, y: y - h * 0.30},
    {x: x + h * 0.12, y: y - h * 0.02},
    {x: x - h * 0.06, y: y - h * 0.02},
  ], C.linen, alpha * 0.55);
  // 头
  const hx = x + h * 0.14 + h * 0.12 * look;
  const hy = y - h * 0.62;
  ell(g, hx, hy, h * 0.155, h * 0.135, 0, C.skinF, alpha);
  ellLine(g, hx, hy, h * 0.155, h * 0.135, 0, lw, C.ink, alpha * 0.9);
  // 耳朵
  for (const sgn of [-1, 1]) {
    fillPoly(g, [
      {x: hx + sgn * h * 0.10, y: hy - h * 0.06},
      {x: hx + sgn * h * 0.13, y: hy - h * 0.20},
      {x: hx + sgn * h * 0.02, y: hy - h * 0.12},
    ], C.skinF, alpha);
    strokePoly(g, [
      {x: hx + sgn * h * 0.10, y: hy - h * 0.06},
      {x: hx + sgn * h * 0.13, y: hy - h * 0.20},
      {x: hx + sgn * h * 0.02, y: hy - h * 0.12},
    ], lw * 0.8, C.ink, alpha * 0.85, true);
  }
  // 眼（正面的一对）
  disc(g, hx + h * 0.04, hy - h * 0.01, h * 0.022, C.greenLight, alpha * 0.95);
  disc(g, hx + h * 0.10, hy - h * 0.01, h * 0.022, C.greenLight, alpha * 0.95);
  disc(g, hx + h * 0.04, hy - h * 0.01, h * 0.009, C.ink, alpha * 0.95);
  disc(g, hx + h * 0.10, hy - h * 0.01, h * 0.009, C.ink, alpha * 0.95);
  // 鼻/嘴
  line(g, hx + h * 0.075, hy + h * 0.03, hx + h * 0.075, hy + h * 0.05, 1.2, C.redDeep, alpha * 0.8);
  // 项圈
  line(g, hx - h * 0.10, hy + h * 0.11, hx + h * 0.10, hy + h * 0.11, h * 0.035, C.red, alpha * 0.9);
  disc(g, hx + h * 0.01, hy + h * 0.145, h * 0.018, C.gold, alpha * 0.9);
  // 尾巴
  const sway = Math.sin(phase * TAU) * h * 0.06;
  const tail = chaikin([
    {x: x - h * 0.26, y: y - h * 0.06},
    {x: x - h * 0.44, y: y - h * 0.04},
    {x: x - h * 0.50 + sway, y: y - h * 0.16},
    {x: x - h * 0.44 + sway, y: y - h * 0.22},
  ], 2);
  strokePoly(g, tail, h * 0.045, C.skinF, alpha, false);
  strokePoly(g, tail, h * 0.045 + lw, C.ink, alpha * 0.35, false);
  // 前爪
  line(g, x + h * 0.04, y, x + h * 0.10, y, 1.4, C.ink, alpha * 0.6);
}

/** 蜣螂推日轮（Khepri）。 */
export function drawScarab(g, spec) {
  const {x, y, r = 15, phase = 0, alpha = 1} = spec;
  const lw = 1.5;
  // 日轮
  disc(g, x + r * 2.0, y - r * 1.05, r, C.gold, alpha * 0.95);
  disc(g, x + r * 2.0, y - r * 1.05, r * 0.62, C.red, alpha * 0.75);
  ellLine(g, x + r * 2.0, y - r * 1.05, r, r, 0, lw, C.ink, alpha * 0.8);
  // 蜣螂
  ell(g, x, y - r * 0.9, r * 0.62, r * 0.78, 0, C.greenDeep, alpha);
  ellLine(g, x, y - r * 0.9, r * 0.62, r * 0.78, 0, lw, C.ink, alpha * 0.8);
  disc(g, x - r * 0.55, y - r * 1.35, r * 0.30, C.greenDeep, alpha);
  // 六条腿（三对，交替抬）
  for (let i = 0; i < 3; i++) {
    const ph = phase * TAU + i * 2.1;
    const lift = Math.sin(ph) * r * 0.16;
    for (const sgn of [-1, 1]) {
      line(g, x + sgn * r * 0.45, y - r * (0.8 - i * 0.25),
        x + sgn * r * 0.95, y - r * (0.45 - i * 0.25) + lift, lw * 0.9, C.ink, alpha * 0.85);
    }
  }
  // 推着的力线
  line(g, x + r * 0.7, y - r * 1.2, x + r * 1.25, y - r * 1.1, lw * 0.7, C.ink, alpha * 0.5);
}

/** 鹅（Meidum 式）：白身、蓝绿翼带、橙喙。 */
export function drawGoose(g, spec) {
  const {x, y, h = 54, alpha = 1, flip = false} = spec;
  const s = flip ? -1 : 1;
  const lw = 1.7;
  // 身体
  ell(g, x, y - h * 0.42, h * 0.40, h * 0.26, 0, C.linen, alpha * 0.97);
  // 颈 + 头
  const neck = chaikin([
    {x: x + s * h * 0.26, y: y - h * 0.55},
    {x: x + s * h * 0.34, y: y - h * 0.75},
    {x: x + s * h * 0.36, y: y - h * 0.88},
  ], 2);
  strokePoly(g, neck, h * 0.075, C.linen, alpha * 0.97, false);
  strokePoly(g, neck, h * 0.075 + lw, C.ink, alpha * 0.35, false);
  ell(g, x + s * h * 0.37, y - h * 0.90, h * 0.09, h * 0.075, 0, C.linen, alpha);
  ellLine(g, x + s * h * 0.37, y - h * 0.90, h * 0.09, h * 0.075, 0, lw, C.ink, alpha * 0.55);
  // 喙（橙，带一道墨边）
  const bk = [
    {x: x + s * h * 0.45, y: y - h * 0.925},
    {x: x + s * h * 0.575, y: y - h * 0.900},
    {x: x + s * h * 0.450, y: y - h * 0.862},
  ];
  fillPoly(g, bk, C.beak, alpha * 0.95);
  strokePoly(g, [bk[0], bk[1], bk[2]], lw * 0.55, C.ink, alpha * 0.5, false);
  // 眼
  disc(g, x + s * h * 0.39, y - h * 0.92, h * 0.018, C.ink, alpha * 0.9);
  // 翼（蓝绿横带）
  fillPoly(g, [
    {x: x - s * h * 0.20, y: y - h * 0.52},
    {x: x + s * h * 0.18, y: y - h * 0.56},
    {x: x + s * h * 0.10, y: y - h * 0.30},
    {x: x - s * h * 0.14, y: y - h * 0.28},
  ], C.linenShade, alpha * 0.9);
  line(g, x - s * h * 0.18, y - h * 0.46, x + s * h * 0.14, y - h * 0.48, h * 0.028, C.blue, alpha * 0.7);
  line(g, x - s * h * 0.16, y - h * 0.40, x + s * h * 0.12, y - h * 0.42, h * 0.020, C.green, alpha * 0.7);
  // 腿
  line(g, x - s * h * 0.06, y - h * 0.16, x - s * h * 0.08, y, 1.8, C.beakDeep, alpha * 0.9);
  line(g, x + s * h * 0.10, y - h * 0.16, x + s * h * 0.12, y, 1.8, C.beakDeep, alpha * 0.9);
  line(g, x - s * h * 0.14, y, x - s * h * 0.04, y, 1.6, C.beakDeep, alpha * 0.9);
  line(g, x + s * h * 0.06, y, x + s * h * 0.16, y, 1.6, C.beakDeep, alpha * 0.9);
  // 轮廓
  ellLine(g, x, y - h * 0.42, h * 0.40, h * 0.26, 0, lw, C.ink, alpha * 0.6);
}
