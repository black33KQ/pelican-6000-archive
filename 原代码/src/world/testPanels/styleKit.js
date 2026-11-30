// Shared geometry renderer for the F1 neutral test rider.
// Every test panel calls drawTestRider() with the SAME pose and only differs in
// style: this is what makes the cross-frame halves line up at the seam.
// All coordinates are panel-local (already transformed by toPanelPose).

const TAU = Math.PI * 2;

function line(g, a, b, {color, width = 2, alpha = 1, cap = 'round', dash = null}) {
  if (!a || !b) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = cap;
  g.lineJoin = 'round';
  g.setLineDash(dash ?? []);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

function poly(g, points, {color, width = 2, alpha = 1, fill = null, close = true}) {
  if (!points || points.length === 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
  if (close) g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.stroke();
  }
  g.restore();
}

function circle(g, c, {fill = null, stroke = null, width = 2, alpha = 1, glow = 0}) {
  if (!c) return;
  g.save();
  g.globalAlpha *= alpha;
  if (glow > 0) {
    g.shadowColor = stroke ?? fill ?? '#fff';
    g.shadowBlur = glow;
  }
  g.beginPath();
  g.arc(c.x, c.y, Math.max(0.1, c.r ?? 0), 0, TAU);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  }
  g.restore();
}

function capsule(g, a, b, width, {fill, stroke, strokeWidth = 2, alpha = 1, glow = 0}) {
  if (!a || !b) return;
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = 'round';
  if (glow > 0) {
    g.shadowColor = stroke ?? fill;
    g.shadowBlur = glow;
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width + strokeWidth * 2;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }
  g.strokeStyle = fill;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
  g.restore();
}

function roundRect(g, x, y, w, h, r, {fill, stroke, strokeWidth = 2, alpha = 1, angle = 0, glow = 0}) {
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  g.rotate(angle);
  if (glow > 0) {
    g.shadowColor = stroke ?? fill;
    g.shadowBlur = glow;
  }
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(-w / 2, -h / 2, w, h, r);
  else {
    const rr = Math.min(r, w / 2, h / 2);
    g.moveTo(-w / 2 + rr, -h / 2);
    g.arcTo(w / 2, -h / 2, w / 2, h / 2, rr);
    g.arcTo(w / 2, h / 2, -w / 2, h / 2, rr);
    g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, rr);
    g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, rr);
    g.closePath();
  }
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

function drawWheel(g, wheel, style, alpha = 1) {
  if (!wheel) return;
  const s = style.wheel;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(wheel.x, wheel.y);
  g.rotate(wheel.angle ?? 0);
  if (s.glow) {
    g.shadowColor = s.stroke;
    g.shadowBlur = s.glow;
  }
  // Tire: centerline at r - tireWidth/2 so the outer edge touches y=0.
  g.strokeStyle = s.tireColor ?? s.stroke;
  g.lineWidth = s.tireWidth ?? 4;
  g.beginPath();
  g.arc(0, 0, wheel.r - (s.tireWidth ?? 4) / 2, 0, TAU);
  g.stroke();
  // Rim.
  g.strokeStyle = s.stroke;
  g.lineWidth = s.rimWidth ?? 2;
  g.beginPath();
  g.arc(0, 0, wheel.r - 6, 0, TAU);
  g.stroke();
  // Spokes.
  g.strokeStyle = s.spokeColor ?? s.stroke;
  g.lineWidth = s.spokeWidth ?? 1.4;
  const spokes = s.spokes ?? 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * (wheel.r - 8), Math.sin(a) * (wheel.r - 8));
    g.stroke();
  }
  // Hub.
  g.fillStyle = s.hubFill ?? s.stroke;
  g.beginPath();
  g.arc(0, 0, s.hubRadius ?? 3.2, 0, TAU);
  g.fill();
  g.restore();
}

