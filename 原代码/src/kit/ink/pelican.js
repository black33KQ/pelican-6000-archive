// F5 ink kit - 水墨鹈鹕: draw the shared PelicanPose v2 in five different
// brush languages.
//
// This is the "era re-draw" entry point the five ink sections call. The five
// styles differ in STRUCTURE, not just colour:
//
//   baimiao  白描   even 游丝 contours, no fill at all, huge negative space
//   rubbing  拓片   flat 阳刻 silhouette with 阴刻 white grooves, carved edges
//   shanshui 山水   减笔 + 披麻/雨点皴 + 赭石花青 淡彩 + 点苔
//   jiehua   界画   双线 ruler work + flat 矿物色, perfect circles, no tremor
//   xieyi    写意   3-5 wet blotches, one dry 飞白 sweep, almost no outline
//
// The reader tolerates a minimal pose (F1 §6.2 allows neck/beak/pouch to be
// null): missing detail arrays fall back to joints, so a section can adopt the
// kit before every pose field is populated.
import {hashUnit} from './prng.js';
import {INK_FIVE, MINERAL, mixHex, withAlpha} from './palette.js';
import {stroke, contour, circle as brushCircle, dot, hatch} from './brush.js';
import {washBlob, softFill, wetBloom} from './wash.js';
import {rainDropCun, hempCun, mossOnRidge} from './cun.js';
import {reliefFill, reliefStroke, reliefHatch, flaking, pitting, chiselMarks} from './rubbing.js';
import {
  TAU, clamp, cleanPoints, blobPoints, offsetPolyline, bboxOf, pointInPoly, smoothPath,
} from './geometry.js';

/** Style registry consumed by sections and by the F5 sample sheet. */
export const INK_PELICAN_STYLES = Object.freeze({
  baimiao: Object.freeze({
    id: 'baimiao', zh: '白描', en: 'baimiao outline',
    ink: INK_FIVE.jiao.hex, wash: INK_FIVE.dan.hex, accent: MINERAL.zhusha,
    paper: '#F4EEE0', note: '游丝描 · 无填色 · 只勾轮廓',
  }),
  rubbing: Object.freeze({
    id: 'rubbing', zh: '拓片', en: 'stone rubbing',
    ink: '#050403', wash: '#1B1815', accent: '#CFC5B2',
    paper: '#CFC5B2', note: '阳刻实心 + 阴刻白线 + 斑驳剥落',
  }),
  shanshui: Object.freeze({
    id: 'shanshui', zh: '山水', en: 'landscape',
    ink: INK_FIVE.zhong.hex, wash: INK_FIVE.dan.hex, accent: MINERAL.zheshi,
    paper: '#EFE5CE', note: '披麻皴 + 赭石花青 + 点苔',
  }),
  jiehua: Object.freeze({
    id: 'jiehua', zh: '界画', en: 'ruled-line',
    ink: INK_FIVE.jiao.hex, wash: MINERAL.shilv, accent: MINERAL.zhusha,
    paper: '#DEC9A2', note: '铁线界尺 + 石绿朱砂平涂 + 白粉',
  }),
  xieyi: Object.freeze({
    id: 'xieyi', zh: '写意', en: 'xieyi',
    ink: INK_FIVE.jiao.hex, wash: INK_FIVE.zhong.hex, accent: MINERAL.tenghuang,
    paper: '#F4EEE0', note: '减笔泼墨 + 干笔飞白 + 留白',
  }),
});

export const INK_PELICAN_STYLE_IDS = Object.freeze(Object.keys(INK_PELICAN_STYLES));

/**
 * Flatten a PelicanPose v2 into the parts a brush needs, with fallbacks for a
 * minimal pose. Pure; never mutates the pose.
 */
export function readRig(pose) {
  if (!pose || typeof pose !== 'object' || !pose.bike || !pose.pelican) {
    throw new TypeError('readRig: a PelicanPose with bike + pelican is required');
  }
  const b = pose.bike;
  const p = pose.pelican;
  const hip = p.hip ?? {x: 0, y: -150};
  const torso = p.torso ?? {x: hip.x, y: hip.y - 40, angle: 0, width: 70, height: 90};
  const bodySmooth = p.body?.smooth?.length
    ? p.body.smooth
    : blobPoints({x: torso.x, y: torso.y, rx: torso.width * 0.5, ry: torso.height * 0.5, rot: torso.angle, seed: 'fallback-body', points: 26, rough: 0.05});
  const neckPath = p.neckDetail?.path?.length
    ? p.neckDetail.path
    : [p.shoulder ?? {x: torso.x + 10, y: torso.y - 40}, p.neck ?? p.head ?? {x: torso.x + 30, y: torso.y - 90}];
  const neckWidths = p.neckDetail?.widths?.length
    ? p.neckDetail.widths
    : neckPath.map(() => 22);
  const headSmooth = p.headDetail?.smooth?.length
    ? p.headDetail.smooth
    : blobPoints({x: p.head?.x ?? 0, y: p.head?.y ?? 0, rx: p.head?.r ?? 18, ry: (p.head?.r ?? 18) * 1.05, seed: 'fallback-head', points: 18, rough: 0.04});
  const beakAngle = p.beak?.angle ?? 0;
  const beakLen = p.beak?.length ?? 60;
  const beakTop = p.beakDetail?.topOutline?.length
    ? p.beakDetail.topOutline
    : [
        {x: (p.beak?.x ?? 0) - 6, y: (p.beak?.y ?? 0) - 6},
        {x: (p.beak?.x ?? 0) + Math.cos(beakAngle) * beakLen, y: (p.beak?.y ?? 0) + Math.sin(beakAngle) * beakLen},
        {x: (p.beak?.x ?? 0) + Math.cos(beakAngle) * beakLen * 0.6, y: (p.beak?.y ?? 0) + Math.sin(beakAngle) * beakLen * 0.6 + 9},
      ];
  const pouch = p.beakDetail?.pouch ?? p.pouch ?? null;
  const pouchOutline = pouch?.outline?.length
    ? pouch.outline
    : pouch
      ? blobPoints({x: pouch.x, y: pouch.y, rx: pouch.rx ?? 24, ry: pouch.ry ?? 28, rot: pouch.angle ?? 0, seed: 'fallback-pouch', points: 16, rough: 0.06})
      : null;
  // Split the bill lens into its top edge and its gape line, and the pouch loop
  // into the hanging bag (everything below the gape). Without this split the gape
  // gets stroked three times and the bill reads as a wedge.
  const argMaxX = (arr) => {
    let k = 0;
    for (let i = 1; i < arr.length; i++) if (arr[i].x > arr[k].x) k = i;
    return k;
  };
  const topTip = argMaxX(beakTop);
  const pouchTip = pouchOutline ? argMaxX(pouchOutline) : -1;
  return {
    raw: pose,
    scale: pose.scale ?? 1,
    bike: {
      rear: b.rearWheel,
      front: b.frontWheel,
      crank: b.crank,
      pedalNear: b.pedalNear,
      pedalFar: b.pedalFar,
      seat: b.seat,
      grip: b.handlebarGrip,
      tubes: Array.isArray(b.tubes) ? b.tubes : [],
      barPath: Array.isArray(b.barPath) ? b.barPath : [],
      forkPath: Array.isArray(b.forkPath) ? b.forkPath : [],
      chain: b.chain ?? null,
      chainring: b.chainring ?? null,
      cog: b.cog ?? null,
      saddle: {rear: b.saddleRear, nose: b.saddleNose, top: b.saddleTop},
      crankNear: b.crankArmNear ?? null,
      crankFar: b.crankArmFar ?? null,
      pedalPlatformNear: b.pedalPlatformNear ?? null,
      pedalPlatformFar: b.pedalPlatformFar ?? null,
      spokeCount: b.spokeCount ?? 12,
      tyreWidth: b.tyreWidth ?? 6,
    },
    pelican: {
      hip,
      torso,
      shoulder: p.shoulder ?? {x: torso.x, y: torso.y - 30},
      neck: p.neck ?? null,
      head: p.head ?? {x: torso.x, y: torso.y - 90, r: 18},
      beak: p.beak ?? null,
      pouch,
      legNear: p.legNear,
      legFar: p.legFar,
      wingNear: p.wingNear,
      wingFar: p.wingFar,
      body: {smooth: bodySmooth, backLine: p.body?.backLine ?? [], outline: p.body?.outline ?? bodySmooth},
      neckDetail: {path: neckPath, widths: neckWidths, coverts: p.neckDetail?.coverts ?? []},
      headDetail: {smooth: headSmooth, eye: p.headDetail?.eye ?? null, outline: p.headDetail?.outline ?? headSmooth},
      beakDetail: {
        topOutline: beakTop,
        topEdge: beakTop.slice(0, topTip + 1),
        gapeEdge: beakTop.slice(topTip),
        pouchOutline,
        pouchLower: pouchOutline ? pouchOutline.slice(0, pouchTip + 1) : null,
        ridge: p.beakDetail?.ridge ?? [],
        gape: p.beakDetail?.gape ?? [],
        tip: p.beakDetail?.tip ?? null,
        hookTip: p.beakDetail?.hookTip ?? null,
      },
      crest: p.crest?.plumes ?? [],
      tail: p.tail?.feathers ?? [],
    },
  };
}

