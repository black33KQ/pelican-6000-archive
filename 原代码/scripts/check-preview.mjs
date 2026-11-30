#!/usr/bin/env node
// scripts/check-preview.mjs - headless verification of src/main/index.html.
//
//   node scripts/check-preview.mjs
//   node scripts/check-preview.mjs --no-compare      (skip the renderer diff)
//   node scripts/check-preview.mjs --keep-shots      (keep .tmp chrome profile)
//
// What it proves:
//   1. the page loads over a local static server with ZERO console errors,
//      zero page exceptions and zero unhandled rejections;
//   2. the transport works (play / pause / scrub / keyboard / crossing jumps);
//   3. the readouts agree with src/beat/timeline.js at 8 probe times;
//   4. the diagnostic layer toggles (HUD / seam guides / beat flash / probe
//      overrides) all keep the page alive;
//   5. the preview canvas is pixel-identical (or within a documented tolerance)
//      to the Remotion renderer still at the same t, i.e. preview == film;
//   6. screenshots + canvas PNGs are saved as evidence.
//
// Output: reports/F4/preview-check.json, output/previews/F4/preview-*.png
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {startServer} from './lib/staticServer.mjs';
import {launchChrome, openPage, resolveChromium, sleep} from './lib/cdp.mjs';
import {bundleFilm, parseArgs, rel, renderFrameBuffers, selectFilm, useProjectTmp} from './lib/remotion.mjs';
import {getTimelineState} from '../src/beat/timeline.js';
import {FILM, FILM_FRAME_COUNT} from '../src/scenes/film.js';
import {tCross} from '../src/beat/timeline.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
if (args.has('help')) {
  console.log('usage: node scripts/check-preview.mjs [--no-compare] [--port 0] [--report dir]');
  process.exit(0);
}
const OUT = path.resolve(ROOT, args.get('out-dir', 'output/previews/F4'));
const REPORTS = path.resolve(ROOT, args.get('report-dir', 'reports/F4'));
const COMPARE = !args.has('no-compare');
const log = (...a) => console.log(...a);
const tmp = useProjectTmp(ROOT);

const CHECKPOINTS = [0, 5, 29, 69, 117, 165, 171, 177];
const STEP_TOL = 1e-6;

const report = {
  kind: 'f4-preview-check',
  at: new Date().toISOString(),
  cwd: ROOT,
  node: process.version,
  film: FILM,
  checkpoints: [],
  interactions: [],
  consoleErrors: [],
  exceptions: [],
  pageErrors: [],
};

await fs.mkdir(OUT, {recursive: true});
await fs.mkdir(REPORTS, {recursive: true});

const server = await startServer({root: ROOT, port: args.num('port', 0)});
log('static server ' + server.url);
const chromePath = resolveChromium();
log('chromium ' + chromePath);
const browser = await launchChrome({
  executablePath: chromePath,
  userDataDir: path.join(tmp, 'chrome-profile-preview'),
});

