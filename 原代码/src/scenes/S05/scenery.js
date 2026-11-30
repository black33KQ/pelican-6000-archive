// S05 · 近景与点景：石桥、山径、溪涧、小寺、松、行旅、驴。
//
// 这里是"可行可游"的那一半：桥面、路面、桥拱、栏杆都从 terrain.js 的
// groundYAt / archTopY 取几何，和车轮、骑手用同一条线；行旅只有骑手四分之一高，
// 是"山大人小"的活尺度。所有静态部分只画一次（见 plate.js 的离屏层）。
import {INK_FIVE, MINERAL, withAlpha} from '../../kit/ink/palette.js';
import {stroke, dot, contour} from '../../kit/ink/brush.js';
import {washPoly, softFill, gradientWash} from '../../kit/ink/wash.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {smoothPath, blobPoints, resample, clamp, lerp} from '../../kit/ink/geometry.js';
import {seal} from '../../kit/ink/seal.js';
import {GROUND_Y} from '../../kit/constants.js';
import {SILK, INK, MIN, SEED, TITLE} from './palette.js';
import {
  ROAD, BRIDGE, CREEK, groundYAt, roadLift, archTopY, deckBottomY,
} from './terrain.js';
import {
  PEAK, SUMMIT, LEFT_FLANK, RIGHT_FLANK, MID_RIDGE, TEMPLE, ZIGZAG,
  FAR_FIGURES, TRAVELER, MULE, PINES, FALLS, CREEK_POINTS, TUFTS, LEAVES,
  BOULDERS,
} from './composition.js';
import {
  TAU, clamp01, roughen, subline, ridgeLine, washFace, mossAlong, flick,
  brokenStroke, veil, circlePts, peakWide, hashUnit as hu,
} from './inkx.js';
import {drawPine, drawPineMini, drawGrass, drawReed, drawBankRock} from './trees.js';

const PAPER = SILK.bright;
const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;

const rev = (a) => a.slice().reverse();
const P = (arr) => arr.map(([x, y]) => ({x, y}));

function flatFill(g, pts, hex, alpha) {
  g.save();
  smoothPath(g, pts, true);
  g.fillStyle = withAlpha(hex, alpha);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// 溪涧与瀑脚
// ---------------------------------------------------------------------------
function creekPoly() {
  const pts = [];
  for (let x = CREEK.x0; x <= CREEK.x1; x += 12) pts.push({x, y: CREEK.y - 2});
  for (let x = CREEK.x1; x >= CREEK.x0; x -= 24) {
    pts.push({x, y: CREEK.y + CREEK.depth + 6 + Math.sin(x * 0.03) * 4});
  }
  return pts;
}

export function paintCreek(g) {
  // 溪涧：不是一条横贯全幅的蓝带，而是从桥洞里出来、向右散开的一条水。
  const pts = CREEK_POINTS;
  const top = [];
  const bottom = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const w = 10 + Math.sin(i * 0.9) * 3 + (p.x > 800 ? 4 : 0);
    top.push({x: p.x, y: p.y - w * 0.5 - 2});
    bottom.push({x: p.x, y: p.y + w * 0.5 + 2});
    // 岸线略斜，水不是水平的等宽带
    top[top.length - 1].y += (dx / len) * 4;
  }
  const bankTop = top.map((p, i) => ({x: p.x, y: p.y - 8 - (i % 3) * 2}));
  const bankBottom = bottom.map((p, i) => ({x: p.x, y: p.y + 14 + (i % 2) * 3}));
  const bed = [...bankTop, ...rev(bankBottom)];
  washPoly(g, bed, {
    color: INK_Z, alpha: 0.30, seed: SEED.pool + ':bed', mottleCount: 14, tide: 0.12,
    airFade: 0.24, airColor: PAPER,
  });
  washPoly(g, bed, {
    color: MINERAL.huaqing, alpha: 0.07, seed: SEED.pool + ':q', mottleCount: 8, tide: 0,
  });
  // 水面：一条窄的浅青，桥洞下最暗。
  const water = [...top, ...rev(bottom)];
  gradientWash(g, {x: CREEK.x0 - 20, y: CREEK.y - 10, w: CREEK.x1 - CREEK.x0 + 40, h: 28}, {
    stops: [{at: 0, color: '#B9D0CB', alpha: 0.16}, {at: 0.62, color: '#8FB0AA', alpha: 0.26}, {at: 1, color: '#6F918C', alpha: 0.30}],
  });
  g.save();
  smoothPath(g, water, true);
  g.clip();
  // 桥洞下的暗水
  gradientWash(g, {x: 600, y: CREEK.y - 12, w: 310, h: 34}, {
    stops: [{at: 0, color: '#3E5A55', alpha: 0.30}, {at: 0.5, color: '#4C6B65', alpha: 0.22}, {at: 1, color: '#7E9E98', alpha: 0.10}],
  });
  // 水纹：横向短线，桥洞下最密，向右渐疏。
  for (let i = 0; i < 20; i++) {
    const x = CREEK.x0 + 14 + i * 22 + (hashUnit(SEED.pool, i, 1) - 0.5) * 12;
    const y = CREEK.y - 2 + hashUnit(SEED.pool, i, 2) * 10;
    const len = 8 + hashUnit(SEED.pool, i, 3) * 24;
    const fade = x > 1000 ? 0.55 : 1;
    stroke(g, [
      {x, y},
      {x: x + len * 0.5, y: y + (hashUnit(SEED.pool, i, 4) - 0.5) * 1.6},
      {x: x + len, y},
    ], {
      width: [0.9, 1.2, 0.3], color: i % 4 === 0 ? PAPER : '#7E9E9A',
      alpha: (0.20 + hashUnit(SEED.pool, i, 5) * 0.16) * fade,
      seed: SEED.pool + ':w' + i, taperIn: 0.1, taperOut: 0.6, dry: 0.2, smooth: true,
    });
  }
  g.restore();
  // 溪石：压住水口与岸边，不让水带平着切断画面。
  const stones = [
    {x: 470, y: 920, w: 38, h: 16}, {x: 522, y: 928, w: 30, h: 13},
    {x: 590, y: 922, w: 42, h: 18}, {x: 936, y: 918, w: 36, h: 15},
    {x: 988, y: 912, w: 44, h: 18}, {x: 1044, y: 906, w: 30, h: 12},
    {x: 720, y: 936, w: 30, h: 12},
  ];
  for (let i = 0; i < stones.length; i++) {
    const st = stones[i];
    const poly = blobPoints({x: st.x, y: st.y, rx: st.w * 0.5, ry: st.h * 0.5, seed: SEED.pool + ':stone' + i, points: 9, rough: 0.16});
    softFill(g, poly, {color: INK_Z, alpha: 0.30, seed: SEED.pool + ':sf' + i, tide: 0.2});
    contour(g, poly, {width: 1.8, color: INK_N, alpha: 0.58, seed: SEED.pool + ':so' + i, dry: 0.34, jitter: 0.22});
    stroke(g, [poly[0], poly[Math.floor(poly.length * 0.4)]], {
      width: [1.2, 0.4], color: PAPER, alpha: 0.30, seed: SEED.pool + ':hi' + i, taperIn: 0.1, taperOut: 0.6,
    });
    mossAlong(g, poly.slice(0, 5), {
      count: 2, r: 1.2, color: INK_N, alpha: 0.35,
      seed: SEED.pool + ':sm' + i, spread: 1.4, side: 1,
    });
  }
  // 水边芦苇：只放在岸上，不挡桥洞。
  drawReed(g, 496, 916, 22, SEED.pool + ':reed1', {alpha: 0.30, color: INK_Z});
  drawReed(g, 546, 922, 16, SEED.pool + ':reed2', {alpha: 0.26, color: INK_Z});
  drawReed(g, 1010, 906, 20, SEED.pool + ':reed3', {alpha: 0.28, color: INK_Z});
  drawReed(g, 1062, 902, 14, SEED.pool + ':reed4', {alpha: 0.22, color: INK_Z});
  // 瀑脚水雾
  for (const fall of FALLS) {
    if (fall.id === 'bridge') continue;
    for (let i = 0; i < 3; i++) {
      veil(g, fall.pool.x + (i - 1) * 14, fall.pool.y + 4 + i * 3, 26 + i * 8, 7 + i * 2, 0.16, PAPER);
    }
  }
}