const ctxOf = (pose, options) => {
  const style = options.style ?? 'baimiao';
  const preset = INK_PELICAN_STYLES[style];
  if (!preset) throw new Error('drawInkPelican: unknown style "' + style + '" (have ' + INK_PELICAN_STYLE_IDS.join(', ') + ')');
  return {
    style,
    preset,
    U: (pose.scale ?? 1) * (options.widthScale ?? 1),
    ink: options.ink ?? preset.ink,
    wash: options.wash ?? preset.wash,
    accent: options.accent ?? preset.accent,
    paper: options.paper ?? preset.paper,
    alpha: options.alpha ?? 1,
    seed: options.seed ?? 'ink-rig-' + style,
    detail: options.detail ?? 1,
    rim: options.rim ?? 0,
  };
};

// ---------------------------------------------------------------------------
// shared sub-draws
// ---------------------------------------------------------------------------

function wheelSpokes(g, wheel, count, o, drawOne) {
  for (let i = 0; i < count; i++) {
    const a = wheel.angle + (i / count) * TAU;
    drawOne(a, i);
  }
}

function polylineOfTube(tube) {
  return [tube.a, tube.b];
}

function pouchPoly(pel) {
  const ol = pel.beakDetail.pouchOutline;
  return ol && ol.length >= 3 ? ol : null;
}

function beads(g, pts, o, {r = 1.6, color = null, alpha = 0.5, seed = 'beads'} = {}) {
  for (let i = 0; i < pts.length; i++) {
    dot(g, pts[i].x, pts[i].y, r * o.U * (0.6 + 0.9 * hashUnit(seed, i, 1)), {
      color: color ?? o.ink,
      alpha: alpha * o.alpha,
      seed: seed + i,
      squash: 0.9,
      ring: 0,
    });
  }
}

// ---------------------------------------------------------------------------
// 1. 白描 - pure contour, no fill
// ---------------------------------------------------------------------------
/**
 * Split an outline into the runs still visible outside a set of blocking shapes
 * (the 白描 answer to hidden-line removal: never draw what the pouch covers).
 */
function visibleRuns(points, blockers, margin = 0) {
  if (!points?.length) return [];
  if (!blockers?.length) return [points];
  const probes = margin > 0
    ? [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]]
    : [[0, 0]];
  const hidden = points.map((p) => blockers.some((poly) =>
    probes.every(([dx, dy]) => pointInPoly(poly, {x: p.x + dx, y: p.y + dy}))));
  if (!hidden.some(Boolean)) return [points];
  const runs = [];
  let cur = [];
  for (let i = 0; i < points.length; i++) {
    if (hidden[i]) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
    } else {
      cur.push(points[i]);
    }
  }
  if (cur.length > 1) runs.push(cur);
  // A closed loop split across the seam: join the tail run onto the head run.
  if (runs.length > 1 && !hidden[0] && !hidden[hidden.length - 1]) {
    const last = runs.pop();
    runs[0] = last.concat(runs[0]);
  }
  return runs;
}

