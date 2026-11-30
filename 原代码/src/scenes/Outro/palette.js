// Outro · 尾声 · 二十份答卷 — palette, typography and the frozen room layout.
// Panel 21 is 1500 units wide in the frozen contract but the stage lets this
// section declare panelWidth 2600 (see src/world/stageRenderer.js), because the
// rider covers 2265 units between 165 and 177 s.
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';

export const C = Object.freeze({
  // Museum wall
  wall: '#1D2A24',
  wallMid: '#23332B',
  wallDeep: '#121C18',
  wallTop: '#0A100E',
  wallWarm: '#2C3D33',
  wainscot: '#2A211A',
  wainscotHi: '#3A2C20',
  wainscotDeep: '#17110D',

  // Brass / gilt (the film-wide accent)
  gold: '#C9A227',
  goldHi: '#E8C766',
  goldPale: '#F4E3B2',
  goldDeep: '#8A6B2A',
  goldShadow: '#5C4517',

  // Picture frames
  frameWood: '#3A2C18',
  frameGold: '#B08A4A',
  frameGoldHi: '#E3C77E',
  frameGoldDeep: '#6E5520',
  mat: '#E9DFC8',
  matShade: '#CDBFA3',
  matDeep: '#A99877',

  // Ink / interior
  ink: '#141712',
  inkSoft: '#2B2E26',
  velvet: '#18322A',
  velvetDeep: '#0E211C',
  velvetHi: '#2A5648',
  desk: '#2C2118',
  deskHi: '#4A3624',
  deskDeep: '#171009',
  card: '#F1E6CF',
  cardInk: '#1A1712',
  cardRule: '#B9A27A',

  // Floor
  floor: '#141715',
  floorHi: '#232A25',
  floorDeep: '#080A09',
  floorGlow: '#3A2E1C',

  // Rider
  ivory: '#F4E8D2',
  ivoryHi: '#FFF9EC',
  ivoryShade: '#DDC8A8',
  ivoryDeep: '#B79C77',
  inkLine: '#1E1915',
  inkSoftLine: '#3B3128',
  bill: '#E0A152',
  billHi: '#F6C877',
  billDeep: '#A96A26',
  hook: '#7A4A20',
  pouch: '#DF8A6D',
  pouchHi: '#F5B393',
  pouchDeep: '#B25A47',
  leg: '#C98C55',
  legFar: '#9A6A40',
  claw: '#3A2E27',
  eye: '#14110D',
  iris: '#E7B24A',
  glint: '#FFFFFF',
  tyre: '#1B1A18',
  tyreHi: '#46423A',
  rim: '#B08A4A',
  rimHi: '#F0D9A6',
  steel: '#4A3B2A',
  steelHi: '#7C6447',
  brass: '#C9A227',

  // Type
  type: '#F1E5CC',
  typeDim: '#B7A98D',
  sub: '#F4ECDC',
  subKey: '#E8C766',

  // Light
  warm: '#FFE9C4',
  flash: '#FFF6E2',
});

export const F = Object.freeze({
  serif: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", SimSun, serif',
  sans: '"Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
  mono: 'Consolas, "Cascadia Mono", monospace',
});

/**
 * Frozen room geometry, in panel-local units.
 * 20 works: 6 columns x 222 on rows 1-2, 6 frames on row 3; the 7th column's
 * bottom cell is the press bay (the 21st exhibit) instead of a framed artwork.
 */
export const L = Object.freeze({
  panelW: 2600,
  panelH: PANEL_HEIGHT,
  baseW: PANEL_WIDTH,
  groundY: GROUND_Y,

  wallX: 40,
  wallRight: 1744,
  wallTop: 92,
  wallBottom: 560,
  wallCenter: 892,

  cols: 6,
  colW: 222,
  gapX: 12,
  rows: 3,
  rowH: 148,
  gapY: 12,
  rowY0: 92,

  col7X: 1483,
  col7W: 222,

  bayX: 1444,
  bayW: 300,
  bayTop: 412,
  bayLintel: 444,
  bayBottom: 840,

  titleX: 892,
  titleY: 58,
  titleSize: 32,

  innerW: 195,
  innerH: 130,

  snapshotW: 480,
  snapshotH: 320,

  benchX: 560,
  benchW: 340,
  benchY: 776,

  doorX: 2020,
  doorW: 200,
  doorTop: 340,
  lampX: 1930,
  plantX: 1850,

  subtitleY: 955,
});

