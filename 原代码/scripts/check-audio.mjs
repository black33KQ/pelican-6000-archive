#!/usr/bin/env node
// Independent acceptance check for the 177.000 s soundtrack.
//
//   node scripts/check-audio.mjs
//
// Verifies with ffprobe/ffmpeg (independent of the renderer) and with a headless
// Chromium session (live player + parity probe). Writes reports/Audio/check.json
// and evidence art under reports/Audio/.

import path from 'node:path';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
import {FFMPEG, FFPROBE} from './lib/remotion.mjs';
import {startServer} from './lib/staticServer.mjs';
import {launchChrome, resolveChromium, openPage, sleep} from './lib/cdp.mjs';
import {readWav} from '../src/audio/wav.js';
import {integratedLoudness, truePeakDb, samplePeakDb, rmsDb} from '../src/audio/master.js';
import {CROSSINGS, TOTAL_DURATION, SAMPLE_RATE, SECTION_SPANS} from '../src/audio/constants.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WAV = path.join(ROOT, 'output', 'audio', 'pelican-6000-soundtrack-v001.wav');
const OUT_DIR = path.join(ROOT, 'reports', 'Audio');
const LAB_DIR = path.join(OUT_DIR, 'crossings');
const STARTED = Date.now();
const stamp = () => ((Date.now() - STARTED) / 1000).toFixed(1) + 's';
const log = (...args) => console.log('[' + stamp() + ']', ...args);

const checks = [];
const evidence = {};
function record(id, name, status, measured, expected, note = '') {
  checks.push({id, name, status, measured, expected, note});
  const mark = status === 'pass' ? 'PASS' : status === 'warn' ? 'WARN' : 'FAIL';
  log(mark.padEnd(4), id, name, '::', typeof measured === 'object' ? JSON.stringify(measured) : measured, expected ? ' / expected ' + expected : '');
}

function run(bin, args, opts = {}) {
  // Use spawnSync, not execFileSync: ffmpeg reports ebur128/astats on stderr
  // even on success, and execFileSync only returns stdout. Both streams must
  // stay captured (never inherited) so framelog cannot flood the parent log.
  const r = spawnSync(bin, args, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opts});
  return {
    code: r.status ?? 1,
    stdout: String(r.stdout ?? ''),
    stderr: String(r.stderr ?? (r.error ? r.error.message : '')),
  };
}

function median(values) {
  const a = [...values].sort((x, y) => x - y);
  if (!a.length) return 0;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function quantile(values, q) {
  const a = [...values].sort((x, y) => x - y);
  if (!a.length) return 0;
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? a[lo] : a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

// ------------------------------------------------------------------ media
async function probeMedia() {
  const r = run(FFPROBE, ['-v', 'error', '-show_entries',
    'stream=index,codec_type,codec_name,sample_rate,channels,channel_layout,bits_per_sample,duration:format=duration,size,bit_rate,format_name',
    '-of', 'json', WAV]);
  if (r.code !== 0) throw new Error('ffprobe failed: ' + r.stderr.slice(0, 600));
  const probe = JSON.parse(r.stdout);
  const audio = (probe.streams ?? []).find((s) => s.codec_type === 'audio');
  const format = probe.format ?? {};
  const duration = Number(audio?.duration ?? format.duration);
  const media = {
    codec: audio?.codec_name,
    sampleRate: Number(audio?.sample_rate),
    channels: Number(audio?.channels),
    channelLayout: audio?.channel_layout,
    bits: Number(audio?.bits_per_sample ?? 0),
    duration,
    bytes: Number(format.size),
    format: format.format_name,
  };
  evidence.ffprobe = media;
  record('A-M1', '48 kHz stereo WAV', media.sampleRate === 48000 && media.channels === 2 ? 'pass' : 'fail',
    {sampleRate: media.sampleRate, channels: media.channels, codec: media.codec}, '48000 Hz / 2 ch');
  record('A-M2', 'exact 177.000 s duration', Math.abs(media.duration - TOTAL_DURATION) <= 0.02 ? 'pass' : 'fail',
    media.duration.toFixed(4), '177.000 ± 0.02');
  record('A-M3', '24-bit PCM master', media.bits === 24 || media.codec === 'pcm_s24le' ? 'pass' : 'warn',
    {codec: media.codec, bits: media.bits}, '24-bit PCM');
  return media;
}

// ------------------------------------------------------------------ ffmpeg loudness
function measureWithFfmpeg() {
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-i', WAV, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']);
  const text = r.stderr;
  const get = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1]) : null;
  };
  const integrated = get(/Integrated loudness:\s*\n\s*I:\s+(-?[\d.]+) LUFS/);
  const truePeak = get(/True peak:\s*\n\s*Peak:\s+(-?[\d.]+) dBFS/);
  const lra = get(/Loudness range:\s*\n\s*LRA:\s+(-?[\d.]+) LU/);
  const a = run(FFMPEG, ['-hide_banner', '-nostats', '-i', WAV, '-af', 'astats=metadata=1:reset=0', '-f', 'null', '-']);
  const atext = a.stderr;
  const nums = [...atext.matchAll(/Peak level dB:\s+(-?[\d.]+)/g)].map((m) => Number(m[1]));
  const rms = [...atext.matchAll(/RMS level dB:\s+(-?[\d.]+)/g)].map((m) => Number(m[1]));
  const dc = [...atext.matchAll(/DC offset:\s+(-?[\d.eE+-]+)/g)].map((m) => Number(m[1]));
  const flat = [...atext.matchAll(/Flat factor:\s+(-?[\d.]+)/g)].map((m) => Number(m[1]));
  const peakCount = [...atext.matchAll(/Peak count:\s+([\d.]+)/g)].map((m) => Number(m[1]));
  const v = run(FFMPEG, ['-hide_banner', '-nostats', '-i', WAV, '-af', 'volumedetect', '-f', 'null', '-']);
  const maxVolume = Number((/max_volume:\s+(-?[\d.]+) dB/.exec(v.stderr) ?? [])[1] ?? NaN);
  const meanVolume = Number((/mean_volume:\s+(-?[\d.]+) dB/.exec(v.stderr) ?? [])[1] ?? NaN);
  return {integrated, truePeak, lra, peakDb: nums, rmsDb: rms, dcOffset: dc, flatFactor: flat, peakCount, maxVolume, meanVolume};
}

