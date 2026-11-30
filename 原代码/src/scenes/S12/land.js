// S12 · 星月夜 —— 山、台地、橄榄树、圣雷米村庄与夜路
//
// v2 重建。上一版的村庄是"矩形 + 三角顶 + 两个小窗"，读起来像玩具积木；
// 这一版把村庄当成一组有厚度的油画体块：
//   * 33 栋房子分前后两排，屋顶陡坡、烟囱、门楣、窗洞、墙角压暗；
//   * 墙面 / 屋顶都用顺坡短笔覆盖，屋檐与屋脊各压一道冷光；
//   * 教堂塔楼、尖顶、扶壁、拱窗、钟都单独画，尖顶从骑手右侧露出来；
//   * 村前是 5 级梯田橄榄坡，十几棵橄榄树、干砌石墙、一条下坡小径；
//   * 夜路铺 500 笔蓝紫长笔 + 赭黄路肩 + 草簇 + 两处映星的积水。
// 所有静态体块都进底板缓存；每帧只画窗光（随骑手扫过亮起）、教堂灯、
// 街灯与炊烟。
import {hashUnit} from '../../kit/ink/prng.js';
import {C, PLAN, SEED, ROAD_TONES} from './palette.js';
import {
  clamp, clamp01, smoothstep01, lerp, TAU,
  farRidgeY, nearRidgeY, villageBaseY, hillsideY, groundYAt, groundSlopeAt, skylineY,
} from './geo.js';
import {paintAt, paintAtShaded, paintDot, fillPoly} from './strokes.js';

const H = (salt, i, k) => hashUnit(SEED + '/' + salt, i, k);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ---------------------------------------------------------------------------
// 村庄布局：后排在先（远、略高、略小），前排压在上面
// ---------------------------------------------------------------------------
const BACK2 = Object.freeze([
  [566, 26, 16, 10, 1], [604, 30, 18, 12, 2], [646, 26, 16, 10, 0],
  [690, 30, 18, 12, 1], [736, 26, 16, 10, 2], [796, 28, 17, 11, 0],
  [846, 26, 16, 10, 1], [908, 28, 17, 11, 2], [990, 30, 18, 12, 0],
  [1044, 26, 16, 10, 1], [1102, 30, 18, 12, 2], [1206, 28, 17, 11, 0],
  [1264, 26, 16, 10, 1], [1300, 24, 15, 9, 2],
]);

const BACK = Object.freeze([
  [552, 32, 22, 14, 0], [588, 38, 26, 18, 1], [626, 30, 20, 12, 2],
  [664, 40, 28, 20, 0], [704, 32, 22, 14, 1], [742, 38, 26, 16, 2],
  [782, 30, 20, 12, 0], [820, 36, 24, 16, 1], [858, 30, 20, 12, 2],
  [898, 34, 22, 14, 0], [970, 34, 24, 16, 1], [1006, 38, 26, 18, 2],
  [1046, 30, 20, 12, 0], [1084, 36, 24, 16, 1], [1122, 30, 20, 12, 2],
  [1158, 32, 22, 14, 0], [1234, 34, 22, 14, 1], [1272, 30, 20, 12, 2],
  [1304, 26, 18, 10, 0], [930, 26, 18, 10, 1],
]);

const FRONT = Object.freeze([
  [548, 44, 30, 20, 0], [590, 50, 36, 26, 1], [636, 42, 28, 20, 2],
  [682, 56, 42, 30, 0], [734, 48, 34, 24, 1], [788, 44, 30, 20, 2],
  [834, 52, 38, 28, 0], [884, 40, 28, 18, 1], [978, 50, 34, 24, 2],
  [1028, 46, 32, 22, 0], [1074, 56, 40, 28, 1], [1124, 42, 28, 20, 2],
  [1164, 48, 34, 22, 0], [1238, 42, 28, 20, 1], [1284, 46, 32, 22, 2],
]);

const WALLS = Object.freeze(['#3A4D64', '#2F4258', '#46596F', '#26384C']);
const ROOFS = Object.freeze(['#121A2A', '#161E30', '#0F1626']);

const HOUSES = Object.freeze(
  BACK2.map(([x, w, h, rh, t], i) => ({
    x, w, h: h * 1.12, rh: rh * 1.36, t, row: 2, i: i + 200,
    base: villageBaseY(x) - 17 - 4 * H('h2', i, 0),
    lit: H('h2l', i, 0) > 0.48,
  })).concat(
    BACK.map(([x, w, h, rh, t], i) => ({
      x, w, h: h * 1.16, rh: rh * 1.42, t, row: 0, i,
      base: villageBaseY(x) - 8 - 3 * H('hb', i, 0),
      lit: H('hl', i, 0) > 0.38,
    })),
  ).concat(
    FRONT.map(([x, w, h, rh, t], i) => ({
      x, w, h: h * 1.18 * (w >= 48 ? 1.13 : 1), rh: rh * 1.48 * (w >= 48 ? 1.10 : 1), t, row: 1, i: i + BACK.length,
      base: villageBaseY(x) + 1 + 2 * H('hf', i, 0),
      lit: H('hl', i + 50, 0) > 0.18,
    })),
  ),
);

