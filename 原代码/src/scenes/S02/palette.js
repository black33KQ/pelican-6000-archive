// S02 · 埃及壁画 —— 色盘、版式与种子
//
// 只用五种矿石粉彩 + 石灰白 + 碳黑：埃及蓝、孔雀石绿、雌黄、赭石红、金。
// 所有颜色都调低一档饱和度（矿彩是研磨的粉，不是屏幕荧光），并统一压一层
// 灰泥的暖（见 plaster.js 的 ageWash）。
//
// 版式（panel units，原点左上，y 向下）：
//   0–12    星带        12–58   kheker 棕榈檐饰      58–74   三色块状饰带
//   90–300  象形文字栏   300–316 饰带              316–840  主画幅
//   840–858 地线        858–876 尼罗河水纹         876–892  饰带
//   892–1000 dado
//
// 铁律：本文件只有冻结常量，不含时间、随机、DOM。

// ---------------------------------------------------------------------------
// 矿彩
// ---------------------------------------------------------------------------
export const C = Object.freeze({
  // 石灰石 / 石膏
  plaster: '#E7DCC2',
  plasterLit: '#F3E9D4',
  plasterPale: '#F8F0DD',
  plasterMid: '#DED2B6',
  plasterShade: '#CDBE9E',
  mud: '#B99C74',
  mudDeep: '#96774F',
  mudRim: '#D7BE96',

  // 碳黑：一切轮廓
  ink: '#211F19',
  inkSoft: '#3C362B',
  inkFaint: '#5A5344',

  // 赭石红（地线、男肤、轮圈、红线稿）
  red: '#A6492E',
  redDeep: '#7C3020',
  redLight: '#BE6244',
  redPale: '#D08A6C',
  redLine: '#B04A32', // 画师红线

  // 埃及蓝
  blue: '#2F5F82',
  blueDeep: '#22475F',
  blueLight: '#5C89A4',
  bluePale: '#9FB8C4',
  blueInk: '#1D3A4E',

  // 孔雀石绿
  green: '#4E7C5A',
  greenLight: '#7FA37C',
  greenDeep: '#39603F',

  // 雌黄 / 金
  yellow: '#D8A63A',
  yellowLight: '#EBC65F',
  gold: '#C6A24E',
  goldLight: '#E4C87A',
  goldDeep: '#99762F',

  // 石灰白 / 亚麻
  white: '#F2E9D2',
  linen: '#EFE4CA',
  linenShade: '#DCCFB0',

  // 肤色（埃及画法：男赭红，女淡黄）
  skinM: '#A75E3C',
  skinMDeep: '#83452A',
  skinF: '#D9A96A',
  skinFDeep: '#B98A4F',

  // 喉囊 / 喙
  pouch: '#E0A98C',
  pouchDeep: '#C57F60',
  beak: '#D8A63A',
  beakDeep: '#B4822A',
});

export const INK_W = Object.freeze({
  hair: 2.6, // 主轮廓
  mid: 1.7,
  fine: 1.0,
  hairline: 0.7,
});

// ---------------------------------------------------------------------------
// 版式
// ---------------------------------------------------------------------------
export const PANEL = 1500;
export const HEIGHT = 1000;
export const GROUND = 840;

export const BAND = Object.freeze({
  starTop: 0,
  starBot: 12,
  khekerTop: 12,
  khekerBot: 58,
  borderTop: 58,
  borderBot: 74,
  glyphTop: 90,
  glyphBot: 300,
  midBorderTop: 300,
  midBorderBot: 316,
  fieldTop: 316,
  fieldBot: GROUND,
  baseTop: GROUND,
  baseBot: 858,
  waterBot: 876,
  dadoTop: 892,
  dadoBot: HEIGHT,
});

export const X = Object.freeze({
  tree: 150,
  treeSpan: [40, 292],
  geese: [286, 328, 370],
  clappers: [424, 492],
  harp: [520, 612],
  fanL: 556,
  fanR: 946,
  heroBox: [648, 906], // 18 格人身规范框
  heroCenter: 777,
  table: [1008, 1152],
  god: 1190,
  frontier: 1236, // 粉线：颜料到此为止
  study: [1248, 1340],
  paletteSketch: [1348, 1392],
});

export const CART = Object.freeze({
  x: 780,
  top: 150,
  bot: 292,
  rx: 54,
  letter: 30,
  step: 34,
  wing: {x: 780, y: 118, half: 110},
});