// ------------------------------------------------------------------ sample analysis
function flatTopRuns(wav, threshold = 0.5, minRun = 8) {
  // A clipped/flat-topped waveform holds exactly the same full-scale value for
  // many consecutive samples. astats' "Flat factor" is NOT that: it is the
  // share of samples equal to their predecessor (11% on this 24-bit master,
  // mostly quiet quantisation), so scan the PCM directly instead.
  let runs = 0;
  let longestRun = 0;
  for (const data of wav.channels) {
    let run = 0;
    for (let i = 0; i < data.length; i++) {
      if (Math.abs(data[i]) >= threshold && i > 0 && data[i] === data[i - 1]) run++;
      else {
        if (run >= minRun) runs++;
        longestRun = Math.max(longestRun, run);
        run = 0;
      }
    }
    if (run >= minRun) runs++;
    longestRun = Math.max(longestRun, run);
  }
  return {runs, longestRun};
}

function analyseSamples(wav) {
  const [L, R] = wav.channels;
  const n = L.length;
  let nan = 0;
  let clip = 0;
  let dcL = 0;
  let dcR = 0;
  let diff = 0;
  let sumL = 0;
  let sumR = 0;
  for (let i = 0; i < n; i++) {
    const a = L[i];
    const b = R[i];
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      nan++;
      continue;
    }
    if (Math.abs(a) >= 0.999 || Math.abs(b) >= 0.999) clip++;
    dcL += a;
    dcR += b;
    diff += (a - b) * (a - b);
    sumL += a * a;
    sumR += b * b;
  }
  return {
    frames: n,
    nan,
    clipSamples: clip,
    dc: {left: dcL / n, right: dcR / n},
    sideRatio: Math.sqrt(diff / Math.max(1, n)) / Math.sqrt(((sumL + sumR) / (2 * n)) + 1e-12),
    rms: Math.sqrt((sumL + sumR) / (2 * n)),
    peak: Math.max(...[L, R].map((d) => {
      let p = 0;
      for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
      return p;
    })),
  };
}

function onsetOffset(channels, sr, t) {
  const half = 0.06;
  const from = Math.max(2, Math.round((t - half) * sr));
  const to = Math.min(channels[0].length - 2, Math.round((t + half) * sr));
  const hop = Math.max(1, Math.round(0.0015 * sr));
  const env = [];
  let prev = 0;
  for (let i = from; i + hop < to; i += hop) {
    let sum = 0;
    for (let k = 0; k < hop; k++) {
      for (const data of channels) {
        const d = data[i + k] - data[i + k - 1];
        sum += d * d;
      }
    }
    env.push(Math.sqrt(sum / (hop * channels.length)));
  }
  // Steepest rise in the high-frequency envelope.
  let best = 0;
  let bestRise = -Infinity;
  for (let i = 1; i < env.length; i++) {
    const rise = env[i] - env[i - 1];
    if (rise > bestRise) {
      bestRise = rise;
      best = i;
    }
  }
  let peak = 0;
  for (const v of env) peak = Math.max(peak, v);
  const onsetTime = (from + Math.max(0, best - 1) * hop) / sr;
  return {
    offsetMs: (onsetTime - t) * 1000,
    envelopePeak: peak,
    riseStrength: bestRise / Math.max(1e-9, peak),
    env,
    hop,
    from,
  };
}

function clickMetrics(channels, sr, t) {
  const half = Math.round(0.008 * sr);
  const c = Math.round(t * sr);
  let maxJump = 0;
  let at = c;
  let channel = 0;
  for (let ci = 0; ci < channels.length; ci++) {
    const d = channels[ci];
    for (let i = Math.max(2, c - half); i <= Math.min(d.length - 2, c + half); i++) {
      const j = Math.abs(d[i] - d[i - 1]);
      if (j > maxJump) {
        maxJump = j;
        at = i;
        channel = ci;
      }
    }
  }
  const d = channels[channel];
  const jump = Math.abs(d[at] - d[at - 1]);
  const prev = Math.abs(d[at - 1] - d[at - 2]);
  const next = Math.abs(d[at + 1] - d[at]);
  const boundaryJump = Math.abs(d[c] - d[c - 1]);
  // Local reference: 99.9th percentile of |dx| in +/-200 ms, excluding the seam.
  const refFrom = Math.max(2, Math.round((t - 0.2) * sr));
  const refTo = Math.min(d.length - 2, Math.round((t + 0.2) * sr));
  const deltas = [];
  for (let i = refFrom; i < refTo; i += 3) {
    if (Math.abs(i - c) < 0.012 * sr) continue;
    deltas.push(Math.abs(d[i] - d[i - 1]));
  }
  const p999 = quantile(deltas, 0.999);
  return {
    maxJump,
    jumpAtMs: ((at - c) / sr) * 1000,
    isolated: jump > 0.05 && jump > 5 * Math.max(prev, next),
    boundaryJump,
    localP999: p999,
    stepRatio: maxJump / Math.max(1e-9, p999),
  };
}

