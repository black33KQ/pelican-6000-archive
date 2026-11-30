// S18 · backdrop: dusk sky, banded sun, low-poly ridges and the perspective grid.
//
// The grid is strictly a backdrop: it ends at ROAD_TOP (836) and the riding road
// is a horizontal band below it. See brief/scenes/S18-design.md §1/§2 and the
// promptkit rule 02 §7 X9 (a perspective floor may never become the road).
import {
  W, H, HORIZON, ROAD_TOP, SUN, C, SEED, TAU,
  clamp, clamp01, lerp, smoothstep01, hashUnit, rgba, mix, skyColorAt, skyGradient,
} from './palette.js';
import {
  tracePoly, solidPoly, line, neonLine, radialGlow, star4, text,
} from './draw.js';
import {localOf, glitchAt, gridPhase, starTwinkle, sunPulse} from './motion.js';

const STARS = (() => {
  const out = [];
  for (let i = 0; i < 62; i++) {
    out.push({
      x: hashUnit(SEED.stars, i, 1) * W,
      y: 22 + hashUnit(SEED.stars, i, 2) * 392,
      r: 0.55 + hashUnit(SEED.stars, i, 3) * 1.9,
      big: hashUnit(SEED.stars, i, 4) > 0.82,
      phase: hashUnit(SEED.stars, i, 5) * TAU,
    });
  }
  return out;
})();

const CLOUDS = (() => {
  const out = [];
  for (let i = 0; i < 7; i++) {
    out.push({
      x: -80 + hashUnit(SEED.cloud, i, 1) * (W + 160),
      y: 500 + hashUnit(SEED.cloud, i, 2) * 150,
      w: 260 + hashUnit(SEED.cloud, i, 3) * 620,
      h: 18 + hashUnit(SEED.cloud, i, 4) * 42,
      a: 0.035 + hashUnit(SEED.cloud, i, 5) * 0.075,
      cyan: hashUnit(SEED.cloud, i, 6) > 0.72,
    });
  }
  return out;
})();

// Hand-placed low-poly ridges. Coordinates are panel-local; the polygons are
// closed to the bottom of the sky and then covered by the grid floor.
const RIDGE_FAR = Object.freeze([
  [-40, 700], [30, 676], [82, 690], [140, 650], [200, 682], [282, 662], [352, 690],
  [432, 658], [520, 686], [610, 668], [700, 692], [782, 660], [862, 686], [950, 650],
  [1030, 684], [1122, 662], [1210, 690], [1300, 660], [1382, 686], [1450, 662], [1540, 700],
]);
const RIDGE_NEAR = Object.freeze([
  [-40, 700], [58, 692], [148, 676], [240, 700], [330, 688], [420, 704], [520, 680],
  [610, 702], [700, 690], [800, 706], [900, 684], [1000, 702], [1100, 688], [1200, 706],
  [1300, 690], [1400, 704], [1540, 700],
]);

function ridgePoly(ridge, bottom) {
  const pts = ridge.map(([x, y]) => ({x, y}));
  pts.push({x: ridge[ridge.length - 1][0], y: bottom});
  pts.push({x: ridge[0][0], y: bottom});
  return pts;
}

