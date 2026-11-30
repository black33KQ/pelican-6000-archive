// S08 · 宫廷宾客（多视角并置 + taslim 礼浪）
//
// 细密画最典型的"空间玩法"是**多视角并置**：同一个人物身上，脸可以是正面的、
// 身子是侧面的；旁边一人是背影却回头；再旁边一人严格侧脸。这里六个地面人物 +
// 两位窗边仕女，分别用 profile / front / threequarter / back 四种画法画在同一个
// 平面上，谁都不"对"，但整幅画因此成立。
//
// 所有动作都由 riderLocalX / localT 驱动（纯函数）：
//   * 转头：turn = clamp((riderLocalX - x) / 260, -1, 1)
//   * taslim 礼浪：bow = 以 |riderLocalX - x| < 430 为窗的平滑脉冲（稍滞后于骑手）
//   * 衣角/羽扇/流苏：sin(localT * 3 + phase)
import {L, C, SEED} from './palette.js';
import {
  TAU, clamp01, lerp, mix, add, sub, mul, unitOf, normalOf, smoothstep,
  fill, fillMany, fillSmooth, rect, line, segs, polyline, curve, disc, ring,
  circlePts, ellipsePts, bez2, leafPts, bloom,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';

const K_BASE = 150; // 所有人物的"标准身高"（单位），实际按 h / 150 缩放

// ---------------------------------------------------------------------------
// 基础笔法
// ---------------------------------------------------------------------------
/** 一段"由粗到细"的肢体：a→b，两端半宽 wa/wb。 */
function taper(g, a, b, wa, wb, color, alpha = 1) {
  const d = sub(b, a);
  const n = normalOf(d);
  const q = [
    add(a, mul(n, wa)), add(b, mul(n, wb)), sub(b, mul(n, wb)), sub(a, mul(n, wa)),
  ];
  fill(g, q, color, alpha);
  return q;
}

/** 直线（人物内部用，线宽已经是"人物单位"）。 */
function ln(g, x1, y1, x2, y2, w, color, alpha = 1) {
  line(g, x1, y1, x2, y2, w, color, alpha);
}

/** 两骨 IK：给定肩→手，求一个向外张开的肘。 */
function elbowOf(shoulder, hand, lenA, lenB, side) {
  const d = sub(hand, shoulder);
  const dist = Math.hypot(d.x, d.y) || 1;
  const clampD = Math.min(dist, lenA + lenB - 0.01);
  const a = (lenA * lenA - lenB * lenB + clampD * clampD) / (2 * clampD);
  const hh = Math.sqrt(Math.max(0, lenA * lenA - a * a));
  const u = mul(d, 1 / dist);
  const n = {x: -u.y * side, y: u.x * side};
  return add(add(shoulder, mul(u, a)), mul(n, hh));
}

// ---------------------------------------------------------------------------
// 头 / 头巾 / 五官
// ---------------------------------------------------------------------------
/**
 * @param {object} o {cx, cy, r, view, dir, turn, skin, beard, turban, aigrette, tilt}
 */
function drawHead(g, o) {
  const {cx, cy, r, view, dir, turn} = o;
  const skin = o.skin ?? C.skin;
  const rHead = r;

  // 头骨（侧脸略扁）
  const face = ellipsePts(cx, cy, rHead * 0.88, rHead, 0, 16);
  fill(g, face, skin, 1);

  if (view === 'back') {
    // 背影：只有后脑勺与发际线，不画五官
    fill(g, ellipsePts(cx, cy + rHead * 0.15, rHead * 0.86, rHead * 0.92, 0, 16), C.inkSoft, 0.12);
    curve(g, [{x: cx - rHead * 0.7, y: cy + rHead * 0.55}, {x: cx, y: cy + rHead * 0.85}, {x: cx + rHead * 0.7, y: cy + rHead * 0.55}], 0.7, C.inkSoft, 0.5);
  } else if (view === 'front') {
    // 正面：两眼 + 鼻线 + 嘴
    for (const s of [-1, 1]) {
      fill(g, ellipsePts(cx + s * rHead * 0.42, cy - rHead * 0.05, rHead * 0.17, rHead * 0.1, 0, 8), C.ink, 0.95);
      ln(g, cx + s * rHead * 0.6, cy - rHead * 0.16, cx + s * rHead * 0.24, cy - rHead * 0.2, 0.55, C.ink, 0.75);
    }
    ln(g, cx, cy - rHead * 0.05, cx - dir * rHead * 0.08, cy + rHead * 0.34, 0.55, C.inkSoft, 0.6);
    ln(g, cx - rHead * 0.22, cy + rHead * 0.55, cx + rHead * 0.22, cy + rHead * 0.55, 0.6, C.vermD, 0.75);
  } else {
    // 侧脸 / 四分之三：先补一个鼻尖，再点一只（或两只）重睑细长眼
    const fx = dir * rHead * 0.9;
    const nose = [
      {x: cx + fx * 0.72, y: cy - rHead * 0.24},
      {x: cx + fx * 1.24, y: cy + rHead * 0.16},
      {x: cx + fx * 0.98, y: cy + rHead * 0.3},
      {x: cx + fx * 0.66, y: cy + rHead * 0.3},
    ];
    fill(g, nose, skin, 1);
    ln(g, nose[0].x, nose[0].y, nose[1].x, nose[1].y, 0.55, C.ink, 0.55);
    // 眼：杏仁 + 上眼睑加粗 + 眼尾上挑（细密画的眼神）
    const ex = cx + dir * (rHead * 0.42 + turn * rHead * 0.16) + fx * 0.12;
    const ey = cy - rHead * 0.12;
    // 眼：这个尺寸下（头 ~20 px）只画一枚浓墨杏仁 + 一道上睑——细密画小像的读法
    fill(g, ellipsePts(ex, ey, rHead * 0.3, rHead * 0.17, -0.1, 10), C.ink, 0.96);
    ln(g, ex - dir * rHead * 0.34, ey - rHead * 0.2, ex + dir * rHead * 0.34, ey - rHead * 0.26, 0.7, C.ink, 0.85);
    ln(g, ex - rHead * 0.24, ey - rHead * 0.1, ex + rHead * 0.3, ey - rHead * 0.16, 0.8, C.ink, 0.85);
    ln(g, ex + rHead * 0.28, ey - rHead * 0.14, ex + rHead * 0.46, ey - rHead * 0.26, 0.5, C.ink, 0.6);
    // 眉
    ln(g, ex - rHead * 0.22, ey - rHead * 0.34, ex + rHead * 0.26, ey - rHead * 0.4, 0.6, C.ink, 0.7);
    // 嘴
    ln(g, cx + fx * 0.62, cy + rHead * 0.58, cx + fx * 0.86, cy + rHead * 0.5, 0.6, C.vermD, 0.8);
    // 耳
    curve(g, [
      {x: cx - dir * rHead * 0.78, y: cy - rHead * 0.1},
      {x: cx - dir * rHead * 0.94, y: cy + rHead * 0.16},
      {x: cx - dir * rHead * 0.72, y: cy + rHead * 0.3},
    ], 0.5, C.ink, 0.45);
    if (view === 'threequarter') {
      // 四分之三：远侧再点一只窄眼
      fill(g, ellipsePts(cx + dir * rHead * 0.02, ey + rHead * 0.02, rHead * 0.14, rHead * 0.08, 0, 8), C.ink, 0.8);
    }
  }

  // 髭须 / 胡子（老者）
  if (o.beard) {
    const b = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = Math.PI * (0.06 + t * 0.88);
      b.push({x: cx + Math.cos(a) * rHead * 1.0, y: cy + rHead * 0.5 + Math.sin(a) * rHead * 0.72});
    }
    fill(g, b.concat([{x: cx + rHead * 0.55, y: cy + rHead * 1.12}, {x: cx - rHead * 0.55, y: cy + rHead * 1.12}]), C.ivory, 0.95);
    polyline(g, b, 0.45, C.marbleD, 0.7);
    ln(g, cx + dir * rHead * 0.2, cy + rHead * 0.45, cx + dir * rHead * 0.85, cy + rHead * 0.4, 0.7, C.inkSoft, 0.55);
  } else if (o.moustache) {
    ln(g, cx + dir * rHead * 0.35, cy + rHead * 0.42, cx + dir * rHead * 0.9, cy + rHead * 0.34, 0.6, C.inkSoft, 0.5);
  }

  // 头巾（pagri）：三层叠瓣 + 金箍
  const tc = o.turban ?? C.ivory;
  const ty = cy - rHead * 0.78;
  fillSmooth(g, ellipsePts(cx, ty, rHead * 1.18, rHead * 0.78, 0, 14), tc, 1);
  fillSmooth(g, ellipsePts(cx - dir * rHead * 0.18, ty - rHead * 0.46, rHead * 0.9, rHead * 0.52, 0, 14), tc, 1);
  fillSmooth(g, ellipsePts(cx + dir * rHead * 0.1, ty - rHead * 0.12, rHead * 0.95, rHead * 0.55, 0, 14), tc, 0.96);
  // 缠布的褶
  curve(g, [{x: cx - rHead * 1.05, y: ty + rHead * 0.1}, {x: cx - rHead * 0.2, y: ty - rHead * 0.24}, {x: cx + rHead * 0.9, y: ty - rHead * 0.02}], 0.5, C.marbleD, 0.65);
  curve(g, [{x: cx - rHead * 0.9, y: ty - rHead * 0.36}, {x: cx, y: ty - rHead * 0.62}, {x: cx + rHead * 0.7, y: ty - rHead * 0.4}], 0.45, C.marbleD, 0.5);
  // 金箍
  rect(g, cx - rHead * 1.06, ty + rHead * 0.42, rHead * 2.12, rHead * 0.2, C.gold, 0.85);
  ln(g, cx - rHead * 1.06, ty + rHead * 0.42, cx + rHead * 1.06, ty + rHead * 0.42, 0.4, C.goldDeep, 0.6);
  // 头巾后垂的布尾（侧脸时明显）
  if (view !== 'front') {
    curve(g, [
      {x: cx - dir * rHead * 1.0, y: ty + rHead * 0.1},
      {x: cx - dir * rHead * 1.36, y: ty + rHead * 0.7},
      {x: cx - dir * rHead * 1.22, y: ty + rHead * 1.2},
    ], 0.55, tc, 0.9);
  }

  // 头饰（sarpech）：金杆 + 三翎 + 红宝
  if (o.aigrette) {
    const ax = cx + dir * rHead * 0.16;
    ln(g, ax, ty - rHead * 0.6, ax, ty - rHead * 1.75, 0.9, C.gold, 0.95);
    for (let i = -1; i <= 1; i++) {
      curve(g, [
        {x: ax, y: ty - rHead * 1.1},
        {x: ax + i * rHead * 0.5, y: ty - rHead * 1.55},
        {x: ax + i * rHead * 0.85, y: ty - rHead * 1.85},
      ], 0.5, i === 0 ? C.goldL : C.gold, 0.8);
    }
    disc(g, ax, ty - rHead * 0.62, rHead * 0.17, C.verm, 0.95);
    disc(g, ax, ty - rHead * 0.62, rHead * 0.07, C.goldL, 0.95);
  }
}

