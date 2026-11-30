// S06 · 人、驴、酒坛、白鹅——市井的"点景人物"。
//
// 清明上河图的密度靠人物撑起来，但人物不能抢骑手：
//   近景 150–170 单位（读得出回头、抬手、挑担）
//   中层  80–100 单位（街上的行人，读得出走动）
//   桥面  24–30 单位（一团人一起动，读不出表情）
// 所有动作都是 localT 与骑手 x 的纯函数：回头的人按 |x − riderX| 排队错峰，
// 不用任何状态记录（场景卡 §技术提醒）。
import {TAU, clamp01, lerp, window01, hump, easeOut} from './layout.js';
import {MIN, INK, SILK, SEED, BEATS} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatSmooth, flatRect, washFace, dabs, inkStroke, hashUnit,
  withAlpha, circlePts, ringRule, at, add, sub, mul, unitOf, normalOf,
} from './geo.js';

// ---------------------------------------------------------------------------
// 基本零件
// ---------------------------------------------------------------------------
function limb(g, a, b, w, color, alpha) {
  rule(g, a.x, a.y, b.x, b.y, w, color, alpha);
}

/** 头：一个椭圆 + 一顶冠/髻 + 一个朝向鼻子的小尖（回头就读这个）。 */
function personHead(g, x, y, r, o) {
  const turn = o.turn ?? 0;
  const col = o.ink ?? INK.nong;
  g.save();
  g.globalAlpha = 0.9;
  g.fillStyle = o.skin ?? SILK.bright;
  g.beginPath();
  g.ellipse(x, y, r * 0.92, r, 0, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, x, y, r * 0.92, r * 0.22, col, 0.42);
  // 发/须：脑后压一片淡墨（没有这一片，头就是一个白蛋）
  g.save();
  g.beginPath();
  g.ellipse(x, y, r * 0.92, r, 0, 0, TAU);
  g.clip();
  flat(g, [
    {x: x - r * 1.1, y: y - r * 1.1}, {x: x + r * 1.1, y: y - r * 1.1},
    {x: x + r * 1.1, y: y - r * 0.34}, {x: x - r * 0.1, y: y - r * 0.16},
    {x: x - r * 1.1, y: y - r * 0.42},
  ], col, 0.34);
  // 颊上一点血色（淡赭，不是腮红）
  flat(g, [{x: x + turn * r * 0.1, y: y + r * 0.1}, {x: x + turn * r * 0.8, y: y + r * 0.02},
    {x: x + turn * r * 0.86, y: y + r * 0.5}, {x: x + turn * r * 0.16, y: y + r * 0.6}], MIN.zheLight, 0.12);
  g.restore();
  // 鼻尖/朝向
  rule(g, x + turn * r * 0.8, y - r * 0.1, x + turn * r * 1.25, y + r * 0.18, r * 0.2, col, 0.55);
  // 眼一点 + 眉一短笔（近景才画）
  if (o.detail) {
    segs(g, [[x + turn * r * 0.35, y - r * 0.16, x + turn * r * 0.55, y - r * 0.16]], Math.max(0.5, r * 0.1), col, 0.7);
    segs(g, [[x + turn * r * 0.24, y - r * 0.42, x + turn * r * 0.62, y - r * 0.4]], Math.max(0.4, r * 0.075), col, 0.5);
  }
  // 冠 / 髻 / 斗笠
  const hat = o.hat ?? 'ji';
  if (hat === 'ji') {
    g.save();
    g.fillStyle = col;
    g.globalAlpha = 0.72;
    g.beginPath();
    g.ellipse(x - r * 0.1, y - r * 0.92, r * 0.5, r * 0.4, 0, 0, TAU);
    g.fill();
    g.restore();
  } else if (hat === 'fu') {
    // 幞头：一块方巾 + 两根脚
    flat(g, [
      {x: x - r * 1.05, y: y - r * 0.75}, {x: x + r * 1.05, y: y - r * 0.75},
      {x: x + r * 0.8, y: y - r * 1.7}, {x: x - r * 0.8, y: y - r * 1.7},
    ], col, 0.62);
    ruleLine(g, [
      {x: x - r * 1.05, y: y - r * 0.75}, {x: x + r * 1.05, y: y - r * 0.75},
      {x: x + r * 0.8, y: y - r * 1.7}, {x: x - r * 0.8, y: y - r * 1.7},
    ], Math.max(0.5, r * 0.12), col, 0.6, true);
    segs(g, [
      [x - r * 0.9, y - r * 1.3, x - r * 1.7, y - r * 0.5],
      [x + r * 0.9, y - r * 1.3, x + r * 1.7, y - r * 0.5],
    ], Math.max(0.4, r * 0.1), col, 0.5);
  } else if (hat === 'li') {
    // 斗笠
    flat(g, [
      {x: x - r * 2.1, y: y - r * 0.62}, {x: x - r * 0.7, y: y - r * 1.85},
      {x: x + r * 0.7, y: y - r * 1.85}, {x: x + r * 2.1, y: y - r * 0.62},
      {x, y: y - r * 0.35},
    ], MIN.moHuang, 0.42);
    ruleLine(g, [
      {x: x - r * 2.1, y: y - r * 0.62}, {x: x - r * 0.7, y: y - r * 1.85},
      {x: x + r * 0.7, y: y - r * 1.85}, {x: x + r * 2.1, y: y - r * 0.62},
    ], Math.max(0.5, r * 0.14), col, 0.55);
  }
}