function drawFrame(g, pose, style, alpha = 1) {
  const s = style.frame;
  const bike = pose.bike;
  for (const l of bike.frameLines ?? []) {
    const isChain = l.kind === 'chainTop' || l.kind === 'chainBottom';
    line(
      g,
      {x: l.x1, y: l.y1},
      {x: l.x2, y: l.y2},
      {
        color: isChain ? s.chainColor ?? s.color : s.color,
        width: isChain ? s.chainWidth ?? 1.2 : s.width ?? 4,
        alpha: alpha * (isChain ? s.chainAlpha ?? 0.5 : 1),
      },
    );
  }
  // Saddle.
  roundRect(g, bike.seat.x, bike.seat.y - 2, s.saddleWidth ?? 30, s.saddleHeight ?? 7, 3, {
    fill: s.saddleFill ?? s.color,
    stroke: s.saddleStroke ?? null,
    strokeWidth: s.saddleStrokeWidth ?? 1,
    angle: pose.slopeAngle,
    alpha,
    glow: s.glow ?? 0,
  });
  // Handlebar: a short stem + grip bar.
  const grip = bike.handlebarGrip;
  const head = bike.headTube ?? {x: grip.x + 14, y: grip.y + 6};
  g.save();
  g.globalAlpha *= alpha;
  g.translate(grip.x, grip.y);
  g.rotate(pose.slopeAngle);
  g.strokeStyle = s.color;
  g.lineWidth = s.handlebarWidth ?? 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-4, 0);
  g.lineTo(16, 0);
  g.stroke();
  g.fillStyle = s.gripFill ?? s.color;
  g.beginPath();
  g.arc(0, 0, s.gripRadius ?? 3.6, 0, TAU);
  g.fill();
  g.restore();
  // Stem from head tube to grip.
  line(g, head, grip, {
    color: s.color,
    width: s.stemWidth ?? 3,
    alpha,
  });
}

function drawCrank(g, pose, style, alpha = 1) {
  const bike = pose.bike;
  const s = style.crank;
  const bb = bike.bottomBracket ?? bike.crank;
  // Chainring.
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = s.color;
  g.lineWidth = s.ringWidth ?? 2;
  g.beginPath();
  g.arc(bb.x, bb.y, s.ringRadius ?? 9, 0, TAU);
  g.stroke();
  // Far crank arm + pedal (behind).
  line(g, bb, bike.pedalFar, {color: s.color, width: s.armWidth ?? 3, alpha: alpha * 0.55});
  // Near crank arm + pedal.
  line(g, bb, bike.pedalNear, {color: s.color, width: s.armWidth ?? 3, alpha});
  g.restore();
  for (const [pedal, a] of [
    [bike.pedalFar, alpha * 0.55],
    [bike.pedalNear, alpha],
  ]) {
    if (!pedal) continue;
    circle(g, {x: pedal.x, y: pedal.y, r: s.pedalRadius ?? 4.6}, {
      fill: s.pedalFill ?? s.color,
      stroke: s.pedalStroke ?? null,
      width: 1.5,
      alpha: a,
    });
  }
}

function drawLeg(g, leg, style, alpha, glow) {
  if (!leg) return;
  const s = style.limb;
  capsule(g, leg.hip, leg.knee, s.legWidth, {
    fill: s.fill,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    alpha,
    glow,
  });
  capsule(g, leg.knee, leg.ankle, s.shinWidth, {
    fill: s.fill,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    alpha,
    glow,
  });
  // Webbed foot: heel-ankle-toe triangle.
  poly(g, [leg.heel, leg.ankle, leg.toe], {
    color: s.stroke,
    width: s.strokeWidth,
    fill: s.footFill ?? s.fill,
    alpha,
  });
  if (style.joints?.show) {
    for (const p of [leg.knee, leg.ankle]) {
      circle(g, {x: p.x, y: p.y, r: style.joints.radius}, {
        fill: style.joints.color,
        alpha,
      });
    }
  }
}

function drawArm(g, wing, style, alpha, glow) {
  if (!wing) return;
  const s = style.limb;
  capsule(g, wing.shoulder, wing.elbow, s.armWidth, {
    fill: s.fill,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    alpha,
    glow,
  });
  capsule(g, wing.elbow, wing.wrist, s.forearmWidth, {
    fill: s.fill,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    alpha,
    glow,
  });
  if (style.joints?.show) {
    circle(g, {x: wing.elbow.x, y: wing.elbow.y, r: style.joints.radius}, {
      fill: style.joints.color,
      alpha,
    });
  }
}

function drawTorso(g, pose, style, alpha, glow) {
  const p = pose.pelican;
  const s = style.limb;
  capsule(g, p.hip, p.shoulder, s.torsoWidth, {
    fill: s.torsoFill ?? s.fill,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    alpha,
    glow,
  });
  // A chest accent line helps read the forward lean without adding anatomy.
  line(g, {x: p.hip.x + 2, y: p.hip.y - 4}, {x: p.shoulder.x + 2, y: p.shoulder.y + 8}, {
    color: s.accent ?? s.stroke,
    width: s.accentWidth ?? 2,
    alpha: alpha * 0.7,
  });
}

