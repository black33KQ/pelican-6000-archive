// S08 · 四分园（Charbagh）：天、远树、大理石凉亭、几何花坛、水渠、方池、栏墙、孔雀
//
// 全部是**静态层**：只在离屏底板上画一次。动态层（水面涟漪、喷泉水花、落花、
// 鸽子、宾客转头）在 plate.js / court.js 里，由 localT / riderLocalX 驱动。
//
// 细密画的空间是"高视点平铺"：越远越靠上、越小；没有消失点，只有层层叠压。
// 竖向分层（版块本地 y）：
//   86–210   天空（窄窄一条，两只小白鸥）
//   190–470  远树带（两排圆冠乔林）
//   108–430  三开间凉亭 baradari（几乎顶到天，是画面的"建筑主角"）
//   430–470  亭前横径
//   470–700  两座几何花坛 + 中央水渠 + 方池喷泉
//   700–756  花坛前的横径（宾客站的那条路）
//   756–800  理石栏墙（jali 透雕）
import {L, C, LINE, SEED} from './palette.js';
import {
  TAU, clamp01, lerp, mix, add, sub, mul, unitOf, normalOf,
  fill, fillMany, fillSmooth, rect, line, segs, polyline, curve, disc, ring,
  circlePts, ellipsePts, bez2, bez3, atLine, cuspedArch, leafPts, bloom,
  rosetteKnot, flecks,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';

const W = L.w;
const SHADOW = '#3B3350'; // 亭内暗部（暖紫褐，不是纯蓝）

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function crownPts(cx, cy, rx, ry, seed, i, rough = 0.16) {
  const pts = [];
  const n = 14;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const r = 1 + (hashUnit(seed, i * 31 + k, 1) - 0.5) * 2 * rough;
    pts.push({x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r});
  }
  return pts;
}

/** 把线段裁进矩形（Liang–Barsky）。 */
function clipSeg(out, a, b, x0, y0, x1, y1) {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - x0, x1 - a.x, a.y - y0, y1 - a.y];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return;
        if (r < t1) t1 = r;
      }
    }
  }
  out.push([a.x + dx * t0, a.y + dy * t0, a.x + dx * t1, a.y + dy * t1]);
}

/** 菱形孔格（jali 透雕）：两组斜线 + 一条底线。 */
function jali(g, x0, y0, x1, y1, step, color, alpha) {
  const list = [];
  const h = y1 - y0;
  for (let d = -(x1 - x0 + h); d < x1 - x0 + h; d += step) {
    clipSeg(list, {x: x0 + d, y: y0}, {x: x0 + d + h, y: y1}, x0, y0, x1, y1);
    clipSeg(list, {x: x0 + d, y: y1}, {x: x0 + d + h, y: y0}, x0, y0, x1, y1);
  }
  segs(g, list, 0.7, color, alpha);
}

// ---------------------------------------------------------------------------
// 天
// ---------------------------------------------------------------------------
function paintSky(g) {
  const y0 = L.topBand;
  const y1 = 300;
  rect(g, 0, y0, W, y1 - y0, C.sky0, 1);
  rect(g, 0, y0 + 30, W, 70, C.sky1, 0.4);
  rect(g, 0, y0 + 96, W, 46, C.sky1, 0.25);
  rect(g, 0, y1 - 24, W, 24, C.sky1, 0.55);
  flecks(g, {x0: 60, y0: y0 + 6, x1: W - 60, y1: y1 - 8, n: 130, seed: SEED.sky, color: C.goldL, rMin: 0.3, rMax: 1.0, alpha: 0.4});

  // 卷云：三团叠瓣 + 金边 + 底部一道平线
  const cloud = (cx, cy, s, seed) => {
    const lobes = [];
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const lx = cx + (t - 0.5) * s * 2.6;
      const ly = cy - Math.sin(t * Math.PI) * s * 0.6;
      lobes.push(crownPts(lx, ly, s * (0.45 + 0.22 * Math.sin(t * Math.PI)), s * 0.32, seed, i, 0.08));
    }
    for (const p of lobes) fillSmooth(g, p, C.cloud, 0.95);
    for (const p of lobes) polyline(g, p, 0.6, C.gold, 0.4, true);
    line(g, cx - s * 1.3, cy + s * 0.24, cx + s * 1.3, cy + s * 0.24, 0.8, C.gold, 0.35);
  };
  cloud(250, 152, 26, SEED.sky + ':a');
  cloud(1230, 132, 21, SEED.sky + ':b');
  cloud(760, 118, 15, SEED.sky + ':c');
  cloud(430, 108, 12, SEED.sky + ':d');
}

// ---------------------------------------------------------------------------
// 远树带
// ---------------------------------------------------------------------------
function paintFarTrees(g) {
  // 先铺一条连续的树冠底（避免圆冠之间露纸）
  const canopy = [{x: -10, y: 470}];
  for (let x = -10; x <= W + 10; x += 22) {
    canopy.push({x, y: 208 + Math.sin(x * 0.011) * 14 + hashUnit(SEED.trees, Math.round(x), 9) * 18});
  }
  canopy.push({x: W + 10, y: 470});
  fillSmooth(g, canopy, C.leafD, 1);
  // 三排：远（深、小、高）→ 近（亮、大、低），叠成一条连绵的树带
  const rows = [
    {n: 26, y0: 214, dy: 20, r0: 26, r1: 38, col: C.leafD, a: 0.9, tag: ':b', seed: 1},
    {n: 20, y0: 258, dy: 26, r0: 34, r1: 48, col: C.leaf, a: 0.95, tag: ':m', seed: 2},
    {n: 15, y0: 306, dy: 30, r0: 40, r1: 58, col: C.leafL, a: 0.86, tag: ':f', seed: 3},
  ];
  for (const row of rows) {
    for (let i = 0; i < row.n; i++) {
      const x = 6 + i * (1490 / row.n) + (hashUnit(SEED.trees, i, row.seed) - 0.5) * 30;
      const y = row.y0 + hashUnit(SEED.trees, i, row.seed + 3) * row.dy;
      const r = row.r0 + hashUnit(SEED.trees, i, row.seed + 6) * (row.r1 - row.r0);
      const pts = crownPts(x, y, r * 1.06, r * 0.8, SEED.trees + row.tag, i, 0.2);
      fillSmooth(g, pts, row.col, row.a);
      // 叶簇：几道暗弧 + 一道受光的亮弧
      for (let k = 0; k < 3; k++) {
        const a = -2.2 + k * 0.7;
        curve(g, [
          {x: x + Math.cos(a) * r * 0.18, y: y + Math.sin(a) * r * 0.2},
          {x: x + Math.cos(a) * r * 0.56, y: y + Math.sin(a) * r * 0.62},
          {x: x + Math.cos(a) * r * 0.88, y: y + Math.sin(a) * r * 0.46},
        ], 0.6, C.leafD, 0.38);
      }
      curve(g, [
        {x: x - r * 0.6, y: y - r * 0.5},
        {x: x, y: y - r * 0.82},
        {x: x + r * 0.62, y: y - r * 0.46},
      ], 0.9, C.leafB, 0.4);
    }
  }
  // 树带背后的一点暖影（让树冠不与天空贴死）
  rect(g, 0, 190, W, 26, C.soilL, 0.12);
  // 树下的暗影带（把花园地面托起来）
  rect(g, 0, 396, W, L.gardenTop - 396, C.leafD, 0.2);
  line(g, 0, 396, W, 396, 0.9, C.gold, 0.22);
}

