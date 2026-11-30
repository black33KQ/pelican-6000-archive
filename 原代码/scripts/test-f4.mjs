#!/usr/bin/env node
// scripts/test-f4.mjs - F4 acceptance suite (placeholder skeleton + toolchain).
//
//   node scripts/test-f4.mjs                      # everything
//   node scripts/test-f4.mjs --skip-tools         # no tool re-runs (fast)
//   node scripts/test-f4.mjs --skip-deliverables  # no ffprobe on the delivered MP4s
//   node scripts/test-f4.mjs --only F4-01,F4-16   # subset
//
// Groups:
//   F4-01..08  registry / frozen scene interface / minimal era label / honesty
//   F4-09..13  177.000 s timeline continuity, frame maths, boundary ownership
//   F4-14..20  the 21 seams: worldX, localX, ground, pose identity, camera, render
//   F4-21..26  overrides slots (bar2SpeedFactor / quantizeFps / groundYAt / cameraAt)
//   F4-27..31  purity: static scan, op-stream determinism, per-scene isolation
//   F4-32..36  the three tools really run; delivered artifacts verify; preview page
//
// Output: reports/F4/f4-test-results.json
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {makeMockCanvas} from './lib/mockCanvas.mjs';
import {ffprobeJson, parseArgs} from './lib/remotion.mjs';
import {
  BASE_SCALE, GROUND_Y, GUTTER, INTRO_CAM_OFFSET, PANEL_HEIGHT, PANEL_WIDTH, PITCH, SEAM_MARGIN, TOTAL_DURATION, V_STD, VIEW_WIDTH, seamX,
} from '../src/kit/constants.js';
import {CROSS_COUNT, getSectionSpans, getTimelineState, sectionAt, tCross} from '../src/beat/timeline.js';
import {computeStageFrame, poseWorldAnchors, renderStage} from '../src/world/stageRenderer.js';
import {solvePose} from '../src/rig/pose.js';
import {f3PanelPose} from '../src/world/f3/stage.js';
import {PROBE_PROFILE, SCENE_MODULES, SCENE_TABLE, buildSceneTable, sceneDeclarations, validateSceneTable} from '../src/scenes/registry.js';
import {EXPECTED_ORDER, REQUIRED_MEMBERS} from '../src/scenes/registry.js';
import {makeMidHill, validateGroundCurve} from '../src/scenes/kit/grounds.js';
import {buildFilmTrack, factorsFromScenes} from '../src/scenes/track.js';
import {FILM, FILM_FPS, FILM_FRAME_COUNT, FILM_SCENES, FILM_TRACK} from '../src/scenes/film.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
if (args.has('help')) {
  console.log('usage: node scripts/test-f4.mjs [--skip-tools] [--skip-deliverables] [--only id,id,...] [--report dir]');
  process.exit(0);
}
const SKIP_TOOLS = args.has('skip-tools');
const SKIP_DELIVERABLES = args.has('skip-deliverables');
const ONLY = (args.get('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const REPORTS = path.resolve(ROOT, args.get('report-dir', 'reports/F4'));
const OUT = path.resolve(ROOT, 'output/previews/F4');
const SELF = path.resolve(ROOT, '.tmp/f4-selftest');
const NODE = process.execPath;

const results = [];
const selected = (id) => ONLY.length === 0 || ONLY.includes(id);
const SKIP = (detail) => ({__skipped: true, detail});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function near(a, b, eps, label) {
  if (!(Math.abs(a - b) <= eps)) throw new Error(label + ': ' + a + ' vs ' + b + ' (eps ' + eps + ')');
  return a;
}

function recordOutcome(id, title, outcome, ms) {
  if (outcome && typeof outcome === 'object' && outcome.__skipped) {
    results.push({id, title, pass: null, skipped: true, ms, detail: outcome.detail});
    console.log('SKIP ' + id + ' ' + title + ' (' + ms + 'ms) :: ' + String(outcome.detail).slice(0, 320));
    return;
  }
  const detail = outcome === undefined ? null : outcome;
  results.push({id, title, pass: true, skipped: false, ms, detail});
  console.log('PASS ' + id + ' ' + title + ' (' + ms + 'ms)' + (detail ? ' :: ' + String(detail).slice(0, 320) : ''));
}

function run(id, title, fn) {
  if (!selected(id)) return;
  const started = Date.now();
  try {
    recordOutcome(id, title, fn(), Date.now() - started);
  } catch (err) {
    results.push({id, title, pass: false, skipped: false, ms: Date.now() - started, detail: String(err && err.message ? err.message : err)});
    console.log('FAIL ' + id + ' ' + title + ' :: ' + String(err && err.message ? err.message : err).slice(0, 420));
  }
}

async function runAsync(id, title, fn) {
  if (!selected(id)) return;
  const started = Date.now();
  try {
    recordOutcome(id, title, await fn(), Date.now() - started);
  } catch (err) {
    results.push({id, title, pass: false, skipped: false, ms: Date.now() - started, detail: String(err && err.message ? err.message : err)});
    console.log('FAIL ' + id + ' ' + title + ' :: ' + String(err && err.message ? err.message : err).slice(0, 420));
  }
}

// ---------------------------------------------------------------- helpers
/** Every {x,y} in a pose, with its path - used for the world-space identity proof. */
function collectPoints(value, prefix = '', out = [], depth = 0) {
  if (!value || typeof value !== 'object' || depth > 9) return out;
  if (typeof value.x === 'number' && typeof value.y === 'number') out.push({path: prefix || 'origin', x: value.x, y: value.y});
  for (const key of Object.keys(value)) {
    const child = value[key];
    if (child && typeof child === 'object') collectPoints(child, prefix ? prefix + '.' + key : key, out, depth + 1);
  }
  return out;
}

function filmConfig(profile) {
  const scenes = profile === 'standard' ? SCENE_TABLE : buildSceneTable({profile});
  const track = buildFilmTrack(scenes);
  return {profile, scenes, track, options: {scenes, track, solvePose, panelPose: f3PanelPose}};
}

function frameAt(t, profile = 'standard') {
  return computeStageFrame(t, filmConfig(profile).options);
}

function renderMock(t, {profile = 'standard', showHud = true, scenes = null} = {}) {
  const table = scenes ?? (profile === 'standard' ? SCENE_TABLE : buildSceneTable({profile}));
  const track = buildFilmTrack(table);
  const mock = makeMockCanvas({width: VIEW_WIDTH, height: 1080});
  const frame = renderStage(mock.ctx, t, {
    scenes: table,
    track,
    solvePose,
    panelPose: f3PanelPose,
    showHud,
    fps: FILM_FPS,
    frame: Math.round(t * FILM_FPS),
    totalFrames: FILM_FRAME_COUNT,
  });
  return {mock, frame};
}

const mod1 = (x) => ((x % 1) + 1) % 1;

function toolRun(script, extraArgs = []) {
  return execFileSync(NODE, [path.join('scripts', script), ...extraArgs], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    env: {...process.env, TMP: path.join(ROOT, '.tmp'), TEMP: path.join(ROOT, '.tmp'), TMPDIR: path.join(ROOT, '.tmp')},
  });
}

const imageMeta = async (file) => {
  const meta = await sharp(file).metadata();
  return {width: meta.width, height: meta.height, bytes: meta.size ?? fss.statSync(file).size};
};

// ============================================================ A. registry
run('F4-01', '22 sections registered in world-slot order, registry validates', () => {
  assert(SCENE_MODULES.length === 22, 'expected 22 modules, got ' + SCENE_MODULES.length);
  assert(SCENE_TABLE.length === 22, 'expected 22 sections, got ' + SCENE_TABLE.length);
  SCENE_TABLE.forEach((scene, slot) => {
    assert(scene.slot === slot, 'slot mismatch at ' + slot + ': ' + scene.slot);
    assert(scene.id === EXPECTED_ORDER[slot], 'id mismatch at ' + slot + ': ' + scene.id + ' vs ' + EXPECTED_ORDER[slot]);
  });
  const report = validateSceneTable(SCENE_TABLE);
  assert(report.ok, 'validation failed: ' + report.errors.join(' | '));
  return SCENE_TABLE.map((s) => s.id).join(',');
});

run('F4-02', 'every module exposes the frozen interface with callable draw layers', () => {
  for (const scene of SCENE_TABLE) {
    for (const key of REQUIRED_MEMBERS) assert(key in scene, scene.id + ' missing ' + key);
    for (const key of ['drawBackground', 'drawRider', 'drawForeground']) {
      assert(typeof scene[key] === 'function', scene.id + '.' + key + ' is not a function');
    }
    assert(typeof scene.eraText === 'string' && scene.eraText.length > 0, scene.id + ' eraText empty');
    for (const key of ['bar2SpeedFactor', 'quantizeFps', 'groundYAt', 'cameraAt']) {
      assert(key in scene.overrides, scene.id + ' overrides.' + key + ' missing');
    }
  }
  return '9 members x 22 modules';
});

/**
 * F4-03 (v1.2): the old rule demanded a three-line card (zh >= 30 px, en >= 18 px,
 * era >= 18 px) and that is exactly what kept getting copied into finished scenes.
 * The replacement rule is the one in 01-总规格 §6.2 / 04 T8-V7:
 *   * ONE short Chinese era label per plate, readable at 1080p (>= 20 units);
 *   * no English subtitle, no era stack, no slot / 图版 code anywhere on the plate;
 *   * no hard-coded title card template (the retired 564x208 round rect and the
 *     drawTitleBlock / drawEraBlock functions must stay gone from skeleton.js).
 * The label may be drawn as one string (placeholder kit, S19 hashtag) or as one
 * fillText per character (S01 rock inscription, S05 vertical colophon); both are
 * measured from the real draw stream, not asserted.
 */
run('F4-03', 'one short Chinese era label per plate (>=20 u), no card / English subtitle / slot code', () => {
  const skeletonSource = fss.readFileSync(path.join(ROOT, 'src', 'scenes', 'kit', 'skeleton.js'), 'utf8');
  assert(!/drawTitleBlock|drawEraBlock/.test(skeletonSource), 'the retired title/era card template is still in skeleton.js');
  const floorPx = 20 * BASE_SCALE;
  let worst = Infinity;
  let placeholders = 0;
  for (const scene of SCENE_TABLE) {
    const mock = makeMockCanvas({width: PANEL_WIDTH, height: PANEL_HEIGHT});
    const cards = [];
    const rawRound = mock.ctx.roundRect.bind(mock.ctx);
    mock.ctx.roundRect = (x, y, w, h, r) => {
      if (w > 300 && h > 100) cards.push({x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h)});
      return rawRound(x, y, w, h, r);
    };
    scene.drawBackground(mock.ctx, {
      localT: 1.5, localX: PANEL_WIDTH / 2, panelIndex: scene.slot, panelId: scene.id, groundY: GROUND_Y, slopeAngle: 0,
    });
    const texts = mock.texts;

    // 1) the label is on the plate, big enough, as a whole string or per character.
    const whole = texts.filter((t) => t.text.includes(scene.titleZh));
    let sizeUnits = 0;
    let labelOps = whole;
    if (whole.length) {
      sizeUnits = Math.max(...whole.map((t) => t.size ?? 0));
    } else {
      // Vertical typesetting (S05) and the rock inscription (S01) draw one glyph per
      // fillText; each glyph may get a bleed pass, so only the largest size counts.
      const chars = Array.from(new Set(Array.from(scene.titleZh)));
      const perChar = chars.map((ch) => Math.max(0, ...texts.filter((t) => t.text === ch).map((t) => t.size ?? 0)));
      assert(perChar.every((s) => s > 0), scene.id + ': the Chinese label "' + scene.titleZh + '" is never drawn');
      sizeUnits = Math.min(...perChar);
      labelOps = [];
    }
    const px = sizeUnits * BASE_SCALE;
    assert(px >= floorPx, scene.id + ': Chinese label is ' + px.toFixed(2) + ' px (< ' + floorPx.toFixed(2) + ' px = 20 u)');

    // 2) nothing the v1.1 card used to print may come back.
    const banned = [
      ['English subtitle', (s) => s === scene.titleEn],
      ['era stack', (s) => s === scene.eraEn],
      ['图版 / SLOT code', (s) => /图版|SLOT/.test(s)],
      ['section prefix', (s) => /^s*Sd{2}s*[·•]/.test(s)],
    ];
    for (const t of texts) {
      for (const [label, test] of banned) {
        assert(!test(String(t.text)), scene.id + ': ' + label + ' still drawn ("' + String(t.text).slice(0, 40) + '")');
      }
    }

    // 3) placeholders: centred, frameless, and the retired card box is gone.
    if (scene.status === 'placeholder') {
      placeholders++;
      assert(cards.length === 0, scene.id + ': a title-card sized rounded box is still drawn ' + JSON.stringify(cards[0]));
      const mark = labelOps.find((t) => t.text === scene.titleZh);
      assert(mark, scene.id + ': placeholder mark missing');
      assert(mark.align === 'center', scene.id + ': placeholder mark is not centred (align ' + mark.align + ')');
      assert(Math.abs(mark.x - PANEL_WIDTH / 2) < 2, scene.id + ': placeholder mark x ' + mark.x.toFixed(1) + ' is not centred');
    }
    worst = Math.min(worst, px);
  }
  return '22 labels >= ' + floorPx.toFixed(1) + ' px (min ' + worst.toFixed(1) + ' px) · ' + placeholders +
    ' frameless centred placeholder marks · 0 English/era/slot lines';
});

