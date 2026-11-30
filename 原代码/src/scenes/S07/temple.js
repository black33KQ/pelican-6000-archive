// S07 · 地景：圣山（witz）、台地砌石、山顶小祠、地栏剖面、走过留下的"朱印"。
//
// 红线：本文件画的每一条"路面"线，都只能来自 terrain.js 的 groundYAt / slopeAt。
// 画砌石横缝时用 offsetLine(dy)，画台地阶沿时用 groundPoints() —— 同一条曲线。

import {BLUE, INK, JADE, OCHRE, PAGE, PAPER, RED, SEED} from './palette.js';
import {
  at, circlePts, clamp01, fill, fillRect, hashSigned, hashUnit, lerp, poly, roundRectPts, segs, stroke,
  withAlpha,
} from './geo.js';
import {cartouche, dot, signCauac, signCurl, signIk, signKin, signStep, signTooth} from './glyphs.js';
import {PLATEAU, RISERS, angleAt, groundPoints, groundYAt, height01, offsetLine, slopeAt} from './terrain.js';

const GROUND = 840;

// ---------------------------------------------------------------------------
// 地下的"体"：土 + 砌石 + 基岩
// ---------------------------------------------------------------------------
export function drawUnderworld(g) {
  const bottom = PAGE.earthBottom;
  // 1) 体：从路面到地栏底
  const body = groundPoints({from: -60, to: 1560, step: 8}).concat([
    {x: 1560, y: bottom + 4}, {x: -60, y: bottom + 4},
  ]);
  fill(g, body, OCHRE.deep, 0.20);
  fill(g, body, PAPER.shadow, 0.10);

  // 2) 左/右两段的土层（水平层理，比砌石"软"）
  drawStrata(g, -60, 392, 0.5);
  drawStrata(g, 1118, 1560, 0.5);

  // 3) 中段：台地砌石
  drawMasonry(g, 380, 1130);

  // 4) 基岩：地栏底部一条"石床"，跑满全宽
  drawBedrock(g, bottom);

  // 5) 路面这一条"沿"：粗墨线（这条线就是 groundYAt，和轮子踩的是同一条）
  stroke(g, groundPoints({from: -60, to: 1560, step: 6}), 2.2, INK.base, 0.62);
  // 阶沿上的高光（只有台地才亮）
  const lit = [];
  for (let x = 392; x <= 1118; x += 12) {
    if (height01(x) > 0.02) lit.push([x, groundYAt(x) - 1.2, x + 12, groundYAt(x + 12) - 1.2]);
  }
  segs(g, lit, 2.6, PAPER.bright, 0.34);
}

/** 层理：在 [x0,x1] 里画 5 条贴地的"层"线 + 石块。 */
function drawStrata(g, x0, x1, a) {
  const lines = [];
  const rows = [10, 26, 46, 70, 96, 124];
  for (const dy of rows) {
    const pts = offsetLine(dy, {from: x0, to: x1, step: 12});
    for (let i = 0; i < pts.length - 1; i++) {
      lines.push([pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y]);
    }
  }
  segs(g, lines, 1.0, OCHRE.dark, 0.30 * a);
  // 石块：一排大小不一的矩形（贴地排）
  for (let i = 0; i < 14; i++) {
    const x = x0 + (i + 0.5) * ((x1 - x0) / 14) + (hashUnit(SEED.earth, i, 1) - 0.5) * 10;
    const w = 12 + hashUnit(SEED.earth, i, 2) * 22;
    const h = 8 + hashUnit(SEED.earth, i, 3) * 14;
    const y = groundYAt(x) + 12 + hashUnit(SEED.earth, i, 4) * 18;
    fillRect(g, x, y, w, h, OCHRE.base, 0.16);
    stroke(g, roundRectPts(x, y, w, h, 2, 1), 0.7, INK.base, 0.22, true);
  }
  // 树根：几根从地面往下扎的卷线
  for (let i = 0; i < 4; i++) {
    const x = x0 + (i + 0.5) * ((x1 - x0) / 4);
    const y0 = groundYAt(x);
    const p = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      p.push({x: x + Math.sin(u * 5.2 + i) * 7, y: y0 + 8 + u * (34 + i * 6)});
    }
    stroke(g, p, 1.0, OCHRE.dark, 0.28);
  }
}

