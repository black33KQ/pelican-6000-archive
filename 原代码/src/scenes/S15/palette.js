// S15 palette + typography. Pure constants; no drawing here.
export const P = Object.freeze({
  // CRT glass (P1 phosphor)
  glassDeep: '#010402',
  glassLow: '#020806',
  glassMid: '#06170E',
  glassHigh: '#0A2116',
  glassHaze: 'rgba(82,220,140,0.055)',

  // electron beam
  trace: '#78FF9E',
  traceWarm: '#C6FF86',
  traceHot: '#F2FFE6',
  traceDim: '#3E9E66',
  traceFar: '#2C754B',
  traceGhost: '#57F08B',
  traceCool: '#7CFFC8',

  // graticule
  graticule: 'rgba(82,171,116,0.30)',
  graticuleMajor: 'rgba(101,199,137,0.44)',
  graticuleMinor: 'rgba(66,140,96,0.16)',
  graticuleText: 'rgba(133,223,164,0.55)',
  graticuleBase: 'rgba(150,255,180,0.85)',

  // metal chassis
  metalHi: '#6A7063',
  metalEdge: '#8E9586',
  metal: '#2B2E28',
  metalWarm: '#33352C',
  metalDark: '#121410',
  metalShadow: '#070806',
  metalLine: 'rgba(255,255,240,0.055)',
  metalLineDark: 'rgba(0,0,0,0.40)',

  // brass / bakelite / lamps
  brassHi: '#F0D79B',
  brass: '#C8A35B',
  brassMid: '#9B7C3E',
  brassDark: '#5E4A21',
  bakelite: '#171511',
  bakeliteMid: '#2E2A22',
  bakeliteHi: '#4A4436',
  lamp: '#FF6A3C',
  lampHot: '#FFD9A8',
  lampDark: '#5E1A0E',
  cream: '#F2E5BE',

  // room / hand
  handDark: '#171310',
  handMid: '#241C14',
  handWarm: '#D99A62',
  handGreen: '#7CFFAE',
  handShadow: 'rgba(0,0,0,0.55)',
  sleeve: '#14130F',
  sleeveHi: '#2A2820',
});

export const FONT_TITLE = '"SimSun", "宋体", "STSong", serif';
export const FONT_TECH = '"OCR A Extended", "Consolas", "Cascadia Mono", monospace';
export const FONT_MONO = '"Consolas", "Cascadia Mono", monospace';

export const SCREEN = Object.freeze({
  top: 96,
  bottom: 868,
  stripTop: 858,
  stripBottom: 1000,
  topBezel: 96,
  glassRadius: 30,
});
