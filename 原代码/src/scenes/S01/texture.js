// S01 · 撒哈拉砂岩壁。
//
// 一块被日晒了六千年的砂岩：层理、交错层纹、风化凹坑、崩解薄片、裂纹、
// 荒漠漆皮、方解石白脉、底部阴影。细节量太大，不能每帧重算，所以整块岩壁
// （连同静态岩画）烘焙进一张 1500×1000 的 OffscreenCanvas，按 2D 上下文
// WeakMap 缓存；之后每帧一次 drawImage。
//
// Node 测试的 mock 画布没有 OffscreenCanvas/drawImage/getImageData，自动走同一
// 套种子的矢量降级路径：不报错、不空白、op-stream 仍确定。
import {PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';
import {ROCK, SEED} from './palette.js';
import {TAU, clamp01, dot, smoothClosed, withPaint} from './brushes.js';
import {makePrng} from '../../kit/prng.js';

const W = PANEL_WIDTH;
const H = PANEL_HEIGHT;

// 固定值网格（导入时生成一次，之后只读）。用于大/中尺度色场。
function makeGrid(n, seed) {
  const rng = makePrng(seed);
  const data = new Float32Array(n * n);
  for (let i = 0; i < data.length; i++) data[i] = rng();
  return {n, data};
}

const GRID_LO = makeGrid(40, SEED.rock + '/grid-lo');
const GRID_MID = makeGrid(160, SEED.rock + '/grid-mid');

function gridAt(grid, u, v) {
  const n = grid.n;
  const fx = clamp01(u) * (n - 1);
  const fy = clamp01(v) * (n - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(n - 1, x0 + 1);
  const y1 = Math.min(n - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = grid.data[y0 * n + x0];
  const b = grid.data[y0 * n + x1];
  const c = grid.data[y1 * n + x0];
  const d = grid.data[y1 * n + x1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

function toothAt(x, y) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Layers
// ---------------------------------------------------------------------------
function paintBase(g) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, ROCK.baseTop);
  grad.addColorStop(0.32, ROCK.baseMid);
  grad.addColorStop(0.72, ROCK.baseLow);
  grad.addColorStop(1, ROCK.baseBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // 大尺度色场：左上偏冷灰（背光），右下偏暖赭（夕阳）。
  const rng = makePrng(SEED.rock + '/fields');
  for (let i = 0; i < 34; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 90 + rng() * 420;
    const warm = rng() < 0.54;
    const rad = g.createRadialGradient(x, y, 0, x, y, r);
    rad.addColorStop(0, warm ? 'rgba(176,96,48,0.26)' : 'rgba(86,76,64,0.24)');
    rad.addColorStop(0.55, warm ? 'rgba(170,94,50,0.07)' : 'rgba(92,82,70,0.06)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 斜射日光：右上亮、左下暗。
  const sun = g.createLinearGradient(80, 0, 760, H);
  sun.addColorStop(0, 'rgba(255,242,214,0.23)');
  sun.addColorStop(0.38, 'rgba(255,242,214,0.06)');
  sun.addColorStop(0.64, 'rgba(60,36,22,0.06)');
  sun.addColorStop(1, 'rgba(60,36,22,0.2)');
  g.fillStyle = sun;
  g.fillRect(0, 0, W, H);

  // 岩壁的起伏：几处浅浅的鼓包/凹陷，避免"平板纸"。
  const bulges = [
    {x: 250, y: 260, r: 420, inner: 'rgba(255,240,212,0.16)', mid: 'rgba(255,240,212,0.04)'},
    {x: 1180, y: 760, r: 520, inner: 'rgba(58,38,24,0.16)', mid: 'rgba(58,38,24,0.04)'},
    {x: 760, y: 420, r: 360, inner: 'rgba(255,238,206,0.1)', mid: 'rgba(255,238,206,0.025)'},
    {x: 60, y: 900, r: 320, inner: 'rgba(52,34,22,0.18)', mid: 'rgba(52,34,22,0.04)'},
  ];
  for (const b of bulges) {
    const rad = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    rad.addColorStop(0, b.inner);
    rad.addColorStop(0.65, b.mid);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
}

function paintStrata(g) {
  const rng = makePrng(SEED.strata);
  const bands = 18;
  for (let b = 0; b < bands; b++) {
    const baseY = (b / bands) * H + (rng() - 0.5) * 26;
    const h = (H / bands) * (0.55 + rng() * 1.2);
    const ph1 = rng() * TAU;
    const ph2 = rng() * TAU;
    const amp = 3 + rng() * 9;
    const light = rng() < 0.44;
    g.save();
    g.beginPath();
    g.moveTo(-30, baseY);
    for (let x = -30; x <= W + 30; x += 24) {
      g.lineTo(x, baseY + Math.sin(x / 132 + ph1) * amp + Math.sin(x / 44 + ph2) * amp * 0.33);
    }
    for (let x = W + 30; x >= -30; x -= 24) {
      g.lineTo(x, baseY + h + Math.sin(x / 118 + ph1 * 1.3) * amp * 0.8);
    }
    g.closePath();
    g.fillStyle = light ? ROCK.bandLight : ROCK.bandDark;
    g.globalAlpha = 0.055 + rng() * 0.1;
    g.fill();
    g.restore();
  }

  // 细层理：砂岩的横向"木纹"。
  const rng2 = makePrng(SEED.strata + '/beds');
  for (let i = 0; i < 22; i++) {
    const y = 24 + rng2() * (H - 60);
    const amp = 1.2 + rng2() * 4.8;
    const ph = rng2() * TAU;
    g.save();
    g.strokeStyle = ROCK.bandDark;
    g.globalAlpha = 0.08 + rng2() * 0.14;
    g.lineWidth = 0.6 + rng2() * 1.4;
    g.beginPath();
    for (let x = -10; x <= W + 10; x += 22) {
      const yy = y + Math.sin(x / 88 + ph) * amp + Math.sin(x / 29 + ph * 2) * amp * 0.36;
      if (x === -10) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
    g.restore();
  }

  // 几道更粗的斜向交错层（风成交错层理）。
  const rng3 = makePrng(SEED.strata + '/cross');
  for (let i = 0; i < 5; i++) {
    const y0 = 160 + rng3() * 700;
    g.save();
    g.strokeStyle = ROCK.bandDark;
    g.globalAlpha = 0.06 + rng3() * 0.07;
    g.lineWidth = 4 + rng3() * 7;
    g.beginPath();
    for (let x = -20; x <= W + 20; x += 26) {
      g.lineTo(x, y0 + x * (0.03 + rng3() * 0.02) + Math.sin(x / 210 + i) * 8);
    }
    g.stroke();
    g.restore();
  }
}

function paintPixelGrain(g) {
  if (typeof g.getImageData !== 'function' || typeof g.putImageData !== 'function') return false;
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const u = x / W;
      const coarse = gridAt(GRID_LO, u, v) - 0.5;
      const mid = gridAt(GRID_MID, u, v) - 0.5;
      const tooth = toothAt(x, y) - 0.5;
      const k = 1 + (coarse * 0.5 + mid * 0.34 + tooth * 0.4) * 0.22;
      let r = d[i] * k;
      let gr = d[i + 1] * k;
      let bl = d[i + 2] * k;
      r += mid * 8;
      bl += mid * 2.5;
      const t2 = toothAt(x + 17, y + 31);
      if (t2 > 0.997) {
        r *= 0.62;
        gr *= 0.6;
        bl *= 0.58;
      } else if (t2 < 0.0035) {
        r = r * 0.52 + 240 * 0.48;
        gr = gr * 0.52 + 226 * 0.48;
        bl = bl * 0.52 + 198 * 0.48;
      }
      d[i] = r > 255 ? 255 : r < 0 ? 0 : r;
      d[i + 1] = gr > 255 ? 255 : gr < 0 ? 0 : gr;
      d[i + 2] = bl > 255 ? 255 : bl < 0 ? 0 : bl;
    }
  }
  g.putImageData(img, 0, 0);
  return true;
}

function paintFlakes(g) {
  const rng = makePrng(SEED.calcite + '/flake');
  for (let i = 0; i < 6; i++) {
    const cx = 30 + rng() * (W - 60);
    const cy = 40 + rng() * (H - 100);
    const rr = 34 + rng() * 92;
    const n = 5 + Math.floor(rng() * 5);
    const rot = rng() * TAU;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * TAU + (rng() - 0.5) * 0.6;
      const r = rr * (0.5 + rng() * 0.75);
      pts.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.68});
    }
    g.save();
    g.fillStyle = 'rgba(236,220,192,0.07)';
    smoothClosed(g, pts);
    g.fill();
    g.strokeStyle = 'rgba(88,62,42,0.1)';
    g.lineWidth = 1.6 + rng() * 1.4;
    g.beginPath();
    g.moveTo(pts[1].x, pts[1].y);
    for (let k = 2; k < n; k++) g.lineTo(pts[k].x, pts[k].y);
    g.stroke();
    g.restore();
  }
}

function paintCraters(g) {
  const rng = makePrng(SEED.pits + '/crater');
  for (let i = 0; i < 420; i++) {
    const cluster = i % 9;
    const cx = (cluster / 9) * W + rng() * 180 - 40;
    const cy = 80 + rng() * (H - 120);
    const r = 1.2 + rng() * rng() * 6.4;
    withPaint(g, {color: ROCK.pit, alpha: 0.12 + rng() * 0.22, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(cx, cy, r, r * (0.6 + rng() * 0.42), rng() * 3, 0, TAU);
      c.fill();
    });
    withPaint(g, {color: ROCK.quartz, alpha: 0.08 + rng() * 0.16, blend: 'source-over'}, (c) => {
      c.beginPath();
      c.arc(cx - r * 0.16, cy - r * 0.16, r * 0.86, Math.PI * 0.88, Math.PI * 1.6);
      c.lineWidth = Math.max(0.6, r * 0.3);
      c.stroke();
    });
  }
}

function paintPits(g, count) {
  const rng = makePrng(SEED.pits);
  g.save();
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < count; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.3 + rng() * rng() * 2.2;
    g.globalAlpha = 0.16 * (0.25 + rng() * 0.75);
    g.fillStyle = rng() < 0.7 ? ROCK.pit : ROCK.shadow;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.65 + rng() * 0.55), rng() * 3.1, 0, TAU);
    g.fill();
  }
  g.restore();

  const rng2 = makePrng(SEED.pits + '/quartz');
  withPaint(g, {color: ROCK.quartz, alpha: 0.2, blend: 'source-over'}, (c) => {
    for (let i = 0; i < Math.round(count * 0.36); i++) {
      const x = rng2() * W;
      const y = rng2() * H;
      const r = 0.35 + rng2() * 1.25;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  });
}

function crack(g, x, y, angle, length, width, seed, depth) {
  const steps = Math.max(4, Math.round(length / 12));
  const pts = [{x, y}];
  let px = x;
  let py = y;
  let a = angle;
  for (let i = 0; i < steps; i++) {
    a += (makePrng(seed + '/a' + i)() - 0.5) * 0.56;
    px += Math.cos(a) * (length / steps);
    py += Math.sin(a) * (length / steps);
    pts.push({x: px, y: py});
  }
  withPaint(g, {color: ROCK.crack, alpha: 0.3, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = width;
    c.stroke();
    c.globalAlpha = g.globalAlpha * 0.4;
    c.lineWidth = width * 2.2;
    c.stroke();
  });
  withPaint(g, {color: ROCK.crackHigh, alpha: 0.16, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.moveTo(pts[0].x - 0.8, pts[0].y - 0.6);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x - 0.8, pts[i].y - 0.6);
    c.lineWidth = Math.max(0.5, width * 0.55);
    c.stroke();
  });
  if (depth < 2 && steps > 5) {
    const k = Math.max(1, Math.floor(steps * 0.42));
    const side = makePrng(seed + '/side')() > 0.5 ? 0.9 : -0.9;
    crack(g, pts[k].x, pts[k].y, a + side, length * 0.45, width * 0.55, seed + '/b' + depth, depth + 1);
  }
}

