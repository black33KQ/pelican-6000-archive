// S06 · 底板与每帧装配
//
// 底板（2400×1600，1.6 倍超采）一次画完：绢地、天、远城、柳干、两岸市肆、道路、
// 水底、桥影、虹桥、桥台、草根。每帧只重画会动的东西：水光、船、桥上人群、
// 岸边人、柳条、题跋、骑手、近景苇草。
//
// 关键：骑手不是"坐在 840 的读数带上"，而是按桥面切线做一次刚性重贴合——
// 两只轮胎同时落在 deckY(x) 上；接缝区 g=840、s=0 时变换退化为恒等。
import {createPaperCache} from '../../kit/ink/paper.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {
  PANEL_WIDTH, PANEL_HEIGHT, GROUND_Y, RIVER, ROAD, SKY, CITY, TAU,
  clamp01, lerp, window01, hump, BRIDGE,
} from './layout.js';
import {groundYAt, deckY, deckSlope, archBotY} from './terrain.js';
import {MIN, INK, SILK, SEED, TITLE, BEATS} from './palette.js';
import {
  rule, ruleLine, segs, flat, flatRect, washFace, veil, dabs, circlePts,
} from './geo.js';
import {paintBridgeStatic, paintBridgeReflection} from './bridge.js';
import {paintWaterBase, drawWaterLive, drawCargoBoat, drawCrew, drawFishingBoat, drawMooredBoat, drawDucks, boatPose, mastAngle} from './river.js';
import {roofShape, lattice, paintHouse, paintCailou, drawLantern} from './houses.js';
import {WILLOWS, paintWillowTrunk, drawWillowStrands, paintFarTrees, paintFarVillage, paintGroundTufts, drawReeds} from './trees.js';
import {drawBridgeCrowd, drawBankCast, drawBellRipple} from './cast.js';
import {drawColophon} from './title.js';
import {drawJiehuaRider} from './rider.js';
import {layerCache} from './cache.js';

const W = PANEL_WIDTH;
const H = PANEL_HEIGHT;
const HI = 1.6;
const PAD = 4;

/** 场景内时间：把切片的 −1…9 s 夹到 −2…10，保证肩部也出图。 */
export function sceneTime(t) {
  return t < -2 ? -2 : t > 10 ? 10 : t;
}

// ---------------------------------------------------------------------------
// 绢地
// ---------------------------------------------------------------------------
const PAPER = createPaperCache('guJuan', {
  width: W, height: H, seed: SEED.silk, density: HI, border: 0,
});

function paintSilk(g) {
  PAPER.draw(g, {x: 0, y: 0, w: W, h: H});
  // 卷首旧气：顶部 90 单位压一层极淡赭
  washFace(g, [
    {x: 0, y: 0}, {x: W, y: 0}, {x: W, y: 92}, {x: 0, y: 92},
  ], {color: MIN.zhe, alpha: 0.035, seed: SEED.silk + ':age', mottle: 10, tide: 0.15, smooth: false});
  // 三处极淡霉点
  for (let i = 0; i < 3; i++) {
    const x = 210 + hashUnit(SEED.silk, i, 2) * 1080;
    const y = 60 + hashUnit(SEED.silk, i, 3) * 840;
    veil(g, x, y, 26 + i * 10, 14 + i * 7, 0.035, MIN.moHuang);
  }
}

// ---------------------------------------------------------------------------
// 天 / 远城
// ---------------------------------------------------------------------------
function paintSky(g) {
  // 天光：上暖下沉，一条极淡的绢色分界
  washFace(g, [
    {x: 0, y: 0}, {x: W, y: 0}, {x: W, y: 256}, {x: 0, y: 256},
  ], {color: MIN.moHuang, alpha: 0.03, seed: SEED.sky + ':sky', mottle: 9, tide: 0.2, smooth: false});
  veil(g, 860, 62, 340, 26, 0.14, '#FBF5E4');
  veil(g, 1170, 44, 240, 18, 0.1, '#FBF5E4');
  // 两道横云（不是西式渐变云）
  const cloud = (y, x0, x1, a) => {
    const pts = [];
    for (let x = x0; x <= x1; x += 16) {
      pts.push({x, y: y + Math.sin(x * 0.012 + y) * 6 + hashUnit(SEED.sky, x, y) * 3});
    }
    const band = pts.concat([...pts].reverse().map((p) => ({x: p.x, y: p.y + 12 + hashUnit(SEED.sky, p.x, 7) * 5})));
    washFace(g, band, {color: '#FAF3DF', alpha: a, seed: SEED.sky + ':cl' + y, mottle: 4, tide: 0, smooth: true});
  };
  cloud(92, 90, 620, 0.2);
  cloud(54, 760, 1240, 0.16);
}

