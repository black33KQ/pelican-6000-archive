// S05 · 山range：用"山脊线 + 竖向皴"画一条真正的山脉，而不是一块石头。
//
// 每一层是一个一维高度场 y(x)：若干高斯峰 + 两档 fbm 噪声。轮廓由高度场直接给出，
// 所以山脊有自然的峰、谷、肩、断口。填充后用"沿坡向下的竖笔"表现阴阳面：
//   slope > 0（向右下）＝背光面，重墨长笔；
//   slope < 0（向右上）＝受光面，纸色短笔。
// 再叠脊线、横折、点苔、小松、云脚。全部纯函数，种子固定。
import {INK_FIVE, MINERAL, withAlpha} from '../../kit/ink/palette.js';
import {fbm2} from '../../kit/ink/prng.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {washPoly, gradientWash, softFill} from '../../kit/ink/wash.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {smoothPath, clamp, lerp} from '../../kit/ink/geometry.js';
import {SILK, INK, MIN, SEED} from './palette.js';
import {
  TAU, clamp01, roughen, brokenStroke, ridgeLine, mossAlong, veil,
} from './inkx.js';
import {drawPineMini, drawGrass} from './trees.js';

const PAPER = SILK.bright;
const INK_J = INK_FIVE.jiao.hex;
const INK_N = INK_FIVE.nong.hex;
const INK_Z = INK_FIVE.zhong.hex;
const INK_D = INK_FIVE.dan.hex;
const QING = MINERAL.huaqing;
const ZHE = MINERAL.zheshi;

const TAU2 = Math.PI * 2;

export const RANGE_LAYERS = Object.freeze([
  Object.freeze({
    id: 'far', base: 790, noise: 24, seed: 'S05/range/far',
    peaks: Object.freeze([
      Object.freeze({x: 120, h: 240, w: 90}), Object.freeze({x: 240, h: 170, w: 70}),
      Object.freeze({x: 470, h: 300, w: 110}), Object.freeze({x: 560, h: 180, w: 60}),
      Object.freeze({x: 900, h: 280, w: 100}), Object.freeze({x: 990, h: 170, w: 60}),
      Object.freeze({x: 1240, h: 260, w: 100}), Object.freeze({x: 1340, h: 170, w: 70}),
      Object.freeze({x: 1480, h: 220, w: 90}),
    ]),
    fill: INK_D, fillA: 0.10, dark: 0.08, light: 0.0, trees: 0.3, outline: 0.16, texture: false,
  }),
  Object.freeze({
    id: 'main', base: 820, noise: 34, seed: 'S05/range/main',
    peaks: Object.freeze([
      Object.freeze({x: 820, h: 360, w: 170}), Object.freeze({x: 760, h: 260, w: 110}),
      Object.freeze({x: 880, h: 260, w: 110}), Object.freeze({x: 700, h: 180, w: 70}),
      Object.freeze({x: 940, h: 180, w: 70}), Object.freeze({x: 560, h: 290, w: 100}),
      Object.freeze({x: 620, h: 170, w: 54}), Object.freeze({x: 1080, h: 300, w: 92}),
      Object.freeze({x: 1140, h: 180, w: 58}), Object.freeze({x: 350, h: 160, w: 84}),
      Object.freeze({x: 1290, h: 200, w: 90}), Object.freeze({x: 480, h: 150, w: 60}),
    ]),
    fill: INK_Z, fillA: 0.24, dark: 0.52, light: 0.32, trees: 0.66, outline: 0.92, texture: true,
  }),
  Object.freeze({
    id: 'mid', base: 840, noise: 24, seed: 'S05/range/mid',
    peaks: Object.freeze([
      Object.freeze({x: 420, h: 250, w: 110}), Object.freeze({x: 500, h: 150, w: 60}),
      Object.freeze({x: 900, h: 220, w: 120}), Object.freeze({x: 980, h: 140, w: 60}),
      Object.freeze({x: 1210, h: 210, w: 100}), Object.freeze({x: 100, h: 170, w: 90}),
      Object.freeze({x: 1350, h: 150, w: 80}),
    ]),
    fill: INK_Z, fillA: 0.26, dark: 0.38, light: 0.16, trees: 0.54, outline: 0.62, texture: true,
  }),
]);

