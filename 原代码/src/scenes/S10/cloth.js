// S10 · kelir（棉布幕）、木梁、blencong 油灯、穿孔灯匾。
//
// 一块被油灯照透的旧棉布：底色 + 织纹 + 折痕 + 补丁 + 灯晕 + 四角暗角。
// 灯匾「爪哇皮影戏」是穿孔铜/木匾，字是镂空的，光从字后透出来。
import {hashUnit} from '../../kit/prng.js';
import {
  C, H, LAMP, SEED, TAU, TITLE, W, clamp, clamp01, lerp, mix, rgba, smoothRange,
} from './palette.js';
import {qOf} from './motion.js';
import {beadRow, dots, glow, hole, scroll, traceSmooth} from './fx.js';

// ---------------------------------------------------------------------------
// kelir
// ---------------------------------------------------------------------------

function drawWeave(g) {
  // 竖线 + 横线各一条 path，一次 stroke；比逐条 stroke 省很多。
  g.save();
  g.strokeStyle = rgba(C.clothShade, 0.040);
  g.lineWidth = 0.62;
  g.beginPath();
  for (let i = 0; i < 124; i++) {
    const x = 6 + i * 12.1;
    const slant = (hashUnit(SEED.weave, i, 1) - 0.5) * 1.8;
    g.moveTo(x, 0);
    g.lineTo(x + slant, H);
  }
  for (let i = 0; i < 82; i++) {
    const y = 6 + i * 12.2;
    const slant = (hashUnit(SEED.weave, i, 2) - 0.5) * 1.6;
    g.moveTo(0, y);
    g.lineTo(W, y + slant);
  }
  g.stroke();

  // 粗一点的纬线（布纹的"竹节纱"）
  g.strokeStyle = rgba(C.clothHot, 0.026);
  g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i < 42; i++) {
    const y = 9 + i * 24.2;
    const x0 = hashUnit(SEED.weave, i, 3) * 180;
    const x1 = W - hashUnit(SEED.weave, i, 4) * 180;
    g.moveTo(x0, y);
    g.lineTo(x1, y + 0.5);
  }
  g.stroke();
  g.restore();

  // 短纤维
  g.save();
  g.strokeStyle = rgba(C.clothShade, 0.034);
  g.lineWidth = 0.55;
  g.beginPath();
  for (let i = 0; i < 58; i++) {
    const x = hashUnit(SEED.weave, i, 5) * W;
    const y = 60 + hashUnit(SEED.weave, i, 6) * 840;
    const a = hashUnit(SEED.weave, i, 7) * TAU;
    const l = 2 + hashUnit(SEED.weave, i, 8) * 7;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  g.stroke();
  g.restore();
}

function drawFolds(g) {
  const folds = [
    {x: 286, w: 58, a: 0.20},
    {x: 1016, w: 44, a: 0.16},
    {x: 1318, w: 62, a: 0.18},
  ];
  for (const f of folds) {
    const grad = g.createLinearGradient(f.x - f.w, 0, f.x + f.w, 0);
    grad.addColorStop(0, 'rgba(70,35,12,0)');
    grad.addColorStop(0.42, rgba(C.clothShade, f.a));
    grad.addColorStop(0.62, rgba(C.clothShade, f.a * 0.35));
    grad.addColorStop(1, 'rgba(70,35,12,0)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(f.x - f.w, 40, f.w * 2, 930);
    g.strokeStyle = rgba(C.clothHot, 0.09);
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(f.x + 2, 44);
    g.quadraticCurveTo(f.x + 9, 500, f.x + 3, 962);
    g.stroke();
    g.restore();
  }
}

function drawPatches(g) {
  const patches = [
    {x: 352, y: 596, w: 94, h: 70, rot: -0.035, tone: C.clothHot, a: 0.09},
    {x: 1112, y: 418, w: 78, h: 58, rot: 0.045, tone: C.clothShade, a: 0.09},
    {x: 128, y: 292, w: 64, h: 50, rot: 0.02, tone: C.clothLight, a: 0.08},
  ];
  for (const p of patches) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.globalAlpha = p.a;
    g.fillStyle = p.tone;
    g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    g.globalAlpha = p.a + 0.12;
    g.strokeStyle = rgba(C.clothEdge, 0.9);
    g.lineWidth = 0.8;
    g.setLineDash([3.2, 3.2]);
    g.strokeRect(-p.w / 2 + 2, -p.h / 2 + 2, p.w - 4, p.h - 4);
    g.restore();
  }
}