function drawBaimiao(g, rig, o) {
  const U = o.U;
  const ink = o.ink;
  const lw = (v) => v * U;
  const seed = o.seed;
  const bike = rig.bike;
  const pel = rig.pelican;

  // Wheels: twin circles + evenly fanned spokes (游丝: no taper wobble).
  for (const [key, wheel] of [['rear', bike.rear], ['front', bike.front]]) {
    brushCircle(g, wheel.x, wheel.y, wheel.r - bike.tyreWidth * 0.32, {
      width: lw(2.05), color: ink, alpha: o.alpha, seed: seed + key + 'tyre', rough: 0.008, jitter: 0.03,
    });
    brushCircle(g, wheel.x, wheel.y, wheel.r - bike.tyreWidth * 1.05, {
      width: lw(1.35), color: ink, alpha: o.alpha * 0.9, seed: seed + key + 'rim', rough: 0.008, jitter: 0.03,
    });
    wheelSpokes(g, wheel, bike.spokeCount, o, (a, i) => {
      const r0 = lw(4.2);
      const r1 = wheel.r - bike.tyreWidth * 1.15;
      stroke(g, [
        {x: wheel.x + Math.cos(a) * r0, y: wheel.y + Math.sin(a) * r0},
        {x: wheel.x + Math.cos(a) * r1, y: wheel.y + Math.sin(a) * r1},
      ], {width: lw(1.05), color: ink, alpha: o.alpha * 0.82, seed: seed + key + 'sp' + i, taperIn: 0.08, taperOut: 0.14, jitter: 0.04});
    });
    brushCircle(g, wheel.x, wheel.y, lw(4.6), {width: lw(1.5), color: ink, alpha: o.alpha, seed: seed + key + 'hub', rough: 0.03});
  }

  // Frame: single even lines, the way a 白描 draughtsman would keep them.
  for (const tube of bike.tubes) {
    stroke(g, polylineOfTube(tube), {
      width: lw(Math.max(1.5, tube.w * 0.46)), color: ink, alpha: o.alpha,
      seed: seed + 'tube-' + tube.kind, taperIn: 0.05, taperOut: 0.12, jitter: 0.05,
    });
  }
  if (bike.chain) {
    for (const pts of [bike.chain.top, bike.chain.bottom]) {
      if (!Array.isArray(pts) || pts.length < 2) continue;
      stroke(g, pts, {width: lw(0.95), color: ink, alpha: o.alpha * 0.75, seed: seed + 'chain', taperIn: 0.1, taperOut: 0.1});
    }
  }
  if (bike.chainring) brushCircle(g, bike.chainring.x, bike.chainring.y, bike.chainring.r, {width: lw(1.2), color: ink, alpha: o.alpha * 0.85, seed: seed + 'cr', rough: 0.01});
  if (bike.cog) brushCircle(g, bike.cog.x, bike.cog.y, bike.cog.r, {width: lw(1.0), color: ink, alpha: o.alpha * 0.8, seed: seed + 'cog', rough: 0.01});
  if (bike.barPath.length > 1) {
    stroke(g, bike.barPath, {width: lw(1.9), color: ink, alpha: o.alpha, seed: seed + 'bar', taperIn: 0.06, taperOut: 0.16, jitter: 0.06});
  }
  if (bike.saddle.rear && bike.saddle.nose) {
    stroke(g, [bike.saddle.rear, bike.saddle.top, bike.saddle.nose], {
      width: lw(2.1), color: ink, alpha: o.alpha, seed: seed + 'saddle', taperIn: 0.05, taperOut: 0.2, jitter: 0.05,
    });
  }
  for (const [key, plat] of [['n', bike.pedalPlatformNear], ['f', bike.pedalPlatformFar]]) {
    if (!plat) continue;
    stroke(g, [{x: plat.topA.x, y: plat.topA.y}, {x: plat.topB.x, y: plat.topB.y}], {
      width: lw(1.5), color: ink, alpha: o.alpha * (key === 'f' ? 0.6 : 1), seed: seed + 'plat' + key, taperIn: 0.05, taperOut: 0.05,
    });
  }

  // Far wing + far leg first (behind the body).
  drawBaimiaoWing(g, pel.wingFar, o, true);
  drawBaimiaoLeg(g, pel.legFar, o, true);

  // Body contour.
  contour(g, pel.body.smooth, {
    width: lw(2.15), color: ink, alpha: o.alpha, seed: seed + 'body',
    taperIn: 0, taperOut: 0, jitter: 0.035, wobble: lw(0.25), belly: 0.05, minScale: 0.72,
  });
  // Back line as a second, lighter pass (白描 keeps a "structure" line inside).
  if (pel.body.backLine?.length > 2) {
    stroke(g, pel.body.backLine, {width: lw(1.0), color: ink, alpha: o.alpha * 0.5, seed: seed + 'back', taperIn: 0.2, taperOut: 0.3, jitter: 0.05});
  }
  // Neck: two contour lines offset by the pose's own neck width.
  const neck = pel.neckDetail;
  const half = neck.widths.map((w) => Math.max(0.6, w * 0.5));
  const left = neck.path.map((p, i) => {
    const a = neck.path[Math.max(0, i - 1)];
    const b = neck.path[Math.min(neck.path.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return {x: p.x - (dy / len) * half[i], y: p.y + (dx / len) * half[i]};
  });
  const right = neck.path.map((p, i) => {
    const a = neck.path[Math.max(0, i - 1)];
    const b = neck.path[Math.min(neck.path.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return {x: p.x + (dy / len) * half[i], y: p.y - (dx / len) * half[i]};
  });
  stroke(g, left, {width: lw(1.85), color: ink, alpha: o.alpha, seed: seed + 'neckL', taperIn: 0.12, taperOut: 0.1, jitter: 0.04});
  stroke(g, right, {width: lw(1.85), color: ink, alpha: o.alpha, seed: seed + 'neckR', taperIn: 0.12, taperOut: 0.1, jitter: 0.04});
  // Neck coverts: short feather ticks.
  for (let i = 0; i < neck.coverts.length; i++) {
    const f = neck.coverts[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(1.0), color: ink, alpha: o.alpha * 0.55, seed: seed + 'ncov' + i, taperIn: 0.15, taperOut: 0.5});
  }

  // Head: hide the arc the pouch would cover (白描 draws no hidden line).
  const pouchLoop = pouchPoly(pel);
  const headRuns = pouchLoop
    ? visibleRuns(pel.headDetail.smooth, [pouchLoop], lw(0.5))
    : [pel.headDetail.smooth];
  for (let i = 0; i < headRuns.length; i++) {
    stroke(g, headRuns[i], {
      width: lw(1.95), color: ink, alpha: o.alpha, seed: seed + 'head' + i,
      taperIn: 0.04, taperOut: 0.04, jitter: 0.03,
    });
  }
  // Eye: ring + pupil (白描 draws the eye, it does not dot it solid).
  const eye = pel.headDetail.eye;
  if (eye) {
    brushCircle(g, eye.x, eye.y, eye.r * 0.82, {width: lw(1.25), color: ink, alpha: o.alpha, seed: seed + 'eye', rough: 0.02, jitter: 0.04});
    dot(g, eye.x + eye.r * 0.12, eye.y - eye.r * 0.06, eye.r * 0.3, {color: ink, alpha: o.alpha, seed: seed + 'pupil', ring: 0, squash: 1});
  }
  // Bill: upper outline, gape line and ridge.
  stroke(g, pel.beakDetail.topOutline, {width: lw(1.75), color: ink, alpha: o.alpha, seed: seed + 'bill', taperIn: 0.06, taperOut: 0.25, jitter: 0.04});
  if (pel.beakDetail.ridge?.length > 2) {
    stroke(g, pel.beakDetail.ridge, {width: lw(0.8), color: ink, alpha: o.alpha * 0.4, seed: seed + 'ridge', taperIn: 0.15, taperOut: 0.35});
  }
  // Pouch: only the hanging bag - its top edge IS the gape we just drew.
  const pouch = pouchPoly(pel);
  if (pouch) {
    const bag = pel.beakDetail.pouchLower ?? pouch;
    stroke(g, bag, {width: lw(1.7), color: ink, alpha: o.alpha, seed: seed + 'pouch', taperIn: 0.02, taperOut: 0.12, jitter: 0.035});
    // 2-3 inner lines describe the sag without shading.
    for (let i = 0; i < 3; i++) {
      const t = 0.3 + i * 0.2;
      const idx = Math.min(pouch.length - 1, Math.round(t * (pouch.length - 1)));
      const p = pouch[idx];
      stroke(g, [{x: p.x, y: p.y - lw(2)}, {x: p.x + lw(3 + i * 2), y: p.y + lw(7 + i * 3)}], {
        width: lw(0.9), color: ink, alpha: o.alpha * 0.4, seed: seed + 'pouchin' + i, taperIn: 0.2, taperOut: 0.6,
      });
    }
  }
  // Crest + tail.
  for (let i = 0; i < pel.crest.length; i++) {
    const f = pel.crest[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(1.0), color: ink, alpha: o.alpha * 0.75, seed: seed + 'crest' + i, taperIn: 0.05, taperOut: 0.8});
  }
  for (let i = 0; i < pel.tail.length; i++) {
    const f = pel.tail[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(1.5), color: ink, alpha: o.alpha * 0.8, seed: seed + 'tail' + i, taperIn: 0.05, taperOut: 0.6});
  }

  drawBaimiaoLeg(g, pel.legNear, o, false);
  drawBaimiaoWing(g, pel.wingNear, o, false);
}

function drawBaimiaoLeg(g, leg, o, far) {
  if (!leg) return;
  const U = o.U;
  const a = o.alpha * (far ? 0.55 : 1);
  const lw = (v) => v * U;
  const seed = o.seed + (far ? 'lf' : 'ln');
  stroke(g, [leg.hip, leg.knee], {width: lw(2.0), color: o.ink, alpha: a, seed: seed + 'thigh', taperIn: 0.04, taperOut: 0.06, jitter: 0.05});
  stroke(g, [leg.knee, leg.ankle], {width: lw(1.6), color: o.ink, alpha: a, seed: seed + 'shin', taperIn: 0.04, taperOut: 0.08, jitter: 0.05});
  const foot = leg.foot;
  if (foot?.outline) {
    contour(g, foot.outline, {width: lw(1.2), color: o.ink, alpha: a, seed: seed + 'foot', taperIn: 0, taperOut: 0, jitter: 0.03});
  }
  for (const [k, toe] of [['a', foot?.toeA], ['b', foot?.toeB], ['c', foot?.toeC]]) {
    if (!toe) continue;
    stroke(g, [leg.ankle, toe], {width: lw(0.85), color: o.ink, alpha: a * 0.7, seed: seed + 'toe' + k, taperIn: 0.1, taperOut: 0.3});
  }
}

function drawBaimiaoWing(g, wing, o, far) {
  if (!wing) return;
  const U = o.U;
  const a = o.alpha * (far ? 0.55 : 1);
  const lw = (v) => v * U;
  const seed = o.seed + (far ? 'wf' : 'wn');
  if (wing.outline?.length) {
    contour(g, wing.outline, {width: lw(1.6), color: o.ink, alpha: a, seed: seed + 'out', taperIn: 0, taperOut: 0, jitter: 0.03, minScale: 0.8});
  }
  stroke(g, [wing.shoulder, wing.elbow, wing.wrist], {width: lw(1.5), color: o.ink, alpha: a, seed: seed + 'arm', taperIn: 0.05, taperOut: 0.06, jitter: 0.05});
  for (let i = 0; i < (wing.leading?.length ?? 0); i++) {
    const p = wing.leading[i];
    if (i === 0) continue;
    stroke(g, [wing.leading[i - 1], p], {width: lw(0.8), color: o.ink, alpha: a * 0.45, seed: seed + 'lead' + i, taperIn: 0.1, taperOut: 0.4});
  }
  for (let i = 0; i < (wing.primaries?.length ?? 0); i++) {
    const f = wing.primaries[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(Math.max(0.9, (f.width ?? 5) * 0.24)), color: o.ink, alpha: a * 0.9, seed: seed + 'prim' + i, taperIn: 0.05, taperOut: 0.65});
  }
  for (let i = 0; i < (wing.coverts?.length ?? 0); i++) {
    const f = wing.coverts[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(0.9), color: o.ink, alpha: a * 0.5, seed: seed + 'cov' + i, taperIn: 0.15, taperOut: 0.5});
  }
  for (let i = 0; i < (wing.gripFeathers?.length ?? 0); i++) {
    const f = wing.gripFeathers[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: lw(0.9), color: o.ink, alpha: a * 0.6, seed: seed + 'grip' + i, taperIn: 0.1, taperOut: 0.5});
  }
}