/** 高度场：高斯峰 + 两档 fbm。 */
export function profileAt(layer, x) {
  let y = layer.base;
  for (const p of layer.peaks) {
    const u = (x - p.x) / p.w;
    y -= p.h * Math.exp(-u * u);
  }
  y += (fbm2(layer.seed, x * 0.006, 0.37, 4, 0.52, 2.03) - 0.5) * layer.noise;
  y += (fbm2(layer.seed + ':h', x * 0.024, 0.71, 3, 0.5, 2.1) - 0.5) * layer.noise * 0.35;
  return clamp(y, 28, 838);
}

function profilePoints(layer, from = -60, to = 1560, step = 4) {
  const pts = [];
  for (let x = from; x <= to; x += step) pts.push({x, y: profileAt(layer, x)});
  return pts;
}

function layerPolygon(pts, to = 1000) {
  return [...pts, {x: 1560, y: to}, {x: -60, y: to}];
}

/** 沿坡向下的竖笔：这是皴，也是光影。 */
function paintSlopeStrokes(g, layer, pts) {
  const step = layer.id === 'main' ? 9 : 11;
  for (let i = 2; i < pts.length - 2; i += step) {
    const p = pts[i];
    const slope = (pts[i + 2].y - pts[i - 2].y) / (pts[i + 2].x - pts[i - 2].x);
    const shade = clamp01(slope * 1.5 + 0.25);
    if (Math.abs(slope) < 0.12) continue;
    const cluster = 1 + Math.floor(hashUnit(layer.seed, i, 21) * 3);
    for (let c = 0; c < cluster; c++) {
      const px = p.x + (hashUnit(layer.seed, i * 7 + c, 22) - 0.5) * 12;
      const len = 24 + Math.abs(slope) * 55 + hashUnit(layer.seed, i * 7 + c, 23) * 55;
      const down = p.y + 4 + hashUnit(layer.seed, i * 7 + c, 24) * 16;
      const x2 = px + (hashUnit(layer.seed, i * 7 + c, 25) - 0.5) * 10 + slope * 6;
      const y2 = Math.min(838, down + len);
      if (shade > 0.42) {
        stroke(g, [
          {x: px, y: down},
          {x: (px + x2) * 0.5 + 3, y: (down + y2) * 0.5},
          {x: x2, y: y2},
        ], {
          width: [2.0 + shade * 1.8, 3.0 + shade * 2.0, 0.5], color: INK_J,
          alpha: layer.dark * (0.22 + shade * 0.36),
          seed: layer.seed + ':s' + i + ':' + c, taperIn: 0.04, taperOut: 0.6,
          dry: 0.38, wet: 0.06, jitter: 0.24, smooth: true,
        });
      } else {
        stroke(g, [
          {x: px - 2, y: down - 1},
          {x: (px + x2) * 0.5 - 3, y: (down + y2) * 0.5 - 6},
          {x: x2 - 6, y: Math.min(830, down + len * 0.62)},
        ], {
          width: [1.2, 2.0, 0.4], color: PAPER,
          alpha: layer.light * (0.3 + (1 - shade) * 0.35),
          seed: layer.seed + ':hi' + i + ':' + c, taperIn: 0.06, taperOut: 0.65,
          dry: 0.42, jitter: 0.22, smooth: true,
        });
      }
    }
  }
}

