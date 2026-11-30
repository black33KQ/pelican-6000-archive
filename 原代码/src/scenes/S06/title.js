// S06 · 题跋「清明上河图」
//
// 不是标题卡，也不是字框：手卷右上角的绢地题跋，竖排五字 + 一方白文小印。
// 字 38 单位（1080p ≈ 35.7 px），两遍落墨，第二遍是渗墨；位置在 x 1348 / y 124–350。
//
// 字体：Noto Serif SC（SIL OFL 1.1，本机已安装；只在本机渲染，不随项目分发）。
// 英文名 / 年代 / 图版号不画进画面（CONTRACT-F4 §2）。
import {TITLE, INK, SILK, MIN, SEED} from './palette.js';
import {seal} from '../../kit/ink/seal.js';
import {hashUnit} from '../../kit/ink/prng.js';

export function drawColophon(g, ctx) {
  const {x, top, size, step} = TITLE.colophon;
  const chars = Array.from(TITLE.textZh);
  const font = (px) => `${px}px ${TITLE.fontZh}`;

  // 绢地上一片很淡的"旧题"底：让字不是浮在空气里
  g.save();
  g.globalAlpha = 0.16;
  g.fillStyle = SILK.warm;
  g.beginPath();
  g.ellipse(x + 2, top + 116, 34, 132, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (let i = 0; i < chars.length; i++) {
    const cy = top + i * step;
    // 第一遍：主墨
    g.globalAlpha = 0.87;
    g.fillStyle = INK.nong;
    g.font = font(size);
    g.fillText(chars[i], x + (hashUnit(SEED.title, i, 1) - 0.5) * 1.2, cy);
    // 第二遍：渗墨（右下 0.7 单位，淡）
    g.globalAlpha = 0.12;
    g.fillStyle = INK.dan;
    g.font = font(size + 0.6);
    g.fillText(chars[i], x + 0.7, cy + 0.8);
    if (ctx && ctx.texts) ctx.texts.push({text: chars[i], x, y: cy + size * 0.5, size, family: 'Noto Serif SC', weight: '400', align: 'center', role: 'title'});
  }
  g.restore();

  // 题跋下的一方小印（白文"印"）
  seal(g, {
    ...TITLE.seal,
    seed: SEED.title + ':seal',
    alpha: 0.86,
    worn: 0.28,
    border: 1,
  });

  // 印下一点褪色的朱砂痕（旧裱）
  g.save();
  g.globalAlpha = 0.08;
  g.fillStyle = MIN.zhu;
  g.beginPath();
  g.ellipse(TITLE.seal.x + 9, TITLE.seal.y + 24, 7, 2.4, 0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export default {drawColophon};
