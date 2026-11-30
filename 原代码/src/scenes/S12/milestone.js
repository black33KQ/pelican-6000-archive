// S12 · 星月夜 —— 路碑（本块唯一的文字）与前景罩染
//
// 上一版的碑石是一块扁平灰板；这一版把它当成一块被风雨啃过的普罗旺斯页岩：
//   * 不规则轮廓 + 凿出的浅龛 + 龛缘亮笔 + 雨痕 + 苔痕 + 崩口；
//   * 三个字「星月夜」竖排刻在龛里：先压深蓝刻痕影，再压暖象牙漆字，
//     字缘补几笔厚涂颜料，让字像被油彩描过而不是贴上去的；
//   * 碑顶一盏铁皮小灯，骑手经过时"噗"地亮起，灯光落在碑面与草叶上；
//   * 碑脚三丛草 + 两朵罂粟（梵高的红），不与文字抢。
// 文字在 drawBackground 的最后一层（骑手之前）绘制，1080p 下清晰可读。
import {C, PLAN, FONT_ZH, SEED} from './palette.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {clamp01, smoothstep01, lerp, TAU} from './geo.js';
import {paintAt, paintDot, fillPoly} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const M = PLAN.milestone;
const TITLE = '星月夜';

/** 碑体轮廓（局部坐标，原点 = 碑底中心，y 向上为负）。 */
const BODY = Object.freeze([
  {x: -52, y: 0},
  {x: -58, y: -54},
  {x: -55, y: -108},
  {x: -49, y: -154},
  {x: -38, y: -192},
  {x: -18, y: -212},
  {x: 4, y: -218},
  {x: 25, y: -206},
  {x: 40, y: -180},
  {x: 49, y: -136},
  {x: 47, y: -74},
  {x: 41, y: 0},
]);

const FACE = Object.freeze([
  {x: -35, y: -18},
  {x: -38, y: -92},
  {x: -34, y: -150},
  {x: -21, y: -180},
  {x: 5, y: -184},
  {x: 26, y: -170},
  {x: 33, y: -132},
  {x: 30, y: -24},
]);

function poly(g, pts, color, alpha) {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fill();
}

/**
 * 路碑 + 碑顶小灯。riderLocalX 只影响小灯的亮度（经过时亮起来）。
 */
