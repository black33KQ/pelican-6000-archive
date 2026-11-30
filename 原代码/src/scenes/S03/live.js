// S03 · 动作表（纯函数）：石头角色 12 fps 步进、车铃云纹、朱雀、纸角、石屑、朱印。
//
// 石头上的东西只能原地换姿态：12 fps 步进 + 4.00 s 定格 0.35 s（第 3 小节强拍）。
// 鹈鹕、朱雀、纸角、石屑是连续的——活物/神鸟/纸/尘不是石头。
// 全部只读 localT，不看帧号、不看时钟。
import {clamp} from '../../kit/ink/geometry.js';
import {BEATS} from './palette.js';

const smooth01 = (u) => {
  const t = clamp(u, 0, 1);
  return t * t * (3 - 2 * t);
};
const rise = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : smooth01((t - a) / (b - a)));
/** 起→落：a..b 起，b..c 落。 */
const pulse = (t, a, b, c) => rise(t, a, b) * (1 - rise(t, b, c));

/** 石头角色的时钟：12 fps 步进，4.00 s 起定格 0.35 s。 */
export function stoneClock(localT) {
  const t = clamp(localT, -1, 8);
  const stepped = Math.floor(t * BEATS.stepFps) / BEATS.stepFps;
  if (stepped >= BEATS.bell && stepped < BEATS.freezeEnd) return BEATS.bell;
  return stepped >= BEATS.freezeEnd ? stepped - (BEATS.freezeEnd - BEATS.bell) : stepped;
}

/** 石头角色的姿态（ps = 石头时钟）。 */
export function friezeState(localT) {
  const ps = stoneClock(localT);
  const settle = 1 - rise(ps, 5.55, 6.05);
  const backFade = 1 - rise(ps, 5.55, 6.0);
  const footman = {
    turn: rise(ps, 0.95, 1.15) * backFade,
    sway: Math.sin(ps * 2.6) * rise(ps, 1.9, 2.3) * settle,
  };
  const dog = {
    ear: rise(ps, 0.95, 1.15) * backFade,
    turn: rise(ps, 0.95, 1.15) * backFade,
    bark: clamp(pulse(ps, 1.42, 1.58, 2.05) + pulse(ps, 2.3, 2.46, 2.95) + pulse(ps, 3.9, 4.06, 4.7), 0, 1),
    jump: pulse(ps, 3.55, 3.72, 4.1),
    wag: Math.sin(ps * 5.2) * 0.5,
  };
  const horse = {
    ear: pulse(ps, 1.55, 1.7, 1.95),
    headUp: rise(ps, 2.42, 2.66) * (1 - rise(ps, 4.55, 5.1)),
    rear: pulse(ps, 3.28, 3.95, 5.0),
    turn: rise(ps, 2.3, 2.5) * backFade,
    arm: rise(ps, 2.4, 2.6) * (1 - rise(ps, 3.9, 4.5)),
  };
  const cart = {rise: rise(ps, 1.9, 2.35) * (1 - rise(ps, 4.4, 4.95))};
  const host = {bow: rise(ps, 2.05, 2.55) * (1 - rise(ps, 5.6, 6.1))};
  const tiger = {
    head: rise(ps, 2.6, 2.95) * (1 - rise(ps, 4.7, 5.3)),
    jaw: pulse(ps, 3.85, 4.02, 4.6),
    tail: rise(ps, 2.7, 3.05) * (1 - rise(ps, 4.85, 5.45)),
    ear: pulse(ps, 1.55, 1.7, 2.0),
  };
  const immortal = {
    wave: pulse(ps, 3.85, 4.05, 4.75),
    turn: rise(ps, 3.1, 3.5) * (1 - rise(ps, 5.5, 6.0)),
    x: 1012,
    y: 398 + Math.sin(ps * 1.7) * 3,
  };
  return {ps, footman, dog, horse, cart, host, tiger, immortal, settle, birdGone: rise(localT, BEATS.birdOff, BEATS.birdOff + 0.25)};
}

/**
 * 车铃云纹：三圈，从 4.00 起每 0.32 s 一圈；生命 2.1 s、r ∝ u^0.62。
 * 第 4.0 秒定格时第 1、2 圈已经在石面上。
 */
export function bellRingState(localT) {
  const t = clamp(localT, 0, 8);
  const rings = [];
  for (let k = 0; k < 3; k++) {
    const start = BEATS.bell - 0.09 + k * 0.17;
    const age = t - start;
    const life = 2.0;
    if (age <= 0 || age >= life) {
      rings.push({r: 0, a: 0});
      continue;
    }
    const u = age / life;
    rings.push({r: 28 + 226 * Math.pow(u, 0.55), a: 0.42 * Math.pow(1 - u, 0.8)});
  }
  return rings;
}

