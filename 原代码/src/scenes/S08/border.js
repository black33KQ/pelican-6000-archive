// S08 · 泥金花卉卷草边框（Hashiya）
//
// 顶栏：青金石地 + 金卷草 + 中央奶油色多叶开光（里面只有五个字）。
// 两侧：**嵌金理石围墙**——把"边框"做成画面里真实存在的花园围墙（pietra dura
// 缠枝 + 连拱盲窗），所以墙在 y ≤ 806，骑行地线 840 永远在墙**前面**，
// 左右接缝处的路天然是通的，不会被边框堵死。
//
// 纯静态：只在离屏底板上画一次；随机全部来自 SEED.border* 的固定种子。
import {L, C, LINE, SEED, TITLE} from './palette.js';
import {
  TAU, clamp01, lerp, mix, add, sub, mul, lenOf, unitOf, normalOf,
  fill, fillSmooth, rect, line, segs, polyline, curve, disc, ring, circlePts,
  ellipsePts, lobedPlaque, leafPts, bloom, rosetteKnot, text, flecks, bez2, atLine,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';

// ---------------------------------------------------------------------------
// 金卷草（可复用的 vine）
// ---------------------------------------------------------------------------
/**
 * 一段缠枝卷草：主藤 + 螺旋卷须 + 叶片 + 花。
 * @param {object} o {x0,x1,cy,amp,lambda,seed,leaf,flower,alpha}
 */
export function vine(g, o) {
  const {x0, x1, cy} = o;
  const amp = o.amp ?? 13;
  const lambda = o.lambda ?? 168;
  const seed = o.seed ?? SEED.border;
  const alpha = o.alpha ?? 1;
  const stemW = o.stemW ?? 2.1;
  const leafEvery = o.leafEvery ?? 24;
  const flowerEvery = o.flowerEvery ?? 84;
  const gold = o.gold ?? C.gold;
  const goldL = o.goldL ?? C.goldL;

  const spine = [];
  const n = Math.max(8, Math.round((x1 - x0) / 6));
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    const ph = ((x - x0) / lambda) * TAU;
    spine.push({x, y: cy + Math.sin(ph) * amp + Math.sin(ph * 2 + 1.1) * amp * 0.18});
  }
  // 主藤：一道金线 + 一道极细的暗金（让金线有厚度而不靠渐变）
  curve(g, spine, stemW, gold, alpha);
  curve(g, spine.map((p) => ({x: p.x, y: p.y + 1.5})), stemW * 0.42, C.goldD, alpha * 0.55);

  // 卷须 + 叶片
  const leafCount = Math.max(2, Math.round((x1 - x0) / leafEvery));
  for (let i = 0; i < leafCount; i++) {
    const t = (i + 0.5) / leafCount;
    const p = atLine(spine, t);
    const side = i % 2 === 0 ? 1 : -1;
    const ph = ((p.x - x0) / lambda) * TAU;
    const slope = Math.cos(ph) * amp * (TAU / lambda);
    const ang = Math.atan2(slope, 1) + side * (1.15 + hashUnit(seed, i, 1) * 0.35);
    const len = 15 + hashUnit(seed, i, 2) * 9;
    const tip = {x: p.x + Math.cos(ang) * len, y: p.y + Math.sin(ang) * len};
    const leaf = leafPts(p, tip, 4.6 + hashUnit(seed, i, 3) * 1.8, side * 0.3);
    fill(g, leaf, gold, alpha * 0.92);
    polyline(g, leaf, 0.6, C.goldD, alpha * 0.55, true);
    line(g, p.x, p.y, tip.x, tip.y, 0.5, C.goldD, alpha * 0.4);
  }

  // 螺旋卷须（细密画的"卷"就靠这一笔）
  const curls = Math.max(1, Math.round((x1 - x0) / (lambda * 0.5)));
  for (let i = 0; i < curls; i++) {
    const t = (i + 0.5) / curls;
    const p = atLine(spine, t);
    const side = i % 2 === 0 ? -1 : 1;
    const dir = side * (0.6 + hashUnit(seed, i, 4) * 0.5);
    const pts = [];
    for (let k = 0; k <= 18; k++) {
      const u = k / 18;
      const a = dir * u * 4.1;
      const r = 3 + u * 13;
      pts.push({x: p.x + Math.cos(a) * r * 0.9, y: p.y + side * 3 + Math.sin(a) * r * 0.62});
    }
    curve(g, pts, 1.5, goldL, alpha * 0.9);
  }

  // 花：奶油瓣 + 朱砂心 + 金边
  const flowerCount = Math.max(1, Math.round((x1 - x0) / flowerEvery));
  for (let i = 0; i < flowerCount; i++) {
    const t = (i + 0.5) / flowerCount;
    const p = atLine(spine, t);
    const off = (i % 2 === 0 ? -1 : 1) * (amp * 0.9 + 5);
    const r = 8.5 + hashUnit(seed, i, 5) * 3.2;
    const cyx = p.x;
    const cyy = p.y + off;
    // 短柄
    line(g, p.x, p.y, cyx, cyy, 1.0, gold, alpha * 0.8);
    const petals = 6;
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * TAU + i * 0.4;
      const px = cyx + Math.cos(a) * r * 0.52;
      const py = cyy + Math.sin(a) * r * 0.52;
      fill(g, ellipsePts(px, py, r * 0.52, r * 0.3, a), o.petal ?? C.ivory, alpha);
      polyline(g, ellipsePts(px, py, r * 0.52, r * 0.3, a), 0.5, C.goldD, alpha * 0.45, true);
    }
    disc(g, cyx, cyy, r * 0.26, o.heart ?? C.verm, alpha);
    ring(g, cyx, cyy, r * 0.26, 0.6, C.goldD, alpha * 0.6, 12);
  }
}

