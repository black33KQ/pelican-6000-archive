// S07 · 材料：树皮纸（amatl）+ 石灰涂层 + 折痕 + 老化。
//
// 为什么这么"贵"：本版的辨识度有一半在材料上——不看文字、不看骑手，
// 只看底子也要能认出"这是一张玛雅抄本的纸"。所以纸必须有三层：
//   1) 树皮纤维（横向短纤维为主，纵向长纤维为辅）；
//   2) 石灰涂层（发粉的白垩云 + 细颗粒 + 局部脱落）；
//   3) 老化（铁锈斑、边缘手摸黑、折痕、颜料剥落）。
//
// 全部静态：在真实渲染里被 cache.js 烘成一张离屏图（只画一次）；
// 在无 OffscreenCanvas 的环境（如 Node 单测）里逐帧直绘，指令流一致。

import {BLUE, INK, LIME, OCHRE, PAPER, RED} from './palette.js';
import {PAGE, SEED} from './palette.js';
import {
  bloom, chips, fill, fillRect, gradBand, hashUnit, lerp, stroke, withAlpha,
} from './geo.js';

/** 一层"纸"：底色 → 云斑 → 纤维 → 白垩 → 锈斑 → 颗粒 → 边缘。 */
export function drawPaper(g) {
  const W = PAGE.w;
  const H = PAGE.h;
  // 1) 底色：极轻的上下渐变（上略亮、下略沉），不做"打光"
  gradBand(g, 0, 0, W, H, [
    [0, PAPER.warm],
    [0.32, PAPER.base],
    [0.72, PAPER.base],
    [1, PAPER.mid],
  ]);
  fillRect(g, 0, 0, W, H, PAPER.base, 0.35);

  // 2) 大团云斑：让纸"不是一块平色"
  for (let i = 0; i < 11; i++) {
    const x = hashUnit(SEED.paper, i, 1) * W;
    const y = hashUnit(SEED.paper, i, 2) * H;
    const rx = 150 + hashUnit(SEED.paper, i, 3) * 380;
    const ry = 90 + hashUnit(SEED.paper, i, 4) * 260;
    bloom(g, x, y, rx, ry, 0.05 + hashUnit(SEED.paper, i, 5) * 0.06,
      i % 3 === 0 ? PAPER.deep : PAPER.bright, hashUnit(SEED.paper, i, 6) * 0.4);
  }

  // 3) 树皮纤维：短纤维（横）+ 长纤维（微斜），颜色在两支之间跳
  fibreLayer(g, 300, 5, 12, 0.9);
  fibreLayer(g, 120, 22, 70, 0.55);

  // 4) 石灰涂层：发粉的白垩云 + 局部脱落（露出纸底）
  for (let i = 0; i < 30; i++) {
    const x = hashUnit(SEED.lime, i, 1) * W;
    const y = hashUnit(SEED.lime, i, 2) * H;
    const rx = 40 + hashUnit(SEED.lime, i, 3) * 190;
    const ry = 26 + hashUnit(SEED.lime, i, 4) * 120;
    bloom(g, x, y, rx, ry, 0.03 + hashUnit(SEED.lime, i, 5) * 0.055, LIME.white, hashUnit(SEED.lime, i, 6) * 0.2);
  }
  // 脱落：一小片一小片的"纸底"，边缘带一点深色
  for (let i = 0; i < 16; i++) {
    const x = 60 + hashUnit(SEED.lime, i, 11) * (W - 120);
    const y = 50 + hashUnit(SEED.lime, i, 12) * (H - 100);
    const r = 6 + hashUnit(SEED.lime, i, 13) * 26;
    bloom(g, x, y, r * 1.5, r * 0.8, 0.06, PAPER.base, hashUnit(SEED.lime, i, 14) * 3);
    bloom(g, x, y + r * 0.4, r, r * 0.32, 0.05, PAPER.shadow, 0);
  }

  // 5) 铁锈斑（foxing）：旧纸最诚实的年轮
  for (let i = 0; i < 34; i++) {
    const x = hashUnit(SEED.paper, 40 + i, 1) * W;
    const y = hashUnit(SEED.paper, 40 + i, 2) * H;
    const r = 5 + hashUnit(SEED.paper, 40 + i, 3) ** 2 * 34;
    bloom(g, x, y, r * 1.7, r * 1.1, 0.05 + hashUnit(SEED.paper, 40 + i, 4) * 0.05, LIME.stain, 0);
    bloom(g, x + r * 0.2, y - r * 0.2, r * 0.7, r * 0.5, 0.05, OCHRE.deep, 0);
  }
  // 锈斑里的小黑点
  const specks = [];
  for (let i = 0; i < 46; i++) {
    const x = hashUnit(SEED.paper, 90 + i, 1) * W;
    const y = hashUnit(SEED.paper, 90 + i, 2) * H;
    specks.push({x, y});
  }
  g.save();
  g.fillStyle = OCHRE.dark;
  for (let i = 0; i < specks.length; i++) {
    g.globalAlpha = 0.10 + hashUnit(SEED.paper, 120 + i, 3) * 0.13;
    const r = 0.6 + hashUnit(SEED.paper, 120 + i, 4) * 1.1;
    g.fillRect(specks[i].x, specks[i].y, r * 1.4, r);
  }
  g.restore();

  // 6) 纸面颗粒：极细的"齿"，压掉数码感
  g.save();
  for (let i = 0; i < 780; i++) {
    const x = hashUnit(SEED.paper, 200 + i, 1) * W;
    const y = hashUnit(SEED.paper, 200 + i, 2) * H;
    const v = hashUnit(SEED.paper, 200 + i, 3);
    g.globalAlpha = 0.05 + v * 0.07;
    g.fillStyle = v > 0.55 ? PAPER.bright : PAPER.shadow;
    g.fillRect(x, y, 1 + (v > 0.8 ? 1 : 0), 0.8 + v);
  }
  g.restore();

  // 7) 边缘：四边一圈"手摸黑" + 一点点纸刺
  edgeWear(g);
}

