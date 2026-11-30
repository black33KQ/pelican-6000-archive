// Vector-editing overlay: selection box, node handles, dimension guides,
// code-to-rider data link, part highlight and the compile pulse. Drawn after the
// rider layer so it floats above the artwork, but it is always multiplied by the
// seam envelope and never hides the rider itself.
import {C, withAlpha} from './palette.js';
import {bezierPoint, clamp, clamp01, easeOutCubic, edgeEnvelope, fract, hash01, TAU} from './mathx.js';
import {
  arc, bbox, circle, drawCheck, fillPts, line, linearGrad,
  radialGrad, roundRectPath, strokePts,
} from './draw.js';
import {anchorFor, compileFlash, overlayWeight, sourceFor, targetAt} from './motion.js';

function posePoints(pose) {
  const p = pose.pelican;
  const b = pose.bike;
  const pts = [];
  const push = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const q of arr) if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) pts.push(q);
  };
  push(p.body?.smooth);
  push(p.headDetail?.smooth);
  push(p.beakDetail?.topOutline);
  push(p.beakDetail?.pouch?.outline);
  push(p.wingNear?.outline);
  push(p.wingFar?.outline);
  push(p.legNear?.foot?.outline);
  push(p.legFar?.foot?.outline);
  for (const f of p.tail?.feathers ?? []) push([f.tip]);
  for (const w of [b.rearWheel, b.frontWheel]) {
    if (w) {
      pts.push({x: w.x - w.r, y: w.y - w.r}, {x: w.x + w.r, y: w.y - w.r});
      pts.push({x: w.x - w.r, y: w.y + w.r}, {x: w.x + w.r, y: w.y + w.r});
    }
  }
  return pts;
}

function selectionBox(pose) {
  const bb = bbox(posePoints(pose));
  const pad = 14;
  return {
    x: bb.minX - pad,
    y: bb.minY - pad,
    w: bb.w + pad * 2,
    h: bb.h + pad * 2,
    cx: bb.cx,
    cy: bb.cy,
    ground: pose.origin?.y ?? 840,
    originX: pose.origin?.x ?? 0,
  };
}

function cornerBracket(g, x, y, dx, dy, size, color, lw) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'square';
  g.beginPath();
  g.moveTo(x, y + size * dy);
  g.lineTo(x, y);
  g.lineTo(x + size * dx, y);
  g.stroke();
  g.restore();
}

function drawSelection(g, box, weight, t) {
  const a = 0.12 + 0.38 * weight;
  g.save();
  g.globalAlpha *= a;
  g.strokeStyle = C.gold;
  g.lineWidth = 1.1;
  g.setLineDash([5, 4]);
  g.lineDashOffset = -t * 9;
  g.strokeRect(box.x, box.y, box.w, box.h);
  g.setLineDash([]);
  g.restore();

  const br = 11 + 2 * weight;
  const col = withAlpha(C.goldHi, 0.35 + 0.5 * weight);
  const lw = 1.4;
  cornerBracket(g, box.x, box.y, 1, 1, br, col, lw);
  cornerBracket(g, box.x + box.w, box.y, -1, 1, br, col, lw);
  cornerBracket(g, box.x, box.y + box.h, 1, -1, br, col, lw);
  cornerBracket(g, box.x + box.w, box.y + box.h, -1, -1, br, col, lw);

  if (weight > 0.18) {
    // Mid-edge handles.
    const mids = [
      {x: box.x + box.w / 2, y: box.y},
      {x: box.x + box.w / 2, y: box.y + box.h},
      {x: box.x, y: box.y + box.h / 2},
      {x: box.x + box.w, y: box.y + box.h / 2},
    ];
    for (const m of mids) {
      g.save();
      g.fillStyle = withAlpha('#0C1219', 0.9);
      g.strokeStyle = withAlpha(C.goldHi, 0.7 * weight);
      g.lineWidth = 1;
      g.fillRect(m.x - 3, m.y - 3, 6, 6);
      g.strokeRect(m.x - 3, m.y - 3, 6, 6);
      g.restore();
    }
  }
  // Dimensions.
  if (weight > 0.2) {
    const dimA = 0.18 + 0.3 * weight;
    const gy = box.ground + 18;
    const rear = box.originX - 92;
    const front = box.originX + 92;
    g.save();
    g.globalAlpha *= dimA;
    g.strokeStyle = C.mint;
    g.lineWidth = 0.9;
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(rear, gy);
    g.lineTo(front, gy);
    g.stroke();
    g.setLineDash([]);
    for (const x of [rear, front]) {
      g.beginPath();
      g.moveTo(x, gy - 4);
      g.lineTo(x, gy + 4);
      g.stroke();
    }
    g.restore();
    circle(g, {x: box.originX, y: gy}, 1.6, {fill: withAlpha(C.goldHi, dimA * 0.9)});

    // Vertical extent at the right of the box.
    const vx = box.x + box.w + 22;
    g.save();
    g.globalAlpha *= dimA * 0.9;
    g.strokeStyle = withAlpha(C.blue, 0.9);
    g.lineWidth = 0.9;
    g.setLineDash([3.5, 4]);
    g.beginPath();
    g.moveTo(vx, box.y + 8);
    g.lineTo(vx, box.ground);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(vx - 4, box.y + 8);
    g.lineTo(vx + 4, box.y + 8);
    g.moveTo(vx - 4, box.ground);
    g.lineTo(vx + 4, box.ground);
    g.stroke();
    g.restore();
  }
}

