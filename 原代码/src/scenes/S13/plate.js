// S13 · 呐喊 —— 背景/前景装配
//
// 一张 1500×1000 的版块按七段落笔：
//   ① 静态天空底（血红/橘/硫黄长带 + 1700 笔短排线）—— 离屏缓存；
//   ② 逐帧流体长带 + 两个漩涡 + 海鸥 + 尖叫辉光；
//   ③ 远山/远镇（在天空之后、水面之前）；
//   ④ 静态峡湾底（靛紫 + 碎反射 + 漩涡底纹）—— 离屏缓存；
//   ⑤ 逐帧水纹 + 汽船/白帆；
//   ⑥ 静态桥栏 + 桥面 —— 离屏缓存；
//   ⑦ 逐帧木牌/桥面微光 + 两个背身小人 + 呐喊者。
// 前景层只做纸纹、底部低矮的暗色草与很淡的暖雾，接缝区不放高前景。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {TAU, clamp01, groundYAt, screamAt} from './geo.js';
import {layerCache} from './cache.js';
import {paintAt, paintDot, paintStroke, strokePoly, fillPoly} from './strokes.js';
import {paintSkyBase, drawSkyLive, drawHillsAndTown} from './sky.js';
import {paintWaterBase, drawWaterLive, drawBoats} from './water.js';
import {paintBridgeBase, drawBridgeLive, drawRoadLive} from './bridge.js';
import {drawScreamFigure, drawWalkers} from './figure.js';

const H = (salt, i, k) => hashUnit(SEED + '/plate/' + salt, i, k);

function blit(g, canvas) {
  if (!canvas || typeof g.drawImage !== 'function') return false;
  g.globalAlpha = 1;
  g.drawImage(canvas, 0, 0, PLAN.width, PLAN.height);
  return true;
}

function paintFront(g) {
  paintBridgeBase(g, {groundYAt});
}

export function drawBackground(g, ctx) {
  g.save();
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  // 舞台 ctx 是只读的；这里派生一个带 scream 缓存的只读视图给本块各层用。
  const env = Object.freeze({
    ...(ctx && typeof ctx === 'object' ? ctx : {}),
    localT,
    scream: screamAt(localT),
  });
  // ① 天空底
  const sky = layerCache(SEED + '/sky/v1', PLAN.width, PLAN.height, paintSkyBase, 1.4);
  if (!blit(g, sky)) paintSkyBase(g);
  // ② 天空活层
  drawSkyLive(g, env);
  // ③ 远山 / 远镇
  drawHillsAndTown(g, env);
  // ④ 水面底
  const water = layerCache(SEED + '/water/v1', PLAN.width, PLAN.height, paintWaterBase, 1.4);
  if (!blit(g, water)) paintWaterBase(g);
  // ⑤ 水面活层 + 船
  drawWaterLive(g, env);
  drawBoats(g, env);
  // ⑥ 桥栏 / 桥面（静态）
  const front = layerCache(SEED + '/front/v1', PLAN.width, PLAN.height, paintFront, 1.4);
  if (!blit(g, front)) paintFront(g);
  // ⑦ 木牌 / 桥面微光 / 配角 / 呐喊者
  drawBridgeLive(g, env);
  drawRoadLive(g, env);
  drawWalkers(g, env);
  drawScreamFigure(g, env);
  g.restore();
}

// ---------------------------------------------------------------------------
// 前景：纸纹、底部低草、很淡的暖雾
// ---------------------------------------------------------------------------
function paintGrain(g) {
  for (let i = 0; i < 1500; i++) {
    const x = PLAN.width * H('grain-x', i, 0);
    const y = PLAN.height * H('grain-y', i, 1);
    paintDot(g, x, y, 0.45 + 1.05 * H('grain-r', i, 2),
      i % 3 === 0 ? C.cream : i % 3 === 1 ? C.sky0 : C.deck0,
      0.010 + 0.022 * H('grain-o', i, 3));
  }
}

function paintBottomGrass(g, scream) {
  // 低矮的深色桥边草，只在画面左右两端与底边；最高不超过 ground-14，绝不挡轮子。
  const clumps = [
    {x: 46, n: 9}, {x: 106, n: 7}, {x: 1398, n: 9}, {x: 1450, n: 7},
    {x: 690, n: 5}, {x: 760, n: 4},
  ];
  for (const c of clumps) {
    const gy = groundYAt(c.x);
    for (let i = 0; i < c.n; i++) {
      const x = c.x + (H('grass-x', c.x + i, 0) - 0.5) * 34;
      const a = -Math.PI / 2 + (H('grass-a', c.x + i, 1) - 0.5) * 0.9 + 0.06 * Math.sin(scream * 4 + i);
      paintAt(g, x, gy + 1.5, a, 10 + 13 * H('grass-l', c.x + i, 2), 2.2 * Math.sin(i + scream),
        1.2 + 1.4 * H('grass-w', c.x + i, 3), i % 2 ? C.deck0 : C.violet1, null, 0.5);
    }
  }
  // 底边一条不规则的暗色压边（贴近画布边缘，不与骑手相交）
  const edge = [];
  for (let x = -20; x <= PLAN.width + 20; x += 40) edge.push({x, y: PLAN.height - 2 - 5 * Math.sin(x / 90 + 1.2)});
  strokePoly(g, edge, 10, C.deck0, 0.35, false);
}

function paintWarmHaze(g, scream) {
  if (scream < 0.05) return;
  for (let i = 0; i < 7; i++) {
    const x = 320 + 950 * H('haze-x', i, 0);
    const y = 110 + 400 * H('haze-y', i, 1);
    paintAt(g, x, y, (H('haze-a', i, 2) - 0.5) * 0.16, 180 + 260 * H('haze-l', i, 3),
      12, 40 + 60 * H('haze-w', i, 4), i % 2 ? C.sky6 : C.sky9, null, 0.018 + 0.026 * scream);
  }
}

export function drawForeground(g, ctx) {
  const scream = clamp01(Number.isFinite(ctx?.scream) ? ctx.scream : screamAt(Number.isFinite(ctx?.localT) ? ctx.localT : 0));
  g.save();
  paintWarmHaze(g, scream);
  paintBottomGrass(g, scream);
  paintGrain(g);
  g.restore();
}

export default {drawBackground, drawForeground};
