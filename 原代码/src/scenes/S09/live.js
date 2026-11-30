// S09 · 每帧活元素：题跋、落印、叶尖滴墨、水纹、鱼吐出的空心云气圈。
//
// 全部只依赖传入的 localT 与固定种子；没有任何跨帧状态。
// 时间关系是解析的：滴墨的位置、水纹半径、印泥尘的扩散都是 t 的函数，
// 任意帧序渲染同一时刻结果一致（check-determinism 会逐像素比对）。
import {hashUnit} from '../../kit/ink/prng.js';
import {stroke, dot} from '../../kit/ink/brush.js';
import {withAlpha} from '../../kit/ink/palette.js';
import {clamp, smoothPath} from '../../kit/ink/geometry.js';
import {INK, PAPER, SEAL_RED, TITLE, BEATS, SEED, LAYOUT} from './palette.js';
import {leafSway, leafPoint} from './flora.js';

const smooth01 = (v) => {
  const x = clamp(v, 0, 1);
  return x * x * (3 - 2 * x);
};

const easeOut = (v) => 1 - (1 - clamp(v, 0, 1)) ** 2;

// ---------------------------------------------------------------------------
// 方印：共用 seal() 的边框是「blob」画出来的圆，落在纸上像一枚现代图章；
// 八大山人的印是方的。这里自绘两方方印（朱文「山」/ 白文「水」），
// 字形是本块自己的几笔直线，不进字体、不打包任何字体文件。
// ---------------------------------------------------------------------------
const SEAL_GLYPHS = Object.freeze({
  山: Object.freeze([
    Object.freeze([{x: 0.18, y: 0.76}, {x: 0.82, y: 0.76}]),
    Object.freeze([{x: 0.3, y: 0.76}, {x: 0.3, y: 0.46}]),
    Object.freeze([{x: 0.5, y: 0.76}, {x: 0.5, y: 0.24}]),
    Object.freeze([{x: 0.7, y: 0.76}, {x: 0.7, y: 0.46}]),
  ]),
  水: Object.freeze([
    Object.freeze([{x: 0.5, y: 0.16}, {x: 0.5, y: 0.74}, {x: 0.4, y: 0.64}]),
    Object.freeze([{x: 0.27, y: 0.28}, {x: 0.4, y: 0.4}, {x: 0.22, y: 0.8}]),
    Object.freeze([{x: 0.73, y: 0.3}, {x: 0.61, y: 0.43}, {x: 0.8, y: 0.86}]),
  ]),
});

