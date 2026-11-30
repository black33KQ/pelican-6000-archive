// F2 pelican-on-bicycle rig: frozen geometry proportions.
// All lengths are rig-local panel units (1 unit ~ 5.7 mm, see brief/rig-design.md).
// Origin = midpoint of the two tyre contact points, +x forward, +y down, ground y = 0.
// Do not put drawing code here: this file is shared by the solver and the style layers.

export const RIG_ID = 'pelican-bike-v2';
export const RIG_VERSION = 2;

// ---------------------------------------------------------------------------
// Bike
// ---------------------------------------------------------------------------
export const BIKE = Object.freeze({
  wheelR: 60,           // outer tyre radius (contact point at y = 0)
  tyreW: 7.4,           // tyre stroke width
  rimR: 52.5,
  hubR: 4.6,
  spokes: 16,
  wheelbase: 184,
  rearHub: {x: -92, y: -60},
  frontHub: {x: 92, y: -60},

  bb: {x: -22, y: -52}, // bottom bracket
  crankR: 30,           // crank arm length
  chainringR: 17,
  chainringTeeth: 22,
  cogR: 7,
  cogTeeth: 9,

  seatCluster: {x: -52, y: -150},
  saddleRear: {x: -70, y: -164},
  saddleNose: {x: -30, y: -158},
  saddleTopY: -166,     // belly rests here

  headTubeBottom: {x: 54, y: -118},
  headTubeTop: {x: 36, y: -152},
  stemClamp: {x: 52, y: -176},
  barApex: {x: 82, y: -190},
  grip: {x: 74, y: -197},        // where the near wing closes on the bar
  gripEnd: {x: 95, y: -205},     // bar tip, just past the wing so the grip reads
  gripFar: {x: 70, y: -192},     // far side grip, small parallax only

  pedal: {halfLen: 13, thickness: 5, topOffset: -2.5},

  tube: {
    main: 6.2,
    rear: 4.4,
    fork: 5.0,
    head: 7.0,
    stem: 5.0,
    bar: 4.6,
    chain: 1.7,
  },
});

// ---------------------------------------------------------------------------
// Pelican body / head
// ---------------------------------------------------------------------------
export const PELICAN = Object.freeze({
  hip: {x: -38, y: -180},
  shoulder: {x: 20, y: -250},   // torso axis end (contract §6.2 torso)
  torsoWidth: 78,

  neckBase: {x: 24, y: -234},
  neckCtrl1: {x: 64, y: -266},
  neckCtrl2: {x: 32, y: -300},
  neckTop: {x: 56, y: -322},
  neckW0: 25,
  neckW1: 14,

  head: {x: 70, y: -334, r: 23},
  headAngle: -0.16,             // head pitch (rad), negative = beak up

  beakBaseOffset: {x: 14, y: 1.5},
  beakLength: 76,
  beakAngle: (6 * Math.PI) / 180,   // screen-positive = bill points slightly down
  beakHook: 7.5,
  beakBaseHalf: 6.0,
  beakTipHalf: 2.2,
  pouchDepth: 42,
  pouchTipX: 0.965,             // pouch meets the bill at 96.5% of its length

  crestRoot: {x: 60, y: -352},
  crestCount: 4,

  eye: {x: 80, y: -342, r: 4.6},

  tailRoot: {x: -72, y: -208},
  tailCount: 5,
  tailLen: 52,

  // Body silhouette anchors (closed Catmull-Rom), rig local. Plump, upright,
  // chest forward and high, rump low and round: the pelican "sits" the bike.
  bodyOutline: [
    {x: -78, y: -204},
    {x: -58, y: -226},
    {x: -28, y: -244},
    {x: 2, y: -253},
    {x: 26, y: -254},
    {x: 44, y: -246},
    {x: 55, y: -230},
    {x: 57, y: -212},
    {x: 47, y: -194},
    {x: 26, y: -181},
    {x: -8, y: -172},
    {x: -42, y: -172},
    {x: -64, y: -182},
    {x: -76, y: -192},
  ],

  // Near wing: shoulder -> elbow -> wrist -> grip. Two-bone IK with a forward
  // elbow (a folded wing reaching the bar), so it never reads as a human arm.
  wing: {
    shoulder: {x: 26, y: -238},
    upper: 36,
    fore: 34,
    wrist: {x: 68, y: -190},
    grip: {x: 74, y: -197},
    elbowSide: -1,         // -1 = elbow forward/up of the shoulder->wrist chord
    primaries: 5,
    wShoulder: 16.5,
    wElbow: 9.5,
    wWrist: 6.2,
    // Wing silhouette (flipper): root at the shoulder, tip closing on the grip.
    shape: [
      {x: 6, y: -250},
      {x: -10, y: -234},
      {x: 18, y: -221},
      {x: 44, y: -209},
      {x: 64, y: -203},
      {x: 75, y: -194},
      {x: 85, y: -197},
      {x: 80, y: -211},
      {x: 62, y: -227},
      {x: 40, y: -245},
      {x: 20, y: -255},
    ],
  },
  wingFar: {
    shoulder: {x: 21, y: -235},
    upper: 34,
    fore: 32,
    wrist: {x: 65, y: -186},
    grip: {x: 70, y: -193},
    elbowSide: -1,
    primaries: 5,
    wShoulder: 15.5,
    wElbow: 9.0,
    wWrist: 5.8,
    shape: [
      {x: 3, y: -247},
      {x: -13, y: -231},
      {x: 15, y: -218},
      {x: 41, y: -206},
      {x: 61, y: -199},
      {x: 71, y: -190},
      {x: 81, y: -193},
      {x: 76, y: -207},
      {x: 59, y: -223},
      {x: 37, y: -241},
      {x: 17, y: -252},
    ],
  },

  // Legs: two-bone IK, knee forward of the hip->ankle chord.
  leg: {
    thigh: 86,
    shin: 84,
    kneeSide: -1,
    ankleOffset: {x: -5, y: -11},   // ankle relative to pedal axle
  },

  // Webbed foot outline relative to the pedal axle (sole sits on the platform top).
  foot: {
    soleY: -3.0,
    heel: {x: -14.5, y: -3},
    ball: {x: 3, y: -3},
    toeA: {x: 20, y: -4.2},
    toeB: {x: 17.5, y: -7.4},
    toeC: {x: 12, y: -10.2},
    ankleBase: {x: -5.5, y: -10.4},
    heelTop: {x: -12.5, y: -8.0},
    clawLen: 2.8,
  },
});