function paintLayer(g, layer) {
  const pts = profilePoints(layer);
  const poly = layerPolygon(pts);
  const topY = Math.min(...pts.map((p) => p.y));
  const bottomY = layer.base + 8;

  // 1. 石身：上纸下墨的竖向渐变
  g.save();
  smoothPath(g, poly, true);
  g.clip();
  const grad = g.createLinearGradient(0, topY, 0, bottomY);
  grad.addColorStop(0, withAlpha(PAPER, 0.97));
  grad.addColorStop(0.24, withAlpha('#E8D9B9', 0.78));
  grad.addColorStop(0.55, withAlpha(ZHE, 0.11));
  grad.addColorStop(0.80, withAlpha(INK_Z, layer.fillA * 1.05));
  grad.addColorStop(1, withAlpha(INK_J, layer.fillA * 1.45));
  g.fillStyle = grad;
  g.fillRect(-60, topY - 4, 1680, bottomY - topY + 20);
  // 一点赭石：整幅是暖墨，不是蓝灰水彩。
  softFill(g, poly, {color: ZHE, alpha: 0.07, seed: layer.seed + ':warm', tide: 0.2});
  softFill(g, poly, {color: QING, alpha: 0.012, seed: layer.seed + ':cool', tide: 0.1});

  // 1.5 大石面：每座山峰左右各一块三角面，硬边、不同墨阶。
  //     这是"石分三面"在高度场上的落法，比一层均匀的竖笔更像山。
  if (layer.texture) {
    const sorted = layer.peaks.slice().sort((a, b) => b.h - a.h);
    for (let pi = 0; pi < Math.min(6, sorted.length); pi++) {
      const p = sorted[pi];
      if (p.h < 120) continue;
      const s = {x: p.x, y: profileAt(layer, p.x) + 6};
      const base = {x: p.x, y: layer.base - 16};
      const l = {x: p.x - p.w * 1.9, y: layer.base - 28};
      const r = {x: p.x + p.w * 1.9, y: layer.base - 28};
      // 受光面（左）
      softFill(g, [s, l, base], {
        color: PAPER, alpha: 0.14, seed: layer.seed + ':fL' + pi, tide: 0.1,
      });
      // 背光面（右）
      softFill(g, [s, base, r], {
        color: INK_J, alpha: 0.16, seed: layer.seed + ':fR' + pi, tide: 0.1,
      });
      // 面与面的折：一条从峰顶下到山脚的切线
      stroke(g, [s, {x: p.x + 4, y: (s.y + base.y) * 0.5}, base], {
        width: [2.2, 3.6, 1.0], color: INK_J, alpha: 0.32,
        seed: layer.seed + ':fedge' + pi, taperIn: 0.05, taperOut: 0.5, dry: 0.38, jitter: 0.18, smooth: true,
      });
      stroke(g, [{x: s.x - 4, y: s.y + 8}, {x: p.x - 2, y: (s.y + base.y) * 0.5}], {
        width: [1.4, 0.5], color: PAPER, alpha: 0.22,
        seed: layer.seed + ':fedgehi' + pi, taperIn: 0.1, taperOut: 0.6,
      });
    }
  }
  // 2. 沿坡竖笔
  if (layer.texture) paintSlopeStrokes(g, layer, pts);
  // 2.2 横层：几道断续层理，把竖笔"捆"成石面。
  if (layer.texture) {
    for (let k = 0; k < 4; k++) {
      const y = topY + 130 + k * 120;
      const seg = [];
      for (let x = -40; x <= 1540; x += 8) {
        if (profileAt(layer, x) < y) seg.push({x, y: y + Math.sin(x * 0.02 + k) * 2});
      }
      if (seg.length < 8) continue;
      // 分成三段，不要一条通栏
      const per = Math.floor(seg.length / 3);
      for (let s = 0; s < 3; s++) {
        const part = seg.slice(s * per, (s + 1) * per + (s < 2 ? 2 : 0));
        if (part.length < 3) continue;
        stroke(g, part, {
          width: [1.6, 2.4, 0.8], color: INK_J, alpha: 0.22,
          seed: layer.seed + ':strata' + k + ':' + s, taperIn: 0.06, taperOut: 0.5,
          dry: 0.4, jitter: 0.18, smooth: true,
        });
        stroke(g, part.map((p) => ({x: p.x, y: p.y - 3})), {
          width: [1.0, 0.3], color: PAPER, alpha: 0.20,
          seed: layer.seed + ':stratahi' + k + ':' + s, taperIn: 0.1, taperOut: 0.6, dry: 0.35,
        });
      }
    }
  }
  // 3. 山脚的云：把底边吃掉
  for (let i = 0; i < 7; i++) {
    const x = -40 + i * 240 + (hashUnit(layer.seed, i, 5) - 0.5) * 80;
    veil(g, x, bottomY - 26 - (i % 2) * 10, 150 + i * 8, 24, 0.12, PAPER);
  }
  g.restore();

  // 4. 脊线：不拉一条实线，只用断续的"毛边"定骨。
  brokenStroke(g, pts, {
    w: layer.id === 'main' ? 6.0 : 4.0, color: INK_J, alpha: layer.outline,
    seed: layer.seed + ':ridge', runs: 16, skip: 0.02, dry: 0.16, jitter: 0.07,
  });
  // 5. 脊上的小树：每一段脊线都长几棵
  const treeN = layer.id === 'main' ? 58 : layer.id === 'far' ? 18 : 34;
  for (let i = 0; i < treeN; i++) {
    const t = (i + 0.5) / treeN;
    const k = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
    const p = pts[k];
    if (p.y > 760) continue;
    const h = 10 + hashUnit(layer.seed, i, 11) * (layer.id === 'main' ? 22 : 14);
    drawPineMini(g, {x: p.x + (hashUnit(layer.seed, i, 12) - 0.5) * 10, y: p.y + 2, h, seed: layer.seed + ':t' + i}, {
      alpha: layer.trees * (0.65 + hashUnit(layer.seed, i, 13) * 0.35), color: INK_N,
    });
    // 山腰的第二排小树：远看是一簇簇墨点，近看是树。
    if (i % 3 === 0 && p.y < 640) {
      drawPineMini(g, {
        x: p.x + (hashUnit(layer.seed, i, 14) - 0.5) * 26,
        y: p.y + 26 + hashUnit(layer.seed, i, 15) * 18,
        h: h * 0.55,
        seed: layer.seed + ':t2' + i,
      }, {alpha: layer.trees * 0.45, color: INK_N});
    }
  }
  // 6. 苔点：沿脊
  mossAlong(g, pts, {
    count: layer.id === 'main' ? 36 : 20, r: 1.8 + (layer.id === 'main' ? 0.6 : 0),
    color: INK_J, alpha: 0.5, seed: layer.seed + ':moss', spread: 2.4, side: 1,
  });

  // 7. 主峰的第二层折线：从峰顶向下两三道
  if (layer.id === 'main') {
    const peaks = layer.peaks.slice().sort((a, b) => a.x - b.x);
    for (let pi = 0; pi < peaks.length; pi++) {
      const p = peaks[pi];
      if (p.h < 240) continue;
      const y0 = profileAt(layer, p.x);
      const x1 = p.x + (pi % 2 ? -1 : 1) * (40 + p.w * 0.18);
      const y1 = Math.min(820, y0 + 300 + p.h * 0.2);
      stroke(g, [
        {x: p.x, y: y0 + 6},
        {x: (p.x + x1) * 0.5 + 8, y: (y0 + y1) * 0.5},
        {x: x1, y: y1},
      ], {
        width: [3.2, 4.6, 1.0], color: INK_J, alpha: 0.42,
        seed: layer.seed + ':fold' + pi, taperIn: 0.05, taperOut: 0.5, dry: 0.36, jitter: 0.2, smooth: true,
      });
      stroke(g, [
        {x: p.x - 4, y: y0 + 10},
        {x: (p.x + x1) * 0.5 - 2, y: (y0 + y1) * 0.5 - 8},
      ], {
        width: [1.6, 0.6], color: PAPER, alpha: 0.22,
        seed: layer.seed + ':foldhi' + pi, taperIn: 0.1, taperOut: 0.6,
      });
    }
  }
}

export function paintRange(g) {
  for (const layer of RANGE_LAYERS) {
    paintLayer(g, layer);
    // 层与层之间压一条云脚，后一层坐在云上。
    if (layer.id !== 'mid') {
      for (let i = 0; i < 5; i++) {
        veil(g, 80 + i * 300, layer.base - 24, 210, 20, 0.10, PAPER);
      }
    }
  }
}

export default {paintRange, RANGE_LAYERS, profileAt};
