// S10 · Gunungan / Kayon（生命之树山徽）。
//
// 山徽立在香蕉木上，基座 840，顶 470 单位高。第 2–3 小节从正中裂开成两扇门，
// 露出灯柱；骑手在第 3 小节强拍（localT 4.0）正好穿过门中央。
//
// 皮革画法：深色外板 + 发光窗 + 暗色树/山/门 + 边框透光孔 + 金线。
import {hashUnit} from '../../kit/prng.js';
import {
  C, GROUND, PORTAL, SEED, TAU, clamp01, lerp, mix, rgba,
} from './palette.js';
import {portalAngle, portalOpen, qOf} from './motion.js';
import {
  glow, hole, leafPath, pin, scroll, tracePoly, traceSmooth,
} from './fx.js';

const HALF = [
  {x: -150, y: 0},
  {x: -176, y: -42},
  {x: -168, y: -92},
  {x: -146, y: -142},
  {x: -152, y: -198},
  {x: -126, y: -250},
  {x: -108, y: -306},
  {x: -78, y: -356},
  {x: -46, y: -410},
  {x: -18, y: -448},
  {x: 0, y: -470},
];
const OUTER = HALF.concat(HALF.slice(0, -1).reverse().map((p) => ({x: -p.x, y: p.y})));

const WIN_HALF = [
  {x: -104, y: -44},
  {x: -108, y: -96},
  {x: -92, y: -150},
  {x: -78, y: -208},
  {x: -56, y: -268},
  {x: -38, y: -326},
  {x: -18, y: -372},
  {x: 0, y: -398},
];
const WINDOW = WIN_HALF.concat(WIN_HALF.slice(0, -1).reverse().map((p) => ({x: -p.x, y: p.y})));

function mirrorHalf(pts) {
  return pts.concat(pts.slice(0, -1).reverse().map((p) => ({x: -p.x, y: p.y})));
}

function pointAlong(pts, t) {
  const u = clamp01(t) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(u));
  const f = u - i;
  return {x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f)};
}

function drawShadow(g) {
  g.save();
  g.translate(5, 7);
  traceSmooth(g, OUTER, true);
  g.fillStyle = rgba(C.shadow, 0.30);
  g.shadowColor = rgba(C.shadow, 0.40);
  g.shadowBlur = 14;
  g.fill();
  g.restore();
}

function drawOuter(g) {
  traceSmooth(g, OUTER, true);
  const grad = g.createLinearGradient(0, -470, 0, 0);
  grad.addColorStop(0, '#1A0C06');
  grad.addColorStop(0.35, '#2A1409');
  grad.addColorStop(0.72, '#34190C');
  grad.addColorStop(1, '#1C0D06');
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 2.0;
  g.stroke();

  // 外缘金线：上缘更亮，像被灯从背后描了一道。
  g.save();
  g.strokeStyle = rgba(C.gold, 0.78);
  g.lineWidth = 1.5;
  g.stroke();
  g.globalAlpha = 0.35;
  g.strokeStyle = rgba(C.amberPale, 0.8);
  g.lineWidth = 0.6;
  g.stroke();
  g.restore();
}

function drawWindow(g, t) {
  traceSmooth(g, WINDOW, true);
  const grad = g.createLinearGradient(0, -400, 0, -20);
  grad.addColorStop(0, rgba(C.clothHot, 0.72));
  grad.addColorStop(0.38, rgba(C.clothLight, 0.68));
  grad.addColorStop(0.78, rgba(C.amberPale, 0.60));
  grad.addColorStop(1, rgba(C.amberHot, 0.55));
  g.fillStyle = grad;
  g.fill();
  // 窗面织纹：几条很淡的横线，让它像"布"而不是白纸。
  g.save();
  traceSmooth(g, WINDOW, true);
  g.clip();
  g.strokeStyle = rgba(C.clothDeep, 0.11);
  g.lineWidth = 0.6;
  g.beginPath();
  for (let i = 0; i < 13; i++) {
    const y = -46 - i * 27;
    g.moveTo(-110, y);
    g.lineTo(110, y + 0.8);
  }
  g.stroke();
  // 灯芯方向的暖斑
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.18 + 0.05 * Math.sin(t * 1.3);
  g.fillStyle = C.clothHot;
  g.beginPath();
  g.ellipse(0, -290, 70, 120, 0, 0, TAU);
  g.fill();
  g.restore();

  // 窗的皮革厚度：外深、内金。
  traceSmooth(g, WINDOW, true);
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 4.6;
  g.stroke();
  g.strokeStyle = rgba(C.goldPale, 0.72);
  g.lineWidth = 1.3;
  g.stroke();
}

