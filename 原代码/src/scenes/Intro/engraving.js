// Intro · 铜版插图带（y 470–890）。
//
// 一幅宽幅的"山水横披"：天空、卷云、三层远山、古典小神庙、远城、金字塔、风车、
// 哥特残塔、白杨、水塘、里程碑、路面、草簇、岩脊。全幅单色（暖黑），
// 只靠排线的疏密分远近——它是"被印在纸上的一幅画"。
//
// 静态部分一次烘焙；四件小东西（风车叶片 / 两只羊的头 / 起飞的小鸟）逐帧重画，
// 让这张画在第 2 小节里慢慢"活"起来。
import {PANEL_WIDTH} from '../../kit/constants.js';
import {COLOR, SEED, LAYOUT} from './palette.js';
import {
  TAU, clamp01, lerp, smoothstep01, easeInOutCubic, qbez, rgba, plateVignette,
} from './mathx.js';
import {
  polyPath,
  fillPoly as fillPolyRaw, strokePoly as strokePolyRaw, taperStroke as taperStrokeRaw,
  etchLine as etchLineRaw, hatchPoly as hatchPolyRaw, contourHatch as contourHatchRaw,
  stipple as stippleRaw, dot as dotRaw, ring as ringRaw, softBlob as softBlobRaw,
  bowedLine as bowedLineRaw,
} from './ink.js';

// 铜版插图整体比正文浅一档：统一乘一个很小的对比系数，既保留"淡"的纸面感，
// 又让 1080p 下屋宇/树形/路面读得出来。骑手层不经过这里。
const K = 1.25;
const A = (a) => Math.min(1, (a ?? 1) * K);
const fillPoly = (g, pts, color, alpha, blend) => fillPolyRaw(g, pts, color, A(alpha), blend);
const strokePoly = (g, pts, opts = {}) => strokePolyRaw(g, pts, {...opts, alpha: A(opts.alpha ?? 1)});
const taperStroke = (g, pts, opts = {}) => taperStrokeRaw(g, pts, {...opts, alpha: A(opts.alpha ?? 1)});
const etchLine = (g, a, b, opts = {}) => etchLineRaw(g, a, b, {...opts, alpha: A(opts.alpha ?? 1)});
const hatchPoly = (g, pts, opts = {}) => hatchPolyRaw(g, pts, {...opts, alpha: A(opts.alpha ?? 1)});
const contourHatch = (g, pts, opts = {}) => contourHatchRaw(g, pts, {...opts, alpha: A(opts.alpha ?? 1)});
const stipple = (g, region, opts = {}) => stippleRaw(g, region, {...opts, alpha: A(opts.alpha ?? 1)});
const dot = (g, x, y, r, color, alpha, blend) => dotRaw(g, x, y, r, color, A(alpha), blend);
const ring = (g, cx, cy, r, width, color, alpha, blend, a0, a1) => ringRaw(g, cx, cy, r, width, color, A(alpha), blend, a0, a1);
const softBlob = (g, cx, cy, rx, ry, rot, color, alpha, blend) => softBlobRaw(g, cx, cy, rx, ry, rot, color, A(alpha), blend);
const bowedLine = (g, x0, x1, y, amp, waves, phase, opts = {}) => bowedLineRaw(g, x0, x1, y, amp, waves, phase, {...opts, alpha: A(opts.alpha ?? 1)});
import {makePrng, hashUnit, hashSigned} from '../../kit/prng.js';

const INK = COLOR.ink.soft;
const INK_DEEP = COLOR.ink.black;
const INK_FAINT = COLOR.ink.faint;
const PAPER = COLOR.paper;
const RED = COLOR.red;

const W = PANEL_WIDTH;
const TOP = 470;
const HORIZON = 700;
const GROUND = 840;
const BOTTOM = 892;

// ---------------------------------------------------------------------------
// Small geometry helpers
// ---------------------------------------------------------------------------
function ridge(x0, x1, base, amp, ph1, ph2, steps = 26) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = lerp(x0, x1, u);
    const y = base +
      Math.sin(u * Math.PI * 1.3 + ph1) * amp * 0.62 +
      Math.sin(u * Math.PI * 3.1 + ph2) * amp * 0.26 +
      Math.sin(u * Math.PI * 7.3 + ph1 * 2) * amp * 0.1;
    pts.push({x, y});
  }
  return pts;
}

function blob(cx, cy, rx, ry, seed, n = 22, wobble = 0.16) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (hashUnit(seed + '/b', i, 1) - 0.5) * wobble * 2;
    pts.push({x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k});
  }
  return pts;
}

/** 只在纸的中段作画：越靠边 alpha 越低，让插图"溶"进纸里。 */
function edgeFade(x) {
  return smoothstep01((x - 10) / 110) * smoothstep01((W + 10 - x) / 120);
}

function inkLine(g, a, b, alpha, seed, width = 0.85, bow = 0.4) {
  const f = 0.45 + 0.55 * edgeFade((a.x + b.x) / 2);
  etchLine(g, a, b, {
    color: INK, alpha: alpha * f, width: width, seed, bow: bow, jitter: 0.45, breakChance: 0.24,
  });
}

// ---------------------------------------------------------------------------
// Plate tone & plate mark
// ---------------------------------------------------------------------------
function plateTone(g) {
  g.save();
  g.beginPath();
  g.rect(0, TOP, W, BOTTOM - TOP);
  g.clip();
  g.translate(750, 668);
  g.scale(1.34, 0.62);
  const rad = g.createRadialGradient(0, 0, 40, 0, 0, 600);
  rad.addColorStop(0, rgba(COLOR.wash.shade, 0.1));
  rad.addColorStop(0.55, rgba(COLOR.wash.shade, 0.062));
  rad.addColorStop(1, rgba(COLOR.wash.shade, 0));
  g.fillStyle = rad;
  g.fillRect(-620, -420, 1240, 840);
  g.restore();

  // 地平线附近一条极淡的暖雾（让远景退后）
  g.save();
  g.beginPath();
  g.rect(0, 640, W, 130);
  g.clip();
  const haze = g.createLinearGradient(0, 640, 0, 770);
  haze.addColorStop(0, 'rgba(246,238,219,0)');
  haze.addColorStop(0.62, 'rgba(247,240,222,0.22)');
  haze.addColorStop(1, 'rgba(246,238,219,0)');
  g.fillStyle = haze;
  g.fillRect(0, 640, W, 130);
  g.restore();
}

