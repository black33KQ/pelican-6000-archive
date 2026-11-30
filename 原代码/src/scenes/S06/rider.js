// S06 · 鹈鹕与自行车的界画重绘（工笔重彩）。
//
// 【与中性木偶的区别】本文件不调用 drawNeutralRider、不重解 solvePose、不只换色：
// 它逐关节读取舞台传入的 PelicanPose（已是本画幅坐标），用"与屋宇同笔"的界尺重画：
//   * 车轮 = 正圆（64 段采样）+ 24 根等角直辐 + 泥金毂盘；
//   * 车架 = 每根管双线 + 管内平涂 + 两端"斗"方块（界画的榫接读法）；
//   * 躯干 = 白粉胸腹 + 花青灰背（工笔的双色鸟）+ 铁线轮廓 + 扇贝羽；
//   * 翼   = 花青灰翼板 + 墨灰硬边初级飞羽 + 指羽压把；
//   * 喙   = 赭黄平涂 + 朱砂喙脊 + 下钩；喉囊 = 淡朱砂 + 胭脂边线；
//   * 项圈 = 一圈朱砂 + 一枚小铜铃（全画唯一红项饰）；
//   * 后架 = 木书箱 + 两卷卷轴（本块专属道具：这鸟是个画师）。
// 所有附件都按 pose 的车架锚点算（headTubeTop / barPath / seatCluster / rearHub），
// 没有任何写死的版面坐标——骑手整体移动时附件一定跟着走。
// pose 只读；所有笔触只由 pose 与固定种子决定。
import {withAlpha} from '../../kit/ink/palette.js';
import {smoothPath, resample, TAU} from '../../kit/ink/geometry.js';
import {MIN, INK, SILK, SEED} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatSmooth, flatRect, circlePts, ringRule, washFace, veil,
  inkStroke, at, add, sub, mul, unitOf, normalOf, lerp, hashUnit,
} from './geo.js';

const INK_LINE = INK.nong;
const INK_SOFT = INK.zhong;
const HAIR = 0.55;
const BODY_WHITE = '#FBF5E4';

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function line(g, a, b, w, color, alpha) {
  rule(g, a.x, a.y, b.x, b.y, w, color, alpha);
}

/** 双线 + 管内平涂（界画的"一根木构件"）。 */
function tube(g, a, b, half, fill, fillAlpha, w, alpha) {
  const d = sub(b, a);
  const n = mul(normalOf(d), half);
  const p1 = add(a, n);
  const p2 = add(b, n);
  const p3 = sub(b, n);
  const p4 = sub(a, n);
  flat(g, [p1, p2, p3, p4], fill, fillAlpha);
  // 管心的暗线：一根木构件的"圆"靠这一笔，不靠渐变
  flat(g, [at(p1, p4, 0.42), at(p2, p3, 0.42), at(p2, p3, 0.62), at(p1, p4, 0.62)], INK_SOFT, 0.1);
  ruleLine(g, [p1, p2], w, INK_LINE, alpha);
  ruleLine(g, [p4, p3], w * 0.8, INK_SOFT, alpha * 0.8);
}

/** 一个"斗"方块（榫接点）：按构件角度摆正的小方。 */
function mitre(g, p, ang, size, alpha) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const q = [
    {x: p.x - size * c + size * s, y: p.y - size * s - size * c},
    {x: p.x + size * c + size * s, y: p.y + size * s - size * c},
    {x: p.x + size * c - size * s, y: p.y + size * s + size * c},
    {x: p.x - size * c - size * s, y: p.y - size * s + size * c},
  ];
  flat(g, q, MIN.zhe, 0.42 * alpha);
  flat(g, q, SILK.bright, 0.18 * alpha);
  ruleLine(g, [...q, q[0]], 0.8, INK_LINE, 0.78 * alpha);
}

/** 一片硬边羽（翼上的初级飞羽 / 三级飞羽）：羽板 + 羽轴。 */
function featherPlate(g, f, w, fill, fillAlpha, alpha) {
  if (!f || !f.base || !f.tip) return;
  const ctrl = f.ctrl ?? at(f.base, f.tip, 0.5);
  const d = sub(f.tip, f.base);
  const n = mul(normalOf(d), Math.max(0.8, w * 0.5));
  const shape = [
    add(f.base, mul(n, 0.6)), at(f.base, ctrl, 0.72), add(f.tip, mul(n, 0.12)),
    sub(f.tip, mul(n, 0.12)), at(ctrl, f.tip, 0.52), sub(f.base, mul(n, 0.6)),
  ];
  flat(g, shape, fill, fillAlpha);
  ruleLine(g, [f.base, ctrl, f.tip], 0.7, INK_LINE, 0.6 * alpha);
  ruleLine(g, [add(f.base, mul(n, 0.5)), at(ctrl, f.tip, 0.5)], HAIR, INK_SOFT, 0.3 * alpha);
}

/** 一片扇贝羽（躯干上的软羽）：一条短弧，不填色。 */
function scallop(g, f, alpha) {
  if (!f || !f.base || !f.tip) return;
  const ctrl = f.ctrl ?? at(f.base, f.tip, 0.5);
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, alpha));
  g.strokeStyle = INK_SOFT;
  g.lineWidth = 0.62;
  g.beginPath();
  g.moveTo(f.base.x, f.base.y);
  g.quadraticCurveTo(ctrl.x, ctrl.y, f.tip.x, f.tip.y);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// 轮 / 传动
