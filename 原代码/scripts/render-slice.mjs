#!/usr/bin/env node
// scripts/render-slice.mjs - F4 local slice renderer.
//
//   node scripts/render-slice.mjs --scene S01
//   node scripts/render-slice.mjs --scene S15 --concurrency 4
//   node scripts/render-slice.mjs --start 40 --end 48
//   node scripts/render-slice.mjs --scene S01 --steps stills,sheets
//
// For --scene Sxx the window is [tCross(xx) - 1 s, tCross(xx) + 8 s + 1 s] = 10.000 s,
// i.e. the 8 s section plus 1 s of each crossing shoulder.
//
// Deliverables (default output/previews/F4):
//   <tag>-10s-60fps-<version>.mp4   1920x1080 / 60 fps / H.264 / yuv420p / BT.709 / no audio
//   --version v002 names a re-render without touching an already accepted v001.
//   <tag>-9grid.png           9 frames across the window (both crossings included)
//   <tag>-cross-in.png        7-frame contact sheet around the incoming seam
//   <tag>-cross-out.png       7-frame contact sheet around the outgoing seam
//   <tag>-keyframe-1080p.png  full-resolution key frame at the section freeze time
//   reports/F4/render-slice-<tag>.json
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {
  bundleFilm, decodeFrameAt, ensureDirs, fullDecode, parseArgs, probeSummary, rel,
  renderFrameBuffers, renderVideo, selectFilm, useProjectTmp,
} from './lib/remotion.mjs';
import {composeSheet, FONT, line, rect, text} from './lib/sheet.mjs';
import {
  FILM_FPS, SLICE, crossingsInRange, sliceWindowForRange, sliceWindowForSlot,
} from '../src/scenes/film.js';
import {SCENE_TABLE} from '../src/scenes/registry.js';
import {computeFilmFrame} from '../src/scenes/film.js';
import {seamX, VIEW_WIDTH} from '../src/kit/constants.js';
import {tCross} from '../src/beat/timeline.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();

if (args.has('help')) {
  console.log(
    [
      'usage: node scripts/render-slice.mjs --scene S06 [options]',
      '       node scripts/render-slice.mjs --start 40 --end 50 [options]',
      '',
      'options:',
      '  --steps video,stills,sheets,verify   (default: all)',
      '  --out-dir <dir>                      default output/previews/F4',
      '  --report-dir <dir>                   default reports/F4',
      '  --profile standard|probe             default standard',
      '  --concurrency <n>                    default 3',
      '  --no-hud                             hide the diagnostic HUD',
      '  --suffix <text>                      append to the file names',
      '  --version <vNNN>                     video version suffix (default v001)',
    ].join('\n'),
  );
  process.exit(0);
}

const OUT = path.resolve(ROOT, args.get('out-dir', 'output/previews/F4'));
const REPORTS = path.resolve(ROOT, args.get('report-dir', 'reports/F4'));
const PROFILE = args.get('profile', 'standard');
const SHOW_HUD = !args.has('no-hud');
const CONCURRENCY = args.num('concurrency', 3);
const SUFFIX = args.get('suffix', '');
const VERSION = args.get('version', 'v001');
if (!/^v\d{3}$/.test(VERSION)) throw new Error('--version must look like v001/v002, got ' + VERSION);
const steps = new Set(
  (args.get('steps', 'video,stills,sheets,verify') || '').split(',').map((s) => s.trim()).filter(Boolean),
);
const log = (...a) => console.log(...a);