// ---------------------------------------------------------------------------
// 石桥
// ---------------------------------------------------------------------------
function bridgeWallPoints() {
  const top = [];
  for (let x = BRIDGE.x0; x <= BRIDGE.x1 + 0.01; x += 8) top.push({x, y: deckBottomY(x)});
  return top;
}

function traceWall(g) {
  const top = bridgeWallPoints();
  g.beginPath();
  g.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i].x, top[i].y);
  g.lineTo(BRIDGE.x1, BRIDGE.springY + 16);
  g.lineTo(BRIDGE.x0, BRIDGE.springY + 16);
  g.closePath();
  // 桥洞：从水面一路开到底（不是封闭的圆）
  const cx = BRIDGE.cx;
  const rx = BRIDGE.archHalf;
  const topY = archTopY(cx);
  g.moveTo(cx - rx, BRIDGE.springY + 16);
  g.lineTo(cx - rx, BRIDGE.springY);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    g.lineTo(cx + Math.cos(a) * rx, BRIDGE.springY - Math.sin(a) * (BRIDGE.springY - topY));
  }
  g.lineTo(cx + rx, BRIDGE.springY + 16);
  g.closePath();
}

export function paintBridgeWall(g) {
  // 桥身底色
  g.save();
  traceWall(g);
  g.fillStyle = withAlpha('#AB9577', 0.98);
  g.fill('evenodd');
  // 第二个更暖的薄罩
  g.fillStyle = withAlpha(MINERAL.zheshi, 0.16);
  g.fill('evenodd');
  g.fillStyle = withAlpha(INK_Z, 0.10);
  g.fill('evenodd');
  g.restore();

  // 石缝：裁进桥身，洞外自动不画
  g.save();
  traceWall(g);
  g.clip('evenodd');
  // 横缝
  for (let row = 0; row < 8; row++) {
    const y = BRIDGE.springY - 4 - row * 17;
    if (y < 780) continue;
    const pts = [{x: BRIDGE.x0 - 4, y}, {x: BRIDGE.x1 + 4, y: y + (row % 2 ? 1 : -1)}];
    stroke(g, pts, {
      width: [1.2, 1.5, 1.0], color: INK_N, alpha: 0.28 + (row % 3) * 0.04,
      seed: SEED.bridge + ':row' + row, taperIn: 0.05, taperOut: 0.2, dry: 0.34, jitter: 0.16,
    });
  }
  // 竖缝：错缝
  for (let row = 0; row < 8; row++) {
    const y0 = BRIDGE.springY - 4 - row * 17;
    const y1 = y0 - 17;
    const offset = row % 2 ? 23 : 0;
    for (let x = BRIDGE.x0 + 14 + offset; x < BRIDGE.x1; x += 46) {
      stroke(g, [{x, y: y0}, {x: x + (row % 3 - 1) * 1.2, y: y1}], {
        width: [1.0, 0.8, 0.5], color: INK_N, alpha: 0.22 + (row % 2) * 0.05,
        seed: SEED.bridge + ':col' + row + ':' + x, taperIn: 0.1, taperOut: 0.3, dry: 0.4, jitter: 0.14,
      });
    }
  }
  // 桥身的苔与水渍
  for (let i = 0; i < 15; i++) {
    const x = BRIDGE.x0 + 20 + hashUnit(SEED.bridge, i, 1) * (BRIDGE.x1 - BRIDGE.x0 - 40);
    const y = BRIDGE.springY - 10 - hashUnit(SEED.bridge, i, 2) * 90;
    dot(g, x, y, 1.6 + hashUnit(SEED.bridge, i, 3) * 3.2, {
      color: INK_N, alpha: 0.12 + hashUnit(SEED.bridge, i, 4) * 0.14,
      seed: SEED.bridge + ':moss' + i, wet: 0.2,
    });
  }
  g.restore(); // 结束石缝裁形

  // 桥洞内的暗：让洞有深度（必须脱离桥身的 evenodd 裁形，否则洞内是空的）
  g.save();
  const cx = BRIDGE.cx;
  const rx = BRIDGE.archHalf;
  const topY = archTopY(cx);
  g.beginPath();
  g.moveTo(cx - rx, BRIDGE.springY + 16);
  g.lineTo(cx - rx, BRIDGE.springY);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    g.lineTo(cx + Math.cos(a) * rx, BRIDGE.springY - Math.sin(a) * (BRIDGE.springY - topY));
  }
  g.lineTo(cx + rx, BRIDGE.springY + 16);
  g.closePath();
  g.clip();
  const grad = g.createLinearGradient(0, topY, 0, BRIDGE.springY + 16);
  grad.addColorStop(0, withAlpha(INK_J, 0.56));
  grad.addColorStop(0.62, withAlpha(INK_J, 0.34));
  grad.addColorStop(0.92, withAlpha('#2D3C36', 0.20));
  grad.addColorStop(1, withAlpha('#8FA9A2', 0.24));
  g.fillStyle = grad;
  g.fillRect(cx - rx, topY, rx * 2, BRIDGE.springY + 16 - topY);
  // 洞内水面：一条暗青，几道细纹
  g.fillStyle = withAlpha('#54706B', 0.34);
  g.fillRect(cx - rx, 905, rx * 2, 30);
  for (let i = 0; i < 7; i++) {
    const yy = 909 + (i % 3) * 4;
    stroke(g, [
      {x: cx - rx * 0.7 + i * 12, y: yy},
      {x: cx - rx * 0.4 + i * 12, y: yy - 1},
      {x: cx - rx * 0.1 + i * 12, y: yy},
    ], {
      width: [1.2, 0.8, 0.3], color: '#B7CFC9', alpha: 0.22,
      seed: SEED.bridge + ':archwater' + i, taperIn: 0.1, taperOut: 0.6,
    });
  }
  g.restore();

  // 拱券：一圈楔石
  const topArc = [];
  for (let i = 0; i <= 30; i++) {
    const a = Math.PI - (i / 30) * Math.PI;
    topArc.push({x: cx + Math.cos(a) * rx, y: BRIDGE.springY - Math.sin(a) * (BRIDGE.springY - topY)});
  }
  stroke(g, topArc, {
    width: [11, 12, 11], color: INK_N, alpha: 0.22, seed: SEED.bridge + ':arcband',
    taperIn: 0, taperOut: 0, dry: 0.2, smooth: true,
  });
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    const inner = {x: cx + Math.cos(a) * rx, y: BRIDGE.springY - Math.sin(a) * (BRIDGE.springY - topY)};
    const outer = {x: cx + Math.cos(a) * (rx + 15), y: BRIDGE.springY - Math.sin(a) * (BRIDGE.springY - topY + 14)};
    stroke(g, [inner, outer], {
      width: [2.2, 1.4, 0.8], color: INK_J, alpha: 0.42,
      seed: SEED.bridge + ':vous' + i, taperIn: 0.05, taperOut: 0.4, dry: 0.34,
    });
  }
  // 拱顶龙门石
  stroke(g, [
    {x: cx - 9, y: topY - 3},
    {x: cx, y: topY - 9},
    {x: cx + 9, y: topY - 3},
  ], {
    width: [2.0, 2.6, 1.2], color: INK_J, alpha: 0.56, seed: SEED.bridge + ':key',
    taperIn: 0.05, taperOut: 0.3, dry: 0.24, smooth: true,
  });

  // 桥台：两端各一块大石
  for (const [x, side] of [[BRIDGE.x0 + 6, -1], [BRIDGE.x1 - 6, 1]]) {
    stroke(g, [
      {x: x - side * 4, y: groundYAt(x) + 4},
      {x: x + side * 10, y: groundYAt(x) + 2},
      {x: x + side * 13, y: BRIDGE.springY + 14},
      {x: x - side * 3, y: BRIDGE.springY + 16},
    ], {
      width: [2.0, 2.4, 1.4], color: INK_J, alpha: 0.46,
      seed: SEED.bridge + ':abut' + x, taperIn: 0.05, taperOut: 0.2, dry: 0.3, jitter: 0.16, smooth: true,
    });
  }

  // 藤蔓：从桥面板缝垂下来
  for (let i = 0; i < 4; i++) {
    const x = BRIDGE.x0 + 60 + i * 74 + hashUnit(SEED.bridge, i, 21) * 24;
    const y0 = groundYAt(x) + 12;
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      pts.push({x: x + Math.sin(t * 4 + i) * 5 * t, y: y0 + t * (26 + hashUnit(SEED.bridge, i, 22) * 28)});
    }
    stroke(g, pts, {
      width: [1.2, 0.8, 0.2], color: INK_N, alpha: 0.34,
      seed: SEED.bridge + ':vine' + i, taperIn: 0.05, taperOut: 0.7, dry: 0.4, smooth: true,
    });
    for (let k = 0; k < 4; k++) {
      const p = pts[1 + k];
      stroke(g, [{x: p.x, y: p.y}, {x: p.x + (k % 2 ? 5 : -5), y: p.y - 3 - k}], {
        width: [0.7, 0.2], color: INK_N, alpha: 0.3,
        seed: SEED.bridge + ':leaf' + i + ':' + k, taperIn: 0.1, taperOut: 0.7,
      });
    }
  }
}

