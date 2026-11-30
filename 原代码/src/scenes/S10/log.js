// S10 · gedebog（香蕉木假茎底座）与前景蜡染布边。
//
// 香蕉木的顶缘就是 840 地线：车轮压在这条木头上，左右 120 单位接缝区严格 840/0。
// 木头下面 966–1000 是蜡染布边（前景），给画面一个 Javanese 的收口。
import {hashUnit} from '../../kit/prng.js';
import {
  C, H, LOG, SEED, TAU, W, clamp01, lerp, rgba,
} from './palette.js';
import {dots, hole, tracePoly} from './fx.js';

function drawFibers(g) {
  const groups = [
    {color: rgba(C.clothShade, 0.30), w: 1.0, n: 38, seed: 1},
    {color: rgba(C.goldDeep, 0.16), w: 0.7, n: 30, seed: 2},
    {color: rgba(C.leather0, 0.38), w: 0.8, n: 28, seed: 3},
  ];
  for (const grp of groups) {
    g.save();
    g.strokeStyle = grp.color;
    g.lineWidth = grp.w;
    g.beginPath();
    for (let i = 0; i < grp.n; i++) {
      const x = -10 + hashUnit(SEED.fiber, i, grp.seed) * (W + 20);
      const drift = (hashUnit(SEED.fiber, i, grp.seed + 10) - 0.5) * 14;
      const y0 = LOG.top + 8 + hashUnit(SEED.fiber, i, grp.seed + 20) * 12;
      const y1 = LOG.bottom - 18;
      g.moveTo(x, y0);
      g.bezierCurveTo(x + drift * 0.35, y0 + 30, x + drift, y1 - 36, x + drift * 1.4, y1);
    }
    g.stroke();
    g.restore();
  }
}

function drawSheathBands(g) {
  const bands = [872, 900, 928, 956];
  for (let bi = 0; bi < bands.length; bi++) {
    const y = bands[bi];
    g.save();
    // 叶鞘的暗边
    g.strokeStyle = rgba(C.leather0, 0.45 + bi * 0.04);
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(-10, y);
    g.quadraticCurveTo(W * 0.3, y - 3.5, W * 0.55, y + 1);
    g.quadraticCurveTo(W * 0.82, y + 4, W + 10, y + 0.5);
    g.stroke();
    // 叶鞘亮边
    g.strokeStyle = rgba(C.amberPale, 0.12);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-10, y - 2.2);
    g.quadraticCurveTo(W * 0.3, y - 5.6, W * 0.55, y - 1.2);
    g.quadraticCurveTo(W * 0.82, y + 1.8, W + 10, y - 1.8);
    g.stroke();
    g.restore();
  }
}

function drawLogEyes(g) {
  for (let i = 0; i < 7; i++) {
    const x = 60 + hashUnit(SEED.eye, i, 1) * 1380;
    const y = 872 + hashUnit(SEED.eye, i, 2) * 82;
    const rx = 2.4 + hashUnit(SEED.eye, i, 3) * 3.2;
    const ry = rx * (0.7 + hashUnit(SEED.eye, i, 4) * 0.5);
    g.save();
    g.fillStyle = rgba(C.leather0, 0.55);
    g.beginPath();
    g.ellipse(x, y, rx, ry, hashUnit(SEED.eye, i, 5) * 0.9, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.clothShade, 0.35);
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = rgba(C.amberPale, 0.16);
    g.beginPath();
    g.ellipse(x, y, rx * 1.5, ry * 1.55, 0, 0, TAU);
    g.stroke();
    g.restore();
  }
}

