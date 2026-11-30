// S09 · 生宣静态版面：纸、旧渍、折痕、地线、岸痕、苔草、丑石、枯枝、坡石。
//
// 这一层是「画完就不动」的部分：在浏览器里首次绘制时落到一张 1.4× 的离屏画布，
// 之后每帧只 drawImage 一次；Node mock / 无 OffscreenCanvas 的宿主按 1:1 直画，
// 两条路径共用同一个 paintStatic()，笔序完全相同。
//
// 墨法纪律（设计简报 §2.1）：
//   · 大块面 = inkMass() 硬边实心墨（不是灰色渐变），受光面用纸色「擦」出来；
//   · 轮廓 = 实心提按笔 10–14 单位 + 单独的飞白 accent，绝不留矢量圆滑边；
//   · 八大山人的墨是黑的：石头/枯枝用焦墨，受光面是纸白，中间只留一层浓墨过渡。
import {PANEL_WIDTH, GROUND_Y} from '../../kit/constants.js';
import {drawPaper, paperSpec} from '../../kit/ink/paper.js';
import {stroke, dot, mossDots} from '../../kit/ink/brush.js';
import {washPoly, washBlob} from '../../kit/ink/wash.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {smoothPath} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {INK, PAPER, AGE, SEED, LAYOUT} from './palette.js';
import {inkMass, inkStroke, flyingWhite, edgeFlicks} from './inkx.js';

/** 生宣 spec：冷白、细纤维、轻微旧气、很轻的暗角。 */
export const PAPER_SPEC = paperSpec('shengXuan', {
  width: PANEL_WIDTH,
  height: 1000,
  density: 1.4,
  seed: SEED.paper,
  tone: PAPER.tone,
  grain: 1.25,
  fiber: 1.3,
  stain: 0.9,
  vignette: 0.3,
  border: 0,
});

// ---------------------------------------------------------------------------
// 丑石：上宽下窄、向右倾的云头石，右腹一个透孔
// ---------------------------------------------------------------------------
export const ROCK = Object.freeze({
  poly: Object.freeze([
    // 左下沿 → 左缘：一道 S 形的腰，再向左上抬起
    {x: 206, y: 840}, {x: 194, y: 804}, {x: 210, y: 770}, {x: 198, y: 736},
    {x: 216, y: 702}, {x: 206, y: 668}, {x: 228, y: 640}, {x: 238, y: 612},
    {x: 252, y: 584}, {x: 246, y: 556}, {x: 232, y: 524}, {x: 214, y: 494},
    {x: 196, y: 462}, {x: 182, y: 430}, {x: 176, y: 400},
    // 顶：几个起伏，最高点在 302
    {x: 188, y: 382}, {x: 214, y: 370}, {x: 244, y: 364}, {x: 274, y: 362},
    {x: 302, y: 368}, {x: 326, y: 378}, {x: 350, y: 368}, {x: 376, y: 374},
    {x: 400, y: 388}, {x: 418, y: 408}, {x: 432, y: 434},
    // 右缘：一道慢的鼓胀 + 两处急折（石头的右肩与脚），不是等幅波浪
    {x: 436, y: 452}, {x: 444, y: 498}, {x: 440, y: 548}, {x: 447, y: 600},
    {x: 438, y: 652}, {x: 444, y: 706}, {x: 428, y: 752}, {x: 410, y: 792},
    {x: 400, y: 818}, {x: 396, y: 840},
  ]),
  /** 两处纸白「窗口」：左腰的大凹面 + 顶部的透光。 */
  windows: Object.freeze([
    Object.freeze([
      {x: 224, y: 618}, {x: 248, y: 606}, {x: 268, y: 616}, {x: 276, y: 638},
      {x: 264, y: 656}, {x: 270, y: 674}, {x: 256, y: 690}, {x: 236, y: 684},
      {x: 226, y: 664}, {x: 232, y: 642},
    ]),
    Object.freeze([
      {x: 230, y: 742}, {x: 252, y: 734}, {x: 268, y: 744}, {x: 262, y: 766},
      {x: 244, y: 774}, {x: 230, y: 760},
    ]),
    Object.freeze([
      {x: 214, y: 410}, {x: 244, y: 400}, {x: 270, y: 406}, {x: 276, y: 426},
      {x: 260, y: 444}, {x: 232, y: 446}, {x: 216, y: 430},
    ]),
  ]),
  hole: Object.freeze({x: 348, y: 540, rx: 27, ry: 33, rot: 0.14}),
  /** 暗面里的纸口飞白。 */
  cunLight: Object.freeze([
    [{x: 334, y: 430}, {x: 342, y: 466}, {x: 336, y: 490}],
    [{x: 364, y: 500}, {x: 372, y: 536}, {x: 366, y: 560}],
    [{x: 332, y: 690}, {x: 340, y: 726}, {x: 334, y: 750}],
    [{x: 304, y: 646}, {x: 312, y: 682}],
    [{x: 404, y: 478}, {x: 410, y: 504}],
    [{x: 394, y: 648}, {x: 402, y: 680}],
  ]),
  /** 纸白窗口里的深墨。 */
  cunDark: Object.freeze([
    [{x: 258, y: 640}, {x: 264, y: 672}, {x: 258, y: 694}],
    [{x: 246, y: 720}, {x: 252, y: 748}],
    [{x: 242, y: 416}, {x: 250, y: 434}],
    [{x: 252, y: 624}, {x: 258, y: 640}],
  ]),
  moss: Object.freeze([
    {x: 188, y: 382}, {x: 214, y: 370}, {x: 244, y: 364}, {x: 274, y: 362},
    {x: 302, y: 368}, {x: 326, y: 378}, {x: 350, y: 368}, {x: 376, y: 374},
    {x: 400, y: 388}, {x: 418, y: 408}, {x: 180, y: 402},
  ]),
  crack: Object.freeze([
    {x: 386, y: 470}, {x: 380, y: 508}, {x: 388, y: 540}, {x: 378, y: 568},
    {x: 384, y: 598}, {x: 374, y: 626},
  ]),
});