// ---------------------------------------------------------------------------
function drawWheel(g, wheel, angle, far) {
  const {x, y, r} = wheel;
  const a = far ? 0.6 : 1;
  const tyreOut = circlePts(x, y, r, 64);
  const tyreIn = circlePts(x, y, r - 3.6, 64);
  flat(g, tyreOut.concat(tyreIn.slice().reverse()), INK.nong, 0.46 * a);
  ruleLine(g, tyreOut, 1.7, INK_LINE, 0.9 * a, true);
  ruleLine(g, tyreIn, 0.9, INK_LINE, 0.62 * a, true);
  ringRule(g, x, y, r - 7.4, 1.0, INK_LINE, 0.68 * a, 56);
  ringRule(g, x, y, r - 8.9, 0.45, MIN.jin, 0.44 * a, 56);
  for (let i = 0; i < 24; i++) {
    const ang = angle + (i / 24) * TAU;
    const x0 = x + Math.cos(ang) * 5.2;
    const y0 = y + Math.sin(ang) * 5.2;
    const x1 = x + Math.cos(ang) * (r - 9.2);
    const y1 = y + Math.sin(ang) * (r - 9.2);
    line(g, {x: x0, y: y0}, {x: x1, y: y1}, 0.9, INK_LINE, 0.58 * a);
    if (!far) {
      flatRect(g, x1 - 0.9, y1 - 0.9, 1.8, 1.8, MIN.jin, 0.36);
    }
  }
  g.save();
  g.globalAlpha = 0.6 * a;
  g.fillStyle = MIN.zhe;
  g.beginPath();
  g.arc(x, y, 5.4, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, x, y, 5.4, 1.1, INK_LINE, 0.85 * a, 20);
  g.save();
  g.globalAlpha = 0.72 * a;
  g.fillStyle = MIN.jin;
  g.beginPath();
  g.arc(x, y, 2.0, 0, TAU);
  g.fill();
  g.restore();

  // 宋式木挡泥板：贴着轮上半的一弯薄木（不是西式自行车没有的东西）
  const a0 = -Math.PI * 0.94;
  const a1 = -Math.PI * 0.06;
  const out = [];
  const inn = [];
  for (let i = 0; i <= 18; i++) {
    const ang = a0 + (a1 - a0) * (i / 18);
    out.push({x: x + Math.cos(ang) * (r + 3.4), y: y + Math.sin(ang) * (r + 3.4)});
    inn.push({x: x + Math.cos(ang) * (r - 0.4), y: y + Math.sin(ang) * (r - 0.4)});
  }
  flat(g, out.concat(inn.slice().reverse()), MIN.zhe, 0.62 * a);
  ruleLine(g, out, 1.1, INK_LINE, 0.72 * a);
  ruleLine(g, inn, 0.6, INK_SOFT, 0.44 * a);
}

function drawCrank(g, arm, plat, near) {
  const a = near ? 1 : 0.55;
  tube(g, arm.a, arm.b, 1.9, MIN.zheDeep, 0.3 * a, 1.0, 0.8 * a);
  ringRule(g, arm.a.x, arm.a.y, 2.4, 1.0, INK_LINE, 0.72 * a, 14);
  const plate = [
    {x: plat.topA.x, y: plat.topA.y}, {x: plat.topB.x, y: plat.topB.y},
    {x: plat.topB.x, y: plat.topB.y + plat.thickness}, {x: plat.topA.x, y: plat.topA.y + plat.thickness},
  ];
  flat(g, plate, MIN.zhe, 0.4 * a);
  ruleLine(g, plate, 0.95, INK_LINE, 0.76 * a, true);
  segs(g, [[plat.topA.x, plat.topA.y + 1.8, plat.topB.x, plat.topB.y + 1.8]], 0.45, INK_SOFT, 0.42 * a);
  ringRule(g, plat.x, plat.y, 1.3, 0.7, MIN.jin, 0.5 * a, 10);
}

function drawDrive(g, bike) {
  const cr = bike.chainring;
  if (cr) {
    ringRule(g, cr.x, cr.y, cr.r, 1.2, INK_LINE, 0.78);
    const teeth = [];
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * TAU + (cr.angle ?? 0);
      teeth.push([cr.x + Math.cos(ang) * (cr.r - 0.4), cr.y + Math.sin(ang) * (cr.r - 0.4),
        cr.x + Math.cos(ang) * (cr.r + 1.9), cr.y + Math.sin(ang) * (cr.r + 1.9)]);
    }
    segs(g, teeth, 0.9, INK_LINE, 0.6);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * TAU + (cr.angle ?? 0) + 0.4;
      line(g, cr, {x: cr.x + Math.cos(ang) * (cr.r - 2), y: cr.y + Math.sin(ang) * (cr.r - 2)}, 0.8, INK_SOFT, 0.55);
    }
  }
  const ch = bike.chain;
  if (ch && ch.points && ch.points.length > 3) {
    const top = ch.top ?? [];
    const bottom = ch.bottom ?? [];
    if (top.length === 2) line(g, top[0], top[1], 0.85, INK_LINE, 0.62);
    if (bottom.length === 2) line(g, bottom[0], bottom[1], 0.85, INK_LINE, 0.62);
    const dense = resample(ch.points, 3.4, true);
    const links = [];
    for (let i = 0; i < dense.length; i++) {
      const p = dense[i];
      links.push([p.x - 0.9, p.y - 0.6, p.x + 0.9, p.y + 0.6]);
    }
    segs(g, links, 0.5, INK_SOFT, 0.36);
  }
  if (bike.cog) ringRule(g, bike.cog.x, bike.cog.y, bike.cog.r, 0.85, INK_LINE, 0.6, 16);
}

