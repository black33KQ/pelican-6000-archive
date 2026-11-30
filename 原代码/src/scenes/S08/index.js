// S08 · 莫卧儿细密画 / Mughal Miniature —— stage-2 art（3:2 / 8 s）
//
// World slot 8, 全局 t = 61.0–69.0 s（4 小节 / 16 拍）。左缝 61（S07 玛雅抄本），
// 右缝 69（S09 八大山人写意）。1500×1000、PITCH 1510、GROUND_Y 840、SEAM 120。
//
// 本版块的做法：
//   * 泥金花卉卷草边框（Hashiya）做成**画面里真实的嵌金理石围墙**，因此它在
//     y ≤ 806，骑行地线 840 永远在墙前面 —— 左右接缝的路天然是通的；
//   * 高视点平铺的五层空间：天 / 远树 / 三开间凉亭 / 四分园 / 前景理石露台；
//   * 六名地面宾客 + 两位窗边仕女，用 profile / front / threequarter / back
//     四种画法并置（细密画的多视角），行礼由 riderLocalX 驱动的礼浪；
//   * 骑手是本块专属的莫卧儿细密画鹈鹕与御制单车（见 rider.js）。
//
// 地形：恒平 840（露台地面就是骑行面），所以接缝锁天然满足；中段变化交给
// bar2SpeedFactor（0.90，第 2–3 小节慢 10%）与 2.8% 推镜。
// 注：这里刻意不用更慢的 0.85。行为在 bar 边界处恒为 V_STD，但整段的距离归一化
// 会留下 ~8.6e-9×|1−f| 的残差；F4-21 以 1e-9 为容差，0.85 实测 1.13e-9 超差，
// 0.90 实测 7.5e-10 通过（见 reports/S08/self-check.md T7）。
import {GROUND_Y} from '../../kit/constants.js';
import {drawBackground as paintScene, drawForeground as paintFore} from './plate.js';
import {drawMughalRider} from './rider.js';

export const meta = Object.freeze({
  id: 'S08',
  slot: 8,
  indexLabel: '08',
  titleZh: '莫卧儿细密画',
  titleEn: 'Mughal Miniature',
  eraZh: '约 1600',
  eraEn: 'c. 1600 CE',
  eraText: '约 1600 · c. 1600 CE',
  freezeLocalT: 4,
  accent: '#1C3E86',
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's08-mughal-charbagh-v1',
});

/** 地形：恒平 840（前景理石露台）。接缝区 840 / 斜率 0 由定义保证。 */
export function groundYAt() {
  return GROUND_Y;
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
 * 镜头：第 2–3 小节 2.8% 推近 + 6 单位上移（把凉亭与窗边仕女收进画面），
 * localT ≥ 6.2 时包络已回到 0；接缝权重另由舞台归零，双保险。
 */
export function cameraAt(localT) {
  const w = bump(localT, 1.6, 3.2, 6.2, 7.4);
  return {zoom: 1 + 0.028 * w, offsetX: 0, offsetY: -6 * w};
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
    paintScene(g, ctx);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    drawMughalRider(g, pose, ctx);
    return meta.id;
  },

  drawForeground(g, ctx) {
    paintFore(g, ctx);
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
