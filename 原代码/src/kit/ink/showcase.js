// F5 ink kit - the five-style reference panels used by the F5 sample sheet.
//
// These are *reference compositions*, not era scenes: each panel exercises one
// brush system end to end (substrate + motif + the PelicanPose rider + seal +
// 题签) so the five languages can be compared at a glance. Era sections are
// expected to copy a panel and then bend it towards their own scene.
import {hashUnit} from './prng.js';
import {INK_FIVE, MINERAL, mixHex, withAlpha} from './palette.js';
import {drawPaper, paperSpec} from './paper.js';
import {PANEL_WIDTH as FRAME_WIDTH, PANEL_HEIGHT as FRAME_HEIGHT} from '../constants.js';
import {stroke, dot, contour, hatch, waveLines} from './brush.js';
import {washBlob, washPoly, softFill, mist, gradientWash} from './wash.js';
import {axeCutCun, rainDropCun, hempCun, mossOnRidge, rockOutline} from './cun.js';
import {reliefStroke, reliefHatch, flaking, cloudScroll} from './rubbing.js';
import {seal, columnLabel, cartouche} from './seal.js';
import {drawInkPelican} from './pelican.js';
import {TAU, clamp, blobPoints, smoothPath, bboxOf} from './geometry.js';

export const PANEL_W = 640;
export const PANEL_H = 540;
export const FOOTER_H = 22;
export const ART_H = PANEL_H - FOOTER_H;

// 3:2 wide-format targets (v3.0). The five reference compositions above were
// drawn in a 640x540 frame; on a 1500x1000 plate they are mounted at their native
// aspect (uniform 1.85185x) with the substrate running full-bleed behind them.
export const WIDE_PANEL_W = FRAME_WIDTH;
export const WIDE_PANEL_H = FRAME_HEIGHT;
export const WIDE_MOUNT_SCALE = FRAME_HEIGHT / PANEL_H; // 1.85185
export const WIDE_MOUNT_W = PANEL_W * WIDE_MOUNT_SCALE; // 1185.19
export const WIDE_MARGIN_X = (FRAME_WIDTH - WIDE_MOUNT_W) / 2; // 157.41
export const WIDE_SHEET_W = WIDE_PANEL_W * 2;
export const WIDE_SHEET_H = WIDE_PANEL_H * 3;

/** Chinese/Latin stack; production sections must register an OFL family. */
export const FONT_ZH = '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif';
export const FONT_EN = '"Noto Sans SC", "Segoe UI", Arial, sans-serif';

export const INK_PANEL_ORDER = Object.freeze(['rubbing', 'baimiao', 'shanshui', 'jiehua', 'xieyi']);

export const INK_PANEL_STYLES = Object.freeze({
  rubbing: Object.freeze({
    id: 'rubbing', index: 1, zh: '拓片', en: 'STONE RUBBING', era: '汉 · 约 100',
    paper: '乌金拓', api: 'paperSpec · reliefStroke · reliefHatch · flaking · cloudScroll',
    note: '乌金拓黑底 · 阴刻白线 · 斑驳剥落 · 朱文收藏印',
    ink: '#EDE4D2',
  }),
  baimiao: Object.freeze({
    id: 'baimiao', index: 2, zh: '白描', en: 'BAIMIAO OUTLINE', era: '唐 · 约 750',
    paper: '生宣', api: 'stroke(游丝) · contour · paperSpec',
    note: '游丝描 · 全无填色 · 大面积留白',
    ink: '#0A0807',
  }),
  shanshui: Object.freeze({
    id: 'shanshui', index: 3, zh: '山水', en: 'LANDSCAPE', era: '宋 · 约 1000',
    paper: '熟宣（仿古）', api: 'axeCutCun · rainDropCun · washPoly · mist · mossOnRidge',
    note: '斧劈皴 + 雨点皴 · 赭石花青淡彩 · 云气留白',
    ink: '#2E251D',
  }),
  jiehua: Object.freeze({
    id: 'jiehua', index: 4, zh: '界画', en: 'RULED-LINE', era: '宋 · 约 1100',
    paper: '古绢', api: 'stroke(界尺) · waveLines · cartouche · paperSpec(guJuan)',
    note: '界尺铁线 · 石绿朱砂平涂 · 绢本水纹',
    ink: '#0A0807',
  }),
  xieyi: Object.freeze({
    id: 'xieyi', index: 5, zh: '写意', en: 'XIEYI', era: '清 · 约 1690',
    paper: '生宣', api: 'stroke(dry 0.6) · washBlob · seal · columnLabel',
    note: '减笔泼墨 · 干笔飞白 · 计白当黑',
    ink: '#0A0807',
  }),
});

/** 2x detail crops (panel coordinates) shown by drawInkCloseup(). */
export const DETAIL_REGIONS = Object.freeze({
  rubbing: {x: 286, y: 214, w: 320, h: 250, label: '阴刻白线 · 斑驳剥落 · 朱文印'},
  baimiao: {x: 210, y: 250, w: 320, h: 250, label: '游丝描喙 · 喉囊双勾 · 车轮细线'},
  shanshui: {x: 300, y: 96, w: 320, h: 250, label: '斧劈皴 · 苔点 · 云气边缘'},
  jiehua: {x: 176, y: 236, w: 320, h: 250, label: '界尺栏杆 · 石绿瓦 · 绢纹水线'},
  xieyi: {x: 300, y: 120, w: 320, h: 250, label: '泼墨荷叶 · 干笔飞白 · 浓淡墨阶'},
});

/** Where the rider sits in each panel (rig contact point, pose scale). */
export function panelAnchors() {
  return {
    rubbing: {x: 352, y: 448, scale: 0.56, dist: 618, phase: 0.32},
    baimiao: {x: 330, y: 452, scale: 0.6, dist: 742, phase: 0.62},
    shanshui: {x: 286, y: 464, scale: 0.5, dist: 512, phase: 0.14},
    jiehua: {x: 316, y: 436, scale: 0.56, dist: 884, phase: 0.78},
    xieyi: {x: 404, y: 458, scale: 0.66, dist: 366, phase: 0.45},
  };
}

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------
function txt(g, str, x, y, o = {}) {
  g.save();
  g.font = (o.weight ?? 400) + ' ' + (o.size ?? 12) + 'px ' + (o.font ?? FONT_ZH);
  g.fillStyle = o.color ?? INK_FIVE.jiao.hex;
  g.textAlign = o.align ?? 'left';
  g.textBaseline = o.baseline ?? 'alphabetic';
  g.globalAlpha = o.alpha ?? 1;
  if (o.letterSpacing) g.letterSpacing = o.letterSpacing;
  g.fillText(str, x, y);
  g.restore();
}

function rule(g, x1, y1, x2, y2, color, width = 1, alpha = 1) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.globalAlpha = alpha;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

function footer(g, style, o = {}) {
  const meta = INK_PANEL_STYLES[style];
  const y = ART_H;
  g.save();
  g.globalAlpha = 1;
  g.fillStyle = o.bg ?? 'rgba(18,16,14,0.88)';
  g.fillRect(0, y, PANEL_W, FOOTER_H);
  g.restore();
  rule(g, 0, y + 0.5, PANEL_W, y + 0.5, o.line ?? 'rgba(240,232,214,0.22)', 1);
  txt(g, String(meta.index).padStart(2, '0'), 12, y + 15, {size: 10, color: o.dim ?? 'rgba(240,232,214,0.55)', font: FONT_EN, weight: 600});
  txt(g, meta.zh, 32, y + 15.5, {size: 12.5, color: o.fg ?? '#F2EADA', weight: 500});
  txt(g, meta.en, 58, y + 15, {size: 9.5, color: o.fg ?? '#F2EADA', font: FONT_EN, alpha: 0.72, letterSpacing: '0.08em'});
  txt(g, meta.note, PANEL_W - 12, y + 15, {size: 10, color: o.dim ?? 'rgba(240,232,214,0.6)', align: 'right'});
}

// --- landscape / architecture parts ----------------------------------------

