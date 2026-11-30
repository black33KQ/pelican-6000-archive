// Single worldX rider track with smooth bar-2 speed compensation, camera and
// panel-local pose transforms. Pure functions of t / config only.
// See brief/CONTRACT.md §4 and §6.3.
import {
  BAR2_TRANSITION_W,
  BASE_SCALE,
  CAMERA_LAG,
  CAMERA_Y,
  CRANK_RADIUS,
  CROSS_COUNT,
  FIRST_CROSS_TIME,
  GROUND_Y,
  GUTTER,
  INTRO_START_X,
  PANEL_WIDTH,
  PITCH,
  R_WHEEL,
  SCENE_DURATION,
  SEAM_MARGIN,
  TOTAL_DURATION,
  V_STD,
  ZOOM_PULSE_AMPLITUDE,
  ZOOM_PULSE_HALF_WIDTH,
  panelLeft,
  seamX,
} from '../kit/constants.js';
import {tCross} from '../beat/timeline.js';

// v3.0: 4 bars at 120 BPM. The middle high-light zone is bars 2–3
// (u in [0.25, 0.75] = localT 2..6 s); bars 1 and 4 carry the symmetric
// compensation lobes so s(0)=s(1)=1 and the normalized area stays exactly 1.
const A1 = 0.25;
const A2 = 0.75;
const W = BAR2_TRANSITION_W;
const COMP_WINDOW = A1; // width of each compensation lobe
const TWO_PI = Math.PI * 2;
const EPS = 1e-9;

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const clamp01 = (x) => clamp(x, 0, 1);

/** Classic C1 smoothstep from 0 to 1. */
export function smoothstep01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

// ---------------------------------------------------------------------------
// Bar-2 dip + compensation shapes (normalized panel time u in [0,1])
// ---------------------------------------------------------------------------

/** 0 -> 1 -> 0 envelope with smoothstep ramps of width W and a plateau of 1. */
export function bar2Dip(u) {
  if (u <= A1 || u >= A2) return 0;
  if (u < A1 + W) return smoothstep01((u - A1) / W);
  if (u > A2 - W) return 1 - smoothstep01((u - (A2 - W)) / W);
  return 1;
}

const smoothstepIntegral = (q) => q ** 3 - 0.5 * q ** 4; // integral of 3q^2-2q^3

export function bar2DipIntegral(u) {
  if (u <= A1) return 0;
  if (u < A1 + W) {
    const q = (u - A1) / W;
    return W * smoothstepIntegral(q);
  }
  const firstRamp = 0.5 * W;
  if (u <= A2 - W) return firstRamp + (u - (A1 + W));
  if (u < A2) {
    const q = (u - (A2 - W)) / W;
    return firstRamp + (A2 - A1 - 2 * W) + W * (q - smoothstepIntegral(q));
  }
  return A2 - A1 - W;
}

function g1(u) {
  if (u <= 0 || u >= A1) return 0;
  return Math.sin((3 * Math.PI * u) / A1) ** 2;
}

function G1(u) {
  if (u <= 0) return 0;
  const t = clamp01(u / A1) * A1;
  return t / 2 - (A1 / (12 * Math.PI)) * Math.sin((6 * Math.PI * t) / A1);
}

function g3(u) {
  return g1(u - A2);
}

function G3(u) {
  return G1(clamp(u - A2, 0, A1));
}

function compensationAmplitude(f) {
  // Total compensation area must equal the missing dip area:
  // c * (A1/2 + A1/2) = (1-f) * ((A2-A1) - W).
  return (1 - f) * ((A2 - A1) - W) / COMP_WINDOW;
}

/** Normalized speed s(u) for a scene panel. s(0)=s(1)=1; integral_0^1 s du = 1. */
export function panelSpeedProfile(u, f = 1) {
  const uu = clamp01(u);
  const ff = clamp(Number(f), 0, 2);
  const dip = bar2Dip(uu);
  const c = compensationAmplitude(ff);
  const gg1 = g1(uu);
  const gg3 = g3(uu);
  const s = 1 - (1 - ff) * dip + c * (gg1 + gg3);
  return {s, f: ff, dip, comp: c * (gg1 + gg3), g1: gg1, g3: gg3};
}

/** Integral of s from 0 to u. Exactly 1 at u=1. */
export function panelSpeedIntegral(u, f = 1) {
  const uu = clamp01(u);
  const ff = clamp(Number(f), 0, 2);
  const c = compensationAmplitude(ff);
  return uu - (1 - ff) * bar2DipIntegral(uu) + c * (G1(uu) + G3(uu));
}

/** Full normalized area check helper. */
export function panelSpeedArea(f = 1) {
  return panelSpeedIntegral(1, f);
}