// ---------------------------------------------------------------------------
// 车架 + 后架 + 画箱
// ---------------------------------------------------------------------------
function drawFrame(g, bike) {
  for (const t of bike.tubes) {
    const half = Math.max(1.9, t.w * 0.4);
    const warm = t.kind === 'chainStay' || t.kind === 'seatStay';
    // 宋式木车：全部构件用赭木色，只有接头保留一点金属（泥金）
    tube(g, t.a, t.b, half, warm ? MIN.zheDeep : MIN.zhe, warm ? 0.58 : 0.52, 1.65, 0.96);
    const ang = Math.atan2(t.b.y - t.a.y, t.b.x - t.a.x);
    mitre(g, t.a, ang, half * 1.5, 0.9);
    mitre(g, t.b, ang, half * 1.5, 0.9);
  }
  if (bike.seatPath) ruleLine(g, bike.seatPath, 1.1, INK_LINE, 0.66);
  if (bike.saddleRear && bike.saddleNose) {
    const s = [
      {x: bike.saddleRear.x, y: bike.saddleRear.y}, {x: bike.saddleNose.x, y: bike.saddleNose.y},
      {x: bike.saddleNose.x, y: bike.saddleNose.y + 3.2}, {x: bike.saddleRear.x, y: bike.saddleRear.y + 3.8},
    ];
    flat(g, s, MIN.zheDeep, 0.5);
    ruleLine(g, s, 1.05, INK_LINE, 0.86, true);
    segs(g, [[bike.saddleRear.x + 2, bike.saddleRear.y + 1.4, bike.saddleNose.x - 2, bike.saddleNose.y + 1.6]], 0.45, MIN.jin, 0.5);
  }
  const bar = bike.barPath;
  if (bar && bar.length > 2) {
    ruleLine(g, bar, 2.8, INK_LINE, 0.82);
    ruleLine(g, bar.map((p) => ({x: p.x, y: p.y - 2.2})), 0.7, INK_SOFT, 0.44);
    const gEnd = bar[bar.length - 1];
    const gPrev = bar[bar.length - 2];
    if (gEnd && gPrev) {
      const nn = normalOf(sub(gEnd, gPrev));
      flat(g, [
        add(gEnd, mul(nn, 2.8)), add(gEnd, mul(nn, -2.8)),
        add(gPrev, mul(nn, -2.8)), add(gPrev, mul(nn, 2.8)),
      ], MIN.zhe, 0.44);
    }
  }
  // 后架：按后轴锚定。v1 把这几笔写成 -104/-152 的版面常量，整块落在画框外，
  // 书箱于是从来没有出现在画面上；v2 改成"锚在后轴上方"，骑手怎么动，架子都跟着。
  const hub = bike.rearHub;
  if (hub) {
    const rackY = hub.y - 64;
    const rackA = {x: hub.x - 46, y: rackY + 1};
    const rackB = {x: hub.x + 12, y: rackY};
    line(g, rackA, rackB, 1.8, MIN.zheDeep, 0.86);
    line(g, {x: rackA.x, y: rackY - 2}, {x: rackB.x, y: rackY - 1}, 0.7, INK_SOFT, 0.46);
    line(g, {x: rackA.x + 9, y: rackY}, {x: hub.x - 5, y: hub.y}, 1.25, MIN.zheDeep, 0.68);
    line(g, {x: rackB.x - 7, y: rackY}, {x: hub.x - 5, y: hub.y}, 1.1, MIN.zheDeep, 0.56);
    // 后架与座管的接头（一个"斗"）
    mitre(g, {x: hub.x - 18, y: rackY}, 0, 3.2, 0.7);
  }
}

/** 鞍下的一条花青鞍毯：把鸟身与木车连成一件"行装"。 */
function drawSaddleBlanket(g, bike) {
  const s = bike.saddleRear;
  const n = bike.saddleNose;
  if (!s || !n) return;
  const y = (s.y + n.y) / 2;
  const x0 = s.x - 6;
  const x1 = n.x + 6;
  const cloth = [
    {x: x0, y: y - 1}, {x: x1, y: y - 1}, {x: x1 + 3, y: y + 14}, {x: x1 - 5, y: y + 18},
    {x: (x0 + x1) / 2, y: y + 12}, {x: x0 + 4, y: y + 18}, {x: x0 - 3, y: y + 14},
  ];
  flat(g, cloth, MIN.zhe, 0.3);
  flat(g, cloth, MIN.zhu, 0.12);
  ruleLine(g, cloth, 0.9, INK.nong, 0.6, true);
  // 毯边的朱砂线与四枚小穗
  segs(g, [[x0 + 1, y + 17, x1 + 2, y + 17]], 0.9, MIN.zhuDeep, 0.5);
  for (let i = 0; i < 4; i++) {
    const x = lerp(x0 + 4, x1 - 2, i / 3);
    line(g, {x, y: y + 18}, {x: x + Math.sin(i * 2.1) * 1.6, y: y + 24}, 0.55, MIN.jin, 0.38);
  }
}

function drawScrollBox(g, bike) {
  const hub = bike.rearHub;
  if (!hub) return;
  const yBot = hub.y - 64;
  const yTop = yBot - 40;
  const x1 = hub.x + 2;
  const x0 = x1 - 44;
  const box = [{x: x0, y: yTop}, {x: x1, y: yTop}, {x: x1, y: yBot}, {x: x0, y: yBot}];
  // 木箱：0.4 的半透明赭在 v1 里能看见后面的窗格，箱子读成一块玻璃；
  // 工笔的木箱是"平涂 + 墨边"，所以这里给 0.78 的实色。
  flat(g, box, MIN.zheLight, 0.78);
  flat(g, box, MIN.zhe, 0.22);
  flat(g, box, MIN.bai, 0.06);
  washFace(g, box, {color: MIN.zheDeep, alpha: 0.1, seed: SEED.rider + ':box', mottle: 3, tide: 0.2});
  ruleLine(g, box, 1.2, INK_LINE, 0.92, true);
  line(g, {x: x0 + 1, y: yTop + 7}, {x: x1 - 1, y: yTop + 7}, 0.85, INK_LINE, 0.62);
  flatRect(g, (x0 + x1) / 2 - 3, yTop + 5, 6, 5, MIN.jin, 0.52);
  ruleLine(g, [
    {x: (x0 + x1) / 2 - 3, y: yTop + 5}, {x: (x0 + x1) / 2 + 3, y: yTop + 5},
    {x: (x0 + x1) / 2 + 3, y: yTop + 10}, {x: (x0 + x1) / 2 - 3, y: yTop + 10},
  ], 0.5, INK_LINE, 0.58, true);
  for (const [cx, cy] of [[x0 + 3, yTop + 3], [x1 - 3, yTop + 3], [x0 + 3, yBot - 3], [x1 - 3, yBot - 3]]) {
    flatRect(g, cx - 2.6, cy - 2.6, 5.2, 5.2, MIN.jin, 0.42);
  }
  for (const bx of [x0 + 14, x1 - 14]) {
    line(g, {x: bx, y: yTop}, {x: bx, y: yBot}, 1.9, MIN.zheDeep, 0.6);
    line(g, {x: bx - 0.8, y: yTop}, {x: bx - 0.8, y: yBot}, 0.4, INK_SOFT, 0.32);
  }
  for (let i = 0; i < 2; i++) {
    const yy = yTop - 4 - i * 6.4;
    const a = {x: x0 + 6, y: yy};
    const b = {x: x1 - 10, y: yy - 1};
    line(g, a, b, 5.2, BODY_WHITE, 0.94);
    line(g, a, b, 0.7, INK_LINE, 0.6);
    for (const e of [a, b]) {
      flatRect(g, e.x - 1.6, e.y - 2.8, 3.2, 5.6, BODY_WHITE, 0.9);
      ruleLine(g, [
        {x: e.x - 1.6, y: e.y - 2.8}, {x: e.x + 1.6, y: e.y - 2.8},
        {x: e.x + 1.6, y: e.y + 2.8}, {x: e.x - 1.6, y: e.y + 2.8},
      ], 0.5, INK_LINE, 0.55, true);
    }
  }
}