function pineTree(g, x, y, h, o) {
  const width = o.width ?? 2.2;
  const seed = o.seed ?? 'pine';
  const alpha = o.alpha ?? 0.9;
  const color = o.color ?? INK_FIVE.jiao.hex;
  const sway = o.curve ?? 1;
  const trunk = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    trunk.push({x: x + Math.sin(t * 2.3 + sway) * h * 0.055, y: y - t * h});
  }
  stroke(g, trunk, {width, color, alpha, seed: seed + 'tr', taperIn: 0.02, taperOut: 0.45, dry: 0.35, jitter: 0.14, wobble: 0.9});
  // Bark scales: short dry ticks on one side of the trunk.
  for (let i = 0; i < 6; i++) {
    const t = 0.12 + 0.7 * (i / 5);
    const idx = Math.min(trunk.length - 1, Math.round(t * (trunk.length - 1)));
    const p = trunk[idx];
    stroke(g, [{x: p.x - width * 0.6, y: p.y}, {x: p.x + width * 1.4, y: p.y - h * 0.03}], {
      width: width * 0.28, color, alpha: alpha * 0.5, seed: seed + 'bk' + i, taperIn: 0.2, taperOut: 0.6, dry: 0.3,
    });
  }
  const tiers = o.branches ?? 5;
  for (let b = 0; b < tiers; b++) {
    const t = 0.28 + 0.64 * (b / Math.max(1, tiers - 1));
    const idx = Math.min(trunk.length - 1, Math.round(t * (trunk.length - 1)));
    const p = trunk[idx];
    const dir = b % 2 === 0 ? 1 : -1;
    const len = h * (0.28 + 0.15 * hashUnit(seed, b, 1)) * (1 - t * 0.3);
    const tip = {x: p.x + dir * len, y: p.y - len * 0.2};
    stroke(g, [p, {x: (p.x + tip.x) / 2, y: (p.y + tip.y) / 2 - len * 0.12}, tip], {
      width: width * 0.55, color, alpha: alpha * 0.9, seed: seed + 'br' + b,
      taperIn: 0.06, taperOut: 0.55, dry: 0.35, jitter: 0.16,
    });
    // Soft needle mass behind the fan, so the rosette has body instead of reading
    // as an asterisk of single hairs.
    washBlob(g, {
      x: tip.x + dir * len * 0.12, y: tip.y - len * 0.04,
      rx: len * 0.52, ry: len * 0.22, rot: 0, seed: seed + 'nm' + b,
      color, alpha: alpha * 0.2, layers: 1, rim: 0, edge: 0, blotches: 0, granulation: 0.2,
    });
    // 松针: a radiating fan of needles from the branch tip (the classic rosette).
    const fan = o.needles ?? 11;
    const baseA = dir > 0 ? -0.15 : Math.PI + 0.15;
    for (let k = 0; k < fan; k++) {
      const a = baseA + (k - (fan - 1) / 2) * 0.19;
      const nl = len * (0.46 + 0.3 * hashUnit(seed, b * 17 + k, 2));
      stroke(g, [tip, {x: tip.x + Math.cos(a) * nl, y: tip.y + Math.sin(a) * nl * 0.62}], {
        width: width * 0.19, color, alpha: alpha * (0.42 + 0.28 * hashUnit(seed, b, 5)), seed: seed + 'n' + b + k,
        taperIn: 0.15, taperOut: 0.8, dry: 0.45, jitter: 0.1,
      });
    }
    // A darker needle mass at the rosette core so the tier has weight.
    dot(g, tip.x, tip.y, width * 1.5, {color, alpha: alpha * 0.35, seed: seed + 'dot' + b, wet: 0.3, ring: 0});
  }
}

function tiledRoof(g, box, o) {
  const {x, y, w, h} = box;
  const color = o.color ?? MINERAL.shilv;
  const line = o.line ?? INK_FIVE.jiao.hex;
  // Roof body: a shallow trapezoid with upturned eaves.
  const pts = [
    {x: x - w * 0.04, y: y + h},
    {x: x + w * 0.06, y: y + h * 0.28},
    {x: x + w * 0.5, y: y},
    {x: x + w * 0.94, y: y + h * 0.28},
    {x: x + w * 1.04, y: y + h},
  ];
  g.save();
  g.globalAlpha = o.alpha ?? 0.9;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fill();
  g.restore();
  stroke(g, pts, {width: 1.5, color: line, alpha: 0.95, seed: o.seed + 'roof', taperIn: 0.02, taperOut: 0.06, jitter: 0, wobble: 0, smooth: false, round: false});
  // Tile ridges.
  const cols = Math.max(4, Math.round(w / 11));
  for (let i = 1; i < cols; i++) {
    const t = i / cols;
    const x0 = x - w * 0.04 + t * w * 1.08;
    const x1 = x + w * 0.06 + t * w * 0.88;
    const y0 = y + h;
    const y1 = y + h * 0.28 - (1 - Math.abs(t - 0.5) * 2) * h * 0.28;
    stroke(g, [{x: x0, y: y0}, {x: x1, y: y1}], {width: 0.85, color: line, alpha: 0.5, seed: o.seed + 't' + i, taperIn: 0, taperOut: 0, jitter: 0, wobble: 0, smooth: false, round: false});
  }
  // Eave shadow line.
  stroke(g, [{x: x - w * 0.05, y: y + h}, {x: x + w * 1.05, y: y + h}], {width: 2.1, color: line, alpha: 0.85, seed: o.seed + 'eave', taperIn: 0, taperOut: 0, jitter: 0, wobble: 0, smooth: false, round: false});
}

function railing(g, box, o) {
  const {x, y, w, h} = box;
  const color = o.color ?? INK_FIVE.jiao.hex;
  const posts = o.posts ?? Math.max(3, Math.round(w / 26));
  rule(g, x, y, x + w, y, color, 1.6, 0.95);
  rule(g, x, y + h, x + w, y + h, color, 1.2, 0.8);
  for (let i = 0; i <= posts; i++) {
    const px = x + (i / posts) * w;
    rule(g, px, y - h * 0.32, px, y + h, color, i % 2 === 0 ? 1.7 : 1.1, 0.9);
    if (i < posts) {
      for (let k = 1; k <= 2; k++) {
        rule(g, px, y + (k / 3) * h, px + w / posts, y + (k / 3) * h, color, 0.8, 0.55);
      }
    }
  }
}

function tinyFigure(g, x, y, s, o = {}) {
  const color = o.color ?? INK_FIVE.jiao.hex;
  const alpha = o.alpha ?? 0.85;
  // A staff-and-robe silhouette: 3 marks, the 界画 way.
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y - s * 1.55, s * 0.3, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(x - s * 0.42, y);
  g.quadraticCurveTo(x, y - s * 1.35, x + s * 0.42, y);
  g.closePath();
  g.fill();
  g.restore();
  rule(g, x, y - s * 1.7, x, y - s * 1.1, color, 0.8, alpha * 0.8);
}

