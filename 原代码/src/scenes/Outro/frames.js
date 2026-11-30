// The twenty framed answers. Real snapshots come from ctx.getPanelSnapshot()
// (stage-injected for the Outro only); under the Node mock the same cells fall
// back to deterministic vector cards, so the tests never need a browser.
import {C, F, FALLBACK_PALETTES, L, WALL_FRAMES} from './palette.js';
import {
  clamp01, drawTracked, hash01, lerp, mixHex, rgba, smoothstep01, TAU,
} from './mathx.js';

// 480x320 covers the largest on-screen card (222 u * 1.9 zoom ≈ 421 px) with
// headroom while keeping twenty offscreen canvases cheap (~12 MB per page).
const SNAP_W = L.snapshotW;
const SNAP_H = L.snapshotH;

/** Ask the stage for a cached 480x320 render of slot, or null under Node. */
function getSnapshot(ctx, slot) {
  if (!ctx || typeof ctx.getPanelSnapshot !== 'function') return null;
  try {
    const canvas = ctx.getPanelSnapshot(slot, SNAP_W, SNAP_H);
    return canvas ?? null;
  } catch {
    return null;
  }
}

function frameShadow(g, x, y, w, h) {
  g.save();
  const sh = g.createLinearGradient(x, y + h, x + w, y + h + 18);
  sh.addColorStop(0, rgba('#000000', 0.5));
  sh.addColorStop(1, rgba('#000000', 0));
  g.fillStyle = sh;
  g.fillRect(x + 4, y + h - 2, w - 4, 18);
  g.fillStyle = rgba('#000000', 0.34);
  g.fillRect(x + 6, y + 7, w, h);
  g.fillStyle = rgba('#000000', 0.18);
  g.fillRect(x + 10, y + 11, w, h);
  g.restore();
}

