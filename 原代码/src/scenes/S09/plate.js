// S09 · 版面总装：生宣静态版面（离屏缓存）+ 题跋 + 枯荷 + 孤鸟 + 悬鱼 + 骑手。
//
// 缓存策略：静态版面（纸 + 石 + 枝 + 岸 + 苔 + 旧渍）在每张画布第一次绘制时
// 落到一张 1.4× 的 OffscreenCanvas，之后每帧只 drawImage；没有 OffscreenCanvas
// 的宿主（Node mock / 受限制的预览）走 1:1 直画，两条路径共用 paintStatic()。
// 动态元素（枯荷、鸟、鱼、滴墨、云气圈、印、骑手）每帧实时画，全部是 localT 的纯函数。
import {PANEL_WIDTH, PANEL_HEIGHT, GROUND_Y} from '../../kit/constants.js';
import {paintStatic, PAPER_SPEC} from './scenery.js';
import {drawTitle, drawForeground} from './live.js';
import {drawLotus} from './flora.js';
import {drawBird, drawFish, gazeState} from './creatures.js';
import {drawXieyiRider} from './rider.js';

const PLATE_SCALE = 1.4;
const PLATE_W = Math.round(PANEL_WIDTH * PLATE_SCALE);
const PLATE_H = Math.round(PANEL_HEIGHT * PLATE_SCALE);

/** ctx -> canvas|null。WeakMap 是纯 memo，不参与画面决策。 */
const plateMemo = new WeakMap();

/** 画一张 1.4× 的静态版面；宿主没有 OffscreenCanvas 时返回 null。 */
function makePlate() {
  if (typeof OffscreenCanvas !== 'function') return null;
  try {
    const canvas = new OffscreenCanvas(PLATE_W, PLATE_H);
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    const c = canvas.getContext('2d');
    if (!c) return null;
    c.save();
    c.scale(PLATE_SCALE, PLATE_SCALE);
    paintStatic(c);
    c.restore();
    return canvas;
  } catch {
    return null;
  }
}

function ensurePlate(g) {
  const hit = plateMemo.get(g);
  if (hit !== undefined) return hit;
  const plate = makePlate();
  plateMemo.set(g, plate);
  return plate;
}

/** 背景层：静态版面 → 题跋 → 枯荷 → 孤鸟 → 悬鱼。 */
export function drawBackground(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const plate = ensurePlate(g);
  if (plate) {
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(plate, 0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    g.restore();
  } else {
    paintStatic(g);
  }

  drawTitle(g, localT);

  // 动的东西按「远 → 近」：枯荷（最高）→ 孤鸟（石顶）→ 悬鱼（中空）
  drawLotus(g, localT);
  const gaze = gazeState(localT);
  drawBird(g, localT, gaze);
  drawFish(g, localT, gaze);
}

/** 骑手层：逐关节写意重绘（不调用中性木偶）。 */
export function drawRider(g, pose, ctx) {
  drawXieyiRider(g, pose, ctx);
}

export {drawForeground};
export const PLATE_INFO = Object.freeze({
  scale: PLATE_SCALE,
  width: PLATE_W,
  height: PLATE_H,
  paper: PAPER_SPEC,
  groundY: GROUND_Y,
});

export default {drawBackground, drawRider, drawForeground};
