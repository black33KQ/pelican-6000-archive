// Small pure geometry / easing helpers for S15. No state, no randomness.
export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod1 = (v) => ((v % 1) + 1) % 1;

export function smoothstep(x) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export function smootherstep(x) {
  const t = clamp01(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(x) {
  const t = 1 - clamp01(x);
  return 1 - t * t * t;
}

export function easeInCubic(x) {
  const t = clamp01(x);
  return t * t * t;
}

export function easeInOutCubic(x) {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** A 0->1->0 window with smooth shoulders. Zero outside [a,b]. */
export function window01(x, a, b, edge = 0.25) {
  if (!(b > a)) return 0;
  const w = Math.min(edge, (b - a) * 0.5);
  const up = smoothstep((x - a) / w);
  const down = 1 - smoothstep((x - (b - w)) / w);
  return clamp01(Math.min(up, down));
}

/** A 0->1 plateau that can be asymmetric: rise before a, fall after b. */
export function plateau(x, a, b, rise = 0.3, fall = 0.3) {
  const up = smoothstep((x - (a - rise)) / rise);
  const down = 1 - smoothstep((x - b) / fall);
  return clamp01(Math.min(up, down));
}

/** Strong single-beat bump: 0 at a and b, 1 at the midpoint. */
export function bump(x, a, b) {
  const u = clamp01((x - a) / (b - a));
  return Math.sin(Math.PI * u);
}

export function polyCircle(cx, cy, r, n = 48, a0 = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * TAU;
    out.push({x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r});
  }
  return out;
}

export function polyEllipse(cx, cy, rx, ry, rot = 0, n = 48) {
  const out = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push({x: cx + x * c - y * s, y: cy + x * s + y * c});
  }
  return out;
}

export function quadPoints(a, b, c, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * b.x + t * t * c.x,
      y: u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    });
  }
  return out;
}

export function cubicPoints(a, b, c, d, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    });
  }
  return out;
}

export function closed(points) {
  if (!points || points.length < 2) return points || [];
  const a = points[0];
  const b = points[points.length - 1];
  if (Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9) return points;
  return [...points, {x: a.x, y: a.y}];
}

export function centroid(points) {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  const n = Math.max(1, points.length);
  return {x: x / n, y: y / n};
}

export function scalePoly(points, c, k) {
  return points.map((p) => ({x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k}));
}

/** Offset a centreline by half-widths into a left/right ribbon. */
export function ribbon(points, widths) {
  const left = [];
  const right = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = (widths[Math.min(widths.length - 1, i)] ?? widths[0] ?? 10) * 0.5;
    left.push({x: points[i].x - dy * w, y: points[i].y + dx * w});
    right.push({x: points[i].x + dy * w, y: points[i].y - dx * w});
  }
  return {left, right};
}

/** Unwrap an angle sequence so a contour keeps a continuous parameter. */
export function unwrapAngles(points, cx, cy) {
  const out = [];
  let prev = null;
  let acc = 0;
  for (const p of points) {
    const a = Math.atan2(p.y - cy, p.x - cx);
    if (prev === null) {
      acc = a;
    } else {
      let d = a - prev;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      acc += d;
    }
    prev = a;
    out.push(acc);
  }
  return out;
}

/** Point on a 3:2 (or any) Lissajous. */
export function lissajous(cx, cy, ax, ay, a, b, phase, xphase = 0, t) {
  return {
    x: cx + ax * Math.sin(a * t + phase + xphase),
    y: cy + ay * Math.sin(b * t + phase * 0.73 + 0.6),
  };
}
