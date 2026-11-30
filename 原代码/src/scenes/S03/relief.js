// S03 · 拓片刻石原语（材质笔）：同一套「石头语法」画两次显影。
//
//   ink   乌金拓（负形）：凸面受墨 = 墨面实心；凸面侧壁吃不到墨 = 纸白刻壁；
//                        刻进去的槽也是纸白 —— 白是「被刻掉的地方」。
//   stone 破洞里的生石（正形）：凸面 = 浅石；刻槽 = 深褐；凸面右下有一道投影。
//
// 所有随机都来自 hashUnit(seed, i, k)，不看时钟、不看调用次序；每个部件自带种子。
// 每个 carver 绑定一个 2D 上下文与一套材质，几何函数与材质无关。
import {TAU, clamp, catmullRom, bboxOf} from '../../kit/ink/geometry.js';
import {hashUnit} from '../../kit/ink/prng.js';
import {withAlpha} from '../../kit/ink/palette.js';

/** 把折线加密成 Catmull-Rom 采样（闭合形用 closed=true）。 */
export function densify(pts, perSegment = 4, closed = false) {
  if (!Array.isArray(pts) || pts.length < 3) return Array.isArray(pts) ? pts : [];
  return catmullRom(pts, perSegment, closed);
}

export function tracePath(g, pts, close = true) {
  if (!pts || pts.length < 2) return false;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  return true;
}

/** 变宽折线的外轮廓（做四肢/颈/尾/幡）。 */
export function ribbonPoly(pts, widths) {
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const w = (widths[i] ?? widths[0]) * 0.5;
    left.push({x: pts[i].x + nx * w, y: pts[i].y + ny * w});
    right.push({x: pts[i].x - nx * w, y: pts[i].y - ny * w});
  }
  return left.concat(right.reverse());
}

export function circlePts(cx, cy, r, n = 30, phase = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * TAU;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

export function offsetPts(pts, d) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    out.push({x: pts[i].x - (dy / l) * d, y: pts[i].y + (dx / l) * d});
  }
  return out;
}

/**
 * 绑一套材质笔。mat 字段：face / faceHi / faceFar / paper / paperHi / paperDim /
 * pit / shadow / dust / id。
 */