function drawBell(g, bike, t) {
  const bar = bike.barPath;
  if (!bar || bar.length < 3) return;
  const base = bar[Math.max(0, bar.length - 3)];
  const c = {x: base.x - 1.5, y: base.y + 6.5};
  line(g, {x: c.x, y: c.y - 6}, {x: c.x, y: c.y - 3}, 0.75, INK_LINE, 0.66);
  g.save();
  g.globalAlpha = 0.7;
  g.fillStyle = MIN.jin;
  g.beginPath();
  g.arc(c.x, c.y, 3.6, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, c.x, c.y, 3.6, 0.95, INK_LINE, 0.85, 16);
  flat(g, [
    {x: c.x - 3.4, y: c.y + 1.4}, {x: c.x + 3.4, y: c.y + 1.4}, {x: c.x, y: c.y + 4.4},
  ], MIN.jin, 0.5);
  const sway = Math.sin(t * 9.0) * 0.5;
  line(g, {x: c.x, y: c.y + 3.2}, {x: c.x + sway, y: c.y + 5.6}, 0.5, INK_SOFT, 0.55);
}

// ---------------------------------------------------------------------------
// 鹈鹕
// ---------------------------------------------------------------------------
function drawTail(g, tail) {
  if (!tail || !tail.feathers) return;
  // 尾羽先铺一层淡花青的"扇底"，再压五片硬羽——不然只是一束细线
  const fs = tail.feathers;
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (!f || !f.base || !f.tip) continue;
    const w = Math.max(4.2, (f.width ?? 8) * 1.2);
    featherPlate(g, f, w, MIN.hua, 0.36, 1);
  }
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (!f || !f.base || !f.tip) continue;
    featherPlate(g, f, 3.4, i % 2 ? INK.zhong : MIN.huaDeep, 0.4, 1);
    line(g, f.base, at(f.base, f.tip, 0.7), 0.5, INK_SOFT, 0.4);
  }
}

function drawBody(g, pel) {
  const body = pel.body;
  if (!body || !body.smooth) return;
  const poly = body.smooth;
  // 胸腹：白粉
  g.save();
  g.globalAlpha = 0.96;
  g.fillStyle = BODY_WHITE;
  smoothPath(g, poly, true);
  g.fill();
  g.restore();
  g.save();
  smoothPath(g, poly, true);
  g.clip();
  // 花青灰背：沿背线往体内推（工笔的双色鸟：背深、胸白，交界一条硬边）
  if (body.backLine && body.backLine.length > 4) {
    const xs = poly.map((p) => p.x);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const inner = body.backLine.map((p, i, arr) => {
      const u = i / Math.max(1, arr.length - 1);
      return {
        x: p.x + (cx - p.x) * (0.55 + 0.5 * Math.sin(u * Math.PI)),
        y: p.y + 30 + 20 * Math.sin(u * Math.PI),
      };
    });
    const mantle = [...body.backLine, ...inner.slice().reverse()];
    flat(g, mantle, MIN.hua, 0.46);
    washFace(g, mantle, {color: MIN.luo, alpha: 0.16, seed: SEED.rider + ':mantle', mottle: 6, tide: 0.1});
    // 交界线：一条墨线把背和胸分开
    const split = body.backLine.map((p, i, arr) => {
      const u = i / Math.max(1, arr.length - 1);
      return {x: p.x + (cx - p.x) * (0.4 + 0.34 * Math.sin(u * Math.PI)), y: p.y + 24 + 12 * Math.sin(u * Math.PI)};
    });
    ruleLine(g, split, 1.0, INK.nong, 0.42);
    // 背上四道顺着轮廓的长羽（不是一排排小扇贝——那些小弧在 1080p 下会读成鱼鳞）
    for (let r = 0; r < 4; r++) {
      const q = body.backLine[Math.min(body.backLine.length - 1, Math.round((0.16 + r * 0.2) * (body.backLine.length - 1)))];
      const q2 = body.backLine[Math.min(body.backLine.length - 1, Math.round((0.3 + r * 0.17) * (body.backLine.length - 1)))];
      g.save();
      g.globalAlpha = 0.34 - r * 0.04;
      g.strokeStyle = INK.zhong;
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(q.x + 5, q.y + 13 + r * 5);
      g.quadraticCurveTo((q.x + q2.x) / 2 - 2, q.y + 22 + r * 7, q2.x + 2, q2.y + 17 + r * 4);
      g.stroke();
      g.restore();
    }
    ruleLine(g, body.backLine, 1.2, INK.zhong, 0.4);
  }
  // 腹下的一点暖影
  const box = poly.reduce((b, p) => ({
    x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), y0: Math.min(b.y0, p.y), y1: Math.max(b.y1, p.y),
  }), {x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9});
  washFace(g, [
    {x: box.x0 + (box.x1 - box.x0) * 0.2, y: box.y1 - (box.y1 - box.y0) * 0.22},
    {x: box.x1 - (box.x1 - box.x0) * 0.24, y: box.y1 - (box.y1 - box.y0) * 0.2},
    {x: box.x1 - (box.x1 - box.x0) * 0.34, y: box.y1},
    {x: box.x0 + (box.x1 - box.x0) * 0.26, y: box.y1},
  ], {color: MIN.moHuang, alpha: 0.12, seed: SEED.rider + ':belly', mottle: 4, tide: 0});
  // 软羽只用背上那四道长笔；rig 的 featherRows 是给远景用的短弧，
  // 在这个尺寸下会变成白腹上的一排"鱼骨"，故不再叠。
  g.restore();
  // 胸腹的软羽：几道极淡的暖灰长笔，白腹才不是一块剪纸
  for (let i = 0; i < 4; i++) {
    const yy = box.y1 - (box.y1 - box.y0) * (0.2 + i * 0.075);
    const xa = box.x0 + (box.x1 - box.x0) * (0.26 + i * 0.075);
    const xb = xa + (box.x1 - box.x0) * 0.16;
    g.save();
    g.globalAlpha = 0.22 - i * 0.03;
    g.strokeStyle = MIN.luo;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(xa, yy);
    g.quadraticCurveTo((xa + xb) / 2, yy + 3.4, xb, yy - 1.2);
    g.stroke();
    g.restore();
  }
  // 轮廓：铁线一圈（重一点，白鸟在浅绢上要靠它读出来）
  ruleLine(g, [...poly, poly[0]], 2.3, INK_LINE, 0.97, true);
  // 背线：加粗一笔
  if (body.backLine && body.backLine.length > 3) {
    ruleLine(g, body.backLine, 2.5, INK_LINE, 0.95);
    ruleLine(g, body.backLine.map((p) => ({x: p.x, y: p.y + 2}), ), 0.75, MIN.hua, 0.4);
  }
  // 三级飞羽（肩羽）由翼自己画；rig 的 scapulars 是"给背面看的短羽"，
  // 在这个侧视角度会从翼下伸到白腹上，读成一排鱼骨，故不叠。
}