/**
 * 一个人（界画点景）。
 * spec: {x, y(脚), h, facing(1/-1), robe, hat, turn, armUp, lean, load, phase, walk, ink}
 */
export function drawPerson(g, s) {
  const h = s.h;
  // 脚下的一小片接触影（没有它，人就像浮在绢上）
  g.save();
  g.globalAlpha = 0.16;
  g.fillStyle = INK.zhong;
  g.beginPath();
  g.ellipse(s.x, s.y + 0.6, h * 0.14, h * 0.026, 0, 0, TAU);
  g.fill();
  g.restore();
  const turn = s.turn ?? 0;
  const facing = s.facing ?? 1;
  const lean = (s.lean ?? 0) + turn * 0.05 * facing;
  const ink = s.ink ?? INK.nong;
  const robe = s.robe ?? MIN.bai;
  const walk = s.walk ?? 0;
  const ph = s.phase ?? 0;
  const swing = Math.sin(ph) * walk;
  const bob = Math.abs(Math.cos(ph)) * h * 0.012 * walk;
  const y = s.y - bob;
  const headR = h * 0.073;
  const hipY = y - h * 0.44;
  const shY = y - h * 0.78;
  const kneeY = y - h * 0.22;
  const waistY = y - h * 0.52;
  // 腿
  const legSpread = h * 0.05;
  limb(g, {x: s.x - legSpread, y: hipY}, {x: s.x - legSpread - swing * h * 0.05, y: kneeY}, h * 0.034, ink, 0.72);
  limb(g, {x: s.x - legSpread - swing * h * 0.05, y: kneeY}, {x: s.x - legSpread - swing * h * 0.09, y}, h * 0.029, ink, 0.66);
  limb(g, {x: s.x + legSpread, y: hipY}, {x: s.x + legSpread + swing * h * 0.05, y: kneeY}, h * 0.034, ink, 0.6);
  limb(g, {x: s.x + legSpread + swing * h * 0.05, y: kneeY}, {x: s.x + legSpread + swing * h * 0.09, y}, h * 0.029, ink, 0.56);
  // 脚：一只鞋（不是一根横线）
  for (const k of [-1, 1]) {
    const fx = s.x + k * (legSpread + swing * h * 0.09);
    flat(g, [
      {x: fx - facing * h * 0.012, y}, {x: fx + facing * h * 0.026, y},
      {x: fx + facing * h * 0.03, y: y - h * 0.028}, {x: fx - facing * h * 0.004, y: y - h * 0.03},
    ], ink, 0.5);
  }
  // 袍：肩到摆的梯形（下摆随走步略开）
  const hemY = y - h * 0.3;
  // 六点袍：肩 → 腰 → 摆。四点梯形（v1）没有腰，人就是一顶帐篷。
  const body = [
    {x: s.x - h * 0.081 + lean * h * 0.2, y: shY},
    {x: s.x + h * 0.081 + lean * h * 0.2, y: shY},
    {x: s.x + h * 0.066, y: waistY},
    {x: s.x + h * 0.105 + swing * h * 0.02, y: hemY},
    {x: s.x - h * 0.105 + swing * h * 0.02, y: hemY},
    {x: s.x - h * 0.066, y: waistY},
  ];
  flat(g, body, robe, 0.66);
  if (s.robeWash) washFace(g, body, {color: s.robeWash, alpha: 0.18, seed: (s.seed ?? 'p') + ':robe', mottle: 5, tide: 0.2});
  ruleLine(g, body, h * 0.016, ink, 0.72, true);
  // 腰带
  segs(g, [[s.x - h * 0.085, y - h * 0.5, s.x + h * 0.085, y - h * 0.5]], h * 0.02, ink, 0.5);
  // 领口（交领两笔）
  segs(g, [
    [s.x - h * 0.05 + lean * h * 0.2, shY + h * 0.01, s.x, shY + h * 0.12],
    [s.x + h * 0.05 + lean * h * 0.2, shY + h * 0.01, s.x, shY + h * 0.12],
  ], h * 0.014, ink, 0.55);
  // 衣纹：两三笔竖褶，袍子才不是一块梯形板；下摆再压一道暗
  segs(g, [
    [s.x - h * 0.032, shY + h * 0.17, s.x - h * 0.048, hemY + h * 0.015],
    [s.x + h * 0.026, shY + h * 0.2, s.x + h * 0.04, hemY],
    [s.x - h * 0.062, shY + h * 0.24, s.x - h * 0.076, hemY + h * 0.01],
  ], h * 0.009, ink, 0.28);
  flat(g, [
    {x: s.x - h * 0.105 + swing * h * 0.02, y: hemY}, {x: s.x + h * 0.105 + swing * h * 0.02, y: hemY},
    {x: s.x + h * 0.1 + swing * h * 0.02, y: hemY + h * 0.03}, {x: s.x - h * 0.1 + swing * h * 0.02, y: hemY + h * 0.03},
  ], INK.zhong, 0.1);
  // 手臂：一段"袖"（有宽度的梯形）+ 一只"手"（一个小圆）。
  // v1 是两根等宽的线，1080p 上读不出袖，人物就只剩一个梯形身子。
  const shL = {x: s.x - h * 0.07 + lean * h * 0.2, y: shY + h * 0.02};
  const shR = {x: s.x + h * 0.07 + lean * h * 0.2, y: shY + h * 0.02};
  const armUp = s.armUp ?? 0;
  const handR = {x: shR.x + facing * h * 0.09, y: shY + h * 0.2 - armUp * h * 0.34};
  const handL = {x: shL.x - facing * h * 0.05, y: shY + h * 0.2 - armUp * h * 0.1};
  const midR = {x: (shR.x + handR.x) / 2 + facing * h * 0.02, y: (shR.y + handR.y) / 2};
  const midL = {x: (shL.x + handL.x) / 2 - facing * h * 0.02, y: (shL.y + handL.y) / 2};
  const sleeve = (a, b, w0, w1, al) => {
    const n = normalOf(sub(b, a));
    const q = [add(a, mul(n, w0)), add(b, mul(n, w1)), sub(b, mul(n, w1)), sub(a, mul(n, w0))];
    flat(g, q, robe, 0.8);
    ruleLine(g, [...q, q[0]], h * 0.013, ink, al, true);
  };
  const hand = (p, al) => {
    g.save();
    g.globalAlpha = 0.9;
    g.fillStyle = s.skin ?? SILK.bright;
    g.beginPath();
    g.arc(p.x, p.y, h * 0.021, 0, TAU);
    g.fill();
    g.restore();
    ringRule(g, p.x, p.y, h * 0.021, h * 0.012, ink, al, 10);
  };
  sleeve(shL, midL, h * 0.036, h * 0.031, 0.56);
  sleeve(midL, handL, h * 0.031, h * 0.02, 0.52);
  hand(handL, 0.5);
  sleeve(shR, midR, h * 0.04, h * 0.034, 0.64);
  sleeve(midR, handR, h * 0.034, h * 0.022, 0.6);
  hand(handR, 0.58);
  // 头（脖子一笔）
  const headX = s.x + lean * h * 0.26;
  const headY = shY - headR * 1.16;
  // 颈：v1 头直接坐在肩上，人就是"头肩一体"的纸片；这里留出一小段脖子
  limb(g, {x: s.x + lean * h * 0.22, y: shY}, {x: headX, y: headY + headR * 0.55}, h * 0.042, ink, 0.52);
  personHead(g, headX, headY, headR, {turn, hat: s.hat, detail: h > 120, ink, skin: s.skin});
  // 扛/挑的东西
  if (s.load === 'carry') {
    // 一根扁担 + 两个筐
    const poleY = shY - h * 0.01;
    rule(g, s.x - facing * h * 0.26, poleY - h * 0.03, s.x + facing * h * 0.26, poleY + h * 0.05, h * 0.018, MIN.moHuang, 0.7);
    for (const k of [-1, 1]) {
      const bx = s.x + k * h * 0.24;
      const by = poleY + h * 0.02 + k * h * 0.03;
      segs(g, [[bx, by, bx, by + h * 0.1]], h * 0.008, INK.zhong, 0.5);
      flat(g, [
        {x: bx - h * 0.06, y: by + h * 0.1}, {x: bx + h * 0.06, y: by + h * 0.1},
        {x: bx + h * 0.045, y: by + h * 0.2}, {x: bx - h * 0.045, y: by + h * 0.2},
      ], MIN.zhe, 0.3);
      ruleLine(g, [
        {x: bx - h * 0.06, y: by + h * 0.1}, {x: bx + h * 0.06, y: by + h * 0.1},
        {x: bx + h * 0.045, y: by + h * 0.2}, {x: bx - h * 0.045, y: by + h * 0.2},
      ], h * 0.01, INK.nong, 0.6, true);
    }
  } else if (s.load === 'staff') {
    ruleLine(g, [
      {x: handR.x + facing * 2, y: handR.y + h * 0.02},
      {x: handR.x + facing * 4, y: y},
    ], h * 0.014, MIN.moHuang, 0.7);
  } else if (s.load === 'basket') {
    const bx = handR.x;
    const by = handR.y + h * 0.02;
    flat(g, [
      {x: bx - h * 0.055, y: by}, {x: bx + h * 0.055, y: by},
      {x: bx + h * 0.04, y: by + h * 0.09}, {x: bx - h * 0.04, y: by + h * 0.09},
    ], MIN.zhe, 0.32);
    ruleLine(g, [
      {x: bx - h * 0.055, y: by}, {x: bx + h * 0.055, y: by},
      {x: bx + h * 0.04, y: by + h * 0.09}, {x: bx - h * 0.04, y: by + h * 0.09},
    ], h * 0.01, INK.nong, 0.6, true);
    // 篮口冒出一截白羽（鹅）
    if (s.goosePeek) {
      ruleLine(g, [
        {x: bx - h * 0.02, y: by},
        {x: bx - h * 0.03, y: by - h * 0.05},
        {x: bx + h * 0.005, y: by - h * 0.07},
      ], h * 0.012, MIN.bai, 0.8);
    }
  }
}