function drawCanopyMass(g) {
  // 树冠：一个对称的波浪形叶云，内部是规则排列的透光叶孔。
  // 规则图案（而不是随机点）是 Gunungan 的"雕花"感来源。
  const pts = [
    {x: 0, y: -382},
    {x: -30, y: -376},
    {x: -58, y: -360},
    {x: -80, y: -338},
    {x: -96, y: -310},
    {x: -104, y: -278},
    {x: -100, y: -244},
    {x: -88, y: -214},
    {x: -70, y: -196},
    {x: -50, y: -188},
    {x: -28, y: -194},
    {x: 0, y: -184},
    {x: 28, y: -194},
    {x: 50, y: -188},
    {x: 70, y: -196},
    {x: 88, y: -214},
    {x: 100, y: -244},
    {x: 104, y: -278},
    {x: 96, y: -310},
    {x: 80, y: -338},
    {x: 58, y: -360},
    {x: 30, y: -376},
  ];
  traceSmooth(g, pts, true);
  const grad = g.createLinearGradient(0, -385, 0, -185);
  grad.addColorStop(0, '#28140A');
  grad.addColorStop(0.45, '#32190C');
  grad.addColorStop(1, '#1E0E07');
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 2.4;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 1.2;
  g.stroke();

  // 内部规则叶孔：四排，中间大、两侧小；奇偶排错位。
  g.save();
  traceSmooth(g, pts, true);
  g.clip();
  const rows = [-340, -302, -264, -226];
  for (let ri = 0; ri < rows.length; ri++) {
    const y = rows[ri];
    const cols = ri % 2 === 0 ? [-72, -36, 0, 36, 72] : [-54, -18, 18, 54];
    for (let ci = 0; ci < cols.length; ci++) {
      const x = cols[ci];
      const ang = x * 0.004;
      hole(g, x, y, 2.0, 5.2, ang, 0.52);
      if (Math.abs(x) < 60) hole(g, x, y + 11, 1.0, 2.4, ang, 0.36);
    }
  }
  // 冠心的圆形透光章
  g.globalAlpha = 0.55;
  g.fillStyle = rgba(C.clothHot, 0.7);
  g.beginPath();
  g.arc(0, -322, 13, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.9;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * 15, -322 + Math.sin(a) * 15);
    g.lineTo(Math.cos(a) * 19, -322 + Math.sin(a) * 19);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.restore();

  // 冠缘的一圈透光孔
  for (let i = 0; i < 14; i++) {
    const f = i / 13;
    const a = Math.PI * (1.08 + f * 0.84);
    const x = Math.cos(a) * 93;
    const y = -300 + Math.sin(a) * 74;
    if (y < -380 || y > -190) continue;
    hole(g, x, y, 2.0, 3.8, a, 0.46);
  }

  // 冠内的放射金线：把叶云读成「树冠扇面」而不是一个黑球。
  g.save();
  g.strokeStyle = rgba(C.gold, 0.32);
  g.lineWidth = 0.9;
  for (const a of [-2.9, -2.55, -2.2, -1.85, -1.5, -1.64, -1.29, -0.94, -0.59, -0.24]) {
    g.beginPath();
    g.moveTo(0, -300);
    g.lineTo(Math.cos(a) * 94, -300 + Math.sin(a) * 76);
    g.stroke();
  }
  g.restore();

  // 冠底两条对称垂藤
  for (const side of [-1, 1]) {
    g.save();
    g.strokeStyle = rgba(C.leather0, 0.9);
    g.lineWidth = 2.0;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(side * 34, -190);
    g.quadraticCurveTo(side * 48, -160, side * 40, -126);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.32);
    g.lineWidth = 0.6;
    g.stroke();
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const x = side * (34 + 8 * t);
      const y = -190 + 64 * t;
      const aa = side > 0 ? -0.6 : -2.55;
      const tip = {x: x + Math.cos(aa) * 9, y: y + Math.sin(aa) * 9};
      const ctrl = {x: x + Math.cos(aa + 0.3) * 4.5, y: y + Math.sin(aa + 0.3) * 4.5};
      leafPath(g, {x, y}, ctrl, tip, 7);
      g.fillStyle = rgba(C.leather0, 0.9);
      g.fill();
      g.strokeStyle = rgba(C.gold, 0.3);
      g.lineWidth = 0.5;
      g.stroke();
    }
    g.restore();
  }
}

