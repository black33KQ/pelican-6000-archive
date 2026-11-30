// S10 · 舞台上的配角：两片香蕉叶 + 两位 Punokawan 皮影（Semar / Petruk）。
//
// 它们在中景偏下，左右各一，给空荡的 kelir 一个"整台戏"的层次；
// 颜色比主角暗、比幕布重，不抢鹈鹕。动作只读抽帧时间，幅度很小。
import {hashUnit} from '../../kit/prng.js';
import {
  C, TAU, clamp01, lerp, rgba,
} from './palette.js';
import {bambooRod, hole, leafPath, pin, traceSmooth} from './fx.js';

function beatSway(q, phase) {
  const t = Number.isFinite(q) ? q : 0;
  return Math.sin(t * 2.2 + phase) * 1.4 + Math.sin(t * 4.4 + phase * 1.7) * 0.5;
}

// ---------------------------------------------------------------------------
// 香蕉叶（舞台前景的两丛暗绿皮革）
// ---------------------------------------------------------------------------

function drawLeafCluster(g, x, dir, q) {
  const sway = Math.sin((Number.isFinite(q) ? q : 0) * 0.9 + x) * 1.6;
  const specs = [
    {dx: 48, y: 660, w: 46, a: -0.2},
    {dx: 76, y: 616, w: 56, a: -0.42},
    {dx: 88, y: 700, w: 42, a: 0.12},
    {dx: 60, y: 760, w: 48, a: 0.38},
  ];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const base = {x: x, y: 846};
    const tip = {x: x + dir * (s.dx + sway * 0.4), y: s.y};
    const ctrl = {
      x: x + dir * (s.dx * 0.45 + 8 + sway * 0.2),
      y: s.y + 34 + i * 3,
    };
    leafPath(g, base, ctrl, tip, s.w);
    g.fillStyle = rgba(i % 2 ? C.oliveDeep : C.olive, 0.9);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.26);
    g.lineWidth = 0.7;
    g.stroke();
    // 主脉
    g.save();
    g.strokeStyle = rgba(C.oliveLight, 0.7);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(base.x, base.y - 4);
    g.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
    g.stroke();
    g.restore();
    // 叶裂
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const px = (1 - t) * (1 - t) * base.x + 2 * (1 - t) * t * ctrl.x + t * t * tip.x;
      const py = (1 - t) * (1 - t) * base.y + 2 * (1 - t) * t * ctrl.y + t * t * tip.y;
      g.save();
      g.strokeStyle = rgba(C.leather0, 0.55);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + dir * 9, py - 4);
      g.stroke();
      g.restore();
    }
  }
}

export function drawStageFlora(g, ctx, q) {
  drawLeafCluster(g, 238, -1, q);
  drawLeafCluster(g, 1262, 1, q);
}

// ---------------------------------------------------------------------------
// 小皮影：Semar（圆肚、顶髻、扇子）
// ---------------------------------------------------------------------------