/** 极小的点景（桥面 / 远处街面）：界画的"几笔一个人"。 */
export function drawTiny(g, s) {
  const h = s.h;
  const ink = s.ink ?? INK.zhong;
  const k = h < 60 ? 0.92 : 1;
  const x = s.x;
  const y = s.y;
  const ph = s.phase ?? 0;
  const walk = s.walk ?? 0;
  const sw = Math.sin(ph) * walk * h * 0.15;
  const yb = y - Math.abs(Math.cos(ph)) * walk * h * 0.03;
  const shY = yb - h * 0.7;
  const headR = h * 0.078;
  const armUp = s.armUp ?? 0;
  const turn = s.turn ?? 0;
  const robe = s.robe ?? SILK.bright;
  // 足下影
  g.save();
  g.globalAlpha = 0.12;
  g.fillStyle = INK.zhong;
  g.beginPath();
  g.ellipse(x, y + 0.5, h * 0.15, h * 0.028, 0, 0, TAU);
  g.fill();
  g.restore();
  // 腿：两条短竖（v1 是 0.1h 宽的粗线，30 单位的人腿比袍子还宽）
  limb(g, {x: x - h * 0.045, y: yb}, {x: x - h * 0.05 - sw, y: yb - h * 0.26}, h * 0.07, ink, 0.58 * k);
  limb(g, {x: x + h * 0.045, y: yb}, {x: x + h * 0.05 + sw, y: yb - h * 0.26}, h * 0.07, ink, 0.52 * k);
  // 袍：肩宽、摆略开——一个"人"的剪影，而不是一个白三角
  const body = [
    {x: x - h * 0.085, y: shY}, {x: x + h * 0.085, y: shY},
    {x: x + h * 0.11, y: yb - h * 0.2}, {x: x - h * 0.11, y: yb - h * 0.2},
  ];
  flat(g, body, robe, 0.9);
  ruleLine(g, [...body, body[0]], Math.max(0.5, h * 0.016), ink, 0.62 * k, true);
  // 手臂：一只垂、一只抬。v1 两只一起举过头，整排人读成"钉耙"。
  const handY = shY + h * 0.26 - armUp * h * 0.3;
  limb(g, {x: x + turn * h * 0.02, y: shY + h * 0.05}, {x: x - h * 0.1, y: shY + h * 0.27}, h * 0.05, ink, 0.46 * k);
  limb(g, {x: x + turn * h * 0.02, y: shY + h * 0.05}, {x: x + h * 0.1 + armUp * h * 0.06, y: handY}, h * 0.05, ink, 0.54 * k);
  // 头 + 帽
  g.save();
  g.fillStyle = s.skin ?? SILK.bright;
  g.globalAlpha = 0.94;
  g.beginPath();
  g.arc(x + turn * h * 0.03, shY - headR * 1.15, headR, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, x + turn * h * 0.03, shY - headR * 1.15, headR, Math.max(0.5, h * 0.026), ink, 0.6, 12);
  if (s.hat && s.hat !== 'none') {
    flat(g, [
      {x: x + turn * h * 0.03 - h * 0.1, y: shY - headR * 1.68},
      {x: x + turn * h * 0.03 + h * 0.1, y: shY - headR * 1.68},
      {x: x + turn * h * 0.03 + h * 0.072, y: shY - headR * 2.4},
      {x: x + turn * h * 0.03 - h * 0.072, y: shY - headR * 2.4},
    ], ink, 0.6);
  }
  // 挑担
  if (s.load) {
    rule(g, x - h * 0.34, shY + h * 0.02, x + h * 0.34, shY + h * 0.06, h * 0.035, MIN.moHuang, 0.6);
    for (const kk of [-1, 1]) {
      flat(g, [
        {x: x + kk * h * 0.3 - h * 0.08, y: shY + h * 0.22}, {x: x + kk * h * 0.3 + h * 0.08, y: shY + h * 0.22},
        {x: x + kk * h * 0.3 + h * 0.06, y: shY + h * 0.36}, {x: x + kk * h * 0.3 - h * 0.06, y: shY + h * 0.36},
      ], MIN.zhe, 0.3);
    }
  }
}