// ---------------------------------------------------------------------------
// 三开间凉亭（baradari）
// ---------------------------------------------------------------------------
const PV = {
  x0: 540, x1: 1020,
  plinth: 430, floor: 392,
  spring: 300, apex: 238,
  eave: 238, cornice: 226, parapet: 214,
  pishtaqTop: 176, domeTop: 130, finial: 112,
};
const PIERS = [[540, 566], [690, 716], [844, 870], [994, 1020]];
const BAYS = [{x0: 566, x1: 690, cx: 628}, {x0: 716, x1: 844, cx: 780}, {x0: 870, x1: 994, cx: 932}];

/** 一座多叶尖拱的洞口：内部暗部 + 三层拱圈。 */
function archOpening(g, bay, o) {
  const arch = cuspedArch(bay.x0, bay.x1, o.spring, o.apex, 5, 4.2, 72);
  const shape = [{x: bay.x0, y: o.floor}, {x: bay.x1, y: o.floor}].concat(arch.slice().reverse());
  // 内景：暖褐，越靠上越深（两块平涂叠出来，不是渐变）
  fill(g, shape, '#9C8663', 1);
  fill(g, arch.concat([{x: bay.x1, y: o.spring + 58}, {x: bay.x0, y: o.spring + 58}]), '#6B563C', 0.5);
  // 内壁的一道金线（拱腹的装饰线）
  curve(g, arch.map((p) => ({x: p.x, y: p.y + 9})), 0.7, C.gold, 0.55);
  // 洞内的远景（一道横向暗带，读作纵深）
  rect(g, bay.x0 + 2, o.floor - 16, bay.x1 - bay.x0 - 4, 16, '#3A2C20', 0.3);
  return arch;
}

