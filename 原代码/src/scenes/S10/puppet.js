// S10 · 爪哇皮影鹈鹕：半透明皮革 + 镂空透光 + 关节销钉。
//
// 所有骨架锚点来自 stage 的 PelicanPose（panel 坐标）；本文件只负责"用皮革画法
// 重绘同一副骨架"，不另算骨骼、不改世界位置。
//
// 分层：远腿（在车架后）→ 车 → 身/尾/远翅/颈/头/喙/冠 → 近腿 → 近翅。
import {
  C, TAU, clamp, clamp01, lerp, rgba,
} from './palette.js';
import {glanceAngle} from './motion.js';
import {
  hole, holeColor, leafPath, pin, ribbon, traceSmooth,
} from './fx.js';

function bounds(pts) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0};
}

function plate(g, pts, {fill = C.leather1, stroke = C.gold, lw = 1.15, alpha = 1} = {}) {
  if (!pts || pts.length < 3) return;
  g.save();
  g.globalAlpha = alpha;
  traceSmooth(g, pts, true);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = rgba(stroke, 0.72);
  g.lineWidth = lw;
  g.stroke();
  g.restore();
}

function amberInside(g, pts, bbox, strength = 0.3) {
  if (!pts || pts.length < 3) return;
  g.save();
  traceSmooth(g, pts, true);
  g.clip();
  const grad = g.createLinearGradient(bbox.x0, bbox.y0, bbox.x1, bbox.y1);
  grad.addColorStop(0, rgba(C.amberPale, strength * 0.8));
  grad.addColorStop(0.45, rgba(C.amber, strength));
  grad.addColorStop(1, rgba(C.amberDeep, strength * 0.7));
  g.fillStyle = grad;
  g.fillRect(bbox.x0 - 4, bbox.y0 - 4, bbox.w + 8, bbox.h + 8);
  g.restore();
}

// ---------------------------------------------------------------------------
// 腿 / 蹼足
// ---------------------------------------------------------------------------

function drawFoot(g, leg, far) {
  const foot = leg?.foot;
  if (!foot?.outline) return;
  const b = bounds(foot.outline);
  g.save();
  g.globalAlpha = far ? 0.82 : 1;
  traceSmooth(g, foot.outline, true);
  g.fillStyle = rgba(far ? C.leather2 : C.leather3, 0.98);
  g.fill();
  amberInside(g, foot.outline, b, far ? 0.2 : 0.28);
  traceSmooth(g, foot.outline, true);
  g.strokeStyle = rgba(C.gold, far ? 0.5 : 0.82);
  g.lineWidth = 1.2;
  g.stroke();
  // 三根趾骨 + 爪尖
  g.strokeStyle = rgba(C.leather0, 0.9);
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  for (const [a, c] of [[foot.heel, foot.clawA], [foot.ball, foot.clawB], [foot.ankleBase, foot.clawC]]) {
    if (!a || !c) continue;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(c.x, c.y);
    g.stroke();
  }
  g.strokeStyle = rgba(C.gold, 0.65);
  g.lineWidth = 0.7;
  for (const [a, c] of [[foot.heel, foot.clawA], [foot.ball, foot.clawB], [foot.ankleBase, foot.clawC]]) {
    if (!a || !c) continue;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(c.x, c.y);
    g.stroke();
  }
  // 蹼孔
  if (foot.toeA && foot.toeB && foot.toeC) {
    const mx = (foot.toeA.x + foot.toeB.x + foot.toeC.x) / 3;
    const my = (foot.toeA.y + foot.toeB.y + foot.toeC.y) / 3;
    hole(g, mx - 3, my + 2, 1.5, 1.0, 0.2, 0.55);
    hole(g, mx + 4, my + 2.2, 1.2, 0.9, -0.2, 0.5);
  }
  // 踏板上的压痕
  g.strokeStyle = rgba(C.leather0, 0.45);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(foot.soleRear.x - 2, foot.soleRear.y + 1);
  g.lineTo(foot.soleFront.x + 2, foot.soleFront.y + 1);
  g.stroke();
  g.restore();
}

