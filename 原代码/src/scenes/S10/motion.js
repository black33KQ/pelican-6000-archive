// S10 · 版块内时间包络与抽帧辅助。
//
// 重要边界：世界坐标、镜头时间、轮胎位置永远用 raw localT（60 fps 平滑）；
// 只有版块内表演（门、火、手、偏喙、辐条）读 quantizedLocalT（10 fps）。
// 所有函数都是纯函数，定义域覆盖 localT ∈ [-2, 10]。
import {
  clamp, clamp01, mod, smoothRange, smoothstep01, bump,
} from './palette.js';

/** raw localT；缺省时回 0（mock / 测试直接调 draw* 时）。 */
export function localOf(ctx) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : 0;
}

/** 版块内抽帧时间；舞台没给时退回 raw localT。 */
export function qOf(ctx) {
  return Number.isFinite(ctx?.quantizedLocalT) ? ctx.quantizedLocalT : localOf(ctx);
}

/**
 * 接缝安全包络：localX ≤ 120 或 ≥ 1380 时严格 0；中段平滑到 1。
 * 所有"手势偏移"都必须乘这个包络，保证跨缝时骨架锚点与邻块完全一致。
 */
export function gestureEnvelope(localX) {
  const x = Number.isFinite(localX) ? localX : 750;
  return smoothstep01((x - 120) / 120) * smoothstep01((1380 - x) / 120);
}

/** Gunungan 开门量 0..1，读取抽帧时间。 */
export function portalOpen(q) {
  const t = Number.isFinite(q) ? q : 0;
  const a = smoothRange(t, 2.6, 3.6);
  const b = 1 - smoothRange(t, 4.6, 6.1);
  return clamp01(a * b);
}

/** 两半的旋转角（弧度），0 = 闭合。 */
export function portalAngle(q) {
  return portalOpen(q) * 0.34;
}

/** 达朗的手：只在中段出现，接缝区为 0。 */
export function handAlpha(localX, t) {
  const x = Number.isFinite(localX) ? localX : 750;
  const tt = Number.isFinite(t) ? t : 0;
  const inX = smoothRange(x, 240, 370) * smoothRange(x, 1270, 1140);
  const inT = smoothRange(tt, 1.9, 2.35) * (1 - smoothRange(tt, 5.9, 6.5));
  return clamp01(inX * inT);
}

/** 拇指竖起（第 3 小节强拍附近）。 */
export function thumbUp(t) {
  const tt = Number.isFinite(t) ? t : 0;
  return clamp01(smoothRange(tt, 3.6, 3.95) * (1 - smoothRange(tt, 4.55, 4.95)));
}

/** 鹈鹕偏喙看手；接缝区由 gestureEnvelope 归零。 */
export function glanceAngle(localX, t) {
  const tt = Number.isFinite(t) ? t : 0;
  const env = gestureEnvelope(localX);
  const pulse = smoothRange(tt, 3.25, 3.75) * (1 - smoothRange(tt, 4.75, 5.25));
  return env * 0.115 * clamp01(pulse);
}

/** 翅尖轻颤（只改羽毛，不改腕点）。 */
export function wingRuffle(localX, t, q) {
  const env = gestureEnvelope(localX);
  const tt = Number.isFinite(t) ? t : 0;
  const span = smoothRange(tt, 2.0, 2.6) * (1 - smoothRange(tt, 5.8, 6.4));
  return env * span * 0.045 * Math.sin((Number.isFinite(q) ? q : 0) * 4.7);
}

/** 油灯闪烁：小幅度、按拍；抽帧后是"一跳一跳"的火。 */
export function lampFlicker(q) {
  const t = Number.isFinite(q) ? q : 0;
  const beatPhase = mod(t, 0.5) / 0.5;
  const beatPulse = Math.exp(-beatPhase * 6.2);
  const barPhase = mod(t, 2) / 2;
  const barPulse = Math.exp(-barPhase * 4.4);
  const f =
    0.965 +
    0.022 * Math.sin(t * 13.7) +
    0.014 * Math.sin(t * 29.3 + 1.2) +
    0.04 * beatPulse +
    0.03 * barPulse;
  return clamp(f, 0.9, 1.1);
}

/** 版块镜头 override：第 2–3 小节轻推 3%，5.2 s 前回 1；接缝区由舞台权重归零。 */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const zoom = 1 + 0.03 * bump(t, 2.8, 5.2);
  return {zoom, offsetX: 0, offsetY: 0};
}

/**
 * 车轮辐条的"顿挫"角度：用抽帧时间对应的距离，轮胎/轮心/车架仍用 raw pose。
 * localT = 0 时 dt = 0，因此与真实角完全重合；接缝处不会出现相位跳变。
 */
export function quantizedWheelAngle(wheel, ctx) {
  if (!wheel) return 0;
  const local = localOf(ctx);
  const q = qOf(ctx);
  const dt = clamp(local - q, 0, 0.0999999);
  const speed = Number.isFinite(ctx?.speed) ? ctx.speed : 188.75;
  const r = Math.max(1, Number.isFinite(wheel.r) ? wheel.r : 38);
  return (Number.isFinite(wheel.angle) ? wheel.angle : 0) - (speed * dt) / r;
}

/** 手指抓握的微动。 */
export function handCurl(q) {
  const t = Number.isFinite(q) ? q : 0;
  return 0.5 + 0.5 * Math.sin(t * 7.1 + 0.6);
}

/** 灯的呼吸（画外圈光晕用）。 */
export function lampBreath(q) {
  const t = Number.isFinite(q) ? q : 0;
  return 0.5 + 0.5 * Math.sin(t * 1.35 - 0.6);
}