function paintPavilion(g) {
  const {x0, x1, plinth, floor, surface, spring, apex, eave, cornice, parapet} = PV;

  // ---- 台基 ----
  rect(g, x0 - 24, floor, x1 - x0 + 48, plinth - floor, C.ivory, 1);
  rect(g, x0 - 24, floor, x1 - x0 + 48, 5, C.ivory, 1);
  rect(g, x0 - 24, floor + 14, x1 - x0 + 48, plinth - floor - 14, C.marbleS, 0.3);
  polyline(g, [{x: x0 - 24, y: floor}, {x: x1 + 24, y: floor}, {x: x1 + 24, y: plinth}, {x: x0 - 24, y: plinth}], 1.2, C.inkSoft, 0.85, true);
  line(g, x0 - 24, surface, x1 + 24, surface, 1.2, C.gold, 0.9);
  line(g, x0 - 24, plinth - 2, x1 + 24, plinth - 2, 1.2, C.gold, 0.85);
  // 台基立面的小莲瓣带 + 一排镶嵌小方
  for (let x = x0 - 16; x < x1 + 18; x += 16) {
    curve(g, [{x, y: plinth - 12}, {x: x + 8, y: plinth - 18}, {x: x + 16, y: plinth - 12}], 0.5, C.marbleSh, 0.7);
  }
  for (let x = x0 - 8; x < x1 + 12; x += 32) {
    rect(g, x, floor + 6, 4, 4, C.verm, 0.55);
    rect(g, x + 16, floor + 6, 4, 4, C.lapis, 0.5);
  }
  for (let x = x0 - 8; x < x1 + 12; x += 64) {
    rect(g, x, plinth - 22, 26, 2.2, C.gold, 0.5);
  }

  // ---- 亭身墙体（一整片理石，三个拱洞挖进去）----
  rect(g, x0, eave, x1 - x0, floor - eave, C.ivory, 1);
  line(g, x0, spring - 6, x1, spring - 6, 0.5, C.marbleS, 0.6);

  // ---- 中央 pishtaq 的门楼板（先铺板，再挖洞，否则会盖住中间那个拱）----
  const px0 = 700;
  const px1 = 860;
  rect(g, px0, PV.pishtaqTop + 12, px1 - px0, floor - PV.pishtaqTop - 12, C.ivory, 1);
  rect(g, px0 + 6, PV.pishtaqTop + 18, px1 - px0 - 12, floor - PV.pishtaqTop - 24, C.ivory2, 0.5);
  // 门楼两侧的青金石嵌带 + 金点
  for (const bx of [px0 + 14, px1 - 24]) {
    rect(g, bx, PV.pishtaqTop + 34, 10, floor - PV.pishtaqTop - 46, C.lapis, 0.8);
    for (let y = PV.pishtaqTop + 40; y < floor - 16; y += 13) disc(g, bx + 5, y, 1.3, C.goldL, 0.85);
  }

  // ---- 三个拱洞 ----
  BAYS.forEach((bay, bi) => {
    const arch = archOpening(g, bay, {spring, apex, floor});
    // 拱圈：墨线 + 金线（细密画的拱框就是两道线）
    polyline(g, arch, 3.4, C.gold, 0.95);
    polyline(g, arch, 1.1, C.inkSoft, 0.9);
    polyline(g, arch.map((p) => ({x: p.x, y: p.y + 3})), 0.7, C.ivory, 0.7);
    // 拱肩：小莲花结
    for (const sx of [bay.x0 - 6, bay.x1 + 6]) {
      if (sx < x0 + 4 || sx > x1 - 4) continue;
      bloom(g, sx, spring - 18, 6.2, 6, bi === 1 ? C.verm : C.lapis, C.gold, 0.9, bi * 0.3);
      disc(g, sx, spring - 18, 1.4, C.goldL, 0.9);
    }
    // 侧间：整面 jali 透雕（细密画的"窗"）
    if (bi !== 1) {
      const top = apex + 18;
      jali(g, bay.x0 + 5, top, bay.x1 - 5, floor - 12, 9, C.gold, 0.5);
      const frame = [[bay.x0 + 4, top - 4], [bay.x1 - 4, top - 4], [bay.x1 - 4, floor - 11], [bay.x0 + 4, floor - 11]];
      polyline(g, frame, 1.4, C.gold, 0.85, true);
      polyline(g, frame, 0.6, C.inkSoft, 0.7, true);
      // 窗心的一个小花
      bloom(g, bay.cx, (top + floor) / 2, 7.4, 8, C.verm, C.gold, 0.8, 0.2);
      disc(g, bay.cx, (top + floor) / 2, 2.0, C.goldL, 0.9);
    } else {
      // 中间：挂一盏金灯 + 一张矮榻
      line(g, bay.cx, apex + 2, bay.cx, apex + 24, 0.9, C.gold, 0.9);
      fill(g, [{x: bay.cx - 10, y: apex + 34}, {x: bay.cx + 10, y: apex + 34}, {x: bay.cx + 6, y: apex + 23}, {x: bay.cx - 6, y: apex + 23}], C.gold, 0.92);
      disc(g, bay.cx, apex + 38, 3.2, C.goldL, 0.9);
      rect(g, bay.x0 + 26, floor - 30, bay.x1 - bay.x0 - 52, 10, C.verm, 0.85);
      rect(g, bay.x0 + 26, floor - 32, bay.x1 - bay.x0 - 52, 4, C.gold, 0.7);
      // 榻上的靠垫
      for (const dx of [-22, 0, 22]) {
        fill(g, ellipsePts(bay.cx + dx, floor - 36, 9, 7, 0, 12), C.lapis, 0.85);
        polyline(g, ellipsePts(bay.cx + dx, floor - 36, 9, 7, 0, 12), 0.5, C.gold, 0.7, true);
      }
    }
  });

  // ---- 柱（四根）：把洞口之间压出竖向节奏 ----
  for (const [a, b] of PIERS) {
    rect(g, a, floor - 4, b - a, spring - floor + 4, C.ivory, 1);
    rect(g, a, floor - 4, (b - a) * 0.34, spring - floor + 4, C.marbleS, 0.35);
    polyline(g, [{x: a, y: floor - 4}, {x: b, y: floor - 4}, {x: b, y: spring}, {x: a, y: spring}], 1.0, C.inkSoft, 0.85, true);
    // 柱头
    rect(g, a - 4, spring - 10, b - a + 8, 10, C.ivory, 1);
    polyline(g, [{x: a - 4, y: spring - 10}, {x: b + 4, y: spring - 10}, {x: b + 4, y: spring}, {x: a - 4, y: spring}], 1.0, C.inkSoft, 0.85, true);
    line(g, a - 4, spring - 9, b + 4, spring - 9, 1.2, C.gold, 0.95);
    for (let k = 0; k < 3; k++) disc(g, a + (b - a) * (0.25 + k * 0.25), spring - 5, 1.1, C.gold, 0.9);
    // 柱身金箍（两枚）
    for (const t of [0.34, 0.72]) {
      const y = floor + (spring - floor) * t;
      rect(g, a - 1, y, b - a + 2, 3.4, C.gold, 0.9);
    }
  }

  // ---- 两侧翼檐（檐口 + 女儿墙 + 小雉堞）----
  rect(g, x0 - 10, cornice + 2, x1 - x0 + 20, eave - cornice - 2, C.ivory, 1);
  line(g, x0 - 10, eave, x1 + 10, eave, 1.6, C.gold, 1);
  line(g, x0 - 10, cornice + 2, x1 + 10, cornice + 2, 0.9, C.inkSoft, 0.75);
  for (let x = x0 - 6; x < x1 + 6; x += 16) {
    rect(g, x, eave - 9, 9, 9, C.ivory, 0.98);
    line(g, x, eave - 1, x + 9, eave - 1, 0.5, C.inkSoft, 0.55);
  }
  rect(g, x0 - 14, cornice - 8, x1 - x0 + 28, 11, C.ivory, 1);
  line(g, x0 - 14, cornice - 8, x1 + 14, cornice - 8, 1.6, C.gold, 1);
  rect(g, x0 - 10, parapet, x1 - x0 + 20, cornice - 8 - parapet, C.ivory2, 1);
  for (let x = x0 - 6; x < x1 + 6; x += 20) {
    fill(g, [{x, y: parapet}, {x: x + 6, y: parapet - 6}, {x: x + 12, y: parapet}], C.ivory, 1);
    polyline(g, [{x, y: parapet}, {x: x + 6, y: parapet - 6}, {x: x + 12, y: parapet}], 0.5, C.inkSoft, 0.6);
  }
  line(g, x0 - 10, parapet, x1 + 10, parapet, 1.0, C.gold, 0.9);

  // 门楼上部的圆花徽（拱肩上的"牌匾"）
  const dcx0 = (px0 + px1) / 2;
  bloom(g, dcx0, PV.pishtaqTop + 42, 13, 8, C.verm, C.gold, 0.9, 0.2);
  bloom(g, dcx0, PV.pishtaqTop + 42, 8, 8, C.lapis, C.goldL, 0.9, 0.6);
  disc(g, dcx0, PV.pishtaqTop + 42, 3.0, C.goldPale, 0.95);
  ring(g, dcx0, PV.pishtaqTop + 42, 15, 0.7, C.gold, 0.85, 24);
  for (let i = -1; i <= 1; i += 2) {
    curve(g, [
      {x: dcx0 + i * 18, y: PV.pishtaqTop + 42},
      {x: dcx0 + i * 30, y: PV.pishtaqTop + 34},
      {x: dcx0 + i * 46, y: PV.pishtaqTop + 42},
    ], 0.8, C.gold, 0.75);
    disc(g, dcx0 + i * 46, PV.pishtaqTop + 42, 2.2, C.peacock, 0.8);
  }

  // ---- 门楼外框：双层金线 + 墨线 ----
  polyline(g, [{x: px0, y: PV.pishtaqTop + 12}, {x: px1, y: PV.pishtaqTop + 12}, {x: px1, y: floor}, {x: px0, y: floor}], 2.2, C.gold, 0.95, true);
  polyline(g, [{x: px0 + 8, y: PV.pishtaqTop + 20}, {x: px1 - 8, y: PV.pishtaqTop + 20}, {x: px1 - 8, y: floor}, {x: px0 + 8, y: floor}], 0.9, C.gold, 0.8, true);
  polyline(g, [{x: px0, y: PV.pishtaqTop + 12}, {x: px1, y: PV.pishtaqTop + 12}, {x: px1, y: floor}, {x: px0, y: floor}], 0.8, C.inkSoft, 0.7, true);
  // 门楼顶：檐口 + 小穹顶
  rect(g, px0 - 8, PV.pishtaqTop + 4, px1 - px0 + 16, 9, C.ivory, 1);
  line(g, px0 - 8, PV.pishtaqTop + 4, px1 + 8, PV.pishtaqTop + 4, 1.6, C.gold, 1);
  const dcx = (px0 + px1) / 2;
  const dBase = PV.pishtaqTop + 4;
  const dTop = PV.domeTop;
  const dW = 56;
  // 洋葱穹顶：鼓座 + 半个椭圆 + 收尖
  rect(g, dcx - dW, dBase - 6, dW * 2, 6, C.ivory, 1);
  line(g, dcx - dW, dBase - 6, dcx + dW, dBase - 6, 0.9, C.gold, 0.9);
  const H = dBase - 6 - dTop;
  const left = bez3(
    {x: dcx - dW, y: dBase - 6},
    {x: dcx - dW * 1.14, y: dBase - 6 - H * 0.44},
    {x: dcx - dW * 0.5, y: dTop + H * 0.26},
    {x: dcx, y: dTop},
    14,
  );
  const right = bez3(
    {x: dcx, y: dTop},
    {x: dcx + dW * 0.5, y: dTop + H * 0.26},
    {x: dcx + dW * 1.14, y: dBase - 6 - H * 0.44},
    {x: dcx + dW, y: dBase - 6},
    14,
  );
  const dome = left.concat(right.slice(1));
  fillSmooth(g, dome, C.ivory, 1);
  curve(g, dome.slice(1, -1), 1.2, C.inkSoft, 0.85);
  // 瓜棱：从顶到底的六条弧
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    curve(g, [
      {x: dcx + (i / 3) * dW * 0.8, y: dBase - 8},
      {x: dcx + (i / 3) * dW * 0.62, y: dTop + H * 0.42},
      {x: dcx + (i / 3) * 5, y: dTop + 4},
    ], 0.55, C.gold, 0.45);
  }
  line(g, dcx, PV.domeTop + 3, dcx, PV.finial + 3, 1.8, C.gold, 1);
  disc(g, dcx, PV.finial + 8, 5.0, C.gold, 1);
  disc(g, dcx, PV.finial + 8, 2.4, C.verm, 0.95);
  for (let i = 0; i < 3; i++) {
    curve(g, [{x: dcx, y: PV.finial + 4}, {x: dcx - 5 - i * 2.2, y: PV.finial - 3 + i * 3}, {x: dcx - 9 - i * 3, y: PV.finial - 10 + i * 5}], 0.55, C.gold, 0.8);
    curve(g, [{x: dcx, y: PV.finial + 4}, {x: dcx + 5 + i * 2.2, y: PV.finial - 3 + i * 3}, {x: dcx + 9 + i * 3, y: PV.finial - 10 + i * 5}], 0.55, C.gold, 0.8);
  }

  // ---- 两翼端的角柱 + 金顶饰（简洁的剪影，不抢中央门楼）----
  for (const kx of [554, 1006]) {
    rect(g, kx - 9, parapet - 30, 18, 30, C.ivory, 1);
    polyline(g, [{x: kx - 9, y: parapet - 30}, {x: kx + 9, y: parapet - 30}, {x: kx + 9, y: parapet}, {x: kx - 9, y: parapet}], 0.8, C.inkSoft, 0.8, true);
    rect(g, kx - 12, parapet - 34, 24, 5, C.ivory, 1);
    line(g, kx - 12, parapet - 34, kx + 12, parapet - 34, 1.0, C.gold, 0.9);
    line(g, kx, parapet - 34, kx, parapet - 52, 1.4, C.gold, 0.95);
    disc(g, kx, parapet - 55, 4.2, C.gold, 0.95);
    disc(g, kx, parapet - 55, 1.8, C.verm, 0.9);
    for (let i = -1; i <= 1; i++) {
      line(g, kx, parapet - 55, kx + i * 7, parapet - 63, 0.5, C.goldL, 0.8);
    }
  }

  // ---- 台基前的成排盆栽（莫卧儿的"露台花园"）----
  for (let x = 236; x <= 1324; x += 108) {
    if (x > 720 && x < 840) continue;
    const py = 466;
    // 盆：理石梯形 + 金箍
    fill(g, [{x: x - 13, y: py - 16}, {x: x + 13, y: py - 16}, {x: x + 9, y: py}, {x: x - 9, y: py}], C.ivory, 1);
    polyline(g, [{x: x - 13, y: py - 16}, {x: x + 13, y: py - 16}, {x: x + 9, y: py}, {x: x - 9, y: py}], 0.8, C.inkSoft, 0.85, true);
    line(g, x - 12, py - 13, x + 12, py - 13, 1.0, C.gold, 0.9);
    line(g, x - 10, py - 3, x + 10, py - 3, 0.8, C.gold, 0.8);
    // 小灌木
    const pts = crownPts(x, py - 26, 15, 12, SEED.flowers + ':pot', x, 0.2);
    fillSmooth(g, pts, C.leaf, 0.95);
    polyline(g, pts, 0.6, C.leafD, 0.7, true);
    // 花
    const bl = [];
    for (let k = 0; k < 9; k++) {
      const a = hashUnit(SEED.flowers, x + k, 1) * TAU;
      const rr = Math.sqrt(hashUnit(SEED.flowers, x + k, 2)) * 13;
      bl.push(flowerGlyph(x + Math.cos(a) * rr, py - 26 + Math.sin(a) * rr * 0.8, 2.6, a));
    }
    fillMany(g, bl, x % 216 < 108 ? C.verm : C.blossom, 0.9);
  }

  // ---- 踏步（中央五级）----
  for (let i = 0; i < 5; i++) {
    const y = plinth - 2 + i * 7.6;
    const inset = i * 2.6;
    rect(g, 726 - inset, y, 108 + inset * 2, 7.6, i % 2 ? C.marble : C.ivory, 0.96);
    line(g, 726 - inset, y + 7.6, 834 + inset, y + 7.6, 0.8, C.inkSoft, 0.5);
  }
}
// ---------------------------------------------------------------------------
function flowerGlyph(x, y, r, rot) {
  const pts = [];
  for (let i = 0; i < 12; i++) {
    const a = rot + (i / 12) * TAU;
    const rr = i % 2 === 0 ? r : r * 0.5;
    pts.push({x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.9});
  }
  return pts;
}

