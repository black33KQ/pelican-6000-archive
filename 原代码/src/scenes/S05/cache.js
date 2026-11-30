// S05 · 静态层离屏缓存（纯 memo，与时间/帧序无关）。
//
// 底板上几万条皴笔只该画一次。键是固定字符串；同一键永远返回同一张位图。
// 宿主没有 OffscreenCanvas（Node mock / 测试）时返回 null，调用方退回同笔序直画，
// 所以测试与浏览器看到的几何完全一致，只是浏览器把像素留在了离屏画布上。
const STORE = new Map();
const MAX_LAYERS = 3;

function canRasterise() {
  return typeof OffscreenCanvas === 'function';
}

/**
 * 取/建一张离屏图层。
 * @param {string} key 固定字符串（禁止夹带时间/帧号/随机）
 * @param {number} w 像素宽
 * @param {number} h 像素高
 * @param {(ctx:CanvasRenderingContext2D)=>void} paint 1 单位 = 1 逻辑像素地作画
 * @returns {OffscreenCanvas|null}
 */
export function layerCache(key, w, h, paint) {
  const hit = STORE.get(key);
  if (hit) return hit;
  if (!canRasterise()) return null;
  let canvas = null;
  try {
    canvas = new OffscreenCanvas(Math.round(w), Math.round(h));
  } catch (err) {
    canvas = null;
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const c = canvas.getContext('2d');
  if (!c) return null;
  paint(c);
  if (STORE.size >= MAX_LAYERS) STORE.clear();
  STORE.set(key, canvas);
  return canvas;
}

export function layerCached(key) {
  return STORE.has(key);
}

export function layerStats() {
  return {layers: STORE.size, max: MAX_LAYERS, raster: canRasterise()};
}

export default {layerCache, layerCached, layerStats};