// ---------------------------------------------------------------- window
let window;
let tag;
let scene = null;
let slot = null;
const sceneId = args.get('scene', null);
if (sceneId) {
  const m = /^S(\d{2})$/.exec(sceneId);
  if (!m) throw new Error('--scene must look like S01..S20, got ' + sceneId);
  slot = Number(m[1]);
  if (slot < 1 || slot > 20) throw new Error('--scene slot out of range: ' + sceneId);
  scene = SCENE_TABLE[slot];
  window = sliceWindowForSlot(slot);
  tag = scene.id;
} else {
  const start = args.num('start', null);
  const end = args.num('end', null);
  if (start === null || end === null) throw new Error('pass --scene Sxx or --start/--end');
  window = sliceWindowForRange(start, end);
  tag = 'slice-' + window.start.toFixed(3) + '-' + window.end.toFixed(3);
  // The first section that is active inside the window (for labels only).
  for (let s = 1; s <= 20; s++) {
    if (window.start >= tCross(s) - 1e-9 && window.start < tCross(s) + 8) scene = SCENE_TABLE[s];
  }
}
if (SUFFIX) tag = tag + '-' + SUFFIX;

const frames = Math.round(window.seconds * FILM_FPS);
const frameOf = (t) => Math.round((t - window.start) * FILM_FPS);
const timeOf = (frame) => window.start + frame / FILM_FPS;
const clampFrame = (f) => Math.max(0, Math.min(frames - 1, f));
const inside = crossingsInRange(window.start, window.end);

log(
  'slice ' + tag + ' · window ' + window.start.toFixed(3) + '-' + window.end.toFixed(3) +
    ' s · ' + frames + ' frames · ' + (inside.length ? inside.map((c) => 'seam ' + c.index + '@' + c.t).join(', ') : 'no crossing'),
);

// ---------------------------------------------------------------- frame plan
const CROSS_OFFSETS = [-1, -0.5, -0.25, 0, 0.25, 0.5, 1];
const keyframeT = scene && slot ? tCross(slot) + scene.freezeLocalT : (window.start + window.end) / 2;

const gridTimes = (() => {
  if (inside.length >= 2) {
    const [a, b] = inside;
    const list = [
      window.start,
      a.t - 0.5,
      a.t,
      a.t + 0.5,
      keyframeT,
      b.t - 0.5,
      b.t,
      b.t + 0.5,
      window.end - 1 / FILM_FPS,
    ];
    return list;
  }
  const span = window.end - window.start;
  return Array.from({length: 9}, (_, i) => window.start + (span * (i + 0.5)) / 9);
})();

const gridFrames = [...new Set(gridTimes.map((t) => clampFrame(frameOf(t))))].sort((a, b) => a - b);
const crossIn = inside[0] ? {crossing: inside[0], frames: CROSS_OFFSETS.map((o) => clampFrame(frameOf(inside[0].t + o)))} : null;
const crossOut = inside[1] ? {crossing: inside[1], frames: CROSS_OFFSETS.map((o) => clampFrame(frameOf(inside[1].t + o)))} : null;

const allFrames = [...new Set([
  ...gridFrames,
  ...(crossIn ? crossIn.frames : []),
  ...(crossOut ? crossOut.frames : []),
  clampFrame(frameOf(keyframeT)),
])].sort((a, b) => a - b);

// ---------------------------------------------------------------- output paths
const videoFile = path.join(OUT, tag + '-' + Math.round(window.seconds) + 's-60fps-' + VERSION + '.mp4');
const gridFile = path.join(OUT, tag + '-9grid.png');
const crossInFile = path.join(OUT, tag + '-cross-in.png');
const crossOutFile = path.join(OUT, tag + '-cross-out.png');
const keyframeFile = path.join(OUT, tag + '-keyframe-1080p.png');
const reportFile = path.join(REPORTS, 'render-slice-' + tag + '.json');

await ensureDirs([OUT, REPORTS]);
const tmp = useProjectTmp(ROOT);
const tmpFrames = path.join(tmp, 'slice-' + tag);
await fs.rm(tmpFrames, {recursive: true, force: true});
await ensureDirs([tmpFrames]);
const env = {TMP: tmp, TEMP: tmp, TMPDIR: tmp};

