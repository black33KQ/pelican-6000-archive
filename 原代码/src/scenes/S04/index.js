// S04 · 唐代白描 / Tang line drawing (baimiao) — stage-2 era art, world slot 4.
//
// 一张生宣手卷：左端竹石、中间双阙、五位唐代仕女成列、右端一杆长幡写着「唐代白描」。
// 一只戴软脚幞头的鹈鹕骑着白描单车穿过，带起的阵风把披帛、幡脚和发髻一齐吹向右边；
// 仕女们一个接一个扭头看它，它自己鼓起喉囊当帆，超车了一只本来同速的仙鹤。
//
// 冻结接口见 brief/CONTRACT-F4.md §2；本文件只声明，不画。
import {GROUND_Y} from '../../kit/constants.js';
import {TITLE, OVERRIDES} from './palette.js';
import {drawBackground, drawForeground} from './plate.js';
import {drawRider} from './rider.js';

/** 地形：平直地线（左右 120 单位严格恒等、斜率 0）。 */
const flatGround = (localX) => GROUND_Y;

/** 中段极轻推镜：2.6 s 起、3.3–4.6 s 满、5.6 s 前回到恒等（接缝区权重由舞台归零）。 */
const cameraAt = (localT) => {
  const t = Number.isFinite(localT) ? localT : 0;
  const up = Math.min(1, Math.max(0, (t - OVERRIDES.cameraIn) / (OVERRIDES.cameraFull - OVERRIDES.cameraIn)));
  const down = Math.min(1, Math.max(0, (t - OVERRIDES.cameraOut) / (OVERRIDES.cameraEnd - OVERRIDES.cameraOut)));
  const w = up * up * (3 - 2 * up) * (1 - down * down * (3 - 2 * down));
  return {zoom: 1 + OVERRIDES.cameraZoom * w, offsetX: OVERRIDES.cameraShiftX * w, offsetY: OVERRIDES.cameraShiftY * w};
};

export const meta = Object.freeze({
  id: 'S04',
  slot: 4,
  indexLabel: '04',
  titleZh: TITLE.textZh,
  titleEn: 'Tang Line Drawing',
  eraZh: '约公元750年',
  eraEn: 'c. 750 CE',
  eraText: '约公元750年 · c. 750 CE',
  freezeLocalT: 4,
  accent: '#3B3936',
  bar2SpeedFactor: OVERRIDES.bar2SpeedFactor,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's04-tang-baimiao-v1',
});

export default Object.freeze({
  // ---- 冻结接口（CONTRACT-F4 §2）----
  id: 'S04',
  slot: 4,
  titleZh: TITLE.textZh,
  titleEn: 'Tang Line Drawing',
  eraText: '约公元750年 · c. 750 CE',
  freezeLocalT: 4,
  overrides: Object.freeze({
    bar2SpeedFactor: OVERRIDES.bar2SpeedFactor,
    quantizeFps: null,
    groundYAt: flatGround,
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
  panelKind: 'scene',
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
});