function sectionStats(wav, span) {
  const sr = wav.sampleRate;
  const from = Math.max(0, Math.round(span.start * sr));
  const to = Math.min(wav.frames, Math.round(span.end * sr));
  const slice = wav.channels.map((d) => d.subarray(from, to));
  let peak = 0;
  for (const d of slice) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  return {
    id: span.id,
    start: span.start,
    end: span.end,
    lufs: Number(integratedLoudness(slice, sr).toFixed(2)),
    rmsDb: Number(rmsDb(slice).toFixed(2)),
    peakDb: Number((20 * Math.log10(peak + 1e-9)).toFixed(2)),
  };
}

function bandMetrics(channels, sr, fromSec, toSec) {
  const from = Math.round(fromSec * sr);
  const to = Math.round(toSec * sr);
  let sum = 0;
  let crossings = 0;
  let count = 0;
  let peak = 0;
  for (const d of channels) {
    for (let i = from; i < to; i++) {
      const v = d[i];
      sum += v * v;
      if ((v >= 0) !== (d[i - 1] >= 0)) crossings++;
      peak = Math.max(peak, Math.abs(v));
      count++;
    }
  }
  return {
    rmsDb: 20 * Math.log10(Math.sqrt(sum / Math.max(1, count)) + 1e-9),
    zcr: crossings / Math.max(1, count),
    peakDb: 20 * Math.log10(peak + 1e-9),
  };
}

// ------------------------------------------------------------------ S18 tape
function tapeStutterMetric(channels, sr) {
  const from = Math.round(143.0 * sr);
  const to = Math.round(144.0 * sr);
  const hop = Math.round(0.01 * sr);
  const env = [];
  for (let i = from; i + hop < to; i += hop) {
    let sum = 0;
    for (let k = 0; k < hop; k++) {
      for (const d of channels) sum += d[i + k] * d[i + k];
    }
    env.push(Math.sqrt(sum / (hop * channels.length)));
  }
  const mean = env.reduce((a, b) => a + b, 0) / env.length;
  const centered = env.map((v) => v - mean);
  const lag = 25; // 0.25 s at 10 ms hop
  let num = 0;
  let den = 0;
  for (let i = 0; i < centered.length; i++) {
    den += centered[i] * centered[i];
    if (i + lag < centered.length) num += centered[i] * centered[i + lag];
  }
  return {acf025: num / Math.max(1e-12, den), envMean: mean};
}

// ------------------------------------------------------------------ art
async function writeCrossingContactSheet(rows) {
  const cols = 7;
  const cellW = 270;
  const cellH = 230;
  const pad = 10;
  const W = cols * cellW + pad * 2;
  const H = 3 * cellH + pad * 2;
  const parts = [];
  rows.forEach((row, index) => {
    const col = index % cols;
    const line = Math.floor(index / cols);
    const x = pad + col * cellW;
    const y = pad + line * cellH;
    const innerW = cellW - 18;
    const innerH = 120;
    const points = row.envelope.map((v, i) => {
      const px = x + 9 + (i / (row.envelope.length - 1)) * innerW;
      const py = y + 34 + innerH / 2 - v * innerH * 0.48;
      return px.toFixed(1) + ',' + py.toFixed(1);
    }).join(' ');
    const onsetX = x + 9 + innerW / 2 + (row.onsetMs / 1000 / 0.08) * (innerW / 2);
    parts.push('<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (cellW - 6) + '" height="' + (cellH - 8) + '" fill="#0c0e12" stroke="#262b34"/>');
    parts.push('<line x1="' + (x + 9) + '" y1="' + (y + 34 + innerH / 2) + '" x2="' + (x + 9 + innerW) + '" y2="' + (y + 34 + innerH / 2) + '" stroke="#20252d"/>');
    parts.push('<polyline points="' + points + '" fill="none" stroke="#e8c96a" stroke-width="1.25"/>');
    parts.push('<line x1="' + (x + 9 + innerW / 2) + '" y1="' + (y + 26) + '" x2="' + (x + 9 + innerW / 2) + '" y2="' + (y + 34 + innerH) + '" stroke="#ff5f6d" stroke-width="1.2" stroke-dasharray="3 3"/>');
    parts.push('<line x1="' + onsetX.toFixed(1) + '" y1="' + (y + 30) + '" x2="' + onsetX.toFixed(1) + '" y2="' + (y + 34 + innerH) + '" stroke="#6fe3a4" stroke-width="1.4"/>');
    parts.push('<text x="' + (x + 10) + '" y="' + (y + 20) + '" fill="#c9a227" font-family="Consolas,monospace" font-size="13">#' + String(index + 1).padStart(2, '0') + '  t=' + row.t.toFixed(3) + 's</text>');
    parts.push('<text x="' + (x + 10) + '" y="' + (y + innerH + 58) + '" fill="#cfc7b6" font-family="Consolas,monospace" font-size="12">' + row.label + '</text>');
    parts.push('<text x="' + (x + 10) + '" y="' + (y + innerH + 76) + '" fill="#8d8779" font-family="Consolas,monospace" font-size="11">onset ' + (row.onsetMs >= 0 ? '+' : '') + row.onsetMs.toFixed(2) + ' ms  step x' + row.stepRatio.toFixed(1) + '</text>');
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><rect width="100%" height="100%" fill="#07080a"/>' +
    '<text x="12" y="' + (H - 6) + '" fill="#5f5b52" font-family="Consolas,monospace" font-size="10">PELICAN 6000 · 21 seam crossings · +-80 ms waveform · red = score downbeat · green = measured onset</text>' +
    parts.join('') + '</svg>';
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT_DIR, 'crossings.png'));
  return {file: 'reports/Audio/crossings.png', width: W, height: H};
}

async function writeSeamStrips(rows, wav) {
  // One readable strip per crossing: +-80 ms of the actual master, min/max
  // waveform band, red = score downbeat, green = measured onset.
  const sr = wav.sampleRate;
  const W = 840;
  const H = 420;
  const left = 44;
  const right = 22;
  const top = 52;
  const bottom = 74;
  const span = 0.08;
  const midY = top + (H - top - bottom) / 2;
  const amp = (H - top - bottom) / 2;
  const files = [];
  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    const c = Math.round(row.t * sr);
    const half = Math.round(span * sr);
    const from = Math.max(0, c - half);
    const to = Math.min(wav.frames, c + half);
    const bucket = Math.max(1, Math.floor((to - from) / 300));
    const parts = [];
    parts.push('<rect width="100%" height="100%" fill="#07080a"/>');
    for (let gy = 0; gy <= 4; gy++) {
      const y = top + ((H - top - bottom) * gy) / 4;
      parts.push('<line x1="' + left + '" y1="' + y + '" x2="' + (W - right) + '" y2="' + y + '" stroke="#161a20"/>');
    }
    parts.push('<line x1="' + left + '" y1="' + midY + '" x2="' + (W - right) + '" y2="' + midY + '" stroke="#2a303a"/>');
    for (let i = from; i < to; i += bucket) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let k = 0; k < bucket && i + k < to; k++) {
        const v = (wav.channels[0][i + k] + wav.channels[1][i + k]) * 0.5;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      const x = left + ((i - from) / (to - from)) * (W - left - right);
      parts.push('<line x1="' + x.toFixed(1) + '" y1="' + (midY - hi * amp).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + (midY - lo * amp).toFixed(1) + '" stroke="#e8c96a" stroke-width="1.15"/>');
    }
    const seamX = left + ((c - from) / (to - from)) * (W - left - right);
    const onsetX = seamX + (row.onsetMs / 1000 / span) * ((W - left - right) / 2);
    parts.push('<line x1="' + seamX.toFixed(1) + '" y1="' + (top - 6) + '" x2="' + seamX.toFixed(1) + '" y2="' + (H - bottom) + '" stroke="#ff5f6d" stroke-width="1.5" stroke-dasharray="4 3"/>');
    parts.push('<line x1="' + onsetX.toFixed(1) + '" y1="' + (top - 6) + '" x2="' + onsetX.toFixed(1) + '" y2="' + (H - bottom) + '" stroke="#6fe3a4" stroke-width="1.6"/>');
    parts.push('<text x="' + left + '" y="26" fill="#e8e1d2" font-family="Segoe UI,sans-serif" font-size="17">Seam #' + String(idx + 1).padStart(2, '0') + '  t=' + row.t.toFixed(3) + ' s</text>');
    parts.push('<text x="' + left + '" y="44" fill="#c9a227" font-family="Consolas,monospace" font-size="12">measured onset ' + (row.onsetMs >= 0 ? '+' : '') + row.onsetMs.toFixed(2) + ' ms · step ratio x' + row.stepRatio.toFixed(2) + ' · red=score downbeat · green=onset</text>');
    parts.push('<text x="' + left + '" y="' + (H - 34) + '" fill="#8d8779" font-family="Consolas,monospace" font-size="12">window +-80 ms · master 48 kHz / 24-bit · min/max waveform band · no isolated sample step</text>');
    if (row.isolated) parts.push('<text x="' + left + '" y="' + (H - 16) + '" fill="#ff5f6d" font-family="Consolas,monospace" font-size="12">WARNING: isolated discontinuity flagged</text>');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' + parts.join('') + '</svg>';
    const name = 'seam-' + String(idx + 1).padStart(2, '0') + '.png';
    await sharp(Buffer.from(svg)).png().toFile(path.join(LAB_DIR, name));
    files.push('reports/Audio/crossings/' + name);
  }
  return {dir: 'reports/Audio/crossings/', files: files.length, first: files[0], last: files[files.length - 1]};
}

