// S12 · 星月夜 —— 夜空：高密度厚涂笔触场 + 星晕 + 弯月
//
// v2 重建。上一版把漩涡画成了"一圈圈虚线同心圆"，原因是：
//   (1) 笔触沿切向摆、带函数只跟半径走 → 视觉上就是唱片纹；
//   (2) 底图是平滑渐变，笔触之间露出大片平色；
//   (3) 星晕只有几根细断弧，夜空没有"发光的黄"。
//
// 这一版改成梵高真正的画法：
//   * 先铺 320 笔 30–80 宽的大笔触（没有一处平滑渐变露出来）；
//   * 再用一条全局波状流场铺 ~3400 笔中短笔，色阶 0–5 档，
//     暗沟与亮脊成对，笔触有方向、有长短、有厚薄；
//   * 两个主涡各自做成"对数螺旋"笔触盘：phase = dir·2θ + k·ln r + warp，
//     笔触沿等相位线弯曲，亮带只占 ~10%，其余是暗沟与中间调；
//     两个盘分别缓速旋转，旋转相位直接吃车轮转角 dist；
//   * 星是"白黄核 + 三层旋转断弧 + 12 根放射笔 + 大块淡黄晕"；
//   * 月是真正的月牙多边形（两圆相交），外圈四层断弧 + 放射笔。
//
// 静态的底层与两个涡盘全部走 OffscreenCanvas 缓存（固定字符串键），
// 每帧只做 drawImage + 旋转；星/月/活笔约 600 笔，逐帧由 localT 纯函数算出。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED, STARS, SKY_TONES, SKY_HILITE} from './palette.js';
import {
  clamp, clamp01, smoothstep01, lerp, TAU, skylineY, clipSky,
} from './geo.js';
import {paintAt, paintAtShaded, paintDot, paintArc, fillPoly} from './strokes.js';
import {layerCache} from './cache.js';