// ---------------------------------------------------------------------------
// 身体
// ---------------------------------------------------------------------------
function drawJama(g, o) {
  const {dir, view} = o;
  const w = view === 'front' ? 1.06 : view === 'back' ? 0.95 : 0.86;
  const coat = [
    {x: -27 * w, y: -120},
    {x: 27 * w, y: -120},
    {x: 21 * w, y: -88},
    {x: 32 * w, y: -30},
    {x: 13 * w, y: -38},
    {x: -1, y: -31},
    {x: -14 * w, y: -38},
    {x: -32 * w, y: -30},
    {x: -21 * w, y: -88},
  ];
  fill(g, coat, o.jama, 1);
  polyline(g, coat, 0.8, C.ink, 0.75, true);
  // 衣褶：三四道顺身的长线
  const folds = view === 'front' ? [0.42, 0.0, -0.42] : [0.5, 0.05, -0.5];
  for (const f of folds) {
    curve(g, [
      {x: f * 16 * w, y: -104},
      {x: f * 22 * w, y: -70},
      {x: f * 28 * w, y: -36},
    ], 0.5, C.inkSoft, 0.35);
  }
  // 前襟（斜襟）：只有非背影才画
  if (view !== 'back') {
    ln(g, -6 * w, -120, 12 * w, -86, 0.8, C.inkSoft, 0.6);
    ln(g, 12 * w, -86, 6 * w, -34, 0.7, C.inkSoft, 0.5);
    // 领口金边
    curve(g, [{x: -9 * w, y: -120}, {x: 0, y: -110}, {x: 9 * w, y: -120}], 0.8, C.gold, 0.8);
  } else {
    ln(g, 0, -122, 0, -40, 0.6, C.inkSoft, 0.35);
  }
  // 下摆金边
  polyline(g, [
    {x: 32 * w, y: -30}, {x: 13 * w, y: -38}, {x: -1, y: -31}, {x: -14 * w, y: -38}, {x: -32 * w, y: -30},
  ], 0.7, C.gold, 0.6);
  // 腰带（patka）+ 垂带
  rect(g, -21 * w, -90, 42 * w, 7.5, o.sash, 0.95);
  ln(g, -21 * w, -90, 21 * w, -90, 0.5, C.goldDeep, 0.6);
  ln(g, -21 * w, -82.5, 21 * w, -82.5, 0.5, C.gold, 0.7);
  const flutter = o.flutter ?? 0;
  curve(g, [
    {x: 8 * w, y: -84},
    {x: (12 + flutter * 3) * w, y: -66},
    {x: (6 + flutter * 7) * w, y: -44},
  ], 1.6, o.sash, 0.9);
}