function plateMark(g) {
  // 铜版压进纸里的一道浅痕：上缘受光、下缘背光，两端消失。
  const segs = 22;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const x0 = lerp(110, 1390, u0);
    const x1 = lerp(110, 1390, u1);
    const fade = Math.sin(u0 * Math.PI) ** 0.7;
    g.save();
    g.globalAlpha = 0.09 * fade;
    g.strokeStyle = COLOR.ink.ghost;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x0, LAYOUT.plateMarkY);
    g.lineTo(x1, LAYOUT.plateMarkY);
    g.stroke();
    g.globalAlpha = 0.22 * fade;
    g.strokeStyle = '#FFF8E8';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x0, LAYOUT.plateMarkY - 1.1);
    g.lineTo(x1, LAYOUT.plateMarkY - 1.1);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------
function sky(g) {
  const rng = makePrng(SEED.sky);
  g.save();
  g.strokeStyle = INK;
  g.lineCap = 'round';
  for (let i = 0; i < 36; i++) {
    const u = i / 35;
    const y = lerp(508, 692, u * u * 0.92 + u * 0.08);
    const density = 0.068 + 0.088 * u; // 近地平线更密
    const segs = 4;
    for (let s = 0; s < segs; s++) {
      const xa = lerp(40, W - 40, s / segs) + rng() * 30;
      const xb = lerp(40, W - 40, (s + 1) / segs) - rng() * 30;
      if (xb - xa < 60) continue;
      g.globalAlpha = density * (0.45 + 0.55 * rng()) * (0.35 + 0.65 * edgeFade((xa + xb) / 2));
      g.lineWidth = 0.55 + 0.4 * rng();
      g.beginPath();
      const bow = (rng() - 0.5) * 3.5;
      g.moveTo(xa, y + (rng() - 0.5) * 0.8);
      g.quadraticCurveTo((xa + xb) / 2, y + bow, xb, y + (rng() - 0.5) * 1.2);
      g.stroke();
    }
  }
  g.restore();

  // 两团卷云
  engravedCloud(g, 330, 556, 205, 44, SEED.cloud + '/L');
  engravedCloud(g, 1035, 528, 250, 52, SEED.cloud + '/R');
  engravedCloud(g, 760, 604, 150, 24, SEED.cloud + '/M');
}

function cloudProfile(cx, cy, w, h, seed, n = 26) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = cx - w / 2 + w * u;
    const lobes = Math.sin(u * Math.PI * 3.1 + 0.4) * 0.55 + Math.sin(u * Math.PI * 5.7 + 1.2) * 0.25;
    const taper = Math.sin(Math.PI * u) ** 0.55;
    const y = cy - h * (0.35 + 0.65 * taper) - h * 0.35 * lobes * taper;
    pts.push({x, y});
  }
  return pts;
}

function engravedCloud(g, cx, cy, w, h, seed) {
  const top = cloudProfile(cx, cy, w, h, seed);
  const pts = top.concat([
    {x: cx + w / 2, y: cy + h * 0.22},
    {x: cx + w * 0.3, y: cy + h * 0.3},
    {x: cx, y: cy + h * 0.26},
    {x: cx - w * 0.3, y: cy + h * 0.32},
    {x: cx - w / 2, y: cy + h * 0.2},
  ]);
  strokePoly(g, pts, {color: INK, alpha: 0.24, width: 0.8, closed: true});
  // 云内轮廓：平行于顶缘的几道，越往下越淡。
  for (let k = 1; k <= 7; k++) {
    const off = k * (h * 0.09);
    const line = [];
    for (let i = 0; i < top.length; i++) {
      const p = top[i];
      line.push({x: p.x, y: p.y + off + Math.sin(i * 0.5 + k) * 0.7});
    }
    const a = 0.16 * (1 - k / 9) * (0.6 + 0.4 * hashUnit(seed + '/l', k, 1));
    strokePoly(g, line, {color: INK, alpha: a, width: 0.62});
  }
  // 云底：短竖排线（阴影）与点。
  const baseY = cy + h * 0.22;
  for (let i = 0; i < 26; i++) {
    const x = cx - w * 0.44 + (w * 0.88) * (i / 25);
    const hh = h * 0.1 * (0.4 + hashUnit(seed + '/s', i, 2));
    inkLine(g, {x, y: baseY - hh}, {x, y: baseY + hh * 0.2}, 0.13, seed + '/sh' + i, 0.6, 0.1);
  }
  stipple(g, {x0: cx - w * 0.4, x1: cx + w * 0.4, y0: baseY - h * 0.12, y1: baseY + h * 0.15}, {
    count: 34, r: 0.55, color: INK, alpha: 0.12, seed: seed + '/stip',
  });
}

function birdsStatic(g) {
  const spots = [
    {x: 292, y: 604, s: 5.2}, {x: 352, y: 578, s: 4.1}, {x: 1042, y: 556, s: 4.6},
    {x: 1104, y: 534, s: 3.8}, {x: 1166, y: 566, s: 4.9}, {x: 640, y: 536, s: 3.2},
  ];
  for (let i = 0; i < spots.length; i++) {
    const b = spots[i];
    const wing = b.s * 0.55;
    strokePoly(g, [{x: b.x - b.s, y: b.y - wing}, {x: b.x, y: b.y}, {x: b.x + b.s, y: b.y - wing}], {
      color: INK, alpha: 0.34, width: 0.7,
    });
  }
}

