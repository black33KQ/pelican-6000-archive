// Strict-enough Canvas 2D mock for headless verification (F4).
//
// Used by scripts/test-f4.mjs to
//   1. run every section / profile / crossing without a browser (catching NaN
//      geometry, negative radii, unbalanced save-restore, non-finite text);
//   2. build a deterministic op-stream hash (same t -> same stream, any order);
//   3. count text ops and font sizes so title-card legibility can be measured
//      instead of asserted (fillText records the live font + parsed size).
//
// It is a recorder, not a renderer: no pixels, no anti-aliasing and only a crude
// text-width approximation.

const NUMERIC_METHODS = new Set([
  'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'arcTo', 'ellipse',
  'rect', 'roundRect', 'fillRect', 'strokeRect', 'clearRect', 'translate', 'scale',
  'rotate', 'setTransform', 'transform', 'fillText', 'strokeText',
]);

/** Parse "700 52px 'Font', sans-serif" -> {size: 52, weight: 700, family: ...}. */
export function parseFont(font) {
  const str = String(font ?? '');
  const m = str.match(/(\d+(?:\.\d+)?)px\s+(.+)$/);
  const w = str.match(/^\s*(\d{3}|normal|bold)\s+/);
  return {
    raw: str,
    size: m ? Number(m[1]) : null,
    family: m ? m[2].trim() : null,
    weight: w ? (w[1] === 'bold' ? '700' : w[1] === 'normal' ? '400' : w[1]) : '400',
  };
}

export function makeMockCanvas({width = 1920, height = 1080} = {}) {
  const ops = [];
  const texts = [];
  let bad = null;
  let depth = 0;
  let maxDepth = 0;
  let font = '10px sans-serif';

  const fail = (msg) => {
    if (!bad) bad = msg;
  };
  const num = (what, ...vals) => {
    for (const v of vals) {
      if (typeof v === 'number' && !Number.isFinite(v)) fail(what + ' non-finite: ' + vals.join(','));
    }
  };
  const rec = (name, args = []) => {
    ops.push(name + '[' + args.map((v) => (typeof v === 'number' ? v.toFixed(4) : String(v))).join(',') + ']');
    if (NUMERIC_METHODS.has(name)) num(name, ...args.filter((v) => typeof v === 'number'));
  };

  const grad = () => ({
    addColorStop(stop, color) {
      num('gradStop', stop);
      if (typeof color !== 'string' || !color) fail('bad colour stop: ' + color);
      rec('addColorStop', [stop, color]);
    },
  });

  const ctx = {
    canvas: {width, height},
    save() {
      depth++;
      maxDepth = Math.max(maxDepth, depth);
      rec('save');
    },
    restore() {
      depth--;
      if (depth < 0) fail('restore below zero');
      rec('restore');
    },
    beginPath() {
      rec('beginPath');
    },
    closePath() {
      rec('closePath');
    },
    moveTo(x, y) {
      rec('moveTo', [x, y]);
    },
    lineTo(x, y) {
      rec('lineTo', [x, y]);
    },
    quadraticCurveTo(a, b, c, d) {
      rec('quadraticCurveTo', [a, b, c, d]);
    },
    bezierCurveTo(a, b, c, d, e, f) {
      rec('bezierCurveTo', [a, b, c, d, e, f]);
    },
    arc(x, y, r, a0, a1, ccw) {
      if (r < 0) fail('negative arc radius ' + r);
      rec('arc', [x, y, r, a0, a1, ccw === true ? 1 : 0]);
    },
    arcTo(x1, y1, x2, y2, r) {
      rec('arcTo', [x1, y1, x2, y2, r]);
    },
    ellipse(x, y, rx, ry, rot, a0, a1) {
      if (rx < 0 || ry < 0) fail('negative ellipse radius ' + rx + ',' + ry);
      rec('ellipse', [x, y, rx, ry, rot, a0, a1]);
    },
    rect(x, y, w, h) {
      rec('rect', [x, y, w, h]);
    },
    roundRect(x, y, w, h, r) {
      rec('roundRect', [x, y, w, h, r]);
    },
    fill() {
      rec('fill');
    },
    stroke() {
      rec('stroke');
    },
    clip() {
      rec('clip');
    },
    fillRect(x, y, w, h) {
      rec('fillRect', [x, y, w, h]);
    },
    strokeRect(x, y, w, h) {
      rec('strokeRect', [x, y, w, h]);
    },
    clearRect(x, y, w, h) {
      rec('clearRect', [x, y, w, h]);
    },
    translate(x, y) {
      rec('translate', [x, y]);
    },
    rotate(a) {
      rec('rotate', [a]);
    },
    scale(x, y) {
      rec('scale', [x, y]);
    },
    setTransform(a, b, c, d, e, f) {
      rec('setTransform', [a, b, c, d, e, f]);
    },
    transform(a, b, c, d, e, f) {
      rec('transform', [a, b, c, d, e, f]);
    },
    setLineDash(arr) {
      (arr || []).forEach((v) => num('dash', v));
      rec('setLineDash', [JSON.stringify(arr || [])]);
    },
    createLinearGradient(a, b, c, d) {
      num('linGrad', a, b, c, d);
      return grad();
    },
    createRadialGradient(a, b, c, d) {
      num('radGrad', a, b, c, d);
      return grad();
    },
    createPattern() {
      return null;
    },
    measureText(s) {
      const size = parseFont(font).size ?? 16;
      return {width: String(s).length * 0.58 * size};
    },
    fillText(s, x, y) {
      const f = parseFont(font);
      texts.push({text: String(s), x, y, font: f.raw, size: f.size, align: ctx.textAlign, fill: ctx.fillStyle});
      rec('fillText', [f.size ?? '?', String(s), x, y]);
    },
    strokeText(s, x, y) {
      const f = parseFont(font);
      texts.push({text: String(s), x, y, font: f.raw, size: f.size, align: ctx.textAlign, fill: ctx.strokeStyle, stroke: true});
      rec('strokeText', [f.size ?? '?', String(s), x, y]);
    },
    // Style state (plain properties, like a real context) except the font, which
    // is tracked through a getter/setter so text ops can be measured.
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    lineJoin: 'miter',
    miterLimit: 10,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    letterSpacing: '0px',
    wordSpacing: '0px',
    direction: 'ltr',
    shadowColor: 'rgba(0,0,0,0)',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: 'none',
    imageSmoothingEnabled: true,
  };
  Object.defineProperty(ctx, 'font', {
    get() {
      return font;
    },
    set(v) {
      font = String(v);
    },
    enumerable: true,
    configurable: true,
  });

  return {
    ctx,
    ops,
    texts,
    textOps: () => texts.length,
    bad: () => bad,
    balance: () => depth,
    maxDepth: () => maxDepth,
    digest: () => ops.join('|'),
    /** Find text draws by content (exact match by default). */
    findText(needle, {exact = true} = {}) {
      return texts.filter((t) => (exact ? t.text === needle : t.text.includes(needle)));
    },
    reset() {
      ops.length = 0;
      texts.length = 0;
      bad = null;
      depth = 0;
      maxDepth = 0;
    },
  };
}

export default makeMockCanvas;