run('F4-04', '20 section titles are unique and eraText agrees with eraZh + eraEn', () => {
  const zh = new Set();
  for (let slot = 1; slot <= 20; slot++) {
    const scene = SCENE_TABLE[slot];
    assert(!zh.has(scene.titleZh), 'duplicate Chinese title: ' + scene.titleZh);
    zh.add(scene.titleZh);
    assert(scene.eraText.includes(scene.eraZh), scene.id + ' eraText lacks eraZh');
    assert(scene.eraText.includes(scene.eraEn), scene.id + ' eraText lacks eraEn');
  }
  return '20 unique titles · eraText consistent on 22/22';
});

run('F4-05', 'freezeLocalT sits inside every section and is the documented 8 s baseline value', () => {
  for (const scene of SCENE_TABLE) {
    const duration = scene.slot <= 0 ? 5 : scene.slot >= 21 ? 12 : 8;
    assert(scene.freezeLocalT >= 0 && scene.freezeLocalT <= duration, scene.id + ' freezeLocalT outside 0..' + duration);
  }
  near(SCENE_TABLE[0].freezeLocalT, 2.0, 1e-12, 'intro freeze');
  for (let slot = 1; slot <= 20; slot++) near(SCENE_TABLE[slot].freezeLocalT, 4.0, 1e-12, 'slot ' + slot + ' freeze');
  near(SCENE_TABLE[21].freezeLocalT, 6.0, 1e-12, 'outro freeze');
  return 'intro 2.0 · 20 x 4.0 (mid-point strong beat of 8 s) · outro 6.0';
});