// ---------------------------------------------------------------------------
// Distant hills
// ---------------------------------------------------------------------------
function hills(g) {
  // 远山（最淡）：一条横贯全幅的低矮山脊，在中间让位给远城。
  const far = ridge(-30, W + 30, 664, 30, 0.8, 2.4);
  const farPoly = far.concat([{x: W + 30, y: 760}, {x: -30, y: 760}]);
  fillPoly(g, farPoly, COLOR.wash.shade, 0.035, 'multiply');
  contourHatch(g, far, {step: 4.6, count: 9, color: INK, alpha: 0.075, width: 0.55, seed: SEED.hills + '/far', bottom: 760, jitter: 0.5});

  // 中景山：更近，右侧高起来托住风车与残塔。
  const midPts = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const x = lerp(-20, W + 20, u);
    const y = 700 + Math.sin(u * Math.PI * 1.7 + 1.4) * 16 + Math.sin(u * Math.PI * 4.4) * 5 +
      (u > 0.66 ? -(u - 0.66) * 95 : 0);
    midPts.push({x, y});
  }
  const midPoly = midPts.concat([{x: W + 20, y: 790}, {x: -20, y: 790}]);
  fillPoly(g, midPoly, COLOR.wash.shade, 0.04, 'multiply');
  contourHatch(g, midPts, {step: 5.2, count: 10, color: INK, alpha: 0.1, width: 0.6, seed: SEED.hills + '/mid', bottom: 790, jitter: 0.6});

  // 近坡：从 700 下到路，托住白杨、水塘与羊。
  const nearPts = [];
  for (let i = 0; i <= 34; i++) {
    const u = i / 34;
    const x = lerp(-20, W + 20, u);
    const y = 742 + Math.sin(u * Math.PI * 2.1 + 3.1) * 9 + Math.sin(u * Math.PI * 5.3 + 0.4) * 3;
    nearPts.push({x, y});
  }
  const nearPoly = nearPts.concat([{x: W + 20, y: 838}, {x: -20, y: 838}]);
  fillPoly(g, nearPoly, COLOR.wash.shade, 0.035, 'multiply');
  contourHatch(g, nearPts, {step: 7.5, count: 11, color: INK, alpha: 0.085, width: 0.55, seed: SEED.hills + '/near', bottom: 838, jitter: 0.8});
  // 坡上的草点线
  for (let i = 0; i < 90; i++) {
    const x = hashUnit(SEED.hills + '/gx', i, 1) * 1500;
    const prof = 742 + Math.sin((x / 1500) * Math.PI * 2.1 + 3.1) * 9;
    const y = prof + 6 + hashUnit(SEED.hills + '/gy', i, 2) * 86;
    if (x > 470 && x < 660 && y > 770) continue;
    inkLine(g, {x, y}, {x: x + 2.5, y: y - 2.2}, 0.12, SEED.hills + '/grass' + i, 0.45, 0.1);
  }
}

// ---------------------------------------------------------------------------
// Distant architecture
// ---------------------------------------------------------------------------
function temple(g, cx, baseY, s) {
  // 山冈上的六柱小神庙（正面）。
  const w = 52 * s;
  const h = 22 * s;
  const y0 = baseY;
  const y1 = baseY - h;
  // 台基
  fillPoly(g, [
    {x: cx - w * 0.62, y: y0}, {x: cx + w * 0.62, y: y0},
    {x: cx + w * 0.58, y: y0 - 3.2 * s}, {x: cx - w * 0.58, y: y0 - 3.2 * s},
  ], INK, 0.24);
  // 柱
  for (let i = 0; i < 6; i++) {
    const x = cx - w * 0.44 + (w * 0.88) * (i / 5);
    inkLine(g, {x, y: y0 - 3}, {x, y: y1 + 2}, 0.34, 'temple/col' + i, 0.75 * s, 0.05);
    inkLine(g, {x: x + 1.4 * s, y: y0 - 3}, {x: x + 1.4 * s, y: y1 + 2}, 0.14, 'temple/colh' + i, 0.5, 0.05);
  }
  // 檐部 + 山花
  strokePoly(g, [
    {x: cx - w * 0.52, y: y1 + 2}, {x: cx + w * 0.52, y: y1 + 2},
    {x: cx + w * 0.52, y: y1 - 1.6}, {x: cx - w * 0.52, y: y1 - 1.6},
  ], {color: INK, alpha: 0.34, width: 0.8 * s, closed: true});
  strokePoly(g, [
    {x: cx - w * 0.52, y: y1 - 1.6}, {x: cx, y: y1 - 9 * s}, {x: cx + w * 0.52, y: y1 - 1.6},
  ], {color: INK, alpha: 0.34, width: 0.8 * s});
  inkLine(g, {x: cx, y: y1 - 8.4 * s}, {x: cx, y: y1 - 2.4}, 0.18, 'temple/acro', 0.6, 0.1);
  // 暗面
  hatchPoly(g, [
    {x: cx + w * 0.1, y: y1 + 2}, {x: cx + w * 0.52, y: y1 + 2},
    {x: cx + w * 0.52, y: y0 - 3}, {x: cx + w * 0.1, y: y0 - 3},
  ], {angle: 1.15, step: 2.2 * s, width: 0.45, color: INK, alpha: 0.16, seed: 'temple/shade'});
}