const A = PLAN.vortexA;
const B = PLAN.vortexB;
const H = (salt, i, k) => hashUnit(SEED + '/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// 色阶：0 最深 → 5 最亮。亮带只占一小段，暗沟与中间调才是夜空的主体。
const toneOfBand = (s) => (s > 0.945 ? 5 : s > 0.80 ? 4 : s > 0.50 ? 3 : s > 0.28 ? 2 : s > 0.12 ? 1 : 0);

/** 全局波状流场：等相位线就是一条条起伏的夜空绸带。 */
function globalPhase(x, y) {
  const warp = 26 * Math.sin(x / 214 + 0.35) + 12 * Math.sin(x / 93 - 1.35) + 5 * Math.sin(x / 44 + 2.2);
  return (y + warp) * 0.052 + 0.85 * Math.sin(x / 360 + 0.4);
}

/** 相位场 → 沿等相位线的切向角（数值差分；只在预计算时调用）。 */
function tangentOf(phaseFn, x, y, d) {
  const gx = (phaseFn(x + d, y) - phaseFn(x - d, y)) / (2 * d);
  const gy = (phaseFn(x, y + d) - phaseFn(x, y - d)) / (2 * d);
  return Math.atan2(gx, -gy);
}

/**
 * 外围夜空的笔触方向：只允许接近水平（±0.36 rad）。
 * 波状流场的等相位线在个别位置会陡到 80–90°，长笔一铺就像下暴雨；
 * 梵高外围的夜空其实都是缓流的横向绸带，把方向收在水平附近就对了。
 * 漩涡盘不用这个函数——那里要的就是卷。
 */
function globalTangent(x, y, d) {
  let a = tangentOf(globalPhase, x, y, d);
  if (a > Math.PI / 2) a -= Math.PI;
  if (a < -Math.PI / 2) a += Math.PI;
  return clamp(a, -0.36, 0.36);
}

// ---------------------------------------------------------------------------
// ① 大笔触底涂：把画布从"平涂"变成"颜料"
// ---------------------------------------------------------------------------
function buildUnderpaint() {
  const out = [];
  let i = 0;
  for (let y = 18; y < 740; y += 38) {
    for (let x = 10; x < 1492; x += 46) {
      const px = x + (H('under', i, 0) - 0.5) * 40;
      const py = y + (H('under', i, 1) - 0.5) * 30;
      const a = globalTangent(px, py, 9) + (H('under', i, 2) - 0.5) * 0.16;
      const deep = H('under', i, 3);
      const tone = deep < 0.24 ? 0 : deep < 0.62 ? 1 : 2;
      out.push({
        x: px, y: py, a,
        l: 80 + 150 * H('under', i, 4),
        b: (H('under', i, 5) - 0.5) * 34,
        w: 28 + 46 * H('under', i, 6),
        tone,
        ti: Math.floor(H('under', i, 7) * 3),
        al: 0.34 + 0.32 * H('under', i, 8),
      });
      i++;
    }
  }
  return out;
}

const UNDER = buildUnderpaint();

// ---------------------------------------------------------------------------
// ② 全局短笔：3400 笔，沿波状流场
// ---------------------------------------------------------------------------
function buildGlobalDabs() {
  const out = [];
  let i = 0;
  for (let y = 8; y < 700; y += 12.5) {
    for (let x = 4; x < 1496; x += 13.5) {
      const px = x + (H('gd', i, 0) - 0.5) * 12;
      const py = y + (H('gd', i, 1) - 0.5) * 11;
      i++;
      if (py > skylineY(px) - 5) continue;
      const da = Math.hypot(px - A.x, py - A.y);
      const db = Math.hypot(px - B.x, py - B.y);
      if (da < A.r * 0.70 || db < B.r * 0.70) continue;
      const band = Math.sin(globalPhase(px, py));
      const s = band * 0.5 + 0.5;
      let tone = toneOfBand(s);
      tone += Math.round((H('gd', i, 2) - 0.5) * 1.6);
      if (H('gd', i, 3) > 0.94) tone += 1;
      if (H('gd', i, 3) < 0.06) tone -= 1;
      tone = clamp(tone, 0, 5);
      const a = globalTangent(px, py, 8) + (H('gd', i, 4) - 0.5) * 0.12;
      const l = 18 + 26 * H('gd', i, 5) + (tone >= 4 ? 12 : tone <= 1 ? 10 : 0);
      const w = 6.5 + 6.5 * H('gd', i, 6) + (tone >= 4 ? 1.6 : 0);
      out.push({
        x: px, y: py, a, l, b: (H('gd', i, 7) - 0.5) * 5.5,
        w, tone, ti: Math.floor(H('gd', i, 8) * 3),
        al: 0.58 + 0.36 * H('gd', i, 9),
        ridge: tone >= 4 && H('gd', i, 11) > 0.42 ? SKY_HILITE[Math.min(6, tone + 1)] : null,
        groove: tone >= 2 ? SKY_TONES[Math.max(0, tone - 2)][0] : C.night0,
        foam: tone >= 5 && H('gd', i, 10) > 0.62,
      });
    }
  }
  return out;
}

const GLOBAL_DABS = buildGlobalDabs();

// ---------------------------------------------------------------------------
// ③ 长绸带：在亮带上再铺 300 根长笔，读出"流动"
// ---------------------------------------------------------------------------
function buildRibbons() {
  const out = [];
  let i = 0;
  for (let y = 20; y < 700; y += 26) {
    for (let x = 8; x < 1496; x += 38) {
      const px = x + (H('rib', i, 0) - 0.5) * 34;
      const py = y + (H('rib', i, 1) - 0.5) * 22;
      i++;
      if (py > skylineY(px) - 6) continue;
      if (Math.hypot(px - A.x, py - A.y) < A.r * 0.76) continue;
      if (Math.hypot(px - B.x, py - B.y) < B.r * 0.76) continue;
      const s = Math.sin(globalPhase(px, py)) * 0.5 + 0.5;
      if (s < 0.58) continue;
      const tone = toneOfBand(s);
      out.push({
        x: px, y: py, a: globalTangent(px, py, 10) + (H('rib', i, 2) - 0.5) * 0.08,
        l: 40 + 60 * H('rib', i, 3),
        b: (H('rib', i, 4) - 0.5) * 18,
        w: 9 + 8 * H('rib', i, 5),
        tone, ti: Math.floor(H('rib', i, 6) * 3),
        al: 0.16 + 0.22 * H('rib', i, 7),
      });
    }
  }
  return out;
}

const RIBBONS = buildRibbons();

// ---------------------------------------------------------------------------
// ④ 地平线辉光：山脊之上一条冷蓝/奶白的亮带
// ---------------------------------------------------------------------------
function buildHaze() {
  const out = [];
  for (let i = 0; i < 240; i++) {
    const x = -20 + 1540 * H('haze', i, 0);
    const y = skylineY(x) - 4 - 92 * Math.pow(H('haze', i, 1), 1.6);
    const a = globalTangent(x, y, 10) * 0.7 + (H('haze', i, 2) - 0.5) * 0.08;
    out.push({
      x, y, a,
      l: 34 + 86 * H('haze', i, 3),
      b: (H('haze', i, 4) - 0.5) * 8,
      w: 3.5 + 7 * H('haze', i, 5),
      tone: H('haze', i, 6) > 0.55 ? 4 : 3,
      ti: Math.floor(H('haze', i, 7) * 3),
      al: 0.10 + 0.22 * H('haze', i, 8),
    });
  }
  return out;
}

const HAZE = buildHaze();

// ---------------------------------------------------------------------------
// ⑤ 涡盘：对数螺旋笔触盘（每个盘缓存一次，逐帧整体旋转）
// ---------------------------------------------------------------------------
function vortexPhase(v, x, y) {
  const dx = x - v.x;
  const dy = y - v.y;
  const r = Math.max(5, Math.hypot(dx, dy));
  const th = Math.atan2(dy, dx);
  const warp = 1.10 * Math.sin(3 * th + r / 58 + v.ph) + 0.55 * Math.sin(5 * th - r / 31 + v.ph * 0.7)
    + 0.25 * Math.sin(8 * th + r / 19 + v.ph * 1.7);
  return v.dir * th + v.k * Math.log(r) + warp;
}

function buildVortexDabs(v, salt) {
  const out = [];
  const stepR = v.r > 260 ? 8.6 : 7.4;
  let i = 0;
  for (let r = 14; r < v.r; r += stepR) {
    const n = Math.max(11, Math.round((TAU * r) / (stepR * 1.08)));
    for (let j = 0; j < n; j++) {
      const h0 = H(salt, i, 0);
      const h1 = H(salt, i, 1);
      const th = (j / n) * TAU + r * 0.013 + (h0 - 0.5) * (stepR * 0.9 / r);
      const rr = r + (h1 - 0.5) * stepR * 0.75;
      const band = Math.sin(vortexPhase(v, v.x + Math.cos(th) * rr, v.y + Math.sin(th) * rr));
      const s = band * 0.5 + 0.5;
      let tone = toneOfBand(s);
      tone += Math.round((H(salt, i, 2) - 0.5) * 1.3);
      // 涡缘收暗，漩涡才会"陷"进夜空里
      const edge = smoothstep01((v.r - rr) / 78);
      if (tone > 2 && edge < 0.55) tone -= 1;
      if (tone > 2 && edge < 0.32) tone -= 1;
      // 湍流断带：把连续的亮环打成一段段，避免"肉桂卷"
      const brk = Math.sin(th * 3.7 + rr * 0.013 + v.ph * 2.1) + 0.6 * Math.sin(th * 7.1 - rr * 0.021);
      if (brk > 1.34) tone = Math.max(1, tone - 1);
      else if (brk < -1.38 && tone < 3) tone = Math.min(5, tone + 1);
      tone = clamp(tone, 0, 5);
      const x = v.x + Math.cos(th) * rr;
      const y = v.y + Math.sin(th) * rr;
      const a = tangentOf((px, py) => vortexPhase(v, px, py), x, y, 4.5) + (H(salt, i, 3) - 0.5) * 0.2;
      const l = 22 + 22 * H(salt, i, 4) + (tone >= 4 ? 12 : 0) + (tone <= 1 ? 12 : 0);
      const w = 6.2 + 6.2 * H(salt, i, 5) + (tone >= 4 ? 2.4 : 0);
      out.push({
        x, y, a, l,
        b: (H(salt, i, 6) - 0.5) * 6 + 0.16 * l * Math.sin(vortexPhase(v, x, y) * 0.45),
        w, tone, ti: Math.floor(H(salt, i, 7) * 3),
        al: 0.6 + 0.34 * H(salt, i, 8),
        ridge: tone >= 4 && H(salt, i, 10) > 0.38 ? SKY_HILITE[Math.min(6, tone + 1)] : null,
        groove: tone >= 2 ? SKY_TONES[Math.max(0, tone - 2)][0] : C.night0,
        foam: tone >= 5 && H(salt, i, 9) > 0.55,
      });
      i++;
    }
  }
  return out;
}

function buildEye(v) {
  const out = [];
  for (let i = 0; i < 34; i++) {
    const u = i / 34;
    const r = 7 + 34 * u;
    const th = v.ph + u * 5.4 + (H('eye', i, 0) - 0.5) * 0.7;
    const x = v.x + Math.cos(th) * r;
    const y = v.y + Math.sin(th) * r;
    const tone = u > 0.6 ? 3 : u > 0.3 ? 2 : 1;
    out.push({
      x, y, a: th + Math.PI / 2, l: 8 + 14 * H('eye', i, 1), b: 2,
      w: 3.5 + 3.5 * H('eye', i, 2), tone, ti: Math.floor(H('eye', i, 3) * 3),
      al: 0.55 + 0.3 * H('eye', i, 4),
    });
  }
  return out;
}

const VORTEX_DEFS = Object.freeze([
  Object.freeze({...A, dir: 1, k: 5.8, ph: 0.3, salt: 'vxA', ribIndex: 0, key: 's12/sky/vxA/v9', rotK: 0.035, spinK: 0.019}),
  Object.freeze({...B, dir: -1, k: 5.2, ph: 2.1, salt: 'vxB', ribIndex: 1, key: 's12/sky/vxB/v9', rotK: -0.028, spinK: -0.014}),
]);

const VORTEX_DABS = VORTEX_DEFS.map((v) => buildVortexDabs(v, v.salt));
const VORTEX_EYES = VORTEX_DEFS.map((v) => buildEye(v));

/** 涡盘上的长绸带：把几千笔短笔"收"成几条真正的流动绸带。 */
function buildVortexRibbons(v, salt) {
  const out = [];
  for (let i = 0; i < 42; i++) {
    const r = v.r * (0.16 + 0.78 * H(salt + 'rib', i, 0));
    const th = H(salt + 'rib', i, 1) * TAU;
    const x = v.x + Math.cos(th) * r;
    const y = v.y + Math.sin(th) * r;
    const band = Math.sin(vortexPhase(v, x, y)) * 0.5 + 0.5;
    const tone = band > 0.62 ? 4 : band > 0.4 ? 3 : 2;
    out.push({
      x, y,
      a: tangentOf((px, py) => vortexPhase(v, px, py), x, y, 5) + (H(salt + 'rib', i, 2) - 0.5) * 0.12,
      l: 54 + 78 * H(salt + 'rib', i, 3),
      b: (H(salt + 'rib', i, 4) - 0.5) * 14 + 0.1 * r * 0.2,
      w: 8 + 7 * H(salt + 'rib', i, 5),
      tone, ti: Math.floor(H(salt + 'rib', i, 6) * 3),
      al: 0.10 + 0.13 * H(salt + 'rib', i, 7),
    });
  }
  // 深色沟槽里的长笔，让亮带之间有"沟"
  for (let i = 0; i < 22; i++) {
    const r = v.r * (0.2 + 0.72 * H(salt + 'groove', i, 0));
    const th = H(salt + 'groove', i, 1) * TAU;
    const x = v.x + Math.cos(th) * r;
    const y = v.y + Math.sin(th) * r;
    out.push({
      x, y, a: tangentOf((px, py) => vortexPhase(v, px, py), x, y, 5),
      l: 46 + 70 * H(salt + 'groove', i, 2),
      b: (H(salt + 'groove', i, 3) - 0.5) * 12,
      w: 9 + 8 * H(salt + 'groove', i, 4),
      tone: 0, ti: 1, al: 0.20 + 0.14 * H(salt + 'groove', i, 5),
    });
  }
  return out;
}

const VORTEX_RIBBONS = VORTEX_DEFS.map((v) => buildVortexRibbons(v, v.salt));

const VORTEX_BOX = Object.freeze(VORTEX_DEFS.map((v) => {
  const pad = 34;
  return {x: v.x - v.r - pad, y: v.y - v.r - pad, w: 2 * (v.r + pad), h: 2 * (v.r + pad)};
}));

/** 画一个涡盘（当前用户坐标；maskBox 为空时直画，不做边缘遮罩）。 */
function paintVortexDisc(g, v, dabs, eye, maskBox) {
  g.save();
  for (const d of dabs) {
    const fam = SKY_TONES[d.tone];
    paintAtShaded(g, d.x, d.y, d.a, d.l, d.b, d.w, fam[d.ti], d.ridge, d.groove, d.al);
    if (d.foam) {
      const ca = Math.cos(d.a);
      const sa = Math.sin(d.a);
      paintAt(g, d.x + sa * d.w * 0.25, d.y - ca * d.w * 0.25, d.a + 0.15,
        8 + 10 * (d.ti / 3), 2, 2.2 + 1.6, d.ti > 0 ? C.pale : C.chalk, null, 0.6 * d.al);
    }
  }
  // 长绸带压在短笔上：远看是一条条流动的颜料带，近看仍能看到底下的短笔
  const ribs = VORTEX_RIBBONS[v.ribIndex];
  for (const q of ribs) {
    paintAt(g, q.x, q.y, q.a, q.l, q.b, q.w,
      q.tone === 0 ? C.night1 : SKY_TONES[q.tone][q.ti],
      q.tone > 0 ? SKY_HILITE[Math.min(6, q.tone + 1)] : null, q.al);
  }
  for (const e of eye) {
    paintAt(g, e.x, e.y, e.a, e.l, e.b, e.w, SKY_TONES[e.tone][e.ti], SKY_HILITE[Math.min(6, e.tone + 2)], e.al);
  }
  // 涡心：一块更深的结
  paintDot(g, v.x, v.y, 15, C.night0, 0.75);
  paintDot(g, v.x - 3, v.y + 2, 9, C.night1, 0.8);
  // 眼周的一圈亮弧（梵高式）
  for (let i = 0; i < 9; i++) {
    const t0 = (i / 9) * TAU + v.ph;
    paintArc(g, v.x, v.y, 34, t0, t0 + 0.28, 3.0, C.sky2, 0.55);
  }
  // 外缘软收：只在缓存层上做透明度遮罩，不改变颜料颜色
  if (maskBox) {
    const grad = g.createRadialGradient(v.x, v.y, v.r * 0.78, v.x, v.y, v.r + 30);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.72, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.globalAlpha = 1;
    g.fillStyle = grad;
    g.fillRect(maskBox.x, maskBox.y, maskBox.w, maskBox.h);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

/** 静态夜空底（全局大笔 + 短笔 + 长绸带 + 地平线辉光）。 */
export function paintSkyBase(g) {
  // 底色：先给一层极深的普鲁士蓝；随后每一寸都会被笔触盖住
  const base = g.createLinearGradient(0, -20, 0, 720);
  base.addColorStop(0, C.night0);
  base.addColorStop(0.55, C.night1);
  base.addColorStop(1, C.night2);
  g.fillStyle = base;
  g.fillRect(-4, -4, PLAN.width + 8, 748);

  for (const u of UNDER) {
    paintAt(g, u.x, u.y, u.a, u.l, u.b, u.w,
      SKY_TONES[u.tone][u.ti], u.tone >= 1 ? SKY_HILITE[u.tone + 2] : null, u.al);
  }
  for (const r of RIBBONS) {
    paintAt(g, r.x, r.y, r.a, r.l, r.b, r.w, SKY_TONES[r.tone][r.ti],
      SKY_HILITE[Math.min(6, r.tone + 2)], r.al);
  }
  for (const d of GLOBAL_DABS) {
    const fam = SKY_TONES[d.tone];
    paintAtShaded(g, d.x, d.y, d.a, d.l, d.b, d.w, fam[d.ti], d.ridge, d.groove, d.al);
    if (d.foam) {
      const ca = Math.cos(d.a);
      const sa = Math.sin(d.a);
      paintAt(g, d.x + sa * d.w * 0.3, d.y - ca * d.w * 0.3, d.a + 0.18,
        8 + 12 * H('foam', d.l * 3, d.ti), 2, 2.0 + 1.8, d.ti > 0 ? C.pale : C.chalk, null, 0.55 * d.al);
    }
  }
  for (const h of HAZE) {
    paintAt(g, h.x, h.y, h.a, h.l, h.b, h.w, SKY_TONES[h.tone][h.ti],
      h.tone >= 4 ? C.pale : C.sky2, h.al);
  }
}

// ---------------------------------------------------------------------------
// ⑥ 星 / 月
// ---------------------------------------------------------------------------
function beatPulse(lt) {
  const phase = ((lt % 0.5) + 0.5) % 0.5;
  const c = Math.cos((Math.PI * phase) / 0.5);
  return c * c;
}

function ringDashes(g, x, y, r, n, span0, rot, w0, color, alpha, tag) {
  for (let k = 0; k < n; k++) {
    const th = rot + (k / n) * TAU;
    const jitterR = (H(tag, k, 0) - 0.5) * r * 0.16;
    const span = span0 * (0.62 + 0.75 * H(tag, k, 1));
    const w = w0 * (0.65 + 0.7 * H(tag, k, 2));
    paintArc(g, x, y, r + jitterR, th, th + span, w, color, alpha * (0.7 + 0.3 * H(tag, k, 3)));
  }
}

function drawStar(g, s, i, lt, beat) {
  const pulse = 1 + 0.06 * beat + 0.035 * Math.sin(lt * 1.7 + s.a * 2.1);
  const R = s.r * pulse;
  const tag = 'star' + i;
  // 大块淡黄晕（不是滤镜：低透明度圆点，颜料雾）
  paintDot(g, s.x, s.y, R * 6.2, C.starDeep, 0.035);
  paintDot(g, s.x, s.y, R * 4.0, C.starDeep, 0.07);
  paintDot(g, s.x, s.y, R * 2.6, C.starMid, 0.10);
  // 放射笔：8 根短而弯的"花瓣"，只在紧贴核的一圈；不再拉成长长的雨丝
  for (let k = 0; k < 8; k++) {
    const th = s.a + k * (TAU / 8) + lt * 0.08;
    const r0 = R * (1.02 + 0.18 * H(tag, k, 4));
    const r1 = r0 + R * (0.45 + 0.55 * H(tag, k, 5));
    const mx = s.x + Math.cos(th) * (r0 + r1) * 0.5;
    const my = s.y + Math.sin(th) * (r0 + r1) * 0.5;
    paintAt(g, mx, my, th, r1 - r0, 2.0 + 1.8 * H(tag, k, 8),
      2.6 + 2.2 * H(tag, k, 6),
      k % 3 === 0 ? C.starDeep : k % 3 === 1 ? C.starMid : C.starLight,
      k % 4 === 0 ? C.starCore : null, 0.55 + 0.28 * H(tag, k, 7));
  }
  // 两根更长的细芒，只到 2.2R，收住整个星晕的气口
  for (let k = 0; k < 2; k++) {
    const th = s.a + k * Math.PI + lt * 0.1;
    const r0 = R * 1.25;
    const r1 = R * (1.9 + 0.35 * H(tag, k, 12));
    paintAt(g, s.x + Math.cos(th) * (r0 + r1) * 0.5, s.y + Math.sin(th) * (r0 + r1) * 0.5,
      th, r1 - r0, 1.2, 1.7, C.starMid, C.starCore, 0.48);
  }
  // 三层旋转断弧
  ringDashes(g, s.x, s.y, R * 3.35, 11, 0.14, lt * 0.20 + s.a, 3.1, C.starDeep, 0.62, tag + 'a');
  ringDashes(g, s.x, s.y, R * 2.25, 13, 0.20, -lt * 0.26 + s.a * 1.7, 4.0, C.starMid, 0.78, tag + 'b');
  ringDashes(g, s.x, s.y, R * 1.50, 10, 0.28, lt * 0.34 + s.a * 0.6, 4.8, C.starLight, 0.86, tag + 'c');
  // 核：四层颜料点 + 两笔偏移厚点
  paintDot(g, s.x, s.y, R * 0.82, C.starMid, 0.96);
  paintDot(g, s.x, s.y, R * 0.58, C.starLight, 0.98);
  paintDot(g, s.x, s.y, R * 0.30, C.starCore, 1);
  paintDot(g, s.x - R * 0.18, s.y + R * 0.12, R * 0.22, C.starCore, 0.9);
  paintDot(g, s.x + R * 0.2, s.y - R * 0.14, R * 0.16, C.chalk, 0.9);
  // 核周的 6 笔"逗号"，让核不是一块平圆
  for (let k = 0; k < 6; k++) {
    const th = s.a + k * (TAU / 6) + 0.4;
    paintAt(g, s.x + Math.cos(th) * R * 1.12, s.y + Math.sin(th) * R * 1.12, th + 1.255,
      7 + 5 * H(tag, k, 8), 1.2, 2.4 + 1.4 * H(tag, k, 9),
      k % 2 === 0 ? C.starLight : C.starMid, k % 3 === 0 ? C.starCore : null, 0.8);
  }
}

/**
 * 月牙多边形：C1(0,0,R) 去掉 C2(ox,oy,r2) 的部分。
 * 这里 C2 的内部包含 C1 的圆心（月牙是左侧的细月），于是沿射线从 C1 圆心
 * 出发的"远交点"就是内边界；我们只取 tFar < R 的那段连续角域，
 * 外弧走 C1、内弧走 C2 的远交点，闭合成一个薄月牙。
 */
function crescentPoints(R, ox, oy, r2, steps) {
  const c = ox * ox + oy * oy - r2 * r2;
  const N = 240;
  const ok = [];
  const tfar = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * TAU;
    const dot = ox * Math.cos(th) + oy * Math.sin(th);
    const disc = dot * dot - c;
    let t = -1;
    if (disc > 0) {
      const tf = dot + Math.sqrt(disc);
      if (tf > 0 && tf < R * 0.9995) t = tf;
    }
    ok.push(t > 0);
    tfar.push(t);
  }
  // 找最长的连续 true 段（支持跨 0 的环绕）
  let bestStart = -1;
  let bestLen = 0;
  for (let start = 0; start < N; start++) {
    if (!ok[start]) continue;
    let len = 0;
    while (len < N && ok[(start + len) % N]) len++;
    if (len > bestLen) {
      bestLen = len;
      bestStart = start;
    }
  }
  const out = [];
  if (bestLen < 8) return out;
  const count = Math.max(6, Math.min(steps, bestLen));
  // 外弧：从角域起点到终点
  for (let k = 0; k <= count; k++) {
    const idx = bestStart + (bestLen * k) / count;
    const ii = Math.round(idx) % N;
    const th = (ii / N) * TAU;
    out.push({x: Math.cos(th) * R, y: Math.sin(th) * R});
  }
  // 内弧：反向走 C2 的远交点
  for (let k = count; k >= 0; k--) {
    const idx = bestStart + (bestLen * k) / count;
    const ii = Math.round(idx) % N;
    const th = (ii / N) * TAU;
    const t = tfar[ii];
    out.push({x: Math.cos(th) * t, y: Math.sin(th) * t});
  }
  return out;
}

function drawMoon(g, lt, beat) {
  const m = PLAN.moon;
  const pulse = 1 + 0.05 * beat + 0.02 * Math.sin(lt * 1.3);
  const R = m.r * pulse;
  // 大晕
  paintDot(g, m.x, m.y, R * 5.4, C.starDeep, 0.05);
  paintDot(g, m.x, m.y, R * 3.2, C.starMid, 0.08);
  // 四层断弧
  ringDashes(g, m.x, m.y, R * 4.55, 15, 0.18, lt * 0.14 + 0.4, 3.2, C.starDeep, 0.55, 'moonA');
  ringDashes(g, m.x, m.y, R * 3.35, 13, 0.24, -lt * 0.17, 4.2, C.starMid, 0.68, 'moonB');
  ringDashes(g, m.x, m.y, R * 2.30, 11, 0.30, lt * 0.22 + 1.2, 5.0, C.starLight, 0.78, 'moonC');
  // 放射笔：12 根短花瓣 + 2 根长芒，长度收在星晕里，不再刺穿整个夜空
  for (let k = 0; k < 12; k++) {
    const th = k * (TAU / 12) + lt * 0.06;
    const r0 = R * 1.45;
    const r1 = r0 + R * (0.55 + 0.75 * H('moonR', k, 0));
    paintAt(g, m.x + Math.cos(th) * (r0 + r1) * 0.5, m.y + Math.sin(th) * (r0 + r1) * 0.5,
      th, r1 - r0, 2.0, 3.0 + 2.0 * H('moonR', k, 1),
      k % 3 === 0 ? C.starDeep : k % 3 === 1 ? C.starMid : C.starLight,
      k % 4 === 0 ? C.starCore : null, 0.55 + 0.3 * H('moonR', k, 2));
  }
  for (let k = 0; k < 2; k++) {
    const th = 0.8 + k * Math.PI + lt * 0.04;
    const r0 = R * 1.6;
    const r1 = R * (2.4 + 0.4 * H('moonR', k, 5));
    paintAt(g, m.x + Math.cos(th) * (r0 + r1) * 0.5, m.y + Math.sin(th) * (r0 + r1) * 0.5,
      th, r1 - r0, 1.5, 1.8, C.starDeep, null, 0.45);
  }
  // 月牙：三层，逐层收小、提亮
  const layers = [
    {R: R, ox: R * 0.48, oy: -R * 0.10, r2: R * 0.92, color: C.starDeep, al: 0.95},
    {R: R * 0.86, ox: R * 0.46, oy: -R * 0.10, r2: R * 0.80, color: C.starMid, al: 0.98},
    {R: R * 0.66, ox: R * 0.42, oy: -R * 0.09, r2: R * 0.62, color: C.starLight, al: 1},
  ];
  for (const L of layers) {
    const pts = crescentPoints(L.R, L.ox, L.oy, L.r2, 30).map((p) => ({x: p.x + m.x, y: p.y + m.y}));
    fillPoly(g, pts, L.color, L.al);
  }
  // 月牙尖端的厚涂
  paintAt(g, m.x - R * 0.70, m.y - R * 0.62, -0.95, R * 0.55, 2, 5.5, C.starLight, C.starCore, 0.85);
  paintAt(g, m.x - R * 0.76, m.y + R * 0.70, 0.95, R * 0.50, 2, 5.0, C.starMid, C.starLight, 0.8);
  // 月牙内部的几笔暖橙（不破坏白黄）
  for (let k = 0; k < 4; k++) {
    paintAt(g, m.x - R * 0.2 + k * 3, m.y - R * 0.7 + k * 0.32, 1.4, 10, 2, 2.0, C.starDeep, null, 0.55);
  }
}

// ---------------------------------------------------------------------------
// ⑦ 活笔：长绸带上的微光，逐帧漂移
// ---------------------------------------------------------------------------
function buildLiveAccents() {
  const out = [];
  for (let i = 0; i < 150; i++) {
    const x = 4 + 1492 * H('live', i, 0);
    const y = 20 + 620 * H('live', i, 1);
    if (y > skylineY(x) - 8) continue;
    if (Math.hypot(x - A.x, y - A.y) < A.r * 0.5) continue;
    if (Math.hypot(x - B.x, y - B.y) < B.r * 0.5) continue;
    const s = Math.sin(globalPhase(x, y)) * 0.5 + 0.5;
    if (s < 0.55) continue;
    out.push({
      x, y, a: globalTangent(x, y, 8),
      l: 20 + 38 * H('live', i, 2),
      b: (H('live', i, 3) - 0.5) * 5,
      w: 3 + 4.5 * H('live', i, 4),
      tone: s > 0.82 ? 5 : 4,
      ti: Math.floor(H('live', i, 5) * 3),
      ph: H('live', i, 6) * TAU,
      al: 0.10 + 0.16 * H('live', i, 7),
    });
  }
  return out;
}

const LIVE = buildLiveAccents();

/** 每帧的夜空层：两个旋转涡盘 + 星 + 月 + 活笔。 */
export function drawSkyLive(g, ctx) {
  const lt = num(ctx.localT, 0);
  const dist = num(ctx.dist, 0);
  const beat = beatPulse(lt);
  // 车轮转角（车轮每转一圈，天空的涡也按比例转一点）
  const wheelAngle = dist / 38;
  g.save();
  clipSky(g);
  for (let vi = 0; vi < VORTEX_DEFS.length; vi++) {
    const v = VORTEX_DEFS[vi];
    const box = VORTEX_BOX[vi];
    const rot = v.rotK * wheelAngle + v.spinK * lt;
    const layer = layerCache(v.key, box.w, box.h, (c) => {
      c.save();
      c.translate(-box.x, -box.y);
      paintVortexDisc(c, v, VORTEX_DABS[vi], VORTEX_EYES[vi], box);
      c.restore();
    }, 1.8);
    if (layer && typeof g.drawImage === 'function') {
      g.save();
      g.translate(v.x, v.y);
      g.rotate(rot);
      g.drawImage(layer, -box.w / 2, -box.h / 2, box.w, box.h);
      g.restore();
    } else {
      paintVortexDisc(g, v, VORTEX_DABS[vi], VORTEX_EYES[vi], null);
    }
  }
  for (const d of LIVE) {
    const drift = 3.2 * Math.sin(lt * 0.6 + d.ph);
    const ca = Math.cos(d.a);
    const sa = Math.sin(d.a);
    paintAt(g, d.x + ca * drift, d.y + sa * drift, d.a,
      d.l, d.b, d.w, SKY_TONES[d.tone][d.ti],
      d.tone >= 5 ? C.chalk : C.pale,
      d.al * (0.55 + 0.45 * Math.sin(lt * 0.9 + d.ph) ** 2));
  }
  for (let i = 0; i < STARS.length; i++) drawStar(g, STARS[i], i, lt, beat);
  drawMoon(g, lt, beat);
  g.restore();
}

export const skyStats = Object.freeze({
  underpaint: UNDER.length,
  globalDabs: GLOBAL_DABS.length,
  ribbons: RIBBONS.length,
  haze: HAZE.length,
  dabsA: VORTEX_DABS[0].length,
  dabsB: VORTEX_DABS[1].length,
  live: LIVE.length,
  stars: STARS.length,
});

export default {paintSkyBase, drawSkyLive, skyStats};