function giltFrame(g, x, y, w, h) {
  g.save();
  // Outer dark wood rail.
  g.fillStyle = C.frameWood;
  g.fillRect(x, y, w, h);
  const rail = g.createLinearGradient(0, y, 0, y + 9);
  rail.addColorStop(0, C.frameGoldHi);
  rail.addColorStop(0.5, C.frameGold);
  rail.addColorStop(1, C.frameGoldDeep);
  g.fillStyle = rail;
  g.fillRect(x, y, w, 4.4);
  g.fillRect(x, y + h - 4.4, w, 4.4);
  g.fillRect(x, y, 4.4, h);
  g.fillRect(x + w - 4.4, y, 4.4, h);
  // Inner bevel.
  g.strokeStyle = rgba(C.frameGoldHi, 0.75);
  g.lineWidth = 1.1;
  g.strokeRect(x + 5.4, y + 5.4, w - 10.8, h - 10.8);
  g.strokeStyle = rgba('#000000', 0.55);
  g.lineWidth = 1.3;
  g.strokeRect(x + 8.6, y + 8.6, w - 17.2, h - 17.2);
  // Mat.
  const mat = g.createLinearGradient(0, y + 9, 0, y + h - 9);
  mat.addColorStop(0, C.mat);
  mat.addColorStop(0.55, C.matShade);
  mat.addColorStop(1, C.matDeep);
  g.fillStyle = mat;
  g.fillRect(x + 9.8, y + 9.8, w - 19.6, h - 19.6);
  g.strokeStyle = rgba('#7A6A4E', 0.55);
  g.lineWidth = 0.9;
  g.strokeRect(x + 13.2, y + 13.2, w - 26.4, h - 26.4);
  // Brass corner studs.
  g.fillStyle = rgba(C.goldHi, 0.7);
  for (const [sx, sy] of [
    [x + 2.6, y + 2.6],
    [x + w - 2.6, y + 2.6],
    [x + 2.6, y + h - 2.6],
    [x + w - 2.6, y + h - 2.6],
  ]) {
    g.beginPath();
    g.arc(sx, sy, 1.5, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** Deterministic pencil-card fallback (Node mock / missing snapshot). */
function fallbackCard(g, ctx, frame) {
  const x = frame.innerX;
  const y = frame.innerY;
  const w = L.innerW;
  const h = L.innerH;
  const slot = frame.slot;
  const pal = FALLBACK_PALETTES[(slot - 1) % FALLBACK_PALETTES.length];
  const r1 = hash01(slot, 11);
  const r2 = hash01(slot, 23);
  const r3 = hash01(slot, 37);
  g.save();
  // Paper toned to the era, then three decisive shapes.
  const bg = g.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, mixHex(pal.paper, '#FFFFFF', 0.18));
  bg.addColorStop(1, mixHex(pal.paper, '#000000', 0.12));
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  g.fillStyle = rgba(pal.accent, 0.22 + 0.2 * r1);
  g.beginPath();
  g.arc(x + w * (0.24 + 0.5 * r2), y + h * (0.3 + 0.2 * r1), h * (0.16 + 0.16 * r3), 0, TAU);
  g.fill();
  g.fillStyle = rgba(pal.ink, 0.16);
  g.beginPath();
  g.moveTo(x, y + h * (0.72 + 0.12 * r1));
  g.lineTo(x + w * (0.36 + 0.2 * r3), y + h * (0.42 + 0.1 * r2));
  g.lineTo(x + w, y + h * (0.78 + 0.08 * r2));
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.fill();
  g.fillStyle = rgba(pal.ink, 0.8);
  g.fillRect(x, y + h * 0.86, w, 1.6);
  // A tiny side-view pelican + two wheels: placeholder language, clearly not a logo.
  const cx = x + w * (0.38 + 0.24 * r3);
  const gy = y + h * 0.86;
  g.lineWidth = 1.4;
  g.strokeStyle = rgba(pal.ink, 0.85);
  g.beginPath();
  g.arc(cx - 13, gy - 7, 6.2, 0, TAU);
  g.moveTo(cx + 15, gy - 7);
  g.arc(cx + 3, gy - 7, 6.2, 0, TAU);
  g.stroke();
  g.fillStyle = rgba(pal.ink, 0.85);
  g.beginPath();
  g.ellipse(cx - 1, gy - 18, 9, 6.2, -0.25, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(cx + 5, gy - 23);
  g.lineTo(cx + 19, gy - 20.5);
  g.lineTo(cx + 6, gy - 17.5);
  g.closePath();
  g.fill();
  g.fillStyle = rgba(C.mat, 0.92);
  drawTracked(g, String(slot).padStart(2, '0'), x + w - 7, y + h - 7, {
    font: '600 10px ' + F.sans,
    fill: rgba(pal.ink, 0.6),
    align: 'right',
    tracking: 0.6,
  });
  g.restore();
}

function drawArtwork(g, ctx, frame) {
  const snap = getSnapshot(ctx, frame.slot);
  const x = frame.innerX;
  const y = frame.innerY;
  const w = L.innerW;
  const h = L.innerH;
  if (snap && typeof g.drawImage === 'function') {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(snap, x, y, w, h);
    // Warm varnish + a soft glass reflection.
    g.fillStyle = rgba(C.gold, 0.055);
    g.fillRect(x, y, w, h);
    const glass = g.createLinearGradient(x, y, x + w, y + h);
    glass.addColorStop(0, rgba('#FFFFFF', 0.09));
    glass.addColorStop(0.32, rgba('#FFFFFF', 0.02));
    glass.addColorStop(0.5, rgba('#FFFFFF', 0));
    glass.addColorStop(1, rgba('#FFFFFF', 0.05));
    g.fillStyle = glass;
    g.fillRect(x, y, w, h);
    // Inner seat shadow so the picture sits *inside* the mat.
    const seat = g.createLinearGradient(x, y, x, y + 10);
    seat.addColorStop(0, rgba('#000000', 0.32));
    seat.addColorStop(1, rgba('#000000', 0));
    g.fillStyle = seat;
    g.fillRect(x, y, w, 10);
    g.restore();
    return;
  }
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  fallbackCard(g, ctx, frame);
  g.restore();
}

/** A specular band travelling across the wall (165.4 s -> 169 s). */
function scanLight(localT) {
  const t = Number.isFinite(localT) ? localT : 0;
  const u = smoothstep01((t - 0.35) / 3.4);
  if (t < 0.35 || t > 3.9) return {x: null, a: 0};
  return {x: lerp(10, 1780, u), a: Math.sin(Math.PI * clamp01((t - 0.35) / 3.55))};
}

export function drawFrames(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const scan = scanLight(localT);
  for (const frame of WALL_FRAMES) {
    frameShadow(g, frame.x, frame.y, frame.w, frame.h);
    giltFrame(g, frame.x, frame.y, frame.w, frame.h);
    drawArtwork(g, ctx, frame);
    if (scan.x !== null) {
      const cx = frame.x + frame.w / 2;
      const d = Math.abs(cx - scan.x);
      const glint = Math.exp(-(d * d) / (2 * 150 * 150)) * 0.2 * scan.a;
      if (glint > 0.002) {
        g.save();
        g.globalCompositeOperation = 'screen';
        g.fillStyle = rgba(C.goldPale, glint);
        g.fillRect(frame.x + 10, frame.y + 10, frame.w - 20, frame.h - 20);
        g.restore();
      }
    }
  }
  // A soft top shadow from the picture rail onto the wall of frames.
  g.save();
  const topShade = g.createLinearGradient(0, 92, 0, 150);
  topShade.addColorStop(0, rgba('#000000', 0.22));
  topShade.addColorStop(1, rgba('#000000', 0));
  g.fillStyle = topShade;
  g.fillRect(0, 92, L.panelW, 58);
  g.restore();
  return null;
}

export function framesMeta() {
  return {
    count: WALL_FRAMES.length,
    first: WALL_FRAMES[0],
    last: WALL_FRAMES[WALL_FRAMES.length - 1],
    snapshot: [SNAP_W, SNAP_H],
  };
}
