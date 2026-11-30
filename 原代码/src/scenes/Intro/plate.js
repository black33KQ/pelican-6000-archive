// Intro · 页面合成：纸 / 铜版插图 / 动态小件 / 活字 / 引文 / 前景。
//
// 纸与插图分别烘焙成两张 1500×1000 的 OffscreenCanvas（按 2D 上下文 WeakMap 缓存），
// 每帧两次 drawImage；Node mock 无 OffscreenCanvas 时走同一条绘制路径直接重画。
// 活字与骑手每帧重画：字要能被"压印"入场，骑手要能随 pose 动。
import {PANEL_WIDTH, PANEL_HEIGHT} from '../../kit/constants.js';
import {COLOR, SEED} from './palette.js';
import {TAU, clamp01, smoothstep01, rgba} from './mathx.js';
import {paintPaper} from './paper.js';
import {paintLandscape, drawLandscapeMotion} from './engraving.js';
import {drawStaticType} from './title.js';
import {drawQuote} from './quote.js';
import {drawEtchedRider} from './rider.js';
import {dot, softBlob} from './ink.js';
import {hashUnit} from '../../kit/prng.js';

const W = PANEL_WIDTH;
const H = PANEL_HEIGHT;

const PAPER_CACHE = new WeakMap();
const PLATE_CACHE = new WeakMap();

function localTimeOf(ctx) {
  return Number.isFinite(ctx?.localT) ? ctx.localT : 0;
}

function buildCanvas(paint) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas = null;
  try {
    canvas = new OffscreenCanvas(W, H);
  } catch (err) {
    return null;
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const c = canvas.getContext('2d');
  if (!c) return null;
  paint(c);
  return canvas;
}

function drawLayer(g, cache, paint) {
  let canvas = cache.get(g);
  if (canvas === undefined) {
    canvas = buildCanvas(paint);
    cache.set(g, canvas);
  }
  if (canvas && typeof g.drawImage === 'function') {
    g.drawImage(canvas, 0, 0, W, H);
    return 'cached';
  }
  paint(g);
  return 'direct';
}

/** 一页纸 + 一幅铜版插图（静态层）。 */
export function drawStaticPlate(g) {
  drawLayer(g, PAPER_CACHE, paintPaper);
  drawLayer(g, PLATE_CACHE, paintLandscape);
  return 'plate';
}

export function drawBackground(g, ctx) {
  const localT = localTimeOf(ctx);
  drawStaticPlate(g);
  drawLandscapeMotion(g, localT, ctx);
  drawStaticType(g, localT);
  drawQuote(g, localT);
  return 'Intro';
}

export function drawRider(g, pose, ctx) {
  drawEtchedRider(g, pose, ctx);
  return 'Intro';
}

/** 灯亮、斜光、纸面浮尘。 */
export function drawForeground(g, ctx) {
  const localT = localTimeOf(ctx);

  // 开场 0.55 s 的"点灯"：纸先暗、再亮起来（multiply 只压暗，不破坏纹理）
  const lamp = 1 - smoothstep01(localT / 0.55);
  if (lamp > 0.002) {
    g.save();
    g.globalAlpha = 0.2 * lamp;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#241809';
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  // 斜射窗光：一块很宽的暖光，随 localT 极慢地移过纸面。
  const lx = 260 + Math.sin(localT * 0.18 + 0.6) * 120;
  g.save();
  const lg = g.createLinearGradient(lx - 520, 0, lx + 420, H);
  lg.addColorStop(0, 'rgba(255,248,226,0)');
  lg.addColorStop(0.42, 'rgba(255,248,226,0.07)');
  lg.addColorStop(0.58, 'rgba(255,248,226,0.05)');
  lg.addColorStop(1, 'rgba(255,248,226,0)');
  g.fillStyle = lg;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 纸边的柔和收束（只是很淡的一圈，不形成画框）
  g.save();
  const vg = g.createRadialGradient(W / 2, H * 0.52, 380, W / 2, H * 0.52, 980);
  vg.addColorStop(0, 'rgba(40,28,14,0)');
  vg.addColorStop(0.72, 'rgba(40,28,14,0.02)');
  vg.addColorStop(1, 'rgba(40,28,14,0.10)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 光里的浮尘：极慢，只有近看才见
  for (let i = 0; i < 13; i++) {
    const x = ((hashUnit(SEED.type + '/mx', i, 1) * W + localT * (3 + (i % 4) * 1.6)) % (W + 40)) - 20;
    const y = 90 + hashUnit(SEED.type + '/my', i, 2) * 820 + Math.sin(localT * 0.6 + i * 1.9) * 7;
    const r = 0.45 + hashUnit(SEED.type + '/mr', i, 3) * 0.75;
    const a = 0.06 + hashUnit(SEED.type + '/ma', i, 4) * 0.08;
    dot(g, x, y, r, COLOR.ink.ghost, a, 'multiply');
  }

  // 页脚最后一道极淡的阴影，把版面收在纸边以内
  g.save();
  const foot = g.createLinearGradient(0, H - 26, 0, H);
  foot.addColorStop(0, 'rgba(70,50,26,0)');
  foot.addColorStop(1, 'rgba(70,50,26,0.10)');
  g.fillStyle = foot;
  g.fillRect(0, H - 26, W, 26);
  g.restore();

  return 'Intro';
}

export default {drawBackground, drawRider, drawForeground};
