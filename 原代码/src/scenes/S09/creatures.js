// S09 · 孤鸟与悬鱼 + 全块共用的「白眼」系统。
//
// 八大山人的鸟鱼都翻白眼：瞳子顶在眼眶上沿，露出大片眼白，冷、傲、不看你。
// 本文件把这件事做成一个可复用的 drawWhiteEye()：眼眶纸白、上眼睑一笔重墨、
// 瞳子沿上沿 120° 的弧滑动（只横向偏移，永不下垂）。鸟 / 鱼 / 鹈鹕三只眼同语法，
// 尺寸 11 / 11 / 12。
//
// 所有姿态都是 localT 的纯函数；鱼的「悬空」不画水，是八大山人鱼鸟图的真实空间。
import {stroke, dot} from '../../kit/ink/brush.js';
import {washPoly, wetBloom} from '../../kit/ink/wash.js';
import {blobPoints, smoothPath, clamp} from '../../kit/ink/geometry.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {INK, PAPER, SEED, BEATS, GAZE} from './palette.js';
import {inkMass, inkStroke, flyingWhite, edgeFlicks} from './inkx.js';

/** 0..1 平滑。 */
const smooth01 = (v) => {
  const x = clamp(v, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 一串指定时刻的眨眼脉冲（每个 0.2 s，sin^2 包络）；纯函数。 */
export function blinkPulse(localT, times, dur = 0.2) {
  const t = Number.isFinite(localT) ? localT : 0;
  let v = 0;
  for (let i = 0; i < times.length; i++) {
    const u = (t - times[i]) / dur;
    if (u >= 0 && u <= 1) {
      const s = Math.sin(Math.PI * u);
      if (s * s > v) v = s * s;
    }
  }
  return v;
}

/** 第 4.0 秒「锁定」的 0..1 脉冲：0.08 s 内顶到位，保持，4.34 s 后松开。 */
export function snapPulse(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const up = smooth01((t - 3.94) / 0.08);
  const down = smooth01((t - 4.34) / 0.14);
  return up * (1 - down);
}

/**
 * 白眼：眼眶纸白 + 上眼睑重墨 + 瞳子顶沿。
 * look.x ∈ [-1,1] 横向（+ 向右），look.y ∈ [-1,0] 纵向（-1 顶到上沿）。
 * blink 0..1 眨眼；press 0..1 强拍「顶一下」。
 */
export function drawWhiteEye(g, spec) {
  const {
    x, y, r, look = {x: 0, y: -0.9}, blink = 0, press = 0,
    ink = INK.jiao, paper = PAPER.bright, seed = 'eye', rot = 0, lid = 1,
  } = spec;
  const ry = r * 0.66;
  const open = Math.max(0.1, 1 - blink * 0.9);
  const pressK = 1 + press * 0.05;
  g.save();
  g.translate(x, y);
  g.rotate(rot);

  // 1) 眼眶：杏仁形（横长），边不齐；眨眼时纵向压扁
  g.save();
  g.scale(pressK, open * pressK);
  const socket = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const k = 1 + (hashUnit(seed, i, 1) - 0.5) * 0.1;
    // 外眼角略尖：右端收一点
    const taper = Math.cos(a) > 0.75 ? 1 - (Math.cos(a) - 0.75) * 0.35 : 1;
    socket.push({x: Math.cos(a) * r * k * taper, y: Math.sin(a) * ry * k});
  }
  g.beginPath();
  smoothPath(g, socket, true);
  g.fillStyle = paper;
  g.globalAlpha = 0.98;
  g.fill();
  // 2) 眼眶内侧上沿的阴影（眼球是凹进去的）
  g.save();
  g.beginPath();
  smoothPath(g, socket, true);
  g.clip();
  const shade = g.createLinearGradient(0, -ry, 0, ry * 0.55);
  shade.addColorStop(0, withAlpha(ink, 0.24));
  shade.addColorStop(0.42, withAlpha(ink, 0.045));
  shade.addColorStop(1, withAlpha(ink, 0));
  g.fillStyle = shade;
  g.fillRect(-r * 1.2, -ry * 1.4, r * 2.4, ry * 3);
  g.restore();

  // 3) 瞳子：顶在上沿，被上眼睑压掉上半（八大山人的点睛就是这个位置）
  const ux = clamp(look.x, -1, 1);
  const uy = clamp(look.y, -1, 0);
  const px = ux * r * 0.4;
  const py = -ry * 0.64 + (uy + 1) * ry * 0.12;
  g.save();
  g.beginPath();
  smoothPath(g, socket, true);
  g.clip();
  if (blink < 0.55) {
    dot(g, px, py, r * 0.46 * (1 - blink * 0.4), {
      color: ink, alpha: 0.98 * (1 - blink * 0.7), seed: seed + ':pupil',
      squash: 1.0, ring: 0.03, rough: 0.12,
    });
  }
  g.restore();
  g.restore();

  // 4) 上眼睑：一笔重墨压住眼眶上缘（同时切掉瞳子的上半）
  if (lid > 0) {
    const lidDrop = (1 - open) * ry * 0.5;
    inkStroke(g, [
      {x: -r * 1.04, y: -ry * 0.24 + lidDrop},
      {x: -r * 0.6, y: -ry * 0.92 + lidDrop},
      {x: r * 0.1, y: -ry * 1.02 + lidDrop},
      {x: r * 0.76, y: -ry * 0.8 + lidDrop},
      {x: r * 1.02, y: -ry * 0.28 + lidDrop},
    ], {
      width: (t) => r * (0.14 + 0.1 * t), color: ink, alpha: 0.94 * lid,
      seed: seed + ':lid', taperIn: 0.04, taperOut: 0.18, jitter: 0.1, smooth: true,
    });
    // 外眼角：眼睑收成一点
    inkStroke(g, [
      {x: r * 0.94, y: -ry * 0.36},
      {x: r * 1.12, y: -ry * 0.08},
    ], {
      width: r * 0.14, color: ink, alpha: 0.7 * lid,
      seed: seed + ':corner', taperIn: 0.05, taperOut: 0.7,
    });
  }
  // 5) 下眼睑：一道极淡的短弧（有它，眼睛才是"翻"出来的，不是贴上去的）
  stroke(g, [
    {x: r * 0.7, y: ry * 0.42 + (1 - open) * ry * 0.2},
    {x: r * 0.16, y: ry * 0.66},
    {x: -r * 0.5, y: ry * 0.5 + (1 - open) * ry * 0.2},
  ], {
    width: r * 0.08, color: ink, alpha: 0.3 * open,
    seed: seed + ':low', taperIn: 0.25, taperOut: 0.3, dry: 0.4, jitter: 0.2, smooth: true,
  });
  g.restore();
}


// ---------------------------------------------------------------------------
// 视线：第 2 小节起互相看见，第 4.0 秒顶沿锁定，第 4.34 秒后松开
// ---------------------------------------------------------------------------
export function gazeState(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const turn = smooth01((t - BEATS.fishTurnStart) / 0.85);
  const release = smooth01((t - BEATS.release) / 0.95);
  const look = turn * (1 - release);
  const snap = snapPulse(t);
  const mix = (a, b, k) => ({x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k});
  return {
    look,
    snap,
    fish: mix(GAZE.fishHome, GAZE.fishStare, look),
    bird: mix(GAZE.birdHome, GAZE.birdStare, look),
    rider: mix(GAZE.riderHome, GAZE.riderStare, look),
  };
}

/** 第 4.0 秒起 0.28 s 的「画里定格」：角色动作幅度压到 20%，鹈鹕不受影响。 */
export function stareHold(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const up = smooth01((t - 3.99) / 0.05);
  const down = smooth01((t - 4.3) / 0.2);
  return up * (1 - down);
}

// ---------------------------------------------------------------------------
// 孤鸟：缩颈、单足、尾羽三根长撇
// ---------------------------------------------------------------------------
const BIRD = Object.freeze({
  body: Object.freeze({x: 350, y: 332}),
  head: Object.freeze({x: 316, y: 288}),
  neck: Object.freeze({x: 338, y: 312}),
  foot: Object.freeze({x: 356, y: 374}),
});

const BIRD_BLINK = Object.freeze([0.5, 3.3, 5.05, 7.05]);

function birdTail(g, alpha) {
  const root = {x: 386, y: 340};
  const tips = [
    {x: 486, y: 306, c: {x: 438, y: 326}},
    {x: 496, y: 332, c: {x: 442, y: 338}},
    {x: 480, y: 356, c: {x: 436, y: 350}},
  ];
  for (let i = 0; i < tips.length; i++) {
    const t = tips[i];
    // 尾羽：三笔宽的扁羽（宽 26 → 8），三根并在一起才是一片尾巴
    const tip = {x: root.x + (t.x - root.x) * 0.94, y: root.y + (t.y - root.y) * 0.94};
    inkStroke(g, [root, t.c, tip], {
      width: (u) => 26 - i * 3.2 - u * 15,
      color: INK.jiao, alpha: (0.95 - i * 0.08) * alpha,
      seed: SEED.birdBody + ':tail' + i, taperIn: 0.02, taperOut: 0.44, jitter: 0.16,
      press: [{t: 0, k: 1.1}, {t: 0.5, k: 0.95}, {t: 1, k: 0.82}],
    });
    if (i < tips.length - 1) {
      stroke(g, [root, t.c, tip], {
        width: 2.0, color: PAPER.base, alpha: 0.26, seed: SEED.birdBody + ':tailSep' + i,
        taperIn: 0.1, taperOut: 0.5, dry: 0.5,
      });
    }
  }
}

function birdBody(g, sway, hold) {
  const cx = BIRD.body.x;
  const cy = BIRD.body.y + Math.sin(sway.t * 1.7) * 1.4 * (1 - hold * 0.8);
  birdTail(g, 1);
  // 身体：一整块焦墨（Bada 的鸟是「一块墨」）
  const body = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const k = 1 + (hashUnit(SEED.birdBody, i, 1) - 0.5) * 0.1;
    body.push({x: cx + Math.cos(a) * 52 * k, y: cy + Math.sin(a) * 42 * k - Math.cos(a) * 2});
  }
  wetBloom(g, [...body, body[0]], {width: 5, color: INK.jiao, alpha: 0.1, spread: 2.2});
  inkMass(g, body, {
    color: INK.jiao, alpha: 0.96, seed: SEED.birdBody + ':mass',
    pools: 2, granulation: 0.55, voids: 2,
    lightDir: {x: -0.7, y: -0.7}, light: 0.86,
  });
  // 腹下留白：一小块纸色（让鸟不是一枚黑棋子）
  const belly = [
    {x: cx + 16, y: cy + 22}, {x: cx + 38, y: cy + 10}, {x: cx + 46, y: cy + 20},
    {x: cx + 34, y: cy + 36}, {x: cx + 10, y: cy + 38}, {x: cx + 2, y: cy + 30},
  ];
  inkMass(g, belly, {
    color: PAPER.base, alpha: 0.62, seed: SEED.birdBody + ':belly',
    pools: 1, granulation: 0.06, voids: 0, edge: false,
    lightDir: {x: -1, y: 0}, light: 0.8,
  });
  // 翼：一笔重扫 + 两道纸色羽沟
  flyingWhite(g, [{x: cx - 22, y: cy - 10}, {x: cx + 4, y: cy + 14}, {x: cx + 36, y: cy + 2}], {
    width: (t) => 13 - t * 8, color: INK.jiao, alpha: 0.72, seed: SEED.birdBody + ':wing',
    taperIn: 0.05, taperOut: 0.5, jitter: 0.24,
  });
  for (let i = 0; i < 2; i++) {
    stroke(g, [
      {x: cx + 2 + i * 7, y: cy + 9 - i * 2},
      {x: cx + 28 + i * 4, y: cy + 1 - i * 8},
    ], {
      width: 2.0, color: PAPER.base, alpha: 0.26, seed: SEED.birdBody + ':wsep' + i,
      taperIn: 0.1, taperOut: 0.5, dry: 0.5,
    });
  }
  // 轮廓：只压右下与胸前两段
  inkStroke(g, [{x: cx + 34, y: cy - 18}, {x: cx + 46, y: cy + 2}, {x: cx + 36, y: cy + 26}], {
    width: (t) => 5.6 - t * 2.4, color: INK.jiao, alpha: 0.7, seed: SEED.birdBody + ':edge',
    taperIn: 0.1, taperOut: 0.4, jitter: 0.2, smooth: true,
  });
  // 单足
  inkStroke(g, [
    {x: cx + 2, y: cy + 34},
    {x: cx + 4, y: cy + 44},
    {x: BIRD.foot.x, y: BIRD.foot.y},
  ], {
    width: (t) => 5.0 - t * 2.2, color: INK.jiao, alpha: 0.9, seed: SEED.birdBody + ':leg',
    taperIn: 0.04, taperOut: 0.2, jitter: 0.16, smooth: true,
  });
  // 三趾 + 后趾
  const fx = BIRD.foot.x;
  const fy = BIRD.foot.y;
  const toes = [
    [{x: fx, y: fy}, {x: fx - 14, y: fy + 5}, {x: fx - 22, y: fy + 2}],
    [{x: fx + 1, y: fy}, {x: fx + 2, y: fy + 8}, {x: fx - 2, y: fy + 12}],
    [{x: fx + 2, y: fy}, {x: fx + 14, y: fy + 6}, {x: fx + 21, y: fy + 2}],
  ];
  for (let i = 0; i < toes.length; i++) {
    inkStroke(g, toes[i], {
      width: (t) => 2.8 - t * 1.4, color: INK.jiao, alpha: 0.85, seed: SEED.birdBody + ':toe' + i,
      taperIn: 0.05, taperOut: 0.5,
    });
  }
  inkStroke(g, [{x: fx - 1, y: fy}, {x: fx - 7, y: fy - 6}, {x: fx - 11, y: fy - 9}], {
    width: 2.0, color: INK.jiao, alpha: 0.75, seed: SEED.birdBody + ':toeB',
    taperIn: 0.1, taperOut: 0.5,
  });
}

