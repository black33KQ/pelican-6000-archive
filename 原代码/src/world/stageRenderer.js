// Long-scroll stage renderer: one worldX, per-panel clipping, left-old/right-new.
// See brief/CONTRACT.md §5. Pure function of t + scene table + view options.
import {
  BASE_SCALE,
  GUTTER,
  GROUND_Y,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PITCH,
  SEAM_MARGIN,
  TOTAL_DURATION,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../kit/constants.js';
import {makePrng} from '../kit/prng.js';
import {getTimelineState, tCross} from '../beat/timeline.js';
import {
  cameraAt as defaultCameraAt,
  getPanelRiderView,
  groundSlopeAt,
  riderStateAt,
  seamSafeCameraWeight,
  smoothstep01,
  toPanelPose,
} from './riderTrack.js';
import {solveTestPose} from './testRider.js';
import {TEST_PANELS} from './testPanels/index.js';

const WALL = '#0B0C0E';
const FRAME_DARK = '#121318';
const FRAME_HI = '#2A2D34';
const FRAME_SHADOW = '#050506';
const GOLD = '#C9A227';
const HUD_BG = '#07080A';
const HUD_TEXT = '#D8D2C4';
const HUD_DIM = '#8E8778';

/**
 * The frozen F1 track, packaged as an injectable object. F3 renders the same
 * stage with a different bar2SpeedFactor table via options.track; the default
 * path stays byte-identical to the F1 contracts.
 */
const DEFAULT_TRACK = Object.freeze({
  riderStateAt,
  cameraAt: defaultCameraAt,
  getPanelRiderView,
});

const STAGE_CONSTANTS = Object.freeze({
  PANEL_WIDTH,
  PANEL_HEIGHT,
  GUTTER,
  PITCH,
  GROUND_Y,
  SEAM_MARGIN,
  VIEW_WIDTH,
  VIEW_HEIGHT,
  BASE_SCALE,
  TOTAL_DURATION,
});

function clamp(t, lo, hi) {
  return Math.max(lo, Math.min(hi, t));
}

/** localT for a scene panel: Intro starts at 0, S01.. at tCross(k). */
export function panelLocalTime(panelIndex, t) {
  if (panelIndex <= 0) return t;
  return t - tCross(panelIndex);
}

function quantize(localT, fps) {
  if (!fps || !Number.isFinite(fps) || fps <= 0) return localT;
  return Math.floor(localT * fps) / fps;
}

/**
 * Resolve the camera, including optional per-panel overrides. The override is
 * faded to zero in the seam zones by seamSafeCameraWeight, so panels cannot
 * break the standard edge camera.
 *
 * F3 extension: the track is injectable so a different bar2SpeedFactor set can
 * be rendered without editing the frozen F1 modules. Default = F1 track.
 */
export function resolveCamera(t, scenes = TEST_PANELS, track = DEFAULT_TRACK) {
  const base = track.cameraAt(t);
  const rider = track.riderStateAt(t);
  const active = rider.activePanel;
  const scene = scenes[active];
  const localT = panelLocalTime(active, t);
  let weight = 0;
  let override = null;
  if (scene?.overrides?.cameraAt) {
    const localX = rider.worldX - active * PITCH;
    weight =
      active === 21 && scene.overrides.ignoreRightSeam === true
        ? clamp((smoothstep01((localX - SEAM_MARGIN) / SEAM_MARGIN)), 0, 1)
        : seamSafeCameraWeight(localX);
    if (weight > 0) override = scene.overrides.cameraAt(localT);
  }
  const ov = override ?? {zoom: 1, offsetX: 0, offsetY: 0};
  const zoom = base.zoom + weight * ((ov.zoom ?? 1) - 1);
  const cameraX = base.cameraX + weight * (ov.offsetX ?? 0);
  const cameraY = base.cameraY + weight * (ov.offsetY ?? 0);
  return {
    ...base,
    cameraX,
    cameraY,
    zoom,
    scale: base.baseScale * zoom,
    overrideWeight: weight,
    override,
    activePanel: active,
    activeLocalT: localT,
  };
}

function sceneContext({t, localT, panelIndex, scene, rider, view, camera}) {
  return {
    t,
    localT,
    quantizedLocalT: quantize(localT, scene.overrides?.quantizeFps ?? null),
    panelIndex,
    panelId: scene.id,
    section: getTimelineState(t).activeSection,
    worldX: rider.worldX,
    speed: rider.speed,
    speedRatio: rider.speedRatio,
    dist: rider.dist,
    pedalPhase: rider.pedalPhase,
    localX: view.localX,
    groundY: view.groundY,
    // The runtime ground curve, so section backgrounds can draw the same terrain
    // the two-wheel fit rides on (v3.0 mid-panel terrain slot).
    groundYAt: view.groundYAt,
    slopeAngle: view.slopeAngle,
    cameraX: camera.cameraX,
    cameraY: camera.cameraY,
    zoom: camera.zoom,
    constants: STAGE_CONSTANTS,
    prng: makePrng,
  };
}

/**
 * Panel-space pose for one visible panel.
 * Default = F1's frozen toPanelPose(). F3 injects a transform that applies F2's
 * two-wheel ground fit first, so the rig pose the stage *draws* is the same
 * object tests inspect (no second, hidden solve inside the scene).
 */
function panelPose(rigPose, view, {transform} = {}) {
  const opts = {
    localX: view.localX,
    groundY: view.groundY,
    slopeAngle: view.slopeAngle,
    scale: 1,
  };
  if (typeof transform === 'function') {
    return transform(rigPose, {...opts, groundYAt: view.groundYAt});
  }
  return toPanelPose(rigPose, opts);
}

/**
 * Compute everything the stage draws at time t, without touching a canvas.
 * Useful for tests, trace logs and the HUD.
 */
export function computeStageFrame(t, options = {}) {
  const scenes = options.scenes ?? TEST_PANELS;
  const track = options.track ?? DEFAULT_TRACK;
  const solveRigPose = options.solvePose ?? solveTestPose;
  const tt = clamp(t, 0, TOTAL_DURATION);
  const rider = track.riderStateAt(tt);
  const camera = resolveCamera(tt, scenes, track);
  const rigPose = solveRigPose(rider);
  const visiblePanels = [];

  for (let k = 0; k < scenes.length; k++) {
    const scene = scenes[k];
    if (!scene) continue;
    const left = VIEW_WIDTH / 2 + (k * PITCH - camera.cameraX) * camera.scale;
    const top = VIEW_HEIGHT / 2 + (0 - camera.cameraY) * camera.scale;
    const panelW =
      k === 21 && Number.isFinite(scene.panelWidth) && scene.panelWidth >= PANEL_WIDTH
        ? scene.panelWidth
        : PANEL_WIDTH;
    const width = panelW * camera.scale;
    const height = PANEL_HEIGHT * camera.scale;
    if (left + width <= 0 || left >= VIEW_WIDTH || top + height <= 0 || top >= VIEW_HEIGHT) {
      continue;
    }
    const localT = panelLocalTime(k, tt);
    const groundYAt = scene.overrides?.groundYAt ?? (() => GROUND_Y);
    const view = {
      ...track.getPanelRiderView(k, tt, groundYAt),
      groundYAt,
    };
    const pose = panelPose(rigPose, view, {
      panelIndex: k,
      scene,
      rider,
      transform: options.panelPose,
    });
    const ctx = sceneContext({t: tt, localT, panelIndex: k, scene, rider, view, camera});
    visiblePanels.push({
      index: k,
      scene,
      localT,
      view,
      pose,
      ctx,
      rect: {left, top, width, height},
    });
  }

  const timeline = getTimelineState(tt);
  const activeScene = scenes[rider.activePanel] ?? null;
  return {
    t: tt,
    rider,
    camera,
    rigPose,
    visiblePanels,
    timeline,
    activeScene,
    hud: buildHudState(tt, rider, camera, timeline, activeScene, options),
  };
}

function buildHudState(t, rider, camera, timeline, activeScene, options) {
  const fps = options.fps ?? (options.mode === 'still' ? null : 60);
  const frame = options.frame ?? null;
  const totalFrames = options.totalFrames ?? null;
  const next = timeline.nextCrossing;
  const pedal = ((rider.pedalPhase % 1) + 1) % 1;
  const slot = rider.activePanel;
  return {
    t,
    fps,
    frame,
    totalFrames,
    mode: options.mode ?? 'video',
    slot,
    sceneId: activeScene?.id ?? `slot-${slot}`,
    sceneTitle: activeScene?.titleZh ?? '',
    section: timeline.activeSection,
    localT: timeline.localT,
    localBar: timeline.localBar,
    beatInBar: timeline.localBeatInBar,
    isDownbeat: timeline.isDownbeat,
    nextCrossing: next,
    worldX: rider.worldX,
    speedRatio: rider.speedRatio,
    pedalPhase: pedal,
    cameraX: camera.cameraX,
    zoom: camera.zoom,
    crossingIndex: timeline.crossingIndex,
  };
}

function drawGutters(g, camera) {
  for (let k = 1; k <= 21; k++) {
    const left = VIEW_WIDTH / 2 + (k * PITCH - GUTTER - camera.cameraX) * camera.scale;
    const top = VIEW_HEIGHT / 2 + (0 - camera.cameraY) * camera.scale;
    const width = GUTTER * camera.scale;
    const height = PANEL_HEIGHT * camera.scale;
    if (left + width <= 0 || left >= VIEW_WIDTH || top + height <= 0 || top >= VIEW_HEIGHT) {
      continue;
    }
    g.save();
    g.fillStyle = FRAME_DARK;
    g.fillRect(left, top, width, height);
    // Bevels.
    g.fillStyle = FRAME_HI;
    g.globalAlpha = 0.55;
    g.fillRect(left, top, Math.max(1, width * 0.08), height);
    g.fillStyle = FRAME_SHADOW;
    g.globalAlpha = 0.9;
    g.fillRect(left + width - Math.max(1, width * 0.12), top, Math.max(1, width * 0.12), height);
    // Thin gold edges.
    g.globalAlpha = 0.55;
    g.fillStyle = GOLD;
    g.fillRect(left, top, 1.2, height);
    g.fillRect(left + width - 1.2, top, 1.2, height);
    g.restore();
  }
}

function text(g, str, x, y, {font, fill, align = 'left', alpha = 1}) {
  g.save();
  g.globalAlpha = alpha;
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(str, x, y);
  g.restore();
}

function drawRuler(g, hud) {
  const x0 = 24;
  const x1 = VIEW_WIDTH - 24;
  const y = 1037;
  const w = x1 - x0;
  g.save();
  g.strokeStyle = '#3B3A34';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  // 22 section boundaries.
  for (let k = 0; k <= 21; k++) {
    const time = k === 0 ? 0 : k === 21 ? TOTAL_DURATION - 12 : tCross(k);
    const x = x0 + (time / TOTAL_DURATION) * w;
    const isCross = k >= 1 && k <= 21;
    g.strokeStyle = isCross ? GOLD : '#4A4840';
    g.globalAlpha = isCross ? 0.75 : 0.5;
    g.lineWidth = isCross ? 2 : 1;
    g.beginPath();
    g.moveTo(x, y - (isCross ? 5 : 3));
    g.lineTo(x, y + (isCross ? 5 : 3));
    g.stroke();
  }
  // Playhead.
  const px = x0 + (hud.t / TOTAL_DURATION) * w;
  g.globalAlpha = 1;
  g.fillStyle = '#FFD166';
  g.beginPath();
  g.arc(px, y, 4.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawHud(g, hud) {
  g.save();
  g.fillStyle = HUD_BG;
  g.fillRect(0, 1028, VIEW_WIDTH, 52);
  g.fillStyle = GOLD;
  g.globalAlpha = 0.7;
  g.fillRect(0, 1028, VIEW_WIDTH, 1.4);
  g.restore();

  drawRuler(g, hud);

  const mono = '14px Consolas, "Cascadia Mono", monospace';
  const cjk = '14px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  const frameText =
    hud.mode === 'still'
      ? 'STILL'
      : `frame ${String(hud.frame ?? 0).padStart(3, '0')}/${hud.totalFrames ?? 0} · ${hud.fps ?? '—'} fps`;
  const left = `F1 STAGE · t ${hud.t.toFixed(3)}s · ${frameText}`;
  text(g, left, 24, 1066, {font: mono, fill: HUD_TEXT, alpha: 0.94});

  const star = hud.isDownbeat ? ' ★' : '';
  const centerMono = `slot ${hud.slot} ${hud.sceneId} ${hud.sceneTitle} · timeline ${hud.section} · localT ${hud.localT.toFixed(3)}s · bar ${hud.localBar} beat ${Math.floor(hud.beatInBar)}${star}`;
  text(g, centerMono, VIEW_WIDTH / 2, 1066, {
    font: cjk,
    fill: hud.isDownbeat ? '#FFD166' : HUD_TEXT,
    align: 'center',
    alpha: 0.96,
  });

  const next = hud.nextCrossing
    ? ` · →${hud.nextCrossing.t.toFixed(1)}s`
    : '';
  const right = `worldX ${hud.worldX.toFixed(1)} · v ${hud.speedRatio.toFixed(3)}× · pedal ${hud.pedalPhase.toFixed(3)} · camX ${hud.cameraX.toFixed(1)} · zoom ${hud.zoom.toFixed(3)}${next}`;
  text(g, right, VIEW_WIDTH - 24, 1066, {
    font: mono,
    fill: HUD_DIM,
    align: 'right',
    alpha: 0.95,
  });
}

function drawTopLabels(g, hud) {
  text(g, 'F1 · 横向长卷舞台 / LONG-SCROLL STAGE · 3 TEST PANELS · 3:2', 24, 30, {
    font: '15px "Microsoft YaHei", "Noto Sans SC", sans-serif',
    fill: '#ABA394',
    alpha: 0.85,
  });
  const right =
    hud.mode === 'still'
      ? `1920×1080 · STILL · t ${hud.t.toFixed(3)}s`
      : `1920×1080 · ${hud.fps} fps · ${hud.frame}/${hud.totalFrames}`;
  text(g, right, VIEW_WIDTH - 24, 30, {
    font: '15px Consolas, monospace',
    fill: '#ABA394',
    align: 'right',
    alpha: 0.85,
  });
}

const SNAPSHOT_CACHE = new WeakMap();

function makeOffscreenCanvas(g, width, height) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  const doc = g?.canvas?.ownerDocument;
  if (doc && typeof doc.createElement === 'function') {
    const c = doc.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  return null;
}

function getPanelSnapshotFactory(g, options) {
  const scenes = options.scenes ?? TEST_PANELS;
  let perScenes = SNAPSHOT_CACHE.get(scenes);
  if (!perScenes) {
    perScenes = new Map();
    SNAPSHOT_CACHE.set(scenes, perScenes);
  }
  return (slot, width = 450, height = 300) => {
    if (!Number.isInteger(slot) || slot < 1 || slot > 20) return null;
    const target = scenes[slot];
    if (!target) return null;
    const key = `${slot}:${width}x${height}:${target.artVersion ?? target.status ?? ''}`;
    if (perScenes.has(key)) return perScenes.get(key);
    const canvas = makeOffscreenCanvas(g, width, height);
    if (!canvas) return null;
    const offCtx = canvas.getContext('2d');
    if (!offCtx) return null;
    const freezeT = tCross(slot) + (target.freezeLocalT ?? 4);
    const snapFrame = computeStageFrame(freezeT, options);
    const snapPanel = snapFrame.visiblePanels.find((v) => v.index === slot);
    if (!snapPanel) return null;
    offCtx.save();
    offCtx.beginPath();
    offCtx.rect(0, 0, width, height);
    offCtx.clip();
    offCtx.scale(width / PANEL_WIDTH, height / PANEL_HEIGHT);
    target.drawBackground?.(offCtx, snapPanel.ctx);
    target.drawRider?.(offCtx, snapPanel.pose, snapPanel.ctx);
    target.drawForeground?.(offCtx, snapPanel.ctx);
    offCtx.restore();
    perScenes.set(key, canvas);
    return canvas;
  };
}

/**
 * Draw one frame onto a 1920x1080 CanvasRenderingContext2D.
 * Every output pixel is a pure function of t, the scene table and the options
 * (fps/frame only affect the diagnostic HUD text).
 */
export function renderStage(g, t, options = {}) {
  const frame = computeStageFrame(t, options);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = WALL;
  g.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const snapFactory = frame.visiblePanels.some((p) => p.index === 21 && p.scene?.needsPanelSnapshots)
    ? getPanelSnapshotFactory(g, options)
    : null;

  for (const panel of frame.visiblePanels) {
    const {rect, scene, pose, ctx} = panel;
    const drawCtx =
      panel.index === 21 && snapFactory
        ? {...ctx, getPanelSnapshot: snapFactory}
        : ctx;
    g.save();
    g.beginPath();
    g.rect(rect.left, rect.top, rect.width, rect.height);
    g.clip();
    g.translate(rect.left, rect.top);
    g.scale(frame.camera.scale, frame.camera.scale);
    // Scene draws in panel-local units; the clip is the frame boundary.
    scene.drawBackground?.(g, drawCtx);
    scene.drawRider?.(g, pose, drawCtx);
    scene.drawForeground?.(g, drawCtx);
    g.restore();
  }

  drawGutters(g, frame.camera);
  // showHud may arrive as a JSON-serialised string from the renderer; treat
  // false / 'false' / 0 alike so --no-hud actually removes the diagnostic bars.
  const hudOff = options.showHud === false || options.showHud === 'false' || options.showHud === 0;
  if (!hudOff) {
    if (typeof options.hudRenderer === 'function') {
      options.hudRenderer(g, frame);
    } else {
      drawTopLabels(g, frame.hud);
      drawHud(g, frame.hud);
    }
  }
  g.restore();
  return frame;
}

/** Convenience for tests: joint anchors for a panel in world coordinates. */
export function poseWorldAnchors(panel) {
  const {pose, index} = panel;
  const offset = index * PITCH;
  const p = pose.pelican;
  const b = pose.bike;
  const add = (q) => (q ? {x: q.x + offset, y: q.y} : null);
  return {
    rearWheel: add(b.rearWheel),
    frontWheel: add(b.frontWheel),
    crank: add(b.crank),
    pedalNear: add(b.pedalNear),
    pedalFar: add(b.pedalFar),
    hip: add(p.hip),
    shoulder: add(p.shoulder),
    head: add(p.head),
    kneeNear: add(p.legNear?.knee),
    kneeFar: add(p.legFar?.knee),
    grip: add(b.handlebarGrip),
    origin: add(pose.origin),
  };
}