const report = {
  kind: 'f4-render-slice',
  at: new Date().toISOString(),
  cwd: ROOT,
  node: process.version,
  scene: sceneId,
  slot,
  section: scene ? {id: scene.id, titleZh: scene.titleZh, titleEn: scene.titleEn, eraText: scene.eraText} : null,
  window,
  frames,
  fps: FILM_FPS,
  profile: PROFILE,
  showHud: SHOW_HUD,
  version: VERSION,
  steps: [...steps],
  crossings: inside,
  keyframeT,
  files: {},
};

const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'f4-bundle'), log});
const inputProps = {startTime: window.start, showHud: SHOW_HUD, profile: PROFILE};
const base = await selectFilm({serveUrl, id: SLICE.id, inputProps});
report.composition = {id: base.id, width: base.width, height: base.height, fps: base.fps};
log('composition ' + base.id + ' ' + base.width + 'x' + base.height + ' @' + base.fps);

// ---------------------------------------------------------------- video
if (steps.has('video')) {
  const t0 = Date.now();
  const composition = {...base, durationInFrames: frames};
  await renderVideo({
    serveUrl,
    composition,
    inputProps,
    output: videoFile,
    concurrency: CONCURRENCY,
    env,
    onProgress: ({renderedFrames}) => {
      if (renderedFrames % 120 === 0) log('  rendered ' + renderedFrames + '/' + frames);
    },
  });
  report.videoMs = Date.now() - t0;
  report.files.video = rel(ROOT, videoFile);
  log('video ' + report.files.video + ' in ' + (report.videoMs / 1000).toFixed(1) + 's');
}

// ---------------------------------------------------------------- stills
if (steps.has('stills') || steps.has('sheets')) {
  const t0 = Date.now();
  const buffers = new Map();
  await renderFrameBuffers({
    serveUrl,
    composition: base,
    inputProps,
    frames: allFrames,
    concurrency: CONCURRENCY,
    env,
    onBuffer: async (buffer, frame) => {
      buffers.set(frame, buffer);
      await fs.writeFile(path.join(tmpFrames, 'f' + String(frame).padStart(4, '0') + '.png'), buffer);
    },
  });
  report.stillsMs = Date.now() - t0;
  report.stillFrames = allFrames;
  log('stills ' + buffers.size + '/' + allFrames.length + ' in ' + (report.stillsMs / 1000).toFixed(1) + 's');

  const keyFrame = clampFrame(frameOf(keyframeT));
  if (buffers.has(keyFrame)) {
    await fs.writeFile(keyframeFile, buffers.get(keyFrame));
    report.files.keyframe = rel(ROOT, keyframeFile);
  }

  // ---- 9-grid ----
  const cols = 3;
  const marginX = 24;
  const gap = 10;
  const tileW = Math.floor((VIEW_WIDTH - marginX * 2 - gap * (cols - 1)) / cols);
  const tileH = Math.round((tileW * 9) / 16);
  const headerH = 76;
  const labelH = 40;
  const rows = Math.ceil(gridFrames.length / cols);
  const sheetW = VIEW_WIDTH;
  const sheetH = headerH + rows * (tileH + labelH) + (rows - 1) * gap + 20;
  const items = [
    text({x: marginX, y: 34, text: 'F4 · 9-GRID · ' + tag + (scene ? ' · ' + scene.titleZh + ' / ' + scene.titleEn : ''), size: 20, weight: 700, fill: '#FFD166', family: FONT.cjk}),
    text({x: marginX, y: 58, text: 'window ' + window.start.toFixed(3) + ' – ' + window.end.toFixed(3) + ' s · ' + frames + ' frames · ' + FILM_FPS + ' fps · 1920×1080 · H.264 yuv420p BT.709 · no audio', size: 13, fill: '#8E8778'}),
    text({x: sheetW - marginX, y: 58, text: scene ? scene.eraText : 'custom window', size: 13, fill: '#8E8778', anchor: 'end', family: FONT.cjk}),
  ];
  const tiles = [];
  gridFrames.forEach((frame, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = marginX + col * (tileW + gap);
    const top = headerH + row * (tileH + labelH + gap);
    tiles.push({input: buffers.get(frame), left, top, width: tileW, height: tileH});
    const t = timeOf(frame);
    const hud = computeFilmFrame(t, {profile: PROFILE, showHud: SHOW_HUD}).hud;
    items.push(rect({x: left, y: top, w: tileW, h: tileH, stroke: '#2A2D34', strokeWidth: 1}));
    items.push(text({x: left + 6, y: top + tileH + 18, text: t.toFixed(3) + ' s · f' + frame + ' · ' + hud.sceneId, size: 14, weight: 700, fill: '#D8D2C4'}));
    items.push(text({x: left + 6, y: top + tileH + 34, text: 'slot ' + hud.slot + ' · localT ' + hud.localT.toFixed(3) + ' s · bar ' + hud.localBar + (hud.isDownbeat ? ' ★' : ''), size: 12, fill: '#8E8778'}));
    items.push(text({x: left + tileW - 6, y: top + tileH + 18, text: 'worldX ' + hud.worldX.toFixed(0), size: 12, fill: '#8E8778', anchor: 'end'}));
  });
  await composeSheet({width: sheetW, height: sheetH, tiles, items, out: gridFile});
  report.files.nineGrid = rel(ROOT, gridFile);
  report.nineGrid = {width: sheetW, height: sheetH, frames: gridFrames};
  log('9-grid ' + report.files.nineGrid + ' (' + sheetW + 'x' + sheetH + ')');
}