function drawLeg(g, leg, far, ctx, q) {
  if (!leg?.hip || !leg.knee || !leg.ankle) return;
  const pts = [leg.hip, leg.knee, leg.ankle];
  const widths = [far ? 10.0 : 11.5, far ? 7.0 : 8.0, far ? 4.6 : 5.2];
  const band = ribbon(pts, widths);
  g.save();
  g.globalAlpha = far ? 0.82 : 1;
  traceSmooth(g, band, true);
  g.fillStyle = rgba(far ? C.leather2 : C.leather3, 0.98);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 2.0;
  g.stroke();
  g.strokeStyle = rgba(C.gold, far ? 0.45 : 0.78);
  g.lineWidth = 1.0;
  g.stroke();
  // 皮革内的琥珀色
  g.save();
  traceSmooth(g, band, true);
  g.clip();
  g.strokeStyle = rgba(C.amber, far ? 0.24 : 0.38);
  g.lineWidth = far ? 2.6 : 3.8;
  g.beginPath();
  g.moveTo(leg.hip.x, leg.hip.y);
  g.quadraticCurveTo(leg.knee.x + 1.2, leg.knee.y - 1, leg.ankle.x, leg.ankle.y);
  g.stroke();
  // 前侧奶白高光（让腿从深色车架上读出来）
  if (!far) {
    g.strokeStyle = rgba(C.amberPale, 0.5);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(leg.hip.x + 2, leg.hip.y + 1);
    g.quadraticCurveTo(leg.knee.x + 2.2, leg.knee.y, leg.ankle.x + 1.2, leg.ankle.y);
    g.stroke();
  }
  // 关节缝
  g.strokeStyle = rgba(C.leather0, 0.8);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(leg.knee.x - 4.5, leg.knee.y - 3.5);
  g.lineTo(leg.knee.x + 4.5, leg.knee.y + 3.5);
  g.stroke();
  g.restore();
  if (!far) {
    g.save();
    g.translate(leg.knee.x, leg.knee.y);
    g.rotate(-0.5);
    g.fillStyle = rgba(C.leather0, 0.92);
    g.beginPath();
    g.moveTo(-5.2, 0);
    g.lineTo(0, -4.0);
    g.lineTo(5.2, 0);
    g.lineTo(0, 4.0);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.7);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  pin(g, leg.hip.x, leg.hip.y, far ? 3.5 : 4.2, {far});
  pin(g, leg.knee.x, leg.knee.y, far ? 3.2 : 3.9, {far});
  pin(g, leg.ankle.x, leg.ankle.y, far ? 2.6 : 3.2, {far});
  g.restore();
  drawFoot(g, leg, far);
}

export function drawFarLeg(g, pose, ctx, q) {
  if (!pose?.pelican?.legFar) return;
  drawLeg(g, pose.pelican.legFar, true, ctx, q);
}

export function drawNearLeg(g, pose, ctx, q) {
  if (!pose?.pelican?.legNear) return;
  drawLeg(g, pose.pelican.legNear, false, ctx, q);
}

// ---------------------------------------------------------------------------
// 尾 / 翅
// ---------------------------------------------------------------------------

function drawTail(g, pose, far) {
  const tail = pose?.pelican?.tail;
  if (!tail?.feathers) return;
  for (let i = 0; i < tail.feathers.length; i++) {
    const f = tail.feathers[i];
    g.save();
    leafPath(g, f.base, f.ctrl, f.tip, f.width * 1.35);
    g.fillStyle = rgba(i % 3 === 0 ? C.vermDeep : i % 3 === 1 ? C.indigoDeep : C.leather2, 0.94);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.55);
    g.lineWidth = 0.9;
    g.stroke();
    // 羽轴
    g.strokeStyle = rgba(C.leather0, 0.8);
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(f.base.x, f.base.y);
    g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
    g.stroke();
    // 羽尖刻孔
    const t = 0.7;
    const hx = (1 - t) * (1 - t) * f.base.x + 2 * (1 - t) * t * f.ctrl.x + t * t * f.tip.x;
    const hy = (1 - t) * (1 - t) * f.base.y + 2 * (1 - t) * t * f.ctrl.y + t * t * f.tip.y;
    hole(g, hx, hy, 1.5, 3.8, f.angle + Math.PI / 2, 0.58);
    g.restore();
  }
}