// ---------------------------------------------------------------------------
// Neutral palette (brief/rig-design.md §5). Values are plain colours so any era
// can swap the whole palette without touching geometry.
// ---------------------------------------------------------------------------
export const PALETTE = Object.freeze({
  ink: '#2B2521',
  inkSoft: '#4A4038',

  bodyBase: '#EFE0C6',
  bodyMid: '#D8BD9B',
  bodyShade: '#AC8A67',
  bodyDeep: '#8A6A4B',
  rim: '#FFFBF0',

  black: '#23262B',
  blackSheen: '#3B434C',

  billTop: '#E8A542',
  billShade: '#C07A26',
  billRidge: '#F6C877',
  billHook: '#8A5520',

  pouch: '#E98D6B',
  pouchShade: '#C4624A',
  pouchLight: '#F5AC8C',

  legNear: '#C07A45',
  legFar: '#965C36',
  claw: '#4A3A30',

  eye: '#17161A',
  iris: '#E7B24A',
  glint: '#FFFFFF',

  frame: '#33525C',
  frameHi: '#5B7F8A',
  frameDark: '#1D333A',
  brass: '#C6A461',
  brassDark: '#8E7038',
  tyre: '#2A2C30',
  tyreSide: '#4A4E55',
  saddle: '#8A5A3B',
  saddleDark: '#5F3B26',
  grip: '#7C4E33',
  chainring: '#9AA6A8',
});

/** Far-side variant of the palette: desaturated + darkened, never transparent. */
export const FAR_PALETTE = Object.freeze({
  ...PALETTE,
  bodyBase: '#E3D3BC',
  bodyMid: '#D2C0A6',
  bodyShade: '#B39C82',
  bodyDeep: '#8E765E',
  rim: '#EFE6D6',
  billTop: '#CF9140',
  billShade: '#A56A22',
  billRidge: '#DCB268',
  pouch: '#CE7C5E',
  pouchShade: '#A8553F',
  pouchLight: '#DB977C',
  legNear: '#A06A45',
  legFar: '#A06A45',
  frame: '#2A444C',
  frameHi: '#48686F',
  frameDark: '#16282D',
  brass: '#A98A52',
  brassDark: '#755B2C',
  saddle: '#74492E',
  grip: '#67402A',
});

/** Distance travelled per crank revolution at standard speed (contract §4.4). */
export const PEDAL_DISTANCE_PER_REV = 1060 / 6;
