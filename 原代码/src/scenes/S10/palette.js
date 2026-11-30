// S10 · 爪哇皮影戏 / Wayang Kulit — 色盘、几何、拍点、种子、字体。
//
// 纯常量 + 纯数学；不读时间、不读随机、不碰 DOM。
// 世界 slot 10，t = 77.0–85.0 s；1500×1000；GROUND_Y 840；PITCH 1510。
//
// 画面是"观众看幕布"：一块被 blencong 油灯从背后照亮的 kelir（棉布幕），
// 正中是 Gunungan（生命之树山徽），底部是一根横贯画面的 gedebog（香蕉木假茎）。
// 所有皮革傀儡都是半透明彩绘 + 镂空透光孔，不是纯黑剪影。

export const W = 1500;
export const H = 1000;
export const GROUND = 840;
export const CX = 750;
export const TAU = Math.PI * 2;

/** 画面上半部分的 blencong 油灯中心。 */
export const LAMP = Object.freeze({
  x: 750,
  y: 302,
  coreR: 86,
  glowR: 610,
  plaqueY: 168,
});

/** 灯匾的几何（相对 750, 168 的中心坐标）。 */
export const TITLE = Object.freeze({
  textZh: '爪哇皮影戏',
  textEn: 'Wayang Kulit',
  x: 750,
  y: 172,
  w: 300,
  h: 96,
  chainTop: 34,
  chainY: 112,
  size: 42,
  font: '"Noto Serif SC", "Source Han Serif SC", "STSong", serif',
  weight: 600,
});

/** Gunungan / Kayon：生命之树山徽。铰链在底座中线，两半向左右旋开。 */
export const PORTAL = Object.freeze({
  cx: 750,
  baseY: GROUND,
  topY: 370,
  halfW: 176,
  openStart: 2.6,
  openFull: 3.6,
  closeStart: 4.6,
  closeFull: 6.1,
  maxAngle: 0.34,
});

/** 香蕉木底座。顶缘就是 840 地线。 */
export const LOG = Object.freeze({
  top: GROUND,
  bottom: 992,
  batikTop: 966,
  batikBottom: 1000,
});

export const SEED = Object.freeze({
  cloth: 'S10/cloth/v1',
  weave: 'S10/weave/v1',
  fold: 'S10/fold/v1',
  patch: 'S10/patch/v1',
  pin: 'S10/pin/v1',
  fire: 'S10/fire/v1',
  smoke: 'S10/smoke/v1',
  plaque: 'S10/plaque/v1',
  portal: 'S10/gunungan/v1',
  leaf: 'S10/leaf/v1',
  log: 'S10/log/v1',
  fiber: 'S10/fiber/v1',
  eye: 'S10/eye/v1',
  batik: 'S10/batik/v1',
  rider: 'S10/rider/v1',
  hand: 'S10/hand/v1',
  dust: 'S10/dust/v1',
});

/** 油灯照透的旧棉布 + 半透明皮革。16 进制便于统一加透明度。 */
export const C = Object.freeze({
  clothHot: '#FFF3CE',
  clothLight: '#F6DCA4',
  clothMid: '#E5B166',
  clothDeep: '#C4863F',
  clothShade: '#8C5628',
  clothEdge: '#3A2314',

  leather0: '#1C0D07',
  leather1: '#29130A',
  leather2: '#3A1C0D',
  leather3: '#5A2A12',
  amber: '#C9762E',
  amberHot: '#E89A46',
  amberPale: '#F0C077',
  amberDeep: '#8F4A1C',

  gold: '#E3B765',
  goldPale: '#F4D48E',
  goldDeep: '#A8792F',

  verm: '#A83B28',
  vermLight: '#C2553A',
  vermDeep: '#722115',

  indigo: '#2E3B60',
  indigoLight: '#4A5C82',
  indigoDeep: '#1B2440',

  cream: '#FFEDC2',
  white: '#FFF8E2',

  rod: '#7A4E28',
  rodLight: '#B47C46',
  rodNode: '#4E2E16',

  batik: '#1B2136',
  batikDeep: '#10131F',
  batikGold: '#8A6A2E',

  olive: '#4B4822',
  oliveDeep: '#2C2A13',
  oliveLight: '#7C7638',

  shadow: '#150804',
  smoke: '#5A3A22',
});

/** 常见小工具（纯函数，无状态）。 */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep01 = (x) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const smoothRange = (x, a, b) => (b === a ? (x >= b ? 1 : 0) : smoothstep01((x - a) / (b - a)));
export const mod = (a, n) => ((a % n) + n) % n;

/** 0→1→0 的平滑钟形；a、b 为两个零点。 */
export function bump(x, a, b) {
  if (!(b > a)) return 0;
  const mid = (a + b) / 2;
  if (x <= a || x >= b) return 0;
  if (x < mid) return smoothstep01((x - a) / (mid - a));
  return smoothstep01((b - x) / (b - mid));
}

/** 把一个 #RRGGBB 变成 rgba()。 */
export function rgba(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

/** 两个 #RRGGBB 之间线性混色。 */
export function mix(a, b, t) {
  const u = clamp01(t);
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
  const r = Math.round(lerp(ch(pa, 0), ch(pb, 0), u));
  const g = Math.round(lerp(ch(pa, 2), ch(pb, 2), u));
  const bl = Math.round(lerp(ch(pa, 4), ch(pb, 4), u));
  return '#' + [r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('');
}
