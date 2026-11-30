// S04 · 唐代白描 —— 鹈鹕与自行车（本块版本）。
//
// 分工：
//   * 骨与车：F5 Ink Kit 的 **baimiao**（游丝描）笔法 —— 只勾轮廓、不填色，
//     双圈车轮 + 16 根辐条 + 单线车架 + 三关节腿。这是"本场风格"的底盘。
//   * 本块自己的三件东西（这三件才是 S04 的脸）：
//       ① 唐代软脚幞头（实心浓墨 + 一枚结 + 两条幞脚），鹈鹕因此像个"巡视的官人"；
//       ② 天衣三条（幞头结 / 肩背 / 车座），吴带当风的圆转长弧 + 飞白尾；
//       ③ 喉囊当帆：风越大，喉囊沿"离开喙轴"的方向鼓得越开（只缩放垂分量，张线不动），
//          并补三条放射帆骨；风停即瘪。
//   * 另加一枚銮铃挂在车把上，随颠簸轻摆。
//
// 全部由 (pose, ctx.localT, ctx.localX) 决定，无随机、无跨帧状态。
import {INK} from './palette.js';
import {
  TAU, line, outline, ring, solid, streamer, gust01,
  PRESS_LANCE, PRESS_SILK,
} from './geo.js';
import {drawInkPelican} from '../../kit/ink/index.js';
import {drawPaper} from './scenery.js';

/** 一圈带轻微抖动的圆点（幞头帽体用）。 */
function ringPts(cx, cy, r, n = 16, rough = 0.05) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + Math.sin(i * 2.3) * rough;
    out.push({x: cx + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k});
  }
  return out;
}

/**
 * 喉囊充气。只缩放"离开喙轴"的下垂分量，张线（d≈0）原地不动，
 * 所以鼓起来的是囊袋，不是嘴。返回新的 pose（不改原对象）。
 */
export function withInflatedPouch(pose, k) {
  const bd = pose?.pelican?.beakDetail;
  const outlinePts = bd?.pouch?.outline;
  if (!Array.isArray(outlinePts) || outlinePts.length < 3 || !(k > 1.001)) return pose;
  const beak = pose.pelican.beak ?? {x: 0, y: 0, angle: 0};
  const ux = Math.cos(beak.angle ?? 0);
  const uy = Math.sin(beak.angle ?? 0);
  const nx = -uy;
  const ny = ux;
  const bx = beak.x ?? 0;
  const by = beak.y ?? 0;
  const inflated = outlinePts.map((p) => {
    const dx = p.x - bx;
    const dy = p.y - by;
    const d = dx * nx + dy * ny;
    const t = dx * ux + dy * uy;
    const dd = d > 0 ? d * k : d;
    return {x: bx + ux * t + nx * dd, y: by + uy * t + ny * dd};
  });
  // 尾羽只留三根短的：白描的鸟尾巴是收着的，五根长羽会变成一把扫帚。
  const tailF = pose.pelican.tail?.feathers ?? [];
  const shortTail = tailF.slice(0, 3).map((f) => ({
    ...f,
    tip: {x: f.base.x + (f.tip.x - f.base.x) * 0.62, y: f.base.y + (f.tip.y - f.base.y) * 0.62},
    ctrl: {x: f.base.x + (f.ctrl.x - f.base.x) * 0.7, y: f.base.y + (f.ctrl.y - f.base.y) * 0.7},
  }));
  return {
    ...pose,
    pelican: {
      ...pose.pelican,
      tail: {...(pose.pelican.tail ?? {}), feathers: shortTail},
      beakDetail: {...bd, pouch: {...bd.pouch, outline: inflated, ry: (bd.pouch?.ry ?? 36) * k}},
    },
  };
}

/** 平滑 0→1。 */
const smooth01 = (v) => {
  const t = v <= 0 ? 0 : v >= 1 ? 1 : v;
  return t * t * (3 - 2 * t);
};


/**
 * 翅膀减笔。白描的翅膀是一个形 + 三根初级飞羽；F2 给了 5 根初级 + 5 根覆羽，
 * 在这种尺寸（翼长约 45 单位）下会糊成一团。只留 3 初级 + 2 覆羽 + 1 根握羽。
 */
