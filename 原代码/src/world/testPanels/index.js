// F1 test-panel registry. Slot 0/1/2 mirror the first three world slots so the
// stage's world coordinates, seams and timing are exercised exactly as the
// final 0..20 panel registry will be. These are mechanism probes, not era art.
import testPanelA from './testPanelA.js';
import testPanelB from './testPanelB.js';
import testPanelC from './testPanelC.js';

export const TEST_PANELS = Object.freeze([testPanelA, testPanelB, testPanelC]);

export default TEST_PANELS;