export function makeCarver(g, mat) {
  const isStone = mat.id === 'stone';

  /** 单色描一条折线（刻线要直、要脆，不用笔锋）。 */
  function line(pts, {w = 1.4, color = null, a = 0.9, close = false, cap = 'round', join = 'round'} = {}) {
    if (!pts || pts.length < 2) return;
    g.save();
    g.globalAlpha *= clamp(a, 0, 1);
    g.strokeStyle = color ?? mat.paper;
    // 石层是「正形」：刻槽要比墨层的白线更宽，才读得出凹进去
    g.lineWidth = Math.max(0.3, w) * (isStone ? 1.45 : 1);
    g.lineCap = cap;
    g.lineJoin = join;
    if (tracePath(g, pts, close)) g.stroke();
    g.restore();
  }

  /** 单色填充多边形。 */
  function fill(pts, {color = null, a = 1, close = true} = {}) {
    if (!pts || pts.length < 3) return;
    g.save();
    g.globalAlpha *= clamp(a, 0, 1);
    g.fillStyle = color ?? mat.face;
    if (tracePath(g, pts, close)) g.fill();
    g.restore();
  }

  /**
   * 阳刻实体：凸面。
   *  - ink：纸白刻壁（外圈白晕）+ 墨面实心 + 极淡的上左受光 / 下右阴影。
   *  - stone：右下投影 + 浅石实心 + 深褐刻口 + 上左受光。
   */
  function mass(pts, {
    face = null, wallW = 2.3, wallA = 0.9, faceA = 1, close = true,
    smooth = false, smoothK = 4, bevel = 0.22, outline = 0.55, grain = 1,
  } = {}) {
    const p = smooth ? densify(pts, smoothK, close) : pts;
    if (!p || p.length < 2) return;
    if (!isStone) {
      if (wallW > 0 && wallA > 0) {
        g.save();
        g.globalAlpha *= clamp(wallA, 0, 1);
        g.strokeStyle = mat.paper;
        g.lineWidth = wallW * 2;
        g.lineJoin = 'round';
        g.lineCap = 'round';
        if (tracePath(g, p, close)) g.stroke();
        g.restore();
      }
      if (faceA > 0) {
        g.save();
        g.globalAlpha *= clamp(faceA * 0.9, 0, 1);
        g.fillStyle = face ?? mat.face;
        if (tracePath(g, p, close)) g.fill();
        g.restore();
      }
      if (grain > 0) {
        const box = bboxOf(p);
        const sk = 'mg' + Math.round(box.x) + ':' + Math.round(box.y);
        g.save();
        if (tracePath(g, p, close)) g.clip();
        for (let i = 0; i < 4; i++) {
          const x = box.x + box.w * hashUnit(sk, i, 1);
          const y = box.y + box.h * hashUnit(sk, i, 2);
          g.globalAlpha = (0.05 + 0.08 * hashUnit(sk, i, 3)) * grain;
          g.fillStyle = i === 0 ? mat.paperDim : mat.pit;
          g.beginPath();
          g.arc(x, y, 0.6 + hashUnit(sk, i, 4) * 1.6, 0, TAU);
          g.fill();
        }
        g.restore();
      }
      // 受光的凸棱（左上）与背光的根（右下）：让实心块在 1080p 下读成「浮起来」
      if (bevel > 0) {
        g.save();
        g.translate(-0.9, -1.0);
        g.globalAlpha *= bevel;
        g.strokeStyle = mat.faceHi;
        g.lineWidth = 1.15;
        g.lineJoin = 'round';
        if (tracePath(g, p, close)) g.stroke();
        g.restore();
        g.save();
        g.translate(1.2, 1.5);
        g.globalAlpha *= bevel * 0.7;
        g.strokeStyle = mat.faceFar;
        g.lineWidth = 1.4;
        g.lineJoin = 'round';
        if (tracePath(g, p, close)) g.stroke();
        g.restore();
      }
      return;
    }
    // stone
    if (wallW > 0 && wallA > 0) {
      g.save();
      g.translate(3.2, 4.0);
      g.globalAlpha *= clamp(wallA * 0.46, 0, 1);
      g.strokeStyle = '#4E3C27';
      g.lineWidth = wallW * 1.85;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      if (tracePath(g, p, close)) g.stroke();
      g.restore();
    }
    if (faceA > 0) {
      g.save();
      g.globalAlpha *= clamp(faceA * 0.88, 0, 1);
      g.fillStyle = face ?? mat.face;
      if (tracePath(g, p, close)) g.fill();
      g.restore();
    }
    if (grain > 0) {
      const box = bboxOf(p);
      const sk = 'sg' + Math.round(box.x) + ':' + Math.round(box.y);
      g.save();
      if (tracePath(g, p, close)) g.clip();
      for (let i = 0; i < 5; i++) {
        const x = box.x + box.w * hashUnit(sk, i, 1);
        const y = box.y + box.h * hashUnit(sk, i, 2);
        g.globalAlpha = (0.05 + 0.1 * hashUnit(sk, i, 3)) * grain;
        g.fillStyle = i % 2 === 0 ? mat.dust : mat.pit;
        g.beginPath();
        g.arc(x, y, 0.6 + hashUnit(sk, i, 4) * 1.8, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    if (outline > 0) {
      g.save();
      g.globalAlpha *= clamp(outline * 1.45, 0, 1);
      g.strokeStyle = mat.paper;
      g.lineWidth = 1.55;
      g.lineJoin = 'round';
      if (tracePath(g, p, close)) g.stroke();
      g.restore();
    }
    if (bevel > 0) {
      g.save();
      g.translate(-1.1, -1.2);
      g.globalAlpha *= bevel;
      g.strokeStyle = mat.faceHi;
      g.lineWidth = 1.2;
      g.lineJoin = 'round';
      if (tracePath(g, p, close)) g.stroke();
      g.restore();
    }
  }

  /** 阴刻槽：沟底深色 + 对壁的受光（石）/ 纸白 + 沟壁黑影（墨）。 */
  function groove(pts, {
    w = 1.4, a = 0.88, close = false, smooth = false, smoothK = 4, cap = 'round', shadow = 1.0,
  } = {}) {
    const p = smooth ? densify(pts, smoothK, close) : pts;
    if (!p || p.length < 2) return;
    if (isStone) {
      if (shadow > 0) {
        g.save();
        g.translate(-1.1, -1.2);
        g.globalAlpha *= clamp(a * 0.45, 0, 1);
        g.strokeStyle = mat.faceHi;
        g.lineWidth = w + 0.8;
        g.lineJoin = 'round';
        g.lineCap = cap;
        if (tracePath(g, p, close)) g.stroke();
        g.restore();
      }
      line(p, {w, color: mat.paper, a, close, cap});
      return;
    }
    if (shadow > 0) {
      g.save();
      g.translate(shadow, shadow * 1.15);
      g.globalAlpha *= clamp(a * 0.5, 0, 1);
      g.strokeStyle = mat.pit;
      g.lineWidth = w + 1.0;
      g.lineJoin = 'round';
      g.lineCap = cap;
      if (tracePath(g, p, close)) g.stroke();
      g.restore();
    }
    line(p, {w, color: mat.paper, a, close, cap});
  }

  /** 细槽（无第二次描边）。 */
  function cut(pts, {w = 1.1, color = null, a = 0.7, close = false, smooth = false} = {}) {
    const p = smooth ? densify(pts, 3, close) : pts;
    line(p, {w, color: color ?? mat.paper, a, close});
  }

  /** 石花/漏拓：形内的小斑（墨层是纸白，石层是深坑与浅尘）。 */
  function specks(poly, {
    count = 8, seed = 'spk', minR = 0.7, maxR = 2.2, a = 0.5, clip = true, light = null,
  } = {}) {
    if (!poly || poly.length < 3 || count <= 0) return;
    const box = bboxOf(poly);
    g.save();
    if (clip && tracePath(g, poly, true)) g.clip();
    for (let i = 0; i < count; i++) {
      const x = box.x + box.w * hashUnit(seed, i, 1);
      const y = box.y + box.h * hashUnit(seed, i, 2);
      const r = minR + (maxR - minR) * Math.pow(hashUnit(seed, i, 3), 1.5);
      const isLight = light !== null ? light : hashUnit(seed, i, 5) > 0.45;
      g.globalAlpha = clamp(a * (0.3 + 0.7 * hashUnit(seed, i, 4)), 0, 1);
      g.fillStyle = isStone
        ? (isLight ? mat.dust : mat.pit)
        : (isLight ? mat.paper : mat.pit);
      g.beginPath();
      g.arc(x, y, Math.max(0.2, r), 0, TAU);
      g.fill();
    }
    g.restore();
  }

  /** 轮廓上的崩口：缺口 + 一点深色。 */
  function flakeEdge(pts, {count = 6, seed = 'flk', minR = 0.8, maxR = 2.6, a = 0.85} = {}) {
    if (!pts || pts.length < 3) return;
    for (let i = 0; i < count; i++) {
      const t = hashUnit(seed, i, 1);
      const idx = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
      const p = pts[idx];
      const r = minR + (maxR - minR) * hashUnit(seed, i, 2);
      g.save();
      g.globalAlpha = clamp(a * (0.5 + 0.5 * hashUnit(seed, i, 3)), 0, 1);
      g.fillStyle = isStone ? mat.dust : mat.paper;
      g.beginPath();
      g.arc(p.x, p.y, r, 0, TAU);
      g.fill();
      g.globalAlpha *= 0.45;
      g.fillStyle = mat.pit;
      g.beginPath();
      g.arc(p.x + r * 0.5, p.y + r * 0.45, r * 0.42, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  /** 凿痕：沿轮廓向内的短平行錾。 */
  function chiselTicks(pts, {count = 8, seed = 'chs', len = 5, w = 1.0, a = 0.45, side = 1} = {}) {
    if (!pts || pts.length < 3) return;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.35) / count;
      const idx = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
      const a1 = pts[Math.max(0, idx - 1)];
      const b1 = pts[Math.min(pts.length - 1, idx + 1)];
      const dx = b1.x - a1.x;
      const dy = b1.y - a1.y;
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l;
      const ny = dx / l;
      const p = pts[idx];
      const L = len * (0.55 + 0.7 * hashUnit(seed, i, 1));
      const o = 1.0 + 1.6 * hashUnit(seed, i, 2);
      line([
        {x: p.x + nx * side * o, y: p.y + ny * side * o},
        {x: p.x + nx * side * (o + L), y: p.y + ny * side * (o + L)},
      ], {w: w * (0.65 + 0.6 * hashUnit(seed, i, 3)), color: isStone ? mat.dust : mat.paper, a: a * (0.4 + 0.6 * hashUnit(seed, i, 4))});
    }
  }

  /** 石裂纹：一条折断的缝 + 1–2 根支叉。 */
  function crack({x, y, len = 120, angle = 1.2, seed = 'crack', w = 0.9, a = 0.3, bend = 8} = {}) {
    const pts = [];
    const n = Math.max(4, Math.round(len / 14));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const jx = (hashUnit(seed, i, 1) - 0.5) * 2 * bend;
      const jy = (hashUnit(seed, i, 2) - 0.5) * 2 * bend;
      pts.push({x: x + Math.cos(angle) * len * t + jx, y: y + Math.sin(angle) * len * t + jy});
    }
    line(pts, {w, color: isStone ? mat.paper : mat.paper, a: a * 0.75});
    line(pts.map((p) => ({x: p.x + 0.8, y: p.y + 0.9})), {w: w * 0.7, color: mat.pit, a: a * 0.8});
    for (let k = 0; k < 2; k++) {
      const idx = Math.max(1, Math.round((0.3 + 0.45 * k) * (pts.length - 1)));
      const p = pts[idx];
      const aa = angle + (k === 0 ? 0.9 : -1.1) * (0.6 + hashUnit(seed, k, 7));
      const l2 = len * (0.18 + 0.22 * hashUnit(seed, k, 8));
      line([p, {x: p.x + Math.cos(aa) * l2, y: p.y + Math.sin(aa) * l2}], {w: w * 0.6, color: mat.paper, a: a * 0.5});
    }
  }

  /** 大块不匀：径向渐变斑。 */
  function puff(x, y, r, color, a) {
    const grd = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    grd.addColorStop(0, withAlpha(color, a));
    grd.addColorStop(0.55, withAlpha(color, a * 0.45));
    grd.addColorStop(1, withAlpha(color, 0));
    g.save();
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }

  /** 柔和的横向淡带（拓包擦痕 / 石面的受力带）。 */
  function veil(x, y, w, h, color, a) {
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, withAlpha(color, 0));
    grd.addColorStop(0.5, withAlpha(color, a));
    grd.addColorStop(1, withAlpha(color, 0));
    g.save();
    g.fillStyle = grd;
    g.fillRect(x, y, w, h);
    g.restore();
  }

  /** 平行斜线（地纹/菱格的底）。 */
  function hatchBox({x0, y0, x1, y1, gap = 9, angle = -0.9, w = 1.0, a = 0.3, color = null, seed = 'ht'} = {}) {
    const h = y1 - y0;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const span = Math.abs(dx) * (x1 - x0) + Math.abs(dy) * h;
    const n = Math.max(2, Math.round(span / gap));
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, h);
    g.clip();
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const cx = (x0 + x1) / 2 + (u * span) / 2;
      const cy = (y0 + y1) / 2;
      const L = (span + h) * 0.6;
      line([
        {x: cx - dx * L, y: cy - dy * L},
        {x: cx + dx * L, y: cy + dy * L},
      ], {w: w * (0.8 + 0.4 * hashUnit(seed, i, 1)), color: color ?? mat.paper, a: a * (0.45 + 0.55 * hashUnit(seed, i, 2))});
    }
    g.restore();
  }

  /** 一个确定性石面小团块（石花簇/缺口用）。 */
  function blob(seed, {x = 0, y = 0, r = 6, rough = 0.3, count = 8} = {}) {
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const rr = r * (1 + (hashUnit(seed, i, 1) - 0.5) * 2 * rough);
      pts.push({x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.82});
    }
    return pts;
  }

  return {
    g, mat, isStone,
    mass, groove, cut, line, fill, specks, flakeEdge, chiselTicks, crack, puff, veil, hatchBox, blob,
    densify, tracePath, circlePts, offsetPts, ribbonPoly,
  };
}

export default makeCarver;