function distantTown(g, cx, baseY, s) {
  // 一组远期屋顶：穹顶 + 钟楼 + 屋顶群。
  const rng = makePrng(SEED.town);
  const roofs = [
    {dx: -46, w: 26, h: 12, kind: 'gable'},
    {dx: -18, w: 30, h: 15, kind: 'gable'},
    {dx: 12, w: 22, h: 11, kind: 'gable'},
    {dx: 38, w: 28, h: 13, kind: 'gable'},
  ];
  for (let i = 0; i < roofs.length; i++) {
    const r = roofs[i];
    const x = cx + r.dx * s;
    const y = baseY - (6 + rng() * 8) * s;
    const w = r.w * s;
    const h = r.h * s;
    strokePoly(g, [
      {x: x - w / 2, y}, {x: x + w / 2, y}, {x: x + w / 2, y: y - h * 0.55}, {x, y: y - h},
      {x: x - w / 2, y: y - h * 0.55},
    ], {color: INK, alpha: 0.3, width: 0.65, closed: true});
    hatchPoly(g, [
      {x: x - w / 2, y: y - h * 0.55}, {x: x + w / 2, y: y - h * 0.55}, {x: x + w / 2, y},
      {x: x - w / 2, y},
    ], {angle: 0.9, step: 2.4 * s, width: 0.4, color: INK, alpha: 0.13, seed: 'town/roof' + i});
    for (let k = 0; k < 3; k++) {
      dot(g, x - w * 0.25 + k * w * 0.25, y - 3 * s, 0.55 * s, INK, 0.22);
    }
  }
  // 穹顶
  const dx = cx - 2 * s;
  const dy = baseY - 26 * s;
  g.save();
  g.globalAlpha = 0.3;
  g.strokeStyle = INK;
  g.lineWidth = 0.7;
  g.beginPath();
  g.arc(dx, dy, 12 * s, Math.PI, TAU);
  g.stroke();
  g.restore();
  inkLine(g, {x: dx - 12 * s, y: dy}, {x: dx + 12 * s, y: dy}, 0.3, 'town/drum', 0.7, 0.05);
  dot(g, dx, dy - 15.5 * s, 0.9 * s, INK, 0.3);
  // 钟楼
  const tx = cx + 4 * s;
  const ty = baseY - 34 * s;
  strokePoly(g, [
    {x: tx - 4 * s, y: baseY}, {x: tx + 4 * s, y: baseY},
    {x: tx + 4 * s, y: ty}, {x: tx - 4 * s, y: ty},
  ], {color: INK, alpha: 0.3, width: 0.7, closed: false});
  strokePoly(g, [
    {x: tx - 5 * s, y: ty}, {x: tx, y: ty - 9 * s}, {x: tx + 5 * s, y: ty},
  ], {color: INK, alpha: 0.32, width: 0.7});
  dot(g, tx, ty - 11 * s, 0.9 * s, INK, 0.3);
  // 城墙线
  bowedLine(g, cx - 66 * s, cx + 66 * s, baseY + 1.5, 1.2, 4, 0.4, {
    color: INK, alpha: 0.14, width: 0.55, step: 6,
  });
}

function pyramid(g, cx, baseY, w, h) {
  const apex = {x: cx + 3, y: baseY - h};
  const left = {x: cx - w / 2, y: baseY};
  const right = {x: cx + w / 2, y: baseY};
  strokePoly(g, [left, apex, right], {color: INK, alpha: 0.34, width: 0.9});
  inkLine(g, left, right, 0.3, 'pyr/base', 0.9, 0.2);
  // 右侧暗面排线
  hatchPoly(g, [apex, right, {x: cx + w * 0.12, y: baseY}, {x: cx, y: baseY - h * 0.6}], {
    angle: 1.05, step: 2.6, width: 0.45, color: INK, alpha: 0.14, seed: 'pyr/shade',
  });
  // 水平层线
  for (let k = 1; k <= 6; k++) {
    const u = k / 7;
    const y = lerp(baseY, apex.y, u);
    const half = lerp(w / 2, 0, u);
    inkLine(g, {x: cx - half, y}, {x: cx + half * 0.5, y}, 0.09, 'pyr/step' + k, 0.4, 0.1);
  }
}

function windmillTower(g, cx, baseY, s) {
  const top = baseY - 58 * s;
  strokePoly(g, [
    {x: cx - 15 * s, y: baseY}, {x: cx + 15 * s, y: baseY},
    {x: cx + 10 * s, y: top}, {x: cx - 10 * s, y: top},
  ], {color: INK, alpha: 0.33, width: 0.8, closed: true});
  // 帽
  strokePoly(g, [
    {x: cx - 11 * s, y: top}, {x: cx, y: top - 8 * s}, {x: cx + 11 * s, y: top},
  ], {color: INK, alpha: 0.34, width: 0.8, closed: true});
  // 塔身排线（左侧受光，右侧暗）
  hatchPoly(g, [
    {x: cx + 2 * s, y: baseY}, {x: cx + 15 * s, y: baseY},
    {x: cx + 10 * s, y: top}, {x: cx + 2 * s, y: top},
  ], {angle: 1.32, step: 2.6 * s, width: 0.45, color: INK, alpha: 0.14, seed: 'mill/shade'});
  // 门窗
  strokePoly(g, [
    {x: cx - 3 * s, y: baseY}, {x: cx + 3 * s, y: baseY},
    {x: cx + 2 * s, y: baseY - 8 * s}, {x: cx - 2 * s, y: baseY - 8 * s},
  ], {color: INK, alpha: 0.3, width: 0.55, closed: true});
  dot(g, cx, top - 12 * s, 1.0 * s, INK, 0.3);
}