// ---------------------------------------------------------------------------
// 字体：Noto Serif SC（SIL OFL 1.1，本机 C:\Windows\Fonts\NotoSerifSC-VF.ttf）。
// 只在渲染时引用系统字体，不复制、不嵌入、不分发字体文件。
// ---------------------------------------------------------------------------
export const FONT_ZH = '"Noto Serif SC", "Source Han Serif SC", "STSong", serif';
export const TITLE_ZH = '埃及壁画';

// ---------------------------------------------------------------------------
// 种子（全部固定字符串；同一字符串永远同一图案）
// ---------------------------------------------------------------------------
export const SEED = Object.freeze({
  wall: 's02:egypt:wall',
  mottle: 's02:egypt:mottle',
  chip: 's02:egypt:chip',
  crack: 's02:egypt:crack',
  speck: 's02:egypt:speck',
  glyph: 's02:egypt:glyph',
  tree: 's02:egypt:sycamore',
  table: 's02:egypt:table',
  study: 's02:egypt:study',
  dust: 's02:egypt:dust',
  face: 's02:egypt:face',
});

// ---------------------------------------------------------------------------
// 拍点 / 定格
// ---------------------------------------------------------------------------
export const BEATS = Object.freeze({
  bar: 2.0,
  total: 8.0,
  freeze: 4.0, // freezeLocalT：第 3 小节强拍
  clockIn: 3.74, // 壁画时钟开始减速
  clockHold: 4.0, // 完全停住
  clockOut: 4.52, // 恢复原速
  turnStart: 3.4, // 所有人物转头看鹈鹕（用原始 localT，卡在 4.0 完成）
  turnEnd: 4.0,
  turnRelease: 5.2,
  blink: 6.0, // 画出来的眼睛眨一下
});

const CLOCK_W = 0.26; // 减速/加速的缓动宽度
const CLOCK_HOLD = 0.26; // 真正静止的时长（4.00–4.26）
const CLOCK_A = BEATS.clockIn; // 3.74
const CLOCK_B = CLOCK_A + 2 * CLOCK_W + CLOCK_HOLD; // 4.52
const CLOCK_SKIP = CLOCK_W + CLOCK_HOLD; // 0.52

/**
 * 壁画自己的时钟：所有“画里的人/物”的循环动作（扇、烟、拨弦、拍手、尾、圣蛇）
 * 都走这个时钟。4.00 s 整点停住，停 0.26 s，再用 0.26 s 缓缓恢复；进出的速率
 * 都是 C¹（smoothstep），所以不会出现一帧突变。
 *
 * 关键：它只影响壁画里的动作，不影响骑手（骑手用原始 localT 与 F1 轨道）。
 */
export function wallClock(localT) {
  const t = localT < -2 ? -2 : localT > 10 ? 10 : localT;
  if (t <= CLOCK_A) return t;
  if (t >= CLOCK_B) return t - CLOCK_SKIP;
  if (t < CLOCK_A + CLOCK_W) {
    const u = (t - CLOCK_A) / CLOCK_W;
    return CLOCK_A + CLOCK_W * (u - u * u * u + (u * u * u * u) / 2);
  }
  if (t < CLOCK_A + CLOCK_W + CLOCK_HOLD) return CLOCK_A + CLOCK_W / 2;
  const u = (t - CLOCK_A - CLOCK_W - CLOCK_HOLD) / CLOCK_W;
  const k = u < 0 ? 0 : u > 1 ? 1 : u;
  return CLOCK_A + CLOCK_W / 2 + CLOCK_W * (k * k * k - (k * k * k * k) / 2);
}

/** 转头权重：3.40 s 开始，4.00 s 完成，5.20 s 开始回位，5.80 s 完全复原。 */
export function turnWeight(localT) {
  const up = smooth01((localT - BEATS.turnStart) / (BEATS.turnEnd - BEATS.turnStart));
  const down = smooth01((localT - BEATS.turnRelease) / 0.6);
  return up * (1 - down);
}

/** 0..1 的 smoothstep（两端导数为 0）。 */
export function smooth01(x) {
  const t = x < 0 ? 0 : x > 1 ? 1 : x;
  return t * t * (3 - 2 * t);
}

/** 0..1 的窗口：两侧各 smooth 过渡。 */
export function window01(x, a, b, fade = 0.3) {
  if (x <= a || x >= b) return 0;
  return smooth01((x - a) / fade) * smooth01((b - x) / fade);
}

/** 高斯驼峰，峰值 1。 */
export function hump(x, c, w) {
  const d = (x - c) / w;
  return Math.exp(-d * d);
}