function paintCracks(g) {
  const rng = makePrng(SEED.cracks);
  crack(g, -4, 90 + rng() * 160, 0.3, 180 + rng() * 140, 1.4, 'c1', 0);
  crack(g, W + 8, 140 + rng() * 180, Math.PI - 0.28, 200, 1.7, 'c2', 0);
  crack(g, 220 + rng() * 180, -8, 1.24, 150, 1.2, 'c3', 0);
  crack(g, 720 + rng() * 240, -8, 1.4, 180, 1.2, 'c4', 0);
  crack(g, 150, H + 6, -1.2, 140, 1.1, 'c5', 0);
  crack(g, 860 + rng() * 180, H + 8, -1.44, 160, 1.3, 'c6', 0);
  for (let i = 0; i < 11; i++) {
    crack(g, 30 + rng() * (W - 60), 50 + rng() * (H - 120), rng() * TAU, 22 + rng() * 74, 0.45 + rng() * 0.6, 'cs' + i, 1);
  }
}

function paintVarnish(g) {
  const rng = makePrng(SEED.varnish);
  for (let i = 0; i < 12; i++) {
    const x = rng() * W;
    const w = 50 + rng() * 240;
    const h = 80 + rng() * 260;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(58,40,28,0.26)');
    grad.addColorStop(0.5, 'rgba(58,40,28,0.1)');
    grad.addColorStop(1, 'rgba(58,40,28,0)');
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - w / 2, -4);
    g.lineTo(x + w / 2, -4);
    g.lineTo(x + w * 0.36, h * 0.72);
    g.lineTo(x + w * 0.1, h);
    g.lineTo(x - w * 0.22, h * 0.66);
    g.closePath();
    g.fill();
    g.restore();
  }

  // 顶部岩檐阴影。
  const top = g.createLinearGradient(0, 0, 0, 86);
  top.addColorStop(0, 'rgba(46,28,18,0.34)');
  top.addColorStop(1, 'rgba(46,28,18,0)');
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = top;
  g.fillRect(0, 0, W, 86);
  g.restore();

  // 左右边缘压暗，和黑缝相接。
  for (const side of [0, 1]) {
    const lg = g.createLinearGradient(side ? W : 0, 0, side ? W - 70 : 70, 0);
    lg.addColorStop(0, 'rgba(40,26,18,0.3)');
    lg.addColorStop(1, 'rgba(40,26,18,0)');
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = lg;
    g.fillRect(side ? W - 70 : 0, 0, 70, H);
    g.restore();
  }
}