/** 右下的坡石（低矮，压住画面右下的空）。 */
export const LOW_STONE = Object.freeze({
  poly: Object.freeze([
    {x: 1232, y: 840}, {x: 1226, y: 822}, {x: 1240, y: 806}, {x: 1262, y: 798},
    {x: 1290, y: 797}, {x: 1314, y: 806}, {x: 1330, y: 820}, {x: 1336, y: 840},
  ]),
});

// ---------------------------------------------------------------------------
// 枯枝：从左边缘探入，两折到 620，三根小枝
// ---------------------------------------------------------------------------
const BRANCH = Object.freeze({
  main: Object.freeze([
    {x: 10, y: 256}, {x: 62, y: 222}, {x: 120, y: 200}, {x: 184, y: 182},
    {x: 250, y: 168}, {x: 316, y: 164}, {x: 380, y: 174}, {x: 442, y: 184},
    {x: 502, y: 200}, {x: 560, y: 210}, {x: 620, y: 196},
  ]),
  twigs: Object.freeze([
    Object.freeze([{x: 292, y: 166}, {x: 304, y: 196}, {x: 312, y: 222}]),
    Object.freeze([{x: 448, y: 185}, {x: 458, y: 212}, {x: 464, y: 236}]),
    Object.freeze([{x: 570, y: 211}, {x: 582, y: 232}, {x: 588, y: 250}]),
  ]),
  leaves: Object.freeze([
    Object.freeze({x: 312, y: 226, a: -0.45, len: 26, w: 8}),
    Object.freeze({x: 464, y: 240, a: 0.4, len: 22, w: 7}),
    Object.freeze({x: 588, y: 254, a: 0.85, len: 19, w: 6}),
  ]),
});

// ---------------------------------------------------------------------------
// 纸
// ---------------------------------------------------------------------------
export function paintPaper(g) {
  drawPaper(g, PAPER_SPEC, {x: 0, y: 0, w: PANEL_WIDTH, h: 1000});
}

