#!/usr/bin/env node
// Render the complete 177.000s (10,620 frames @ 60fps, 1920x1080, no-hud) film
// in 5 non-overlapping segments @ --concurrency 2, concat losslessly, and mux
// output/audio/pelican-6000-soundtrack-v001.wav into output/pelican-6000-v001.mp4.
import path from 'node:path';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {
  FFMPEG, FFPROBE, bundleFilm, decodeFrameAt, ensureDirs, fullDecode,
  parseArgs, probeSummary, rel, renderVideo, selectFilm, sha256, useProjectTmp,
} from './lib/remotion.mjs';
import {FILM, SLICE} from '../src/scenes/film.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
if (args.has('help')) {
  console.log('usage: node scripts/render-q1-film.mjs [--concurrency 2] [--version v001] [--force]');
  process.exit(0);
}
const CONCURRENCY = args.num('concurrency', 2);
const VERSION = args.get('version', 'v001');
const FORCE = args.has('force') || args.has('no-cache');
const OUT_MP4 = path.join(ROOT, 'output', `pelican-6000-${VERSION}.mp4`);
const AUDIO_WAV = path.join(ROOT, 'output', 'audio', 'pelican-6000-soundtrack-v001.wav');
const REPORT_JSON = path.join(ROOT, 'reports', 'Q1', `render-film-${VERSION}.json`);

const SEGMENTS = [
  {id: 'seg-01-intro-s04', start: 0, end: 37},
  {id: 'seg-02-s05-s09', start: 37, end: 77},
  {id: 'seg-03-s10-s14', start: 77, end: 117},
  {id: 'seg-04-s15-s18', start: 117, end: 149},
  {id: 'seg-05-s19-outro', start: 149, end: 177},
];

const tmp = useProjectTmp(ROOT);
const segDir = path.join(tmp, 'q1-segments');
const framesDir = path.join(tmp, 'q1-sample-frames');
await ensureDirs([path.dirname(OUT_MP4), path.dirname(REPORT_JSON), segDir, framesDir]);
const env = {TMP: tmp, TEMP: tmp, TMPDIR: tmp};

const log = (...a) => console.log(new Date().toISOString(), ...a);

if (!fss.existsSync(AUDIO_WAV)) {
  throw new Error('Missing master audio WAV: ' + AUDIO_WAV);
}

async function computeSourceFingerprint(rootDir) {
  const hash = crypto.createHash('sha256');
  const walk = async (dir) => {
    const entries = (await fs.readdir(dir, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        hash.update(rel(rootDir, full));
        hash.update('\0');
        hash.update(await fs.readFile(full));
        hash.update('\0');
      }
    }
  };
  await walk(path.join(rootDir, 'src'));
  return hash.digest('hex');
}

const tAll0 = Date.now();
const sourceHash = await computeSourceFingerprint(ROOT);
const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'q1-bundle'), log});
const segResults = [];
const segFiles = [];