function paintCalcite(g) {
  const rng = makePrng(SEED.calcite);
  for (let i = 0; i < 9; i++) {
    const x = rng() * W;
    const y = 60 + rng() * (H - 140);
    const r = 44 + rng() * 140;
    const rad = g.createRadialGradient(x, y, 0, x, y, r);
    rad.addColorStop(0, 'rgba(244,232,209,0.14)');
    rad.addColorStop(0.55, 'rgba(244,232,209,0.08)');
    rad.addColorStop(1, 'rgba(244,232,209,0)');
    g.save();
    g.fillStyle = rad;
    const pts = [];
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * TAU;
      const rr = r * (0.58 + 0.52 * hashAt(SEED.calcite + '/' + i, k));
      pts.push({x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.78});
    }
    smoothClosed(g, pts);
    g.fill();
    g.restore();
  }

  // 方解石细脉。
  const rng2 = makePrng(SEED.calcite + '/vein');
  for (let v = 0; v < 7; v++) {
    let x = rng2() * W;
    let y = rng2() * H * 0.7;
    let a = 0.5 + rng2() * 1.2;
    const pts = [{x, y}];
    for (let i = 0; i < 16; i++) {
      a += (rng2() - 0.5) * 0.5;
      x += Math.cos(a) * (12 + rng2() * 20);
      y += Math.sin(a) * (8 + rng2() * 14);
      pts.push({x, y});
    }
    g.save();
    g.strokeStyle = 'rgba(243,231,209,0.28)';
    g.lineWidth = 0.7 + rng2() * 1.5;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
    g.restore();
  }
}