function drawHead(g, pose, style, alpha, glow) {
  const p = pose.pelican;
  const s = style.limb;
  circle(g, p.head, {
    fill: s.headFill ?? s.fill,
    stroke: s.stroke,
    width: s.headStrokeWidth ?? s.strokeWidth,
    alpha,
    glow,
  });
  // Eye looks right; this is the only "face" detail, deliberately neutral.
  circle(g, {x: p.head.x + 8.5, y: p.head.y - 4, r: s.eyeRadius ?? 2.6}, {
    fill: s.eyeFill ?? s.stroke,
    alpha,
  });
  if (style.headCap) {
    g.save();
    g.globalAlpha *= alpha;
    g.strokeStyle = s.stroke;
    g.lineWidth = s.headStrokeWidth ?? s.strokeWidth;
    g.beginPath();
    g.arc(p.head.x - 3, p.head.y - 6, p.head.r * 0.72, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    g.restore();
  }
}

/**
 * Draw the whole test rider.
 * Order: shadow, far limbs, bike, near leg, torso, near arm, head, joint dots.
 */
export function drawTestRider(g, pose, style) {
  if (!pose?.bike || !pose?.pelican) return;
  const o = pose.origin ?? {x: 0, y: 0};
  if (style.shadow) {
    g.save();
    g.globalAlpha = style.shadow.alpha ?? 0.18;
    g.fillStyle = style.shadow.fill ?? '#000';
    g.translate(o.x, o.y);
    g.rotate(pose.slopeAngle ?? 0);
    g.beginPath();
    g.ellipse(0, 0, style.shadow.rx ?? 130, style.shadow.ry ?? 10, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  const farAlpha = style.farAlpha ?? 0.55;
  drawLeg(g, pose.pelican.legFar, style, farAlpha, style.glow ?? 0);
  drawArm(g, pose.pelican.wingFar, style, farAlpha, style.glow ?? 0);
  drawWheel(g, pose.bike.rearWheel, style, 1);
  drawWheel(g, pose.bike.frontWheel, style, 1);
  drawFrame(g, pose, style, 1);
  drawCrank(g, pose, style, 1);
  drawLeg(g, pose.pelican.legNear, style, 1, style.glow ?? 0);
  drawTorso(g, pose, style, 1, style.glow ?? 0);
  drawArm(g, pose.pelican.wingNear, style, 1, style.glow ?? 0);
  drawHead(g, pose, style, 1, style.glow ?? 0);
  if (style.joints?.show) {
    for (const p of [
      pose.pelican.hip,
      pose.pelican.shoulder,
      pose.pelican.legNear.knee,
      pose.pelican.legNear.ankle,
      pose.pelican.legFar.knee,
      pose.pelican.wingNear.elbow,
      pose.pelican.wingNear.wrist,
      pose.bike.rearWheel,
      pose.bike.frontWheel,
    ]) {
      circle(g, {x: p.x, y: p.y, r: style.joints.radius}, {
        fill: style.joints.color,
        stroke: style.joints.stroke ?? null,
        width: 1,
        alpha: style.joints.alpha ?? 0.95,
      });
    }
  }
}

/**
 * Stroke-only silhouette pass, used by the neon panel for a chromatic ghost.
 */
export function drawTestRiderOutline(g, pose, {color, width = 3, glow = 0, alpha = 1}) {
  if (!pose?.bike || !pose?.pelican) return;
  const s = {
    color,
    width,
    alpha,
    glow,
  };
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (glow > 0) {
    g.shadowColor = color;
    g.shadowBlur = glow;
  }
  for (const w of [pose.bike.rearWheel, pose.bike.frontWheel]) {
    g.beginPath();
    g.arc(w.x, w.y, w.r - 2, 0, TAU);
    g.stroke();
  }
  for (const l of pose.bike.frameLines ?? []) {
    g.beginPath();
    g.moveTo(l.x1, l.y1);
    g.lineTo(l.x2, l.y2);
    g.stroke();
  }
  for (const leg of [pose.pelican.legFar, pose.pelican.legNear]) {
    g.beginPath();
    g.moveTo(leg.hip.x, leg.hip.y);
    g.lineTo(leg.knee.x, leg.knee.y);
    g.lineTo(leg.ankle.x, leg.ankle.y);
    g.lineTo(leg.toe.x, leg.toe.y);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(pose.pelican.hip.x, pose.pelican.hip.y);
  g.lineTo(pose.pelican.shoulder.x, pose.pelican.shoulder.y);
  g.stroke();
  for (const wing of [pose.pelican.wingFar, pose.pelican.wingNear]) {
    g.beginPath();
    g.moveTo(wing.shoulder.x, wing.shoulder.y);
    g.lineTo(wing.elbow.x, wing.elbow.y);
    g.lineTo(wing.wrist.x, wing.wrist.y);
    g.stroke();
  }
  g.beginPath();
  g.arc(pose.pelican.head.x, pose.pelican.head.y, pose.pelican.head.r, 0, TAU);
  g.stroke();
  g.restore();
}

export const drawingPrimitives = {line, poly, circle, capsule, roundRect};