function drawSemar(g, x, base, q) {
  const bob = beatSway(q, 0.4);
  const y = base + bob;
  const alpha = 0.88;
  bambooRod(g, {x: x + 9, y: y - 120}, {x: x + 12, y: base + 15}, 2, 1.8, alpha);
  g.save();
  g.globalAlpha = alpha;

  // 纱笼
  g.beginPath();
  g.moveTo(x - 30, y);
  g.quadraticCurveTo(x - 24, y - 44, x - 18, y - 72);
  g.lineTo(x + 18, y - 72);
  g.quadraticCurveTo(x + 24, y - 44, x + 30, y);
  g.closePath();
  g.fillStyle = rgba(C.indigoDeep, 0.92);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.42);
  g.lineWidth = 0.8;
  g.stroke();
  // 纱笼上的金色小点
  g.fillStyle = rgba(C.batikGold, 0.55);
  g.beginPath();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const dx = -20 + i * 12 + (row % 2) * 4;
      const dy = y - 12 - row * 17;
      g.moveTo(x + dx + 1.3, dy);
      g.arc(x + dx, dy, 1.3, 0, TAU);
    }
  }
  g.fill();

  // 大肚子
  g.beginPath();
  g.ellipse(x, y - 84, 28, 31, 0, 0, TAU);
  g.fillStyle = rgba(C.leather2, 0.96);
  g.fill();
  g.save();
  g.beginPath();
  g.ellipse(x, y - 84, 28, 31, 0, 0, TAU);
  g.clip();
  g.fillStyle = rgba(C.amber, 0.28);
  g.fillRect(x - 30, y - 116, 60, 62);
  g.restore();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 1.8;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.8;
  g.stroke();
  hole(g, x - 8, y - 94, 2.0, 1.2, 0.2, 0.55);
  hole(g, x + 6, y - 76, 1.6, 1.0, -0.1, 0.5);
  hole(g, x - 2, y - 66, 1.2, 2.2, 0.3, 0.45);

  // 胸/肩
  g.beginPath();
  g.moveTo(x - 16, y - 108);
  g.lineTo(x - 10, y - 126);
  g.lineTo(x + 10, y - 126);
  g.lineTo(x + 16, y - 108);
  g.closePath();
  g.fillStyle = rgba(C.leather1, 0.96);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.42);
  g.lineWidth = 0.7;
  g.stroke();

  // 手臂：一只垂在身侧，一只举扇
  g.strokeStyle = rgba(C.leather1, 0.96);
  g.lineWidth = 7.0;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 14, y - 118);
  g.quadraticCurveTo(x - 30, y - 100, x - 28, y - 76);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.32);
  g.lineWidth = 0.6;
  g.stroke();
  const armA = 0.08 * Math.sin((Number.isFinite(q) ? q : 0) * 2.2 + 0.4);
  g.save();
  g.translate(x + 14, y - 120);
  g.rotate(-0.4 + armA);
  g.strokeStyle = rgba(C.leather1, 0.96);
  g.lineWidth = 7.0;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(16, -6, 26, -24);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.3);
  g.lineWidth = 0.6;
  g.stroke();
  // 扇子
  g.save();
  g.translate(26, -24);
  g.rotate(-0.3);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(18, -16, 30, -4);
  g.quadraticCurveTo(18, 10, 0, 0);
  g.fillStyle = rgba(C.leather0, 0.7);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.4);
  g.lineWidth = 0.7;
  g.stroke();
  g.restore();
  g.restore();

  // 头：圆脸 + 顶髻 + 宽鼻 + 眼孔
  g.beginPath();
  g.ellipse(x, y - 144, 17, 19, 0, 0, TAU);
  g.fillStyle = rgba(C.leather2, 0.98);
  g.fill();
  g.save();
  g.beginPath();
  g.ellipse(x, y - 144, 17, 19, 0, 0, TAU);
  g.clip();
  g.fillStyle = rgba(C.amber, 0.32);
  g.fillRect(x - 18, y - 164, 36, 40);
  g.restore();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 1.6;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.8;
  g.stroke();
  // 顶髻
  g.fillStyle = rgba(C.leather0, 0.92);
  g.beginPath();
  g.ellipse(x, y - 166, 8, 9, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.4);
  g.lineWidth = 0.6;
  g.stroke();
  // 宽鼻
  g.beginPath();
  g.moveTo(x - 3, y - 146);
  g.quadraticCurveTo(x + 6, y - 141, x + 2, y - 134);
  g.quadraticCurveTo(x - 4, y - 132, x - 6, y - 138);
  g.fillStyle = rgba(C.leather0, 0.55);
  g.fill();
  // 眼孔 + 嘴
  hole(g, x + 5, y - 149, 1.4, 1.0, 0.2, 0.75);
  hole(g, x - 6, y - 148, 1.1, 0.9, -0.2, 0.65);
  g.strokeStyle = rgba(C.leather0, 0.65);
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(x - 8, y - 137);
  g.quadraticCurveTo(x, y - 133, x + 8, y - 137);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// 小皮影：Petruk（瘦长、长鼻、尖帽、小锣）
// ---------------------------------------------------------------------------