function drawLegs(g, o) {
  const {dir} = o;
  if (o.kneel) {
    // 跪坐：一条大裙摆，两膝在画面下方
    const skirt = [
      {x: -30, y: -84}, {x: 26, y: -84}, {x: 44, y: -18}, {x: 30, y: -2}, {x: -34, y: -2}, {x: -44, y: -20},
    ];
    fill(g, skirt, o.jama, 0.96);
    polyline(g, skirt, 0.8, C.ink, 0.7, true);
    for (let i = -2; i <= 2; i++) {
      curve(g, [{x: i * 9, y: -78}, {x: i * 13, y: -44}, {x: i * 16, y: -10}], 0.5, C.inkSoft, 0.3);
    }
    return;
  }
  // 站立：两条 paijama（紧腿裤）+ 鞋
  for (const s of [-1, 1]) {
    const off = s * 7.5 * (o.view === 'front' ? 1 : 0.8);
    const hip = {x: off, y: -80};
    const knee = {x: off + s * 1.6, y: -42};
    const ankle = {x: off + s * 3.2 + dir * 1.5, y: -7};
    taper(g, hip, knee, 6.2, 4.6, o.trouser ?? C.ivory2, 1);
    taper(g, knee, ankle, 4.6, 3.0, o.trouser ?? C.ivory2, 1);
    polyline(g, [hip, knee, ankle], 0.55, C.inkSoft, 0.45);
    // 鞋（mojari）：一个小尖头
    fill(g, [
      {x: ankle.x - 4.4, y: -1}, {x: ankle.x + 4.4, y: -1},
      {x: ankle.x + 6.6 + dir * 2.4, y: -4.6}, {x: ankle.x - 3.0, y: -5.4},
    ], C.verm, 0.9);
    ln(g, ankle.x - 4, -1, ankle.x + 4.4, -1, 0.5, C.ink, 0.7);
  }
}