// ---------------------------------------------------------------------------
// 驴（酒坛梗的主角之一）
// ---------------------------------------------------------------------------
/**
 * spec: {x, y, h, rear(0..1), turn, seed}
 * rear = 1 时前蹄离地、头后仰（惊了）。
 */
export function drawDonkey(g, s) {
  const h = s.h;
  g.save();
  g.globalAlpha = 0.15;
  g.fillStyle = INK.zhong;
  g.beginPath();
  g.ellipse(s.x, s.y + 0.8, h * 0.34, h * 0.04, 0, 0, TAU);
  g.fill();
  g.restore();
  const rear = clamp01(s.rear ?? 0);
  const x = s.x;
  const y = s.y;
  const ink = INK.nong;
  // v1 的身高比：身体中心在 y-0.52h，腿只剩 31 单位——驴读成"一只带四个小脚的桶"。
  const bodyH = h * 0.4;
  const bodyY = y - h * 0.6 - rear * h * 0.16;
  const lift = rear * h * 0.2;
  // 腿：前腿抬起 + 向后折，后腿撑地
  const legs = [
    {x0: x + h * 0.26, y0: bodyY + bodyH * 0.3, x1: x + h * 0.3, y1: y - lift},
    {x0: x + h * 0.2, y0: bodyY + bodyH * 0.34, x1: x + h * 0.34, y1: y - lift * 0.86},
    {x0: x - h * 0.22, y0: bodyY + bodyH * 0.3, x1: x - h * 0.26, y1: y},
    {x0: x - h * 0.16, y0: bodyY + bodyH * 0.34, x1: x - h * 0.3, y1: y},
  ];
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i];
    const mid = {x: (l.x0 + l.x1) / 2 + (i < 2 ? -h * 0.03 : h * 0.02), y: (l.y0 + l.y1) / 2};
    limb(g, {x: l.x0, y: l.y0}, mid, h * 0.05, ink, 0.72);
    limb(g, mid, {x: l.x1, y: l.y1}, h * 0.042, ink, 0.66);
    // 蹄
    segs(g, [[l.x1 - h * 0.025, l.y1, l.x1 + h * 0.03, l.y1]], h * 0.035, ink, 0.7);
  }
  // 身：一个斜置的椭圆
  const body = circlePts(x, bodyY, 1, 20).map((p, i) => {
    const a = (i / 20) * TAU;
    return {x: x + Math.cos(a) * h * 0.3, y: bodyY + Math.sin(a) * bodyH * 0.52};
  });
  flatSmooth(g, body, MIN.zhe, 0.42);
  flatSmooth(g, body, SILK.bright, 0.1);
  // 腹下压深：驴的体块靠这一片读出来
  washFace(g, [
    {x: x - h * 0.26, y: bodyY + bodyH * 0.1}, {x: x + h * 0.26, y: bodyY + bodyH * 0.1},
    {x: x + h * 0.24, y: bodyY + bodyH * 0.5}, {x: x - h * 0.24, y: bodyY + bodyH * 0.5},
  ], {color: MIN.zheDeep, alpha: 0.1, seed: SEED.donkey + ':belly', mottle: 4, tide: 0.2});
  ruleLine(g, [...body, body[0]], h * 0.016, ink, 0.8);
  // 颈 + 头（rear 时后仰）
  const neckA = -0.62 - rear * 0.55;
  const neck0 = {x: x + h * 0.22, y: bodyY - bodyH * 0.3};
  const neck1 = {x: neck0.x + Math.cos(neckA) * h * 0.4, y: neck0.y + Math.sin(neckA) * h * 0.4};
  limb(g, neck0, neck1, h * 0.12, ink, 0.9);
  limb(g, neck0, neck1, h * 0.075, SILK.bright, 0.62);
  // 鬃：颈背一列短毛（驴和马的读法都在这条线上）
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    const bx = neck0.x + (neck1.x - neck0.x) * u;
    const by = neck0.y + (neck1.y - neck0.y) * u;
    rule(g, bx - h * 0.02, by, bx - h * 0.05, by - h * 0.03, h * 0.012, ink, 0.6);
  }
  const headA = neckA + 0.9 + rear * 0.25;
  const headC = {x: neck1.x + Math.cos(headA) * h * 0.1, y: neck1.y + Math.sin(headA) * h * 0.1};
  flatSmooth(g, circlePts(headC.x, headC.y, h * 0.075, 14).map((p, i) => {
    const a = (i / 14) * TAU;
    return {x: headC.x + Math.cos(a) * h * 0.085, y: headC.y + Math.sin(a) * h * 0.055};
  }), MIN.zhe, 0.34);
  ringRule(g, headC.x, headC.y, h * 0.08, h * 0.014, ink, 0.7, 14);
  // 口鼻
  limb(g, headC, {x: headC.x + Math.cos(headA + 0.3) * h * 0.11, y: headC.y + Math.sin(headA + 0.3) * h * 0.11}, h * 0.05, ink, 0.6);
  // 长耳两根
  for (const k of [-1, 1]) {
    const ea = headA - 1.35 + k * 0.3;
    ruleLine(g, [
      {x: headC.x, y: headC.y - h * 0.05},
      {x: headC.x + Math.cos(ea) * h * 0.12, y: headC.y - h * 0.05 + Math.sin(ea) * h * 0.12},
    ], h * 0.022, ink, 0.75);
  }
  // 尾
  ruleLine(g, [
    {x: x - h * 0.3, y: bodyY - h * 0.02},
    {x: x - h * 0.38, y: bodyY + h * 0.12},
    {x: x - h * 0.36, y: bodyY + h * 0.24},
  ], h * 0.02, ink, 0.6);
  // 背上的鞍布
  flat(g, [
    {x: x - h * 0.16, y: bodyY - bodyH * 0.5}, {x: x + h * 0.16, y: bodyY - bodyH * 0.5},
    {x: x + h * 0.14, y: bodyY - bodyH * 0.22}, {x: x - h * 0.14, y: bodyY - bodyH * 0.22},
  ], MIN.hua, 0.2);
}

