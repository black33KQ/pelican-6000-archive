#!/usr/bin/env node
// Render the 177.000 s soundtrack through a real headless Chromium
// OfflineAudioContext, then master it to -15 LUFS / <= -1 dBTP and write the
// 24-bit 48 kHz stereo master.
//
//   node scripts/render-audio.mjs
//   node scripts/render-audio.mjs --target-lufs -15 --ceiling -1.2 --keep-raw
//
// Writes:
//   output/audio/pelican-6000-soundtrack-v001.wav
//   reports/Audio/render.json
//   .tmp/render/mix-float.wav   (raw 32-bit float, disposable)

import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {startServer} from './lib/staticServer.mjs';
import {launchChrome, resolveChromium, openPage, sleep} from './lib/cdp.mjs';
import {readWav, writeWav24, writeWavFloat} from '../src/audio/wav.js';
import {masterToTarget, integratedLoudness, truePeakDb, samplePeakDb, rmsDb} from '../src/audio/master.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, '.tmp', 'render', 'mix-float.wav');
const OUT_DIR = path.join(ROOT, 'output', 'audio');
const OUT = path.join(OUT_DIR, 'pelican-6000-soundtrack-v001.wav');
const REPORT = path.join(ROOT, 'reports', 'Audio', 'render.json');

