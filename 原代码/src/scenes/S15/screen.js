// S15 layer composition: CRT glass -> graticule -> calibration traces ->
// instrument panel -> (rider, drawn by the stage) -> glass front + hand.
import {drawGlass, drawGraticule, drawStaticSignals, drawSyncFlash, drawGlassFront} from './glass.js';
import {drawPanel, drawFrameEdges, drawBottomLipFront} from './panel.js';
import {drawHand} from './hand.js';
import {drawIntake} from './intake.js';

export function drawBackground(g, ctx) {
  drawGlass(g, ctx);
  drawGraticule(g, ctx);
  drawStaticSignals(g, ctx);
  drawSyncFlash(g, ctx);
  drawPanel(g, ctx);
  drawFrameEdges(g);
}

export function drawForeground(g, ctx) {
  drawGlassFront(g, ctx);
  // T-1415: phosphor intake on the left glass edge, under the black frame border
  // so the physical cut keeps its crisp edge.
  drawIntake(g, ctx);
  drawHand(g, ctx);
  drawBottomLipFront(g);
  drawFrameEdges(g);
}