/** 酒坛：一个陶罐，rot 自转（滚动感）。 */
export function drawJar(g, x, y, r, rot, seed) {
  const w = r * 0.92;
  const body = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    body.push({x: x + Math.cos(a) * w, y: y + Math.sin(a) * r * 1.06});
  }
  flatSmooth(g, body, MIN.moHuang, 0.5);
  flatSmooth(g, body, MIN.zheDeep, 0.16);
  ruleLine(g, [...body, body[0]], r * 0.14, INK.nong, 0.8);
  // 罐口的封布 + 绳
  const capY = y - r * 0.98;
  flat(g, [
    {x: x - r * 0.4, y: capY - r * 0.1}, {x: x + r * 0.4, y: capY - r * 0.1},
    {x: x + r * 0.34, y: capY + r * 0.3}, {x: x - r * 0.34, y: capY + r * 0.3},
  ], MIN.zhu, 0.34);
  segs(g, [[x - r * 0.42, capY + r * 0.1, x + r * 0.42, capY + r * 0.1]], r * 0.1, INK.nong, 0.6);
  // 转动的竖纹（跟着 rot 走，读得出在滚）
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * TAU;
    const ox = Math.sin(a) * w * 0.7;
    const vis = Math.cos(a);
    if (vis < 0.12) continue;
    segs(g, [[x + ox, y - r * 0.7, x + ox, y + r * 0.7]], r * 0.09, INK.zhong, 0.3 * vis);
  }
}

