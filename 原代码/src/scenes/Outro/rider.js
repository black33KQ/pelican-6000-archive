// Outro rider: the same frozen PelicanPose, redrawn as a warm gallery sketch —
// ivory body, ink linework, brass bicycle, gold rim light from the track spots.
// Every anchor comes from the pose; nothing here recomputes the rig.
import {C} from './palette.js';
import {clamp01, pathPoly, pathSmooth, rgba, TAU} from './mathx.js';

const R = Object.freeze({
  body: C.ivory,
  bodyHi: C.ivoryHi,
  bodyShade: C.ivoryShade,
  bodyDeep: C.ivoryDeep,
  ink: C.inkLine,
  inkSoft: C.inkSoftLine,
  beak: C.bill,
  beakHi: C.billHi,
  beakDeep: C.billDeep,
  hook: C.hook,
  pouch: C.pouch,
  pouchHi: C.pouchHi,
  pouchDeep: C.pouchDeep,
  leg: C.leg,
  legFar: C.legFar,
  claw: C.claw,
  tyre: C.tyre,
  tyreHi: C.tyreHi,
  rim: C.rim,
  rimHi: C.rimHi,
  steel: C.steel,
  steelHi: C.steelHi,
  brass: C.brass,
  brassHi: C.goldHi,
  brassDeep: C.goldDeep,
  eye: C.eye,
  iris: C.iris,
  glint: C.glint,
});

function tube(g, a, b, w, {fill, hi, dark, alpha = 1}) {
  if (!a || !b) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = 'round';
  g.strokeStyle = dark;
  g.lineWidth = Math.max(0.4, w + 1.8);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = Math.max(0.3, w);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  const off = Math.max(0.5, w * 0.26);
  g.strokeStyle = hi;
  g.globalAlpha *= 0.7;
  g.lineWidth = Math.max(0.5, w * 0.24);
  g.beginPath();
  g.moveTo(a.x + nx * off, a.y + ny * off);
  g.lineTo(b.x + nx * off, b.y + ny * off);
  g.stroke();
  g.restore();
}

/** A tapered, slightly curved feather / plume. */
function feather(g, spec, {fill, stroke, alpha = 1, strokeWidth = 0.7}) {
  if (!spec || !spec.base || !spec.tip) return;
  const {base, ctrl, tip} = spec;
  const w = Math.max(0.6, spec.width ?? 4);
  let nx = -(tip.y - base.y);
  let ny = tip.x - base.x;
  const len = Math.hypot(nx, ny) || 1;
  nx /= len;
  ny /= len;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(base.x + nx * w * 0.5, base.y + ny * w * 0.5);
  g.quadraticCurveTo(
    (ctrl?.x ?? (base.x + tip.x) / 2) + nx * w * 0.34,
    (ctrl?.y ?? (base.y + tip.y) / 2) + ny * w * 0.34,
    tip.x,
    tip.y,
  );
  g.quadraticCurveTo(
    (ctrl?.x ?? (base.x + tip.x) / 2) - nx * w * 0.34,
    (ctrl?.y ?? (base.y + tip.y) / 2) - ny * w * 0.34,
    base.x - nx * w * 0.5,
    base.y - ny * w * 0.5,
  );
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = strokeWidth;
    g.stroke();
  }
  g.restore();
}