/** 一片花带：成排的花苗（茎、叶、花分别批量落笔）。 */
function plantBand(g, box, seed, color, opts = {}) {
  const stepX = opts.stepX ?? 9;
  const stepY = opts.stepY ?? 11;
  const stems = [];
  const leaves = [];
  const heads = [];
  const hearts = [];
  let i = 0;
  for (let y = box.y0 + stepY * 0.6; y < box.y1 - 1; y += stepY) {
    const rowShift = (Math.floor((y - box.y0) / stepY) % 2) * stepX * 0.5;
    for (let x = box.x0 + stepX * 0.5 + rowShift; x < box.x1 - 1; x += stepX) {
      i++;
      const h = 7 + hashUnit(seed, i, 1) * 6;
      const px = x + (hashUnit(seed, i, 2) - 0.5) * 2.6;
      const py = y + (hashUnit(seed, i, 3) - 0.5) * 2.0;
      stems.push([px, py, px + (hashUnit(seed, i, 4) - 0.5) * 1.4, py - h]);
      const side = hashUnit(seed, i, 5) > 0.5 ? 1 : -1;
      leaves.push([px, py - h * 0.42, px + side * 3.0, py - h * 0.42 - 2.2]);
      heads.push(flowerGlyph(px, py - h - 0.8, 3.2 + hashUnit(seed, i, 6) * 1.7, hashUnit(seed, i, 7) * TAU));
      hearts.push(flowerGlyph(px, py - h - 0.8, 1.25, 0));
    }
  }
  segs(g, stems, 0.45, C.leafD, 0.5);
  segs(g, leaves, 0.55, C.leaf, 0.65);
  fillMany(g, heads, color, 0.95);
  fillMany(g, hearts, C.goldL, 0.8);
  return i;
}

