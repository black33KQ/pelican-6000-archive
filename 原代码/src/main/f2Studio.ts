// F2 preview studio frame (backdrop + floor + contact shadow + framing maths).
// Deliberately NOT part of src/rig: the rig never draws its own stage.
import {TAU} from '../rig/mathx.js';
import {withAlpha} from '../rig/draw/primitives.js';

export const STUDIO = Object.freeze({
  width: 1920,
  height: 1080,
  groundY: 896,
  scale: 2.0,
  focus: {x: 6, y: -178},
});

/** Screen transform for the rig: rig units -> device pixels. */
export function applyRigTransform(g, {scale = STUDIO.scale, focus = STUDIO.focus, cx = 960, cy = 540} = {}) {
  g.translate(cx, cy);
  g.scale(scale, scale);
  g.translate(-focus.x, -focus.y);
}

export function rigToScreen(p, opts = {}) {
  const {scale = STUDIO.scale, focus = STUDIO.focus, cx = 960, cy = 540} = opts;
  return {x: cx + (p.x - focus.x) * scale, y: cy + (p.y - focus.y) * scale};
}

/**
 * Studio backdrop drawn in device pixels (call before applyRigTransform).
 * dist drives the floor ticks so the ground truly scrolls with the wheels.
 */
export function drawStudioFrame(g, {dist = 0, scale = STUDIO.scale, groundY = STUDIO.groundY, originX = 960, tag = null} = {}) {
  const W = STUDIO.width;
  const H = STUDIO.height;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#E6DFD2');
  bg.addColorStop(0.62, '#DCD4C5');
  bg.addColorStop(1, '#CCC3B2');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Soft key light behind the rider.
  const glow = g.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.42, 760);
  glow.addColorStop(0, 'rgba(255,253,246,0.9)');
  glow.addColorStop(1, 'rgba(255,253,246,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Floor.
  const floor = g.createLinearGradient(0, groundY - 4, 0, H);
  floor.addColorStop(0, 'rgba(209,197,179,0.55)');
  floor.addColorStop(1, 'rgba(196,183,164,0.15)');
  g.fillStyle = floor;
  g.fillRect(0, groundY - 1, W, H - groundY + 1);

  g.strokeStyle = 'rgba(150,136,116,0.55)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, groundY);
  g.lineTo(W, groundY);
  g.stroke();

  // Scrolling floor ticks (world anchored, so they scroll exactly with dist).
  const unit = 20;
  const offset = ((dist % unit) + unit) % unit;
  const px = scale * unit;
  g.save();
  g.strokeStyle = 'rgba(146,132,112,0.42)';
  g.lineWidth = 1.4;
  for (let x = originX - offset * scale; x < W + px; x += px) {
    const major = Math.round((x - originX + offset * scale) / px) % 5 === 0;
    g.beginPath();
    g.moveTo(x, groundY + 4);
    g.lineTo(x, groundY + (major ? 20 : 12));
    g.stroke();
  }
  g.restore();

  // Contact shadow under the bike.
  g.save();
  const sh = g.createRadialGradient(originX + 6 * scale, groundY + 2, 10, originX + 6 * scale, groundY + 2, 210 * scale * 0.55);
  sh.addColorStop(0, 'rgba(96,83,66,0.30)');
  sh.addColorStop(0.55, 'rgba(96,83,66,0.12)');
  sh.addColorStop(1, 'rgba(96,83,66,0)');
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(originX + 6 * scale, groundY + 3, 210 * scale * 0.62, 15 * scale * 0.62, 0, 0, TAU);
  g.fill();
  g.restore();

  // Vignette.
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(90,76,58,0)');
  vig.addColorStop(1, 'rgba(90,76,58,0.16)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  if (tag) {
    g.save();
    g.font = '600 22px Consolas, "Cascadia Mono", monospace';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(90,76,58,0.72)';
    g.fillText(tag, 40, H - 34);
    g.font = '500 16px "Microsoft YaHei", sans-serif';
    g.fillStyle = 'rgba(90,76,58,0.5)';
    g.fillText('F2 PELICAN RIG · 1920×1080 · 60 fps', 40, H - 12);
    g.restore();
  }
}

/** Soft grounding shadow directly under each tyre (drawn in rig space). */
export function drawWheelShadows(g, pose, alpha = 0.18) {
  const b = pose.bike;
  for (const w of [b.rearWheel, b.frontWheel]) {
    const ground = b.rearWheel.y + b.rearWheel.r;
    g.save();
    const grd = g.createRadialGradient(w.x, ground, 1, w.x, ground, 26);
    grd.addColorStop(0, withAlpha('#4A3F31', alpha));
    grd.addColorStop(1, withAlpha('#4A3F31', 0));
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(w.x, ground, 26, 5.2, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}