function drawWing(g, pose, ctx, q, far) {
  const w = far ? pose?.pelican?.wingFar : pose?.pelican?.wingNear;
  if (!w?.outline) return;
  const b = bounds(w.outline);
  g.save();
  g.globalAlpha = far ? 0.78 : 1;
  traceSmooth(g, w.outline, true);
  // 近翅比身体暗一档：读成"身侧的翅"，而不是贴在身上的浅色第二个头。
  g.fillStyle = rgba(far ? C.leather2 : C.leather1, far ? 0.82 : 0.98);
  g.fill();
  amberInside(g, w.outline, b, far ? 0.2 : 0.46);
  // 前缘：深色翼骨 + 金线 + 暖高光，明确是"翅的前缘"而不是鸟喙。
  if (!far && w.leading) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = rgba(C.leather0, 0.9);
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(w.leading[0].x, w.leading[0].y);
    for (let i = 1; i < w.leading.length; i++) g.lineTo(w.leading[i].x, w.leading[i].y);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.6);
    g.lineWidth = 1.1;
    g.stroke();
    g.strokeStyle = rgba(C.amberPale, 0.55);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(w.leading[0].x, w.leading[0].y - 1.2);
    for (let i = 1; i < w.leading.length; i++) g.lineTo(w.leading[i].x, w.leading[i].y - 1.2);
    g.stroke();
    g.restore();
  }
  if (w.trailing) {
    g.save();
    g.strokeStyle = rgba(C.gold, far ? 0.28 : 0.55);
    g.lineWidth = far ? 0.7 : 1.2;
    g.beginPath();
    g.moveTo(w.trailing[0].x, w.trailing[0].y);
    for (let i = 1; i < w.trailing.length; i++) g.lineTo(w.trailing[i].x, w.trailing[i].y);
    g.stroke();
    g.restore();
  }
  traceSmooth(g, w.outline, true);
  g.strokeStyle = rgba(C.leather0, 0.9);
  g.lineWidth = far ? 1.4 : 2.0;
  g.stroke();
  g.strokeStyle = rgba(C.gold, far ? 0.45 : 0.85);
  g.lineWidth = far ? 0.9 : 1.8;
  g.stroke();

  // 翼骨/羽轴
  g.save();
  traceSmooth(g, w.outline, true);
  g.clip();
  g.strokeStyle = rgba(C.leather0, 0.8);
  g.lineWidth = far ? 1.2 : 1.8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w.shoulder.x, w.shoulder.y);
  g.lineTo(w.elbow.x, w.elbow.y);
  g.lineTo(w.wrist.x, w.wrist.y);
  g.stroke();
  g.strokeStyle = rgba(C.gold, far ? 0.25 : 0.42);
  g.lineWidth = 0.55;
  g.stroke();
  g.restore();

  // 初级飞羽不画：腕部已由圆头翼指 + 覆羽线交代；小羽片之间的透光缝
  // 在 1080p 会读成一排白色尖齿，近翅/远翅都省略，只保留覆羽线。

  // 覆羽：只画羽线，不填三角，避免读成"牙齿"
  for (const c of w.coverts ?? []) {
    g.save();
    g.strokeStyle = rgba(C.leather0, far ? 0.5 : 0.68);
    g.lineWidth = far ? 1.0 : 1.3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(c.base.x, c.base.y);
    g.quadraticCurveTo(c.ctrl.x, c.ctrl.y, c.tip.x, c.tip.y);
    g.stroke();
    g.strokeStyle = rgba(C.gold, far ? 0.22 : 0.4);
    g.lineWidth = 0.5;
    g.stroke();
    g.restore();
  }

  // 腕部三根圆头"翼指"扣住车把（圆头，不是尖齿）。
  const W = w.wrist;
  if (!far && W) {
    const grip = w.grip ?? {x: W.x + 6, y: W.y - 6};
    const fingers = [
      {sx: W.x + 1.5, sy: W.y - 5.0, cx: W.x + 7.0, cy: W.y - 9.5, ex: W.x + 13.5, ey: W.y - 8.0},
      {sx: W.x + 2.5, sy: W.y - 1.5, cx: W.x + 8.5, cy: W.y - 6.5, ex: W.x + 15.0, ey: W.y - 4.0},
      {sx: W.x + 3.0, sy: W.y + 2.0, cx: W.x + 8.0, cy: W.y - 2.5, ex: W.x + 14.0, ey: W.y + 1.0},
    ];
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 腕掌
    g.fillStyle = rgba(C.leather3, 0.98);
    g.beginPath();
    g.ellipse(W.x + 2.0, W.y - 1.5, 6.6, 5.0, -0.55, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.75);
    g.lineWidth = 0.9;
    g.stroke();
    for (const f of fingers) {
      g.strokeStyle = rgba(C.leather0, 0.92);
      g.lineWidth = 5.6;
      g.beginPath();
      g.moveTo(f.sx, f.sy);
      g.quadraticCurveTo(f.cx, f.cy, f.ex, f.ey);
      g.stroke();
      g.strokeStyle = rgba(C.leather3, 0.98);
      g.lineWidth = 4.0;
      g.beginPath();
      g.moveTo(f.sx, f.sy);
      g.quadraticCurveTo(f.cx, f.cy, f.ex, f.ey);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.55);
      g.lineWidth = 0.65;
      g.beginPath();
      g.moveTo(f.sx, f.sy);
      g.quadraticCurveTo(f.cx, f.cy, f.ex, f.ey);
      g.stroke();
    }
    // 车把上方的高光，强调"握住"
    g.strokeStyle = rgba(C.goldPale, 0.5);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(grip.x - 3, grip.y - 1);
    g.lineTo(grip.x + 12, grip.y - 7);
    g.stroke();
    g.restore();
  }

  // 关节：短金缝线，不用亮芯销钉（亮芯会读成眼睛）。
  if (!far && W) {
    const axis = Math.atan2(W.y - w.shoulder.y, W.x - w.shoulder.x);
    const nx = Math.cos(axis + Math.PI / 2);
    const ny = Math.sin(axis + Math.PI / 2);
    const stitch = (p, n) => {
      g.save();
      g.strokeStyle = rgba(C.gold, 0.55);
      g.lineWidth = 0.9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(p.x - nx * n, p.y - ny * n);
      g.lineTo(p.x + nx * n, p.y + ny * n);
      g.stroke();
      g.strokeStyle = rgba(C.leather0, 0.75);
      g.lineWidth = 0.45;
      g.beginPath();
      g.moveTo(p.x - nx * n * 0.55, p.y - ny * n * 0.55);
      g.lineTo(p.x + nx * n * 0.55, p.y + ny * n * 0.55);
      g.stroke();
      g.restore();
    };
    stitch(w.shoulder, 3.0);
    stitch(w.elbow, 2.6);
    stitch(W, 2.0);
  }

  // 翼膜上的小穿孔：沿后缘排，不放在关节轴线上。
  if (!far && w.trailing?.length > 7) {
    for (const i of [3, 6]) {
      const p = w.trailing[i];
      hole(g, p.x - 4, p.y + 2, 1.0, 1.7, 0.35, 0.45);
    }
  }
  g.restore();
}