function buildWindows() {
  const out = [];
  for (const h of HOUSES) {
    const top = h.base - h.h;
    const n = h.row === 2 ? 1 : h.row === 0 ? (h.w >= 40 ? 2 : 1) : h.w >= 56 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0.5 : 0.22 + (k / (n - 1)) * 0.56;
      const wx = h.x - h.w / 2 + h.w * u;
      out.push({
        x: wx,
        y: top + h.h * (h.row === 0 ? 0.48 : 0.42),
        w: h.row === 2 ? 6 : h.row === 0 ? 7 : 9,
        h: h.row === 2 ? 7 : h.row === 0 ? 8.5 : 11,
        house: h.i,
        seed: H('win', h.i, k),
        base: 0.55 + 0.45 * H('winb', h.i, k),
        lit: h.lit,
      });
    }
    // 前排的高房子多一扇二层窗
    if (h.row === 1 && h.h >= 36 && h.w >= 48) {
      out.push({
        x: h.x - h.w * 0.1,
        y: top + h.h * 0.18,
        w: 8,
        h: 10,
        house: h.i,
        seed: H('win2', h.i, 0),
        base: 0.7,
        lit: true,
      });
    }
  }
  return out;
}

export const WINDOWS = Object.freeze(buildWindows());

// ---------------------------------------------------------------------------
// 山
// ---------------------------------------------------------------------------
function ridgePath(g, fn, bottom) {
  g.beginPath();
  g.moveTo(-20, bottom);
  g.lineTo(-20, fn(-20));
  for (let x = -20; x <= 1520; x += 14) g.lineTo(x, fn(x));
  g.lineTo(1520, bottom);
  g.closePath();
}

function paintMountains(g) {
  // 远山：亮一档的蓝灰
  g.fillStyle = C.ridgeFar;
  ridgePath(g, farRidgeY, 760);
  g.fill();
  for (let i = 0; i < 300; i++) {
    const x = -20 + 1540 * H('mtn', i, 0);
    const y = farRidgeY(x) + 8 + 118 * Math.pow(H('mtn', i, 1), 1.25);
    const slope = (farRidgeY(x + 10) - farRidgeY(x - 10)) / 20;
    const tone = H('mtn', i, 2);
    paintAtShaded(g, x, y, Math.atan(slope) + (tone - 0.5) * 0.16,
      26 + 54 * H('mtn', i, 3), 4, 5 + 9 * H('mtn', i, 4),
      tone > 0.66 ? C.ridgeFarHi : tone > 0.3 ? C.ridgeFar : C.ridgeFarLo,
      tone > 0.72 ? C.ridgeEdge : null,
      tone < 0.24 ? '#22375A' : null,
      0.38 + 0.26 * H('mtn', i, 5));
  }
  // 山脊亮线：连续弧 + 一排短笔
  g.globalAlpha = 0.5;
  g.strokeStyle = C.ridgeEdge;
  g.lineWidth = 2.1;
  g.beginPath();
  g.moveTo(-20, farRidgeY(-20));
  for (let x = -20; x <= 1520; x += 14) g.lineTo(x, farRidgeY(x));
  g.stroke();
  for (let x = -14; x < 1520; x += 11) {
    const slope = (farRidgeY(x + 9) - farRidgeY(x - 9)) / 18;
    const hi = H('ridge', Math.round(x), 0);
    paintAt(g, x, farRidgeY(x) + 2 + 3 * hi, Math.atan(slope), 9 + 12 * hi, 1.4,
      2.2 + 2.2 * hi, hi > 0.45 ? C.ridgeEdge : C.ridgeFarHi, hi > 0.8 ? C.pale : null,
      0.32 + 0.26 * hi);
  }

  // 近山：更暗的蓝紫
  g.fillStyle = C.ridgeNear;
  ridgePath(g, nearRidgeY, 790);
  g.fill();
  for (let i = 0; i < 260; i++) {
    const x = -20 + 1540 * H('nm', i, 0);
    const y = nearRidgeY(x) + 6 + 88 * H('nm', i, 1);
    const slope = (nearRidgeY(x + 9) - nearRidgeY(x - 9)) / 18;
    paintAtShaded(g, x, y, Math.atan(slope) + (H('nm', i, 2) - 0.5) * 0.16,
      22 + 46 * H('nm', i, 3), 3, 5 + 7 * H('nm', i, 4),
      i % 3 === 0 ? C.ridgeNearHi : C.ridgeNear, i % 4 === 0 ? C.ridgeEdge : null,
      i % 3 === 1 ? '#1C2C48' : null, 0.36 + 0.24 * H('nm', i, 5));
  }
  g.globalAlpha = 0.35;
  g.strokeStyle = C.ridgeNearHi;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(-20, nearRidgeY(-20));
  for (let x = -20; x <= 1520; x += 14) g.lineTo(x, nearRidgeY(x));
  g.stroke();
  g.globalAlpha = 1;

  // 第三道橄榄色矮丘：把村子的台地托起来
  g.fillStyle = '#35483A';
  g.beginPath();
  g.moveTo(-20, 800);
  g.lineTo(-20, 744 + 10 * Math.sin(-20 / 90));
  for (let x = -20; x <= 1520; x += 12) g.lineTo(x, 744 + 10 * Math.sin(x / 90) + 4 * Math.sin(x / 37 + 1.2));
  g.lineTo(1520, 800);
  g.closePath();
  g.fill();
  for (let i = 0; i < 160; i++) {
    const x = -20 + 1540 * H('olivehill', i, 0);
    const y = 748 + 10 * Math.sin(x / 90) + 4 * Math.sin(x / 37 + 1.2) + 4 + 30 * H('olivehill', i, 1);
    paintAt(g, x, y, -0.08 + (H('olivehill', i, 2) - 0.5) * 0.2, 16 + 30 * H('olivehill', i, 3),
      2, 3.4 + 4.6 * H('olivehill', i, 4), i % 3 === 0 ? '#4B5A4C' : i % 3 === 1 ? '#2E4034' : '#3E5140',
      i % 5 === 0 ? '#6E7C5E' : null, 0.4 + 0.26 * H('olivehill', i, 5));
  }
}