function tidyWing(wing) {
  if (!wing) return wing;
  return {
    ...wing,
    primaries: (wing.primaries || []).slice(0, 3),
    coverts: (wing.coverts || []).slice(0, 2),
    gripFeathers: (wing.gripFeathers || []).slice(0, 1),
  };
}

/** 把塑形、减笔、喉囊充气合成一次（全部返回新对象，不改 pose）。 */
function shapeRig(pose, wind) {
  const inflated = withInflatedPouch(pose, 1 + wind * 0.42);
  const pel = inflated.pelican;
  return {
    ...inflated,
    pelican: {
      ...pel,
      wingNear: tidyWing(pel.wingNear),
    },
  };
}

/**
 * 喉囊帆骨：从喙轴垂直"射"到囊袋外缘的三道短筋。
 * 囊袋鼓到满时如果没有这三道，它只是一个空心气球；有了它们才像"兜住了风"。
 */
function pouchRibs(g, pose) {
  const bd = pose.pelican.beakDetail;
  const bag = bd && bd.pouch && bd.pouch.outline;
  const beak = pose.pelican.beak;
  if (!Array.isArray(bag) || bag.length < 6 || !beak) return;
  const ax = Math.cos(beak.angle || 0);
  const ay = Math.sin(beak.angle || 0);
  const bx = beak.x || 0;
  const by = beak.y || 0;
  const len = beak.length || 60;
  const n = bag.length;
  const picks = [0.56, 0.7, 0.84];
  for (let i = 0; i < picks.length; i++) {
    const q = bag[Math.min(n - 1, Math.round(picks[i] * (n - 1)))];
    if (!q) continue;
    const t = Math.max(0.04, Math.min(0.94, ((q.x - bx) * ax + (q.y - by) * ay) / len));
    const ax2 = bx + ax * len * t;
    const ay2 = by + ay * len * t;
    line(g, [{x: ax2, y: ay2}, {x: (ax2 + q.x) / 2 + ax * 1.2, y: (ay2 + q.y) / 2}, {x: q.x, y: q.y}], {
      w: 1.15, tone: INK.zhong, a: 0.5, seed: 's04:rider:sail' + i,
      press: PRESS_LANCE, taperIn: 0.25, taperOut: 0.28, step: 2.6,
    });
  }
}

/** 天衣：三条从幞头结 / 肩背 / 车座抛出的圆转长带（吴带当风）。 */
function ribbons(g, pose, wind, localT) {
  const pel = pose.pelican;
  const seat = pose.bike.saddle?.rear ?? {x: -70, y: -164};
  const anchors = [
    {x: pel.head ? pel.head.x - 16 : 40, y: pel.head ? pel.head.y - 6 : -340, len: 122, amp: 0.34, ph: 0.4, w: 3.4, a: 0.6, dry: 0.4},
    {x: pel.shoulder ? pel.shoulder.x - 8 : 14, y: pel.shoulder ? pel.shoulder.y + 12 : -240, len: 104, amp: 0.3, ph: 2.2, w: 2.9, a: 0.5, dry: 0.36},
    {x: seat.x - 6, y: seat.y + 8, len: 100, amp: 0.26, ph: 4.1, w: 2.6, a: 0.42, dry: 0.3},
  ];
  for (let i = 0; i < anchors.length; i++) {
    const A = anchors[i];
    const pts = streamer({
      x: A.x, y: A.y, len: A.len * (0.7 + wind * 0.46), wind,
      angDown: 1.6 + i * 0.1, angBack: 3.12 + i * 0.08,
      curl: -0.4 - i * 0.18, waves: 1.15, amp: A.amp, phase: A.ph + localT * 0.16, n: 14,
    });
    line(g, pts, {
      w: A.w, tone: i === 0 ? INK.nong : INK.zhong, a: A.a * (0.72 + wind * 0.28),
      seed: 's04:ribbon' + i, press: PRESS_LANCE, taperIn: 0.03, taperOut: 0.62, dry: A.dry * wind, step: 3.2,
    });
    // 第二条细边：让带子像布，不像一根线。
    line(g, pts.map((p) => ({x: p.x, y: p.y + 2.4})), {
      w: A.w * 0.42, tone: INK.dan, a: A.a * 0.42 * (0.6 + wind * 0.4),
      seed: 's04:ribbon' + i + 'b', press: PRESS_LANCE, taperIn: 0.06, taperOut: 0.72, step: 3.2,
    });
  }
}

