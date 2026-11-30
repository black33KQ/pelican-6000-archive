// Pose -> panel transform for every field of PelicanPose v2.
//
// Contract §6.3 rotates the whole rig around the two-wheel contact midpoint, then
// scales and translates. F1's toPanelPose only knows the frozen §6.2 fields; this
// module walks the *whole* pose with a key registry so every extra field (neck
// ribbon, pouch bag, tail fan, foot outline, ...) is transformed exactly once.
//
// Kinds:
//   point object {x, y, ...}  -> rotate/scale/translate x,y, then transform the
//                                remaining numeric keys by their own kind
//   array of point objects    -> map element-wise
//   'len'   number            -> multiply by scale
//   'ang'   number            -> add slopeAngle
//   'raw'   number/bool/str   -> copied unchanged
// Anything else is an error, so a new pose field can never silently escape.

export const KEY_KINDS = Object.freeze({
  // geometry lengths
  r: 'len',
  rx: 'len',
  ry: 'len',
  width: 'len',
  widths: 'len',
  length: 'len',
  len: 'len',
  halfLen: 'len',
  thickness: 'len',
  radius: 'len',
  clawLen: 'len',
  offset: 'len',
  topOffset: 'len',
  scale: 'len',
  wheelbase: 'len',
  wheelRadius: 'len',
  crankRadius: 'len',
  tireRadius: 'len',
  rimRadius: 'len',
  tyreWidth: 'len',
  w: 'len',
  height: 'len',
  // tube widths (bike.tubeWidth.*)
  main: 'len',
  rear: 'len',
  fork: 'len',
  stem: 'len',
  bar: 'len',
  chain: 'len',
  head: 'len',

  // angles (add slopeAngle because the rig is drawn rotated onto the slope)
  angle: 'ang',
  angles: 'ang',
  pitch: 'ang',
  slopeAngle: 'slope',

  // untouched metadata
  version: 'raw',
  count: 'raw',
  index: 'raw',
  phase: 'raw',
  teeth: 'raw',
  spokeCount: 'raw',
  t: 'raw',
  worldX: 'raw',
  speed: 'raw',
  speedRatio: 'raw',
  dist: 'raw',
  pedalPhase: 'raw',
  wheelAngle: 'raw',
  crankAngle: 'raw',
  groundY: 'raw',
  localX: 'raw',
  panelIndex: 'raw',
  bobY: 'raw',
  swayX: 'raw',
  bodyPitch: 'raw',
  headBobY: 'raw',
  headSwayX: 'raw',
  neckSway: 'raw',
  pouchSag: 'raw',
  pouchAngle: 'raw',
  crestAngle: 'raw',
  tailAngle: 'raw',
  wingFlex: 'raw',
  beakLift: 'raw',
  pedalNearAngle: 'raw',
  pedalFarAngle: 'raw',
  rigId: 'raw',
  reach: 'raw',
  kneeAngle: 'raw',
});

const isSegment = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) &&
  Number.isFinite(v.x1) && Number.isFinite(v.y1) &&
  Number.isFinite(v.x2) && Number.isFinite(v.y2);

const isPoint = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) &&
  Number.isFinite(v.x) && Number.isFinite(v.y);

function fail(path, key, value) {
  throw new Error(
    'transformPose: no kind registered for "' + path + '.' + key + '" (' + value + '); ' +
      'add it to KEY_KINDS in src/rig/transform.js',
  );
}

function mapNumber(kind, v, scale, slope) {
  switch (kind) {
    case 'len':
      return v * scale;
    case 'ang':
      return v + slope;
    case 'raw':
      return v;
    default:
      return NaN;
  }
}

function walk(value, path, ctx) {
  if (value === null || value === undefined) return value;
  const type = typeof value;
  if (type === 'number') {
    const key = path.replace(/\[\d+\]/g, '').split('.').pop();
    const kind = KEY_KINDS[key];
    if (!kind) fail(path, key, value);
    if (kind === 'slope') return ctx.slope;
    if (!Number.isFinite(value)) return value;
    const out = mapNumber(kind, value, ctx.scale, ctx.slope);
    if (Number.isNaN(out)) fail(path, key, value);
    return out;
  }
  if (type === 'string' || type === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.map((item, i) => walk(item, path + '[' + i + ']', ctx));
  }
  if (isSegment(value)) {
    const a = walk({x: value.x1, y: value.y1}, path + '.x1y1', ctx);
    const b = walk({x: value.x2, y: value.y2}, path + '.x2y2', ctx);
    const out = {...value, x1: a.x, y1: a.y, x2: b.x, y2: b.y};
    return out;
  }
  if (isPoint(value)) {
    const cos = ctx.cos;
    const sin = ctx.sin;
    const x = value.x * ctx.scale;
    const y = value.y * ctx.scale;
    const out = {
      x: ctx.tx + x * cos - y * sin,
      y: ctx.ty + x * sin + y * cos,
    };
    for (const key of Object.keys(value)) {
      if (key === 'x' || key === 'y') continue;
      out[key] = walk(value[key], path + '.' + key, ctx);
    }
    return out;
  }
  if (type === 'object') {
    const out = {};
    for (const key of Object.keys(value)) out[key] = walk(value[key], path + '.' + key, ctx);
    return out;
  }
  return value;
}

/**
 * Transform a full PelicanPose v2 from rig-local coordinates to panel coordinates.
 * @param {object} pose
 * @param {{localX:number, groundY:number, slopeAngle?:number, scale?:number}} opts
 * @returns {object} new pose (input is never mutated)
 */
export function transformPose(pose, {localX = 0, groundY = 0, slopeAngle = 0, scale = 1} = {}) {
  if (!pose || typeof pose !== 'object') throw new TypeError('transformPose: pose required');
  const ctx = {
    cos: Math.cos(slopeAngle),
    sin: Math.sin(slopeAngle),
    scale,
    slope: slopeAngle,
    tx: localX,
    ty: groundY,
  };
  const out = walk(pose, 'pose', ctx);
  out.origin = {x: localX, y: groundY};
  out.scale = (pose.scale ?? 1) * scale;
  out.slopeAngle = slopeAngle;
  return out;
}

export default transformPose;