// ---------------------------------------------------------------------------
// 2. 拓片 - flat relief silhouette with white grooves
// ---------------------------------------------------------------------------
function drawRubbing(g, rig, o) {
  const U = o.U;
  const seed = o.seed;
  const bike = rig.bike;
  const pel = rig.pelican;
  const ink = o.ink;
  const paper = o.paper;
  const w = (v) => v * U;
  // detail scales the decorative carving only (pits, flakes, chisel, hatch
  // density). 1 = full, 0.5 = roughly half the marks for a tighter frame budget.
  const dt = clamp(o.detail ?? 1, 0.2, 2);
  const marks = (n) => Math.max(0, Math.round(n * dt));
  const pal = {ink, paper, gap: w(0.85), alpha: o.alpha, detail: dt};

  // Wheels: solid discs with white spoke grooves (阴刻 inside a 阳刻 mass).
  for (const [key, wheel] of [['rear', bike.rear], ['front', bike.front]]) {
    const disc = blobPoints({x: wheel.x, y: wheel.y, rx: wheel.r - w(0.8), ry: wheel.r - w(0.8), seed: seed + key + 'disc', points: 30, rough: 0.012});
    reliefFill(g, disc, {...pal, mode: 'yang', seed: seed + key + 'disc', hatch: false, rough: w(0.35)});
    wheelSpokes(g, wheel, Math.min(10, bike.spokeCount), o, (a, i) => {
      reliefStroke(g, [
        {x: wheel.x + Math.cos(a) * w(3.4), y: wheel.y + Math.sin(a) * w(3.4)},
        {x: wheel.x + Math.cos(a) * (wheel.r - w(3.6)), y: wheel.y + Math.sin(a) * (wheel.r - w(3.6))},
      ], {...pal, mode: 'yin', width: w(1.5), seed: seed + key + 'sp' + i});
    });
    reliefFill(g, blobPoints({x: wheel.x, y: wheel.y, rx: w(3.6), ry: w(3.6), seed: seed + key + 'hub', points: 12, rough: 0.1}), {...pal, mode: 'yin', seed: seed + key + 'hub', hatch: false});
    pitting(g, disc, {...pal, seed: seed + key + 'pit', count: marks(14)});
    flaking(g, disc, {...pal, seed: seed + key + 'flk', count: marks(6), maxR: w(2.2), minR: w(0.7)});
  }

  // Frame: heavy raised tubes.
  for (const tube of bike.tubes) {
    reliefStroke(g, polylineOfTube(tube), {...pal, mode: 'yang', width: w(Math.max(2.4, tube.w * 0.95)), seed: seed + 'tube-' + tube.kind});
  }
  if (bike.barPath.length > 1) reliefStroke(g, bike.barPath, {...pal, mode: 'yang', width: w(2.6), seed: seed + 'bar'});
  if (bike.saddle.rear && bike.saddle.nose) {
    reliefStroke(g, [bike.saddle.rear, bike.saddle.top, bike.saddle.nose], {...pal, mode: 'yang', width: w(3.6), seed: seed + 'saddle'});
  }
  if (bike.chainring) {
    reliefStroke(g, Array.from({length: 15}, (_, i) => {
      const a = (i / 14) * TAU;
      return {x: bike.chainring.x + Math.cos(a) * bike.chainring.r, y: bike.chainring.y + Math.sin(a) * bike.chainring.r};
    }), {...pal, mode: 'yin', width: w(1.4), seed: seed + 'cr'});
  }
  for (const [key, arm] of [['n', bike.crankNear], ['f', bike.crankFar]]) {
    if (!arm) continue;
    reliefStroke(g, [arm.a, arm.b], {...pal, mode: 'yang', width: w(key === 'f' ? 2.2 : 3.4), seed: seed + 'crank' + key});
  }
  for (const [key, plat] of [['n', bike.pedalPlatformNear], ['f', bike.pedalPlatformFar]]) {
    if (!plat) continue;
    reliefStroke(g, [{x: plat.topA.x, y: plat.topA.y}, {x: plat.topB.x, y: plat.topB.y}], {...pal, mode: 'yang', width: w(2.4), seed: seed + 'plat' + key});
  }

  // Far limbs behind.
  rubbingLimb(g, pel.legFar, o, {far: true, kind: 'leg'});
  rubbingLimb(g, pel.wingFar, o, {far: true, kind: 'wing'});

  // Body: the main raised mass.
  const bodyPoly = pel.body.smooth;
  // hatch:false - the explicit reliefHatch below is the only groove pass, two
  // overlapping lattices turn the body into a waffle at 2x.
  reliefFill(g, bodyPoly, {...pal, mode: 'yang', seed: seed + 'body', hatch: false, rough: w(0.5)});
  reliefHatch(g, bodyPoly, {...pal, seed: seed + 'bodyh', gap: w(7) / dt, angle: -0.5, width: w(1.1), alpha: o.alpha * 0.55});
  pitting(g, bodyPoly, {...pal, seed: seed + 'bodypit', count: marks(26)});
  flaking(g, bodyPoly, {...pal, seed: seed + 'bodyflk', count: marks(9), maxR: w(4)});
  chiselMarks(g, bodyPoly, {...pal, seed: seed + 'bodych', count: marks(10), len: w(5)});

  // Neck as a filled ribbon with a white separation line from the body.
  const neck = pel.neckDetail;
  const neckPts = neck.path;
  const neckW = neck.widths.map((v) => Math.max(w(1.2), v * 0.92));
  stroke(g, neckPts, {width: neckW, color: paper, alpha: o.alpha * 0.9, seed: seed + 'neckwall', taperIn: 0.04, taperOut: 0.1, smooth: true});
  stroke(g, neckPts, {width: neckW.map((v) => v - w(1.7)), color: ink, alpha: o.alpha, seed: seed + 'neckink', taperIn: 0.05, taperOut: 0.1, smooth: true});

  // Head + bill + pouch.
  reliefFill(g, pel.headDetail.smooth, {...pal, mode: 'yang', seed: seed + 'head', hatch: false, rough: w(0.35)});
  reliefFill(g, pel.beakDetail.topOutline, {...pal, mode: 'yang', seed: seed + 'bill', hatch: false, rough: w(0.25)});
  const pouch = pouchPoly(pel);
  if (pouch) {
    reliefFill(g, pouch, {...pal, mode: 'yang', seed: seed + 'pouch', hatch: false, rough: w(0.4)});
    reliefHatch(g, pouch, {...pal, seed: seed + 'pouchh', gap: w(6), angle: 1.1, width: w(1.0), alpha: o.alpha * 0.5, count: 4});
  }
  const eye = pel.headDetail.eye;
  if (eye) {
    dot(g, eye.x, eye.y, Math.max(w(1.3), eye.r * 0.5), {color: paper, alpha: o.alpha * 0.95, seed: seed + 'eye', ring: 0, squash: 1});
    dot(g, eye.x, eye.y, Math.max(w(0.6), eye.r * 0.22), {color: ink, alpha: o.alpha, seed: seed + 'eye2', ring: 0, squash: 1});
  }

  // Feathers as raised BODIES: a hairline yang stroke leaves two paper walls
  // around a black line and reads as white whiskers on a black sheet.
  const feather = (f, i, prefix, wide) => {
    const tip = {x: f.base.x + (f.tip.x - f.base.x) * 0.82, y: f.base.y + (f.tip.y - f.base.y) * 0.82};
    const mid = {x: f.ctrl?.x ?? (f.base.x + tip.x) / 2, y: f.ctrl?.y ?? (f.base.y + tip.y) / 2};
    const quad = [{x: f.base.x, y: f.base.y}, mid, tip];
    reliefStroke(g, quad, {...pal, mode: 'yang', width: w(Math.max(wide, (f.width ?? 6) * 0.85)), seed: seed + prefix + i});
  };
  for (let i = 0; i < pel.crest.length; i++) feather(pel.crest[i], i, 'crest', 2.6);
  for (let i = 0; i < pel.tail.length; i += 1) feather(pel.tail[i], i, 'tail', 3.4);

  rubbingLimb(g, pel.legNear, o, {far: false, kind: 'leg'});
  rubbingLimb(g, pel.wingNear, o, {far: false, kind: 'wing'});
}

function rubbingLimb(g, limb, o, {far, kind}) {
  if (!limb) return;
  const U = o.U;
  const w = (v) => v * U;
  const pal = {ink: o.ink, paper: o.paper, gap: w(0.8), alpha: o.alpha * (far ? 0.72 : 1)};
  const seed = o.seed + (far ? ':far' : ':near') + ':' + kind;
  if (kind === 'leg') {
    reliefStroke(g, [limb.hip, limb.knee], {...pal, mode: 'yang', width: w(5.4), seed: seed + 'thigh'});
    reliefStroke(g, [limb.knee, limb.ankle], {...pal, mode: 'yang', width: w(3.8), seed: seed + 'shin'});
    if (limb.foot?.outline) reliefFill(g, limb.foot.outline, {...pal, mode: 'yang', seed: seed + 'foot', hatch: false, rough: w(0.2)});
    return;
  }
  const dtl = clamp(o.detail ?? 1, 0.2, 2);
  if (limb.outline?.length) {
    reliefFill(g, limb.outline, {...pal, mode: 'yang', seed: seed + 'out', hatch: true, rough: w(0.3), gap: w(5) / dtl});
    reliefHatch(g, limb.outline, {...pal, seed: seed + 'outh', gap: w(5) / dtl, angle: -0.35, width: w(0.9), alpha: pal.alpha * 0.5, count: Math.max(2, Math.round(5 * dtl))});
  }
  // Primaries are grooves IN the raised wing, so clip them to the wing mass:
  // otherwise they escape the silhouette and read as a spiky tail.
  const primaries = () => {
    for (let i = 0; i < (limb.primaries?.length ?? 0); i++) {
      const f = limb.primaries[i];
      reliefStroke(g, [f.base, f.ctrl, f.tip], {...pal, mode: 'yin', width: w(Math.max(0.9, (f.width ?? 5) * 0.26)), seed: seed + 'p' + i});
    }
  };
  if (limb.outline?.length > 2) {
    g.save();
    smoothPath(g, limb.outline, true);
    g.clip();
    primaries();
    g.restore();
  } else {
    primaries();
  }
}