/** 手臂：rest / taslim / hold 三个手位之间按 bow 与 prop 插值。 */
function drawArms(g, o) {
  const {dir, bow} = o;
  const viewW = o.view === 'front' ? 1 : 0.85;
  const shoulder = {x: dir * 22 * viewW, y: -114};
  const rest = {x: dir * 26 * viewW, y: -74};
  const taslim = {x: dir * 12, y: -126};
  const hand = mix(rest, o.hand ?? rest, o.handMix ?? 0);
  const handT = mix(hand, taslim, bow);
  const elbow = elbowOf(shoulder, handT, 26, 24, dir);
  taper(g, shoulder, elbow, 5.6, 4.2, o.jama, 1);
  taper(g, elbow, handT, 4.2, 2.8, o.sleeve ?? o.jama, 1);
  polyline(g, [shoulder, elbow, handT], 0.55, C.inkSoft, 0.5);
  // 手
  disc(g, handT.x, handT.y, 2.6, C.skinL, 0.95);
  ring(g, handT.x, handT.y, 2.6, 0.4, C.skinD, 0.7, 8);
  // 另侧手臂（背手/垂手，简单一带）
  const farS = {x: -dir * 22 * viewW, y: -114};
  const farH = {x: -dir * 25 * viewW, y: -74};
  const farE = elbowOf(farS, farH, 26, 24, -dir);
  taper(g, farS, farE, 5.2, 4.0, o.jama, 0.9);
  taper(g, farE, farH, 4.0, 2.6, o.sleeve ?? o.jama, 0.9);
  return handT;
}