function drawStains(g) {
  for (let i = 0; i < 7; i++) {
    const x = 90 + hashUnit(SEED.cloth, i, 1) * 1320;
    const y = 110 + hashUnit(SEED.cloth, i, 2) * 700;
    const rx = 18 + hashUnit(SEED.cloth, i, 3) * 44;
    const ry = rx * (0.35 + hashUnit(SEED.cloth, i, 4) * 0.4);
    g.save();
    g.globalAlpha = 0.035 + hashUnit(SEED.cloth, i, 5) * 0.025;
    g.fillStyle = C.clothShade;
    g.beginPath();
    g.ellipse(x, y, rx, ry, hashUnit(SEED.cloth, i, 6) * 0.8, 0, TAU);
    g.fill();
    g.globalAlpha *= 0.5;
    g.strokeStyle = C.clothEdge;
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }
}

function drawPinholes(g) {
  g.save();
  g.fillStyle = rgba(C.clothHot, 0.42);
  g.beginPath();
  for (let i = 0; i < 34; i++) {
    const u = hashUnit(SEED.pin, i, 1);
    const v = hashUnit(SEED.pin, i, 2);
    const x = 40 + u * 1420;
    const y = 70 + v * 760;
    const r = 0.45 + hashUnit(SEED.pin, i, 3) * 1.15;
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  g.fill();
  g.restore();

  // 三枚磨破的小洞：深色芯 + 亮边
  for (let i = 0; i < 3; i++) {
    const x = 210 + hashUnit(SEED.pin, i, 7) * 1080;
    const y = 180 + hashUnit(SEED.pin, i, 8) * 520;
    g.save();
    g.fillStyle = rgba(C.clothEdge, 0.55);
    g.beginPath();
    g.ellipse(x, y, 2.6, 1.7, hashUnit(SEED.pin, i, 9) * 1.2, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.clothHot, 0.22);
    g.lineWidth = 0.6;
    g.stroke();
    g.restore();
  }
}

function drawSeamLine(g) {
  g.save();
  g.strokeStyle = rgba(C.clothShade, 0.26);
  g.lineWidth = 0.85;
  g.beginPath();
  g.moveTo(0, 700);
  g.quadraticCurveTo(380, 703, 760, 700);
  g.quadraticCurveTo(1130, 697, W, 700);
  g.stroke();
  g.strokeStyle = rgba(C.clothHot, 0.055);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 701.6);
  g.quadraticCurveTo(380, 704.6, 760, 701.6);
  g.quadraticCurveTo(1130, 698.6, W, 701.6);
  g.stroke();
  g.setLineDash([5, 7]);
  g.strokeStyle = rgba(C.clothShade, 0.28);
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(0, 692);
  g.quadraticCurveTo(380, 695, 760, 692);
  g.quadraticCurveTo(1130, 689, W, 692);
  g.stroke();
  g.restore();
}