function gothicRuin(g, cx, baseY, s) {
  const top = baseY - 64 * s;
  // 断塔
  strokePoly(g, [
    {x: cx - 13 * s, y: baseY}, {x: cx + 13 * s, y: baseY},
    {x: cx + 13 * s, y: top + 12 * s}, {x: cx + 6 * s, y: top + 7 * s},
    {x: cx + 2 * s, y: top + 13 * s}, {x: cx - 4 * s, y: top + 5 * s},
    {x: cx - 13 * s, y: top + 10 * s},
  ], {color: INK, alpha: 0.3, width: 0.8, closed: true});
  // 尖拱窗
  for (let i = 0; i < 3; i++) {
    const x = cx - 8 * s + i * 8 * s;
    const y = baseY - 40 * s;
    g.save();
    g.globalAlpha = 0.26;
    g.strokeStyle = INK;
    g.lineWidth = 0.55;
    g.beginPath();
    g.moveTo(x - 2.2 * s, y + 12 * s);
    g.lineTo(x - 2.2 * s, y + 3 * s);
    g.quadraticCurveTo(x, y - 2.2 * s, x + 2.2 * s, y + 3 * s);
    g.lineTo(x + 2.2 * s, y + 12 * s);
    g.stroke();
    g.restore();
  }
  // 右侧暗面
  hatchPoly(g, [
    {x: cx + 4 * s, y: baseY}, {x: cx + 13 * s, y: baseY}, {x: cx + 13 * s, y: top + 12 * s},
    {x: cx + 6 * s, y: top + 7 * s},
  ], {angle: 1.28, step: 2.4 * s, width: 0.42, color: INK, alpha: 0.15, seed: 'goth/shade'});
  // 旁边一截矮墙
  strokePoly(g, [
    {x: cx - 30 * s, y: baseY}, {x: cx - 13 * s, y: baseY}, {x: cx - 13 * s, y: baseY - 16 * s},
    {x: cx - 30 * s, y: baseY - 16 * s},
  ], {color: INK, alpha: 0.22, width: 0.6});
}

// ---------------------------------------------------------------------------
// Trees / water / reeds
// ---------------------------------------------------------------------------
function poplar(g, x, baseY, h, w, seed) {
  const topY = baseY - h;
  // 树干
  taperStroke(g, [{x, y: baseY}, {x: x + 1, y: baseY - h * 0.62}, {x: x + 2, y: topY + h * 0.18}], {
    w0: 4.2, w1: 1.1, color: INK, alpha: 0.42,
  });
  for (let i = 0; i < 5; i++) {
    const y = baseY - h * (0.2 + i * 0.13);
    inkLine(g, {x: x + 1, y}, {x: x + 3.5 + i * 0.6, y: y - 5}, 0.24, seed + '/br' + i, 0.5, 0.1);
  }
  // 冠：细长的泪滴轮廓
  const crown = [];
  const n = 24;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const a = u * TAU;
    const taper = 0.35 + 0.65 * Math.sin(Math.PI * u) ** 0.8;
    const rr = (w / 2) * (0.55 + 0.55 * Math.sin(a * 1)) * taper;
    crown.push({x: x + Math.cos(a) * rr, y: baseY - h * 0.52 + Math.sin(a) * h * 0.5 * (0.7 + 0.3 * taper)});
  }
  strokePoly(g, crown, {color: INK, alpha: 0.28, width: 0.75, closed: true});
  // 叶团：一排排小弧，左密右疏（光从左上）
  const rng = makePrng(seed);
  for (let i = 0; i < 34; i++) {
    const yy = topY + 10 + rng() * (h * 0.7);
    const spread = (w / 2) * (0.2 + 0.8 * ((yy - topY) / (h * 0.75))) * 0.9;
    const xx = x + (rng() - 0.5) * 2 * spread;
    const a = 0.17 + rng() * 0.18;
    const r = 2.4 + rng() * 4.2;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = INK;
    g.lineWidth = 0.6;
    g.beginPath();
    g.arc(xx, yy, r, -0.6 + rng() * 0.4, 1.9 + rng() * 0.6);
    g.stroke();
    g.restore();
  }
  // 树影：左侧几笔密排
  hatchPoly(g, [
    {x: x - w * 0.34, y: topY + h * 0.25}, {x: x - w * 0.1, y: topY + h * 0.5},
    {x: x + w * 0.02, y: baseY - h * 0.16}, {x: x - w * 0.3, y: baseY - h * 0.12},
  ], {angle: 1.35, step: 3.2, width: 0.5, color: INK, alpha: 0.09, seed: seed + '/shade'});
}

function bush(g, x, y, w, h, seed) {
  const rng = makePrng(seed);
  const pts = blob(x, y - h * 0.35, w / 2, h * 0.5, seed, 18, 0.2);
  strokePoly(g, pts, {color: INK, alpha: 0.22, width: 0.65, closed: true});
  for (let i = 0; i < 12; i++) {
    const px = x + (rng() - 0.5) * w * 0.8;
    const py = y - h * (0.15 + rng() * 0.7);
    g.save();
    g.globalAlpha = 0.16 + rng() * 0.1;
    g.strokeStyle = INK;
    g.lineWidth = 0.55;
    g.beginPath();
    g.arc(px, py, 2 + rng() * 3.4, 0, Math.PI * (0.7 + rng() * 0.6));
    g.stroke();
    g.restore();
  }
}

function pond(g) {
  const outline = [
    {x: 468, y: 806}, {x: 500, y: 787}, {x: 548, y: 778}, {x: 600, y: 781},
    {x: 640, y: 793}, {x: 648, y: 812}, {x: 620, y: 826}, {x: 566, y: 830},
    {x: 512, y: 826}, {x: 482, y: 818},
  ];
  fillPoly(g, outline, '#D9D3C0', 0.18, 'multiply');
  strokePoly(g, outline, {color: INK, alpha: 0.2, width: 0.6, closed: true});
  // 横向波纹：越靠下越疏
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const y = lerp(787, 826, u);
    const half = lerp(38, 82, Math.sin(u * Math.PI) ** 0.6);
    const cx = 558 + Math.sin(u * 3.2) * 8;
    const a = 0.11 * (1 - u * 0.35);
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = INK;
    g.lineWidth = 0.55;
    g.beginPath();
    g.moveTo(cx - half, y);
    for (let x = -half; x <= half; x += 10) {
      g.lineTo(cx + x, y + Math.sin(x / 13 + i) * 0.7);
    }
    g.stroke();
    g.restore();
  }
  // 芦苇
  const rng = makePrng(SEED.water + '/reed');
  for (let i = 0; i < 14; i++) {
    const x = 470 + rng() * 175;
    const y = 800 + rng() * 26;
    const h = 14 + rng() * 20;
    taperStroke(g, [{x, y}, {x: x + (rng() - 0.5) * 6, y: y - h * 0.6}, {x: x + (rng() - 0.5) * 9, y: y - h}], {
      w0: 1.2, w1: 0.3, color: INK, alpha: 0.2 + rng() * 0.12,
    });
  }
  // 岸边石
  for (let i = 0; i < 4; i++) {
    const x = 470 + i * 46 + rng() * 8;
    softBlob(g, x, 828, 3.4 + rng() * 2.2, 1.5 + rng(), 0, INK, 0.16, 'multiply');
  }
}

