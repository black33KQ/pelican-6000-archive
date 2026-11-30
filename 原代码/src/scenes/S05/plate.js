// S05 · 装配：静态底板（离屏）+ 每帧的云、瀑、雀、鱼、行旅抬手、题跋。
//
// 重活（绢地、峰石皴擦、松、桥、路、行旅）第一次调用时画进 1500×1000 的离屏层，
// 之后每帧只是一次 drawImage；无 OffscreenCanvas 的宿主退回同笔序直画。
//
// 每帧真正画的是：漂移的云带、下落的水线、山雀、溪鱼与水纹、行旅抬手、
// 前景草叶、落花，以及竖排题跋与两方印。全部是 localT 的纯函数。
import {INK_FIVE, MINERAL, withAlpha} from '../../kit/ink/palette.js';
import {drawPaper, paperSpec} from '../../kit/ink/paper.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {washPoly} from '../../kit/ink/wash.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {smoothPath, blobPoints, clamp, lerp} from '../../kit/ink/geometry.js';
import {GROUND_Y} from '../../kit/constants.js';
import {SILK, INK, MIN, SEED, BEATS, TITLE} from './palette.js';
import {groundYAt} from './terrain.js';
import {smoothstep01} from '../kit/curve.js';
import {
  PEAK, MID_RIDGE, PINES, FALLS, MIST_BANDS, BIRDS, TUFTS, LEAVES,
  TRAVELER, MULE, CREEK_POINTS,
} from './composition.js';
import {
  paintCreek, paintBridgeWall, paintBridgeRail, paintRoad, paintTemple, paintZigzag,
  paintTraveler, paintMule, paintWaterfallStatic, paintPines, paintNearBank, drawTitle,
} from './scenery.js';
import {paintSky, paintFarRanges, paintBackPeaks, paintPeak, paintShoulders, paintMidGround, paintBaseMist} from './mountain.js';
import {drawGrass, drawReed} from './trees.js';
import {drawSongRider} from './rider.js';
import {layerCache} from './cache.js';
import {
  TAU, clamp01, easeOut, veil, peakWide, hashUnit as hu, withAlpha as wa,
} from './inkx.js';

const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;
const PAPER = SILK.bright;

const PAPER_SPEC = paperSpec('guJuan', {
  width: 1500, height: 1000, seed: SEED.silk, tone: SILK.tone,
  grain: 0.95, fiber: 1.05, stain: 0.85, vignette: 0.5, border: 0,
});

/** 静态底板：只画一次。 */
function paintBase(g) {
  drawPaper(g, PAPER_SPEC);
  // 天空与受光：左上暖、右下冷
  paintSky(g);
  paintFarRanges(g);
  paintBackPeaks(g);
  paintPeak(g);
  paintShoulders(g);
  paintMidGround(g);
  paintCreek(g);
  paintBridgeWall(g);
  paintWaterfallStatic(g);
  paintTemple(g);
  paintZigzag(g);
  paintPines(g);
  paintRoad(g);
  paintBridgeRail(g);
  paintTraveler(g);
  paintMule(g);
  paintBaseMist(g);

  // 绢的旧气：几处霉点、两道极淡折痕
  for (let i = 0; i < 9; i++) {
    const x = 40 + hashUnit(SEED.edge, i, 1) * 1420;
    const y = 60 + hashUnit(SEED.edge, i, 2) * 880;
    veil(g, x, y, 5 + hashUnit(SEED.edge, i, 3) * 16, 4 + hashUnit(SEED.edge, i, 4) * 10, 0.06, '#A87B45');
  }
  for (let i = 0; i < 2; i++) {
    const x = 320 + i * 760;
    g.save();
    g.strokeStyle = withAlpha('#8A6A44', 0.045);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 8, 1000);
    g.stroke();
    g.restore();
  }
  // 画心底边略沉
  veil(g, 750, 994, 760, 22, 0.10, '#9A7A4E');
}

function baseLayer() {
  return layerCache('S05/3x2/base/v2', 1500, 1000, paintBase);
}