export function drawSky(g, ctx) {
  const t = localOf(ctx);
  // 1) base gradient
  g.save();
  g.fillStyle = skyGradient(g, 0, HORIZON + 4);
  g.fillRect(-8, -8, W + 16, HORIZON + 20);
  g.restore();

  // 2) slow horizontal banding: the "gradient was recorded on tape" texture.
  g.save();
  for (let i = 0; i < 78; i++) {
    const y = (i / 78) * HORIZON;
    const h = 3 + (i % 5) * 1.2;
    const hot = hashUnit(SEED.cloud, i, 21);
    const a = 0.008 + hot * 0.016;
    g.fillStyle = hot > 0.55 ? rgba(C.magentaHot, a) : rgba(C.skyDeep, a * 1.7);
    g.fillRect(-8, y, W + 16, h);
  }
  g.restore();

  // 3) cloud haze bands, low alpha, behind the sun
  for (const c of CLOUDS) {
    g.save();
    const grad = g.createLinearGradient(c.x - c.w, c.y, c.x + c.w, c.y);
    const col = c.cyan ? C.cyan : C.magentaHot;
    grad.addColorStop(0, rgba(col, 0));
    grad.addColorStop(0.3, rgba(col, c.a));
    grad.addColorStop(0.7, rgba(col, c.a * 0.8));
    grad.addColorStop(1, rgba(col, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(c.x, c.y, c.w * 0.5, c.h, 0, 0, TAU);
    g.fill();
    g.restore();
  }

  // 4) stars (behind the sun, above the ridge)
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const tw = starTwinkle(i, t);
    const a = (0.16 + 0.72 * tw) * (1 - smoothstep01((s.y - 300) / 130));
    if (a <= 0.01) continue;
    if (s.big) star4(g, s.x, s.y, s.r * 2.6, C.cyanHot, a, s.phase);
    else {
      g.save();
      g.globalAlpha = clamp01(a);
      g.fillStyle = i % 5 === 0 ? C.magentaPale : C.white;
      g.beginPath();
      g.arc(s.x, s.y, Math.max(0.3, s.r * 0.72), 0, TAU);
      g.fill();
      g.restore();
    }
  }

  // 5) a very faint milky band, just to keep the upper sky from reading flat.
  g.save();
  const band = g.createLinearGradient(0, 90, 0, 380);
  band.addColorStop(0, rgba(C.violet, 0));
  band.addColorStop(0.45, rgba(C.violet, 0.05));
  band.addColorStop(1, rgba(C.magenta, 0));
  g.fillStyle = band;
  g.beginPath();
  g.moveTo(-40, 345);
  g.bezierCurveTo(360, 260, 760, 130, 1540, 105);
  g.lineTo(1540, 175);
  g.bezierCurveTo(760, 195, 380, 320, -40, 408);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawSun(g, ctx) {
  const t = localOf(ctx);
  const glitch = glitchAt(t);
  const pulse = sunPulse(t);
  const cx = SUN.x;
  const cy = SUN.y + 3.5 * Math.sin(t * 0.22);
  const r = SUN.r;

  // outer bloom
  radialGlow(g, cx, cy, r * 0.72, r * 1.72, C.sunLow, 0.26 + 0.05 * pulse);
  radialGlow(g, cx, cy, r * 0.2, r * 1.05, C.sunTop, 0.15);

  // disc
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.clip();
  const grad = g.createLinearGradient(0, cy - r, 0, cy + r);
  grad.addColorStop(0, C.sunTop);
  grad.addColorStop(0.34, '#FFD05A');
  grad.addColorStop(0.6, C.sunMid);
  grad.addColorStop(0.82, C.sunLow);
  grad.addColorStop(1, C.sunDeep);
  g.fillStyle = grad;
  g.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);

  // Banded slits: sky colour sampled from the same gradient stops, so the
  // gaps read as sky rather than as a hard-coded stripe colour.
  for (let i = 0; i < 8; i++) {
    const u = 0.12 + i * 0.105;
    const sy = cy - r + u * r * 2;
    const sh = 1.6 + i * 2.5 + (i === 7 ? 4 : 0);
    const dx = glitch * 2.4 * (i % 2 === 0 ? 1 : -1);
    g.fillStyle = skyColorAt(sy + sh * 0.5);
    g.fillRect(cx - r - 10 + dx, sy, r * 2 + 20, sh);
    // a thin warm lip under each band keeps the stripes from looking cut out
    g.fillStyle = rgba(C.sunTop, 0.22);
    g.fillRect(cx - r + 2 + dx, sy + sh, r * 2 - 4, 0.9);
  }

  // lower-left cyan haze and a hot vertical sheen
  const sheen = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sheen.addColorStop(0, rgba(C.cyanHot, 0.16));
  sheen.addColorStop(0.38, rgba(C.white, 0.05));
  sheen.addColorStop(0.62, rgba(C.magentaPale, 0.08));
  sheen.addColorStop(1, rgba(C.magenta, 0.13));
  g.fillStyle = sheen;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.restore();

  // rim + chromatic split
  g.save();
  g.globalAlpha = 0.55;
  g.strokeStyle = rgba(C.magentaHot, 0.7);
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, r + 1.4, 0, TAU);
  g.stroke();
  g.globalAlpha = 0.35;
  g.strokeStyle = rgba(C.cyan, 0.75);
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(cx - 2.5, cy + 1, r + 3.3, Math.PI * 0.52, Math.PI * 1.38);
  g.stroke();
  g.globalAlpha = 0.28;
  g.strokeStyle = rgba(C.sunTop, 0.8);
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx + 2.4, cy - 0.6, r + 3.8, Math.PI * 1.64, Math.PI * 2.42);
  g.stroke();
  g.restore();

  // a very small sparkle at the top-left limb
  star4(g, cx - r * 0.64, cy - r * 0.62, 4.6 + 1.5 * pulse, C.white, 0.55);
}