// ---------------------------------------------------------------------------
// Intro profile: starts from rest at INTRO_START_X until seamX(1) at t=5.
// ---------------------------------------------------------------------------

const INTRO_DISTANCE = seamX(1) - INTRO_START_X; // 1505 - 300 = 1205 under PANEL_WIDTH=1500
const INTRO_A = 2 * (INTRO_DISTANCE / (5 * V_STD)) - 1; // solves area = 1205

export const INTRO_PROFILE = Object.freeze({distance: INTRO_DISTANCE, a: INTRO_A});

export function introSpeedProfile(u) {
  const uu = clamp01(u);
  return smoothstep01(uu) + INTRO_A * Math.sin(Math.PI * uu) ** 2;
}

export function introSpeedIntegral(u) {
  const uu = clamp01(u);
  return (
    uu ** 3 -
    0.5 * uu ** 4 +
    INTRO_A * (uu / 2 - Math.sin(TWO_PI * uu) / (4 * Math.PI))
  );
}

export function introWorldXAt(t) {
  const u = clamp01(t / 5);
  return INTRO_START_X + 5 * V_STD * introSpeedIntegral(u);
}

// ---------------------------------------------------------------------------
// Motion config: per-panel bar2SpeedFactor (slot 0/21 unused)
// ---------------------------------------------------------------------------

/** F1 test-panel factors. Must match the test panel overrides in demo panels. */
export const F1_PANEL_FACTORS = Object.freeze(
  (() => {
    const arr = new Array(22).fill(null);
    for (let k = 1; k <= 20; k++) arr[k] = 1;
    arr[1] = 0.0; // TEST-B: full mid-panel freeze
    arr[2] = 0.5; // TEST-C: half speed
    return arr;
  })(),
);

function normalizeFactors(factors) {
  const arr = new Array(22).fill(null);
  for (let k = 1; k <= 20; k++) arr[k] = 1;
  if (factors) {
    for (let k = 1; k <= 20; k++) {
      const f = factors[k];
      if (f !== undefined && f !== null) {
        if (!Number.isFinite(f) || f < 0 || f > 2) {
          throw new RangeError(`bar2SpeedFactor for panel ${k} must be in [0,2], got ${f}`);
        }
        arr[k] = f;
      }
    }
  }
  return Object.freeze(arr);
}

/** Which panel contains t, and its local time. */
export function splitPanelTime(t) {
  const tt = clamp(t, 0, TOTAL_DURATION);
  if (tt < FIRST_CROSS_TIME) return {panelIndex: 0, localT: tt};
  if (tt < FIRST_CROSS_TIME + 20 * SCENE_DURATION) {
    const panelIndex = Math.floor((tt - FIRST_CROSS_TIME) / SCENE_DURATION) + 1;
    const localT = tt - (FIRST_CROSS_TIME + SCENE_DURATION * (panelIndex - 1));
    return {panelIndex, localT};
  }
  return {panelIndex: 21, localT: tt - (FIRST_CROSS_TIME + 20 * SCENE_DURATION)};
}

// ---------------------------------------------------------------------------
// Factory-bound pure track
// ---------------------------------------------------------------------------