// ---------------------------------------------------------------------------
// 台地 / 橄榄坡
// ---------------------------------------------------------------------------
const TERRACES = Object.freeze([0.16, 0.31, 0.46, 0.61, 0.77]);

function paintHillside(g) {
  // 台地底色
  g.fillStyle = '#2A382B';
  g.beginPath();
  g.moveTo(-20, groundYAt(-20) + 2);
  for (let x = -20; x <= 1520; x += 12) g.lineTo(x, groundYAt(x) + 2);
  for (let x = 1520; x >= -20; x -= 12) g.lineTo(x, villageBaseY(x) + 6);
  g.closePath();
  g.fill();

  // 梯田：每一级一条弯曲的等高带，靠上暗、靠下亮
  for (let ti = 0; ti < TERRACES.length; ti++) {
    const u = TERRACES[ti];
    for (let i = 0; i < 62; i++) {
      const x = -20 + 1560 * H('terr', ti * 97 + i, 0);
      const uu = clamp01(u + (H('terr', ti * 97 + i, 1) - 0.5) * 0.05);
      const y = hillsideY(x, uu);
      const slope = (hillsideY(x + 10, uu) - hillsideY(x - 10, uu)) / 20;
      const tone = H('terr', ti * 97 + i, 2);
      paintAt(g, x, y, Math.atan(slope), 26 + 58 * H('terr', ti * 97 + i, 3), 2.4,
        3.2 + 4.2 * H('terr', ti * 97 + i, 4),
        tone > 0.72 ? '#6E7448' : tone > 0.42 ? '#52603C' : tone > 0.18 ? '#3A4C33' : '#2A3B2C',
        tone > 0.74 ? '#A09A60' : null, 0.46 + 0.26 * H('terr', ti * 97 + i, 5));
    }
    // 田埂亮线
    for (let x = 30; x < 1470; x += 17) {
      const y = hillsideY(x, u);
      paintAt(g, x, y, 0.02 + (H('ledge', ti * 50 + Math.round(x), 0) - 0.5) * 0.08,
        12 + 10 * H('ledge', ti * 50 + Math.round(x), 1), 0.8, 1.7,
        H('ledge', ti * 50 + Math.round(x), 2) > 0.5 ? '#8A8656' : '#5C6442', null, 0.42);
    }
  }

  // 干砌石墙：沿台地的一道断续矮墙
  for (let i = 0; i < 90; i++) {
    const x = 120 + 1260 * H('dry', i, 0);
    const y = hillsideY(x, 0.68) - 5 - 5 * H('dry', i, 1);
    paintAt(g, x, y, -0.04 + (H('dry', i, 2) - 0.5) * 0.14, 8 + 14 * H('dry', i, 3),
      1, 2.6 + 1.8 * H('dry', i, 4),
      i % 3 === 0 ? '#7A7462' : i % 3 === 1 ? '#5B594C' : '#48483E',
      i % 5 === 0 ? '#9A927C' : null, 0.42 + 0.24 * H('dry', i, 5));
  }

  // 橄榄树：树干 + 团状银绿冠
  const OLIVES = Object.freeze([
    [540, 0.48], [590, 0.66], [636, 0.56], [682, 0.74], [726, 0.62], [780, 0.68],
    [828, 0.54], [868, 0.72], [906, 0.6], [950, 0.8], [986, 0.66], [1026, 0.54],
    [1072, 0.72], [1110, 0.6], [1150, 0.68], [1200, 0.8], [1250, 0.58], [1292, 0.7],
  ]);
  for (let ti = 0; ti < OLIVES.length; ti++) {
    const [ox, u] = OLIVES[ti];
    const oy = hillsideY(ox, u);
    paintOlive(g, ox, oy, 0.76 + 0.30 * H('ol', ti, 0), ti);
  }

  // 下坡小径：一条浅赭色土路，从村口斜向夜路
  g.globalAlpha = 0.55;
  g.strokeStyle = '#7A6A44';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(962, hillsideY(962, 0.1));
  g.quadraticCurveTo(940, hillsideY(940, 0.5), 972, groundYAt(972) - 2);
  g.stroke();
  g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const u = H('path', i, 0);
    const y = hillsideY(962, u);
    const x = 962 - 10 + 18 * H('path', i, 1);
    paintAt(g, x, y, 0.1 + (H('path', i, 2) - 0.5) * 0.3, 8 + 12 * H('path', i, 3), 1,
      2.6 + 1.6 * H('path', i, 4), i % 2 ? '#7A6A44' : '#5D5236', null, 0.4);
  }
}