// ---------------------------------------------------------------------------
// 3. 山水 - 减笔 plus 皴 plus pale mineral colour
// ---------------------------------------------------------------------------
function drawShanshui(g, rig, o) {
  const U = o.U;
  const seed = o.seed;
  const bike = rig.bike;
  const pel = rig.pelican;
  const ink = o.ink;
  const zhe = MINERAL.zheshi;
  const qing = MINERAL.huaqing;
  const w = (v) => v * U;

  // Soft wet shadow on the ground (one wash, no ellipse outline).
  for (const wheel of [bike.rear, bike.front]) {
    washBlob(g, {x: wheel.x + w(2), y: wheel.y + wheel.r + w(1.5), rx: w(26), ry: w(5), seed: seed + 'sh' + wheel.x, color: ink, alpha: o.alpha * 0.16, layers: 1, rim: 0, granulation: 0.2});
  }

  // Wheels: pale ink rings, a few spokes, dry brush where the brush lifts.
  for (const [key, wheel] of [['rear', bike.rear], ['front', bike.front]]) {
    brushCircle(g, wheel.x, wheel.y, wheel.r - w(1.4), {
      width: w(2.0), color: o.wash, alpha: o.alpha * 0.85, seed: seed + key + 'ring', rough: 0.02, dry: 0.12, wet: 0.2, jitter: 0.16,
    });
    wheelSpokes(g, wheel, 8, o, (a, i) => {
      stroke(g, [
        {x: wheel.x + Math.cos(a) * w(3), y: wheel.y + Math.sin(a) * w(3)},
        {x: wheel.x + Math.cos(a) * (wheel.r - w(3.5)), y: wheel.y + Math.sin(a) * (wheel.r - w(3.5))},
      ], {width: w(1.0), color: o.wash, alpha: o.alpha * 0.5, seed: seed + key + 'sp' + i, taperIn: 0.2, taperOut: 0.4, dry: 0.2});
    });
    dot(g, wheel.x, wheel.y, w(2.6), {color: ink, alpha: o.alpha * 0.8, seed: seed + key + 'hub', wet: 0.2});
  }

  // Frame: 花青 wash under a 重墨 line.
  for (const tube of bike.tubes) {
    const pts = polylineOfTube(tube);
    stroke(g, pts, {width: w(tube.w * 0.9), color: qing, alpha: o.alpha * 0.32, seed: seed + 'tw-' + tube.kind, taperIn: 0.05, taperOut: 0.1, wet: 0.3});
    stroke(g, pts, {width: w(Math.max(1.1, tube.w * 0.38)), color: ink, alpha: o.alpha * 0.92, seed: seed + 't-' + tube.kind, taperIn: 0.05, taperOut: 0.15, dry: 0.1, jitter: 0.1});
  }
  if (bike.barPath.length > 1) {
    stroke(g, bike.barPath, {width: w(2.2), color: ink, alpha: o.alpha * 0.9, seed: seed + 'bar', taperIn: 0.06, taperOut: 0.2, dry: 0.12, jitter: 0.1});
  }
  if (bike.saddle.rear && bike.saddle.nose) {
    stroke(g, [bike.saddle.rear, bike.saddle.top, bike.saddle.nose], {width: w(3.0), color: ink, alpha: o.alpha * 0.9, seed: seed + 'saddle', taperIn: 0.04, taperOut: 0.25, dry: 0.2});
  }
  if (bike.chainring) brushCircle(g, bike.chainring.x, bike.chainring.y, bike.chainring.r, {width: w(1.3), color: ink, alpha: o.alpha * 0.6, seed: seed + 'cr', rough: 0.02, dry: 0.2});

  // Far limbs.
  shanshuiLeg(g, pel.legFar, o, true);

  // Body: pale 赭石 wash + contour + 披麻 inside + 点苔 on the back.
  const bodyPoly = pel.body.smooth;
  softFill(g, bodyPoly, {color: zhe, alpha: o.alpha * 0.26, seed: seed + 'bodywash', tide: 0.35});
  softFill(g, bodyPoly, {color: ink, alpha: o.alpha * 0.1, seed: seed + 'bodyink', tide: 0});
  contour(g, bodyPoly, {width: w(2.3), color: ink, alpha: o.alpha * 0.92, seed: seed + 'body', taperIn: 0, taperOut: 0, dry: 0.18, wet: 0.2, jitter: 0.14, wobble: w(0.3), minScale: 0.8});
  hempCun(g, bodyPoly, {color: o.wash, alpha: o.alpha * 0.3, scale: w(9), seed: seed + 'bodyhemp', angle: Math.PI * 0.62, density: 0.5, length: 2.0});
  if (pel.body.backLine?.length > 2) {
    mossOnRidge(g, pel.body.backLine, {count: 6, seed: seed + 'moss', r: w(1.9), color: ink, alpha: o.alpha * 0.75, spread: w(9)});
  }

  // Neck: wet brush with a 淡墨 core.
  const neck = pel.neckDetail;
  stroke(g, neck.path, {
    width: neck.widths.map((v) => v * 0.9), color: ink, alpha: o.alpha * 0.9,
    seed: seed + 'neck', taperIn: 0.05, taperOut: 0.12, wet: 0.35, dry: 0.12, smooth: true, jitter: 0.1,
  });
  stroke(g, neck.path, {
    width: neck.widths.map((v) => v * 0.5), color: o.wash, alpha: o.alpha * 0.25,
    seed: seed + 'neckwash', taperIn: 0.1, taperOut: 0.2, wet: 0.6, smooth: true,
  });

  // Head + bill + pouch with 淡彩.
  const headPoly = pel.headDetail.smooth;
  softFill(g, headPoly, {color: zhe, alpha: o.alpha * 0.3, seed: seed + 'headwash', tide: 0.2});
  contour(g, headPoly, {width: w(1.9), color: ink, alpha: o.alpha * 0.92, seed: seed + 'head', taperIn: 0, taperOut: 0, dry: 0.1, jitter: 0.1, minScale: 0.85});
  const eye = pel.headDetail.eye;
  if (eye) {
    dot(g, eye.x, eye.y, Math.max(w(1.2), eye.r * 0.42), {color: ink, alpha: o.alpha, seed: seed + 'eye', wet: 0.3, ring: 0.3});
  }
  stroke(g, pel.beakDetail.topOutline, {width: w(2.3), color: ink, alpha: o.alpha * 0.95, seed: seed + 'bill', taperIn: 0.02, taperOut: 0.3, dry: 0.15, jitter: 0.1});
  const pouch = pouchPoly(pel);
  if (pouch) {
    softFill(g, pouch, {color: zhe, alpha: o.alpha * 0.3, seed: seed + 'pouchw', tide: 0.3});
    contour(g, pouch, {width: w(1.9), color: ink, alpha: o.alpha * 0.9, seed: seed + 'pouch', taperIn: 0, taperOut: 0, dry: 0.2, jitter: 0.12, minScale: 0.8});
  }
  for (let i = 0; i < pel.crest.length; i++) {
    const f = pel.crest[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(1.3), color: ink, alpha: o.alpha * 0.7, seed: seed + 'crest' + i, taperIn: 0.05, taperOut: 0.8, dry: 0.3});
  }
  for (let i = 0; i < pel.tail.length; i++) {
    const f = pel.tail[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(Math.max(1.5, f.width * 0.4)), color: ink, alpha: o.alpha * 0.8, seed: seed + 'tail' + i, taperIn: 0.05, taperOut: 0.7, dry: 0.25});
  }

  shanshuiLeg(g, pel.legNear, o, false);
  shanshuiWing(g, pel.wingNear, o, false);
  shanshuiWing(g, pel.wingFar, o, true);
}

function shanshuiLeg(g, leg, o, far) {
  if (!leg) return;
  const U = o.U;
  const w = (v) => v * U;
  const a = o.alpha * (far ? 0.6 : 1);
  const seed = o.seed + (far ? 'lf' : 'ln');
  stroke(g, [leg.hip, leg.knee], {width: w(4.4), color: o.ink, alpha: a, seed: seed + 'thigh', taperIn: 0.05, taperOut: 0.1, wet: 0.2, jitter: 0.12});
  stroke(g, [leg.knee, leg.ankle], {width: w(3.2), color: o.ink, alpha: a, seed: seed + 'shin', taperIn: 0.05, taperOut: 0.12, wet: 0.15, jitter: 0.12});
  if (leg.foot?.outline) {
    softFill(g, leg.foot.outline, {color: MINERAL.zheshi, alpha: a * 0.3, seed: seed + 'footw', tide: 0.2});
    contour(g, leg.foot.outline, {width: w(1.4), color: o.ink, alpha: a, seed: seed + 'foot', taperIn: 0, taperOut: 0, jitter: 0.08});
  }
  for (const [k, toe] of [['a', leg.foot?.toeA], ['b', leg.foot?.toeB], ['c', leg.foot?.toeC]]) {
    if (!toe) continue;
    stroke(g, [leg.ankle, toe], {width: w(1.1), color: o.ink, alpha: a * 0.7, seed: seed + 'toe' + k, taperIn: 0.1, taperOut: 0.4, dry: 0.2});
  }
}