/** 唐代软脚幞头：实心浓墨的帽体 + 一枚结 + 两条幞脚。 */
function futou(g, pose, wind, localT) {
  const head = pose.pelican.head;
  if (!head) return;
  const r = head.r ?? 23;
  const ang = head.angle ?? 0;
  const seed = 's04:futou';
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (x, y) => ({x: head.x + x * c - y * s, y: head.y + x * s + y * c});
  // 帽体只压"头顶 + 后脑"，前沿停在眼睛左侧（x≈+0.1r）：
  // 全盖住会变成一颗黑球，鹈鹕的白脸和眼环是它的身份，不能盖。
  const cap = [
    P(-r * 1.02, r * 0.26), // 后颈底
    P(-r * 0.96, -r * 0.56), // 后脑
    P(-r * 0.44, -r * 1.12), // 顶部
    P(r * 0.16, -r * 1.02), // 顶前角
    P(r * 0.1, -r * 0.34), // 前沿：停在眼环外
    P(-r * 0.5, -r * 0.5), // 折回后颈（帽口）
  ];
  solid(g, cap, {tone: INK.nong, a: 0.95});
  outline(g, cap, {w: 1.5, tone: INK.jiao, a: 0.45, seed: seed + ':edge', jitter: 0.04, minScale: 0.6});
  line(g, [P(-r * 0.74, -r * 0.52), P(-r * 0.2, -r * 0.9), P(r * 0.12, -r * 0.8)], {
    w: 1.5, tone: '#F4EEE0', a: 0.55, seed: seed + ':fold', press: PRESS_SILK, taperIn: 0.2, taperOut: 0.4,
  });
  const knot = P(-r * 0.94, -r * 0.5);
  solid(g, ringPts(knot.x, knot.y, r * 0.22, 12, 0.06), {tone: INK.nong, a: 0.92});
  ring(g, knot.x, knot.y, r * 0.26, {w: 1.2, tone: INK.jiao, a: 0.5, seed: seed + ':knot'});
  for (let i = 0; i < 2; i++) {
    const pts = streamer({
      x: knot.x, y: knot.y + i * 2.6,
      len: 58 + wind * 36 + i * 9,
      wind,
      angDown: 1.52 + i * 0.14,
      angBack: 3.04 + i * 0.1,
      curl: -0.46 - i * 0.2,
      waves: 1.25,
      amp: 0.32,
      phase: 0.7 + i * 2.1 + localT * 0.3,
      n: 12,
    });
    line(g, pts, {
      w: 2.5 - i * 0.6, tone: i === 0 ? INK.nong : INK.zhong, a: i === 0 ? 0.85 : 0.58,
      seed: seed + ':jiao' + i, press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.58, dry: wind * 0.35, step: 3.2,
    });
  }
}

/** 銮铃：挂在车把末端的一枚小铃。 */
function bell(g, pose, localT) {
  const grip = pose.bike.handlebarGrip;
  if (!grip) return;
  const swing = Math.sin(localT * 6.4) * 0.08;
  const bx = grip.x - 5 + swing * 4;
  const by = grip.y + 13;
  line(g, [{x: grip.x - 2, y: grip.y + 4}, {x: bx, y: by - 5}], {w: 1.1, tone: INK.zhong, a: 0.55, seed: 's04:bell:mount', taperIn: 0.1, taperOut: 0.2});
  ring(g, bx, by, 4.6, {w: 1.5, tone: INK.nong, a: 0.78, seed: 's04:bell:ring', rough: 0.03});
  line(g, [{x: bx - 4.4, y: by + 1.4}, {x: bx + 4.4, y: by + 1.4}], {w: 1.0, tone: INK.jiao, a: 0.45, seed: 's04:bell:band', taperIn: 0.1, taperOut: 0.1});
  solid(g, ringPts(bx, by - 5.2, 1.5, 8, 0.1), {tone: INK.jiao, a: 0.5});
}

/**
 * 前景"留白隔离"：在画鹈鹕之前，先用纸色沿它的外廓扫一道淡带。
 * 这不是描边高光，是工笔/白描里让前景不被后景"穿"进来的老办法——
 * 身后仕女的发髻压到鸟身上时，那一道纸色的空隙就把前后关系说明白了。
 */