for (const seg of SEGMENTS) {
  const frames = Math.round((seg.end - seg.start) * FILM.fps);
  const outFile = path.join(segDir, `${seg.id}.mp4`);
  const metaFile = path.join(segDir, `${seg.id}.meta.json`);
  segFiles.push(outFile);

  const inputProps = {startTime: seg.start, showHud: false, profile: 'standard'};
  const encodeConfig = {codec: 'h264', pixelFormat: 'yuv420p', colorSpace: 'bt709', crf: 16, x264Preset: 'medium', fps: FILM.fps};
  const segFingerprint = sha256(JSON.stringify({sourceHash, seg, frames, inputProps, encodeConfig}));

  let reused = false;
  if (!FORCE && fss.existsSync(outFile) && fss.existsSync(metaFile)) {
    try {
      const meta = JSON.parse(await fs.readFile(metaFile, 'utf8'));
      if (meta.fingerprint === segFingerprint) {
        const existing = probeSummary(outFile);
        if (existing.summary.frames === frames && existing.summary.width === 1920 && fullDecode(outFile).ok) {
          log(`reusing verified ${seg.id} (${frames} frames, fingerprint match)`);
          segResults.push({...seg, frames, reused: true, ms: 0, bytes: existing.summary.bytes});
          reused = true;
        }
      } else {
        log(`cache invalidated for ${seg.id} (source/config changed)`);
      }
    } catch {
      log(`cache metadata unreadable for ${seg.id}, re-rendering`);
    }
  } else if (FORCE && fss.existsSync(outFile)) {
    log(`--force set, re-rendering ${seg.id}`);
  }
  if (reused) continue;

  const base = await selectFilm({serveUrl, id: SLICE.id, inputProps});
  const composition = {...base, durationInFrames: frames};
  const t0 = Date.now();
  log(`rendering ${seg.id}: t=${seg.start}..${seg.end}s (${frames} frames, concurrency=${CONCURRENCY})`);
  await renderVideo({
    serveUrl,
    composition,
    inputProps,
    output: outFile,
    concurrency: CONCURRENCY,
    env,
    timeoutInMilliseconds: 1800000,
    onProgress: ({renderedFrames}) => {
      if (renderedFrames % 300 === 0 || renderedFrames === frames) {
        log(`  ${seg.id}: ${renderedFrames}/${frames}`);
      }
    },
  });
  const ms = Date.now() - t0;
  const p = probeSummary(outFile);
  if (p.summary.frames !== frames) {
    throw new Error(`${seg.id} expected ${frames} frames, got ${p.summary.frames}`);
  }
  await fs.writeFile(
    metaFile,
    JSON.stringify({
      id: seg.id,
      fingerprint: segFingerprint,
      sourceHash,
      frames,
      inputProps,
      encodeConfig,
      at: new Date().toISOString(),
    }, null, 2),
    'utf8',
  );
  segResults.push({...seg, frames, reused: false, ms, bytes: p.summary.bytes});
  log(`  done ${seg.id} in ${(ms / 1000).toFixed(1)}s (${(p.summary.bytes / 1048576).toFixed(2)} MB)`);
}

// Concatenate silent video segments
const concatTxt = path.join(segDir, 'concat.txt');
await fs.writeFile(
  concatTxt,
  segFiles.map((f) => `file '${f.replaceAll('\\', '/')}'`).join('\n') + '\n',
  'utf8',
);
const silentVideo = path.join(tmp, `q1-silent-${VERSION}.mp4`);
log('concatenating 5 segments -> silent 177s MP4...');
execFileSync(
  FFMPEG,
  ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', silentVideo],
  {stdio: 'inherit'},
);

// Mux video + master WAV -> final MP4
log('muxing 177s silent MP4 + 48kHz stereo WAV -> ' + rel(ROOT, OUT_MP4));
execFileSync(
  FFMPEG,
  [
    '-v', 'error', '-y',
    '-i', silentVideo,
    '-i', AUDIO_WAV,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-af', 'volume=-0.8dB',
    '-c:a', 'aac',
    '-b:a', '256k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    '-shortest',
    OUT_MP4,
  ],
  {stdio: 'inherit'},
);

log('running ffprobe, fullDecode, ebur128 & sample luma verification...');
const probeRaw = execFileSync(
  FFPROBE,
  ['-v', 'error', '-count_frames', '-show_entries', 'stream:format', '-of', 'json', OUT_MP4],
  {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024},
);
const probe = JSON.parse(probeRaw);
const vStream = (probe.streams ?? []).find((s) => s.codec_type === 'video');
const aStream = (probe.streams ?? []).find((s) => s.codec_type === 'audio');
const decode = fullDecode(OUT_MP4);

