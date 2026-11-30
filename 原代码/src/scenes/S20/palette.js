// S20 palette and typography. A quiet graphite editor with two accents:
// film-gold for selection / playhead, mint for success / live links.
export const C = Object.freeze({
  void0: '#040609',
  void1: '#080B10',
  wall0: '#06090D',
  wall1: '#0A0E14',
  window0: '#0B1017',
  window1: '#080C11',
  chrome: '#0C1219',
  chromeHi: '#111A24',
  inset: '#090D13',
  inset2: '#070B10',
  border: '#1B2531',
  borderSoft: '#131B25',
  borderHi: '#2A3846',
  text: '#E9EEF3',
  textDim: '#8C99A6',
  title: '#F3F7FA',
  gold: '#C9A227',
  goldHi: '#E8C766',
  goldDim: '#6E5A1E',
  mint: '#7FE0C3',
  mintHi: '#BDF7E6',
  mintDim: '#2E6A5C',
  blue: '#8FB8E8',
  sand: '#D9BD86',
  coral: '#E08F7A',
  lilac: '#C3B4E8',
  punc: '#6C7A88',
  comment: '#4B5866',
  codeBg: '#0A0E14',
  gutterBg: '#090D12',
  selected: '#16303F',
  error: '#D8A24A',
  ok: '#7FE0C3',
});

export const CODE_COLORS = Object.freeze({
  kw: C.blue,
  var: '#A9C4D9',
  fn: C.mint,
  prop: '#9FB6C8',
  str: C.sand,
  num: C.lilac,
  punc: C.punc,
  comment: C.comment,
  op: '#93A2B1',
  mark: C.goldHi,
});

export const TITLE = '代码美学';

// Noto Sans SC is installed locally (SIL OFL 1.1); the fallbacks are system
// fonts used only if the installed family is unavailable.
export const TITLE_FONT = '600 30px "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif';

export const L = Object.freeze({
  W: 1500,
  H: 1000,
  winX: 46,
  winY: 46,
  winW: 1408,
  winH: 908,
  winR: 20,
  titleH: 64,
  activityW: 48,
  railX: 94,
  breadY: 112,
  codeY: 150,
  codeBottom: 470,
  gutterX: 94,
  gutterW: 56,
  codeX: 166,
  codeRight: 820,
  outlineX: 840,
  outlineW: 288,
  inspectX: 1140,
  inspectW: 140,
  miniX: 1300,
  miniW: 124,
  scrollX: 1436,
  previewY: 470,
  previewBottom: 920,
  ground: 840,
  statusY: 920,
  statusH: 34,
  lineH: 19.6,
  line0Y: 176,
  tokenH: 6.6,
  tabX: 180,
  tabW: 286,
  tabY: 62,
  tabH: 48,
});

export const withAlpha = (hex, a) => {
  const s = hex.replace('#', '');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
};

export function mix(a, b, t) {
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  const ar = parseInt(pa.slice(0, 2), 16);
  const ag = parseInt(pa.slice(2, 4), 16);
  const ab = parseInt(pa.slice(4, 6), 16);
  const br = parseInt(pb.slice(0, 2), 16);
  const bg = parseInt(pb.slice(2, 4), 16);
  const bb = parseInt(pb.slice(4, 6), 16);
  const u = Math.max(0, Math.min(1, t));
  const to = (v) => Math.round(v).toString(16).padStart(2, '0');
  return '#' + to(ar + (br - ar) * u) + to(ag + (bg - ag) * u) + to(ab + (bb - ab) * u);
}