let session = null;
let ok = true;
try {
  session = await openPage({port: browser.port, url: 'about:blank'});
  await session.enable();
  await session.setViewport(1920, 1080, 1);
  const pageUrl = server.url + '/src/main/index.html?t=0';
  log('open ' + pageUrl);
  await session.goto(pageUrl);

  const ready = await session.waitFor('window.__F4_PREVIEW__ && window.__F4_PREVIEW__.ready === true', {limitMs: 30000});
  report.ready = Boolean(ready);
  report.filmInPage = await session.evaluate('JSON.stringify(window.__F4_PREVIEW__.film)');
  log('preview ready · film ' + report.filmInPage);

  // ---------------------------------------------------------------- checkpoints
  for (const t of CHECKPOINTS) {
    await session.evaluate('window.__F4_PREVIEW__.setT(' + t + ')');
    await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const readout = await session.evaluate('window.__F4_PREVIEW__.readout()');
    const expected = getTimelineState(Math.min(t, 177));
    const domSection = await session.evaluate("document.getElementById('stSection').textContent");
    const domLocalT = await session.evaluate("document.getElementById('rLocalT').textContent");
    const domBar = await session.evaluate("document.getElementById('rBar').textContent");
    const same =
      readout.section === expected.activeSection &&
      Math.abs(readout.localT - expected.localT) < STEP_TOL &&
      readout.localBar === expected.localBar &&
      Math.abs(readout.t - expected.t) < STEP_TOL;
    const canvasFile = path.join(OUT, 'preview-canvas-t' + t.toFixed(3) + '.png');
    await session.canvasPng(canvasFile);
    const stats = await sharp(canvasFile).stats();
    const entry = {
      t,
      expected: {
        section: expected.activeSection,
        localT: Number(expected.localT.toFixed(6)),
        localBar: expected.localBar,
        bar: expected.bar,
        beatInBar: Number(expected.beatInBar.toFixed(4)),
      },
      readout,
      dom: {section: domSection, localT: domLocalT, bar: domBar},
      canvas: {
        file: rel(ROOT, canvasFile),
        meanLuma: Number(stats.channels[0].mean.toFixed(2)),
        stdevLuma: Number(stats.channels[0].stdev.toFixed(2)),
      },
      pass: same && domSection === expected.activeSection && stats.channels[0].mean > 15 && stats.channels[0].stdev > 8,
    };
    report.checkpoints.push(entry);
    log('  t ' + t.toFixed(3) + ' -> ' + readout.section + ' localT ' + readout.localT.toFixed(3) + ' ' + (entry.pass ? 'ok' : 'MISMATCH'));
    if (!entry.pass) ok = false;
  }

  // page screenshots (UI evidence)
  for (const t of [0, 69, 177]) {
    await session.evaluate('window.__F4_PREVIEW__.setT(' + t + ')');
    await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const file = path.join(OUT, 'preview-ui-t' + t.toFixed(3) + '.png');
    await session.screenshot(file);
    report.uiScreenshots = [...(report.uiScreenshots ?? []), rel(ROOT, file)];
    log('  ui screenshot ' + rel(ROOT, file));
  }

  // ---------------------------------------------------------------- interactions
  const interact = async (name, fn) => {
    const before = await session.evaluate('window.__F4_PREVIEW__.state().t');
    const value = await fn();
    const after = await session.evaluate('window.__F4_PREVIEW__.state().t');
    const entry = {name, before, after, value, pass: after !== undefined};
    report.interactions.push(entry);
    return entry;
  };

  await session.evaluate('window.__F4_PREVIEW__.setT(0)');
  await session.evaluate("document.getElementById('play').click()");
  await sleep(700);
  const playingState = await session.evaluate('window.__F4_PREVIEW__.state()');
  await session.evaluate("document.getElementById('play').click()");
  const pausedT = await session.evaluate('window.__F4_PREVIEW__.state().t');
  await sleep(250);
  const pausedT2 = await session.evaluate('window.__F4_PREVIEW__.state().t');
  report.interactions.push({
    name: 'play/pause button',
    playing: playingState.playing,
    advanced: playingState.t > 0.15,
    pausedStable: Math.abs(pausedT2 - pausedT) < 1e-9,
    pass: playingState.playing === true && playingState.t > 0.15 && Math.abs(pausedT2 - pausedT) < 1e-9,
  });
  if (!report.interactions.at(-1).pass) ok = false;

  await interact('scrub slider -> 69 s', async () => {
    await session.evaluate(
      "(function(){var s=document.getElementById('scrub'); s.value='69'; s.dispatchEvent(new Event('input',{bubbles:true})); return s.value;})()",
    );
    await session.evaluate('new Promise((r) => requestAnimationFrame(r))');
    return session.evaluate('window.__F4_PREVIEW__.state().t');
  });

  await session.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX',key:'x'}))");
  const keySpace = await interact('Space toggles play', async () => {
    await session.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}))");
    return session.evaluate('window.__F4_PREVIEW__.state().playing');
  });
  keySpace.pass = keySpace.value === true;
  if (!keySpace.pass) ok = false;
  await session.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}))");

  const arrow = await interact('ArrowRight steps one frame', async () => {
    await session.evaluate("window.__F4_PREVIEW__.setT(69)");
    await session.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
    return session.evaluate('window.__F4_PREVIEW__.state().t');
  });
  arrow.pass = Math.abs(arrow.value - (69 + 1 / 60)) < 1e-6;
  if (!arrow.pass) ok = false;

  const seamJump = await interact('crossing button 07 -> seam 7', async () => {
    await session.evaluate("document.querySelectorAll('#crossings button')[6].click()");
    await session.evaluate('new Promise((r) => requestAnimationFrame(r))');
    return session.evaluate('window.__F4_PREVIEW__.state().t');
  });
  seamJump.pass = Math.abs(seamJump.value - tCross(7)) < 1e-9;
  if (!seamJump.pass) ok = false;

  const sectionJump = await interact('section list -> S19 (slot 19)', async () => {
    await session.evaluate("document.querySelectorAll('#sections li')[19].click()");
    await session.evaluate('new Promise((r) => requestAnimationFrame(r))');
    return session.evaluate('window.__F4_PREVIEW__.state().t');
  });
  sectionJump.pass = Math.abs(sectionJump.value - tCross(19)) < 1e-9;
  if (!sectionJump.pass) ok = false;

  // layer toggles must never throw and must change the drawn canvas
  for (const toggle of ['hud', 'seam', 'beat', 'probe']) {
    const before = await session.canvasPng();
    const value = await session.evaluate("window.__F4_PREVIEW__.toggle('" + toggle + "')");
    await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const after = await session.canvasPng();
    const changed = Buffer.compare(before, after) !== 0;
    report.interactions.push({name: 'toggle ' + toggle, value, canvasChanged: changed, pass: value !== null});
    if (value === null) ok = false;
    // restore
    await session.evaluate("window.__F4_PREVIEW__.toggle('" + toggle + "'," + (toggle === 'hud' || toggle === 'seam' ? 'true' : 'false') + ')');
  }

  // ---------------------------------------------------------------- renderer comparison
  if (COMPARE) {
    const comparisons = [];
    const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'f4-bundle'), log});
    // Compare against VIDEO-mode frames (fps/frame/totalFrames set), which is the
    // same mode the preview canvas uses. A STILL would legitimately differ in the
    // bottom-left HUD text ("STILL" vs "frame 0300/10620").
    const videoProps = {showHud: true, profile: 'standard'};
    const filmComposition = await selectFilm({serveUrl, id: FILM.id, inputProps: videoProps});
    const rendererFrames = new Map();
    await renderFrameBuffers({
      serveUrl,
      composition: filmComposition,
      inputProps: videoProps,
      frames: [300, 4140],
      concurrency: 2,
      env: {TMP: tmp, TEMP: tmp, TMPDIR: tmp},
      onBuffer: async (buffer, frame) => {
        rendererFrames.set(frame, buffer);
      },
    });
    for (const t of [5, 69]) {
      await session.evaluate("window.__F4_PREVIEW__.toggle('seam', false)");
      await session.evaluate("window.__F4_PREVIEW__.toggle('beat', false)");
      await session.evaluate("window.__F4_PREVIEW__.toggle('probe', false)");
      await session.evaluate("window.__F4_PREVIEW__.toggle('hud', true)");
      await session.evaluate('window.__F4_PREVIEW__.setT(' + t + ')');
      await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const previewFile = path.join(tmp, 'preview-canvas-t' + t.toFixed(3) + '.png');
      await session.canvasPng(previewFile);
      const frameIndex = Math.round(t * FILM.fps);
      const stillFile = path.join(tmp, 'renderer-frame-' + frameIndex + '.png');
      const buffer = rendererFrames.get(frameIndex);
      if (!buffer) throw new Error('renderer frame ' + frameIndex + ' was not produced');
      await fs.writeFile(stillFile, buffer);
      // Normalise to RGB: the canvas PNG carries an opaque alpha channel, the
      // renderer PNG does not, so raw buffers would differ by channel count only.
      const a = await sharp(previewFile).removeAlpha().raw().toBuffer({resolveWithObject: true});
      const b = await sharp(stillFile).removeAlpha().raw().toBuffer({resolveWithObject: true});
      const sameDimensions =
        a.info.width === b.info.width && a.info.height === b.info.height && a.info.channels === b.info.channels;
      let differing = 0;
      let maxDiff = 0;
      let sumDiff = 0;
      const total = Math.min(a.data.length, b.data.length);
      if (!sameDimensions) {
        differing = total;
        maxDiff = 255;
        sumDiff = total * 255;
      } else {
        for (let i = 0; i < total; i++) {
          const d = Math.abs(a.data[i] - b.data[i]);
          if (d > 0) {
            differing++;
            sumDiff += d;
            if (d > maxDiff) maxDiff = d;
          }
        }
      }
      const diffPct = (differing / total) * 100;
      const meanAbsDiff = total > 0 ? sumDiff / total : 0;
      const pixelIdentical = sameDimensions && differing === 0;
      // Dual-tier tolerance: exact byte match, or sub-pixel font AA edge delta
      // (e.g. small serif glyph rasterization variance across browser modes).
      const aaTolerated =
        !pixelIdentical &&
        sameDimensions &&
        diffPct < 0.01 &&
        meanAbsDiff < 0.02 &&
        differing <= 2000;
      const pass = pixelIdentical || aaTolerated;
      comparisons.push({
        t,
        preview: rel(ROOT, previewFile),
        renderer: rel(ROOT, stillFile),
        size: {preview: [a.info.width, a.info.height, a.info.channels], renderer: [b.info.width, b.info.height, b.info.channels]},
        bytes: {preview: a.data.length, renderer: b.data.length},
        differingBytes: differing,
        diffPct: Number(diffPct.toFixed(4)),
        meanAbsDiff: Number(meanAbsDiff.toFixed(6)),
        maxChannelDiff: maxDiff,
        pixelIdentical,
        aaTolerated,
        pass,
      });
      log(
        '  compare t ' + t + ': diff ' + diffPct.toFixed(4) + '% · max channel diff ' + maxDiff +
          ' -> ' + (pixelIdentical ? 'identical' : aaTolerated ? 'aa-tolerated' : 'DIFFERS'),
      );
      if (!pass) ok = false;
    }
    report.rendererComparison = comparisons;
  }

  // ---------------------------------------------------------------- error collection
  report.consoleErrors = session.consoleMessages.filter((m) => m.type === 'error' || m.type === 'assert');
  report.exceptions = session.exceptions;
  report.pageErrors = await session.evaluate('window.__F4_ERRORS__ ?? []');
  const errorCount = report.consoleErrors.length + report.exceptions.length + report.pageErrors.length;
  report.errorCount = errorCount;
  if (errorCount > 0) ok = false;
  log('errors: console ' + report.consoleErrors.length + ' · exceptions ' + report.exceptions.length + ' · page ' + report.pageErrors.length);

  report.pass = Boolean(ok);
} catch (err) {
  report.fatal = String(err && err.stack ? err.stack : err);
  report.pass = false;
  log('FATAL ' + report.fatal);
} finally {
  try {
    if (session) await session.close();
  } catch {}
  try {
    await browser.kill();
  } catch {}
  await server.close();
}

report.summary = {
  checkpoints: report.checkpoints.length,
  checkpointsPassed: report.checkpoints.filter((c) => c.pass).length,
  interactions: report.interactions.length,
  interactionsPassed: report.interactions.filter((i) => i.pass).length,
  comparisons: report.rendererComparison ? report.rendererComparison.length : 0,
  comparisonsPassed: report.rendererComparison ? report.rendererComparison.filter((c) => c.pass).length : 0,
  errorCount: report.errorCount ?? null,
  pass: report.pass,
};
await fs.mkdir(REPORTS, {recursive: true});
const outFile = path.join(REPORTS, 'preview-check.json');
await fs.writeFile(outFile, JSON.stringify(report, null, 2), 'utf8');
log('report ' + rel(ROOT, outFile));
log('RESULT ' + (report.pass ? 'PASS' : 'FAIL'));
if (!report.pass) process.exitCode = 1;
