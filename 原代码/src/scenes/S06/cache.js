// S06 · 静态层离屏缓存（纯 memo）。
//
// 底板上那几万条界尺线只该画一次。这里提供一个**纯 memo**：
//   * 键是固定字符串常量（与时间、帧序、随机、调用次数全部无关）；
//   * 同一键永远返回同一张位图，冷帧/热帧像素一致（F5 §3.5 / §4 的口径）；
//   * 宿主没有 OffscreenCanvas（Node / mock Canvas）时返回 null，调用方退回 1:1 直画，
//     笔序完全相同。
// 不用 WeakMap 挂在 ctx 上：Remotion 每帧可能换 canvas 上下文，按 ctx 缓存会退化；
// 按固定字符串缓存则一个进程只画一次。
const STORE = new Map();
const MAX_LAYERS = 4;

function canRasterise() {
  return typeof OffscreenCanvas === 'function';
}

/**
 * 取/建一张离屏图层。
 * @param {string} key 固定字符串（禁止夹带时间/帧号/随机）
 * @param {number} w 像素宽
 * @param {number} h 像素高
 * @param {(ctx:CanvasRenderingContext2D, scale:number)=>void} paint 1 单位 = 1 逻辑像素地作画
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

/** 只看不画（诊断用）。 */
export function layerCached(key) {
  return STORE.has(key);
}

export function layerStats() {
  return {layers: STORE.size, max: MAX_LAYERS, raster: canRasterise()};
}

export default {layerCache, layerCached, layerStats};