function paintCity(g) {
  const a = 0.62;
  // 城墙：一条横带 + 垛口
  flatRect(g, CITY.wallX0 - 10, CITY.wallTop, CITY.wallX1 - CITY.wallX0 + 10, CITY.wallBase - CITY.wallTop, SILK.bright, 0.34 * a);
  flatRect(g, CITY.wallX0 - 10, CITY.wallTop, CITY.wallX1 - CITY.wallX0 + 10, 6, MIN.zhe, 0.14 * a);
  washFace(g, [
    {x: CITY.wallX0, y: CITY.wallTop}, {x: CITY.wallX1, y: CITY.wallTop},
    {x: CITY.wallX1, y: CITY.wallBase}, {x: CITY.wallX0, y: CITY.wallBase},
  ], {color: MIN.moHuang, alpha: 0.1 * a, seed: SEED.city + ':wall', mottle: 6, tide: 0.2, smooth: false});
  ruleLine(g, [
    {x: CITY.wallX0, y: CITY.wallTop}, {x: CITY.wallX1, y: CITY.wallTop},
    {x: CITY.wallX1, y: CITY.wallBase}, {x: CITY.wallX0, y: CITY.wallBase},
  ], 0.8, INK.zhong, 0.36 * a, true);
  // 垛口
  for (let x = CITY.wallX0 - 6; x < CITY.wallX1; x += 18) {
    flatRect(g, x, CITY.wallTop - 12, 10, 12, SILK.bright, 0.3 * a);
    ruleLine(g, [
      {x, y: CITY.wallTop - 12}, {x: x + 10, y: CITY.wallTop - 12}, {x: x + 10, y: CITY.wallTop},
    ], 0.55, INK.zhong, 0.3 * a);
  }
  // 砖缝
  const bricks = [];
  for (let y = CITY.wallTop + 12; y < CITY.wallBase; y += 11) {
    bricks.push([CITY.wallX0, y, CITY.wallX1, y]);
  }
  segs(g, bricks, 0.35, INK.zhong, 0.16);
  // 城门楼
  const t = CITY.tower;
  flatRect(g, t.x0, t.eave + 10, t.x1 - t.x0, CITY.wallBase - t.eave - 10, SILK.bright, 0.44 * a);
  washFace(g, [
    {x: t.x0, y: t.eave + 8}, {x: t.x1, y: t.eave + 8}, {x: t.x1, y: CITY.wallBase}, {x: t.x0, y: CITY.wallBase},
  ], {color: MIN.zhe, alpha: 0.08 * a, seed: SEED.city + ':tower', mottle: 5, tide: 0.2, smooth: false});
  roofShape(g, {
    x0: t.x0 - 6, x1: t.x1 + 6, eave: t.eave, ridge: t.top, ov: 10, inset: 20,
    tiles: 16, rise: 4, seed: SEED.city + ':roof', alpha: 0.72, brackets: 8,
  });
  // 楼身：柱 + 窗 + 门
  const cols = [];
  for (let i = 0; i <= 5; i++) {
    const x = lerp(t.x0 + 6, t.x1 - 6, i / 5);
    cols.push([x, t.eave + 12, x, CITY.wallBase - 2]);
  }
  segs(g, cols, 2.0, MIN.zhe, 0.42 * a);
  for (let i = 0; i < 4; i++) {
    const wx = lerp(t.x0 + 12, t.x1 - 40, i / 3);
    lattice(g, wx, t.eave + 34, 22, 24, 4, 3, {alpha: 0.38 * a});
  }
  flatRect(g, t.x0 + 22, CITY.wallBase - 30, 34, 28, MIN.zheDeep, 0.24 * a);
  ruleLine(g, [
    {x: t.x0 + 22, y: CITY.wallBase - 30}, {x: t.x0 + 56, y: CITY.wallBase - 30},
    {x: t.x0 + 56, y: CITY.wallBase - 2}, {x: t.x0 + 22, y: CITY.wallBase - 2},
  ], 0.7, INK.nong, 0.42 * a, true);
  // 楼顶小旗
  rule(g, t.x0 + 18, t.top - 2, t.x0 + 18, t.top - 34, 0.9, MIN.zheDeep, 0.5 * a);
  flat(g, [
    {x: t.x0 + 18, y: t.top - 34}, {x: t.x0 + 34, y: t.top - 30}, {x: t.x0 + 32, y: t.top - 23}, {x: t.x0 + 18, y: t.top - 26},
  ], MIN.zhu, 0.16 * a);
}