// ---------------------------------------------------------------------------
// 道具
// ---------------------------------------------------------------------------
function drawWhisk(g, hand, dir, flutter, bow) {
  // 孔雀羽扇 / 牦牛尾扇：金柄 + 一束白毛
  const top = {x: hand.x + dir * 4, y: hand.y - 40 - bow * 6};
  ln(g, hand.x, hand.y, top.x, top.y, 1.6, C.gold, 0.95);
  disc(g, top.x, top.y, 2.4, C.gold, 0.95);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.16 + flutter * 0.06;
    const len = 30 + hashUnit(SEED.court, i, 1) * 8;
    curve(g, [
      {x: top.x, y: top.y},
      {x: top.x + Math.cos(a) * len * 0.6 + dir * 4, y: top.y + Math.sin(a) * len * 0.62},
      {x: top.x + Math.cos(a) * len + dir * (9 + flutter * 4), y: top.y + Math.sin(a) * len},
    ], 0.85, i % 3 === 0 ? C.marbleS : C.ivory, 0.85);
  }
  ring(g, top.x, top.y, 4.2, 0.6, C.gold, 0.8, 10);
}

function drawStandard(g, hand, dir, flutter) {
  // 孔雀羽扇旗（morchhal）：一根金杆 + 三眼孔雀羽
  const top = {x: hand.x + dir * 2, y: hand.y - 78};
  ln(g, hand.x, -2, top.x, top.y, 1.8, C.gold, 0.95);
  ln(g, hand.x, -2, top.x, top.y, 0.8, C.goldDeep, 0.6);
  for (let i = -2; i <= 2; i++) {
    const a = -Math.PI / 2 + i * 0.2 + flutter * 0.05;
    const len = 26 + (2 - Math.abs(i)) * 8;
    const tip = {x: top.x + Math.cos(a) * len, y: top.y + Math.sin(a) * len};
    curve(g, [top.x, top.y, tip.x, tip.y], 1.0, C.peacockL, 0.55);
    // 羽眼
    disc(g, tip.x, tip.y, 4.2, C.peacock, 0.9);
    disc(g, tip.x, tip.y, 2.6, C.lapis, 0.9);
    disc(g, tip.x, tip.y, 1.2, C.goldL, 0.95);
  }
  disc(g, top.x, top.y, 3.0, C.gold, 0.95);
}

function drawShield(g, dir) {
  // 圆盾（dhal）：挂在背上
  const cx = -dir * 20;
  const cy = -96;
  disc(g, cx, cy, 15, C.vermD, 0.95);
  ring(g, cx, cy, 15, 1.2, C.gold, 0.9, 20);
  ring(g, cx, cy, 10, 0.6, C.gold, 0.6, 18);
  disc(g, cx, cy, 3.2, C.gold, 0.95);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    disc(g, cx + Math.cos(a) * 12.4, cy + Math.sin(a) * 12.4, 1.1, C.goldL, 0.8);
  }
}

// ---------------------------------------------------------------------------
// 一个人物
// ---------------------------------------------------------------------------
function drawFigure(g, fig, st) {
  const k = fig.h / K_BASE;
  g.save();
  // 窗后仕女：只露出窗台以上（窗台以下被 jali 栏板挡住）
  if (fig.clipY) {
    g.beginPath();
    g.rect(0, 0, 1500, fig.clipY);
    g.clip();
  }
  g.translate(fig.x, fig.base);
  g.scale(k, k);

  const o = {
    dir: fig.dir,
    view: fig.view,
    jama: fig.jama,
    sash: fig.sash,
    turban: fig.turban,
    trouser: fig.trouser,
    bow: st.bow,
    flutter: st.flutter,
    kneel: fig.kind === 'kneel',
    beard: fig.beard,
    moustache: fig.moustache,
    aigrette: fig.aigrette,
    hand: fig.hand,
    handMix: fig.handMix ?? 0,
  };

  // 地上的影子（一小片，别太黑）
  fill(g, ellipsePts(0, -1.5, 30, 4.6, 0, 14), C.inkSoft, 0.18);

  // 下半身（不随行礼旋转）
  drawLegs(g, o);

  // 上半身：以腰为轴，行礼时前倾
  g.save();
  g.translate(0, -80);
  g.rotate(fig.dir * st.bow * 0.42);
  g.translate(0, 80);

  drawJama(g, o);
  if (fig.kind === 'guard') drawShield(g, fig.dir);
  const hand = drawArms(g, o);
  if (fig.prop === 'whisk') drawWhisk(g, hand, fig.dir, st.flutter, st.bow);
  if (fig.prop === 'standard') drawStandard(g, hand, fig.dir, st.flutter);

  // 颈与头
  taper(g, {x: 0, y: -120}, {x: fig.dir * 1.6, y: -130}, 5.2, 4.4, fig.skin ?? C.skin, 1);
  drawHead(g, {
    cx: fig.dir * 2.0 + st.turn * 2.2,
    cy: -137,
    r: 10.4,
    view: fig.view,
    dir: fig.dir,
    turn: st.turn,
    skin: fig.skin ?? C.skin,
    beard: fig.beard,
    moustache: fig.moustache,
    turban: fig.turban,
    aigrette: fig.aigrette,
  });
  g.restore(); // 上半身
  g.restore(); // 人物
}