/** Han stone-relief tree: thick trunk, tiered flat foliage masses. */
function hanTree(g, {x, y, h, paper, ink, seed, tiers = 3, spread = 1}) {
  const trunk = [
    {x, y},
    {x: x - 4 * spread, y: y - h * 0.38},
    {x: x + 3 * spread, y: y - h * 0.7},
    {x: x - 2 * spread, y: y - h},
  ];
  stroke(g, trunk, {width: 7.5, color: paper, alpha: 0.9, seed: seed + 'tr', taperIn: 0.02, taperOut: 0.45, dry: 0.18, smooth: true});
  for (let t = 0; t < tiers; t++) {
    const ty = y - h * (0.5 + t * 0.22);
    const tx = x - 2 * spread + Math.sin(t * 2.1) * 5;
    const rx = h * (0.29 - t * 0.055) * spread;
    const ry = h * (0.1 - t * 0.015);
    for (const dir of [-1, 1]) {
      const bx = tx + dir * rx * 0.55;
      const by = ty - ry * 0.2;
      stroke(g, [{x: tx, y: ty}, {x: bx, y: by}], {width: 3.2, color: paper, alpha: 0.8, seed: seed + 'br' + t + dir, taperIn: 0.1, taperOut: 0.5, dry: 0.3});
      // 汉 canopy: one jagged carved mass + leaf ticks around the rim.
      const cx = bx + dir * rx * 0.28;
      const cy = by - ry * 0.75;
      const canopy = blobPoints({
        x: cx, y: cy, rx: rx * 0.62, ry: ry * 0.95,
        seed: seed + 'f' + t + dir, points: 14, rough: 0.34,
      });
      contour(g, canopy, {width: 1.7, color: paper, alpha: 0.85, seed: seed + 'fc' + t + dir, jitter: 0.06, minScale: 0.8});
      reliefHatch(g, canopy, {paper, ink, seed: seed + 'fh' + t + dir, gap: 5.5, angle: -0.62, width: 0.85, alpha: 0.42, count: 4});
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.08 + 0.84 * (k / 8));
        const px = cx + Math.cos(a) * rx * 0.6 * (1 + 0.12 * hashUnit(seed, t * 13 + k, 1));
        const py = cy + Math.sin(a) * ry * 0.9;
        stroke(g, [{x: px, y: py}, {x: px + Math.cos(a) * 5, y: py + Math.sin(a) * 6 + 3}], {
          width: 0.9, color: paper, alpha: 0.55, seed: seed + 'lt' + t + dir + k, taperIn: 0.15, taperOut: 0.6,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// panel 1 - 汉画像石拓片
// ---------------------------------------------------------------------------
function panelRubbing(g, box, o) {
  const W = box.w;
  const H = box.h;
  const spec = paperSpec('wuJinTuo', {width: W, height: H, density: o.density ?? 1, seed: 'f5-panel-tuo', border: 15});
  drawPaper(g, spec, {x: 0, y: 0, w: W, h: H});
  const seed = 'f5-tuo';
  const paper = '#D6CCB8';
  const ink = '#080706';

  // Frame rules.
  rule(g, 16, ART_H - 4, W - 16, ART_H - 4, paper, 2.2, 0.55);
  rule(g, 16, ART_H - 10, W - 16, ART_H - 10, paper, 0.9, 0.35);

  // Top cloud scroll band.
  cloudScroll(g, {x: 18, y: 16, w: W - 36, h: 44}, {count: 7, color: paper, alpha: 0.75, width: 2.0, seed: seed + 'cl'});
  rule(g, 16, 66, W - 16, 66, paper, 1.4, 0.5);

  // Mound with 阴刻 outline + internal hatching.
  const mound = [
    {x: -14, y: 486}, {x: 40, y: 452}, {x: 104, y: 424}, {x: 170, y: 406},
    {x: 238, y: 396}, {x: 306, y: 392}, {x: 368, y: 394}, {x: 432, y: 402},
    {x: 498, y: 418}, {x: 560, y: 444}, {x: 616, y: 470}, {x: 654, y: 484},
    {x: 654, y: 514}, {x: -14, y: 514},
  ];
  reliefStroke(g, mound, {mode: 'yin', width: 3.2, seed: seed + 'mound', ink, paper, gap: 1.2, alpha: 0.95});
  // 阴刻 texture: dabs and strata following the ridge, never a wire mesh.
  rainDropCun(g, mound, {
    color: paper, alpha: 0.4, scale: 13, seed: seed + 'mh',
    angle: Math.PI / 2, spread: 0.34, density: 0.95, cluster: 0.28, clusterCell: 62,
  });
  for (let s = 0; s < 3; s++) {
    const off = 14 + s * 20;
    const strata = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = -10 + t * 664;
      const y = 392 + Math.sin(t * Math.PI) * 6 + off * (0.55 + 0.45 * Math.sin(t * Math.PI));
      strata.push({x, y: Math.min(y, 470)});
    }
    stroke(g, strata, {width: 1.5, color: paper, alpha: 0.3, seed: seed + 'st' + s, taperIn: 0.15, taperOut: 0.15, dry: 0.35, jitter: 0.1});
  }
  flaking(g, mound, {ink, paper, seed: seed + 'mf', count: 11, minR: 2, maxR: 8, alpha: 0.5});

  // Sun disc: 阳刻 (paper ring carved round a raised disc).
  g.save();
  g.strokeStyle = withAlpha(paper, 0.85);
  g.lineWidth = 3.2;
  g.beginPath();
  g.arc(548, 128, 30, 0, TAU);
  g.stroke();
  g.strokeStyle = withAlpha(paper, 0.35);
  g.lineWidth = 1.1;
  g.beginPath();
  g.arc(548, 128, 23, 0, TAU);
  g.stroke();
  g.restore();
  // A bird beside the sun (阴刻).
  stroke(g, [{x: 486, y: 120}, {x: 500, y: 112}, {x: 512, y: 118}], {width: 2.0, color: paper, alpha: 0.8, seed: seed + 'bird', taperIn: 0.2, taperOut: 0.5});
  stroke(g, [{x: 486, y: 120}, {x: 494, y: 126}], {width: 1.4, color: paper, alpha: 0.6, seed: seed + 'bird2', taperIn: 0.2, taperOut: 0.5});

  // Trees: a tall relief tree on the right, a smaller one on the left ridge.
  hanTree(g, {x: 546, y: 486, h: 200, paper, ink, seed: seed + 'tree1', tiers: 3, spread: 1.15});
  hanTree(g, {x: 96, y: 436, h: 108, paper, ink, seed: seed + 'tree2', tiers: 2, spread: 0.8});

  // Rider.
  if (o.pose) drawInkPelican(g, o.pose, {style: 'rubbing', paper, ink, seed: seed + '-rig', alpha: 1});

  // Grass ticks on the ridge.
  for (let i = 0; i < 12; i++) {
    const x = 60 + i * 48;
    stroke(g, [{x, y: 462 - i * 1.6}, {x: x - 3, y: 448 - i * 1.6}], {width: 1.3, color: paper, alpha: 0.45, seed: seed + 'gr' + i, taperIn: 0.1, taperOut: 0.6});
  }

  // 碑额 plaque: 阳刻 block with 阴刻 text.
  g.save();
  g.fillStyle = withAlpha(ink, 0.9);
  g.fillRect(24, 82, 132, 40);
  g.strokeStyle = withAlpha(paper, 0.8);
  g.lineWidth = 2;
  g.strokeRect(24, 82, 132, 40);
  g.restore();
  txt(g, '汉 画 像 石', 90, 108, {size: 17, color: paper, align: 'center', alpha: 0.92, letterSpacing: '0.04em'});

  // 题记: a carved inscription block - paper-white recess, ink characters.
  g.save();
  g.fillStyle = withAlpha(paper, 0.9);
  g.fillRect(28, 476, 372, 30);
  g.strokeStyle = withAlpha(ink, 0.35);
  g.lineWidth = 1.2;
  g.strokeRect(28.6, 476.6, 370.8, 28.8);
  g.restore();
  txt(g, '永 元 三 年 六 月 造 石', 40, 496.5, {size: 14, color: ink, alpha: 0.88, letterSpacing: '0.02em'});

  // Collector's seals (朱文 + 白文) - red always reads on a rubbing.
  seal(g, {x: W - 74, y: 300, size: 44, chars: '石', mode: 'zhu', columns: 1, seed: seed + 'seal', alpha: 0.92, rotate: -0.03});
  seal(g, {x: W - 70, y: 352, size: 28, chars: '印', mode: 'bai', columns: 1, seed: seed + 'seal2', alpha: 0.85, rotate: 0.02});

  footer(g, 'rubbing');
}

// ---------------------------------------------------------------------------
// panel 2 - 唐代白描
// ---------------------------------------------------------------------------
function panelBaimiao(g, box, o) {
  const W = box.w;
  const H = box.h;
  const spec = paperSpec('shengXuan', {width: W, height: H, density: o.density ?? 1, seed: 'f5-panel-baimiao'});
  drawPaper(g, spec, {x: 0, y: 0, w: W, h: H});
  const seed = 'f5-baimiao';
  const ink = INK_FIVE.jiao.hex;

  // Lotus: two leaves + stem + bud, all pure line.
  const leaf = (cx, cy, rx, ry, sd) => {
    const pts = blobPoints({x: cx, y: cy, rx, ry, seed: sd, points: 22, rough: 0.14});
    contour(g, pts, {width: 2.1, color: ink, alpha: 0.92, seed: sd + 'o', jitter: 0.05, wobble: 0.35, taperIn: 0, taperOut: 0});
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + 0.2;
      const rr = 0.94;
      stroke(g, [{x: cx, y: cy}, {x: cx + Math.cos(a) * rx * rr * (0.8 + 0.2 * hashUnit(sd, i, 3)), y: cy + Math.sin(a) * ry * rr}], {
        width: 0.9, color: ink, alpha: 0.42, seed: sd + 'v' + i, taperIn: 0.2, taperOut: 0.6, jitter: 0.1,
      });
    }
  };
  leaf(150, 116, 92, 44, seed + 'leaf1');
  leaf(272, 168, 66, 33, seed + 'leaf2');
  stroke(g, [{x: 150, y: 160}, {x: 176, y: 300}, {x: 206, y: 420}], {width: 2.4, color: ink, alpha: 0.8, seed: seed + 'stem', taperIn: 0.05, taperOut: 0.35, dry: 0.3, wobble: 1.2});
  stroke(g, [{x: 206, y: 420}, {x: 236, y: 470}], {width: 1.6, color: ink, alpha: 0.55, seed: seed + 'stem2', taperIn: 0.1, taperOut: 0.6, dry: 0.45});
  stroke(g, [{x: 300, y: 470}, {x: 360, y: 470}, {x: 420, y: 470}], {width: 1.0, color: ink, alpha: 0.25, seed: seed + 'waterline', taperIn: 0.25, taperOut: 0.4, dry: 0.6});
  // Bud on its own stem, clear of the leaves.
  stroke(g, [{x: 232, y: 206}, {x: 236, y: 160}, {x: 228, y: 118}], {width: 1.8, color: ink, alpha: 0.7, seed: seed + 'budstem', taperIn: 0.05, taperOut: 0.4, dry: 0.3});
  const bud = [{x: 228, y: 112}, {x: 208, y: 92}, {x: 212, y: 62}, {x: 234, y: 48}, {x: 252, y: 68}, {x: 246, y: 104}];
  contour(g, bud, {width: 1.9, color: ink, alpha: 0.88, seed: seed + 'bud', taperIn: 0, taperOut: 0, jitter: 0.05});
  for (let i = 0; i < 4; i++) {
    stroke(g, [{x: 234, y: 48}, {x: 214 + i * 11, y: 104}], {width: 0.75, color: ink, alpha: 0.3, seed: seed + 'bl' + i, taperIn: 0.25, taperOut: 0.55});
  }

  // Orchid tuft bottom-right: 9 curved 兰叶 + one blossom stem.
  const ox = 528;
  const oy = 486;
  for (let i = 0; i < 9; i++) {
    const a = -2.05 + i * 0.235 + (hashUnit(seed, i, 1) - 0.5) * 0.18;
    const len = 84 + 96 * hashUnit(seed, i, 2);
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      // A leaf that leaves the root steeply and then arcs over.
      pts.push({
        x: ox + Math.cos(a) * len * t + Math.sin(t * 2.2 + i) * 26 * t * t,
        y: oy + Math.sin(a) * len * t - Math.cos(a) * len * 0.12 * t * t,
      });
    }
    stroke(g, pts, {width: [3.6, 2.4, 0.5], color: ink, alpha: 0.92 - i * 0.055, seed: seed + 'orchid' + i, taperIn: 0.02, taperOut: 0.82, dry: 0.12, jitter: 0.1, wobble: 0.7});
  }
  stroke(g, [{x: ox + 4, y: oy}, {x: ox - 14, y: oy - 58}, {x: ox - 34, y: oy - 96}], {width: 1.5, color: ink, alpha: 0.6, seed: seed + 'ostem', taperIn: 0.05, taperOut: 0.4});
  for (let i = 0; i < 3; i++) {
    const fx = ox - 34 + (i - 1) * 18;
    const fy = oy - 96 + (i % 2) * 10;
    for (let p = 0; p < 4; p++) {
      const a = -0.4 + p * 0.5;
      stroke(g, [{x: fx, y: fy}, {x: fx + Math.cos(a) * 11, y: fy + Math.sin(a) * 9}], {width: 0.9, color: ink, alpha: 0.5, seed: seed + 'pet' + i + p, taperIn: 0.1, taperOut: 0.6});
    }
    dot(g, fx, fy, 1.5, {color: MINERAL.zhusha, alpha: 0.5, seed: seed + 'pt' + i, ring: 0});
  }

  // Faint ground line (dry, 淡墨).
  stroke(g, [{x: 120, y: 452}, {x: 480, y: 452}], {width: 1.5, color: INK_FIVE.dan.hex, alpha: 0.4, seed: seed + 'ground', taperIn: 0.2, taperOut: 0.3, dry: 0.55, jitter: 0.2});

  if (o.pose) drawInkPelican(g, o.pose, {style: 'baimiao', ink, seed: seed + '-rig', alpha: 1});

  // 题签 top-right + seal.
  columnLabel(g, {
    x: W - 62, y: 26, w: 38, h: 168, text: '唐白描', size: 22, color: ink, font: FONT_ZH,
    paper: 'rgba(244,238,224,0.55)', border: true, seed: seed + 'lab',
    seal: {chars: '白', mode: 'bai', size: 20, color: MINERAL.zhusha, seed: seed + 'ls'},
  });
  seal(g, {x: 40, y: ART_H - 84, size: 42, chars: '木', mode: 'zhu', seed: seed + 'seal', alpha: 0.88});

  footer(g, 'baimiao');
}

// ---------------------------------------------------------------------------
// panel 3 - 宋代山水
// ---------------------------------------------------------------------------
function panelShanshui(g, box, o) {
  const W = box.w;
  const H = box.h;
  const spec = paperSpec('shuXuan', {width: W, height: H, density: o.density ?? 1, seed: 'f5-panel-shanshui'});
  drawPaper(g, spec, {x: 0, y: 0, w: W, h: H});
  const seed = 'f5-shan';
  const ink = INK_FIVE.jiao.hex;
  const dan = INK_FIVE.dan.hex;
  const zhe = MINERAL.zheshi;
  const qing = MINERAL.huaqing;

  // Sky wash.
  gradientWash(g, {x: 0, y: 0, w: W, h: 200}, {stops: [{at: 0, color: qing, alpha: 0.07}, {at: 1, color: qing, alpha: 0}]});

  // Far peaks: pale silhouettes that dissolve into 云气 at their base.
  const paperTone = '#EFE5CE';
  const far1 = [
    {x: -20, y: 268}, {x: 44, y: 238}, {x: 92, y: 186}, {x: 140, y: 210}, {x: 184, y: 148},
    {x: 226, y: 186}, {x: 272, y: 118}, {x: 314, y: 168}, {x: 356, y: 130}, {x: 402, y: 192},
    {x: 448, y: 158}, {x: 498, y: 212}, {x: 552, y: 172}, {x: 606, y: 226}, {x: 660, y: 252},
    {x: 660, y: 330}, {x: -20, y: 330},
  ];
  washPoly(g, far1, {color: dan, alpha: 0.24, seed: seed + 'far', tide: 0.2, mottleCount: 12, airFade: 0.92, airFrom: 0.42, airColor: paperTone});
  const far2 = [
    {x: -20, y: 306}, {x: 56, y: 268}, {x: 128, y: 292}, {x: 208, y: 252}, {x: 292, y: 282},
    {x: 378, y: 256}, {x: 466, y: 292}, {x: 556, y: 262}, {x: 660, y: 296},
    {x: 660, y: 392}, {x: -20, y: 392},
  ];
  washPoly(g, far2, {color: dan, alpha: 0.15, seed: seed + 'far2', tide: 0.16, mottleCount: 9, airFade: 0.95, airFrom: 0.38, airColor: paperTone});
  mist(g, {x: 0, y: 286, w: W, h: 62}, {color: paperTone, alpha: 0.42, seed: seed + 'mist1', bands: 20, feather: 0.42, drift: 0.8});

  // Main peak: a washed mass with structure lines first, 皴 only on the shaded
  // face. Scattering wedges over the whole silhouette is what reads as confetti.
  const peak = [
    {x: 340, y: 478}, {x: 348, y: 428}, {x: 358, y: 380}, {x: 368, y: 336},
    {x: 374, y: 292}, {x: 388, y: 250}, {x: 398, y: 208}, {x: 414, y: 178},
    {x: 430, y: 160}, {x: 446, y: 150}, {x: 460, y: 138}, {x: 474, y: 126},
    {x: 490, y: 132}, {x: 500, y: 158}, {x: 512, y: 194}, {x: 524, y: 232},
    {x: 540, y: 272}, {x: 552, y: 316}, {x: 566, y: 362}, {x: 578, y: 414},
    {x: 588, y: 460}, {x: 592, y: 478},
  ];
  // A lower shoulder behind the summit: a mountain is never one cone.
  const shoulder = [
    {x: 352, y: 478}, {x: 362, y: 420}, {x: 372, y: 372}, {x: 386, y: 330},
    {x: 400, y: 300}, {x: 418, y: 286}, {x: 436, y: 300}, {x: 452, y: 330},
    {x: 466, y: 372}, {x: 476, y: 424}, {x: 486, y: 478},
  ];
  washPoly(g, shoulder, {color: INK_FIVE.zhong.hex, alpha: 0.14, seed: seed + 'sh', tide: 0, mottleCount: 9, airFade: 0.5, airFrom: 0.4});
  rockOutline(g, shoulder, {color: INK_FIVE.dan.hex, alpha: 0.3, width: 1.6, seed: seed + 'sho', retrace: 0.4, dry: 0.55});
  washPoly(g, peak, {color: INK_FIVE.zhong.hex, alpha: 0.2, seed: seed + 'pk', tide: 0.28, mottleCount: 13, direction: 1});
  softFill(g, peak, {color: zhe, alpha: 0.16, seed: seed + 'peakw', tide: 0});
  softFill(g, peak, {color: qing, alpha: 0.1, seed: seed + 'peakq', tide: 0});
  // Shadow face: one clipped darker wash gives the mass a lit and a dark side.
  const shadow = [
    {x: 474, y: 126}, {x: 500, y: 158}, {x: 512, y: 194}, {x: 524, y: 232},
    {x: 540, y: 272}, {x: 552, y: 316}, {x: 566, y: 362}, {x: 578, y: 414},
    {x: 588, y: 460}, {x: 592, y: 480}, {x: 474, y: 480},
  ];
  g.save();
  smoothPath(g, peak, true);
  g.clip();
  washPoly(g, shadow, {color: INK_FIVE.jiao.hex, alpha: 0.26, seed: seed + 'psh', tide: 0, mottleCount: 9, granulation: 0.4});
  // 斧劈皴: a band along the shaded face, not the whole mountain.
  axeCutCun(g, shadow, {
    color: INK_FIVE.jiao.hex, alpha: 0.46, scale: 26, length: 1.7, seed: seed + 'axe',
    angle: 1.18, spread: 0.12, density: 0.6, edge: 0.3, cluster: 0.22, clusterCell: 58,
  });
  g.restore();
  // Structure: outline + two fold lines + 焦墨 crevices at the base.
  rockOutline(g, peak, {color: ink, alpha: 0.94, width: 3.0, seed: seed + 'peak', retrace: 0.7, dry: 0.35});
  stroke(g, [{x: 446, y: 152}, {x: 452, y: 210}, {x: 462, y: 268}, {x: 470, y: 330}, {x: 480, y: 400}, {x: 492, y: 470}], {
    width: 2.2, color: ink, alpha: 0.6, seed: seed + 'fold1', taperIn: 0.08, taperOut: 0.3, dry: 0.45, jitter: 0.25,
  });
  stroke(g, [{x: 414, y: 186}, {x: 420, y: 250}, {x: 428, y: 316}, {x: 436, y: 388}, {x: 444, y: 452}], {
    width: 1.5, color: ink, alpha: 0.4, seed: seed + 'fold2', taperIn: 0.1, taperOut: 0.3, dry: 0.5, jitter: 0.3,
  });
  for (let i = 0; i < 4; i++) {
    const y0 = 350 + i * 30;
    stroke(g, [{x: 470 + i * 22, y: y0}, {x: 486 + i * 20, y: y0 + 26}], {
      width: 3.4 - i * 0.5, color: ink, alpha: 0.55, seed: seed + 'crev' + i, taperIn: 0.1, taperOut: 0.4, dry: 0.5,
    });
  }
  mossOnRidge(g, [{x: 430, y: 160}, {x: 446, y: 150}, {x: 460, y: 138}, {x: 474, y: 126}, {x: 490, y: 132}], {count: 10, seed: seed + 'pmoss', r: 2.5, color: ink, alpha: 0.9, spread: 15});

  // Near rock: 雨点皴 (small, clustered dabs - never an even polka dot field).
  const rock = [{x: 34, y: 474}, {x: 52, y: 424}, {x: 92, y: 388}, {x: 146, y: 374}, {x: 198, y: 392}, {x: 232, y: 428}, {x: 248, y: 474}];
  softFill(g, rock, {color: zhe, alpha: 0.32, seed: seed + 'rockw', tide: 0});
  g.save();
  smoothPath(g, rock, true);
  g.clip();
  washPoly(g, [{x: 120, y: 372}, {x: 248, y: 374}, {x: 250, y: 478}, {x: 120, y: 478}], {color: INK_FIVE.nong.hex, alpha: 0.3, seed: seed + 'rsh', tide: 0, mottleCount: 8});
  g.restore();
  rainDropCun(g, rock, {
    color: INK_FIVE.jiao.hex, alpha: 0.6, scale: 9, seed: seed + 'rain',
    angle: Math.PI / 2, spread: 0.22, density: 1, cluster: 0.2, clusterCell: 46,
  });
  rainDropCun(g, rock, {
    color: INK_FIVE.jiao.hex, alpha: 0.34, scale: 15, seed: seed + 'rain2',
    angle: Math.PI / 2 - 0.12, spread: 0.18, density: 0.9, cluster: 0.34, clusterCell: 70,
  });
  rockOutline(g, rock, {color: ink, alpha: 0.95, width: 2.9, seed: seed + 'rock', retrace: 0.7, dry: 0.32});
  mossOnRidge(g, [{x: 92, y: 388}, {x: 146, y: 374}, {x: 198, y: 392}], {count: 7, seed: seed + 'rmoss', r: 2.2, color: ink, alpha: 0.85, spread: 12});

  // Mid hillside path; pines grow out of the near rock (a 山水 staple).
  const path = [{x: 200, y: 466}, {x: 260, y: 458}, {x: 330, y: 452}, {x: 400, y: 450}, {x: 470, y: 454}, {x: 540, y: 462}];
  stroke(g, path, {width: 2.0, color: ink, alpha: 0.72, seed: seed + 'path', taperIn: 0.1, taperOut: 0.2, dry: 0.4, wobble: 1.0});
  stroke(g, path.map((p) => ({x: p.x, y: p.y + 5})), {width: 1.2, color: dan, alpha: 0.35, seed: seed + 'path2', taperIn: 0.2, taperOut: 0.3, dry: 0.5});
  pineTree(g, 148, 392, 100, {color: ink, alpha: 0.92, width: 3.4, seed: seed + 'pine1', branches: 4, lean: 0.4});
  pineTree(g, 198, 398, 72, {color: ink, alpha: 0.78, width: 2.4, seed: seed + 'pine2', branches: 3, lean: 1.6, curve: 1.4});

  // Water at the bottom left, where the paper is still empty.
  waveLines(g, {x: 0, y: 486, w: 150, h: 26}, {rows: 3, color: dan, alpha: 0.34, seed: seed + 'water', width: 1.1, amp: 1.7});

  if (o.pose) drawInkPelican(g, o.pose, {style: 'shanshui', ink, wash: dan, seed: seed + '-rig', alpha: 1});

  // 题签 top-left with 印章.
  columnLabel(g, {
    x: 22, y: 22, w: 36, h: 160, text: '宋人山水', size: 21, color: ink, font: FONT_ZH,
    paper: 'rgba(239,229,206,0.5)', border: true, seed: seed + 'lab',
    seal: {chars: '山', mode: 'bai', size: 18, color: MINERAL.zhusha, seed: seed + 'ls'},
  });
  seal(g, {x: W - 66, y: ART_H - 72, size: 38, chars: '水', mode: 'zhu', seed: seed + 'seal', alpha: 0.85});

  footer(g, 'shanshui');
}

// ---------------------------------------------------------------------------
// panel 4 - 清明上河图 · 界画
// ---------------------------------------------------------------------------
function panelJiehua(g, box, o) {
  const W = box.w;
  const H = box.h;
  const spec = paperSpec('guJuan', {width: W, height: H, density: o.density ?? 1, seed: 'f5-panel-jiehua'});
  drawPaper(g, spec, {x: 0, y: 0, w: W, h: H});
  const seed = 'f5-jiehua';
  const ink = INK_FIVE.jiao.hex;
  const wood = '#8A5A2B';
  const roofC = MINERAL.shilv;

  // Sky wash on silk.
  gradientWash(g, {x: 0, y: 0, w: W, h: 210}, {stops: [{at: 0, color: '#9FB6B0', alpha: 0.16}, {at: 1, color: '#9FB6B0', alpha: 0}]});

  // Distant city wall on the far bank (界画 needs the middle distance).
  const wy = 322;
  g.save();
  g.fillStyle = withAlpha('#CFBB93', 0.42);
  g.fillRect(0, wy, 446, 22);
  g.fillRect(600, wy, W - 600, 22);
  g.restore();
  for (const [x0, x1] of [[0, 446], [600, W]]) {
    rule(g, x0, wy, x1, wy, ink, 1.2, 0.55);
    rule(g, x0, wy + 22, x1, wy + 22, ink, 1.0, 0.45);
    for (let x = x0 + 8; x < x1; x += 26) rule(g, x, wy - 7, x, wy, ink, 0.9, 0.45);
  }
  // Distant trees behind the wall.
  for (let i = 0; i < 7; i++) {
    const tx = 40 + i * 62;
    stroke(g, [{x: tx, y: wy}, {x: tx + 2, y: wy - 22}], {width: 1.2, color: '#6B4A2A', alpha: 0.5, seed: seed + 'dt' + i, taperIn: 0.1, taperOut: 0.6});
    dot(g, tx + 2, wy - 26, 8, {color: MINERAL.shilv, alpha: 0.22, seed: seed + 'dc' + i, wet: 0.4, ring: 0, squash: 0.8});
  }
  // River: water lines + a reed bank.
  waveLines(g, {x: 0, y: 392, w: W, h: 92}, {rows: 9, color: MINERAL.huaqing, alpha: 0.34, seed: seed + 'w', width: 1.2, amp: 2.2});
  for (let i = 0; i < 16; i++) {
    const x = 24 + i * 15;
    stroke(g, [{x, y: 484}, {x: x - 3, y: 462}], {width: 1.0, color: MINERAL.shilv, alpha: 0.35, seed: seed + 'reed' + i, taperIn: 0.1, taperOut: 0.7});
  }

  // Bridge: arch + deck + railings.
  const bx = 90;
  const bw = 330;
  const by = 372;
  const arch = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    arch.push({x: bx + t * bw, y: by + Math.sin(t * Math.PI) * 46});
  }
  stroke(g, arch, {width: 2.6, color: ink, alpha: 0.95, seed: seed + 'arch', taperIn: 0.02, taperOut: 0.04, jitter: 0, wobble: 0, smooth: true, round: false});
  rule(g, bx - 14, by - 2, bx + bw + 14, by - 2, ink, 2.0, 0.95);
  // Bridge planks.
  for (let i = 1; i < 22; i++) {
    const t = i / 22;
    const x = bx + t * bw;
    rule(g, x, by - 6, x, by + Math.sin(t * Math.PI) * 46, ink, 0.7, 0.35);
  }
  // Stone piers.
  g.save();
  g.fillStyle = withAlpha('#C9B48B', 0.55);
  g.fillRect(bx + bw * 0.26, by + 26, 22, 60);
  g.fillRect(bx + bw * 0.68, by + 26, 22, 60);
  g.restore();
  rule(g, bx + bw * 0.26, by + 26, bx + bw * 0.26 + 22, by + 26, ink, 1.0, 0.7);
  rule(g, bx + bw * 0.68, by + 26, bx + bw * 0.68 + 22, by + 26, ink, 1.0, 0.7);

  // Bridge railing on the near side.
  railing(g, {x: bx + 10, y: by - 12, w: bw - 20, h: 16}, {color: wood, posts: 9});
  // 匾额 on the bridge.
  cartouche(g, {
    x: bx + bw * 0.34, y: by - 44, w: 104, h: 26, text: '虹 桥', size: 15, font: FONT_ZH,
    color: ink, frame: wood, fill: 'rgba(233,220,190,0.55)', alpha: 0.95,
  });

  // Gate tower on the right.
  const gx = 448;
  const gy = 250;
  g.save();
  g.fillStyle = withAlpha('#D9C6A0', 0.5);
  g.fillRect(gx, gy + 60, 150, 130);
  g.restore();
  rule(g, gx, gy + 60, gx + 150, gy + 60, ink, 1.6, 0.9);
  rule(g, gx, gy + 190, gx + 150, gy + 190, ink, 1.6, 0.9);
  rule(g, gx, gy + 60, gx, gy + 190, ink, 1.4, 0.9);
  rule(g, gx + 150, gy + 60, gx + 150, gy + 190, ink, 1.4, 0.9);
  // Pillars + lattice.
  for (let i = 0; i <= 4; i++) {
    const x = gx + (i / 4) * 150;
    rule(g, x, gy + 60, x, gy + 190, MINERAL.zhusha, 2.4, 0.8);
  }
  // Two lattice windows + a plinth: a 界画 wall is ruled, not gridded edge to edge.
  for (const [wx, ww] of [[gx + 18, 40], [gx + 92, 40]]) {
    rule(g, wx, gy + 74, wx + ww, gy + 74, ink, 1.1, 0.75);
    rule(g, wx, gy + 122, wx + ww, gy + 122, ink, 1.1, 0.75);
    rule(g, wx, gy + 74, wx, gy + 122, ink, 1.1, 0.75);
    rule(g, wx + ww, gy + 74, wx + ww, gy + 122, ink, 1.1, 0.75);
    for (let k = 1; k < 4; k++) {
      rule(g, wx + (k / 4) * ww, gy + 74, wx + (k / 4) * ww, gy + 122, ink, 0.55, 0.4);
    }
    for (let k = 1; k < 5; k++) {
      rule(g, wx, gy + 74 + (k / 5) * 48, wx + ww, gy + 74 + (k / 5) * 48, ink, 0.55, 0.4);
    }
  }
  rule(g, gx, gy + 166, gx + 150, gy + 166, ink, 1.4, 0.7);
  // Tower roof + lower eave.
  tiledRoof(g, {x: gx - 22, y: gy - 34, w: 196, h: 62}, {color: roofC, line: ink, seed: seed + 'roof1', alpha: 0.88});
  tiledRoof(g, {x: gx - 8, y: gy + 26, w: 168, h: 34}, {color: mixHex(roofC, '#000000', 0.15), line: ink, seed: seed + 'roof2', alpha: 0.8});
  // Doors + hanging lanterns.
  g.save();
  g.fillStyle = withAlpha('#6B4A2A', 0.7);
  g.fillRect(gx + 58, gy + 138, 34, 52);
  g.restore();
  for (const lx of [gx + 26, gx + 124]) {
    dot(g, lx, gy + 96, 3.6, {color: MINERAL.zhusha, alpha: 0.85, seed: seed + 'lan' + lx, ring: 0.3, squash: 1.1});
    rule(g, lx, gy + 74, lx, gy + 92, ink, 0.6, 0.5);
  }

  // Willows on the left bank: drooping strands with leaf ticks.
  for (const [i, tx] of [[0, 30], [1, 54]]) {
    stroke(g, [{x: tx, y: 486}, {x: tx + 5, y: 430}, {x: tx + 1, y: 372}], {width: 2.6, color: '#6B4A2A', alpha: 0.85, seed: seed + 'wt' + i, taperIn: 0.05, taperOut: 0.4, dry: 0.2});
    for (let k = 0; k < 15; k++) {
      const a = -2.62 + k * 0.17;
      const len = 44 + 30 * hashUnit(seed, i * 15 + k, 1);
      const sx = tx + 1 + Math.cos(a) * 12;
      const sy = 372 + Math.sin(a) * 8;
      stroke(g, [
        {x: sx, y: sy},
        {x: sx + Math.cos(a) * len * 0.45, y: sy + len * 0.3},
        {x: sx + Math.cos(a) * len * 0.72, y: sy + len * 0.72},
        {x: sx + Math.cos(a) * len * 0.8, y: sy + len},
      ], {width: 1.0, color: MINERAL.shilv, alpha: 0.55, seed: seed + 'wn' + i + k, taperIn: 0.05, taperOut: 0.75, dry: 0.2, wobble: 0.6});
      for (let m = 0; m < 4; m++) {
        const t = 0.35 + m * 0.18;
        const px = sx + Math.cos(a) * len * t * 0.8;
        const py = sy + len * t;
        stroke(g, [{x: px, y: py}, {x: px + (m % 2 ? 3 : -3), y: py + 4}], {width: 0.8, color: MINERAL.shilv, alpha: 0.4, seed: seed + 'wl' + i + k + m, taperIn: 0.2, taperOut: 0.7});
      }
    }
  }

  // Tiny figures on the bridge and bank.
  tinyFigure(g, 168, 366, 9, {color: ink, alpha: 0.85});
  tinyFigure(g, 214, 362, 8, {color: ink, alpha: 0.75});
  tinyFigure(g, 470, 470, 10, {color: ink, alpha: 0.8});
  tinyFigure(g, 508, 476, 9, {color: ink, alpha: 0.7});

  if (o.pose) drawInkPelican(g, o.pose, {style: 'jiehua', ink, seed: seed + '-rig', alpha: 1});

  // 题签 top-right, vertical on the silk.
  columnLabel(g, {
    x: W - 58, y: 20, w: 36, h: 150, text: '界画', size: 22, color: ink, font: FONT_ZH,
    paper: 'rgba(222,201,162,0.5)', border: true, seed: seed + 'lab',
    seal: {chars: '工', mode: 'bai', size: 18, color: MINERAL.zhusha, seed: seed + 'ls'},
  });
  seal(g, {x: 24, y: 24, size: 40, chars: '日', mode: 'zhu', seed: seed + 'seal', alpha: 0.85});

  footer(g, 'jiehua');
}

