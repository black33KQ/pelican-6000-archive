// S11 · foreground: the nearest pine bough, the front sheet of rain and a very
// light baren grain over the finished print. Kept clear of both 120-unit seam
// bands: no tall foreground object enters x<=120 or x>=1380.
import {paintForegroundBough} from './road.js';
import {paintPaperOverlay} from './paper.js';
import {paintRainFront} from './weather.js';

export function paintForeground(g, ctx) {
  const lt = Number.isFinite(ctx && ctx.localT) ? ctx.localT : 1.5;
  paintForegroundBough(g, lt);
  paintRainFront(g, lt);
  paintPaperOverlay(g);
  return 'S11';
}

export default paintForeground;