/**
 * F4-06 (v1.2): the old rule asserted that all 22 modules were still placeholders,
 * which can never be green again now that stage 2 shipped real art for S01/S05/S19
 * (it was the one expected red in every F4 run). The rule that actually matters is
 * honesty plus isolation: a module declares what it is, placeholders still go through
 * the shared kit, art modules do not pretend to be placeholders, and no module ever
 * imports another section.
 */
run('F4-06', 'all 22 modules declare an honest status (placeholder or stage-2 art) and import no other section', () => {
  const offenders = [];
  let placeholders = 0;
  let art = 0;
  for (const scene of SCENE_TABLE) {
    const file = path.join(ROOT, 'src', 'scenes', EXPECTED_ORDER[scene.slot], 'index.js');
    const source = fss.readFileSync(file, 'utf8');
    assert(scene.status === 'placeholder' || scene.status === 'stage2-art', scene.id + ' unknown status ' + scene.status);
    if (scene.status === 'placeholder') {
      placeholders++;
      assert(source.includes('makeSkeletonScene'), scene.id + ' does not use the shared placeholder kit');
    } else {
      art++;
      assert(!source.includes('makeSkeletonScene'), scene.id + ' is stage2 art but still renders the placeholder kit');
      assert(typeof scene.artVersion === 'string' && scene.artVersion.length > 0, scene.id + ' stage2 art has no artVersion');
    }
    const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const spec of imports) {
      if (/\.\.\/(S\d{2}|Intro|Outro)\//.test(spec)) offenders.push(scene.id + ' -> ' + spec);
    }
  }
  assert(offenders.length === 0, 'cross-scene imports: ' + offenders.join(', '));
  return placeholders + ' placeholders · ' + art + ' stage-2 art modules · 0 cross-scene imports';
});

run('F4-07', 'every layer draws finitely with balanced save/restore on all 22 plates', () => {
  for (const scene of SCENE_TABLE) {
    const mock = makeMockCanvas({width: PANEL_WIDTH, height: PANEL_HEIGHT});
    const ctx = {t: 5, localT: 1.5, quantizedLocalT: 1.5, panelIndex: scene.slot, panelId: scene.id, worldX: 0, groundY: GROUND_Y, localX: PANEL_WIDTH / 2, slopeAngle: 0};
    scene.drawBackground(mock.ctx, ctx);
    const pose = f3PanelPose(solvePose({dist: 100, pedalPhase: 0.5}), {localX: PANEL_WIDTH / 2, groundY: GROUND_Y, slopeAngle: 0, groundYAt: () => GROUND_Y});
    scene.drawRider(mock.ctx, pose, ctx);
    scene.drawForeground(mock.ctx, ctx);
    assert(mock.bad() === null, scene.id + ' non-finite value: ' + mock.bad());
    assert(mock.balance() === 0, scene.id + ' save/restore imbalance ' + mock.balance());
  }
  return '22 plates x 3 layers · 0 non-finite · balance 0';
});

run('F4-08', 'background / foreground / rider layers all produce real draw work', () => {
  const scene = SCENE_TABLE[5];
  const mock = makeMockCanvas({width: PANEL_WIDTH, height: PANEL_HEIGHT});
  const ctx = {t: 30, localT: 1, quantizedLocalT: 1, panelIndex: 5, panelId: scene.id, worldX: 0, groundY: GROUND_Y, localX: PANEL_WIDTH / 2, slopeAngle: 0};
  scene.drawBackground(mock.ctx, ctx);
  const background = mock.ops.length;
  mock.reset();
  const pose = f3PanelPose(solvePose({dist: 100, pedalPhase: 0.5}), {localX: PANEL_WIDTH / 2, groundY: GROUND_Y, slopeAngle: 0, groundYAt: () => GROUND_Y});
  scene.drawRider(mock.ctx, pose, ctx);
  const rider = mock.ops.length;
  mock.reset();
  scene.drawForeground(mock.ctx, ctx);
  const foreground = mock.ops.length;
  assert(background > 100, 'background too thin: ' + background + ' ops');
  assert(rider > 500, 'rider too thin: ' + rider + ' ops');
  assert(foreground > 5, 'foreground too thin: ' + foreground + ' ops');
  return 'S05 ops: background ' + background + ' · rider ' + rider + ' · foreground ' + foreground;
});

// ============================================================ B. timeline
run('F4-09', '22 sections sum to exactly 177.000 s (5 + 20x8 + 12)', () => {
  const spans = getSectionSpans();
  assert(spans.length === 22, 'expected 22 spans, got ' + spans.length);
  let sum = 0;
  for (const span of spans) sum += span.end - span.start;
  near(sum, 177.0, 1e-12, 'total duration');
  near(spans[0].end - spans[0].start, 5.0, 1e-12, 'intro duration');
  for (let i = 1; i <= 20; i++) near(spans[i].end - spans[i].start, 8.0, 1e-12, 'section ' + i);
  near(spans[21].end - spans[21].start, 12.0, 1e-12, 'outro duration');
  assert(spans[21].end === 177.0, 'last span must end at 177.0, got ' + spans[21].end);
  return 'sum ' + sum.toFixed(6) + ' s over 22 spans';
});

run('F4-10', 'registry spans, panel starts and localT agree with the beat timeline', () => {
  const spans = getSectionSpans();
  sceneDeclarations().forEach((decl, slot) => {
    near(decl.start, spans[slot].start, 1e-12, 'start slot ' + slot);
    near(decl.end, spans[slot].end, 1e-12, 'end slot ' + slot);
    near(getTimelineState(decl.start).localT, 0, 1e-12, 'localT at start slot ' + slot);
  });
  near(getTimelineState(177).localT, 12, 1e-12, 'terminal localT');
  const midScene = getTimelineState(tCross(7) + 3);
  near(midScene.localT, 3, 1e-12, 'mid-section localT');
  assert(midScene.localBar === 2, 'mid-section localBar should be 2, got ' + midScene.localBar);
  return '22 spans aligned · terminal localT 12.000';
});

run('F4-11', '60 fps: 10620 frames, every section boundary on an integer frame', () => {
  assert(FILM_FPS === 60, 'fps must be 60');
  assert(FILM.durationInFrames === 10620, 'durationInFrames must be 10620, got ' + FILM.durationInFrames);
  assert(FILM_FRAME_COUNT === 10620, 'FILM_FRAME_COUNT must be 10620');
  near(177 * 60, 10620, 1e-12, 'duration x fps');
  for (let k = 0; k <= 21; k++) {
    const t = k === 0 ? 0 : tCross(k);
    const frame = t * 60;
    assert(Math.abs(frame - Math.round(frame)) < 1e-9, 'boundary t ' + t + ' is not an integer frame (' + frame + ')');
  }
  near(10619 / 60, 176.983333333, 1e-9, 'last frame time');
  return '10620 frames · last frame 10619 @ 176.983 s · all 22 boundaries integral';
});