// ---------------------------------------------------------------------------
// Road, verge, grass, rocks
// ---------------------------------------------------------------------------
function road(g, groundY) {
  // 接地线：画在 840 之下，轮胎正好压在线上。
  const segs = 30;
  for (let i = 0; i < segs; i++) {
    const x0 = lerp(-20, W + 20, i / segs);
    const x1 = lerp(-20, W + 20, (i + 1) / segs);
    const a = 0.62 * (0.55 + 0.45 * edgeFade((x0 + x1) / 2));
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = INK_DEEP;
    g.lineWidth = 2.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, groundY + 1.05 + Math.sin(i * 0.7) * 0.12);
    g.lineTo(x1 + 0.5, groundY + 1.05 + Math.sin(i * 0.7) * 0.12);
    g.stroke();
    g.restore();
  }
  // 线的上缘压一道纸色高光，让"路"从纸里浮起来
  g.save();
  g.globalAlpha = 0.4;
  g.strokeStyle = PAPER.hi;
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(0, groundY - 0.1);
  g.lineTo(W, groundY - 0.1);
  g.stroke();
  g.restore();

  // 路面阴影带：842–858 的细排线，越下越淡
  hatchPoly(g, [
    {x: -10, y: groundY + 2}, {x: W + 10, y: groundY + 2},
    {x: W + 10, y: groundY + 20}, {x: -10, y: groundY + 20},
  ], {angle: 0, step: 1.9, width: 0.55, color: INK, alpha: 0.13, seed: SEED.road + '/band', breakChance: 0.15});

  // 车辙：几道极淡的长波线
  for (let i = 0; i < 5; i++) {
    const y = groundY + 4.2 + i * 2.6;
    bowedLine(g, 20, W - 20, y, 0.7 + i * 0.2, 9 + i, i * 1.3, {
      color: INK, alpha: 0.1 - i * 0.012, width: 0.65, step: 12,
    });
  }
  // 碎石
  const rng = makePrng(SEED.road + '/stones');
  for (let i = 0; i < 22; i++) {
    const x = 30 + rng() * (W - 60);
    const y = groundY + 3 + rng() * 14;
    softBlob(g, x, y, 0.9 + rng() * 2.2, 0.5 + rng() * 1.1, rng(), INK, 0.14 + rng() * 0.1, 'multiply');
  }
  // 里程碑（x≈505，刻一道罗马数字 I）
  milestone(g, 505, groundY);
  // 右侧低矮岩脊：S01 的伏笔
  rockRise(g, groundY);
}

function milestone(g, x, groundY) {
  const top = groundY - 34;
  strokePoly(g, [
    {x: x - 7, y: groundY}, {x: x - 6, y: top + 4}, {x: x - 3, y: top},
    {x: x + 3, y: top}, {x: x + 6, y: top + 4}, {x: x + 7, y: groundY},
  ], {color: INK, alpha: 0.42, width: 0.85, closed: false});
  // 受光面 / 暗面
  fillPoly(g, [
    {x: x - 7, y: groundY}, {x: x - 1, y: groundY}, {x: x - 1, y: top + 2}, {x: x - 6, y: top + 4},
  ], '#E8DCC2', 0.22);
  hatchPoly(g, [
    {x: x + 1, y: groundY}, {x: x + 7, y: groundY}, {x: x + 6, y: top + 4}, {x: x + 1, y: top + 2},
  ], {angle: 1.3, step: 2.1, width: 0.45, color: INK, alpha: 0.16, seed: 'milestone/shade'});
  // 刻字 I（三道短线，不用字体）
  g.save();
  g.globalAlpha = 0.5;
  g.strokeStyle = INK_DEEP;
  g.lineWidth = 1.05;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 2.4, top + 12);
  g.lineTo(x + 0.5, top + 12);
  g.moveTo(x - 1, top + 12);
  g.lineTo(x - 1, top + 25);
  g.moveTo(x - 2.6, top + 25);
  g.lineTo(x + 0.8, top + 25);
  g.stroke();
  g.restore();
  // 基座草
  for (let i = 0; i < 5; i++) {
    inkLine(g, {x: x - 9 + i * 4.6, y: groundY}, {x: x - 11 + i * 4.6, y: groundY - 5 - (i % 3) * 2}, 0.2, 'mile/grass' + i, 0.5, 0.1);
  }
}