function halo(g, pose) {
  const pel = pose.pelican;
  // 把"同一张纸"重新画一遍并 clip 进鸟的轮廓里：鸟身于是变成一块真正的留白，
  // 纸纹、纸色、渐变都与四周完全一致（不是拿一个近似色去盖），后景不会"穿"进来。
  const polys = [];
  if (pel.body?.smooth?.length > 6) polys.push(pel.body.smooth);
  if (pel.headDetail?.smooth?.length > 6) polys.push(pel.headDetail.smooth);
  if (pel.wingNear?.outline?.length > 6) polys.push(pel.wingNear.outline);
  // 喉囊也算鸟身体的一部分：鼓起来时它会压到身后仕女的脸上，
  // 不一起让出纸色，那张脸就会从囊袋里"穿"出来。
  if (pel.beakDetail?.pouch?.outline?.length > 6) polys.push(pel.beakDetail.pouch.outline);
  if (!polys.length) return;
  g.save();
  g.beginPath();
  for (const pts of polys) {
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
  }
  g.clip();
  drawPaper(g);
  g.restore();
  // 颈：一条比颈更宽的纸色带（颈太窄，clip 一条带更干净）。
  if (pel.neckDetail?.path?.length > 2) {
    const w0 = pel.neckDetail.widths ?? [];
    const avg = w0.length ? w0.reduce((s2, v) => s2 + v, 0) / w0.length : 20;
    line(g, pel.neckDetail.path, {w: avg + 8, tone: '#F4EEE0', a: 0.94, seed: 's04:halo:n', press: null, taperIn: 0, taperOut: 0, step: 3});
  }
}

/**
 * 画本幅的白描鹈鹕与单车。
 * @param {CanvasRenderingContext2D} g 已在版块本地坐标
 * @param {object} pose 舞台解好的 PelicanPose（版块单位）
 * @param {object} ctx 只读上下文（localT / localX / groundY…）
 */
