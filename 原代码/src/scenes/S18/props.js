// S18 · foreground props: horizontal neon road, low-poly palms, broken column,
// the marble bust + neon plaque, the Win95 floating window and floating dust.
//
// Everything is a pure function of localT / localX / fixed hashes. The bust is
// the only "actor" in the background; its head turn and cyber shades are driven
// by statueState()/shadesState().
import {
  W, H, GROUND, ROAD_TOP, ROAD, STATUE, BROKEN, PALMS, WINDOW, PITCH, C, SEED, TAU,
  FONT_ZH, FONT_MONO,
  clamp, clamp01, lerp, smoothstep01, smoothRange, bump, hashUnit, rgba, mix,
  marbleGradient, chromeGradient,
} from './palette.js';
import {
  tracePoly, traceSmoothClosed, traceSmoothOpen, solidPoly, solidSmooth, strokeSmooth,
  line, neonLine, ribbon, roundRectPath, bevelBox, insetBox, text, star4, radialGlow,
  makeVeins, drawVeins, contactPool,
} from './draw.js';
import {
  localOf, xOf, panelOf, glitchAt, glitchAtX, frameStep, statueState, shadesState,
  windowBob, windowProgress,
} from './motion.js';

// ---------------------------------------------------------------------------
// Road: a horizontal neon strip. The perspective grid above it is only scenery.
// ---------------------------------------------------------------------------
const ROAD_SPECKS = (() => {
  const out = [];
  for (let i = 0; i < 54; i++) {
    out.push({
      x: hashUnit(SEED.road, i, 1) * W,
      y: ROAD.top + 6 + hashUnit(SEED.road, i, 2) * (H - ROAD.top - 12),
      len: 2 + hashUnit(SEED.road, i, 3) * 12,
      a: 0.03 + hashUnit(SEED.road, i, 4) * 0.09,
      cyan: hashUnit(SEED.road, i, 5) > 0.7,
    });
  }
  return out;
})();