// ---------------------------------------------------------------------------
// 远塔（桥后的一点城市天际线）
// ---------------------------------------------------------------------------
function paintPagoda(g, cx, base, h, tiers, alpha) {
  const body = h * 0.32;
  const step = (h - body) / tiers;
  // 塔身
  flatRect(g, cx - h * 0.055, base - body, h * 0.11, body, SILK.bright, 0.24 * alpha);
  rule(g, cx - h * 0.055, base, cx - h * 0.055, base - body, 0.65, INK.zhong, 0.3 * alpha);
  rule(g, cx + h * 0.055, base, cx + h * 0.055, base - body, 0.65, INK.zhong, 0.3 * alpha);
  for (let i = 0; i < tiers; i++) {
    const y = base - body - i * step;
    const w = h * (0.36 - i * 0.045);
    roofShape(g, {
      x0: cx - w, x1: cx + w, eave: y, ridge: y - step * 0.62,
      ov: 6, inset: 8, tiles: 8, rise: 3, seed: SEED.city + ':pagoda' + i, alpha: 0.34 * alpha, brackets: 3,
    });
    flatRect(g, cx - w * 0.38, y, w * 0.76, step * 0.7, SILK.bright, 0.14 * alpha);
  }
  rule(g, cx, base - h, cx, base - h - 8, 0.8, MIN.zheDeep, 0.4 * alpha);
}

function paintSkyline(g) {
  // 塔基落进市肆屋脊之后（不是悬在天上），只露上三层
  paintPagoda(g, 1024, 748, 128, 5, 0.85);
  // 一段淡云横在塔腰，把它推到远处
  veil(g, 1024, 690, 140, 12, 0.1, '#F4EAD2');
}

