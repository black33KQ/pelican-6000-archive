// Mastering maths: ITU-R BS.1770-4 loudness, true-peak estimate, lookahead
// limiter. Pure numbers only, so scripts/render-audio.mjs can run it in Node and
// the numbers can be re-derived by check-audio.mjs / ffmpeg independently.

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ biquads
function rbjLowShelf(sr, f0, gainDb, q) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (TAU * f0) / sr;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const sqrtA = Math.sqrt(A);
  const b0 = A * (A + 1 + (A - 1) * cos + 2 * sqrtA * alpha);
  const b1 = -2 * A * (A - 1 + (A + 1) * cos);
  const b2 = A * (A + 1 + (A - 1) * cos - 2 * sqrtA * alpha);
  const a0 = A + 1 - (A - 1) * cos + 2 * sqrtA * alpha;
  const a1 = 2 * (A - 1 - (A + 1) * cos);
  const a2 = A + 1 - (A - 1) * cos - 2 * sqrtA * alpha;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function rbjHighpass(sr, f0, q) {
  const w0 = (TAU * f0) / sr;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const b0 = (1 + cos) / 2;
  const b1 = -(1 + cos);
  const b2 = (1 + cos) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function biquadInPlace(data, coeffs) {
  const [b0, b1, b2, a1, a2] = coeffs;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

/** K-weighting filter (BS.1770) applied in place. */
export function kWeight(channels, sampleRate) {
  const shelf = rbjLowShelf(sampleRate, 1681.974450955533, 3.999843853973347, 0.7071752369554196);
  const hp = rbjHighpass(sampleRate, 38.13547087602444, 0.5003270373238773);
  for (const data of channels) {
    biquadInPlace(data, shelf);
    biquadInPlace(data, hp);
  }
  return channels;
}

// ------------------------------------------------------------------ loudness
/** Integrated loudness in LUFS (BS.1770-4), 400 ms blocks, 75% overlap. */
export function integratedLoudness(channels, sampleRate) {
  const frames = channels[0].length;
  const block = Math.round(0.4 * sampleRate);
  const hop = Math.round(0.1 * sampleRate);
  if (frames < block) return -Infinity;
  const weighted = channels.map((data) => Float32Array.from(data));
  kWeight(weighted, sampleRate);
  const blockLoudness = [];
  for (let start = 0; start + block <= frames; start += hop) {
    let sum = 0;
    for (const data of weighted) {
      let accum = 0;
      for (let i = start; i < start + block; i++) accum += data[i] * data[i];
      sum += accum / block;
    }
    blockLoudness.push(-0.691 + 10 * Math.log10(sum + 1e-20));
  }
  const absGated = blockLoudness.filter((l) => l > -70);
  if (!absGated.length) return -Infinity;
  const absMean = 10 * Math.log10(absGated.reduce((acc, l) => acc + Math.pow(10, l / 10), 0) / absGated.length);
  const relative = absMean - 10;
  const gated = blockLoudness.filter((l) => l > -70 && l > relative);
  if (!gated.length) return absMean;
  return 10 * Math.log10(gated.reduce((acc, l) => acc + Math.pow(10, l / 10), 0) / gated.length);
}

/**
 * True-peak estimate: 4x Catmull-Rom interpolation of each channel.
 * Chromium/ffmpeg agree with the sample peak; this is a guard band, and the
 * final number in the QA report still comes from ffmpeg's ebur128.
 */
export function truePeakDb(channels, sampleRate) {
  let peak = 0;
  for (const data of channels) {
    const n = data.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = data[Math.max(0, i - 1)];
      const p1 = data[i];
      const p2 = data[i + 1];
      const p3 = data[Math.min(n - 1, i + 2)];
      const a = Math.abs(p1);
      if (a > peak) peak = a;
      for (let s = 1; s < 4; s++) {
        const t = s / 4;
        const v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
        const av = Math.abs(v);
        if (av > peak) peak = av;
      }
    }
  }
  return 20 * Math.log10(peak + 1e-12);
}

export function samplePeakDb(channels) {
  let peak = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i]);
      if (a > peak) peak = a;
    }
  }
  return 20 * Math.log10(peak + 1e-12);
}

export function rmsDb(channels) {
  let sum = 0;
  let count = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
      count++;
    }
  }
  return 20 * Math.log10(Math.sqrt(sum / Math.max(1, count)) + 1e-12);
}

export function applyGain(channels, gain) {
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
}