/** 旧气：两处极淡水渍、三条卷折痕、三点旧墨点。 */
export function paintAge(g) {
  // 大块的旧气：不是斑点，是整片纸色不匀（生宣存放后最常见的样子）
  const patches = [
    {x: 340, y: 260, rx: 330, ry: 260, a: 0.035, c: '#B9A782'},
    {x: 1080, y: 760, rx: 320, ry: 220, a: 0.03, c: '#B9A782'},
    {x: 760, y: 520, rx: 420, ry: 300, a: 0.018, c: '#8E7C5E'},
  ];
  for (let i = 0; i < patches.length; i++) {
    const p = patches[i];
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(p.rx, p.ry));
    grad.addColorStop(0, withAlpha(p.c, p.a));
    grad.addColorStop(0.6, withAlpha(p.c, p.a * 0.5));
    grad.addColorStop(1, withAlpha(p.c, 0));
    g.save();
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const stains = [
    {x: 842, y: 158, r: 128, a: 0.03},
    {x: 318, y: 704, r: 96, a: 0.026},
  ];
  for (let i = 0; i < stains.length; i++) {
    const s = stains[i];
    const grad = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    grad.addColorStop(0, withAlpha(AGE.stain, s.a));
    grad.addColorStop(0.6, withAlpha(AGE.stain, s.a * 0.55));
    grad.addColorStop(1, withAlpha(AGE.stain, 0));
    g.save();
    g.fillStyle = grad;
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const folds = [
    {axis: 'h', v: 296, a: 0.028},
    {axis: 'h', v: 712, a: 0.024},
    {axis: 'v', v: 1168, a: 0.02},
  ];
  for (let i = 0; i < folds.length; i++) {
    const f = folds[i];
    const pts = [];
    for (let k = 0; k <= 30; k++) {
      const u = k / 30;
      if (f.axis === 'h') pts.push({x: -20 + u * (PANEL_WIDTH + 40), y: f.v + Math.sin(u * 9 + i) * 1.2});
      else pts.push({x: f.v + Math.sin(u * 8 + i) * 1.5, y: -20 + u * 1040});
    }
    stroke(g, pts, {
      width: 1.6, color: AGE.fold, alpha: f.a, seed: SEED.fold + ':a' + i,
      taperIn: 0.02, taperOut: 0.04, dry: 0.55, jitter: 0.2, smooth: true,
    });
    stroke(g, pts.map((p) => ({x: p.x + 1.2, y: p.y + 1.2})), {
      width: 1.0, color: PAPER.bright, alpha: f.a * 1.2, seed: SEED.fold + ':b' + i,
      taperIn: 0.02, taperOut: 0.04, dry: 0.5, jitter: 0.2, smooth: true,
    });
  }
  const flecks = [
    {x: 500, y: 560, r: 2.6, a: 0.22},
    {x: 1240, y: 664, r: 1.8, a: 0.14},
    {x: 172, y: 470, r: 1.4, a: 0.1},
  ];
  for (let i = 0; i < flecks.length; i++) {
    const p = flecks[i];
    dot(g, p.x, p.y, p.r, {color: INK.nong, alpha: p.a, seed: SEED.age + ':f' + i, squash: 0.9, wet: 0.15});
  }
}

// ---------------------------------------------------------------------------
// 地线 / 岸痕 / 苔草
// ---------------------------------------------------------------------------
export function paintGround(g, groundY = GROUND_Y) {
  // 1) 主笔：干笔横线（视觉上的「岸」）
  const main = [];
  for (let x = -60; x <= PANEL_WIDTH + 60; x += 10) {
    main.push({x, y: groundY + Math.sin(x * 0.013 + 0.4) * 0.34});
  }
  stroke(g, main, {
    width: 5.6, color: INK.jiao, alpha: 0.8, seed: SEED.ground + ':main',
    taperIn: 0.01, taperOut: 0.015, dry: 0.18, jitter: 0.16, wobble: 0.5, smooth: true,
  });
  // 2) 第二笔：只压中段，让岸线有重有轻
  stroke(g, main.map((p) => ({x: p.x, y: p.y + 1.6})), {
    width: 2.0, color: INK.nong, alpha: 0.34, seed: SEED.ground + ':second',
    taperIn: 0.1, taperOut: 0.25, dry: 0.5, jitter: 0.3, smooth: true,
  });
  // 3) 兜底纸痕：严格 y = 840，零抖动（保证接缝连续）
  stroke(g, [{x: -120, y: groundY}, {x: PANEL_WIDTH + 120, y: groundY}], {
    width: 1.1, color: INK.nong, alpha: 0.3, seed: SEED.ground + ':hair',
    taperIn: 0, taperOut: 0, dry: 0, jitter: 0, wobble: 0, smooth: false,
  });
  // 4) 岸痕：地线下 6 条极淡干笔，靠缝两侧收短（低矮纹理，不越 900）
  const shore = [
    {x0: 30, x1: 360, y: 851, a: 0.26, w: 2.8},
    {x0: 396, x1: 720, y: 859, a: 0.18, w: 2.2},
    {x0: 760, x1: 1088, y: 853, a: 0.22, w: 2.6},
    {x0: 1120, x1: 1468, y: 863, a: 0.16, w: 2.0},
    {x0: 168, x1: 560, y: 874, a: 0.12, w: 1.7},
    {x0: 700, x1: 1230, y: 881, a: 0.1, w: 1.6},
  ];
  for (let i = 0; i < shore.length; i++) {
    const s = shore[i];
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      pts.push({x: s.x0 + (s.x1 - s.x0) * u, y: s.y + Math.sin(u * 7 + i) * 1.1});
    }
    stroke(g, pts, {
      width: s.w, color: INK.dan, alpha: s.a, seed: SEED.shore + ':' + i,
      taperIn: 0.08, taperOut: 0.2, dry: 0.5, jitter: 0.2, smooth: true,
    });
  }
  // 5) 倒影：石根几笔极淡竖痕
  const refl = [
    {x: 236, y0: 846, y1: 884, a: 0.1}, {x: 266, y0: 846, y1: 898, a: 0.08},
    {x: 300, y0: 846, y1: 878, a: 0.09}, {x: 336, y0: 846, y1: 890, a: 0.07},
    {x: 986, y0: 846, y1: 886, a: 0.08}, {x: 1002, y0: 846, y1: 872, a: 0.06},
  ];
  for (let i = 0; i < refl.length; i++) {
    const r = refl[i];
    stroke(g, [{x: r.x, y: r.y0}, {x: r.x - 1.2, y: (r.y0 + r.y1) / 2}, {x: r.x + 0.8, y: r.y1}], {
      width: (t) => 3.0 - t * 2.0, color: INK.dan, alpha: r.a, seed: SEED.shore + ':r' + i,
      taperIn: 0.1, taperOut: 0.6, dry: 0.5, jitter: 0.3,
    });
  }
  // 6) 贴地苔草：中段，最高 18，右缝 1380+ 不放高草
  const clumps = [
    {x: 186, y: groundY - 1, h: 14, n: 3}, {x: 356, y: groundY - 1, h: 17, n: 3},
    {x: 528, y: groundY - 1, h: 12, n: 3}, {x: 700, y: groundY - 1, h: 16, n: 4},
    {x: 898, y: groundY - 1, h: 11, n: 2}, {x: 1086, y: groundY - 1, h: 14, n: 3},
    {x: 1222, y: groundY - 1, h: 12, n: 3},
  ];
  for (let i = 0; i < clumps.length; i++) {
    const c = clumps[i];
    for (let k = 0; k < c.n; k++) {
      const lean = (k - (c.n - 1) / 2) * 0.5;
      stroke(g, [
        {x: c.x + lean * 3, y: c.y},
        {x: c.x + lean * 5 + 1.5, y: c.y - c.h * 0.62},
        {x: c.x + lean * 8 + 3, y: c.y - c.h},
      ], {
        width: (t) => 2.1 - t * 1.3, color: INK.jiao, alpha: 0.5 - k * 0.06,
        seed: SEED.grass + ':' + i + ':' + k, taperIn: 0.04, taperOut: 0.62, dry: 0.35, jitter: 0.22,
      });
    }
  }
  // 7) 水边细草（更低，贴着 840 往右倒）
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 148;
    stroke(g, [
      {x, y: groundY},
      {x: x + 9 + i, y: groundY - 3},
      {x: x + 18 + i * 2, y: groundY - 1.5},
    ], {
      width: 1.2, color: INK.nong, alpha: 0.38, seed: SEED.grass + ':edge' + i,
      taperIn: 0.1, taperOut: 0.5, dry: 0.45, jitter: 0.2,
    });
  }
}

