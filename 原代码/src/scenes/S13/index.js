// S13 · 呐喊 / The Scream —— stage-2 art（3:2 / 8 s）
//
// World slot 13，全局 t = 101.0–109.0 s（4 小节 / 16 拍）。左缝 101（S12 星月夜），
// 右缝 109（S14 诺斯费拉图）。1500×1000、PITCH 1510、GROUND_Y 840、SEAM 120。
//
// 本版块的做法（s13-scream-expressionist-v1）：
//   * 血红/橘红/硫黄的撕裂天空由 14 条逐帧流体长带 + 两个等相位漩涡构成，
//     相位同时吃 localT 与车轮 dist；
//   * 深靛紫峡湾用反向短笔与横向碎反射，汽船/白帆/远镇压住远景；
//   * 斜向木桥栏是背景透视（不是道路）；骑行桥面始终横向，顶边逐点调用
//     groundYAt（中段 12 单位缓拱，接缝区严格 840 / 斜率 0）；
//   * 呐喊者（经典抱颊/O 嘴形象）在鹈鹕逼近时改成双手捂耳、身体后仰的
//     “被吓到的路人”——这是本块的梗；
//   * 鹈鹕与单车全部用抖动轮廓 + 锥形厚涂笔触重画，尖叫时下喙张开、喉囊下坠；
//   * 唯一的文字「呐喊」写在桥栏挂着的木牌上（Noto Serif SC / OFL，不打包字体）。
import {groundYAt as groundCurve, cameraWeightAt} from './geo.js';
import {drawBackground, drawForeground} from './plate.js';
import {drawExpressionistRider} from './rider.js';

export const meta = Object.freeze({
  id: 'S13',
  slot: 13,
  indexLabel: '13',
  titleZh: '呐喊',
  titleEn: 'The Scream',
  eraZh: '1893年',
  eraEn: '1893',
  eraText: '1893年 · 1893',
  freezeLocalT: 4,
  accent: '#B52422',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's13-scream-expressionist-v1',
});

/** 地形：中段 12 单位桥面缓拱；接缝区严格 840 / 斜率 0（C1）。 */
export function groundYAt(localX) {
  return groundCurve(localX);
}

/**
 * 镜头：第 2–3 小节推近 3.0%、上移 8、左移 4，localT 6.4 前归零；
 * 接缝权重另由舞台归零（双保险）。
 */
export function cameraAt(localT) {
  const w = cameraWeightAt(localT);
  return {zoom: 1 + 0.030 * w, offsetX: -4 * w, offsetY: -8 * w};
}

const scene = {
  id: meta.id,
  slot: meta.slot,
  titleZh: meta.titleZh,
  titleEn: meta.titleEn,
  eraText: meta.eraText,
  freezeLocalT: meta.freezeLocalT,
  overrides: Object.freeze({
    bar2SpeedFactor: meta.bar2SpeedFactor,
    quantizeFps: meta.quantizeFps,
    groundYAt,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    drawBackground(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawExpressionistRider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawForeground(g, ctx);
    return meta.id;
  },

  // ---- optional extras ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