export function drawFarWing(g, pose, ctx, q) {
  drawWing(g, pose, ctx, q, true);
}

export function drawNearWing(g, pose, ctx, q) {
  drawWing(g, pose, ctx, q, false);
}

// ---------------------------------------------------------------------------
// 身体 / 颈 / 头 / 喙 / 冠
// ---------------------------------------------------------------------------

function drawBody(g, pose) {
  const body = pose?.pelican?.body;
  if (!body?.smooth) return;
  const b = bounds(body.smooth);
  g.save();
  g.globalAlpha = 0.99;
  traceSmooth(g, body.smooth, true);
  g.fillStyle = rgba(C.leather2, 0.99);
  g.fill();
  amberInside(g, body.smooth, b, 0.42);
  // 胸腹的奶白透光面：让身体不是一块均匀的褐色
  g.save();
  traceSmooth(g, body.smooth, true);
  g.clip();
  const breast = g.createLinearGradient(b.x0, b.y0 + b.h * 0.4, b.x0, b.y1);
  breast.addColorStop(0, rgba(C.amberPale, 0.05));
  breast.addColorStop(0.55, rgba(C.clothHot, 0.20));
  breast.addColorStop(1, rgba(C.amberPale, 0.06));
  g.fillStyle = breast;
  g.beginPath();
  g.ellipse(b.x0 + b.w * 0.5, b.y0 + b.h * 0.78, b.w * 0.34, b.h * 0.24, 0.08, 0, TAU);
  g.fill();
  g.restore();

  // 背部金线
  if (body.backLine) {
    g.save();
    traceSmooth(g, body.backLine, false);
    g.strokeStyle = rgba(C.leather0, 0.85);
    g.lineWidth = 2.2;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.65);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // 羽排：深色羽线 + 羽尖透光孔
  for (const row of body.featherRows ?? []) {
    for (const f of row.items ?? []) {
      g.save();
      g.strokeStyle = rgba(C.leather0, 0.8);
      g.lineWidth = 1.15;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(f.base.x, f.base.y);
      g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.32);
      g.lineWidth = 0.5;
      g.stroke();
      hole(g, f.tip.x - 0.5, f.tip.y + 0.5, 0.75, 1.6, 0.1, 0.45);
      g.restore();
    }
  }

  // 肩羽：画成羽线而不是黑色三角，避免读成"牙齿"
  for (const s of body.scapulars ?? []) {
    g.save();
    g.strokeStyle = rgba(C.leather0, 0.62);
    g.lineWidth = 1.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(s.base.x, s.base.y);
    g.quadraticCurveTo(s.ctrl.x, s.ctrl.y, s.tip.x, s.tip.y);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.4);
    g.lineWidth = 0.55;
    g.stroke();
    g.restore();
  }

  // 腹侧的卷草刻线
  const cx = b.x0 + b.w * 0.62;
  const cy = b.y0 + b.h * 0.68;
  g.save();
  g.strokeStyle = rgba(C.gold, 0.30);
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(cx - 14, cy + 4);
  g.bezierCurveTo(cx - 6, cy - 10, cx + 6, cy + 14, cx + 14, cy - 2);
  g.stroke();
  g.restore();
  for (let i = 0; i < 5; i++) {
    const hx = b.x0 + b.w * (0.18 + i * 0.105);
    const hy = b.y0 + b.h * (0.7 + 0.04 * Math.sin(i * 1.9));
    hole(g, hx, hy, 2.4, 1.2, -0.25, 0.58);
  }
  hole(g, b.x0 + b.w * 0.7, b.y0 + b.h * 0.56, 1.6, 2.4, 0.3, 0.5);
  hole(g, b.x0 + b.w * 0.74, b.y0 + b.h * 0.62, 1.2, 1.8, -0.1, 0.45);

  // 外轮廓
  traceSmooth(g, body.smooth, true);
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 2.0;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.7);
  g.lineWidth = 1.1;
  g.stroke();
  g.restore();
}