export function paintBridgeRail(g) {
  // 远侧栏杆：望柱 + 两条横杆；它在骑手后面，只压住桥面一条。
  const posts = [];
  for (let x = BRIDGE.x0 + 8; x <= BRIDGE.x1 - 6; x += BRIDGE.postStep) posts.push(x);
  // 横杆
  for (const dy of [BRIDGE.parapet, BRIDGE.parapet * 0.5]) {
    const pts = [];
    for (let x = BRIDGE.x0 + 4; x <= BRIDGE.x1 - 2; x += 12) pts.push({x, y: groundYAt(x) - dy});
    stroke(g, pts, {
      width: [2.2, 2.6, 1.6], color: INK_N, alpha: 0.58, seed: SEED.bridge + ':rail' + dy,
      taperIn: 0.03, taperOut: 0.2, dry: 0.3, jitter: 0.12, smooth: true,
    });
    stroke(g, pts.map((p) => ({x: p.x, y: p.y - 2})), {
      width: [1.0, 1.2, 0.5], color: PAPER, alpha: 0.26,
      seed: SEED.bridge + ':railhi' + dy, taperIn: 0.1, taperOut: 0.3, dry: 0.3, smooth: true,
    });
  }
  for (let i = 0; i < posts.length; i++) {
    const x = posts[i];
    const y = groundYAt(x);
    const top = y - BRIDGE.parapet - 4;
    stroke(g, [
      {x: x - 2.2, y: top},
      {x: x + 1.6, y: top + 4},
      {x: x + 1.2, y: y - 2},
    ], {
      width: [3.0, 2.4, 1.8], color: INK_N, alpha: 0.64,
      seed: SEED.bridge + ':post' + i, taperIn: 0.03, taperOut: 0.12, dry: 0.36, jitter: 0.12, smooth: true,
    });
    // 柱头
    dot(g, x - 0.8, top, 2.2, {color: INK_N, alpha: 0.5, seed: SEED.bridge + ':cap' + i, wet: 0.2});
  }
  // 近侧只留一条极低的石唇，绝不挡轮子
  const curb = [];
  for (let x = BRIDGE.x0; x <= BRIDGE.x1; x += 10) curb.push({x, y: groundYAt(x) + 3});
  stroke(g, curb, {
    width: [2.0, 2.4, 1.2], color: INK_J, alpha: 0.42, seed: SEED.bridge + ':curb',
    taperIn: 0.04, taperOut: 0.2, dry: 0.3, jitter: 0.14, smooth: true,
  });
  for (let i = 0; i < 9; i++) {
    const x = BRIDGE.x0 + 22 + i * 34;
    stroke(g, [{x, y: groundYAt(x) + 3}, {x: x + 4, y: groundYAt(x) + 9}], {
      width: [1.4, 0.6], color: INK_J, alpha: 0.3,
      seed: SEED.bridge + ':curbj' + i, taperIn: 0.1, taperOut: 0.5,
    });
  }
}