/** 砌石：沿 groundYAt 的 6 道横缝 + 每层的竖缝（错缝）。 */
function drawMasonry(g, x0, x1) {
  const courses = [9, 24, 42, 63, 88, 116];
  for (let r = 0; r < courses.length; r++) {
    const pts = offsetLine(courses[r], {from: x0, to: x1, step: 14});
    stroke(g, pts, r === 0 ? 1.6 : 1.0, r === 0 ? INK.base : OCHRE.dark, r === 0 ? 0.45 : 0.34);
    // 缝下的亮边（厚石的受光）
    const hi = pts.map((p) => ({x: p.x, y: p.y - 1.1}));
    stroke(g, hi, 0.8, PAPER.bright, 0.22);
  }
  // 竖缝
  const joints = [];
  for (let r = 0; r < courses.length - 1; r++) {
    const step = r % 2 ? 58 : 47;
    for (let x = x0 + step; x < x1; x += step) {
      const y0 = groundYAt(x) + courses[r];
      const y1 = groundYAt(x) + courses[r + 1];
      const j = (hashUnit(SEED.witz, r, x) - 0.5) * 4;
      joints.push([x + j, y0 + 1.6, x + j + (hashUnit(SEED.witz, r + 9, x) - 0.5) * 2, y1 - 1.6]);
    }
  }
  segs(g, joints, 0.8, INK.base, 0.26);

  // 台地正面的 4 枚字格（字格是"砌"在石头里的）
  const panels = [
    {x: 208, y: 874, w: 84, h: 58, sign: 'cauac'},
    {x: 452, y: 848, w: 80, h: 54, sign: 'step'},
    {x: 664, y: 800, w: 92, h: 62, sign: 'kin'},
    {x: 826, y: 800, w: 76, h: 56, sign: 'ik'},
    {x: 1006, y: 848, w: 84, h: 56, sign: 'tooth'},
    {x: 1180, y: 872, w: 80, h: 56, sign: 'cauac'},
  ];
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    // 高于路面就往下压（保证字格在"体"里，不飘在路上）
    const top = Math.max(p.y, groundYAt(p.x + p.w * 0.5) + 14);
    const box = {x: p.x, y: top, w: p.w, h: p.h};
    if (box.y + box.h > PAGE.earthBottom - 14) continue;
    cartouche(g, box, {seed: SEED.witz + ':' + i, ground: {fill: PAPER.base, alpha: 0.16}, inset: 4, w: 1.1, w2: 0.7, r: 6});
    const inner = {x: box.x + 8, y: box.y + 8, w: box.w - 16, h: box.h - 16};
    if (p.sign === 'cauac') signCauac(g, inner, {seed: SEED.witz + 'c' + i});
    else if (p.sign === 'step') signStep(g, inner, {seed: SEED.witz + 's' + i, w: 1.3});
    else if (p.sign === 'kin') signKin(g, inner, {seed: SEED.witz + 'k' + i, alpha: 0.62});
    else if (p.sign === 'ik') signIk(g, inner, {seed: SEED.witz + 'i' + i, color: BLUE.base, alpha: 0.4});
    else signTooth(g, inner, {seed: SEED.witz + 't' + i, n: 3});
  }
}

/** 基岩：地栏最下面一条"石床"（阶梯回纹 + 深色），撑住整幅。 */
function drawBedrock(g, bottom) {
  const y0 = bottom - 30;
  fillRect(g, PAGE.inset + 4, y0, PAGE.w - PAGE.inset * 2 - 8, 30, OCHRE.dark, 0.16);
  fillRect(g, PAGE.inset + 4, bottom - 6, PAGE.w - PAGE.inset * 2 - 8, 6, INK.base, 0.22);
  // 阶梯回纹
  const pts = [];
  const step = 34;
  const top = y0 + 6;
  const bot = bottom - 8;
  for (let x = PAGE.inset + 8; x < PAGE.w - PAGE.inset - 8; x += step) {
    pts.push({x, y: bot});
    pts.push({x, y: top});
    pts.push({x: x + step * 0.42, y: top});
    pts.push({x: x + step * 0.42, y: top + (bot - top) * 0.5});
    pts.push({x: x + step * 0.8, y: top + (bot - top) * 0.5});
    pts.push({x: x + step * 0.8, y: bot});
  }
  stroke(g, pts, 1.0, RED.base, 0.22);
  // 石床上的三枚大点（"石"）
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 200 + hashUnit(SEED.earth, i, 7) * 40;
    dot(g, x, y0 + 15, 3.4, 0.18);
  }
}