function drawWheel(g, wheel, spokeCount) {
  if (!wheel) return;
  const c = {x: wheel.x, y: wheel.y};
  const rr = Math.max(6, wheel.r);
  const tyreR = rr - 3.6;
  const rimR = rr * 0.82;
  g.save();
  // Soft shadow under the tyre.
  g.fillStyle = rgba('#000000', 0.24);
  g.beginPath();
  g.ellipse(c.x, c.y + rr + 2.2, rr * 0.82, 6.2, 0, 0, TAU);
  g.fill();
  // Tyre.
  g.strokeStyle = R.tyre;
  g.lineWidth = 7.2;
  g.beginPath();
  g.arc(c.x, c.y, tyreR, 0, TAU);
  g.stroke();
  g.strokeStyle = rgba(R.tyreHi, 0.55);
  g.lineWidth = 0.9;
  g.beginPath();
  g.arc(c.x, c.y, rr - 0.4, 0, TAU);
  g.stroke();
  // Rim: double brass ring.
  g.strokeStyle = R.rim;
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(c.x, c.y, rimR, 0, TAU);
  g.stroke();
  g.strokeStyle = rgba(R.rimHi, 0.7);
  g.lineWidth = 0.7;
  g.beginPath();
  g.arc(c.x, c.y, rimR - 1.8, 0, TAU);
  g.stroke();
  // Spokes at the solved wheel angle.
  const n = spokeCount || 16;
  g.strokeStyle = rgba(R.rimHi, 0.42);
  g.lineWidth = 0.55;
  for (let i = 0; i < n; i++) {
    const a = wheel.angle + (i / n) * TAU;
    g.beginPath();
    g.moveTo(c.x + Math.cos(a) * 5, c.y + Math.sin(a) * 5);
    g.lineTo(c.x + Math.cos(a) * (rimR - 1.2), c.y + Math.sin(a) * (rimR - 1.2));
    g.stroke();
  }
  // Hub.
  g.fillStyle = R.brass;
  g.beginPath();
  g.arc(c.x, c.y, 4.2, 0, TAU);
  g.fill();
  g.fillStyle = rgba(R.brassHi, 0.9);
  g.beginPath();
  g.arc(c.x - 0.8, c.y - 0.9, 1.6, 0, TAU);
  g.fill();
  g.restore();
}

