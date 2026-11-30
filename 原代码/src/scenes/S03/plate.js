// S03 · 版块合成：两层静态石面（墨 / 石）+ 破洞 + 碑额 + 活的车马与鹈鹕。
//
//   drawBackground : 墨层版面（整幅）+ 石层版面（裁在破洞里）
//                    + 铃声云纹 + 车马角色（墨层全画 / 石层裁洞再画）
//                    + 碑额六字（逐帧实时，1080p 锐利）
//   drawRider      : 逐关节的拓片重绘；墨层全画，石层裁洞再画（同一份 pose，同一套几何）
//   drawForeground : 破洞的纸纤维与内影 + 翻起的纸角 + 石屑 + 朱印 + 拓包纸纹
//
// 离屏缓存键 = 当前 2D 上下文（WeakMap）。缓存只是「同一份确定性显示列表的像素记忆」，
// 冷帧与热帧逐像素一致；无 OffscreenCanvas 的 Node mock 走 1:1 直画，笔序完全相同。
import {PANEL_WIDTH, PANEL_HEIGHT, GROUND_Y} from '../../kit/constants.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {createPaperCache} from '../../kit/ink/paper.js';
import {SEAL_GLYPHS} from '../../kit/ink/seal.js';
import {TAU, clamp} from '../../kit/ink/geometry.js';
import {
  MATERIALS, HERO_STONE, SEED, LAYOUT, TITLE, FIG, TEAR, FLAP, BEATS, VERMILION,
} from './palette.js';
import {makeCarver} from './relief.js';
import {
  skyClouds, humanClouds, sunMoon, ropeBand, lozengeBand, arcBand, earthBand, footBand,
  bellRings, rubPatches,
} from './cloud.js';
import {
  drawGate, drawFootman, drawDog, drawHorseRider, drawCart, drawCartHorse, drawHost, drawTiger, drawBird, drawImmortal,
} from './figures.js';
import {drawTuoRider} from './rider.js';
import {friezeState, bellRingState, birdAt, flapState, chipState, sealState, BELL_OFFSET} from './live.js';

// ---------------------------------------------------------------------------
// 纸底
// ---------------------------------------------------------------------------
const INK_FIELD = createPaperCache('wuJinTuo', {
  width: PANEL_WIDTH, height: PANEL_HEIGHT, seed: SEED.inkField,
  tone: '#1A1715', density: 1, grain: 1.15, fiber: 1, stain: 1, vignette: 0.85, border: 0,
});
const STONE_FIELD = createPaperCache('shuXuan', {
  width: PANEL_WIDTH, height: PANEL_HEIGHT, seed: SEED.stoneField,
  tone: '#C9BCA3', density: 1, grain: 1.0, fiber: 0.75, stain: 0.55, vignette: 0.7, border: 0,
});

// ---------------------------------------------------------------------------
// 破洞（撕口）几何：静态折点 + 1.6 单位以内的确定性抖动
// ---------------------------------------------------------------------------
export const TEAR_PATH = Object.freeze(TEAR.map((p, i) => Object.freeze({
  x: p.x + (hashUnit(SEED.edge, i, 1) - 0.5) * 1.8,
  y: p.y + (hashUnit(SEED.edge, i, 2) - 0.5) * 1.8,
})));

const TEAR_BOX = (() => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of TEAR_PATH) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  return {x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
})();

function tearPath(g) {
  g.beginPath();
  g.moveTo(TEAR_PATH[0].x, TEAR_PATH[0].y);
  for (let i = 1; i < TEAR_PATH.length; i++) g.lineTo(TEAR_PATH[i].x, TEAR_PATH[i].y);
  g.closePath();
}

function clipTear(g) {
  tearPath(g);
  g.clip();
}