// ---- crossing contact sheets ----
async function buildCrossSheet(entry, file, label) {
  if (!entry) return null;
  const cellW = Math.floor((VIEW_WIDTH - 48 - 6 * 6) / 7);
  const cellH = Math.round((cellW * 9) / 16);
  const headerH = 78;
  const labelH = 42;
  const top = headerH + 14;
  const sheetH = top + cellH + labelH + 16;
  const items = [
    text({x: 24, y: 32, text: label, size: 20, weight: 700, fill: '#FFD166', family: FONT.cjk}),
    text({
      x: 24,
      y: 56,
      text: 'seam ' + entry.crossing.index + ' at t ' + entry.crossing.t.toFixed(3) + ' s · offsets -1.00 / -0.50 / -0.25 / 0 / +0.25 / +0.50 / +1.00 s · same worldX, two plates, per-plate clip (left-old / right-new)',
      size: 12,
      fill: '#8E8778',
    }),
    text({x: VIEW_WIDTH - 24, y: 56, text: 'gold line = seam centre on screen', size: 12, fill: '#8E8778', anchor: 'end', family: FONT.cjk}),
  ];
  const tiles = [];
  CROSS_OFFSETS.forEach((offset, i) => {
    const frame = entry.frames[i];
    const t = timeOf(frame);
    const left = 24 + i * (cellW + 6);
    tiles.push({input: entry.buffers.get(frame), left, top, width: cellW, height: cellH});
    const isZero = offset === 0;
    items.push(rect({x: left, y: top, w: cellW, h: cellH, stroke: isZero ? '#C9A227' : '#2A2D34', strokeWidth: isZero ? 3 : 1}));
    // Seam centre marker, from the same camera the frame was drawn with.
    const frameInfo = computeFilmFrame(t, {profile: PROFILE, showHud: SHOW_HUD});
    const seamScreenX =
      VIEW_WIDTH / 2 + (seamX(entry.crossing.index) - frameInfo.camera.cameraX) * frameInfo.camera.scale;
    if (seamScreenX > 2 && seamScreenX < VIEW_WIDTH - 2) {
      const x = left + seamScreenX * (cellW / VIEW_WIDTH);
      items.push(line({x1: x, y1: top, x2: x, y2: top + cellH, stroke: '#C9A227', strokeWidth: 2, opacity: 0.85}));
      items.push(text({x: x + 3, y: top + 12, text: 'seam', size: 10, fill: '#C9A227'}));
    }
    items.push(text({x: left + cellW / 2, y: top + cellH + 18, text: (offset >= 0 ? '+' : '') + offset.toFixed(2) + ' s · f' + frame, size: 13, weight: 700, fill: isZero ? '#FFD166' : '#D8D2C4', anchor: 'middle'}));
    items.push(text({x: left + cellW / 2, y: top + cellH + 34, text: t.toFixed(3) + ' s' + (isZero ? ' · SEAM INSTANT' : ''), size: 11, fill: isZero ? '#FFD166' : '#8E8778', anchor: 'middle'}));
  });
  await composeSheet({width: VIEW_WIDTH, height: sheetH, tiles, items, out: file});
  return {file: rel(ROOT, file), width: VIEW_WIDTH, height: sheetH, frames: entry.frames};
}

