#!/usr/bin/env node
// scripts/make-title-compare.mjs - before/after contact sheet for the title redo.
//
//   node scripts/make-title-compare.mjs
//
// Reads  output/previews/before/S01-before-1080p.png   (v1.1 title card, no HUD)
//        output/previews/F4/S01-keyframe-1080p.png      (v1.2 render, --no-hud)
// Writes output/previews/title-redo-compare.png
//
// Section A: whole frames, before | after, same t (the section freeze frame).
// Section B: 2x crops of the title area with the SAME crop box on both sides,
//            except S19 where the label moved from a sticker to the caption row,
//            so the after crop points at the caption and says so in the label.
import path from 'node:path';
import fss from 'node:fs';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {composeSheet, FONT, text, rect} from './lib/sheet.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const BEFORE = path.join(ROOT, 'output', 'previews', 'before');
const AFTER = path.join(ROOT, 'output', 'previews', 'F4');
const OUT = path.join(ROOT, 'output', 'previews', 'title-redo-compare.png');

const W = 1920;
const PAD = 24;
const TILE_W = 924;
const TILE_H = Math.round((TILE_W * 9) / 16); // 520
const CROP_W = 640;
const CROP_H = 320;
const CROP_SCALE = 1.35;
const ZOOM_W = Math.round(CROP_W * CROP_SCALE);
const ZOOM_H = Math.round(CROP_H * CROP_SCALE);

const ROWS = [
  {
    id: 'S01',
    title: '撒哈拉岩画',
    t: 't = 8.000 s',
    before: '旧：磨平石面 + 双框 + 中/英/年代/图版号',
    after: '新：五个赭石字直接写在空岩面（无框）',
    crop: {left: 540, top: 70, width: CROP_W, height: CROP_H},
    afterNote: '同一裁切框',
  },
  {
    id: 'S05',
    title: '宋代山水',
    t: 't = 32.000 s',
    before: '旧：挖嵌诗塘（绢边 + 泥金框）+ 英文/年代',
    after: '新：绢上竖排小楷 + 极小朱文印',
    crop: {left: 540, top: 60, width: CROP_W, height: CROP_H},
    afterNote: '同一裁切框',
  },
  {
    id: 'S19',
    title: '竖屏短视频',
    t: 't = 116.000 s',
    before: '旧：倾斜奶油便利贴 + 手机小图 + 英文/年代/SLOT',
    after: '新：App 底部话题标签行 #竖屏短视频（9:16 画面通透）',
    crop: {left: 545, top: 140, width: CROP_W, height: CROP_H},
    afterCrop: {left: 700, top: 760, width: CROP_W, height: CROP_H},
    afterNote: '右图裁切框移到画面底部文案区',
  },
];

function need(file) {
  if (!fss.existsSync(file)) throw new Error('missing input: ' + path.relative(ROOT, file));
  return file;
}

const tiles = [];
const items = [];

// ---------------------------------------------------------------- header
items.push(text({x: PAD, y: 42, text: '取消固定字框 · S01 / S05 / S19 时代文字重做（前 → 后）', size: 27, weight: 700, family: FONT.cjk, fill: '#F2EAD8'}));
items.push(text({x: PAD, y: 70, text: '项目 20261121-dsh-wb-title-redo · 2026-11-21 · 左：重做前（v1.1 固定字框）· 右：重做后（v1.2 自然融入）· 均为 1920×1080 无 HUD 实拍', size: 14, family: FONT.cjk, fill: '#9C9482'}));
items.push(rect({x: PAD, y: 82, w: W - PAD * 2, h: 1, fill: '#3A3730'}));

let y = 108;
items.push(text({x: PAD, y: y + 14, text: 'A · 整帧对比（同一时刻，无 HUD）', size: 17, weight: 700, family: FONT.cjk, fill: '#C9A227'}));
y += 26;

for (const row of ROWS) {
  items.push(text({x: PAD, y: y + 20, text: row.id + ' · ' + row.title + ' — ' + row.t, size: 16, weight: 700, family: FONT.cjk, fill: '#E8E2D4'}));
  items.push(text({x: PAD + 300, y: y + 20, text: row.before, size: 13, family: FONT.cjk, fill: '#B5624E'}));
  items.push(text({x: PAD + 300 + 640, y: y + 20, text: row.after, size: 13, family: FONT.cjk, fill: '#6FA98E'}));
  y += 30;
  const before = need(path.join(BEFORE, row.id + '-before-1080p.png'));
  const after = need(path.join(AFTER, row.id + '-keyframe-1080p.png'));
  tiles.push({input: before, left: PAD, top: y, width: TILE_W, height: TILE_H});
  tiles.push({input: after, left: PAD + TILE_W + 12, top: y, width: TILE_W, height: TILE_H});
  items.push(rect({x: PAD, y, w: TILE_W, h: TILE_H, stroke: '#5A4034', strokeWidth: 2}));
  items.push(rect({x: PAD + TILE_W + 12, y, w: TILE_W, h: TILE_H, stroke: '#3F5A4A', strokeWidth: 2}));
  y += TILE_H + 18;
}

y += 14;
items.push(text({x: PAD, y: y + 14, text: 'B · 时代文字 2× 放大（同一裁切框；S19 的标识从左上角挪到底部文案区，右图已注明）', size: 17, weight: 700, family: FONT.cjk, fill: '#C9A227'}));
y += 26;

for (const row of ROWS) {
  items.push(text({x: PAD, y: y + 18, text: row.id + ' · ' + row.title + ' — ' + row.afterNote, size: 15, weight: 700, family: FONT.cjk, fill: '#E8E2D4'}));
  y += 26;
  const beforeFile = need(path.join(BEFORE, row.id + '-before-1080p.png'));
  const afterFile = need(path.join(AFTER, row.id + '-keyframe-1080p.png'));
  const bCrop = await sharp(beforeFile).extract(row.crop).resize(ZOOM_W, ZOOM_H, {kernel: 'lanczos3'}).png().toBuffer();
  const aCrop = await sharp(afterFile).extract(row.afterCrop ?? row.crop).resize(ZOOM_W, ZOOM_H, {kernel: 'lanczos3'}).png().toBuffer();
  tiles.push({input: bCrop, left: PAD, top: y});
  tiles.push({input: aCrop, left: PAD + ZOOM_W + 12, top: y});
  items.push(rect({x: PAD, y, w: ZOOM_W, h: ZOOM_H, stroke: '#5A4034', strokeWidth: 2}));
  items.push(rect({x: PAD + ZOOM_W + 12, y, w: ZOOM_W, h: ZOOM_H, stroke: '#3F5A4A', strokeWidth: 2}));
  y += ZOOM_H + 16;
}

y += 20;
items.push(rect({x: PAD, y, w: W - PAD * 2, h: 1, fill: '#3A3730'}));
items.push(text({x: PAD, y: y + 18, text: '结论：三块画面的矩形字框、英文副标题、年代堆栈、SLOT / 图版号、地点副标全部消失；每块只剩一个最短中文名，长在该时代的介质里（岩面颜料 / 绢上题跋 / App 话题标签）。', size: 13, family: FONT.cjk, fill: '#9C9482'}));
y += 34;

const height = y + 12;
const meta = await composeSheet({width: W, height, tiles, items, out: OUT, background: '#0B0C0E'});
console.log('title compare sheet ' + path.relative(ROOT, OUT).replaceAll('\\', '/') + ' · ' + meta.width + 'x' + meta.height);