/** 白鹅：身 + 长颈 + 头 + 喙；翅膀按 flap 扇。 */
export function drawGoose(g, s) {
  const {x, y, t} = s;
  const size = s.size ?? 46;
  const flap = s.flap ?? 0;
  const tilt = s.tilt ?? 0;
  const ink = INK.nong;
  const body = [
    {x: x - size * 0.52, y: y - size * 0.1}, {x: x - size * 0.24, y: y - size * 0.3},
    {x: x + size * 0.18, y: y - size * 0.32}, {x: x + size * 0.46, y: y - size * 0.14},
    {x: x + size * 0.36, y: y + size * 0.14}, {x: x - size * 0.06, y: y + size * 0.22},
    {x: x - size * 0.44, y: y + size * 0.12},
  ];
  const rot = body.map((p) => {
    const dx = p.x - x;
    const dy = p.y - y;
    return {x: x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y: y + dx * Math.sin(tilt) + dy * Math.cos(tilt)};
  });
  flat(g, rot, MIN.bai, 0.94);
  washFace(g, rot, {color: MIN.hua, alpha: 0.06, seed: SEED.goose + ':body', mottle: 4, tide: 0});
  ruleLine(g, [...rot, rot[0]], size * 0.026, ink, 0.8, true);
  // 尾
  flat(g, [
    {x: x - size * 0.5, y: y - size * 0.06}, {x: x - size * 0.72, y: y - size * 0.2},
    {x: x - size * 0.54, y: y + size * 0.06},
  ], MIN.bai, 0.9);
  // 颈：一条 S 形（界画里也要有一点弯）
  const neckA = -1.15 - flap * 0.1;
  const n0 = {x: x + size * 0.34, y: y - size * 0.2};
  const n1 = {x: n0.x + Math.cos(neckA) * size * 0.55, y: n0.y + Math.sin(neckA) * size * 0.55};
  rule(g, n0.x, n0.y, n1.x, n1.y, size * 0.1, '#FBF6E8', 0.96);
  rule(g, n0.x, n0.y, n1.x, n1.y, size * 0.02, ink, 0.7);
  // 头 + 喙
  g.save();
  g.fillStyle = MIN.bai;
  g.globalAlpha = 0.98;
  g.beginPath();
  g.arc(n1.x, n1.y, size * 0.1, 0, TAU);
  g.fill();
  g.restore();
  ringRule(g, n1.x, n1.y, size * 0.1, size * 0.022, ink, 0.75, 14);
  flat(g, [
    {x: n1.x + size * 0.08, y: n1.y - size * 0.02},
    {x: n1.x + size * 0.26, y: n1.y + size * 0.02},
    {x: n1.x + size * 0.08, y: n1.y + size * 0.05},
  ], MIN.tenghuang ?? '#D2A02A', 0.9);
  // 眼
  g.save();
  g.fillStyle = ink;
  g.globalAlpha = 0.9;
  g.beginPath();
  g.arc(n1.x - size * 0.02, n1.y - size * 0.02, size * 0.016, 0, TAU);
  g.fill();
  g.restore();
  // 翅膀：两片，flap 决定张开角
  for (const k of [-1, 1]) {
    const wa = -0.5 + k * (0.3 + flap * 1.15);
    const L = size * (0.5 + 0.34 * flap);
    const base = {x: x + size * 0.02, y: y - size * 0.16};
    const tip = {x: base.x + Math.cos(wa) * L * k * 0.9 - L * 0.12, y: base.y + Math.sin(wa) * L};
    flat(g, [
      base,
      {x: base.x + (tip.x - base.x) * 0.5 - size * 0.04, y: base.y + (tip.y - base.y) * 0.5 - size * 0.1},
      tip,
      {x: base.x + (tip.x - base.x) * 0.7, y: base.y + (tip.y - base.y) * 0.7 + size * 0.08},
    ], MIN.bai, k > 0 ? 0.92 : 0.7);
    ruleLine(g, [
      base,
      {x: base.x + (tip.x - base.x) * 0.5 - size * 0.04, y: base.y + (tip.y - base.y) * 0.5 - size * 0.1},
      tip,
    ], size * 0.02, ink, k > 0 ? 0.66 : 0.4);
  }
}