function drawBike(g, pose) {
  const b = pose?.bike;
  if (!b) return;
  // Far crank + pedal sit behind the frame.
  if (b.crankArmFar) tube(g, b.crankArmFar.a, b.crankArmFar.b, 3.2, {fill: '#2C2418', hi: '#5A4A2E', dark: '#120D08', alpha: 0.9});
  drawWheel(g, b.rearWheel, b.spokeCount);
  drawWheel(g, b.frontWheel, b.spokeCount);

  // Chain run.
  if (b.chain?.points?.length > 2) {
    g.save();
    g.strokeStyle = 'rgba(20,17,13,0.85)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(b.chain.points[0].x, b.chain.points[0].y);
    for (let i = 1; i < b.chain.points.length; i++) g.lineTo(b.chain.points[i].x, b.chain.points[i].y);
    g.stroke();
    g.restore();
  }

  // Frame tubes.
  const tubeFill = '#3E3122';
  const tubeHi = '#7A6140';
  const tubeDark = '#140F0A';
  for (const t of b.tubes ?? []) {
    if (!t?.a || !t?.b) continue;
    if (t.kind === 'chainStay' || t.kind === 'seatStay') {
      tube(g, t.a, t.b, t.w * 0.9, {fill: tubeFill, hi: tubeHi, dark: tubeDark});
    } else {
      tube(g, t.a, t.b, t.w, {fill: tubeFill, hi: tubeHi, dark: tubeDark});
    }
  }
  // Gold joints.
  for (const p of [b.seatCluster, b.bottomBracket, b.headTube, b.headTubeTop]) {
    if (!p) continue;
    g.save();
    g.fillStyle = rgba(R.brass, 0.92);
    g.beginPath();
    g.arc(p.x, p.y, 3.0, 0, TAU);
    g.fill();
    g.fillStyle = rgba(R.brassHi, 0.8);
    g.beginPath();
    g.arc(p.x - 0.8, p.y - 0.8, 1.2, 0, TAU);
    g.fill();
    g.restore();
  }

  // Fork + bar paths.
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const p of [b.forkPath, b.barPath]) {
    if (!p || p.length < 2) continue;
    g.strokeStyle = tubeDark;
    g.lineWidth = 5.8;
    g.beginPath();
    g.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y);
    g.stroke();
    g.strokeStyle = tubeFill;
    g.lineWidth = 4.0;
    g.stroke();
    g.strokeStyle = rgba(tubeHi, 0.55);
    g.lineWidth = 1.1;
    g.stroke();
  }
  g.restore();

  // Chainring + cog.
  if (b.chainring) {
    g.save();
    g.strokeStyle = R.rim;
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(b.chainring.x, b.chainring.y, b.chainring.r, 0, TAU);
    g.stroke();
    g.strokeStyle = rgba(R.rimHi, 0.5);
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(b.chainring.x, b.chainring.y, b.chainring.r - 2.6, 0, TAU);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = b.chainring.angle + (i / 8) * TAU;
      g.strokeStyle = rgba(R.brassDeep, 0.7);
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(b.chainring.x + Math.cos(a) * 2.4, b.chainring.y + Math.sin(a) * 2.4);
      g.lineTo(b.chainring.x + Math.cos(a) * (b.chainring.r - 1.4), b.chainring.y + Math.sin(a) * (b.chainring.r - 1.4));
      g.stroke();
    }
    g.restore();
  }
  if (b.cog) {
    g.save();
    g.strokeStyle = '#9A8B70';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(b.cog.x, b.cog.y, b.cog.r, 0, TAU);
    g.stroke();
    g.restore();
  }

  // Near crank + pedal platform.
  if (b.crankArmNear) tube(g, b.crankArmNear.a, b.crankArmNear.b, 3.8, {fill: '#8A6B2A', hi: '#E8C766', dark: '#2A1F0C'});
  const plat = b.pedalPlatformNear;
  if (plat) {
    g.save();
    g.fillStyle = '#1E1A13';
    g.fillRect(plat.topA.x, plat.topA.y - 1.2, plat.topB.x - plat.topA.x, 4.4);
    g.fillStyle = rgba(R.brassHi, 0.55);
    g.fillRect(plat.topA.x, plat.topA.y - 1.2, plat.topB.x - plat.topA.x, 0.9);
    g.restore();
  }

  // Saddle.
  if (b.saddleRear && b.saddleNose) {
    g.save();
    const s = b.saddleRear;
    const n = b.saddleNose;
    const grad = g.createLinearGradient(0, s.y - 7, 0, s.y + 6);
    grad.addColorStop(0, '#6E4A30');
    grad.addColorStop(1, '#2A1A10');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(s.x - 2, s.y - 2);
    g.quadraticCurveTo(s.x + 12, s.y - 8, n.x - 2, n.y - 4);
    g.quadraticCurveTo(n.x + 7, n.y - 2, n.x + 2, n.y + 2);
    g.quadraticCurveTo((s.x + n.x) / 2, s.y + 6, s.x - 6, s.y + 3);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(R.brass, 0.7);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  // Handlebar grip.
  if (b.grip && b.gripEnd) tube(g, b.grip, b.gripEnd, 4.2, {fill: '#4A3624', hi: '#8A6B4A', dark: '#160F09'});
}