// ---------------------------------------------------------------------------
// 两岸地面 / 路缘 / 石台
// ---------------------------------------------------------------------------
function paintLand(g) {
  // 远岸到路缘的土坡（620–858），只在两岸显露；桥会盖住中段
  washFace(g, [
    {x: 0, y: 612}, {x: W, y: 612}, {x: W, y: RIVER.far}, {x: 0, y: RIVER.far},
  ], {color: SILK.warm, alpha: 0.5, seed: SEED.street + ':land', mottle: 12, tide: 0.12, smooth: false});
  washFace(g, [
    {x: 0, y: 760}, {x: W, y: 760}, {x: W, y: RIVER.far}, {x: 0, y: RIVER.far},
  ], {color: MIN.moHuang, alpha: 0.08, seed: SEED.street + ':land2', mottle: 8, tide: 0.2, smooth: false});

  // 横向田垄（远岸）
  const furrow = [];
  for (let i = 0; i < 9; i++) {
    const y = 672 + i * 12;
    furrow.push([40 + (i % 3) * 60, y, 340 + (i % 4) * 40, y + 0.6]);
    furrow.push([1080 + (i % 2) * 40, y, 1460 - (i % 3) * 50, y + 0.6]);
  }
  segs(g, furrow, 0.4, INK.dan, 0.14);

  // 路面（840 的读数带）：只画两岸，桥洞下要让给汴河
  for (const [x0, x1] of [[0, ROAD.leftEnd], [ROAD.rightStart, W]]) {
    flatRect(g, x0, ROAD.ground - 30, x1 - x0, 30, '#F0E4C4', 0.62);
    flatRect(g, x0, ROAD.ground - 30, x1 - x0, 30, MIN.moHuang, 0.08);
  }
  for (const off of [-22, -15]) {
    segs(g, [
      [8, ROAD.ground + off, ROAD.leftEnd - 12, ROAD.ground + off],
      [ROAD.rightStart + 12, ROAD.ground + off, 1492, ROAD.ground + off],
    ], 0.6, INK.dan, 0.2);
  }
  // 路缘石（岸边的矮石台）
  flatRect(g, 0, ROAD.ground - 2, ROAD.leftEnd, 10, SILK.shade, 0.5);
  flatRect(g, ROAD.rightStart, ROAD.ground - 2, W - ROAD.rightStart, 10, SILK.shade, 0.5);
  const coping = [];
  for (let x = 10; x < ROAD.leftEnd; x += 24) coping.push([x, ROAD.ground + 1, x + 20, ROAD.ground + 1]);
  for (let x = ROAD.rightStart + 12; x < 1490; x += 24) coping.push([x, ROAD.ground + 1, x + 20, ROAD.ground + 1]);
  segs(g, coping, 0.6, INK.zhong, 0.3);
  rule(g, 0, ROAD.ground - 2, ROAD.leftEnd, ROAD.ground - 2, 0.9, INK.zhong, 0.44);
  rule(g, ROAD.rightStart, ROAD.ground - 2, W, ROAD.ground - 2, 0.9, INK.zhong, 0.44);
  // 石台立面（水上线）
  for (const [x0, x1] of [[0, ROAD.leftEnd], [ROAD.rightStart, W]]) {
    flatRect(g, x0, ROAD.coping, x1 - x0, 48, SILK.shade, 0.34);
    const stones = [];
    for (let y = ROAD.coping + 8; y < 900; y += 8) stones.push([x0, y, x1, y + 0.4]);
    for (let x = x0 + 20; x < x1; x += 40) stones.push([x, ROAD.coping + 4, x, 900]);
    segs(g, stones, 0.4, INK.zhong, 0.2);
  }
  // 右岸下水的三级石阶（茶肆旁）
  for (let i = 0; i < 3; i++) {
    flatRect(g, 1190 + i * 10, 850 + i * 8, 44 - i * 10, 6, SILK.shade, 0.42);
    segs(g, [[1190 + i * 10, 850 + i * 8, 1234 - i * 6, 850 + i * 8]], 0.5, INK.zhong, 0.28);
  }
}

// ---------------------------------------------------------------------------
// 两岸市肆
// ---------------------------------------------------------------------------
function paintLeftMarket(g) {
  // 十千脚店：二层，山墙朝外
  paintHouse(g, {
    x0: 134, x1: 286, base: 840, floors: 'two', floorY: 760, eave: 700, ridge: 648,
    cols: 5, shop: 'door', seed: SEED.houses + ':left', alpha: 0.95,
  });
  // 彩楼欢门（竹棚广告塔），站在店门前
  paintCailou(g, {cx: 208, halfW: 44, base: 838, top: 566, alpha: 0.9});
  // 店侧的空白匾额（有框无字）
  flatRect(g, 238, 690, 34, 18, MIN.zheDeep, 0.18);
  ruleLine(g, [
    {x: 238, y: 690}, {x: 272, y: 690}, {x: 272, y: 708}, {x: 238, y: 708},
  ], 0.7, INK.nong, 0.5, true);
  ruleLine(g, [
    {x: 241, y: 693}, {x: 269, y: 693}, {x: 269, y: 705}, {x: 241, y: 705},
  ], 0.4, MIN.jin, 0.4, true);
  // 檐下两盏灯
  drawLantern(g, 152, 760, 4.6, 0.9);
  drawLantern(g, 266, 758, 4.6, 0.9);
  // 门口的酒坛与条凳
  for (let i = 0; i < 4; i++) flatRect(g, 150 + i * 9, 826, 7, 9, MIN.moHuang, 0.28);
  flatRect(g, 206, 820, 34, 3, MIN.zhe, 0.24);
  segs(g, [[210, 823, 210, 832], [236, 823, 236, 832]], 0.8, MIN.zheDeep, 0.4);
}

