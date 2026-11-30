// S06 · 桥上与两岸的市井人物（点景）
//
// 桥上 14 人 + 一顶轿子；两岸 8 人 + 一辆独轮车；驴、酒坛、白鹅各一组。
// 骑手是"事件"：离它越近的人头转得越多；这一反应只由 |xi − riderX| 决定，
// 不记录任何"已经回头"的状态。桥上人物脚底永远贴着 deckY(x)，随桥面起伏。
import {
  TAU, clamp01, lerp, window01, hump, smoothstep,
} from './layout.js';
import {deckY} from './terrain.js';
import {MIN, INK, SILK, SEED, BEATS} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, dabs, circlePts, ringRule, arcPts,
} from './geo.js';
import {drawPerson, drawTiny, drawDonkey, drawJar, drawGoose, drawWheelbarrow} from './crowd.js';

const W = 1500;

/** 回头权重：320 单位内开始，120 单位内完全转过来。 */
function glance(x, riderX) {
  const d = Math.abs(x - riderX);
  return clamp01((320 - d) / 200);
}

function reaction(x, riderX, baseFacing) {
  const w = glance(x, riderX);
  const dir = x > riderX ? -1 : 1;
  const target = dir * (0.55 + 0.45 * w);
  return {w, turn: lerp(baseFacing * 0.14, target, smoothstep(w))};
}

// ---------------------------------------------------------------------------
// 桥面人群
// ---------------------------------------------------------------------------
const BRIDGE_FOLK = Object.freeze([
  {x: 352, h: 102, facing: 1, robe: MIN.bai, hat: 'li', walk: 1.0, phase: 0.7, load: 'carry', role: 'porter'},
  {x: 386, h: 76, facing: -1, robe: MIN.huaLight, hat: 'ji', walk: 1.9, phase: 2.1, role: 'kid'},
  {x: 422, h: 94, facing: 1, robe: MIN.moHuang, hat: 'li', walk: 0.9, phase: 0.2, load: 'basket', role: 'vendor'},
  {x: 460, h: 92, facing: -1, robe: SILK.bright, hat: 'fu', walk: 0.7, phase: 3.1, role: 'clerk'},
  {x: 500, h: 99, facing: 1, robe: MIN.shiLvLight, hat: 'fu', walk: 1.0, phase: 1.1, load: 'staff', role: 'monk'},
  {x: 540, h: 90, facing: -1, robe: MIN.zheLight, hat: 'ji', walk: 1.1, phase: 4.2, role: 'woman'},
  {x: 598, h: 74, facing: -1, robe: SILK.bright, hat: 'ji', walk: 0.25, phase: 0.3, role: 'elder'},
  {x: 910, h: 98, facing: 1, robe: MIN.bai, hat: 'fu', walk: 0.2, phase: 0.9, role: 'scholar'},
  {x: 946, h: 96, facing: 1, robe: MIN.hua, hat: 'fu', walk: 0.25, phase: 2.2, armUp: 1, role: 'pointer'},
  {x: 984, h: 92, facing: 1, robe: MIN.moHuang, hat: 'fu', walk: 0.55, phase: 3.3, role: 'pointer'},
  {x: 1032, h: 99, facing: -1, robe: MIN.zheLight, hat: 'li', walk: 0.9, phase: 1.7, load: 'basket', role: 'vendor'},
  {x: 1066, h: 86, facing: -1, robe: MIN.shiLv, hat: 'ji', walk: 1.2, phase: 0.1, role: 'kid'},
  {x: 1102, h: 97, facing: 1, robe: SILK.bright, hat: 'fu', walk: 0.8, phase: 4.4, load: 'staff', role: 'clerk'},
]);

/** 一人：脚踩 deck，走步时 x 微微前后（纯函数）。 */
function bridgePerson(g, s, t, riderX) {
  const x = s.x + Math.sin(t * (0.5 + s.walk * 0.15) + s.phase) * (2.6 + s.walk * 2.2);
  const y = deckY(x) - 1.6;
  const r = reaction(x, riderX, s.facing);
  drawPerson(g, {
    x, y, h: s.h * 1.2, facing: s.facing, robe: s.robe, hat: s.hat,
    turn: r.turn,
    armUp: (s.armUp ? s.armUp * r.w * 0.9 : 0) + (s.role === 'pointer' ? 0.36 * r.w : 0),
    load: s.load ?? null, phase: s.phase, walk: s.walk * 0.55,
    seed: SEED.crowd + ':' + s.x,
  });
}