function birdHead(g, sway, turn, blink, press, look, hold) {
  const jitter = Math.sin(sway.t * 2.3) * 0.01 * (1 - hold * 0.8);
  g.save();
  g.translate(BIRD.neck.x, BIRD.neck.y);
  g.rotate(turn + jitter);
  g.translate(-BIRD.neck.x, -BIRD.neck.y);

  const hx = BIRD.head.x;
  const hy = BIRD.head.y;
  // 头：直接压在肩上（八大山人的鸟没有脖子）
  const head = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const k = 1 + (hashUnit(SEED.birdHead, i, 1) - 0.5) * 0.12;
    head.push({x: hx + Math.cos(a) * 27 * k, y: hy + Math.sin(a) * 25 * k});
  }
  wetBloom(g, [...head, head[0]], {width: 4, color: INK.jiao, alpha: 0.1, spread: 2.2});
  inkMass(g, head, {
    color: INK.jiao, alpha: 0.97, seed: SEED.birdHead + ':mass',
    pools: 1, granulation: 0.3, voids: 0,
    lightDir: {x: -0.6, y: -0.8}, light: 0.88,
  });
  // 喉颊：一小块纸白
  const cheek = [
    {x: hx - 24, y: hy + 12}, {x: hx - 12, y: hy + 6}, {x: hx - 2, y: hy + 12},
    {x: hx - 6, y: hy + 22}, {x: hx - 20, y: hy + 24}, {x: hx - 28, y: hy + 18},
  ];
  inkMass(g, cheek, {
    color: PAPER.base, alpha: 0.85, seed: SEED.birdHead + ':cheek',
    pools: 1, granulation: 0.05, voids: 0, edge: false,
    lightDir: {x: -1, y: 0}, light: 0.9,
  });
  // 喙：一整块焦墨楔形（刀锋一样）
  const beakPoly = [
    {x: hx - 10, y: hy - 4}, {x: hx - 32, y: hy - 3}, {x: hx - 56, y: hy + 9},
    {x: hx - 48, y: hy + 15}, {x: hx - 26, y: hy + 14}, {x: hx - 10, y: hy + 10},
  ];
  inkMass(g, beakPoly, {
    color: INK.jiao, alpha: 0.96, seed: SEED.birdHead + ':beak',
    pools: 1, granulation: 0.16, voids: 0, edge: false,
    lightDir: {x: 0.2, y: -1}, light: 0.7,
  });
  stroke(g, [{x: hx - 10, y: hy - 4}, {x: hx - 32, y: hy - 3}, {x: hx - 56, y: hy + 9}], {
    width: (t) => 2.4 - t * 1.4, color: INK.jiao, alpha: 0.5, seed: SEED.birdHead + ':beakTop',
    taperIn: 0.05, taperOut: 0.5, dry: 0.4,
  });
  // 喙缝
  stroke(g, [{x: hx - 14, y: hy + 8}, {x: hx - 34, y: hy + 10}, {x: hx - 52, y: hy + 12}], {
    width: 1.6, color: PAPER.base, alpha: 0.3, seed: SEED.birdHead + ':gape',
    taperIn: 0.1, taperOut: 0.5, dry: 0.4,
  });
  dot(g, hx - 24, hy + 2, 1.3, {color: PAPER.base, alpha: 0.35, seed: SEED.birdHead + ':nostril'});
  // 白眼
  drawWhiteEye(g, {
    x: hx + 8, y: hy - 3, r: 10.5, look, blink, press,
    seed: SEED.birdEye, rot: -0.12,
  });
  // 眉骨
  inkStroke(g, [
    {x: hx - 5, y: hy - 12},
    {x: hx + 8, y: hy - 19},
    {x: hx + 24, y: hy - 13},
  ], {
    width: (t) => 3.6 - t * 1.6, color: INK.jiao, alpha: 0.8, seed: SEED.birdHead + ':brow',
    taperIn: 0.1, taperOut: 0.5, smooth: true,
  });
  // 头顶两笔冠羽
  flyingWhite(g, [{x: hx + 6, y: hy - 23}, {x: hx + 1, y: hy - 34}, {x: hx - 7, y: hy - 39}], {
    width: (t) => 3.0 - t * 2.2, color: INK.jiao, alpha: 0.7, seed: SEED.birdHead + ':crest0',
    taperIn: 0.1, taperOut: 0.8,
  });
  flyingWhite(g, [{x: hx + 14, y: hy - 22}, {x: hx + 14, y: hy - 31}, {x: hx + 8, y: hy - 36}], {
    width: 2.0, color: INK.jiao, alpha: 0.6, seed: SEED.birdHead + ':crest1',
    taperIn: 0.1, taperOut: 0.8,
  });
  g.restore();
}


