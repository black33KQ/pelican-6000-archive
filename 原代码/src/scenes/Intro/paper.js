// Intro · 手工帘纹纸。
//
// 一整页 1500×1000 的旧纸：帘纹 / 链线 / 纸纤维 / 霉斑 / 水渍 / 纸边压暗 / 全幅颗粒。
// 全部在缓存层烘焙一次；同一字符串种子逐次重建也完全一致（Node mock 走同一条路径，
// 只是跳过 getImageData 的像素颗粒）。
import {PANEL_WIDTH, PANEL_HEIGHT} from '../../kit/constants.js';
import {COLOR, SEED} from './palette.js';
import {TAU, clamp01, lerp, rgba} from './mathx.js';
import {softBlob, dot, ring} from './ink.js';
import {makePrng, hashUnit, hashSigned} from '../../kit/prng.js';

const W = PANEL_WIDTH;
const H = PANEL_HEIGHT;
const PAPER = COLOR.paper;

// ---------------------------------------------------------------------------
// Cheap deterministic tooth (only used when getImageData exists)
// ---------------------------------------------------------------------------
function toothAt(x, y) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function lowGrid(nx, ny, seed) {
  const rng = makePrng(seed);
  const data = new Float32Array(nx * ny);
  for (let i = 0; i < data.length; i++) data[i] = rng();
  return {nx, ny, data};
}

const LOW = lowGrid(24, 16, SEED.paperBase + '/low');

function lowAt(u, v) {
  const fx = clamp01(u) * (LOW.nx - 1);
  const fy = clamp01(v) * (LOW.ny - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(LOW.nx - 1, x0 + 1);
  const y1 = Math.min(LOW.ny - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = LOW.data[y0 * LOW.nx + x0];
  const b = LOW.data[y0 * LOW.nx + x1];
  const c = LOW.data[y1 * LOW.nx + x0];
  const d = LOW.data[y1 * LOW.nx + x1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

// ---------------------------------------------------------------------------
// Layers
// ---------------------------------------------------------------------------
function paintBase(g) {
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, PAPER.hi);
  v.addColorStop(0.34, PAPER.base);
  v.addColorStop(0.72, PAPER.mid);
  v.addColorStop(1, PAPER.low);
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);

  // 侧向冷暖：左上偏冷白（窗光），右下偏暖（灯下的旧纸）。
  const h = g.createLinearGradient(0, 0, W, 0);
  h.addColorStop(0, 'rgba(214,206,186,0.16)');
  h.addColorStop(0.28, 'rgba(247,241,226,0.08)');
  h.addColorStop(0.7, 'rgba(236,222,196,0.05)');
  h.addColorStop(1, 'rgba(196,172,138,0.18)');
  g.fillStyle = h;
  g.fillRect(0, 0, W, H);

  // 大尺度纸面起伏：几团很淡的鼓包/暗角，避免"平板色"。
  const fields = [
    {x: 430, y: 250, r: 620, c: 'rgba(255,250,238,0.20)'},
    {x: 1180, y: 220, r: 560, c: 'rgba(255,247,231,0.12)'},
    {x: 320, y: 880, r: 560, c: 'rgba(206,186,152,0.10)'},
    {x: 1240, y: 860, r: 640, c: 'rgba(198,176,140,0.12)'},
    {x: 760, y: 520, r: 520, c: 'rgba(255,250,236,0.10)'},
  ];
  for (const f of fields) {
    const rad = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    rad.addColorStop(0, f.c);
    rad.addColorStop(0.6, 'rgba(255,250,238,0.03)');
    rad.addColorStop(1, 'rgba(255,250,238,0)');
    g.fillStyle = rad;
    g.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
}

function paintLaid(g) {
  // 帘纹：手工纸漉纸时竹帘留下的细横纹，间距 4.2 单位（≈3.9 px @1080p）。
  const rng = makePrng(SEED.laid);
  g.save();
  g.strokeStyle = PAPER.fiber;
  g.lineCap = 'round';
  for (let y = 3; y < H; y += 4.2) {
    const a = 0.022 + 0.030 * rng();
    const w = 0.35 + 0.45 * rng();
    g.globalAlpha = a;
    g.lineWidth = w;
    g.beginPath();
    // 每一根都不是完全直的：沿 x 有 0.2–0.8 单位的漂移。
    const drift = (rng() - 0.5) * 1.2;
    const phase = rng() * TAU;
    g.moveTo(0, y + drift);
    for (let x = 0; x <= W; x += 60) {
      g.lineTo(x, y + drift + Math.sin(x / 130 + phase) * 0.45);
    }
    g.stroke();
  }
  g.restore();

  // 链线：约每 118 单位一根竖线，略粗、略深，带轻微弯曲。
  const rng2 = makePrng(SEED.chain);
  for (let x = 58; x < W; x += 118) {
    const a = 0.040 + 0.022 * rng2();
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = WARMGREY;
    g.lineWidth = 0.55 + 0.35 * rng2();
    g.beginPath();
    const ph = rng2() * TAU;
    const drift = (rng2() - 0.5) * 2.2;
    g.moveTo(x + drift, -10);
    for (let y = 0; y <= H; y += 70) {
      g.lineTo(x + drift + Math.sin(y / 210 + ph) * 0.9, y);
    }
    g.stroke();
    g.restore();
    // 链线两侧各一条极淡的高光/阴影，做出压痕感。
    g.save();
    g.globalAlpha = 0.05;
    g.strokeStyle = '#FFF9EC';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x + drift - 1.2, 0);
    g.lineTo(x + drift - 1.2, H);
    g.stroke();
    g.restore();
  }
}

const WARMGREY = '#8C7A60';

function paintFibers(g) {
  const rng = makePrng(SEED.fiber);
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < 760; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const a = 0.020 + rng() * 0.05;
    const len = 1.4 + rng() * 5.2;
    const ang = rng() * TAU;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    g.globalAlpha = a;
    g.strokeStyle = rng() < 0.6 ? PAPER.fiber : '#FFF6E4';
    g.lineWidth = 0.3 + rng() * 0.45;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.5 - dy * 0.22, y + dy * 0.5 + dx * 0.22, x + dx, y + dy);
    g.stroke();
  }
  g.restore();
}