/** 轿子：两名轿夫 + 一顶二人小轿（右侧桥坡，顺坡而下）。 */
function drawSedan(g, t, riderX) {
  const x = 986 + Math.sin(t * 0.5 + 1.2) * 2.2;
  const y = deckY(x) - 1.4;
  const h = 112;
  const bob = Math.sin(t * 2.6 + 0.4) * 1.4;
  // 轿夫（前后各一，背对 / 面向）
  drawPerson(g, {x: x - 34, y, h: h * 0.92, facing: 1, robe: MIN.zheLight, hat: 'ji', turn: reaction(x, riderX, 1).turn, walk: 0.5, phase: 1.0, seed: SEED.crowd + ':sedanA'});
  drawPerson(g, {x: x + 34, y, h: h * 0.92, facing: 1, robe: MIN.zheLight, hat: 'ji', turn: reaction(x, riderX, 1).turn, walk: 0.5, phase: 2.6, seed: SEED.crowd + ':sedanB'});
  // 轿杆
  rule(g, x - 60, y - h * 0.36 + bob, x + 52, y - h * 0.44 + bob, 1.5, MIN.zheDeep, 0.7);
  rule(g, x - 60, y - h * 0.33 + bob, x + 52, y - h * 0.41 + bob, 0.5, INK.nong, 0.45);
  // 轿厢：竹木小轿，拱顶
  const cx = x + 2;
  const cy = y - h * 0.62 + bob;
  const box = [
    {x: cx - 20, y: cy + 18}, {x: cx - 20, y: cy - 10}, {x: cx - 12, y: cy - 20},
    {x: cx + 12, y: cy - 20}, {x: cx + 20, y: cy - 10}, {x: cx + 20, y: cy + 18},
  ];
  flat(g, box, MIN.zhe, 0.28);
  flat(g, box, SILK.bright, 0.16);
  ruleLine(g, [...box, box[0]], 0.9, INK.nong, 0.7, true);
  // 窗/帘
  for (let i = 0; i < 3; i++) {
    segs(g, [[cx - 13 + i * 6, cy - 12, cx - 13 + i * 6, cy + 10]], 0.5, INK.zhong, 0.35);
  }
  flatRect(g, cx - 17, cy + 12, 34, 2.4, MIN.zhu, 0.3);
  // 轿顶
  flat(g, [
    {x: cx - 22, y: cy - 16}, {x: cx + 22, y: cy - 16}, {x: cx + 14, y: cy - 24}, {x: cx - 14, y: cy - 24},
  ], MIN.hua, 0.3);
  ruleLine(g, [{x: cx - 22, y: cy - 16}, {x: cx + 22, y: cy - 16}, {x: cx + 14, y: cy - 24}, {x: cx - 14, y: cy - 24}], 0.7, INK.nong, 0.55, true);
  // 顶上的小葫芦
  rule(g, cx, cy - 24, cx, cy - 29, 1.2, MIN.jin, 0.7);
  flat(g, circlePts(cx, cy - 31, 2.4, 10), MIN.jin, 0.5);
}

/** 驴惊：左桥坡的驮酒驴；2.42 s 起前蹄、头后仰，4.1 s 慢慢放下。 */
function drawDonkeyScene(g, t, riderX) {
  const x = 390 + Math.sin(t * 0.45 + 2.4) * 2.0;
  const y = deckY(x) - 2.6;
  const rear = window01(t, BEATS.donkey, BEATS.donkey + 0.32) * (1 - window01(t, 3.7, 4.5));
  drawDonkey(g, {x, y, h: 104, rear});
  // 驴旁牵缰的小童
  drawPerson(g, {
    x: x - 72, y: deckY(x - 72) - 1.4, h: 88, facing: 1, robe: MIN.huaLight, hat: 'ji',
    turn: reaction(x - 72, riderX, 1).turn + rear * 0.2, phase: 2.5, walk: 0.2,
    seed: SEED.donkey + ':boy',
  });
  // 惊起时掉下的两只酒坛：沿桥面往下滚（纯 t 函数）
  const drop = window01(t, BEATS.jars, BEATS.jars + 0.25);
  if (drop > 0) {
    for (let i = 0; i < 2; i++) {
      const u = clamp01((t - BEATS.jars - i * 0.14) / 2.6);
      const rx = x + 28 + u * (86 + i * 10);
      const ry = deckY(rx) - 9 + Math.abs(Math.sin(u * 7 + i * 1.4)) * 5 * (1 - u * 0.7);
      const rot = u * 9 + i * 1.4;
      drawJar(g, rx, ry, 8.4, rot, SEED.donkey + ':jar' + i);
      if (u > 0.92) {
        // 坛子停住后的一点渗酒
        flat(g, [{x: rx - 7, y: ry + 8}, {x: rx + 9, y: ry + 8}, {x: rx + 5, y: ry + 10}, {x: rx - 4, y: ry + 10}], MIN.moHuang, 0.22);
      }
    }
  }
}

/** 白鹅：从妇人篮里惊飞，掠桥而过（低抛物线，纯 t）。 */
function drawGooseScene(g, t, riderX) {
  const u = clamp01((t - BEATS.goose) / 2.7);
  if (u <= 0 || u >= 1) return;
  const x = 456 + 290 * u;
  const y = deckY(x) - 24 - Math.sin(Math.PI * u) * 78;
  const flap = Math.abs(Math.sin(t * 9.0)) * 0.8 + 0.1;
  drawGoose(g, {x, y, t, size: 24, flap, tilt: 0.18 - u * 0.3});
}