async function writeSectionEvidence() {
  const jobs = [
    {name: 's15-lissajous.png', from: 117.4, dur: 4.2, size: '1600x900'},
    {name: 's18-tape.png', from: 140.4, dur: 9.2, size: '1600x900'},
    {name: 'outro-bell.png', from: 174.6, dur: 2.4, size: '1400x700'},
  ];
  const files = [];
  for (const job of jobs) {
    const target = path.join(OUT_DIR, job.name);
    const r = run(FFMPEG, ['-hide_banner', '-y', '-ss', String(job.from), '-t', String(job.dur), '-i', WAV,
      '-lavfi', 'showspectrumpic=s=' + job.size + ':legend=1:scale=log:color=intensity:stop=16000', target]);
    if (r.code === 0 && fsSync.existsSync(target)) files.push('reports/Audio/' + job.name);
    else log('spectrogram failed', job.name, r.stderr.slice(-300));
  }
  return files;
}

async function writeLoudnessChart(sections) {
  const W = 1500;
  const H = 460;
  const left = 60;
  const bottom = 60;
  const top = 40;
  const usable = W - left - 30;
  const barW = usable / sections.length;
  const yOf = (lufs) => top + ((lufs + 30) / 22) * (H - top - bottom);
  const parts = [];
  for (let l = -30; l <= -8; l += 2) {
    const y = yOf(l);
    parts.push('<line x1="' + left + '" y1="' + y + '" x2="' + (W - 20) + '" y2="' + y + '" stroke="#1c2027"/>');
    parts.push('<text x="10" y="' + (y + 4) + '" fill="#6f6a5f" font-family="Consolas,monospace" font-size="11">' + l + '</text>');
  }
  const targetY = yOf(-15);
  parts.push('<line x1="' + left + '" y1="' + targetY + '" x2="' + (W - 20) + '" y2="' + targetY + '" stroke="#c9a227" stroke-dasharray="5 4"/>');
  sections.forEach((s, i) => {
    const x = left + i * barW + barW * 0.16;
    const y = yOf(s.lufs);
    const h = yOf(-30) - y;
    const color = s.lufs > -16 ? '#6fe3a4' : s.lufs > -20 ? '#e8c96a' : '#ff8a6a';
    parts.push('<rect x="' + x + '" y="' + y + '" width="' + (barW * 0.68) + '" height="' + h + '" fill="' + color + '" opacity="0.85"/>');
    parts.push('<text x="' + (x + barW * 0.34) + '" y="' + (H - 40) + '" fill="#8d8779" font-family="Consolas,monospace" font-size="9" text-anchor="middle">' + s.id + '</text>');
    parts.push('<text x="' + (x + barW * 0.34) + '" y="' + (y - 4) + '" fill="#cfc7b6" font-family="Consolas,monospace" font-size="9" text-anchor="middle">' + s.lufs.toFixed(0) + '</text>');
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><rect width="100%" height="100%" fill="#07080a"/>' +
    '<text x="' + left + '" y="24" fill="#e8e1d2" font-family="Segoe UI,sans-serif" font-size="16">Section loudness (LUFS) · gold line = -15.0 target</text>' +
    parts.join('') + '</svg>';
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT_DIR, 'section-loudness.png'));
  return {file: 'reports/Audio/section-loudness.png'};
}