function drawTree(g) {
  // 山：窗底部的双层山脊
  g.save();
  g.beginPath();
  g.moveTo(-112, -40);
  g.quadraticCurveTo(-92, -66, -70, -48);
  g.quadraticCurveTo(-52, -84, -30, -56);
  g.quadraticCurveTo(-14, -78, 0, -50);
  g.quadraticCurveTo(16, -78, 34, -56);
  g.quadraticCurveTo(56, -86, 76, -48);
  g.quadraticCurveTo(96, -66, 112, -40);
  g.lineTo(112, -26);
  g.lineTo(-112, -26);
  g.closePath();
  g.fillStyle = rgba(C.leather0, 0.93);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.46);
  g.lineWidth = 0.9;
  g.stroke();
  g.restore();

  // 太阳/月亮：树后透出的圆盘
  g.save();
  const sunY = -298;
  const sunR = 56;
  g.fillStyle = rgba(C.clothHot, 0.32);
  g.beginPath();
  g.arc(0, sunY, sunR, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.38);
  g.lineWidth = 0.9;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.30);
  g.lineWidth = 0.7;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * (sunR + 2), sunY + Math.sin(a) * (sunR + 2));
    g.lineTo(Math.cos(a) * (sunR + 8), sunY + Math.sin(a) * (sunR + 8));
    g.stroke();
  }
  g.restore();

  // 叶云树冠（在枝干后面）
  drawCanopyMass(g);

  // 树干 + 根（在树冠前面，所以结构可见）
  g.save();
  g.beginPath();
  g.moveTo(-13, -36);
  g.quadraticCurveTo(-8, -150, -4, -260);
  g.lineTo(-2, -356);
  g.lineTo(2, -356);
  g.lineTo(4, -260);
  g.quadraticCurveTo(8, -150, 13, -36);
  g.closePath();
  g.fillStyle = rgba(C.leather0, 0.97);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 1.2;
  g.stroke();
  g.strokeStyle = rgba(C.goldPale, 0.45);
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(0, -38);
  g.lineTo(0, -350);
  g.stroke();
  // 根
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 3.6;
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 6, -40);
    g.quadraticCurveTo(side * 30, -34, side * 50, -24);
    g.stroke();
  }
  g.strokeStyle = rgba(C.gold, 0.28);
  g.lineWidth = 0.8;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 6, -40);
    g.quadraticCurveTo(side * 30, -34, side * 50, -24);
    g.stroke();
  }
  g.restore();

  // 三对对称卷枝：压在树冠上，金线让树的骨架读得出来。
  const branches = [
    {y: -132, out: 84, up: 36, curl: 1},
    {y: -204, out: 70, up: 40, curl: -1},
    {y: -272, out: 46, up: 32, curl: 1},
  ];
  for (let bi = 0; bi < branches.length; bi++) {
    const br = branches[bi];
    for (const side of [-1, 1]) {
      const tip = {x: side * br.out, y: br.y - br.up};
      g.save();
      g.strokeStyle = rgba(C.leather0, 0.98);
      g.lineWidth = 3.8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(side * 3, br.y);
      g.bezierCurveTo(side * br.out * 0.28, br.y - 6, side * br.out * 0.72, br.y - br.up * 0.8, tip.x, tip.y);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.66);
      g.lineWidth = 1.1;
      g.stroke();
      // 枝端卷草（3/4 圈）
      const spiralR = 7.5;
      const dir = side * br.curl;
      g.beginPath();
      for (let k = 0; k <= 18; k++) {
        const u = k / 18;
        const a = Math.PI * 1.2 * u * dir + (side > 0 ? 2.2 : 0.94);
        const r = spiralR * (1 - u * 0.75);
        const x = tip.x + Math.cos(a) * r;
        const y = tip.y + Math.sin(a) * r;
        if (k === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = rgba(C.leather0, 0.95);
      g.lineWidth = 2.4;
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.5);
      g.lineWidth = 0.7;
      g.stroke();
      // 一片大叶
      const la = side > 0 ? (bi % 2 ? -0.9 : -0.2) : (bi % 2 ? -2.2 : -2.9);
      const len = 20 + bi * 2;
      const base2 = {x: tip.x, y: tip.y};
      const tip2 = {x: tip.x + Math.cos(la) * len, y: tip.y + Math.sin(la) * len};
      const ctrl2 = {x: tip.x + Math.cos(la + 0.35) * len * 0.5, y: tip.y + Math.sin(la + 0.35) * len * 0.5};
      leafPath(g, base2, ctrl2, tip2, 13);
      g.fillStyle = rgba(C.leather0, 0.94);
      g.fill();
      g.strokeStyle = rgba(C.gold, 0.42);
      g.lineWidth = 0.7;
      g.stroke();
      hole(g, tip2.x, tip2.y, 1.0, 2.2, la, 0.5);
      g.restore();
    }
  }

  // 冠下的两对低枝：在明亮的窗户里形成树的"下半身"。
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const y = j === 0 ? -122 : -78;
      const out = j === 0 ? 66 : 52;
      const up = j === 0 ? 24 : 18;
      const tip = {x: side * out, y: y - up};
      g.save();
      g.strokeStyle = rgba(C.leather0, 0.94);
      g.lineWidth = j === 0 ? 3.2 : 2.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(side * 2, y);
      g.quadraticCurveTo(side * out * 0.55, y - 2, tip.x, tip.y);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.55);
      g.lineWidth = 0.9;
      g.stroke();
      // 枝端三片叶
      for (let k = 0; k < 3; k++) {
        const aa = (side > 0 ? -0.2 : -2.9) + (k - 1) * 0.55;
        const len = (16 + 5 * hashUnit(SEED.leaf, j * 7 + k, side > 0 ? 2 : 9)) * (j === 0 ? 1.0 : 0.85);
        const base2 = {x: tip.x, y: tip.y};
        const tip2 = {x: tip.x + Math.cos(aa) * len, y: tip.y + Math.sin(aa) * len};
        const ctrl2 = {x: tip.x + Math.cos(aa + 0.3) * len * 0.5, y: tip.y + Math.sin(aa + 0.3) * len * 0.5};
        leafPath(g, base2, ctrl2, tip2, 14);
        g.fillStyle = rgba(C.leather0, 0.94);
        g.fill();
        g.strokeStyle = rgba(C.gold, 0.38);
        g.lineWidth = 0.7;
        g.stroke();
        hole(g, tip2.x, tip2.y, 1.0, 2.0, aa, 0.48);
      }
      g.restore();
    }
  }

  // 顶部摩伽罗/鸟：山徽的经典顶端，站在树冠上方
  g.save();
  const birdY = -378;
  g.fillStyle = rgba(C.leather0, 0.95);
  g.beginPath();
  g.moveTo(0, birdY - 12);
  g.quadraticCurveTo(11, birdY - 11, 13, birdY - 2);
  g.quadraticCurveTo(5, birdY - 1, 3, birdY + 7);
  g.lineTo(-3, birdY + 7);
  g.quadraticCurveTo(-5, birdY - 1, -13, birdY - 2);
  g.quadraticCurveTo(-11, birdY - 11, 0, birdY - 12);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.8;
  g.stroke();
  g.beginPath();
  g.moveTo(-5, birdY - 1);
  g.quadraticCurveTo(-18, birdY - 8, -24, birdY + 1);
  g.quadraticCurveTo(-12, birdY + 3, -3, birdY + 6);
  g.moveTo(5, birdY - 1);
  g.quadraticCurveTo(18, birdY - 8, 24, birdY + 1);
  g.quadraticCurveTo(12, birdY + 3, 3, birdY + 6);
  g.fillStyle = rgba(C.leather0, 0.92);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.38);
  g.stroke();
  hole(g, 0, birdY - 6, 0.8, 0.8, 0, 0.55);
  g.restore();

  // 左侧山上的鹿
  g.save();
  g.translate(-72, -58);
  g.fillStyle = rgba(C.leather0, 0.93);
  g.beginPath();
  g.ellipse(0, 0, 13, 6, -0.12, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.93);
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  for (const x of [-8, -2, 6, 10]) {
    g.beginPath();
    g.moveTo(x, 4);
    g.lineTo(x - 1, 13);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(10, -2);
  g.lineTo(17, -13);
  g.stroke();
  g.beginPath();
  g.ellipse(18, -15, 3.8, 2.6, 0.2, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.9);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(16, -17);
  g.lineTo(14, -24);
  g.moveTo(18, -18);
  g.lineTo(20, -25);
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.4);
  g.lineWidth = 0.6;
  g.stroke();
  hole(g, 19, -15, 0.7, 0.7, 0, 0.55);
  g.restore();

  // 底部 candi 门
  g.save();
  const gy = -40;
  g.fillStyle = rgba(C.leather0, 0.97);
  g.fillRect(-34, gy - 6, 68, 6);
  g.fillRect(-28, gy - 14, 56, 8);
  g.fillRect(-21, gy - 34, 8, 20);
  g.fillRect(13, gy - 34, 8, 20);
  g.fillRect(-27, gy - 40, 54, 6);
  g.beginPath();
  g.moveTo(-18, gy - 6);
  g.lineTo(-18, gy - 28);
  g.quadraticCurveTo(0, gy - 38, 18, gy - 28);
  g.lineTo(18, gy - 6);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = rgba(C.clothHot, 0.82);
  g.beginPath();
  g.moveTo(-9, gy - 6);
  g.lineTo(-9, gy - 24);
  g.quadraticCurveTo(0, gy - 32, 9, gy - 24);
  g.lineTo(9, gy - 6);
  g.closePath();
  g.fill();
  g.restore();

  // 卷草云纹
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      scroll(g, side * (48 + k * 16), -430 + k * 22, 0.75, side, C.gold, 0.30, 0.85);
    }
  }
}

