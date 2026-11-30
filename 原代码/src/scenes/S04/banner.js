// S04 · 唐代白描 —— 长幡（本块唯一的文字载体）。
//
// 一杆唐幡：幡竿 + 横桁 + 幡身 + 三条燕尾 + 两道飘带。幡身是浅绢色的一块布，
// 上面竖排写着「唐代白描」四个字（全块唯一的文字，没有英文、年代、编号）。
//
// 幡是会动的：幡脚与燕尾被风掀起，幡身两侧轻轻鼓起来；但**字所在的中段布面不动**
// ——文字抖了就不像写在幡上，而像贴了一张会抖的标签。
import {INK, TITLE, SEED} from './palette.js';
import {BANNER} from './composition.js';
import {TAU, clamp01, lerp, line, outline, ring, dab, gust01, streamer, PRESS_LANCE, PRESS_IRON, PRESS_BAR} from './geo.js';

/** 幡身布面的左右边线：上端钉在横桁上（不动），越往下越受风。 */
function clothEdge(x, y, side, wind, localT) {
  const t = clamp01((y - BANNER.bodyTop) / (BANNER.bodyBottom - BANNER.bodyTop));
  const amp = (1.5 + wind * 5.5) * t * t;
  const wave = Math.sin(localT * 2.4 + t * 3.4 + side * 0.7) * amp;
  return {x: x + wave, y};
}