const eb = spawnSync(
  FFMPEG,
  ['-hide_banner', '-nostats', '-i', OUT_MP4, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'],
  {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024},
);
const ebText = (eb.stdout || '') + '\n' + (eb.stderr || '');
const lufsMatch = /I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/.exec(ebText);
const tpMatch = /Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/.exec(ebText);

const sampleTimes = [2.0, 5.0, 49.0, 105.0, 117.0, 121.0, 143.0, 165.0, 171.0, 176.9];
const lumaSamples = [];
for (const st of sampleTimes) {
  const png = path.join(framesDir, `sample-t${st.toFixed(2)}.png`);
  decodeFrameAt(OUT_MP4, st, png);
  const stats = await sharp(png).stats();
  lumaSamples.push({
    t: st,
    meanLuma: Number(stats.channels[0].mean.toFixed(2)),
    stdevLuma: Number(stats.channels[0].stdev.toFixed(2)),
    notBlack: stats.channels[0].mean > 20 && stats.channels[0].stdev > 8,
  });
}

const checks = {
  videoCodecH264: vStream?.codec_name === 'h264',
  width1920: vStream?.width === 1920,
  height1080: vStream?.height === 1080,
  fps60: vStream?.r_frame_rate === '60/1' && vStream?.avg_frame_rate === '60/1',
  frames10620: Number(vStream?.nb_read_frames ?? vStream?.nb_frames) === 10620,
  yuv420p: vStream?.pix_fmt === 'yuv420p',
  bt709: vStream?.color_space === 'bt709',
  audioCodecAac: aStream?.codec_name === 'aac',
  audio48kStereo: Number(aStream?.sample_rate) === 48000 && Number(aStream?.channels) === 2,
  duration177: Math.abs(Number(probe.format?.duration) - 177.0) <= 0.05,
  fullDecodeOk: decode.ok === true,
  allSamplesNotBlack: lumaSamples.every((s) => s.notBlack),
};

const report = {
  kind: 'q1-render-film',
  at: new Date().toISOString(),
  cwd: ROOT,
  output: rel(ROOT, OUT_MP4),
  audioInput: rel(ROOT, AUDIO_WAV),
  totalWallMs: Date.now() - tAll0,
  concurrency: CONCURRENCY,
  segments: segResults,
  video: {
    codec: vStream?.codec_name,
    profile: vStream?.profile,
    width: vStream?.width,
    height: vStream?.height,
    rFrameRate: vStream?.r_frame_rate,
    avgFrameRate: vStream?.avg_frame_rate,
    frames: Number(vStream?.nb_read_frames ?? vStream?.nb_frames),
    pixFmt: vStream?.pix_fmt,
    colorSpace: vStream?.color_space,
    colorPrimaries: vStream?.color_primaries,
    colorTransfer: vStream?.color_transfer,
  },
  audio: {
    codec: aStream?.codec_name,
    sampleRate: Number(aStream?.sample_rate),
    channels: Number(aStream?.channels),
    channelLayout: aStream?.channel_layout,
    bitRate: Number(aStream?.bit_rate ?? 0),
    integratedLufs: lufsMatch ? Number(lufsMatch[1]) : null,
    truePeakDbfs: tpMatch ? Number(tpMatch[1]) : null,
  },
  format: {
    duration: Number(probe.format?.duration),
    bytes: Number(probe.format?.size),
    bitRate: Number(probe.format?.bit_rate),
  },
  fullDecode: decode,
  lumaSamples,
  checks,
  pass: Object.values(checks).every(Boolean),
};

await fs.writeFile(REPORT_JSON, JSON.stringify(report, null, 2), 'utf8');
log('REPORT ' + rel(ROOT, REPORT_JSON));
log('CHECKS ' + JSON.stringify(checks));
log('LUFS=' + report.audio.integratedLufs + ' Peak=' + report.audio.truePeakDbfs + ' duration=' + report.format.duration + 's bytes=' + report.format.bytes);
if (!report.pass) process.exitCode = 1;