export function drawRider(g, pose, ctx) {
  if (!pose || !pose.bike || !pose.pelican) return null;
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const localX = Number.isFinite(ctx?.localX) ? ctx.localX : 0;
  const wind = gust01(localT, localX);

  // 天衣在最后面（先画，被身体压住一部分才像"从身上抛出去"）。
  ribbons(g, pose, wind, localT);
  // 躯干塑形 + 翅膀减笔 + 喉囊充气：一次算完，后面所有图层都读同一个 shaped。
  const shaped = shapeRig(pose, wind);
  // 先把前景"让出"一道纸色空隙，再落墨。
  halo(g, shaped);
  // 骨与车：F5 的 baimiao 笔法；喉囊按风力充气后再交给它。
  drawInkPelican(g, shaped, {
    style: 'baimiao',
    seed: 's04:rig',
    ink: INK.nong,
    paper: '#F4EEE0',
    widthScale: 1.02,
  });
  // 喉囊鼓到满时补三道帆骨（白描的"筋"，不是淡墨）。
  if (wind > 0.35) pouchRibs(g, shaped);
  // 身上的几笔"骨"。白描的鸟身不是一只空蛋，但也不该是满身乱线：
  // 只给三处——胸口一道、腹下三层羽、背上一小段脊。
  //
  // body.smooth 是一条闭合曲线，索引 0 在尾根上方，顺时针经过背（0.0–0.42）、
  // 前胸（0.44–0.52）、腹（0.55–0.85）、再回到尾根。羽层必须落在腹段，
  // 落在背段就会糊成一团压在翅膀下面（这是上一版的问题）。
  const pel = shaped.pelican;
  if (pel.body?.smooth?.length > 12) {
    const b = pel.body.smooth;
    const n = b.length;
    const at = (f) => b[Math.round(f * (n - 1))];
    let cx = 0;
    let cy = 0;
    for (const p of b) {
      cx += p.x;
      cy += p.y;
    }
    cx /= n;
    cy /= n;
    // 胸口：从前胸的肩点往下走到胸底的一道短弧，压住"船头"。
    line(g, [at(0.4), at(0.44), at(0.48), at(0.52)], {
      w: 1.5, tone: INK.nong, a: 0.5, seed: 's04:rider:breast', press: PRESS_LANCE, taperIn: 0.12, taperOut: 0.32, step: 2.6,
    });
    // 腹下三层"羽层"：沿腹缘等距内缩，一层压一层。
    for (let k = 0; k < 3; k++) {
      const f = 1 - (k + 1) * 0.062;
      const arcPts = [];
      for (let i = 0; i <= 12; i++) {
        const p = at(0.56 + (i / 12) * 0.3);
        if (!p) continue;
        arcPts.push({x: cx + (p.x - cx) * f, y: cy + (p.y - cy) * f});
      }
      line(g, arcPts, {
        w: 1.5 - k * 0.16, tone: k === 0 ? INK.nong : INK.zhong, a: 0.55 - k * 0.1,
        seed: 's04:rider:layer' + k, press: PRESS_LANCE, taperIn: 0.1, taperOut: 0.42, step: 3,
      });
    }
    // 背上三小撇（脊羽）：短、稀、向外下方倒。
    for (let i = 0; i < 3; i++) {
      const p = at(0.16 + i * 0.06);
      if (!p) continue;
      line(g, [{x: p.x - 2, y: p.y + 1.5}, {x: p.x - 8 - i * 1.5, y: p.y + 7 + i * 1.2}], {
        w: 1.05, tone: INK.zhong, a: 0.28, seed: 's04:rider:tick' + i, press: PRESS_LANCE, taperIn: 0.3, taperOut: 0.7,
      });
    }
  }
  // 两处读得清最要紧的地方加一道重笔：翼压车把、双腿踩踏板。
  const wN = pose.pelican.wingNear;
  if (wN?.shoulder && wN.wrist) {
    line(g, [wN.shoulder, wN.elbow ?? wN.shoulder, wN.wrist, wN.grip ?? wN.wrist], {
      w: 3.0, tone: INK.nong, a: 0.85, seed: 's04:rider:wing', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.35, step: 3,
    });
  }
  for (const [k, legS, alpha] of [['f', pose.pelican.legFar, 0.4], ['n', pose.pelican.legNear, 0.88]]) {
    if (!legS?.hip || !legS?.knee || !legS?.ankle) continue;
    line(g, [legS.hip, legS.knee], {w: 2.4, tone: INK.nong, a: alpha, seed: 's04:rider:thigh' + k, press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.15, step: 2.6});
    line(g, [legS.knee, legS.ankle], {w: 2.0, tone: INK.nong, a: alpha, seed: 's04:rider:shin' + k, press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.2, step: 2.6});
    if (legS.foot?.outline) outline(g, legS.foot.outline, {w: 1.4, tone: INK.nong, a: alpha * 0.9, seed: 's04:rider:foot' + k, jitter: 0.04, minScale: 0.6});
  }
  // 障泥：鞍后垂下来的一块唐鞍布（压在后轮上方），是"唐制"最容易被认出的马具/车具。
  const seat = pose.bike.saddle;
  if (seat?.rear) {
    const cloth = [
      {x: seat.rear.x - 20, y: seat.rear.y + 14},
      {x: seat.rear.x + 8, y: seat.rear.y + 10},
      {x: seat.rear.x + 20, y: seat.rear.y + 40},
      {x: seat.rear.x + 4, y: seat.rear.y + 62},
      {x: seat.rear.x - 22, y: seat.rear.y + 54},
      {x: seat.rear.x - 30, y: seat.rear.y + 30},
    ];
    outline(g, cloth, {w: 1.9, tone: INK.nong, a: 0.8, seed: 's04:clod', jitter: 0.05, minScale: 0.6});
    for (let i = 0; i < 2; i++) {
      line(g, [
        {x: seat.rear.x - 22 + i * 5, y: seat.rear.y + 24 + i * 9},
        {x: seat.rear.x - 8 + i * 7, y: seat.rear.y + 30 + i * 9},
        {x: seat.rear.x + 4 + i * 3, y: seat.rear.y + 25 + i * 9},
      ], {w: 1.05, tone: INK.zhong, a: 0.35, seed: 's04:clothat' + i, press: PRESS_LANCE, taperIn: 0.15, taperOut: 0.5});
    }
  }
  futou(g, pose, wind, localT);
  bell(g, pose, localT);
  return wind;
}

export default drawRider;