// ---------------------------------------------------------------------------
// 山径
// ---------------------------------------------------------------------------
export function paintRoad(g) {
  const top = [];
  const bottom = [];
  for (let x = -20; x <= 1520; x += 8) {
    top.push({x, y: groundYAt(x)});
    bottom.push({x, y: groundYAt(x) + 15});
  }
  const band = [...top, ...rev(bottom)];
  washPoly(g, band, {
    color: MINERAL.zheshi, alpha: 0.22, seed: SEED.road + ':z', mottleCount: 16, tide: 0.2,
    airFade: 0.1, airColor: PAPER,
  });
  washPoly(g, band, {
    color: INK_Z, alpha: 0.10, seed: SEED.road + ':i', mottleCount: 12, tide: 0.1,
  });
  // 路缘：上缘一条断续的浓墨，下缘一条淡的。
  const edgeTop = top.filter((_, i) => i >= 0);
  brokenStroke(g, edgeTop, {
    w: 2.6, color: INK_N, alpha: 0.56, seed: SEED.road + ':edge',
    runs: 20, skip: 0.06, dry: 0.34, jitter: 0.2,
  });
  stroke(g, bottom, {
    width: [1.6, 2.0, 1.0], color: INK_N, alpha: 0.22, seed: SEED.road + ':under',
    taperIn: 0.02, taperOut: 0.1, dry: 0.4, jitter: 0.2, smooth: true,
  });
  // 车辙：两条细线，压在骑手轮下
  for (const dy of [5, 9]) {
    const pts = [];
    for (let x = -10; x <= 1510; x += 14) pts.push({x, y: groundYAt(x) + dy + Math.sin(x * 0.02) * 0.5});
    stroke(g, pts, {
      width: [0.8, 1.0, 0.4], color: INK_Z, alpha: 0.16, seed: SEED.road + ':rut' + dy,
      taperIn: 0.02, taperOut: 0.2, dry: 0.4, jitter: 0.2, smooth: true,
    });
  }
  // 路面石子/土纹
  for (let i = 0; i < 34; i++) {
    const x = 20 + hashUnit(SEED.road, i, 1) * 1460;
    const y = groundYAt(x) + 3 + hashUnit(SEED.road, i, 2) * 10;
    const r = 0.8 + hashUnit(SEED.road, i, 3) * 1.8;
    dot(g, x, y, r, {
      color: i % 3 === 0 ? PAPER : INK_N, alpha: 0.12 + hashUnit(SEED.road, i, 4) * 0.18,
      seed: SEED.road + ':peb' + i, wet: 0.2,
    });
  }
  // 桥面石板：只在桥跨内
  for (let x = BRIDGE.x0 + 8; x < BRIDGE.x1; x += 37) {
    const y = groundYAt(x);
    stroke(g, [{x, y: y + 1}, {x: x + 1.5, y: y + 14}], {
      width: [1.0, 0.7, 0.3], color: INK_Z, alpha: 0.26,
      seed: SEED.road + ':slab' + x, taperIn: 0.1, taperOut: 0.4, dry: 0.4,
    });
  }
  const slabLine = [];
  for (let x = BRIDGE.x0; x <= BRIDGE.x1; x += 12) slabLine.push({x, y: groundYAt(x) + 14});
  stroke(g, slabLine, {
    width: [1.0, 1.2, 0.6], color: INK_Z, alpha: 0.20, seed: SEED.road + ':slabline',
    taperIn: 0.05, taperOut: 0.2, dry: 0.4, smooth: true,
  });
}

// ---------------------------------------------------------------------------
// 小寺、盘山径、点景人
// ---------------------------------------------------------------------------
export function paintTemple(g) {
  const {x, y, w, h, roof} = TEMPLE;
  // 石台
  const ledge = [
    {x: x - 18, y: y + h * 0.55},
    {x: x - 6, y: y + h * 0.34},
    {x: x + w + 6, y: y + h * 0.32},
    {x: x + w + 18, y: y + h * 0.54},
    {x: x + w - 4, y: y + h * 0.7},
    {x: x + 8, y: y + h * 0.72},
  ];
  washPoly(g, ledge, {color: INK_Z, alpha: 0.34, seed: SEED.temple + ':ledge', mottleCount: 6, tide: 0.2});
  stroke(g, ledge, {width: [2.0, 2.2, 1.6], color: INK_J, alpha: 0.6, seed: SEED.temple + ':lo', dry: 0.3, jitter: 0.2, closed: true});

  // 屋顶：歇山，起翘
  const roofPts = [
    {x: x + 6, y: y + 18},
    {x: x + w * 0.18, y: y + 4},
    {x: x + w * 0.5, y: y - 4},
    {x: x + w * 0.82, y: y + 4},
    {x: x + w - 6, y: y + 18},
    {x: x + w * 0.72, y: y + 22},
    {x: x + w * 0.5, y: y + 24},
    {x: x + w * 0.28, y: y + 22},
  ];
  washPoly(g, roofPts, {color: INK_Z, alpha: 0.42, seed: SEED.temple + ':roof', mottleCount: 5, tide: 0.3});
  stroke(g, roofPts, {width: [2.4, 2.8, 1.8], color: INK_J, alpha: 0.8, seed: SEED.temple + ':ro', dry: 0.24, jitter: 0.12, closed: true});
  // 瓦垄
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const bx = x + 10 + t * (w - 20);
    stroke(g, [{x: bx, y: y + 6 + Math.abs(t - 0.5) * 14}, {x: bx - 4, y: y + 22}], {
      width: [0.8, 0.5], color: INK_N, alpha: 0.32, seed: SEED.temple + ':tile' + i, taperIn: 0.1, taperOut: 0.4,
    });
  }
  // 屋身
  const body = [
    {x: x + 14, y: y + 22}, {x: x + w - 14, y: y + 22},
    {x: x + w - 16, y: y + h * 0.66}, {x: x + 16, y: y + h * 0.66},
  ];
  washPoly(g, body, {color: SILK.bright, alpha: 0.74, seed: SEED.temple + ':body', mottleCount: 4, tide: 0.2});
  stroke(g, body, {width: [1.4, 1.6, 1.0], color: INK_N, alpha: 0.55, seed: SEED.temple + ':bo', dry: 0.3, closed: true});
  // 柱与门
  for (let i = 0; i < 4; i++) {
    const px = x + 18 + i * ((w - 36) / 3);
    stroke(g, [{x: px, y: y + 23}, {x: px + 0.6, y: y + h * 0.64}], {
      width: [1.3, 1.1, 0.6], color: INK_N, alpha: 0.54, seed: SEED.temple + ':col' + i, taperIn: 0.02, taperOut: 0.2, dry: 0.24,
    });
  }
  const doorX = x + w * 0.44;
  stroke(g, [{x: doorX, y: y + 30}, {x: doorX, y: y + h * 0.62}, {x: doorX + 14, y: y + h * 0.62}, {x: doorX + 14, y: y + 30}], {
    width: [1.2, 1.0, 0.8], color: INK_N, alpha: 0.44, seed: SEED.temple + ':door', dry: 0.3,
  });
  // 门前栏杆
  for (let i = 0; i < 5; i++) {
    const px = x + 12 + i * (w - 24) / 4;
    stroke(g, [{x: px, y: y + h * 0.66}, {x: px, y: y + h * 0.78}], {
      width: [0.9, 0.6], color: INK_N, alpha: 0.4, seed: SEED.temple + ':rail' + i, taperIn: 0.1, taperOut: 0.3,
    });
  }
  stroke(g, [{x: x + 12, y: y + h * 0.68}, {x: x + w - 12, y: y + h * 0.68}], {
    width: [1.0, 0.7], color: INK_N, alpha: 0.4, seed: SEED.temple + ':rail2', taperIn: 0.05, taperOut: 0.3,
  });
  // 寺后两棵小松
  drawPineMini(g, {x: x + 10, y: y + h * 0.34, h: 34, seed: SEED.temple + ':p1'}, {alpha: 0.62, color: INK_N});
  drawPineMini(g, {x: x + w - 8, y: y + h * 0.34, h: 30, seed: SEED.temple + ':p2'}, {alpha: 0.58, color: INK_N});
}