run('F4-12', 'section ownership at every boundary (right-hand side wins)', () => {
  for (let k = 1; k <= 20; k++) {
    assert(sectionAt(tCross(k)).id === EXPECTED_ORDER[k], 't=' + tCross(k) + ' should be ' + EXPECTED_ORDER[k] + ', got ' + sectionAt(tCross(k)).id);
  }
  assert(sectionAt(0).id === 'intro', 't=0 must be intro');
  assert(sectionAt(165).id === 'outro', 't=165 must be outro');
  assert(sectionAt(177).id === 'outro', 't=177 must be outro');
  assert(sectionAt(177 - 1 / 60).id === 'outro', 'the last frame must still be the outro');
  assert(sectionAt(165 - 1 / 60).id === 'S20', 'the frame before t=165 must still be S20');
  return '22 boundary checks ok';
});

run('F4-13', 'all 21 crossings land on a downbeat (localBar 1, beat 1, pulse 1)', () => {
  for (let k = 1; k <= 21; k++) {
    const state = getTimelineState(tCross(k));
    assert(state.isDownbeat === true, 'crossing ' + k + ' is not a downbeat');
    near(state.downbeatPulse, 1, 1e-12, 'pulse at crossing ' + k);
    assert(state.localBar === 1, 'crossing ' + k + ' localBar ' + state.localBar);
    near(state.localBeatInBar, 1, 1e-12, 'localBeatInBar at crossing ' + k);
    assert(Math.floor(state.beatInBar) === 1, 'crossing ' + k + ' beatInBar ' + state.beatInBar);
  }
  const intro = getTimelineState(0);
  assert(intro.localBar === 0 && intro.isDownbeat === false, 't=0 must be the pickup (localBar 0, not a downbeat)');
  return '21/21 downbeats · pickup at t=0 · outro starts in bar 1';
});

// ============================================================ C. crossings
run('F4-14', '21 crossing times are exactly 5 + 8(k-1), odd integer seconds, integer frames', () => {
  for (let k = 1; k <= 21; k++) {
    const t = tCross(k);
    near(t, 5 + 8 * (k - 1), 1e-12, 'crossing ' + k);
    assert(Number.isInteger(t) && t % 2 === 1, 'crossing ' + k + ' t=' + t + ' is not an odd integer');
    assert(Number.isInteger(t * 60), 'crossing ' + k + ' frame ' + t * 60 + ' is not an integer');
  }
  assert(CROSS_COUNT === 21, 'CROSS_COUNT must be 21');
  return 't = 5..165 step 8 · 21/21 odd seconds · 21/21 integer frames';
});

run('F4-15', 'worldX at each crossing equals seamX(k); consecutive seams differ by PITCH', () => {
  const track = buildFilmTrack(SCENE_TABLE);
  for (let k = 1; k <= 21; k++) {
    near(track.worldXAt(tCross(k)), seamX(k), 1e-9, 'worldX at crossing ' + k);
    if (k > 1) near(track.worldXAt(tCross(k)) - track.worldXAt(tCross(k - 1)), PITCH, 1e-9, 'PITCH between ' + (k - 1) + ' and ' + k);
  }
  near(track.worldXAt(0), 300, 1e-12, 'intro start x');
  near(track.worldXAt(177), seamX(21) + V_STD * 12, 1e-9, 'film end x');
  return 'seamX(1..21) exact · PITCH ' + PITCH + ' between every pair · worldX(0)=300 · worldX(177)=' + track.worldXAt(177).toFixed(3);
});

run('F4-16', 'both plates at every seam are in the seam zone: localX ' + (PANEL_WIDTH + GUTTER / 2) + ' / ' + (-GUTTER / 2) + ', ground 840, slope 0', () => {
  for (let k = 1; k <= 21; k++) {
    const frame = frameAt(tCross(k));
    const oldPanel = frame.visiblePanels.find((p) => p.index === k - 1);
    const newPanel = frame.visiblePanels.find((p) => p.index === k);
    assert(oldPanel, 'old plate ' + (k - 1) + ' not visible at crossing ' + k);
    assert(newPanel, 'new plate ' + k + ' not visible at crossing ' + k);
    near(oldPanel.view.localX, PANEL_WIDTH + GUTTER / 2, 1e-9, 'old localX at seam ' + k);
    near(newPanel.view.localX, -GUTTER / 2, 1e-9, 'new localX at seam ' + k);
    for (const panel of [oldPanel, newPanel]) {
      near(panel.view.groundY, GROUND_Y, 1e-9, 'groundY at seam ' + k);
      near(panel.ctx.slopeAngle, 0, 1e-12, 'slope at seam ' + k);
      near(panel.pose.origin.y, GROUND_Y, 1e-9, 'pose origin y at seam ' + k);
      assert(panel.view.localX <= SEAM_MARGIN || panel.view.localX >= PANEL_WIDTH - SEAM_MARGIN, 'localX not in a seam zone at ' + k);
    }
  }
  return '21 seams x 2 plates · localX ' + (PANEL_WIDTH + GUTTER / 2) + '/' + (-GUTTER / 2) + ' · groundY 840 · slope 0 · SEAM_MARGIN ' + SEAM_MARGIN;
});

run('F4-17', 'the two halves of the rider are the SAME pose in world space (whole pose graph)', () => {
  let minPoints = Infinity;
  let worstDiff = 0;
  for (let k = 1; k <= 21; k++) {
    const frame = frameAt(tCross(k));
    const oldPanel = frame.visiblePanels.find((p) => p.index === k - 1);
    const newPanel = frame.visiblePanels.find((p) => p.index === k);
    const a = collectPoints(oldPanel.pose);
    const b = collectPoints(newPanel.pose);
    assert(a.length === b.length, 'pose point count differs at seam ' + k);
    const byPath = new Map(b.map((p) => [p.path, p]));
    let diff = 0;
    for (const p of a) {
      const q = byPath.get(p.path);
      assert(q, 'missing pose point ' + p.path + ' at seam ' + k);
      diff = Math.max(diff, Math.abs(p.x + (k - 1) * PITCH - (q.x + k * PITCH)), Math.abs(p.y - q.y));
    }
    minPoints = Math.min(minPoints, a.length);
    worstDiff = Math.max(worstDiff, diff);
  }
  assert(minPoints > 700, 'pose graph too small to trust: ' + minPoints + ' points');
  assert(worstDiff < 1e-9, 'world-space pose mismatch ' + worstDiff);
  return minPoints + ' pose points x 21 seams · max world diff ' + worstDiff.toExponential(2);
});

run('F4-18', 'pedal phase is identical at all 21 crossings (no slip across seams)', () => {
  const track = buildFilmTrack(SCENE_TABLE);
  const phases = [];
  for (let k = 1; k <= 21; k++) phases.push(mod1(track.riderStateAt(tCross(k)).pedalPhase));
  const spread = Math.max(...phases) - Math.min(...phases);
  assert(spread < 1e-9, 'pedal phase spread ' + spread);
  near(phases[0], mod1((seamX(1) - 300) / V_STD), 1e-9, 'phase at seam 1');
  return 'phi mod 1 = ' + phases[0].toFixed(9) + ' · spread ' + spread.toExponential(1);
});