export function createRiderTrack(options = {}) {
  const factors = normalizeFactors(options.bar2SpeedFactors);

  function worldXAt(t) {
    if (!Number.isFinite(t)) throw new TypeError(`worldXAt: t must be finite, got ${t}`);
    if (t <= 0) return INTRO_START_X;
    if (t > TOTAL_DURATION) return worldXAt(TOTAL_DURATION);
    if (t < FIRST_CROSS_TIME) return introWorldXAt(t);
    if (t < FIRST_CROSS_TIME + 20 * SCENE_DURATION) {
      const {panelIndex, localT} = splitPanelTime(t);
      const f = factors[panelIndex];
      return panelLeft(panelIndex) - GUTTER / 2 + PITCH * panelSpeedIntegral(localT / SCENE_DURATION, f);
    }
    return seamX(CROSS_COUNT) + V_STD * (t - (FIRST_CROSS_TIME + 20 * SCENE_DURATION));
  }

  function speedAt(t) {
    if (!Number.isFinite(t)) throw new TypeError(`speedAt: t must be finite, got ${t}`);
    if (t <= 0) return introSpeedProfile(0) * V_STD;
    if (t > TOTAL_DURATION) return speedAt(TOTAL_DURATION);
    if (t < FIRST_CROSS_TIME) return introSpeedProfile(t / 5) * V_STD;
    if (t < FIRST_CROSS_TIME + 20 * SCENE_DURATION) {
      const {panelIndex, localT} = splitPanelTime(t);
      return panelSpeedProfile(localT / SCENE_DURATION, factors[panelIndex]).s * V_STD;
    }
    return V_STD;
  }

  const speedRatioAt = (t) => speedAt(t) / V_STD;
  const distAt = (t) => worldXAt(t) - worldXAt(0);

  function pedalPhaseAt(t) {
    return distAt(t) / V_STD;
  }

  function riderStateAt(t) {
    const tt = clamp(t, 0, TOTAL_DURATION);
    const worldX = worldXAt(tt);
    const speed = speedAt(tt);
    const dist = worldX - INTRO_START_X;
    const pedalPhase = dist / V_STD;
    const {panelIndex, localT} = splitPanelTime(tt);
    return {
      t: tt,
      worldX,
      speed,
      speedRatio: speed / V_STD,
      dist,
      pedalPhase,
      wheelAngle: dist / R_WHEEL,
      crankAngle: TWO_PI * pedalPhase,
      activePanel: panelIndex,
      activeLocalT: localT,
    };
  }

  /** Camera purely follows worldX with a fixed lag; fixed y; crossing zoom pulse. */
  function cameraAt(t) {
    const tt = clamp(t, 0, TOTAL_DURATION);
    const cameraX = worldXAt(Math.max(0, tt - CAMERA_LAG));
    const pulse = crossingPulseAt(tt);
    const zoom = 1 + ZOOM_PULSE_AMPLITUDE * pulse.value;
    return {
      cameraX,
      cameraY: CAMERA_Y,
      baseScale: BASE_SCALE,
      zoom,
      scale: BASE_SCALE * zoom,
      pulse: pulse.value,
      pulseCrossing: pulse.index,
      pulseDelta: pulse.delta,
    };
  }

  function getPanelRiderView(panelIndex, t, groundYAt = () => GROUND_Y) {
    const rider = riderStateAt(t);
    const localX = rider.worldX - panelLeft(panelIndex);
    const groundY = groundYAt(localX);
    const slopeAngle = groundSlopeAt(groundYAt, localX);
    return {
      ...rider,
      panelIndex,
      localX,
      groundY,
      slopeAngle,
      panelBar2SpeedFactor: factors[panelIndex],
    };
  }

  return Object.freeze({
    factors,
    worldXAt,
    speedAt,
    speedRatioAt,
    distAt,
    pedalPhaseAt,
    riderStateAt,
    cameraAt,
    getPanelRiderView,
  });
}

const defaultTrack = createRiderTrack({bar2SpeedFactors: F1_PANEL_FACTORS});

export const worldXAt = defaultTrack.worldXAt;
export const speedAt = defaultTrack.speedAt;
export const speedRatioAt = defaultTrack.speedRatioAt;
export const distAt = defaultTrack.distAt;
export const pedalPhaseAt = defaultTrack.pedalPhaseAt;
export const riderStateAt = defaultTrack.riderStateAt;
export const cameraAt = defaultTrack.cameraAt;
export const getPanelRiderView = defaultTrack.getPanelRiderView;
export const F1_TRACK_FACTORS = defaultTrack.factors;

/** Smooth pulse around the nearest seam crossing. Zero for |delta| > 0.4 s. */
export function crossingPulseAt(t) {
  const index = clamp(
    Math.round((t - FIRST_CROSS_TIME) / SCENE_DURATION) + 1,
    1,
    CROSS_COUNT,
  );
  const crossingTime = tCross(index);
  const delta = t - crossingTime;
  if (Math.abs(delta) > ZOOM_PULSE_HALF_WIDTH) {
    return {index, time: crossingTime, delta, value: 0};
  }
  const c = Math.cos((Math.PI * delta) / (2 * ZOOM_PULSE_HALF_WIDTH));
  return {index, time: crossingTime, delta, value: c * c};
}

/** Numerical slope of a ground function, as a canvas-space angle (radians). */
export function groundSlopeAt(groundYAt, localX, eps = 0.25) {
  const x1 = localX - eps;
  const x2 = localX + eps;
  const dy = groundYAt(x2) - groundYAt(x1);
  return Math.atan2(dy, x2 - x1);
}

/** Seam-safe weight for per-panel camera overrides. 0 at localX<=120 or >=1380. */
export function seamSafeCameraWeight(localX) {
  const left = smoothstep01((localX - SEAM_MARGIN) / SEAM_MARGIN);
  const right = smoothstep01((PANEL_WIDTH - SEAM_MARGIN - localX) / SEAM_MARGIN);
  return clamp01(left * right);
}

// ---------------------------------------------------------------------------
// Pose transform: rig local (origin = wheel-contact midpoint) -> panel coords
// ---------------------------------------------------------------------------

function rotatePoint(p, cos, sin, scale, tx, ty) {
  const x = p.x * scale;
  const y = p.y * scale;
  return {x: tx + x * cos - y * sin, y: ty + x * sin + y * cos};
}

function mapPoint(p, ctx) {
  return p ? rotatePoint(p, ctx.cos, ctx.sin, ctx.scale, ctx.tx, ctx.ty) : p;
}

