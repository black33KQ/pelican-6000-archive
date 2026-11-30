// Intro · 活字排版：书眉、书名、图注、脚注、出版行、页边批注、朱印、盲压藏印。
//
// 每一处文字都是这一页纸上"本来就有"的东西：没有底板、没有边框、没有标签卡。
// 只有图注里的「鹈鹕骑行图」是本场的时代标识（25 单位 ≈ 23.5 px @1080p）。
import {COLOR, LAYOUT, TEXT, FONT, fontOf, SEED} from './palette.js';
import {TAU, clamp01, pulseAt, rgba} from './mathx.js';
import {dot, taperStroke} from './ink.js';
import {
  drawRule, drawDoubleRule, drawHeadpiece, drawSeal, drawBlindStamp, drawFleuron,
} from './ornament.js';

const INK = COLOR.ink;
const RED = COLOR.red;
const PAPER = COLOR.paper;

/**
 * 活字压印：先落一层略偏的墨影（活字边缘挤出的墨），再落主墨。
 * press=0 时整行略低 2.2 单位且淡，落定后回到基线。
 */
export function letterpress(g, str, x, baseline, opts = {}) {
  const {
    size = 24, weight = 400, family = FONT.serif, tracking = 0,
    color = INK.black, align = 'left', alpha = 1, press = 1, squash = 0.18,
  } = opts;
  if (alpha <= 0.002) return;
  const dy = (1 - press) * 2.2;
  g.save();
  g.font = fontOf(size, weight, family);
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.letterSpacing = tracking + 'px';
  // 墨影（压在纸里的那一层）
  g.globalAlpha = alpha * squash;
  g.fillStyle = color;
  g.fillText(str, x + 0.7, baseline + dy + 0.55);
  // 主墨
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillText(str, x, baseline + dy);
  // 极轻的"墨在纸上摊开"：主墨左上再补一层 10% 的同类墨
  g.globalAlpha = alpha * 0.1;
  g.fillText(str, x - 0.35, baseline + dy - 0.3);
  g.restore();
}

function drawRunningHead(g) {
  const y = LAYOUT.headY;
  letterpress(g, TEXT.runningLeft, LAYOUT.marginL, y, {
    size: 20, weight: 500, tracking: 3.2, color: INK.faint, alpha: 0.8, squash: 0.12,
  });
  letterpress(g, TEXT.runningRight, LAYOUT.marginRRight, y, {
    size: 20, weight: 500, tracking: 2.6, color: INK.faint, alpha: 0.8, align: 'right', squash: 0.12,
  });
  drawDoubleRule(g, LAYOUT.marginL, LAYOUT.marginRRight, LAYOUT.ruleY, {
    color: INK.soft, alpha: 0.42, weight: 0.9, segments: 18, seed: SEED.type + '/headrule',
  });
}

function drawTitle(g) {
  const T = LAYOUT.title;
  // 书名左右各一枚小菱形（朱）
  const gap = 18;
  const halfW = 356 + gap;
  dot(g, T.cx - halfW, T.baseline - 26, 2.4, RED.seal, 0.5);
  dot(g, T.cx + halfW, T.baseline - 26, 2.4, RED.seal, 0.5);
  letterpress(g, TEXT.title, T.cx, T.baseline, {
    size: T.size, weight: 600, tracking: T.tracking, color: INK.black, alpha: 0.94,
    align: 'center', squash: 0.22,
  });
  // 书名两端的小菱形（朱）之外不再加规则：让它与头花之间留出呼吸。
}

function drawCaption(g) {
  const C = LAYOUT.caption;
  letterpress(g, TEXT.caption, C.cx, C.baseline, {
    size: C.size, weight: 500, tracking: C.tracking, color: INK.soft, alpha: 0.9, align: 'center',
    squash: 0.14,
  });
  // 上标脚注号：量出主文宽度后放在右侧
  g.save();
  g.font = fontOf(C.size, 500, FONT.serif);
  const w = g.measureText(TEXT.caption).width;
  g.restore();
  letterpress(g, '1', C.cx + w / 2 + 1.6, C.baseline - 8.5, {
    size: C.size * 0.6, weight: 500, color: INK.soft, alpha: 0.8, squash: 0.1,
  });
}

function drawFootnote(g) {
  const F = LAYOUT.footnote;
  // 脚注前的细栏线
  drawRule(g, F.x, F.x + 96, F.baseline - 21, {
    color: INK.hair, alpha: 0.3, weight: 0.6, segments: 5, seed: SEED.type + '/fnrule',
  });
  letterpress(g, TEXT.footnote, F.x, F.baseline, {
    size: F.size, weight: 400, tracking: F.tracking, color: INK.faint, alpha: 0.78, squash: 0.1,
  });
}

function drawImprint(g) {
  const I = LAYOUT.imprint;
  letterpress(g, TEXT.imprintLeft, LAYOUT.marginL, I.y, {
    size: I.size, weight: 400, tracking: I.tracking, color: INK.hair, alpha: 0.72, squash: 0.08,
  });
  letterpress(g, TEXT.imprintRight, LAYOUT.marginRRight, I.y, {
    size: I.size, weight: 400, tracking: I.tracking, color: INK.hair, alpha: 0.72, align: 'right', squash: 0.08,
  });
  // 页码：两侧短线 + 拉丁数字
  drawRule(g, 706, 728, I.y - 5, {color: INK.hair, alpha: 0.28, weight: 0.55, segments: 3, seed: SEED.type + '/fol'});
  drawRule(g, 772, 794, I.y - 5, {color: INK.hair, alpha: 0.28, weight: 0.55, segments: 3, seed: SEED.type + '/fol2'});
  letterpress(g, TEXT.folio, 750, I.y, {
    size: 18, weight: 400, family: FONT.latin, color: INK.faint, alpha: 0.75, align: 'center', squash: 0.1,
  });
  // 页脚两侧的小花饰
  drawFleuron(g, 640, I.y - 4.5, 7, RED.seal, 0.26);
  drawFleuron(g, 860, I.y - 4.5, 7, RED.seal, 0.26);
}

function drawMarginalia(g) {
  const M = LAYOUT.marginalia;
  const chars = TEXT.marginalia.split('');
  for (let i = 0; i < chars.length; i++) {
    const y = M.top + i * M.step;
    const a = 0.42 + (i % 3) * 0.05;
    g.save();
    g.translate(M.x + (i % 2 ? 0.6 : -0.4), y);
    g.rotate((i % 2 ? 1 : -1) * 0.012);
    letterpress(g, chars[i], 0, 0, {
      size: M.size, weight: 400, color: RED.deep, alpha: a, align: 'center', squash: 0.06,
    });
    g.restore();
  }
  // 批注末的小点
  dot(g, M.x, M.top + chars.length * M.step - 6, 1.2, RED.deep, 0.32);
}

/** 静态活字层（不含两条会随拍点入场的引文）。 */
export function drawStaticType(g, localT = 0) {
  drawRunningHead(g);
  drawTitle(g);
  drawHeadpiece(g, LAYOUT.headpiece.cx, LAYOUT.headpiece.cy, LAYOUT.headpiece.half, localT);
  drawSeal(g, LAYOUT.seal, TEXT.seal);
  drawBlindStamp(g, LAYOUT.stamp, TEXT.stamp);
  drawCaption(g);
  drawFootnote(g);
  drawImprint(g);
  drawMarginalia(g);
  return 'type';
}

export default drawStaticType;
