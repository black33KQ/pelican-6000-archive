#!/usr/bin/env node
// scripts/render-crossings.mjs - all 21 seam crossings of the 177 s film.
//
//   node scripts/render-crossings.mjs
//   node scripts/render-crossings.mjs --limit 3 --out-dir .tmp/x --report-dir .tmp/x
//
// Deliverables:
//   output/previews/F4/F4-all-21-crossings.png         7x3 overview contact sheet
//   output/previews/F4/F4-all-21-crossings-detail.png  3x7 detail contact sheet
//   output/previews/F4/crossings/seam-01-t5.000.png ... full-resolution stills
//   reports/F4/render-crossings.json
//
// Every tile is the real 10620-frame composition at frame round(t*60), so the
// stills prove the delivered skeleton, not a mock.
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {
  bundleFilm, ensureDirs, parseArgs, rel, renderFrameBuffers, selectFilm, useProjectTmp,
} from './lib/remotion.mjs';
import {composeSheet, FONT, line, rect, text} from './lib/sheet.mjs';
import {FILM, FILM_FPS, computeFilmFrame} from '../src/scenes/film.js';
import {poseWorldAnchors} from '../src/world/stageRenderer.js';
import {SCENE_TABLE} from '../src/scenes/registry.js';
import {GUTTER, GROUND_Y, PANEL_WIDTH, PITCH, SEAM_MARGIN, VIEW_WIDTH, seamX} from '../src/kit/constants.js';
import {tCross, TOTAL_DURATION} from '../src/beat/timeline.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
if (args.has('help')) {
  console.log('usage: node scripts/render-crossings.mjs [--limit N] [--out-dir dir] [--report-dir dir] [--profile standard|probe] [--no-hud] [--suffix text]');
  process.exit(0);
}
const OUT = path.resolve(ROOT, args.get('out-dir', 'output/previews/F4'));
const REPORTS = path.resolve(ROOT, args.get('report-dir', 'reports/F4'));
const STILLS = path.join(OUT, 'crossings');
const PROFILE = args.get('profile', 'standard');
const SHOW_HUD = !args.has('no-hud');
const SUFFIX = args.get('suffix', '');
const CONCURRENCY = args.num('concurrency', 3);
const log = (...a) => console.log(...a);

const total = Math.min(args.num('limit', 21), 21);
const crossings = [];
for (let k = 1; k <= total; k++) {
  const t = tCross(k);
  if (Math.abs(t * FILM_FPS - Math.round(t * FILM_FPS)) > 1e-9) {
    throw new Error('crossing ' + k + ' is not on an integer frame at ' + FILM_FPS + ' fps');
  }
  crossings.push({
    index: k,
    t,
    frame: Math.round(t * FILM_FPS),
    from: SCENE_TABLE[k - 1].id,
    to: SCENE_TABLE[k].id,
    fromTitle: SCENE_TABLE[k - 1].titleZh,
    toTitle: SCENE_TABLE[k].titleZh,
  });
}

await ensureDirs([OUT, REPORTS, STILLS]);
const tmp = useProjectTmp(ROOT);
const env = {TMP: tmp, TEMP: tmp, TMPDIR: tmp};

const report = {
  kind: 'f4-render-crossings',
  at: new Date().toISOString(),
  cwd: ROOT,
  node: process.version,
  film: FILM,
  profile: PROFILE,
  showHud: SHOW_HUD,
  constants: {PITCH, GUTTER, PANEL_WIDTH, GROUND_Y, SEAM_MARGIN, TOTAL_DURATION},
  crossings: [],
};

const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'f4-bundle'), log});
const inputProps = {showHud: SHOW_HUD, profile: PROFILE};
const base = await selectFilm({serveUrl, id: FILM.id, inputProps});
report.composition = {id: base.id, width: base.width, height: base.height, fps: base.fps, durationInFrames: base.durationInFrames};
log('composition ' + base.id + ' ' + base.durationInFrames + ' frames @' + base.fps);

const t0 = Date.now();
const buffers = new Map();
await renderFrameBuffers({
  serveUrl,
  composition: base,
  inputProps,
  frames: crossings.map((c) => c.frame),
  concurrency: CONCURRENCY,
  env,
  onBuffer: async (buffer, frame) => {
    buffers.set(frame, buffer);
  },
});
report.renderMs = Date.now() - t0;
log('rendered ' + buffers.size + '/' + crossings.length + ' crossings in ' + (report.renderMs / 1000).toFixed(1) + 's');