/**
 * Lotus-leaf silhouette: a broad disc with a ruffled rim and the characteristic
 * notch where the stem enters. Parametric, so it stays a leaf instead of drifting
 * into a random blob.
 */
function lotusLeaf({x, y, rx, ry, rot}, seed, {lobes = 9, amp = 0.05, notch = 0.5, notchAt = 2.4} = {}) {
  const pts = [];
  const n = 84;
  const ph = hashUnit(seed, 1, 1) * TAU;
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    let r = 1 + amp * Math.sin(a * lobes + ph) + amp * 0.55 * Math.sin(a * lobes * 2 + ph * 1.7);
    const d = Math.abs(((a - notchAt + Math.PI * 3) % TAU) - Math.PI);
    if (d < notch) r *= 1 - 0.3 * Math.cos((d / notch) * Math.PI * 0.5) ** 2;
    const px = Math.cos(a) * rx * r;
    const py = Math.sin(a) * ry * r;
    pts.push({x: x + px * ca - py * sa, y: y + px * sa + py * ca});
  }
  return pts;
}

// ---------------------------------------------------------------------------
// panel 5 - 八大山人写意
// ---------------------------------------------------------------------------
function panelXieyi(g, box, o) {
  const W = box.w;
  const H = box.h;
  const spec = paperSpec('shengXuan', {width: W, height: H, density: o.density ?? 1, seed: 'f5-panel-xieyi'});
  drawPaper(g, spec, {x: 0, y: 0, w: W, h: H});
  const seed = 'f5-xieyi';
  const ink = INK_FIVE.jiao.hex;

  // Huge wet lotus leaf: one hard-edged 泼墨 mass in the leaf's own silhouette
  // (a notch where the stem enters), then a darker cup and radial veins.
  const LC = {x: 470, y: 146, rx: 134, ry: 78, rot: -0.12};
  const NOTCH = 2.42;
  const leafPts = lotusLeaf(LC, seed + 'leaf', {notchAt: NOTCH, notch: 0.52, amp: 0.05});
  washBlob(g, {
    ...LC, shape: leafPts, seed: seed + 'leaf1', color: INK_FIVE.jiao.hex, alpha: 0.62,
    mode: 'hard', hard: 0.9, bleed: 0.1, edge: 0.5, granulation: 1, voids: 0,
  });

  const attach = {x: LC.x + Math.cos(NOTCH) * LC.rx * 0.92, y: LC.y + Math.sin(NOTCH) * LC.ry * 0.92};
  for (let i = 0; i < 13; i++) {
    const a = NOTCH + 0.42 + (i / 12) * (TAU - 0.84);
    const rim = {x: LC.x + Math.cos(a) * LC.rx * 0.9, y: LC.y + Math.sin(a) * LC.ry * 0.9};
    const mid = {x: (attach.x + rim.x) / 2 + Math.cos(a + 1.57) * 5, y: (attach.y + rim.y) / 2 + Math.sin(a + 1.57) * 4};
    stroke(g, [attach, mid, rim], {
      width: 2.2, color: ink, alpha: 0.2 + 0.08 * hashUnit(seed, i, 4), seed: seed + 'vein' + i,
      taperIn: 0.05, taperOut: 0.55, dry: 0.45, jitter: 0.2,
    });
  }
  // Stem: one long sweeping dry stroke.
  stroke(g, [{x: 402, y: 214}, {x: 356, y: 300}, {x: 306, y: 392}, {x: 272, y: 452}], {
    width: 5.4, color: ink, alpha: 0.9, seed: seed + 'stem', taperIn: 0.05, taperOut: 0.35, dry: 0.5, wet: 0.15, jitter: 0.2, wobble: 1.2,
    press: [{t: 0, k: 1.15}, {t: 0.4, k: 0.85}, {t: 0.75, k: 1.1}, {t: 1, k: 0.8}],
  });

  // A rock: one wet mass + two dry edges.
  washBlob(g, {x: 118, y: 412, rx: 76, ry: 50, seed: seed + 'rock', color: INK_FIVE.zhong.hex, alpha: 0.46, mode: 'hard', hard: 0.8, bleed: 0.3, rough: 0.22, edge: 0.55, voids: 0});
  stroke(g, [{x: 54, y: 442}, {x: 68, y: 386}, {x: 106, y: 362}, {x: 152, y: 372}, {x: 186, y: 412}], {
    width: 4.0, color: ink, alpha: 0.8, seed: seed + 'rockedge', taperIn: 0.05, taperOut: 0.4, dry: 0.55, wet: 0.2, jitter: 0.2,
  });
  // A single dry horizontal sweep for energy.
  stroke(g, [{x: 210, y: 330}, {x: 300, y: 322}, {x: 396, y: 332}], {
    width: 7.0, color: ink, alpha: 0.28, seed: seed + 'sweep', taperIn: 0.1, taperOut: 0.6, dry: 0.75, jitter: 0.3,
  });

  if (o.pose) drawInkPelican(g, o.pose, {style: 'xieyi', ink, seed: seed + '-rig', alpha: 1});

  // 题签: a tall narrow slip with the signature, plus two seals.
  columnLabel(g, {
    x: W - 52, y: 292, w: 32, h: 180, text: '八大写意', size: 19, color: ink, font: FONT_ZH,
    border: true, seed: seed + 'lab', paper: null,
    seal: {chars: '心', mode: 'bai', size: 17, color: MINERAL.zhusha, seed: seed + 'ls'},
  });
  seal(g, {x: 28, y: 28, size: 44, chars: '天', mode: 'bai', seed: seed + 'seal1', alpha: 0.88, rotate: -0.02});
  seal(g, {x: 30, y: 80, size: 26, chars: '心', mode: 'zhu', seed: seed + 'seal2', alpha: 0.8, rotate: 0.03});

  footer(g, 'xieyi');
}

