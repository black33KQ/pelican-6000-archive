// S08 · 底板装配与每帧动态层
//
// 底板（1500×1000，1.5 倍超采 = 2250×1500）一次画完：页地、天、远树、凉亭、
// 四分园、几何花坛、水渠、方池、栏墙、泥金边框、前景露台、下缘栏墙。
// 每帧只重画会动的东西：水光、喷泉水花、鸽子、天上的鸟、蝴蝶、落花、宾客、骑手。
//
// 关键：底板的键是**固定字符串**，与时间/帧序/随机无关；宿主没有 OffscreenCanvas
// 时退回 1:1 直画，笔序完全相同，所以缓存永远不会改变画面。
import {L, C, SEED} from './palette.js';
import {layerCache} from './cache.js';
import {
  TAU, clamp01, lerp, mix, add, sub, mul, unitOf, normalOf, smoothstep,
  fill, fillMany, fillSmooth, rect, line, segs, polyline, curve, disc, ring,
  circlePts, ellipsePts, bez2, atLine, leafPts, bloom, text,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {paintHashia} from './border.js';
import {paintGarden} from './garden.js';
import {paintTerrace} from './terrace.js';
import {drawCourt, bowOf} from './court.js';

const W = L.w;
const H = L.h;
const HI = 1.5;
const PLATE_KEY = 's08/plate/v001';

// ---------------------------------------------------------------------------
// 静态底板
// ---------------------------------------------------------------------------
function paintPlate(g) {
  // 页地（最底一层，防任何缝隙露出透明）
  rect(g, 0, 0, W, H, C.page, 1);
  // 花园（含天、远树、亭台、花坛、水渠、方池、栏墙）
  paintGarden(g);
  // 左右嵌金理石围墙 + 顶栏（画在花园之后：围墙压住树带，顶栏压住一切）
  paintHashia(g);
  // 前景露台 + 下缘栏墙
  paintTerrace(g);
}

/** 取底板位图（无 OffscreenCanvas 时返回 null）。 */
function plateBitmap() {
  return layerCache(PLATE_KEY, W * HI, H * HI, paintPlate, HI);
}

// ---------------------------------------------------------------------------
// 动态层：水
// ---------------------------------------------------------------------------
function drawChannelWater(g, lt) {
  const ch = L.channel;
  const y0 = L.chadar.y1;
  const y1 = L.tank.y0;
  if (y1 <= y0) return;
  // 顺流的波纹：每条一个相位，向下漂
  for (let i = 0; i < 7; i++) {
    const phase = (lt * 0.55 + i * 0.14) % 1;
    const y = lerp(y0 + 4, y1 - 4, phase);
    const a = 0.5 * Math.sin(Math.PI * phase);
    const pts = [];
    for (let x = ch.x0 + 2; x <= ch.x1 - 2; x += 6) {
      pts.push({x, y: y + Math.sin((x - ch.x0) * 0.42 + lt * 5.5 + i) * 1.1});
    }
    curve(g, pts, 0.7, C.waterL, 0.55 * a);
    curve(g, pts.map((p) => ({x: p.x, y: p.y + 1.4})), 0.5, C.waterD, 0.4 * a);
  }
  // 反光点
  for (let i = 0; i < 5; i++) {
    const phase = (lt * 0.7 + i * 0.21) % 1;
    const y = lerp(y0 + 6, y1 - 6, phase);
    const x = ch.x0 + 4 + hashUnit(SEED.water, i, 1) * (ch.x1 - ch.x0 - 8);
    line(g, x - 5, y, x + 5, y, 1.0, C.ivory, 0.5 * Math.sin(Math.PI * phase));
  }
}

function drawTankWater(g, lt, riderLocalX) {
  const t = L.tank;
  const cx = (t.x0 + t.x1) / 2;
  const cy = t.y1 - 16;
  // 同心涟漪
  for (let k = 0; k < 4; k++) {
    const u = ((lt * 0.42 + k * 0.25) % 1);
    const r = 10 + u * 66;
    const a = (1 - u) * 0.45;
    ring(g, cx, cy, r, 0.8, C.waterL, a, 24);
  }
  // 水面横波
  for (let i = 0; i < 4; i++) {
    const y = lerp(t.y0 + 8, t.y1 - 4, (i + 0.5) / 4);
    const pts = [];
    for (let x = t.x0 + 3; x <= t.x1 - 3; x += 7) {
      pts.push({x, y: y + Math.sin(x * 0.28 + lt * 3.4 + i) * 0.9});
    }
    curve(g, pts, 0.55, C.waterL, 0.4);
  }
  // 喷泉的泡沫圈（骑手靠近时更大）
  const surge = 1 + 0.4 * bowOf(riderLocalX, cx);
  fill(g, ellipsePts(cx, cy + 1, 16 * surge, 5 * surge, 0, 16), C.ivory, 0.55);
}

/**
 * 喷泉：中央水柱 + 四道侧射 + 飞沫。
 * 全部由 localT 驱动；骑手靠近时"行礼式"拔高（纯函数，由 riderLocalX 决定）。
 */
function drawFountain(g, lt, riderLocalX) {
  const t = L.tank;
  const cx = (t.x0 + t.x1) / 2;
  const cy = t.y1 - 16;
  const salute = bowOf(riderLocalX, cx);
  const pulse = 0.5 + 0.5 * Math.cos((lt * TAU) / 0.5); // 每拍一次
  const h = (104 + 18 * pulse) * (1 + 0.3 * salute);
  const nozzle = {x: cx, y: cy - 6};

  // 中央水柱：一条由粗到细的竖直水带 + 两侧高光
  const col = [
    {x: nozzle.x - 4.6, y: nozzle.y},
    {x: nozzle.x - 2.2, y: nozzle.y - h * 0.72},
    {x: nozzle.x - 0.6, y: nozzle.y - h},
    {x: nozzle.x + 0.6, y: nozzle.y - h},
    {x: nozzle.x + 2.2, y: nozzle.y - h * 0.72},
    {x: nozzle.x + 4.6, y: nozzle.y},
  ];
  fill(g, col, C.waterL, 0.86);
  polyline(g, col, 0.7, C.ivory, 0.85, true);
  line(g, nozzle.x - 1.4, nozzle.y - 4, nozzle.x - 0.4, nozzle.y - h * 0.92, 0.8, C.white, 0.7);
  // 柱顶散开的水伞
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.28;
    const len = 12 + (3 - Math.abs(i)) * 3;
    curve(g, [
      {x: nozzle.x, y: nozzle.y - h},
      {x: nozzle.x + Math.cos(a) * len * 0.7, y: nozzle.y - h + Math.sin(a) * len * 0.5},
      {x: nozzle.x + Math.cos(a) * len, y: nozzle.y - h + len * 0.55},
    ], 0.7, C.waterL, 0.8);
  }

  // 四道侧射（抛物线）
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) {
      const dir = s;
      const len = (k ? 30 : 46) * (1 + 0.2 * salute);
      const top = h * (k ? 0.5 : 0.36);
      const pts = bez2(
        {x: nozzle.x + dir * 2, y: nozzle.y - 4},
        {x: nozzle.x + dir * len * 0.4, y: nozzle.y - top * 1.25},
        {x: nozzle.x + dir * len, y: cy + 2},
        14,
      );
      polyline(g, pts, 0.9, C.waterL, 0.85);
      polyline(g, pts.map((p) => ({x: p.x, y: p.y - 1})), 0.4, C.white, 0.55);
    }
  }

  // 飞沫：每条水线一组，按相位落回池面
  const drops = [];
  for (let i = 0; i < 22; i++) {
    const ph = hashUnit(SEED.water, i, 7);
    const u = (lt * 1.25 + ph) % 1;
    const side = i % 2 ? 1 : -1;
    const spread = 8 + hashUnit(SEED.water, i, 8) * 46;
    const peak = 30 + hashUnit(SEED.water, i, 9) * h * 0.9;
    const x = cx + side * spread * u;
    const y = nozzle.y - Math.sin(Math.PI * u) * peak + u * u * 12;
    drops.push([x - 0.8, y, x + 0.8, y]);
  }
  segs(g, drops, 1.1, C.waterL, 0.7);
  for (let i = 0; i < 10; i++) {
    const ph = hashUnit(SEED.water, i, 11);
    const u = (lt * 1.25 + ph) % 1;
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (12 + hashUnit(SEED.water, i, 12) * 34) * u;
    const y = nozzle.y - Math.sin(Math.PI * u) * (46 + hashUnit(SEED.water, i, 13) * 40);
    disc(g, x, y, 1.1, C.white, 0.75);
  }
}