function drawPelican(g, pose) {
  const p = pose?.pelican;
  if (!p) return;
  const body = p.body;
  const nearWing = p.wingNear;
  const farWing = p.wingFar;

  // Far leg, behind frame/body.
  drawLeg(g, p.legFar, {dark: true});
  // Far wing.
  if (farWing?.outline?.length) {
    g.save();
    pathSmooth(g, farWing.outline, true);
    g.fillStyle = '#C9B695';
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.45);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }

  // Tail behind the body.
  if (p.tail?.feathers) {
    for (const f of p.tail.feathers) {
      feather(g, f, {fill: '#DCC7A6', stroke: rgba(R.ink, 0.45), strokeWidth: 0.7, alpha: 0.95});
    }
  }

  // Body.
  if (body?.smooth?.length) {
    g.save();
    const grad = g.createLinearGradient(0, p.shoulder?.y ?? 480, 0, p.hip?.y ?? 680);
    grad.addColorStop(0, R.bodyHi);
    grad.addColorStop(0.45, R.body);
    grad.addColorStop(0.8, R.bodyShade);
    grad.addColorStop(1, R.bodyDeep);
    g.fillStyle = grad;
    pathSmooth(g, body.smooth, true);
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.7);
    g.lineWidth = 1.0;
    g.stroke();
    // Back line: the single most important contour.
    if (body.backLine?.length) {
      g.save();
      g.strokeStyle = rgba(R.ink, 0.75);
      g.lineWidth = 1.3;
      pathPoly(g, body.backLine, false);
      g.stroke();
      g.restore();
    }
    // A soft under-shadow and a chest highlight, clipped to the silhouette.
    g.save();
    pathSmooth(g, body.smooth, true);
    g.clip();
    const under = g.createLinearGradient(0, (p.hip?.y ?? 660) - 40, 0, (p.hip?.y ?? 660) + 30);
    under.addColorStop(0, rgba(R.ink, 0));
    under.addColorStop(1, rgba(R.ink, 0.14));
    g.fillStyle = under;
    g.fillRect(0, (p.hip?.y ?? 660) - 30, 1500, 120);
    const chest = g.createRadialGradient(
      (p.shoulder?.x ?? 480) - 6,
      (p.shoulder?.y ?? 500) + 16,
      4,
      (p.shoulder?.x ?? 480) - 6,
      (p.shoulder?.y ?? 500) + 16,
      46,
    );
    chest.addColorStop(0, rgba(R.bodyHi, 0.5));
    chest.addColorStop(1, rgba(R.bodyHi, 0));
    g.fillStyle = chest;
    g.fillRect(0, 0, 1500, 1000);
    g.restore();

    // Feather rows: short scalloped strokes.
    if (body.featherRows) {
      g.strokeStyle = rgba(R.inkSoft, 0.6);
      g.lineWidth = 0.6;
      for (const row of body.featherRows) {
        for (const f of row.items ?? []) {
          g.beginPath();
          g.moveTo(f.base.x, f.base.y);
          g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
          g.stroke();
        }
      }
    }
    if (body.scapulars) {
      g.strokeStyle = rgba(R.inkSoft, 0.52);
      g.lineWidth = 0.75;
      for (const f of body.scapulars) {
        g.beginPath();
        g.moveTo(f.base.x, f.base.y);
        g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
        g.stroke();
      }
    }
    // Back rim light from the gallery spots.
    if (body.backLine?.length) {
      g.strokeStyle = rgba(C.goldPale, 0.4);
      g.lineWidth = 0.9;
      pathPoly(g, body.backLine, false);
      g.stroke();
    }
    g.restore();
  }

  // Neck.
  const nd = p.neckDetail;
  if (nd?.path?.length) {
    g.save();
    const {left, right} = ribbonSidesLocal(nd.path, nd.widths);
    g.beginPath();
    g.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
    g.closePath();
    const ng = g.createLinearGradient(0, nd.from.y, 0, nd.to.y);
    ng.addColorStop(0, R.bodyHi);
    ng.addColorStop(0.55, R.body);
    ng.addColorStop(1, R.bodyShade);
    g.fillStyle = ng;
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.55);
    g.lineWidth = 0.85;
    g.stroke();
    // Neck coverts.
    if (nd.coverts) {
      g.strokeStyle = rgba(R.inkSoft, 0.45);
      g.lineWidth = 0.55;
      for (const f of nd.coverts) {
        g.beginPath();
        g.moveTo(f.base.x, f.base.y);
        g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
        g.stroke();
      }
    }
    g.restore();
  }

  // Head + crest + beak + pouch.
  drawHead(g, p);

  // Near wing over the body.
  if (nearWing?.outline?.length) {
    g.save();
    const wg = g.createLinearGradient(0, nearWing.shoulder.y, 0, nearWing.wrist.y + 20);
    wg.addColorStop(0, R.bodyHi);
    wg.addColorStop(0.55, R.body);
    wg.addColorStop(1, R.bodyShade);
    g.fillStyle = wg;
    pathSmooth(g, nearWing.outline, true);
    g.fill();
    // Trailing-edge shade keeps the wing from melting into the body.
    g.save();
    pathSmooth(g, nearWing.outline, true);
    g.clip();
    const trail = g.createLinearGradient(0, nearWing.shoulder.y - 10, 0, nearWing.wrist.y + 26);
    trail.addColorStop(0, rgba(R.bodyShade, 0.05));
    trail.addColorStop(0.55, rgba(R.bodyShade, 0.22));
    trail.addColorStop(1, rgba(R.ink, 0.16));
    g.fillStyle = trail;
    g.fillRect(0, nearWing.shoulder.y - 40, 1500, 200);
    g.restore();
    g.strokeStyle = rgba(R.ink, 0.78);
    g.lineWidth = 1.05;
    pathSmooth(g, nearWing.outline, true);
    g.stroke();
    // Leading edge catches the spot.
    if (nearWing.leading?.length > 1) {
      g.strokeStyle = rgba(C.goldPale, 0.55);
      g.lineWidth = 1.15;
      g.lineCap = 'round';
      pathPoly(g, nearWing.leading, false);
      g.stroke();
    }
    // Two long covert lines suggest folded primaries under the flipper.
    g.strokeStyle = rgba(R.inkSoft, 0.35);
    g.lineWidth = 0.7;
    for (const f of nearWing.coverts ?? []) {
      g.beginPath();
      g.moveTo(f.base.x, f.base.y);
      g.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.tip.x, f.tip.y);
      g.stroke();
    }
    if (nearWing.primaries) {
      for (const f of nearWing.primaries) {
        feather(g, f, {fill: '#E2CDA9', stroke: rgba(R.ink, 0.6), strokeWidth: 0.7});
      }
    }
    if (nearWing.gripFeathers) {
      for (const f of nearWing.gripFeathers) {
        feather(g, f, {fill: '#EADBBE', stroke: rgba(R.ink, 0.55), strokeWidth: 0.55});
      }
    }
    g.restore();
  }

  // The bar tip stays in front of the wing: the pelican holds the bar.
  const gripA = pose?.bike?.grip;
  const gripB = pose?.bike?.gripEnd;
  if (gripA && gripB) {
    tube(g, gripA, gripB, 4.4, {fill: '#4A3624', hi: '#A07A4A', dark: '#160F09'});
    fillCircle(g, {x: gripB.x, y: gripB.y}, 2.6, rgba(C.brassHi, 0.8), 1);
  }

  // Near leg over frame.
  drawLeg(g, p.legNear, {dark: false});
}

