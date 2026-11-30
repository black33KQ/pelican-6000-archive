// S06 · 宋式屋宇（界画）
//
// 从本块旧版 street.js 的屋顶/格子窗/街屋三支函数迁移并参数化：
// 悬山瓦顶（檐口起翘 + 瓦垄 + 正脊 + 鸱尾 + 斗栱）、格子窗、板门、柜台、
// 二层平座栏杆。所有坐标由调用方给出，本文件不写死任何版块位置。
import {TAU, lerp, clamp01} from './layout.js';
import {MIN, INK, SILK} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, dabs, lerp as lerpG,
} from './geo.js';

/**
 * 一个宋式屋顶：檐口微起翘 + 瓦垄 + 正脊 + 两端鸱尾 + 檐下斗栱 + 瓦当。
 * o: {x0,x1,eave,ridge,ov,inset,tiles,rise,seed,alpha,brackets}
 */
export function roofShape(g, o) {
  const {x0, x1, eave, ridge} = o;
  const ov = o.ov ?? 8;
  const inset = o.inset ?? 18;
  const rise = o.rise ?? 4;
  const alpha = o.alpha ?? 1;
  const half = (x1 - x0) / 2;
  const depth = eave - ridge;
  const eavePts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = lerp(x0 - ov, x1 + ov, u);
    const wobble = Math.pow(Math.abs(u * 2 - 1), 2.4);
    eavePts.push({x, y: eave - wobble * rise});
  }
  const topA = {x: x0 + inset, y: ridge};
  const topB = {x: x1 - inset, y: ridge};
  const face = [eavePts[0], ...eavePts, eavePts[N], topB, topA];
  flat(g, face, MIN.luo, 0.34 * alpha);
  flat(g, face, MIN.hua, 0.12 * alpha);
  washFace(g, face, {color: MIN.luo, alpha: 0.2 * alpha, seed: (o.seed ?? 'roof') + ':f', mottle: 7, tide: 0.25});
  const tiles = o.tiles ?? 16;
  const list = [];
  for (let i = 0; i <= tiles; i++) {
    const u = i / tiles;
    const a = {x: lerp(eavePts[0].x, eavePts[N].x, u), y: lerp(eavePts[0].y, eavePts[N].y, u)};
    const b = {x: lerp(topA.x, topB.x, u), y: ridge};
    list.push([a.x, a.y, b.x, b.y]);
  }
  segs(g, list, 0.5, INK.zhong, 0.42 * alpha);
  ruleLine(g, eavePts, 1.8, INK.nong, 0.88 * alpha);
  const caps = [];
  for (let i = 0; i <= tiles; i++) {
    const u = i / tiles;
    caps.push({x: lerp(eavePts[0].x, eavePts[N].x, u), y: lerp(eavePts[0].y, eavePts[N].y, u) + 1.6});
  }
  dabs(g, caps, 1.35, INK.nong, 0.68 * alpha, (o.seed ?? 'roof') + ':cap');
  rule(g, topA.x - 2, ridge, topB.x + 2, ridge, 2.8, INK.nong, 0.92 * alpha);
  rule(g, topA.x - 2, ridge - 2.4, topB.x + 2, ridge - 2.4, 0.8, INK.zhong, 0.5 * alpha);
  for (const [px, dir] of [[topA.x - 2, -1], [topB.x + 2, 1]]) {
    ruleLine(g, [
      {x: px, y: ridge + 1},
      {x: px + dir * 3, y: ridge - 6},
      {x: px + dir * 1.6, y: ridge - 11},
      {x: px - dir * 1.2, y: ridge - 8},
    ], 1.5, INK.nong, 0.74 * alpha);
  }
  const br = [];
  const bn = o.brackets ?? 9;
  for (let i = 0; i <= bn; i++) {
    const x = lerp(x0 + 2, x1 - 2, i / bn);
    br.push([x - 3, eave + 3.4, x + 3, eave + 3.4]);
    br.push([x, eave + 3.4, x, eave + 9]);
    br.push([x - 1.6, eave + 9, x + 1.6, eave + 9]);
  }
  segs(g, br, 0.8, INK.zhong, 0.55 * alpha);
  rule(g, x0 + 2, eave + 3.4, x1 - 2, eave + 3.4, 1.1, INK.zhong, 0.62 * alpha);
  flat(g, [
    {x: x0, y: eave + 9}, {x: x1, y: eave + 9}, {x: x1, y: eave + 17}, {x: x0, y: eave + 17},
  ], INK.zhong, 0.1 * alpha);
  return {eavePts, topA, topB, depth, half};
}