function hashAt(seed, i) {
  const rng = makePrng(seed + '/' + i);
  return rng();
}

function paintBottomShade(g) {
  const grad = g.createLinearGradient(0, H * 0.74, 0, H);
  grad.addColorStop(0, 'rgba(54,34,22,0)');
  grad.addColorStop(1, 'rgba(54,34,22,0.46)');
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = grad;
  g.fillRect(0, H * 0.78, W, H * 0.22);
  g.restore();
}

/** 整块岩壁（不含任何岩画）。同一 size 永远同一张。 */
export function paintRock(g) {
  paintBase(g);
  paintStrata(g);
  const pixel = paintPixelGrain(g);
  paintFlakes(g);
  paintPits(g, pixel ? 1100 : 1500);
  paintCraters(g);
  paintCracks(g);
  paintVarnish(g);
  paintCalcite(g);
  paintBottomShade(g);
  return {pixelGrain: pixel};
}

// ---------------------------------------------------------------------------
// Static plate cache
// ---------------------------------------------------------------------------
const PLATE_CACHE = new WeakMap();

function buildPlate(paintStatic) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas = null;
  try {
    canvas = new OffscreenCanvas(W, H);
  } catch (err) {
    return null;
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const c = canvas.getContext('2d', {willReadFrequently: true});
  if (!c) return null;
  paintStatic(c);
  return canvas;
}

