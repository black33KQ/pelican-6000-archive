// S14 · 诺斯费拉图 / Nosferatu — palette, layout constants, typography.
//
// One cold silver-blue nitrate tint with a single warm candle. Every scene module
// in this film keeps its own palette file; no shared palette is imported so this
// section can be changed without touching another era.
export const C = Object.freeze({
  ink: '#04070A',
  black: '#05080C',
  navy: '#081018',
  slate: '#101A22',
  slate2: '#18242D',
  stoneDark: '#1F2C35',
  stone: '#2C3B45',
  stoneMid: '#3C4C56',
  stoneLight: '#55676F',
  stoneLit: '#6E818A',
  pale: '#93A5AA',
  bone: '#C9D8D8',
  moon: '#E7F2F0',
  cold: '#9CC9C4',
  amber: '#C99A5B',
  amberHot: '#F0C98A',
  shadow: '#030507',
  wallTop: '#070C11',
  wallMid: '#18242C',
  wallLow: '#0A1116',
  glassTop: '#98ADB0',
  glassLow: '#3E4F57',
  plaque: '#7E8F93',
  plaqueHi: '#AFC0C2',
  plaqueLow: '#4A5A62',
  plaqueText: '#11181C',
  iron: '#0C1318',
  ironHi: '#6A7C84',
});

/** Panel-space rectangle of the carved dedication tablet on the right wall. */
export const PLAQUE = Object.freeze({
  left: 1080,
  right: 1356,
  top: 170,
  bottom: 330,
  apexX: 1218,
  apexY: 138,
  innerLeft: 1096,
  innerRight: 1340,
  innerTop: 188,
  innerBottom: 314,
  titleX: 1218,
  titleY: 277,
  yearX: 1218,
  yearY: 310,
  titleSize: 45,
  yearSize: 18,
});

export const TITLE_ZH = '诺斯费拉图';
export const YEAR_ZH = '一九二二';

/** Font stack: Noto Serif SC (OFL 1.1, installed at C:/Windows/Fonts/NotoSerifSC-VF.ttf). */
export const FONT_TITLE = '600 ' + PLAQUE.titleSize + 'px "Noto Serif SC", "Source Han Serif SC", STSong, serif';
export const FONT_YEAR = '500 ' + PLAQUE.yearSize + 'px "Noto Serif SC", "Source Han Serif SC", STSong, serif';

export const WARP = Object.freeze({start: 340, end: 1160, height: 56});
export const CAMERA_BUMP = Object.freeze({zoom: 0.025, offsetX: -12, offsetY: -7});
export const BAR2_FACTOR = 0.92;
export const ART_VERSION = 's14-nosferatu-shadow-v2-t1415';