run('F4-19', 'crossing zoom pulse peaks at exactly 1.035 and camera keeps the 0.35 s lag', () => {
  const track = buildFilmTrack(SCENE_TABLE);
  for (let k = 1; k <= 21; k++) {
    const t = tCross(k);
    near(track.cameraAt(t).zoom, 1.035, 1e-12, 'zoom at crossing ' + k);
    near(track.cameraAt(t - 0.45).zoom, 1.0, 1e-12, 'zoom before crossing ' + k);
    near(track.cameraAt(t + 0.45).zoom, 1.0, 1e-12, 'zoom after crossing ' + k);
    near(track.cameraAt(t).cameraX, track.worldXAt(Math.max(0, t - 0.35)), 1e-12, 'camera lag at crossing ' + k);
  }
  near(track.cameraAt(0).cameraX, 300, 1e-12, 'camera at t=0');
  return '21/21 zoom 1.035 at the seam · 1.000 at +-0.45 s · camera lag 0.35 s';
});

run('F4-20', 'every crossing renders a complete frame (2 clipped plates + HUD) with no bad geometry', () => {
  let ops = 0;
  for (let k = 1; k <= 21; k++) {
    const {mock, frame} = renderMock(tCross(k));
    assert(mock.bad() === null, 'non-finite draw op at seam ' + k + ': ' + mock.bad());
    assert(mock.balance() === 0, 'save/restore imbalance at seam ' + k + ': ' + mock.balance());
    assert(mock.ops.length > 5000, 'too few draw ops at seam ' + k + ': ' + mock.ops.length);
    assert(frame.visiblePanels.length >= 2, 'expected 2 visible plates at seam ' + k + ', got ' + frame.visiblePanels.length);
    ops = Math.max(ops, mock.ops.length);
  }
  return '21 frames · max ' + ops + ' ops/frame · balance 0 · no non-finite values';
});

// ============================================================ D. overrides
run('F4-21', 'v3.0 seam lock: 22 plates flat 840/slope 0 in both 120 u seam zones; mid-panel terrain / speed / quantize / camera slots unlocked', () => {
  const track = buildFilmTrack(SCENE_TABLE);
  const seamRows = [];
  for (let slot = 0; slot <= 21; slot++) {
    const scene = SCENE_TABLE[slot];
    const g = scene.overrides.groundYAt;
    const report = validateGroundCurve(g, 2);
    assert(report.ok, 'slot ' + slot + ' ground illegal: ' + report.reason);
    assert(report.minY >= 200 && report.worstY <= 960, 'slot ' + slot + ' ground outside [200,960]');
    const factor = scene.overrides.bar2SpeedFactor;
    assert(Number.isFinite(factor) && factor >= 0 && factor <= 2, 'slot ' + slot + ' factor ' + factor);
    const q = scene.overrides.quantizeFps;
    assert(q === null || (Number.isInteger(q) && q >= 8 && q <= 12), 'slot ' + slot + ' quantizeFps ' + q);
    for (const x of [-120, 0, SEAM_MARGIN, PANEL_WIDTH - SEAM_MARGIN, PANEL_WIDTH, PANEL_WIDTH + 120]) {
      if (Math.abs(g(x) - GROUND_Y) > 1e-9) throw new Error('slot ' + slot + ' seam ground ' + g(x) + ' at x ' + x);
      const eps = 0.25;
      const slope = Math.abs((g(x + eps) - g(x - eps)) / (2 * eps));
      if (slope > 1e-9) throw new Error('slot ' + slot + ' seam slope ' + slope + ' at x ' + x);
    }
    seamRows.push({slot, minY: report.minY, maxY: report.worstY, factor, q});
  }
  for (let k = 1; k <= 21; k++) {
    const t = tCross(k);
    near(track.speedAt(t - 1e-6), V_STD, 1e-9, 'speed before seam ' + k);
    near(track.speedAt(t), V_STD, 1e-9, 'speed at seam ' + k);
    near(track.speedAt(t + 1e-6), V_STD, 1e-9, 'speed after seam ' + k);
    const frame = frameAt(t);
    near(frame.camera.overrideWeight, 0, 1e-12, 'camera override weight at seam ' + k);
  }
  // A legal mid-panel override is now allowed under the standard profile too:
  // the probe S11 hill must pass the same dense validator without touching a seam.
  const probeHill = makeMidHill(360, 1140, 22);
  const probeReport = validateGroundCurve(probeHill, 2);
  assert(probeReport.ok, 'mid-panel hill rejected: ' + probeReport.reason);
  assert(GROUND_Y - probeReport.minY === 22, 'mid-panel hill height ' + (GROUND_Y - probeReport.minY));
  near(SCENE_TABLE[0].overrides.cameraAt(0).offsetX, INTRO_CAM_OFFSET, 1e-9, 'intro centring offset');
  near(SCENE_TABLE[0].overrides.cameraAt(4.2).offsetX, 0, 1e-9, 'intro offset released');
  near(SCENE_TABLE[21].overrides.cameraAt(6).offsetX, 0, 1e-12, 'outro camera identity');
  return '22 plates scanned over [-120,1620] @2 u · seam 840/slope 0 · mid band ' + Math.min(...seamRows.map((r) => r.minY)).toFixed(0) +
    '..' + Math.max(...seamRows.map((r) => r.maxY)).toFixed(0) + ' · intro offset ' + INTRO_CAM_OFFSET + ' -> 0 by 4.2 s';
});

run('F4-22', 'the track is derived from the declarations (no hand-written factor table)', () => {
  const factors = factorsFromScenes(SCENE_TABLE);
  for (let slot = 1; slot <= 20; slot++) {
    const declared = SCENE_TABLE[slot].overrides.bar2SpeedFactor;
    assert(Number.isFinite(declared) && declared >= 0 && declared <= 2, 'declared factor out of [0,2] at slot ' + slot + ': ' + declared);
    near(factors[slot], declared, 1e-12, 'derived factor ' + slot);
    near(FILM_TRACK.factors[slot], factors[slot], 1e-12, 'track factor ' + slot);
  }
  const probeScenes = buildSceneTable({profile: 'probe'});
  const probeTrack = buildFilmTrack(probeScenes);
  near(probeScenes[3].overrides.bar2SpeedFactor, PROBE_PROFILE.S03.bar2SpeedFactor, 1e-12, 'probe S03 declaration');
  near(probeTrack.factors[3], PROBE_PROFILE.S03.bar2SpeedFactor, 1e-12, 'probe S03 track factor');
  let threw = false;
  try {
    buildFilmTrack(SCENE_TABLE.slice(0, 10));
  } catch {
    threw = true;
  }
  assert(threw, 'buildFilmTrack must reject a table that is not 22 sections');
  return 'standard 20 slots match declarations (in [0,2]) · probe S03 ' + probeTrack.factors[3] + ' · short table rejected';
});