// ---------------------------------------------------------------------------
// 台地阶沿的"折"与石屑
// ---------------------------------------------------------------------------
export function drawRisers(g) {
  for (const r of RISERS) {
    const mid = (r.x0 + r.x1) / 2;
    const a = angleAt(mid);
    // 折：沿坡一段粗墨线（比路面线更重，是"折进去"的那一刀）
    const slopePts = [];
    for (let x = r.x0 + 4; x <= r.x1 - 4; x += 8) slopePts.push({x, y: groundYAt(x) + 1.4});
    stroke(g, slopePts, 2.6, INK.base, 0.34);
    // 坡脚的三角阴影（表示这一级是"立起来"的）
    const foot = r.dir < 0 ? r.x0 : r.x1;
    const shade = [
      {x: foot, y: groundYAt(foot)},
      {x: foot + (r.dir < 0 ? 18 : -18), y: groundYAt(foot)},
      {x: foot + (r.dir < 0 ? 6 : -6), y: groundYAt(foot) + 20},
    ];
    fill(g, shade, INK.base, 0.10);
    // 阶沿上的三枚"阶石"（小方块，暗示台阶）
    const n = 3;
    for (let i = 0; i < n; i++) {
      const x = lerp(r.x0 + 10, r.x1 - 10, (i + 0.5) / n);
      const y = groundYAt(x) - 1;
      const w = 13;
      const box = roundRectPts(x - w / 2, y - 4, w, 7, 1.5, 1);
      fill(g, box, OCHRE.light, 0.32);
      stroke(g, box, 0.8, INK.base, 0.4, true);
    }
    // 折角的一枚小朱点（"记"）
    dot(g, mid, groundYAt(mid) - 5, 2.2, 0.4);
    void a;
  }
}

/** 石屑：骑手压在坡上时，后轮附近弹两笔（由 localX 决定，不看帧）。 */
export function drawRiserChips(g, localX) {
  const slope = Math.abs(slopeAt(localX));
  if (slope < 0.12) return;
  const k = clamp01((slope - 0.12) / 0.4);
  const x = localX - 84;
  const y = groundYAt(x);
  for (let i = 0; i < 3; i++) {
    const u = hashUnit(SEED.witz, i, Math.floor(localX));
    const px = x - 4 + u * 12;
    const py = y - 2 - u * 8;
    const len = 3 + u * 5;
    segs(g, [[px, py, px - len, py - len * 0.6]], 1.0, OCHRE.dark, 0.32 * k);
    dot(g, px + 2, py - 1, 1.2, 0.28 * k);
  }
  // 地面上的一小段"擦痕"
  segs(g, [[x - 18, y - 1, x + 6, y - 1]], 2.0, PAPER.bright, 0.24 * k);
}