export function drawCloth(g, ctx, q) {
  const t = Number.isFinite(q) ? q : 0;
  // 底色：上暗（木梁影子）→ 中亮 → 下暖。
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, C.clothShade);
  base.addColorStop(0.055, C.clothDeep);
  base.addColorStop(0.24, C.clothMid);
  base.addColorStop(0.48, C.clothLight);
  base.addColorStop(0.72, C.clothMid);
  base.addColorStop(0.9, C.clothDeep);
  base.addColorStop(1, C.clothShade);
  g.save();
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 油灯的宽光晕（真实画面里是 blencong 照透布）。
  g.save();
  g.globalCompositeOperation = 'lighter';
  glow(g, LAMP.x, LAMP.y, 30, 760, [
    [0, rgba(C.clothHot, 0.30)],
    [0.12, rgba(C.amberHot, 0.11)],
    [0.45, rgba(C.amber, 0.035)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  glow(g, LAMP.x, LAMP.y + 20, 420, 1180, [
    [0, rgba(C.clothLight, 0.065)],
    [0.55, rgba(C.amber, 0.02)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.restore();

  drawWeave(g);
  drawFolds(g);
  drawPatches(g);
  drawStains(g);
  drawSeamLine(g);
  drawPinholes(g);

  // 四角暗角：中心留亮，四周变旧棕。
  const vig = g.createRadialGradient(LAMP.x, LAMP.y, 300, LAMP.x, LAMP.y, 1180);
  vig.addColorStop(0, 'rgba(30,12,4,0)');
  vig.addColorStop(0.52, 'rgba(30,12,4,0.14)');
  vig.addColorStop(0.80, 'rgba(24,9,3,0.48)');
  vig.addColorStop(1, 'rgba(18,7,2,0.76)');
  g.save();
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  const topShade = g.createLinearGradient(0, 0, 0, 140);
  topShade.addColorStop(0, 'rgba(20,8,3,0.45)');
  topShade.addColorStop(1, 'rgba(20,8,3,0)');
  g.fillStyle = topShade;
  g.fillRect(0, 0, W, 140);
  const bottomShade = g.createLinearGradient(0, 820, 0, H);
  bottomShade.addColorStop(0, 'rgba(20,8,3,0)');
  bottomShade.addColorStop(1, 'rgba(18,7,2,0.38)');
  g.fillStyle = bottomShade;
  g.fillRect(0, 820, W, H - 820);
  g.restore();

  // 灯芯在布上的呼吸：极淡的暖斑，读 q（10 fps）。
  const breath = 0.5 + 0.5 * Math.sin(t * 1.35 - 0.6);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.028 + 0.012 * breath;
  g.fillStyle = C.clothHot;
  g.beginPath();
  g.ellipse(LAMP.x, LAMP.y + 30, 200, 150, 0, 0, TAU);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// 顶梁
// ---------------------------------------------------------------------------

export function drawTopBeam(g) {
  const grad = g.createLinearGradient(0, 0, 0, 38);
  grad.addColorStop(0, '#181008');
  grad.addColorStop(0.4, '#3A2314');
  grad.addColorStop(0.8, '#2A170D');
  grad.addColorStop(1, '#120A05');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, W, 38);
  // 木纹
  g.strokeStyle = rgba(C.clothShade, 0.16);
  g.lineWidth = 0.7;
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const y = 4 + i * 3.0;
    g.moveTo(0, y);
    g.lineTo(W, y + Math.sin(i * 1.7) * 0.7);
  }
  g.stroke();
  // 金线 + 底影
  g.strokeStyle = rgba(C.gold, 0.62);
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(0, 37);
  g.lineTo(W, 37);
  g.stroke();
  g.fillStyle = 'rgba(15,7,2,0.28)';
  g.fillRect(0, 38, W, 8);
  // 两端卷草
  scroll(g, 44, 17, 1.0, 1, C.gold, 0.42, 1.1);
  scroll(g, 1456, 17, 1.0, -1, C.gold, 0.42, 1.1);
  // 铜钉
  beadRow(g, {x: 110, y: 18}, {x: 1390, y: 18}, 11, 1.9, C.gold, 0.5);
  // 灯匾吊环
  for (const x of [690, 810]) {
    g.strokeStyle = rgba(C.gold, 0.7);
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, 38, 5.5, 0, TAU);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// blencong 灯（真实画面里灯在幕后，画面只看到灯焰穿透布面的光）
// ---------------------------------------------------------------------------

function drawSmoke(g, t) {
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(t * 2.1 + i * 2.1) * (10 + i * 5);
    const baseX = LAMP.x - 7 + i * 7;
    g.save();
    g.globalAlpha = 0.10 - i * 0.02;
    g.strokeStyle = C.smoke;
    g.lineWidth = 7 - i * 1.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(baseX, LAMP.y - 46);
    g.bezierCurveTo(baseX - 26 + sway, LAMP.y - 100, baseX + 30 - sway * 0.6, LAMP.y - 160, baseX + sway * 0.6, LAMP.y - 220);
    g.stroke();
    g.globalAlpha = 0.05;
    g.strokeStyle = C.clothHot;
    g.lineWidth = 1.1;
    g.stroke();
    g.restore();
  }
}

export function drawLamp(g, ctx, q) {
  const t = Number.isFinite(q) ? q : 0;
  const flick = 0.94 + 0.06 * Math.sin(t * 9.3) + 0.03 * Math.sin(t * 21.7 + 1.1);
  const beat = Math.exp(-(((t % 0.5) + 0.5) % 0.5) * 6.0);
  const pulse = clamp(0.9 + 0.08 * beat + 0.02 * Math.sin(t * 1.3), 0.85, 1.08);

  drawSmoke(g, t);

  // 中央吊链
  g.save();
  g.strokeStyle = rgba(C.goldDeep, 0.55);
  g.lineWidth = 1.2;
  for (let i = 0; i < 10; i++) {
    const y = 44 + i * 20.5;
    g.beginPath();
    g.ellipse(LAMP.x, y, 2.4, 5.2, i % 2 ? 0.45 : -0.45, 0, TAU);
    g.stroke();
  }
  g.restore();

  // 悬挂的黄铜灯架：横杆 + 卷草 + 两根小吊链 + 浅油碗。
  // 灯体不挡在光芯正前方，避免出现"脸"一样的暗块。
  g.save();
  g.fillStyle = rgba(C.leather0, 0.55);
  g.strokeStyle = rgba(C.gold, 0.55);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(LAMP.x - 30, LAMP.y - 54);
  g.lineTo(LAMP.x + 30, LAMP.y - 54);
  g.lineTo(LAMP.x + 22, LAMP.y - 46);
  g.lineTo(LAMP.x - 22, LAMP.y - 46);
  g.closePath();
  g.fill();
  g.stroke();
  scroll(g, LAMP.x - 34, LAMP.y - 56, 0.65, 1, C.gold, 0.42, 0.9);
  scroll(g, LAMP.x + 34, LAMP.y - 56, 0.65, -1, C.gold, 0.42, 0.9);
  // 两根细吊链
  g.strokeStyle = rgba(C.goldDeep, 0.5);
  g.lineWidth = 0.9;
  for (const sx of [-22, 22]) {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(LAMP.x + sx, LAMP.y - 44 + i * 8, 1.2, 2.6, i % 2 ? 0.4 : -0.4, 0, TAU);
      g.stroke();
    }
  }
  // 浅油碗
  g.fillStyle = rgba(C.leather0, 0.72);
  g.beginPath();
  g.ellipse(LAMP.x, LAMP.y + 38, 23, 5.5, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.6);
  g.lineWidth = 1.0;
  g.stroke();
  g.fillStyle = rgba(C.amberHot, 0.35);
  g.beginPath();
  g.ellipse(LAMP.x, LAMP.y + 36, 13, 2.6, 0, 0, TAU);
  g.fill();
  g.restore();

  // 灯焰：小而暖的芯 + 柔和橙晕；不做纯白大光球。
  g.save();
  g.globalCompositeOperation = 'lighter';
  glow(g, LAMP.x, LAMP.y, 2, 150 * pulse, [
    [0, rgba(C.clothHot, 0.52 * flick)],
    [0.18, rgba(C.amberHot, 0.30)],
    [0.55, rgba(C.amber, 0.12)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  glow(g, LAMP.x, LAMP.y + 32, 40, 470, [
    [0, rgba(C.amberHot, 0.10)],
    [0.5, rgba(C.amber, 0.05)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.restore();

  // 火焰形状 + 灯芯（高度随闪烁微微变化）
  g.save();
  g.fillStyle = rgba(C.white, 0.78 * flick);
  g.beginPath();
  g.moveTo(LAMP.x, LAMP.y - 30 - 5 * flick);
  g.bezierCurveTo(LAMP.x + 8, LAMP.y - 16, LAMP.x + 6, LAMP.y - 2, LAMP.x, LAMP.y + 4);
  g.bezierCurveTo(LAMP.x - 6, LAMP.y - 2, LAMP.x - 8, LAMP.y - 16, LAMP.x, LAMP.y - 30 - 5 * flick);
  g.fill();
  g.fillStyle = rgba(C.amberHot, 0.62);
  g.beginPath();
  g.ellipse(LAMP.x, LAMP.y + 3, 5.4, 7.0, 0, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.leather0, 0.75);
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(LAMP.x, LAMP.y + 7);
  g.lineTo(LAMP.x, LAMP.y + 30);
  g.stroke();
  g.restore();

  // 光晕环（很淡，像灯在布上的一圈圈热浪）
  g.save();
  g.strokeStyle = rgba(C.gold, 0.07);
  g.lineWidth = 0.9;
  for (const r of [104, 166, 238]) {
    g.beginPath();
    g.arc(LAMP.x, LAMP.y + 10, r + Math.sin(t * 1.1 + r) * 2.0, 0, TAU);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 穿孔灯匾「爪哇皮影戏」
// ---------------------------------------------------------------------------

function plaquePath(g, cx, cy, w, h) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const t = cy - h / 2;
  const b = cy + h / 2;
  g.beginPath();
  g.moveTo(l + 18, t);
  g.lineTo(r - 18, t);
  g.quadraticCurveTo(r, t, r - 2, t + 16);
  g.lineTo(r - 12, b - 24);
  g.quadraticCurveTo(r - 20, b, cx, b + 10);
  g.quadraticCurveTo(l + 20, b, l + 12, b - 24);
  g.lineTo(l + 2, t + 16);
  g.quadraticCurveTo(l, t, l + 18, t);
  g.closePath();
}

function chain(g, x, y0, y1) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, (i + 0.5) / n);
    g.save();
    g.strokeStyle = rgba(C.goldDeep, 0.82);
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(x, y, 2.5, 4.6, i % 2 ? 0.55 : -0.55, 0, TAU);
    g.stroke();
    g.strokeStyle = rgba(C.gold, 0.32);
    g.lineWidth = 0.45;
    g.stroke();
    g.restore();
  }
}

export function drawTitlePlaque(g, ctx, q) {
  const t = Number.isFinite(q) ? q : 0;
  chain(g, 690, 38, TITLE.chainY);
  chain(g, 810, 38, TITLE.chainY);
  const sway = 0.006 * Math.sin(t * 1.35) + 0.003 * Math.sin(t * 3.1 + 0.5);

  g.save();
  g.translate(TITLE.x, TITLE.chainY);
  g.rotate(sway);
  g.translate(-TITLE.x, -TITLE.chainY);

  // 匾在布上的软影
  g.save();
  g.translate(5, 9);
  plaquePath(g, TITLE.x, TITLE.y, TITLE.w, TITLE.h);
  g.fillStyle = rgba(C.shadow, 0.32);
  g.shadowColor = rgba(C.shadow, 0.45);
  g.shadowBlur = 13;
  g.fill();
  g.restore();

  // 匾体
  const body = g.createLinearGradient(0, TITLE.y - TITLE.h / 2, 0, TITLE.y + TITLE.h / 2);
  body.addColorStop(0, '#4A2C16');
  body.addColorStop(0.45, '#2C170C');
  body.addColorStop(1, '#180C06');
  plaquePath(g, TITLE.x, TITLE.y, TITLE.w, TITLE.h);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = rgba(C.gold, 0.9);
  g.lineWidth = 1.6;
  g.stroke();
  g.save();
  plaquePath(g, TITLE.x, TITLE.y, TITLE.w - 12, TITLE.h - 12);
  g.strokeStyle = rgba(C.gold, 0.35);
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();

  // 边框穿孔：上下两排小菱形，光从孔里透出
  const holes = [];
  for (let i = 0; i < 13; i++) {
    const x = TITLE.x - 124 + i * 20.6;
    holes.push({x, y: TITLE.y - 35, r: 2.0});
    holes.push({x, y: TITLE.y + 35, r: 2.0});
  }
  for (let i = 0; i < 4; i++) {
    holes.push({x: TITLE.x - 138, y: TITLE.y - 18 + i * 12, r: 1.8});
    holes.push({x: TITLE.x + 138, y: TITLE.y - 18 + i * 12, r: 1.8});
  }
  for (const h of holes) hole(g, h.x, h.y, h.r, h.r * 1.45, Math.PI / 4, 0.7);

  // 匾顶火焰饰
  g.save();
  g.fillStyle = rgba(C.goldDeep, 0.9);
  g.beginPath();
  g.moveTo(TITLE.x, TITLE.y - TITLE.h / 2 - 13);
  g.quadraticCurveTo(TITLE.x + 8, TITLE.y - TITLE.h / 2 - 3, TITLE.x, TITLE.y - TITLE.h / 2 + 1);
  g.quadraticCurveTo(TITLE.x - 8, TITLE.y - TITLE.h / 2 - 3, TITLE.x, TITLE.y - TITLE.h / 2 - 13);
  g.fill();
  g.fillStyle = rgba(C.amberHot, 0.55);
  g.beginPath();
  g.ellipse(TITLE.x, TITLE.y - TITLE.h / 2 - 5, 2.2, 4.2, 0, 0, TAU);
  g.fill();
  g.restore();

  // 镂空汉字：后透灯光，先画一层光晕，再画实心，再描金边。
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fontMain = TITLE.weight + ' ' + TITLE.size + 'px ' + TITLE.font;
  g.font = TITLE.weight + ' ' + (TITLE.size + 4) + 'px ' + TITLE.font;
  g.fillStyle = rgba(C.amberHot, 0.42);
  g.shadowColor = rgba(C.amberHot, 0.9);
  g.shadowBlur = 18;
  g.fillText(TITLE.textZh, TITLE.x, TITLE.y + 3);
  g.shadowBlur = 0;
  g.font = fontMain;
  g.fillStyle = rgba(C.clothHot, 0.96);
  g.fillText(TITLE.textZh, TITLE.x, TITLE.y + 3);
  g.strokeStyle = rgba(C.goldPale, 0.62);
  g.lineWidth = 0.8;
  g.strokeText(TITLE.textZh, TITLE.x, TITLE.y + 3);
  g.restore();

  // 两枚小垂饰
  g.save();
  g.strokeStyle = rgba(C.vermDeep, 0.8);
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(TITLE.x - 126, TITLE.y + TITLE.h / 2 + 4);
  g.quadraticCurveTo(TITLE.x - 132, TITLE.y + TITLE.h / 2 + 16, TITLE.x - 128, TITLE.y + TITLE.h / 2 + 24);
  g.moveTo(TITLE.x + 126, TITLE.y + TITLE.h / 2 + 4);
  g.quadraticCurveTo(TITLE.x + 132, TITLE.y + TITLE.h / 2 + 16, TITLE.x + 128, TITLE.y + TITLE.h / 2 + 24);
  g.stroke();
  g.fillStyle = rgba(C.gold, 0.85);
  for (const x of [TITLE.x - 128, TITLE.x + 128]) {
    g.beginPath();
    g.arc(x, TITLE.y + TITLE.h / 2 + 26, 2.1, 0, TAU);
    g.fill();
  }
  g.restore();

  g.restore();
}

function drawValance(g) {
  // 顶梁下垂的一条蜡染帷幔（kain）：给上缘一点 Javanese 的织物层次。
  const y0 = 38;
  const y1 = 72;
  g.save();
  const grad = g.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, '#232A45');
  grad.addColorStop(0.55, C.batik);
  grad.addColorStop(1, '#10131F');
  g.fillStyle = grad;
  g.fillRect(0, y0, W, y1 - y0);
  // 上缘金线
  g.strokeStyle = rgba(C.batikGold, 0.8);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, y0 + 0.6);
  g.lineTo(W, y0 + 0.6);
  g.stroke();
  // 金色 parang 纹
  g.strokeStyle = rgba(C.batikGold, 0.38);
  g.lineWidth = 1.0;
  g.lineCap = 'round';
  g.beginPath();
  for (let row = 0; row < 2; row++) {
    const y = y0 + 10 + row * 9;
    for (let x = 8 + row * 14; x < W; x += 36) {
      g.moveTo(x, y + 4);
      g.quadraticCurveTo(x + 7, y - 4, x + 14, y + 1);
      g.quadraticCurveTo(x + 21, y + 6, x + 28, y - 1);
    }
  }
  g.stroke();
  // 下缘的小扇贝 + 流苏
  for (let i = 0; i < 30; i++) {
    const x = 25 + i * 50;
    g.beginPath();
    g.moveTo(x - 22, y1 - 1);
    g.quadraticCurveTo(x, y1 + 13, x + 22, y1 - 1);
    g.closePath();
    g.fillStyle = rgba(C.batikDeep, 0.95);
    g.fill();
    g.strokeStyle = rgba(C.batikGold, 0.45);
    g.lineWidth = 0.8;
    g.stroke();
    // 流苏
    g.strokeStyle = rgba(C.batikGold, 0.25);
    g.lineWidth = 0.7;
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(x + k * 2.2, y1 + 5);
      g.lineTo(x + k * 2.2, y1 + 13);
      g.stroke();
    }
  }
  // 三角金饰（每 150 单位一枚）
  g.fillStyle = rgba(C.gold, 0.4);
  g.beginPath();
  for (let x = 75; x < W; x += 150) {
    g.moveTo(x, y0 + 3);
    g.lineTo(x + 4, y0 + 10);
    g.lineTo(x - 4, y0 + 10);
    g.closePath();
  }
  g.fill();
  g.restore();
}

export function drawClothLayer(g, ctx) {
  const q = qOf(ctx);
  drawCloth(g, ctx, q);
  drawTopBeam(g);
  drawValance(g);
  drawLamp(g, ctx, q);
  drawTitlePlaque(g, ctx, q);
}

export {drawSmoke};