run('F4-23', 'bar2SpeedFactor slot: bar-2 plateau really runs at f x V_STD and distance is still PITCH', () => {
  const scenes = buildSceneTable({profile: 'probe'});
  const track = buildFilmTrack(scenes);
  const start = tCross(3);
  const end = tCross(4);
  const vStd = V_STD;
  near(track.worldXAt(end) - track.worldXAt(start), PITCH, 1e-9, '8 s distance');
  near(track.speedAt(start), vStd, 1e-9, 'entry speed');
  near(track.speedAt(end), vStd, 1e-9, 'exit speed');
  near(track.speedAt(start + 3), 0.4 * vStd, 1e-9, 'bar-2 plateau speed');
  near(track.speedRatioAt(start + 3), 0.4, 1e-9, 'bar-2 ratio');
  let previous = -Infinity;
  for (let i = 0; i <= 240; i++) {
    const x = track.worldXAt(start + (end - start) * (i / 240));
    assert(x >= previous - 1e-9, 'worldX not monotonic at sample ' + i);
    previous = x;
  }
  return 'S03 f=0.4 · plateau 0.400x · distance ' + PITCH + ' · speed ends 1.000x · monotonic';
});

run('F4-24', 'quantizeFps slot: ctx.quantizedLocalT is floored at 12 fps for S07 and equals localT elsewhere', () => {
  const probe = filmConfig('probe');
  for (const localT of [0.30, 1.70, 2.40, 4.99]) {
    const frame = computeStageFrame(tCross(7) + localT, probe.options);
    const panel = frame.visiblePanels.find((p) => p.index === 7);
    assert(panel, 'S07 plate not visible at localT ' + localT);
    near(panel.ctx.quantizedLocalT, Math.floor(localT * 12) / 12, 1e-12, 'quantized localT at ' + localT);
    near(panel.ctx.localT, localT, 1e-9, 'raw localT at ' + localT);
  }
  const standard = computeStageFrame(tCross(8) + 1.234, filmConfig('standard').options);
  const plain = standard.visiblePanels.find((p) => p.index === 8);
  near(plain.ctx.quantizedLocalT, 1.234, 1e-12, 'unquantized localT');
  return 'S07 12 fps floor verified at 4 offsets · S08 raw localT untouched';
});

run('F4-25', 'groundYAt slot: S11 hill is read by the stage, tyres follow it, seam zones stay 840/0', () => {
  const probe = filmConfig('probe');
  const frame = computeStageFrame(tCross(11) + 3, probe.options);
  const panel = frame.visiblePanels.find((p) => p.index === 11);
  assert(panel, 'S11 plate not visible');
  const hillY = panel.scene.overrides.groundYAt(panel.ctx.localX);
  near(panel.ctx.groundY, hillY, 1e-9, 'ctx.groundY follows the override');
  assert(Math.abs(hillY - GROUND_Y) > 10, 'the probe hill is not visible in ctx.groundY: ' + hillY);
  let worstTyre = 0;
  for (const wheel of [panel.pose.bike.rearWheel, panel.pose.bike.frontWheel]) {
    worstTyre = Math.max(worstTyre, Math.abs(wheel.y + wheel.r - panel.scene.overrides.groundYAt(wheel.x)));
  }
  assert(worstTyre < 0.2, 'tyre leaves the hill by ' + worstTyre + ' units');
  for (let x = -120; x <= 120; x += 2) near(panel.scene.overrides.groundYAt(x), GROUND_Y, 1e-9, 'left seam ground');
  for (let x = PANEL_WIDTH - SEAM_MARGIN; x <= PANEL_WIDTH + 120; x += 2) near(panel.scene.overrides.groundYAt(x), GROUND_Y, 1e-9, 'right seam ground');
  const seamFrame = computeStageFrame(tCross(11), probe.options);
  for (const index of [10, 11]) {
    const p = seamFrame.visiblePanels.find((v) => v.index === index);
    near(p.ctx.groundY, GROUND_Y, 1e-9, 'ground at seam 11 plate ' + index);
    near(p.ctx.slopeAngle, 0, 1e-12, 'slope at seam 11 plate ' + index);
  }
  return 'hill ' + hillY.toFixed(1) + ' at localX ' + panel.ctx.localX.toFixed(0) + ' · tyre gap ' + worstTyre.toFixed(3) + ' · seam 840/0';
});

run('F4-26', 'cameraAt slot: S15 override applies mid-panel, is 0 in the seam zone, keeps the global pulse', () => {
  const probe = filmConfig('probe');
  const standard = filmConfig('standard');
  const mid = tCross(15) + 3;
  const probeFrame = computeStageFrame(mid, probe.options);
  const standardFrame = computeStageFrame(mid, standard.options);
  near(probeFrame.camera.overrideWeight, 1, 1e-9, 'override weight mid-panel');
  near(probeFrame.camera.zoom - standardFrame.camera.zoom, 0.035, 1e-9, 'mid-panel zoom delta');
  near(probeFrame.camera.cameraX - standardFrame.camera.cameraX, -34, 1e-9, 'mid-panel cameraX delta');
  near(probeFrame.camera.cameraY - standardFrame.camera.cameraY, -12, 1e-9, 'mid-panel cameraY delta');
  const seamProbe = computeStageFrame(tCross(15), probe.options);
  const seamStandard = computeStageFrame(tCross(15), standard.options);
  near(seamProbe.camera.overrideWeight, 0, 1e-12, 'override weight in the seam zone');
  near(seamProbe.camera.zoom, 1.035, 1e-12, 'crossing pulse preserved');
  near(seamProbe.camera.cameraX, seamStandard.camera.cameraX, 1e-12, 'cameraX untouched at the seam');
  near(seamProbe.camera.cameraX, FILM_TRACK.cameraAt(tCross(15)).cameraX, 1e-9, 'seam camera = F1 default');
  return 'weight 1 mid / 0 at seam · zoom +0.035 · offset (-34,-12) · seam zoom 1.035';
});

