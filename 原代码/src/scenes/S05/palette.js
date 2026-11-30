// S05 · 宋代山水 — 色盘、题跋、拍点与固定种子（3:2 / 8 s 基线）。
//
// 纯数据，不读时间、不读随机、不碰 DOM。所有绘制模块共用这一份口径，
// 保证山、水、树、骑手、题跋用的是同一套墨与同一条地线。
import {GROUND_Y, PANEL_WIDTH} from '../../kit/constants.js';

export {GROUND_Y, PANEL_WIDTH};

/** 绢本：北宋绢底色偏暖；提亮到接近熟宣，避免整幅压暗。 */
export const SILK = Object.freeze({
  tone: '#E0CFAC',
  bright: '#EFE4C8',
  warm: '#EADCB9',
  edge: '#C6AC7D',
  deep: '#B89A6B',
});

/** 五阶墨 + 纸白。 */
export const INK = Object.freeze({
  jiao: '#0A0807',
  nong: '#17120F',
  zhong: '#2E251D',
  dan: '#6B5C4A',
  qing: '#A89A85',
  paper: '#F6F1E6',
});

/** 矿物色：赭石做暖、花青/螺青做冷、朱砂只给印与喉囊。 */
export const MIN = Object.freeze({
  zhe: '#A85C33',
  zheDeep: '#7E3F22',
  zheLight: '#C08154',
  hua: '#2F5D6B',
  luo: '#33465C',
  shiLv: '#4E7A63',
  shiQing: '#3E5F7A',
  zhu: '#B23327',
  zhuDeep: '#8C1F16',
  jin: '#C8A24A',
});

/**
 * 题跋：左上留白处竖排四字。x 落在 120 单位接缝区之外，
 * y 在天空/远山之间，不压主峰、不压骑手（骑手头顶约 y=430）。
 * 1 单位 ≈ 0.9396 px @1080p；40 单位 ≈ 37.6 px，F4-03 的 20 单位下限之上。
 */
export const TITLE = Object.freeze({
  col: {x: 196, y: 116, size: 40, step: 50, text: '宋代山水'},
  seal: {x: 179, y: 338, size: 34, chars: '山', mode: 'zhu', rotate: -0.028},
  cornerSeal: {x: 1358, y: 936, size: 28, chars: '水', mode: 'bai', rotate: 0.032},
  textZh: '宋代山水',
  textEn: 'Song Dynasty Landscape',
  textEraZh: '约公元1000年',
  textEraEn: 'c. 1000 CE',
  // 本机系统字体：KaiTi（simkai.ttf）/ STKaiti（STKAITI.TTF）；缺失时回退 OFL 的 Noto Serif SC。
  fontZh: '"KaiTi", "STKaiti", "Noto Serif SC", "Source Han Serif SC", "STSong", serif',
  fontLatin: '"Noto Serif SC", "Source Han Serif SC", "STSong", Georgia, serif',
  fontSans: '"Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
});

/**
 * 拍点（localT，秒）。四小节：
 *   0–2 立境 / 2–4 上桥与车铃 / 4–6 强拍定格 / 6–8 下桥与出缝。
 */
export const BEATS = Object.freeze({
  cameraIn: 1.5,
  cameraFull: 2.6,
  cameraOut: 5.2,
  cameraEnd: 6.6,
  bell: 3.86,
  birds: 3.95,
  handUp: 3.90,
  fish: 4.05,
  handDown: 5.35,
  freeze: 4.0,
  settle: 6.4,
});

/** 固定种子：每层、每部件各一支，互不挪用。 */
export const SEED = Object.freeze({
  silk: 'S05/3x2/silk/v1',
  farA: 'S05/3x2/far/a',
  farB: 'S05/3x2/far/b',
  farC: 'S05/3x2/far/c',
  peak: 'S05/3x2/peak/v1',
  peakCun: 'S05/3x2/peak/cun',
  peakMoss: 'S05/3x2/peak/moss',
  shoulderL: 'S05/3x2/shoulder/l',
  shoulderR: 'S05/3x2/shoulder/r',
  mid: 'S05/3x2/mid/v1',
  mist: 'S05/3x2/mist/v1',
  fall: 'S05/3x2/fall/v1',
  pool: 'S05/3x2/pool/v1',
  road: 'S05/3x2/road/v1',
  bridge: 'S05/3x2/bridge/v1',
  pineL: 'S05/3x2/pine/l',
  pineR: 'S05/3x2/pine/r',
  pineFar: 'S05/3x2/pine/far',
  temple: 'S05/3x2/temple/v1',
  path: 'S05/3x2/path/v1',
  figures: 'S05/3x2/figures/v1',
  traveler: 'S05/3x2/traveler/v1',
  mule: 'S05/3x2/mule/v1',
  birds: 'S05/3x2/birds/v1',
  fish: 'S05/3x2/fish/v1',
  clouds: 'S05/3x2/clouds/v1',
  title: 'S05/3x2/title/v1',
  rider: 'S05/3x2/rider/v1',
  edge: 'S05/3x2/edge/v1',
});

export default {SILK, INK, MIN, TITLE, BEATS, SEED};
