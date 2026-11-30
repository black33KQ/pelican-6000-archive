// Shared Remotion/FFmpeg plumbing for the F4 tool scripts.
//
// One bundle per process, one composition per job, buffers in memory for stills.
// All disposable bytes (bundle cache, frame dumps) stay under .tmp.
import path from 'node:path';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {bundle} from '@remotion/bundler';
import {renderFrames, renderMedia, selectComposition} from '@remotion/renderer';

const require = createRequire(import.meta.url);

export const FFMPEG = require('ffmpeg-static');
export const FFPROBE = require('ffprobe-static').path;
export const REMOTION_VERSION = '4.0.538';
export const SHARED_ENV = process.env.REMOTION_SHARED_ENV || '';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * Resolve optional F4_CHROME override for Remotion.
 * Returns {} when unset so Remotion uses its cached browser; throws if F4_CHROME
 * is set to a non-existent path; picks chromeMode to match headless-shell vs full Chrome.
 */
export function resolveRemotionBrowser() {
  const p = process.env.F4_CHROME?.trim();
  if (!p) return {};
  if (!fss.existsSync(p)) {
    throw new Error('F4_CHROME points to a missing browser executable: ' + p);
  }
  const chromeMode = /headless-shell/i.test(path.basename(p)) ? 'headless-shell' : 'chrome-for-testing';
  return {browserExecutable: p, chromeMode};
}

/** Keep every temporary byte under the project's .tmp. */
export function useProjectTmp(root) {
  const tmp = path.join(root, '.tmp');
  process.env.TMP = tmp;
  process.env.TEMP = tmp;
  process.env.TMPDIR = tmp;
  return tmp;
}

/** Bundle src/main/index.ts once per process. */
export async function bundleFilm({root, outDir, log = () => {}}) {
  const started = Date.now();
  const serveUrl = await bundle({
    entryPoint: path.join(root, 'src', 'main', 'index.ts'),
    publicDir: null,
    outDir,
  });
  log('bundle ' + ((Date.now() - started) / 1000).toFixed(1) + 's -> ' + path.relative(root, outDir));
  return serveUrl;
}

/** selectComposition with props (F1 contract: props must be resolved first). */
export async function selectFilm({serveUrl, id, inputProps = {}}) {
  return selectComposition({serveUrl, id, inputProps, ...resolveRemotionBrowser()});
}

/**
 * Render a list of frame indices and hand each PNG buffer to onBuffer.
 * The frame list may be unsorted: Remotion renders them in the given order, which
 * is exactly what the determinism probe needs.
 */
export async function renderFrameBuffers({
  serveUrl,
  composition,
  inputProps = {},
  frames,
  concurrency = 3,
  env,
  onBuffer,
  logLevel = 'warn',
}) {
  const wanted = new Set(frames);
  await renderFrames({
    composition,
    serveUrl,
    inputProps,
    frames,
    imageFormat: 'png',
    outputDir: null,
    scale: 1,
    concurrency,
    muted: true,
    logLevel,
    envVariables: env,
    ...resolveRemotionBrowser(),
    onStart: () => {},
    onFrameUpdate: () => {},
    onFrameBuffer: async (buffer, frame) => {
      if (!wanted.has(frame)) return;
      await onBuffer(buffer, frame);
    },
  });
}

/** Render one MP4. durationInFrames may be overridden for arbitrary slices. */
export async function renderVideo({
  serveUrl,
  composition,
  inputProps = {},
  output,
  concurrency = 3,
  crf = 16,
  x264Preset = 'medium',
  env,
  onProgress,
  timeoutInMilliseconds = 600000,
}) {
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'png',
    outputLocation: output,
    concurrency,
    crf,
    x264Preset,
    muted: true,
    overwrite: true,
    logLevel: 'warn',
    envVariables: env,
    timeoutInMilliseconds,
    ...resolveRemotionBrowser(),
    onProgress,
  });
  return output;
}

export function ffprobeJson(file) {
  const raw = execFileSync(
    FFPROBE,
    [
      '-v', 'error', '-count_frames',
      '-show_entries',
      'stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,nb_read_frames,pix_fmt,color_space,color_primaries,color_transfer,profile,level:format=duration,size,bit_rate,format_name',
      '-of', 'json', file,
    ],
    {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024},
  );
  return JSON.parse(raw);
}

/** Summarised, assert-friendly view of an MP4. */
export function probeSummary(file) {
  const probe = ffprobeJson(file);
  const video = (probe.streams ?? []).find((s) => s.codec_type === 'video') ?? null;
  const audio = (probe.streams ?? []).filter((s) => s.codec_type === 'audio');
  return {
    probe,
    video,
    audioStreams: audio.length,
    summary: {
      codec: video?.codec_name ?? null,
      width: video?.width ?? null,
      height: video?.height ?? null,
      fps: video?.r_frame_rate ?? null,
      avgFps: video?.avg_frame_rate ?? null,
      frames: Number(video?.nb_read_frames ?? video?.nb_frames ?? 0),
      pixFmt: video?.pix_fmt ?? null,
      colorSpace: video?.color_space ?? null,
      colorPrimaries: video?.color_primaries ?? null,
      colorTransfer: video?.color_transfer ?? null,
      duration: Number(probe.format?.duration),
      audioStreams: audio.length,
      bytes: Number(probe.format?.size ?? 0),
    },
  };
}

/** Decode every frame: any decoder error fails the check. */
export function fullDecode(file) {
  try {
    const stderr = execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-f', 'null', '-'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return {ok: true, stderr: stderr.trim()};
  } catch (err) {
    return {ok: false, stderr: String(err.stderr ?? err.message).trim().slice(0, 4000)};
  }
}

export function decodeFrameAt(file, seconds, outPng) {
  execFileSync(FFMPEG, ['-v', 'error', '-y', '-ss', String(seconds), '-i', file, '-frames:v', '1', outPng], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}

export async function ensureDirs(dirs) {
  for (const dir of dirs) await fs.mkdir(dir, {recursive: true});
}

export function rel(root, file) {
  return path.relative(root, file).replaceAll('\\', '/');
}

/** Parse "--flag value" / "--switch" style argv. */
export function parseArgs(argv = process.argv.slice(2)) {
  const flags = new Set();
  const values = new Map();
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const name = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      values.set(name, next);
      i++;
    } else {
      flags.add(name);
    }
  }
  return {
    has: (name) => flags.has(name),
    get: (name, fallback = null) => (values.has(name) ? values.get(name) : fallback),
    num: (name, fallback) => (values.has(name) ? Number(values.get(name)) : fallback),
    all: argv,
  };
}