// ---------------------------------------------------------------------------
// 丑石
// ---------------------------------------------------------------------------
export function paintRock(g) {
  const poly = ROCK.poly;
  const bb = {x: 176, y: 366, w: 268, h: 474};
  // 0) 石根潮气
  g.save();
  const halo = g.createRadialGradient(300, 838, 0, 300, 838, 140);
  halo.addColorStop(0, withAlpha(INK.nong, 0.14));
  halo.addColorStop(1, withAlpha(INK.nong, 0));
  g.fillStyle = halo;
  g.fillRect(150, 816, 320, 36);
  g.restore();

  // 1) 极淡的底：石头是纸，不是一块墨。八大山人的石面灰是「扫」出来的，
  //    不是罩染出来的——先只留一层几乎看不见的淡墨，纹理全部靠后面的横扫。
  washPoly(g, poly, {
    color: INK.zhong, alpha: 0.1, seed: SEED.rock + ':tint',
    mottleCount: 8, tide: 0.18, granulation: 0.3, direction: 1,
  });

  // 2) 石面横扫：几十笔细的干笔横擦（宽 2–5），一行一行错开。
  //    这是《鱼石图》里石头的真正质感：不是一块灰，是一根一根的笔。
  g.save();
  smoothPath(g, poly, true);
  g.clip();
  for (let row = 0; row < 17; row++) {
    const u = (row + 0.5) / 17;
    const y = 392 + u * 436;
    const count = 3 + (row % 3);
    for (let k = 0; k < count; k++) {
      const h0 = hashUnit(SEED.rock, row * 7 + k, 21);
      const len = 46 + h0 * 156;
      const right = 198 + u * 112 + (hashUnit(SEED.rock, row * 7 + k, 22) - 0.5) * 44;
      const x0 = right - len;
      const tilt = (hashUnit(SEED.rock, row * 7 + k, 23) - 0.5) * 0.16;
      const y0 = y + (hashUnit(SEED.rock, row * 7 + k, 24) - 0.5) * 18;
      stroke(g, [
        {x: x0, y: y0 - tilt * len * 0.3},
        {x: x0 + len * 0.5, y: y0 + 1.5},
        {x: x0 + len, y: y0 + tilt * len * 0.4},
      ], {
        width: (t) => 2.2 + hashUnit(SEED.rock, row * 7 + k, 25) * 3.0 - t * 0.8,
        color: h0 > 0.6 ? INK.nong : INK.zhong,
        alpha: 0.14 + hashUnit(SEED.rock, row * 7 + k, 26) * 0.3,
        seed: SEED.rock + ':sweep' + row + ':' + k,
        taperIn: 0.06, taperOut: 0.42, dry: 0.42, jitter: 0.3, smooth: true,
        press: [{t: 0, k: 1.25}, {t: 0.45, k: 0.9}, {t: 1, k: 1.1}],
      });
    }
  }
  // 2a) 宽的：几笔 14–20 的干笔横掃叠在右下，压出石头的暗面（不是渐变，是笔叠笔）
  for (let i = 0; i < 7; i++) {
    const y = 470 + i * 54 + (hashUnit(SEED.rock, i, 31) - 0.5) * 26;
    const len = 120 + hashUnit(SEED.rock, i, 32) * 96;
    const x1 = 418 - hashUnit(SEED.rock, i, 33) * 22;
    stroke(g, [
      {x: x1 - len, y: y + 4},
      {x: x1 - len * 0.42, y: y},
      {x: x1, y: y - 4},
    ], {
      width: (t) => 15 - t * 5.0, color: INK.nong,
      alpha: 0.14 + hashUnit(SEED.rock, i, 34) * 0.16,
      seed: SEED.rock + ':sweepW' + i,
      taperIn: 0.04, taperOut: 0.5, dry: 0.6, jitter: 0.32, smooth: true,
    });
  }
  // 2a2) 暗面：一块淡墨的实心（硬边 + 纸口），压住下半的右半边
  const shade = [
    {x: 420, y: 486}, {x: 434, y: 552}, {x: 422, y: 610}, {x: 428, y: 672},
    {x: 412, y: 736}, {x: 406, y: 772}, {x: 394, y: 840},
    {x: 292, y: 840}, {x: 322, y: 806}, {x: 300, y: 772}, {x: 330, y: 742},
    {x: 306, y: 710}, {x: 340, y: 676}, {x: 318, y: 644}, {x: 352, y: 610},
    {x: 328, y: 578}, {x: 356, y: 546}, {x: 340, y: 512}, {x: 366, y: 482},
  ];
  inkMass(g, shade, {
    color: INK.zhong, alpha: 0.2, seed: SEED.rock + ':shade',
    pools: 3, granulation: 0.5, voids: 3, edge: false,
    lightDir: {x: -0.9, y: -0.5}, light: 0.55,
  });
  // 暗面里的几笔重墨：把石头的「黑」压在最下角
  for (let i = 0; i < 5; i++) {
    const y = 690 + i * 30;
    stroke(g, [
      {x: 300 + i * 6, y: y + 6},
      {x: 352 + i * 8, y},
      {x: 404 + i * 5, y: y - 5},
    ], {
      width: (t) => 5.0 - t * 2.0, color: INK.nong, alpha: 0.24,
      seed: SEED.rock + ':darkAccent' + i, taperIn: 0.08, taperOut: 0.5,
      dry: 0.5, jitter: 0.3, smooth: true,
    });
  }
  // 2b) 湿墨里的纸口（飞白）：比墨块里的更细、更随机
  for (let i = 0; i < 8; i++) {
    const x = 288 + hashUnit(SEED.rock, i, 11) * 138;
    const y = 420 + hashUnit(SEED.rock, i, 12) * 390;
    stroke(g, [
      {x: x - 20, y: y + 4},
      {x: x, y: y},
      {x: x + 22, y: y - 6},
    ], {
      width: 2.4 + hashUnit(SEED.rock, i, 13) * 2.6, color: PAPER.base,
      alpha: 0.3 + hashUnit(SEED.rock, i, 14) * 0.24, seed: SEED.rock + ':wetDry' + i,
      taperIn: 0.15, taperOut: 0.6, dry: 0.65, jitter: 0.3,
    });
  }
  g.restore();
  // 3) 纸白窗口：受光的凹面与顶部的透光（窗口边是毛的，不是纸片剪的）
  for (let w = 0; w < ROCK.windows.length; w++) {
    const win = ROCK.windows[w];
    washPoly(g, win, {
      color: PAPER.base, alpha: 0.92, seed: SEED.rock + ':win' + w,
      mottleCount: 3, tide: 0.05, granulation: 0.08,
    });
    for (let k = 0; k < 3; k++) {
      const p = win[(k * 4 + w * 3) % win.length];
      stroke(g, [
        {x: p.x - 3, y: p.y - 4},
        {x: p.x + (hashUnit(SEED.rock, w * 7 + k, 5) - 0.5) * 22, y: p.y + 8},
      ], {
        width: 4.4, color: PAPER.base, alpha: 0.42, seed: SEED.rock + ':winHair' + w + k,
        taperIn: 0.05, taperOut: 0.75, dry: 0.6, jitter: 0.35,
      });
    }
    // 窗口的内缘：只在右下压一道，像被水磨出的凹口
    const n = win.length;
    const startI = Math.floor(n * 0.35);
    const span = Math.max(4, Math.round(n * 0.4));
    const loop = [];
    for (let i = 0; i <= span; i++) loop.push(win[(startI + i) % n]);
    stroke(g, loop, {
      width: 2.6, color: INK.nong, alpha: 0.18, seed: SEED.rock + ':winEdge' + w,
      taperIn: 0.1, taperOut: 0.4, dry: 0.4, jitter: 0.25,
    });
  }

  // 4) 透孔：纸白 + 右下孔壁
  const h = ROCK.hole;
  g.save();
  g.beginPath();
  g.ellipse(h.x, h.y, h.rx, h.ry, h.rot, 0, Math.PI * 2);
  g.fillStyle = PAPER.base;
  g.globalAlpha = 0.95;
  g.fill();
  g.restore();
  stroke(g, [
    {x: h.x - h.rx * 0.92, y: h.y - h.ry * 0.3},
    {x: h.x - h.rx * 0.25, y: h.y - h.ry * 0.99},
    {x: h.x + h.rx * 0.62, y: h.y - h.ry * 0.78},
    {x: h.x + h.rx * 0.97, y: h.y - h.ry * 0.02},
  ], {
    width: (t) => 6.4 - t * 2.8, color: INK.jiao, alpha: 0.86, seed: SEED.rock + ':hole-a',
    taperIn: 0.04, taperOut: 0.35, dry: 0.2, jitter: 0.2, smooth: true,
  });
  stroke(g, [
    {x: h.x + h.rx * 0.25, y: h.y + h.ry * 0.98},
    {x: h.x - h.rx * 0.62, y: h.y + h.ry * 0.7},
    {x: h.x - h.rx * 0.98, y: h.y + h.ry * 0.02},
  ], {
    width: (t) => 2.0 + t * 2.2, color: INK.nong, alpha: 0.45, seed: SEED.rock + ':hole-b',
    taperIn: 0.2, taperOut: 0.1, dry: 0.4, jitter: 0.22, smooth: true,
  });

  // 5) 轮廓：断续的重墨圈（参考《鱼石图》——石头是靠这一圈「写」出来的）
  const loop = [...poly, poly[0]];
  const runs = [[0.0, 0.1], [0.14, 0.26], [0.31, 0.43], [0.47, 0.57], [0.62, 0.72], [0.76, 0.86], [0.9, 0.98]];
  for (let i = 0; i < runs.length; i++) {
    const a0 = Math.floor(runs[i][0] * (loop.length - 1));
    const b0 = Math.ceil(runs[i][1] * (loop.length - 1));
    stroke(g, loop.slice(a0, b0 + 1), {
      width: (t) => 3.6 + (i % 3) * 1.2 - t * 0.8, color: INK.jiao, alpha: 0.98,
      seed: SEED.rock + ':edge' + i, taperIn: 0.06, taperOut: 0.34, dry: 0.34,
      jitter: 0.3, wobble: 0.55, smooth: true,
      press: [{t: 0, k: 1.2}, {t: 0.45, k: 0.8}, {t: 1, k: 1.15}],
    });
  }
  // 顶沿与右下：两处重笔（石头的「骨」）
  stroke(g, loop.slice(14, 24), {
    width: (t) => 6.6 - t * 2.6, color: INK.jiao, alpha: 0.96, seed: SEED.rock + ':topEdge',
    taperIn: 0.03, taperOut: 0.35, dry: 0.16, jitter: 0.2, smooth: true,
  });
  stroke(g, loop.slice(28, 36), {
    width: (t) => 5.8 - t * 2.2, color: INK.jiao, alpha: 0.9, seed: SEED.rock + ':rightEdge',
    taperIn: 0.1, taperOut: 0.4, dry: 0.24, jitter: 0.24, smooth: true,
  });
  // 轮廓上的纸口：四口咬进去，圈就断了（不断就成了插画的描边）
  edgeFlicks(g, poly, {
    seed: SEED.rock + ':edgeBite', paper: PAPER.base, count: 4, inward: true,
    len: 13, width: 8.0, alpha: 0.62, from: 0.08, to: 0.94,
  });

  // 6) 皴：暗面里的纸口
  for (let i = 0; i < ROCK.cunLight.length; i++) {
    stroke(g, ROCK.cunLight[i], {
      width: (t) => 4.8 - t * 2.4, color: PAPER.base,
      alpha: 0.3 + (i % 2) * 0.08, seed: SEED.rock + ':cunL' + i,
      taperIn: 0.08, taperOut: 0.6, dry: 0.55, jitter: 0.26, smooth: true,
    });
  }
  // 7) 纸白窗口里的深墨（石面转折）
  for (let i = 0; i < ROCK.cunDark.length; i++) {
    stroke(g, ROCK.cunDark[i], {
      width: (t) => 4.2 - t * 2.0, color: INK.nong,
      alpha: 0.4 + (i % 2) * 0.08, seed: SEED.rock + ':cunD' + i,
      taperIn: 0.06, taperOut: 0.6, dry: 0.4, jitter: 0.24, smooth: true,
    });
  }
  // 8) 裂纹
  stroke(g, ROCK.crack, {
    width: (t) => 3.0 - t * 1.6, color: INK.jiao, alpha: 0.42, seed: SEED.rock + ':crack',
    taperIn: 0.05, taperOut: 0.5, dry: 0.45, jitter: 0.3, smooth: false,
  });

  // 9) 点苔：石脊（最上沿，压在轮廓上）
  for (let i = 0; i < ROCK.moss.length; i++) {
    const m = ROCK.moss[i];
    dot(g, m.x, m.y, 3.0 + (i % 2) * 0.9, {
      color: INK.jiao, alpha: 0.8, seed: SEED.rockMoss + i, squash: 0.7, wet: 0.25, ring: 0.12,
    });
    if (i % 2 === 0) {
      stroke(g, [
        {x: m.x - 1, y: m.y - 2},
        {x: m.x - 3, y: m.y - 8},
        {x: m.x - 6, y: m.y - 11},
      ], {
        width: 1.4, color: INK.jiao, alpha: 0.45, seed: SEED.rockMoss + ':g' + i,
        taperIn: 0.1, taperOut: 0.7, dry: 0.5,
      });
    }
  }

  // 10) 石根压地
  stroke(g, [{x: 204, y: 838}, {x: 280, y: 842}, {x: 360, y: 839}], {
    width: (t) => 6.4 - t * 3.0, color: INK.jiao, alpha: 0.6, seed: SEED.rock + ':foot',
    taperIn: 0.04, taperOut: 0.35, dry: 0.2, jitter: 0.2, smooth: true,
  });
}
// ---------------------------------------------------------------------------
// 右下坡石
// ---------------------------------------------------------------------------
function paintLowStone(g) {
  inkMass(g, LOW_STONE.poly, {
    color: INK.zhong, alpha: 0.6, seed: SEED.rock + ':low',
    pools: 2, granulation: 0.4, voids: 1, lightDir: {x: -0.9, y: -0.4}, light: 0.5,
  });
  stroke(g, [...LOW_STONE.poly, LOW_STONE.poly[0]], {
    width: (t) => 5.6 - t * 2.2, color: INK.jiao, alpha: 0.82,
    seed: SEED.rock + ':lowEdge', closed: true, taperIn: 0, taperOut: 0, dry: 0.3, jitter: 0.2,
  });
  stroke(g, [{x: 1252, y: 806}, {x: 1260, y: 820}, {x: 1254, y: 832}], {
    width: 2.6, color: INK.jiao, alpha: 0.5, seed: SEED.rock + ':lowCun',
    taperIn: 0.1, taperOut: 0.5, dry: 0.4,
  });
  // 石上两点苔
  dot(g, 1276, 800, 2.6, {color: INK.jiao, alpha: 0.7, seed: SEED.rock + ':lowMoss0', squash: 0.75});
  dot(g, 1300, 799, 2.2, {color: INK.jiao, alpha: 0.6, seed: SEED.rock + ':lowMoss1', squash: 0.75});
  // 坡石边的三根草
  for (let i = 0; i < 3; i++) {
    stroke(g, [
      {x: 1236 + i * 4, y: 840},
      {x: 1232 + i * 5, y: 828 - i},
      {x: 1228 + i * 6, y: 818 - i * 2},
    ], {
      width: (t) => 1.8 - t, color: INK.jiao, alpha: 0.4, seed: SEED.grass + ':low' + i,
      taperIn: 0.05, taperOut: 0.6, dry: 0.35,
    });
  }
}