function rockRise(g, groundY) {
  // 右缘 1360–1500 的岩脊：三层低矮的折面，淡出在纸边。
  const masses = [
    {x0: 1352, x1: 1505, h: 26, seed: 'rock/a'},
    {x0: 1388, x1: 1505, h: 44, seed: 'rock/b'},
    {x0: 1424, x1: 1505, h: 62, seed: 'rock/c'},
  ];
  for (let m = 0; m < masses.length; m++) {
    const mm = masses[m];
    const rng = makePrng(SEED.rocks + '/' + mm.seed);
    const pts = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = lerp(mm.x0, mm.x1, u);
      const y = groundY - mm.h * (0.35 + 0.65 * Math.sin(Math.PI * u) ** 0.7) + (rng() - 0.5) * 4;
      pts.push({x, y});
    }
    const poly = pts.concat([{x: mm.x1, y: groundY}, {x: mm.x0, y: groundY}]);
    fillPoly(g, poly, COLOR.wash.shade, 0.07 + m * 0.02, 'multiply');
    strokePoly(g, pts, {color: INK, alpha: 0.22 + m * 0.04, width: 0.8});
    for (let i = 2; i < pts.length - 2; i += 2) {
      inkLine(g, pts[i], {x: pts[i].x - 6, y: groundY - 2}, 0.13, mm.seed + '/facet' + i, 0.55, 0.3);
    }
    for (let i = 0; i < 16; i++) {
      const x = lerp(mm.x0, mm.x1, hashUnit(mm.seed + '/x', i, 1));
      const y = groundY - hashUnit(mm.seed + '/y', i, 2) * mm.h * 0.9;
      inkLine(g, {x, y}, {x: x + 3, y: y - 1.4}, 0.12, mm.seed + '/h' + i, 0.45, 0.1);
    }
  }
}

function grassAndFlowers(g, groundY) {
  const rng = makePrng(SEED.verge);
  // 路肩草簇：随机分布，避开骑手起点与里程碑正上方
  for (let i = 0; i < 46; i++) {
    const x = 16 + rng() * (W - 34);
    if (x > 292 && x < 460) continue; // 骑手起步区留干净
    const y = groundY - 0.5 - rng() * 2.4;
    const h = 4 + rng() * 9;
    const blades = 3 + Math.floor(rng() * 3);
    for (let b = 0; b < blades; b++) {
      const dx = (rng() - 0.5) * 8;
      taperStroke(g, [
        {x, y},
        {x: x + dx * 0.45 + (rng() - 0.5) * 2, y: y - h * 0.55},
        {x: x + dx, y: y - h * (0.7 + rng() * 0.4)},
      ], {w0: 1.2, w1: 0.25, color: INK, alpha: 0.17 + rng() * 0.12});
    }
  }
  // 路面以下（842–870）的草与碎石，只作低矮路肩
  for (let i = 0; i < 30; i++) {
    const x = 30 + rng() * (W - 60);
    const y = groundY + 2 + rng() * 6;
    const h = 2.5 + rng() * 4.5;
    for (let b = 0; b < 2; b++) {
      taperStroke(g, [{x: x + b * 2, y}, {x: x + b * 2 - 2, y: y - h * 0.6}, {x: x + b * 2 - 4, y: y - h}], {
        w0: 0.9, w1: 0.2, color: INK, alpha: 0.1 + rng() * 0.08,
      });
    }
  }
  // 几朵很小的野花（点 + 两笔）
  for (let i = 0; i < 16; i++) {
    const x = 40 + rng() * (W - 80);
    if (x > 290 && x < 470) continue;
    const y = groundY - 3 - rng() * 7;
    dot(g, x, y, 0.9 + rng() * 0.5, i % 4 === 0 ? RED.pale : INK, 0.22, 'multiply');
    inkLine(g, {x, y: y + 8}, {x: x + 0.6, y}, 0.13, 'flower/stem' + i, 0.4, 0.05);
  }
}

// ---------------------------------------------------------------------------
// Sheep (body static; head in the motion layer)
// ---------------------------------------------------------------------------
function sheepBody(g, x, y, seed) {
  // y = 地面；身体朝右，头部在 (x+18, y-9) 附近，留给动态层。
  const body = blob(x, y - 11, 16, 9, seed, 18, 0.12);
  fillPoly(g, body, '#F3EAD6', 0.55);
  strokePoly(g, body, {color: INK, alpha: 0.3, width: 0.7, closed: true});
  // 羊毛：几道卷曲短线
  for (let i = 0; i < 10; i++) {
    const px = x - 12 + (i % 5) * 5.5;
    const py = y - 16 + Math.floor(i / 5) * 5;
    g.save();
    g.globalAlpha = 0.16;
    g.strokeStyle = INK;
    g.lineWidth = 0.55;
    g.beginPath();
    g.arc(px, py, 2.2, 0.2, 2.4);
    g.stroke();
    g.restore();
  }
  // 四条腿
  for (let i = 0; i < 4; i++) {
    const lx = x - 9 + i * 6;
    taperStroke(g, [{x: lx, y: y - 5}, {x: lx + 0.5, y}, {x: lx + 2, y: y + 0.5}], {
      w0: 1.7, w1: 1.0, color: INK, alpha: 0.25,
    });
  }
  // 尾
  taperStroke(g, [{x: x - 16, y: y - 13}, {x: x - 20, y: y - 15}], {w0: 2.4, w1: 1.0, color: INK, alpha: 0.22});
  // 脖子根（head 会盖住）
  taperStroke(g, [{x: x + 11, y: y - 13}, {x: x + 16, y: y - 16}], {w0: 4.2, w1: 3.2, color: '#EFE3C8', alpha: 0.5});
}

// ---------------------------------------------------------------------------
// Static plate
// ---------------------------------------------------------------------------
export function paintLandscape(g) {
  plateTone(g);
  plateMark(g);
  sky(g);
  hills(g);
  temple(g, 812, 742, 1);
  distantTown(g, 928, 748, 1);
  pyramid(g, 1038, 756, 58, 52);
  windmillTower(g, 1138, 792, 1);
  gothicRuin(g, 1246, 780, 1);
  pond(g);
  poplar(g, 664, 806, 238, 54, SEED.trees + '/p1');
  poplar(g, 700, 812, 262, 60, SEED.trees + '/p2');
  poplar(g, 737, 808, 226, 50, SEED.trees + '/p3');
  bush(g, 88, 812, 92, 34, SEED.trees + '/bushL');
  bush(g, 392, 818, 54, 20, SEED.trees + '/bush2');
  road(g, GROUND);
  sheepBody(g, 826, 806, SEED.sheep + '/a');
  sheepBody(g, 868, 812, SEED.sheep + '/b');
  grassAndFlowers(g, GROUND);
  birdsStatic(g);
  // 底缘收干净：一条极淡的、带断口的排线，提示插图的收束
  for (let i = 0; i < 26; i++) {
    const x = 80 + i * 52;
    if (x > W - 60) break;
    inkLine(g, {x, y: 878 + (i % 3) * 1.6}, {x: x + 26, y: 878 + (i % 3) * 1.6}, 0.05, 'plate/foot' + i, 0.5, 0.2);
  }
  return 'landscape';
}