function ribbonSidesLocal(pts, widths) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = Math.max(0, widths[i] ?? 0) / 2;
    left.push({x: pts[i].x - dy * w, y: pts[i].y + dx * w});
    right.push({x: pts[i].x + dy * w, y: pts[i].y - dx * w});
  }
  return {left, right};
}

function drawLeg(g, leg, {dark}) {
  if (!leg?.hip || !leg?.knee || !leg?.ankle) return;
  const color = dark ? '#8E6A48' : '#B98150';
  const shade = dark ? '#6A4C32' : '#8E5E38';
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = shade;
  g.lineWidth = dark ? 9.6 : 10.6;
  g.beginPath();
  g.moveTo(leg.hip.x, leg.hip.y);
  g.lineTo(leg.knee.x, leg.knee.y);
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = dark ? 7.2 : 8.2;
  g.stroke();
  g.beginPath();
  g.moveTo(leg.knee.x, leg.knee.y);
  g.lineTo(leg.ankle.x, leg.ankle.y);
  g.strokeStyle = shade;
  g.lineWidth = dark ? 6.6 : 7.4;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = dark ? 4.6 : 5.2;
  g.stroke();
  // Foot.
  const foot = leg.foot;
  if (foot?.outline?.length) {
    g.beginPath();
    g.moveTo(foot.outline[0].x, foot.outline[0].y);
    for (let i = 1; i < foot.outline.length; i++) g.lineTo(foot.outline[i].x, foot.outline[i].y);
    g.closePath();
    g.fillStyle = dark ? '#A5764D' : '#D59A61';
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.6);
    g.lineWidth = 0.8;
    g.stroke();
    // Claws.
    g.strokeStyle = R.claw;
    g.lineWidth = 1.3;
    for (const c of [foot.clawA, foot.clawB, foot.clawC]) {
      if (!c) continue;
      g.beginPath();
      g.moveTo(c.x - 1.6, c.y);
      g.lineTo(c.x + 1.2, c.y);
      g.stroke();
    }
  }
  g.restore();
}

