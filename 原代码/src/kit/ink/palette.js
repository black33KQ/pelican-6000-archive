// F5 ink kit - traditional ink grades, mineral colours and colour maths.
//
// 五阶墨 (jiao / nong / zhong / dan / qing) are given as CSS hex values measured
// to read as ink-on-paper rather than pure #000: 焦墨 keeps a warm soot bias so a
// heavy stroke never looks like a vector outline.
//
// Every export is a frozen constant or a pure function.

/** 五阶墨: the classic five ink densities, darkest first. */
export const INK_FIVE = Object.freeze({
  jiao: Object.freeze({id: 'jiao', zh: '焦墨', en: 'scorched', hex: '#0A0807', density: 0.97}),
  nong: Object.freeze({id: 'nong', zh: '浓墨', en: 'dense', hex: '#17120F', density: 0.86}),
  zhong: Object.freeze({id: 'zhong', zh: '重墨', en: 'heavy', hex: '#2E251D', density: 0.70}),
  dan: Object.freeze({id: 'dan', zh: '淡墨', en: 'pale', hex: '#6B5C4A', density: 0.42}),
  qing: Object.freeze({id: 'qing', zh: '清墨', en: 'clear', hex: '#A89A85', density: 0.22}),
});

/** Darkest -> lightest. */
export const INK_ORDER = Object.freeze(['jiao', 'nong', 'zhong', 'dan', 'qing']);

/** Traditional mineral / vegetable colours used by the five inked sections. */
export const MINERAL = Object.freeze({
  zheshi: '#A85C33', // 赭石
  huaqing: '#2F5D6B', // 花青
  tenghuang: '#D2A02A', // 藤黄
  zhusha: '#B23327', // 朱砂
  shilv: '#4E7A63', // 石绿
  shiqing: '#3E5F7A', // 石青
  yanzhi: '#9C3457', // 胭脂
  baifen: '#F6F1E6', // 白粉
  jin: '#C8A24A', // 泥金
  luoqing: '#33465C', // 螺青
});

export const MINERAL_ZH = Object.freeze({
  zheshi: '赭石',
  huaqing: '花青',
  tenghuang: '藤黄',
  zhusha: '朱砂',
  shilv: '石绿',
  shiqing: '石青',
  yanzhi: '胭脂',
  baifen: '白粉',
  jin: '泥金',
  luoqing: '螺青',
});

/** Paper / silk / rubbing grounds. */
export const PAPER_TONES = Object.freeze({
  shengXuan: '#F4EEE0',
  shengXuanWarm: '#F0E6D2',
  shuXuan: '#EFE5CE',
  guJuan: '#DEC9A2',
  guJuanDeep: '#CFB68C',
  wuJin: '#151312',
  wuJinLight: '#211D1A',
  chanYi: '#4A453F',
});

/**
 * Resolve an ink grade.
 * @param {string|number} level 'jiao'|'nong'|'zhong'|'dan'|'qing', 0..4, or
 *   0..1 (0 = 焦墨, 1 = 清墨).
 * @param {number} [alpha]
 * @returns {string} rgba() string
 */
export function ink(level = 'zhong', alpha = 1) {
  let key = level;
  if (typeof level === 'number') {
    if (level >= 0 && level <= 1 && !Number.isInteger(level)) {
      // density 0..1 -> continuous ink ladder
      const idx = Math.max(0, Math.min(4, level * 4));
      const lo = Math.floor(idx);
      const hi = Math.min(4, lo + 1);
      const t = idx - lo;
      const a = INK_FIVE[INK_ORDER[lo]].hex;
      const b = INK_FIVE[INK_ORDER[hi]].hex;
      return withAlpha(mixHex(a, b, t), alpha);
    }
    key = INK_ORDER[Math.max(0, Math.min(4, Math.round(level)))];
  }
  const step = INK_FIVE[key] ?? INK_FIVE.zhong;
  return withAlpha(step.hex, alpha);
}

/** All five grades at one alpha - handy for wash ladders. */
export function inkLadder(alpha = 1) {
  const out = {};
  for (const key of INK_ORDER) out[key] = withAlpha(INK_FIVE[key].hex, alpha);
  return out;
}

// ---------------------------------------------------------------------------
// colour maths
// ---------------------------------------------------------------------------

const cache = new Map();

/** Parse #rgb / #rrggbb / rgb() / rgba() into [r,g,b,a]. Pure. */
export function parseColor(color) {
  if (Array.isArray(color)) return color;
  const key = String(color).trim();
  const hit = cache.get(key);
  if (hit) return hit;
  let out = [0, 0, 0, 1];
  if (key[0] === '#') {
    if (key.length === 4) {
      out = [
        parseInt(key[1] + key[1], 16),
        parseInt(key[2] + key[2], 16),
        parseInt(key[3] + key[3], 16),
        1,
      ];
    } else if (key.length >= 7) {
      out = [
        parseInt(key.slice(1, 3), 16),
        parseInt(key.slice(3, 5), 16),
        parseInt(key.slice(5, 7), 16),
        key.length >= 9 ? parseInt(key.slice(7, 9), 16) / 255 : 1,
      ];
    }
  } else {
    const m = key.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(',').map((s) => parseFloat(s));
      out = [parts[0] | 0, parts[1] | 0, parts[2] | 0, parts.length > 3 ? parts[3] : 1];
    }
  }
  cache.set(key, out);
  return out;
}

/** Add / replace alpha, keeping the colour space. */
export function withAlpha(color, alpha) {
  const [r, g, b, a] = parseColor(color);
  const out = Math.max(0, Math.min(1, alpha * (a === undefined ? 1 : a)));
  return 'rgba(' + r + ',' + g + ',' + b + ',' + Number(out.toFixed(4)) + ')';
}

/** Scale a colour's own alpha (multiplies, does not replace). */
export const fade = (color, k) => {
  const [r, g, b, a] = parseColor(color);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + Number((a * k).toFixed(4)) + ')';
};

/** Linear RGB mix; t=0 -> a, t=1 -> b. */
export function mixHex(a, b, t) {
  const [r1, g1, b1] = parseColor(a);
  const [r2, g2, b2] = parseColor(b);
  const k = Math.max(0, Math.min(1, t));
  return (
    'rgb(' +
    Math.round(r1 + (r2 - r1) * k) + ',' +
    Math.round(g1 + (g2 - g1) * k) + ',' +
    Math.round(b1 + (b2 - b1) * k) + ')'
  );
}

export const mix = mixHex;

/** amount > 0 lightens towards white, < 0 darkens towards black. */
export function shade(color, amount) {
  return amount >= 0 ? mixHex(color, '#FFFFFF', amount) : mixHex(color, '#000000', -amount);
}

/** Pull a colour towards a paper tone (used to bed ink into the ground). */
export const bed = (color, paper, amount) => mixHex(color, paper, amount);

/** Luminance 0..1. */
export function luma(color) {
  const [r, g, b] = parseColor(color);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Sample a stop list [{at, color}] at t. */
export function ramp(stops, t) {
  const k = Math.max(0, Math.min(1, t));
  if (k <= stops[0].at) return stops[0].color;
  for (let i = 1; i < stops.length; i++) {
    if (k <= stops[i].at) {
      const a = stops[i - 1];
      const b = stops[i];
      const span = b.at - a.at || 1;
      return mixHex(a.color, b.color, (k - a.at) / span);
    }
  }
  return stops[stops.length - 1].color;
}

/** Complementary ink for a ground: on black grounds "darker" reads as "inkier". */
export const contrastInk = (ground) => (luma(ground) < 0.4 ? '#F2EDE2' : INK_FIVE.jiao.hex);
