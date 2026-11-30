// S02 · 每帧装配：墙 → 饰带 → 象形文字 → 静态道具 → 会动的人 → 未完成区 → 老化
//
// 关键决定：整面墙是“钉在墙上的”，不随镜头做视差；唯一会动的是画在里面的人与物，
// 它们走 wallClock（壁画自己的时钟，4.0 s 屏息）。骑手在 drawRider 里画，压在所有
// 颜料之上 —— 他是唯一“活着”的东西。
//
// 顺序即年代顺序：灰泥 → 淡红线格 → 建筑饰带 → 文字 → 人物 → 未完成区的强红线格
// 与红稿 → 剥落与烟渍（老化压在一切之上）→ 骑手（活人，不老）→ 前景（尘埃、小虫）。

import {
  PANEL, HEIGHT, GROUND, C, BAND, X, SEED, FONT_ZH, TITLE_ZH,
  wallClock, turnWeight, smooth01, window01,
} from './palette.js';
import {
  drawWallBase, drawGridFaint, drawGridRough, drawBands, drawGuideGround,
  drawAging, drawFieldWash,
} from './wall.js';
import {drawGlyphBand, drawWingedSun, drawCartouche} from './glyphs.js';
import {
  drawPerson, drawFan, drawCenser, drawHarp, drawClappers, drawCat, drawScarab,
} from './figures.js';
import {
  drawSycamore, drawOfferingTable, drawWasSceptre, drawStudy, drawPaletteSketch,
  drawCanonBox, drawPlumb, drawChalkLine, drawGeese, drawStool,
} from './props.js';
import {drawEgyptianRider} from './rider.js';
import {hashUnit} from '../../kit/prng.js';
import {TAU, rgba, line, disc, ell} from './geom.js';

const W = PANEL;
const H = HEIGHT;

// ---------------------------------------------------------------------------
// 构图（人物站位；全部落在 316–840 的主画幅里）
// ---------------------------------------------------------------------------
const CAST = Object.freeze({
  tree: {x: X.tree, h: 520},
  priest: {x: 232, h: 168},
  clapperA: {x: X.clappers[0], h: 196},
  clapperB: {x: X.clappers[1], h: 190},
  harpist: {x: 520, h: 200},
  harpBase: {x: 546, y: GROUND - 2},
  fanL: {x: 620, h: 236},
  fanR: {x: 934, h: 236},
  table: {x0: X.table[0], x1: X.table[1], top: 706},
  cat: {x: 1076, y: GROUND, h: 52},
  god: {x: 1194, h: 272},
  scarab: {x: 112, y: GROUND - 26, r: 13},
  study: {x0: 1244, x1: 1352, y0: 566, y1: 764},
  palette: {x: 1370, y: 716, w: 40, h: 22},
});

/** 场景内时间：把切片的 −1…9 s 夹到 −2…10，保证缝两侧的肩部也出图。 */
export function sceneTime(t) {
  return t < -2 ? -2 : t > 10 ? 10 : t;
}

// ---------------------------------------------------------------------------
// 镜头 / 地形
// ---------------------------------------------------------------------------
const CAM = Object.freeze({inA: 1.95, inB: 2.65, outA: 4.35, outB: 5.90, amp: 0.032});

/**
 * 只在中段推近 3.2%：进出都是 smoothstep，两侧接缝区（由 stage 乘 overrideWeight）
 * 恒 0。峰值 1.032 在 1080p 下画幅下边 1024.8 px < HUD 顶 1028 px。
 */
export function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const up = smooth01((t - CAM.inA) / (CAM.inB - CAM.inA));
  const down = smooth01((t - CAM.outA) / (CAM.outB - CAM.outA));
  const k = up * (1 - down);
  return {zoom: 1 + CAM.amp * k, offsetX: 0, offsetY: 0};
}

/** 地形：埃及壁画的力量来自笔直的地线，全程 840。 */
export function groundYAt() {
  return GROUND;
}