// ------------------------------------------------------------------ limiter
/**
 * Lookahead peak limiter. ceiling is a linear amplitude; lookahead/release in ms.
 * Operates on the sample peak, leaving a guard band for inter-sample peaks.
 */
export function limitPeaks(channels, sampleRate, {ceiling = 0.86, lookaheadMs = 7, releaseMs = 140} = {}) {
  const frames = channels[0].length;
  const look = Math.max(1, Math.round((lookaheadMs / 1000) * sampleRate));
  const release = Math.exp(-1 / ((releaseMs / 1000) * sampleRate));
  const peak = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let p = 0;
    for (const data of channels) p = Math.max(p, Math.abs(data[i]));
    peak[i] = p;
  }
  // Desired gain per sample.
  const desired = new Float32Array(frames);
  for (let i = 0; i < frames; i++) desired[i] = peak[i] > ceiling ? ceiling / peak[i] : 1;
  // Sliding minimum over the lookahead window (anticipates peaks).
  const minGain = new Float32Array(frames);
  const deque = [];
  for (let i = 0; i < frames; i++) {
    const from = Math.max(0, i - look);
    while (deque.length && deque[0] < from) deque.shift();
    while (deque.length && desired[deque[deque.length - 1]] >= desired[i]) deque.pop();
    deque.push(i);
    minGain[i] = desired[deque[0]];
  }
  // Smooth: instant attack when the minimum drops, exponential release upward.
  const gain = new Float32Array(frames);
  let current = 1;
  let maxReduction = 0;
  for (let i = 0; i < frames; i++) {
    const target = minGain[i];
    if (target < current) current = target;
    else current = target + (current - target) * release;
    gain[i] = current;
    if (current < maxReduction) maxReduction = current;
  }
  for (const data of channels) {
    for (let i = 0; i < frames; i++) data[i] *= gain[i];
  }
  return {maxReductionDb: 20 * Math.log10(Math.max(1e-6, maxReduction)), lookahead: look};
}

/**
 * Normalise to targetLufs and hold the true peak under ceilingDb.
 * Iterates so that limiting-induced loudness loss is compensated.
 */
export function masterToTarget(channels, sampleRate, {targetLufs = -15, ceilingDb = -1.2, maxPasses = 4} = {}) {
  const log = [];
  const ceiling = Math.pow(10, ceilingDb / 20);
  let gainDb = 0;
  for (let pass = 0; pass < maxPasses; pass++) {
    const lufs = integratedLoudness(channels, sampleRate);
    const tp = truePeakDb(channels, sampleRate);
    log.push({pass, lufs: Number(lufs.toFixed(3)), truePeakDb: Number(tp.toFixed(3))});
    if (lufs <= -Infinity) throw new Error('silent master');
    const needLoudness = targetLufs - lufs;
    const needPeak = ceilingDb - tp;
    if (Math.abs(needLoudness) < 0.05 && needPeak >= 0) break;
    // 1) loudness gain, but never push the true peak more than 0.4 dB over.
    let step = needLoudness;
    if (needPeak < 0) step = Math.min(step, needPeak + 0.4);
    if (Math.abs(step) > 0.01) {
      applyGain(channels, Math.pow(10, step / 20));
      gainDb += step;
    }
    // 2) limit if the true peak is above the ceiling.
    const afterPeak = truePeakDb(channels, sampleRate);
    if (afterPeak > ceilingDb) {
      limitPeaks(channels, sampleRate, {ceiling: ceiling * 0.995, lookaheadMs: 7, releaseMs: 160});
    }
  }
  const lufs = integratedLoudness(channels, sampleRate);
  const tp = truePeakDb(channels, sampleRate);
  const samplePeak = samplePeakDb(channels);
  // Final safety: if true peak is still over, trim statically.
  let trimDb = 0;
  if (tp > ceilingDb) {
    trimDb = ceilingDb - tp - 0.05;
    applyGain(channels, Math.pow(10, trimDb / 20));
  }
  return {
    gainDb: Number(gainDb.toFixed(3)),
    trimDb: Number(trimDb.toFixed(3)),
    lufs: Number(integratedLoudness(channels, sampleRate).toFixed(3)),
    truePeakDb: Number(truePeakDb(channels, sampleRate).toFixed(3)),
    samplePeakDb: Number(samplePeakDb(channels).toFixed(3)),
    rmsDb: Number(rmsDb(channels).toFixed(3)),
    passes: log,
  };
}

export {rbjLowShelf, rbjHighpass};