// ---------------------------------------------------------------- numbers + stills
for (const crossing of crossings) {
  const frameInfo = computeFilmFrame(crossing.t, {profile: PROFILE, showHud: SHOW_HUD});
  const oldPanel = frameInfo.visiblePanels.find((p) => p.index === crossing.index - 1) ?? null;
  const newPanel = frameInfo.visiblePanels.find((p) => p.index === crossing.index) ?? null;
  let maxJointDiff = null;
  if (oldPanel && newPanel) {
    const a = poseWorldAnchors(oldPanel);
    const b = poseWorldAnchors(newPanel);
    let worst = 0;
    for (const key of Object.keys(a)) {
      if (!a[key] || !b[key]) continue;
      worst = Math.max(worst, Math.abs(a[key].x - b[key].x), Math.abs(a[key].y - b[key].y));
    }
    maxJointDiff = worst;
  }
  const seamScreenX =
    VIEW_WIDTH / 2 + (seamX(crossing.index) - frameInfo.camera.cameraX) * frameInfo.camera.scale;
  const file = path.join(STILLS, 'seam-' + String(crossing.index).padStart(2, '0') + '-t' + crossing.t.toFixed(3) + '.png');
  const buffer = buffers.get(crossing.frame);
  if (!buffer) throw new Error('missing frame ' + crossing.frame);
  await fs.writeFile(file, buffer);
  const stats = await sharp(buffer).stats();
  const mean = Number(stats.channels[0].mean.toFixed(2));
  crossing.still = rel(ROOT, file);
  crossing.bytes = buffer.length;
  crossing.seamScreenX = Number(seamScreenX.toFixed(2));
  crossing.cameraX = Number(frameInfo.camera.cameraX.toFixed(4));
  crossing.zoom = Number(frameInfo.camera.zoom.toFixed(6));
  crossing.worldX = Number(frameInfo.rider.worldX.toFixed(6));
  crossing.localX = {
    old: oldPanel ? Number(oldPanel.view.localX.toFixed(6)) : null,
    next: newPanel ? Number(newPanel.view.localX.toFixed(6)) : null,
  };
  crossing.groundY = {
    old: oldPanel ? Number(oldPanel.view.groundY.toFixed(6)) : null,
    next: newPanel ? Number(newPanel.view.groundY.toFixed(6)) : null,
  };
  crossing.slope = {
    old: oldPanel ? Number(oldPanel.ctx.slopeAngle.toExponential(2)) : null,
    next: newPanel ? Number(newPanel.ctx.slopeAngle.toExponential(2)) : null,
  };
  crossing.maxJointDiffWorld = maxJointDiff === null ? null : Number(maxJointDiff.toExponential(2));
  crossing.meanLuma = mean;
  crossing.stdevLuma = Number(stats.channels[0].stdev.toFixed(2));
  crossing.isDownbeat = frameInfo.timeline.isDownbeat;
  crossing.downbeatPulse = Number(frameInfo.timeline.downbeatPulse.toFixed(6));
  crossing.localBar = frameInfo.timeline.localBar;
  report.crossings.push(crossing);
}

// ---------------------------------------------------------------- contact sheets
async function buildSheet({cols, rows, cellW, file, title, subtitle, note}) {
  const gap = 8;
  const headerH = 100;
  const labelH = 50;
  // Fit the sheet to exactly 1920 px wide: the margin absorbs the rounding.
  const margin = Math.max(12, Math.floor((1920 - cols * cellW - (cols - 1) * gap) / 2));
  const sheetW = margin * 2 + cols * cellW + (cols - 1) * gap;
  const cellH = Math.round((cellW * 9) / 16);
  const sheetH = headerH + rows * (cellH + labelH) + (rows - 1) * gap + 22;
  const items = [
    text({x: margin, y: 36, text: title, size: 24, weight: 700, fill: '#FFD166', family: FONT.cjk}),
    text({x: margin, y: 62, text: subtitle, size: 13, fill: '#D8D2C4'}),
    text({x: margin, y: 84, text: note, size: 12, fill: '#8E8778'}),
    text({x: sheetW - margin, y: 62, text: 't = 5 + 8(k-1) s · 60 fps · 1920×1080', size: 12, fill: '#8E8778', anchor: 'end'}),
  ];
  const tiles = [];
  report.crossings.forEach((crossing, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    if (row >= rows) return;
    const left = margin + col * (cellW + gap);
    const top = headerH + row * (cellH + labelH + gap);
    tiles.push({input: buffers.get(crossing.frame), left, top, width: cellW, height: cellH});
    items.push(rect({x: left, y: top, w: cellW, h: cellH, stroke: '#2A2D34', strokeWidth: 1}));
    // Seam centre marker (from the camera that drew the frame).
    const x = left + crossing.seamScreenX * (cellW / VIEW_WIDTH);
    if (x > left + 1 && x < left + cellW - 1) {
      items.push(line({x1: x, y1: top, x2: x, y2: top + cellH, stroke: '#C9A227', strokeWidth: 2, opacity: 0.9}));
    }
    items.push(text({
      x: left + 5,
      y: top + cellH + 17,
      text: 'SEAM ' + String(crossing.index).padStart(2, '0') + ' · t ' + crossing.t.toFixed(3) + ' s',
      size: 14,
      weight: 700,
      fill: '#FFD166',
    }));
    items.push(text({
      x: left + 5,
      y: top + cellH + 33,
      text: crossing.from + ' → ' + crossing.to + ' · f' + crossing.frame,
      size: 11,
      fill: '#D8D2C4',
    }));
    items.push(text({
      x: left + 5,
      y: top + cellH + 47,
      text: 'Δjoint ' + (crossing.maxJointDiffWorld === null ? 'n/a' : crossing.maxJointDiffWorld.toExponential(1)) + ' · luma ' + crossing.meanLuma.toFixed(0),
      size: 10,
      fill: '#8E8778',
    }));
  });
  await composeSheet({width: sheetW, height: sheetH, tiles, items, out: file});
  return {file: rel(ROOT, file), width: sheetW, height: sheetH, cols, rows, cellW, cellH};
}