function drawBorderHoles(g) {
  const leftEdge = HALF;
  for (let i = 0; i < 10; i++) {
    const f = 0.08 + i * 0.092;
    const p = pointAlong(leftEdge, f);
    const inward = p.x + 15;
    hole(g, inward, p.y + 2, 2.3, 3.6, -0.15, 0.62);
    hole(g, -inward, p.y + 2, 2.3, 3.6, 0.15, 0.62);
  }
  // 沿窗沿的小孔
  const winEdge = WIN_HALF;
  for (let i = 0; i < 8; i++) {
    const f = 0.1 + i * 0.11;
    const p = pointAlong(winEdge, f);
    hole(g, p.x - 9, p.y, 1.4, 2.2, 0, 0.42);
    hole(g, -(p.x - 9), p.y, 1.4, 2.2, 0, 0.42);
  }
}

function drawInnerEdge(g, open) {
  if (open <= 0.01) return;
  g.save();
  g.globalAlpha = clamp01(open * 1.4);
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -470);
  g.stroke();
  g.strokeStyle = rgba(C.amberHot, 0.55);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(1.8, 0);
  g.lineTo(1.8, -470);
  g.stroke();
  g.restore();
}

function drawArt(g, q, side) {
  if (side) {
    g.save();
    g.beginPath();
    g.rect(side < 0 ? -250 : 0, -530, 250, 550);
    g.clip();
  }
  drawShadow(g);
  drawOuter(g);
  drawWindow(g, q);
  drawTree(g);
  drawBorderHoles(g);
  drawInnerEdge(g, side ? portalOpen(q) : 0);
  // 中央铰链（闭合时也可见）
  pin(g, 0, 0, 6.2, {tint: C.goldDeep});
  if (side) g.restore();
}