/** 纤维层：count 根，长度在 [len0, len1]，角度基本水平（±ang 弧度）。 */
function fibreLayer(g, count, len0, len1, alpha) {
  const W = PAGE.w;
  const H = PAGE.h;
  g.save();
  for (let i = 0; i < count; i++) {
    const u = hashUnit(SEED.paper, 300 + i, 1);
    const v = hashUnit(SEED.paper, 300 + i, 2);
    const x = -20 + u * (W + 40);
    const y = -10 + v * (H + 20);
    const len = lerp(len0, len1, hashUnit(SEED.paper, 300 + i, 3) ** 1.4);
    const ang = (hashUnit(SEED.paper, 300 + i, 4) - 0.5) * 0.5;
    const d = hashUnit(SEED.paper, 300 + i, 5);
    g.globalAlpha = alpha * (0.25 + 0.75 * d);
    g.fillStyle = d > 0.45 ? PAPER.fibre : PAPER.fibreHi;
    // 用两段短矩形拼一根纤维（比 arc 便宜，也比直线更像纸浆）
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    g.fillRect(x, y, Math.max(0.8, Math.abs(dx)), 0.5 + hashUnit(SEED.paper, 300 + i, 6) * 0.7);
    if (hashUnit(SEED.paper, 340 + i, 1) > 0.4) {
      g.globalAlpha = g.globalAlpha * 0.6;
      g.fillRect(x + dx * 0.55, y + dy, Math.max(0.7, Math.abs(dx) * 0.45), 0.45);
    }
  }
  g.restore();
}

/** 折痕：纸的，不是路的。四条竖带（500 / 1000 深，250 / 1250 浅）。 */
export function drawCreases(g) {
  const H = PAGE.h;
  const list = [
    {x: 250, k: 0.34},
    {x: 500, k: 1},
    {x: 1000, k: 1},
    {x: 1250, k: 0.34},
  ];
  for (const c of list) {
    const w = 30 * c.k + 8;
    // 阴影带（横向渐变：中间最深）
    gradBand(g, c.x - w, 0, w * 2, H, [
      [0, withAlpha(PAPER.shadow, 0)],
      [0.42, withAlpha(PAPER.shadow, 0.10 * c.k)],
      [0.5, withAlpha(PAPER.shadow, 0.16 * c.k)],
      [0.58, withAlpha(PAPER.shadow, 0.10 * c.k)],
      [1, withAlpha(PAPER.shadow, 0)],
    ], false);
    // 折线上的亮边（左）与暗线（右）
    const lit = [];
    const dark = [];
    for (let y = 24; y <= H - 24; y += 26) {
      const jx = (hashUnit(SEED.crease, c.x, y) - 0.5) * 1.6;
      lit.push([c.x - 2.2 + jx, y, c.x - 2.2 + jx, y + 26]);
      dark.push([c.x + 1.4 + jx, y, c.x + 1.4 + jx, y + 26]);
    }
    g.save();
    g.globalAlpha = 0.34 * c.k;
    g.strokeStyle = PAPER.bright;
    g.lineWidth = 2.2;
    for (const s of lit) {
      g.beginPath();
      g.moveTo(s[0], s[1]);
      g.lineTo(s[2], s[3]);
      g.stroke();
    }
    g.globalAlpha = 0.22 * c.k;
    g.strokeStyle = PAPER.shadow;
    g.lineWidth = 1.1;
    for (const s of dark) {
      g.beginPath();
      g.moveTo(s[0], s[1]);
      g.lineTo(s[2], s[3]);
      g.stroke();
    }
    g.restore();
    // 折痕上的磨损小段
    for (let i = 0; i < 4; i++) {
      const y = 120 + hashUnit(SEED.crease, i, c.x) * (H - 240);
      chips(g, c.x, y, 10, 40, PAPER.shadow, 0.16 * c.k, SEED.crease + ':' + i, 3);
    }
  }
}