// ---------------------------------------------------------------------------
// 路边小祠（坐在 810 那一级台地上；峰顶留给骑手，这一龛在 freeze 帧里完整可见）
// ---------------------------------------------------------------------------
export function drawShrine(g, localT) {
  const s = PAGE.shrine;
  const cx = s.cx;
  const base = s.base;
  const w = s.w;
  const seed = SEED.shrine;

  // 台基（两级）
  const plinth = {x: cx - w * 0.5, y: base - 16, w, h: 18};
  fillRect(g, plinth.x, plinth.y, plinth.w, plinth.h, OCHRE.light, 0.42);
  fillRect(g, plinth.x, plinth.y + plinth.h - 4, plinth.w, 4, OCHRE.deep, 0.26);
  stroke(g, roundRectPts(plinth.x, plinth.y, plinth.w, plinth.h, 1.5, 1), 1.2, INK.base, 0.62, true);
  const pj = [];
  for (let k = 1; k < 4; k++) pj.push([plinth.x + (plinth.w * k) / 4, plinth.y + 3, plinth.x + (plinth.w * k) / 4, plinth.y + plinth.h - 4]);
  segs(g, pj, 0.6, INK.base, 0.26);

  // 墙身：赭石 stucco（不是"竖条纹"——那会读成花布）
  const wall = {x: cx - w * 0.35, y: base - 92, w: w * 0.7, h: 78};
  fill(g, roundRectPts(wall.x, wall.y, wall.w, wall.h, 2, 1), OCHRE.pale, 0.42);
  // stucco 的斑（几块浅色补丁，只在上部）
  for (let i = 0; i < 4; i++) {
    const px = wall.x + 6 + hashUnit(seed, i, 3) * (wall.w - 20);
    const py = wall.y + 6 + hashUnit(seed, i + 9, 4) * 18;
    fill(g, circlePts(px, py, 4 + hashUnit(seed, i + 5, 5) * 5, 8), PAPER.bright, 0.16);
  }
  stroke(g, roundRectPts(wall.x, wall.y, wall.w, wall.h, 2, 1), 1.8, INK.base, 0.66, true);

  // 檐下朱带（frieze）：一条红带 + 三枚"齿"
  const frieze = {x: wall.x + 1, y: wall.y + 2, w: wall.w - 2, h: 14};
  fillRect(g, frieze.x, frieze.y, frieze.w, frieze.h, RED.base, 0.3);
  segs(g, [[frieze.x, frieze.y + frieze.h, frieze.x + frieze.w, frieze.y + frieze.h]], 1.1, INK.base, 0.5);
  const teeth = [];
  for (let i = 0; i < 3; i++) {
    const x = frieze.x + 8 + i * 14;
    teeth.push([x, frieze.y + 3, x, frieze.y + 11]);
  }
  segs(g, teeth, 1.4, PAPER.bright, 0.35);

  // 门：赭色的"内凹"（不是黑洞），朱红门框；里面只有一枚坐姿剪影，不给眼睛
  const door = {x: cx - 16, y: base - 64, w: 32, h: 50};
  fill(g, roundRectPts(door.x - 4, door.y - 6, door.w + 8, door.h + 6, 4, 2), RED.base, 0.34);
  fillRect(g, door.x - 1, door.y - 3, door.w + 2, door.h + 3, OCHRE.deep, 0.42);
  fillRect(g, door.x + 2, door.y + 1, door.w - 4, door.h - 1, OCHRE.dark, 0.3);
  stroke(g, roundRectPts(door.x - 4, door.y - 6, door.w + 8, door.h + 6, 4, 2), 1.3, INK.base, 0.62, true);
  // 剪影：一个坐着的"神"（团身 + 头 + 肩），只用暗赭，不给五官
  const fig = {x: cx, y: door.y + door.h - 2};
  fill(g, [
    {x: fig.x - 11, y: fig.y}, {x: fig.x - 9, y: fig.y - 20}, {x: fig.x - 4, y: fig.y - 26},
    {x: fig.x + 4, y: fig.y - 26}, {x: fig.x + 9, y: fig.y - 20}, {x: fig.x + 11, y: fig.y},
  ], INK.base, 0.3);
  fill(g, circlePts(fig.x, fig.y - 30, 7, 10), INK.base, 0.26);
  // 门楣（一道横木）
  fillRect(g, door.x - 7, door.y - 8, door.w + 14, 4, OCHRE.deep, 0.4);
  stroke(g, [{x: door.x - 7, y: door.y - 8}, {x: door.x + door.w + 7, y: door.y - 8}], 1.2, INK.base, 0.55);

  // 檐口（比墙身宽出一圈，给屋面一个"托"）
  const cor = {x: cx - w * 0.44, y: base - 106, w: w * 0.88, h: 14};
  fillRect(g, cor.x, cor.y, cor.w, cor.h, OCHRE.light, 0.5);
  stroke(g, roundRectPts(cor.x, cor.y, cor.w, cor.h, 1.5, 1), 1.4, INK.base, 0.62, true);
  segs(g, [[cor.x + 2, cor.y + cor.h - 3, cor.x + cor.w - 2, cor.y + cor.h - 3]], 1.0, OCHRE.deep, 0.35);

  // 屋面：两坡（抄本的屋顶是"折"出来的），坡度较陡，像草顶/石顶
  const ridgeY = base - 124;
  const roof = [
    {x: cor.x - 2, y: cor.y}, {x: cx - 11, y: ridgeY}, {x: cx + 11, y: ridgeY},
    {x: cor.x + cor.w + 2, y: cor.y},
  ];
  fill(g, roof, OCHRE.base, 0.42);
  stroke(g, roof, 1.5, INK.base, 0.62, true);
  // 瓦垄：沿两坡的短斜线
  const tiles = [];
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    tiles.push([cor.x - 2 + u * (cx - 11 - cor.x + 2), cor.y + 1, cor.x - 2 + u * (cx - 11 - cor.x + 2) * 0.94, ridgeY + 2]);
  }
  segs(g, tiles, 0.6, INK.base, 0.24);

  // 屋脊梳：两片竖板夹一枚日符
  const comb = {x: cx - 16, y: base - 152, w: 32, h: 28};
  fill(g, roundRectPts(comb.x, comb.y, comb.w, comb.h, 1.5, 1), PAPER.base, 0.2);
  stroke(g, roundRectPts(comb.x, comb.y, comb.w, comb.h, 1.5, 1), 1.3, INK.base, 0.58, true);
  signKin(g, {x: comb.x + 8, y: comb.y + 5, w: 16, h: 18}, {seed: seed + ':kin', alpha: 0.75});
  segs(g, [
    [comb.x + 5, comb.y + 3, comb.x + 5, comb.y + comb.h - 3],
    [comb.x + comb.w - 5, comb.y + 3, comb.x + comb.w - 5, comb.y + comb.h - 3],
  ], 0.9, INK.base, 0.3);
  // 脊顶三根"羽"
  const plumes = [];
  for (let i = -1; i <= 1; i++) plumes.push([cx + i * 9, comb.y, cx + i * 11 - 2, comb.y - 13 - Math.abs(i) * 3]);
  segs(g, plumes, 1.7, JADE.base, 0.42);

  // 阶前一枚小供碗（左）与一簇草（右）
  const bowl = {x: cx - w * 0.5 - 12, y: base - 4};
  fill(g, circlePts(bowl.x, bowl.y, 6, 9), OCHRE.base, 0.4);
  stroke(g, circlePts(bowl.x, bowl.y, 6, 9), 0.8, INK.base, 0.5, true);
  fillRect(g, bowl.x - 6, bowl.y - 8, 12, 3, RED.base, 0.3);
  const tuft = [];
  for (let i = 0; i < 4; i++) {
    const bx = cx + w * 0.5 + 6 + i * 4;
    tuft.push([bx, base - 1, bx + (i - 1.5) * 2.4, base - 16 - Math.abs(i - 1.5) * 5]);
  }
  segs(g, tuft, 1.1, JADE.deep, 0.35);

  // 地面投影（右下）
  fill(g, [
    {x: plinth.x + 4, y: base + 1}, {x: plinth.x + plinth.w + 10, y: base + 1},
    {x: plinth.x + plinth.w + 2, y: base + 4}, {x: plinth.x + 10, y: base + 4},
  ], INK.base, 0.12);
  void localT;
}

