// S13 · 静态层离屏缓存（纯 memo；绝不改变画面）
//
// 底板上几千笔静态纹理只画一次。键是固定字符串，与时间、帧序、调用次数无关；
// 同一键永远返回同一张位图。宿主没有 OffscreenCanvas（Node / mock Canvas / 测试）
// 时返回 null，调用方退回 1:1 直画——落笔顺序完全相同，所以缓存不会改变画面。
const STORE = new Map();
const MAX_LAYERS = 8;

function canRasterise() {
  return typeof OffscreenCanvas === 'function';
}

/**
 * @param {string} key 固定字符串（禁止夹带时间/帧号/随机）
 * @param {number} w 单位宽
 * @param {number} h 单位高
 * @param {(c:CanvasRenderingContext2D)=>void} paint 以 1 单位 = scale 像素作画
 * @param {number} scale 超采倍率
 * @returns {OffscreenCanvas|null}
 */
export function layerCache(key, w, h, paint, scale = 1.4) {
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

/** 只看不建（诊断用）。 */
export function layerCached(key) {
  return STORE.has(key);
}

export function layerStats() {
  return {layers: STORE.size, max: MAX_LAYERS, raster: canRasterise()};
}

export function clearLayerCache() {
  STORE.clear();
}

export default {layerCache, layerCached, layerStats, clearLayerCache};