// ============================================================ E. purity
const BANNED = [
  {id: 'math-random', re: /Math\.random/},
  {id: 'date', re: /\bDate\b/},
  {id: 'performance-now', re: /performance\s*\.\s*now/},
  {id: 'frame-count', re: /\bframeCount\b|\bframeCounter\b/},
  {id: 'timers', re: /\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b/},
  {id: 'dom-global', re: /\bdocument\s*\.|\bwindow\s*\.|\bglobalThis\b/},
  {id: 'storage', re: /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/},
  {id: 'eval', re: /\beval\s*\(|\bnew\s+Function\s*\(/},
  {id: 'top-level-let', re: /^(?:let|var)\s+[A-Za-z_$]/},
  {id: 'export-let', re: /^export\s+(?:let|var)\s+/},
];

async function* walkJs(dir) {
  for (const entry of await fs.readdir(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkJs(full);
    else if (entry.name.endsWith('.js')) yield full;
  }
}

await runAsync('F4-27', 'static scan: no Math.random / Date / performance.now / frameCount / mutable module state', async () => {
  const offences = [];
  let files = 0;
  for await (const file of walkJs(path.join(ROOT, 'src', 'scenes'))) {
    files++;
    // Blank out block comments (keeping newlines) so prose cannot trip the scan.
    const source = (await fs.readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, (block) =>
      block.replace(/[^\n]/g, ' '),
    );
    const lines = source.split(/\r?\n/);
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');
      for (const rule of BANNED) {
        if (rule.re.test(code)) offences.push(path.relative(ROOT, file) + ':' + (i + 1) + ' ' + rule.id);
      }
    });
  }
  assert(offences.length === 0, offences.slice(0, 6).join(' | '));
  return files + ' files under src/scenes/** · 0 offences';
});

run('F4-28', 'op-stream determinism: 12 times render identically in ascending / shuffled / repeated order', () => {
  const times = [0, 5, 17, 23, 41, 77, 101, 125, 151, 165, 171, 177];
  const ascending = new Map();
  for (const t of times) ascending.set(t, renderMock(t).mock.digest());
  for (const t of [77, 0, 165, 41, 5, 151, 23, 177, 101, 17, 171, 125]) {
    assert(ascending.get(t) === renderMock(t).mock.digest(), 'digest mismatch at t=' + t + ' (shuffled)');
  }
  for (const t of times.slice().reverse()) {
    assert(ascending.get(t) === renderMock(t).mock.digest(), 'digest mismatch at t=' + t + ' (repeated)');
  }
  return times.length + ' frames x 3 orders · identical streams';
});

run('F4-29', 'per-section isolation: replacing one module changes only its own plates', () => {
  const marker = SCENE_TABLE.map((scene) => {
    if (scene.slot !== 7) return scene;
    return {
      ...scene,
      drawBackground(g, ctx) {
        scene.drawBackground(g, ctx);
        g.save();
        g.fillStyle = '#FF00FF';
        g.fillRect(0, 0, 6, 6);
        g.restore();
      },
    };
  });
  assert(renderMock(8).mock.digest() === renderMock(8, {scenes: marker}).mock.digest(), 'replacing S07 changed an S01 frame - sections are coupled');
  assert(renderMock(tCross(7) + 3).mock.digest() !== renderMock(tCross(7) + 3, {scenes: marker}).mock.digest(), 'the S07 marker had no effect on an S07 frame');
  return 'S01 frame unchanged · S07 frame changed · modules independent';
});

run('F4-30', 'frozen scene tables and repeatable renders (no hidden mutable state)', () => {
  assert(Object.isFrozen(SCENE_TABLE), 'SCENE_TABLE must be frozen');
  assert(Object.isFrozen(SCENE_TABLE[7]), 'scene modules must be frozen');
  assert(Object.isFrozen(SCENE_TABLE[7].overrides), 'overrides must be frozen');
  assert(Object.isFrozen(FILM_TRACK), 'the track must be frozen');
  assert(Object.isFrozen(FILM_TRACK.factors), 'the factor table must be frozen');
  const a = renderMock(41).mock.digest();
  renderMock(0);
  renderMock(177);
  assert(a === renderMock(41).mock.digest(), 'rendering t=41 after other times produced a different stream');
  return '5 frozen objects · t=41 stable across history';
});

run('F4-31', 'HUD numbers come from the same computed frame (nothing recomputed)', () => {
  for (const t of [3.7, 41, 89.25, 131.5]) {
    const frame = frameAt(t);
    near(frame.hud.t, frame.t, 1e-12, 'hud.t at ' + t);
    near(frame.hud.worldX, frame.rider.worldX, 1e-12, 'hud.worldX at ' + t);
    near(frame.hud.zoom, frame.camera.zoom, 1e-12, 'hud.zoom at ' + t);
    near(frame.hud.cameraX, frame.camera.cameraX, 1e-12, 'hud.cameraX at ' + t);
    assert(frame.hud.slot === frame.rider.activePanel, 'hud slot mismatch at ' + t);
    near(frame.hud.localT, frame.timeline.localT, 1e-12, 'hud.localT at ' + t);
    assert(frame.hud.sceneId === frame.activeScene.id, 'hud sceneId mismatch at ' + t);
  }
  return '4 probe times · 7 HUD fields identical to the stage frame';
});

// ============================================================ F. tools
await fs.mkdir(SELF, {recursive: true});

await runAsync('F4-32', 'render-slice.mjs runs (--scene S01) and writes grid / cross / keyframe', async () => {
  if (SKIP_TOOLS) return SKIP('skipped (--skip-tools)');
  const sliceOut = path.join(SELF, 'slice', 'out');
  const sliceRep = path.join(SELF, 'slice', 'reports');
  toolRun('render-slice.mjs', ['--scene', 'S01', '--steps', 'stills,sheets', '--out-dir', sliceOut, '--report-dir', sliceRep]);
  const grid = path.join(sliceOut, 'S01-9grid.png');
  const crossIn = path.join(sliceOut, 'S01-cross-in.png');
  const crossOut = path.join(sliceOut, 'S01-cross-out.png');
  const keyframe = path.join(sliceOut, 'S01-keyframe-1080p.png');
  for (const file of [grid, crossIn, crossOut, keyframe]) assert(fss.existsSync(file), 'missing ' + file);
  const g = await imageMeta(grid);
  const c = await imageMeta(crossIn);
  const k = await imageMeta(keyframe);
  assert(g.width === 1920 && g.height > 900, '9grid size ' + g.width + 'x' + g.height);
  assert(c.width === 1920 && c.height > 200, 'cross-in size ' + c.width + 'x' + c.height);
  assert(k.width === 1920 && k.height === 1080, 'keyframe size ' + k.width + 'x' + k.height);
  const report = JSON.parse(await fs.readFile(path.join(sliceRep, 'render-slice-S01.json'), 'utf8'));
  assert(report.window.start === 4 && report.window.end === 14, 'slice window ' + JSON.stringify(report.window));
  assert(report.crossings.length === 2, 'slice must contain both S01 crossings');
  return '10 s window 4-14 s · grid ' + g.width + 'x' + g.height + ' · cross ' + c.width + 'x' + c.height + ' · keyframe ' + k.width + 'x' + k.height;
});

await runAsync('F4-33', 'render-crossings.mjs runs (--limit 2) and reports every numeric check green', async () => {
  if (SKIP_TOOLS) return SKIP('skipped (--skip-tools)');
  const out = path.join(SELF, 'cross', 'out');
  const rep = path.join(SELF, 'cross', 'reports');
  toolRun('render-crossings.mjs', ['--limit', '2', '--out-dir', out, '--report-dir', rep, '--suffix', '-selftest']);
  const sheet = path.join(out, 'F4-all-21-crossings-selftest.png');
  assert(fss.existsSync(sheet), 'missing ' + sheet);
  const meta = await imageMeta(sheet);
  assert(meta.width > 1800 && meta.height > 400, 'sheet size ' + meta.width + 'x' + meta.height);
  const report = JSON.parse(await fs.readFile(path.join(rep, 'render-crossings-selftest.json'), 'utf8'));
  assert(report.pass === true, 'render-crossings checks failed: ' + JSON.stringify(report.checks));
  assert(report.crossings.length === 2, 'expected 2 crossings, got ' + report.crossings.length);
  return 'sheet ' + meta.width + 'x' + meta.height + ' · checks ' + Object.keys(report.checks).length + ' green';
});

await runAsync('F4-34', 'check-determinism.mjs runs and reports zero mismatches + a clean static scan', async () => {
  if (SKIP_TOOLS) return SKIP('skipped (--skip-tools)');
  const rep = path.join(SELF, 'det', 'reports');
  toolRun('check-determinism.mjs', ['--samples', '4', '--report-dir', rep]);
  const report = JSON.parse(await fs.readFile(path.join(rep, 'determinism.json'), 'utf8'));
  assert(report.staticScan.pass === true, 'static scan offences: ' + report.staticScan.offences.length);
  assert(report.renderProbe.pass === true, 'render mismatches: ' + report.renderProbe.mismatches);
  assert(report.renderProbe.rows.length >= 6, 'expected >= 6 probe frames, got ' + report.renderProbe.rows.length);
  return report.renderProbe.rows.length + ' frames x 3 passes identical · ' + report.staticScan.files.length + ' files scanned';
});

// ============================================================ G. deliverables
/**
 * F4-35 (v3.0): the delivered framework sample set is S06 (rides onto the
 * rainbow bridge) plus the S11 probe slice (mid-panel hill), and the 21-crossing
 * overview. S01/S05/S19 are reset placeholders and are no longer shipped here.
 */
await runAsync('F4-35', 'delivered slices (S06 10 s + S11 probe 10 s) and the 21-crossing sheet verify (ffprobe + dimensions)', async () => {
  if (SKIP_DELIVERABLES) return SKIP('skipped (--skip-deliverables)');
  const rows = [];
  const slices = [
    {scene: 'S06', dir: OUT},
    {scene: 'S11', dir: path.resolve(ROOT, 'output/previews/F4-probe')},
  ];
  for (const {scene, dir} of slices) {
    const file = path.join(dir, scene + '-10s-60fps-v001.mp4');
    assert(fss.existsSync(file), 'missing ' + file);
    const probe = ffprobeJson(file);
    const video = (probe.streams ?? []).find((s) => s.codec_type === 'video');
    const audio = (probe.streams ?? []).filter((s) => s.codec_type === 'audio');
    assert(video, scene + ': no video stream');
    assert(video.codec_name === 'h264', scene + ': codec ' + video.codec_name);
    assert(video.width === 1920 && video.height === 1080, scene + ': ' + video.width + 'x' + video.height);
    assert(video.r_frame_rate === '60/1' && video.avg_frame_rate === '60/1', scene + ': fps ' + video.r_frame_rate);
    assert(Number(video.nb_read_frames) === 600, scene + ': frames ' + video.nb_read_frames);
    assert(video.pix_fmt === 'yuv420p', scene + ': pix_fmt ' + video.pix_fmt);
    assert(video.color_space === 'bt709', scene + ': colour space ' + video.color_space);
    assert(audio.length === 0, scene + ': expected no audio stream');
    assert(Math.abs(Number(probe.format.duration) - 10) < 0.01, scene + ': duration ' + probe.format.duration);
    rows.push(scene + ' 10.000s/600f/' + video.pix_fmt + '/' + video.color_space);
  }
  const overview = path.join(OUT, 'F4-all-21-crossings.png');
  assert(fss.existsSync(overview), 'missing ' + overview);
  const meta = await imageMeta(overview);
  assert(meta.width > 1800 && meta.height > 600, 'overview sheet ' + meta.width + 'x' + meta.height);
  assert(fss.existsSync(path.join(OUT, 'F4-all-21-crossings-detail.png')), 'missing detail sheet');
  const stills = (await fs.readdir(path.join(OUT, 'crossings'))).filter((f) => f.endsWith('.png'));
  assert(stills.length === 21, 'expected 21 crossing stills, got ' + stills.length);
  const q1CrossReport = path.resolve(ROOT, 'reports/Q1/render-crossings.json');
  const f4CrossReport = path.join(REPORTS, 'render-crossings.json');
  const crossReportFile = fss.existsSync(q1CrossReport) ? q1CrossReport : f4CrossReport;
  const crossReport = JSON.parse(await fs.readFile(crossReportFile, 'utf8'));
  assert(crossReport.pass === true, 'render-crossings report is not green (' + path.relative(ROOT, crossReportFile) + ')');
  for (const {scene, dir} of slices) {
    for (const suffix of ['-9grid.png', '-cross-in.png', '-cross-out.png', '-keyframe-1080p.png']) {
      assert(fss.existsSync(path.join(dir, scene + suffix)), 'missing ' + scene + suffix);
    }
  }
  return rows.join(' · ') + ' · 21 stills · overview ' + meta.width + 'x' + meta.height;
});

await runAsync('F4-36', 'preview page has every control and its headless check passed with 0 errors', async () => {
  const html = await fs.readFile(path.join(ROOT, 'src', 'main', 'index.html'), 'utf8');
  for (const id of ['screen', 'play', 'scrub', 'tgHud', 'tgSeam', 'tgBeat', 'tgProbe', 'crossings', 'sections', 'rT', 'rBar', 'rSection', 'rLocalT', 'rLocalBar']) {
    assert(html.includes('id="' + id + '"'), 'index.html is missing #' + id);
  }
  assert(html.includes('type="module"') && html.includes('./preview.js'), 'index.html must load preview.js as a module');
  const checkFile = path.join(REPORTS, 'preview-check.json');
  if (!fss.existsSync(checkFile)) return SKIP('index.html structure ok · preview-check.json not generated yet');
  const report = JSON.parse(await fs.readFile(checkFile, 'utf8'));
  assert(report.pass === true, 'preview check failed: ' + JSON.stringify(report.summary));
  assert(report.errorCount === 0, 'preview reported ' + report.errorCount + ' errors');
  const comparisons = report.rendererComparison ?? [];
  assert(comparisons.length >= 2, 'expected >= 2 renderer comparisons');
  assert(comparisons.every((c) => c.pass), 'preview canvas differs from the renderer');
  const identicalCount = comparisons.filter((c) => c.pixelIdentical ?? c.differingBytes === 0).length;
  const aaCount = comparisons.filter((c) => c.aaTolerated).length;
  const compareDesc =
    identicalCount === comparisons.length
      ? comparisons.length + ' pixel-identical comparisons'
      : identicalCount + ' pixel-identical + ' + aaCount + ' AA-tolerated comparisons';
  return report.checkpoints.length + ' checkpoints · ' + report.interactions.length + ' interactions · ' + compareDesc + ' · 0 errors';
});

// ============================================================ summary
const skipped = results.filter((r) => r.skipped).length;
const executed = results.length - skipped;
const passed = results.filter((r) => !r.skipped && r.pass === true).length;
const failed = results.filter((r) => !r.skipped && r.pass !== true).length;
const report = {
  kind: 'f4-test-results',
  at: new Date().toISOString(),
  cwd: ROOT,
  node: process.version,
  flags: {skipTools: SKIP_TOOLS, skipDeliverables: SKIP_DELIVERABLES, only: ONLY},
  total: results.length,
  executed,
  passed,
  skipped,
  failed,
  pass: failed === 0,
  results,
};
await fs.mkdir(REPORTS, {recursive: true});
const outFile = path.join(REPORTS, 'f4-test-results.json');
await fs.writeFile(outFile, JSON.stringify(report, null, 2), 'utf8');
console.log('');
console.log(
  'F4 TEST ' + (failed === 0 ? 'PASS' : 'FAIL') + ': ' + passed + '/' + executed +
    ' executed checks passed (' + skipped + ' skipped, ' + results.length + ' total)',
);
if (failed > 0) {
  for (const r of results.filter((x) => !x.pass)) console.log('  FAILED ' + r.id + ' ' + r.title + ' :: ' + String(r.detail).slice(0, 200));
}
console.log('report ' + path.relative(ROOT, outFile).replaceAll('\\', '/'));
if (failed > 0) process.exitCode = 1;