/** 一方粗糙的方印。mode 'zhu' = 朱文（红字白地），'bai' = 白文（白字红地）。 */
function squareSeal(g, spec) {
  const {
    x, y, size, char, mode, color, paper, rotate = 0, seed, worn = 0.3, alpha = 1,
  } = spec;
  const s = size;
  const jig = (k) => (hashUnit(seed, k, 7) - 0.5) * 0.024;
  g.save();
  g.translate(x + s / 2, y + s / 2);
  if (rotate) g.rotate(rotate);
  g.globalAlpha *= clamp(alpha, 0, 1);
  const L = -s / 2;
  // 印面：四边略不齐（石头刻的边不是尺子画的）
  const box = [
    {x: L + s * (0.02 + jig(1)), y: L + s * (0.02 + jig(2))},
    {x: L + s * (0.98 + jig(3)), y: L + s * (0.02 + jig(4))},
    {x: L + s * (0.98 + jig(5)), y: L + s * (0.98 + jig(6))},
    {x: L + s * (0.02 + jig(7)), y: L + s * (0.98 + jig(8))},
  ];
  if (mode === 'bai') {
    g.save();
    g.beginPath();
    g.moveTo(box[0].x, box[0].y);
    for (let i = 1; i < box.length; i++) g.lineTo(box[i].x, box[i].y);
    g.closePath();
    g.fillStyle = color;
    g.globalAlpha *= 0.92;
    g.fill();
    g.restore();
    // 印泥不匀：两块更深的斑
    for (let i = 0; i < 2; i++) {
      const px = L + s * (0.24 + 0.5 * hashUnit(seed, i, 11));
      const py = L + s * (0.24 + 0.5 * hashUnit(seed, i, 12));
      dot(g, px, py, s * (0.1 + 0.06 * hashUnit(seed, i, 13)), {
        color, alpha: 0.24, seed: seed + ':blot' + i, squash: 0.8, ring: 0,
      });
    }
  } else {
    // 朱文：细红框（四笔，不是矩形描边）
    for (let i = 0; i < 4; i++) {
      const a = box[i];
      const b = box[(i + 1) % 4];
      stroke(g, [a, {x: (a.x + b.x) / 2 + jig(20 + i) * s, y: (a.y + b.y) / 2 + jig(24 + i) * s}, b], {
        width: s * 0.055, color, alpha: 0.88, seed: seed + ':frame' + i,
        taperIn: 0.04, taperOut: 0.08, dry: 0.3, jitter: 0.22, smooth: false,
      });
    }
  }
  // 字：白文用纸色「刻」出来，朱文用印泥写出来
  const paths = SEAL_GLYPHS[char] || [];
  const inkColor = mode === 'bai' ? paper : color;
  const glyphAlpha = mode === 'bai' ? 0.95 : 0.92;
  for (let i = 0; i < paths.length; i++) {
    const pts = paths[i].map((p) => ({x: L + s * p.x, y: L + s * p.y}));
    if (mode === 'bai') {
      // 刻痕的阴影：先在右下压一道深红，再覆纸白，字才有深度
      stroke(g, pts, {
        width: s * 0.085, color: '#4A100A', alpha: 0.34 * glyphAlpha, seed: seed + ':sh' + i,
        taperIn: 0.04, taperOut: 0.1, jitter: 0.14, smooth: false,
      });
    }
    stroke(g, pts, {
      width: s * (mode === 'bai' ? 0.075 : 0.07), color: inkColor,
      alpha: glyphAlpha, seed: seed + ':g' + i,
      taperIn: 0.03, taperOut: 0.12, dry: 0.18, jitter: 0.14, smooth: false,
    });
  }
  // 石边上的豁口（worn）
  const chips = Math.max(0, Math.round(worn * 6));
  for (let i = 0; i < chips; i++) {
    const k = hashUnit(seed, i, 31);
    const px = i % 2 === 0 ? L + s * (0.05 + 0.9 * k) : L + s * (k > 0.5 ? 0.97 : 0.03);
    const py = i % 2 === 0 ? L + s * (k > 0.5 ? 0.97 : 0.03) : L + s * (0.05 + 0.9 * hashUnit(seed, i, 32));
    dot(g, px, py, s * (0.02 + 0.022 * hashUnit(seed, i, 33)), {
      color: paper, alpha: 0.5 + 0.35 * hashUnit(seed, i, 34),
      seed: seed + ':chip' + i, squash: 0.8, ring: 0,
    });
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 题跋：竖排六字 + 朱文「山」印
// ---------------------------------------------------------------------------
/**
 * 逐字画题跋。每个字先落 4 个极淡的错位重影（生宣吃墨的毛边），再画正笔。
 * 字号 46/45/44/45/36/34，1080p 下 32–43 px；右缘 1361 < 1380 的接缝起点。
 */
export function drawTitle(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < -2 || t > 10) return; // 邻版预显区间也照常画，不因时间跳字
  const chars = TITLE.chars;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const size = TITLE.sizes[i];
    const x = TITLE.x + TITLE.xs[i];
    const y = TITLE.ys[i];
    const rot = TITLE.rots[i];
    const alpha = TITLE.alphas[i];
    g.save();
    // 绕字心轻微旋转（题跋的行气：每个字都有一点欹侧）
    g.translate(x, y - size * 0.36);
    g.rotate(rot);
    g.translate(-x, -(y - size * 0.36));
    g.font = '400 ' + size + 'px ' + TITLE.font;
    // 1) 毛边：四个方向的极淡重影
    g.fillStyle = INK.nong;
    const halo = [
      [-0.7, -0.4], [0.7, -0.2], [-0.2, 0.7], [0.4, 0.5],
    ];
    for (let k = 0; k < halo.length; k++) {
      g.globalAlpha = 0.07 * alpha;
      g.fillText(ch, x + halo[k][0], y + halo[k][1]);
    }
    // 2) 正笔：焦墨
    g.globalAlpha = alpha;
    g.fillStyle = i < 4 ? INK.jiao : INK.nong;
    g.fillText(ch, x, y);
    g.restore();
  }
  g.restore();

  // 主印：朱文「山」，永远在场（画是完成的）
  const s = TITLE.seal;
  squareSeal(g, {
    x: s.x, y: s.y, size: s.size, char: s.chars, mode: s.mode,
    color: SEAL_RED, paper: PAPER.base, rotate: s.rotate,
    seed: SEED.sealMain, worn: s.worn, alpha: s.alpha,
  });
}