export function drawPortalBeam(g, ctx, q) {
  const open = portalOpen(q);
  if (open <= 0.005) return;
  const t = Number.isFinite(q) ? q : 0;
  const w = 30 + 112 * open;
  g.save();
  g.globalCompositeOperation = 'lighter';
  // 垂直光柱：底部窄、顶部宽（门是 V 形）
  const grad = g.createLinearGradient(PORTAL.cx - w, 0, PORTAL.cx + w, 0);
  grad.addColorStop(0, 'rgba(255,243,206,0)');
  grad.addColorStop(0.22, rgba(C.amberPale, 0.10 * open));
  grad.addColorStop(0.5, rgba(C.clothHot, 0.30 * open));
  grad.addColorStop(0.78, rgba(C.amberPale, 0.10 * open));
  grad.addColorStop(1, 'rgba(255,243,206,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(PORTAL.cx - 18, PORTAL.baseY);
  g.lineTo(PORTAL.cx - w, PORTAL.topY + 20);
  g.lineTo(PORTAL.cx + w, PORTAL.topY + 20);
  g.lineTo(PORTAL.cx + 18, PORTAL.baseY);
  g.closePath();
  g.fill();

  // 几道光束
  g.strokeStyle = rgba(C.clothHot, 0.075 * open);
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(PORTAL.cx + i * 22, PORTAL.baseY);
    g.lineTo(PORTAL.cx + i * 80, PORTAL.topY + 30);
    g.stroke();
  }

  // 光柱里的尘埃
  g.fillStyle = rgba(C.clothHot, 0.32 * open);
  g.beginPath();
  for (let i = 0; i < 22; i++) {
    const u = hashUnit(SEED.dust, i, 1);
    const v = hashUnit(SEED.dust, i, 2);
    const rise = ((v + t * 0.08) % 1);
    const y = PORTAL.baseY - rise * 470;
    const spread = 18 + (1 - rise) * 120;
    const x = PORTAL.cx + (u - 0.5) * 2 * spread + Math.sin(t * 1.4 + i) * 4;
    const r = 0.8 + hashUnit(SEED.dust, i, 3) * 1.6;
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  g.fill();
  g.restore();
}

export function drawGunungan(g, ctx, q) {
  const angle = portalAngle(q);
  if (angle < 0.0008) {
    g.save();
    g.translate(PORTAL.cx, PORTAL.baseY);
    drawArt(g, q, 0);
    g.restore();
    return;
  }
  for (const side of [-1, 1]) {
    g.save();
    g.translate(PORTAL.cx, PORTAL.baseY);
    g.rotate(side * angle);
    drawArt(g, q, side);
    g.restore();
  }
}