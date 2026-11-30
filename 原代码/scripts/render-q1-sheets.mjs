#!/usr/bin/env node
// Generate Q1 visual QA contact sheets:
//   - output/previews/Q1/all-20-era-texts.png (5x4 overview of S01..S20 at freezeLocalT, 1080p stills)
//   - output/previews/Q1/all-21-crossings.png (alias copy of F4-all-21-crossings.png)
import path from 'node:path';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {bundleFilm, ensureDirs, rel, renderFrameBuffers, selectFilm, useProjectTmp} from './lib/remotion.mjs';
import {composeSheet, FONT, rect, text} from './lib/sheet.mjs';
import {FILM} from '../src/scenes/film.js';
import {SCENE_TABLE} from '../src/scenes/registry.js';
import {tCross} from '../src/beat/timeline.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = path.join(ROOT, 'output', 'previews', 'Q1');
const ERA_DIR = path.join(OUT, 'era-keyframes');
const REPORT_JSON = path.join(ROOT, 'reports', 'Q1', 'era-texts.json');
const tmp = useProjectTmp(ROOT);
await ensureDirs([OUT, ERA_DIR, path.dirname(REPORT_JSON)]);

const sections = [];
for (let slot = 1; slot <= 20; slot++) {
  const s = SCENE_TABLE[slot];
  const t = tCross(slot) + (s.freezeLocalT ?? 4);
  const frame = Math.round(t * FILM.fps);
  sections.push({
    slot,
    id: s.id,
    titleZh: s.titleZh,
    eraText: s.eraText,
    t,
    frame,
  });
}

const serveUrl = await bundleFilm({root: ROOT, outDir: path.join(tmp, 'q1-sheets-bundle'), log: console.log});
const inputProps = {showHud: false, profile: 'standard'};
const comp = await selectFilm({serveUrl, id: FILM.id, inputProps});

const buffers = new Map();
await renderFrameBuffers({
  serveUrl,
  composition: comp,
  inputProps,
  frames: sections.map((s) => s.frame),
  concurrency: 2,
  env: {TMP: tmp, TEMP: tmp, TMPDIR: tmp},
  onBuffer: async (buf, frame) => {
    buffers.set(frame, buf);
  },
});

const cols = 5;
const rows = 4;
const cellW = 368;
const cellH = Math.round((cellW * 9) / 16);
const gap = 8;
const headerH = 92;
const labelH = 38;
const margin = Math.max(12, Math.floor((1920 - cols * cellW - (cols - 1) * gap) / 2));
const sheetW = margin * 2 + cols * cellW + (cols - 1) * gap;
const sheetH = headerH + rows * (cellH + labelH) + (rows - 1) * gap + 18;

const items = [
  text({x: margin, y: 36, text: 'Q1 · 20 块时代文字融入与 1080p 关键帧拼图 / ALL 20 ERA PANELS', size: 24, weight: 700, fill: '#FFD166', family: FONT.cjk}),
  text({x: margin, y: 64, text: 'S01–S20 at freezeLocalT = 4.000 s · --no-hud · real 1920×1080 Chromium stills', size: 13, fill: '#D8D2C4'}),
];
const tiles = [];

for (let i = 0; i < sections.length; i++) {
  const s = sections[i];
  const buf = buffers.get(s.frame);
  if (!buf) throw new Error('missing frame ' + s.frame);
  const stillFile = path.join(ERA_DIR, `${s.id}-t${s.t.toFixed(3)}.png`);
  await fs.writeFile(stillFile, buf);
  s.file = rel(ROOT, stillFile);
  s.bytes = buf.length;

  const col = i % cols;
  const row = Math.floor(i / cols);
  const left = margin + col * (cellW + gap);
  const top = headerH + row * (cellH + labelH + gap);
  tiles.push({input: buf, left, top, width: cellW, height: cellH});
  items.push(rect({x: left, y: top, w: cellW, h: cellH, stroke: '#2A2D34', strokeWidth: 1}));
  items.push(text({x: left + 4, y: top + cellH + 16, text: `${s.id} ${s.titleZh}`, size: 13, weight: 700, fill: '#FFD166', family: FONT.cjk}));
  items.push(text({x: left + 4, y: top + cellH + 31, text: `t=${s.t.toFixed(1)}s · ${s.eraText}`, size: 10, fill: '#8E8778', family: FONT.cjk}));
}

const outSheet = path.join(OUT, 'all-20-era-texts.png');
await composeSheet({width: sheetW, height: sheetH, tiles, items, out: outSheet});

const f4Cross = path.join(OUT, 'F4-all-21-crossings.png');
const q1Cross = path.join(OUT, 'all-21-crossings.png');
if (fss.existsSync(f4Cross)) {
  await fs.copyFile(f4Cross, q1Cross);
}

await fs.writeFile(REPORT_JSON, JSON.stringify({kind: 'q1-era-texts', at: new Date().toISOString(), sheet: rel(ROOT, outSheet), sections}, null, 2), 'utf8');
console.log('Generated', rel(ROOT, outSheet), 'and', rel(ROOT, q1Cross));