/**
 * 孤鸟。gaze.look 0..1：0 = 面向左（看着骑手来的方向），1 = 向右侧过头去对视。
 */
export function drawBird(g, localT, gaze) {
  const t = Number.isFinite(localT) ? localT : 0;
  const hold = stareHold(t);
  const sway = {t};
  const blink = blinkPulse(t, BIRD_BLINK, 0.2) * (1 - hold * 0.9);
  const turn = -0.07 + gaze.look * 0.2;
  const snub = smooth01((t - BEATS.birdSnub) / 0.45) * (1 - smooth01((t - BEATS.birdReturn) / 1.1));
  const headTurn = turn - snub * 0.16;
  birdBody(g, sway, hold);
  birdHead(g, sway, headTurn, blink, gaze.snap, gaze.bird, hold);
}

// ---------------------------------------------------------------------------
// 悬鱼：不画水，背脊一块焦墨，腹白，白眼
// ---------------------------------------------------------------------------
const FISH_C = Object.freeze({x: 616, y: 432});
const FISH_BODY = Object.freeze([
  [78, 0], [70, -14], [52, -25], [28, -32], [0, -34], [-28, -32], [-56, -25],
  [-76, -13], [-84, 0], [-76, 13], [-54, 24], [-26, 31], [2, 32], [30, 28],
  [54, 20], [70, 10],
]);
const FISH_TAIL = Object.freeze([[-82, 0], [-126, -28], [-114, 0], [-126, 28]]);
const FISH_DORSAL = Object.freeze([[14, -33], [22, -50], [40, -31]]);
const FISH_PECT = Object.freeze([[30, 24], [20, 42], [46, 30]]);