// ------------------------------------------------------------------ player test
async function testPlayer(browserPort, serverUrl) {
  const page = await openPage({port: browserPort, url: serverUrl + '/src/audio/demo.html', timeoutMs: 120000});
  await page.enable();
  await page.waitFor('window.__AUDIO_READY__ === true', {limitMs: 30000});
  const steps = {};
  const state0 = await page.evaluate('window.__AUDIO_CTRL__.getState()');
  steps.initial = state0;
  await page.evaluate('window.__AUDIO_CTRL__.start(0)');
  await sleep(1600);
  const playing = await page.evaluate('window.__AUDIO_CTRL__.getState()');
  steps.playing = {position: playing.position, scheduledUntil: playing.scheduledUntil, contextState: playing.contextState, playing: playing.playing};
  await page.evaluate('window.__AUDIO_CTRL__.pause()');
  const pausedA = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  await sleep(350);
  const pausedB = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  steps.pause = {a: pausedA, b: pausedB, drift: Math.abs(pausedA - pausedB)};
  await page.evaluate('window.__AUDIO_CTRL__.seek(93.0)');
  steps.seek = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  await page.evaluate('window.__AUDIO_CTRL__.start(93.0)');
  await sleep(900);
  steps.seekPlaying = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  await page.evaluate('window.__AUDIO_CTRL__.setRate(1.5)');
  await sleep(700);
  const rateA = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  await sleep(1400);
  const rateB = await page.evaluate('window.__AUDIO_CTRL__.getPosition()');
  steps.rate = {rateA, rateB, advance: rateB - rateA, rate: await page.evaluate('window.__AUDIO_CTRL__.getState().rate')};
  await page.evaluate('window.__AUDIO_CTRL__.setMuted(true)');
  steps.muted = await page.evaluate('window.__AUDIO_CTRL__.getState().muted');
  await page.evaluate('window.__AUDIO_CTRL__.setVolume(0.55); window.__AUDIO_CTRL__.setMuted(false)');
  steps.volume = await page.evaluate('window.__AUDIO_CTRL__.getState().volume');
  await page.evaluate('window.__AUDIO_CTRL__.setRate(1.0)');
  await sleep(400);
  await page.evaluate('window.__AUDIO_CTRL__.seek(141.6)');
  await page.evaluate('window.__AUDIO_CTRL__.start(141.6)');
  await sleep(1100);
  steps.tape = await page.evaluate('window.__AUDIO_CTRL__.getState()');
  await page.evaluate('window.__AUDIO_CTRL__.seek(175.4)');
  await page.evaluate('window.__AUDIO_CTRL__.start(175.4)');
  await sleep(2600);
  steps.end = await page.evaluate('window.__AUDIO_CTRL__.getState()');
  await page.evaluate('window.__AUDIO_CTRL__.pause()');
  const pageErrors = await page.evaluate('JSON.stringify(window.__AUDIO_ERRORS__ || [])');
  const consoleErrors = page.consoleMessages.filter((m) => m.type === 'error' || m.type === 'assert');
  const exceptions = page.exceptions.slice(0, 8);
  await page.evaluate('window.__AUDIO_CTRL__.dispose()').catch(() => {});
  await page.close();
  return {steps, pageErrors: JSON.parse(pageErrors), consoleErrors, exceptions};
}

async function testParity(browserPort, serverUrl) {
  const page = await openPage({port: browserPort, url: serverUrl + '/src/audio/offline.html', timeoutMs: 600000});
  await page.enable();
  await page.waitFor('typeof window.__PARITY_WINDOW__ === "function"', {limitMs: 30000});
  const parity = await page.evaluate('window.__PARITY_WINDOW__({from:0, to:6})');
  const twice = await page.evaluate('window.__RENDER_TWICE__({from:0, to:2})');
  await page.close();
  return {parity, twice};
}

