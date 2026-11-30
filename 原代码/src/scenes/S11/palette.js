// S11 · 浮世绘 / Ukiyo-e — palette, layout and fixed seeds.
//
// Every colour below is a flat woodblock ink/colour. No gradients are declared
// here: the only bokashi gradients live in land.js (sky / sea) and title.js
// (tanzaku wash), and even those are wiped-pigment bands, never screen glow.
//
// Layout numbers are panel-local units (1500 x 1000), +y down, GROUND_Y = 840.

export const C = Object.freeze({
  // Washi and print paper
  paper: '#EADDC4',
  paperL: '#F5ECD9',
  paperD: '#D6C3A3',
  paperStain: '#C4A77B',

  // Sumi keyblock
  ink: '#20242A',
  inkSoft: '#394148',
  inkFaint: '#5B6166',

  // Bero-ai (Prussian blue), ai (indigo)
  bero: '#1E4B72',
  beroD: '#153A58',
  beroL: '#5E85A3',
  beroPale: '#A7BDCE',
  ai: '#2C4A6B',
  aiD: '#20364C',
  aiL: '#456786',

  // Beni (safflower red), shu (vermilion)
  beni: '#B44A3D',
  beniD: '#8D312B',
  beniL: '#D58B74',
  rose: '#C97A66',
  shu: '#C74E37',
  shuD: '#9C3929',

  // Malachite / pine green
  mal: '#4F7058',
  malD: '#3B5644',
  malL: '#7D9368',
  grass: '#6E865C',
  grassD: '#536B48',
  grassL: '#93A477',

  // Straw, wood, stone
  straw: '#C6A05C',
  strawD: '#97703E',
  strawL: '#DCC18A',
  wood: '#8B5D3B',
  woodD: '#5B3C29',
  woodL: '#B07C50',
  stone: '#9A9484',
  stoneD: '#6F7C80',
  stoneL: '#C1BAAA',

  // Light
  cream: '#F2E8D2',
  white: '#FBF6E9',
  ochre: '#C89A4C',
  cloud: '#C8D0CC',
  cloudD: '#7E929C',
  moon: '#EBC9A0',

  // Sea
  seaFar: '#5C7F97',
  seaMid: '#3E657F',
  seaNear: '#2C5270',
  foam: '#EFEADB',
});

export const L = Object.freeze({
  w: 1500,
  h: 1000,
  horizon: 560,
  seaBottom: 742,
  bankTop: 742,
  ground: 840,

  bridge: Object.freeze({x0: 380, x1: 940, height: 24}),
  fuji: Object.freeze({cx: 470, peak: 350, base: 560, half: 232}),

  tanzaku: Object.freeze({x0: 1272, x1: 1352, y0: 100, y1: 360}),

  teahouse: Object.freeze({
    x0: 940,
    x1: 1260,
    floor: 786,
    eave: 650,
    ridge: 508,
    wallTop: 650,
  }),
  keeper: Object.freeze({x: 1015, base: 786, h: 122}),
  cat: Object.freeze({x: 1068, y: 780}),
  lantern: Object.freeze({x: 1238, y: 664}),

  travelers: Object.freeze([
    Object.freeze({x: 300, kind: 'a'}),
    Object.freeze({x: 344, kind: 'b'}),
    Object.freeze({x: 1280, kind: 'c'}),
  ]),
  dog: Object.freeze({x: 382}),
  milestone: Object.freeze({x: 230}),
  pines: Object.freeze({
    left: Object.freeze({x: 150, top: 330}),
    right: Object.freeze({x: 1320, top: 470}),
  }),
});

export const FONT = Object.freeze({
  // Noto Serif SC — SIL Open Font License 1.1, installed locally as
  // NotoSerifSC-VF.ttf. We only render with it on this machine; no font file is
  // copied into the project or redistributed.
  zh: '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif',
  sans: '"Noto Sans SC", "Microsoft YaHei", sans-serif',
});

export const TITLE = Object.freeze({
  text: '浮世绘',
  size: 46,
  weight: 600,
  color: C.ink,
  seal: C.shu,
});

export const SEED = Object.freeze({
  paper: 's11/paper/v1',
  paperOverlay: 's11/paper-overlay/v1',
  sky: 's11/sky/v1',
  cloud: 's11/cloud/v1',
  sea: 's11/sea/v1',
  shore: 's11/shore/v1',
  road: 's11/road/v1',
  rain: 's11/rain/v1',
  station: 's11/station/v1',
  traveler: 's11/traveler/v1',
  pine: 's11/pine/v1',
  rider: 's11/rider/v1',
  petals: 's11/petals/v1',
});

export default {C, L, FONT, TITLE, SEED};