// ---------------------------------------------------------------------------
// 落印：第 6.0 秒，白文「水」落在左下角
// ---------------------------------------------------------------------------
export function drawCornerSeal(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < BEATS.sealStamp - 0.02) return;
  const u = clamp((t - BEATS.sealStamp) / 0.14, 0, 1);
  const press = smooth01(u); // 0..1：落印的「按」
  const settle = smooth01((t - BEATS.sealStamp - 0.14) / 0.3);
  const s = TITLE.cornerSeal;
  const cx = s.x + s.size / 2;
  const cy = s.y + s.size / 2;
  g.save();
  // 按下的一瞬：微微放大后回弹
  const k = 1 + 0.08 * (1 - press) - 0.01 * settle;
  g.translate(cx, cy);
  g.scale(k, k);
  g.translate(-cx, -cy);
  // 印泥渗在纸里的淡红晕
  const bleed = 0.055 * press * (1 - settle * 0.25);
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, s.size * 0.78);
  grad.addColorStop(0, withAlpha(SEAL_RED, bleed));
  grad.addColorStop(0.55, withAlpha(SEAL_RED, bleed * 0.55));
  grad.addColorStop(1, withAlpha(SEAL_RED, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, s.size * 0.78, 0, Math.PI * 2);
  g.fill();
  // 印章本体
  squareSeal(g, {
    x: s.x, y: s.y, size: s.size, char: s.chars, mode: s.mode,
    color: SEAL_RED, paper: PAPER.base,
    rotate: s.rotate - 0.02 + 0.02 * press,
    seed: SEED.sealCorner, worn: s.worn,
    alpha: s.alpha * (0.55 + 0.45 * press),
  });
  g.restore();
}

/** 落印的印泥尘：6 点，8–12 单位外扩，0.55 s 内散尽。 */
export function drawSealDust(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const u = (t - BEATS.sealStamp) / 0.55;
  if (u < 0 || u > 1) return;
  const s = TITLE.cornerSeal;
  const cx = s.x + s.size / 2;
  const cy = s.y + s.size / 2;
  for (let i = 0; i < 6; i++) {
    const a = hashUnit(SEED.dust, i, 1) * Math.PI * 2;
    const d = 22 + 26 * easeOut(u) * (0.6 + 0.6 * hashUnit(SEED.dust, i, 2));
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.75;
    dot(g, x, y, 1.2 + hashUnit(SEED.dust, i, 3), {
      color: SEAL_RED, alpha: 0.36 * (1 - u) ** 2,
      seed: SEED.dust + i, squash: 0.9, ring: 0,
    });
  }
}

// ---------------------------------------------------------------------------
// 叶尖滴墨：2.5 s 聚墨，2.72 s 落下，3.05 s 打在岸上
// ---------------------------------------------------------------------------
function inkDropShape(g, x, y, r, alpha) {
  if (r < 0.4) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = INK.jiao;
  g.beginPath();
  g.moveTo(x, y - r * 1.9);
  g.bezierCurveTo(x + r * 0.92, y - r * 0.8, x + r, y + r * 0.15, x, y + r);
  g.bezierCurveTo(x - r, y + r * 0.15, x - r * 0.92, y - r * 0.8, x, y - r * 1.9);
  g.fill();
  // 一滴纸白的高光
  g.fillStyle = PAPER.bright;
  g.globalAlpha = alpha * 0.7;
  g.beginPath();
  g.arc(x - r * 0.3, y - r * 0.1, Math.max(0.35, r * 0.22), 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** 墨滴打在水面上的三圈：只画上半弧（圆心在地线上）。 */
function ripples(g, x, y, t0, t, strength, life) {
  if (!(t > t0)) return;
  const u = (t - t0) / life;
  if (u >= 1) return;
  for (let i = 0; i < 3; i++) {
    const v = u * 1.2 - i * 0.16;
    if (v <= 0 || v >= 1) continue;
    const k = easeOut(v);
    g.save();
    g.beginPath();
    g.ellipse(x, y, (8 + k * 52) * strength, (2.0 + k * 10) * strength, 0, Math.PI, Math.PI * 2);
    g.strokeStyle = INK.zhong;
    g.globalAlpha = (1 - v) * 0.28;
    g.lineWidth = Math.max(0.45, 1.5 - v * 0.9);
    g.stroke();
    g.restore();
  }
}

function splashDrops(g, x, y, t0, t, count) {
  if (!(t > t0)) return;
  const u = (t - t0) / 0.6;
  if (u >= 1) return;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / count - 0.5) * 2.2;
    const sp = 20 + hashUnit(SEED.drop, i, 1) * 38;
    const px = x + Math.cos(a) * sp * u;
    const py = y + Math.sin(a) * sp * u + 170 * u * u;
    if (py > y + 1) continue;
    dot(g, px, py, (2.2 - 1.4 * u) * (0.6 + 0.6 * hashUnit(SEED.drop, i, 2)), {
      color: INK.nong, alpha: 0.42 * (1 - u * 0.6), seed: SEED.drop + ':sp' + i, squash: 0.85,
    });
  }
}