function drawNeck(g, pose) {
  const n = pose?.pelican?.neckDetail;
  if (!n?.path || !n.widths) return;
  const band = ribbon(n.path, n.widths);
  g.save();
  traceSmooth(g, band, true);
  g.fillStyle = rgba(C.leather1, 0.98);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 1.7;
  g.stroke();
  amberInside(g, band, bounds(band), 0.3);

  // 关节缝 + 颈侧刻孔
  for (const i of [4, 9, 14]) {
    const a = n.path[i];
    const b = n.path[Math.min(n.path.length - 1, i + 1)];
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    const half = (n.widths[i] ?? 6) * 0.6;
    g.strokeStyle = rgba(C.leather0, 0.8);
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(a.x + (nx / len) * half, a.y + (ny / len) * half);
    g.lineTo(a.x - (nx / len) * half, a.y - (ny / len) * half);
    g.stroke();
  }
  for (let i = 3; i < n.path.length - 2; i += 3) {
    const p = n.path[i];
    hole(g, p.x + 1.2, p.y, 0.8, 1.3, 0.5, 0.5);
  }
  g.save();
  g.fillStyle = rgba(C.goldPale, 0.55);
  for (let i = 2; i < n.path.length - 2; i += 4) {
    const p = n.path[i];
    g.beginPath();
    g.arc(p.x - 1.4, p.y + 0.6, 1.1, 0, TAU);
    g.fill();
  }
  g.restore();
  traceSmooth(g, band, true);
  g.strokeStyle = rgba(C.gold, 0.52);
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();

  // 颈根的朱砂颈圈
  if (n.from) {
    const a = n.path?.[0];
    const b2 = n.path?.[1];
    if (a && b2) {
      const ang = Math.atan2(b2.y - a.y, b2.x - a.x);
      g.save();
      g.translate(a.x, a.y);
      g.rotate(ang + Math.PI / 2);
      g.strokeStyle = rgba(C.verm, 0.95);
      g.lineWidth = 4.2;
      g.beginPath();
      g.ellipse(0, 0, 8.0, 3.2, 0, 0, TAU);
      g.stroke();
      g.strokeStyle = rgba(C.gold, 0.65);
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(0, 0, 8.6, 3.7, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
  }
  if (n.from) pin(g, n.from.x, n.from.y, 3.8, {});
  if (n.mid) pin(g, n.mid.x, n.mid.y, 3.2, {});
}

function drawHead(g, pose) {
  const h = pose?.pelican?.headDetail;
  if (!h?.smooth) return;
  const b = bounds(h.smooth);
  g.save();
  traceSmooth(g, h.smooth, true);
  g.fillStyle = rgba(C.leather2, 0.99);
  g.fill();
  amberInside(g, h.smooth, b, 0.44);

  // 脸颊卷草刻线 + 透光孔
  g.save();
  g.strokeStyle = rgba(C.gold, 0.38);
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(b.x0 + b.w * 0.24, b.y0 + b.h * 0.62);
  g.bezierCurveTo(b.x0 + b.w * 0.42, b.y0 + b.h * 0.45, b.x0 + b.w * 0.44, b.y0 + b.h * 0.8, b.x0 + b.w * 0.58, b.y0 + b.h * 0.6);
  g.stroke();
  g.restore();
  hole(g, b.x0 + b.w * 0.33, b.y0 + b.h * 0.68, 1.2, 0.9, 0.2, 0.6);
  hole(g, b.x0 + b.w * 0.4, b.y0 + b.h * 0.74, 0.9, 0.7, -0.2, 0.55);

  traceSmooth(g, h.smooth, true);
  g.strokeStyle = rgba(C.leather0, 0.95);
  g.lineWidth = 2.1;
  g.stroke();
  g.strokeStyle = rgba(C.gold, 0.78);
  g.lineWidth = 1.2;
  g.stroke();
  g.restore();

  // 皮影杏仁眼
  const e = h.eye;
  if (e) {
    const r = Math.max(2, e.r || 4.6);
    g.save();
    g.beginPath();
    g.moveTo(e.x - r * 2.15, e.y + 0.3);
    g.quadraticCurveTo(e.x, e.y - r * 1.3, e.x + r * 2.2, e.y + 0.2);
    g.quadraticCurveTo(e.x, e.y + r * 1.35, e.x - r * 2.15, e.y + 0.3);
    g.closePath();
    g.fillStyle = rgba(C.cream, 0.95);
    g.fill();
    g.strokeStyle = rgba(C.leather0, 0.95);
    g.lineWidth = 1.2;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.85);
    g.lineWidth = 1.0;
    g.stroke();
    // 瞳
    g.fillStyle = rgba(C.leather0, 0.98);
    g.beginPath();
    g.arc(e.x + r * 0.12, e.y + r * 0.08, r * 0.46, 0, TAU);
    g.fill();
    g.fillStyle = rgba(C.white, 0.95);
    g.beginPath();
    g.arc(e.x - r * 0.08, e.y - r * 0.18, r * 0.17, 0, TAU);
    g.fill();
    // 眼线
    g.strokeStyle = rgba(C.verm, 0.75);
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(e.x - r * 1.65, e.y - r * 0.35);
    g.quadraticCurveTo(e.x, e.y - r * 1.35, e.x + r * 1.75, e.y - r * 0.35);
    g.stroke();
    g.restore();
  }
}

function drawBeak(g, pose, ctx, q) {
  const head = pose?.pelican?.head;
  const bd = pose?.pelican?.beakDetail;
  if (!head || !bd) return;
  const ang = glanceAngle(ctx?.localX, ctx?.localT);
  g.save();
  g.translate(head.x, head.y);
  g.rotate(ang);
  g.translate(-head.x, -head.y);

  // 上喙
  const top = bd.topOutline;
  if (top?.length) {
    g.save();
    traceSmooth(g, top, true);
    g.fillStyle = rgba(C.leather2, 0.98);
    g.fill();
    g.save();
    traceSmooth(g, top, true);
    g.clip();
    const bb = bounds(top);
    const grad = g.createLinearGradient(bb.x0, bb.y0, bb.x1, bb.y1);
    grad.addColorStop(0, rgba(C.amber, 0.45));
    grad.addColorStop(0.55, rgba(C.amberPale, 0.35));
    grad.addColorStop(1, rgba(C.amberDeep, 0.5));
    g.fillStyle = grad;
    g.fillRect(bb.x0 - 4, bb.y0 - 4, bb.w + 8, bb.h + 8);
    // 喙上的纵向刻线
    g.strokeStyle = rgba(C.leather0, 0.55);
    g.lineWidth = 0.7;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const dy = (i - 1) * 2.4;
      g.moveTo(bb.x0 + 6, bb.y0 + bb.h * 0.45 + dy);
      g.quadraticCurveTo(bb.x0 + bb.w * 0.55, bb.y0 + bb.h * 0.4 + dy, bb.x1 - 4, bb.y0 + bb.h * 0.5 + dy);
    }
    g.stroke();
    g.restore();
    traceSmooth(g, top, true);
    g.strokeStyle = rgba(C.leather0, 0.95);
    g.lineWidth = 2.0;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.75);
    g.lineWidth = 1.1;
    g.stroke();
    // 金脊线
    if (bd.ridge) {
      g.save();
      g.strokeStyle = rgba(C.goldPale, 0.78);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(bd.ridge[0].x, bd.ridge[0].y);
      for (let i = 1; i < bd.ridge.length; i++) g.lineTo(bd.ridge[i].x, bd.ridge[i].y);
      g.stroke();
      g.restore();
    }
    // 鼻孔
    if (bd.ridge?.length > 2) {
      const n0 = bd.ridge[2];
      hole(g, n0.x, n0.y + 2.0, 1.1, 0.7, 0, 0.55);
      const n1 = bd.ridge[4];
      hole(g, n1.x, n1.y + 2.2, 0.9, 0.6, 0, 0.5);
    }
    // 喙尖钩子的高光
    if (bd.hookTip) {
      g.save();
      g.strokeStyle = rgba(C.goldPale, 0.55);
      g.lineWidth = 1.0;
      g.beginPath();
      g.arc(bd.hookTip.x, bd.hookTip.y, 2.2, -0.3, 1.2);
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  // 喉囊
  const pouch = bd.pouch;
  if (pouch?.outline?.length) {
    g.save();
    traceSmooth(g, pouch.outline, true);
    g.fillStyle = rgba(C.vermDeep, 0.52);
    g.fill();
    g.save();
    traceSmooth(g, pouch.outline, true);
    g.clip();
    const pb = bounds(pouch.outline);
    const pg = g.createLinearGradient(pb.x0, pb.y0, pb.x1, pb.y1);
    pg.addColorStop(0, rgba(C.verm, 0.50));
    pg.addColorStop(0.45, rgba(C.amber, 0.38));
    pg.addColorStop(1, rgba(C.vermDeep, 0.66));
    g.fillStyle = pg;
    g.fillRect(pb.x0 - 4, pb.y0 - 4, pb.w + 8, pb.h + 8);
    // 皮褶
    g.strokeStyle = rgba(C.leather0, 0.7);
    g.lineWidth = 1.1;
    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const sx = lerp(pb.x0 + pb.w * 0.1, pb.x1 - pb.w * 0.1, t);
      g.beginPath();
      g.moveTo(sx, pb.y0 + 2);
      g.quadraticCurveTo(sx + 3, pb.y0 + pb.h * 0.55, sx + 1, pb.y1 - 1);
      g.stroke();
    }
    // 喉囊里的小鱼（一本正经的皮影彩蛋）
    const fx = pouch.x + 2;
    const fy = pouch.y - pouch.ry * 0.15;
    g.fillStyle = rgba(C.leather0, 0.55);
    g.beginPath();
    g.ellipse(fx, fy, 5.2, 2.2, -0.2, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(fx + 4.5, fy);
    g.lineTo(fx + 8.2, fy - 2.8);
    g.lineTo(fx + 8.2, fy + 2.8);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.4);
    g.lineWidth = 0.5;
    g.stroke();
    g.fillStyle = rgba(C.clothHot, 0.7);
    g.beginPath();
    g.arc(fx - 2.2, fy - 0.3, 0.6, 0, TAU);
    g.fill();
    g.restore();
    // 囊顶的透光孔
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const x = lerp(pb.x0 + 8, pb.x1 - 8, t);
      hole(g, x, pb.y0 + 2.6 + Math.sin(t * Math.PI) * 1.2, 1.3, 0.9, 0, 0.6);
    }
    // 囊顶的深色喉褶
    g.fillStyle = rgba(C.leather0, 0.45);
    g.beginPath();
    g.ellipse(pb.x0 + 7, pb.y0 + 4.5, 6.5, 2.8, -0.2, 0, TAU);
    g.fill();
    traceSmooth(g, pouch.outline, true);
    g.strokeStyle = rgba(C.leather0, 0.92);
    g.lineWidth = 1.8;
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.62);
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  }

  // 上下喙之间的口缝
  if (bd.gape?.length) {
    g.save();
    g.strokeStyle = rgba(C.leather0, 0.85);
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(bd.gape[0].x, bd.gape[0].y);
    for (let i = 1; i < bd.gape.length; i++) g.lineTo(bd.gape[i].x, bd.gape[i].y);
    g.stroke();
    g.restore();
  }

  g.restore();
}