// ---------------------------------------------------------------------------
// Living bits of the plate
// ---------------------------------------------------------------------------
function windmillSails(g, localT) {
  const cx = 1138;
  const hubY = 792 - 58 - 8;
  const turn = Math.max(0, localT - 2.2);
  const angle = 0.38 + 0.115 * turn * turn;
  const R = 46;
  g.save();
  g.translate(cx, hubY);
  g.rotate(angle);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    // 主梁
    taperStroke(g, [{x: 2, y: 0}, {x: R * 0.5, y: -1}, {x: R, y: -1.5}], {
      w0: 2.4, w1: 0.9, color: INK, alpha: 0.4,
    });
    // 帆格
    for (let k = 1; k <= 4; k++) {
      const x = 8 + k * 8.4;
      g.save();
      g.globalAlpha = 0.24;
      g.strokeStyle = INK;
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x - 1.4, 9);
      g.stroke();
      g.restore();
    }
    g.save();
    g.globalAlpha = 0.24;
    g.strokeStyle = INK;
    g.lineWidth = 0.55;
    g.beginPath();
    g.moveTo(8, 9);
    g.lineTo(R - 3, 7.4);
    g.stroke();
    g.restore();
    g.restore();
  }
  g.restore();
  dot(g, cx, hubY, 2.1, INK_DEEP, 0.5);
}

function sheepMotion(g, localT, localX) {
  const sheep = [
    {x: 826, y: 806, seed: SEED.sheep + '/a', liftAt: 2.55},
    {x: 868, y: 812, seed: SEED.sheep + '/b', liftAt: 2.85},
  ];
  for (let i = 0; i < sheep.length; i++) {
    const s = sheep[i];
    const near = clamp01(1 - Math.abs((localX ?? 750) - s.x) / 240);
    const lift = smoothstep01((localT - s.liftAt) / 0.4) * (0.35 + 0.65 * near);
    const look = Math.max(-1, Math.min(1, ((localX ?? 750) - s.x) / 260)) * 0.5;
    const hx = s.x + 17 + lift * 2.4;
    const hy = s.y - 16 - lift * 9;
    const rot = lerp(0.62, -0.06, lift);
    g.save();
    g.translate(hx, hy);
    g.rotate(rot + look);
    // 头
    g.save();
    g.globalAlpha = 0.72;
    g.fillStyle = '#F1E6CC';
    g.beginPath();
    g.ellipse(0, 0, 6.2, 4.6, 0.1, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.globalAlpha = 0.34;
    g.strokeStyle = INK;
    g.lineWidth = 0.65;
    g.beginPath();
    g.ellipse(0, 0, 6.2, 4.6, 0.1, 0, TAU);
    g.stroke();
    g.restore();
    // 耳
    taperStroke(g, [{x: -3, y: -3.4}, {x: -7, y: -5.4}], {w0: 2.4, w1: 0.8, color: INK, alpha: 0.3});
    // 眼
    dot(g, 2.4, -0.8, 0.7, INK_DEEP, 0.55);
    // 嘴
    g.restore();
    // 脖子（从头到肩）
    taperStroke(g, [
      {x: s.x + 11, y: s.y - 13},
      {x: lerp(s.x + 11, hx - 2, 0.6), y: lerp(s.y - 13, hy + 2, 0.6)},
      {x: hx - 2, y: hy + 2},
    ], {w0: 4.4, w1: 3.0, color: '#EFE3C8', alpha: 0.45});
  }
}

function flyingBird(g, localT) {
  const u = clamp01((localT - 2.2) / 3.0);
  if (u <= 0) return;
  const p = qbez({x: 706, y: 800}, {x: 760, y: 560}, {x: 1042, y: 512}, easeInOutCubic(u));
  const flap = Math.sin(localT * 9.2) * (0.55 + 0.45 * (1 - u));
  const s = lerp(8.5, 5.6, u);
  const wy = -s * 0.7 * (0.5 + 0.5 * flap);
  const a = 0.32 * (1 - 0.35 * u);
  taperStroke(g, [{x: p.x - s, y: p.y + wy}, {x: p.x, y: p.y + 0.5}, {x: p.x + s, y: p.y + wy}], {
    w0: 1.7, w1: 0.4, color: INK, alpha: a,
  });
  taperStroke(g, [{x: p.x, y: p.y + 0.8}, {x: p.x + 1.5, y: p.y + 2.2}], {
    w0: 1.2, w1: 0.4, color: INK, alpha: a * 0.8,
  });
}

export function drawLandscapeMotion(g, localT, ctx) {
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : 750;
  windmillSails(g, localT);
  sheepMotion(g, localT, localX);
  flyingBird(g, localT);
  // 空气里的细小浮尘：只在上半幅，很淡
  for (let i = 0; i < 10; i++) {
    const bx = 180 + hashUnit(SEED.plate + '/dx', i, 1) * 1140;
    const by = 500 + hashUnit(SEED.plate + '/dy', i, 2) * 300;
    const drift = Math.sin(localT * 0.7 + i * 1.7) * 4;
    const a = 0.06 + 0.05 * hashUnit(SEED.plate + '/da', i, 3);
    dot(g, bx + drift, by + Math.sin(localT * 0.5 + i) * 2, 0.55 + (i % 3) * 0.2, INK, a);
  }
  return 'motion';
}

export default {paintLandscape, drawLandscapeMotion};
