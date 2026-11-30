// F4 scene registry: the 22 placeholder sections of the 177 s film, in world
// slot order, plus the frozen validation of the scene-module interface.
//
// Slot order is the world order of the long scroll:
//   slot 0 = Intro, slots 1..20 = S01..S20, slot 21 = Outro.
// buildSceneTable() validates every module before returning, so a broken module
// cannot reach the stage, the preview page or the render scripts.
//
// Two profiles exist:
//   'standard' - the delivered skeleton: every section declares bar2SpeedFactor 1,
//                quantizeFps null, a legal groundYAt and a legal cameraAt. v3.0
//                unlocks the mid-panel override slots: a standard module may use
//                a real hill / bridge (seam zones still forced to 840/slope 0),
//                a bar2SpeedFactor in [0,2], quantizeFps 8..12 and cameraAt.
//                All 22 shipped modules are bare skeletons (flat ground,
//                identity camera), except Intro which centres plate 0.
//   'probe'    - TEST/DIAGNOSTIC ONLY: exercises the four override slots
//                (bar2SpeedFactor / quantizeFps / groundYAt / cameraAt) to prove
//                the wiring and the seam return. Never used for delivery.
import {
  GROUND_Y,
  PANEL_WIDTH,
  SCENE_IDS,
  SEAM_MARGIN,
  TOTAL_DURATION,
  panelStartTime,
} from '../kit/constants.js';
import Intro from './Intro/index.js';
import S01 from './S01/index.js';
import S02 from './S02/index.js';
import S03 from './S03/index.js';
import S04 from './S04/index.js';
import S05 from './S05/index.js';
import S06 from './S06/index.js';
import S07 from './S07/index.js';
import S08 from './S08/index.js';
import S09 from './S09/index.js';
import S10 from './S10/index.js';
import S11 from './S11/index.js';
import S12 from './S12/index.js';
import S13 from './S13/index.js';
import S14 from './S14/index.js';
import S15 from './S15/index.js';
import S16 from './S16/index.js';
import S17 from './S17/index.js';
import S18 from './S18/index.js';
import S19 from './S19/index.js';
import S20 from './S20/index.js';
import Outro from './Outro/index.js';
import {makeMidHill, validateGroundCurve} from './kit/grounds.js';

/** Modules in world slot order (length 22; index === slot). */
export const SCENE_MODULES = Object.freeze([
  Intro,
  S01, S02, S03, S04, S05, S06, S07, S08, S09, S10,
  S11, S12, S13, S14, S15, S16, S17, S18, S19, S20,
  Outro,
]);

export const SCENE_COUNT = SCENE_MODULES.length;
export const SCENE_TOTAL_SLOTS = 22;
export const EXPECTED_ORDER = Object.freeze(['Intro', ...SCENE_IDS, 'Outro']);

/** The frozen scene-module members every section must expose (CONTRACT-F4 §2). */
export const REQUIRED_MEMBERS = Object.freeze([
  'id',
  'titleZh',
  'titleEn',
  'eraText',
  'freezeLocalT',
  'overrides',
  'drawBackground',
  'drawRider',
  'drawForeground',
]);

export const PROFILE_IDS = Object.freeze(['standard', 'probe']);

/**
 * Diagnostic override profile. Deliberately spread over four different sections
 * so one render proves all four slots at once. Seam safety is preserved by
 * construction: the hill is inside [360, 1140] (240 units clear of each seam
 * band) and the camera override is faded to zero by the stage in the 120-unit
 * seam zones.
 */
export const PROBE_PROFILE = Object.freeze({
  S03: Object.freeze({bar2SpeedFactor: 0.4}),
  S07: Object.freeze({quantizeFps: 12}),
  S11: Object.freeze({groundYAt: makeMidHill(360, 1140, 22)}),
  S15: Object.freeze({cameraAt: () => Object.freeze({zoom: 1.035, offsetX: -34, offsetY: -12})}),
});

export const OVERRIDE_PROFILES = Object.freeze({
  standard: null,
  probe: PROBE_PROFILE,
});

export const PROBE_NOTE =
  'probe profile is a diagnostic fixture (tests + preview toggle); the delivered film uses the standard profile';

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function checkCamera(g, where, errors) {
  let out;
  try {
    out = g.overrides.cameraAt(1.0);
  } catch (err) {
    errors.push(where + ': overrides.cameraAt threw (' + err.message + ')');
    return;
  }
  if (!out || typeof out !== 'object') {
    errors.push(where + ': overrides.cameraAt must return an object');
    return;
  }
  for (const key of ['zoom', 'offsetX', 'offsetY']) {
    if (!isFiniteNumber(out[key])) errors.push(where + ': cameraAt().' + key + ' must be a finite number');
  }
  if (isFiniteNumber(out.zoom) && (out.zoom < 0.25 || out.zoom > 4)) {
    errors.push(where + ': cameraAt().zoom out of usable range ' + out.zoom);
  }
}

function checkGround(g, where, errors) {
  if (typeof g.overrides.groundYAt !== 'function') return;
  const report = validateGroundCurve(g.overrides.groundYAt);
  if (!report.ok) {
    errors.push(where + ': overrides.groundYAt illegal — ' + report.reason);
    return;
  }
  // Seam zones are frozen: constant GROUND_Y, zero slope, so adjacent plates
  // always meet. The mid-panel band [120, 1380] is deliberately free.
  for (const x of [-120, 0, SEAM_MARGIN, PANEL_WIDTH / 2, PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH, PANEL_WIDTH + 120]) {
    const y = g.overrides.groundYAt(x);
    if (!isFiniteNumber(y)) {
      errors.push(where + ': overrides.groundYAt(' + x + ') must be a finite number');
      return;
    }
  }
  for (let x = -120; x <= SEAM_MARGIN; x += 2) {
    const y = g.overrides.groundYAt(x);
    if (Math.abs(y - GROUND_Y) > 1e-9) {
      errors.push(where + ': left seam zone GROUND_Y broken at localX ' + x + ' (y ' + y + ')');
      return;
    }
  }
  for (let x = PANEL_WIDTH - SEAM_MARGIN; x <= PANEL_WIDTH + 120; x += 2) {
    const y = g.overrides.groundYAt(x);
    if (Math.abs(y - GROUND_Y) > 1e-9) {
      errors.push(where + ': right seam zone GROUND_Y broken at localX ' + x + ' (y ' + y + ')');
      return;
    }
  }
}