function paintStain(g) {
  // 右下角一大片茶渍：只有 2–3% 的浓度，靠"潮线"（边缘略深）显形。
  const rng = makePrng(SEED.stain);
  const cx = 1270;
  const cy = 790;
  g.save();
  g.globalAlpha = 0.055;
  g.fillStyle = PAPER.stain;
  g.beginPath();
  const n = 46;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = 175 + Math.sin(a * 3.1 + 0.6) * 42 + Math.sin(a * 7.3) * 16 + (rng() - 0.5) * 10;
    const x = cx + Math.cos(a) * r * 1.35;
    const y = cy + Math.sin(a) * r * 0.78;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.restore();
  g.save();
  g.globalAlpha = 0.045;
  g.strokeStyle = PAPER.stain;
  g.lineWidth = 2.4;
  g.stroke();
  g.restore();
  // 内圈第二道潮线（不闭合，更像渗开）。
  g.save();
  g.globalAlpha = 0.03;
  g.strokeStyle = PAPER.stain;
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = 138 + Math.sin(a * 2.7 + 2.1) * 28;
    const x = cx + Math.cos(a) * r * 1.3;
    const y = cy + Math.sin(a) * r * 0.74;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

function foxSpot(g, cx, cy, r, seed) {
  const rng = makePrng(seed);
  const blobs = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < blobs; i++) {
    const a = rng() * TAU;
    const d = rng() * r * 0.55;
    const rr = r * (0.35 + rng() * 0.62);
    softBlob(
      g,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d,
      rr,
      rr * (0.7 + rng() * 0.5),
      rng() * TAU,
      PAPER.fox,
      0.028 + rng() * 0.04,
      'multiply',
    );
  }
  // 中心一点更深的锈色
  dot(g, cx + hashSigned(seed + '/c', 1, 1) * r * 0.2, cy + hashSigned(seed + '/c', 1, 2) * r * 0.2,
    Math.max(0.4, r * 0.13), PAPER.foxDeep, 0.05, 'multiply');
  // 霉斑外圈极淡的晕
  ring(g, cx, cy, r * 1.05, 0.9, PAPER.fox, 0.02, 'multiply');
  if (r > 9) {
    for (let i = 0; i < 2; i++) {
      dot(g,
        cx + hashSigned(seed + '/sp', i, 3) * r * 1.1,
        cy + hashSigned(seed + '/sp', i, 4) * r * 0.9,
        Math.max(0.3, r * (0.05 + rng() * 0.06)), PAPER.foxDeep, 0.06, 'multiply');
    }
  }
}