/** 格子窗（界画的长项：等分格 + 冰裂两笔）。 */
export function lattice(g, x0, y0, w, h, cols, rows, o = {}) {
  const a = o.alpha ?? 1;
  const col = o.ink ?? INK.zhong;
  flatRect(g, x0, y0, w, h, INK.dan, 0.1 * a);
  const list = [];
  for (let i = 0; i <= cols; i++) {
    const x = x0 + (w * i) / cols;
    list.push([x, y0, x, y0 + h]);
  }
  for (let i = 0; i <= rows; i++) {
    const y = y0 + (h * i) / rows;
    list.push([x0, y, x0 + w, y]);
  }
  segs(g, list, 0.6, col, 0.66 * a);
  ruleLine(g, [{x: x0, y: y0}, {x: x0 + w, y: y0}, {x: x0 + w, y: y0 + h}, {x: x0, y: y0 + h}], 1.1, INK.nong, 0.78 * a, true);
}

// ---------------------------------------------------------------------------
// 一间街屋（s: {x0,x1,base,eave,ridge,floors,eave2,floorY,shop,seed,alpha}）
// ---------------------------------------------------------------------------
export function paintHouse(g, s) {
  const a = s.alpha ?? 1;
  const x0 = s.x0;
  const x1 = s.x1;
  const w = x1 - x0;
  const base = s.base;
  flatRect(g, x0 - 3, base - 5, w + 6, 7, SILK.shade, 0.4 * a);
  flatRect(g, x0 - 3, base - 5, w + 6, 2, MIN.zhe, 0.2 * a);
  rule(g, x0 - 3, base - 5, x1 + 3, base - 5, 0.9, INK.zhong, 0.5 * a);
  rule(g, x0 - 3, base + 2, x1 + 3, base + 2, 1.1, INK.nong, 0.55 * a);

  const floorY = s.floors === 'two' ? s.floorY : null;
  const bodyTop = floorY ?? s.eave + 9;
  flatRect(g, x0, bodyTop, w, base - 5 - bodyTop, SILK.bright, 0.86 * a);
  flatRect(g, x0, bodyTop, w, base - 5 - bodyTop, MIN.moHuang, 0.05 * a);
  washFace(g, [
    {x: x0, y: bodyTop}, {x: x1, y: bodyTop}, {x: x1, y: base - 5}, {x: x0, y: base - 5},
  ], {color: MIN.moHuang, alpha: 0.07 * a, seed: s.seed + ':wall', mottle: 5, tide: 0.2, smooth: false});

  const cols = [];
  const nCol = s.cols ?? 4;
  for (let i = 0; i <= nCol; i++) {
    const x = lerp(x0 + 3, x1 - 3, i / nCol);
    cols.push([x, bodyTop + 1, x, base - 5]);
  }
  segs(g, cols, 2.6, MIN.zhe, 0.72 * a);
  segs(g, cols.map((c) => [c[0] - 1.3, c[1], c[0] - 1.3, c[3]]), 0.55, INK.nong, 0.5 * a);
  rule(g, x0, bodyTop + 1, x1, bodyTop + 1, 2.0, MIN.zhe, 0.75 * a);
  rule(g, x0, bodyTop + 3.6, x1, bodyTop + 3.6, 0.65, INK.nong, 0.55 * a);

  const shop = s.shop ?? 'door';
  if (shop === 'door') {
    for (let i = 0; i < 4; i++) {
      const dx = lerp(x0 + 8, x1 - 8 - 20, i / 4);
      flatRect(g, dx, base - 44, 18, 39, MIN.zhe, 0.4 * a);
      ruleLine(g, [
        {x: dx, y: base - 44}, {x: dx + 18, y: base - 44}, {x: dx + 18, y: base - 5}, {x: dx, y: base - 5},
      ], 0.9, INK.nong, 0.62 * a, true);
      segs(g, [[dx + 9, base - 42, dx + 9, base - 7]], 0.5, INK.nong, 0.35 * a);
    }
    lattice(g, x0 + 6, base - 58, w - 12, 11, 8, 2, {alpha: a * 0.9});
  } else if (shop === 'window') {
    lattice(g, x0 + 8, base - 46, w * 0.56, 28, 7, 3, {alpha: a});
    flatRect(g, x0 + w * 0.66, base - 46, 12, 41, MIN.zhe, 0.26 * a);
  } else if (shop === 'counter') {
    flatRect(g, x0 + 6, base - 30, w - 12, 5, MIN.zhe, 0.34 * a);
    flatRect(g, x0 + 6, base - 30, w - 12, 5, SILK.bright, 0.1 * a);
    const legs = [];
    for (let i = 0; i < 4; i++) legs.push([x0 + 12 + i * ((w - 24) / 3), base - 25, x0 + 12 + i * ((w - 24) / 3), base - 5]);
    segs(g, legs, 1.1, MIN.zheDeep, 0.5 * a);
    rule(g, x0 + 6, base - 30, x1 - 6, base - 30, 1.1, INK.nong, 0.6 * a);
    for (let i = 0; i < 5; i++) {
      const gx = lerp(x0 + 12, x1 - 16, i / 4);
      flatRect(g, gx, base - 36, 7, 6, MIN.moHuang, 0.45 * a);
      ruleLine(g, [
        {x: gx, y: base - 36}, {x: gx + 7, y: base - 36}, {x: gx + 7, y: base - 30}, {x: gx, y: base - 30},
      ], 0.45, INK.nong, 0.45 * a, true);
    }
    lattice(g, x0 + 8, base - 56, w - 16, 16, 9, 2, {alpha: a * 0.85});
  }

  if (floorY !== null) {
    flatRect(g, x0 - 4, floorY - 2, w + 8, 4, MIN.zhe, 0.42 * a);
    rule(g, x0 - 4, floorY - 2, x1 + 4, floorY - 2, 1.2, INK.nong, 0.6 * a);
    const rail = [];
    for (let x = x0 - 2; x <= x1 + 2; x += 9) rail.push([x, floorY - 14, x, floorY - 2]);
    segs(g, rail, 0.55, MIN.zheDeep, 0.45 * a);
    rule(g, x0 - 2, floorY - 14, x1 + 2, floorY - 14, 0.8, INK.nong, 0.5 * a);
    const upTop = s.eave + 9;
    flatRect(g, x0, upTop, w, floorY - 2 - upTop, SILK.bright, 0.8 * a);
    washFace(g, [
      {x: x0, y: upTop}, {x: x1, y: upTop}, {x: x1, y: floorY - 2}, {x: x0, y: floorY - 2},
    ], {color: MIN.hua, alpha: 0.06 * a, seed: s.seed + ':up', mottle: 4, tide: 0.2, smooth: false});
    for (let i = 0; i < 3; i++) {
      const wx = lerp(x0 + 8, x1 - 8 - 26, i / 3);
      lattice(g, wx, upTop + 9, 26, 22, 4, 3, {alpha: a});
    }
    const uc = [];
    for (let i = 0; i <= nCol; i++) {
      const x = lerp(x0 + 3, x1 - 3, i / nCol);
      uc.push([x, upTop + 1, x, floorY - 2]);
    }
    segs(g, uc, 2.2, MIN.zhe, 0.66 * a);
    rule(g, x0, upTop + 1, x1, upTop + 1, 1.7, MIN.zhe, 0.68 * a);
  }

  roofShape(g, {
    x0, x1, eave: s.eave, ridge: s.ridge, ov: s.ov ?? 9, inset: s.inset ?? Math.min(22, w * 0.2),
    tiles: s.tiles ?? Math.max(8, Math.round(w / 11)), rise: s.rise ?? 4.5,
    seed: s.seed, alpha: a, brackets: Math.max(4, Math.round(w / 22)),
  });
}