function drawPetruk(g, x, base, q) {
  const bob = beatSway(q, 2.1);
  const y = base + bob;
  const alpha = 0.86;
  bambooRod(g, {x: x - 10, y: y - 145}, {x: x - 8, y: base + 15}, -2, 1.8, alpha);
  g.save();
  g.globalAlpha = alpha;

  // 细长的腿/纱笼
  g.beginPath();
  g.moveTo(x - 16, y);
  g.lineTo(x - 12, y - 74);
  g.lineTo(x + 12, y - 74);
  g.lineTo(x + 16, y);
  g.closePath();
  g.fillStyle = rgba(C.indigo, 0.9);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.4);
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = rgba(C.batikGold, 0.5);
  g.beginPath();
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3; i++) {
      const dx = -9 + i * 9 + row * 3;
      const dy = y - 10 - row * 16;
      g.moveTo(x + dx + 1.1, dy);
      g.arc(x + dx, dy, 1.1, 0, TAU);
    }
  }
  g.fill();

  // 瘦身体
  g.beginPath();
  g.moveTo(x - 13, y - 72);
  g.quadraticCurveTo(x - 15, y - 108, x - 10, y - 132);
  g.lineTo(x + 10, y - 132);
  g.quadraticCurveTo(x + 15, y - 108, x + 13, y - 72);
  g.closePath();
  g.fillStyle = rgba(C.leather2, 0.96);
  g.fill();
  g.save();
  g.beginPath();
  g.moveTo(x - 13, y - 72);
  g.quadraticCurveTo(x - 15, y - 108, x - 10, y - 132);
  g.lineTo(x + 10, y - 132);
  g.quadraticCurveTo(x + 15, y - 108, x + 13, y - 72);
  g.closePath();
  g.clip();
  g.fillStyle = rgba(C.amber, 0.24);
  g.fillRect(x - 16, y - 134, 32, 66);
  g.restore();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 1.6;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.5);
  g.lineWidth = 0.7;
  g.stroke();
  for (const hy of [-100, -86]) hole(g, x, hy, 1.4, 1.0, 0, 0.5);

  // 长手臂 + 小锣
  const arm = 0.1 * Math.sin((Number.isFinite(q) ? q : 0) * 2.2 + 2.1);
  g.strokeStyle = rgba(C.leather1, 0.96);
  g.lineWidth = 5.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 10, y - 120);
  g.quadraticCurveTo(x + 26, y - 116, x + 34, y - 96 + arm * 18);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.3);
  g.lineWidth = 0.6;
  g.stroke();
  // 小锣
  g.save();
  g.translate(x + 34, y - 96 + arm * 18);
  g.fillStyle = rgba(C.goldDeep, 0.9);
  g.beginPath();
  g.arc(0, 0, 7.5, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.goldPale, 0.8);
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = rgba(C.leather0, 0.6);
  g.beginPath();
  g.arc(0, 0, 2.2, 0, TAU);
  g.fill();
  g.restore();
  // 另一只手
  g.strokeStyle = rgba(C.leather1, 0.9);
  g.lineWidth = 5.0;
  g.beginPath();
  g.moveTo(x - 10, y - 120);
  g.quadraticCurveTo(x - 24, y - 104, x - 22, y - 82);
  g.stroke();

  // 头：长脸 + 长鼻 + 尖帽
  g.beginPath();
  g.ellipse(x, y - 146, 13, 18, 0.05, 0, TAU);
  g.fillStyle = rgba(C.leather2, 0.98);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 1.5;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.7;
  g.stroke();
  // 长鼻
  g.beginPath();
  g.moveTo(x - 2, y - 150);
  g.quadraticCurveTo(x + 26, y - 146, x + 32, y - 138);
  g.quadraticCurveTo(x + 20, y - 138, x + 2, y - 141);
  g.fillStyle = rgba(C.leather2, 0.96);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.85);
  g.lineWidth = 0.8;
  g.stroke();
  // 尖帽
  g.beginPath();
  g.moveTo(x - 14, y - 160);
  g.lineTo(x + 2, y - 190);
  g.lineTo(x + 14, y - 160);
  g.closePath();
  g.fillStyle = rgba(C.leather0, 0.9);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.4);
  g.lineWidth = 0.6;
  g.stroke();
  hole(g, x + 2, y - 146, 1.2, 1.0, 0, 0.65);
  g.restore();
}

export function drawChorus(g, ctx, q) {
  drawSemar(g, 318, 840, q);
  drawPetruk(g, 1176, 840, q);
}

export {drawSemar, drawPetruk};