function args(argv) {
  const out = {targetLufs: -15, ceiling: -1.2, keepRaw: false, name: 'mix-float.wav', timeoutMin: 30};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target-lufs') out.targetLufs = Number(argv[++i]);
    else if (a === '--ceiling') out.ceiling = Number(argv[++i]);
    else if (a === '--keep-raw') out.keepRaw = true;
    else if (a === '--timeout-min') out.timeoutMin = Number(argv[++i]);
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const opts = args(process.argv.slice(2));
if (opts.help) {
  console.log('usage: node scripts/render-audio.mjs [--target-lufs -15] [--ceiling -1.2] [--keep-raw] [--timeout-min 30]');
  process.exit(0);
}

const started = Date.now();
const stamp = () => ((Date.now() - started) / 1000).toFixed(1) + 's';
const log = (...a) => console.log('[' + stamp() + ']', ...a);

await fs.mkdir(path.dirname(RAW), {recursive: true});
await fs.mkdir(OUT_DIR, {recursive: true});
await fs.mkdir(path.dirname(REPORT), {recursive: true});
await fs.rm(RAW, {force: true});

const server = await startServer({root: ROOT, port: 0});
const userDataDir = path.join(ROOT, '.tmp', 'render', 'chrome');
log('serving', server.url);
const chrome = await launchChrome({
  executablePath: resolveChromium(),
  userDataDir,
  extraArgs: ['--autoplay-policy=no-user-gesture-required'],
});
let page = null;
let exitCode = 0;
try {
  const callTimeoutMs = opts.timeoutMin * 60000;
  page = await openPage({port: chrome.port, url: server.url + '/src/audio/offline.html', timeoutMs: callTimeoutMs});
  await page.enable();
  await page.waitFor('typeof window.__RENDER_AUDIO__ === "function"', {limitMs: 30000});
  await page.send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: path.dirname(RAW), eventsEnabled: true});
  const userAgent = await page.evaluate('navigator.userAgent');
  log('browser', userAgent);
  log('rendering 177.000 s (OfflineAudioContext) ...');

  // Kick off the render and poll the page's stage string for progress.
  const renderPromise = page.evaluate('window.__RENDER_AUDIO__(' + JSON.stringify({name: opts.name}) + ')').catch((err) => ({error: String(err && err.message ? err.message : err)}));
  let done = false;
  let lastStage = '';
  const deadline = Date.now() + opts.timeoutMin * 60000;
  let result = null;
  while (!done) {
    if (Date.now() > deadline) throw new Error('render timed out after ' + opts.timeoutMin + ' min');
    await sleep(1500);
    const stage = await page.evaluate('window.__RENDER_STAGE__ || ""').catch(() => '');
    if (stage && stage !== lastStage) {
      lastStage = stage;
      log('stage:', stage);
    }
    const files = await fs.readdir(path.dirname(RAW)).catch(() => []);
    if (files.includes(opts.name)) {
      const stat = await fs.stat(path.join(path.dirname(RAW), opts.name)).catch(() => null);
      if (stat && stat.size > 44) {
        // Wait for the download to stop growing.
        await sleep(700);
        const stat2 = await fs.stat(path.join(path.dirname(RAW), opts.name)).catch(() => null);
        if (stat2 && stat2.size === stat.size) done = true;
      }
    }
  }
  result = await renderPromise;
  if (result.error) throw new Error('page render failed: ' + result.error);
  log('rendered in', (result.ms / 1000).toFixed(1) + 's', 'bytes', result.bytes, 'peak', result.peakDb.toFixed(2), 'dBFS');
  const rawPath = path.join(path.dirname(RAW), opts.name);
  if (rawPath !== RAW) await fs.rename(rawPath, RAW);

  const raw = readWav(RAW);
  if (raw.sampleRate !== 48000 || raw.frames !== 8496000) {
    throw new Error('unexpected raw WAV: ' + raw.sampleRate + ' Hz / ' + raw.frames + ' frames');
  }
  log('raw', raw.channels.length + ' ch', raw.sampleRate + ' Hz', (raw.frames / raw.sampleRate).toFixed(3) + ' s');
  const pre = {lufs: integratedLoudness(raw.channels, raw.sampleRate), tp: truePeakDb(raw.channels, raw.sampleRate), peak: samplePeakDb(raw.channels), rms: rmsDb(raw.channels)};
  log('pre-master', 'LUFS', pre.lufs.toFixed(2), 'TP', pre.tp.toFixed(2), 'sample peak', pre.peak.toFixed(2));

  const masterStart = Date.now();
  const m = masterToTarget(raw.channels, raw.sampleRate, {targetLufs: opts.targetLufs, ceilingDb: opts.ceiling});
  log('mastered', JSON.stringify(m), 'in', ((Date.now() - masterStart) / 1000).toFixed(1) + 's');
  const outPath = opts.out ? path.resolve(ROOT, opts.out) : OUT;
  await fs.mkdir(path.dirname(outPath), {recursive: true});
  const written = writeWav24(outPath, raw.channels, raw.sampleRate);
  log('wrote', path.relative(ROOT, outPath), (written.bytes / 1048576).toFixed(1) + ' MB');

  const report = {
    generatedAt: new Date().toISOString(),
    browser: userAgent,
    chromium: resolveChromium(),
    raw: {file: path.relative(ROOT, RAW).replaceAll('\\', '/'), bytes: result.bytes, frames: raw.frames, sampleRate: raw.sampleRate, renderMs: result.ms},
    master: {file: path.relative(ROOT, outPath).replaceAll('\\', '/'), bytes: written.bytes, ...m},
    preMaster: pre,
    events: {total: result.events, notes: result.notes, sfx: result.sfx},
    totalMs: Date.now() - started,
  };
  await fs.writeFile(REPORT, JSON.stringify(report, null, 2));
  log('report', path.relative(ROOT, REPORT));
  if (!opts.keepRaw) {
    // Keep the raw file until check-audio has run; only drop it on request.
  }
} catch (err) {
  console.error('render failed:', err && err.stack ? err.stack : err);
  if (page) {
    const errs = await page.evaluate('JSON.stringify(window.__AUDIO_ERRORS__ || [])').catch(() => '[]');
    console.error('page errors:', errs);
    console.error('exceptions:', JSON.stringify(page.exceptions.slice(0, 8), null, 2));
  }
  exitCode = 1;
} finally {
  try {
    if (page) await page.close();
  } catch {}
  try {
    await chrome.kill();
  } catch {}
  try {
    await server.close();
  } catch {}
}
log('done in', ((Date.now() - started) / 1000).toFixed(1) + 's');
process.exit(exitCode);