function paintOlive(g, x, y, s, i) {
  // 树干：三笔扭曲的深褐
  paintAt(g, x, y - 12 * s, -1.45, 22 * s, 4, 3.2 * s, '#3B3328', '#5A4B33', 0.9);
  paintAt(g, x - 3 * s, y - 18 * s, -1.9, 16 * s, 3, 2.2 * s, '#4A3E2E', null, 0.8);
  // 冠：18 笔银绿短弧，外缘亮一档；比上一版更小更暗，退到村里去
  for (let k = 0; k < 18; k++) {
    const th = H('olc', i, k) * TAU;
    const rr = (4 + 13 * H('olc', i, k + 30)) * s;
    const cx = x + Math.cos(th) * rr * 0.9;
    const cy = y - 22 * s + Math.sin(th) * rr * 0.55;
    const tone = H('olc', i, k + 60);
    paintAt(g, cx, cy, th + 1.4, (7 + 11 * tone) * s, 2, (1.8 + 2.4 * tone) * s,
      tone > 0.7 ? '#7C8A6A' : tone > 0.35 ? '#4E6248' : '#31452F',
      tone > 0.72 ? '#93A07A' : null, 0.50 + 0.26 * H('olc', i, k + 90));
  }
  // 树干投影
  paintAt(g, x + 4 * s, y - 2, 1.55, 14 * s, 1, 2.4 * s, '#222E22', null, 0.4);
}

// ---------------------------------------------------------------------------
// 村庄静态体块
// ---------------------------------------------------------------------------
function paintChurch(g) {
  const ch = PLAN.church;
  const cx = ch.x;
  const base = villageBaseY(cx) + 1;
  const towerW = 42;
  const towerTop = base - 140;
  const spireTop = towerTop - 78;
  // 中殿
  g.fillStyle = '#465A70';
  g.fillRect(cx - 60, base - 80, 120, 80);
  // 中殿屋顶
  g.fillStyle = C.roof0;
  g.beginPath();
  g.moveTo(cx - 66, base - 78);
  g.lineTo(cx, base - 118);
  g.lineTo(cx + 66, base - 78);
  g.closePath();
  g.fill();
  // 中殿厚涂
  for (let i = 0; i < 40; i++) {
    const x = cx - 60 + 120 * H('nave', i, 0);
    const y = base - 76 + 72 * H('nave', i, 1);
    paintAt(g, x, y, 1.52 + (H('nave', i, 2) - 0.5) * 0.18, 12 + 20 * H('nave', i, 3), 1.4,
      3.4 + 3.0 * H('nave', i, 4), i % 2 ? '#465A70' : '#35485E',
      i % 3 === 0 ? '#6C8098' : null, 0.5 + 0.26 * H('nave', i, 5));
  }
  for (let i = 0; i < 22; i++) {
    const u = H('roofn', i, 0);
    const y = base - 82 - 34 * u;
    const half = 64 * (1 - u * 0.85);
    paintAt(g, cx - half * 0.5, y, -0.63, 16 + 22 * H('roofn', i, 1), 1.2, 3.6,
      i % 2 ? '#1B2438' : '#232E46', i % 4 === 0 ? '#4A5B76' : null, 0.62);
    paintAt(g, cx + half * 0.5, y, 0.63, 14 + 18 * H('roofn', i, 2), 1.2, 3.2,
      i % 2 ? '#232E46' : '#1B2438', i % 5 === 0 ? '#4A5B76' : null, 0.55);
  }
  // 塔楼
  g.fillStyle = '#3E5268';
  g.fillRect(cx - towerW / 2, towerTop, towerW, base - towerTop);
  g.fillStyle = '#33465E';
  g.fillRect(cx - towerW / 2, towerTop, towerW * 0.32, base - towerTop);
  // 塔身笔
  for (let i = 0; i < 42; i++) {
    const x = cx - towerW / 2 + towerW * H('tw', i, 0);
    const y = towerTop + 6 + (base - towerTop - 8) * H('tw', i, 1);
    paintAt(g, x, y, 1.53 + (H('tw', i, 2) - 0.5) * 0.14, 10 + 18 * H('tw', i, 3), 1.2,
      2.8 + 2.8 * H('tw', i, 4), i % 3 === 0 ? '#5A6F86' : i % 3 === 1 ? '#465A70' : '#33465E',
      i % 4 === 0 ? '#7C90A6' : null, 0.46 + 0.26 * H('tw', i, 5));
  }
  // 尖顶
  g.fillStyle = '#121A2A';
  g.beginPath();
  g.moveTo(cx - towerW / 2 - 7, towerTop + 4);
  g.lineTo(cx, spireTop);
  g.lineTo(cx + towerW / 2 + 7, towerTop + 4);
  g.closePath();
  g.fill();
  for (let i = 0; i < 26; i++) {
    const u = H('sp', i, 0);
    const y = towerTop + 2 - (towerTop - spireTop) * u;
    const half = (towerW / 2 + 6) * (1 - u);
    paintAt(g, cx - half * 0.55, y, -0.78, 10 + 18 * u, 1, 2.6 + 1.8 * (1 - u),
      i % 2 ? '#1B2438' : '#232E46', i % 4 === 0 ? '#526580' : null, 0.62);
    paintAt(g, cx + half * 0.55, y, 0.78, 9 + 16 * u, 1, 2.4 + 1.6 * (1 - u),
      i % 2 ? '#232E46' : '#1B2438', i % 5 === 0 ? '#5E7088' : null, 0.55);
  }
  // 十字
  paintAt(g, cx, spireTop - 12, -1.57, 24, 0, 2.4, C.brass, C.brassHi, 0.9);
  paintAt(g, cx, spireTop - 18, 0, 14, 0, 2.2, C.brass, null, 0.85);
  // 扶壁
  for (const side of [-1, 1]) {
    g.fillStyle = '#2E4058';
    g.fillRect(cx + side * (towerW / 2 - 2) - (side < 0 ? 8 : 0), base - 46, 8, 46);
  }
  // 塔楼拱窗
  g.fillStyle = C.windowDark;
  g.fillRect(cx - 6, towerTop + 24, 12, 22);
  g.fillRect(cx - 5, towerTop + 62, 10, 18);
  // 钟
  paintAt(g, cx, towerTop + 40, 0.1, 12, 1.4, 5.0, '#8C7A4A', '#C9A227', 0.8);
  paintDot(g, cx, towerTop + 48, 2.2, C.brass, 0.85);
}