function drawHead(g, p) {
  const hd = p.headDetail;
  const head = p.head;
  if (!head) return;
  g.save();
  // Crest plumes (behind the head).
  if (p.crest?.plumes) {
    for (const f of p.crest.plumes) {
      feather(g, f, {fill: '#E8D8BA', stroke: rgba(R.ink, 0.45), strokeWidth: 0.6});
    }
  }
  // Skull.
  if (hd?.smooth?.length) {
    pathSmooth(g, hd.smooth, true);
    const hg = g.createLinearGradient(0, head.y - head.r, 0, head.y + head.r);
    hg.addColorStop(0, R.bodyHi);
    hg.addColorStop(0.7, R.body);
    hg.addColorStop(1, R.bodyShade);
    g.fillStyle = hg;
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.7);
    g.lineWidth = 0.9;
    g.stroke();
  }
  // Eye.
  if (hd?.eye) {
    g.fillStyle = R.eye;
    g.beginPath();
    g.arc(hd.eye.x, hd.eye.y, hd.eye.r * 1.05, 0, TAU);
    g.fill();
    g.fillStyle = R.iris;
    g.beginPath();
    g.arc(hd.eye.x + 0.9, hd.eye.y + 0.5, hd.eye.r * 0.62, 0, TAU);
    g.fill();
    g.fillStyle = '#14110D';
    g.beginPath();
    g.arc(hd.eye.x + 1.2, hd.eye.y + 0.6, hd.eye.r * 0.3, 0, TAU);
    g.fill();
    g.fillStyle = R.glint;
    g.beginPath();
    g.arc(hd.eye.x - 1.2, hd.eye.y - 1.6, hd.eye.r * 0.24, 0, TAU);
    g.fill();
  }
  // Beak.
  const bd = p.beakDetail;
  if (bd?.topOutline?.length) {
    g.beginPath();
    g.moveTo(bd.topOutline[0].x, bd.topOutline[0].y);
    for (let i = 1; i < bd.topOutline.length; i++) g.lineTo(bd.topOutline[i].x, bd.topOutline[i].y);
    g.closePath();
    const bg = g.createLinearGradient(0, p.beak.y - 12, 0, p.beak.y + 12);
    bg.addColorStop(0, R.beakHi);
    bg.addColorStop(0.5, R.beak);
    bg.addColorStop(1, R.beakDeep);
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.75);
    g.lineWidth = 0.9;
    g.stroke();
    if (bd.ridge?.length > 1) {
      g.strokeStyle = rgba('#FFF0D0', 0.55);
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(bd.ridge[0].x, bd.ridge[0].y);
      for (let i = 1; i < bd.ridge.length; i++) g.lineTo(bd.ridge[i].x, bd.ridge[i].y);
      g.stroke();
    }
    if (bd.gape?.length > 1) {
      g.strokeStyle = rgba(R.ink, 0.55);
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(bd.gape[0].x, bd.gape[0].y);
      for (let i = 1; i < bd.gape.length; i++) g.lineTo(bd.gape[i].x, bd.gape[i].y);
      g.stroke();
    }
  }
  // Pouch.
  if (bd?.pouch?.outline?.length) {
    g.beginPath();
    g.moveTo(bd.pouch.outline[0].x, bd.pouch.outline[0].y);
    for (let i = 1; i < bd.pouch.outline.length; i++) g.lineTo(bd.pouch.outline[i].x, bd.pouch.outline[i].y);
    g.closePath();
    const pg = g.createLinearGradient(0, p.pouch.y - p.pouch.ry, 0, p.pouch.y + p.pouch.ry);
    pg.addColorStop(0, R.pouchHi);
    pg.addColorStop(0.6, R.pouch);
    pg.addColorStop(1, R.pouchDeep);
    g.fillStyle = pg;
    g.fill();
    g.strokeStyle = rgba(R.ink, 0.6);
    g.lineWidth = 0.8;
    g.stroke();
    // Pouch crease + highlight.
    g.strokeStyle = rgba(R.pouchDeep, 0.55);
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(bd.pouch.x - p.pouch.rx * 0.4, bd.pouch.y - p.pouch.ry * 0.2);
    g.quadraticCurveTo(bd.pouch.x, bd.pouch.y + p.pouch.ry * 0.35, bd.pouch.x + p.pouch.rx * 0.45, bd.pouch.y - p.pouch.ry * 0.1);
    g.stroke();
  }
  g.restore();
}

