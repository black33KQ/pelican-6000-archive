// S07 · 图层组装。
//
// 一块版 = 一张摊开的折页抄本。纸是天地，路面是纸上画的圣山（witz），
// 折痕只是纸的肌理（不与地形对齐——真实的折页书也是这样：折痕穿过字、穿过山）。
//
// 层序（下 → 上）：
//   纸 / 折痕 → 山体（土层 + 砌石 + 基岩）→ 坡阶 → 天带 → 朱红格栏
//   → 星与日眼 → 题名字格 → 历法轮 → 大数字格 → 主字格 → 小字块
//   → 小祠 → 左神祇 → 草木 → 中栏散星
//   → 动态：题名显影 / 指针 / 数字 / 书吏 / 香火 / 车辙印
//   → [骑手由舞台插在 background 与 foreground 之间]
//   → 前景：坡上弹起的石屑 + 纸的厚度
//
// 所有动态量的唯一来源是 ctx（localT / localX / pedalPhase / dist），
// 没有任何跨帧状态，所以拖动进度条到任何位置都得到同一张图。

import {V_STD} from '../../kit/constants.js';
import {fillRect, stroke} from './geo.js';
import {PAGE, PAGE_PHASE0, SEED} from './palette.js';
import {paintPaper} from './cache.js';
import {drawRules, drawSkyBand} from './paper.js';
import {
  drawComet, drawDateCarts, drawGlyphColumn, drawGlyphRow, drawLongCount, drawMarginCol, drawScribe, drawSkyRegister,
  drawSkyStars, drawSunEye, drawTallyFrame, drawTallyLive, drawTextBlock, drawTitleFrames, drawTitleInk,
  drawWheelNeedle, drawWheelStatic, VERTICALS,
} from './codex.js';
import {
  drawRisers, drawRiserChips, drawShrine, drawShrineSmoke, drawStamps, drawStela, drawUnderworld,
} from './temple.js';
import {drawFlora, drawLord, drawSkyMotes} from './cast.js';
import {drawCodexRider} from './rider.js';

// ---------------------------------------------------------------------------
// ctx 读取（F4-07 只给 localT/localX，真实舞台才给 pedalPhase/dist）
// ---------------------------------------------------------------------------
function finiteOr(v, fallback) {
  return Number.isFinite(v) ? v : fallback;
}

/**
 * "本页第几圈"（0..8，浮点）。三个来源按可靠性排序：
 *   1. pedalPhase（= dist / V_STD，舞台的权威值）；
 *   2. dist / V_STD（同义，缺 pedalPhase 时用）；
 *   3. localX / V_STD —— 因为 localX = worldX − seamX(slot) 且 dist = worldX − 300，
 *      seamX(7) − 300 = 10265 = PAGE_PHASE0 × V_STD，所以换算出来与 1 严格等价，
 *      在只有 localX 的测试 ctx 里也够用。
 * 三者都不可得时给 0（只是让画面别把数字画成 NaN）。
 */
export function lapOf(ctx) {
  const phase = Number.isFinite(ctx && ctx.pedalPhase) ? ctx.pedalPhase : null;
  const dist = Number.isFinite(ctx && ctx.dist) ? ctx.dist : null;
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : null;
  let raw = 0;
  if (phase !== null) raw = phase - PAGE_PHASE0;
  else if (dist !== null) raw = dist / V_STD - PAGE_PHASE0;
  else if (lx !== null) raw = lx / V_STD;
  // 一页正好 8 圈；接缝处 -0.03 的浮点残差归 0，末尾不外溢。
  return Math.max(0, Math.min(8.9, raw));
}