export function drawMilestone(g, ctx) {
  const rx = num(ctx && ctx.localX, 750);
  const lt = num(ctx && ctx.localT, 0);
  g.save();
  g.translate(M.x, M.y);
  g.rotate(M.tilt);
  // 整块碑缩到 0.84：碑顶不再高过鹈鹕，像一块真正的路边里程碑
  g.scale(0.84, 0.84);

  // 碑体的落地阴影（月亮在右，影子偏左）
  g.globalAlpha = 0.30;
  g.fillStyle = C.night0;
  g.beginPath();
  g.ellipse(-6, 3, 76, 9, 0.02, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  // 碑体 + 阴影
  poly(g, [{x: BODY[0].x - 8, y: 2}, ...BODY.slice(1), {x: 48, y: 2}], C.ink, 0.35);
  poly(g, BODY, C.stone1, 0.995);
  // 碑体厚涂：竖向层理 + 斜向雨痕
  for (let i = 0; i < 34; i++) {
    const u = H('st', i, 0);
    const v = H('st', i, 1);
    const x = lerp(-52, 48, u);
    const y = -6 - 206 * v;
    const edge = Math.abs(u - 0.5) > 0.36;
    paintAt(g, x, y, 1.52 + (H('st', i, 2) - 0.5) * 0.22, 14 + 24 * H('st', i, 3), 1.4,
      2.6 + 3.2 * H('st', i, 4),
      i % 4 === 0 ? C.stone0 : i % 4 === 1 ? C.stone2 : i % 4 === 2 ? C.stone1 : C.stone3,
      i % 5 === 0 ? C.stone4 : null, 0.5 + 0.3 * H('st', i, 5));
    if (edge) paintAt(g, x, y, 1.56, 10 + 14 * u, 1, 1.6, C.stone0, null, 0.4);
  }
  // 左侧受光 / 右侧背光（月亮在右，碑面主要吃冷光）
  for (let i = 0; i < 16; i++) {
    const y = -18 - 184 * H('rim', i, 0);
    paintAt(g, -48 + (H('rim', i, 1) - 0.5) * 8, y, -1.55, 12 + 20 * H('rim', i, 2), 1, 2.2,
      i % 2 === 0 ? C.stone3 : C.stone2, i % 3 === 0 ? C.stone4 : null, 0.5);
    paintAt(g, 42 + (H('rim', i, 3) - 0.5) * 6, y - 6, -1.5, 10 + 16 * H('rim', i, 4), 1, 1.8,
      C.stone0, null, 0.4);
  }
  // 雨痕
  for (let i = 0; i < 14; i++) {
    const x = -40 + 82 * H('rain', i, 0);
    const y = -40 - 150 * H('rain', i, 1);
    paintAt(g, x, y, 1.57, 20 + 40 * H('rain', i, 2), 0.8, 1.3,
      i % 2 ? C.stone2 : C.stone3, null, 0.22 + 0.18 * H('rain', i, 3));
  }
  // 崩口：碑缘的几笔亮/暗
  for (let i = 0; i < 18; i++) {
    const k = Math.floor(H('chip', i, 0) * BODY.length);
    const p = BODY[k];
    paintAt(g, p.x, p.y + 2, H('chip', i, 1) * TAU, 5 + 9 * H('chip', i, 2), 1, 1.6,
      i % 2 ? C.stone4 : C.stone0, null, 0.65);
  }
  // 苔痕（底部 + 左缘）
  for (let i = 0; i < 18; i++) {
    const x = -50 + 96 * H('moss', i, 0);
    const y = -3 - (i < 12 ? 24 : 90) * H('moss', i, 1);
    paintAt(g, x, y, -1.3 + (H('moss', i, 2) - 0.5) * 0.8, 5 + 11 * H('moss', i, 3), 1,
      2.4 + 2.0 * H('moss', i, 4),
      i % 3 === 0 ? C.moss1 : i % 3 === 1 ? C.moss0 : C.mossHi, i % 5 === 0 ? C.mossHi : null, 0.6);
  }

  // 碑面浅龛
  poly(g, FACE, C.stone0, 1);
  poly(g, FACE.map((p) => ({x: p.x * 0.92, y: p.y * 0.95 - 4})), C.stone1, 0.97);
  // 龛缘亮笔 / 暗笔
  for (let i = 0; i < FACE.length; i++) {
    const a = FACE[i];
    const b = FACE[(i + 1) % FACE.length];
    paintAt(g, (a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x), 11, 0.8, 1.5,
      C.stone3, null, 0.55);
    paintAt(g, (a.x + b.x) / 2 + 1.5, (a.y + b.y) / 2 + 1.5, Math.atan2(b.y - a.y, b.x - a.x), 8, 0.6, 1.0,
      C.stone0, null, 0.5);
  }
  // 碑面的一道旧裂纹
  for (let i = 0; i < 6; i++) {
    paintAt(g, -26 + i * 7.5, -40 - i * 15, 1.15 + i * 0.03, 9 + (i % 2) * 4, 1.2, 1.1,
      C.stone0, null, 0.55);
  }
  // 龛内的细微凿痕
  for (let i = 0; i < 10; i++) {
    paintAt(g, -28 + 54 * H('face', i, 0), -30 - 140 * H('face', i, 1),
      1.5 + (H('face', i, 2) - 0.5) * 0.3, 8 + 16 * H('face', i, 3), 0.8, 1.4,
      i % 2 ? C.stone0 : C.stone2, null, 0.4);
  }

  // 三字：刻痕影 + 漆字 + 字缘厚涂
  const size = 42;
  g.font = '600 ' + size + 'px ' + FONT_ZH;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < TITLE.length; i++) {
    const ch = TITLE[i];
    const y = -158 + i * 43;
    g.globalAlpha = 0.72;
    g.fillStyle = C.ink;
    g.fillText(ch, 2.0, y + 2.6);
    g.globalAlpha = 0.985;
    g.fillStyle = C.paintText;
    g.fillText(ch, 0, y);
    // 字的左上缘一道极淡的暖白，让字"凸"起来
    g.globalAlpha = 0.32;
    g.fillStyle = C.starLight;
    g.fillText(ch, -0.8, y - 0.8);
    // 字缘 3 笔厚涂
    g.globalAlpha = 1;
    paintAt(g, -15 + (i % 2) * 4, y - 14, -0.35, 8, 1, 2.0, C.stone3, null, 0.55);
    paintAt(g, 14 - (i % 2) * 3, y + 15, 0.5, 7, 1, 1.8, C.paintText, null, 0.4);
    paintAt(g, 8, y - 17, 0.2, 6, 1, 1.4, C.stone4, null, 0.4);
  }
  g.globalAlpha = 1;

  // 碑顶铁皮小灯
  const near = Math.exp(-(((rx - M.x) / 300) ** 2));
  const glow = 0.28 + 0.72 * smoothstep01((near - 0.10) / 0.58);
  const flick = 0.9 + 0.1 * Math.sin(lt * 5.1);
  // 灯杆 + 弯臂
  paintAt(g, 4, -226, -1.42, 34, 2, 3.2, C.ink, C.stone3, 0.9);
  paintAt(g, 14, -242, -0.2, 24, 2, 2.4, C.ink, null, 0.85);
  paintAt(g, 2, -214, -0.8, 16, 2, 2.2, C.ink, null, 0.8);
  paintAt(g, 16, -244, -0.15, 14, 1, 2.0, C.ink, C.stone3, 0.8);
  // 灯箱：铁皮框 + 四根栏 + 暖玻璃
  g.globalAlpha = 0.98;
  g.fillStyle = C.ink;
  g.fillRect(-4, -270, 30, 32);
  g.globalAlpha = 0.30 + 0.65 * glow * flick;
  g.fillStyle = C.windowDeep;
  g.fillRect(-1, -267, 24, 26);
  g.globalAlpha = 0.38 + 0.60 * glow * flick;
  g.fillStyle = C.windowLit;
  g.fillRect(2, -264, 18, 20);
  g.globalAlpha = 0.72 * glow * flick;
  g.fillStyle = C.windowHot;
  g.fillRect(5, -261, 12, 14);
  g.globalAlpha = 1;
  // 铁栏
  paintAt(g, 3.5, -263, -1.57, 20, 0, 1.4, C.ink, null, 0.9);
  paintAt(g, 10, -263, -1.57, 20, 0, 1.2, C.ink, null, 0.85);
  paintAt(g, 16.5, -263, -1.57, 20, 0, 1.4, C.ink, null, 0.9);
  paintAt(g, 10, -255, 0, 18, 0, 1.2, C.ink, null, 0.85);
  // 灯顶小盖 + 底托
  paintAt(g, 11, -273, 0, 36, 2, 5.0, C.ink, C.stone3, 0.95);
  paintAt(g, 11, -237, 0, 30, 2, 4.2, C.ink, C.stone3, 0.9);
  paintAt(g, 11, -279, 0, 14, 1, 2.2, C.ink, null, 0.9);
  // 灯光晕 + 落在碑面上的一片暖光
  if (glow > 0.02) {
    paintDot(g, 11, -253, 46, C.windowDeep, 0.11 * glow);
    paintDot(g, 11, -253, 26, C.windowLit, 0.20 * glow * flick);
    paintDot(g, 11, -253, 10, C.windowHot, 0.5 * glow * flick);
    paintAt(g, 8, -224, 1.4, 34, 3, 14.0, C.windowDeep, null, 0.11 * glow);
    paintAt(g, 2, -204, 1.5, 22, 2, 8.0, C.windowLit, null, 0.06 * glow);
  }
  // 碑面的月光：左冷右暖
  paintAt(g, -30, -150, 1.5, 120, 3, 12.0, C.stone3, null, 0.10);
  paintAt(g, 24, -140, 1.55, 100, 3, 9.0, C.windowDeep, null, 0.06 * glow);

  g.restore();

  // 碑脚的三丛草 + 两朵罂粟
  for (let i = 0; i < 14; i++) {
    const x = M.x - 58 + 116 * H('gr', i, 0);
    const y = M.y - 2 - 9 * H('gr', i, 1);
    paintAt(g, x, y, -1.5 + (H('gr', i, 2) - 0.5) * 0.7, 7 + 13 * H('gr', i, 3), 2,
      2.0 + 1.9 * H('gr', i, 4), i % 3 === 0 ? C.grass1 : i % 3 === 1 ? C.verge1 : C.grass0,
      i % 5 === 0 ? C.verge3 : null, 0.55 + 0.25 * H('gr', i, 5));
  }
  for (let i = 0; i < 2; i++) {
    const x = M.x + 40 + i * 15;
    const y = M.y - 12 - i * 8;
    paintDot(g, x, y, 3.6, C.poppy, 0.92);
    paintDot(g, x + 0.8, y - 0.8, 1.5, C.poppyHi, 0.9);
    paintAt(g, x, y + 4, 1.5, 13, 1, 1.4, C.grass1, null, 0.7);
  }
}

