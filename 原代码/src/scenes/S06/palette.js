// S06 · 清明上河图 / Qingming Riverside — 色盘、题跋坐标、拍点、固定种子。
//
// 纯数据 + 纯常量：不读时间、不读随机、不碰 DOM。
//
// 与 S05 的分工（两块都是水墨，必须一眼可分）：
//   S05 = 绢本单色山水，五阶墨为主，赭石/花青只是点缀，明度上重下轻；
//   S06 = 绢本淡彩界画，铁线界尺 + 平涂矿物色，明度上轻下重，密度高一个量级。
import {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT} from '../../kit/constants.js';

export {GROUND_Y, PANEL_WIDTH, PANEL_HEIGHT};

/** 绢本：清明上河图更"熟"更暖的旧绢。 */
export const SILK = Object.freeze({
  tone: '#E7D6B2',
  bright: '#F3E9CC',
  warm: '#EEDFBB',
  edge: '#C9AE7C',
  deep: '#B69A66',
  shade: '#D8C59C',
});

/** 五阶墨（F5 口径）。界画主结构线用 zhong/nong，焦墨只给最近的一层。 */
export const INK = Object.freeze({
  jiao: '#0A0807',
  nong: '#17120F',
  zhong: '#2E251D',
  dan: '#6B5C4A',
  qing: '#A89A85',
  paper: '#F6F1E6',
});

/**
 * 矿物色。每色只承担一件事，避免画面变花：
 *   赭石 = 木构/桥/船板   花青 = 水/瓦/布棚   石绿 = 柳/春草
 *   朱砂 = 旗边/灯笼/项圈/喉囊   白粉 = 粉墙/鹈鹕/帆   泥金 = 轮毂/箱扣（只在近处）
 */
export const MIN = Object.freeze({
  zhe: '#A85C33',
  zheLight: '#C08154',
  zheDeep: '#7E3F22',
  hua: '#2F5D6B',
  huaLight: '#5E8A96',
  huaDeep: '#1F4450',
  shiLv: '#4E7A63',
  shiLvLight: '#7FA189',
  zhu: '#B23327',
  zhuDeep: '#8C1F16',
  jin: '#C8A24A',
  jinLight: '#E0C377',
  bai: '#F6F1E6',
  yan: '#9C3457',
  luo: '#33465C',
  moHuang: '#8A7448',
  teng: '#D2A02A',
});

/**
 * 时代文字：右上角绢地题跋「清明上河图」。
 *
 * 不是字框、不是标题卡：竖排五字、字 38 单位（1080p ≈ 35.7 px，> 20 单位下限），
 * 两遍落墨（0.86 + 0.08 渗墨），下端一方 16 单位白文小印「印」。
 * 位置在 x 1346–1390 / y 122–356；上方是最亮的绢地天光，下方是 470 才起的城楼屋脊。
 *
 * 英文名 / 年代 / 图版号不进画面，只留在场景元数据里（CONTRACT-F4 §2）。
 */
export const TITLE = Object.freeze({
  colophon: {x: 1348, top: 124, size: 38, step: 46},
  seal: {x: 1338, y: 354, size: 18, chars: '印', mode: 'bai'},
  textZh: '清明上河图',
  textEn: 'Qingming Riverside',
  textEraZh: '约 1100',
  textEraEn: 'c. 1100 CE',
  // Noto Serif SC（SIL OFL 1.1，本机已安装；只在本机渲染，不随项目分发）。
  fontZh: '"Noto Serif SC", "Source Han Serif SC", "STSong", "KaiTi", serif',
  fontLatin: '"Noto Serif SC", "Source Han Serif SC", STSong, Georgia, serif',
  fontSans: '"Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
});

/**
 * 拍点（localT，秒）。四小节：0–2 上桥、2–4 爬坡/围观、4–6 桥顶/下坡、6–8 收束。
 * 全部动画由这些常数驱动，避免魔法数散落。
 */
export const BEATS = Object.freeze({
  entry: 0.0,
  foot: 1.32,        // 前轮上桥
  bell: 2.3,         // 车铃
  donkey: 2.42,      // 驴惊
  jars: 2.55,        // 酒坛滑落
  goose: 2.6,        // 白鹅惊飞
  turn: 2.0,         // 回头潮从桥坡开始
  freeze: 4.0,       // 拱顶 / freezeLocalT
  donkeyDown: 4.1,
  jarsKick: 4.3,
  gooseLand: 5.4,
  boatThrough: 5.1,
  settle: 6.6,
  mastHigh: 0.3,
  mastLow: 2.9,
});

/** 固定种子。每层、每个部件各一支，互不挪用（F5 §3.3）。 */
export const SEED = Object.freeze({
  silk: 'S06/silk/v3',
  sky: 'S06/sky/v3',
  city: 'S06/city/v3',
  far: 'S06/far/v3',
  water: 'S06/water/v3',
  boats: 'S06/boats/v3',
  bridge: 'S06/bridge/v3',
  crowd: 'S06/crowd/v3',
  street: 'S06/street/v3',
  houses: 'S06/houses/v3',
  tiles: 'S06/tiles/v3',
  lattice: 'S06/lattice/v3',
  willow: 'S06/willow/v3',
  reeds: 'S06/reeds/v3',
  banner: 'S06/banner/v3',
  title: 'S06/title/v3',
  rider: 'S06/rider/v3',
  goose: 'S06/goose/v3',
  donkey: 'S06/donkey/v3',
  edge: 'S06/edge/v3',
  dust: 'S06/dust/v3',
});

export default {SILK, INK, MIN, TITLE, BEATS, SEED};