// ---------------------------------------------------------------------------
// 枯枝
// ---------------------------------------------------------------------------
function leafShape(g, leaf, seed) {
  const {x, y, a, len, w} = leaf;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const tip = {x: x + dx * len, y: y + dy * len};
  const l = {x: x + dx * len * 0.45 + nx * w * 0.62, y: y + dy * len * 0.45 + ny * w * 0.62};
  const r = {x: x + dx * len * 0.45 - nx * w * 0.62, y: y + dy * len * 0.45 - ny * w * 0.62};
  washPoly(g, [x, y, l, tip, r], {
    color: INK.nong, alpha: 0.35, seed, mottleCount: 2, tide: 0.14, granulation: 0.1,
  });
  inkStroke(g, [x, y, l, tip], {
    width: (t) => 3.2 - t * 2.2, color: INK.jiao, alpha: 0.8, seed: seed + ':l',
    taperIn: 0.05, taperOut: 0.45, jitter: 0.2, smooth: true,
  });
  stroke(g, [tip, r, x, y], {
    width: (t) => 1.4 + t * 0.6, color: INK.jiao, alpha: 0.34, seed: seed + ':r',
    taperIn: 0.2, taperOut: 0.1, dry: 0.45, jitter: 0.2, smooth: true,
  });
  stroke(g, [{x: x + dx * 3, y: y + dy * 3}, {x: x + dx * len * 0.82, y: y + dy * len * 0.82}], {
    width: 1.0, color: INK.nong, alpha: 0.4, seed: seed + ':v', taperIn: 0.2, taperOut: 0.4, dry: 0.4,
  });
}