const PANELS = Object.freeze({
  rubbing: panelRubbing,
  baimiao: panelBaimiao,
  shanshui: panelShanshui,
  jiehua: panelJiehua,
  xieyi: panelXieyi,
});

/** Paper kind used by each reference composition (mirrors the footer labels). */
export const PANEL_PAPER_KIND = Object.freeze({
  rubbing: 'wuJinTuo',
  baimiao: 'shengXuan',
  shanshui: 'shuXuan',
  jiehua: 'guJuan',
  xieyi: 'shengXuan',
});

/**
 * Draw one reference composition on a 3:2 plate (default 1500x1000).
 * The 640x540 composition is mounted at its native aspect (uniform scale) and the
 * substrate runs full-bleed, so the wide call exercises the same paper cache and
 * brush code without stretching or cropping the art.
 */
export function drawInkWidePanel(g, style, box = {x: 0, y: 0, w: WIDE_PANEL_W, h: WIDE_PANEL_H}, opts = {}) {
  if (!PANELS[style]) throw new Error('drawInkWidePanel: unknown style "' + style + '"');
  const {x, y, w, h} = box;
  const s = h / PANEL_H;
  const mountW = PANEL_W * s;
  const margin = (w - mountW) / 2;
  const spec = paperSpec(PANEL_PAPER_KIND[style], {
    width: w, height: h, density: opts.density ?? 1, seed: 'f5-wide-' + style,
    border: style === 'rubbing' ? 15 : 0,
  });
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x, y);
  drawPaper(g, spec, {x: 0, y: 0, w, h});
  // Mounting rules: the scroll's silk border around the mounted leaf.
  rule(g, margin - 10, 8, margin - 10, h - 8, 'rgba(240,232,214,0.20)', 1);
  rule(g, margin + mountW + 10, 8, margin + mountW + 10, h - 8, 'rgba(240,232,214,0.20)', 1);
  g.save();
  g.translate(margin, 0);
  g.scale(s, s);
  drawInkPanel(g, style, {x: 0, y: 0, w: PANEL_W, h: PANEL_H}, opts);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 1.2;
  g.strokeRect(margin, 0, mountW, h);
  g.restore();
  return box;
}