export function drawLog(g, ctx, q) {
  const t = Number.isFinite(q) ? q : 0;
  g.save();
  // 木体
  const grad = g.createLinearGradient(0, LOG.top, 0, LOG.bottom);
  grad.addColorStop(0, '#5A3520');
  grad.addColorStop(0.12, '#4A2A16');
  grad.addColorStop(0.55, '#321B0E');
  grad.addColorStop(1, '#190C06');
  g.fillStyle = grad;
  g.fillRect(-12, LOG.top, W + 24, LOG.bottom - LOG.top);
  // 顶缘：被灯照亮的一条窄边
  const topGrad = g.createLinearGradient(0, LOG.top - 2, 0, LOG.top + 12);
  topGrad.addColorStop(0, rgba(C.amberPale, 0.36));
  topGrad.addColorStop(0.25, rgba(C.amber, 0.22));
  topGrad.addColorStop(1, 'rgba(70,36,15,0)');
  g.fillStyle = topGrad;
  g.fillRect(-12, LOG.top - 2, W + 24, 15);
  g.strokeStyle = rgba(C.gold, 0.56);
  g.lineWidth = 1.15;
  g.beginPath();
  g.moveTo(-12, LOG.top + 0.5);
  g.lineTo(W + 12, LOG.top + 0.5);
  g.stroke();
  g.strokeStyle = rgba(C.leather0, 0.85);
  g.lineWidth = 2.1;
  g.beginPath();
  g.moveTo(-12, LOG.top + 3.4);
  g.lineTo(W + 12, LOG.top + 3.4);
  g.stroke();
  // 木纹高光
  g.strokeStyle = rgba(C.amberPale, 0.10);
  g.lineWidth = 0.7;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const y = LOG.top + 16 + i * 14;
    g.moveTo(-4, y);
    g.quadraticCurveTo(W * 0.5, y + 2.4, W + 4, y - 1.2);
  }
  g.stroke();
  g.restore();

  drawSheathBands(g);
  drawFibers(g);
  drawLogEyes(g);

  // 顶缘的几个深色木结（不是操纵杆孔，避免与移动的杆对不上）
  for (const x of [318, 764, 1212]) {
    g.save();
    g.fillStyle = rgba(C.leather0, 0.55);
    g.beginPath();
    g.ellipse(x, LOG.top + 9, 9, 3.0, 0.05, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.goldDeep, 0.22);
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }

  // 几道纵向裂口：亮边 + 暗芯，读得出香蕉木的纤维
  for (let i = 0; i < 4; i++) {
    const x = 180 + hashUnit(SEED.fiber, i, 41) * 1140;
    const y0 = LOG.top + 18 + hashUnit(SEED.fiber, i, 42) * 22;
    const y1 = LOG.bottom - 30 - hashUnit(SEED.fiber, i, 43) * 40;
    g.save();
    g.strokeStyle = rgba(C.leather0, 0.55);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + 5, (y0 + y1) / 2, x + 2, y1);
    g.stroke();
    g.strokeStyle = rgba(C.amberPale, 0.16);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x - 1.6, y0);
    g.quadraticCurveTo(x + 3.4, (y0 + y1) / 2, x + 0.4, y1);
    g.stroke();
    g.restore();
  }

  // 灯的暖斑落在木头顶缘
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.10 + 0.02 * Math.sin(t * 1.7);
  g.fillStyle = C.amberHot;
  g.beginPath();
  g.ellipse(750, LOG.top + 18, 280, 26, 0, 0, TAU);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// 前景蜡染布边
// ---------------------------------------------------------------------------

function drawParang(g) {
  g.save();
  g.strokeStyle = rgba(C.batikGold, 0.34);
  g.lineWidth = 1.1;
  g.lineCap = 'round';
  g.beginPath();
  for (let row = 0; row < 2; row++) {
    const y0 = 973 + row * 15;
    for (let x = -30 + row * 23; x < W + 40; x += 48) {
      g.moveTo(x, y0 + 5);
      g.quadraticCurveTo(x + 10, y0 - 6, x + 20, y0 + 2);
      g.quadraticCurveTo(x + 30, y0 + 9, x + 38, y0 - 2);
    }
  }
  g.stroke();
  g.fillStyle = rgba(C.batikGold, 0.30);
  g.beginPath();
  for (let x = 12; x < W; x += 48) {
    for (let row = 0; row < 2; row++) {
      const y = 986 + row * 8;
      g.moveTo(x + 1.8, y);
      g.arc(x, y, 1.8, 0, TAU);
    }
  }
  g.fill();
  g.restore();
}

export function drawBatik(g, ctx, q) {
  g.save();
  const grad = g.createLinearGradient(0, LOG.batikTop, 0, LOG.batikBottom);
  grad.addColorStop(0, C.batik);
  grad.addColorStop(0.55, C.batikDeep);
  grad.addColorStop(1, '#080A10');
  g.fillStyle = grad;
  g.fillRect(0, LOG.batikTop, W, LOG.batikBottom - LOG.batikTop);
  // 顶边金线 + 暗线
  g.strokeStyle = rgba(C.batikGold, 0.65);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(0, LOG.batikTop + 0.5);
  g.lineTo(W, LOG.batikTop + 0.5);
  g.stroke();
  g.strokeStyle = rgba(C.leather0, 0.8);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, LOG.batikTop + 3);
  g.lineTo(W, LOG.batikTop + 3);
  g.stroke();
  g.restore();

  drawParang(g);

  // 底边流苏
  g.save();
  g.strokeStyle = rgba(C.batikGold, 0.22);
  g.lineWidth = 0.8;
  g.beginPath();
  for (let x = 6; x < W; x += 12) {
    g.moveTo(x, 996);
    g.lineTo(x + 1.5, 1000);
  }
  g.stroke();
  g.restore();
}

export {drawParang};