/**
 * 把整块静态岩壁+旧岩画贴到已变换到版块坐标的上下文上。
 * @param {CanvasRenderingContext2D} g
 * @param {(ctx: CanvasRenderingContext2D) => void} paintStatic
 * @returns {'cached'|'direct'}
 */
export function drawStaticPlate(g, paintStatic) {
  let cached = PLATE_CACHE.get(g);
  if (cached === undefined) {
    cached = buildPlate(paintStatic);
    PLATE_CACHE.set(g, cached);
  }
  if (cached && typeof g.drawImage === 'function') {
    g.drawImage(cached, 0, 0, W, H);
    return 'cached';
  }
  paintStatic(g);
  return 'direct';
}

/** 全幅颗粒罩：让颜料也"吃"进石头里（只在烘焙时调用一次）。 */
export function paintGrainOverlay(g, strength = 0.08) {
  if (typeof g.getImageData !== 'function' || typeof g.putImageData !== 'function') return false;
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = gridAt(GRID_MID, (x + 0.5) / W, (y + 0.5) / H) - 0.5;
      const t = toothAt(x + 37, y + 53) - 0.5;
      const k = 1 + (n * 0.55 + t * 0.45) * strength;
      d[i] *= k;
      d[i + 1] *= k;
      d[i + 2] *= k;
    }
  }
  g.putImageData(img, 0, 0);
  return true;
}

/** 供测试/诊断读取缓存状态（不改变画面）。 */
export function hasCachedPlate(g) {
  return Boolean(PLATE_CACHE.get(g));
}

export {W as ROCK_WIDTH, H as ROCK_HEIGHT};
export default paintRock;