// ---------------------------------------------------------------------------
// 云
// ---------------------------------------------------------------------------
function paintClouds(g, lt) {
  for (let b = 0; b < MIST_BANDS.length; b++) {
    const band = MIST_BANDS[b];
    for (let i = 0; i < band.lobes.length; i++) {
      const lobe = band.lobes[i];
      const x = lobe.x + lt * lobe.drift;
      const breathe = 1 + 0.05 * Math.sin(lt * 0.55 + lobe.phase);
      veil(g, x, band.y + Math.sin(lt * 0.4 + lobe.phase) * 3,
        lobe.rx * breathe, lobe.ry * breathe * 1.10, band.a * 0.55, PAPER);
      // 云脚：一条更亮的细带
      const y = band.y + lobe.ry * 0.24 + Math.sin(lt * 0.4 + lobe.phase) * 3;
      stroke(g, [
        {x: x - lobe.rx * 0.55, y},
        {x: x - lobe.rx * 0.1, y: y - 1.2},
        {x: x + lobe.rx * 0.45, y: y + 0.6},
      ], {
        width: [3.4, 5.2, 1.4], color: PAPER, alpha: band.a * 0.50,
        seed: SEED.clouds + ':e' + b + ':' + i, taperIn: 0.1, taperOut: 0.6, dry: 0.2, smooth: true,
      });
    }
  }
  // 峰腰的一条慢云：从左到右，不遮骑手。
  const x = 540 + lt * 2.2;
  veil(g, x, 620, 300, 30, 0.12, PAPER);
  veil(g, x + 240, 648, 260, 26, 0.10, PAPER);
  veil(g, x + 60, 700, 340, 26, 0.09, PAPER);
  veil(g, x + 330, 728, 300, 24, 0.08, PAPER);
}

// ---------------------------------------------------------------------------
// 飞瀑（动态水线）
// ---------------------------------------------------------------------------
function paintFallsLive(g, lt) {
  const t = ((lt % 6) + 6) % 6;
  for (let f = 0; f < FALLS.length; f++) {
    const fall = FALLS[f];
    const wide = fall.id !== 'bridge';
    if (wide) {
      g.save();
      peakWide(g);
    }
    const span = fall.yBottom - fall.yTop;
    const count = f === 0 ? 13 : 8;
    for (let i = 0; i < count; i++) {
      const phase = (i * 37 + f * 11) % span;
      const y = fall.yTop + ((t * 112 + phase) % span);
      const u = (y - fall.yTop) / span;
      const cx = lerp(fall.xTop, fall.xBottom, u) + Math.sin(u * 6 + i * 0.7) * (1.5 + u * 2.5);
      const w = lerp(fall.wTop, fall.wBottom, u);
      const len = 14 + hashUnit(SEED.fall, f * 100 + i, 1) * 26;
      stroke(g, [
        {x: cx - w * 0.28, y},
        {x: cx, y: y + len * 0.55},
        {x: cx + w * 0.30, y: y + len},
      ], {
        width: [0.9 + u * 1.2, 1.3 + u * 1.5, 0.3], color: i % 3 === 0 ? PAPER : '#D6E6E1',
        alpha: 0.26 + hashUnit(SEED.fall, f * 100 + i, 2) * 0.22,
        seed: SEED.fall + ':s' + f + ':' + i, taperIn: 0.1, taperOut: 0.6,
        dry: 0.25, smooth: true,
      });
    }
    // 瀑脚水雾：呼吸
    const pool = fall.pool;
    for (let i = 0; i < 3; i++) {
      const a = 0.10 + 0.07 * Math.sin(t * 1.2 + i * 2 + f);
      veil(g, pool.x + (i - 1) * pool.rx * 0.45, pool.y - 2 - i * 2, pool.rx * 0.7, pool.ry * 0.9, Math.max(0.02, a), PAPER);
    }
    if (wide) g.restore();
  }
}

// ---------------------------------------------------------------------------
// 山雀
// ---------------------------------------------------------------------------
function paintBirds(g, lt) {
  for (let i = 0; i < BIRDS.length; i++) {
    const b = BIRDS[i];
    const u = (lt - (BEATS.birds + b.delay)) / 2.4;
    if (u <= 0 || u >= 1) continue;
    const v = easeOut(u);
    // 二次曲线：起点 → 控制点 → 终点
    const x = (1 - v) * (1 - v) * b.x + 2 * (1 - v) * v * b.cx + v * v * b.tx;
    const y = (1 - v) * (1 - v) * b.y + 2 * (1 - v) * v * b.cy + v * v * b.ty;
    const s = b.s * (0.9 + 0.25 * Math.sin(lt * 3 + b.phase));
    const flap = Math.sin(lt * 11 + b.phase) * 0.8;
    const a = Math.min(1, (u / 0.08)) * Math.min(1, (1 - u) / 0.18);
    // 两翼：一条上挑、一条下压，读成一只鸟
    stroke(g, [
      {x: x - s * 8, y: y - s * 4 - flap * s * 3},
      {x: x - s * 3, y: y - s * 1},
      {x: x, y},
    ], {
      width: [0.9, 1.4, 1.8], color: INK_N, alpha: a * 0.72,
      seed: SEED.birds + ':l' + i, taperIn: 0.1, taperOut: 0.3, dry: 0.2, smooth: true,
    });
    stroke(g, [
      {x, y},
      {x: x + s * 4, y: y - s * 2 - flap * s * 2},
      {x: x + s * 9, y: y - s * 5 - flap * s * 3},
    ], {
      width: [1.8, 1.4, 0.8], color: INK_N, alpha: a * 0.68,
      seed: SEED.birds + ':r' + i, taperIn: 0.05, taperOut: 0.4, dry: 0.22, smooth: true,
    });
    dot(g, x, y, 1.4 + s, {color: INK_J, alpha: a * 0.7, seed: SEED.birds + ':b' + i, wet: 0.2});
  }
}