/** 四边：一圈暗边 + 手撕的毛边（很短，只到 12 单位）。 */
function edgeWear(g) {
  const W = PAGE.w;
  const H = PAGE.h;
  gradBand(g, 0, 0, W, 26, [[0, withAlpha(PAPER.shadow, 0.30)], [1, withAlpha(PAPER.shadow, 0)]], true);
  gradBand(g, 0, H - 26, W, 26, [[0, withAlpha(PAPER.shadow, 0)], [1, withAlpha(PAPER.shadow, 0.34)]], true);
  gradBand(g, 0, 0, 26, H, [[0, withAlpha(PAPER.shadow, 0.28)], [1, withAlpha(PAPER.shadow, 0)]], false);
  gradBand(g, W - 26, 0, 26, H, [[0, withAlpha(PAPER.shadow, 0)], [1, withAlpha(PAPER.shadow, 0.30)]], false);
  // 毛边
  const nicks = [];
  for (let i = 0; i < 26; i++) {
    const t = hashUnit(SEED.paper, 500 + i, 1);
    const side = i % 4;
    const len = 2 + hashUnit(SEED.paper, 500 + i, 2) * 7;
    if (side === 0) nicks.push([t * W, 0, t * W + 1.5, len]);
    else if (side === 1) nicks.push([t * W, H, t * W - 1.2, H - len]);
    else if (side === 2) nicks.push([0, t * H, len, t * H + 1.4]);
    else nicks.push([W, t * H, W - len, t * H - 1.2]);
  }
  g.save();
  g.globalAlpha = 0.22;
  g.strokeStyle = PAPER.deep;
  g.lineWidth = 1.2;
  for (const s of nicks) {
    g.beginPath();
    g.moveTo(s[0], s[1]);
    g.lineTo(s[2], s[3]);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 格栏（朱红）：外框 + 横栏 + 竖分隔
// ---------------------------------------------------------------------------
/** 一条手绘长线：分段取点 + 每点微抖（每 30 单位一个点，够慢，不会变锯齿）。 */
function handLine(x0, y0, x1, y1, amp, seed) {
  const pts = [];
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 30));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const j = (hashUnit(seed, i, 1) - 0.5) * 2 * amp;
    pts.push({x: lerp(x0, x1, t) + (y0 === y1 ? 0 : j), y: lerp(y0, y1, t) + (y0 === y1 ? j : 0)});
  }
  return pts;
}

