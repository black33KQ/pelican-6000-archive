// S12 · 静态层离屏缓存（纯粹 memo，绝不改变画面）
//
// 底板上那几千笔（天空底笔、山、村庄、丝柏主干、夜路）只该画一次：
//   * 键是**固定字符串常量**，与时间、帧序、调用次数、随机全部无关；
//   * 同一键永远返回同一张位图 → 冷帧 / 热帧逐像素一致；
//   * 宿主没有 OffscreenCanvas（Node / mock Canvas / 测试）时返回 null，调用方
//     退回 1:1 直画，落笔顺序完全相同，所以缓存永远不会改变画面。
const STORE = new Map();
const MAX_LAYERS = 8;

function canRasterise() {
  return typeof OffscreenCanvas === 'function';
}

/**
 * 取/建一张离屏图层。
 * @param {string} key 固定字符串（禁止夹带时间/帧号/随机）
 * @param {number} w 单位宽
 * @param {number} h 单位高
 * @param {(c:CanvasRenderingContext2D)=>void} paint 以 1 单位 = scale 像素作画
 * @param {number} scale 超采倍率
 * @returns {OffscreenCanvas|null}
 */
export function layerCache(key, w, h, paint, scale = 1) {
  const hit = STORE.get(key);
  if (hit) return hit;
  if (!canRasterise()) return null;
  let canvas = null;
  try {
    canvas = new OffscreenCanvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  } catch (err) {
    canvas = null;
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.save();
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  paint(c);
  c.restore();
  if (STORE.size >= MAX_LAYERS) STORE.clear();
  STORE.set(key, canvas);
  return canvas;
}

/** 只看不画（诊断用）。 */
export function layerCached(key) {
  return STORE.has(key);
}

export function layerStats() {
  return {layers: STORE.size, max: MAX_LAYERS, raster: canRasterise()};
}

export default {layerCache, layerCached, layerStats};