function drawShadow(g, pose) {
  const b = pose?.bike;
  if (!b?.rearWheel || !b?.frontWheel) return;
  const gy = b.rearWheel.y + b.rearWheel.r;
  g.save();
  // Two soft contact patches + one long cast shadow (spots are above-left).
  for (const w of [b.rearWheel, b.frontWheel]) {
    const grad = g.createRadialGradient(w.x, gy - 1, 1, w.x, gy - 1, 46);
    grad.addColorStop(0, rgba('#000000', 0.34));
    grad.addColorStop(1, rgba('#000000', 0));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(w.x, gy + 1.4, 46, 10, 0, 0, TAU);
    g.fill();
  }
  const cast = g.createLinearGradient(b.rearWheel.x - 30, 0, b.frontWheel.x + 120, 0);
  cast.addColorStop(0, rgba('#000000', 0.22));
  cast.addColorStop(1, rgba('#000000', 0));
  g.fillStyle = cast;
  g.beginPath();
  g.ellipse((b.rearWheel.x + b.frontWheel.x) / 2 + 40, gy + 4, 130, 12, 0, 0, TAU);
  g.fill();
  g.restore();
}

function drawSpeedLines(g, pose, ctx) {
  const localT = Number.isFinite(ctx?.localT) ? ctx.localT : 0;
  const a = clamp01((localT - 9.7) / 0.35) * clamp01((11.85 - localT) / 0.5);
  if (a <= 0.01) return;
  const b = pose?.bike;
  if (!b?.rearWheel) return;
  g.save();
  g.globalAlpha = a * 0.32;
  g.lineCap = 'round';
  const gy = b.rearWheel.y + b.rearWheel.r;
  for (let i = 0; i < 3; i++) {
    const y = gy - 28 - i * 34;
    const len = 90 + i * 46;
    const x = b.rearWheel.x - 26 - i * 6;
    const grad = g.createLinearGradient(x - len, y, x + 10, y);
    grad.addColorStop(0, rgba(C.goldPale, 0));
    grad.addColorStop(0.75, rgba(C.goldPale, 0.5));
    grad.addColorStop(1, rgba(C.goldPale, 0));
    g.strokeStyle = grad;
    g.lineWidth = 2.2 - i * 0.4;
    g.beginPath();
    g.moveTo(x - len, y);
    g.lineTo(x + 10, y);
    g.stroke();
  }
  g.restore();
}

/** Public entry: draw the whole rider in panel space. */
export function drawOutroRider(g, pose, ctx) {
  if (!pose?.bike) return;
  drawShadow(g, pose);
  drawSpeedLines(g, pose, ctx);
  drawBike(g, pose);
  drawPelican(g, pose);
  return null;
}