function drawNeck(g, pel) {
  const nd = pel.neckDetail;
  if (!nd || !nd.path || !nd.widths) return;
  const path = nd.path;
  const widths = nd.widths;
  const wAt = (t) => Math.max(2, widths[Math.min(widths.length - 1, Math.round(t * (widths.length - 1)))]);
  inkStroke(g, path, {
    width: (t) => wAt(t) * 0.96, color: BODY_WHITE, alpha: 0.97, seed: SEED.rider + ':neckfill',
    taperIn: 0.02, taperOut: 0.04, jitter: 0.02, smooth: true,
  });
  // 颈背的灰（双色鸟）
  inkStroke(g, offsetPoly(path, (t, i) => widths[i] * 0.22), {
    width: (t) => wAt(t) * 0.56, color: MIN.hua, alpha: 0.32, seed: SEED.rider + ':necksh',
    taperIn: 0.1, taperOut: 0.2, smooth: true,
  });
  const back = offsetPoly(path, (t, i) => -Math.max(1.2, widths[i] * 0.47));
  const front = offsetPoly(path, (t, i) => Math.max(1.2, widths[i] * 0.47));
  ruleLine(g, back, 1.7, INK_LINE, 0.94);
  ruleLine(g, front, 1.2, INK_LINE, 0.7);
  // 三道颈纹
  for (let i = 0; i < 3; i++) {
    const k = Math.round((0.4 + i * 0.16) * (path.length - 1));
    const p = path[k];
    const w = widths[k] * 0.62;
    const n = normalOf(sub(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)]));
    line(g, {x: p.x - n.x * w, y: p.y - n.y * w}, {x: p.x + n.x * w, y: p.y + n.y * w}, 0.5, INK_SOFT, 0.34);
  }
  // 项圈：朱砂一圈 + 小铜铃
  const ci = Math.round(path.length * 0.1);
  const cp = path[ci];
  const cw = widths[ci] * 0.98;
  const cn = normalOf(sub(path[Math.min(path.length - 1, ci + 1)], path[Math.max(0, ci - 1)]));
  const a = {x: cp.x - cn.x * cw, y: cp.y - cn.y * cw};
  const b = {x: cp.x + cn.x * cw, y: cp.y + cn.y * cw};
  line(g, a, b, 3.0, MIN.zhu, 0.72);
  line(g, a, b, 0.8, MIN.zhuDeep, 0.55);
  const bp = {x: cp.x + cn.x * cw * 0.5, y: cp.y + cn.y * cw * 0.5};
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = MIN.jin;
  g.beginPath();
  g.arc(bp.x, bp.y, 2.1, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, bp.x, bp.y, 2.1, 0.6, INK_LINE, 0.7, 12);
}

function offsetPoly(path, fn) {
  const nrm = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    nrm.push({x: nx / len, y: ny / len});
  }
  return path.map((p, i) => ({x: p.x + nrm[i].x * fn(i / Math.max(1, path.length - 1), i), y: p.y + nrm[i].y * fn(i / Math.max(1, path.length - 1), i)}));
}