function fishXf(localT, gaze) {
  const t = Number.isFinite(localT) ? localT : 0;
  const hold = stareHold(t);
  const driftX = gaze.look * 8;
  const driftY = -gaze.look * 7 + Math.sin(t * 1.6) * 1.6 * (1 - hold * 0.85);
  const tilt = gaze.look * 0.055 + Math.sin(t * 1.1 + 0.4) * 0.008 * (1 - hold * 0.85);
  return {x: FISH_C.x + driftX, y: FISH_C.y + driftY, rot: tilt};
}

export function drawFish(g, localT, gaze) {
  const t = Number.isFinite(localT) ? localT : 0;
  const xf = fishXf(t, gaze);
  g.save();
  g.translate(xf.x, xf.y);
  g.rotate(xf.rot);

  // 尾：一块焦墨面 + 三根纸色尾筋；尾根随节拍轻摆
  const flick = Math.sin(t * 3.1) * 0.05 * (1 - stareHold(t) * 0.8);
  g.save();
  g.translate(-82, 0);
  g.rotate(flick);
  g.translate(82, 0);
  const tail = FISH_TAIL.map(([x, y]) => ({x, y}));
  inkMass(g, tail, {
    color: INK.nong, alpha: 0.9, seed: SEED.fish + ':tail',
    pools: 2, granulation: 0.3, voids: 1,
    lightDir: {x: 1, y: -0.2}, light: 0.55,
  });
  for (let i = 0; i < 3; i++) {
    stroke(g, [
      {x: -84, y: 0},
      {x: -102 - i * 2, y: -14 + i * 12},
      {x: -116 - i, y: -20 + i * 19},
    ], {
      width: (u) => 2.0 - u * 1.2, color: PAPER.base, alpha: 0.3, seed: SEED.fish + ':ray' + i,
      taperIn: 0.1, taperOut: 0.7, dry: 0.5,
    });
  }
  g.restore();

  // 体：一整块浓墨背脊 + 纸白腹
  const body = FISH_BODY.map(([x, y]) => ({x, y}));
  wetBloom(g, [...body, body[0]], {width: 3, color: INK.nong, alpha: 0.07, spread: 2.2});
  inkMass(g, body, {
    color: INK.nong, alpha: 0.9, seed: SEED.fish + ':body',
    pools: 3, granulation: 0.5, voids: 2,
    lightDir: {x: -0.3, y: 1}, light: 0.78,
  });
  // 腹：纸色一块
  const belly = [
    {x: 66, y: 8}, {x: 40, y: 20}, {x: 6, y: 26}, {x: -28, y: 25}, {x: -58, y: 17},
    {x: -70, y: 8}, {x: -30, y: 12}, {x: 10, y: 12}, {x: 44, y: 8},
  ];
  inkMass(g, belly, {
    color: PAPER.base, alpha: 0.66, seed: SEED.fish + ':belly',
    pools: 2, granulation: 0.05, voids: 0, edge: false,
    lightDir: {x: -0.6, y: -1}, light: 0.85,
  });

  // 背鳍 / 胸鳍
  for (const fin of [FISH_DORSAL, FISH_PECT]) {
    const p = fin.map(([x, y]) => ({x, y}));
    inkMass(g, p, {
      color: INK.nong, alpha: 0.6, seed: SEED.fish + ':fin' + fin[0][1],
      pools: 1, granulation: 0.2, voids: 0, edge: false,
      lightDir: {x: 0, y: -1}, light: 0.7,
    });
    stroke(g, [...p, p[0]], {
      width: 2.2, color: INK.jiao, alpha: 0.6, seed: SEED.fish + ':finO' + fin[0][1],
      closed: true, taperIn: 0, taperOut: 0, dry: 0.35, jitter: 0.2,
    });
  }

  // 轮廓：不闭合，只画背线、腹线两段（减笔）
  inkStroke(g, body.slice(0, 9), {
    width: (u) => 4.4 - u * 2.4, color: INK.jiao, alpha: 0.8, seed: SEED.fish + ':outline',
    taperIn: 0.04, taperOut: 0.35, jitter: 0.18, smooth: true,
  });
  inkStroke(g, body.slice(8), {
    width: (u) => 3.0 - u * 1.4, color: INK.jiao, alpha: 0.55, seed: SEED.fish + ':outline2',
    taperIn: 0.1, taperOut: 0.4, jitter: 0.2, smooth: true,
  });
  // 鳃：一道弧
  inkStroke(g, [{x: 26, y: -28}, {x: 18, y: -4}, {x: 24, y: 27}], {
    width: (u) => 3.2 - u * 1.4, color: INK.jiao, alpha: 0.6, seed: SEED.fish + ':gill',
    taperIn: 0.05, taperOut: 0.4, smooth: true,
  });
  // 嘴：一个尖的小楔形（不是笑），第 4 秒微微张开
  const hold = stareHold(t);
  const mouthOpen = 0.5 + hold * 1.4 + gaze.snap * 1.2;
  const mouthPoly = [
    {x: 70, y: 1}, {x: 84, y: 4}, {x: 81, y: 5 + mouthOpen}, {x: 70, y: 8},
  ];
  inkMass(g, mouthPoly, {
    color: INK.jiao, alpha: 0.9, seed: SEED.fish + ':mouth',
    pools: 1, granulation: 0.1, voids: 0, edge: false,
    lightDir: {x: 1, y: 0}, light: 0.7,
  });
  stroke(g, [{x: 71, y: 8}, {x: 79, y: 7 + mouthOpen}], {
    width: 1.2, color: INK.jiao, alpha: 0.45, seed: SEED.fish + ':mouth2',
    taperIn: 0.1, taperOut: 0.4,
  });

  // 白眼：鱼没有眼睑，不眨眼
  drawWhiteEye(g, {
    x: 52, y: -9, r: 9.5, look: gaze.fish, blink: 0, press: gaze.snap,
    seed: SEED.fishEye, rot: -0.06,
  });
  dot(g, 22, -48, 1.8, {color: INK.jiao, alpha: 0.45, seed: SEED.fish + ':finDot'});

  g.restore();
}

export default {drawWhiteEye, drawBird, drawFish, gazeState, blinkPulse, snapPulse, stareHold};
