// Intro · 序章 / 图一 鹈鹕骑行图（摹本） —— 阶段 4 正式美术（世界槽位 0）。
//
// 全片是一本伪造的艺术史专著《鹈鹕骑行艺术通史》（石鹭书局 · 第一卷）的扉页：
// 帘纹纸、书眉、书名、朱印、两条活字压印的引文、图注/脚注/出版行，以及
// 下半页一幅铜版线刻的山水横披。插图里的鹈鹕骑手——"图一"——在第 1 小节强拍后
// 被一层层手工着色、在第 2 小节强拍上醒来，t=5.0 s 骑出纸页跨入 S01 撒哈拉岩画。
//
// 契约：brief/CONTRACT-F4.md §2 冻结的 9 个导出成员。一换一：只改本目录，
// 不 import 其他版块，不改 src/scenes/kit/**、registry.js、track.js、film.js。
//
// 四个 overrides：
//   bar2SpeedFactor 1      Intro 自带 0 → V_STD 的起步曲线（框架冻结），不需要中段变速
//   quantizeFps     null   纸与铜版是连续的，抽帧会像卡顿
//   groundYAt       恒 840  全幅平路，接缝区天然严格 840 / 斜率 0
//   cameraAt        450 → 0 开场把第 0 幅居中，4.2 s 前 C¹ 归零（F4-21 的精确断言）
import {
  GROUND_Y, INTRO_CAM_OFFSET, INTRO_CAM_RELEASE_T,
} from '../../kit/constants.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';
import {clamp01, smoothstep01} from './mathx.js';

/** Intro 镜头：t=0 恰好 450，4.2 s 恰好 0（F4-21 直接读这两个精确值）。 */
function cameraAt(localT) {
  const k = 1 - smoothstep01(clamp01(localT / INTRO_CAM_RELEASE_T));
  return {zoom: 1, offsetX: INTRO_CAM_OFFSET * k, offsetY: 0};
}

function groundYAt() {
  return GROUND_Y;
}

export const meta = Object.freeze({
  id: 'Intro',
  slot: 0,
  indexLabel: '00',
  titleZh: '鹈鹕骑行图',
  titleEn: 'Figure I · The Pelican Rides',
  eraZh: '序章 · 图一',
  eraEn: 'Frontispiece',
  eraText: '序章 · 图一 · Frontispiece',
  freezeLocalT: 2,
  accent: '#A8442B',
  bar2SpeedFactor: 1,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 'intro-frontispiece-v1-3x2-5s',
});

const scene = {
  // ---- 冻结接口（CONTRACT-F4 §2）----
  id: 'Intro',
  slot: 0,
  titleZh: meta.titleZh,
  titleEn: meta.titleEn,
  eraText: meta.eraText,
  freezeLocalT: 2,
  overrides: Object.freeze({
    bar2SpeedFactor: 1,
    quantizeFps: null,
    groundYAt,
    cameraAt,
  }),
  drawBackground,
  drawRider,
  drawForeground,

  // ---- 可选附加字段 ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  panelKind: 'intro',
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
  groundFallback: GROUND_Y,
};

export default Object.freeze(scene);
