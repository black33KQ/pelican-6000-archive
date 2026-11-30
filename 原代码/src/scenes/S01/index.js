// S01 · 撒哈拉岩画 / Saharan Rock Art — 阶段 2 正式美术（世界槽位 1）。
//
// 画面：一块塔西里砂岩壁。岩画里的白身红描琴角牛、圆头牧人、长颈鹿、鸵鸟、
// 手印与太阳螺旋，全都对路过的鹈鹕做出反应；右侧的岩画画家正把这一幕画下来，
// 前轮借用了岩壁上原有的小太阳螺旋——"最早的自行车轮"本来就是太阳。
//
// 契约：brief/CONTRACT-F4.md §2 冻结的 9 个导出成员。一换一：只改本目录，
// 不 import 其他版块，不改 src/scenes/kit/**、registry.js、track.js。
//
// 四个 overrides：
//   bar2SpeedFactor 0.92  第 2–3 小节略减速（≥0.88，满足派发单下限）
//   quantizeFps     null  岩画不需要抽帧
//   groundYAt       中部 12 单位低矮岩脊，接缝区严格 840
//   cameraAt        第 2.4–6.2 小节轻推近/上移，localT=3 返回有限值（兼容 F4-26）
import {GROUND_Y} from '../../kit/constants.js';
import {groundYAt} from './terrain.js';
import {smoothstep01} from './brushes.js';
import {drawBackground, drawForeground, drawRider} from './plate.js';

const IDENTITY = Object.freeze({zoom: 1, offsetX: 0, offsetY: 0});

/** 中段轻推镜：进场/出场严格回到 1/0。 */
function cameraAt(localT) {
  const inW = smoothstep01((localT - 2.2) / 0.7);
  const outW = 1 - smoothstep01((localT - 5.2) / 1.0);
  const w = inW * outW;
  if (w <= 0) return IDENTITY;
  return {zoom: 1 + 0.026 * w, offsetX: 14 * w, offsetY: -8 * w};
}

export const meta = Object.freeze({
  id: 'S01',
  slot: 1,
  indexLabel: '01',
  titleZh: '撒哈拉岩画',
  titleEn: 'Saharan Rock Art',
  eraZh: '约公元前4000年',
  eraEn: 'c. 4000 BCE',
  eraText: '约公元前4000年 · c. 4000 BCE',
  freezeLocalT: 4,
  accent: '#A5442A',
  bar2SpeedFactor: 0.92,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's01-rockart-v3-3x2-8s',
});

const scene = {
  // ---- 冻结接口（CONTRACT-F4 §2）----
  id: 'S01',
  slot: 1,
  titleZh: meta.titleZh,
  titleEn: meta.titleEn,
  eraText: meta.eraText,
  freezeLocalT: 4,
  overrides: Object.freeze({
    bar2SpeedFactor: 0.92,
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
  panelKind: 'scene',
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
  groundFallback: GROUND_Y,
};

export default Object.freeze(scene);