// ---------------------------------------------------------------------------
// 溪鱼与水纹
// ---------------------------------------------------------------------------
function paintFish(g, lt) {
  const u = (lt - BEATS.fish) / 0.62;
  const cx = 752;
  const cy = 916;
  if (u > 0 && u < 1) {
    const x = cx + (u - 0.5) * 78;
    const y = cy - 4 - 58 * 4 * u * (1 - u);
    const ang = Math.atan2(-58 * 4 * (1 - 2 * u), 78);
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    // 鲤身：一笔赭石 + 焦墨背
    g.beginPath();
    g.ellipse(0, 0, 8.5, 3.2, 0, 0, TAU);
    g.fillStyle = withAlpha(MIN.zhu, 0.5);
    g.fill();
    g.strokeStyle = withAlpha(INK_J, 0.7);
    g.lineWidth = 1.0;
    g.stroke();
    // 尾
    g.beginPath();
    g.moveTo(-8, 0);
    g.lineTo(-14, -4);
    g.lineTo(-13, 3);
    g.closePath();
    g.fillStyle = withAlpha(MIN.zhu, 0.4);
    g.fill();
    g.strokeStyle = withAlpha(INK_J, 0.5);
    g.stroke();
    dot(g, 4.5, -0.6, 0.9, {color: INK_J, alpha: 0.8, seed: SEED.fish + ':eye'});
    g.restore();
    // 水花
    for (let i = 0; i < 3; i++) {
      const a = 0.28 - i * 0.06;
      stroke(g, [
        {x: x - 6 + i * 3, y: cy - 1},
        {x: x - 10 + i * 4, y: cy - 9 - i * 3},
      ], {
        width: [0.9, 0.3], color: PAPER, alpha: a, seed: SEED.fish + ':sp' + i,
        taperIn: 0.1, taperOut: 0.7,
      });
    }
  }
  // 三圈水纹：鱼落后扩散
  const v = (lt - BEATS.fish) / 1.15;
  if (v > 0 && v < 1) {
    for (let i = 0; i < 3; i++) {
      const q = clamp01(v * 1.15 - i * 0.18);
      if (q <= 0 || q >= 1) continue;
      const rx = 10 + easeOut(q) * 64;
      const ry = 2.2 + easeOut(q) * 9;
      g.save();
      g.beginPath();
      g.ellipse(cx, cy + 1, rx, ry, 0, 0, TAU);
      g.strokeStyle = withAlpha('#6E8F8A', (1 - q) * 0.32);
      g.lineWidth = 1.4 - q * 0.7;
      g.stroke();
      g.restore();
    }
  }
  // 常驻的几道细水纹
  for (let i = 0; i < 4; i++) {
    const x = 700 + i * 28;
    const y = cy + 3 + (i % 2) * 4;
    stroke(g, [{x, y}, {x: x + 14, y: y - 0.8}, {x: x + 28, y: y + 0.4}], {
      width: [0.6, 0.9, 0.3], color: '#7E9E9A', alpha: 0.18,
      seed: SEED.pool + ':calm' + i, taperIn: 0.1, taperOut: 0.5,
    });
  }
}

