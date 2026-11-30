#!/usr/bin/env node
// scripts/check-determinism.mjs - determinism proof + banned-API scan (F4).
//
//   node scripts/check-determinism.mjs
//   node scripts/check-determinism.mjs --samples 24 --seed 20261117
//   node scripts/check-determinism.mjs --no-render        # static scan only
//
// Two independent checks:
//   1. STILL HASHES. N frames spread over 0..10619 are rendered three times:
//      ascending with concurrency 3, shuffled with concurrency 1, ascending with
//      concurrency 4. Every render must produce byte-identical PNGs (SHA-256).
//   2. STATIC SCAN of src/scenes/**, the only place a section may draw from:
//      Math.random, Date, performance.now, frameCount, timers, DOM/storage,
//      eval, and module-level mutable state are all forbidden (CONTRACT §5).
//
// Output: reports/F4/determinism.json   (exit 1 on any mismatch)
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {
  bundleFilm, parseArgs, rel, renderFrameBuffers, selectFilm, sha256, useProjectTmp,
} from './lib/remotion.mjs';
import {FILM, FILM_FPS} from '../src/scenes/film.js';
import {mulberry32} from '../src/kit/prng.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
if (args.has('help')) {
  console.log('usage: node scripts/check-determinism.mjs [--samples N] [--seed N] [--no-render] [--profile standard] [--report dir]');
  process.exit(0);
}
const SAMPLES = args.num('samples', 16);
const SEED = args.num('seed', 20261117);
const PROFILE = args.get('profile', 'standard');
const RENDER = !args.has('no-render');
const REPORTS = path.resolve(ROOT, args.get('report-dir', 'reports/F4'));
const log = (...a) => console.log(...a);

// ---------------------------------------------------------------- static scan
const SCAN_ROOT = path.join(ROOT, 'src', 'scenes');
const RULES = [
  {id: 'math-random', re: /Math\.random/, why: 'unseeded randomness'},
  {id: 'date', re: /\bDate\b/, why: 'wall clock'},
  {id: 'performance-now', re: /performance\s*\.\s*now/, why: 'wall clock'},
  {id: 'frame-count', re: /\bframeCount\b|\bframeCounter\b/, why: 'frame counter state'},
  {id: 'timers', re: /\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b/, why: 'time-driven scheduling'},
  {id: 'dom', re: /\bdocument\s*\.|\bwindow\s*\.|\bglobalThis\b/, why: 'DOM / global state'},
  {id: 'storage', re: /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/, why: 'persistent state'},
  {id: 'eval', re: /\beval\s*\(|\bnew\s+Function\s*\(/, why: 'dynamic code'},
  {id: 'top-level-let', re: /^(?:let|var)\s+[A-Za-z_$]/, why: 'module-level mutable binding'},
  {id: 'export-let', re: /^export\s+(?:let|var)\s+/, why: 'exported mutable binding'},
  {id: 'module-mutation', re: /^[A-Za-z_$][\w$]*\s*(?:\+\+|--|\+=|-=|\*=|\/=|=)(?!=)/, why: 'module-scope mutation'},
];

async function* walk(dir) {
  const entries = await fs.readdir(dir, {withFileTypes: true});
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.endsWith('.js')) yield full;
  }
}

const files = [];
for await (const file of walk(SCAN_ROOT)) files.push(file);
files.sort();

const offences = [];
const scanned = [];
for (const file of files) {
  // Blank out block comments (keeping newlines) so prose cannot trip the scan.
  const source = (await fs.readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, (block) =>
    block.replace(/[^\n]/g, ' '),
  );
  const lines = source.split(/\r?\n/);
  let counted = 0;
  lines.forEach((lineText, i) => {
    // Strip line comments for the structural rules so prose cannot trip them.
    const code = lineText.replace(/\/\/.*$/, '');
    for (const rule of RULES) {
      if (rule.re.test(code)) {
        offences.push({
          file: rel(ROOT, file),
          line: i + 1,
          rule: rule.id,
          why: rule.why,
          text: lineText.trim().slice(0, 160),
        });
        counted++;
      }
    }
  });
  scanned.push({file: rel(ROOT, file), lines: lines.length, offences: counted});
}
log('static scan: ' + files.length + ' files under src/scenes/**, ' + offences.length + ' offence(s)');

// Cross-check the drawn surface for stray non-deterministic call sites.
const CROSS_CHECKS = [
  {file: 'src/scenes/film.js', note: 'film entry'},
  {file: 'src/scenes/registry.js', note: 'scene registry'},
  {file: 'src/scenes/hud.js', note: 'diagnostic HUD'},
];
const crossFiles = [];
for (const item of CROSS_CHECKS) {
  const source = await fs.readFile(path.join(ROOT, item.file), 'utf8');
  crossFiles.push({
    file: item.file,
    note: item.note,
    bytes: source.length,
    hasDate: /\bDate\b/.test(source),
    hasRandom: /Math\.random/.test(source),
  });
}