/**
 * 收尾罩染：几笔极淡的深蓝横掠全幅（像最后统一刷的一层薄油），
 * 把骑手、底板、星星重新拉回同一张画。没有阴影模糊、没有混合模式。
 */
export function drawGlazes(g, ctx) {
  const lt = num(ctx && ctx.localT, 0);
  // 只保留四笔极淡的横向罩染，不再用整幅的宽笔（宽笔的边缘会形成"雨丝"）
  for (let i = 0; i < 4; i++) {
    const y = 150 + i * 210 + Math.sin(i * 1.7 + lt * 0.2) * 10;
    paintAt(g, 750, y, Math.sin(i * 2.3) * 0.012, 1380, 18, 170,
      i % 2 === 0 ? C.ultra1 : C.night2, null, 0.018);
  }
  // 画面四角的暗角：短而柔，不横穿画面
  paintAt(g, 60, 120, 0.7, 260, 18, 150, C.night0, null, 0.055);
  paintAt(g, 1440, 140, 2.4, 270, 18, 150, C.night0, null, 0.055);
  paintAt(g, 60, 900, -0.6, 240, 16, 130, C.night0, null, 0.07);
  paintAt(g, 1440, 900, 3.7, 240, 16, 130, C.night0, null, 0.07);
}

export default {drawMilestone, drawGlazes};