// ---------------------------------------------------------------------------
// 预生成（模块加载时算一次；之后只读）
// ---------------------------------------------------------------------------
const DUST = (() => {
  const list = [];
  for (let i = 0; i < 26; i++) {
    list.push({
      x: hashUnit(SEED.dust, i, 1) * W,
      y: 130 + hashUnit(SEED.dust, i, 2) * 800,
      r: 0.55 + hashUnit(SEED.dust, i, 3) * 1.35,
      ph: hashUnit(SEED.dust, i, 4) * TAU,
      sp: 0.35 + hashUnit(SEED.dust, i, 5) * 0.8,
      a: 0.045 + hashUnit(SEED.dust, i, 6) * 0.085,
      warm: hashUnit(SEED.dust, i, 7) < 0.4,
    });
  }
  return list;
})();

const FLIES = (() => {
  const list = [];
  const spots = [
    {x: 196, y: 452, rx: 34, ry: 22},
    {x: 236, y: 496, rx: 26, ry: 30},
    {x: 1084, y: 662, rx: 30, ry: 20},
  ];
  for (let i = 0; i < spots.length; i++) {
    list.push({
      ...spots[i],
      ph: hashUnit(SEED.dust, i, 21) * TAU,
      sp: 0.55 + hashUnit(SEED.dust, i, 22) * 0.5,
    });
  }
  return list;
})();

const GRIT = (() => {
  const list = [];
  for (let i = 0; i < 4; i++) {
    list.push({
      x: 1280 + hashUnit(SEED.dust, i, 31) * 190,
      top: 340 + hashUnit(SEED.dust, i, 32) * 120,
      len: 380 + hashUnit(SEED.dust, i, 33) * 200,
      sp: 0.10 + hashUnit(SEED.dust, i, 34) * 0.10,
      ph: hashUnit(SEED.dust, i, 35),
    });
  }
  return list;
})();