export function drawRoad(g, ctx) {
  const t = localOf(ctx);
  const panel = panelOf(ctx);
  const glitch = glitchAtX(xOf(ctx), t);

  // base asphalt
  g.save();
  const grad = g.createLinearGradient(0, ROAD_TOP, 0, H);
  grad.addColorStop(0, '#1C0B33');
  grad.addColorStop(0.22, C.road2);
  grad.addColorStop(0.62, C.road1);
  grad.addColorStop(1, C.road0);
  g.fillStyle = grad;
  g.fillRect(-24, ROAD_TOP, W + 48, H - ROAD_TOP + 8);
  g.restore();

  // sky glow / grid bleed at the top edge
  g.save();
  const bleed = g.createLinearGradient(0, ROAD_TOP - 2, 0, ROAD_TOP + 26);
  bleed.addColorStop(0, rgba(C.magentaHot, 0.28));
  bleed.addColorStop(0.45, rgba(C.violet, 0.12));
  bleed.addColorStop(1, rgba(C.violet, 0));
  g.fillStyle = bleed;
  g.fillRect(-24, ROAD_TOP - 2, W + 48, 30);
  g.restore();

  // horizontal asphalt grain + tape streaks
  for (let i = 0; i < 24; i++) {
    const y = ROAD_TOP + 8 + hashUnit(SEED.road, i, 11) * (H - ROAD_TOP - 14);
    const w = 0.8 + hashUnit(SEED.road, i, 12) * 2.2;
    const a = 0.03 + hashUnit(SEED.road, i, 13) * 0.08;
    line(g, {x: -20, y}, {x: W + 20, y}, rgba(i % 4 === 0 ? C.magenta : C.violet, a), w, 1);
  }

  // main neon ground line at exactly GROUND
  line(g, {x: -20, y: GROUND - 1}, {x: W + 20, y: GROUND - 1}, rgba(C.magenta, 0.25), 9, 1);
  line(g, {x: -20, y: GROUND}, {x: W + 20, y: GROUND}, C.magentaHot, 2.4, 0.98);
  line(g, {x: -20, y: GROUND + 2.4}, {x: W + 20, y: GROUND + 2.4}, rgba(C.cyan, 0.55), 1.0, 1);

  // lower shoulder line
  line(g, {x: -20, y: 986}, {x: W + 20, y: 986}, rgba(C.cyan, 0.16), 1.2, 1);
  line(g, {x: -20, y: 990}, {x: W + 20, y: 990}, rgba(C.magenta, 0.22), 1.4, 1);

  // world-locked lane dashes: phase comes from panelIndex*PITCH, so the pattern
  // continues across plates and moves only because the plate moves.
  const period = ROAD.dashPeriod;
  const dash = ROAD.dashLength;
  const base = ((panel * PITCH) % period + period) % period;
  for (let x = -base - period; x < W + period; x += period) {
    const x0 = Math.max(-period, x);
    const w = Math.min(dash, W + period - x0);
    if (w <= 0) continue;
    const y = ROAD.dashY;
    g.save();
    g.globalAlpha = 0.72;
    g.fillStyle = rgba(C.magentaHot, 0.82);
    g.fillRect(x0, y, w, 3.0);
    g.globalAlpha = 0.22;
    g.fillStyle = C.magenta;
    g.fillRect(x0 - 2, y - 2, w + 4, 7);
    g.globalAlpha = 0.5;
    g.fillStyle = rgba(C.cyanHot, 0.6);
    g.fillRect(x0, y + 3, w, 0.8);
    g.restore();
  }

  // specular sun-column reflection on the wet asphalt
  g.save();
  g.beginPath();
  g.rect(-20, ROAD_TOP, W + 40, H - ROAD_TOP);
  g.clip();
  for (let i = 0; i < 9; i++) {
    const x = 640 + i * 30 + 7 * Math.sin(t * 0.9 + i * 1.4);
    const w = 8 + 5 * hashUnit(SEED.road, i, 31);
    const a = 0.04 + 0.06 * hashUnit(SEED.road, i, 32);
    const refl = g.createLinearGradient(0, GROUND, 0, H);
    refl.addColorStop(0, rgba(i % 2 ? C.cyan : C.magentaHot, a * 1.4));
    refl.addColorStop(1, rgba(C.magenta, 0));
    g.fillStyle = refl;
    g.fillRect(x, GROUND + 2, w, H - GROUND - 2);
  }
  g.restore();

  // road dust / VHS specks
  for (const s of ROAD_SPECKS) {
    const a = s.a * (0.7 + 0.3 * Math.sin(t * 2.1 + s.x * 0.03));
    line(g, {x: s.x, y: s.y}, {x: s.x + s.len, y: s.y}, rgba(s.cyan ? C.cyan : C.magentaPale, a), 0.7, 1);
  }

  // a few brighter tape-speed streaks near the bottom when the tape flutters
  if (glitch > 0.35) {
    for (let i = 0; i < 5; i++) {
      const y = 930 + i * 13;
      const x = hashUnit(SEED.road, frameStep(t, 24), i + 70) * W;
      const len = 30 + hashUnit(SEED.road, frameStep(t, 24), i + 90) * 130;
      line(g, {x, y}, {x: x + len, y}, rgba(i % 2 ? C.cyan : C.magentaHot, 0.05 + 0.08 * glitch), 1.2, 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Low-poly palms
// ---------------------------------------------------------------------------
function palmCenterline(p, t) {
  const sway = 1.6 * Math.sin(t * 0.82 + p.phase);
  const crown = {
    x: p.topX + sway,
    y: p.topY + 1.2 * Math.sin(t * 1.07 + p.phase),
  };
  const pts = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x =
      lerp(p.x, crown.x, u) +
      Math.sin(u * Math.PI * 1.25) * (p.topX >= p.x ? 12 : -12) * (1 - u * 0.25) +
      Math.sin(u * Math.PI * 2.2 + p.phase) * 2.2;
    const y = lerp(p.baseY, crown.y, u);
    pts.push({x, y});
  }
  return {pts, crown};
}

function drawFrond(g, crown, angle, len, width, droop, phase, seedIndex) {
  const tip = {
    x: crown.x + Math.cos(angle) * len,
    y: crown.y + Math.sin(angle) * len + droop,
  };
  const ctrl = {
    x: crown.x + Math.cos(angle) * len * 0.52,
    y: crown.y + Math.sin(angle) * len * 0.52 - width * 0.55,
  };
  const center = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    const a = (1 - u) * (1 - u);
    const b = 2 * (1 - u) * u;
    const c = u * u;
    center.push({
      x: a * crown.x + b * ctrl.x + c * tip.x,
      y: a * crown.y + b * ctrl.y + c * tip.y,
    });
  }
  const left = [];
  const right = [];
  for (let i = 0; i < center.length; i++) {
    const p = center[i];
    const prev = center[Math.max(0, i - 1)];
    const next = center[Math.min(center.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const u = i / (center.length - 1);
    const serr = i % 2 === 0 ? 1 : 0.58;
    const w = width * (1 - u * 0.82) * serr * (i === 0 ? 0.5 : 1);
    left.push({x: p.x - dy * w, y: p.y + dx * w});
    right.push({x: p.x + dy * w, y: p.y - dx * w});
  }
  const poly = [...left, ...right.reverse()];

  g.save();
  const grad = g.createLinearGradient(crown.x, crown.y, tip.x, tip.y);
  const hot = seedIndex % 3 === 0;
  grad.addColorStop(0, hot ? '#2A0C49' : C.palm1);
  grad.addColorStop(0.55, C.palm0);
  grad.addColorStop(1, '#0D031A');
  tracePoly(g, poly, true);
  g.fillStyle = grad;
  g.fill();
  g.globalAlpha = 0.25;
  g.strokeStyle = rgba(hot ? C.magenta : C.cyan, 0.45);
  g.lineWidth = 0.9;
  g.stroke();

  // a lighter facet on one half, still low-poly
  g.globalAlpha = 0.15;
  g.fillStyle = hot ? C.magenta : C.violet;
  const mid = center[3];
  g.beginPath();
  g.moveTo(crown.x, crown.y);
  g.lineTo(mid.x, mid.y);
  g.lineTo(center[5].x, center[5].y);
  g.lineTo(right[2].x, right[2].y);
  g.closePath();
  g.fill();

  // midrib
  g.globalAlpha = 0.28;
  g.strokeStyle = rgba(C.cyanHot, 0.42);
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(center[0].x, center[0].y);
  for (let i = 1; i < center.length; i++) g.lineTo(center[i].x, center[i].y);
  g.stroke();
  g.restore();
}

function drawPalm(g, p, ctx) {
  const t = localOf(ctx);
  const {pts, crown} = palmCenterline(p, t);
  const n = pts.length;
  const widths = [24, 20, 16, 12.5, 9.5, 7.5, 6].map((w) => w * p.scale);
  const band = ribbon(pts, widths);

  // base shadow
  contactPool(g, p.x + 4, p.baseY + 3.5, 43 * p.scale, 5.5 * p.scale, C.shadow, 0.45);

  // trunk fill
  g.save();
  const grad = g.createLinearGradient(p.x - 30, p.baseY, p.topX + 20, p.topY);
  grad.addColorStop(0, '#120525');
  grad.addColorStop(0.45, C.palm1);
  grad.addColorStop(1, '#0C031A');
  tracePoly(g, band, true);
  g.fillStyle = grad;
  g.fill();
  g.restore();

  // trunk facets + rings
  g.save();
  tracePoly(g, band, true);
  g.clip();
  for (let i = 0; i < 9; i++) {
    const u = i / 9;
    const k = Math.min(n - 1, Math.round(u * (n - 1)));
    const q = pts[k];
    g.globalAlpha = 0.1 + 0.1 * hashUnit(p.seed, i, 1);
    g.strokeStyle = i % 2 ? C.magentaPale : C.violet;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(q.x - 30 * p.scale, q.y + 1.5);
    g.lineTo(q.x + 30 * p.scale, q.y - 0.5);
    g.stroke();
  }
  // triangular facets along the trunk
  for (let i = 1; i < n - 1; i += 2) {
    const a = pts[i];
    const b = pts[i + 1];
    g.globalAlpha = 0.12;
    g.fillStyle = i % 4 === 1 ? C.violet : C.cyanDeep;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.lineTo((a.x + b.x) / 2 + 6, (a.y + b.y) / 2 + 17);
    g.closePath();
    g.fill();
  }
  g.restore();

  // neon edge on the trunk
  g.save();
  g.globalAlpha = 0.38;
  g.strokeStyle = C.cyan;
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const q = pts[i];
    const next = pts[Math.min(n - 1, i + 1)];
    const prev = pts[Math.max(0, i - 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const w = widths[i];
    const px = q.x + nx * w;
    const py = q.y + ny * w;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.globalAlpha = 0.28;
  g.strokeStyle = C.magenta;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const q = pts[i];
    const next = pts[Math.min(n - 1, i + 1)];
    const prev = pts[Math.max(0, i - 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dy / d;
    const ny = -dx / d;
    const w = widths[i];
    const px = q.x + nx * w;
    const py = q.y + ny * w;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.restore();

  // crown
  const lean = p.topX >= p.x ? 1 : -1;
  const angles = [-2.75, -2.38, -2.03, -1.68, -1.3, -0.92, -0.55, -0.18, 0.12];
  for (let i = 0; i < angles.length; i++) {
    const sway = 0.035 * Math.sin(t * 0.95 + p.phase + i * 0.73);
    const a = angles[i] + sway;
    const len = (86 + 52 * hashUnit(p.seed, i, 1)) * p.scale;
    const width = (15 + 7 * hashUnit(p.seed, i, 2)) * p.scale;
    const droop = (24 + 38 * hashUnit(p.seed, i, 3)) * p.scale * (i > 4 ? 1.3 : 1);
    drawFrond(g, crown, a, len, width, droop, p.phase, i);
  }

  // a dead hanging frond
  g.save();
  g.globalAlpha = 0.85;
  g.strokeStyle = rgba(C.marble4, 0.35);
  g.lineWidth = 1.6 * p.scale;
  g.beginPath();
  g.moveTo(crown.x + 2, crown.y + 6);
  g.quadraticCurveTo(crown.x - 10 * lean, crown.y + 68 * p.scale, crown.x - 26 * lean, crown.y + 118 * p.scale);
  g.stroke();
  g.restore();

  // coconuts
  for (let i = 0; i < 3; i++) {
    const cx = crown.x - 10 * p.scale + i * 11 * p.scale;
    const cy = crown.y + 10 * p.scale + (i % 2) * 7 * p.scale;
    g.save();
    g.fillStyle = '#160827';
    g.beginPath();
    g.arc(cx, cy, 5.2 * p.scale, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(i === 1 ? C.cyan : C.magenta, 0.45);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
}

export function drawPalms(g, ctx) {
  drawPalm(g, PALMS[0], ctx);
  drawPalm(g, PALMS[1], ctx);
}

// ---------------------------------------------------------------------------
// Broken column / fallen capital (left centre)
// ---------------------------------------------------------------------------
export function drawBrokenColumn(g, ctx) {
  const t = localOf(ctx);
  const x = BROKEN.x;
  const top = BROKEN.topY;
  const base = BROKEN.baseY;

  contactPool(g, x + 2, base + 4, 64, 7.5, C.shadow, 0.5);
  contactPool(g, BROKEN.drum.x, base + 4, 72, 8, C.shadow, 0.38);

  // fallen drum
  g.save();
  const drumGrad = marbleGradient(g, BROKEN.drum.x - 60, base - 18, BROKEN.drum.x + 60, base + 14);
  g.fillStyle = drumGrad;
  g.beginPath();
  g.ellipse(BROKEN.drum.x, BROKEN.drum.y, BROKEN.drum.rx, BROKEN.drum.ry, -0.06, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(C.marble4, 0.55);
  g.lineWidth = 1.2;
  g.stroke();
  g.strokeStyle = rgba(C.cyan, 0.3);
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(BROKEN.drum.x - 2, BROKEN.drum.y - 3, BROKEN.drum.rx * 0.82, BROKEN.drum.ry * 0.55, -0.06, 0, TAU);
  g.stroke();
  g.restore();

  // shaft (slightly tapered, jagged top)
  const shaftTop = [
    {x: x - 36, y: top + 8},
    {x: x - 26, y: top},
    {x: x - 12, y: top + 6},
    {x: x + 2, y: top - 2},
    {x: x + 15, y: top + 5},
    {x: x + 28, y: top + 1},
    {x: x + 37, y: top + 10},
  ];
  const shaft = [
    ...shaftTop,
    {x: x + 39, y: 812},
    {x: x - 39, y: 812},
  ];
  g.save();
  const grad = marbleGradient(g, x - 40, top, x + 40, 812);
  tracePoly(g, shaft, true);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rgba(C.marble4, 0.6);
  g.lineWidth = 1.2;
  g.stroke();
  g.restore();

  // flutes and chips
  g.save();
  tracePoly(g, shaft, true);
  g.clip();
  for (let i = 0; i < 7; i++) {
    const fx = x - 30 + i * 10;
    line(g, {x: fx, y: top + 12}, {x: fx + (i - 3) * 0.8, y: 812}, rgba(C.marble4, 0.55), 1.1, 1);
    line(g, {x: fx + 2.4, y: top + 12}, {x: fx + 2.4 + (i - 3) * 0.8, y: 812}, rgba(C.marble0, 0.55), 0.8, 1);
  }
  drawVeins(g, makeVeins('S18/broken/v1', {x0: x - 70, y0: top - 30, x1: x + 70, y1: 820}, 5), 1);
  g.restore();

  // base block
  g.save();
  const baseGrad = marbleGradient(g, x - 54, 792, x + 54, base);
  g.fillStyle = baseGrad;
  g.fillRect(x - 54, 800, 108, base - 800);
  g.fillStyle = 'rgba(255,248,243,0.28)';
  g.fillRect(x - 54, 800, 108, 2.2);
  g.fillStyle = 'rgba(90,70,100,0.35)';
  g.fillRect(x - 54, base - 3, 108, 3);
  g.restore();

  // chips + neon rim
  g.save();
  g.globalAlpha = 0.55;
  g.strokeStyle = C.cyan;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x - 39, 812);
  g.lineTo(x - 39, top + 12);
  g.lineTo(x - 26, top);
  g.stroke();
  g.globalAlpha = 0.38;
  g.strokeStyle = C.magenta;
  g.beginPath();
  g.moveTo(x + 39, 812);
  g.lineTo(x + 39, top + 12);
  g.lineTo(x + 28, top + 1);
  g.stroke();
  g.restore();

  // a few floating marble chips and a neon crack
  g.save();
  for (let i = 0; i < 5; i++) {
    const a = 0.18 + 0.12 * hashUnit('S18/broken/chip', i, 1);
    const cx = x - 30 + hashUnit('S18/broken/chip', i, 2) * 70;
    const cy = top - 6 - hashUnit('S18/broken/chip', i, 3) * 18 + 4 * Math.sin(t * 1.3 + i);
    g.globalAlpha = a;
    g.fillStyle = C.marble1;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + 5, cy + 2);
    g.lineTo(cx + 2, cy + 6);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// Marble statue
// ---------------------------------------------------------------------------
const VEIN_BODY = makeVeins('S18/statue/body', {x0: 960, y0: 690, x1: 1150, y1: 840}, 6);
const VEIN_SHAFT = makeVeins('S18/statue/shaft', {x0: 1000, y0: 585, x1: 1110, y1: 710}, 5);
const VEIN_FACE = makeVeins('S18/statue/face', {x0: 1008, y0: 436, x1: 1102, y1: 546}, 4);
const VEIN_BUST = makeVeins('S18/statue/bust', {x0: 958, y0: 510, x1: 1152, y1: 596}, 5);

function headFacePath(g) {
  g.beginPath();
  g.moveTo(1055, 434);
  g.bezierCurveTo(1030, 436, 1013, 454, 1012, 480);
  g.bezierCurveTo(1011, 504, 1018, 523, 1032, 534);
  g.bezierCurveTo(1040, 540, 1048, 544, 1055, 545);
  g.bezierCurveTo(1062, 544, 1070, 540, 1078, 534);
  g.bezierCurveTo(1092, 523, 1099, 504, 1098, 480);
  g.bezierCurveTo(1097, 454, 1080, 436, 1055, 434);
  g.closePath();
}

function shouldersPath(g) {
  g.beginPath();
  g.moveTo(956, 590);
  g.bezierCurveTo(958, 566, 974, 548, 992, 537);
  g.bezierCurveTo(1008, 527, 1022, 526, 1034, 552);
  g.bezierCurveTo(1042, 562, 1068, 562, 1076, 552);
  g.bezierCurveTo(1088, 526, 1102, 527, 1118, 537);
  g.bezierCurveTo(1136, 548, 1152, 566, 1154, 590);
  g.bezierCurveTo(1140, 604, 1118, 612, 1092, 616);
  g.bezierCurveTo(1070, 620, 1040, 620, 1018, 616);
  g.bezierCurveTo(992, 612, 970, 604, 956, 590);
  g.closePath();
}

function drawHalo(g, t, state) {
  const h = STATUE.halo;
  g.save();
  g.translate(h.x, h.y);
  g.rotate(t * 0.07);
  g.globalAlpha = 0.5;
  g.strokeStyle = rgba(C.cyan, 0.55);
  g.lineWidth = 1.6;
  g.setLineDash([20, 12]);
  g.lineDashOffset = -t * 18;
  g.beginPath();
  g.ellipse(0, 0, h.r, h.r * 0.94, 0, 0, TAU);
  g.stroke();
  g.globalAlpha = 0.32;
  g.strokeStyle = rgba(C.magentaHot, 0.6);
  g.lineWidth = 1.1;
  g.setLineDash([8, 15]);
  g.lineDashOffset = t * 24;
  g.beginPath();
  g.ellipse(0, 0, h.r + 10, h.r * 0.94 + 10, 0, 0, TAU);
  g.stroke();
  g.restore();

  if (state.flash > 0.02) {
    radialGlow(g, h.x, h.y, 30, 130, C.cyanHot, 0.12 * state.flash);
  }
}

function drawPlaque(g, t, glitch) {
  const p = STATUE.plaque;
  const w = p.x1 - p.x0;
  const h = p.y1 - p.y0;
  g.save();

  // marble frame
  const frameGrad = marbleGradient(g, p.x0, p.y0, p.x0, p.y1);
  roundRectPath(g, p.x0, p.y0, w, h, 5);
  g.fillStyle = frameGrad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.6);
  g.lineWidth = 1.2;
  g.stroke();

  // dark glass inset
  roundRectPath(g, p.x0 + 4, p.y0 + 4, w - 8, h - 8, 3);
  const glass = g.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
  glass.addColorStop(0, '#1A0A30');
  glass.addColorStop(0.55, '#0E041D');
  glass.addColorStop(1, '#240A3E');
  g.fillStyle = glass;
  g.fill();
  g.strokeStyle = 'rgba(255,214,247,0.16)';
  g.lineWidth = 0.8;
  g.stroke();

  // neon tube border
  const flick = 0.82 + 0.18 * Math.sin(t * 7.3) + glitch * 0.12;
  g.globalAlpha = clamp01(0.7 * flick);
  g.strokeStyle = C.magentaHot;
  g.lineWidth = 2.0;
  roundRectPath(g, p.x0 + 3, p.y0 + 3, w - 6, h - 6, 3);
  g.stroke();
  g.globalAlpha = clamp01(0.16 * flick);
  g.strokeStyle = C.magenta;
  g.lineWidth = 8.5;
  g.stroke();
  g.globalAlpha = 1;

  // corner bolts
  for (const [bx, by] of [[p.x0 + 8, p.y0 + 8], [p.x1 - 8, p.y0 + 8], [p.x0 + 8, p.y1 - 8], [p.x1 - 8, p.y1 - 8]]) {
    g.fillStyle = rgba(C.marble0, 0.75);
    g.beginPath();
    g.arc(bx, by, 1.6, 0, TAU);
    g.fill();
  }

  // title: 3 passes (magenta glow, cyan underglow, warm-white core)
  const font = '700 ' + STATUE.titleSize + 'px ' + FONT_ZH;
  const cx = (p.x0 + p.x1) / 2;
  const cy = STATUE.titleY;
  const dx = glitch * 1.4 * Math.sin(t * 21.7);
  text(g, STATUE.title, cx + dx, cy, {
    font, fill: C.magenta, align: 'center', baseline: 'middle', alpha: 0.9 * flick,
    shadow: C.magenta, shadowBlur: 18,
  });
  text(g, STATUE.title, cx - dx, cy + 2.2, {
    font, fill: C.cyan, align: 'center', baseline: 'middle', alpha: 0.34,
    shadow: C.cyan, shadowBlur: 12,
  });
  text(g, STATUE.title, cx, cy - 0.8, {
    font, fill: '#FFEFFB', align: 'center', baseline: 'middle', alpha: 0.97,
  });

  // underline swash
  const uy = p.y1 - 9;
  g.globalAlpha = 0.6 * flick;
  const sw = g.createLinearGradient(p.x0 + 18, uy, p.x1 - 18, uy);
  sw.addColorStop(0, rgba(C.cyan, 0));
  sw.addColorStop(0.3, rgba(C.cyan, 0.7));
  sw.addColorStop(0.7, rgba(C.magentaHot, 0.8));
  sw.addColorStop(1, rgba(C.magenta, 0));
  g.fillStyle = sw;
  g.fillRect(p.x0 + 16, uy, w - 32, 1.2);
  g.restore();
}

function drawColumn(g, t) {
  const s = STATUE.shaft;
  const c = STATUE.capital;
  const b = STATUE.body;

  // --- plinth base ---
  g.save();
  const baseGrad = marbleGradient(g, STATUE.plinth.x0, STATUE.plinth.top, STATUE.plinth.x0, STATUE.plinth.bottom);
  g.fillStyle = baseGrad;
  g.fillRect(STATUE.plinth.x0, STATUE.plinth.top, STATUE.plinth.x1 - STATUE.plinth.x0, STATUE.plinth.bottom - STATUE.plinth.top);
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.fillRect(STATUE.plinth.x0, STATUE.plinth.top, STATUE.plinth.x1 - STATUE.plinth.x0, 2);
  g.fillStyle = 'rgba(81,61,92,0.4)';
  g.fillRect(STATUE.plinth.x0, STATUE.plinth.bottom - 3, STATUE.plinth.x1 - STATUE.plinth.x0, 3);
  g.restore();

  // --- plinth body ---
  g.save();
  const bodyGrad = marbleGradient(g, b.x0, b.top, b.x0, b.bottom);
  g.fillStyle = bodyGrad;
  g.fillRect(b.x0, b.top, b.x1 - b.x0, b.bottom - b.top);
  g.strokeStyle = rgba(C.marble5, 0.5);
  g.lineWidth = 1.1;
  g.strokeRect(b.x0, b.top, b.x1 - b.x0, b.bottom - b.top);
  // bevelled front panel
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.fillRect(b.x0 + 5, b.top + 5, b.x1 - b.x0 - 10, 1.4);
  g.fillStyle = 'rgba(88,68,99,0.26)';
  g.fillRect(b.x0 + 5, b.bottom - 5, b.x1 - b.x0 - 10, 1.4);
  g.restore();

  // veins on the body and base
  g.save();
  g.beginPath();
  g.rect(b.x0, b.top, b.x1 - b.x0, b.bottom - b.top);
  g.clip();
  drawVeins(g, VEIN_BODY, 1);
  g.restore();

  drawPlaque(g, t, glitchAt(t));

  // --- shaft ---
  g.save();
  const shaftGrad = marbleGradient(g, s.x0, s.top, s.x1, s.bottom);
  g.fillStyle = shaftGrad;
  g.fillRect(s.x0, s.top, s.x1 - s.x0, s.bottom - s.top);
  g.strokeStyle = rgba(C.marble5, 0.45);
  g.lineWidth = 1.0;
  g.strokeRect(s.x0, s.top, s.x1 - s.x0, s.bottom - s.top);
  // flutes
  for (let i = 0; i < 6; i++) {
    const fx = s.x0 + 9 + i * ((s.x1 - s.x0 - 18) / 5);
    line(g, {x: fx, y: s.top + 4}, {x: fx, y: s.bottom - 4}, rgba(C.marble4, 0.55), 1.4, 1);
    line(g, {x: fx + 2.2, y: s.top + 4}, {x: fx + 2.2, y: s.bottom - 4}, rgba(C.marble0, 0.55), 0.9, 1);
  }
  // a chip in the right edge
  g.save();
  g.globalAlpha = 0.95;
  g.fillStyle = '#2A123F';
  g.beginPath();
  g.moveTo(s.x1 - 8, s.top + 22);
  g.lineTo(s.x1 + 2, s.top + 28);
  g.lineTo(s.x1 - 2, s.top + 44);
  g.lineTo(s.x1 - 9, s.top + 36);
  g.closePath();
  g.fill();
  g.restore();
  // veins clipped to shaft
  g.save();
  g.beginPath();
  g.rect(s.x0, s.top, s.x1 - s.x0, s.bottom - s.top);
  g.clip();
  drawVeins(g, VEIN_SHAFT, 1);
  g.restore();
  g.restore();

  // --- capital ---
  g.save();
  const capGrad = marbleGradient(g, c.x0, c.top, c.x0, c.bottom);
  g.fillStyle = capGrad;
  g.fillRect(c.x0, c.top, c.x1 - c.x0, c.bottom - c.top);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(c.x0, c.top, c.x1 - c.x0, 2);
  g.fillStyle = 'rgba(82,60,92,0.35)';
  g.fillRect(c.x0, c.bottom - 3, c.x1 - c.x0, 3);
  // volutes / scrolls
  for (const side of [-1, 1]) {
    const vx = side < 0 ? c.x0 + 15 : c.x1 - 15;
    g.save();
    g.strokeStyle = rgba(C.marble4, 0.6);
    g.lineWidth = 2.0;
    g.beginPath();
    g.arc(vx, c.top + 12, 8.5, side < 0 ? 1.3 : -1.9, side < 0 ? 4.7 : 1.2);
    g.stroke();
    g.strokeStyle = rgba(C.marble0, 0.55);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  g.restore();

  // neon rims on the plinth / shaft
  g.save();
  g.globalAlpha = 0.35;
  g.strokeStyle = C.cyan;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(s.x0, s.bottom - 2);
  g.lineTo(s.x0, s.top + 2);
  g.lineTo(c.x0, c.top + 2);
  g.stroke();
  g.globalAlpha = 0.25;
  g.strokeStyle = C.magenta;
  g.beginPath();
  g.moveTo(s.x1, s.bottom - 2);
  g.lineTo(s.x1, s.top + 2);
  g.lineTo(c.x1, c.top + 2);
  g.stroke();
  g.restore();
}

function drawBust(g, t, state) {
  const shades = shadesState(t);

  // torso / shoulders
  g.save();
  const bustGrad = marbleGradient(g, 958, 515, 1152, 620);
  shouldersPath(g);
  g.fillStyle = bustGrad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.55);
  g.lineWidth = 1.4;
  g.stroke();
  // drapery folds
  g.save();
  shouldersPath(g);
  g.clip();
  drawVeins(g, VEIN_BUST, 1);
  const folds = [
    [{x: 982, y: 548}, {x: 996, y: 580}, {x: 1006, y: 612}],
    [{x: 1012, y: 556}, {x: 1020, y: 586}, {x: 1024, y: 616}],
    [{x: 1094, y: 554}, {x: 1086, y: 586}, {x: 1082, y: 616}],
    [{x: 1122, y: 546}, {x: 1112, y: 580}, {x: 1102, y: 612}],
  ];
  for (const f of folds) {
    strokeSmooth(g, f, rgba(C.marble4, 0.5), 1.6, 0.7, false);
    strokeSmooth(g, f.map((q) => ({x: q.x + 2.2, y: q.y - 0.4})), rgba(C.marble0, 0.55), 0.8, 0.6, false);
  }
  g.restore();
  // chipped left edge
  g.save();
  g.fillStyle = 'rgba(39,18,57,0.9)';
  g.beginPath();
  g.moveTo(958, 570);
  g.lineTo(968, 564);
  g.lineTo(964, 582);
  g.lineTo(972, 590);
  g.lineTo(956, 590);
  g.closePath();
  g.fill();
  g.restore();
  g.restore();

  // neck
  g.save();
  const neckGrad = marbleGradient(g, 1030, 528, 1080, 570);
  g.fillStyle = neckGrad;
  g.beginPath();
  g.moveTo(1034, 528);
  g.lineTo(1076, 528);
  g.bezierCurveTo(1080, 548, 1078, 560, 1082, 570);
  g.lineTo(1028, 570);
  g.bezierCurveTo(1032, 558, 1030, 546, 1034, 528);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.marble4, 0.45);
  g.lineWidth = 1.1;
  g.stroke();
  g.restore();

  // head group (rotate around the neck pivot)
  g.save();
  g.translate(STATUE.neckPivot.x + state.shift, STATUE.neckPivot.y);
  g.rotate(state.tilt);
  g.translate(-STATUE.neckPivot.x, -STATUE.neckPivot.y);

  // hair mass behind the face
  g.save();
  const hairGrad = marbleGradient(g, 1000, 420, 1110, 545);
  g.fillStyle = hairGrad;
  g.beginPath();
  g.ellipse(1055, 479, 51, 60, 0, 0, TAU);
  g.fill();
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.96 + (i / 11) * Math.PI * 0.92;
    const rr = 43 + (i % 3) * 3;
    const cx = 1055 + Math.cos(a) * rr;
    const cy = 480 + Math.sin(a) * rr * 1.05;
    g.fillStyle = i % 2 ? C.marble2 : C.marble1;
    g.beginPath();
    g.arc(cx, cy, 10.5 + (i % 4) * 1.4, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.marble4, 0.5);
    g.lineWidth = 0.8;
    g.stroke();
  }
  g.restore();

  // face
  g.save();
  headFacePath(g);
  const faceGrad = marbleGradient(g, 1010, 436, 1100, 546);
  g.fillStyle = faceGrad;
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.62);
  g.lineWidth = 1.3;
  g.stroke();
  g.save();
  headFacePath(g);
  g.clip();
  drawVeins(g, VEIN_FACE, 1);
  // soft blush / shadow at the jaw
  const jaw = g.createLinearGradient(0, 500, 0, 546);
  jaw.addColorStop(0, rgba(C.marblePink, 0));
  jaw.addColorStop(1, rgba(C.marble4, 0.25));
  g.fillStyle = jaw;
  g.fillRect(1008, 500, 94, 48);
  g.restore();
  g.restore();

  // ears
  for (const ex of [1008, 1102]) {
    g.save();
    g.strokeStyle = rgba(C.marble4, 0.7);
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(ex, 486, 9, ex < 1055 ? 1.1 : -2.1, ex < 1055 ? 4.7 : 1.5);
    g.stroke();
    g.restore();
  }

  // brows / eyes / nose / lips
  g.save();
  g.strokeStyle = rgba(C.marble5, 0.7);
  g.lineWidth = 1.2;
  g.lineCap = 'round';
  for (const ex of [1039, 1071]) {
    g.beginPath();
    g.moveTo(ex - 10, 470);
    g.quadraticCurveTo(ex, 466, ex + 10, 470);
    g.stroke();
    // eyelid
    g.strokeStyle = rgba(C.marble4, 0.85);
    g.beginPath();
    g.moveTo(ex - 9, 486);
    g.quadraticCurveTo(ex, 480, ex + 9, 486);
    g.stroke();
    g.fillStyle = rgba(C.marble3, 0.9);
    g.beginPath();
    g.ellipse(ex, 485, 6.2, 3.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(58,42,68,0.85)';
    g.beginPath();
    g.arc(ex, 485, 1.8, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.arc(ex - 0.6, 484.4, 0.7, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.marble5, 0.7);
  }
  // nose ridge
  const nose = g.createLinearGradient(1048, 474, 1064, 512);
  nose.addColorStop(0, rgba(C.marble1, 0.95));
  nose.addColorStop(1, rgba(C.marble3, 0.9));
  g.fillStyle = nose;
  g.beginPath();
  g.moveTo(1050, 471);
  g.lineTo(1046, 505);
  g.quadraticCurveTo(1055, 513, 1064, 505);
  g.lineTo(1060, 471);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.55);
  g.lineWidth = 0.8;
  g.stroke();
  g.strokeStyle = rgba(C.marble0, 0.65);
  g.beginPath();
  g.moveTo(1058, 474);
  g.lineTo(1060, 501);
  g.stroke();
  // lips
  g.fillStyle = 'rgba(188,132,154,0.42)';
  g.beginPath();
  g.moveTo(1041, 522);
  g.quadraticCurveTo(1055, 516, 1069, 522);
  g.quadraticCurveTo(1055, 531, 1041, 522);
  g.fill();
  g.strokeStyle = rgba(C.marble5, 0.5);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(1042, 522);
  g.quadraticCurveTo(1055, 525, 1068, 522);
  g.stroke();
  // chin shadow
  g.strokeStyle = rgba(C.marble4, 0.35);
  g.beginPath();
  g.moveTo(1048, 537);
  g.quadraticCurveTo(1055, 541, 1062, 537);
  g.stroke();
  g.restore();

  // hair front curls / laurel band
  g.save();
  const hairBand = g.createLinearGradient(1010, 440, 1100, 500);
  hairBand.addColorStop(0, C.marble1);
  hairBand.addColorStop(0.5, C.marble0);
  hairBand.addColorStop(1, C.marble2);
  g.fillStyle = hairBand;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 1.08 + (i / 7) * Math.PI * 0.84;
    const cx = 1055 + Math.cos(a) * 37;
    const cy = 477 + Math.sin(a) * 45;
    g.beginPath();
    g.arc(cx, cy, 8.4 + (i % 3) * 1.4, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.marble4, 0.55);
    g.lineWidth = 0.7;
    g.stroke();
  }
  // gold laurel band
  g.strokeStyle = rgba(C.gold, 0.65);
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(1055, 478, 41, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 1.12 + (i / 8) * Math.PI * 0.76;
    const lx = 1055 + Math.cos(a) * 42;
    const ly = 478 + Math.sin(a) * 42;
    g.save();
    g.translate(lx, ly);
    g.rotate(a + Math.PI * 0.5);
    g.fillStyle = rgba(C.gold, 0.7);
    g.beginPath();
    g.ellipse(0, 0, 4.2, 1.7, 0, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(C.goldDeep, 0.6);
    g.lineWidth = 0.5;
    g.stroke();
    g.restore();
  }
  g.restore();

  // marble rim lights: cyan on the left half of the face, magenta on the right
  g.save();
  g.beginPath();
  g.rect(1006, 430, 49, 122);
  g.clip();
  headFacePath(g);
  g.strokeStyle = rgba(C.cyan, 0.55);
  g.lineWidth = 1.8;
  g.stroke();
  g.restore();
  g.save();
  g.beginPath();
  g.rect(1055, 430, 49, 122);
  g.clip();
  headFacePath(g);
  g.strokeStyle = rgba(C.magentaHot, 0.45);
  g.lineWidth = 1.8;
  g.stroke();
  g.restore();

  // cyber shades
  if (shades.amount > 0.01) {
    const s = shades.scale;
    g.save();
    g.globalAlpha = clamp01(shades.amount);
    g.translate(1055, 486);
    g.scale(s, s);
    g.translate(-1055, -486);
    // lenses
    const lensGrad = g.createLinearGradient(1018, 470, 1094, 502);
    lensGrad.addColorStop(0, '#1A0A2B');
    lensGrad.addColorStop(0.45, '#2B0D45');
    lensGrad.addColorStop(0.75, '#0D0518');
    lensGrad.addColorStop(1, '#3A1055');
    for (const [x0, x1] of [[1019, 1054], [1056, 1091]]) {
      roundRectPath(g, x0, 472, x1 - x0, 24, 6);
      g.fillStyle = lensGrad;
      g.fill();
      g.strokeStyle = rgba(C.gold, 0.92);
      g.lineWidth = 2.4;
      g.stroke();
      g.strokeStyle = rgba(C.magentaHot, 0.5);
      g.lineWidth = 0.8;
      g.stroke();
      // cyan diagonal reflection
      g.save();
      roundRectPath(g, x0, 472, x1 - x0, 24, 6);
      g.clip();
      g.strokeStyle = rgba(C.cyanHot, 0.7);
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(x0 + 2, 498);
      g.lineTo(x0 + 20, 472);
      g.stroke();
      g.strokeStyle = rgba(C.white, 0.28);
      g.lineWidth = 1.0;
      g.beginPath();
      g.moveTo(x0 + 10, 498);
      g.lineTo(x0 + 26, 472);
      g.stroke();
      // glint sweep
      if (shades.glint > 0.01) {
        const gx = x0 + (x1 - x0) * shades.glint;
        g.strokeStyle = rgba(C.white, 0.9);
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(gx - 4, 500);
        g.lineTo(gx + 6, 470);
        g.stroke();
      }
      g.restore();
    }
    // bridge + temples
    line(g, {x: 1054, y: 480}, {x: 1056, y: 480}, rgba(C.gold, 0.9), 2.2, 1);
    line(g, {x: 1019, y: 478}, {x: 1008, y: 484}, rgba(C.gold, 0.8), 2.0, 1);
    line(g, {x: 1091, y: 478}, {x: 1102, y: 484}, rgba(C.gold, 0.8), 2.0, 1);
    g.restore();

    // white pop at the exact appearance beat
    if (shades.glint > 0.02) {
      star4(g, 1080, 478, 4 + 9 * shades.glint, C.white, 0.8 * shades.glint);
    }
    // dissolve into VHS squares
    if (shades.breakup > 0.01) {
      g.save();
      for (let i = 0; i < 14; i++) {
        const a = 0.18 + 0.3 * hashUnit(SEED.vhs, i, 41);
        const x = 1020 + hashUnit(SEED.vhs, i, 42) * 72 + Math.sin(t * 7 + i) * 3;
        const y = 472 + hashUnit(SEED.vhs, i, 43) * 26 + shades.breakup * (18 + i * 4);
        g.globalAlpha = clamp01(shades.breakup * a);
        g.fillStyle = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.magentaHot : C.marble2;
        g.fillRect(x, y, 2 + (i % 3) * 2, 1.5 + (i % 2));
      }
      g.restore();
    }
  }

  // head slightly bowing / nodding shadow under the chin
  g.restore();

  // shoulders neon rim (outside head group)
  g.save();
  g.beginPath();
  g.rect(944, 500, 112, 124);
  g.clip();
  shouldersPath(g);
  g.strokeStyle = rgba(C.cyan, 0.4);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
  g.save();
  g.beginPath();
  g.rect(1056, 500, 112, 124);
  g.clip();
  shouldersPath(g);
  g.strokeStyle = rgba(C.magentaHot, 0.32);
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

export function drawStatue(g, ctx) {
  const t = localOf(ctx);
  const x = xOf(ctx);
  const state = statueState(x, t);
  const glitch = glitchAtX(x, t);

  contactPool(g, STATUE.cx, GROUND + 4, 110, 9, C.shadow, 0.55);
  radialGlow(g, STATUE.cx, 610, 20, 180, C.magenta, 0.08);

  drawHalo(g, t, state);
  drawColumn(g, t);
  drawBust(g, t, state);

  // a few marble dust motes falling off the bust
  for (let i = 0; i < 7; i++) {
    const px = 980 + hashUnit(SEED.dust, i, 51) * 160;
    const fall = (t * (8 + i) + hashUnit(SEED.dust, i, 52) * 120) % 90;
    const py = 596 + fall;
    const a = 0.1 + 0.18 * hashUnit(SEED.dust, i, 53);
    g.save();
    g.globalAlpha = a * (1 - fall / 95);
    g.fillStyle = i % 2 ? C.marble1 : C.cyanHot;
    g.fillRect(px, py, 1.3, 1.3);
    g.restore();
  }

  // when the tape tears, the bust gets a faint colour split too
  if (glitch > 0.5) {
    g.save();
    g.globalAlpha = (glitch - 0.5) * 0.12;
    g.strokeStyle = C.cyan;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(STATUE.cx - 4, 490, 54, 63, 0, 0, TAU);
    g.stroke();
    g.strokeStyle = C.magenta;
    g.beginPath();
    g.ellipse(STATUE.cx + 4, 490, 54, 63, 0, 0, TAU);
    g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Win95-ish floating window
// ---------------------------------------------------------------------------
function pixelSunset(g, x, y, s) {
  // 16x12-ish pixel icon, drawn with rectangles only (no text, no external art)
  g.save();
  g.fillStyle = '#1A0838';
  g.fillRect(x, y, 16 * s, 11 * s);
  const bands = [
    ['#7A137A', 0, 3], ['#C21E86', 3, 3], ['#FF5BA8', 6, 3], ['#FFB347', 9, 2],
  ];
  for (const [col, by, bh] of bands) {
    g.fillStyle = col;
    g.fillRect(x, y + by * s, 16 * s, bh * s);
  }
  g.fillStyle = '#FFE96B';
  g.beginPath();
  g.arc(x + 8 * s, y + 7 * s, 3.3 * s, 0, TAU);
  g.fill();
  g.fillStyle = '#FF9CCB';
  g.fillRect(x + 2 * s, y + 7 * s, 12 * s, 0.8 * s);
  g.fillStyle = '#FF3FC8';
  for (let i = 0; i < 4; i++) {
    g.fillRect(x + (i * 4 + 1) * s, y + 8 * s, 0.5 * s, 3 * s);
  }
  g.fillRect(x, y + 10.5 * s, 16 * s, 0.5 * s);
  g.restore();
}

export function drawWin95(g, ctx) {
  const t = localOf(ctx);
  const x = xOf(ctx);
  const glitch = glitchAtX(x, t);
  const bob = windowBob(t);
  const prog = windowProgress(t);
  const px = WINDOW.x + bob.x + glitch * 4.2 * Math.sin(t * 17.1 + 0.6);
  const py = WINDOW.y + bob.y + glitch * 2.0 * Math.sin(t * 13.7);

  g.save();
  g.translate(px + WINDOW.w / 2, py + WINDOW.h / 2);
  g.rotate(WINDOW.tilt);
  g.translate(-(px + WINDOW.w / 2), -(py + WINDOW.h / 2));

  // cyan glow + drop shadow
  radialGlow(g, px + WINDOW.w / 2, py + WINDOW.h / 2, 20, WINDOW.w * 0.8, C.cyan, 0.07);
  g.save();
  g.globalAlpha = 0.32;
  g.fillStyle = C.black;
  g.fillRect(px + 5, py + 6, WINDOW.w, WINDOW.h);
  g.restore();

  // glitch colour split outline
  if (glitch > 0.35) {
    g.save();
    g.globalAlpha = (glitch - 0.35) * 0.34;
    g.fillStyle = C.cyan;
    g.fillRect(px - 3 * glitch, py, WINDOW.w, WINDOW.h);
    g.fillStyle = C.magentaHot;
    g.fillRect(px + 3 * glitch, py, WINDOW.w, WINDOW.h);
    g.restore();
    // re-paint the actual window over the split so only the fringe shows
  }

  // 3D window frame
  bevelBox(g, px, py, WINDOW.w, WINDOW.h, {
    fill: C.winFace, light: C.winLight, dark: C.winDeep, bevel: 2,
  });

  // title bar
  g.save();
  const tb = g.createLinearGradient(px, py, px + WINDOW.w, py);
  tb.addColorStop(0, C.winTitle0);
  tb.addColorStop(0.55, C.winTitle1);
  tb.addColorStop(1, C.winTitle2);
  g.fillStyle = tb;
  g.fillRect(px + 2, py + 2, WINDOW.w - 4, 22);
  // pixel sun icon in the title bar
  pixelSunset(g, px + 5, py + 6, 0.72);
  text(g, WINDOW.title, px + 23, py + 18, {
    font: '700 14px ' + FONT_MONO, fill: C.winText, align: 'left', baseline: 'alphabetic', alpha: 0.95,
  });
  // buttons
  for (let i = 0; i < 3; i++) {
    const bx = px + WINDOW.w - 18 - i * 17;
    bevelBox(g, bx, py + 5, 14, 13, {
      fill: C.winFace, light: C.winLight, dark: C.winDeep, bevel: 1,
    });
    g.save();
    g.strokeStyle = '#14141C';
    g.lineWidth = 1.2;
    g.beginPath();
    if (i === 0) {
      g.moveTo(bx + 3, py + 12);
      g.lineTo(bx + 10, py + 12);
    } else if (i === 1) {
      g.strokeRect(bx + 4, py + 8, 6, 6);
      g.moveTo(bx + 4, py + 8);
      g.lineTo(bx + 4, py + 8);
    } else {
      g.moveTo(bx + 4, py + 8);
      g.lineTo(bx + 10, py + 14);
      g.moveTo(bx + 10, py + 8);
      g.lineTo(bx + 4, py + 14);
    }
    g.stroke();
    g.restore();
  }
  g.restore();

  // client area
  bevelBox(g, px + 4, py + 26, WINDOW.w - 8, WINDOW.h - 30, {
    fill: C.winClient, light: C.winShadow, dark: C.winLight, bevel: 1,
  });
  // pixel icon
  g.save();
  g.fillStyle = '#FFFFFF';
  g.fillRect(px + 10, py + 34, 54, 42);
  g.strokeStyle = '#8E8E9A';
  g.lineWidth = 1;
  g.strokeRect(px + 10, py + 34, 54, 42);
  pixelSunset(g, px + 12, py + 36, 3.1);
  g.restore();

  // progress bar (sunken) + blocks
  const bx = px + 70;
  const by = py + 38;
  const bw = 134;
  const bh = 15;
  insetBox(g, bx, by, bw, bh, {fill: '#D8D6DE', light: C.winShadow, dark: C.winLight, bevel: 1});
  const slots = 16;
  const step = (bw - 4) / slots;
  const filled = Math.floor(prog * slots + 0.001);
  for (let i = 0; i < slots; i++) {
    const col = i < filled ? (i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.magenta : C.violet) : '#B9B7C2';
    g.save();
    g.globalAlpha = i < filled ? 0.95 : 0.45;
    g.fillStyle = col;
    g.fillRect(bx + 2 + i * step + 0.7, by + 2, Math.max(1, step - 2.2), bh - 4);
    g.restore();
  }
  // leading pixel cap
  if (filled < slots) {
    g.fillStyle = C.white;
    g.fillRect(bx + 2 + filled * step, by + 2, Math.max(1, step * 0.45), bh - 4);
  }

  // mini row of controls / pixel dust
  g.save();
  for (let i = 0; i < 7; i++) {
    g.globalAlpha = 0.35 + 0.15 * hashUnit(SEED.win, i, 1);
    g.fillStyle = i % 2 ? C.magenta : C.cyanDeep;
    g.fillRect(px + 72 + i * 13, py + 64, 6, 3);
  }
  g.restore();

  // hourglass cursor
  g.save();
  const hx = px + 190;
  const hy = py + 66;
  g.fillStyle = '#1A0A30';
  g.beginPath();
  g.moveTo(hx - 5, hy - 7);
  g.lineTo(hx + 5, hy - 7);
  g.lineTo(hx, hy);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(hx - 5, hy + 7);
  g.lineTo(hx + 5, hy + 7);
  g.lineTo(hx, hy);
  g.closePath();
  g.fill();
  g.fillStyle = C.cyanHot;
  g.fillRect(hx - 0.6, hy - 0.6, 1.2, 1.2);
  g.restore();

  // scanline texture over the client
  g.save();
  for (let i = 0; i < 5; i++) {
    g.globalAlpha = 0.04;
    g.fillStyle = C.winTitle0;
    g.fillRect(px + 6, py + 30 + i * 9, WINDOW.w - 12, 1);
  }
  g.restore();

  g.restore();

  // pixel cursor floating just outside the window
  const cx = px + WINDOW.w + 20 + 3 * Math.sin(t * 1.1);
  const cy = py + WINDOW.h - 6 + 2 * Math.sin(t * 1.4 + 0.7);
  g.save();
  g.fillStyle = C.black;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + 2, cy + 18);
  g.lineTo(cx + 6.4, cy + 13);
  g.lineTo(cx + 11, cy + 17);
  g.lineTo(cx + 14, cy + 14);
  g.closePath();
  g.fill();
  g.fillStyle = C.white;
  g.beginPath();
  g.moveTo(cx + 1.2, cy + 1);
  g.lineTo(cx + 2.6, cy + 14.5);
  g.lineTo(cx + 5.8, cy + 10.6);
  g.lineTo(cx + 10.2, cy + 14.6);
  g.lineTo(cx + 11.4, cy + 13.1);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba(C.cyan, 0.6);
  g.lineWidth = 0.7;
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Floating dust / tiny neon microbes
// ---------------------------------------------------------------------------
export function drawDust(g, ctx) {
  const t = localOf(ctx);
  for (let i = 0; i < 28; i++) {
    const baseX = hashUnit(SEED.dust, i, 1) * W;
    const speed = 5 + hashUnit(SEED.dust, i, 2) * 13;
    const phase = hashUnit(SEED.dust, i, 3) * 900;
    const y = 120 + ((phase + t * speed) % 760);
    const x = baseX + 7 * Math.sin(t * 0.6 + i * 1.3);
    const a = (0.08 + 0.2 * hashUnit(SEED.dust, i, 4)) * (0.5 + 0.5 * Math.sin(t * 1.8 + i));
    if (a <= 0.01) continue;
    if (i % 7 === 0) {
      star4(g, x, y, 1.6 + hashUnit(SEED.dust, i, 5) * 2.2, i % 2 ? C.cyanHot : C.magentaPale, a * 1.6);
    } else {
      g.save();
      g.globalAlpha = clamp01(a);
      g.fillStyle = i % 3 === 0 ? C.cyanHot : C.magentaPale;
      g.fillRect(x, y, 1.1, 1.1);
      g.restore();
    }
  }
}

export function drawProps(g, ctx) {
  drawRoad(g, ctx);
  drawPalms(g, ctx);
  drawBrokenColumn(g, ctx);
  drawStatue(g, ctx);
  drawWin95(g, ctx);
  drawDust(g, ctx);
  return 'S18/props';
}

export default {drawRoad, drawPalms, drawBrokenColumn, drawStatue, drawWin95, drawDust, drawProps};
