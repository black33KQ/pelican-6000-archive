// S08 · 莫卧儿细密画 —— 色板、版面常量与固定种子。
//
// 全块只有这一处定义颜色与坐标：border / garden / terrace / plate / court / rider
// 都从这里取。颜色是"矿物平涂"的色，没有渐变、没有发光；层次靠墨线与金线分。
// 纯常量，无时间、无随机、无画布状态。

/** 版面（版块本地单位，1500×1000，地线 840）。 */
export const L = Object.freeze({
  w: 1500,
  h: 1000,
  ground: 840,

  // 泥金花卉边框（hashiya）：顶栏 + 左右"嵌金理石围墙" + 下缘理石栏墙
  topBand: 86,
  sideW: 54,
  wallBottom: 806,

  // 花园
  skyBottom: 340,
  treeBandTop: 300,
  gardenTop: 430,
  gardenBottom: 800,
  balustTop: 756,
  balustBottom: 800,

  // 前景露台
  terraceTop: 800,
  terraceStep: 930,
  parapetBottom: 1000,

  // 中央水渠 / 方池
  channel: {x0: 764, x1: 816},
  tank: {x0: 716, x1: 864, y0: 662, y1: 774},
  chadar: {y0: 470, y1: 520},

  // 三开间凉亭（baradari）
  pavilion: {
    x0: 560,
    x1: 1000,
    plinth: 430,
    floor: 392,
    spring: 322,
    apex: 268,
    entab: 252,
    cornice: 236,
    chhatriTop: 176,
    chhatriDome: 206,
  },

  // 几何花坛（parterre）
  parterreLeft: {x0: 176, x1: 736, y0: 470, y1: 700},
  parterreRight: {x0: 844, x1: 1324, y0: 470, y1: 700},
  // 花坛与栏墙之间的横径：宾客就站在这条路上
  frontPath: {y0: 700, y1: 756},
});

/** 墨线四档（等宽，细密画的"极细描边"）。 */
export const LINE = Object.freeze({hair: 0.7, fine: 1.0, mid: 1.4, bold: 2.2});

export const C = Object.freeze({
  ink: '#2A211A',
  inkSoft: '#4C3B29',
  inkPale: '#6E5A42',

  page: '#F4E8CE',
  sky0: '#FBF1D8',
  sky1: '#F1DFB6',
  cloud: '#FDF7E6',

  lapis: '#1C3E86',
  lapisD: '#122A5E',
  lapisL: '#3A63AE',
  lapisPale: '#6E8FC8',

  verm: '#B5322A',
  vermD: '#8A231D',
  vermL: '#D4553F',

  peacock: '#1A6E63',
  peacockL: '#2E8C7A',
  peacockD: '#11493F',

  gold: '#C9A227',
  goldL: '#E9CB70',
  goldPale: '#F4E3AE',
  goldD: '#8E6B18',
  goldDeep: '#6B4F10',

  ivory: '#FBF3DF',
  ivory2: '#F6EDD8',
  ivory3: '#EFE2C4',

  marble: '#F3EEE0',
  marbleS: '#DFD6C1',
  marbleD: '#C6BAA0',
  marbleSh: '#AC9F85',

  soil: '#A9603F',
  soilD: '#7C4630',
  soilL: '#C07950',

  leaf: '#2C5230',
  leafL: '#3F6E3B',
  leafD: '#1C3822',
  leafB: '#4E7F46',
  cypress: '#204A33',
  cypressL: '#2F6444',

  blossom: '#E8A0A8',
  blossomD: '#C97788',
  blossomW: '#FBE9E4',

  water: '#A9C6CE',
  waterD: '#7DA2B0',
  waterL: '#D8E6E4',

  skin: '#C98B5E',
  skinL: '#DCA477',
  skinD: '#A66B44',

  rose: '#E9A184',
  roseD: '#C97F63',
  roseL: '#F6C9B0',

  white: '#FFFFFF',
});

/** 固定种子：每处纹样一个，消费顺序固定，绝不与时间/帧号混合。 */
export const SEED = Object.freeze({
  border: 's08/hashiya',
  borderTop: 's08/hashiya/top',
  cartouche: 's08/cartouche',
  wall: 's08/wall',
  sky: 's08/sky',
  trees: 's08/trees',
  pavilion: 's08/pavilion',
  garden: 's08/garden',
  parterre: 's08/parterre',
  flowers: 's08/flowers',
  water: 's08/water',
  terrace: 's08/terrace',
  parapet: 's08/parapet',
  court: 's08/court',
  rider: 's08/rider',
  petals: 's08/petals',
  birds: 's08/birds',
});

/** 文字：只有这一串，只有这一处。 */
export const TITLE = Object.freeze({
  text: '莫卧儿细密画',
  size: 34,
  font: '700 34px "Noto Serif SC", "Source Han Serif SC", "STSong", serif',
});