// ---------------------------------------------------------------------------
// 顶栏
// ---------------------------------------------------------------------------
const BAND = {y0: 0, y1: L.topBand, cart: {x0: 566, x1: 934, y0: 12, y1: 74}};

function paintTopBand(g) {
  const {y0, y1} = BAND;
  // 青金石地：两段平涂 + 一道压深（矿物色是一块一块的，不是渐变）
  rect(g, 0, y0, L.w, y1 - y0, C.lapis, 1);
  rect(g, 0, y0, L.w, 9, C.lapisD, 0.85);
  rect(g, 0, y1 - 12, L.w, 12, C.lapisD, 0.35);
  // 金尘
  flecks(g, {x0: 4, y0: 4, x1: L.w - 4, y1: y1 - 4, n: 220, seed: SEED.borderTop, color: C.goldL, rMin: 0.4, rMax: 1.25, alpha: 0.55});

  // 上下金线 + 一道朱砂细线（皇家装帧的读法）
  line(g, 0, 7, L.w, 7, 1.8, C.gold, 0.98);
  line(g, 0, 10, L.w, 10, 0.6, C.goldD, 0.8);
  line(g, 0, y1 - 7, L.w, y1 - 7, 1.8, C.gold, 0.98);
  line(g, 0, y1 - 4, L.w, y1 - 4, 0.9, C.verm, 0.55);
  line(g, 0, y1 - 9.5, L.w, y1 - 9.5, 0.6, C.goldD, 0.8);

  // 左右两段卷草（中央留给开光）
  vine(g, {x0: 10, x1: BAND.cart.x0 - 34, cy: 44, amp: 13, lambda: 148, seed: SEED.borderTop + ':L', leafEvery: 13, flowerEvery: 62});
  vine(g, {x0: BAND.cart.x1 + 34, x1: L.w - 10, cy: 44, amp: 13, lambda: 148, seed: SEED.borderTop + ':R', leafEvery: 13, flowerEvery: 62});

  // 开光两侧的蔷薇结
  rosetteKnot(g, BAND.cart.x0 - 16, 44, 11, C.gold, C.goldDeep, 1);
  rosetteKnot(g, BAND.cart.x1 + 16, 44, 11, C.gold, C.goldDeep, 1);

  // 开光：奶油地 + 双层金线 + 内一道朱砂
  const {x0, y0: cy0, x1, y1: cy1} = BAND.cart;
  const plaque = lobedPlaque(x0, cy0, x1, cy1, 5, 6.5);
  fillSmooth(g, plaque, C.ivory, 1);
  fillSmooth(g, plaque, C.goldPale, 0.28);
  polyline(g, plaque, 3.2, C.gold, 1, true);
  polyline(g, plaque, 0.9, C.goldDeep, 0.85, true);
  const inner = lobedPlaque(x0 + 7, cy0 + 6, x1 - 7, cy1 - 6, 5, 4.4);
  polyline(g, inner, 1.0, C.verm, 0.5, true);
  // 顶上三片小金叶
  for (const dx of [-9, 0, 9]) {
    fill(g, leafPts({x: 750 + dx * 2.4, y: cy1 + 1}, {x: 750 + dx * 3.2, y: cy1 + 7}, 1.8, 0.2), C.gold, 0.9);
  }

  // 五个字（全画面唯一文字）
  text(g, TITLE.text, 750, 57, TITLE.font, C.ink, 'center', 1);
  // 字下一道金线，把字"托"在开光里
  line(g, 618, 64, 882, 64, 0.8, C.gold, 0.75);
}

