// Contact-sheet builder for the F4 evidence images (sharp + SVG overlay).
//
// Tiles are real rendered PNGs; every label / marker / border is vector text on
// top, so nothing is baked into the frames themselves.
import sharp from 'sharp';

export const FONT = Object.freeze({
  mono: 'Consolas, "Cascadia Mono", "DejaVu Sans Mono", monospace',
  cjk: '"Microsoft YaHei", "Noto Sans SC", sans-serif',
  display: '"Arial Black", Arial, sans-serif',
});

const escapeXml = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const text = (o) => ({kind: 'text', ...o});
export const rect = (o) => ({kind: 'rect', ...o});
export const line = (o) => ({kind: 'line', ...o});

function renderItem(it) {
  if (it.kind === 'text') {
    const family = it.family ?? FONT.mono;
    return (
      '<text x="' + it.x + '" y="' + it.y + '" font-family="' + escapeXml(family) + '" ' +
      'font-size="' + (it.size ?? 16) + '" fill="' + (it.fill ?? '#D8D2C4') + '" ' +
      'text-anchor="' + (it.anchor ?? 'start') + '" font-weight="' + (it.weight ?? 400) + '" ' +
      'opacity="' + (it.opacity ?? 1) + '"' +
      (it.letterSpacing ? ' letter-spacing="' + it.letterSpacing + '"' : '') +
      '>' + escapeXml(it.text) + '</text>'
    );
  }
  if (it.kind === 'rect') {
    return (
      '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" ' +
      'fill="' + (it.fill ?? 'none') + '" ' +
      (it.stroke ? 'stroke="' + it.stroke + '" stroke-width="' + (it.strokeWidth ?? 1) + '" ' : '') +
      'opacity="' + (it.opacity ?? 1) + '"' +
      (it.rx ? ' rx="' + it.rx + '"' : '') +
      '/>'
    );
  }
  if (it.kind === 'line') {
    return (
      '<line x1="' + it.x1 + '" y1="' + it.y1 + '" x2="' + it.x2 + '" y2="' + it.y2 + '" ' +
      'stroke="' + (it.stroke ?? '#C9A227') + '" stroke-width="' + (it.strokeWidth ?? 1) + '" ' +
      (it.dash ? 'stroke-dasharray="' + it.dash + '" ' : '') +
      'opacity="' + (it.opacity ?? 1) + '"/>'
    );
  }
  if (it.kind === 'circle') {
    return (
      '<circle cx="' + it.x + '" cy="' + it.y + '" r="' + it.r + '" fill="' + (it.fill ?? 'none') + '" ' +
      (it.stroke ? 'stroke="' + it.stroke + '" stroke-width="' + (it.strokeWidth ?? 1) + '" ' : '') +
      'opacity="' + (it.opacity ?? 1) + '"/>'
    );
  }
  return '';
}

export function svgLayer({width, height, items = []}) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
    items.map(renderItem).join('') +
    '</svg>'
  );
}

/**
 * Compose tiles + vector overlays into one PNG.
 * tiles: [{input, left, top, width, height, fit}]
 */
export async function composeSheet({
  width,
  height,
  background = '#0B0C0E',
  tiles = [],
  items = [],
  out,
  compressionLevel = 9,
}) {
  const composites = [];
  for (const tile of tiles) {
    let img = sharp(tile.input);
    if (tile.width && tile.height) {
      img = img.resize(tile.width, tile.height, {fit: tile.fit ?? 'fill', kernel: 'lanczos3'});
    }
    const buf = await img.png().toBuffer();
    composites.push({input: buf, left: Math.round(tile.left ?? 0), top: Math.round(tile.top ?? 0)});
  }
  if (items.length) {
    composites.push({input: Buffer.from(svgLayer({width, height, items})), left: 0, top: 0});
  }
  await sharp({create: {width, height, channels: 3, background}})
    .composite(composites)
    .png({compressionLevel})
    .toFile(out);
  const meta = await sharp(out).metadata();
  return {file: out, width: meta.width, height: meta.height, bytes: meta.size ?? null};
}

export default composeSheet;