export function paintZigzag(g) {
  const pts = ZIGZAG;
  // 路面：淡赭一条带
  const band = [];
  for (const p of pts) band.push({x: p.x, y: p.y});
  const back = rev(pts.map((p) => ({x: p.x, y: p.y + 9})));
  washPoly(g, [...band, ...back], {
    color: MINERAL.zheshi, alpha: 0.16, seed: SEED.path + ':z', mottleCount: 6, tide: 0,
  });
  stroke(g, pts, {
    width: [3.2, 3.8, 2.6], color: INK_N, alpha: 0.36, seed: SEED.path + ':edge',
    taperIn: 0.05, taperOut: 0.2, dry: 0.34, jitter: 0.16, smooth: true,
  });
  stroke(g, pts.map((p) => ({x: p.x, y: p.y + 9})), {
    width: [1.6, 1.2, 0.6], color: INK_N, alpha: 0.22, seed: SEED.path + ':edge2',
    taperIn: 0.05, taperOut: 0.3, dry: 0.4, smooth: true,
  });
  // 石阶
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(2, Math.round(len / 13));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const x = lerp(a.x, b.x, t);
      const y = lerp(a.y, b.y, t);
      stroke(g, [{x: x - 5, y: y + 9}, {x: x + 5, y: y + 8.5}], {
        width: [1.0, 0.5], color: INK_N, alpha: 0.24, seed: SEED.path + ':step' + i + ':' + k,
        taperIn: 0.1, taperOut: 0.4,
      });
    }
  }
  // 小径上的两个点景
  for (const f of FAR_FIGURES) drawTinyFigure(g, f.x, f.y, f.h, f.seed, f.kind);
}

// ---------------------------------------------------------------------------
// 行旅 / 驴 / 小人物
// ---------------------------------------------------------------------------
export function drawTinyFigure(g, x, y, h, seed, kind = 'porter') {
  const headY = y - h * 0.82;
  const r = h * 0.085;
  // 斗笠
  stroke(g, [
    {x: x - h * 0.15, y: headY - r * 0.9},
    {x: x, y: headY - r * 1.5},
    {x: x + h * 0.15, y: headY - r * 0.9},
  ], {
    width: [h * 0.022, h * 0.028, h * 0.022], color: INK_N, alpha: 0.7,
    seed: seed + ':hat', taperIn: 0.05, taperOut: 0.3, dry: 0.3,
  });
  dot(g, x, headY, r, {color: INK_N, alpha: 0.62, seed: seed + ':head', wet: 0.2});
  // 身体 / 袍
  const body = [
    {x: x - h * 0.11, y: headY + r * 1.1},
    {x: x + h * 0.11, y: headY + r * 1.1},
    {x: x + h * 0.15, y: y - h * 0.13},
    {x: x - h * 0.15, y: y - h * 0.13},
  ];
  softFill(g, body, {color: MINERAL.zheshi, alpha: 0.24, seed: seed + ':body', tide: 0.2});
  stroke(g, [...body, body[0]], {
    width: [h * 0.020, h * 0.024, h * 0.014], color: INK_N, alpha: 0.56,
    seed: seed + ':bo', taperIn: 0, taperOut: 0, dry: 0.32, jitter: 0.14, closed: true,
  });
  // 腿
  for (const dir of [-1, 1]) {
    stroke(g, [{x: x + dir * h * 0.06, y: y - h * 0.16}, {x: x + dir * h * 0.09, y}], {
      width: [h * 0.020, h * 0.014, h * 0.008], color: INK_N, alpha: 0.54,
      seed: seed + ':leg' + dir, taperIn: 0.05, taperOut: 0.3, dry: 0.3,
    });
  }
  // 手臂 / 担子
  if (kind === 'porter') {
    stroke(g, [{x: x - h * 0.06, y: headY + h * 0.1}, {x: x - h * 0.32, y: headY + h * 0.06}], {
      width: [h * 0.016, h * 0.010], color: INK_N, alpha: 0.5, seed: seed + ':arm', taperIn: 0.05, taperOut: 0.3,
    });
    stroke(g, [{x: x - h * 0.38, y: y - h * 0.15}, {x: x - h * 0.38, y: y - h * 0.5}], {
      width: [h * 0.012, h * 0.008], color: INK_N, alpha: 0.4, seed: seed + ':pole', taperIn: 0.1, taperOut: 0.2,
    });
    for (const dir of [-1, 1]) {
      const bx = x - h * 0.38 + dir * h * 0.13;
      stroke(g, [{x: bx, y: y - h * 0.48}, {x: bx, y: y - h * 0.32}], {
        width: [h * 0.010, h * 0.008], color: INK_N, alpha: 0.34, seed: seed + ':load' + dir, taperIn: 0.1, taperOut: 0.2,
      });
      dot(g, bx, y - h * 0.30, h * 0.035, {color: MINERAL.zheshi, alpha: 0.35, seed: seed + ':basket' + dir, wet: 0.2});
    }
  } else {
    // 僧：一根杖
    stroke(g, [{x: x + h * 0.12, y: y - h * 0.1}, {x: x + h * 0.18, y: y - h * 0.82}], {
      width: [h * 0.014, h * 0.008], color: INK_N, alpha: 0.4, seed: seed + ':staff', taperIn: 0.05, taperOut: 0.2,
    });
    stroke(g, [{x: x - h * 0.06, y: headY + h * 0.12}, {x: x - h * 0.14, y: y - h * 0.2}], {
      width: [h * 0.014, h * 0.008], color: INK_N, alpha: 0.4, seed: seed + ':arm', taperIn: 0.05, taperOut: 0.3,
    });
  }
}