// ---------------------------------------------------------------------------
// 文字框 / 日轮的金光（4.0 s 峰值）
// ---------------------------------------------------------------------------
function drawCartoucheGlow(g, t) {
  const p = window01(t, 3.50, 4.80, 0.42);
  if (p <= 0.001) return;
  const gx = 780;
  const gy = 226;
  const grad = g.createRadialGradient(gx, gy, 20, gx, gy, 210);
  grad.addColorStop(0, rgba(C.goldLight, 0.20 * p));
  grad.addColorStop(0.45, rgba(C.gold, 0.10 * p));
  grad.addColorStop(1, rgba(C.gold, 0));
  g.save();
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(gx, gy, 210, 170, 0, 0, TAU);
  g.fill();
  g.restore();
  // 日轮外一圈细金环（呼吸）
  const ring = 17 + 3.4 * p;
  g.save();
  g.globalAlpha = 0.5 * p;
  g.strokeStyle = C.goldLight;
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(780, 120, ring, 0, TAU);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// 静态道具
// ---------------------------------------------------------------------------
function drawStatics(g) {
  drawSycamore(g, CAST.tree.x, GROUND, CAST.tree.h);
  drawOfferingTable(g, CAST.table.x0, CAST.table.x1, CAST.table.top);
  drawCanonBox(g, X.heroBox[0], X.heroBox[1], 498, GROUND);
}

// ---------------------------------------------------------------------------
// 会动的人（全部走 wallClock）
// ---------------------------------------------------------------------------
function mirrorX(g, x, fn) {
  g.save();
  g.translate(x, 0);
  g.scale(-1, 1);
  g.translate(-x, 0);
  const out = fn();
  g.restore();
  return out;
}

function mx(x, p) {
  return p ? {x: 2 * x - p.x, y: p.y} : null;
}

function drawFanAt(g, hand, h, phase, rotate, alpha, lenScale = 1) {
  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(rotate);
  g.translate(-hand.x, -hand.y);
  drawFan(g, hand, h, phase, alpha, 2, lenScale);
  g.restore();
}

function drawCast(g, t, wt) {
  const turn = turnWeight(t);

  // 1) 树下的跪姿祭司：向无花果献香（面朝左，对着树）
  const priest = mirrorX(g, CAST.priest.x, () => drawPerson(g, {
    x: CAST.priest.x, y0: GROUND, h: CAST.priest.h, skin: C.skinM, cloth: C.linen,
    wig: 'bald', pose: 'kneel', armNear: 'censer', armFar: 'forward',
    phase: wt * 0.42, turn, seed: 1,
  }));
  drawCenser(g, mx(CAST.priest.x, priest.handNear), CAST.priest.h, wt * 0.42);

  // 2) 三只鹅（Meidum 式，跟着队伍朝右走）
  drawGeese(g, X.geese, GROUND, 1, false);

  // 3) 两名拍手歌者（一女一男，女的筒裙 + 长假发）
  const c1 = drawPerson(g, {
    x: CAST.clapperA.x, y0: GROUND, h: CAST.clapperA.h, skin: C.skinF, cloth: C.white,
    wig: 'long', pose: 'walk', armNear: 'clap', armFar: 'clap', dress: 'sheath',
    phase: wt * 0.55, turn, seed: 2,
  });
  drawClappers(g, c1.handNear, CAST.clapperA.h, wt * 0.55);
  const c2 = drawPerson(g, {
    x: CAST.clapperB.x, y0: GROUND, h: CAST.clapperB.h, skin: C.skinM, cloth: C.linen,
    wig: 'bob', pose: 'walk', armNear: 'clap', armFar: 'back',
    phase: wt * 0.55 + 0.5, turn, seed: 3,
  });
  drawClappers(g, c2.handNear, CAST.clapperB.h, wt * 0.55 + 0.5);

  // 4) 竖琴手（坐姿女乐师，长假发 + 香膏锥；面朝右，琴在她的右手边）
  drawStool(g, CAST.harpist.x + 6, GROUND - 40, 50, 1);
  const harp = drawPerson(g, {
    x: CAST.harpist.x, y0: GROUND, h: CAST.harpist.h, skin: C.skinF, cloth: C.white,
    wig: 'long', pose: 'sit', armNear: 'harp', armFar: 'harp', dress: 'sheath',
    cone: true, phase: wt * 0.30, turn, seed: 4,
  });
  drawHarp(g, CAST.harpBase, CAST.harpist.h * 1.12, wt * 0.30);
  // 手压在弦上：琴身之后重画一次手，让“正在弹”读得出来
  disc(g, harp.handNear.x, harp.handNear.y, CAST.harpist.h * 0.026, C.ink, 0.95);
  disc(g, harp.handNear.x, harp.handNear.y, CAST.harpist.h * 0.019, C.skinF, 1);

  // 5) 左扇者（主角背后，面朝右；扇面竖在主角左上方）
  const fanL = drawPerson(g, {
    x: CAST.fanL.x, y0: GROUND, h: CAST.fanL.h, skin: C.skinM, cloth: C.white,
    wig: 'bob', pose: 'walk', armNear: 'raised', armFar: 'back',
    phase: wt * 0.22, turn, seed: 5,
  });
  drawFanAt(g, fanL.handNear, CAST.fanL.h, wt * 0.22, 0.55, 1, 0.58);

  // 6) 右扇者（在主角前方，镜像朝左，扇面斜向主角头顶）
  const rHand = mirrorX(g, CAST.fanR.x, () => drawPerson(g, {
    x: CAST.fanR.x, y0: GROUND, h: CAST.fanR.h, skin: C.skinM, cloth: C.white,
    wig: 'bob', pose: 'walk', armNear: 'raised', armFar: 'back',
    phase: wt * 0.22 + 0.5, turn, seed: 6,
  }));
  drawFanAt(g, mx(CAST.fanR.x, rHand.handNear), CAST.fanR.h, wt * 0.22 + 0.5, 0.55, 1, 0.58);

  // 7) 猫（供桌下，尾巴走时钟）
  drawCat(g, {x: CAST.cat.x, y: CAST.cat.y, h: CAST.cat.h, phase: wt * 0.5, look: turn * 0.5, alpha: 1});

  // 8) 蜣螂（树下推着日轮，六条腿交替）
  drawScarab(g, {x: CAST.scarab.x, y: CAST.scarab.y, r: CAST.scarab.r, phase: wt * 0.6, alpha: 1});

  // 9) 荷鲁斯（最后一个已画完的神：隼头、瓦斯杖）
  const god = mirrorX(g, CAST.god.x, () => drawPerson(g, {
    x: CAST.god.x, y0: GROUND, h: CAST.god.h, skin: C.skinM, cloth: C.linen,
    wig: 'nemes', pose: 'stand', armNear: 'down', armFar: 'bless', headKind: 'falcon',
    phase: wt * 0.2, turn: turn * 0.7, seed: 7,
  }));
  drawWasSceptre(g, mx(CAST.god.x, god.handNear), CAST.god.h);
}

// ---------------------------------------------------------------------------
// 未完成区：强红线格、铅垂、粉线、红稿
// ---------------------------------------------------------------------------
function drawUnfinished(g, t, wt) {
  drawGridRough(g, X.frontier, PANEL);
  drawGuideGround(g, X.frontier);

  // 王名圈垂到规范框的铅垂（4.0 s 停住）
  const swing = Math.sin(wt * 1.9) * 0.55 + Math.sin(wt * 0.7) * 0.35;
  drawPlumb(g, 780, BAND.glyphBot + 2, 496, swing * (1 - turnWeight(t) * 0.6));

  // 蓝粉线：颜料到此为止
  drawChalkLine(g, X.frontier, BAND.fieldTop + 2, GROUND - 2);

  // 红稿：鹈鹕头 + 调色板（只有喙、眼、喉囊，别的还没填色）
  drawStudy(g, CAST.study.x0, CAST.study.x1, CAST.study.y0, CAST.study.y1, 1);
  drawPaletteSketch(g, CAST.palette.x, CAST.palette.y, CAST.palette.w, CAST.palette.h, 1);

  // 草图旁的两行小记号（画师的格数与比例）
  for (let i = 0; i < 5; i++) {
    const y = 560 + i * 6;
    line(g, 1362, y, 1362 + 6 + (i % 2) * 3, y, 0.8, C.redLine, 0.30);
  }
  // 未完成区地面上的一个脚位记号（下一张图的起点）：三点 + 一道弧
  for (const dx of [-14, 0, 14]) line(g, 1300 + dx, GROUND - 4, 1300 + dx, GROUND - 1, 1.0, C.redLine, 0.24);
  for (let i = 0; i < 5; i++) {
    const x = 1300 - 14 + i * 7;
    line(g, x, GROUND - 1, x + 1.5, GROUND + 1.5, 0.8, C.redLine, 0.18);
  }
}

// ---------------------------------------------------------------------------
// 每帧背景
// ---------------------------------------------------------------------------
export function drawBackground(g, ctx) {
  const t = sceneTime(ctx && Number.isFinite(ctx.localT) ? ctx.localT : 0);
  const wt = wallClock(t);

  // 1) 墙
  drawWallBase(g);
  drawGridFaint(g);
  drawFieldWash(g);

  // 2) 建筑饰带（星带 / kheker / 三色边 / 地线 / 尼罗河 / dado）
  drawBands(g);

  // 3) 文字：左 11 列 + 右 5 列象形符号，中央带翼日轮 + 王名圈
  drawGlyphBand(g);
  drawWingedSun(g, 780, 118, 112, 1);
  drawCartouche(g, 1);
  drawCartoucheGlow(g, t);

  // 4) 静态道具（树、供桌、瓦斯杖、18 格规范框）
  drawStatics(g);

  // 5) 会动的人与物（壁画时钟）
  drawCast(g, t, wt);

  // 6) 未完成区（强红线格压在颜料之上：这一块墙还没画完）
  drawUnfinished(g, t, wt);

  // 7) 老化：剥落、烟渍、整体暖灰 —— 压在一切颜料之上
  drawAging(g);

  // 8) 文字栏顶部再压一层极淡的暖雾，让金色不跳
  g.save();
  g.globalAlpha = 0.05;
  g.fillStyle = C.plasterMid;
  g.fillRect(0, BAND.glyphTop, W, BAND.glyphBot - BAND.glyphTop);
  g.restore();
}

// ---------------------------------------------------------------------------
// 骑手
// ---------------------------------------------------------------------------
export function drawRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return;
  drawEgyptianRider(g, pose, ctx);
}