// ---------------------------------------------------------------------------
// 纸的厚度（前景）：抄本是一叠叶子，最下面一页的边要压住画框
// ---------------------------------------------------------------------------
function drawPageEdge(g) {
  const y0 = PAGE.borderBottom;
  for (let i = 0; i < 7; i++) {
    fillRect(g, 0, y0 + i * 3.6, PAGE.w, 3.8, '#3A2C1C', 0.05 + i * 0.016);
  }
  // 底边一道极细的"纸纤维高光"
  fillRect(g, 0, y0 - 1.2, PAGE.w, 1.2, '#F7EFD9', 0.2);
  // 两角的磨损（纸在这一角被翻过很多次）
  for (const x of [26, PAGE.w - 26]) {
    const dir = x < PAGE.w / 2 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      stroke(g, [
        {x: x + dir * i * 5, y: y0},
        {x: x + dir * (i * 5 + 7), y: y0 - 8 - i * 3},
        {x: x + dir * (i * 5 + 3), y: y0 - 15 - i * 2},
      ], 1.0, '#B79E74', 0.28 - i * 0.04);
    }
  }
}

// ---------------------------------------------------------------------------
// 背景
// ---------------------------------------------------------------------------
export function drawBackground(g, ctx) {
  const lt = finiteOr(ctx && ctx.localT, 0);
  const lx = finiteOr(ctx && ctx.localX, -999);
  const lapF = lapOf(ctx);

  // 1) 纸：树皮纸 + 石灰涂层 + 折痕（离屏有就贴，没有就逐帧直绘）
  paintPaper(g);

  // 2) 山体：路面 = 纸上画的 witz 轮廓；土层/砌石/基岩都在地面线以下
  drawUnderworld(g);
  drawRisers(g);

  // 3) 天带 + 朱红格栏（格栏压在山与天的交界上，像真的先画框后上色）
  drawSkyBand(g);
  drawRules(g, VERTICALS);

  // 4) 天带里的物：14 枚星、日眼、彗星
  drawSkyStars(g);
  drawSunEye(g);
  drawComet(g);

  // 5) 中栏的"地色"与历法注记：青晕登记带 → 长纪年 → 日期格 → 右缘小字柱
  //    （长纪年读的是本页的里程，由 lapF 直接算，拖到哪一帧都对）
  drawSkyRegister(g);
  drawLongCount(g, lapF);
  drawDateCarts(g);
  drawMarginCol(g);
  drawGlyphColumn(g);

  // 6) 上栏：题名字格柱 / 历法轮 / 大数字格 / 主字格 / 小字块
  drawTitleFrames(g);
  drawWheelStatic(g);
  drawTallyFrame(g);
  drawGlyphRow(g);
  drawTextBlock(g);

  // 7) 中栏的物：路边小祠、右坡石碑、左神祇、草木、散星
  drawShrine(g, lt);
  drawStela(g);
  drawLord(g, ctx);
  drawFlora(g);
  drawSkyMotes(g, lt);

  // 8) 动态：题名显影、指针、计数、书吏、香火、车辙印
  drawTitleInk(g, ctx);
  drawWheelNeedle(g, lapF);
  drawTallyLive(g, lapF);
  drawScribe(g, lapF);
  drawShrineSmoke(g, lt);
  drawStamps(g, lx);
}

// ---------------------------------------------------------------------------
// 骑手
// ---------------------------------------------------------------------------
export function drawRider(g, pose, ctx) {
  drawCodexRider(g, pose, ctx);
}

// ---------------------------------------------------------------------------
// 前景
// ---------------------------------------------------------------------------
export function drawForeground(g, ctx) {
  const lx = finiteOr(ctx && ctx.localX, -999);
  // 坡上弹起的石屑：只在坡段出现，位置由 localX 与固定种子决定
  drawRiserChips(g, lx);
  // 纸的厚度（压在最上层，读得出"这是一叠叶子"）
  drawPageEdge(g);
}

/** 给上层（HUD / 自检脚本）用的一点点版面读数。 */
export const layout = Object.freeze({
  page: PAGE,
  lapRange: [0, 8],
  verticals: VERTICALS,
});

export default {drawBackground, drawRider, drawForeground, lapOf};