function paintRightMarket(g) {
  // 茶肆：一层，草顶 + 布棚（紧接桥头）
  paintHouse(g, {
    x0: 1176, x1: 1278, base: 840, floors: 'one', eave: 744, ridge: 706,
    cols: 4, shop: 'counter', seed: SEED.houses + ':tea', alpha: 0.92, ov: 10, rise: 5.5,
  });
  // 布棚（青白条纹）
  const aw = [];
  for (let x = 1170; x <= 1284; x += 10) {
    aw.push({x, y: 754 - Math.sin((x - 1170) / 140 * Math.PI) * 3});
  }
  const aw2 = aw.map((p) => ({x: p.x, y: p.y + 20}));
  flat(g, aw.concat([...aw2].reverse()), MIN.bai, 0.36);
  const st = [];
  for (let i = 0; i < 10; i++) {
    const x = 1176 + i * 12;
    st.push({x, y: 752 - Math.sin((x - 1170) / 140 * Math.PI) * 3});
  }
  ruleLine(g, aw, 0.6, MIN.hua, 0.36);
  ruleLine(g, aw2, 0.5, INK.zhong, 0.34);
  segs(g, st.map((p) => [p.x, p.y, p.x, p.y + 18]), 0.4, MIN.huaLight, 0.3);
  // 茶旗（无字）
  rule(g, 1270, 752, 1270, 690, 1.1, MIN.zheDeep, 0.55);
  flat(g, [
    {x: 1270, y: 692}, {x: 1292, y: 696}, {x: 1290, y: 712}, {x: 1270, y: 710},
  ], MIN.zhu, 0.2);
  ruleLine(g, [
    {x: 1270, y: 692}, {x: 1292, y: 696}, {x: 1290, y: 712}, {x: 1270, y: 710},
  ], 0.5, INK.nong, 0.4, true);
  // 右侧脚店
  paintHouse(g, {
    x0: 1284, x1: 1372, base: 840, floors: 'one', eave: 760, ridge: 722,
    cols: 3, shop: 'window', seed: SEED.houses + ':shop2', alpha: 0.9, ov: 7,
  });
  // 布幌（无字）
  rule(g, 1364, 760, 1364, 706, 1.0, MIN.zheDeep, 0.5);
  flat(g, [
    {x: 1364, y: 708}, {x: 1378, y: 712}, {x: 1377, y: 730}, {x: 1364, y: 728},
  ], MIN.hua, 0.22);
  ruleLine(g, [
    {x: 1364, y: 708}, {x: 1378, y: 712}, {x: 1377, y: 730}, {x: 1364, y: 728},
  ], 0.45, INK.nong, 0.36, true);
}

// ---------------------------------------------------------------------------
// 桥后的远柳（只从拱洞里露出来，给桥洞一点纵深）
// ---------------------------------------------------------------------------
function paintArchWillows(g) {
  for (const [tx, th, lean] of [[486, 148, -0.22], [1036, 132, 0.18]]) {
    const base = 772;
    const top = base - th;
    rule(g, tx, base, tx + lean * 16, top, 1.6, MIN.zheDeep, 0.24);
    const strands = [];
    for (let i = 0; i < 7; i++) {
      const sx = tx + lean * 16 + (i - 3) * 6;
      const sy = top + 6 + (i % 3) * 5;
      strands.push([sx, sy, sx + (i - 3) * 9 + lean * 20, sy + 44 + (i % 4) * 8]);
    }
    segs(g, strands, 0.7, MIN.shiLv, 0.2);
    flat(g, [
      {x: tx - 20, y: top + 12}, {x: tx + lean * 16, y: top - 8}, {x: tx + 22, y: top + 12},
      {x: tx + 16, y: top + 32}, {x: tx - 16, y: top + 30},
    ], MIN.shiLv, 0.14);
  }
}