// ---------------------------------------------------------------------------
// 两侧嵌金理石围墙
// ---------------------------------------------------------------------------
/**
 * 一堵围墙：moulding + 连拱盲窗（每窗一朵镶嵌花）+ 上下压顶。
 * @param {number} x0 外缘
 * @param {number} dir +1 表示画面在右侧（左墙），-1 表示画面在左侧（右墙）
 */
function paintSideWall(g, x0, dir) {
  const w = L.sideW;
  const top = L.topBand;
  const bot = L.wallBottom;
  const seed = SEED.wall + (dir > 0 ? ':L' : ':R');
  const inner = dir > 0 ? x0 + w : x0;

  // 理石地
  rect(g, x0, top, w, bot - top, C.ivory2, 1);
  rect(g, x0, top, w, bot - top, C.marbleS, 0.18);
  // 竖向的浅槽（理石拼缝）
  for (let y = top + 40; y < bot - 30; y += 96) {
    line(g, x0 + 4, y, x0 + w - 4, y, 0.5, C.marbleSh, 0.35);
  }

  // 连拱盲窗：每 68 高一个
  const arcTop = top + 22;
  const arcBot = bot - 26;
  const unit = 68;
  const count = Math.max(1, Math.floor((arcBot - arcTop) / unit));
  const pad = (arcBot - arcTop - count * unit) / 2;
  for (let i = 0; i < count; i++) {
    const yb = arcTop + pad + (i + 1) * unit - 8;
    const yt = yb - unit + 22;
    const ax0 = x0 + 9;
    const ax1 = x0 + w - 9;
    const cx = (ax0 + ax1) / 2;
    // 盲窗内的暗地
    const arch = [];
    arch.push({x: ax0, y: yb});
    const rise = Math.min(26, unit * 0.45);
    for (let k = 0; k <= 26; k++) {
      const t = k / 26;
      const s = Math.abs(2 * t - 1);
      const f = Math.pow(1 - Math.pow(s, 2.2), 0.6);
      arch.push({x: lerp(ax0, ax1, t), y: yb - rise * f});
    }
    arch.push({x: ax1, y: yb});
    fill(g, arch, C.lapisD, 0.16);
    polyline(g, arch, 1.1, C.gold, 0.75);
    // 窗内镶嵌花
    const fy = yb - rise * 0.42;
    bloom(g, cx, fy, 9.5, 6, [C.verm, C.lapis, C.peacock][i % 3], C.gold, 0.9, i * 0.35);
    disc(g, cx, fy, 2.2, C.goldL, 0.95);
    for (let k = 0; k < 2; k++) {
      const lx = cx + (k ? 1 : -1) * 7.5;
      const leaf = leafPts({x: lx, y: fy + 6}, {x: lx + (k ? 1 : -1) * 6, y: fy + 16}, 3.2, 0.3);
      fill(g, leaf, C.peacock, 0.55);
      polyline(g, leaf, 0.4, C.goldD, 0.5, true);
    }
    // 上下小隔石
    if (i < count - 1) {
      rect(g, x0 + 6, yb + 6, w - 12, 3, C.marbleS, 0.5);
      line(g, x0 + 6, yb + 7.5, x0 + w - 6, yb + 7.5, 0.5, C.gold, 0.5);
    }
  }

  // 竖向压顶：内缘一道宽金线（画面与墙的分界）
  const edge = dir > 0 ? x0 + w - 5 : x0 + 5;
  line(g, edge, top, edge, bot, 3.0, C.gold, 0.95);
  line(g, dir > 0 ? edge - 4 : edge + 4, top, dir > 0 ? edge - 4 : edge + 4, bot, 0.8, C.goldDeep, 0.8);
  // 外缘（贴画框）一道暗线
  line(g, dir > 0 ? x0 + 1.5 : x0 + w - 1.5, top, dir > 0 ? x0 + 1.5 : x0 + w - 1.5, bot, 1.6, C.inkSoft, 0.55);

  // 顶部与顶栏交接的托檐
  rect(g, x0, top, w, 8, C.gold, 0.9);
  rect(g, x0, top + 8, w, 3, C.goldDeep, 0.7);
  // 底部压顶（与露台地面交接）
  rect(g, x0, bot - 12, w, 12, C.gold, 0.85);
  rect(g, x0, bot - 15, w, 3, C.verm, 0.6);
  line(g, x0, bot - 12, x0 + w, bot - 12, 0.8, C.goldDeep, 0.8);
}

/** 顶栏 + 左右围墙。 */
export function paintHashia(g) {
  paintSideWall(g, 0, 1);
  paintSideWall(g, L.w - L.sideW, -1);
  paintTopBand(g);
}

export default paintHashia;
