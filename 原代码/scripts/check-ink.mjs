// F5 ink-kit self check after the 3:2 / 1500x1000 baseline move.
//
// Verifies, with no browser:
//   1. paperSpec() defaults to PANEL_WIDTH x PANEL_HEIGHT (1500x1000);
//   2. every substrate preset builds a finite, deterministic op list;
//   3. a full 1500x1000 substrate replays without NaN / unbalanced save-restore;
//   4. all five reference compositions mount onto a 3:2 wide plate;
//   5. the legacy 1920x1080 five-grid sheet still composes (no regression).
//
// Usage: node scripts/check-ink.mjs
import {mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

import {PANEL_WIDTH, PANEL_HEIGHT} from '../src/kit/constants.js';
import {
  PAPER_IDS, paperSpec, paperOps, drawPaper, clearPaperCaches, paperCacheStats,
} from '../src/kit/ink/paper.js';
import {
  INK_PANEL_ORDER, WIDE_PANEL_W, WIDE_PANEL_H, WIDE_MOUNT_SCALE, WIDE_MOUNT_W,
  WIDE_MARGIN_X, WIDE_SHEET_W, WIDE_SHEET_H, drawInkWidePanel, drawInkSheet,
} from '../src/kit/ink/showcase.js';
import {makeMockCanvas} from './lib/mockCanvas.mjs';

const root = process.cwd();
const rows = [];
const add = (id, pass, detail, extra = {}) => {
  rows.push({id, pass, detail, ...extra});
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' · ' + detail);
};

const sha = (value) => createHash('sha256').update(value).digest('hex').slice(0, 16);

// 1 ---------------------------------------------------------------- defaults
{
  const spec = paperSpec('shengXuan');
  add(
    'INK-01',
    spec.width === PANEL_WIDTH && spec.height === PANEL_HEIGHT &&
      PANEL_WIDTH === 1500 && PANEL_HEIGHT === 1000,
    `default substrate ${spec.width}x${spec.height} == ${PANEL_WIDTH}x${PANEL_HEIGHT}`,
    {spec},
  );
}

// 2 ---------------------------------------------------------------- determinism
{
  clearPaperCaches();
  const perKind = {};
  let ok = true;
  for (const kind of PAPER_IDS) {
    const spec = paperSpec(kind, {width: PANEL_WIDTH, height: PANEL_HEIGHT, seed: 'ink-check-' + kind});
    const a = paperOps(spec);
    const h1 = sha(a.map((op) => JSON.stringify(op)).join('\n'));
    const b = paperOps(spec);
    const h2 = sha(b.map((op) => JSON.stringify(op)).join('\n'));
    const finite = a.every((op) => {
      if (op.t === 'grad') {
        return op.c.every(Number.isFinite) && op.x === op.x && op.stops.every((s) => Number.isFinite(s[0]));
      }
      return Object.values(op).every((v) => typeof v === 'number' ? Number.isFinite(v) : true);
    });
    perKind[kind] = {ops: a.length, hash: h1, deterministic: h1 === h2, finite};
    ok = ok && h1 === h2 && finite;
  }
  add('INK-02', ok, `5 substrates @1500x1000 · ops ` + Object.values(perKind).map((v) => v.ops).join(' / '), {perKind});
}

// 3 ---------------------------------------------------------------- replay
{
  const spec = paperSpec('guJuan', {width: PANEL_WIDTH, height: PANEL_HEIGHT, seed: 'ink-check-replay'});
  const mock = makeMockCanvas({width: PANEL_WIDTH, height: PANEL_HEIGHT});
  const mode = drawPaper(mock.ctx, spec, {x: 0, y: 0, w: PANEL_WIDTH, h: PANEL_HEIGHT});
  add(
    'INK-03',
    mode === 'ops' && mock.bad() === null && mock.balance() === 0 && mock.ops.length > 4000,
    `replay ${mode} · ${mock.ops.length} ops · depth ${mock.balance()} · ${mock.bad() ?? 'clean'}`,
    {mode, ops: mock.ops.length, bad: mock.bad(), depth: mock.balance()},
  );
}

// 4 ---------------------------------------------------------------- wide mount
{
  let ok = true;
  const perStyle = {};
  for (const style of INK_PANEL_ORDER) {
    const mock = makeMockCanvas({width: WIDE_PANEL_W, height: WIDE_PANEL_H});
    drawInkWidePanel(mock.ctx, style, {x: 0, y: 0, w: WIDE_PANEL_W, h: WIDE_PANEL_H}, {density: 1});
    const pass = mock.bad() === null && mock.balance() === 0 && mock.ops.length > 3000;
    perStyle[style] = {ops: mock.ops.length, bad: mock.bad(), depth: mock.balance()};
    ok = ok && pass;
  }
  add(
    'INK-04',
    ok,
    `5 wide mounts ${WIDE_PANEL_W}x${WIDE_PANEL_H} · scale ${WIDE_MOUNT_SCALE.toFixed(5)} · mount ${WIDE_MOUNT_W.toFixed(1)}px · margin ${WIDE_MARGIN_X.toFixed(1)}px`,
    {perStyle, geometry: {scale: WIDE_MOUNT_SCALE, mountW: WIDE_MOUNT_W, marginX: WIDE_MARGIN_X}},
  );
}

// 5 ---------------------------------------------------------------- legacy sheet
{
  const mock = makeMockCanvas({width: 1920, height: 1080});
  const box = drawInkSheet(mock.ctx, {density: 1});
  add(
    'INK-05',
    mock.bad() === null && mock.balance() === 0 && box.w === 1920 && box.h === 1080,
    `legacy five-grid ${box.w}x${box.h} · ${mock.ops.length} ops · ${mock.bad() ?? 'clean'}`,
    {box, ops: mock.ops.length, bad: mock.bad(), depth: mock.balance()},
  );
}

// 6 ---------------------------------------------------------------- wide sheet layout
{
  add(
    'INK-06',
    WIDE_SHEET_W === WIDE_PANEL_W * 2 && WIDE_SHEET_H === WIDE_PANEL_H * 3,
    `wide sheet layout ${WIDE_SHEET_W}x${WIDE_SHEET_H} (2x3 plates)`,
    {WIDE_SHEET_W, WIDE_SHEET_H},
  );
}

const passCount = rows.filter((r) => r.pass).length;
const total = rows.length;
const report = {
  generatedAt: new Date().toISOString(),
  baseline: '3:2 / 1500x1000 / 8s',
  pass: passCount === total,
  passCount,
  total,
  cache: paperCacheStats(),
  constants: {
    PANEL_WIDTH, PANEL_HEIGHT, WIDE_PANEL_W, WIDE_PANEL_H, WIDE_MOUNT_SCALE,
    WIDE_MOUNT_W, WIDE_MARGIN_X, WIDE_SHEET_W, WIDE_SHEET_H,
  },
  rows,
};
const reportDir = path.join(root, 'reports', 'F5');
await mkdir(reportDir, {recursive: true});
await writeFile(path.join(reportDir, 'ink-check.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${passCount}/${total} ink checks passed · reports/F5/ink-check.json`);
if (passCount !== total) process.exit(1);
