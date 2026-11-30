// S07 · 玛雅抄本 / Maya Codex — stage-2 art, 3:2 / 8 s.
//
// World slot 7, t = 53.0–61.0 s. Left seam at 53 (S06 清明上河图), right seam at
// 61 (S08 莫卧儿细密画). 1500×1000, GROUND_Y 840, PITCH 1510, GUTTER 10.
//
// THIS VERSION: 一块版就是一张摊开的折页抄本（树皮纸 + 石灰涂层 + 朱红格栏）。
// 路面是"纸上画的圣山（witz）"：overrides.groundYAt 在 x 392..1118 之间做了
// 两级各 60 单位的花岗岩台阶（840 → 810 → 780 → 810 → 840），山顶平台上立一座
// 小祠；两侧 ±120 接缝区恒 840、斜率 0。
//
// 骑手的 pose 仍来自冻结的舞台（solvePose + f3PanelPose）；rider.js 在其上再做
// 一次"刚体重定位"，把两只轮心各自压到 groundYAt 的切点上——级切弦拟合在
// 坡顶/坡脚会留 6–8 单位的缝，重定位后轮胎才真的贴住坡面（接缝处变换恒等）。
//
import {smoothstep} from './geo.js';
import {groundYAt} from './terrain.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';

export const meta = Object.freeze({
  id: 'S07',
  slot: 7,
  indexLabel: '07',
  titleZh: '玛雅抄本',
  titleEn: 'Maya Codex',
  eraZh: '约 1200',
  eraEn: 'c. 1200 CE',
  eraText: '约 1200 · c. 1200 CE',
  freezeLocalT: 4,
  accent: '#A93226',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's07-maya-codex-v2',
});

/** 0→1→0 的平顶包络（两端用 smoothstep，保证接缝外的导数也是 0）。 */
function plateau(t, a0, a1, a2, a3) {
  if (!(t > a0) || !(t < a3)) return 0;
  if (t < a1) return smoothstep((t - a0) / (a1 - a0));
  if (t <= a2) return 1;
  return smoothstep((a3 - t) / (a3 - a2));
}

/**
 * 镜头：第 2–3 小节把画面推近 3%（并上抬 4 单位），在第 4 小节回正。
 * 1.030 仍在 1.035 的 HUD 安全线内（画幅底 1023.9 px < HUD 顶 1028 px）。
 * 2.6 之前与 6.4 之后是严格 1.000 / 0，所以两个接缝区零偏移。
 */
export function cameraAt(localT) {
  const h = plateau(localT, 2.6, 3.0, 5.4, 6.4);
  return {zoom: 1 + 0.03 * h, offsetX: 0, offsetY: -4 * h};
}

/** 路面：纸上圣山的台阶（唯一的曲线，画路也用同一支函数）。 */
export const witzGroundYAt = groundYAt;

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
    groundYAt: witzGroundYAt,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    drawBackground(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawRider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawForeground(g, ctx);
    return meta.id;
  },

  // ---- optional extras (era sessions may keep or drop) ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