function node(g, p, weight, selected, color = C.goldHi) {
  if (!p) return;
  const a = 0.45 + 0.5 * weight;
  g.save();
  g.globalAlpha *= a;
  // Crosshair.
  g.strokeStyle = withAlpha(color, 0.35);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(p.x - 8.5, p.y);
  g.lineTo(p.x - 4.5, p.y);
  g.moveTo(p.x + 4.5, p.y);
  g.lineTo(p.x + 8.5, p.y);
  g.moveTo(p.x, p.y - 8.5);
  g.lineTo(p.x, p.y - 4.5);
  g.moveTo(p.x, p.y + 4.5);
  g.lineTo(p.x, p.y + 8.5);
  g.stroke();
  g.restore();

  circle(g, p, 4.2, {
    fill: withAlpha('#F2F7FA', 0.95),
    stroke: withAlpha(selected ? C.mint : color, 0.95),
    lw: selected ? 1.7 : 1.3,
    alpha: a,
  });
  circle(g, p, 1.3, {fill: withAlpha(selected ? C.mint : C.gold, 0.9), alpha: a});
  if (selected) {
    circle(g, p, 8.2, {stroke: withAlpha(C.mint, 0.22), lw: 1.0, alpha: a});
  }
}

function drawNodes(g, pose, weight, part, t) {
  if (weight < 0.2) return;
  const got = (key) => targetAt(t).part === key;
  const p = pose.pelican;
  const b = pose.bike;
  node(g, p.shoulder, weight, got('body'));
  node(g, p.hip, weight, got('body'));
  node(g, p.wingNear.elbow, weight, got('wing'));
  node(g, p.wingNear.wrist, weight, got('wing'));
  node(g, p.legNear.knee, weight, got('wheels') || got('body'));
  node(g, b.bottomBracket, weight, got('wheels'), C.goldHi);
  node(g, b.rearHub, weight, got('wheels'), C.mint);
  node(g, b.frontHub, weight, got('wheels'), C.mint);
  // The bill nodes only exist while the bill is the selected part; otherwise the
  // face stays clean and the viewer's eye follows the active link.
  if (got('bill') && weight > 0.35) {
    node(g, {x: p.head.x, y: p.head.y - 2}, weight, true, C.blue);
    node(g, p.beakDetail?.tip, weight, true, C.blue);
    node(g, p.pouch, weight, true, C.coral);
  }
}

function drawPathDirection(g, pose, weight) {
  if (weight < 0.25) return;
  const pts = pose.pelican.body?.smooth ?? [];
  if (pts.length < 10) return;
  g.save();
  g.strokeStyle = withAlpha(C.mint, 0.25 + 0.3 * weight);
  g.lineWidth = 1.0;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 8; i < pts.length - 8; i += 14) {
    const a = pts[i - 3];
    const b = pts[i + 3];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const p = pts[i];
    const s = 3.0;
    g.beginPath();
    g.moveTo(p.x - ux * s + nx * s * 0.7, p.y - uy * s + ny * s * 0.7);
    g.lineTo(p.x + ux * s * 0.3, p.y + uy * s * 0.3);
    g.lineTo(p.x - ux * s - nx * s * 0.7, p.y - uy * s - ny * s * 0.7);
    g.stroke();
  }
  g.restore();
}