export function drawBanner(g, localT) {
  const {poleX, poleTop, poleBase, crossY, crossX0, crossX1, bodyX0, bodyX1, bodyTop, bodyBottom, tailBottom, textCx, textTop, textStep, ties, tails, seed} = BANNER;
  const wind = gust01(localT, poleX);

  // 幡竿：铁线描，一根到底，顶上一个小宝顶。
  line(g, [{x: poleX + 2.4, y: poleBase}, {x: poleX + 2.4, y: poleTop}], {
    w: 2.6, tone: INK.nong, a: 0.85, seed: seed + ':poleL', press: PRESS_IRON, taperIn: 0.02, taperOut: 0.05, jitter: 0.04,
  });
  line(g, [{x: poleX - 2.4, y: poleBase}, {x: poleX - 2.4, y: poleTop}], {
    w: 1.7, tone: INK.zhong, a: 0.6, seed: seed + ':poleR', press: PRESS_IRON, taperIn: 0.02, taperOut: 0.05, jitter: 0.04,
  });
  // 竿座：一块小石臼 + 两道绑绳。
  line(g, [{x: poleX - 16, y: poleBase}, {x: poleX - 12, y: poleBase - 12}, {x: poleX + 12, y: poleBase - 12}, {x: poleX + 16, y: poleBase}], {
    w: 1.8, tone: INK.zhong, a: 0.75, seed: seed + ':base', press: PRESS_LANCE, taperIn: 0.05, taperOut: 0.05,
  });
  for (let i = 0; i < 2; i++) {
    const y = poleBase - 12 - i * 9;
    line(g, [{x: poleX - 6, y}, {x: poleX + 6, y: y + 3}], {w: 1.2, tone: INK.jiao, a: 0.4, seed: seed + ':tie' + i, taperIn: 0.15, taperOut: 0.3});
  }
  // 竿顶宝顶。
  ring(g, poleX, poleTop - 4, 4.2, {w: 1.4, tone: INK.nong, a: 0.8, seed: seed + ':fin'});
  line(g, [{x: poleX, y: poleTop - 8}, {x: poleX, y: poleTop - 14}], {w: 1.2, tone: INK.nong, a: 0.7, seed: seed + ':fin2', taperIn: 0.1, taperOut: 0.6});

  // 横桁：一道长木，两头出锋，中间挂幡。
  line(g, [{x: crossX0, y: crossY - 1}, {x: crossX1, y: crossY}], {
    w: 3.0, tone: INK.nong, a: 0.86, seed: seed + ':cross', press: PRESS_BAR, taperIn: 0.03, taperOut: 0.03, jitter: 0.05,
  });
  line(g, [{x: crossX0 + 6, y: crossY + 2.6}, {x: crossX1 - 6, y: crossY + 3.4}], {
    w: 1.2, tone: INK.zhong, a: 0.5, seed: seed + ':cross2', taperIn: 0.06, taperOut: 0.06,
  });
  for (let i = 0; i < ties.length; i++) {
    const [tx] = ties[i];
    line(g, [{x: tx, y: crossY}, {x: tx + 1, y: bodyTop + 2}], {w: 1.6, tone: INK.jiao, a: 0.55, seed: seed + ':tieB' + i, taperIn: 0.1, taperOut: 0.2});
  }

  // 幡身：布面比纸略亮一点点（像绢），两侧边线随风波起。
  const ly = [];
  const ry = [];
  for (let i = 0; i <= 12; i++) {
    const y = lerp(bodyTop, bodyBottom, i / 12);
    ly.push(clothEdge(bodyX0, y, -1, wind, localT));
    ry.push(clothEdge(bodyX1, y, 1, wind, localT));
  }
  const bodyPoly = ly.concat(ry.slice().reverse());
  g.save();
  g.globalAlpha = 0.42;
  g.fillStyle = '#FBF6EA';
  g.beginPath();
  g.moveTo(bodyPoly[0].x, bodyPoly[0].y);
  for (let i = 1; i < bodyPoly.length; i++) g.lineTo(bodyPoly[i].x, bodyPoly[i].y);
  g.closePath();
  g.fill();
  g.restore();
  line(g, ly, {w: 1.8, tone: INK.nong, a: 0.8, seed: seed + ':cl', press: PRESS_LANCE, taperIn: 0.02, taperOut: 0.02, jitter: 0.05});
  line(g, ry, {w: 1.8, tone: INK.nong, a: 0.8, seed: seed + ':cr', press: PRESS_LANCE, taperIn: 0.02, taperOut: 0.02, jitter: 0.05});
  line(g, [{x: bodyX0, y: bodyTop}, {x: bodyX1, y: bodyTop}], {w: 1.8, tone: INK.nong, a: 0.8, seed: seed + ':ct', press: PRESS_BAR, taperIn: 0.02, taperOut: 0.02});
  line(g, [{x: bodyX0, y: bodyBottom}, {x: bodyX1, y: bodyBottom}], {w: 1.5, tone: INK.nong, a: 0.7, seed: seed + ':cb', press: PRESS_LANCE, taperIn: 0.02, taperOut: 0.02});

  // 幡身上的暗纹：两道极淡的竖线（绢的织路），不抢字。
  for (let i = 0; i < 2; i++) {
    const x = lerp(bodyX0, bodyX1, 0.3 + i * 0.4);
    line(g, [{x, y: bodyTop + 6}, {x, y: bodyBottom - 6}], {w: 0.6, tone: INK.dan, a: 0.18, seed: seed + ':weave' + i, taperIn: 0.1, taperOut: 0.1});
  }

  // 题字：「唐代白描」竖排四字，全块唯一的文字。
  g.save();
  g.font = TITLE.size + 'px ' + TITLE.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = Array.from(TITLE.textZh);
  for (let i = 0; i < chars.length; i++) {
    const cy = textTop + i * textStep;
    g.globalAlpha = 0.94;
    g.fillStyle = TITLE.fill;
    g.fillText(chars[i], textCx, cy);
    // 再落一次淡墨，模拟笔锋的"涨墨"（同一字形、同一位置，绝非第二个字）。
    g.globalAlpha = 0.16;
    g.fillText(chars[i], textCx + 0.7, cy + 0.9);
  }
  g.restore();

  // 三条燕尾：从幡身下缘飞出去，越往下越飘。
  for (let i = 0; i < tails.length; i++) {
    const x = lerp(bodyX0, bodyX1, tails[i] + 0.1);
    const tailPts = streamer({
      x, y: bodyBottom, len: (tailBottom - bodyBottom) * (0.9 + i * 0.06), wind,
      angDown: 1.62, angBack: 2.85 + i * 0.12, curl: 0.28, waves: 0.9, amp: 0.2, phase: i * 1.3, n: 8,
    });
    line(g, tailPts, {w: 1.5, tone: INK.zhong, a: 0.65, seed: seed + ':tail' + i, press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.55, dry: wind * 0.25});
    line(g, tailPts.map((p) => ({x: p.x + 5, y: p.y})), {w: 1.1, tone: INK.dan, a: 0.45, seed: seed + ':tail2' + i, press: PRESS_LANCE, taperIn: 0.06, taperOut: 0.6});
  }

  // 两道飘带：从横桁两端垂下，被风拉成两条长弧（吴带当风落在幡上）。
  for (let i = 0; i < 2; i++) {
    const x0 = i === 0 ? crossX0 + 8 : crossX1 - 8;
    const pts = streamer({
      x: x0, y: crossY + 2, len: 150 + wind * 26 + i * 14, wind,
      angDown: 1.5, angBack: 2.75, curl: 0.42, waves: 1.2, amp: 0.24, phase: 1.1 + i * 2, n: 12,
    });
    line(g, pts, {w: 1.9, tone: INK.zhong, a: 0.6, seed: seed + ':ribbon' + i, press: PRESS_LANCE, taperIn: 0.04, taperOut: 0.5, dry: wind * 0.3});
  }

  // 幡脚的一点苔与草，让它"长"在地上而不是悬着。
  for (let i = 0; i < 3; i++) {
    dab(g, poleX - 20 + i * 14, poleBase - 2 - (i % 2) * 3, 2.2, {tone: INK.jiao, a: 0.34, seed: seed + ':moss' + i, squash: 0.55});
  }
}

export default drawBanner;