export function paintBranch(g) {
  const main = BRANCH.main;
  // 枯枝：一笔按下、提、再按——粗细差拉大（根 20、梢 4），才不是一根铁丝
  stroke(g, main, {
    width: (t) => 20.0 - t * 15.0, color: INK.jiao, alpha: 0.94, seed: SEED.branch + ':main',
    taperIn: 0.02, taperOut: 0.42, dry: 0.2, jitter: 0.2, wobble: 1.1,
    press: [{t: 0, k: 1.35}, {t: 0.14, k: 0.72}, {t: 0.3, k: 1.2}, {t: 0.52, k: 0.66}, {t: 0.7, k: 1.2}, {t: 1, k: 0.62}],
    smooth: true,
  });
  // 枝背的纸口：两道枯笔，把圆柱读出来
  for (let i = 0; i < 2; i++) {
    const seg = main.slice(1 + i * 4, 6 + i * 4);
    if (seg.length > 2) {
      flyingWhite(g, seg.map((p) => ({x: p.x, y: p.y - 3 - i})), {
        width: 4.2 - i * 1.2, color: PAPER.base, alpha: 0.26,
        seed: SEED.branch + ':mainGap' + i, taperIn: 0.1, taperOut: 0.6, jitter: 0.3,
      });
    }
  }
  // 起笔的一小段重墨
  inkStroke(g, main.slice(0, 4), {
    width: (t) => 5.0 - t * 3.0, color: INK.jiao, alpha: 0.4,
    seed: SEED.branch + ':main2', taperIn: 0.05, taperOut: 0.5, jitter: 0.2, smooth: true,
  });
  // 节
  for (let i = 0; i < 3; i++) {
    const p = main[2 + i * 3];
    dot(g, p.x, p.y, 2.8, {color: INK.jiao, alpha: 0.6, seed: SEED.branch + ':node' + i, squash: 0.8, wet: 0.2});
  }
  // 小枝
  for (let i = 0; i < BRANCH.twigs.length; i++) {
    inkStroke(g, BRANCH.twigs[i], {
      width: (t) => 3.4 - t * 2.6, color: INK.jiao, alpha: 0.8,
      seed: SEED.branch + ':twig' + i, taperIn: 0.04, taperOut: 0.65, jitter: 0.24, smooth: true,
    });
  }
  // 枝梢小叶
  for (let i = 0; i < BRANCH.leaves.length; i++) {
    leafShape(g, BRANCH.leaves[i], SEED.branchLeaf + ':' + i);
  }
  // 枝苔
  for (let i = 0; i < 4; i++) {
    const p = [{x: 62, y: 262}, {x: 184, y: 222}, {x: 380, y: 214}, {x: 502, y: 240}][i];
    dot(g, p.x, p.y, 2.0, {color: INK.jiao, alpha: 0.55, seed: SEED.branch + ':moss' + i, squash: 0.75, wet: 0.2});
  }
}

// ---------------------------------------------------------------------------
// 静态版面总装（离屏缓存与 mock 直画共用这一个函数）
// ---------------------------------------------------------------------------
export function paintStatic(g) {
  paintPaper(g);
  paintAge(g);
  paintGround(g, LAYOUT.groundY);
  paintLowStone(g);
  paintRock(g);
  paintBranch(g);
}

export default {paintStatic, paintPaper, paintAge, paintGround, paintRock, paintBranch, PAPER_SPEC};