function drawCrest(g, pose) {
  const crest = pose?.pelican?.crest;
  if (!crest?.plumes) return;
  for (let i = 0; i < crest.plumes.length; i++) {
    const p = crest.plumes[i];
    const tip = {
      x: p.base.x + (p.tip.x - p.base.x) * 1.18,
      y: p.base.y + (p.tip.y - p.base.y) * 1.18,
    };
    g.save();
    leafPath(g, p.base, p.ctrl, tip, p.width * 1.4);
    g.fillStyle = rgba(i % 2 ? C.verm : C.vermDeep, 0.92);
    g.fill();
    g.strokeStyle = rgba(C.gold, 0.68);
    g.lineWidth = 0.9;
    g.stroke();
    hole(g, tip.x, tip.y, 0.9, 1.6, p.angle, 0.5);
    g.strokeStyle = rgba(C.leather0, 0.7);
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(p.base.x, p.base.y);
    g.quadraticCurveTo(p.ctrl.x, p.ctrl.y, tip.x, tip.y);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 公开层
// ---------------------------------------------------------------------------

export function drawPelicanBody(g, pose, ctx, q) {
  if (!pose?.pelican) return;
  drawTail(g, pose, true);
  drawFarWing(g, pose, ctx, q);
  drawBody(g, pose);
  drawNeck(g, pose);
  drawHead(g, pose);
  drawBeak(g, pose, ctx, q);
  drawCrest(g, pose);
  // 远端翼根销
  const farWing = pose.pelican.wingFar;
  if (farWing?.shoulder) pin(g, farWing.shoulder.x - 2, farWing.shoulder.y + 2, 3.2, {far: true});
}