/** 桥面人群总入口。 */
export function drawBridgeCrowd(g, t, riderX) {
  // 远处点景：桥顶两端各一簇小人，把桥"站满"，但都在骑手后景
  const TINY = [
    [608, 52, MIN.zheLight, 1.1], [624, 46, MIN.hua, 2.3], [642, 50, SILK.bright, 3.4],
    [878, 49, MIN.shiLvLight, 0.6], [894, 54, MIN.moHuang, 1.7], [912, 47, MIN.bai, 2.8],
    [358, 56, MIN.huaLight, 0.3], [406, 50, MIN.zhe, 3.9], [1112, 52, MIN.shiLv, 1.2],
  ];
  for (const [x, h, robe, ph] of TINY) {
    drawTiny(g, {
      x: x + Math.sin(t * 0.4 + ph) * 1.8, y: deckY(x) - 0.8, h,
      robe, phase: t * 1.2 + ph, walk: 0.4, turn: reaction(x, riderX, x > 750 ? -1 : 1).turn,
    });
  }
  // 先画轿子（靠后些），再画人
  drawSedan(g, t, riderX);
  for (const s of BRIDGE_FOLK) bridgePerson(g, s, t, riderX);
  drawDonkeyScene(g, t, riderX);
  drawGooseScene(g, t, riderX);
}

// ---------------------------------------------------------------------------
// 两岸人物 / 小摊
// ---------------------------------------------------------------------------
const BANK_FOLK = Object.freeze([
  {x: 142, y: 840, h: 96, facing: 1, robe: MIN.zheLight, hat: 'fu', role: 'buyer', walk: 0.25, phase: 1.1},
  {x: 186, y: 840, h: 92, facing: -1, robe: MIN.bai, hat: 'ji', role: 'porter', walk: 0.9, phase: 2.2, load: 'carry'},
  {x: 236, y: 840, h: 78, facing: 1, robe: MIN.shiLvLight, hat: 'ji', role: 'kid', walk: 1.7, phase: 0.6},
  {x: 268, y: 840, h: 94, facing: 1, robe: MIN.moHuang, hat: 'li', role: 'farmer', walk: 0.4, phase: 3.1, load: 'basket'},
  {x: 1156, y: 840, h: 94, facing: -1, robe: MIN.huaLight, hat: 'fu', role: 'guest', walk: 0.2, phase: 1.5},
  {x: 1194, y: 840, h: 90, facing: 1, robe: MIN.bai, hat: 'ji', role: 'guest', walk: 0.3, phase: 2.8},
  {x: 1238, y: 840, h: 86, facing: 1, robe: MIN.zheLight, hat: 'ji', role: 'waiter', walk: 0.9, phase: 0.8},
  {x: 1352, y: 840, h: 98, facing: -1, robe: MIN.shiLv, hat: 'li', role: 'farmer', walk: 0.5, phase: 3.7, load: 'staff'},
]);

export function drawBankCast(g, t, riderX) {
  for (const s of BANK_FOLK) {
    const r = reaction(s.x, riderX, s.facing);
    drawPerson(g, {
      x: s.x + Math.sin(t * 0.6 + s.phase) * 1.6, y: s.y, h: s.h,
      facing: s.facing, robe: s.robe, hat: s.hat, turn: r.turn,
      walk: s.walk, phase: s.phase, load: s.load ?? null,
      armUp: s.role === 'kid' ? r.w * 0.7 : 0,
      seed: SEED.crowd + ':bank' + s.x,
    });
  }
  // 右岸独轮车（茶馆门口卸货）
  drawWheelbarrow(g, 1322, 838, 1.0, SEED.street + ':wb');
  // 左岸的酒坛堆 / 竹筐（摊子）
  for (let i = 0; i < 3; i++) {
    drawJar(g, 158 + i * 17, 831 - (i === 1 ? 8 : 0), 7.2, i * 1.1, SEED.street + ':jar' + i);
  }
  flat(g, [
    {x: 202, y: 838}, {x: 232, y: 838}, {x: 228, y: 826}, {x: 206, y: 826},
  ], MIN.zhe, 0.3);
  ruleLine(g, [{x: 202, y: 838}, {x: 232, y: 838}, {x: 228, y: 826}, {x: 206, y: 826}], 0.6, INK.nong, 0.5, true);
}

/** 车铃的"墨波"：两圈，0.4 s 内散开。 */
export function drawBellRipple(g, t, riderX) {
  const u = clamp01((t - BEATS.bell) / 0.55);
  if (u <= 0 || u >= 1) return;
  const x = riderX + 58;
  const y = deckY(riderX) - 168;
  for (let i = 0; i < 2; i++) {
    const r = 7 + 25 * u + i * 7;
    ringRule(g, x, y, r, 0.9 - i * 0.3, INK.zhong, (1 - u) * (0.34 - i * 0.1), 26);
  }
  // 三根短弧（铃声的方向）
  for (let i = 0; i < 3; i++) {
    const a = -0.5 + i * 0.5;
    const r0 = 13 + 18 * u;
    segs(g, [[x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * (r0 + 6), y + Math.sin(a) * (r0 + 6)]], 0.55, INK.zhong, (1 - u) * 0.2);
  }
}

export default {drawBridgeCrowd, drawBankCast, drawBellRipple};