/** 主路边的行旅：比远山大，但仍只有鹈鹕四分之一。 */
export function paintTraveler(g) {
  const {x, y, h, seed, facing} = TRAVELER;
  // 影子
  veil(g, x, y + 2, h * 0.34, h * 0.05, 0.16, INK_D);
  drawTinyFigure(g, x, y, h, seed, 'porter');
  // 一根手杖，斜向
  stroke(g, [
    {x: x + facing * h * 0.18, y: y - h * 0.1},
    {x: x + facing * h * 0.28, y: y - h * 0.5},
    {x: x + facing * h * 0.24, y: y - h * 0.92},
  ], {
    width: [h * 0.018, h * 0.014, h * 0.008], color: INK_N, alpha: 0.56,
    seed: seed + ':staff', taperIn: 0.02, taperOut: 0.3, dry: 0.3, smooth: true,
  });
  // 背上的小包袱
  const bx = x - facing * h * 0.14;
  const poly = blobPoints({x: bx, y: y - h * 0.6, rx: h * 0.13, ry: h * 0.11, seed: seed + ':pack', points: 9, rough: 0.12});
  softFill(g, poly, {color: MINERAL.zheshi, alpha: 0.34, seed: seed + ':packf', tide: 0.3});
  contour(g, poly, {width: h * 0.018, color: INK_N, alpha: 0.6, seed: seed + ':packo', dry: 0.3, jitter: 0.16});
  // 腰带
  stroke(g, [
    {x: x - h * 0.12, y: y - h * 0.46},
    {x: x + h * 0.12, y: y - h * 0.45},
  ], {
    width: [h * 0.014, h * 0.010], color: INK_N, alpha: 0.44, seed: seed + ':belt', taperIn: 0.1, taperOut: 0.2,
  });
}

/** 驴：背上有两捆柴，头朝左。 */
export function paintMule(g) {
  const {x, y, h, seed, facing} = MULE;
  veil(g, x, y + 2, h * 0.4, h * 0.05, 0.14, INK_D);
  const bodyY = y - h * 0.52;
  const body = blobPoints({x: x, y: bodyY, rx: h * 0.33, ry: h * 0.16, seed: seed + ':body', points: 12, rough: 0.08});
  softFill(g, body, {color: INK_Z, alpha: 0.28, seed: seed + ':bf', tide: 0.3});
  contour(g, body, {width: h * 0.022, color: INK_N, alpha: 0.62, seed: seed + ':bo', dry: 0.3, jitter: 0.14});
  // 腿
  for (const dx of [-0.22, -0.10, 0.12, 0.24]) {
    stroke(g, [
      {x: x + dx * h, y: bodyY + h * 0.10},
      {x: x + dx * h + (dx > 0 ? 2 : -2), y: y - h * 0.14},
      {x: x + dx * h + (dx > 0 ? 1 : -1), y},
    ], {
      width: [h * 0.024, h * 0.017, h * 0.008], color: INK_N, alpha: 0.54,
      seed: seed + ':leg' + dx, taperIn: 0.05, taperOut: 0.3, dry: 0.3, smooth: true,
    });
  }
  // 颈 / 头：朝左
  const hx = x + facing * h * 0.34;
  stroke(g, [
    {x: x + facing * h * 0.22, y: bodyY - h * 0.10},
    {x: hx, y: bodyY - h * 0.30},
    {x: hx + facing * h * 0.04, y: bodyY - h * 0.42},
  ], {
    width: [h * 0.09, h * 0.06, h * 0.035], color: INK_N, alpha: 0.58,
    seed: seed + ':neck', taperIn: 0.05, taperOut: 0.3, dry: 0.26, smooth: true,
  });
  // 长耳
  for (const dy of [-0.03, 0.03]) {
    stroke(g, [
      {x: hx + facing * h * 0.02, y: bodyY - h * 0.42},
      {x: hx + facing * h * 0.01, y: bodyY - h * 0.55 + dy * h},
    ], {
      width: [h * 0.014, h * 0.006], color: INK_N, alpha: 0.5,
      seed: seed + ':ear' + dy, taperIn: 0.05, taperOut: 0.4,
    });
  }
  dot(g, hx + facing * h * 0.02, bodyY - h * 0.44, h * 0.014, {color: INK_J, alpha: 0.6, seed: seed + ':eye', wet: 0.2});
  // 尾巴
  stroke(g, [
    {x: x - facing * h * 0.32, y: bodyY - h * 0.05},
    {x: x - facing * h * 0.40, y: bodyY + h * 0.10},
  ], {
    width: [h * 0.010, h * 0.004], color: INK_N, alpha: 0.4,
    seed: seed + ':tail', taperIn: 0.1, taperOut: 0.5,
  });
  // 驮架 + 两捆柴
  const pack = [
    {x: x - h * 0.18, y: bodyY - h * 0.12},
    {x: x + h * 0.18, y: bodyY - h * 0.12},
    {x: x + h * 0.16, y: bodyY - h * 0.38},
    {x: x - h * 0.16, y: bodyY - h * 0.38},
  ];
  stroke(g, pack, {width: [h * 0.014, h * 0.010], color: INK_N, alpha: 0.46, seed: seed + ':rack', dry: 0.3, closed: true});
  for (const dir of [-1, 1]) {
    const cx = x + dir * h * 0.15;
    const bundle = blobPoints({x: cx, y: bodyY - h * 0.26, rx: h * 0.11, ry: h * 0.09, seed: seed + ':bundle' + dir, points: 9, rough: 0.16});
    softFill(g, bundle, {color: MINERAL.zheshi, alpha: 0.26, seed: seed + ':bf' + dir, tide: 0.2});
    contour(g, bundle, {width: h * 0.012, color: INK_N, alpha: 0.42, seed: seed + ':bo' + dir, dry: 0.36, jitter: 0.2});
  }
}

