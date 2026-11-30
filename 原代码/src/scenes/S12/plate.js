// S12 · 星月夜 —— 背景/前景装配
//
// 一张 1500×1000 的版块按六段落笔：
//   ① 静态底板（夜空大笔/短笔/绸带/地平线辉光 + 远山/近山/梯田/橄榄树/
//      村庄/夜路）—— 离屏缓存，只画一次；
//   ② 两个涡盘（各自一张带透明通道的离屏层，逐帧绕涡心整体旋转）；
//   ③ 星晕、弯月、活笔——逐帧由 localT 纯函数算出；
//   ④ 窗光 / 街灯 / 炊烟——骑手扫过时依次亮起；
//   ⑤ 丝柏静态层 + 每帧火舌；
//   ⑥ 路碑（本块唯一的文字，1080p 清晰可读）。
// 前景层只有一层极淡的罩染，把骑手和底图拉回同一张画。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED} from './palette.js';
import {layerCache} from './cache.js';
import {paintSkyBase, drawSkyLive} from './sky.js';
import {paintLandBase, drawVillageLive} from './land.js';
import {paintCypressBase, drawCypressLive} from './cypress.js';
import {drawMilestone, drawGlazes} from './milestone.js';
import {paintDot, paintAt} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/' + salt, i, k);

const CYPRESS_BOX = Object.freeze({x: 1056, y: 20, w: 248, h: 838});

/** 画布织纹：极淡的经纬点与短纤维，让整块底不"塑料"。 */
function paintTexture(g) {
  for (let i = 0; i < 2200; i++) {
    const x = 1500 * H('weave', i, 0);
    const y = 1000 * H('weave', i, 1);
    paintDot(g, x, y, 0.7 + 0.9 * H('weave', i, 2),
      i % 3 === 0 ? C.chalk : i % 3 === 1 ? C.night0 : C.pale,
      0.018 + 0.025 * H('weave', i, 3));
  }
  for (let i = 0; i < 520; i++) {
    const x = 1500 * H('fiber', i, 0);
    const y = 1000 * H('fiber', i, 1);
    paintAt(g, x, y, (H('fiber', i, 2) - 0.5) * 0.5, 2 + 5 * H('fiber', i, 3), 0.4,
      0.8 + 0.8 * H('fiber', i, 4), i % 2 === 0 ? C.chalk : C.night0, null,
      0.02 + 0.025 * H('fiber', i, 5));
  }
}

/** ① 静态底板。 */
function paintPlate(g) {
  paintSkyBase(g);
  paintLandBase(g);
  paintTexture(g);
}

/** ⑤ 丝柏静态层（局部坐标：整体平移进 CYPRESS_BOX）。 */
function paintCypressLayer(g) {
  g.translate(-CYPRESS_BOX.x, -CYPRESS_BOX.y);
  paintCypressBase(g);
}

function blit(g, canvas, box, alpha) {
  g.globalAlpha = alpha;
  g.drawImage(canvas, box.x, box.y, box.w, box.h);
  g.globalAlpha = 1;
}

export function drawBackground(g, ctx) {
  // ① 底板（有 OffscreenCanvas 时整张位图贴上来；没有时 1:1 直画，笔序相同）
  const plate = layerCache('s12/plate/v3', PLAN.width, PLAN.height, paintPlate, 1.5);
  if (plate && typeof g.drawImage === 'function') {
    blit(g, plate, {x: 0, y: 0, w: PLAN.width, h: PLAN.height}, 1);
  } else {
    paintPlate(g);
  }
  // ② 涡盘 + ③ 星/月 + 活笔
  drawSkyLive(g, ctx);
  // ④ 窗光 / 街灯 / 炊烟
  drawVillageLive(g, ctx);
  // ⑤ 丝柏主干（压在夜空与村庄之上，带透明通道） + 火舌
  const cyp = layerCache('s12/cypress/v3', CYPRESS_BOX.w, CYPRESS_BOX.h, paintCypressLayer, 1.9);
  if (cyp && typeof g.drawImage === 'function') {
    blit(g, cyp, CYPRESS_BOX, 1);
  } else {
    paintCypressBase(g);
  }
  drawCypressLive(g, ctx);
  // ⑥ 路碑（本块唯一的文字）
  drawMilestone(g, ctx);
}

export function drawForeground(g, ctx) {
  drawGlazes(g, ctx);
}

export default {drawBackground, drawForeground};