function paintParterre(g, box, seed, scheme) {
  const cw = 5;
  const ix0 = box.x0 + cw;
  const ix1 = box.x1 - cw;
  const iy0 = box.y0 + cw;
  const iy1 = box.y1 - cw;
  // 花坛底：夯土 + 一圈理石牙子
  rect(g, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, C.ivory, 1);
  rect(g, ix0, iy0, ix1 - ix0, iy1 - iy0, C.soilD, 0.55);
  const pw = 12;
  const innerW = ix1 - ix0;
  const innerH = iy1 - iy0;
  const colW = (innerW - pw * 2) / 3;
  const rowH = (innerH - pw) / 2;
  // 小径
  for (let c = 1; c <= 2; c++) {
    const x = ix0 + colW * c + pw * (c - 1);
    rect(g, x, iy0, pw, innerH, C.marble, 0.98);
    line(g, x + 0.6, iy0, x + 0.6, iy1, 0.5, C.marbleSh, 0.7);
    line(g, x + pw - 0.6, iy0, x + pw - 0.6, iy1, 0.5, C.marbleSh, 0.7);
    for (let y = iy0 + 12; y < iy1; y += 15) line(g, x, y, x + pw, y, 0.4, C.marbleSh, 0.55);
  }
  const midY = iy0 + rowH;
  rect(g, ix0, midY, innerW, pw, C.marble, 0.98);
  line(g, ix0, midY + 0.6, ix1, midY + 0.6, 0.5, C.marbleSh, 0.7);
  line(g, ix0, midY + pw - 0.6, ix1, midY + pw - 0.6, 0.5, C.marbleSh, 0.7);
  for (let x = ix0 + 12; x < ix1; x += 15) line(g, x, midY, x, midY + pw, 0.4, C.marbleSh, 0.55);

  const beds = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const x = ix0 + c * (colW + pw);
      const y = iy0 + r * (rowH + pw);
      beds.push({x0: x + 2, x1: x + colW - 2, y0: y + 2, y1: y + rowH - 2, idx: r * 3 + c});
    }
  }
  for (const b of beds) {
    const color = scheme[b.idx % scheme.length];
    // 畦底：先铺一层花色的"底"，土色只露一点（细密画的花坛是一片色，不是土）
    rect(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, C.soilD, 0.55);
    rect(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, C.leaf, 0.82);
    rect(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, C.leafD, 0.18);
    rect(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, color, 0.16);
    // 畦内的主色花
    plantBand(g, {x0: b.x0 + 2, x1: b.x1 - 2, y0: b.y0 + 4, y1: b.y1 - 2}, seed + b.idx, color);
    polyline(g, [{x: b.x0, y: b.y0}, {x: b.x1, y: b.y0}, {x: b.x1, y: b.y1}, {x: b.x0, y: b.y1}], 0.7, C.ivory, 0.85, true);
    // 畦边的矮绿篱
    rect(g, b.x0, b.y1 - 3, b.x1 - b.x0, 4.5, C.leaf, 0.5);
    rect(g, b.x0, b.y0 - 1, b.x1 - b.x0, 2.5, C.leaf, 0.4);
  }
  // 压边
  polyline(g, [{x: box.x0, y: box.y0}, {x: box.x1, y: box.y0}, {x: box.x1, y: box.y1}, {x: box.x0, y: box.y1}], 1.7, C.ivory, 1, true);
  polyline(g, [{x: box.x0, y: box.y0}, {x: box.x1, y: box.y0}, {x: box.x1, y: box.y1}, {x: box.x0, y: box.y1}], 0.9, C.gold, 0.8, true);
  polyline(g, [{x: ix0, y: iy0}, {x: ix1, y: iy0}, {x: ix1, y: iy1}, {x: ix0, y: iy1}], 0.6, C.inkSoft, 0.5, true);
}

// ---------------------------------------------------------------------------
// 丝柏 / 花树 / 孔雀
// ---------------------------------------------------------------------------
function paintCypress(g, x, base, h, w, seed, i) {
  const pts = [];
  const n = 22;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const y = base - h * t;
    const wob = 1 + (hashUnit(seed, i * 17 + k, 1) - 0.5) * 0.14;
    const halfW = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.07)), 0.6) * wob;
    pts.push({x: x + halfW, y});
  }
  for (let k = n; k >= 0; k--) {
    const t = k / n;
    const y = base - h * t;
    const wob = 1 + (hashUnit(seed, i * 23 + k, 2) - 0.5) * 0.14;
    const halfW = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.07)), 0.6) * wob;
    pts.push({x: x - halfW, y});
  }
  fill(g, pts, C.cypress, 0.98);
  polyline(g, pts, 0.9, C.leafD, 0.9, true);
  // 受光的一侧
  curve(g, pts.slice(0, n + 1).map((p) => ({x: p.x - w * 0.18, y: p.y})), 1.6, C.cypressL, 0.85);
  // 鳞叶
  for (let k = 0; k < 18; k++) {
    const t = 0.08 + (k / 18) * 0.86;
    const y = base - h * t;
    const halfW = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.07)), 0.6);
    for (const s of [-1, 0, 1]) {
      const px = x + halfW * s * 0.55;
      curve(g, [{x: px - 2.4, y: y + 2.2}, {x: px, y: y - 0.8}, {x: px + 2.4, y: y + 2.2}], 0.6, C.leafL, s === 0 ? 0.6 : 0.42);
    }
  }
  line(g, x, base, x + 0.6, base - 12, 2.2, C.soilD, 0.9);
  line(g, x, base - h, x, base - h - 5, 0.9, C.leafL, 0.85);
}