// ---------------------------------------------------------------------------
// 飞瀑
// ---------------------------------------------------------------------------
export function paintWaterfallStatic(g) {
  for (const fall of FALLS) {
    const {xTop, yTop, xBottom, yBottom, wTop, wBottom, id, seed} = fall;
    const wide = id !== 'bridge';
    if (wide) {
      g.save();
      peakWide(g);
    }
    const n = 16;
    const cxAt = (u) => lerp(xTop, xBottom, u) + Math.sin(u * 5.2 + 0.6) * (1.5 + u * 2.5);
    const wAt = (u) => lerp(wTop, wBottom, u);
    const yAt = (u) => lerp(yTop, yBottom, u);
    const left = [];
    const right = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const cx = cxAt(u);
      const w = wAt(u) * (0.88 + 0.16 * hashUnit(seed, i, 1));
      left.push({x: cx - w * 0.5, y: yAt(u)});
      right.push({x: cx + w * 0.5, y: yAt(u)});
    }
    // 1. 暗壑：水是从石缝里挤出来的，先有黑缝才有白水。
    const gully = [
      ...left.map((p, i) => ({x: p.x - 8 - i * 0.8, y: p.y})),
      ...rev(right.map((p, i) => ({x: p.x + 8 + i * 0.8, y: p.y}))),
    ];
    washPoly(g, gully, {
      color: INK_J, alpha: 0.42, seed: seed + ':gully', mottleCount: 8, tide: 0.02,
      airFade: 0.26, airColor: PAPER,
    });
    // 2. 水身：窄、分股，边缘不齐。
    const body = [...left, ...rev(right)];
    g.save();
    smoothPath(g, body, true);
    g.clip();
    gradientWash(g, {
      x: Math.min(xTop, xBottom) - 30, y: yTop, w: 90, h: yBottom - yTop,
    }, {
      stops: [{at: 0, color: '#F4F8EF', alpha: 0.46}, {at: 0.55, color: '#DCEAE4', alpha: 0.34}, {at: 1, color: '#BFD7D0', alpha: 0.20}],
    });
    // 水身里留三道暗缝，让白练分成几股。
    for (let k = 0; k < 2; k++) {
      const off = k === 0 ? -0.26 : 0.22;
      const pts = [];
      for (let i = 0; i <= 11; i++) {
        const u = i / 11;
        pts.push({x: cxAt(u) + off * wAt(u) * 0.7, y: yAt(u)});
      }
      stroke(g, pts, {
        width: [1.4, 3.0, 0.6], color: INK_N, alpha: 0.24,
        seed: seed + ':gap' + k, taperIn: 0.05, taperOut: 0.5, dry: 0.4, smooth: true,
      });
    }
    // 3. 三股白练：断续、渐细，不是一根白管。
    for (let k = 0; k < 3; k++) {
      const off = k === 0 ? -0.14 : k === 1 ? 0.10 : 0.34;
      const pts = [];
      const runs = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        pts.push({
          x: cxAt(u) + off * wAt(u) * 0.75 + Math.sin(u * 8 + k) * 1.4,
          y: yAt(u) + (hashUnit(seed, k, i) - 0.5) * 2,
        });
      }
      for (let r = 0; r < 3; r++) {
        const s0 = Math.floor((r / 3) * pts.length);
        const s1 = Math.min(pts.length, s0 + 6);
        if (s1 - s0 > 2) runs.push(pts.slice(s0, s1));
      }
      for (let r = 0; r < runs.length; r++) {
        stroke(g, runs[r], {
          width: [1.4, 2.4, 0.3], color: PAPER, alpha: 0.44 + k * 0.06,
          seed: seed + ':white' + k + ':' + r, taperIn: 0.1, taperOut: 0.7,
          dry: 0.3, smooth: true,
        });
      }
    }
    g.restore();
    // 4. 水口/石坎：几块横在缝里的黑石。
    for (let k = 0; k < 3; k++) {
      const u = 0.28 + k * 0.24;
      const cx = cxAt(u);
      const cy = yAt(u);
      const w = wAt(u) * 1.5 + 5;
      const bar = [
        {x: cx - w, y: cy + 1},
        {x: cx - w * 0.3, y: cy - 3},
        {x: cx + w * 0.4, y: cy - 1},
        {x: cx + w, y: cy + 3},
        {x: cx + w * 0.4, y: cy + 6},
        {x: cx - w * 0.5, y: cy + 5},
      ];
      washPoly(g, bar, {
        color: INK_J, alpha: 0.38, seed: seed + ':bar' + k, mottleCount: 3,
        tide: 0.1, airFade: 0.2, airColor: PAPER,
      });
      stroke(g, bar.slice(0, 4), {
        width: [2.0, 3.0, 1.0], color: INK_J, alpha: 0.50,
        seed: seed + ':baro' + k, taperIn: 0.06, taperOut: 0.5, dry: 0.35, smooth: true,
      });
      stroke(g, [
        {x: cx - w * 0.4, y: cy + 6},
        {x: cx, y: cy + 8},
        {x: cx + w * 0.4, y: cy + 7},
      ], {
        width: [1.2, 0.6], color: PAPER, alpha: 0.30,
        seed: seed + ':barhi' + k, taperIn: 0.1, taperOut: 0.6,
      });
    }
    // 5. 两侧石壁：把白水夹住。
    stroke(g, left.map((p) => ({x: p.x - 2, y: p.y})), {
      width: [1.8, 2.6, 0.8], color: INK_N, alpha: 0.42, seed: seed + ':l',
      taperIn: 0.04, taperOut: 0.3, dry: 0.4, jitter: 0.2, smooth: true,
    });
    stroke(g, right.map((p) => ({x: p.x + 2, y: p.y})), {
      width: [1.6, 2.4, 0.7], color: INK_N, alpha: 0.36, seed: seed + ':r',
      taperIn: 0.04, taperOut: 0.3, dry: 0.4, jitter: 0.2, smooth: true,
    });
    // 6. 瀑脚：只留水雾，不画亮椭圆。
    const pool = fall.pool;
    for (let i = 0; i < 4; i++) {
      veil(g, pool.x + (i - 1.5) * pool.rx * 0.28, pool.y - 2 - i * 2,
        pool.rx * (0.5 + i * 0.08), pool.ry * (0.7 + i * 0.1),
        0.13 + i * 0.02, PAPER);
    }
    // 水口石
    const cleft = [
      {x: xTop - 9, y: yTop - 2}, {x: xTop - 2, y: yTop - 10}, {x: xTop + 7, y: yTop - 6},
      {x: xTop + 9, y: yTop + 2}, {x: xTop - 4, y: yTop + 4},
    ];
    stroke(g, cleft, {
      width: [1.8, 2.4, 1.2], color: INK_N, alpha: 0.42, seed: seed + ':cleft',
      taperIn: 0.05, taperOut: 0.3, dry: 0.35, jitter: 0.22, closed: true, smooth: true,
    });
    if (wide) g.restore();
  }
}