function paintFoxing(g) {
  const rng = makePrng(SEED.foxing);
  // 靠边更多、中间少量；避开图注正文（y 890–1000 少量、很小）。
  const spots = [
    [88, 118, 16], [214, 62, 10], [470, 96, 7], [720, 74, 9], [1120, 66, 12],
    [1362, 118, 19], [1440, 286, 13], [1408, 420, 8], [1424, 690, 14],
    [1398, 862, 11], [1290, 966, 8], [1082, 978, 6], [860, 986, 5],
    [604, 972, 7], [430, 958, 5], [148, 982, 9], [60, 860, 12],
    [44, 620, 9], [58, 402, 13], [78, 286, 7], [330, 986, 4],
    [1010, 90, 6], [1244, 54, 7], [286, 158, 5], [960, 152, 4],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [x, y, r] = spots[i];
    foxSpot(g, x + (rng() - 0.5) * 8, y + (rng() - 0.5) * 8, r, SEED.foxing + '/' + i);
  }
}

function paintEdges(g) {
  // 左侧装订沟：书页被压进书脊的软阴影。
  const left = g.createLinearGradient(0, 0, 62, 0);
  left.addColorStop(0, rgba(PAPER.gutter, 0.30));
  left.addColorStop(0.55, rgba(PAPER.gutter, 0.10));
  left.addColorStop(1, rgba(PAPER.gutter, 0));
  g.fillStyle = left;
  g.fillRect(0, 0, 62, H);

  // 右侧纸边卷曲：略深，和右侧的 S01 岩壁形成一道"页边"。
  const right = g.createLinearGradient(W, 0, W - 74, 0);
  right.addColorStop(0, rgba('#6B5638', 0.30));
  right.addColorStop(0.4, rgba('#6B5638', 0.10));
  right.addColorStop(1, rgba('#6B5638', 0));
  g.fillStyle = right;
  g.fillRect(W - 74, 0, 74, H);

  // 上下纸边：上边略压、下边更沉（桌面投影）。
  const top = g.createLinearGradient(0, 0, 0, 46);
  top.addColorStop(0, rgba('#6B5638', 0.16));
  top.addColorStop(1, rgba('#6B5638', 0));
  g.fillStyle = top;
  g.fillRect(0, 0, W, 46);

  const bottom = g.createLinearGradient(0, H, 0, H - 70);
  bottom.addColorStop(0, rgba('#5C4527', 0.26));
  bottom.addColorStop(0.45, rgba('#5C4527', 0.07));
  bottom.addColorStop(1, rgba('#5C4527', 0));
  g.fillStyle = bottom;
  g.fillRect(0, H - 70, W, 70);

  // 左上受光的纸角：一层很薄的高光。
  const corner = g.createRadialGradient(120, 60, 0, 120, 60, 520);
  corner.addColorStop(0, 'rgba(255,252,242,0.22)');
  corner.addColorStop(0.55, 'rgba(255,250,236,0.06)');
  corner.addColorStop(1, 'rgba(255,250,236,0)');
  g.fillStyle = corner;
  g.fillRect(0, 0, 640, 580);
}

function paintGrain(g) {
  if (typeof g.getImageData !== 'function' || typeof g.putImageData !== 'function') return false;
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = toothAt(x + 17, y + 31) - 0.5;
      const low = lowAt(x / W, v) - 0.5;
      const k = 1 + (n * 0.62 + low * 0.38) * 0.038;
      d[i] = Math.max(0, Math.min(255, d[i] * k));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * k));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * k));
    }
  }
  g.putImageData(img, 0, 0);
  return true;
}

/** The whole static sheet. Called once per plate cache (or per draw in Node). */
export function paintPaper(g) {
  paintBase(g);
  paintLaid(g);
  paintFibers(g);
  paintStain(g);
  paintFoxing(g);
  paintEdges(g);
  paintGrain(g);
  return 'paper';
}

export default paintPaper;
export {W as PAPER_WIDTH, H as PAPER_HEIGHT};
