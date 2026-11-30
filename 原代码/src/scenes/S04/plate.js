// S04 · 唐代白描 —— 三层装配（背景 / 骑手 / 前景）。
//
// 舞台已经把画布 clip 到本幅矩形并平移到版块本地坐标（1500×1000，y 向下），
// 所以这里只用版块单位作画，不动 transform、不读画布外状态。
//
// 顺序：纸 → 云鹤 → 石 → 地线河堤水波 → 落花 → 仕女 → 长幡（在 figure/banner 里接进来）；
// 前景只放最前排的汀草与苔点——接缝区允许的最高物就是它们。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {
  drawPaper, drawGround, drawSoil, drawWater, drawTufts, drawMoss,
  drawRock, drawStone, drawPetals, drawClouds, drawCranes,
} from './scenery.js';
import {drawLadies} from './figure.js';
import {drawBanner} from './banner.js';

/** 画幅四角的一点"旧气"，不做框。 */
function drawPatina(g) {
  g.save();
  g.globalAlpha = 0.3;
  for (const [x, y, r] of [[0, 0, 210], [PANEL_WIDTH, 0, 190], [0, 1000, 180], [PANEL_WIDTH, 1000, 200]]) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(214,201,176,0.4)');
    grad.addColorStop(1, 'rgba(214,201,176,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, PANEL_WIDTH, 1000);
  }
  g.restore();
}

/**
 * 背景：纸 → 天空（卷云、仙鹤）→ 石 → 地线水波 → 落花 → 仕女 → 长幡。
 * ctx 可能只带 localT/localX（F4-03 的静态探针就是这种最小 ctx），所有取值都有回退。
 */
export function drawBackground(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : -999;
  const groundYAt = typeof ctx?.groundYAt === 'function' ? ctx.groundYAt : () => GROUND_Y;
  drawPaper(g);
  drawClouds(g, localT);
  drawCranes(g, localT, localX);
  drawRock(g, localT);
  drawStone(g, localT);
  drawGround(g, groundYAt);
  drawSoil(g, groundYAt);
  drawWater(g, localT);
  drawPetals(g, localT);
  drawLadies(g, localT, localX);
  drawBanner(g, localT);
  drawPatina(g);
}

/** 前景：只有最前排的低矮汀草与苔点（接缝区也只允许这个高度）。 */
export function drawForeground(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  drawTufts(g, localT);
  drawMoss(g, localT);
}