function shanshuiWing(g, wing, o, far) {
  if (!wing) return;
  const U = o.U;
  const w = (v) => v * U;
  const a = o.alpha * (far ? 0.6 : 1);
  const seed = o.seed + (far ? 'wf' : 'wn');
  if (wing.outline?.length) {
    softFill(g, wing.outline, {color: o.wash, alpha: a * 0.18, seed: seed + 'wfill', tide: 0.2});
    contour(g, wing.outline, {width: w(1.9), color: o.ink, alpha: a * 0.9, seed: seed + 'out', taperIn: 0, taperOut: 0, dry: 0.2, jitter: 0.12, minScale: 0.82});
  }
  stroke(g, [wing.shoulder, wing.elbow, wing.wrist], {width: w(3.0), color: o.ink, alpha: a * 0.85, seed: seed + 'arm', taperIn: 0.05, taperOut: 0.15, dry: 0.15, jitter: 0.12});
  for (let i = 0; i < (wing.primaries?.length ?? 0); i++) {
    const f = wing.primaries[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(Math.max(1.2, (f.width ?? 5) * 0.3)), color: o.ink, alpha: a * 0.75, seed: seed + 'prim' + i, taperIn: 0.05, taperOut: 0.7, dry: 0.3, jitter: 0.14});
  }
  for (let i = 0; i < (wing.coverts?.length ?? 0); i++) {
    const f = wing.coverts[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(1.2), color: o.ink, alpha: a * 0.45, seed: seed + 'cov' + i, taperIn: 0.15, taperOut: 0.5});
  }
}

// ---------------------------------------------------------------------------
// 4. 界画 - ruled lines, flat mineral colour, no tremor
// ---------------------------------------------------------------------------
function drawJiehua(g, rig, o) {
  const U = o.U;
  const seed = o.seed;
  const bike = rig.bike;
  const pel = rig.pelican;
  const ink = o.ink;
  const w = (v) => v * U;
  const line = (pts, width, color, alpha, sd, extra = {}) => stroke(g, pts, {
    width: w(width), color, alpha: alpha * o.alpha, seed: sd,
    taperIn: 0, taperOut: 0, jitter: 0, wobble: 0, dry: 0, wet: 0, belly: 0, smooth: false, round: false, ...extra,
  });

  // Wheels: two exact circles + 16 exact spokes + gilt hub.
  for (const [key, wheel] of [['rear', bike.rear], ['front', bike.front]]) {
    const ring = Array.from({length: 64}, (_, i) => {
      const a = (i / 64) * TAU;
      return {x: wheel.x + Math.cos(a) * (wheel.r - w(1.2)), y: wheel.y + Math.sin(a) * (wheel.r - w(1.2))};
    });
    line(ring.concat([ring[0]]), 1.7, ink, 1, seed + key + 'ring');
    const ring2 = Array.from({length: 48}, (_, i) => {
      const a = (i / 48) * TAU;
      return {x: wheel.x + Math.cos(a) * (wheel.r - w(5.4)), y: wheel.y + Math.sin(a) * (wheel.r - w(5.4))};
    });
    line(ring2.concat([ring2[0]]), 0.9, MINERAL.jin, 0.55, seed + key + 'ring2');
    for (let i = 0; i < 16; i++) {
      const a = wheel.angle + (i / 16) * TAU;
      line([
        {x: wheel.x + Math.cos(a) * w(3.4), y: wheel.y + Math.sin(a) * w(3.4)},
        {x: wheel.x + Math.cos(a) * (wheel.r - w(6)), y: wheel.y + Math.sin(a) * (wheel.r - w(6))},
      ], 0.85, ink, 0.85, seed + key + 'sp' + i);
    }
    g.save();
    g.globalAlpha = o.alpha * 0.9;
    g.fillStyle = MINERAL.jin;
    g.beginPath();
    g.arc(wheel.x, wheel.y, w(3.2), 0, TAU);
    g.fill();
    g.restore();
  }

  // Frame: double ruled lines with a flat 石绿 field between them.
  for (const tube of bike.tubes) {
    const pts = polylineOfTube(tube);
    const half = Math.max(w(1.6), tube.w * 0.36 * U);
    const a = [pts[0], pts[1]];
    stroke(g, a, {width: half * 2.2, color: MINERAL.shilv, alpha: o.alpha * 0.5, seed: seed + 'fill-' + tube.kind, taperIn: 0, taperOut: 0, jitter: 0, wobble: 0});
    const n = {x: -(a[1].y - a[0].y), y: a[1].x - a[0].x};
    const len = Math.hypot(n.x, n.y) || 1;
    const nx = (n.x / len) * half;
    const ny = (n.y / len) * half;
    line([{x: a[0].x + nx, y: a[0].y + ny}, {x: a[1].x + nx, y: a[1].y + ny}], 1.0, ink, 1, seed + 'e1-' + tube.kind);
    line([{x: a[0].x - nx, y: a[0].y - ny}, {x: a[1].x - nx, y: a[1].y - ny}], 1.0, ink, 1, seed + 'e2-' + tube.kind);
  }
  if (bike.barPath.length > 1) line(bike.barPath, 1.5, ink, 1, seed + 'bar');
  if (bike.saddle.rear && bike.saddle.nose) {
    stroke(g, [bike.saddle.rear, bike.saddle.top, bike.saddle.nose], {width: w(3.0), color: MINERAL.zhusha, alpha: o.alpha * 0.85, seed: seed + 'saddle', taperIn: 0.02, taperOut: 0.1, jitter: 0, wobble: 0});
    line([bike.saddle.rear, bike.saddle.nose], 0.9, ink, 0.9, seed + 'saddleline');
  }
  if (bike.chainring) {
    const ring = Array.from({length: 40}, (_, i) => {
      const a = (i / 40) * TAU;
      return {x: bike.chainring.x + Math.cos(a) * bike.chainring.r, y: bike.chainring.y + Math.sin(a) * bike.chainring.r};
    });
    line(ring.concat([ring[0]]), 1.0, MINERAL.jin, 0.9, seed + 'cr');
  }

  // Far limbs first.
  jiehuaLeg(g, pel.legFar, o, true);
  jiehuaWing(g, pel.wingFar, o, true);

  // Body: opaque 白粉 with a crisp 铁线 outline and an even feather lattice.
  const bodyPoly = pel.body.smooth;
  g.save();
  g.globalAlpha = o.alpha;
  g.fillStyle = withAlpha(MINERAL.baifen, 0.94);
  g.beginPath();
  g.moveTo(bodyPoly[0].x, bodyPoly[0].y);
  for (let i = 1; i < bodyPoly.length; i++) g.lineTo(bodyPoly[i].x, bodyPoly[i].y);
  g.closePath();
  g.fill();
  g.restore();
  line(bodyPoly.concat([bodyPoly[0]]), 1.35, ink, 1, seed + 'body');
  // Even feather rows: the gongbi trade mark.
  hatch(g, bodyPoly, {angle: 0.22, gap: w(7), width: w(0.8), color: MINERAL.huaqing, alpha: o.alpha * 0.3, seed: seed + 'frow', dry: 0, wobble: 0});
  // 石绿 collar and 赭石 back band.
  const back = pel.body.backLine;
  if (back?.length > 2) line(back, 1.2, MINERAL.zheshi, 0.7, seed + 'backline');

  // Neck: filled ribbon, crisp edges, 赭石 wash inside.
  const neck = pel.neckDetail;
  stroke(g, neck.path, {width: neck.widths.map((v) => v * 0.9), color: withAlpha(MINERAL.baifen, 0.95), alpha: o.alpha, seed: seed + 'neckfill', taperIn: 0.02, taperOut: 0.04, jitter: 0, wobble: 0});
  stroke(g, neck.path, {width: neck.widths.map((v) => v * 0.52), color: MINERAL.zheshi, alpha: o.alpha * 0.22, seed: seed + 'neckw', taperIn: 0.05, taperOut: 0.1, jitter: 0});
  // Two edges from the same offsets.
  const neckHalf = neck.widths.map((v) => Math.max(0.5, v * 0.45));
  const left = offsetPolyline(neck.path, (t, i) => neckHalf[i]);
  const right = offsetPolyline(neck.path, (t, i) => -neckHalf[i]);
  line(left, 1.2, ink, 1, seed + 'neckL');
  line(right, 1.2, ink, 1, seed + 'neckR');

  // Head, bill, pouch.
  const headPoly = pel.headDetail.smooth;
  g.save();
  g.globalAlpha = o.alpha;
  g.fillStyle = withAlpha(MINERAL.baifen, 0.95);
  g.beginPath();
  g.moveTo(headPoly[0].x, headPoly[0].y);
  for (let i = 1; i < headPoly.length; i++) g.lineTo(headPoly[i].x, headPoly[i].y);
  g.closePath();
  g.fill();
  g.restore();
  line(headPoly.concat([headPoly[0]]), 1.25, ink, 1, seed + 'head');
  const eye = pel.headDetail.eye;
  if (eye) {
    dot(g, eye.x, eye.y, Math.max(w(1.1), eye.r * 0.4), {color: ink, alpha: o.alpha, seed: seed + 'eye', ring: 0, squash: 1, rough: 0.04});
    g.save();
    g.strokeStyle = withAlpha(ink, o.alpha * 0.8);
    g.lineWidth = w(0.6);
    g.beginPath();
    g.arc(eye.x, eye.y, eye.r * 0.72, 0, TAU);
    g.stroke();
    g.restore();
  }
  // Bill: 朱砂 field with a gilt line.
  const billPoly = pel.beakDetail.topOutline;
  g.save();
  g.globalAlpha = o.alpha * 0.9;
  g.fillStyle = MINERAL.zhusha;
  g.beginPath();
  g.moveTo(billPoly[0].x, billPoly[0].y);
  for (let i = 1; i < billPoly.length; i++) g.lineTo(billPoly[i].x, billPoly[i].y);
  g.closePath();
  g.fill();
  g.restore();
  line(billPoly.concat([billPoly[0]]), 1.1, ink, 1, seed + 'bill');
  if (pel.beakDetail.ridge?.length > 2) line(pel.beakDetail.ridge, 0.8, MINERAL.jin, 0.7, seed + 'ridge');
  const pouch = pouchPoly(pel);
  if (pouch) {
    g.save();
    g.globalAlpha = o.alpha * 0.55;
    g.fillStyle = MINERAL.shiqing;
    g.beginPath();
    g.moveTo(pouch[0].x, pouch[0].y);
    for (let i = 1; i < pouch.length; i++) g.lineTo(pouch[i].x, pouch[i].y);
    g.closePath();
    g.fill();
    g.restore();
    line((pel.beakDetail.pouchLower ?? pouch), 1.15, ink, 1, seed + 'pouch');
    // 白粉 rim along the hanging bag.
    const bag = pel.beakDetail.pouchLower ?? pouch;
    line(offsetPolyline(bag, w(1.6)), 0.7, MINERAL.baifen, 0.55, seed + 'pouchhl');
  }

  for (let i = 0; i < pel.crest.length; i++) {
    const f = pel.crest[i];
    line([f.base, f.ctrl, f.tip], 0.9, ink, 0.8, seed + 'crest' + i);
  }
  for (let i = 0; i < pel.tail.length; i++) {
    const f = pel.tail[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(Math.max(1.2, f.width * 0.34)), color: withAlpha(MINERAL.baifen, 0.95), alpha: o.alpha, seed: seed + 'tail' + i, taperIn: 0.05, taperOut: 0.25, jitter: 0});
    line([f.base, f.tip], 0.75, ink, 0.7, seed + 'tailline' + i);
  }

  jiehuaLeg(g, pel.legNear, o, false);
  jiehuaWing(g, pel.wingNear, o, false);
}