// ---------------------------------------------------------------------------
// 前景
// ---------------------------------------------------------------------------
function drawDust(g, t) {
  for (const d of DUST) {
    const x = d.x + Math.sin(t * d.sp * 0.6 + d.ph) * 14;
    const y = d.y + Math.cos(t * d.sp * 0.45 + d.ph * 1.7) * 10 - ((t * d.sp * 3.2) % 36);
    disc(g, x, y, d.r, d.warm ? C.goldLight : C.white, d.a);
  }
}

function drawFlies(g, t) {
  for (const f of FLIES) {
    const x = f.x + Math.sin(t * f.sp * 2.6 + f.ph) * f.rx;
    const y = f.y + Math.cos(t * f.sp * 1.9 + f.ph * 2.1) * f.ry;
    const a = 0.42 + 0.12 * Math.sin(t * 6 + f.ph);
    disc(g, x, y, 1.5, C.ink, a);
    const flap = Math.sin(t * 26 + f.ph) * 0.5;
    ell(g, x - 2.2, y - 1.4, 2.6, 1.1, -0.5 + flap, C.inkSoft, a * 0.55);
    ell(g, x + 2.2, y - 1.2, 2.4, 1.0, 0.4 - flap, C.inkSoft, a * 0.45);
  }
}

function drawGrit(g, t) {
  for (const p of GRIT) {
    const u = (t * p.sp + p.ph) % 1;
    const y = p.top + u * p.len;
    const a = 0.30 * (1 - u) * Math.min(1, u * 6);
    disc(g, p.x + Math.sin(u * 9 + p.ph * 4) * 2.4, y, 1.1, C.plasterShade, a);
    // 一小段极淡的下落线
    line(g, p.x, y - 6, p.x, y, 0.6, C.plasterShade, a * 0.5);
  }
}

function drawBottomHaze(g) {
  const grad = g.createLinearGradient(0, 954, 0, H);
  grad.addColorStop(0, rgba(C.mudDeep, 0));
  grad.addColorStop(0.55, rgba(C.mudDeep, 0.05));
  grad.addColorStop(1, rgba('#4A3A26', 0.13));
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 954, W, H - 954);
  g.restore();
  line(g, 0, H - 1.2, W, H - 1.2, 1.2, C.plasterShade, 0.25);
}

export function drawForeground(g, ctx) {
  const t = sceneTime(ctx && Number.isFinite(ctx.localT) ? ctx.localT : 0);
  drawDust(g, t);
  drawFlies(g, t);
  drawGrit(g, t);
  drawBottomHaze(g);
}

// 供 index.js 转出的常量（保持单一真源）
export const META = Object.freeze({
  film: {titleZh: TITLE_ZH, font: FONT_ZH},
  cast: CAST,
  cam: CAM,
});

export default {
  sceneTime, cameraAt, groundYAt, drawBackground, drawRider, drawForeground,
};