function selectedShapes(pose, part, t) {
  const p = pose.pelican;
  const b = pose.bike;
  if (part === 'wing' && p.wingNear) {
    return {paths: [p.wingNear.outline, p.wingNear.leading], circles: [{c: p.wingNear.wrist, r: 9}]};
  }
  if (part === 'bill' && p.beakDetail) {
    return {
      paths: [p.beakDetail.topOutline, p.beakDetail.pouch.outline],
      circles: [{c: p.beakDetail.pouch, r: 10}, {c: p.beakDetail.hookTip, r: 5}],
    };
  }
  if (part === 'wheels') {
    return {
      paths: [],
      circles: [
        {c: b.rearWheel, r: b.rearWheel.r + 6, spin: true},
        {c: b.frontWheel, r: b.frontWheel.r + 6, spin: true},
      ],
      hubs: [b.rearHub, b.frontHub],
    };
  }
  if (part === 'body' && p.body) {
    return {paths: [p.body.smooth, p.body.backLine], circles: [{c: p.torso, r: 12}]};
  }
  return {paths: [], circles: []};
}

function drawSelected(g, pose, weight, t) {
  const info = targetAt(t);
  if (!info.part || weight < 0.04) return;
  const shapes = selectedShapes(pose, info.part, t);
  const alpha = 0.55 + 0.35 * weight;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const path of shapes.paths ?? []) {
    if (!path || path.length < 2) continue;
    g.save();
    g.globalAlpha *= 0.18 * weight;
    g.strokeStyle = C.mint;
    g.lineWidth = 7.5;
    g.beginPath();
    g.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) g.lineTo(path[i].x, path[i].y);
    g.stroke();
    g.restore();
    g.save();
    g.globalAlpha *= alpha;
    g.strokeStyle = C.mint;
    g.lineWidth = 2.1;
    g.beginPath();
    g.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) g.lineTo(path[i].x, path[i].y);
    g.stroke();
    g.restore();
  }
  for (const c of shapes.circles ?? []) {
    if (!c.c) continue;
    arc(g, c.c, c.r, 0, TAU, {stroke: withAlpha(C.mint, 0.16 * weight), lw: 6.0});
    if (c.spin) {
      g.save();
      g.strokeStyle = withAlpha(C.mint, 0.55 * alpha);
      g.lineWidth = 1.5;
      g.setLineDash([9, 6]);
      g.lineDashOffset = -t * 46;
      g.beginPath();
      g.arc(c.c.x, c.c.y, c.r, 0, TAU);
      g.stroke();
      g.restore();
      g.save();
      g.strokeStyle = withAlpha(C.goldHi, 0.55 * alpha);
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(c.c.x, c.c.y, c.r - 5, 0.2, 1.9);
      g.stroke();
      g.beginPath();
      g.arc(c.c.x, c.c.y, c.r - 5, 3.3, 5.0);
      g.stroke();
      g.restore();
    } else {
      arc(g, c.c, c.r, 0, TAU, {stroke: withAlpha(C.mint, 0.75 * alpha), lw: 1.6});
    }
  }
  for (const h of shapes.hubs ?? []) {
    if (!h) continue;
    circle(g, h, 9.0, {stroke: withAlpha(C.goldHi, 0.7 * weight), lw: 1.2});
  }
  g.restore();
}

function connectorPoints(src, dst) {
  const p0 = {x: src.x, y: src.y};
  const p3 = {x: dst.x, y: dst.y};
  const p1 = {x: src.x + 96, y: src.y + 96};
  const p2 = {x: dst.x - 78, y: dst.y - 118};
  return [p0, p1, p2, p3];
}

