// S09 · 八大山人写意 / Bada Shanren xieyi — stage-2 era art, world slot 9.
//
// 一张被认真经营过的空白：丑石、枯枝、枯荷、悬鱼、孤鸟，五个角色一片留白；
// 一只翻着白眼的鹈鹕骑着自行车穿过，鱼不落水、鸟不下石，三只白眼在第 4.0 秒
// 同时顶到眼眶上沿——谁也不肯先低头。唯一文字「八大山人写意」是右上角的行书题跋，
// 下压朱文「山」印；第 6.0 秒小白文「水」印落在左下角。
//
// 冻结接口见 brief/CONTRACT-F4.md §2；本文件只声明，不画（画在 plate.js / rider.js）。
import {GROUND_Y} from '../../kit/constants.js';
import {clamp} from '../../kit/ink/geometry.js';
import {TITLE} from './palette.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';

/** 地形：平直地线（左右 120 单位严格恒等、斜率 0）。八大山人的空是不落地的。 */
const flatGround = (localX) => GROUND_Y;

/** 中段轻推：2.2 s 起、5.9 s 止、6.0 s 前严格回到 identity（接缝区权重由舞台归零）。 */
const CAMERA = Object.freeze({start: 2.2, end: 5.9, zoom: 0.01, offsetX: 14, offsetY: -6});
const IDENTITY = Object.freeze({zoom: 1, offsetX: 0, offsetY: 0});

function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t <= CAMERA.start || t >= CAMERA.end) return IDENTITY;
  const u = clamp((t - CAMERA.start) / (CAMERA.end - CAMERA.start), 0, 1);
  const env = Math.sin(Math.PI * u) ** 2;
  return {
    zoom: 1 + CAMERA.zoom * env,
    offsetX: CAMERA.offsetX * env,
    offsetY: CAMERA.offsetY * env,
  };
}

export const meta = Object.freeze({
  id: 'S09',
  slot: 9,
  indexLabel: '09',
  titleZh: TITLE.textZh,
  titleEn: 'Bada Shanren Xieyi',
  eraZh: '约1690年',
  eraEn: 'c. 1690 CE',
  eraText: '约1690年 · c. 1690 CE',
  freezeLocalT: 4,
  accent: '#B23327',
  bar2SpeedFactor: 0.88,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's09-bada-void-v1',
});

const scene = {
  // ---- 冻结接口（CONTRACT-F4 §2）----
  id: 'S09',
  slot: 9,
  titleZh: TITLE.textZh,
  titleEn: 'Bada Shanren Xieyi',
  eraText: meta.eraText,
  freezeLocalT: 4,
  overrides: Object.freeze({
    bar2SpeedFactor: 0.88,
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
};

export default Object.freeze(scene);