/** 祠里的烟：三缕卷线，慢速上飘（由 localT 驱动）。 */
export function drawShrineSmoke(g, localT) {
  const s = PAGE.shrine;
  const cx = s.cx;
  const baseY = s.base - 152;
  for (let i = 0; i < 3; i++) {
    const p = [];
    const ph = localT * 0.55 + i * 1.7;
    for (let k = 0; k <= 10; k++) {
      const u = k / 10;
      p.push({
        x: cx + Math.sin(u * 3.4 + ph) * (5 + u * 10) + (i - 1) * 7,
        y: baseY - u * (38 + i * 9),
      });
    }
    stroke(g, p, 1.3, PAPER.bright, 0.2 - i * 0.03);
    stroke(g, p, 0.5, INK.base, 0.08);
  }
}

// ---------------------------------------------------------------------------
// 石碑（stela）：右坡地上的立石，面刻三枚字格 + 顶上一枚日盘
// ---------------------------------------------------------------------------
export function drawStela(g) {
  const s = PAGE.stela;
  const cx = s.cx;
  const base = s.base;
  const hw = s.w * 0.5;
  const seed = SEED.stela;

  // 碑座（两层，比碑身宽）
  const plinth = {x: cx - hw - 20, y: base - 16, w: s.w + 40, h: 16};
  fillRect(g, plinth.x, plinth.y, plinth.w, plinth.h, OCHRE.light, 0.4);
  fillRect(g, plinth.x, plinth.y + plinth.h - 4, plinth.w, 4, OCHRE.deep, 0.24);
  stroke(g, roundRectPts(plinth.x, plinth.y, plinth.w, plinth.h, 1.5, 1), 1.2, INK.base, 0.6, true);
  segs(g, [
    [plinth.x + plinth.w * 0.34, plinth.y + 2, plinth.x + plinth.w * 0.34, plinth.y + plinth.h - 4],
    [plinth.x + plinth.w * 0.66, plinth.y + 2, plinth.x + plinth.w * 0.66, plinth.y + plinth.h - 4],
  ], 0.6, INK.base, 0.24);

  // 碑身（略上收）
  const top = base - s.h;
  const slab = [
    {x: cx - hw, y: base - 16}, {x: cx - hw + 3, y: top + 8}, {x: cx - hw + 8, y: top},
    {x: cx + hw - 8, y: top}, {x: cx + hw - 3, y: top + 8}, {x: cx + hw, y: base - 16},
  ];
  fill(g, slab, OCHRE.light, 0.55);
  stroke(g, slab, 1.9, INK.base, 0.66, true);
  // 碑面斑驳：两片浅色补丁 + 两道细裂（石灰剥落的样子）
  fill(g, [{x: cx - 20, y: top + 16}, {x: cx - 6, y: top + 13}, {x: cx - 4, y: top + 40}, {x: cx - 19, y: top + 44}], PAPER.bright, 0.34);
  fill(g, [{x: cx + 4, y: base - 46}, {x: cx + 22, y: base - 50}, {x: cx + 22, y: base - 24}, {x: cx + 5, y: base - 22}], PAPER.bright, 0.3);
  const cracks = [];
  for (let k = 0; k < 2; k++) {
    const sx = cx - 18 + k * 30;
    const sy = top + 30 + k * 48;
    const pts2 = [];
    for (let j = 0; j <= 4; j++) {
      pts2.push({x: sx + j * 3 - k * 4 + hashSigned(seed, k * 7 + j, 3) * 1.6, y: sy + j * 9});
    }
    cracks.push(pts2);
  }
  for (let k = 0; k < cracks.length; k++) stroke(g, cracks[k], 0.8, INK.base, 0.26);
  // 右缘三处"风化缺口"（贴边的小浅三角，破掉直线）
  const chips = [];
  for (let k = 0; k < 3; k++) {
    const cy = top + 30 + k * 52;
    chips.push([{x: cx + hw - 4, y: cy}, {x: cx + hw - 1, y: cy + 5}, {x: cx + hw - 5, y: cy + 9}]);
  }
  for (let k = 0; k < chips.length; k++) fill(g, chips[k], PAPER.bright, 0.5);
  // 右侧一道阴影带（体积）
  fill(g, [
    {x: cx + hw - 12, y: base - 18}, {x: cx + hw - 1, y: base - 18},
    {x: cx + hw - 2, y: top + 10}, {x: cx + hw - 9, y: top + 10},
  ], INK.base, 0.14);
  // 面内朱线（碑面刻框）
  segs(g, [
    [cx - hw + 9, top + 34, cx - hw + 9, base - 22],
    [cx + hw - 9, top + 34, cx + hw - 9, base - 22],
    [cx - hw + 9, base - 22, cx + hw - 9, base - 22],
  ], 0.9, RED.base, 0.3);

  // 顶上的日盘（带 8 芒）
  const sun = {x: cx, y: top + 17, r: 13};
  fill(g, circlePts(sun.x, sun.y, sun.r, 16), OCHRE.base, 0.42);
  stroke(g, circlePts(sun.x, sun.y, sun.r, 16), 1.1, INK.base, 0.55, true);
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    rays.push([sun.x + Math.cos(a) * (sun.r + 2), sun.y + Math.sin(a) * (sun.r + 2), sun.x + Math.cos(a) * (sun.r + 7), sun.y + Math.sin(a) * (sun.r + 7)]);
  }
  segs(g, rays, 1.0, RED.base, 0.4);
  dot(g, sun.x, sun.y, 5.0, 0.5, {color: RED.base});

  // 碑面三枚字格
  const cellH = 38;
  const mains = ['kan', 'cauac', 'tooth'];
  for (let i = 0; i < 3; i++) {
    const box = {x: cx - 20, y: top + 44 + i * (cellH + 5), w: 40, h: cellH};
    cartouche(g, box, {
      seed: seed + ':' + i,
      ground: {fill: i === 1 ? BLUE.pale : OCHRE.pale, alpha: 0.16},
      comb: 2,
      inset: 3,
      r: 4,
      w: 1.1,
    });
    const main = mains[i % mains.length];
    if (main === 'kan') signCauac(g, {x: box.x + 7, y: box.y + 7, w: 26, h: 24}, {seed: seed + ':s' + i});
    else if (main === 'cauac') signStep(g, {x: box.x + 7, y: box.y + 7, w: 26, h: 24}, {seed: seed + ':s' + i, w: 1.3});
    else signTooth(g, {x: box.x + 7, y: box.y + 7, w: 26, h: 24}, {seed: seed + ':s' + i, n: 3});
    dot(g, box.x + 6, box.y + 6, 2.0, 0.4);
  }
  // 碑座前的投影
  fill(g, [
    {x: plinth.x - 6, y: base + 1}, {x: plinth.x + plinth.w + 14, y: base + 1},
    {x: plinth.x + plinth.w + 4, y: base + 4}, {x: plinth.x - 2, y: base + 4},
  ], INK.base, 0.11);
}