/** 铃心（相对版块原点）：车把抓握点 + 铃的偏移。 */
export const BELL_OFFSET = Object.freeze({x: 79.5, y: -201.5});

/** 朱雀的飞行关键帧（栖在阙顶 → 掠过破洞 → 落在车盖）。 */
const BIRD_KEYS = Object.freeze([
  Object.freeze({t: 0.0, x: 1280, y: 466, fly: 0}),
  Object.freeze({t: 4.05, x: 1280, y: 466, fly: 0}),
  Object.freeze({t: 4.2, x: 1248, y: 424, fly: 1}),
  Object.freeze({t: 4.38, x: 1180, y: 386, fly: 1}),
  Object.freeze({t: 4.56, x: 1104, y: 388, fly: 1}),
  Object.freeze({t: 4.74, x: 1040, y: 420, fly: 1}),
  Object.freeze({t: 4.9, x: 992, y: 466, fly: 1}),
  Object.freeze({t: 5.04, x: 964, y: 508, fly: 1}),
  Object.freeze({t: 5.2, x: 956, y: 538, fly: 0}),
  Object.freeze({t: 8.0, x: 956, y: 538, fly: 0}),
]);

export function birdAt(localT) {
  const t = clamp(localT, 0, 8);
  let i = 0;
  while (i < BIRD_KEYS.length - 2 && t > BIRD_KEYS[i + 1].t) i++;
  const a = BIRD_KEYS[i];
  const b = BIRD_KEYS[i + 1];
  const u = smooth01((t - a.t) / Math.max(1e-6, b.t - a.t));
  const x = a.x + (b.x - a.x) * u;
  const y = a.y + (b.y - a.y) * u;
  const vy = (b.y - a.y) / Math.max(1e-6, b.t - a.t);
  const flying = a.fly + (b.fly - a.fly) * u;
  const wing = flying > 0.5 ? Math.sin(t * Math.PI * 2 * 3.1) : -0.25;
  const tail = flying > 0.5 ? Math.sin(t * 4.2) * 0.8 : 0;
  const rot = clamp(-vy * 0.035, -0.3, 0.3) * flying;
  return {x, y, wing, tail, rot, flying, scale: 1};
}

/** 纸角：撕口下缘翘起的一片纸。t 连续；4.0 附近被铃声震得更厉害。 */
export function flapState(localT) {
  const t = clamp(localT, 0, 8);
  const base = Math.sin(t * 2.1 + 0.6) * 0.5 + 0.5;
  const wind = Math.sin(t * 6.3 + 1.1) * 0.5 + 0.5;
  const shake = pulse(t, BEATS.bell - 0.05, BEATS.bell + 0.12, BEATS.bell + 0.55);
  const quiver = pulse(t, BEATS.flapQuiver - 0.1, BEATS.flapQuiver + 0.02, BEATS.flapQuiver + 0.4);
  const amp = 0.35 + 0.25 * base + 0.35 * shake + 0.3 * quiver;
  return {amp, curl: amp * 0.9, wind, shake, quiver, phase: t * 7.7};
}

/** 石屑：撕口上缘落下的粉尘（确定性、循环）。 */
export function chipState(localT) {
  const t = clamp(localT, 0, 8);
  const out = [];
  for (let i = 0; i < 14; i++) {
    const period = 2.4 + (i % 5) * 0.32;
    const age = ((t + i * 0.37) % period) / period;
    const x0 = 742 + ((i * 97) % 340);
    const y0 = 292 + ((i * 53) % 40);
    out.push({
      x: x0 + Math.sin(age * 5.1 + i) * 3.2 - age * 6,
      y: y0 + age * age * 210,
      a: (1 - age) * (0.42 + (i % 3) * 0.08),
      r: 0.7 + (i % 4) * 0.5,
      i,
    });
  }
  return out;
}

/** 朱印：6.80 s 落下（0.14 s 压印），之后常驻。 */
export function sealState(localT) {
  const t = clamp(localT, 0, 8);
  const u = clamp((t - BEATS.seal) / 0.14, 0, 1);
  if (t < BEATS.seal) return {down: 0, scale: 1.3, alpha: 0};
  return {down: 1, scale: 1.05 - 0.05 * smooth01(u), alpha: 0.68 * smooth01(u) + 0.0};
}

export default {stoneClock, friezeState, bellRingState, birdAt, flapState, chipState, sealState, BELL_OFFSET};
