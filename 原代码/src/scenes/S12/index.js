// S12 · 星月夜 / The Starry Night —— stage-2 art（3:2 / 8 s）
//
// World slot 12, 全局 t = 93.0–101.0 s（4 小节 / 16 拍）。左缝 93（S11 浮世绘），
// 右缝 101（S13 呐喊）。1500×1000、PITCH 1510、GROUND_Y 840、SEAM 120。
//
// 本版块的做法（v2 重建）：
//   * 整片夜空由"沿流场的短厚涂笔触"构成：320 笔大笔触底涂、3400 笔全局短笔、
//     300 条长绸带、240 笔地平线辉光；两个主涡（596,306 / 246,198）各自做成
//     对数螺旋笔触盘，笔触沿等相位线弯曲，亮带只占 ~10%，暗沟与中间调占多数；
//   * 两个涡盘逐帧绕涡心旋转，相位直接吃车轮转角 dist（= wheel.angle 的 3.5%），
//     所以"天上在转"和"轮子在地上转"是同一个相位源；
//   * 车轮上叠三条同向的"星涡流光"弧，花鼓是一枚八角小星；
//   * 焰状丝柏：连续火体 + 六条火舌 + 620 笔内部厚涂，骑手经过时火舌向左倒；
//   * 阿尔卑斯双脊、梯田橄榄坡、33 栋有厚度的村屋与教堂，窗光随骑手扫过亮起；
//   * 骑手是厚涂笔触重画的鹈鹕与单车（见 rider.js），不用默认木偶；
//   * 唯一的文字「星月夜」竖排刻在夜路旁的路碑上，碑顶小灯在骑手经过时亮起。
//
// 地形：中段 20 单位正弦拱（x 250–1340），接缝区严格 840/斜率 0；路面每一笔
// 都调用同一条 groundYAt。中段用 bar2SpeedFactor 0.92 与 3.0% 推镜，包络在
// localT 6.6 前归零，接缝权重另由舞台归零。
import {groundYAt as groundGeo} from './geo.js';
import {drawBackground, drawForeground} from './plate.js';
import {drawStarryRider} from './rider.js';

export const meta = Object.freeze({
  id: 'S12',
  slot: 12,
  indexLabel: '12',
  titleZh: '星月夜',
  titleEn: 'The Starry Night',
  eraZh: '1889年',
  eraEn: '1889',
  eraText: '1889年 · 1889',
  freezeLocalT: 4,
  accent: '#27417E',
  bar2SpeedFactor: 0.92,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's12-starry-night-impasto-v2',
});

/** 地形：中段 20 单位路拱，接缝区严格 840 / 斜率 0（C1）。 */
export function groundYAt(localX) {
  return groundGeo(localX);
}

/** C1 平滑台形包络：0 → 1（b..c 平台）→ 0。 */
function bump(t, a, b, c, d) {
  if (!(t > a && t < d)) return 0;
  if (t < b) {
    const u = (t - a) / (b - a);
    return u * u * (3 - 2 * u);
  }
  if (t <= c) return 1;
  const u = (t - c) / (d - c);
  return 1 - u * u * (3 - 2 * u);
}

/**
 * 镜头：第 2–3 小节推近 3.2% + 上移 7 单位（把星涡与教堂一起收进来），
 * localT ≥ 6.6 包络已归零；接缝权重另由舞台归零，双保险。
 */
export function cameraAt(localT) {
  const w = bump(localT, 1.4, 2.9, 5.0, 6.6);
  return {zoom: 1 + 0.032 * w, offsetX: 0, offsetY: -7 * w};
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
    drawStarryRider(g, pose, ctx);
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