// ---------------------------------------------------------------------------
// 走过的"朱印"（抄本在他走过的路上盖章）
// ---------------------------------------------------------------------------
export function drawStamps(g, localX) {
  const stepLen = 38;
  const n = Math.min(40, Math.floor((localX + 10) / stepLen));
  const list = [];
  for (let k = 0; k < n; k++) {
    const x = -8 + k * stepLen;
    if (x < 4 || x > PAGE.w - 4) continue;
    const y = groundYAt(x) - 6;
    const a = angleAt(x);
    const w = 9;
    const h = 7;
    const box = [];
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rot = (u, v) => ({x: x + u * c - v * s, y: y + u * s + v * c});
    box.push(rot(-w / 2, -h / 2), rot(w / 2, -h / 2), rot(w / 2, h / 2), rot(-w / 2, h / 2));
    fill(g, box, RED.base, 0.22);
    stroke(g, box, 0.6, RED.deep, 0.24, true);
    // 两条白线（"印"上的字）
    const l1 = [rot(-w * 0.3, -h * 0.12), rot(w * 0.3, -h * 0.12)];
    const l2 = [rot(0, -h * 0.36), rot(0, h * 0.2)];
    list.push([l1[0].x, l1[0].y, l1[1].x, l1[1].y], [l2[0].x, l2[0].y, l2[1].x, l2[1].y]);
  }
  segs(g, list, 0.5, PAPER.bright, 0.18);
}

export default {
  drawUnderworld, drawRisers, drawRiserChips, drawShrine, drawShrineSmoke, drawStamps,
};