/** 纸还在的区域（破洞之外的整幅）：活元素在墨层只画纸面，石层只画洞里。 */
function clipOutsideTear(g) {
  g.beginPath();
  g.rect(-400, -400, PANEL_WIDTH + 800, PANEL_HEIGHT + 800);
  for (let i = 0; i < TEAR_PATH.length; i++) {
    const p = TEAR_PATH[i];
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  g.closePath();
  g.clip('evenodd');
}

/** 一个矩形是否与破洞相交（活元素裁剪前的快速筛）。 */
function nearTear(x0, y0, x1, y1) {
  return x1 > TEAR_BOX.x0 && x0 < TEAR_BOX.x1 && y1 > TEAR_BOX.y0 && y0 < TEAR_BOX.y1;
}

// ---------------------------------------------------------------------------
// 静态版面
// ---------------------------------------------------------------------------

/** 石面上的凿痕、石脉、崩口（两种材质都画，色由材质决定）。 */
function stoneDamage(K) {
  const g = K.g;
  const bites = [
    [86, 240], [212, 118], [300, 300], [520, 96], [760, 210], [902, 300],
    [60, 520], [188, 700], [980, 470], [420, 320], [660, 78], [26, 908],
    [1440, 210], [1330, 520], [1460, 700], [1250, 780], [820, 900], [480, 880],
  ];
  for (let i = 0; i < bites.length; i++) {
    const [bx, by] = bites[i];
    const n = 4 + Math.round(hashUnit(SEED.damage, i, 1) * 5);
    for (let k = 0; k < n; k++) {
      const x = bx + (hashUnit(SEED.damage, i * 9 + k, 2) - 0.5) * 36;
      const y = by + (hashUnit(SEED.damage, i * 9 + k, 3) - 0.5) * 24;
      const r = 1.0 + hashUnit(SEED.damage, i * 9 + k, 4) * 3.2;
      g.save();
      g.globalAlpha = 0.24 + hashUnit(SEED.damage, i * 9 + k, 5) * 0.3;
      g.fillStyle = K.isStone ? K.mat.dust : K.mat.paper;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.globalAlpha *= 0.5;
      g.fillStyle = K.mat.pit;
      g.beginPath();
      g.arc(x + r * 0.6, y + r * 0.5, r * 0.5, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  K.crack({x: 48, y: 96, len: 190, angle: 0.86, seed: SEED.damage + ':a', a: 0.22, w: 0.9});
  K.crack({x: 760, y: 60, len: 120, angle: 2.2, seed: SEED.damage + ':b', a: 0.16, w: 0.8});
  K.crack({x: 236, y: 760, len: 104, angle: 0.24, seed: SEED.damage + ':c', a: 0.15, w: 0.8});
  K.crack({x: 1392, y: 128, len: 96, angle: 1.9, seed: SEED.damage + ':d', a: 0.14, w: 0.8});
  K.crack({x: 1044, y: 930, len: 140, angle: 0.12, seed: SEED.damage + ':e', a: 0.13, w: 0.8});
}

/** 凿子与木槌：石匠留在石面上的工具（地面带上，低矮不挡人）。 */
function chiselTools(K) {
  const seed = SEED.damage + ':tools';
  // 凿：柄 + 铁刃
  K.mass([
    {x: 150, y: 884}, {x: 206, y: 876}, {x: 208, y: 881}, {x: 152, y: 889},
  ], {wallW: 1.3, wallA: 0.7, face: K.mat.faceFar});
  K.mass([
    {x: 206, y: 874}, {x: 226, y: 870}, {x: 228, y: 878}, {x: 208, y: 882},
  ], {wallW: 1.3, wallA: 0.8});
  K.cut([{x: 154, y: 886}, {x: 204, y: 879}], {w: 0.9, a: 0.3});
  // 槌：柄 + 圆头
  K.mass([{x: 240, y: 892}, {x: 268, y: 864}, {x: 273, y: 868}, {x: 245, y: 896}], {wallW: 1.2, wallA: 0.7});
  K.mass([
    {x: 262, y: 852}, {x: 276, y: 848}, {x: 286, y: 858}, {x: 282, y: 870}, {x: 268, y: 870}, {x: 260, y: 862},
  ], {wallW: 1.4, wallA: 0.8, smooth: true, smoothK: 3});
  K.cut([{x: 266, y: 856}, {x: 280, y: 860}], {w: 0.9, a: 0.32});
  // 几粒石屑
  for (let i = 0; i < 9; i++) {
    const x = 214 + hashUnit(seed, i, 1) * 60;
    const y = 882 + hashUnit(seed, i, 2) * 14;
    K.line([{x, y}, {x: x + 2.4, y: y + 1.0}], {w: 0.9, a: 0.2 + hashUnit(seed, i, 3) * 0.2});
  }
}

/** 一次画完整块静态版面（墨层或石层）。k 由离屏缓存负责，直画时 k=1。 */
function paintStatic(K) {
  const g = K.g;
  const stone = K.isStone;
  // 1) 纸底 / 石底
  if (stone) {
    STONE_FIELD.draw(g, {x: 0, y: 0, w: PANEL_WIDTH, h: PANEL_HEIGHT});
    // 生石：压一层暖灰，掺入石脉与粉尘
    g.save();
    g.globalAlpha = 0.1;
    g.fillStyle = '#8C7B5C';
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    g.restore();
    for (let i = 0; i < 760; i++) {
      const x = hashUnit(SEED.stoneField, i + 20, 1) * PANEL_WIDTH;
      const y = hashUnit(SEED.stoneField, i + 20, 2) * PANEL_HEIGHT;
      const light = hashUnit(SEED.stoneField, i + 20, 3) > 0.55;
      g.save();
      g.globalAlpha = 0.06 + hashUnit(SEED.stoneField, i + 20, 4) * 0.16;
      g.fillStyle = light ? '#F0E6CE' : '#7A6A4E';
      g.beginPath();
      g.arc(x, y, 0.5 + hashUnit(SEED.stoneField, i + 20, 5) * 2.6, 0, TAU);
      g.fill();
      g.restore();
    }
    // 石脉：横向的沉积带（很淡）
    for (let i = 0; i < 14; i++) {
      const y = 40 + hashUnit(SEED.stoneField, i + 60, 1) * 920;
      const h = 6 + hashUnit(SEED.stoneField, i + 60, 2) * 16;
      K.veil(-20, y, PANEL_WIDTH + 40, h, i % 3 === 0 ? '#8E7E60' : '#EFE6CE', 0.02 + hashUnit(SEED.stoneField, i + 60, 3) * 0.02);
    }
    // 石面的细裂纹（洞内也要有，因为洞内就是石头本身）
    K.crack({x: 760, y: 340, len: 130, angle: 0.62, seed: SEED.stoneField + ':c1', a: 0.18, w: 1.0});
    K.crack({x: 1030, y: 480, len: 120, angle: 2.4, seed: SEED.stoneField + ':c2', a: 0.16, w: 0.9});
    K.crack({x: 830, y: 800, len: 110, angle: 0.18, seed: SEED.stoneField + ':c3', a: 0.14, w: 0.9});
    K.crack({x: 980, y: 760, len: 90, angle: 2.8, seed: SEED.stoneField + ':c4', a: 0.12, w: 0.8});
    for (let i = 0; i < 40; i++) {
      const x = hashUnit(SEED.stoneField, i, 1) * PANEL_WIDTH;
      const y = hashUnit(SEED.stoneField, i, 2) * PANEL_HEIGHT;
      const r = 30 + hashUnit(SEED.stoneField, i, 3) * 120;
      K.puff(x, y, r, i % 3 === 0 ? '#8F7F64' : '#E3D8BF', 0.03 + hashUnit(SEED.stoneField, i, 4) * 0.035);
    }
    // 凿痕：一排排短錾，顺石面
    for (let i = 0; i < 90; i++) {
      const x = hashUnit(SEED.stoneField, i + 200, 1) * PANEL_WIDTH;
      const y = hashUnit(SEED.stoneField, i + 200, 2) * PANEL_HEIGHT;
      const len = 3 + hashUnit(SEED.stoneField, i + 200, 3) * 9;
      K.line([{x, y}, {x: x + len, y: y + (hashUnit(SEED.stoneField, i + 200, 4) - 0.5) * 2}], {
        w: 0.7, color: '#A5967B', a: 0.10 + hashUnit(SEED.stoneField, i + 200, 5) * 0.12,
      });
    }
  } else {
    INK_FIELD.draw(g, {x: 0, y: 0, w: PANEL_WIDTH, h: PANEL_HEIGHT});
    // 乌金拓：压深 + 拓包不匀
    g.save();
    g.globalAlpha = 0.34;
    g.fillStyle = '#080706';
    g.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    g.restore();
    for (let i = 0; i < 26; i++) {
      const x = hashUnit(SEED.inkField, i, 1) * PANEL_WIDTH;
      const y = hashUnit(SEED.inkField, i, 2) * PANEL_HEIGHT;
      const r = 40 + hashUnit(SEED.inkField, i, 3) * 150;
      K.puff(x, y, r, i % 2 === 0 ? '#2A2420' : '#050404', 0.05 + hashUnit(SEED.inkField, i, 4) * 0.05);
    }
    // 漏拓的淡斑：乌金拓不是一块死黑
    for (let i = 0; i < 46; i++) {
      const x = hashUnit(SEED.rub, i + 500, 1) * PANEL_WIDTH;
      const y = hashUnit(SEED.rub, i + 500, 2) * PANEL_HEIGHT;
      const rr = 26 + hashUnit(SEED.rub, i + 500, 3) * 110;
      K.puff(x, y, rr, i % 4 === 0 ? '#8C7B63' : '#4A4038', 0.06 + hashUnit(SEED.rub, i + 500, 4) * 0.09);
    }
    // 纸面石粒：拓包打在石面上留下的白点
    for (let i = 0; i < 420; i++) {
      const x = hashUnit(SEED.damage, i + 900, 11) * PANEL_WIDTH;
      const y = hashUnit(SEED.damage, i + 900, 12) * PANEL_HEIGHT;
      g.save();
      g.globalAlpha = 0.03 + hashUnit(SEED.damage, i + 900, 14) * 0.09;
      g.fillStyle = i % 4 === 0 ? '#050404' : '#B2A68E';
      g.beginPath();
      g.arc(x, y, 0.3 + hashUnit(SEED.damage, i + 900, 13) * 1.0, 0, TAU);
      g.fill();
      g.restore();
    }
    // 拓包横向擦痕
    for (let i = 0; i < 11; i++) {
      const y = 30 + hashUnit(SEED.rub, i + 300, 1) * 940;
      const h = 16 + hashUnit(SEED.rub, i + 300, 2) * 34;
      K.veil(-20, y, PANEL_WIDTH + 40, h, i % 3 === 0 ? '#3A332C' : '#C9BEA8', 0.014 + hashUnit(SEED.rub, i + 300, 3) * 0.018);
    }
  }

  // 2) 石框 / 绳纹 / 地纹
  K.line([{x: -8, y: LAYOUT.edgeTop}, {x: 1508, y: LAYOUT.edgeTop}], {w: 1.3, a: 0.42});
  K.line([{x: -8, y: LAYOUT.edgeBottom}, {x: 1508, y: LAYOUT.edgeBottom}], {w: 1.5, a: 0.5});
  lozengeBand(K, LAYOUT.bandTop);
  ropeBand(K);
  earthBand(K);
  arcBand(K, LAYOUT.bandBottom);
  footBand(K);

  // 3) 上格：云气、日月
  skyClouds(K);
  humanClouds(K);
  sunMoon(K);
  // 几只刻出来的飞鸟（三笔一只，汉画里常见）
  const birds = [[1176, 128, 7], [1206, 104, 6], [1142, 152, 5], [318, 214, 6], [288, 234, 5], [350, 196, 4], [1244, 176, 4.5]];
  for (let i = 0; i < birds.length; i++) {
    const [bx, by, sz] = birds[i];
    K.line([{x: bx - sz, y: by}, {x: bx, y: by - sz * 0.55}, {x: bx + sz, y: by}], {w: 1.2, a: 0.34});
    K.line([{x: bx - sz * 0.62, y: by + sz * 0.12}, {x: bx, y: by - sz * 0.12}, {x: bx + sz * 0.62, y: by + sz * 0.12}], {w: 0.8, a: 0.22});
  }

  // 4) 阙（静态建筑）与石匠工具
  drawGate(K, {birdGone: 0});
  chiselTools(K);

  // 5) 石面自己的伤
  stoneDamage(K);
  rubPatches(K);

  // 6) 碑额四周留出的空石面（不画云，只在两端留凿痕）
  for (let i = 0; i < 12; i++) {
    const x = 560 + hashUnit(SEED.title, i + 60, 1) * 380;
    const y = 104 + hashUnit(SEED.title, i + 60, 2) * 100;
    if (Math.abs(x - TITLE.x) < 190 && Math.abs(y - TITLE.baseline + 24) < 60) continue;
    K.line([{x, y}, {x: x + 3 + hashUnit(SEED.title, i + 60, 3) * 6, y: y - 1.2}], {w: 0.9, a: 0.14 + hashUnit(SEED.title, i + 60, 4) * 0.12});
  }
}

// ---------------------------------------------------------------------------
// 离屏缓存
// ---------------------------------------------------------------------------
const PLATE_SCALE = 1.25;
const PLATE_W = Math.round(PANEL_WIDTH * PLATE_SCALE);
const PLATE_H = Math.round(PANEL_HEIGHT * PLATE_SCALE);
const CACHES = Object.freeze({ink: new WeakMap(), stone: new WeakMap()});

function buildPlate(mat) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas = null;
  try {
    canvas = new OffscreenCanvas(PLATE_W, PLATE_H);
  } catch (err) {
    return null;
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.save();
  c.scale(PLATE_SCALE, PLATE_SCALE);
  paintStatic(makeCarver(c, mat));
  c.restore();
  return canvas;
}

function drawPlate(g, mat) {
  const cache = CACHES[mat.id];
  let canvas = cache.get(g);
  if (canvas === undefined) {
    canvas = buildPlate(mat);
    cache.set(g, canvas);
  }
  if (canvas && typeof g.drawImage === 'function') {
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(canvas, 0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    g.restore();
    return 'cached';
  }
  paintStatic(makeCarver(g, mat));
  return 'direct';
}

// ---------------------------------------------------------------------------
// 碑额（逐帧实时，F4-03 量的就是它）
// ---------------------------------------------------------------------------
const TITLE_CHARS = Object.freeze(Array.from(TITLE.textZh));

function drawTitle(g) {
  const n = TITLE_CHARS.length;
  const x0 = TITLE.x - ((n - 1) * TITLE.step) / 2;
  g.save();
  g.font = '400 ' + TITLE.size + 'px ' + TITLE.fontZh;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  for (let i = 0; i < n; i++) {
    const ch = TITLE_CHARS[i];
    const jx = (hashUnit(SEED.title, i, 1) - 0.5) * 1.7;
    const jy = (hashUnit(SEED.title, i, 2) - 0.5) * 1.5;
    const rot = (hashUnit(SEED.title, i, 3) - 0.5) * 0.016;
    g.save();
    g.translate(x0 + i * TITLE.step + jx, TITLE.baseline + jy);
    g.rotate(rot);
    // 1) 凿影：字口右下的一线黑（让白槽看起来是凹的）
    g.globalAlpha = 0.6;
    g.fillStyle = '#050404';
    g.fillText(ch, 1.5, 1.8);
    // 2) 阴刻白槽：纸白字身
    g.globalAlpha = 0.94;
    g.fillStyle = '#D9CEB9';
    g.fillText(ch, 0, 0);
    // 3) 凿口高光：左上一线
    g.globalAlpha = 0.34;
    g.fillStyle = '#EFE6D2';
    g.fillText(ch, -0.5, -0.65);
    // 4) 字口里的两粒石花（只压边缘）
    g.globalAlpha = 0.5;
    g.fillStyle = '#050404';
    const s1x = (hashUnit(SEED.title, i, 4) - 0.5) * TITLE.size * 0.66;
    const s1y = (hashUnit(SEED.title, i, 5) - 0.5) * TITLE.size * 0.5;
    g.beginPath();
    g.arc(s1x, s1y, 0.8 + hashUnit(SEED.title, i, 6) * 0.7, 0, TAU);
    g.fill();
    g.globalAlpha = 0.55;
    g.fillStyle = '#EFE6D2';
    g.beginPath();
    g.arc(-s1x * 0.7, -s1y * 0.8, 0.7 + hashUnit(SEED.title, i, 7) * 0.5, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();

  // 字行两端的起刀/收刀凿痕
  for (const side of [-1, 1]) {
    const ex = TITLE.x + side * ((n - 1) * TITLE.step * 0.5 + TITLE.size * 0.82);
    for (let k = 0; k < 3; k++) {
      const yy = TITLE.baseline - TITLE.size * (0.2 + k * 0.22);
      g.save();
      g.globalAlpha = 0.24 + k * 0.05;
      g.strokeStyle = '#D9CEB9';
      g.lineWidth = 1.0;
      g.beginPath();
      g.moveTo(ex, yy);
      g.lineTo(ex + side * (3 + k), yy - 1.4);
      g.stroke();
      g.restore();
    }
  }
  // 碑额外的石花（不是底板，是石头自己的麻点）
  for (let i = 0; i < 10; i++) {
    const x = TITLE.x - 176 + hashUnit(SEED.title, i + 20, 1) * 352;
    const y = TITLE.baseline - TITLE.size * 0.5 + (hashUnit(SEED.title, i + 20, 2) - 0.5) * TITLE.size * 1.4;
    g.save();
    g.globalAlpha = 0.14 + hashUnit(SEED.title, i + 20, 3) * 0.14;
    g.fillStyle = i % 3 === 0 ? '#050404' : '#A99D87';
    g.beginPath();
    g.arc(x, y, 0.7 + hashUnit(SEED.title, i + 20, 4) * 1.2, 0, TAU);
    g.fill();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 活的车马（墨层全画；石层裁洞再画）
// ---------------------------------------------------------------------------
function drawFigures(K, st, bird, onlyNear) {
  if (!onlyNear || nearTear(940, 330, 1100, 450)) {
    drawImmortal(K, st.immortal);
  }
  if (!onlyNear || nearTear(300, 500, 720, 840)) {
    drawFootman(K, st.footman);
    drawDog(K, st.dog);
  }
  if (!onlyNear || nearTear(470, 480, 730, 840)) {
    drawHorseRider(K, st.horse);
  }
  if (!onlyNear || nearTear(860, 500, 1150, 840)) {
    drawCartHorse(K, {bob: st.horse.rear * 0.5, head: st.horse.headUp});
    drawCart(K, st.cart);
  }
  if (!onlyNear || nearTear(1090, 600, 1180, 840)) {
    drawHost(K, st.host);
  }
  if (!onlyNear || nearTear(300, 160, 610, 320)) {
    drawTiger(K, st.tiger);
  }
  drawBird(K, bird);
}

function drawLiveBG(g, lt, inkK, stoneK, lx) {
  const st = friezeState(lt);
  const bird = birdAt(lt);
  const rings = bellRingState(lt);
  g.save();
  clipOutsideTear(g);
  drawFigures(inkK, st, bird, false);
  g.restore();
  g.save();
  clipTear(g);
  drawFigures(stoneK, st, bird, true);
  g.restore();
  // 铃声在前景层画（见 drawRings）：它是「声」，要压在角色上才读得出。
}

// ---------------------------------------------------------------------------
// 破洞的纸边、纸角、石屑
// ---------------------------------------------------------------------------
function tearFibers(g, lt) {
  const n = TEAR_PATH.length;
  const flap = flapState(lt);
  for (let i = 0; i < n; i++) {
    const a = TEAR_PATH[i];
    const b = TEAR_PATH[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l;
    let ny = dx / l;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (nx * (mx - TEAR_BOX.cx) + ny * (my - TEAR_BOX.cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const count = 2 + Math.round(hashUnit(SEED.edge, i, 3) * 3);
    for (let k = 0; k < count; k++) {
      const u = 0.08 + hashUnit(SEED.edge, i * 7 + k, 1) * 0.84;
      const px = a.x + dx * u;
      const py = a.y + dy * u;
      const long = hashUnit(SEED.edge, i * 7 + k, 7) > 0.82;
      const len = (long ? 6 : 1.4) + hashUnit(SEED.edge, i * 7 + k, 2) * (long ? 6 : 4.2);
      const sway = (hashUnit(SEED.edge, i * 7 + k, 4) - 0.5) * 0.9 + (flap.shake * 0.3) * Math.sin(lt * 9 + i + k);
      const ex = px + (nx * Math.cos(sway) - ny * Math.sin(sway)) * len;
      const ey = py + (nx * Math.sin(sway) + ny * Math.cos(sway)) * len;
      g.save();
      g.globalAlpha = 0.26 + hashUnit(SEED.edge, i * 7 + k, 5) * 0.44;
      g.strokeStyle = k % 3 === 0 ? '#F6EFDC' : '#D9CEB9';
      g.lineWidth = 0.5 + hashUnit(SEED.edge, i * 7 + k, 6) * 0.55;
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + nx * len * 0.5 + dx * 0.02, py + ny * len * 0.5 + dy * 0.02, ex, ey);
      g.stroke();
      g.restore();
    }
  }
}

/** 纸上的旧伤：几个针孔（纸破了、露出石色）与三道放射裂口。 */
function paperScars(g) {
  const holes = [
    [640, 300, 5.0], [656, 332, 3.2], [1148, 520, 4.2], [1122, 858, 5.0],
    [692, 902, 4.2], [760, 250, 3.2], [1150, 700, 3.0], [1104, 300, 2.6],
  ];
  for (let i = 0; i < holes.length; i++) {
    const [x, y, r] = holes[i];
    // 投影
    g.save();
    g.globalAlpha = 0.3;
    g.fillStyle = '#4E3D29';
    g.beginPath();
    g.ellipse(x + 1.6, y + 2.2, r * 1.15, r * 1.0, 0.2, 0, TAU);
    g.fill();
    g.restore();
    // 撕口的白边
    g.save();
    g.globalAlpha = 0.85;
    g.strokeStyle = '#EFE6D2';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(x, y, r + 1.2, r + 1.0, 0.2, 0, TAU);
    g.stroke();
    g.restore();
    // 露出的石面
    g.save();
    g.fillStyle = '#B0A183';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.88, 0.2, 0, TAU);
    g.fill();
    g.restore();
    // 内缘的暗口 + 两粒石屑
    g.save();
    g.globalAlpha = 0.5;
    g.strokeStyle = '#6B573C';
    g.lineWidth = 1.0;
    g.beginPath();
    g.ellipse(x + 0.6, y + 0.8, r * 0.72, r * 0.62, 0.2, 0, TAU);
    g.stroke();
    g.restore();
    for (let k = 0; k < 3; k++) {
      g.save();
      g.globalAlpha = 0.22;
      g.fillStyle = k % 2 === 0 ? '#F0E6CE' : '#5E4B32';
      g.beginPath();
      g.arc(x + (hashUnit(SEED.edge, i * 7 + k, 8) - 0.5) * r * 1.2, y + (hashUnit(SEED.edge, i * 7 + k, 9) - 0.5) * r, 0.6 + hashUnit(SEED.edge, i * 7 + k, 10) * 0.9, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  // 放射裂口：纸的裂开比洞口更细、更长
  const tears = [
    [[714, 340], [688, 316], [664, 302]],
    [[1096, 720], [1134, 700], [1158, 714]],
    [[790, 872], [772, 914], [782, 940]],
    [[722, 478], [690, 462], [676, 466]],
  ];
  for (let i = 0; i < tears.length; i++) {
    const pts = tears[i];
    g.save();
    g.translate(1.3, 1.8);
    g.globalAlpha = 0.28;
    g.strokeStyle = '#4E3D29';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
    g.stroke();
    g.restore();
    g.save();
    g.globalAlpha = 0.78;
    g.strokeStyle = '#E4DAC3';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
    g.stroke();
    g.restore();
  }
}

function drawTearEdge(g, lt) {
  // 0) 洞内的受光：左上来光、右下压暗，让洞不是一块平色
  g.save();
  clipTear(g);
  const vg = g.createLinearGradient(TEAR_BOX.x0, TEAR_BOX.y0, TEAR_BOX.x1, TEAR_BOX.y1);
  vg.addColorStop(0, 'rgba(255,246,224,0.12)');
  vg.addColorStop(0.5, 'rgba(150,124,88,0.02)');
  vg.addColorStop(1, 'rgba(48,35,20,0.24)');
  g.fillStyle = vg;
  g.fillRect(TEAR_BOX.x0 - 10, TEAR_BOX.y0 - 10, TEAR_BOX.x1 - TEAR_BOX.x0 + 20, TEAR_BOX.y1 - TEAR_BOX.y0 + 20);
  g.restore();
  // 1) 洞内的环境影（纸比石高一层）
  g.save();
  clipTear(g);
  for (const [w, a] of [[40, 0.05], [22, 0.07], [10, 0.1], [3.4, 0.14]]) {
    g.save();
    g.strokeStyle = '#4E3D29';
    g.globalAlpha = a;
    g.lineWidth = w;
    g.lineJoin = 'round';
    tearPath(g);
    g.stroke();
    g.restore();
  }
  // 方向性的纸影：光从左上来，纸把影子压在洞内右下
  for (const [off, w, a] of [[[5.4, 6.6], 14, 0.1], [[3.8, 4.8], 7, 0.13], [[2.4, 3.0], 3.0, 0.16]]) {
    g.save();
    g.translate(off[0], off[1]);
    g.strokeStyle = '#4E3D29';
    g.globalAlpha = a;
    g.lineWidth = w;
    g.lineJoin = 'round';
    tearPath(g);
    g.stroke();
    g.restore();
  }
  // 撕口内侧的碎屑
  for (let i = 0; i < 64; i++) {
    const j = Math.floor(hashUnit(SEED.edge, i + 400, 1) * TEAR_PATH.length);
    const p = TEAR_PATH[j];
    const x = p.x + (hashUnit(SEED.edge, i + 400, 2) - 0.5) * 22;
    const y = p.y + (hashUnit(SEED.edge, i + 400, 3) - 0.5) * 22;
    g.save();
    g.globalAlpha = 0.1 + hashUnit(SEED.edge, i + 400, 4) * 0.2;
    g.fillStyle = i % 3 === 0 ? '#EFE6D2' : '#6A573C';
    g.beginPath();
    g.arc(x, y, 0.6 + hashUnit(SEED.edge, i + 400, 5) * 1.5, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();

  // 2) 纸的白边（撕口露出的纸芯）：一圈很薄的亮边 + 一道弱光晕
  g.save();
  g.lineJoin = 'miter';
  g.lineCap = 'butt';
  const segs = TEAR_PATH.length;
  for (let i = 0; i < segs; i++) {
    const a = TEAR_PATH[i];
    const b = TEAR_PATH[(i + 1) % segs];
    const h = hashUnit(SEED.edge, i + 900, 1);
    // 弱光晕
    g.globalAlpha = 0.2 + h * 0.2;
    g.strokeStyle = '#DCD1BC';
    g.lineWidth = 4.5 + h * 3.5;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
    // 纸芯的亮边（有的段被磨掉，亮边就断）
    if (h > 0.14) {
      g.globalAlpha = 0.55 + h * 0.4;
      g.strokeStyle = '#E9DFC9';
      g.lineWidth = 1.7 + hashUnit(SEED.edge, i + 900, 2) * 1.6;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // 最亮的一线
    if (h > 0.42) {
      g.globalAlpha = 0.7 + h * 0.25;
      g.strokeStyle = '#F8F1DF';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // 边缘的细齿（纸纤维束）：向外的小三角
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l;
    let ny = dx / l;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (nx * (mx - TEAR_BOX.cx) + ny * (my - TEAR_BOX.cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const teeth = h > 0.55 ? 2 : 1;
    for (let k = 0; k < teeth; k++) {
      const u = 0.2 + hashUnit(SEED.edge, i + 900, 3 + k) * 0.6;
      const px = a.x + dx * u;
      const py = a.y + dy * u;
      const len = 1.2 + hashUnit(SEED.edge, i + 900, 6 + k) * 3.4;
      g.globalAlpha = 0.35 + hashUnit(SEED.edge, i + 900, 8 + k) * 0.4;
      g.fillStyle = '#E9DFC9';
      g.beginPath();
      g.moveTo(px - dx / l * 2.2, py - dy / l * 2.2);
      g.lineTo(px + nx * len + dx / l * 0.6, py + ny * len + dy / l * 0.6);
      g.lineTo(px + dx / l * 2.2, py + dy / l * 2.2);
      g.closePath();
      g.fill();
    }
  }
  g.restore();
  // 纸厚的暗边（贴在内侧，给纸一张厚度）
  g.save();
  g.translate(1.1, 1.4);
  g.strokeStyle = '#7E6C50';
  g.globalAlpha = 0.26;
  g.lineWidth = 1.1;
  g.lineJoin = 'round';
  tearPath(g);
  g.stroke();
  g.restore();

  // 3) 纤维
  tearFibers(g, lt);

  // 4) 纸上的旧伤：针孔与放射裂口
  paperScars(g);

  // 5) 翻起的纸角
  drawFlap(g, flapState(lt));
}

/** 翻起的纸角：撕口下缘的一片纸被风掀起。 */
function drawFlap(g, flap) {
  const lift = flap.amp * 14;
  const sway = Math.sin(flap.phase) * flap.amp * 3.2;
  const p = (q) => ({x: q.x + flap.amp * 2.0, y: q.y - flap.amp * 2.6});
  const root = p(FLAP.root);
  const a = p(FLAP.a);
  const b = p(FLAP.b);
  const tip = {x: FLAP.tip.x + flap.amp * 6 + sway, y: FLAP.tip.y - lift};
  const poly = [root, a, tip, b];
  const path = () => {
    g.beginPath();
    g.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
    g.closePath();
  };
  // 投影落在石面上
  g.save();
  g.translate(5.0, 6.5);
  g.globalAlpha = 0.22;
  g.fillStyle = '#4E3F2C';
  path();
  g.fill();
  g.restore();
  // 纸的背面（比正面暗一点）
  g.save();
  g.fillStyle = '#E6DCC7';
  g.globalAlpha = 0.97;
  path();
  g.fill();
  g.restore();
  // 折痕与纸纹
  g.save();
  g.globalAlpha = 0.36;
  g.strokeStyle = '#9D8F76';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(root.x, root.y);
  g.quadraticCurveTo((root.x + tip.x) / 2 + 4, (root.y + tip.y) / 2 - 3, tip.x, tip.y);
  g.stroke();
  g.beginPath();
  g.moveTo(b.x, b.y);
  g.quadraticCurveTo((b.x + tip.x) / 2 - 3, (b.y + tip.y) / 2 - 2, tip.x, tip.y);
  g.stroke();
  g.globalAlpha = 0.18;
  g.strokeStyle = '#F6EFDC';
  g.beginPath();
  g.moveTo(root.x + 1, root.y - 1.2);
  g.quadraticCurveTo((root.x + tip.x) / 2 + 3, (root.y + tip.y) / 2 - 4, tip.x + 1, tip.y - 1.2);
  g.stroke();
  g.restore();
  // 自由边上的纤维
  for (let i = 0; i < 12; i++) {
    const u = (i + 1) / 13;
    const x = a.x + (tip.x - a.x) * u;
    const y = a.y + (tip.y - a.y) * u;
    g.save();
    g.globalAlpha = 0.26 + hashUnit(SEED.flap, i, 1) * 0.34;
    g.strokeStyle = '#F8F1DF';
    g.lineWidth = 0.65;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 2 + hashUnit(SEED.flap, i, 2) * 6, y - 2 - hashUnit(SEED.flap, i, 3) * 4);
    g.stroke();
    g.restore();
  }
}

function drawChips(g, lt) {
  const chips = chipState(lt);
  g.save();
  clipTear(g);
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i];
    g.globalAlpha = clamp(c.a, 0, 1) * 0.8;
    g.fillStyle = i % 3 === 0 ? '#7A6A51' : '#5E4F3C';
    g.beginPath();
    g.arc(c.x, c.y, c.r, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** 拓包纸纹：把活的那一层和石头统一到同一张纸上。 */
function sheetGrain(g) {
  for (let i = 0; i < 3; i++) {
    const y = 110 + i * 330 + hashUnit(SEED.grain, i, 1) * 40;
    const grd = g.createLinearGradient(0, y, 0, y + 70);
    grd.addColorStop(0, withAlpha('#D9CEB9', 0));
    grd.addColorStop(0.5, withAlpha('#D9CEB9', 0.014));
    grd.addColorStop(1, withAlpha('#D9CEB9', 0));
    g.save();
    g.fillStyle = grd;
    g.fillRect(0, y, PANEL_WIDTH, 70);
    g.restore();
  }
  for (let i = 0; i < 24; i++) {
    const x = hashUnit(SEED.grain, i + 10, 1) * PANEL_WIDTH;
    const y = hashUnit(SEED.grain, i + 10, 2) * PANEL_HEIGHT;
    const len = 2 + hashUnit(SEED.grain, i + 10, 3) * 8;
    g.save();
    g.globalAlpha = 0.02 + hashUnit(SEED.grain, i + 10, 5) * 0.035;
    g.strokeStyle = '#A99D87';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + (hashUnit(SEED.grain, i + 10, 4) - 0.5) * 2);
    g.stroke();
    g.restore();
  }
}

function drawSealLayer(g, lt) {
  const s = sealState(lt);
  if (s.down <= 0) return;
  const spec = TITLE.seal;
  const cx = spec.x + spec.size / 2;
  const cy = spec.y + spec.size / 2;
  const half = spec.size / 2;
  g.save();
  g.translate(cx, cy);
  g.rotate(spec.rotate);
  g.scale(s.scale, s.scale);
  // 印泥渗进拓纸（径向淡红晕，不是投影）
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, spec.size * 1.1);
  grd.addColorStop(0, withAlpha(VERMILION, 0.12));
  grd.addColorStop(0.62, withAlpha(VERMILION, 0.05));
  grd.addColorStop(1, withAlpha(VERMILION, 0));
  g.save();
  g.fillStyle = grd;
  g.fillRect(-spec.size * 1.25, -spec.size * 1.25, spec.size * 2.5, spec.size * 2.5);
  g.restore();
  // 朱文印面：略带崩口的方印（四边各取 5 点，角上留一点崩）
  const field = [];
  const corners = [[-0.98, -0.98], [0.98, -0.98], [0.98, 0.98], [-0.98, 0.98]];
  for (let e = 0; e < 4; e++) {
    const a = corners[e];
    const b = corners[(e + 1) % 4];
    for (let k = 0; k < 5; k++) {
      const u = k / 5;
      const jx = (hashUnit(SEED.seal, e * 5 + k, 1) - 0.5) * 0.035;
      const jy = (hashUnit(SEED.seal, e * 5 + k, 2) - 0.5) * 0.035;
      field.push({
        x: (a[0] + (b[0] - a[0]) * u + jx) * half,
        y: (a[1] + (b[1] - a[1]) * u + jy) * half,
      });
    }
  }
  g.save();
  g.fillStyle = VERMILION;
  g.globalAlpha = 0.88;
  g.beginPath();
  g.moveTo(field[0].x, field[0].y);
  for (let i = 1; i < field.length; i++) g.lineTo(field[i].x, field[i].y);
  g.closePath();
  g.fill();
  g.restore();
  // 印泥不匀：深红斑与浅红斑
  g.save();
  g.beginPath();
  g.moveTo(field[0].x, field[0].y);
  for (let i = 1; i < field.length; i++) g.lineTo(field[i].x, field[i].y);
  g.closePath();
  g.clip();
  for (let i = 0; i < 34; i++) {
    const x = (hashUnit(SEED.seal, i + 40, 1) - 0.5) * spec.size * 1.05;
    const y = (hashUnit(SEED.seal, i + 40, 2) - 0.5) * spec.size * 1.05;
    g.globalAlpha = 0.05 + hashUnit(SEED.seal, i + 40, 3) * 0.1;
    g.fillStyle = i % 3 === 0 ? '#5E1A12' : '#C8553F';
    g.beginPath();
    g.arc(x, y, 0.5 + hashUnit(SEED.seal, i + 40, 4) * 1.6, 0, TAU);
    g.fill();
  }
  g.restore();
  // 白文「石」：篆书的笔画是竖横，印出来是纸白
  const glyph = SEAL_GLYPHS[spec.chars];
  if (glyph) {
    g.save();
    g.strokeStyle = '#F1E8D4';
    g.globalAlpha = 0.92;
    g.lineWidth = spec.size * 0.075;
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    const pad = spec.size * 0.16;
    const box = spec.size - pad * 2;
    for (let i = 0; i < glyph.length; i++) {
      const line = glyph[i];
      g.beginPath();
      for (let k = 0; k < line.length; k++) {
        const px = -half + pad + line[k][0] * box;
        const py = -half + pad + line[k][1] * box;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 三层
// ---------------------------------------------------------------------------
export function drawBackground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : -5;
  const inkK = makeCarver(g, MATERIALS.ink);
  const stoneK = makeCarver(g, MATERIALS.stone);
  drawPlate(g, MATERIALS.ink);
  g.save();
  clipTear(g);
  drawPlate(g, MATERIALS.stone);
  g.restore();
  drawLiveBG(g, lt, inkK, stoneK, lx);
  drawTitle(g);
  return 'S03';
}

export function drawRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const rb = pose.bike;
  const x0 = Math.min(rb.rearWheel.x, rb.frontWheel.x) - rb.rearWheel.r - 44;
  const x1 = Math.max(rb.rearWheel.x, rb.frontWheel.x) + rb.frontWheel.r + 44;
  const y1 = GROUND_Y + 6;
  const y0 = Math.min(rb.rearWheel.y, pose.pelican.head?.y ?? rb.frontWheel.y) - 70;
  const inkK = makeCarver(g, MATERIALS.ink);
  if (!nearTear(x0, y0, x1, y1)) {
    drawTuoRider(inkK, pose, ctx);
  } else {
    g.save();
    clipOutsideTear(g);
    drawTuoRider(inkK, pose, ctx);
    g.restore();
    g.save();
    clipTear(g);
    const stoneK = makeCarver(g, HERO_STONE);
    drawTuoRider(stoneK, pose, ctx);
    g.restore();
  }
  return 'S03';
}

function drawRings(g, lt, lx) {
  const rings = bellRingState(lt);
  if (!rings.some((r) => r.a > 0.01)) return;
  const bx = lx + BELL_OFFSET.x;
  const by = GROUND_Y + BELL_OFFSET.y;
  const inkK = makeCarver(g, MATERIALS.ink);
  const stoneK = makeCarver(g, MATERIALS.stone);
  g.save();
  clipOutsideTear(g);
  bellRings(inkK, bx, by, rings);
  g.restore();
  g.save();
  clipTear(g);
  bellRings(stoneK, bx, by, rings);
  g.restore();
}

export function drawForeground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 0;
  const lx = Number.isFinite(ctx && ctx.localX) ? ctx.localX : -5;
  drawRings(g, lt, lx);
  drawTearEdge(g, lt);
  drawChips(g, lt);
  drawSealLayer(g, lt);
  sheetGrain(g);
  return 'S03';
}

/** 供自测/报告使用：破洞的包围盒。 */
export function tearBox() {
  return {...TEAR_BOX};
}

export default {drawBackground, drawRider, drawForeground, tearBox};