const overviewFile = path.join(OUT, 'F4-all-21-crossings' + SUFFIX + '.png');
const detailFile = path.join(OUT, 'F4-all-21-crossings-detail' + SUFFIX + '.png');
report.overview = await buildSheet({
  cols: 7,
  rows: 3,
  cellW: 262,
  file: overviewFile,
  title: 'F4 · 全部 21 次过框 / ALL 21 SEAM CROSSINGS',
  subtitle: '177.000 s · 10620 frames @ 60 fps · 22 sections · one shared worldX + one shared PelicanPose, per-plate clip (left-old / right-new)',
  note: 'gold vertical line = seam centre on screen · Δjoint = max |world-space joint difference| between the two plates at the seam instant',
});
report.detail = await buildSheet({
  cols: 3,
  rows: 7,
  cellW: 620,
  file: detailFile,
  title: 'F4 · 21 次过框详图 / CROSSING DETAIL (3 × 7)',
  subtitle: 'same frames as the overview, 2.4x larger; inspect the seam, the wheel contacts and the title cards',
  note: 'the rider half on the old plate and the half on the new plate come from the same solved pose; only the plate clip differs',
});
log('overview ' + report.overview.file + ' (' + report.overview.width + 'x' + report.overview.height + ')');
log('detail ' + report.detail.file + ' (' + report.detail.width + 'x' + report.detail.height + ')');

// ---------------------------------------------------------------- checks
const allSeams = report.crossings.every((c) => c.index >= 1);
const checks = {
  count: report.crossings.length === total,
  integerFrames: report.crossings.every((c) => Number.isInteger(c.frame)),
  downbeats: report.crossings.every((c) => c.isDownbeat === true && Math.abs(c.downbeatPulse - 1) < 1e-9),
  seamWorldX: report.crossings.every((c) => Math.abs(c.worldX - seamX(c.index)) < 1e-6),
  seamLocalX: report.crossings.every(
    (c) => Math.abs(c.localX.old - (PANEL_WIDTH + GUTTER / 2)) < 1e-6 && Math.abs(c.localX.next + GUTTER / 2) < 1e-6,
  ),
  flatGround: report.crossings.every((c) => Math.abs(c.groundY.old - GROUND_Y) < 1e-9 && Math.abs(c.groundY.next - GROUND_Y) < 1e-9),
  zeroSlope: report.crossings.every((c) => Math.abs(c.slope.old) < 1e-12 && Math.abs(c.slope.next) < 1e-12),
  poseIdentity: report.crossings.every((c) => c.maxJointDiffWorld !== null && c.maxJointDiffWorld < 1e-6),
  seamOnScreen: report.crossings.every((c) => c.seamScreenX > 0 && c.seamScreenX < VIEW_WIDTH),
  notBlack: report.crossings.every((c) => c.meanLuma > 15 && c.stdevLuma > 8),
  allSeamsPresent: allSeams,
};
report.checks = checks;
report.pass = Object.values(checks).every(Boolean);
await fs.writeFile(path.join(REPORTS, 'render-crossings' + SUFFIX + '.json'), JSON.stringify(report, null, 2), 'utf8');
log('checks ' + JSON.stringify(checks));
log('report ' + rel(ROOT, path.join(REPORTS, 'render-crossings' + SUFFIX + '.json')));
if (!report.pass) {
  console.error('CROSSING CHECKS FAILED');
  process.exitCode = 1;
}