// ---------------------------------------------------------------------------
// 松
// ---------------------------------------------------------------------------
export function paintPines(g) {
  for (const p of PINES) {
    const far = p.far;
    drawPine(g, {x: p.x, y: p.y, h: p.h, lean: p.lean, seed: p.seed}, {
      alpha: far ? 0.38 : (p.big ? 0.86 : 0.68),
      color: far ? INK_Z : INK_N,
      needleColor: far ? INK_Z : INK_J,
      needleScale: p.big ? 1.35 : 1.15,
    });
  }
}

// ---------------------------------------------------------------------------
// 前景（静态部分，画在骑手之后）
// ---------------------------------------------------------------------------
export function paintNearBank(g) {
  // 近岸：画面最底一层，把桥与溪"托"住，不是一条空白纸边。
  const band = [
    {x: -20, y: 946}, {x: 380, y: 952}, {x: 760, y: 958}, {x: 1140, y: 952}, {x: 1520, y: 946},
    {x: 1520, y: 1010}, {x: -20, y: 1010},
  ];
  washPoly(g, band, {
    color: INK_Z, alpha: 0.075, seed: SEED.edge + ':nbank', mottleCount: 18, tide: 0.1,
    airFade: 0.2, airColor: PAPER,
  });
  washPoly(g, band, {
    color: MINERAL.zheshi, alpha: 0.035, seed: SEED.edge + ':nbankz', mottleCount: 10, tide: 0.06,
  });
  // 岸边低石：高低错落，接缝区只留最矮的。
  const rocks = [
    {x: 62, y: 962, w: 96, h: 30, seed: 'nr1'},
    {x: 152, y: 982, w: 128, h: 26, seed: 'nr2'},
    {x: 300, y: 992, w: 176, h: 22, seed: 'nr3'},
    {x: 398, y: 970, w: 92, h: 34, seed: 'nr7'},
    {x: 1046, y: 972, w: 104, h: 32, seed: 'nr8'},
    {x: 1192, y: 968, w: 118, h: 28, seed: 'nr4'},
    {x: 1322, y: 988, w: 168, h: 24, seed: 'nr5'},
    {x: 1452, y: 966, w: 96, h: 26, seed: 'nr6'},
  ];
  for (const r of rocks) drawBankRock(g, r, {alpha: 0.52, color: INK_N});
  // 近岸草：接缝区 [0,120] 与 [1380,1500] 只留 8–14 单位。
  const grass = [
    [150, 956, 30], [196, 968, 22], [250, 950, 34], [336, 962, 26],
    [420, 952, 30], [980, 956, 28], [1032, 966, 24], [1100, 952, 32],
    [1160, 968, 26], [1240, 956, 30], [1312, 972, 22], [1356, 960, 26],
  ];
  for (let i = 0; i < grass.length; i++) {
    const [x, y, h] = grass[i];
    drawGrass(g, x, y, h, SEED.edge + ':ng' + i, {alpha: 0.34, color: INK_N});
  }
  drawGrass(g, 46, 958, 12, SEED.edge + ':nb1', {alpha: 0.26, color: INK_N});
  drawGrass(g, 1466, 958, 11, SEED.edge + ':nb2', {alpha: 0.24, color: INK_N});
  // 水口的一点白
  for (let i = 0; i < 3; i++) {
    veil(g, 130 + i * 40, 962 + i * 5, 36, 5, 0.10, PAPER);
  }
  // 芦苇：靠水，不挡桥洞。
  drawReed(g, 214, 954, 28, SEED.edge + ':reed1', {alpha: 0.30, color: INK_Z});
  drawReed(g, 246, 960, 22, SEED.edge + ':reed2', {alpha: 0.26, color: INK_Z});
  drawReed(g, 1262, 960, 26, SEED.edge + ':reed3', {alpha: 0.28, color: INK_Z});
  drawReed(g, 1340, 966, 20, SEED.edge + ':reed4', {alpha: 0.24, color: INK_Z});
}

// ---------------------------------------------------------------------------
// 题跋
// ---------------------------------------------------------------------------
function paintColumn(g) {
  const col = TITLE.col;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '400 ' + col.size + 'px ' + TITLE.fontZh;
  for (let i = 0; i < col.text.length; i++) {
    const x = col.x;
    const y = col.y + i * col.step;
    // 墨渗：落在绢上的墨会顺着经纬走开半单位
    g.fillStyle = withAlpha(INK_Z, 0.16);
    g.fillText(col.text[i], x + 0.7, y + 0.8);
    g.fillStyle = withAlpha(INK_D, 0.12);
    g.fillText(col.text[i], x - 0.6, y - 0.5);
    // 正墨：字口不加描边
    g.fillStyle = withAlpha(INK_J, 0.90);
    g.fillText(col.text[i], x, y);
  }
  g.restore();
}

export function drawTitle(g) {
  paintColumn(g);
  const s = TITLE.seal;
  seal(g, {
    x: s.x, y: s.y, size: s.size, chars: s.chars, mode: s.mode, columns: 1,
    color: MIN.zhusha, paper: SILK.tone, rotate: s.rotate,
    seed: SEED.title + ':seal', alpha: 0.9, worn: 0.3,
  });
  veil(g, s.x + s.size * 0.5, s.y + s.size * 0.52, s.size * 0.8, s.size * 0.64, 0.06, '#C06A5A');
  const c = TITLE.cornerSeal;
  seal(g, {
    x: c.x, y: c.y, size: c.size, chars: c.chars, mode: c.mode, columns: 1,
    color: MIN.zhusha, paper: SILK.tone, rotate: c.rotate,
    seed: SEED.title + ':corner', alpha: 0.52, worn: 0.52,
  });
}

export default {
  paintCreek, paintBridgeWall, paintBridgeRail, paintRoad, paintTemple, paintZigzag,
  paintTraveler, paintMule, paintWaterfallStatic, paintPines, paintNearBank,
  drawTinyFigure, drawTitle,
};