// ---------------------------------------------------------------- render probes
const report = {
  kind: 'f4-determinism',
  at: new Date().toISOString(),
  cwd: ROOT,
  node: process.version,
  film: FILM,
  profile: PROFILE,
  seed: SEED,
  samples: SAMPLES,
  staticScan: {
    root: 'src/scenes/**',
    files: scanned,
    rules: RULES.map((r) => ({id: r.id, why: r.why, source: r.re.source})),
    offences,
    pass: offences.length === 0,
  },
  crossChecks: crossFiles,
};

/** Fixed interesting frames + seeded random frames, de-duplicated and sorted. */
export function probeFrames({samples, seed}) {
  const fixed = [0, 300, 780, 4140, 9660, 10619];
  const rnd = mulberry32(seed);
  const out = new Set(fixed.filter((f) => f >= 0 && f < FILM.durationInFrames));
  while (out.size < Math.max(samples, fixed.length)) {
    out.add(Math.floor(rnd() * FILM.durationInFrames));
  }
  return [...out].sort((a, b) => a - b);
}

const frames = probeFrames({samples: SAMPLES, seed: SEED});
// A deterministic shuffle (seeded Fisher-Yates) so pass 2 is reproducible.
const shuffled = (() => {
  const arr = [...frames];
  const rnd = mulberry32(SEED ^ 0x5f3759df);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
})();

if (RENDER) {
  const tmp = useProjectTmp(ROOT);
  const env = {TMP: tmp, TEMP: tmp, TMPDIR: tmp};
  const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'f4-bundle'), log});
  const inputProps = {showHud: true, profile: PROFILE};
  const base = await selectFilm({serveUrl, id: FILM.id, inputProps});

  const hashPass = async (label, order, concurrency) => {
    const map = new Map();
    const t0 = Date.now();
    await renderFrameBuffers({
      serveUrl,
      composition: base,
      inputProps,
      frames: order,
      concurrency,
      env,
      onBuffer: async (buffer, frame) => {
        map.set(frame, {hash: sha256(buffer), bytes: buffer.length});
      },
    });
    log('  pass ' + label + ': ' + map.size + ' frames in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's (concurrency ' + concurrency + ')');
    return map;
  };

  log('render probes: ' + frames.length + ' frames x 3 passes');
  const passA = await hashPass('A ascending/c3', frames, 3);
  const passB = await hashPass('B shuffled/c1', shuffled, 1);
  const passC = await hashPass('C ascending/c4', frames, 4);

  const rows = frames.map((frame) => {
    const a = passA.get(frame);
    const b = passB.get(frame);
    const c = passC.get(frame);
    const hashes = [a?.hash ?? null, b?.hash ?? null, c?.hash ?? null];
    return {
      frame,
      t: frame / FILM_FPS,
      bytes: a?.bytes ?? null,
      hashAscendingC3: hashes[0],
      hashShuffledC1: hashes[1],
      hashAscendingC4: hashes[2],
      equal: hashes[0] !== null && hashes[0] === hashes[1] && hashes[1] === hashes[2],
    };
  });
  const mismatches = rows.filter((r) => !r.equal);
  report.renderProbe = {
    fillmFrames: FILM.durationInFrames,
    probeFrames: frames,
    shuffledOrder: shuffled,
    passes: [
      {id: 'A', order: 'ascending', concurrency: 3},
      {id: 'B', order: 'shuffled', concurrency: 1},
      {id: 'C', order: 'ascending', concurrency: 4},
    ],
    rows,
    mismatches: mismatches.length,
    pass: mismatches.length === 0,
  };
  log('render probe: ' + (mismatches.length === 0 ? 'ALL IDENTICAL' : 'MISMATCH ' + mismatches.length) + ' across ' + rows.length + ' frames x 3 passes');
} else {
  report.renderProbe = {skipped: true, reason: '--no-render'};
}

report.pass = report.staticScan.pass && (report.renderProbe.skipped ? true : report.renderProbe.pass);
report.summary = {
  staticOffences: offences.length,
  scannedFiles: files.length,
  probeFrames: RENDER ? frames.length : 0,
  mismatches: report.renderProbe.skipped ? null : report.renderProbe.mismatches,
  pass: report.pass,
};
await fs.mkdir(REPORTS, {recursive: true});
const outFile = path.join(REPORTS, 'determinism.json');
await fs.writeFile(outFile, JSON.stringify(report, null, 2), 'utf8');
log('report ' + rel(ROOT, outFile));
log('RESULT ' + (report.pass ? 'PASS' : 'FAIL'));
if (!report.pass) process.exitCode = 1;
