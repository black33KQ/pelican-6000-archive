// Frozen spatial/time constants for the F1 long-scroll stage.
// See brief/CONTRACT.md §1. Do not change without a contract version bump.
//
// v3.0 (2026-11-24, baseline-3x2-8s): the frame is now 3:2 landscape —
// PANEL_WIDTH 1500 / PANEL_HEIGHT 1000 — and one scene is 8 s (4 bars at 120 BPM).
// Width and height are deliberately separate constants: any code that says
// "PANEL_SIZE" is a square-frame leftover and must be split explicitly.

export const PANEL_WIDTH = 1500;
export const PANEL_HEIGHT = 1000;
export const GUTTER = 10; // v1.2 (2026-11-18, gutter-v002): 60 -> 10; PITCH/V_STD derive from this.
export const PITCH = PANEL_WIDTH + GUTTER; // 1510
export const GROUND_Y = 840;
export const SEAM_MARGIN = 120;

export const BPM = 120;
export const BEAT_SECONDS = 60 / BPM; // 0.5
export const BAR_SECONDS = 4 * BEAT_SECONDS; // 2.0
export const SCENE_DURATION = 8.0; // 4 bars = 16 beats
export const SCENE_BARS = SCENE_DURATION / BAR_SECONDS; // 4
export const INTRO_DURATION = 5.0;
export const OUTRO_DURATION = 12.0;
export const TOTAL_DURATION =
  INTRO_DURATION + 20 * SCENE_DURATION + OUTRO_DURATION; // 177
export const FIRST_CROSS_TIME = 5.0;
export const CROSS_COUNT = 21;
export const V_STD = PITCH / SCENE_DURATION; // 1510 / 8 = 188.75 units/s

export const VIEW_WIDTH = 1920;
export const VIEW_HEIGHT = 1080;
export const PANEL_SCREEN_FRACTION = 0.87;
export const BASE_SCALE = (PANEL_SCREEN_FRACTION * VIEW_HEIGHT) / PANEL_HEIGHT; // 0.9396
export const CAMERA_LAG = 0.35;
export const CAMERA_Y = PANEL_HEIGHT / 2; // 500
export const ZOOM_PULSE_AMPLITUDE = 0.035;
export const ZOOM_PULSE_HALF_WIDTH = 0.4;

export const DEMO_START = 8.0; // 6 s demo window 8.0..14.0 straddles crossing 2 at 13 s
export const DEMO_DURATION = 6.0;

// Test rider geometry (F1 placeholder, not F2's final rig).
export const R_WHEEL = 38;
export const WHEELBASE = 170;
export const CRANK_RADIUS = 20;

export const INTRO_START_X = 300;
// Offset that centres plate 0 at t=0 on a 1920 screen: the 1500-wide plate spans
// 1500*0.9396 = 1409.4 px, leaving 255.3 px on each side, so the camera must shift
// 960 - 704.7 = 255.3 px left = 450 world units (was 200 for the 1000 square).
export const INTRO_CAM_OFFSET = 450;

// Normalized half-width of the bar-2 slowdown transition (0.4 s at 8 s/panel).
export const BAR2_TRANSITION_W = 0.05;

// Intro offset release time: fully zero well before the seam-zone hand-off (4.2 s).
export const INTRO_CAM_RELEASE_T = 4.2;

export const SCENE_IDS = Object.freeze(
  Array.from({length: 20}, (_, i) => `S${String(i + 1).padStart(2, '0')}`),
);

export const panelLeft = (k) => k * PITCH;
export const seamX = (k) => k * PITCH - GUTTER / 2;

/** Panel index 0..21 for a section id. */
export const panelIndexForSection = (id) => {
  if (id === 'intro') return 0;
  if (id === 'outro') return 21;
  const idx = SCENE_IDS.indexOf(id);
  if (idx < 0) throw new Error(`Unknown section ${id}`);
  return idx + 1;
};

/** Start of a panel/section in global seconds. */
export const panelStartTime = (k) => {
  if (k <= 0) return 0;
  if (k >= 21) return FIRST_CROSS_TIME + 20 * SCENE_DURATION; // 165
  return FIRST_CROSS_TIME + (k - 1) * SCENE_DURATION;
};

/** Section id for a panel index 0..21. */
export const sectionIdForPanel = (k) => {
  if (k === 0) return 'intro';
  if (k === 21) return 'outro';
  return SCENE_IDS[k - 1];
};