function mapCircle(c, ctx) {
  if (!c) return c;
  const p = mapPoint(c, ctx);
  return {...c, ...p, r: (c.r ?? 0) * ctx.scale, angle: (c.angle ?? 0) + ctx.slope};
}

function mapPedal(p, ctx) {
  return p ? mapPoint(p, ctx) : p;
}

function mapLeg(leg, ctx) {
  if (!leg) return leg;
  return {
    hip: mapPoint(leg.hip, ctx),
    knee: mapPoint(leg.knee, ctx),
    ankle: mapPoint(leg.ankle, ctx),
    heel: mapPoint(leg.heel, ctx),
    toe: mapPoint(leg.toe, ctx),
  };
}

function mapWing(wing, ctx) {
  if (!wing) return wing;
  return {
    shoulder: mapPoint(wing.shoulder, ctx),
    elbow: mapPoint(wing.elbow, ctx),
    wrist: mapPoint(wing.wrist, ctx),
    grip: mapPoint(wing.grip, ctx),
  };
}

/**
 * Rotate/scale/translate a rig pose into panel coordinates.
 * Rotation is around the rig origin (wheel-contact midpoint), so both wheel
 * contacts stay on the slope line through (localX, groundY).
 */
export function toPanelPose(pose, {localX, groundY, slopeAngle = 0, scale = 1}) {
  const ctx = {
    cos: Math.cos(slopeAngle),
    sin: Math.sin(slopeAngle),
    scale,
    tx: localX,
    ty: groundY,
    slope: slopeAngle,
  };
  const bike = pose.bike ?? {};
  const pelican = pose.pelican ?? {};
  return {
    ...pose,
    version: pose.version ?? 1,
    origin: {x: localX, y: groundY},
    scale: (pose.scale ?? 1) * scale,
    slopeAngle,
    bike: {
      ...bike,
      rearWheel: mapCircle(bike.rearWheel, ctx),
      frontWheel: mapCircle(bike.frontWheel, ctx),
      crank: mapCircle(bike.crank, ctx),
      pedalNear: mapPedal(bike.pedalNear, ctx),
      pedalFar: mapPedal(bike.pedalFar, ctx),
      seat: mapPoint(bike.seat, ctx),
      handlebarGrip: mapPoint(bike.handlebarGrip, ctx),
      // Optional convenience anchors used by styling helpers.
      rearHub: mapPoint(bike.rearHub, ctx),
      frontHub: mapPoint(bike.frontHub, ctx),
      bottomBracket: mapPoint(bike.bottomBracket, ctx),
      headTube: mapPoint(bike.headTube, ctx),
      frameLines: (bike.frameLines ?? []).map((line) => {
        const a = mapPoint({x: line.x1, y: line.y1}, ctx);
        const b = mapPoint({x: line.x2, y: line.y2}, ctx);
        return {...line, x1: a.x, y1: a.y, x2: b.x, y2: b.y};
      }),
    },
    pelican: {
      ...pelican,
      hip: mapPoint(pelican.hip, ctx),
      torso: pelican.torso
        ? {
            ...mapPoint(pelican.torso, ctx),
            angle: (pelican.torso.angle ?? 0) + slopeAngle,
            width: (pelican.torso.width ?? 0) * scale,
            height: (pelican.torso.height ?? 0) * scale,
          }
        : pelican.torso,
      shoulder: mapPoint(pelican.shoulder, ctx),
      neck: mapPoint(pelican.neck, ctx),
      head: mapCircle(pelican.head, ctx),
      beak: pelican.beak
        ? {
            ...mapPoint(pelican.beak, ctx),
            length: (pelican.beak.length ?? 0) * scale,
            angle: (pelican.beak.angle ?? 0) + slopeAngle,
          }
        : pelican.beak,
      pouch: pelican.pouch
        ? {
            ...mapPoint(pelican.pouch, ctx),
            rx: (pelican.pouch.rx ?? 0) * scale,
            ry: (pelican.pouch.ry ?? 0) * scale,
            angle: (pelican.pouch.angle ?? 0) + slopeAngle,
          }
        : pelican.pouch,
      legNear: mapLeg(pelican.legNear, ctx),
      legFar: mapLeg(pelican.legFar, ctx),
      wingNear: mapWing(pelican.wingNear, ctx),
      wingFar: mapWing(pelican.wingFar, ctx),
    },
  };
}

/** The shared stage's ground baseline, exported for tests and scenes. */
export const STANDARD_GROUND_Y = GROUND_Y;

export const _internal = {
  A1,
  A2,
  W,
  g1,
  G1,
  g3,
  G3,
  smoothstepIntegral,
  compensationAmplitude,
  clamp01,
  EPS,
};