async function loadBuffers(entry) {
  const map = new Map();
  for (const frame of entry.frames) {
    map.set(frame, await fs.readFile(path.join(tmpFrames, 'f' + String(frame).padStart(4, '0') + '.png')));
  }
  return map;
}

if (steps.has('sheets')) {
  const t0 = Date.now();
  if (crossIn) {
    crossIn.buffers = await loadBuffers(crossIn);
    report.crossIn = await buildCrossSheet(crossIn, crossInFile, 'CROSS-IN · 7 frames · ' + tag);
    if (report.crossIn) report.files.crossIn = report.crossIn.file;
    log('cross-in ' + (report.crossIn ? report.crossIn.file : 'skipped'));
  }
  if (crossOut) {
    crossOut.buffers = await loadBuffers(crossOut);
    report.crossOut = await buildCrossSheet(crossOut, crossOutFile, 'CROSS-OUT · 7 frames · ' + tag);
    if (report.crossOut) report.files.crossOut = report.crossOut.file;
    log('cross-out ' + (report.crossOut ? report.crossOut.file : 'skipped'));
  }
  report.sheetsMs = Date.now() - t0;
}

// ---------------------------------------------------------------- verify
if (steps.has('verify')) {
  const {summary, probe} = probeSummary(videoFile);
  const decode = fullDecode(videoFile);
  const expectedFrames = frames;
  const durationTolerance = 1 / FILM_FPS / 2;
  const checks = {
    exists: Boolean(summary.width),
    codec: summary.codec === 'h264',
    width: summary.width === 1920,
    height: summary.height === 1080,
    fps: summary.fps === '60/1' && summary.avgFps === '60/1',
    frames: summary.frames === expectedFrames,
    pixelFormat: summary.pixFmt === 'yuv420p',
    colorSpace: summary.colorSpace === 'bt709',
    colorPrimaries: summary.colorPrimaries === 'bt709',
    colorTransfer: summary.colorTransfer === 'bt709',
    duration: Math.abs(summary.duration - window.seconds) < durationTolerance,
    noAudioStream: summary.audioStreams === 0,
    fullDecode: decode.ok,
  };
  // Decoded frame luminance: catches an accidentally black encode.
  const decoded = [];
  for (const t of [window.start + 0.5, keyframeT, window.end - 0.5]) {
    const out = path.join(tmpFrames, 'decoded-' + t.toFixed(3) + '.png');
    decodeFrameAt(videoFile, Math.max(0, t - window.start), out);
    const stats = await sharp(out).stats();
    decoded.push({
      t,
      file: rel(ROOT, out),
      mean: Number(stats.channels[0].mean.toFixed(2)),
      stdev: Number(stats.channels[0].stdev.toFixed(2)),
    });
  }
  const notBlack = decoded.every((d) => d.mean > 40 && d.stdev > 8);
  checks.decodedFramesNotBlack = notBlack;
  report.verify = {summary, probe, decode, checks, decoded, pass: Object.values(checks).every(Boolean)};
  log('verify ' + JSON.stringify(checks));
  if (!report.verify.pass) process.exitCode = 1;
}

await fs.writeFile(reportFile, JSON.stringify(report, null, 2), 'utf8');
log('report ' + rel(ROOT, reportFile));