// ---------------------------------------------------------------------------
// 彩楼欢门（宋代酒家的竹棚广告塔），参数化：cx/base/top
// ---------------------------------------------------------------------------
export function paintCailou(g, o) {
  const cx = o.cx;
  const halfW = o.halfW ?? 64;
  const base = o.base;
  const top = o.top;
  const a = o.alpha ?? 0.95;
  const x0 = cx - halfW;
  const x1 = cx + halfW;
  for (const x of [x0, x0 + 28, x1 - 28, x1]) {
    rule(g, x, base, x, top, 2.0, MIN.zheDeep, 0.72 * a);
    rule(g, x + 1, base, x + 1, top, 0.5, INK.nong, 0.4 * a);
    const knots = [];
    for (let y = base - 18; y > top; y -= 26) knots.push([x - 1.4, y, x + 1.4, y]);
    segs(g, knots, 0.6, MIN.zheDeep, 0.5 * a);
  }
  const tiers = [
    {y: base - 150, half: 62},
    {y: base - 208, half: 54},
    {y: base - 262, half: 44},
    {y: base - 286, half: 30},
  ].map((t) => ({y: Math.max(top + 6, t.y), half: t.half}));
  for (let ti = 0; ti < tiers.length; ti++) {
    const tr = tiers[ti];
    rule(g, cx - tr.half, tr.y, cx + tr.half, tr.y, 1.6, MIN.zheDeep, 0.66 * a);
    rule(g, cx - tr.half, tr.y + 2, cx + tr.half, tr.y + 2, 0.5, INK.nong, 0.34 * a);
    const n = Math.max(4, Math.round(tr.half / 7));
    for (let i = 0; i < n; i++) {
      const fx = lerp(cx - tr.half + 4, cx + tr.half - 4, i / (n - 1));
      const fy = tr.y;
      const col = i % 3 === 0 ? MIN.zhu : i % 3 === 1 ? MIN.shiLv : MIN.moHuang;
      flat(g, [{x: fx - 3.2, y: fy}, {x: fx, y: fy + 5.4}, {x: fx + 3.2, y: fy}], col, 0.24 * a);
      ruleLine(g, [{x: fx - 3.2, y: fy}, {x: fx, y: fy + 5.4}, {x: fx + 3.2, y: fy}], 0.5, INK.nong, 0.34 * a);
    }
    if (ti < tiers.length - 1) {
      const nx = tiers[ti + 1];
      segs(g, [
        [cx - tr.half + 3, tr.y, cx - (tr.half + nx.half) / 2 + 2, (tr.y + nx.y) / 2],
        [cx + tr.half - 3, tr.y, cx + (tr.half + nx.half) / 2 - 2, (tr.y + nx.y) / 2],
      ], 0.9, MIN.zheDeep, 0.5 * a);
    }
  }
  for (const [fx, dir] of [[x0 + 12, -1], [x1 - 12, 1]]) {
    rule(g, fx, top, fx, top - 26, 1.0, MIN.zheDeep, 0.7 * a);
    flat(g, [
      {x: fx, y: top - 26}, {x: fx + dir * 15, y: top - 22}, {x: fx + dir * 13, y: top - 14}, {x: fx, y: top - 16},
    ], MIN.zhu, 0.18 * a);
    ruleLine(g, [
      {x: fx, y: top - 26}, {x: fx + dir * 15, y: top - 22}, {x: fx + dir * 13, y: top - 14}, {x: fx, y: top - 16},
    ], 0.5, INK.nong, 0.3 * a);
  }
  for (const lx of [x0 + 14, x1 - 14]) {
    const ly = base - 180;
    rule(g, lx, base - 150, lx, ly - 8, 0.6, INK.nong, 0.5 * a);
    const lamp = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU;
      lamp.push({x: lx + Math.cos(ang) * 5.6, y: ly + Math.sin(ang) * 7.2});
    }
    flat(g, lamp, MIN.zhu, 0.34 * a);
    ruleLine(g, [...lamp, lamp[0]], 0.8, INK.nong, 0.5 * a);
    segs(g, [[lx - 7, ly, lx + 7, ly]], 0.4, MIN.zhuDeep, 0.4 * a);
    rule(g, lx, ly + 9, lx, ly + 14, 0.7, MIN.jin, 0.5 * a);
  }
}

/** 一盏挂灯笼（茶肆檐下、店门口）。 */
export function drawLantern(g, x, y, size = 5.5, alpha = 1) {
  const a = clamp01(alpha);
  rule(g, x, y - 16, x, y - size * 1.5, 0.55, INK.nong, 0.48 * a);
  const lamp = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU;
    lamp.push({x: x + Math.cos(ang) * size, y: y + Math.sin(ang) * size * 1.3});
  }
  flat(g, lamp, MIN.zhu, 0.32 * a);
  ruleLine(g, [...lamp, lamp[0]], 0.7, INK.nong, 0.46 * a);
  segs(g, [[x - size * 1.2, y, x + size * 1.2, y]], 0.4, MIN.zhuDeep, 0.4 * a);
  rule(g, x, y + size * 1.3, x, y + size * 1.9, 0.6, MIN.jin, 0.46 * a);
}

export default {roofShape, lattice, paintHouse, paintCailou, drawLantern};