function paintBlossomTree(g, x, base, h, r, seed, i) {
  const trunk = [{x, y: base}, {x: x + 2, y: base - h * 0.42}, {x: x - 3, y: base - h * 0.62}];
  polyline(g, trunk, 4.4, C.soilD, 0.95);
  polyline(g, trunk, 2.0, C.soil, 0.8);
  for (const [dx, dy] of [[-1, 0.55], [1, 0.6], [-0.4, 0.72]]) {
    line(g, x - 1, base - h * 0.5, x + dx * r * 0.6, base - h * 0.5 - dy * h * 0.4, 2.0, C.soilD, 0.9);
  }
  const cx = x;
  const cy = base - h * 0.78;
  // 冠的暗底（让花簇有厚度）
  fillSmooth(g, crownPts(cx, cy, r * 0.92, r * 0.72, seed + ':c', i, 0.16), C.blossomD, 0.55);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.4;
    const px = cx + Math.cos(a) * r * 0.42;
    const py = cy + Math.sin(a) * r * 0.3;
    const pts = crownPts(px, py, r * 0.46, r * 0.36, seed + ':c', i * 9 + k, 0.2);
    fillSmooth(g, pts, C.blossom, 0.9);
  }
  // 花簇：三色小花密铺（不用大色块，读成"满树花"）
  const layers = [
    {n: 150, rMin: 2.6, rMax: 4.4, col: C.blossomW, a: 0.95, spread: 0.9},
    {n: 110, rMin: 2.2, rMax: 3.8, col: C.blossom, a: 0.95, spread: 1.0},
    {n: 80, rMin: 2.0, rMax: 3.2, col: C.white, a: 0.9, spread: 0.82},
    {n: 60, rMin: 1.6, rMax: 2.6, col: C.verm, a: 0.55, spread: 0.7},
  ];
  for (let L2 = 0; L2 < layers.length; L2++) {
    const lay = layers[L2];
    const dots = [];
    for (let k = 0; k < lay.n; k++) {
      const s = seed + ':p' + L2;
      const a2 = hashUnit(s, i * 7 + k, 3) * TAU;
      const rr = Math.sqrt(hashUnit(s, i * 7 + k, 4)) * r * lay.spread;
      const px = cx + Math.cos(a2) * rr;
      const py = cy + Math.sin(a2) * rr * 0.74;
      dots.push(flowerGlyph(px, py, lay.rMin + hashUnit(s, k, 5) * (lay.rMax - lay.rMin), a2 + k));
    }
    fillMany(g, dots, lay.col, lay.a);
  }
  // 几点深叶
  for (let k = 0; k < 12; k++) {
    const a3 = hashUnit(seed, i * 3 + k, 8) * TAU;
    const rr = Math.sqrt(hashUnit(seed, i * 3 + k, 9)) * r * 0.8;
    fill(g, leafPts({x: cx + Math.cos(a3) * rr, y: cy + Math.sin(a3) * rr * 0.74}, {x: cx + Math.cos(a3) * (rr + 9), y: cy + Math.sin(a3) * (rr * 0.74 + 7)}, 2.6, 0.3), C.leaf, 0.75);
  }
}

/** 一只孔雀：站立 / 开屏。细密画里最贵气的一笔装饰。 */
function paintPeacock(g, x, base, s, fanned, seed) {
  // 开屏的尾：一圈金边孔雀羽
  if (fanned) {
    const R = 62 * s;
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + (i - 6) * 0.17;
      const tip = {x: x + Math.cos(a) * R, y: base - 26 * s + Math.sin(a) * R * 0.92};
      const root = {x, y: base - 18 * s};
      const n = normalOf(sub(tip, root));
      const ctrl = add(mix(root, tip, 0.55), mul(n, (i - 6) * 1.6));
      const shape = bez2(root, add(ctrl, mul(n, 5 * s)), tip, 8).concat(bez2(tip, add(ctrl, mul(n, -5 * s)), root, 8).slice(1, -1));
      fill(g, shape, C.peacock, 0.55);
      polyline(g, shape, 0.5, C.peacockD, 0.6, true);
      // 羽眼
      disc(g, tip.x, tip.y, 4.2 * s, C.lapis, 0.9);
      disc(g, tip.x, tip.y, 2.6 * s, C.goldL, 0.9);
      disc(g, tip.x, tip.y, 1.1 * s, C.peacockD, 0.95);
    }
  } else {
    // 拖尾：几条长羽垂到地面
    for (let i = 0; i < 5; i++) {
      const len = (60 + i * 12) * s;
      curve(g, [
        {x: x + 2, y: base - 20 * s},
        {x: x + 18 * s + i * 3, y: base - 6 * s - i * 2},
        {x: x + len * 0.7, y: base - 2 * s},
      ], 1.4 * s, C.peacock, 0.55);
    }
  }
  // 身
  fillSmooth(g, ellipsePts(x, base - 22 * s, 13 * s, 9 * s, -0.2, 14), C.lapis, 0.95);
  polyline(g, ellipsePts(x, base - 22 * s, 13 * s, 9 * s, -0.2, 14), 0.7, C.ink, 0.85, true);
  // 颈 + 头
  curve(g, [
    {x: x + 9 * s, y: base - 26 * s},
    {x: x + 15 * s, y: base - 40 * s},
    {x: x + 14 * s, y: base - 52 * s},
  ], 4.4 * s, C.peacockL, 0.95);
  disc(g, x + 14 * s, base - 54 * s, 3.6 * s, C.peacockL, 0.95);
  disc(g, x + 15.2 * s, base - 55.4 * s, 0.9 * s, C.ink, 0.9);
  // 冠羽
  for (let i = -1; i <= 1; i++) {
    line(g, x + 14 * s, base - 57 * s, x + (14 + i * 2.4) * s, base - 62 * s, 0.7, C.goldL, 0.9);
    disc(g, x + (14 + i * 2.4) * s, base - 62 * s, 1.1 * s, C.gold, 0.9);
  }
  // 腿
  line(g, x - 2 * s, base - 14 * s, x - 3 * s, base, 1.1 * s, C.gold, 0.85);
  line(g, x + 2 * s, base - 14 * s, x + 3 * s, base, 1.1 * s, C.gold, 0.85);
}