function drawRidge(g, ridge, bottom, opts) {
  const pts = ridgePoly(ridge, bottom);
  g.save();
  const grad = g.createLinearGradient(0, opts.top, 0, bottom);
  grad.addColorStop(0, opts.topColor);
  grad.addColorStop(1, opts.bottomColor);
  tracePoly(g, pts, true);
  g.fillStyle = grad;
  g.fill();
  g.restore();

  // faceted planes
  if (opts.facets) {
    for (let i = 1; i < ridge.length - 1; i += 2) {
      const [x, y] = ridge[i];
      const [nx] = ridge[Math.min(ridge.length - 1, i + 1)];
      const left = ridge[i - 1][0];
      const mid = (left + nx) / 2;
      const w = Math.min(90, Math.abs(nx - left) * 0.52);
      g.save();
      g.globalAlpha = 0.14;
      g.fillStyle = opts.facetColor;
      g.beginPath();
      g.moveTo(x, y + 2);
      g.lineTo(mid - w * 0.34, y + 42);
      g.lineTo(mid + w * 0.32, y + 66);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  // neon ridge line
  g.save();
  g.globalAlpha = 0.72;
  g.strokeStyle = opts.rim;
  g.lineWidth = opts.rimWidth;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(ridge[0][0], ridge[0][1]);
  for (let i = 1; i < ridge.length; i++) g.lineTo(ridge[i][0], ridge[i][1]);
  g.stroke();
  g.restore();
}

export function drawMountains(g, ctx) {
  // far range: cool violet planes with a cyan rim
  drawRidge(g, RIDGE_FAR, 760, {
    top: 620, topColor: '#3A1160', bottomColor: C.mountain0,
    facets: true, facetColor: '#6C2384',
    rim: rgba(C.cyan, 0.42), rimWidth: 1.0,
  });
  // near range: darker, magenta rim
  drawRidge(g, RIDGE_NEAR, 790, {
    top: 660, topColor: '#240A42', bottomColor: C.mountain1,
    facets: true, facetColor: '#511A70',
    rim: rgba(C.magenta, 0.38), rimWidth: 1.2,
  });

  // horizon fog + line
  g.save();
  const fog = g.createLinearGradient(0, HORIZON - 60, 0, HORIZON + 12);
  fog.addColorStop(0, rgba(C.magenta, 0));
  fog.addColorStop(0.62, rgba(C.magentaHot, 0.14));
  fog.addColorStop(1, rgba(C.cyan, 0.05));
  g.fillStyle = fog;
  g.fillRect(-20, HORIZON - 60, W + 40, 72);
  g.restore();
  line(g, {x: -20, y: HORIZON}, {x: W + 20, y: HORIZON}, rgba(C.cyan, 0.4), 1.2, 0.8);
  line(g, {x: -20, y: HORIZON + 2}, {x: W + 20, y: HORIZON + 2}, rgba(C.magenta, 0.28), 2.8, 0.55);
}

export function drawGrid(g, ctx) {
  const t = localOf(ctx);
  const glitch = glitchAt(t);
  const phase = gridPhase(t);
  const top = HORIZON;
  const bottom = ROAD_TOP + 4;
  const vpx = 770;

  g.save();
  g.beginPath();
  g.rect(-24, top, W + 48, bottom - top);
  g.clip();

  // floor gradient
  const floor = g.createLinearGradient(0, top, 0, bottom);
  floor.addColorStop(0, '#3A0F5B');
  floor.addColorStop(0.3, '#240943');
  floor.addColorStop(0.7, '#12052A');
  floor.addColorStop(1, '#0A0318');
  g.fillStyle = floor;
  g.fillRect(-24, top, W + 48, bottom - top);

  // sun reflection column on the floor
  const refl = g.createLinearGradient(0, top, 0, bottom);
  refl.addColorStop(0, rgba(C.magentaHot, 0.2));
  refl.addColorStop(0.5, rgba(C.magenta, 0.1));
  refl.addColorStop(1, rgba(C.magenta, 0));
  g.fillStyle = refl;
  g.beginPath();
  g.moveTo(vpx - 16, top);
  g.lineTo(vpx + 16, top);
  g.lineTo(vpx + 118, bottom);
  g.lineTo(vpx - 118, bottom);
  g.closePath();
  g.fill();

  // depth lines (radials from the vanishing point)
  for (let k = -16; k <= 16; k++) {
    const bx = vpx + k * 62 + (k % 3 === 0 ? glitch * 1.6 : 0);
    const a = 0.14 + 0.24 * (1 - Math.abs(k) / 18);
    const col = k % 4 === 0 ? C.cyan : C.magenta;
    line(g, {x: vpx, y: top}, {x: bx, y: bottom + 10}, rgba(col, a), k % 4 === 0 ? 1.1 : 0.9, 1);
    if (k % 4 === 0) {
      g.save();
      g.globalAlpha = 0.06;
      g.strokeStyle = col;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(vpx, top);
      g.lineTo(bx, bottom + 10);
      g.stroke();
      g.restore();
    }
  }

  // width lines: perspective spacing with a slow crawl toward the viewer
  for (let i = 0; i < 14; i++) {
    const u = (i + phase) / 14;
    const y = top + (bottom - top) * Math.pow(u, 2.05);
    const a = 0.05 + 0.4 * u;
    const col = i % 3 === 0 ? C.cyan : C.magentaHot;
    line(g, {x: -24, y}, {x: W + 24, y}, rgba(col, a), 0.6 + 1.3 * u, 1);
    if (i > 10) {
      g.save();
      g.globalAlpha = 0.08;
      g.strokeStyle = col;
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(-24, y);
      g.lineTo(W + 24, y);
      g.stroke();
      g.restore();
    }
  }

  // sparse cyan intersections near the viewer
  for (let i = 0; i < 14; i++) {
    const k = Math.floor(hashUnit(SEED.grid, i, 1) * 33) - 16;
    const u = 0.62 + hashUnit(SEED.grid, i, 2) * 0.36;
    const y = top + (bottom - top) * Math.pow(u, 2.05);
    const bx = vpx + k * 62;
    const x = vpx + (bx - vpx) * u;
    const a = 0.12 + 0.2 * hashUnit(SEED.grid, i, 3);
    star4(g, x, y, 1.4 + hashUnit(SEED.grid, i, 4) * 1.6, C.cyanHot, a);
  }

  // horizon glow on the floor
  const hz = g.createLinearGradient(0, top, 0, top + 46);
  hz.addColorStop(0, rgba(C.cyanHot, 0.22));
  hz.addColorStop(1, rgba(C.cyan, 0));
  g.fillStyle = hz;
  g.fillRect(-24, top, W + 48, 48);
  g.restore();
}

export function drawBackdrop(g, ctx) {
  drawSky(g, ctx);
  drawSun(g, ctx);
  drawMountains(g, ctx);
  drawGrid(g, ctx);
  return 'S18/backdrop';
}

export default {drawSky, drawSun, drawMountains, drawGrid, drawBackdrop};
