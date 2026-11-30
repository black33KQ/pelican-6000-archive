// Atmosphere and light: screen vignette, dust motes in the spot cones, the press
// flash bloom and the exposure lift. All pure functions of localT (+ camera).
import {BASE_SCALE, PITCH, VIEW_HEIGHT, VIEW_WIDTH} from '../../kit/constants.js';
import {C, L} from './palette.js';
import {flashAt} from './flash.js';
import {clamp01, hashRange, rgba, TAU} from './mathx.js';

const PANEL_LEFT = 21 * PITCH;

function cameraInfo(ctx) {
  if (!ctx) return null;
  const camX = Number.isFinite(ctx.cameraX) ? ctx.cameraX - PANEL_LEFT : NaN;
  const camY = Number.isFinite(ctx.cameraY) ? ctx.cameraY : NaN;
  const zoom = Number.isFinite(ctx.zoom) ? ctx.zoom : NaN;
  if (!Number.isFinite(camX) || !Number.isFinite(camY) || !Number.isFinite(zoom) || zoom <= 0.01) return null;
  const scale = BASE_SCALE * zoom;
  return {camX, camY, scale, inv: 1 / scale};
}

/** Screen-space vignette, converted to panel coordinates each frame. */
export function drawScreenVignette(g, ctx) {
  const cam = cameraInfo(ctx);
  if (!cam) return false;
  const w = VIEW_WIDTH * cam.inv;
  const h = VIEW_HEIGHT * cam.inv;
  const x0 = cam.camX - w / 2;
  const y0 = cam.camY - h / 2;
  g.save();
  // Corner darkening: two crossed linear gradients are cheaper than a radial and
  // read as a lens falloff at 1080p.
  const top = g.createLinearGradient(0, y0, 0, y0 + h * 0.24);
  top.addColorStop(0, 'rgba(3,4,4,0.42)');
  top.addColorStop(1, 'rgba(3,4,4,0)');
  g.fillStyle = top;
  g.fillRect(x0, y0, w, h * 0.24);
  const bottom = g.createLinearGradient(0, y0 + h * 0.72, 0, y0 + h);
  bottom.addColorStop(0, 'rgba(3,4,4,0)');
  bottom.addColorStop(1, 'rgba(3,4,4,0.5)');
  g.fillStyle = bottom;
  g.fillRect(x0, y0 + h * 0.72, w, h * 0.28);
  const left = g.createLinearGradient(x0, 0, x0 + w * 0.2, 0);
  left.addColorStop(0, 'rgba(3,4,4,0.36)');
  left.addColorStop(1, 'rgba(3,4,4,0)');
  g.fillStyle = left;
  g.fillRect(x0, y0, w * 0.2, h);
  const right = g.createLinearGradient(x0 + w * 0.8, 0, x0 + w, 0);
  right.addColorStop(0, 'rgba(3,4,4,0)');
  right.addColorStop(1, 'rgba(3,4,4,0.36)');
  g.fillStyle = right;
  g.fillRect(x0 + w * 0.8, y0, w * 0.2, h);
  g.restore();
  return true;
}

const MOTES = 86;

/** Tiny deterministic dust in the beams; brighter in a flash. */
export function drawDust(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const flash = flashAt(localT).i;
  const t = localT;
  g.save();
  for (let i = 0; i < MOTES; i++) {
    const x0 = hashRange(i, 101, 30, 2400);
    const y0 = hashRange(i, 211, 90, 830);
    const size = hashRange(i, 307, 0.7, 2.1);
    const drift = Math.sin(t * 0.55 + hashRange(i, 401, 0, TAU)) * 14;
    const rise = Math.sin(t * 0.23 + hashRange(i, 503, 0, TAU)) * 9;
    const x = x0 + drift;
    const y = y0 - rise;
    const base = hashRange(i, 601, 0.05, 0.22);
    const a = base * (0.45 + 0.8 * flash);
    if (a <= 0.008) continue;
    g.fillStyle = rgba(C.goldPale, a);
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    if (i % 9 === 0) {
      g.strokeStyle = rgba(C.goldPale, a * 0.55);
      g.lineWidth = 0.4;
      g.beginPath();
      g.moveTo(x - size * 2.2, y);
      g.lineTo(x + size * 2.2, y);
      g.stroke();
    }
  }
  g.restore();
}

/** The press flash: a warm physical bloom + a short exposure lift. */
export function drawFlash(g, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const f = flashAt(localT);
  if (f.i <= 0.002) return f;
  const I = clamp01(f.i);
  g.save();
  g.globalCompositeOperation = 'screen';
  const r = 400 * f.scale;
  const bloom = g.createRadialGradient(f.x, f.y, 6, f.x, f.y, r);
  bloom.addColorStop(0, rgba(C.flash, 0.92 * I));
  bloom.addColorStop(0.16, rgba(C.flash, 0.58 * I));
  bloom.addColorStop(0.46, rgba(C.warm, 0.16 * I));
  bloom.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = bloom;
  g.fillRect(f.x - r, f.y - r, r * 2, r * 2);

  // Small hot core + a restrained lens star.
  const core = g.createRadialGradient(f.x, f.y, 1, f.x, f.y, 40 * f.scale);
  core.addColorStop(0, rgba('#FFFFFF', 0.95 * I));
  core.addColorStop(0.5, rgba(C.flash, 0.38 * I));
  core.addColorStop(1, rgba(C.flash, 0));
  g.fillStyle = core;
  g.fillRect(f.x - 52, f.y - 52, 104, 104);

  g.strokeStyle = rgba(C.flash, 0.34 * I);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.22;
    const len = (62 + (i % 3) * 26) * f.scale;
    g.lineWidth = i % 2 === 0 ? 1.6 : 0.8;
    g.beginPath();
    g.moveTo(f.x + Math.cos(a) * 14, f.y + Math.sin(a) * 14);
    g.lineTo(f.x + Math.cos(a) * len, f.y + Math.sin(a) * len);
    g.stroke();
  }

  g.globalCompositeOperation = 'source-over';
  // Exposure lift: the whole room sees the strobe for two or three frames.
  g.fillStyle = rgba(C.flash, 0.085 * I);
  g.fillRect(0, 0, L.panelW, L.panelH);
  // Extra lift around the bay, where the light originates.
  const spill = g.createRadialGradient(f.x, f.y - 40, 20, f.x, f.y - 40, 520);
  spill.addColorStop(0, rgba(C.warm, 0.14 * I));
  spill.addColorStop(1, rgba(C.warm, 0));
  g.fillStyle = spill;
  g.fillRect(f.x - 520, f.y - 560, 1040, 1040);
  g.restore();
  return f;
}

export function flashInfo(localT) {
  return flashAt(localT);
}