/** The 20 framed slots, in reading order: rows 1-2 have 7, row 3 has 6. */
export const WALL_FRAMES = Object.freeze(
  (() => {
    const out = [];
    let slot = 1;
    for (let row = 0; row < L.rows; row++) {
      const cols = row < 2 ? 7 : 6;
      const y = L.rowY0 + row * (L.rowH + L.gapY);
      for (let col = 0; col < cols; col++) {
        const x = col === 6 ? L.col7X : L.wallX + col * (L.colW + L.gapX);
        out.push(
          Object.freeze({
            slot,
            row,
            col,
            x,
            y,
            w: L.colW,
            h: L.rowH,
            innerX: x + (L.colW - L.innerW) / 2,
            innerY: y + (L.rowH - L.innerH) / 2,
            number: String(slot).padStart(2, '0'),
          }),
        );
        slot++;
      }
    }
    return out;
  })(),
);

export const BAY = Object.freeze({
  x: L.bayX,
  y: L.bayTop,
  w: L.bayW,
  h: L.bayBottom - L.bayTop,
  cx: L.bayX + L.bayW / 2,
  lintelY: L.bayLintel,
  openingY: L.bayLintel,
  openingH: L.bayBottom - L.bayLintel,
  chairX: L.bayX + L.bayW / 2,
  chairBackTop: 558,
  chairBackBottom: 742,
  chairHalfW: 56,
  deskY: 700,
  deskH: 140,
  deskX: L.bayX + 16,
  deskW: L.bayW - 32,
  cardY: 670,
  cardH: 28,
  cardW: 116,
});

/**
 * Deterministic paper/accent tints for the Node-mock fallback cards. They are
 * never used when the real S01-S20 snapshots exist (real Chromium render).
 */
export const FALLBACK_PALETTES = Object.freeze([
  {paper: '#C89A62', ink: '#3A2114', accent: '#8A4B2A'},
  {paper: '#D8C29A', ink: '#2F2A1C', accent: '#B07A2C'},
  {paper: '#C9BBA2', ink: '#26221C', accent: '#7A6A50'},
  {paper: '#EFE4D0', ink: '#2A241C', accent: '#9A7C4A'},
  {paper: '#DCD6C4', ink: '#2B2E2A', accent: '#6E7A66'},
  {paper: '#E8DCC0', ink: '#33291C', accent: '#9C7A3A'},
  {paper: '#D9C48C', ink: '#3A2A14', accent: '#8A3A22'},
  {paper: '#E2D2B0', ink: '#2E2418', accent: '#A06A3A'},
  {paper: '#EDE7D6', ink: '#24211A', accent: '#5A5A4A'},
  {paper: '#3A2A18', ink: '#120C08', accent: '#C08A3A'},
  {paper: '#E6DCC2', ink: '#262A30', accent: '#3A5A7A'},
  {paper: '#2A3446', ink: '#0E1218', accent: '#D8B44A'},
  {paper: '#D8C8A8', ink: '#3A2418', accent: '#A04A2A'},
  {paper: '#101418', ink: '#06080A', accent: '#8A9AA0'},
  {paper: '#1A241E', ink: '#0A0F0C', accent: '#4AD0A0'},
  {paper: '#E4D8B8', ink: '#2A2418', accent: '#B04A6A'},
  {paper: '#141A22', ink: '#070A0E', accent: '#6A9AC0'},
  {paper: '#2A1830', ink: '#120A16', accent: '#E050A0'},
  {paper: '#E8E0D0', ink: '#20242A', accent: '#D05A7A'},
  {paper: '#121A20', ink: '#070B0F', accent: '#7FE0C3'},
]);

/** Slot 1..20 -> the framed cell; slot 21 -> the bay. */
export function cellForSlot(slot) {
  if (slot >= 1 && slot <= 20) return WALL_FRAMES[slot - 1];
  if (slot === 21) return BAY;
  return null;
}