// ---------------------------------------------------------------------------
// 动态层：飞禽 / 虫 / 花
// ---------------------------------------------------------------------------
function drawSkyBirds(g, lt) {
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? 1 : -1;
    const base = i === 0 ? 110 : 1330;
    const x = base + dir * ((lt * 26 + i * 40) % 420);
    const y = 140 + i * 26 + Math.sin(lt * 0.9 + i) * 5;
    const flap = Math.sin(lt * 7.5 + i * 2);
    for (const s of [-1, 1]) {
      curve(g, [
        {x, y},
        {x: x + s * 5, y: y - 3 - flap * 2.6},
        {x: x + s * 10, y: y - 1.2 - flap * 1.2},
      ], 0.8, C.inkSoft, 0.5);
    }
    disc(g, x, y, 1.1, C.inkSoft, 0.5);
  }
}

function drawPigeon(g, x, y, up, flap, alpha) {
  // 一只小白鸽：身体 + 头 + 翅 + 尾
  const bodyY = y - up;
  fillSmooth(g, ellipsePts(x, bodyY, 8.5, 5.6, -0.12, 14), C.ivory, alpha);
  disc(g, x + 6.4, bodyY - 3.2, 3.0, C.ivory, alpha);
  disc(g, x + 7.0, bodyY - 3.4, 1.0, C.ink, alpha * 0.8);
  line(g, x + 9.2, bodyY - 2.8, x + 11.4, bodyY - 2.4, 0.9, C.gold, alpha);
  // 翅（上下扑动）
  fillSmooth(g, ellipsePts(x - 1.0, bodyY - 1.0 - flap * 3.4, 7.0, 3.0, 0.18 + flap * 0.5, 12), C.marbleS, alpha);
  polyline(g, ellipsePts(x - 1.0, bodyY - 1.0 - flap * 3.4, 7.0, 3.0, 0.18 + flap * 0.5, 12), 0.5, C.inkSoft, alpha * 0.5, true);
  // 尾
  fill(g, [{x: x - 6, y: bodyY - 1}, {x: x - 13, y: bodyY - 3}, {x: x - 13, y: bodyY + 1}, {x: x - 6, y: bodyY + 2}], C.marbleS, alpha);
}