// ---------------------------------------------------------------------------
// 水渠 / 方池
// ---------------------------------------------------------------------------
function paintChannelBase(g) {
  const ch = L.channel;
  for (const [x0, x1] of [[ch.x0 - 12, ch.x0 - 2], [ch.x1 + 2, ch.x1 + 12]]) {
    rect(g, x0, L.chadar.y0, x1 - x0, L.gardenBottom - L.chadar.y0, C.marble, 1);
    line(g, x0, L.chadar.y0, x0, L.gardenBottom, 0.7, C.inkSoft, 0.55);
    line(g, x1, L.chadar.y0, x1, L.gardenBottom, 0.7, C.inkSoft, 0.55);
    for (let y = L.chadar.y0 + 13; y < L.gardenBottom; y += 20) line(g, x0, y, x1, y, 0.4, C.marbleSh, 0.5);
  }
  rect(g, ch.x0, L.chadar.y0, ch.x1 - ch.x0, L.gardenBottom - L.chadar.y0, C.water, 0.96);
  rect(g, ch.x0, L.chadar.y0, ch.x1 - ch.x0, 9, C.waterD, 0.45);
  line(g, ch.x0, L.chadar.y0, ch.x0, L.gardenBottom, 1.1, C.lapis, 0.6);
  line(g, ch.x1, L.chadar.y0, ch.x1, L.gardenBottom, 1.1, C.lapis, 0.6);
  // 静态水纹：一排浅波（动画的波纹叠在上面）
  for (let y = L.chadar.y1 + 5; y < L.tank.y0 - 2; y += 9) {
    const pts = [];
    for (let x = ch.x0 + 2; x <= ch.x1 - 2; x += 5) {
      pts.push({x, y: y + Math.sin((x - ch.x0) * 0.5 + y * 0.3) * 1.2});
    }
    curve(g, pts, 0.5, y % 18 < 9 ? C.waterL : C.waterD, 0.5);
  }
  // 跌水（chadar）：四级台阶
  const y0 = L.chadar.y0;
  const y1 = L.chadar.y1;
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const ya = y0 + ((y1 - y0) * i) / steps;
    const yb = y0 + ((y1 - y0) * (i + 1)) / steps;
    rect(g, ch.x0, ya, ch.x1 - ch.x0, yb - ya, i % 2 ? C.water : C.waterL, 0.9);
    line(g, ch.x0, ya, ch.x1, ya, 1.3, C.ivory, 0.95);
    line(g, ch.x0, ya + 1.7, ch.x1, ya + 1.7, 0.6, C.waterD, 0.65);
  }
  rect(g, ch.x0 - 5, y0 - 7, ch.x1 - ch.x0 + 10, 8, C.gold, 0.9);
  line(g, ch.x0 - 5, y0 - 7, ch.x1 + 5, y0 - 7, 0.8, C.goldDeep, 0.75);
}

function paintTank(g) {
  const t = L.tank;
  rect(g, t.x0 - 13, t.y0 - 13, t.x1 - t.x0 + 26, t.y1 - t.y0 + 26, C.marble, 1);
  polyline(g, [{x: t.x0 - 13, y: t.y0 - 13}, {x: t.x1 + 13, y: t.y0 - 13}, {x: t.x1 + 13, y: t.y1 + 13}, {x: t.x0 - 13, y: t.y1 + 13}], 1.7, C.ivory, 1, true);
  polyline(g, [{x: t.x0 - 13, y: t.y0 - 13}, {x: t.x1 + 13, y: t.y0 - 13}, {x: t.x1 + 13, y: t.y1 + 13}, {x: t.x0 - 13, y: t.y1 + 13}], 0.9, C.gold, 0.85, true);
  // 池框上的镶嵌花
  const midX = (t.x0 + t.x1) / 2;
  for (const [cx, cy] of [[t.x0 - 4, t.y0 - 4], [t.x1 + 4, t.y0 - 4], [t.x0 - 4, t.y1 + 4], [t.x1 + 4, t.y1 + 4], [midX, t.y0 - 4], [midX, t.y1 + 4]]) {
    bloom(g, cx, cy, 5.2, 6, C.verm, C.gold, 0.88, 0.4);
  }
  rect(g, t.x0, t.y0, t.x1 - t.x0, t.y1 - t.y0, C.water, 0.97);
  rect(g, t.x0, t.y0, t.x1 - t.x0, 11, C.waterD, 0.4);
  // 静态水纹（同心弧 + 横波）
  for (let k = 0; k < 4; k++) {
    const r = 22 + k * 16;
    const arc = [];
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI * (0.06 + (i / 18) * 0.88);
      arc.push({x: (t.x0 + t.x1) / 2 + Math.cos(a) * r, y: t.y1 - 18 + Math.sin(a) * r * 0.45});
    }
    curve(g, arc, 0.6, k % 2 ? C.waterL : C.waterD, 0.45);
  }
  for (let y = t.y0 + 14; y < t.y1 - 4; y += 11) {
    const pts = [];
    for (let x = t.x0 + 3; x <= t.x1 - 3; x += 6) {
      pts.push({x, y: y + Math.sin(x * 0.34 + y * 0.4) * 1.1});
    }
    curve(g, pts, 0.45, C.waterL, 0.4);
  }
  polyline(g, [{x: t.x0, y: t.y0}, {x: t.x1, y: t.y0}, {x: t.x1, y: t.y1}, {x: t.x0, y: t.y1}], 1.1, C.lapis, 0.65, true);
  const cx = midX;
  const cy = t.y1 - 18;
  fill(g, circlePts(cx, cy, 17, 8), C.ivory, 0.97);
  polyline(g, circlePts(cx, cy, 17, 8), 1.0, C.inkSoft, 0.85, true);
  fill(g, circlePts(cx, cy, 11, 8), C.waterL, 0.92);
  ring(g, cx, cy, 11, 0.7, C.lapis, 0.5, 16);
  disc(g, cx, cy, 3.6, C.gold, 0.92);
  // 池角的四个小出水口
  for (const [qx, qy] of [[t.x0 + 6, t.y0 + 8], [t.x1 - 6, t.y0 + 8]]) {
    disc(g, qx, qy, 3.0, C.gold, 0.9);
    disc(g, qx, qy, 1.2, C.waterL, 0.9);
  }
}