// ---------------------------------------------------------------------------
// 桥洞里的远处河湾（只在拱下露出的一条窗）
// ---------------------------------------------------------------------------
function paintArchView(g) {
  const x0 = BRIDGE.x0 + 18;
  const x1 = BRIDGE.x1 - 18;
  // 拱洞上部的远岸：淡土坡，不放树（桥洞里只留一条极安静的远水）
  washFace(g, [
    {x: x0, y: 690}, {x: x1, y: 690}, {x: x1, y: 770}, {x: x0, y: 770},
  ], {color: SILK.warm, alpha: 0.3, seed: SEED.river + ':archland', mottle: 6, tide: 0.15, smooth: false});
  // 远水：一条横带，上缘是河湾的对岸
  const far = [];
  for (let x = x0; x <= x1; x += 10) far.push({x, y: 762 + Math.sin(x * 0.012) * 4});
  const farBand = far.concat([
    {x: x1, y: RIVER.far}, {x: x0, y: RIVER.far},
  ]);
  flat(g, farBand, '#CFDDD2', 0.34);
  washFace(g, farBand, {color: MIN.shiLvLight, alpha: 0.26, seed: SEED.river + ':archview', mottle: 7, tide: 0.2, smooth: false});
  // 对岸的湿边：把桥洞里的"远处"压出一条实线
  ruleLine(g, far, 0.9, INK.zhong, 0.34);
  // 远岸的芦与两间小屋
  const reeds = [];
  for (let x = x0 + 10; x < x1; x += 22) {
    const y = 762 + Math.sin(x * 0.012) * 4;
    reeds.push([x, y + 1, x + 1.2, y - 6 - hashUnit(SEED.river, x, 9) * 5]);
  }
  segs(g, reeds, 0.5, MIN.shiLv, 0.34);
  for (const hx of [590, 910]) {
    const hy = 776;
    flat(g, [
      {x: hx - 18, y: hy}, {x: hx, y: hy - 13}, {x: hx + 18, y: hy},
    ], MIN.zheDeep, 0.24);
    flatRect(g, hx - 12, hy, 24, 12, SILK.bright, 0.3);
    rule(g, hx - 12, hy + 12, hx - 12, hy, 0.6, INK.zhong, 0.3);
    rule(g, hx + 12, hy + 12, hx + 12, hy, 0.6, INK.zhong, 0.3);
  }
  // 水上的几道横纹
  const ripples = [];
  for (let i = 0; i < 8; i++) {
    const y = 800 + i * 7;
    ripples.push([x0 + 40 + (i % 3) * 30, y, x1 - 40 - (i % 4) * 40, y]);
  }
  segs(g, ripples, 0.4, INK.dan, 0.16);
  // 拱洞上缘的雾，压住远岸，让桥身更实
  veil(g, (x0 + x1) / 2, 706, 320, 22, 0.18, '#F2E8CE');
}

// ---------------------------------------------------------------------------
// 底板总装
// ---------------------------------------------------------------------------
function paintPlate(g) {
  paintSilk(g);
  paintSky(g);
  paintCity(g);
  paintSkyline(g);
  paintFarTrees(g);
  paintFarVillage(g);
  paintLand(g);
  paintArchView(g);
  paintArchWillows(g);

  // 水（在岸台之后、桥之前）
  paintWaterBase(g);
  paintBridgeReflection(g);

  // 两岸市肆（左店压着桥脚，所以先画房子）
  paintLeftMarket(g);
  paintRightMarket(g);

  // 柳干（静态）
  for (const w of WILLOWS) paintWillowTrunk(g, w);

  // 虹桥不放进底板：它要在每帧压在船之上、人群之下（见 drawBackground）
  // paintBridgeStatic(g);

  // 草根 / 水边苔
  paintGroundTufts(g);

  // 卷边：上下的旧气（很轻）
  washFace(g, [{x: 0, y: 948}, {x: W, y: 948}, {x: W, y: H}, {x: 0, y: H}],
    {color: MIN.moHuang, alpha: 0.05, seed: SEED.edge + ':bottom', mottle: 8, tide: 0, smooth: false});
}