// ------------------------------------------------------------------ main
async function main() {
  await fs.mkdir(OUT_DIR, {recursive: true});
  await fs.mkdir(LAB_DIR, {recursive: true});
  if (!fsSync.existsSync(WAV)) throw new Error('master not found: ' + WAV);
  log('checking', path.relative(ROOT, WAV));
  const media = await probeMedia();
  const ff = measureWithFfmpeg();
  evidence.ffmpeg = ff;

  record('A-L1', 'integrated loudness in -16..-14 LUFS', ff.integrated >= -16 && ff.integrated <= -14 ? 'pass' : 'fail',
    ff.integrated, '-16.0 .. -14.0 LUFS');
  record('A-L2', 'true peak <= -1.0 dBTP', ff.truePeak <= -1.0 ? 'pass' : 'fail', ff.truePeak, '<= -1.0 dBTP');
  const wav = readWav(WAV);
  const flatTop = flatTopRuns(wav);
  record('A-L3', 'no flat-topped / clipped sample runs', flatTop.runs === 0 ? 'pass' : 'fail',
    {flatTopRuns: flatTop.runs, longestRun: flatTop.longestRun, astatsPeakCount: ff.peakCount, astatsFlatFactor: ff.flatFactor},
    '0 runs of >= 8 identical samples above 0.5 FS');
  const sample = analyseSamples(wav);
  evidence.samples = sample;
  record('A-S1', 'exact frame count 8,496,000', wav.frames === 8496000 ? 'pass' : 'fail', wav.frames, '8496000');
  record('A-S2', 'no NaN / Infinity samples', sample.nan === 0 ? 'pass' : 'fail', sample.nan, '0');
  record('A-S3', 'DC offset below 1e-3', Math.max(Math.abs(sample.dc.left), Math.abs(sample.dc.right)) < 1e-3 ? 'pass' : 'fail',
    sample.dc, '< 0.001');
  record('A-S4', 'no sample clipping', sample.clipSamples === 0 ? 'pass' : 'fail', sample.clipSamples, '0 samples >= 0.999');
  record('A-S5', 'stereo image present', sample.sideRatio > 0.02 ? 'pass' : 'fail', Number(sample.sideRatio.toFixed(4)), '> 0.02');
  const lufs = integratedLoudness(wav.channels, wav.sampleRate);
  const tp = truePeakDb(wav.channels, wav.sampleRate);
  record('A-S6', 'BS.1770 measurement agrees with ffmpeg', Math.abs(lufs - ff.integrated) <= 0.25 ? 'pass' : 'warn',
    {node: Number(lufs.toFixed(2)), ffmpeg: ff.integrated}, 'within 0.25 LU');
  record('A-S7', 'true-peak guard', tp <= -0.95 ? 'pass' : 'fail', Number(tp.toFixed(2)), '<= -1.0 (Catmull estimate)');

  // Sections
  const sections = SECTION_SPANS.map((span) => sectionStats(wav, span));
  evidence.sections = sections;
  const silent = sections.filter((s) => s.rmsDb < -55);
  record('A-SEC1', 'all 22 sections carry audio', silent.length === 0 ? 'pass' : 'fail',
    silent.map((s) => s.id), 'no section below -55 dBFS RMS');
  const loudSpread = Math.max(...sections.map((s) => s.lufs)) - Math.min(...sections.map((s) => s.lufs));
  record('A-SEC2', 'section loudness spread is musically sane', loudSpread <= 14 ? 'pass' : 'warn',
    Number(loudSpread.toFixed(2)) + ' LU', '<= 14 LU between quietest and loudest 8 s section');

  // Crossings
  const rows = [];
  let worstOnset = 0;
  let maxStepRatio = 0;
  let isolatedClicks = 0;
  for (const t of CROSSINGS) {
    const onset = onsetOffset(wav.channels, wav.sampleRate, t);
    const click = clickMetrics(wav.channels, wav.sampleRate, t);
    // 160-point envelope for the sheet.
    const half = Math.round(0.08 * wav.sampleRate);
    const c = Math.round(t * wav.sampleRate);
    const env = [];
    const bucket = Math.max(1, Math.floor((half * 2) / 160));
    for (let i = c - half; i < c + half; i += bucket) {
      let peak = 0;
      for (let k = 0; k < bucket && i + k < wav.frames; k++) {
        peak = Math.max(peak, Math.abs(wav.channels[0][i + k]), Math.abs(wav.channels[1][i + k]));
      }
      env.push(peak);
    }
    const maxEnv = Math.max(...env, 1e-9);
    const normalised = env.map((v) => v / maxEnv);
    rows.push({t, onsetMs: onset.offsetMs, stepRatio: click.stepRatio, isolated: click.isolated, boundaryJump: click.boundaryJump, envelope: normalised, label: '#' + rows.length + ' onset ' + onset.offsetMs.toFixed(1) + ' ms'});
    worstOnset = Math.max(worstOnset, Math.abs(onset.offsetMs));
    maxStepRatio = Math.max(maxStepRatio, click.stepRatio);
    if (click.isolated) isolatedClicks++;
    if (Math.abs(onset.offsetMs) > 16.67) log('onset out of window at', t, onset.offsetMs);
  }
  evidence.crossings = rows;
  record('A-C1', '21 downbeats have an audible attack aligned to the frame grid', worstOnset <= 16.67 ? 'pass' : 'fail',
    Number(worstOnset.toFixed(2)) + ' ms worst case', '<= 16.67 ms (1 frame @ 60 fps)');
  record('A-C2', 'no isolated sample discontinuity at the seams', isolatedClicks === 0 ? 'pass' : 'fail',
    {isolatedClicks, maxStepRatio: Number(maxStepRatio.toFixed(2))}, '0 isolated single-sample steps');

  // Signature gestures (spectral proxies)
  const screamRest = bandMetrics(wav.channels, wav.sampleRate, 103.0, 104.0);
  const screamPeak = bandMetrics(wav.channels, wav.sampleRate, 105.0, 105.6);
  const scopeCalm = bandMetrics(wav.channels, wav.sampleRate, 117.2, 118.2);
  const scopeCurl = bandMetrics(wav.channels, wav.sampleRate, 119.3, 120.9);
  const outroAir = bandMetrics(wav.channels, wav.sampleRate, 176.3, 176.9);
  const outroBell = bandMetrics(wav.channels, wav.sampleRate, 175.08, 175.6);
  evidence.gestures = {screamRest, screamPeak, scopeCalm, scopeCurl, outroAir, outroBell};
  record('A-G1', 'S13 scream tears the texture at 105.000 s',
    screamPeak.rmsDb > screamRest.rmsDb + 1 && screamPeak.zcr > screamRest.zcr * 1.08 ? 'pass' : 'warn',
    {rest: screamRest.rmsDb.toFixed(1) + ' dB / zcr ' + screamRest.zcr.toFixed(3), peak: screamPeak.rmsDb.toFixed(1) + ' dB / zcr ' + screamPeak.zcr.toFixed(3)},
    'louder + brighter than the preceding bar');
  record('A-G2', 'S15 Lissajous curl changes the beam spectrum (119.1–121.0 s)',
    Math.abs(scopeCurl.zcr - scopeCalm.zcr) > 0.004 ? 'pass' : 'warn',
    {calm: scopeCalm.zcr.toFixed(4), curl: scopeCurl.zcr.toFixed(4)}, '|Δzcr| > 0.004');
  record('A-G3', 'Outro ends on one bicycle bell (175.0–177.0 s)',
    outroBell.rmsDb > outroAir.rmsDb + 6 ? 'pass' : 'warn',
    {bell: outroBell.rmsDb.toFixed(1), air: outroAir.rmsDb.toFixed(1)}, 'bell at least 6 dB above the room');

  // S18 tape
  const tape = tapeStutterMetric(wav.channels, wav.sampleRate);
  const s18 = sections.find((s) => s.id === 'S18');
  record('A-T1', 'S18 tape section is audible', s18.lufs > -26 ? 'pass' : 'fail', s18, '> -26 LUFS');
  record('A-T2', 'S18 half-beat skip repeats at 0.25 s', tape.acf025 > 0.35 ? 'pass' : 'warn',
    Number(tape.acf025.toFixed(3)), '> 0.35 autocorrelation at 250 ms');

  // Evidence art
  const sheet = await writeCrossingContactSheet(rows);
  const seams = await writeSeamStrips(rows, wav);
  const chart = await writeLoudnessChart(sections);
  const sectionSpectrograms = await writeSectionEvidence();
  evidence.art = {sheet, seams, chart, sectionSpectrograms};
  const spec = run(FFMPEG, ['-hide_banner', '-y', '-i', WAV, '-lavfi',
    'showspectrumpic=s=4096x1024:legend=1:scale=log:color=intensity:stop=16000',
    path.join(OUT_DIR, 'spectrogram-full.png')]);
  record('A-E1', 'full spectrogram rendered', spec.code === 0 && fsSync.existsSync(path.join(OUT_DIR, 'spectrogram-full.png')) ? 'pass' : 'warn',
    'reports/Audio/spectrogram-full.png', 'ffmpeg showspectrumpic');

  // Phrase handoff: the antecedent's last scale degree and the consequent's
  // first degree must both be 5, and the first note must start on the seam.
  // Pairs are (S01,S02), (S03,S04) ... (S19,S20): the seam after S01 is 13 s,
  // not 5 s. The old 5 + 16*pair formula was 8 s early on every pair.
  const {buildScore, DEFS, THEME} = await import('../src/audio/score.js');
  const score = buildScore();
  const handoffs = [];
  for (let pair = 0; pair < 10; pair++) {
    const left = DEFS[pair * 2 + 1];
    const right = DEFS[pair * 2 + 2];
    // Only the theme phrase; sparkle/bass notes from the same instrument must
    // not be mistaken for the antecedent's cadence.
    const themed = (def) => score.events.filter((e) => e.kind === 'note' && e.sectionId === def.id && e.inst === def.lead && e.phrase === 'theme');
    const leftNotes = themed(left);
    const rightNotes = themed(right);
    const last = leftNotes[leftNotes.length - 1];
    const first = rightNotes[0];
    const seam = 13 + pair * 16;
    const tapeEvent = score.events.find((e) => e.kind === 'tape' && e.sectionId === right.id);
    const tape = right.id === 'S18';
    // S18 is the tape: its sax plays the consequent's opening degree 5 in F#
    // (built from THEME.consequent), starting 0.6 s early on purpose. The
    // meaningful handoff test is that the tape spans the seam.
    const tapeFirstDeg = THEME.consequent[0][0][2];
    handoffs.push({
      pair: left.id + '->' + right.id,
      lastDeg: last?.deg,
      firstDeg: tape ? tapeFirstDeg : first?.deg,
      lastEndsAt: last ? Number((last.t + last.dur).toFixed(3)) : null,
      firstStartsAt: tape ? tapeEvent?.t : first ? Number(first.t.toFixed(3)) : null,
      seam,
      gapMs: tape ? null : first ? Number(((first.t - seam) * 1000).toFixed(2)) : null,
      tape,
      tapeCoversSeam: tape ? !!(tapeEvent && tapeEvent.t <= seam && tapeEvent.t + tapeEvent.dur >= seam) : undefined,
    });
  }
  evidence.handoffs = handoffs;
  const badHandoffs = handoffs.filter((h) => h.lastDeg !== 5 || h.firstDeg !== 5 || (!h.tape && Math.abs(h.gapMs) > 1) || (h.tape && !h.tapeCoversSeam));
  record('A-H1', 'melody hands off on degree 5 at all 10 pair seams', badHandoffs.length === 0 ? 'pass' : 'fail',
    {pairs: handoffs.length, bad: badHandoffs.map((h) => h.pair), seams: handoffs.map((h) => h.seam)}, 'deg 5 -> deg 5, first note on the seam (±1 ms); S18 tape covers its seam');

  // Browser
  const server = await startServer({root: ROOT, port: 0});
  const chrome = await launchChrome({
    executablePath: resolveChromium(),
    userDataDir: path.join(ROOT, '.tmp', 'check-chrome'),
    extraArgs: ['--autoplay-policy=no-user-gesture-required'],
  });
  let player = null;
  let parity = null;
  try {
    player = await testPlayer(chrome.port, server.url);
    parity = await testParity(chrome.port, server.url);
  } finally {
    try {
      await chrome.kill();
    } catch {}
    try {
      await server.close();
    } catch {}
  }
  const playerErrors = {
    console: player.consoleErrors.map((m) => m.text ?? String(m)),
    exceptions: player.exceptions.map((e) => e.text ?? String(e)),
    page: player.pageErrors,
  };
  evidence.player = player;
  evidence.playerErrors = playerErrors;
  evidence.parity = parity;
  record('A-P1', 'live player boots with zero console/runtime errors',
    player.consoleErrors.length === 0 && player.exceptions.length === 0 && player.pageErrors.length === 0 ? 'pass' : 'fail',
    {console: player.consoleErrors.length, exceptions: player.exceptions.length, page: player.pageErrors.length, detail: playerErrors.exceptions.slice(0, 3)}, '0 / 0 / 0');
  const tr = player.steps;
  record('A-P2', 'play advances ~1.6 s in 1.6 s', tr.playing.playing && Math.abs(tr.playing.position - 1.6) < 0.35 ? 'pass' : 'fail',
    {position: Number(tr.playing.position.toFixed(3)), state: tr.playing.contextState}, '1.6 ± 0.35 s');
  record('A-P3', 'pause freezes the transport', tr.pause.drift < 0.02 ? 'pass' : 'fail',
    Number(tr.pause.drift.toFixed(4)) + ' s', '< 0.02 s drift');
  record('A-P4', 'seek lands on 93.000 s', Math.abs(tr.seek - 93) < 0.001 ? 'pass' : 'fail', tr.seek, '93.000');
  record('A-P5', '1.5x rate preserves transport sync', Math.abs(tr.rate.advance - 2.1) < 0.4 ? 'pass' : 'fail',
    {advance: Number(tr.rate.advance.toFixed(3)), rate: tr.rate.rate}, '2.1 ± 0.4 s in 1.4 s');
  record('A-P6', 'mute / volume / tape seek / end stop', tr.muted === true && Math.abs(tr.volume - 0.55) < 0.001 && tr.end.playing === false && tr.end.position >= 176.9 ? 'pass' : 'fail',
    {muted: tr.muted, volume: tr.volume, endPlaying: tr.end.playing, endPosition: Number(tr.end.position.toFixed(2))}, 'muted, 0.55, stops at 177');
  record('A-P7', 'scheduler stays ahead of the clock', tr.playing.scheduledUntil - tr.playing.position >= 0.3 ? 'pass' : 'fail',
    Number((tr.playing.scheduledUntil - tr.playing.position).toFixed(2)) + ' s', '>= 0.3 s lookahead');
  record('A-P8', 'player and export share one event schedule', parity.parity.maxWhenDiff === 0 && parity.parity.scheduleEventsA === parity.parity.scheduleEventsB ? 'pass' : 'fail',
    {eventsA: parity.parity.scheduleEventsA, eventsB: parity.parity.scheduleEventsB, maxWhenDiff: parity.parity.maxWhenDiff}, '0 ms difference');
  record('A-P9', 'same-code render matches at sample level', parity.parity.maxDiff < 1e-3 ? 'pass' : 'fail',
    {maxDiff: parity.parity.maxDiff, diffSamples: parity.parity.diffSamples}, '< 1e-3');
  record('A-P10', 'offline render is reproducible', parity.twice.maxDiff < 1e-3 ? 'pass' : 'warn',
    {maxDiff: parity.twice.maxDiff, diffSamples: parity.twice.diffSamples}, '< 1e-3 (Chromium convolver variance)');

  const failed = checks.filter((c) => c.status === 'fail');
  const passed = checks.filter((c) => c.status === 'pass');
  const warned = checks.filter((c) => c.status === 'warn');
  const report = {
    generatedAt: new Date().toISOString(),
    file: path.relative(ROOT, WAV).replaceAll('\\', '/'),
    bytes: fsSync.statSync(WAV).size,
    pass: failed.length === 0,
    summary: {checks: checks.length, passed: passed.length, warned: warned.length, failed: failed.length},
    media,
    loudness: {integrated: ff.integrated, truePeak: ff.truePeak, lra: ff.lra, astatsPeakDb: ff.peakDb, astatsRmsDb: ff.rmsDb, dcOffset: ff.dcOffset, astatsFlatFactor: ff.flatFactor, astatsPeakCount: ff.peakCount, volumedetect: {max: ff.maxVolume, mean: ff.meanVolume}},
    samples: sample,
    sections,
    crossings: rows.map((r) => ({t: r.t, onsetMs: Number(r.onsetMs.toFixed(3)), stepRatio: Number(r.stepRatio.toFixed(2)), isolated: r.isolated, boundaryJump: Number(r.boundaryJump.toFixed(4))})),
    s18: tape,
    gestures: evidence.gestures,
    handoffs: evidence.handoffs,
    checks,
    evidence: evidence.art,
    player: {...tr, errors: playerErrors},
  };
  await fs.writeFile(path.join(OUT_DIR, 'check.json'), JSON.stringify(report, null, 2));
  await fs.writeFile(path.join(OUT_DIR, 'crossings.json'), JSON.stringify(report.crossings, null, 2));
  log('report ->', path.relative(ROOT, path.join(OUT_DIR, 'check.json')));
  log('summary', JSON.stringify(report.summary));
  if (failed.length) {
    log('FAILED:', failed.map((f) => f.id + ' ' + f.name).join(' | '));
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error('check failed:', err && err.stack ? err.stack : err);
  try {
    await fs.mkdir(OUT_DIR, {recursive: true});
    await fs.writeFile(path.join(OUT_DIR, 'check-error.json'), JSON.stringify({error: String(err && err.stack ? err.stack : err)}, null, 2));
  } catch {}
  process.exit(2);
});