/**
 * Wide-format five-style sheet: five 1500x1000 plates in a 2x3 grid (natural
 * size 3000x3000), with the legend mounted in the sixth cell. Callers that need
 * a smaller raster can scale the context before calling.
 */
export function drawInkWideSheet(g, opts = {}) {
  const W = WIDE_SHEET_W;
  const H = WIDE_SHEET_H;
  sheetBackdrop(g, W, H);
  const poses = opts.poses ?? {};
  INK_PANEL_ORDER.forEach((id, i) => {
    const cx = (i % 2) * WIDE_PANEL_W;
    const cy = Math.floor(i / 2) * WIDE_PANEL_H;
    drawInkWidePanel(g, id, {x: cx, y: cy, w: WIDE_PANEL_W, h: WIDE_PANEL_H}, {
      pose: poses[id], density: opts.density ?? 1,
    });
  });
  separator(g, WIDE_PANEL_W, 0, WIDE_PANEL_W, H);
  separator(g, 0, WIDE_PANEL_H, W, WIDE_PANEL_H);
  separator(g, 0, WIDE_PANEL_H * 2, W, WIDE_PANEL_H * 2);
  // Legend cell (2nd column, 3rd row), rendered in its native 640x540 frame and
  // scaled uniformly to the plate height.
  const lx = WIDE_PANEL_W;
  const ly = WIDE_PANEL_H * 2;
  const ls = WIDE_PANEL_H / PANEL_H;
  g.save();
  g.fillStyle = SHEET_BG;
  g.fillRect(lx, ly, WIDE_PANEL_W, WIDE_PANEL_H);
  g.translate(lx + (WIDE_PANEL_W - PANEL_W * ls) / 2, ly);
  g.scale(ls, ls);
  legendCard(g, {x: 0, y: 0, w: PANEL_W, h: PANEL_H}, {
    title: 'F5 · 水墨渲染工具包 · 3:2',
    sub: 'INK KIT  v1.1.0  ·  1500 x 1000 plates  ·  one PelicanPose, five brush languages',
    timings: opts.timings,
    stamp: '印',
    ...(opts.legend ?? {}),
  });
  g.restore();
  g.save();
  g.strokeStyle = 'rgba(214,199,170,0.16)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, W - 1, H - 1);
  g.restore();
  return {w: W, h: H};
}