const PLATE = layerCache('S06/plate/v4', Math.round(W * HI), Math.round(H * HI), (c) => {
  c.setTransform(HI, 0, 0, HI, 0, 0);
  paintPlate(c);
});

/** mock Canvas 没有 OffscreenCanvas 时：同笔序直画。 */
function drawPlate(g) {
  if (PLATE) g.drawImage(PLATE, 0, 0, W, H);
  else paintPlate(g);
}

// ---------------------------------------------------------------------------
// 骑手重贴合
// ---------------------------------------------------------------------------
/**
 * 计算"两只轮胎同时切在桥面上"的相似变换。
 * 轮心目标：cy = g(x) − r·√(1+s²)（圆心到局部切线的距离 = r）。
 * 返回 {tx,ty,rot,scale,rear,front}，在 rearWheel 原点处套用：
 *   translate(tx,ty) → rotate(rot) → scale → translate(−rear.x,−rear.y)
 */
export function fitRider(pose) {
  const bike = pose && pose.bike;
  if (!bike || !bike.rearWheel || !bike.frontWheel) return null;
  const r = bike.rearWheel.r;
  const rear = bike.rearWheel;
  const front = bike.frontWheel;
  const target = (w) => {
    const s = deckSlope(w.x);
    return {x: w.x, y: groundYAt(w.x) - r * Math.sqrt(1 + s * s)};
  };
  const tr = target(rear);
  const tf = target(front);
  const sx = front.x - rear.x;
  const sy = front.y - rear.y;
  const dx = tf.x - tr.x;
  const dy = tf.y - tr.y;
  const scale = Math.hypot(dx, dy) / Math.max(1e-6, Math.hypot(sx, sy));
  const rot = Math.atan2(dy, dx) - Math.atan2(sy, sx);
  // 接缝区恒等：g=840、s=0 时 tr=(x,840-r)，与原 pose 完全一致
  return {tx: tr.x, ty: tr.y, rot, scale, rear, front, targetRear: tr, targetFront: tf};
}

/** 轮下的接触影（按重贴合后的轮心画，永远贴桥面）。 */
function drawRiderShadow(g, pose) {
  const fit = fitRider(pose);
  if (!fit) return;
  for (const c of [fit.targetRear, fit.targetFront]) {
    veil(g, c.x, c.y, 34, 4.6, 0.26, INK.zhong);
    veil(g, c.x, c.y + 0.4, 22, 2.6, 0.32, INK.nong);
    veil(g, c.x, c.y + 0.9, 11, 1.2, 0.4, INK.nong);
  }
  // 两轮之间沿桥面的一条淡影
  const x0 = Math.min(fit.targetRear.x, fit.targetFront.x) + 8;
  const x1 = Math.max(fit.targetRear.x, fit.targetFront.x) - 8;
  const pts = [];
  for (let x = x0; x <= x1; x += 6) pts.push({x, y: groundYAt(x) - 3.2});
  const band = pts.concat([...pts].reverse().map((p) => ({x: p.x, y: p.y + 6.4})));
  washFace(g, band, {color: INK.zhong, alpha: 0.14, seed: SEED.rider + ':shadow', mottle: 3, tide: 0, smooth: false});
}

export function drawRider(g, pose, ctx) {
  if (!pose || !pose.bike) return;
  drawRiderShadow(g, pose);
  const fit = fitRider(pose);
  if (!fit) return;
  g.save();
  g.translate(fit.tx, fit.ty);
  g.rotate(fit.rot);
  g.scale(fit.scale, fit.scale);
  g.translate(-fit.rear.x, -fit.rear.y);
  drawJiehuaRider(g, pose, ctx);
  g.restore();
}

// ---------------------------------------------------------------------------
// 每帧背景
// ---------------------------------------------------------------------------
function drawFarBirds(g, t) {
  for (let i = 0; i < 3; i++) {
    const x = 860 + i * 74 + Math.sin(t * 0.12 + i) * 26;
    const y = 96 + i * 22 + Math.cos(t * 0.18 + i * 1.4) * 5;
    const s = 3.4 + i * 0.4;
    const flap = Math.sin(t * 2.4 + i * 1.9) * 0.5;
    segs(g, [
      [x - s, y + 0.6, x, y - s * 0.5 * flap - 0.4],
      [x, y - s * 0.5 * flap - 0.4, x + s, y + 0.6],
    ], 0.55, INK.dan, 0.3);
  }
}