// ---------------------------------------------------------------------------
// 栏墙（balustrade）
// ---------------------------------------------------------------------------
function paintBalustrade(g) {
  const y0 = L.balustTop;
  const y1 = L.balustBottom;
  const x0 = L.sideW;
  const x1 = L.w - L.sideW;
  const ch = L.channel;
  const gap = {x0: ch.x0 - 30, x1: ch.x1 + 30};

  // 栏板后的暗影（让 jali 读成"透"）
  rect(g, x0, y0 + 10, x1 - x0, y1 - y0 - 20, C.inkSoft, 0.14);
  jali(g, x0 + 4, y0 + 10, gap.x0, y1 - 11, 9, C.goldDeep, 0.55);
  jali(g, gap.x1, y0 + 10, x1 - 4, y1 - 11, 9, C.goldDeep, 0.55);
  // 基座与扶手
  rect(g, x0, y1 - 11, x1 - x0, 11, C.marble, 1);
  rect(g, x0, y0, x1 - x0, 10, C.ivory, 1);
  line(g, x0, y0, x1, y0, 1.5, C.gold, 0.95);
  line(g, x0, y0 + 10, x1, y0 + 10, 0.9, C.inkSoft, 0.75);
  line(g, x0, y1 - 11, x1, y1 - 11, 0.8, C.inkSoft, 0.6);

  // 望柱
  for (let x = x0 + 8; x < x1 - 12; x += 92) {
    if (x > gap.x0 - 8 && x < gap.x1) continue;
    rect(g, x, y0 - 8, 17, y1 - y0 + 8, C.ivory, 1);
    polyline(g, [{x, y: y0 - 8}, {x: x + 17, y: y0 - 8}, {x: x + 17, y: y1}, {x, y: y1}], 0.9, C.inkSoft, 0.85, true);
    rect(g, x - 3, y0 - 8, 23, 6, C.ivory, 1);
    line(g, x - 3, y0 - 8, x + 20, y0 - 8, 1.0, C.gold, 0.95);
    line(g, x + 5, y0 + 2, x + 5, y1 - 11, 0.6, C.marbleSh, 0.75);
    line(g, x + 12, y0 + 2, x + 12, y1 - 11, 0.6, C.marbleSh, 0.75);
  }

  // 水渠出水口
  rect(g, gap.x0, y0 - 3, gap.x1 - gap.x0, y1 - y0 + 3, C.marble, 1);
  rect(g, ch.x0 - 7, y0 - 3, ch.x1 - ch.x0 + 14, 9, C.water, 0.92);
  line(g, ch.x0 - 7, y0 - 3, ch.x1 + 7, y0 - 3, 1.0, C.lapis, 0.65);
  for (let i = 0; i < 3; i++) {
    line(g, ch.x0 - 3, y0 + 9 + i * 4, ch.x1 + 3, y0 + 9 + i * 4, 0.7, C.waterL, 0.8);
  }
}

// ---------------------------------------------------------------------------
// 总装
// ---------------------------------------------------------------------------
export function paintGarden(g) {
  paintSky(g);
  paintFarTrees(g);
  paintPavilion(g);
  // 花园地面
  rect(g, 0, L.gardenTop, W, L.gardenBottom - L.gardenTop, C.ivory3, 0.7);
  rect(g, 0, L.gardenTop, W, L.gardenBottom - L.gardenTop, C.soilL, 0.18);
  for (let y = L.gardenTop + 11; y < L.gardenBottom; y += 17) {
    line(g, 0, y, W, y, 0.4, C.marbleSh, 0.26);
  }
  paintParterre(g, L.parterreLeft, SEED.parterre + ':L', [C.verm, C.lapis, C.blossom, C.peacock, C.verm, C.blossom]);
  paintParterre(g, L.parterreRight, SEED.parterre + ':R', [C.blossom, C.peacock, C.verm, C.lapis, C.blossom, C.verm]);
  paintChannelBase(g);
  paintTank(g);
  // 树：丝柏在后、花树在前
  paintCypress(g, 120, 727, 300, 40, SEED.trees + ':c6', 6);
  paintCypress(g, 196, 727, 250, 40, SEED.trees + ':c1', 1);
  paintCypress(g, 404, 727, 216, 36, SEED.trees + ':c2', 2);
  paintCypress(g, 500, 727, 330, 42, SEED.trees + ':c7', 7);
  paintCypress(g, 1058, 727, 330, 42, SEED.trees + ':c8', 8);
  paintCypress(g, 1128, 727, 246, 40, SEED.trees + ':c3', 3);
  paintCypress(g, 1266, 727, 224, 36, SEED.trees + ':c4', 4);
  paintCypress(g, 1352, 727, 178, 30, SEED.trees + ':c5', 5);
  paintBlossomTree(g, 300, 730, 152, 64, SEED.trees + ':b1', 1);
  paintBlossomTree(g, 1190, 730, 140, 58, SEED.trees + ':b2', 2);
  // 孔雀：一只开屏（右）、一只拖尾（左）——细节里的"莫卧儿"
  paintPeacock(g, 896, L.balustTop - 2, 0.95, true, SEED.trees + ':p1');
  paintPeacock(g, 664, L.balustTop - 2, 0.85, false, SEED.trees + ':p2');
  // 花坛与栏墙之间的横径（宾客站的那条路）
  rect(g, 0, L.frontPath.y0, W, L.frontPath.y1 - L.frontPath.y0, C.marble, 0.97);
  line(g, 0, L.frontPath.y0, W, L.frontPath.y0, 0.9, C.gold, 0.65);
  line(g, 0, L.frontPath.y0 + 1.6, W, L.frontPath.y0 + 1.6, 0.6, C.inkSoft, 0.5);
  for (let x = 24; x < W; x += 44) {
    line(g, x, L.frontPath.y0 + 2, x, L.frontPath.y1, 0.45, C.marbleSh, 0.5);
  }
  // 横径上的菱形嵌石（一排，莫卧儿的几何镶石）
  for (let x = 22; x < W; x += 44) {
    const cy = (L.frontPath.y0 + L.frontPath.y1) / 2 + 2;
    fill(g, [{x, y: cy - 7}, {x: x + 7, y: cy}, {x, y: cy + 7}, {x: x - 7, y: cy}], C.verm, 0.35);
    polyline(g, [{x, y: cy - 7}, {x: x + 7, y: cy}, {x, y: cy + 7}, {x: x - 7, y: cy}], 0.5, C.gold, 0.55, true);
  }
  line(g, 0, L.frontPath.y1 - 1, W, L.frontPath.y1 - 1, 0.7, C.inkSoft, 0.45);
  paintBalustrade(g);
}

export default paintGarden;