function drawHead(g, pel) {
  const hd = pel.headDetail;
  if (!hd || !hd.smooth) return;
  const pts = hd.smooth;
  g.save();
  g.globalAlpha = 0.97;
  g.fillStyle = BODY_WHITE;
  smoothPath(g, pts, true);
  g.fill();
  g.restore();
  // 头顶一抹花青（冠后）+ 颊上一小块赭
  g.save();
  smoothPath(g, pts, true);
  g.clip();
  const hx = hd.eye ? hd.eye.x : pts[0].x;
  const hy = hd.eye ? hd.eye.y : pts[0].y;
  washFace(g, [
    {x: hx - 24, y: hy - 20}, {x: hx + 6, y: hy - 22}, {x: hx + 10, y: hy + 2}, {x: hx - 22, y: hy + 4},
  ], {color: MIN.hua, alpha: 0.38, seed: SEED.rider + ':cap', mottle: 3, tide: 0, smooth: false});
  washFace(g, [
    {x: hx - 2, y: hy + 6}, {x: hx + 16, y: hy + 4}, {x: hx + 16, y: hy + 16}, {x: hx - 2, y: hy + 16},
  ], {color: MIN.moHuang, alpha: 0.2, seed: SEED.rider + ':cheek', mottle: 2, tide: 0, smooth: false});
  g.restore();
  ruleLine(g, [...pts, pts[0]], 1.6, INK_LINE, 0.92, true);
  const eye = hd.eye;
  if (eye) {
    g.save();
    g.globalAlpha = 0.95;
    g.fillStyle = '#FCF7EA';
    g.beginPath();
    g.arc(eye.x, eye.y, eye.r * 1.18, 0, TAU);
    g.fill();
    g.restore();
    ringRule(g, eye.x, eye.y, eye.r * 1.18, 0.75, MIN.zhe, 0.55, 16);
    g.save();
    g.globalAlpha = 0.96;
    g.fillStyle = INK_LINE;
    g.beginPath();
    g.arc(eye.x, eye.y, eye.r * 0.72, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.globalAlpha = 0.95;
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.arc(eye.x - eye.r * 0.26, eye.y - eye.r * 0.32, eye.r * 0.22, 0, TAU);
    g.fill();
    g.restore();
    // 眼皮：一道朱砂 + 一道墨，眼才"是画出来的"而不是贴上去的
    line(g, {x: eye.x - eye.r * 1.15, y: eye.y - eye.r * 0.86}, {x: eye.x + eye.r * 1.0, y: eye.y - eye.r * 1.12}, 0.85, MIN.zhu, 0.45);
    line(g, {x: eye.x - eye.r * 1.1, y: eye.y - eye.r * 1.22}, {x: eye.x + eye.r * 0.96, y: eye.y - eye.r * 1.5}, 0.5, INK_SOFT, 0.4);
  }
  if (pel.crest && pel.crest.plumes) {
    for (let i = 0; i < pel.crest.plumes.length; i++) {
      const f = pel.crest.plumes[i];
      ruleLine(g, [f.base, f.ctrl, f.tip], 0.85, INK_LINE, 0.7);
      ruleLine(g, [f.base, f.ctrl, f.tip].map((p) => ({x: p.x, y: p.y + 1})), 0.4, INK_SOFT, 0.32);
    }
  }
}

/**
 * 喉囊：下喙挂着的这只袋。v2 的关键修正是**先画囊、再画喙**：
 * 旧序把囊叠在半透明的上喙之上，桥的斜格透过来，整只喙读成一张渔网。
 * 工笔的做法是"色不盖线、线不盖色"——囊是平涂的一块朱砂，喙是压在上面的一条硬边。
 */
function drawPouch(g, bd) {
  const pouch = bd.pouch;
  if (!pouch || !pouch.outline || pouch.outline.length < 4) return;
  const out = pouch.outline;
  const deep = pouch.deepest;
  const gape = bd.gape;
  // 袋：淡胭脂打底，袋口与袋底积深色——不是一块平涂的朱砂硬片
  flatSmooth(g, out, MIN.zhu, 0.2);
  flatSmooth(g, out, MIN.luo, 0.16);
  if (deep) veil(g, deep.x - 3, deep.y - 9, 18, 12, 0.1, MIN.luo);
  // 袋底一条深胭脂的"积色"：沿下缘的几段粗线，袋才有重量
  const low = deep ? out.filter((p) => p.y > deep.y - 14) : [];
  if (low.length > 1) {
    segs(g, low.map((p, i) => (i < low.length - 1 ? [p.x, p.y, low[i + 1].x, low[i + 1].y] : null)).filter(Boolean),
      3.0, MIN.zhuDeep, 0.26);
  }
  // 两道折线：从喙底拉向袋底，袋才不是一片硬纸
  if (gape && gape.length > 4 && deep) {
    for (let i = 0; i < 2; i++) {
      const k = Math.round((0.3 + i * 0.3) * (gape.length - 1));
      const p = gape[k];
      const q = {x: deep.x - 2 + i * 3, y: deep.y - 4 + i * 5};
      g.save();
      g.globalAlpha = 0.34;
      g.strokeStyle = MIN.yan;
      g.lineWidth = 0.85;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.quadraticCurveTo((p.x + q.x) / 2 + 2.5, (p.y + q.y) / 2 + 2, q.x, q.y);
      g.stroke();
      g.restore();
    }
  }
  // 边线：一圈胭脂（细）；袋口与颈的交界压一笔墨，袋才挂在颈上
  ruleLine(g, [...out, out[0]], 1.05, MIN.yan, 0.64, true);
  if (pouch.throat && gape && gape[0]) line(g, pouch.throat, gape[0], 0.9, INK_LINE, 0.5);
}

function drawBeak(g, pel) {
  const bd = pel.beakDetail;
  if (!bd) return;
  const bill = bd.topOutline;
  const gape = bd.gape;
  // 囊在下：先落这一块
  drawPouch(g, bd);
  if (!bill || !gape || bill.length < 6 || gape.length < 4) return;
  const ridge = bill.slice(0, gape.length);
  const hook = bill[gape.length];
  // 上喙：赭黄平涂（0.82 的实色，纸上是一只鸟的喙，不是一层纱）
  flat(g, bill, MIN.zheLight, 0.84);
  flat(g, bill, MIN.zhe, 0.14);
  // 外轮廓：铁线一圈
  ruleLine(g, [...bill, bill[0]], 1.2, INK_LINE, 0.9, true);
  // 喙脊：一根硬墨线 + 一线白粉高光 + 一线极淡朱砂（朱砂只露一点，不当主体）
  ruleLine(g, ridge, 1.25, INK_LINE, 0.92);
  ruleLine(g, ridge.map((p) => ({x: p.x, y: p.y + 1.7})), 0.6, BODY_WHITE, 0.55);
  ruleLine(g, ridge.map((p) => ({x: p.x, y: p.y + 3.6})), 0.5, MIN.zhu, 0.26);
  // 喙与囊的分界（喙底）：比外轮廓轻，读得出"上下喙"
  ruleLine(g, gape, 0.95, INK_LINE, 0.62);
  // 尖端下钩：钩尖再压一小笔，喙才有"钩"
  if (hook) {
    ruleLine(g, [
      {x: hook.x - 5.2, y: hook.y - 2.6}, {x: hook.x + 0.4, y: hook.y + 0.6}, {x: hook.x - 1.6, y: hook.y + 3.2},
    ], 1.3, INK_LINE, 0.9);
  }
  // 鼻孔：喙脊中段一道短缝 + 一点点深色
  if (ridge.length > 5) {
    const np = ridge[Math.round(ridge.length * 0.22)];
    line(g, {x: np.x, y: np.y + 1.4}, {x: np.x + 3.6, y: np.y + 2.2}, 0.65, INK_LINE, 0.66);
    g.save();
    g.globalAlpha = 0.4;
    g.fillStyle = MIN.zheDeep;
    g.beginPath();
    g.ellipse(np.x + 2.2, np.y + 2.4, 1.6, 0.8, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}

/**
 * 一排覆羽：把 rig 给的 5 片拖尾羽按 k 向"肩—腕"线收拢，等距复制成第二、第三排。
 * k=0 就是 rig 自己的那一排（沿拖尾缘）；k 越大越靠翼的内侧、越短越淡。
 * 这是工笔"叠瓦"的读法：三排整齐的弧，而不是散落的几笔。
 */
function covertRow(g, wing, k, alpha) {
  if (!wing.coverts || !wing.shoulder || !wing.wrist) return;
  const sc = wing.shoulder;
  const wr = wing.wrist;
  const d = sub(wr, sc);
  const dd = d.x * d.x + d.y * d.y || 1;
  const toSpine = (p) => {
    const u = Math.max(0, Math.min(1, ((p.x - sc.x) * d.x + (p.y - sc.y) * d.y) / dd));
    return {x: sc.x + d.x * u, y: sc.y + d.y * u};
  };
  for (let i = 0; i < wing.coverts.length; i++) {
    const c = wing.coverts[i];
    if (!c || !c.base || !c.tip) continue;
    const ctrl = c.ctrl || at(c.base, c.tip, 0.5);
    scallop(g, {
      base: at(c.base, toSpine(c.base), k),
      ctrl: at(ctrl, toSpine(ctrl), k),
      tip: at(c.tip, toSpine(c.tip), k),
    }, alpha);
  }
}

function drawWing(g, wing, tail, far) {
  if (!wing || !wing.outline) return;
  const a = far ? 0.55 : 1;
  const sh = wing.shoulder;
  const wr = wing.wrist;
  if (!sh || !wr) return;
  // 翼板：按 rig 的轮廓实色平涂。半透明的花青会让白腹透成"鱼肚"，
  // 这是旧稿整只鸟被读成鱼的根本原因；实色之后它才是盖在背上的翼。
  const pts = wing.outline;
  flat(g, pts, MIN.hua, 0.8 * a);
  flat(g, pts, MIN.luo, 0.12 * a);
  // 翼内三道顺着翼骨的长羽线
  for (let i = 0; i < 3; i++) {
    const p0 = {x: sh.x + 7 + i * 2, y: sh.y + 9 + i * 5};
    const p1 = {x: wr.x - 4 + i * 2, y: wr.y - 3 + i * 4};
    line(g, p0, p1, 0.65, INK.zhong, 0.36 * a);
  }
  // 轮廓 + 前缘重墨 + 一线泥金
  ruleLine(g, [...pts, pts[0]], far ? 1.1 : 1.9, INK_LINE, 0.92 * a, true);
  if (wing.leading && wing.leading.length > 2) {
    ruleLine(g, wing.leading, far ? 0.9 : 1.7, INK.nong, 0.74 * a);
    ruleLine(g, offsetPoly(wing.leading, () => (far ? 1.0 : 1.6)), far ? 0.35 : 0.6, MIN.jin, 0.4 * a);
  }
  if (wing.trailing && wing.trailing.length > 3) {
    ruleLine(g, wing.trailing, 3.4, MIN.huaDeep, 0.26 * a);
  }
  // 腕上一道深色"护腕"，把翼尖和车把分开
  line(g, {x: wr.x - 7, y: wr.y - 11}, {x: wr.x + 3, y: wr.y + 5}, 2.4, MIN.zheDeep, 0.5 * a);
  // 初级飞羽：腕前四片硬羽，压在把套上
  if (wing.primaries) {
    for (let i = 0; i < wing.primaries.length; i++) {
      featherPlate(g, wing.primaries[i], i < 2 ? 5.6 : 4.6, INK.zhong, 0.5 * a, a);
    }
    for (let i = 0; i < wing.primaries.length; i++) {
      const f = wing.primaries[i];
      const ctrl = f.ctrl || at(f.base, f.tip, 0.5);
      ruleLine(g, [f.base, ctrl, f.tip], 0.5, MIN.zheDeep, 0.4 * a);
    }
  }
  if (wing.gripFeathers) {
    for (let i = 0; i < Math.min(2, wing.gripFeathers.length); i++) {
      featherPlate(g, wing.gripFeathers[i], 2.8, MIN.luo, 0.2 * a, a);
    }
  }
}

function drawLeg(g, leg, far) {
  if (!leg) return;
  const a = far ? 0.62 : 1;
  // 一段腿：白粉平涂 + 两侧都压墨线（v1 只压一侧，另一侧是 0.5 的软线，
  // 白腿压在白翼上就散成一根白条）。近侧还补一道极淡的花青，读得出圆柱。
  const cap = (p, q, w) => {
    const n = mul(normalOf(sub(q, p)), w * 0.5);
    flat(g, [add(p, n), add(q, n), sub(q, n), sub(p, n)], '#F2E6D2', 0.97 * a);
    line(g, add(p, n), add(q, n), 1.15, INK_LINE, 0.88 * a);
    line(g, sub(p, n), sub(q, n), 0.95, INK_LINE, 0.74 * a);
    line(g, p, q, w * 0.42, MIN.hua, 0.13 * a);
  };
  cap(leg.hip, leg.knee, 6.0);
  cap(leg.knee, leg.ankle, 4.2);
  // 胫上的三片鳞（界画的小横线，脚才不是一根管子）
  for (let i = 1; i <= 3; i++) {
    const p = at(leg.knee, leg.ankle, 0.18 + i * 0.16);
    const n = mul(normalOf(sub(leg.ankle, leg.knee)), 2.1);
    line(g, add(p, n), sub(p, n), 0.5, INK_SOFT, 0.4 * a);
  }
  ringRule(g, leg.knee.x, leg.knee.y, 2.2, 0.85, INK_LINE, 0.72 * a, 14);
  ringRule(g, leg.ankle.x, leg.ankle.y, 1.8, 0.7, INK_LINE, 0.62 * a, 14);
  const foot = leg.foot;
  if (foot && foot.outline) {
    flatSmooth(g, foot.outline, MIN.moHuang, 0.34 * a);
    flatSmooth(g, foot.outline, '#F2E6D2', 0.4 * a);
    ruleLine(g, [...foot.outline, foot.outline[0]], 0.95, INK_LINE, 0.76 * a, true);
    for (const [p, q] of [[foot.heel, foot.ball], [foot.ball, foot.toeA], [foot.ball, foot.toeB], [foot.ball, foot.toeC]]) {
      if (!p || !q) continue;
      line(g, p, q, 0.55, INK_SOFT, 0.45 * a);
    }
    for (const [p, q] of [[foot.toeA, foot.clawA], [foot.toeB, foot.clawB], [foot.toeC, foot.clawC]]) {
      if (!p || !q) continue;
      line(g, p, q, 0.65, INK_LINE, 0.66 * a);
    }
  }
}

function drawBellRipple(g, bike, t, bellT) {
  const u = (t - bellT) / 0.6;
  if (u <= 0 || u >= 1) return;
  const bar = bike.barPath;
  if (!bar || bar.length < 3) return;
  const base = bar[Math.max(0, bar.length - 3)];
  for (let i = 0; i < 2; i++) {
    const v = u * 1.15 - i * 0.24;
    if (v <= 0 || v >= 1) continue;
    const r = 5 + (1 - (1 - v) ** 3) * 30;
    g.save();
    g.globalAlpha = (1 - v) * 0.44;
    g.strokeStyle = INK_SOFT;
    g.lineWidth = 1.4 - v * 0.7;
    g.beginPath();
    g.arc(base.x - 1.5, base.y + 6.5, r, -1.0, 1.0);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------
/** 宋式小物件：车头挂一只酒葫芦（赭石双球 + 朱砂绳 + 木塞）。 */
function drawGourd(g, bike) {
  const p = bike.headTubeTop || bike.barPath?.[bike.barPath.length - 1];
  if (!p) return;
  const x = p.x + 7.5;
  const y = p.y + 21;
  // 绳
  line(g, {x: p.x + 3.2, y: p.y + 4}, {x, y: y - 9.5}, 0.5, MIN.zhuDeep, 0.7);
  // 上小下大两个球
  flatSmooth(g, circlePts(x, y - 4.2, 3.4, 14), MIN.zhe, 0.5);
  flatSmooth(g, circlePts(x, y, 5.4, 16), MIN.zhe, 0.52);
  flatSmooth(g, circlePts(x - 1.4, y - 1.4, 2.2, 12), MIN.zheLight, 0.26);
  ruleLine(g, circlePts(x, y - 4.2, 3.4, 14), 0.7, INK_LINE, 0.72, true);
  ruleLine(g, circlePts(x, y, 5.4, 16), 0.8, INK_LINE, 0.76, true);
  line(g, {x: x - 2.2, y: y - 6.6}, {x: x + 2.2, y: y - 6.6}, 0.9, MIN.zheDeep, 0.6);
  flatRect(g, x - 1.6, y - 8.2, 3.2, 1.8, MIN.moHuang, 0.7);
}

export function drawJiehuaRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const pel = pose.pelican;
  const bike = pose.bike;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 3;
  const wheelAngle = bike.meta ? bike.meta.wheelAngle : 0;

  drawLeg(g, pel.legFar, true);
  drawWing(g, pel.wingFar, pel.tail, true);
  drawCrank(g, bike.crankArmFar, bike.pedalPlatformFar, false);

  drawWheel(g, bike.rearWheel, wheelAngle, false);
  drawWheel(g, bike.frontWheel, wheelAngle, false);
  drawFrame(g, bike);
  drawDrive(g, bike);
  drawSaddleBlanket(g, bike);
  drawScrollBox(g, bike);
  drawGourd(g, bike);
  drawCrank(g, bike.crankArmNear, bike.pedalPlatformNear, true);

  drawTail(g, pel.tail);
  drawBody(g, pel);
  drawNeck(g, pel);
  drawHead(g, pel);
  drawBeak(g, pel);
  drawWing(g, pel.wingNear, pel.tail, false);
  drawLeg(g, pel.legNear, false);

  drawBell(g, bike, lt);
  drawBellRipple(g, bike, lt, 2.3);
}

export default drawJiehuaRider;