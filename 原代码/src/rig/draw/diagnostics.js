// Diagnostic overlay: joint dots, bone chains, crank circle, contact markers and
// a numeric HUD. Completely separate from drawNeutralRider - the clean版本 never
// imports this module, and the diagnostic version only draws it on request.
import {TAU, dist} from '../mathx.js';
import {withAlpha} from './primitives.js';

const C = {
  bone: '#1F6FEB',
  boneFar: '#8A4FD8',
  joint: '#FF3B6B',
  jointFill: '#FFFFFF',
  crank: '#0FA36B',
  contact: '#E8890C',
  axis: 'rgba(40,32,24,0.45)',
  text: '#141210',
  textDim: 'rgba(20,18,16,0.66)',
  panel: 'rgba(255,253,247,0.86)',
};

function chain(g, pts, color, w, dash) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.setLineDash(dash ?? []);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
  g.restore();
}

function dot(g, p, r, fill, stroke, w) {
  g.save();
  g.beginPath();
  g.arc(p.x, p.y, r, 0, TAU);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  g.strokeStyle = stroke;
  g.lineWidth = w;
  g.stroke();
  g.restore();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} pose panel-space pose
 * @param {{scale?:number, compact?:boolean, t?:number, fps?:number, frame?:number,
 *          totalFrames?:number, timeScale?:number, phaseLabel?:string, cellIndex?:number}} opts
 */