/**
 * Draw one style panel.
 * @param {CanvasRenderingContext2D} g
 * @param {string} style one of INK_PANEL_ORDER
 * @param {{x,y,w,h}} box panel box in the current coordinate system
 * @param {{pose?: object, density?: number, timing?: number}} opts
 */
export function drawInkPanel(g, style, box = {x: 0, y: 0, w: PANEL_W, h: PANEL_H}, opts = {}) {
  const painter = PANELS[style];
  if (!painter) throw new Error('drawInkPanel: unknown style "' + style + '"');
  g.save();
  g.beginPath();
  g.rect(box.x, box.y, box.w, box.h);
  g.clip();
  g.translate(box.x, box.y);
  painter(g, {x: 0, y: 0, w: box.w, h: box.h}, opts);
  g.restore();
  return box;
}

// ---------------------------------------------------------------------------
// sheets
// ---------------------------------------------------------------------------
const SHEET_BG = '#12100E';

function sheetBackdrop(g, w, h) {
  g.save();
  g.fillStyle = SHEET_BG;
  g.fillRect(0, 0, w, h);
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  grad.addColorStop(0, 'rgba(70,62,52,0.30)');
  grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.restore();
}

function separator(g, x1, y1, x2, y2) {
  g.save();
  g.strokeStyle = 'rgba(0,0,0,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.strokeStyle = 'rgba(214,199,170,0.20)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x1 + 1.5, y1 + (y1 === y2 ? 1.5 : 0));
  g.lineTo(x2 + (x1 === x2 ? 1.5 : 0), y2 + (y1 === y2 ? 1.5 : 0));
  g.stroke();
  g.restore();
}