// ---------------------------------------------------------------------------
// 行旅抬手
// ---------------------------------------------------------------------------
function paintTravelerArm(g, lt) {
  const w = clamp01((lt - BEATS.handUp) / 0.35) * (1 - clamp01((lt - (BEATS.handDown - 0.35)) / 0.35));
  if (w <= 0) return;
  const {x, y, h, seed, facing} = TRAVELER;
  const sx = x - h * 0.02;
  const sy = y - h * 0.62;
  const hand = {
    x: x + facing * h * (0.18 + 0.18 * w),
    y: y - h * (0.60 + 0.28 * w),
  };
  stroke(g, [ {x: sx, y: sy}, {x: lerp(sx, hand.x, 0.55), y: lerp(sy, hand.y, 0.45) + 2}, hand], {
    width: [h * 0.026, h * 0.020, h * 0.012], color: INK_N, alpha: 0.6 * w,
    seed: SEED.traveler + ':arm', taperIn: 0.05, taperOut: 0.3, dry: 0.28, smooth: true,
  });
  dot(g, hand.x, hand.y, h * 0.028, {color: MINERAL.zheshi, alpha: 0.3 * w, seed: SEED.traveler + ':hand', wet: 0.2});
  // 袖子
  stroke(g, [
    {x: sx - facing * h * 0.04, y: sy + h * 0.03},
    {x: lerp(sx, hand.x, 0.5), y: lerp(sy, hand.y, 0.5) + h * 0.03},
  ], {
    width: [h * 0.05, h * 0.03, h * 0.01], color: MINERAL.zheshi, alpha: 0.18 * w,
    seed: SEED.traveler + ':sleeve', taperIn: 0.05, taperOut: 0.5, wet: 0.2,
  });
}

// ---------------------------------------------------------------------------
// 前景动态
// ---------------------------------------------------------------------------
function paintNearGrass(g, lt) {
  for (let i = 0; i < TUFTS.length; i++) {
    const t = TUFTS[i];
    const sway = Math.sin(lt * 1.15 + i * 0.9) * 1.2;
    drawGrass(g, t.x + sway, t.y + 1, t.h, t.seed, {alpha: 0.30, color: INK_N});
  }
  // 水边芦苇：接缝区之外，低矮
  drawReed(g, 210, 958, 26, SEED.edge + ':reed1', {alpha: 0.32, color: INK_Z});
  drawReed(g, 238, 966, 20, SEED.edge + ':reed2', {alpha: 0.28, color: INK_Z});
  drawReed(g, 1266, 962, 24, SEED.edge + ':reed3', {alpha: 0.3, color: INK_Z});
  // 落花：五片，慢慢飘
  for (let i = 0; i < LEAVES.length; i++) {
    const l = LEAVES[i];
    const x = l.x + Math.sin(lt * 0.55 + l.phase) * l.drift * 0.35 + lt * 2.2;
    const y = l.y + lt * 5.5 + Math.sin(lt * 0.9 + l.phase) * 6;
    g.save();
    g.translate(x, y);
    g.rotate(lt * 0.4 + l.phase);
    g.beginPath();
    g.ellipse(0, 0, l.r, l.r * 0.45, 0, 0, TAU);
    g.fillStyle = withAlpha(i % 2 ? MINERAL.zheshi : MINERAL.yanzhi, 0.28);
    g.fill();
    g.strokeStyle = withAlpha(INK_Z, 0.3);
    g.lineWidth = 0.5;
    g.stroke();
    g.restore();
  }
}

function nearLayer() {
  return layerCache('S05/3x2/near/v2', 1500, 1000, paintNearBank);
}

// ---------------------------------------------------------------------------
// 接口
// ---------------------------------------------------------------------------
export function drawBackground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const base = baseLayer();
  if (base) {
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(base, 0, 0, 1500, 1000);
    g.restore();
  } else {
    paintBase(g);
  }
  paintClouds(g, lt);
  paintFallsLive(g, lt);
  paintBirds(g, lt);
  paintFish(g, lt);
  paintTravelerArm(g, lt);
  drawTitle(g);
}

export function drawRider(g, pose, ctx) {
  // "山大人小"：中段把骑手收到 0.68，进出接缝区严格回 1。
  // 缩放绕 (localX, groundY)，两个轮子的接地点仍落在地线上；
  // 舞台的 pose 不变，S04/S06 在缝两侧看到的仍是标准尺寸。
  const t = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const up = smoothstep01((t - 1.0) / 1.2);
  const down = 1 - smoothstep01((t - 5.4) / 1.2);
  const s = 1 - 0.42 * up * down;
  if (s >= 0.9999) {
    drawSongRider(g, pose, ctx);
    return;
  }
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : 0;
  const gy = Number.isFinite(ctx && ctx.groundY) ? ctx.groundY : 0;
  g.save();
  g.translate(lx, gy);
  g.scale(s, s);
  g.translate(-lx, -gy);
  drawSongRider(g, pose, ctx);
  g.restore();
}

export function drawForeground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const near = nearLayer();
  if (near) {
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(near, 0, 0, 1500, 1000);
    g.restore();
  } else {
    paintNearBank(g);
  }
  paintNearGrass(g, lt);
}

export default {drawBackground, drawRider, drawForeground};