export function drawDrop(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < BEATS.dropGather) return;
  const anchor = leafPoint(14, 74, leafSway(BEATS.dropFall));
  const floor = LAYOUT.groundY - 2;
  if (t < BEATS.dropFall) {
    // 聚墨：叶尖先湿一小块，再凝成一颗
    const u = smooth01((t - BEATS.dropGather) / (BEATS.dropFall - BEATS.dropGather));
    g.save();
    g.globalAlpha = 0.08 + u * 0.1;
    g.fillStyle = INK.dan;
    g.beginPath();
    g.ellipse(anchor.x, anchor.y + 1, 5 + u * 4, 1.5 + u * 1.1, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    inkDropShape(g, anchor.x, anchor.y + 2.2, 0.5 + 3.0 * u, 0.45 + u * 0.45);
    return;
  }
  if (t < BEATS.dropLand) {
    const u = clamp((t - BEATS.dropFall) / (BEATS.dropLand - BEATS.dropFall), 0, 1);
    const y = anchor.y + (floor - anchor.y) * u * u;
    // 下落的淡痕：一条竖直的细线，避免「瞬移」
    stroke(g, [{x: anchor.x, y: anchor.y + 3}, {x: anchor.x + 0.3, y: y - 3}], {
      width: 1.0, color: INK.dan, alpha: 0.12, seed: SEED.drop + ':trail',
      taperIn: 0.2, taperOut: 0.1, dry: 0.5,
    });
    inkDropShape(g, anchor.x, y, 3.2 * (0.8 + 0.2 * u), 0.86);
    return;
  }
  // 落地：水纹 + 溅点 + 一点慢慢淡去的墨渍
  ripples(g, anchor.x, LAYOUT.groundY, BEATS.dropLand, t, 1, 1.05);
  splashDrops(g, anchor.x, LAYOUT.groundY, BEATS.dropLand, t, 7);
  const fade = 1 - smooth01((t - 4.3) / 1.2);
  if (fade > 0.01) {
    g.save();
    g.globalAlpha = 0.2 * fade;
    g.fillStyle = INK.nong;
    g.beginPath();
    g.ellipse(anchor.x, LAYOUT.groundY + 1.2, 7.0, 1.8, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// 鱼吐出的空心云气圈：4.3 s 起，4.92 s 破
// ---------------------------------------------------------------------------
export function drawBubble(g, localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  if (t < BEATS.bubbleStart || t > BEATS.bubblePop + 0.4) return;
  const u = clamp((t - BEATS.bubbleStart) / (BEATS.bubblePop - BEATS.bubbleStart), 0, 1);
  const cx = 640 + 72 - 6 + u * 22;
  const cy = 432 - 2 - u * 84;
  if (t <= BEATS.bubblePop) {
    const r = 7 + u * 15;
    const alpha = 0.34 * smooth01(u * 3.2) * (1 - u * 0.15);
    // 云头：一条向内卷的螺旋
    const turns = 1.45;
    const pts = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const v = i / steps;
      const a = -0.5 + v * Math.PI * 2 * turns;
      const rr = r * (0.35 + 0.65 * v);
      pts.push({x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.92});
    }
    stroke(g, pts, {
      width: (v) => 2.6 - v * 1.7, color: INK.nong, alpha,
      seed: SEED.bubble + ':spiral', taperIn: 0.05, taperOut: 0.5, dry: 0.5, jitter: 0.2,
    });
    // 外圈一点虚线：气
    stroke(g, [
      {x: cx - r * 1.15, y: cy + r * 0.2},
      {x: cx - r * 1.05, y: cy - r * 0.55},
      {x: cx - r * 0.45, y: cy - r * 1.05},
    ], {
      width: 1.1, color: INK.dan, alpha: alpha * 0.8, seed: SEED.bubble + ':arc',
      taperIn: 0.2, taperOut: 0.5, dry: 0.6,
    });
    return;
  }
  // 破：三圈小点 + 一圈极淡的余波
  const v = clamp((t - BEATS.bubblePop) / 0.4, 0, 1);
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + (i / 4) * 2.4;
    const d = 6 + 22 * easeOut(v);
    dot(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 1.0 + hashUnit(SEED.bubble, i, 2) * 0.9, {
      color: INK.nong, alpha: 0.32 * (1 - v), seed: SEED.bubble + ':pop' + i, squash: 0.9,
    });
  }
  g.save();
  g.globalAlpha = 0.16 * (1 - v);
  g.strokeStyle = INK.zhong;
  g.lineWidth = 0.9;
  g.beginPath();
  g.arc(cx, cy, 8 + v * 20, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// 前景总装
// ---------------------------------------------------------------------------
export function drawForeground(g, ctx) {
  const t = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  drawDrop(g, t);
  drawBubble(g, t);
  drawCornerSeal(g, t);
  drawSealDust(g, t);
}

export default {drawTitle, drawDrop, drawBubble, drawCornerSeal, drawSealDust, drawForeground};