function drawPigeons(g, lt, riderLocalX) {
  const spots = [
    {x: 520, y: L.balustTop - 2},
    {x: 1052, y: L.balustTop - 2},
  ];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const d = Math.abs(riderLocalX - s.x);
    // 惊起：骑手进 300 之内起飞，抛物线升空 120，再落回
    const excite = clamp01(1 - d / 300);
    const phase = clamp01((350 - d) / 420);
    const up = Math.sin(Math.PI * phase) * 150 * (excite > 0 ? 1 : 0);
    const drift = (riderLocalX - s.x) * 0.06;
    const flap = Math.sin(lt * 22 + i * 2) * (up > 1 ? 1 : 0);
    drawPigeon(g, s.x + drift, s.y, up, flap, up > 1 ? 0.95 : 0.9);
  }
}

function drawButterflies(g, lt) {
  const seeds = [SEED.birds + ':bf1', SEED.birds + ':bf2'];
  for (let i = 0; i < 2; i++) {
    const x = 300 + i * 640 + Math.sin(lt * 0.9 + i * 2.1) * 46;
    const y = 590 + Math.cos(lt * 1.3 + i) * 26;
    const flap = Math.abs(Math.sin(lt * 9 + i * 3));
    for (const s of [-1, 1]) {
      fill(g, ellipsePts(x + s * 3.2, y, 3.0 * (0.35 + 0.65 * flap), 2.2, s * 0.5, 10), i ? C.verm : C.gold, 0.85);
    }
    line(g, x, y - 1.4, x, y + 1.4, 0.5, C.inkSoft, 0.7);
  }
}

/** 落花：远的在背景层，近的在前景层。 */
function drawPetals(g, lt, near) {
  const n = near ? 8 : 10;
  for (let i = 0; i < n; i++) {
    const seed = SEED.petals + (near ? ':n' : ':f');
    const sp = 16 + hashUnit(seed, i, 1) * 26;
    const y0 = near ? 300 : 380;
    const span = near ? 640 : 520;
    const y = y0 + ((lt * sp + hashUnit(seed, i, 2) * span) % span);
    const x = 120 + hashUnit(seed, i, 3) * 1260 + Math.sin(lt * 1.1 + i) * 16;
    const a = lt * 2.4 + i;
    const r = near ? 3.4 : 2.4;
    const pts = ellipsePts(x, y, r * 1.5, r * 0.72, a, 10);
    fill(g, pts, i % 3 === 0 ? C.verm : i % 3 === 1 ? C.blossom : C.goldPale, near ? 0.9 : 0.7);
    polyline(g, pts, 0.4, C.blossomD, 0.55, true);
  }
}

// ---------------------------------------------------------------------------
// 三支画笔
// ---------------------------------------------------------------------------
export function drawBackground(g, ctx) {
  const bmp = plateBitmap();
  if (bmp && typeof g.drawImage === 'function') {
    g.drawImage(bmp, 0, 0, W, H);
  } else {
    paintPlate(g);
  }
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 3;
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : 750;
  // 远层活物
  drawSkyBirds(g, lt);
  drawChannelWater(g, lt);
  drawTankWater(g, lt, lx);
  drawFountain(g, lt, lx);
  drawButterflies(g, lt);
  drawPetals(g, lt, false);
  // 宾客（多视角并置 + 礼浪）
  drawCourt(g, ctx);
  // 鸽子在栏墙上：画在宾客之后（它们更靠前一点）
  drawPigeons(g, lt, lx);
  return 'S08';
}

export function drawForeground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 3;
  drawPetals(g, lt, true);
  return 'S08';
}

export default {drawBackground, drawForeground, paintPlate};