function paintHouse(g, h) {
  const top = h.base - h.h;
  const wl = h.x - h.w / 2;
  const wall = WALLS[h.t];
  const roof = ROOFS[h.t];
  // 墙体
  g.fillStyle = wall;
  g.fillRect(wl, top, h.w, h.h);
  // 墙脚压暗
  g.globalAlpha = 0.55;
  g.fillStyle = '#26364A';
  g.fillRect(wl, h.base - h.h * 0.24, h.w, h.h * 0.24);
  g.globalAlpha = 1;
  // 墙面笔：竖向、顺光影
  for (let k = 0; k < 7; k++) {
    const x = wl + h.w * H('hw', h.i, k);
    const y = top + 5 + (h.h - 9) * H('hw', h.i, k + 11);
    const tone = H('hw', h.i, k + 22);
    paintAt(g, x, y, 1.53 + (tone - 0.5) * 0.24, 8 + 14 * H('hw', h.i, k + 33), 1.2,
      2.8 + 2.4 * H('hw', h.i, k + 44),
      tone > 0.66 ? C.wall2 : tone > 0.3 ? wall : C.wall3,
      tone > 0.7 ? '#8CA0B4' : null, 0.5 + 0.28 * H('hw', h.i, k + 55));
  }
  // 屋顶
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(wl - 5, top + 3);
  g.lineTo(h.x, top - h.rh);
  g.lineTo(wl + h.w + 5, top + 3);
  g.closePath();
  g.fill();
  // 屋顶顺坡笔
  for (let k = 0; k < 7; k++) {
    const u = 0.12 + 0.8 * H('hr', h.i, k);
    const y = top - h.rh * u + 4;
    const half = (h.w * 0.5 + 5) * (1 - u);
    paintAt(g, h.x - half * 0.7, y, -0.62, 8 + 12 * u, 1.4, 2.4 + 1.8 * H('hr', h.i, k + 7),
      k % 2 === 0 ? C.roof1 : roof, k % 3 === 0 ? C.roofHi : null, 0.62);
    paintAt(g, h.x + half * 0.55, y + 1.6, 0.62, 7 + 10 * u, 1.2, 2.2 + 1.6 * H('hr', h.i, k + 14),
      k % 2 === 0 ? '#2A3A52' : roof, null, 0.5);
  }
  // 屋脊 / 屋檐冷光
  paintAt(g, h.x, top - h.rh + 2, 0, h.w * 0.7 + 8, 1, 2.2, C.roofHi, null, 0.45);
  g.globalAlpha = 0.42;
  g.strokeStyle = '#6C86A8';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(wl - 5, top + 3);
  g.lineTo(h.x, top - h.rh);
  g.lineTo(wl + h.w + 5, top + 3);
  g.stroke();
  g.globalAlpha = 1;
  // 烟囱
  const chx = h.x + h.w * (H('chim', h.i, 0) > 0.5 ? 0.24 : -0.22);
  paintAt(g, chx, top - h.rh * 0.7 - 6, -1.55, 14, 0, 4.6, '#2A3449', '#5A6A80', 0.95);
  paintAt(g, chx, top - h.rh * 0.7 - 13, 0, 8, 0, 3.0, '#1B2438', null, 0.9);
  // 窗洞（静态；亮窗由 drawVillageLive 画）
  for (const win of WINDOWS) {
    if (win.house !== h.i) continue;
    g.fillStyle = C.windowDark;
    g.fillRect(win.x - win.w / 2, win.y - win.h / 2, win.w, win.h);
    // 窗台
    paintAt(g, win.x, win.y + win.h / 2 + 1, 0, win.w + 2, 0, 1.2, '#26364A', null, 0.8);
  }
  // 门
  if (h.row === 1 && h.w > 42) {
    const dx = h.x - h.w * 0.28;
    g.fillStyle = C.door;
    g.fillRect(dx - 5, h.base - 16, 10, 16);
    g.globalAlpha = 0.35;
    g.strokeStyle = '#7A583C';
    g.lineWidth = 1;
    g.strokeRect(dx - 5, h.base - 16, 10, 16);
    g.globalAlpha = 1;
  }
}

function paintVillage(g) {
  paintChurch(g);
  // 最远的后排先画，再中排，最后前排压上
  for (const h of HOUSES) if (h.row === 2) paintHouse(g, h);
  for (const h of HOUSES) if (h.row === 0) paintHouse(g, h);
  for (const h of HOUSES) if (h.row === 1) paintHouse(g, h);
}

