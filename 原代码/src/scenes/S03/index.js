// S03 · 汉画像石拓片 / Han Stone Relief Rubbing — 阶段 2 正式美术模块（世界槽位 3，全局 21–29 s）。
//
// 契约：brief/CONTRACT-F4.md §2 冻结的 9 个导出成员。一换一：只改本目录，
// 不 import 其他版块，不改 src/scenes/kit/**、registry.js、track.js、film.js。
//
// 画面：一张从祠堂石壁拓下来的乌金拓。纸在拓印时破了一块——破洞处没有墨，
// 露出下面那块还没被拓走的石头：洞外是黑地白线的拓片（负形），洞里是浅石深槽的
// 凿刻浮雕（正形）。一只鹈鹕骑着自行车从车马出行队列后面超过去，正好从破洞里骑过：
// 车身一半是墨、一半是石。马受惊人立、朱雀离阙、车铃三响，第 4 秒定格，最后一枚
// 朱印落在右下角。
//
// 四个 overrides：
//   bar2SpeedFactor 0.9（第 2–3 小节略慢，进出缝仍是 V_STD；8 s 仍走满 PITCH）
//   quantizeFps null（12 fps 只给石头角色，用本块自己的 stoneClock）
//   groundYAt ≡ 840（汉画像是平列石框长卷，地平线必须一条直线）
//   cameraAt 中段轻推（zoom +0.012 / offsetY −7，2.4–5.4 s，6.0 s 前归零）
import {GROUND_Y} from '../../kit/constants.js';
import {clamp} from '../../kit/ink/geometry.js';
import {TITLE, ACCENT} from './palette.js';
import {drawBackground, drawRider, drawForeground} from './plate.js';

const flatGround = (localX) => GROUND_Y;

/** 只在破洞段落轻推：2.4 s 起、5.4 s 止、6.0 s 前严格回到 identity。 */
const CAMERA_PUSH = Object.freeze({start: 2.4, end: 5.4, zoom: 0.012, offsetY: -7});

function cameraAt(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t <= CAMERA_PUSH.start || t >= CAMERA_PUSH.end) {
    return {zoom: 1, offsetX: 0, offsetY: 0};
  }
  const u = clamp((t - CAMERA_PUSH.start) / (CAMERA_PUSH.end - CAMERA_PUSH.start), 0, 1);
  const env = Math.sin(Math.PI * u) ** 2;
  return {zoom: 1 + CAMERA_PUSH.zoom * env, offsetX: 0, offsetY: CAMERA_PUSH.offsetY * env};
}

export const meta = Object.freeze({
  id: 'S03',
  slot: 3,
  indexLabel: '03',
  titleZh: TITLE.textZh,
  titleEn: TITLE.textEn,
  eraZh: '约公元100年',
  eraEn: 'c. 100 CE',
  eraText: '约公元100年 · c. 100 CE',
  freezeLocalT: 4,
  accent: ACCENT,
  bar2SpeedFactor: 0.9,
  quantizeFps: null,
  status: 'stage2-art',
  artVersion: 's03-han-tuo-tear-v1',
});

const scene = {
  // ---- 冻结接口（CONTRACT-F4 §2）----
  id: 'S03',
  slot: 3,
  titleZh: TITLE.textZh,
  titleEn: TITLE.textEn,
  eraText: meta.eraText,
  freezeLocalT: 4,
  overrides: Object.freeze({
    bar2SpeedFactor: 0.9,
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
