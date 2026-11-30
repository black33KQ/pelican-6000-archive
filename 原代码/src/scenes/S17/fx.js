// S17 · foreground: the composer shelf lip that pins the wheels, a few pixels
// of shook-loose dust, the 2003 arrow cursor and its click ripples.
import {C, GROUND, fillRect, rgba, strokeRect} from './palette.js';
import {cursorState, localOf, seamEnvelope, uiJolt} from './time.js';

/** 3-unit front lip at GROUND_Y; the tyres' contact reads as physical. */
export function drawShelfLip(g) {
  fillRect(g, 0, GROUND, 1500, 1, '#2B2B2B');
  fillRect(g, 0, GROUND + 1, 1500, 2, '#FFFFFF');
  fillRect(g, 0, GROUND + 3, 1500, 1, '#C4C0B7');
  fillRect(g, 0, GROUND + 4, 1500, 1, rgba('#000000', 0.22));
}

/** Pixel dust shaken loose from the chrome; clipped to the window above the shelf. */
export function drawShakeDust(g, localT, localX) {
  const jolt = uiJolt(localT, localX);
  if (jolt.force < 0.02) return;
  const t = Number.isFinite(localT) ? localT : 0;
  g.save();
  g.beginPath();
  g.rect(0, 44, 1500, 796);
  g.clip();
  for (let i = 0; i < 18; i++) {
    const fall = (t - 4.0) * (40 + (i % 5) * 9) + i * 17;
    const y = 90 + ((fall % 760) + 760) % 760;
    const x = 80 + ((i * 137 + Math.sin(t * 5 + i) * 9) % 1340);
    const a = jolt.force * (0.18 + (i % 3) * 0.07);
    if (a < 0.01) continue;
    fillRect(g, x, y, 3, 3, rgba('#5A5650', a));
    if (i % 4 === 0) fillRect(g, x + 3, y + 4, 2, 2, rgba('#8A8478', a * 0.8));
  }
  g.restore();
}

function arrowCursor(g, x, y, scale = 1) {
  const s = 2.2 * scale;
  // classic arrow silhouette
  const pts = [
    [0, 0], [0, 20], [5, 15], [9, 24], [13, 22], [9, 13], [16, 13],
  ];
  g.save();
  g.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * s * 0.72;
    const py = y + pts[i][1] * s * 0.72;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle = '#FFFFFF';
  g.fill();
  g.strokeStyle = '#111111';
  g.lineWidth = 1.6;
  g.stroke();
  // inner shadow on the right edge
  g.beginPath();
  g.moveTo(x + 11 * s * 0.72, y + 13 * s * 0.72);
  g.lineTo(x + 16 * s * 0.72, y + 13 * s * 0.72);
  g.lineTo(x + 9 * s * 0.72, y + 2 * s * 0.72);
  g.strokeStyle = 'rgba(0,0,0,0.3)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

export function drawCursor(g, localT, localX) {
  const c = cursorState(localT);
  if (!c.visible) return;
  // click ripple
  if (c.click > 0.05) {
    const r = 5 + c.click * 14;
    g.save();
    g.globalAlpha *= Math.min(1, c.click * 1.4);
    strokeRect(g, c.x - r, c.y - r, r * 2, r * 2, '#2F5F9E', 1.5);
    strokeRect(g, c.x - r * 0.55, c.y - r * 0.55, r * 1.1, r * 1.1, '#FFFFFF', 1);
    g.restore();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5 + 0.4;
      const px = c.x + Math.cos(a) * (r + 4);
      const py = c.y + Math.sin(a) * (r + 4);
      fillRect(g, px, py, 3, 3, rgba('#2F5F9E', c.click * 0.8));
    }
  }
  arrowCursor(g, c.x - 5, c.y - 2, 1);
}

/** Faint global CRT lines on the composition (not in the preview HUD). */
export function drawScreenScan(g) {
  g.save();
  g.globalAlpha *= 0.035;
  g.fillStyle = '#000000';
  for (let y = 0; y < 1000; y += 4) g.fillRect(0, y, 1500, 1);
  g.restore();
}

export default drawCursor;
