// S10 · 爪哇皮影戏 / Wayang Kulit — stage-2 art, 3:2 / 8 s.
//
// World slot 10, t = 77.0–85.0 s. Left seam at 77 (S09 八大山人写意), right seam
// at 85 (S11 浮世绘). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// The audience sees a back-lit kelir (cotton screen): blencong lamp glow, pierced
// brass title plaque 「爪哇皮影戏」, Gunungan (tree of life) at centre, a banana-log
// base along y=840, and a translucent-leather pelican riding a carved bicycle.
// The Gunungan splits open in bars 2–3; the rider crosses the doorway exactly on
// the bar-3 downbeat (localT 4.0 = 81.000 s). A dalang's hand holds the control
// rods and gives a thumb-up at the same beat — the hero is a puppet, and knows it.
//
// Seam guarantees: ground stays 840/slope 0 (no groundYAt override), speed stays
// V_STD at both seams (framework), camera override returns 1 before both seams,
// and every puppet gesture is multiplied by gestureEnvelope(localX), which is
// exactly 0 in both 120-unit seam zones.
import {GROUND_Y} from '../../kit/constants.js';
import {
  drawClothLayer,
} from './cloth.js';
import {drawGunungan, drawPortalBeam} from './gunungan.js';
import {drawLog, drawBatik} from './log.js';
import {drawChorus, drawStageFlora} from './chorus.js';
import {drawWheels, drawFarDrive, drawBikeMain} from './bike.js';
import {
  drawFarLeg, drawNearLeg, drawPelicanBody, drawNearWing,
} from './puppet.js';
import {drawRods, drawDalangHand} from './rods.js';
import {cameraAt, gestureEnvelope, qOf} from './motion.js';

export const meta = Object.freeze({
  id: 'S10',
  slot: 10,
  indexLabel: '10',
  titleZh: '爪哇皮影戏',
  titleEn: 'Wayang Kulit',
  eraZh: '约1800年',
  eraEn: 'c. 1800 CE',
  eraText: '约1800年 · c. 1800 CE',
  freezeLocalT: 4,
  accent: '#C0683A',
  bar2SpeedFactor: 0.9,
  quantizeFps: 10,
  status: 'stage2-art',
  artVersion: 's10-wayang-kelir-v1',
});

/** 标准地线；香蕉木顶缘就是 840，所以整块不需要地形 override。 */
function flatGround() {
  return GROUND_Y;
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
    groundYAt: flatGround,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    const q = qOf(ctx);
    // 1) 棉布幕 + 木梁 + 油灯 + 灯匾
    drawClothLayer(g, ctx);
    // 2) 门缝里的灯柱（在 Gunungan 后面）
    drawPortalBeam(g, ctx, q);
    // 3) 生命之树山徽（闭合或两半旋开）
    drawGunungan(g, ctx, q);
    // 4) 香蕉木底座（顶缘 840，压住山徽基座）
    drawLog(g, ctx, q);
    // 5) 两侧香蕉叶与两位小皮影（配角，压在中景）
    drawStageFlora(g, ctx, q);
    drawChorus(g, ctx, q);
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    if (!pose?.bike) return meta.id;
    const q = qOf(ctx);
    const env = gestureEnvelope(ctx?.localX);
    // 杆在最里层；手握住杆；傀儡压在手和杆前面。
    drawRods(g, pose, ctx, q, env);
    drawDalangHand(g, pose, ctx, q, env);
    drawWheels(g, pose, ctx);
    drawFarDrive(g, pose, ctx);
    drawFarLeg(g, pose, ctx, q);
    drawBikeMain(g, pose, ctx);
    drawPelicanBody(g, pose, ctx, q);
    drawNearLeg(g, pose, ctx, q);
    drawNearWing(g, pose, ctx, q);
    return meta.id;
  },

  drawForeground(g, ctx) {
    drawBatik(g, ctx, qOf(ctx));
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