// ---------------------------------------------------------------------------
// 夜路
// ---------------------------------------------------------------------------
function paintRoad(g) {
  // 路面底
  g.fillStyle = C.road0;
  g.beginPath();
  g.moveTo(-20, 1004);
  g.lineTo(-20, groundYAt(-20) + 1);
  for (let x = -20; x <= 1520; x += 8) g.lineTo(x, groundYAt(x) + 1);
  g.lineTo(1520, 1004);
  g.closePath();
  g.fill();
  // 路面：500 笔长笔，越近越长越宽
  for (let i = 0; i < 520; i++) {
    const x = -20 + 1560 * H('road', i, 0);
    const depth = H('road', i, 1);
    const y = groundYAt(x) + 4 + 166 * depth * depth;
    const slope = groundSlopeAt(x);
    const tone = H('road', i, 2);
    const fam = ROAD_TONES[depth < 0.32 ? 1 : depth < 0.68 ? 2 : 0];
    paintAt(g, x, y, Math.atan(slope) + (H('road', i, 3) - 0.5) * 0.055,
      48 + 128 * H('road', i, 4), 2.4, 4 + 7.5 * H('road', i, 5),
      fam[Math.floor(H('road', i, 6) * 3)],
      tone > 0.55 ? C.roadHi : null, 0.32 + 0.36 * H('road', i, 7));
  }
  // 暖赭色的车辙与修补
  for (let i = 0; i < 46; i++) {
    const x = 60 + 1380 * H('warm', i, 0);
    const depth = 0.2 + 0.7 * H('warm', i, 1);
    const y = groundYAt(x) + 10 + 150 * depth * depth;
    paintAt(g, x, y, 0.02 + (H('warm', i, 2) - 0.5) * 0.1, 30 + 70 * H('warm', i, 3), 3,
      5 + 6 * H('warm', i, 4), i % 3 === 0 ? C.roadWarm : i % 3 === 1 ? '#5A4C32' : '#6E5E3D',
      i % 4 === 0 ? C.verge3 : null, 0.24 + 0.2 * H('warm', i, 5));
  }
  // 贴着地线的一条亮笔
  for (let x = -18; x < 1520; x += 10) {
    const y = groundYAt(x);
    paintAt(g, x, y + 2.2, Math.atan(groundSlopeAt(x)), 12, 0.8,
      2.2 + 1.3 * H('edge', Math.round(x), 0),
      H('edge', Math.round(x), 1) > 0.45 ? C.road3 : C.road2, null, 0.5);
  }
  // 路肩：赭黄 + 暗绿草
  for (let i = 0; i < 300; i++) {
    const x = -18 + 1540 * H('verge', i, 0);
    const y = groundYAt(x);
    const up = H('verge', i, 1);
    paintAt(g, x, y - 1.2, -1.54 + (H('verge', i, 2) - 0.5) * 0.5, 5 + 12 * up, 1.2,
      1.9 + 2.1 * H('verge', i, 3),
      up > 0.62 ? C.verge2 : up > 0.3 ? C.verge1 : up > 0.12 ? C.grass1 : C.grass0,
      up > 0.82 ? C.verge3 : null, 0.42 + 0.3 * H('verge', i, 4));
  }
  // 前景草与野花
  for (let i = 0; i < 140; i++) {
    const x = -20 + 1560 * H('fg', i, 0);
    const y = 902 + 92 * H('fg', i, 1);
    paintAt(g, x, y, -1.5 + (H('fg', i, 2) - 0.5) * 0.55, 10 + 26 * H('fg', i, 3), 2.2,
      2.4 + 3.0 * H('fg', i, 4),
      i % 4 === 0 ? C.grass2 : i % 4 === 1 ? C.grass0 : i % 4 === 2 ? C.road0 : C.grass1,
      i % 6 === 0 ? C.verge3 : null, 0.3 + 0.3 * H('fg', i, 5));
  }
  // 村庄灯火落在路面的一层暖反光（不是渐变，是横向短笔）
  for (let i = 0; i < 60; i++) {
    const x = 540 + 700 * H('warmroad', i, 0);
    const y = groundYAt(x) + 44 + 118 * Math.pow(H('warmroad', i, 1), 1.5);
    paintAt(g, x, y, 0.01 + (H('warmroad', i, 2) - 0.5) * 0.06, 28 + 70 * H('warmroad', i, 3), 2,
      4 + 6 * H('warmroad', i, 4),
      i % 4 === 0 ? C.windowDeep : i % 4 === 1 ? C.verge1 : i % 4 === 2 ? '#4A4550' : C.road2,
      i % 6 === 0 ? C.verge3 : null, 0.08 + 0.10 * H('warmroad', i, 5));
  }
  // 路面的车辙：两道很长的浅色擦痕
  for (let k = 0; k < 2; k++) {
    const y0 = groundYAt(750) + 58 + k * 30;
    for (let i = 0; i < 18; i++) {
      const x = 240 + 1020 * (i / 17);
      paintAt(g, x, y0 + Math.sin(i * 0.7 + k) * 2.2, 0.0 + Math.sin(i * 0.5) * 0.02, 62, 1.2,
        2.2, i % 3 === 0 ? C.roadHi : C.road3, null, 0.10 + 0.05 * (i % 2));
    }
  }
  // 前景石与草：只压画面的左下/右下，不挡骑手与碑
  for (let i = 0; i < 24; i++) {
    const x = i < 12 ? 8 + 460 * H('fgstone', i, 0) : 1060 + 430 * H('fgstone', i, 0);
    const y = 930 + 62 * H('fgstone', i, 1);
    const r = 2.4 + 4.6 * H('fgstone', i, 2);
    paintDot(g, x, y, r, i % 3 === 0 ? C.stone0 : i % 3 === 1 ? C.road0 : C.night0, 0.5);
    paintAt(g, x - r * 0.4, y - r * 0.5, -0.3, r * 1.4, 0.8, 1.2, C.roadHi, null, 0.28);
  }
  for (let i = 0; i < 70; i++) {
    const x = i < 34 ? 2 + 480 * H('fggrass', i, 0) : 1020 + 470 * H('fggrass', i, 0);
    const y = 952 + 44 * H('fggrass', i, 1);
    paintAt(g, x, y, -1.5 + (H('fggrass', i, 2) - 0.5) * 0.7, 14 + 30 * H('fggrass', i, 3), 3,
      2.0 + 2.2 * H('fggrass', i, 4), i % 3 === 0 ? C.grass0 : i % 3 === 1 ? C.night0 : C.grass1,
      i % 5 === 0 ? C.verge1 : null, 0.28 + 0.24 * H('fggrass', i, 5));
  }
  // 最下沿的一道暗草：把画面底边收住（不挡骑手与车）
  for (let i = 0; i < 86; i++) {
    const x = -10 + 1520 * H('bottom', i, 0);
    const y = 972 + 26 * H('bottom', i, 1);
    paintAt(g, x, y, -1.5 + (H('bottom', i, 2) - 0.5) * 0.8, 14 + 34 * H('bottom', i, 3), 3,
      2.4 + 2.6 * H('bottom', i, 4), i % 4 === 0 ? C.grass1 : i % 4 === 1 ? C.grass0 : C.night0,
      i % 7 === 0 ? C.verge1 : null, 0.26 + 0.24 * H('bottom', i, 5));
  }
  for (let i = 0; i < 4; i++) {
    const x = 70 + 1360 * H('poppy2', i, 0);
    const y = 962 + 22 * H('poppy2', i, 1);
    paintDot(g, x, y, 2.6, C.poppy, 0.62);
    paintDot(g, x + 0.5, y - 0.5, 1.0, C.poppyHi, 0.6);
  }
  // 积水：三块映着星月的暗镜（最右一块映月亮）
  const PUDDLES = Object.freeze([[1024, 930, 0], [664, 952, 0], [1280, 922, 1]]);
  for (let p = 0; p < PUDDLES.length; p++) {
    const [px, py, moon] = PUDDLES[p];
    g.globalAlpha = 0.62;
    g.fillStyle = '#182444';
    g.beginPath();
    g.ellipse(px, py, 60, 13, 0.03, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    for (let i = 0; i < 11; i++) {
      const u = H('pud', p * 20 + i, 0);
      const col = moon === 1
        ? (i % 3 === 0 ? C.starLight : i % 3 === 1 ? C.starMid : C.starDeep)
        : (i % 3 === 0 ? C.starLight : i % 3 === 1 ? C.sky2 : C.roadHi);
      paintAt(g, px - 44 + 88 * u, py - 5 + 10 * H('pud', p * 20 + i, 1),
        0.02, (moon === 1 ? 10 : 8) + 18 * H('pud', p * 20 + i, 2), 0,
        1.6 + 1.6 * H('pud', p * 20 + i, 3), col, null,
        (moon === 1 ? 0.42 : 0.35) + 0.3 * H('pud', p * 20 + i, 4));
    }
    // 水面的一道横向亮边
    paintAt(g, px, py - 8, 0, 74, 2, 2.4, C.sky3, null, 0.16);
  }
}

/** 静态底座。 */
export function paintLandBase(g) {
  paintMountains(g);
  paintHillside(g);
  paintVillage(g);
  paintRoad(g);
}

// ---------------------------------------------------------------------------
// 每帧窗光 / 街灯 / 炊烟
// ---------------------------------------------------------------------------
export function drawVillageLive(g, ctx) {
  const lt = num(ctx.localT, 0);
  const rx = num(ctx.localX, 750);
  const beat = Math.cos((Math.PI * (((lt % 0.5) + 0.5) % 0.5)) / 0.5) ** 2;
  const ch = PLAN.church;
  // 教堂：尖拱长窗 + 上方的小圆窗，随节拍呼吸，骑手靠近时更亮
  const chBase = villageBaseY(ch.x) + 1;
  const towerTop = chBase - 140;
  const cd = Math.abs(ch.x - rx);
  const cNear = Math.exp(-((cd / 380) ** 2));
  const cAmt = 0.42 + 0.58 * cNear;
  const archWindow = (wx, wy, ww, wh, amt) => {
    g.globalAlpha = 0.14 * amt;
    g.fillStyle = C.windowDeep;
    g.beginPath();
    g.ellipse(wx, wy + 2, ww * 1.9, wh * 0.85, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 0.72 * amt;
    g.fillStyle = amt > 0.7 ? C.windowHot : C.windowLit;
    g.beginPath();
    g.moveTo(wx - ww / 2, wy + wh / 2);
    g.lineTo(wx - ww / 2, wy - wh * 0.12);
    g.quadraticCurveTo(wx, wy - wh * 0.72, wx + ww / 2, wy - wh * 0.12);
    g.lineTo(wx + ww / 2, wy + wh / 2);
    g.closePath();
    g.fill();
    g.globalAlpha = 0.45 * amt;
    g.strokeStyle = '#2A1E1C';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(wx, wy - wh * 0.5);
    g.lineTo(wx, wy + wh / 2);
    g.moveTo(wx - ww / 2, wy + wh * 0.12);
    g.lineTo(wx + ww / 2, wy + wh * 0.12);
    g.stroke();
    g.globalAlpha = 1;
  };
  if (cAmt > 0.02) {
    archWindow(ch.x, towerTop + 34, 11, 22, cAmt);
    archWindow(ch.x, towerTop + 72, 9, 17, cAmt * 0.72);
    // 圆窗
    paintDot(g, ch.x, towerTop + 10, 10, C.windowDeep, 0.12 * cAmt);
    g.globalAlpha = 0.8 * cAmt;
    g.fillStyle = C.windowLit;
    g.beginPath();
    g.arc(ch.x, towerTop + 10, 4.6, 0, TAU);
    g.fill();
    g.globalAlpha = 0.55 * cAmt;
    g.strokeStyle = '#2A1E1C';
    g.lineWidth = 0.8;
    for (let k = 0; k < 6; k++) {
      const th = (k / 6) * TAU;
      g.beginPath();
      g.moveTo(ch.x, towerTop + 10);
      g.lineTo(ch.x + Math.cos(th) * 4.6, towerTop + 10 + Math.sin(th) * 4.6);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // 窗光：骑手附近一圈最亮，远处仍留一盏盏暖黄
  for (const w of WINDOWS) {
    if (!w.lit) continue;
    const d = w.x - rx;
    const near = Math.exp(-((d / 430) ** 2));
    const flicker = 0.82 + 0.18 * Math.sin(lt * 3.1 + w.seed * TAU);
    const amt = w.base * (0.30 + 0.70 * near) * flicker;
    if (amt < 0.035) continue;
    paintDot(g, w.x, w.y, 17, C.windowDeep, 0.10 * amt);
    paintDot(g, w.x, w.y, 9, C.windowLit, 0.18 * amt);
    paintDot(g, w.x, w.y, 4.5, C.windowHot, 0.12 * amt);
    g.globalAlpha = 0.9;
    g.fillStyle = C.windowDark;
    g.fillRect(w.x - w.w / 2 - 1.2, w.y - w.h / 2 - 1.2, w.w + 2.4, w.h + 2.4);
    g.globalAlpha = 0.40 + 0.45 * amt;
    g.fillStyle = amt > 0.78 ? C.windowHot : C.windowLit;
    g.fillRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h);
    // 窗洞的暖光在墙面上的一小片反照
    paintAt(g, w.x, w.y + w.h / 2 + 3.5, 0, w.w + 5, 0, 2.0, C.windowDeep, null, 0.10 * amt);
    // 窗棂
    g.globalAlpha = 0.5 * amt;
    g.strokeStyle = C.roof2;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(w.x, w.y - w.h / 2);
    g.lineTo(w.x, w.y + w.h / 2);
    g.moveTo(w.x - w.w / 2, w.y);
    g.lineTo(w.x + w.w / 2, w.y);
    g.stroke();
    // 窗台的一笔暖黄厚涂
    paintAt(g, w.x, w.y + w.h / 2 + 1.4, 0, w.w + 2, 0, 1.6, C.windowDeep, C.starLight, 0.5 * amt);
    g.globalAlpha = 1;
  }
  // 街灯：三盏铁皮灯，靠近骑手的那盏更亮
  const LANTERNS = Object.freeze([[700, 806], [872, 800], [1062, 806]]);
  for (let i = 0; i < LANTERNS.length; i++) {
    const [lx, ly] = LANTERNS[i];
    const d = Math.abs(lx - rx);
    const amt = 0.35 + 0.65 * Math.exp(-((d / 420) ** 2));
    paintAt(g, lx, ly - 16, -1.56, 30, 0, 2.2, C.ink, C.roadHi, 0.9);
    paintAt(g, lx + 7, ly - 30, 0.1, 10, 0, 1.6, C.ink, null, 0.85);
    g.globalAlpha = 0.85;
    g.fillStyle = C.ink;
    g.fillRect(lx + 2, ly - 34, 10, 12);
    g.globalAlpha = 0.55 + 0.4 * amt;
    g.fillStyle = C.windowLit;
    g.fillRect(lx + 4, ly - 32, 6, 8);
    paintDot(g, lx + 7, ly - 28, 16, C.windowDeep, 0.1 * amt);
    g.globalAlpha = 1;
  }
  // 炊烟：四处，共 18 个淡灰蓝点
  const CHIMNEYS = Object.freeze([[682, 42], [834, 38], [1028, 32], [1164, 34]]);
  for (let c = 0; c < CHIMNEYS.length; c++) {
    const [cx, hh] = CHIMNEYS[c];
    const baseY = villageBaseY(cx) - hh - 18;
    for (let k = 0; k < 5; k++) {
      const rawT = lt * 0.26 + k * 0.22 + c * 0.13;
      const t = ((rawT % 1) + 1) % 1;
      const y = baseY - 6 - t * 42;
      const x = cx + 2 + Math.sin(t * 3.1 + c) * 6 + t * 12;
      paintDot(g, x, y, 2.6 + t * 3.0, C.ridgeFarHi, 0.14 * (1 - t));
    }
  }
}

export const landStats = Object.freeze({
  houses: HOUSES.length,
  windows: WINDOWS.length,
  olives: 18,
});

export default {paintLandBase, drawVillageLive, WINDOWS};
