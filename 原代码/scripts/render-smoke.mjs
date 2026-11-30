// F1 real render preflight. Mirrors the shared environment's validated smoke test
// but writes all disposable artifacts into this project's .tmp and records the
// report at reports/render-smoke.json. No npm install / no network.
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {bundle} from '@remotion/bundler';
import {renderMedia} from '@remotion/renderer';
import {resolveRemotionBrowser} from './lib/remotion.mjs';

const require = createRequire(import.meta.url);
const cwd = process.cwd();
const localTmp = path.resolve('.tmp');
const smokeDir = path.join(localTmp, 'render-smoke');
for (const d of [localTmp, path.join(localTmp, 'remotion'), smokeDir, path.join(smokeDir, 'bundle')]) {
  await fs.mkdir(d, {recursive: true});
}
process.env.TMP = localTmp;
process.env.TEMP = localTmp;
process.env.TMPDIR = localTmp;

const entry = path.join(smokeDir, 'entry.tsx');
await fs.writeFile(
  entry,
  `import React from 'react';
import {registerRoot, Composition, AbsoluteFill, useCurrentFrame} from 'remotion';
const Test = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{background:'#0A0A0A', color:'#FFFFFF', fontSize:28,
    fontFamily:'Arial', justifyContent:'center', alignItems:'center'}}>
    <div style={{background:'#E60012', padding:16, transform:'translateX(' + Math.round(f * 2) + 'px) skewX(-12deg)'}}>
      F1 RENDER SMOKE / PTC OK
    </div>
  </AbsoluteFill>;
};
registerRoot(() => <Composition id="render-smoke" component={Test} durationInFrames={30} fps={30} width={320} height={180}/>);`,
  'utf8',
);

const t0 = performance.now();
const serveUrl = await bundle({entryPoint: entry, publicDir: null, outDir: path.join(smokeDir, 'bundle')});
const bundleMs = performance.now() - t0;
const output = path.join(smokeDir, 'f1-render-smoke.mp4');
const renderStart = performance.now();
await renderMedia({
  composition: {id: 'render-smoke', width: 320, height: 180, fps: 30, durationInFrames: 30, defaultProps: {}, props: {}},
  serveUrl,
  codec: 'h264',
  pixelFormat: 'yuv420p',
  colorSpace: 'bt709',
  outputLocation: output,
  concurrency: 1,
  logLevel: 'warn',
  ...resolveRemotionBrowser(),
  chromiumOptions: {},
  envVariables: {TMP: localTmp, TEMP: localTmp, TMPDIR: localTmp},
  overwrite: true,
});
const renderMs = performance.now() - renderStart;

const info = JSON.parse(
  execFileSync(require('ffprobe-static').path, [
    '-v', 'error', '-count_frames',
    '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt:format=duration,size',
    '-of', 'json', output,
  ], {encoding: 'utf8'}),
);
const v = info.streams[0];
const checks = {
  width: v.width === 320,
  height: v.height === 180,
  fps: v.r_frame_rate === '30/1',
  frames: v.nb_read_frames === '30',
  pixelFormat: v.pix_fmt === 'yuv420p',
  duration: Math.abs(Number(info.format.duration) - 1.0) < 0.05,
};
const passed = Object.values(checks).every(Boolean);
const report = {
  at: new Date().toISOString(),
  kind: 'f1-real-render-smoke',
  cwd,
  passed,
  checks,
  node: process.version,
  remotion: '4.0.538',
  sharedEnvironment: process.env.REMOTION_SHARED_ENV || 'local node_modules',
  entry: path.relative(cwd, entry).replaceAll('\\\\', '/'),
  serveUrl: path.relative(cwd, serveUrl).replaceAll('\\\\', '/'),
  output: path.relative(cwd, output).replaceAll('\\\\', '/'),
  bundleMs: Math.round(bundleMs),
  renderMs: Math.round(renderMs),
  ffprobe: info,
  note: 'Real bundle + Chromium + H.264 encode + ffprobe in the F1 cwd. Disposable media lives in .tmp.',
};
await fs.mkdir('reports', {recursive: true});
await fs.writeFile('reports/render-smoke.json', JSON.stringify(report, null, 2), 'utf8');
console.log(`${passed ? 'RENDER_SMOKE_PASS' : 'RENDER_SMOKE_FAIL'} ${output} bundle=${Math.round(bundleMs)}ms render=${Math.round(renderMs)}ms`);
if (!passed) process.exitCode = 1;