export function drawRigDiagnostics(g, pose, opts = {}) {
  const S = opts.scale ?? 1;
  const compact = opts.compact ?? false;
  const pel = pose.pelican;
  const bike = pose.bike;
  const u = (v) => v / S;
  const lw = (v) => v / S;

  // Crank circle + pedal sweep.
  g.save();
  g.strokeStyle = withAlpha(C.crank, 0.55);
  g.lineWidth = lw(1.3);
  g.setLineDash([u(3), u(3)]);
  g.beginPath();
  g.arc(bike.bottomBracket.x, bike.bottomBracket.y, bike.crank.r, 0, TAU);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(bike.crank.x, bike.crank.y);
  g.lineTo(bike.pedalNear.x, bike.pedalNear.y);
  g.strokeStyle = withAlpha(C.crank, 0.8);
  g.stroke();
  g.restore();

  // Ground reference + wheel contact ticks.
  const groundY = bike.rearWheel.y + bike.rearWheel.r;
  g.save();
  g.strokeStyle = withAlpha(C.axis, 0.8);
  g.lineWidth = lw(1.0);
  g.setLineDash([u(6), u(4)]);
  g.beginPath();
  g.moveTo(bike.rearWheel.x - 40, groundY);
  g.lineTo(bike.frontWheel.x + 40, groundY);
  g.stroke();
  g.restore();
  for (const w of [bike.rearWheel, bike.frontWheel]) {
    dot(g, {x: w.x, y: groundY}, u(2.0), C.contact, C.text, lw(0.8));
  }

  // Bone chains.
  chain(g, [pel.hip, pel.legNear.knee, pel.legNear.ankle], C.bone, lw(1.6));
  chain(g, [pel.hip, pel.legFar.knee, pel.legFar.ankle], withAlpha(C.boneFar, 0.9), lw(1.4), [u(4), u(3)]);
  chain(g, [pel.hip, pel.shoulder], withAlpha(C.bone, 0.75), lw(1.5));
  chain(g, [pel.wingNear.shoulder, pel.wingNear.elbow, pel.wingNear.wrist, pel.wingNear.grip], withAlpha(C.bone, 0.9), lw(1.5));
  chain(g, [pel.wingFar.shoulder, pel.wingFar.elbow, pel.wingFar.wrist, pel.wingFar.grip], withAlpha(C.boneFar, 0.8), lw(1.3), [u(4), u(3)]);
  chain(g, pel.neckDetail.path, withAlpha(C.bone, 0.7), lw(1.2));

  // Joints.
  const joints = [
    ['hip', pel.hip],
    ['kneeNear', pel.legNear.knee],
    ['ankleNear', pel.legNear.ankle],
    ['toeNear', pel.legNear.toe],
    ['kneeFar', pel.legFar.knee],
    ['ankleFar', pel.legFar.ankle],
    ['shoulder', pel.shoulder],
    ['elbow', pel.wingNear.elbow],
    ['wrist', pel.wingNear.wrist],
    ['grip', pel.wingNear.grip],
    ['head', pel.head],
    ['beak', pel.beakDetail.tip],
    ['pouch', pel.beakDetail.pouch.deepest],
    ['bb', bike.bottomBracket],
    ['pedalNear', bike.pedalNear],
    ['pedalFar', bike.pedalFar],
  ];
  for (const [name, p] of joints) {
    if (!p) continue;
    dot(g, p, u(2.3), C.jointFill, C.joint, lw(1.0));
    if (!compact) {
      g.save();
      g.font = '600 ' + u(9).toFixed(2) + 'px Consolas, monospace';
      g.fillStyle = withAlpha(C.text, 0.85);
      g.fillText(name, p.x + u(4), p.y - u(3.5));
      g.restore();
    }
  }

  // Foot / pedal contact markers.
  const foot = pel.legNear.foot;
  if (foot) {
    g.save();
    g.strokeStyle = C.contact;
    g.lineWidth = lw(1.2);
    g.beginPath();
    g.moveTo(foot.soleRear.x, foot.soleRear.y + u(1.2));
    g.lineTo(foot.soleFront.x, foot.soleFront.y + u(1.2));
    g.stroke();
    g.beginPath();
    g.moveTo(foot.soleRear.x, foot.soleRear.y - u(2.4));
    g.lineTo(foot.soleRear.x, foot.soleRear.y + u(3.2));
    g.moveTo(foot.soleFront.x, foot.soleFront.y - u(2.4));
    g.lineTo(foot.soleFront.x, foot.soleFront.y + u(3.2));
    g.stroke();
    g.restore();
  }

  if (compact) return pose;

  // HUD block.
  const bbX = bike.rearWheel.x - bike.rearWheel.r - 26;
  const bbY = -352;
  const lines = [
    'F2 RIG · PelicanPose v' + pose.version,
    'phase ' + (pose.meta?.pedalPhase ?? 0).toFixed(4) + '  crank ' + (((pose.meta?.crankAngle ?? 0) * 180) / Math.PI).toFixed(1) + '°',
    'dist ' + (pose.meta?.dist ?? 0).toFixed(2) + '  wheel ' + (((pose.meta?.wheelAngle ?? 0) * 180) / Math.PI).toFixed(1) + '°',
    'knee near ' + pel.legNear.kneeAngle.toFixed(1) + '°  far ' + pel.legFar.kneeAngle.toFixed(1) + '°',
    'thigh ' + dist(pel.legNear.knee, pel.legNear.hip).toFixed(2) + '  shin ' + dist(pel.legNear.ankle, pel.legNear.knee).toFixed(2),
    'sole gap ' + (foot ? (foot.pedal.topA.y - foot.soleRear.y).toFixed(2) : 'n/a'),
    'grip-wing ' + dist(pel.wingNear.wrist, pel.wingNear.grip).toFixed(2),
    opts.t !== undefined ? 't ' + opts.t.toFixed(3) + ' s' : null,
    opts.frame !== undefined ? 'frame ' + opts.frame + '/' + opts.totalFrames + ' @' + opts.fps : null,
    opts.timeScale !== undefined ? 'time scale ' + opts.timeScale.toFixed(3) + 'x' : null,
  ].filter(Boolean);

  const pad = u(8);
  const fh = u(13);
  g.save();
  g.font = '600 ' + u(10.5).toFixed(2) + 'px Consolas, "Cascadia Mono", monospace';
  let wMax = 0;
  for (const l of lines) wMax = Math.max(wMax, g.measureText(l).width);
  g.fillStyle = C.panel;
  g.strokeStyle = withAlpha(C.text, 0.35);
  g.lineWidth = lw(1);
  g.beginPath();
  g.rect(bbX - pad, bbY - pad - u(2), wMax + pad * 2, lines.length * fh + pad * 1.6);
  g.fill();
  g.stroke();
  g.fillStyle = C.text;
  g.textBaseline = 'top';
  lines.forEach((l, i) => {
    g.fillStyle = i === 0 ? C.text : C.textDim;
    g.fillText(l, bbX, bbY + i * fh);
  });
  g.restore();

  return pose;
}

export default drawRigDiagnostics;