/**
 * Validate a scene table against the frozen interface.
 * @returns {{ok: boolean, errors: string[], count: number}}
 */
export function validateSceneTable(table) {
  const errors = [];
  if (!Array.isArray(table)) return {ok: false, errors: ['scene table must be an array'], count: 0};
  if (table.length !== SCENE_TOTAL_SLOTS) {
    errors.push('expected ' + SCENE_TOTAL_SLOTS + ' sections, got ' + table.length);
  }
  table.forEach((scene, index) => {
    const where = 'slot ' + index + ' (' + (scene && scene.id) + ')';
    if (!scene || typeof scene !== 'object') {
      errors.push(where + ': not an object');
      return;
    }
    for (const key of REQUIRED_MEMBERS) {
      if (!(key in scene)) errors.push(where + ': missing member "' + key + '"');
    }
    if (scene.slot !== index) errors.push(where + ': slot field is ' + scene.slot + ', expected ' + index);
    const expectedId = EXPECTED_ORDER[index];
    if (scene.id !== expectedId) errors.push(where + ': id must be "' + expectedId + '"');
    for (const key of ['drawBackground', 'drawRider', 'drawForeground']) {
      if (typeof scene[key] !== 'function') errors.push(where + ': ' + key + ' must be a function');
    }
    for (const key of ['titleZh', 'titleEn', 'eraText']) {
      if (typeof scene[key] !== 'string' || scene[key].trim() === '') {
        errors.push(where + ': ' + key + ' must be a non-empty string');
      }
    }
    if (!isFiniteNumber(scene.freezeLocalT) || scene.freezeLocalT < 0) {
      errors.push(where + ': freezeLocalT must be a finite number >= 0');
    }
    const ov = scene.overrides;
    if (!ov || typeof ov !== 'object') {
      errors.push(where + ': overrides missing');
      return;
    }
    if (!isFiniteNumber(ov.bar2SpeedFactor) || ov.bar2SpeedFactor < 0 || ov.bar2SpeedFactor > 2) {
      errors.push(where + ': overrides.bar2SpeedFactor must be a finite number in [0,2]');
    }
    if (ov.quantizeFps !== null && (!isFiniteNumber(ov.quantizeFps) || ov.quantizeFps < 8 || ov.quantizeFps > 12)) {
      errors.push(where + ': overrides.quantizeFps must be null or a number in [8,12]');
    }
    if (typeof ov.groundYAt !== 'function') errors.push(where + ': overrides.groundYAt must be a function');
    else checkGround(scene, where, errors);
    if (typeof ov.cameraAt !== 'function') errors.push(where + ': overrides.cameraAt must be a function');
    else checkCamera(scene, where, errors);
  });
  return {ok: errors.length === 0, errors, count: table.length};
}

function withProfile(scene, entry) {
  if (!entry) return scene;
  const merged = {...scene.overrides, ...entry};
  return Object.freeze({
    ...scene,
    overrides: Object.freeze({
      bar2SpeedFactor: merged.bar2SpeedFactor,
      quantizeFps: merged.quantizeFps,
      groundYAt: merged.groundYAt,
      cameraAt: merged.cameraAt,
    }),
  });
}

/**
 * Build (and validate) the 22-section scene table for a profile.
 * @param {{profile?: 'standard'|'probe'}} [options]
 */
export function buildSceneTable({profile = 'standard'} = {}) {
  if (!PROFILE_IDS.includes(profile)) {
    throw new Error('buildSceneTable: unknown profile "' + profile + '" (use ' + PROFILE_IDS.join('/') + ')');
  }
  const overlay = OVERRIDE_PROFILES[profile];
  const table = SCENE_MODULES.map((scene, index) =>
    withProfile(scene, overlay ? overlay[scene.id] ?? null : null),
  );
  const report = validateSceneTable(table);
  if (!report.ok) {
    throw new Error('buildSceneTable(' + profile + ') failed validation:\n' + report.errors.join('\n'));
  }
  return Object.freeze(table);
}

/** The delivered skeleton (standard profile). */
export const SCENE_TABLE = buildSceneTable({profile: 'standard'});

/** Compact declarations used by tests, the HUD and the handoff docs. */
export function sceneDeclarations(table = SCENE_TABLE) {
  return table.map((scene) => ({
    slot: scene.slot,
    id: scene.id,
    titleZh: scene.titleZh,
    titleEn: scene.titleEn,
    eraText: scene.eraText,
    freezeLocalT: scene.freezeLocalT,
    start: panelStartTime(scene.slot),
    end:
      scene.slot <= 0
        ? panelStartTime(1)
        : scene.slot >= 21
          ? TOTAL_DURATION
          : panelStartTime(scene.slot + 1),
    bar2SpeedFactor: scene.overrides.bar2SpeedFactor,
    quantizeFps: scene.overrides.quantizeFps,
    status: scene.status ?? 'unknown',
  }));
}

export function sectionIdForSlot(slot) {
  return EXPECTED_ORDER[slot];
}

export default SCENE_TABLE;