/** 朱红格栏：外框双线 + 内衬炭黑 + 横栏 + 竖分隔 + 断裂。 */
export function drawRules(g, verticals = []) {
  const W = PAGE.w;
  const H = PAGE.h;
  const inset = 18;
  const hair = 27;

  // 外框：朱红粗线（两遍：粗 + 细偏移）
  const frame = [
    handLine(inset, inset, W - inset, inset, 0.5, SEED.rule + ':t'),
    handLine(W - inset, inset, W - inset, H - inset, 0.5, SEED.rule + ':r'),
    handLine(W - inset, H - inset, inset, H - inset, 0.5, SEED.rule + ':b'),
    handLine(inset, H - inset, inset, inset, 0.5, SEED.rule + ':l'),
  ];
  for (const f of frame) {
    stroke(g, f, 3.0, RED.base, 0.72);
    stroke(g, f.map((p) => ({x: p.x + 0.5, y: p.y + 0.6})), 0.9, RED.deep, 0.38);
  }

  // 内衬黑线（细一圈，像"打底")
  const hairFrame = [
    handLine(hair, hair, W - hair, hair, 0.4, SEED.rule + ':ht'),
    handLine(W - hair, hair, W - hair, H - hair, 0.4, SEED.rule + ':hr'),
    handLine(W - hair, H - hair, hair, H - hair, 0.4, SEED.rule + ':hb'),
    handLine(hair, H - hair, hair, hair, 0.4, SEED.rule + ':hl'),
  ];
  for (const f of hairFrame) stroke(g, f, 1.0, INK.base, 0.5);

  // 横栏：三根（上栏上下缘 + 地栏底）
  const rows = [PAGE.skyBottom + 6, PAGE.ruleB, PAGE.ruleC];
  for (const y of rows) {
    const p = handLine(inset + 6, y, W - inset - 6, y, 0.6, SEED.rule + ':y' + y);
    stroke(g, p, 2.2, RED.base, 0.62);
    stroke(g, [{x: p[0].x, y: y + 3.2}, {x: p[p.length - 1].x, y: y + 3.2}], 0.8, RED.deep, 0.34);
  }

  // 竖分隔：上栏的栏线（由 codex.js 按实际字格边界给出）
  const vs = [];
  for (const x of verticals) vs.push([x, PAGE.ruleA + 5, x, PAGE.ruleB - 5]);
  g.save();
  g.globalAlpha = 0.30;
  g.strokeStyle = RED.base;
  g.lineWidth = 1.3;
  for (const s of vs) {
    g.beginPath();
    g.moveTo(s[0], s[1]);
    g.lineTo(s[2], s[3]);
    g.stroke();
  }
  g.restore();

  if (verticals.length) {
    // 断裂：旧纸上的朱线会掉几段。用"盖纸色"的方式做（比切段便宜且不显锯齿）
    const breaks = 16;
    for (let i = 0; i < breaks; i++) {
      const u = hashUnit(SEED.rule, 60 + i, 1);
      const side = i % 4;
      const len = 3 + hashUnit(SEED.rule, 60 + i, 2) * 14;
      if (side === 0) fillRect(g, 40 + u * (W - 80), inset - 2.4, len, 5.2, PAPER.base, 0.5);
      else if (side === 1) fillRect(g, inset - 2.4, 40 + u * (H - 80), 5.2, len, PAPER.base, 0.5);
      else if (side === 2) fillRect(g, 40 + u * (W - 80), H - inset - 2.6, len, 5.2, PAPER.base, 0.5);
      else {
        const y = 40 + u * (H - 80);
        fillRect(g, W - inset - 2.6, y, 5.2, len, PAPER.base, 0.45);
      }
    }
  }
}

/** 天带：淡青底 + 阶梯回纹 + 上下压边（星与日眼由 codex.js 另行绘制）。 */
export function drawSkyBand(g) {
  const W = PAGE.w;
  const top = PAGE.skyTop;
  const bot = PAGE.skyBottom;
  fillRect(g, PAGE.inset + 4, top, W - PAGE.inset * 2 - 8, bot - top, BLUE.pale, 0.16);
  // 阶梯回纹（Mesoamerican greca）：一条带子，每个"阶梯" 40 单位
  const y0 = top + 8;
  const y1 = bot - 10;
  const stepX = 38;
  const pts = [];
  for (let x = PAGE.inset + 10; x < W - PAGE.inset - 10; x += stepX) {
    pts.push({x, y: y1});
    pts.push({x, y: y0});
    pts.push({x: x + stepX * 0.5, y: y0});
    pts.push({x: x + stepX * 0.5, y: y0 + (y1 - y0) * 0.45});
    pts.push({x: x + stepX, y: y0 + (y1 - y0) * 0.45});
    pts.push({x: x + stepX, y: y1});
  }
  stroke(g, pts, 1.2, RED.base, 0.30);
  // 朱红上下压边
  fillRect(g, PAGE.inset + 4, top - 1, W - PAGE.inset * 2 - 8, 1.8, RED.base, 0.5);
  fillRect(g, PAGE.inset + 4, bot + 0.5, W - PAGE.inset * 2 - 8, 1.2, RED.deep, 0.4);
}

export default {drawPaper, drawCreases, drawRules, drawSkyBand};