// ---------------------------------------------------------------------------
// 卡司
// ---------------------------------------------------------------------------
export const CAST = Object.freeze([
  {id: 'A', x: 228, base: 750, h: 158, kind: 'noble', view: 'profile', dir: 1, jama: C.ivory, sash: C.peacock, turban: C.ivory, beard: true, aigrette: true, hand: {x: 12, y: -126}, handMix: 1},
  {id: 'B', x: 348, base: 750, h: 146, kind: 'page', view: 'profile', dir: 1, jama: C.verm, sash: C.gold, turban: C.verm, prop: 'standard', hand: {x: 26, y: -78}, handMix: 1},
  {id: 'C', x: 462, base: 750, h: 150, kind: 'noble', view: 'threequarter', dir: 1, jama: '#E0AC3A', sash: C.lapis, turban: C.ivory, aigrette: true, moustache: true},
  {id: 'D', x: 972, base: 750, h: 152, kind: 'noble', view: 'front', dir: -1, jama: C.ivory, sash: C.verm, turban: C.ivory, aigrette: true},
  {id: 'E', x: 1078, base: 750, h: 142, kind: 'kneel', view: 'back', dir: 1, jama: C.lapis, sash: C.gold, turban: C.goldL, aigrette: true},
  {id: 'F', x: 1206, base: 750, h: 158, kind: 'guard', view: 'profile', dir: -1, jama: C.peacock, sash: C.verm, turban: C.peacock, prop: 'whisk', hand: {x: 30, y: -96}, handMix: 1, moustache: true},
  {id: 'G', x: 1322, base: 750, h: 144, kind: 'page', view: 'profile', dir: -1, jama: '#D9772E', sash: C.lapis, turban: C.ivory, hand: {x: 24, y: -80}, handMix: 1},
]);

/** 亭子窗后的两位仕女（只画到胸，站在窗台下）。 */
export const WINDOW_CAST = Object.freeze([
  {id: 'H', x: 610, base: 428, h: 148, clipY: 350, kind: 'lady', view: 'profile', dir: -1, jama: C.blossom, sash: C.gold, turban: C.verm, skin: C.skinL},
  {id: 'I', x: 946, base: 428, h: 144, clipY: 350, kind: 'lady', view: 'profile', dir: 1, jama: C.lapis, sash: C.gold, turban: C.ivory, skin: C.skinL},
]);

// ---------------------------------------------------------------------------
// 礼浪
// ---------------------------------------------------------------------------
/**
 * taslim 包络：骑手进入 ±520 时开始抬手，经过时最深，走远后放平。
 * 每个宾客的相位由自己的 x 决定 → 随时间看就是一道从左扫到右的"礼浪"。
 */
export function bowOf(riderLocalX, x) {
  const u = (riderLocalX - x) / 520;
  const b = clamp01(1 - Math.abs(u - 0.04));
  return Math.pow(smoothstep(b), 0.55);
}

/** 转头量：骑手在左 → -1（向左看），在右 → +1。 */
export function turnOf(riderLocalX, x) {
  const u = (riderLocalX - x) / 300;
  return Math.max(-1, Math.min(1, u));
}

/**
 * 画全部宾客。
 * @param {CanvasRenderingContext2D} g 版块坐标
 * @param {{localX:number, localT:number}} ctx
 */
export function drawCourt(g, ctx) {
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : 750;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 3;
  // 窗后仕女先画（在亭子里，最远）
  for (const fig of WINDOW_CAST) {
    const bow = bowOf(lx, fig.x) * 0.5;
    const turn = turnOf(lx, fig.x);
    drawFigure(g, fig, {bow, turn, flutter: Math.sin(lt * 2.2 + fig.x)});
  }
  // 地面宾客：由远及近（y 相同，按 x 顺序即可）
  for (const fig of CAST) {
    const bow = bowOf(lx, fig.x);
    const turn = turnOf(lx, fig.x);
    const flutter = Math.sin(lt * 3.1 + fig.x * 0.013) * (0.4 + 0.6 * Math.abs(turn));
    drawFigure(g, fig, {bow, turn, flutter});
  }
}

export default drawCourt;