function drawConnector(g, pose, t, weight) {
  if (weight < 0.12) return;
  const info = targetAt(t);
  if (!info.part) return;
  const src = sourceFor(t);
  const dst = anchorFor(info.part, pose);
  const [p0, p1, p2, p3] = connectorPoints(src, dst);
  const N = 56;
  const pts = [];
  for (let i = 0; i <= N; i++) pts.push(bezierPoint(p0, p1, p2, p3, i / N));

  g.save();
  // Wide soft glow.
  g.globalAlpha *= 0.12 * weight;
  g.strokeStyle = C.mint;
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.restore();

  g.save();
  g.globalAlpha *= 0.28 + 0.28 * weight;
  g.strokeStyle = C.mint;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.restore();

  g.save();
  g.globalAlpha *= 0.4 * weight;
  g.strokeStyle = withAlpha(C.mintHi, 0.9);
  g.lineWidth = 0.7;
  g.setLineDash([3, 5]);
  g.lineDashOffset = -t * 26;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.restore();

  // Travelling tokens.
  const phase = (t - 2) * 0.36;
  for (let i = 0; i < 9; i++) {
    const u = fract(phase + i / 9);
    const q = bezierPoint(p0, p1, p2, p3, u);
    const fade = Math.pow(Math.sin(Math.PI * u), 0.8) * weight;
    const size = 1.5 + 1.3 * Math.sin(Math.PI * u);
    const cols = [C.mint, C.sand, C.blue, C.mintHi];
    const col = cols[i % cols.length];
    g.save();
    g.globalAlpha *= 0.3 + 0.55 * fade;
    g.translate(q.x, q.y);
    g.rotate(Math.PI / 4 + t * 0.4);
    g.fillStyle = col;
    g.fillRect(-size / 2, -size / 2, size, size);
    g.restore();
  }
  // One larger packet.
  const pu = fract((t - 2) * 0.22);
  const pq = bezierPoint(p0, p1, p2, p3, pu);
  g.save();
  g.globalAlpha *= 0.6 * weight;
  g.fillStyle = C.goldHi;
  g.translate(pq.x, pq.y);
  g.rotate(Math.PI / 4);
  g.fillRect(-2.2, -2.2, 4.4, 4.4);
  g.restore();

  // Source bracket at the active line.
  g.save();
  g.globalAlpha *= 0.5 + 0.4 * weight;
  g.strokeStyle = withAlpha(C.goldHi, 0.9);
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(src.x - 7, src.y - 6);
  g.lineTo(src.x - 7, src.y + 6);
  g.stroke();
  circle(g, {x: src.x, y: src.y}, 3.4, {stroke: withAlpha(C.goldHi, 0.9), lw: 1.0});
  circle(g, {x: src.x, y: src.y}, 1.1, {fill: withAlpha(C.goldHi, 0.9)});
  g.restore();

  // Target port.
  g.save();
  g.globalAlpha *= 0.65 * weight;
  circle(g, dst, 6.2, {stroke: withAlpha(C.mint, 0.85), lw: 1.2});
  circle(g, dst, 2.0, {fill: withAlpha(C.mint, 0.9)});
  g.strokeStyle = withAlpha(C.mint, 0.5);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(dst.x - 10, dst.y);
  g.lineTo(dst.x - 6.5, dst.y);
  g.moveTo(dst.x + 6.5, dst.y);
  g.lineTo(dst.x + 10, dst.y);
  g.moveTo(dst.x, dst.y - 10);
  g.lineTo(dst.x, dst.y - 6.5);
  g.moveTo(dst.x, dst.y + 6.5);
  g.lineTo(dst.x, dst.y + 10);
  g.stroke();
  g.restore();
}

function drawCompilePulse(g, pose, t, weight) {
  const flash = compileFlash(t);
  if (flash < 0.01) return;
  const p = clamp01((t - 3.82) / 0.95);
  const center = pose.pelican.torso ?? {x: pose.origin.x, y: pose.origin.y - 180};
  const cx = center.x;
  const cy = center.y;
  g.save();
  g.fillStyle = radialGrad(g, {x: cx, y: cy}, 300, [
    [0, withAlpha(C.mint, 0.07 * flash)],
    [1, 'rgba(0,0,0,0)'],
  ]);
  g.fillRect(cx - 300, cy - 300, 600, 600);
  g.restore();
  for (let k = 0; k < 2; k++) {
    const q = clamp01(p - k * 0.16);
    if (q <= 0 || q >= 1) continue;
    const r = 18 + 248 * easeOutCubic(q);
    const a = (1 - q) * (k === 0 ? 0.42 : 0.3) * weight;
    arc(g, {x: cx, y: cy}, r, 0, TAU, {
      stroke: withAlpha(k === 0 ? C.goldHi : C.mint, a),
      lw: k === 0 ? 1.9 : 1.3,
    });
  }
  // Restrained four-point sparkles.
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU + 0.31;
    const rr = 56 + 140 * hash01(i + 3, 71);
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * 0.78;
    const s = 1.3 + 2.0 * hash01(i + 9, 72);
    const a = 0.42 * flash * (0.5 + 0.5 * hash01(i + 1, 73)) * weight;
    g.save();
    g.globalAlpha *= a;
    g.strokeStyle = i % 3 === 0 ? C.goldHi : C.mintHi;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(x - s * 2, y);
    g.lineTo(x + s * 2, y);
    g.moveTo(x, y - s * 2);
    g.lineTo(x, y + s * 2);
    g.stroke();
    g.restore();
  }
}

/** The whole overlay for one panel-space pose. */
export function drawVectorOverlay(g, pose, ctx) {
  const t = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const lx = Number.isFinite(ctx?.localX) ? ctx.localX : 750;
  const env = edgeEnvelope(lx);
  const weight = overlayWeight(t) * env;
  if (weight <= 0.001) return;

  const box = selectionBox(pose);
  drawSelection(g, box, weight, t);
  drawPathDirection(g, pose, weight);
  drawSelected(g, pose, weight, t);
  drawNodes(g, pose, weight, targetAt(t).part, t);
  drawConnector(g, pose, t, weight);
  drawCompilePulse(g, pose, t, weight);
}

export default drawVectorOverlay;