function drawDust(g, t) {
  for (let i = 0; i < 7; i++) {
    const x = 240 + hashUnit(SEED.dust, i, 1) * 1200 + Math.sin(t * 0.3 + i) * 16;
    const y = 600 + hashUnit(SEED.dust, i, 2) * 240 + Math.cos(t * 0.21 + i * 2) * 8;
    g.save();
    g.globalAlpha = 0.05 + 0.02 * Math.sin(t + i);
    g.fillStyle = '#FBF6E8';
    g.beginPath();
    g.arc(x, y, 1.2 + hashUnit(SEED.dust, i, 3) * 1.4, 0, TAU);
    g.fill();
    g.restore();
  }
}

/** 水线以下/拱洞以内的可见水域：船画在这里面，才不会被桥身盖错。 */
function withWaterClip(g, fn) {
  if (typeof g.clip !== 'function' || typeof g.beginPath !== 'function') { fn(); return; }
  g.save();
  g.beginPath();
  g.moveTo(0, RIVER.far);
  for (let x = 0; x <= W; x += 10) {
    const y = (x > BRIDGE.x0 && x < BRIDGE.x1) ? archBotY(x) + 1 : RIVER.far;
    g.lineTo(x, y);
  }
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.clip();
  fn();
  g.restore();
}

export function drawBackground(g, ctx) {
  const t = sceneTime(ctx.localT);
  drawPlate(g);
  drawWaterLive(g, t);
  drawFarBirds(g, t);
  // 货船/渔舟/鸭群：夹在水域里画，桥身天然遮住该遮的部分
  withWaterClip(g, () => {
    const boat = boatPose(t);
    drawCargoBoat(g, boat, mastAngle(t));
    drawCrew(g, boat, t);
    drawFishingBoat(g, t);
    drawMooredBoat(g, t);
    drawDucks(g, t);
  });
  // 桥身每帧重画：船过桥洞时，桥的实体遮住船；随后的人物站在桥面之上。
  paintBridgeStatic(g);
  // 桥上人群 / 岸边人物（画在骑手之前）
  drawBridgeCrowd(g, t, ctx.localX);
  drawBankCast(g, t, ctx.localX);
  // 柳条
  drawWillowStrands(g, t, ctx.localX);
  // 车铃墨波
  drawBellRipple(g, t, ctx.localX);
  drawDust(g, t);
  // 题跋是绢上的墨，不随时间动
  drawColophon(g, ctx);
}

// ---------------------------------------------------------------------------
// 前景
// ---------------------------------------------------------------------------
function drawDriftingLeaves(g, t) {
  for (let i = 0; i < 6; i++) {
    const x = ((t * (24 + i * 4) + i * 247) % (W + 40)) - 20;
    const y = 330 + hashUnit(SEED.willow, i, 5) * 320 + Math.sin(t * 1.1 + i) * 12;
    const ang = Math.sin(t * 1.6 + i) * 0.7;
    const L = 2.6 + hashUnit(SEED.willow, i, 6) * 1.6;
    segs(g, [[x - L, y, x + L, y + Math.sin(ang) * 1.2]], 0.55, MIN.shiLv, 0.35);
  }
}

export function drawForeground(g, ctx) {
  drawReeds(g, sceneTime(ctx.localT));
  drawDriftingLeaves(g, sceneTime(ctx.localT));
  // 画面下缘的一道干笔（卷边）
  const edge = [];
  for (let x = 0; x < W; x += 26) edge.push([x, 994 + Math.sin(x * 0.02) * 1.2, x + 22, 995 + Math.sin(x * 0.02 + 1) * 1.4]);
  segs(g, edge, 0.7, INK.dan, 0.16);
}

export default {
  sceneTime, drawBackground, drawRider, drawForeground, fitRider,
};