function jiehuaLeg(g, leg, o, far) {
  if (!leg) return;
  const U = o.U;
  const w = (v) => v * U;
  const a = o.alpha * (far ? 0.7 : 1);
  const seed = o.seed + (far ? 'lf' : 'ln');
  const line = (pts, width, color, alpha, sd) => stroke(g, pts, {width: w(width), color, alpha: alpha * a, seed: sd, taperIn: 0, taperOut: 0, jitter: 0, wobble: 0, smooth: false, round: false});
  line([leg.hip, leg.knee], 2.4, withAlpha(MINERAL.baifen, 0.95), 1, seed + 'thighfill');
  line([leg.knee, leg.ankle], 1.8, withAlpha(MINERAL.baifen, 0.95), 1, seed + 'shinfill');
  line([leg.hip, leg.knee], 0.9, o.ink, 1, seed + 'thigh');
  line([leg.knee, leg.ankle], 0.9, o.ink, 1, seed + 'shin');
  if (leg.foot?.outline) {
    line(leg.foot.outline.concat([leg.foot.outline[0]]), 0.85, o.ink, 1, seed + 'foot');
  }
  for (const [k, toe] of [['a', leg.foot?.toeA], ['b', leg.foot?.toeB], ['c', leg.foot?.toeC]]) {
    if (!toe) continue;
    line([leg.ankle, toe], 0.7, o.ink, 0.75, seed + 'toe' + k);
  }
}

function jiehuaWing(g, wing, o, far) {
  if (!wing) return;
  const U = o.U;
  const w = (v) => v * U;
  const a = o.alpha * (far ? 0.7 : 1);
  const seed = o.seed + (far ? 'wf' : 'wn');
  const line = (pts, width, color, alpha, sd) => stroke(g, pts, {width: w(width), color, alpha: alpha * a, seed: sd, taperIn: 0, taperOut: 0, jitter: 0, wobble: 0, smooth: false, round: false});
  if (wing.outline?.length) {
    g.save();
    g.globalAlpha = a * 0.9;
    g.fillStyle = withAlpha(MINERAL.baifen, 0.9);
    g.beginPath();
    g.moveTo(wing.outline[0].x, wing.outline[0].y);
    for (let i = 1; i < wing.outline.length; i++) g.lineTo(wing.outline[i].x, wing.outline[i].y);
    g.closePath();
    g.fill();
    g.restore();
    line(wing.outline.concat([wing.outline[0]]), 1.0, o.ink, 1, seed + 'out');
  }
  line([wing.shoulder, wing.elbow, wing.wrist], 1.0, o.ink, 1, seed + 'arm');
  for (let i = 0; i < (wing.primaries?.length ?? 0); i++) {
    const f = wing.primaries[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(Math.max(1.1, (f.width ?? 5) * 0.28)), color: withAlpha(MINERAL.baifen, 0.95), alpha: a, seed: seed + 'primf' + i, taperIn: 0.05, taperOut: 0.3, jitter: 0});
    line([f.base, f.ctrl, f.tip], 0.7, o.ink, 0.85, seed + 'prim' + i);
  }
  for (let i = 0; i < (wing.coverts?.length ?? 0); i++) {
    const f = wing.coverts[i];
    line([f.base, f.ctrl, f.tip], 0.6, o.ink, 0.6, seed + 'cov' + i);
  }
}

