// S04 · 唐代白描 —— 纸、墨、种子、题字与风场。
//
// 白描的规矩：一张纸、一支笔、四级墨，别的一概没有。
// 所以这个模块里没有任何矿物色、没有朱砂印泥、没有渐变阴影；连"黑"都不用纯 #000，
// 而是沿用 F5 Ink Kit 的五阶暖墨（焦/浓/重/淡/清），这样叠在白描的留白上不会发死。
//
// 与相邻版块的分工：S03 汉画像石拓片是满版乌金（黑底白线），S05 宋代山水是绢本设色
// （暖褐、赭石、花青）。S04 只能是"近白的纸 + 纯墨线"，缩略图里一眼分得开。
import {INK_FIVE} from '../../kit/ink/palette.js';
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';

/** 生宣：底色是暖白，最亮处是留白，最旧处只是纸的"旧气"，不是阴影。 */
export const PAPER = Object.freeze({
  kind: 'shengXuan',
  seed: 's04:tang-baimiao:paper',
  tone: '#F4EEE0',
  bright: '#FBF7EC',
  edge: '#EDE4D2',
  shadow: '#E3D8C4',
});

/** 四级墨（第五阶"清墨"只用于最远的水波与土坡）。 */
export const INK = Object.freeze({
  jiao: INK_FIVE.jiao.hex,   // 焦墨：主线、鹈鹕轮廓、幡字
  nong: INK_FIVE.nong.hex,   // 浓墨：近景人物、实心发髻/幞头
  zhong: INK_FIVE.zhong.hex, // 重墨：中景（竹、阙、仙鹤）
  dan: INK_FIVE.dan.hex,     // 淡墨：土坡、水波、衣纹内线
  qing: INK_FIVE.qing.hex,   // 清墨：最远的空气感
});

/** 一物一种子：绝不让两条随机流互相污染，换顺序渲染也逐像素一致。 */
export const SEED = Object.freeze({
  paper: 's04:paper',
  ground: 's04:ground',
  soil: 's04:soil',
  grass: 's04:grass',
  water: 's04:water',
  rock: 's04:rock',
  bamboo: 's04:bamboo',
  leaf: 's04:leaf',
  que: 's04:que',
  cloud: 's04:cloud',
  crane: 's04:crane',
  ladies: 's04:ladies',
  sash: 's04:sash',
  folds: 's04:folds',
  hair: 's04:hair',
  fan: 's04:fan',
  banner: 's04:banner',
  bannerCloth: 's04:banner-cloth',
  title: 's04:title',
  rider: 's04:rider',
  riderLine: 's04:rider-line',
  ribbon: 's04:ribbon',
  pouch: 's04:pouch',
  bell: 's04:bell',
});

/**
 * 题字：全块唯一的四个字，写在右端长幡的幡身上（见 banner.js）。
 * 字体只用本机系统楷体（Windows simkai.ttf / KaiTi，回退 STKaiti、Kaiti SC、
 * Noto Serif SC），不打包、不嵌入、不再分发字体文件；许可说明见
 * brief/scenes/S04-design.md §7 与 THIRD_PARTY_NOTICES.md。
 */
export const TITLE = Object.freeze({
  textZh: '唐代白描',
  font: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif SC", serif',
  size: 52,
  tracking: 6,
  fill: INK.jiao,
});

/**
 * 阵风：本块唯一"物理"。全部是 localT 与 localX 的解析函数，不做跨帧积分。
 *
 * 时间轴（localT，秒）：
 *   0.00–1.62  环境风（AMBIENT），仕女端立、扇不摇
 *   1.62–3.17  前哨风升起（rise）
 *   3.17–4.02  满风平台：喉囊最鼓、帛最直、转头波到最右（freeze=4.0 落在这里）
 *   4.02–5.57  风衰（fall）
 *   5.57–8.00  回到环境风，准备过框
 *
 * 空间传播：风锋自左向右 0.5 s 扫过全幅（`LAG`），所以右边的幡比左边的竹晚半拍。
 */
export const WIND = Object.freeze({
  ambient: 0.2,
  peak: 1.0,
  riseStart: 1.62,
  riseLen: 1.55,
  fallStart: 4.02,
  fallLen: 1.55,
  lagSeconds: 0.5,
});

/** 卡拍点（全部落在拍上：1 拍 = 0.5 s，强拍在 0/2/4/6）。 */
export const BEATS = Object.freeze({
  freeze: 4.0,        // freezeLocalT：第 3 小节强拍
  gustFull: 3.17,     // 满风
  pouchFull: 3.4,     // 喉囊到满（弱起末，为 4.0 的定格蓄势）
  turnFirst: 3.5,     // 第一位仕女转头
  turnStep: 0.16,     // 转头波每位间隔
  fanUp: 3.62,        // 最靠中的仕女举扇遮面
  fanDown: 5.0,       // 放扇
  craneVeer: 3.2,     // 仙鹤察觉、侧身
  settle: 5.57,       // 风归环境值
});

/** 节奏用的标准量：地线、画幅。 */
export const PANEL = Object.freeze({width: PANEL_WIDTH, height: 1000, groundY: GROUND_Y});

/**
 * overrides 的取值（brief/scenes/S04-design.md §5）：
 *   bar2SpeedFactor 1.08 —— 阵风推着走，比标准速度快 8%，仍在 [0,2] 内且远大于 0.88；
 *     （曾用 1.14：F4-21 的 speedAt(tCross+1e-6) 残差 1.06e-9 会超差，故降到 1.08，残差 6.0e-10。）
 *   groundYAt 平直 840 —— 左右 120 单位严格恒等、斜率 0；
 *   cameraAt 极轻中段推镜 —— 接缝区权重由舞台归零。
 */
export const OVERRIDES = Object.freeze({
  bar2SpeedFactor: 1.08,
  cameraZoom: 0.018,
  cameraShiftX: -16,
  cameraShiftY: -6,
  cameraIn: 2.6,
  cameraFull: 3.3,
  cameraOut: 4.6,
  cameraEnd: 5.6,
});

export default {PAPER, INK, SEED, TITLE, WIND, BEATS, PANEL, OVERRIDES};