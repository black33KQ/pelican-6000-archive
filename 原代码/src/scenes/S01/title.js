// S01 · 岩壁题记。
//
// 唯一文字「撒哈拉岩画」：五个赭石字直接写在空岩面上，无底板、无边框、
// 无英文、无年代、无编号。用重影、积色、风化露底与飞溅点把手写感做出来；
// 逐字固定抖动，不随时间变化（同一 t 永远同一幅）。
//
// 字体："KaiTi"（本机 simkai.ttf）→ "STKaiti" → "Noto Serif SC"（SIL OFL 1.1）。
// 只使用本机字体名，不打包、不分发字体文件。
import {PIG, ROCK, TITLE, SEED} from './palette.js';
import {TAU, brushLine, chips, daub, dot, withPaint} from './brushes.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

const GLYPHS = TITLE.textZh.split('');

function paintGlyph(g, ch, x, baseline, size, alpha, tilt, shear, seed) {
  g.save();
  g.translate(x, baseline);
  g.rotate(tilt);
  g.transform(1, 0, shear, 1, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.font = '400 ' + size + 'px ' + TITLE.fontZh;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  // 重影：像同一个字描过两遍
  g.globalAlpha = alpha * 0.16;
  g.fillStyle = PIG.redLight;
  g.fillText(ch, 1.4, 0.9);
  // 主颜料
  g.globalAlpha = alpha;
  g.fillStyle = PIG.red;
  g.fillText(ch, 0, 0);
  // 边缘积色
  g.globalAlpha = alpha * 0.4;
  g.fillStyle = PIG.redDeep;
  g.fillText(ch, 0.7, 0.6);
  // 加厚：刷子写字比印刷体厚一档
  g.globalAlpha = alpha * 0.36;
  g.strokeStyle = PIG.red;
  g.lineWidth = 1.4;
  g.strokeText(ch, 0, 0);
  g.restore();

  // 笔画边上的飞溅：让字口不是矢量边
  for (let i = 0; i < 3; i++) {
    dot(g, x + hashSigned(seed + '/spx', i, 1) * size * 0.46,
      baseline + hashSigned(seed + '/spy', i, 2) * size * 0.28 - size * 0.22,
      0.5 + hashUnit(seed + '/spr', i, 3) * 1.2, PIG.red, 0.24, 'multiply');
  }
}

/** 实时层：题记 + 点饰 + 风化。 */
export function drawTitleText(g) {
  const {x0, baseline, step, size, sizeJitter, yJitter, tilt, shear, alpha} = TITLE;

  // 字后的积尘（不是底板）
  withPaint(g, {color: PIG.ochreBrown, alpha: 0.06, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.ellipse(x0 + step * 2.1, baseline - size * 0.32, step * 2.7, size * 0.6, -0.012, 0, TAU);
    c.fill();
  });

  for (let i = 0; i < GLYPHS.length; i++) {
    const x = x0 + i * step + hashSigned(SEED.title + '/step', i, 1) * 2.4;
    const by = baseline + hashSigned(SEED.title + '/base', i, 2) * yJitter;
    const sz = size + hashSigned(SEED.title + '/size', i, 3) * sizeJitter;
    const rot = hashSigned(SEED.title + '/tilt', i, 4) * tilt;
    const sh = hashSigned(SEED.title + '/shear', i, 5) * shear;
    const a = alpha * (0.9 + hashUnit(SEED.title + '/alpha', i, 6) * 0.1);
    paintGlyph(g, GLYPHS[i], x, by, sz, a, rot, sh, SEED.title + '/glyph' + i);
  }

  // 颜料积聚
  for (let i = 0; i < 7; i++) {
    const x = x0 + hashUnit(SEED.title + '/poolX', i, 10) * (step * 4.6);
    const y = baseline - size * (0.12 + hashUnit(SEED.title + '/poolY', i, 11) * 0.7);
    dot(g, x, y, 1.6 + hashUnit(SEED.title + '/poolR', i, 12) * 2.6, PIG.red,
      0.08 + hashUnit(SEED.title + '/poolA', i, 13) * 0.08, 'multiply');
  }

  // 风化露底：浅色砂岩点吃掉一点笔画（source-over，不是透明洞）
  chips(g, SEED.title + '/erode', 58, {
    x0: x0 - step * 0.55, x1: x0 + step * 4.55, y0: baseline - size * 0.92, y1: baseline + size * 0.18,
  }, PIG.kaolin, 0.16, 0.5, 1.8);
  chips(g, SEED.title + '/erode2', 22, {
    x0: x0 - step * 0.4, x1: x0 + step * 4.4, y0: baseline - size * 0.88, y1: baseline + size * 0.12,
  }, '#C9A379', 0.24, 0.9, 2.6);

  // 干笔刮擦：几条极淡的岩色横过字面，把印刷边打碎。
  for (let i = 0; i < 16; i++) {
    const bx = x0 - 18 + hashUnit(SEED.title + '/scrx', i, 20) * (step * 4.6);
    const by = baseline - size * 0.82 + hashUnit(SEED.title + '/scry', i, 21) * (size * 0.86);
    const dx = 5 + hashUnit(SEED.title + '/scrd', i, 22) * 16;
    const dy = hashSigned(SEED.title + '/scrang', i, 23) * 3.2;
    brushLine(g, {x: bx, y: by}, {x: bx + dx, y: by + dy}, {
      w0: 1.8 + hashUnit(SEED.title + '/scrw', i, 24) * 2.4, w1: 0.8,
      color: i % 2 ? ROCK.calcite : PIG.kaolin, alpha: 0.16 + hashUnit(SEED.title + '/scra', i, 25) * 0.14,
      blend: 'source-over', seed: SEED.title + '/scr' + i, jitter: 0.4,
    });
  }
  // 几处大一点的剥落
  for (let i = 0; i < 5; i++) {
    daub(g, x0 + hashUnit(SEED.title + '/flakex', i, 26) * (step * 4.5),
      baseline - size * 0.7 + hashUnit(SEED.title + '/flakey', i, 27) * (size * 0.7),
      2.6 + hashUnit(SEED.title + '/flaker', i, 28) * 4.2, 1.6 + hashUnit(SEED.title + '/flaky', i, 29) * 2.4,
      hashSigned(SEED.title + '/flakrot', i, 30) * 0.5, SEED.title + '/flake' + i, {
        color: ROCK.calcite, alpha: 0.2 + hashUnit(SEED.title + '/flakea', i, 31) * 0.14,
        blend: 'source-over', wobble: 0.4,
      });
  }

  // 两道极淡的赭色流痕
  for (let i = 0; i < 2; i++) {
    const x = x0 + step * (0.8 + i * 2.25);
    withPaint(g, {color: PIG.redDeep, alpha: 0.08, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.moveTo(x - 1.2, baseline - size * 0.04);
      c.lineTo(x + 0.2, baseline + 16 + i * 5);
      c.lineTo(x + 1.6, baseline - size * 0.02);
      c.closePath();
      c.fill();
    });
  }

  // 点饰：题记下缘一排赭点
  for (let i = 0; i < 5; i++) {
    const x = x0 + i * 17.5 + hashSigned(SEED.title + '/dotX', i, 7) * 1.4;
    const y = baseline + 26 + hashSigned(SEED.title + '/dotY', i, 8) * 1.5;
    dot(g, x, y, 2.1 + hashUnit(SEED.title + '/dotR', i, 9) * 0.9, PIG.redDeep, 0.34, 'multiply');
  }

  // 浮尘：把字与岩面统一到同一层颗粒里
  chips(g, SEED.title + '/dust', 24, {
    x0: x0 - 40, x1: x0 + step * 5, y0: baseline - size, y1: baseline + 44,
  }, PIG.ochreBrown, 0.07, 0.6, 1.8);
}

export default drawTitleText;
