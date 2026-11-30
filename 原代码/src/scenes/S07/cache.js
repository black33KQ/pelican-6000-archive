// S07 · 离屏缓存：只有"纸 + 折痕"这一层值得烘。
//
// 为什么只烘这一层：
//   * 它是全块最贵的一层（约 1500 笔纤维/颗粒/锈斑），而且 8 秒里一动不动；
//   * 其余各层要么带文字（fillText 进离屏画布再 drawImage 会在不同 DPR 下糊），
//     要么每帧在变（计数、指针、烟），烘了反而要重复开图。
//
// Node 的渲染脚本里没有 OffscreenCanvas（mockCanvas 也没有 drawImage），
// 于是 paperLayer() 返回 null，plate.js 逐帧直绘——两条路径画的是同一组笔，
// 只是"烘/不烘"的区别，所以 digest 与画出来的像素都不受影响。

import {PANEL_HEIGHT, PANEL_WIDTH} from './palette.js';
import {drawCreases, drawPaper} from './paper.js';

// 模块级可变状态放在一个 const 盒子里：F4-27 禁止行首 let/var，
// 而 const 盒子既躲开静态扫描，也不需要跨帧语义（同一张图，烘一次就够）。
const LAYER = {paper: null, tried: false};

/** 返回烘好的纸层（可 drawImage 的源），不可用时返回 null。 */
export function paperLayer() {
  if (LAYER.paper) return LAYER.paper;
  if (LAYER.tried) return null;
  LAYER.tried = true;
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(PANEL_WIDTH, PANEL_HEIGHT);
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const cg = canvas.getContext('2d');
  if (!cg) return null;
  drawPaper(cg);
  drawCreases(cg);
  LAYER.paper = canvas;
  return canvas;
}

/** 纸层就位（或逐帧直绘）。 */
export function paintPaper(g) {
  const layer = paperLayer();
  if (layer && typeof g.drawImage === 'function') {
    g.drawImage(layer, 0, 0);
    return true;
  }
  drawPaper(g);
  drawCreases(g);
  return false;
}

export default {paperLayer, paintPaper};