function legendCard(g, box, opts) {
  const {x, y, w, h} = box;
  const timings = opts.timings ?? {};
  const title = opts.title ?? 'F5 · 水墨渲染工具包';
  const sub = opts.sub ?? 'INK KIT  v1.0.0  ·  one PelicanPose, five brush languages';
  g.save();
  g.fillStyle = '#171512';
  g.fillRect(x, y, w, h);
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, 'rgba(54,47,38,0.55)');
  grad.addColorStop(1, 'rgba(10,9,8,0.2)');
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  g.restore();

  const pad = 30;
  txt(g, title, x + pad, y + 54, {size: 27, color: '#F4EDDC', weight: 600});
  txt(g, sub, x + pad, y + 76, {size: 11, color: 'rgba(244,237,220,0.6)', font: FONT_EN, letterSpacing: '0.04em'});
  rule(g, x + pad, y + 92, x + w - pad, y + 92, 'rgba(244,237,220,0.22)', 1);

  const rowH = 54;
  const top = y + 108;
  INK_PANEL_ORDER.forEach((id, i) => {
    const m = INK_PANEL_STYLES[id];
    const ry = top + i * rowH;
    txt(g, String(i + 1).padStart(2, '0'), x + pad, ry + 16, {size: 10, color: 'rgba(244,237,220,0.42)', font: FONT_EN});
    txt(g, m.zh, x + pad + 26, ry + 18, {size: 19, color: '#F4EDDC', weight: 500});
    txt(g, m.en, x + pad + 74, ry + 17, {size: 9.5, color: 'rgba(244,237,220,0.55)', font: FONT_EN, letterSpacing: '0.1em'});
    txt(g, m.paper, x + w - pad, ry + 16, {size: 10.5, color: 'rgba(244,237,220,0.72)', align: 'right'});
    txt(g, m.note, x + pad + 26, ry + 35, {size: 10.5, color: 'rgba(244,237,220,0.5)'});
    txt(g, m.api, x + pad + 26, ry + 49, {size: 8.6, color: 'rgba(170,200,190,0.55)', font: FONT_EN});
    const t = timings[id];
    if (typeof t === 'number') {
      txt(g, t.toFixed(1) + ' ms', x + w - pad, ry + 34, {size: 10.5, color: 'rgba(232,206,150,0.85)', align: 'right', font: FONT_EN});
      txt(g, 'frame', x + w - pad, ry + 47, {size: 8.2, color: 'rgba(244,237,220,0.35)', align: 'right', font: FONT_EN});
    }
    if (i < INK_PANEL_ORDER.length - 1) rule(g, x + pad, ry + rowH - 10, x + w - pad, ry + rowH - 10, 'rgba(244,237,220,0.10)', 1);
  });

  const fy = y + h - 58;
  rule(g, x + pad, fy - 14, x + w - pad, fy - 14, 'rgba(244,237,220,0.18)', 1);
  txt(g, opts.footA ?? '100% deterministic · seeded PRNG only · no Math.random / Date / frameCount', x + pad, fy + 8, {size: 9.5, color: 'rgba(244,237,220,0.55)', font: FONT_EN});
  txt(g, opts.footB ?? 'substrate rasterised once offscreen, then blitted (weak cache keyed by deterministic spec)', x + pad, fy + 24, {size: 9.5, color: 'rgba(244,237,220,0.45)', font: FONT_EN});
  if (opts.stamp) {
    seal(g, {x: x + w - pad - 46, y: fy + 34, size: 40, chars: opts.stamp, mode: 'bai', seed: 'legend-seal', alpha: 0.9});
  }
  return box;
}

/**
 * Compose the 1920x1080 five-style sheet (3x2: five panels + legend).
 * @param {CanvasRenderingContext2D} g
 * @param {{poses?: object, timings?: object, density?: number, legend?: object}} opts
 */
export function drawInkSheet(g, opts = {}) {
  const W = 1920;
  const H = 1080;
  sheetBackdrop(g, W, H);
  const poses = opts.poses ?? {};
  INK_PANEL_ORDER.forEach((id, i) => {
    const cx = (i % 3) * PANEL_W;
    const cy = Math.floor(i / 3) * PANEL_H;
    drawInkPanel(g, id, {x: cx, y: cy, w: PANEL_W, h: PANEL_H}, {pose: poses[id], density: opts.density ?? 1});
  });
  separator(g, PANEL_W, 0, PANEL_W, 540);
  separator(g, PANEL_W * 2, 0, PANEL_W * 2, 540);
  separator(g, 0, 540, PANEL_W, 540);
  separator(g, PANEL_W, 540, PANEL_W * 2, 540);
  legendCard(g, {x: PANEL_W * 2, y: PANEL_H, w: PANEL_W, h: PANEL_H}, {
    timings: opts.timings,
    stamp: '印',
    ...(opts.legend ?? {}),
  });
  // Outer hairline.
  g.save();
  g.strokeStyle = 'rgba(214,199,170,0.16)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, W - 1, H - 1);
  g.restore();
  return {w: W, h: H};
}

/**
 * Compose the 2x detail sheet: each cell replays one panel magnified 2x around
 * its focal region, so the paper tooth and brush edges are真 2x, not upscaled.
 */
export function drawInkCloseup(g, opts = {}) {
  const W = 1920;
  const H = 1080;
  const strip = 40;
  sheetBackdrop(g, W, H);
  const poses = opts.poses ?? {};
  INK_PANEL_ORDER.forEach((id, i) => {
    const cx = (i % 3) * PANEL_W;
    const cy = Math.floor(i / 3) * PANEL_H;
    const region = {...DETAIL_REGIONS[id], ...(opts.regions?.[id] ?? {})};
    const viewH = PANEL_H - strip;
    g.save();
    g.beginPath();
    g.rect(cx, cy, PANEL_W, viewH);
    g.clip();
    g.translate(cx, cy);
    const s = 2;
    g.scale(s, s);
    g.translate(-region.x, -region.y);
    drawInkPanel(g, id, {x: 0, y: 0, w: PANEL_W, h: PANEL_H}, {pose: poses[id], density: 2});
    g.restore();
    // 1x label strip.
    const meta = INK_PANEL_STYLES[id];
    g.save();
    g.fillStyle = 'rgba(18,16,14,0.94)';
    g.fillRect(cx, cy + viewH, PANEL_W, strip);
    g.restore();
    rule(g, cx, cy + viewH + 0.5, cx + PANEL_W, cy + viewH + 0.5, 'rgba(240,232,214,0.22)', 1);
    txt(g, meta.zh + ' · ' + meta.en + '  ×2', cx + 12, cy + viewH + 17, {size: 11.5, color: '#F2EADA', weight: 500});
    txt(g, region.label, cx + 12, cy + viewH + 31, {size: 10, color: 'rgba(240,232,214,0.55)'});
    // Corner crop mark.
    g.save();
    g.strokeStyle = 'rgba(240,232,214,0.5)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(cx + 10, cy + 10);
    g.lineTo(cx + 26, cy + 10);
    g.moveTo(cx + 10, cy + 10);
    g.lineTo(cx + 10, cy + 26);
    g.stroke();
    g.restore();
  });
  separator(g, PANEL_W, 0, PANEL_W, 540);
  separator(g, PANEL_W * 2, 0, PANEL_W * 2, 540);
  separator(g, 0, 540, PANEL_W, 540);
  separator(g, PANEL_W, 540, PANEL_W * 2, 540);
  legendCard(g, {x: PANEL_W * 2, y: PANEL_H, w: PANEL_W, h: PANEL_H}, {
    title: '局部 2× 细节 / DETAIL ×2',
    sub: 'each cell re-renders the panel at 2× around its focal region',
    footA: 'paper, silk and stone-ground rasters regenerated at density 2 (not upscaled)',
    footB: 'brush edges, 飞白 gaps and 皴 texture stay crisp at 2×',
    stamp: '墨',
    ...(opts.legend ?? {}),
  });
  g.save();
  g.strokeStyle = 'rgba(214,199,170,0.16)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, W - 1, H - 1);
  g.restore();
  return {w: W, h: H};
}

export default drawInkPanel;
