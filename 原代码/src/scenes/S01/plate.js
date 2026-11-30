// S01 · 背景 / 骑手 / 前景三层合成。
//
//   drawBackground : 岩壁 + 旧岩画（离屏缓存）→ 动态牧群 → 正在画的岩画 → 画家 → 题记
//   drawRider      : 活的鹈鹕与自行车（rider.js）
//   drawForeground : 边缘压暗、浮尘、底沿碎石（不遮挡骑手）
//
// 背景对 localT ∈ [-6, 12] 都完整绘制；接缝区只有低矮岩台与静态岩面。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';
import {PIG, ROCK, SEED} from './palette.js';
import {TAU, clamp01, dot, withPaint} from './brushes.js';
import {groundYAt, drawLedge} from './terrain.js';
import {paintRock, drawStaticPlate, paintGrainOverlay} from './texture.js';
import {drawStaticArt} from './staticArt.js';
import {drawHerd} from './herd.js';
import {drawGlyph} from './glyph.js';
import {drawPainter} from './painter.js';
import {drawPaintedRider} from './rider.js';
import {drawTitleText} from './title.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

function localTimeOf(ctx) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : 0;
}

/** 静态层（只烘焙一次）：岩壁 + 岩台 + 旧岩画 + 全幅颗粒罩。 */
function paintStatic(g) {
  paintRock(g);
  drawLedge(g, {groundYAt});
  drawStaticArt(g, {localT: 0, groundYAt});
  paintGrainOverlay(g, 0.1);
}

export function drawBackground(g, ctx) {
  const localT = localTimeOf(ctx);
  drawStaticPlate(g, paintStatic);
  drawHerd(g, ctx);
  drawGlyph(g, localT);
  drawPainter(g, localT);
  drawTitleText(g);
  return 'S01';
}

export function drawRider(g, pose, ctx) {
  drawPaintedRider(g, pose, ctx);
  return 'S01';
}

function paintEdgeShade(g) {
  for (const side of [0, 1]) {
    const lg = g.createLinearGradient(side ? PANEL_WIDTH : 0, 0, side ? PANEL_WIDTH - 64 : 64, 0);
    lg.addColorStop(0, 'rgba(38,24,16,0.2)');
    lg.addColorStop(1, 'rgba(38,24,16,0)');
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = lg;
    g.fillRect(side ? PANEL_WIDTH - 64 : 0, 0, 64, 1000);
    g.restore();
  }
}

function paintMotes(g, localT) {
  const t = clamp01(localT);
  withPaint(g, {color: PIG.ochreBrown, alpha: 0.1, blend: 'multiply'}, (c) => {
    for (let i = 0; i < 14; i++) {
      const speed = 4 + (i % 4) * 2.5;
      const x = (hashUnit(SEED.dust + '/x', i, 1) * 1440 + 20 + t * speed * 1.4) % PANEL_WIDTH;
      const y = 220 + hashUnit(SEED.dust + '/y', i, 2) * 680 - t * speed * 0.5;
      c.beginPath();
      c.arc(x, y, 0.7 + (i % 3) * 0.4, 0, TAU);
      c.fill();
    }
  });
}

function paintNearStones(g) {
  // 画面最下沿的几块近景碎石：只压 950 以下，不碰地面与骑手。
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 260 + hashSigned(SEED.ground + '/nearX', i, 1) * 40;
    const y = 976 + hashSigned(SEED.ground + '/nearY', i, 2) * 6;
    withPaint(g, {color: ROCK.pit, alpha: 0.24, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(x, y, 20 + (i % 3) * 9, 7 + (i % 2) * 3, 0.1, 0, TAU);
      c.fill();
    });
    dot(g, x - 8, y - 3, 2.2, ROCK.crackHigh, 0.16, 'source-over');
  }
}

export function drawForeground(g, ctx) {
  const localT = localTimeOf(ctx);
  paintEdgeShade(g);
  paintMotes(g, localT);
  paintNearStones(g);
  // 底沿一条极淡的暖色积尘，让画面在 1000 处收住
  withPaint(g, {color: '#C08A5A', alpha: 0.05, blend: 'multiply'}, (c) => {
    c.fillRect(0, 990, PANEL_WIDTH, 10);
  });
  return 'S01';
}

export default {drawBackground, drawRider, drawForeground};