/** 独轮车（街上的货物）。 */
export function drawWheelbarrow(g, x, y, s, seed) {
  const r = s * 0.4;
  ringRule(g, x, y - r, r, s * 0.045, INK.nong, 0.75, 20);
  ringRule(g, x, y - r, r * 0.16, s * 0.06, INK.nong, 0.7, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    rule(g, x + Math.cos(a) * r * 0.18, y - r + Math.sin(a) * r * 0.18, x + Math.cos(a) * r * 0.9, y - r + Math.sin(a) * r * 0.9, s * 0.02, INK.nong, 0.6);
  }
  // 车架
  ruleLine(g, [
    {x: x - s * 0.1, y: y - r * 2}, {x: x + s * 0.5, y: y - r * 1.9},
    {x: x + s * 0.54, y: y - r * 0.9}, {x: x, y: y - r},
  ], s * 0.05, MIN.zheDeep, 0.8);
  // 车上的麻袋
  flat(g, [
    {x: x + s * 0.02, y: y - r * 1.9}, {x: x + s * 0.46, y: y - r * 1.86},
    {x: x + s * 0.44, y: y - r * 1.3}, {x: x + s * 0.04, y: y - r * 1.34},
  ], MIN.moHuang, 0.42);
  ruleLine(g, [
    {x: x + s * 0.02, y: y - r * 1.9}, {x: x + s * 0.46, y: y - r * 1.86},
    {x: x + s * 0.44, y: y - r * 1.3}, {x: x + s * 0.04, y: y - r * 1.34},
  ], s * 0.022, INK.nong, 0.6, true);
}

export default {
  drawPerson, drawTiny, drawDonkey, drawJar, drawGoose, drawWheelbarrow,
};