// ---------------------------------------------------------------------------
// 5. 写意 - a handful of wet marks, one dry sweep
// ---------------------------------------------------------------------------
function drawXieyi(g, rig, o) {
  const U = o.U;
  const seed = o.seed;
  const bike = rig.bike;
  const pel = rig.pelican;
  const ink = o.ink;
  const w = (v) => v * U;

  // One ground wash, no outline.
  washBlob(g, {x: (bike.rear.x + bike.front.x) / 2, y: bike.rear.y + bike.rear.r + w(2), rx: w(64), ry: w(7), seed: seed + 'shadow', color: ink, alpha: o.alpha * 0.14, layers: 1, rim: 0, granulation: 0.6});

  // Wheels: one loaded-brush sweep each, deliberately left open at the bottom.
  for (const [key, wheel] of [['rear', bike.rear], ['front', bike.front]]) {
    const start = wheel.angle + 0.28;
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const a = start + (i / 22) * TAU * 0.94;
      pts.push({x: wheel.x + Math.cos(a) * (wheel.r - w(1.5)), y: wheel.y + Math.sin(a) * (wheel.r - w(1.5))});
    }
    stroke(g, pts, {
      width: w(4.6), color: ink, alpha: o.alpha * 0.92, seed: seed + key + 'wheel',
      taperIn: 0.02, taperOut: 0.18, dry: 0.5, wet: 0.25, jitter: 0.22, wobble: w(0.5),
    });
    dot(g, wheel.x, wheel.y, w(2.4), {color: ink, alpha: o.alpha * 0.85, seed: seed + key + 'hub', wet: 0.3});
  }

  // Frame: two strokes and a hint of the bar. 减笔 means leaving it out.
  if (bike.tubes.length > 0) {
    const main = bike.tubes.find((t) => t.kind === 'downTube') ?? bike.tubes[0];
    stroke(g, [main.a, main.b], {width: w(3.6), color: ink, alpha: o.alpha * 0.88, seed: seed + 'tube1', taperIn: 0.05, taperOut: 0.4, dry: 0.45, wet: 0.2, jitter: 0.2});
    const top = bike.tubes.find((t) => t.kind === 'topTube');
    if (top) stroke(g, [top.a, top.b], {width: w(2.6), color: ink, alpha: o.alpha * 0.7, seed: seed + 'tube2', taperIn: 0.1, taperOut: 0.5, dry: 0.6, jitter: 0.25});
    if (bike.barPath.length > 1) stroke(g, bike.barPath, {width: w(3.0), color: ink, alpha: o.alpha * 0.8, seed: seed + 'bar', taperIn: 0.05, taperOut: 0.4, dry: 0.35, wet: 0.2});
  }
  if (bike.saddle.rear && bike.saddle.nose) {
    stroke(g, [bike.saddle.rear, bike.saddle.nose], {width: w(4.2), color: ink, alpha: o.alpha * 0.8, seed: seed + 'saddle', taperIn: 0.05, taperOut: 0.45, dry: 0.5});
  }

  // Body: two overlapping wet blobs, then a single heavy back contour with 飞白.
  const bb = bboxOf(pel.body.smooth);
  washBlob(g, {
    x: bb.x + bb.w * 0.5, y: bb.y + bb.h * 0.55, rx: bb.w * 0.55, ry: bb.h * 0.52,
    seed: seed + 'body1', color: ink, alpha: o.alpha * 0.5, layers: 3, rim: 0.45, rough: 0.2, granulation: 0.8,
  });
  washBlob(g, {
    x: bb.x + bb.w * 0.42, y: bb.y + bb.h * 0.42, rx: bb.w * 0.34, ry: bb.h * 0.3,
    seed: seed + 'body2', color: ink, alpha: o.alpha * 0.28, layers: 2, rim: 0.2, rough: 0.3, granulation: 0.5,
  });
  if (pel.body.backLine?.length > 3) {
    stroke(g, pel.body.backLine, {
      width: w(5.2), color: ink, alpha: o.alpha * 0.95, seed: seed + 'backline',
      taperIn: 0.05, taperOut: 0.3, dry: 0.55, wet: 0.3, jitter: 0.22, wobble: w(0.6),
      press: [{t: 0, k: 0.7}, {t: 0.3, k: 1.25}, {t: 0.7, k: 0.9}, {t: 1, k: 1.1}],
    });
  }

  // Neck: one wet stroke.
  stroke(g, pel.neckDetail.path, {
    width: pel.neckDetail.widths.map((v) => v * 0.86), color: ink, alpha: o.alpha * 0.88,
    seed: seed + 'neck', taperIn: 0.04, taperOut: 0.12, wet: 0.55, dry: 0.18, jitter: 0.16, wobble: w(0.4),
  });

  // Head: one blob plus an eye ring; bill: one tapered stroke.
  const head = pel.head;
  washBlob(g, {x: head.x, y: head.y, rx: (head.r ?? 18) * 1.5, ry: (head.r ?? 18) * 1.45, seed: seed + 'head', color: ink, alpha: o.alpha * 0.62, layers: 2, rim: 0.3, granulation: 0.6});
  const eye = pel.headDetail.eye;
  if (eye) {
    dot(g, eye.x, eye.y, Math.max(w(1.6), eye.r * 0.62), {color: o.paper, alpha: o.alpha * 0.92, seed: seed + 'eyeRing', ring: 0, squash: 1});
    dot(g, eye.x + eye.r * 0.18, eye.y - eye.r * 0.1, Math.max(w(1.0), eye.r * 0.34), {color: ink, alpha: o.alpha, seed: seed + 'eye', ring: 0, squash: 1});
  }
  stroke(g, pel.beakDetail.topEdge, {width: w(4.6), color: ink, alpha: o.alpha * 0.94, seed: seed + 'bill', taperIn: 0.02, taperOut: 0.4, dry: 0.35, wet: 0.3, jitter: 0.2});
  stroke(g, pel.beakDetail.gapeEdge, {width: w(2.0), color: ink, alpha: o.alpha * 0.55, seed: seed + 'gape', taperIn: 0.05, taperOut: 0.5, dry: 0.5, jitter: 0.25});
  const pouch = pouchPoly(pel);
  if (pouch) {
    washBlob(g, {
      x: (pouch[0].x + pouch[Math.floor(pouch.length / 2)].x) / 2,
      y: (pouch[0].y + pouch[Math.floor(pouch.length / 2)].y) / 2 + w(4),
      rx: w(22), ry: w(26), seed: seed + 'pouch', color: ink, alpha: o.alpha * 0.42, layers: 2, rim: 0.25, granulation: 0.6,
    });
    stroke(g, pel.beakDetail.pouchLower ?? pouch, {width: w(2.6), color: ink, alpha: o.alpha * 0.55, seed: seed + 'pouchline', taperIn: 0.05, taperOut: 0.3, dry: 0.6, jitter: 0.3, minScale: 0.3});
  }

  // Wing: one dry 飞白 sweep across the body.
  const wing = pel.wingNear;
  if (wing?.outline?.length) {
    const diag = [wing.shoulder, wing.elbow, wing.wrist];
    stroke(g, diag, {width: w(9.0), color: ink, alpha: o.alpha * 0.75, seed: seed + 'wing', taperIn: 0.05, taperOut: 0.55, dry: 0.68, wet: 0.2, jitter: 0.24});
    const tips = wing.primaries?.[2];
    if (tips) stroke(g, [tips.base, tips.ctrl, tips.tip], {width: w(2.6), color: ink, alpha: o.alpha * 0.7, seed: seed + 'prim', taperIn: 0.1, taperOut: 0.8, dry: 0.7});
  }

  // Legs: two quick tapered strokes each.
  for (const [key, leg, k] of [['n', pel.legNear, 1], ['f', pel.legFar, 0.62]]) {
    if (!leg) continue;
    stroke(g, [leg.hip, leg.knee, leg.ankle], {width: w(4.0 * k), color: ink, alpha: o.alpha * 0.85 * k, seed: seed + 'leg' + key, taperIn: 0.05, taperOut: 0.5, dry: 0.3, wet: 0.2, jitter: 0.2});
    if (leg.foot) stroke(g, [leg.ankle, leg.foot.ball ?? leg.foot.heel ?? leg.toe], {width: w(2.2 * k), color: ink, alpha: o.alpha * 0.8 * k, seed: seed + 'foot' + key, taperIn: 0.1, taperOut: 0.6, dry: 0.4});
  }
  // Tail + crest: single dry flicks.
  for (let i = 0; i < Math.min(2, pel.tail.length); i++) {
    const f = pel.tail[i];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(3.4), color: ink, alpha: o.alpha * 0.7, seed: seed + 'tail' + i, taperIn: 0.05, taperOut: 0.9, dry: 0.6});
  }
  if (pel.crest.length) {
    const f = pel.crest[0];
    stroke(g, [f.base, f.ctrl, f.tip], {width: w(1.8), color: ink, alpha: o.alpha * 0.6, seed: seed + 'crest', taperIn: 0.1, taperOut: 0.9, dry: 0.5});
  }
  if (o.alpha > 0.5) {
    wetBloom(g, [pel.body.backLine?.[4] ?? head, pel.body.backLine?.[20] ?? head], {width: w(6), color: ink, alpha: o.alpha * 0.08, seed: seed + 'bloom', blur: w(3)});
  }
}

// ---------------------------------------------------------------------------
// dispatch
// ---------------------------------------------------------------------------

const PAINTERS = Object.freeze({
  baimiao: drawBaimiao,
  rubbing: drawRubbing,
  shanshui: drawShanshui,
  jiehua: drawJiehua,
  xieyi: drawXieyi,
});

/**
 * Draw the whole pelican + bicycle in one of the five ink styles.
 * @param {CanvasRenderingContext2D} g context already in the pose's coordinate space
 * @param {object} pose PelicanPose v2 (already transformed into panel space)
 * @param {{style?: string, ink?: string, wash?: string, accent?: string, paper?: string,
 *          alpha?: number, seed?: string, widthScale?: number, detail?: number}} options
 */
export function drawInkPelican(g, pose, options = {}) {
  const o = ctxOf(pose, options);
  const painter = PAINTERS[o.style];
  const rig = readRig(pose);
  painter(g, rig, o);
  return {style: o.style, seed: o.seed};
}

/** Alias matching the F2 naming (drawNeutralRider): an era-style rider painter. */
export const drawInkRider = drawInkPelican;

/** Description of each style, for docs / sample sheets. */
export function describeStyles() {
  return INK_PELICAN_STYLE_IDS.map((id) => ({...INK_PELICAN_STYLES[id]}));
}

export default drawInkPelican;
