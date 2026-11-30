// Low-level Web Audio building blocks shared by every instrument.
//
// Two hard rules live here:
//   1. every source starts and stops through a gain that is zero at both ends,
//      so no oscillator/delay/noise can ever produce a click;
//   2. every random-looking value comes from a seeded hash, never Math.random,
//      so an OfflineAudioContext render and a live AudioContext schedule agree
//      sample for sample.

export const TAU = Math.PI * 2;

// ------------------------------------------------------------------ random
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit FNV-1a hash of a string + integers. */
export function hashInt(...parts) {
  let h = 2166136261 >>> 0;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** 0..1 deterministic hash. */
export function hashUnit(...parts) {
  return hashInt(...parts) / 4294967296;
}

/** Log-ish distribution helper for velocities / decays. */
export function lerp(a, b, u) {
  return a + (b - a) * u;
}

export function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

export function smoothstep(u) {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ------------------------------------------------------------------ caches
const CACHE = new WeakMap();

function ctxCache(ctx) {
  let entry = CACHE.get(ctx);
  if (!entry) {
    entry = {noise: new Map(), ir: new Map(), wave: new Map()};
    CACHE.set(ctx, entry);
  }
  return entry;
}

// ------------------------------------------------------------------ noise
/**
 * Stereo noise buffer, deterministic for a given seed. 6 s is long enough that
 * looping sources never repeat inside one 8 s section.
 */
export function noiseBuffer(ctx, {seconds = 6, seed = 1, channels = 2, colour = 'white'} = {}) {
  const cache = ctxCache(ctx);
  const key = 'n' + seconds + ':' + seed + ':' + channels + ':' + colour;
  if (cache.noise.has(key)) return cache.noise.get(key);
  const length = Math.max(1, Math.round(seconds * ctx.sampleRate));
  const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
  let lp = 0;
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    const rand = mulberry32((seed * 2654435761 + c * 40503 + 17) >>> 0);
    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1;
      if (colour === 'pink') {
        // One-pole shelf: gentler, tape/air-like.
        lp = lp * 0.94 + white * 0.06;
        data[i] = lp * 3.2;
      } else if (colour === 'brown') {
        lp = (lp + white * 0.02) / 1.02;
        data[i] = lp * 4.5;
      } else {
        data[i] = white;
      }
    }
  }
  cache.noise.set(key, buffer);
  return buffer;
}

/** A looping noise source with a smooth gain envelope. */
export function noiseVoice(ctx, destination, at, duration, opts = {}) {
  const {
    gain = 0.1, colour = 'white', seed = 1, rate = 1, pan = 0,
    attack = 0.012, release = 0.05, filter = null, loop = true, channel = 0,
  } = opts;
  const buffer = noiseBuffer(ctx, {seconds: 6, seed, channels: 2, colour});
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  const amp = ctx.createGain();
  const start = Math.max(0, at);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + Math.max(0.002, attack));
  const holdUntil = start + Math.max(attack + 0.005, duration - release);
  amp.gain.setValueAtTime(gain, holdUntil);
  amp.gain.linearRampToValueAtTime(0, start + duration);
  let node = source;
  if (filter) {
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter.type ?? 'lowpass';
    biquad.frequency.setValueAtTime(filter.freq ?? 1200, start);
    if (filter.to) biquad.frequency.exponentialRampToValueAtTime(Math.max(20, filter.to), start + duration);
    biquad.Q.value = filter.q ?? 0.7;
    node.connect(biquad);
    node = biquad;
  }
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  node.connect(amp).connect(panner).connect(destination);
  const offset = hashUnit('noise', seed, Math.round(at * 1000)) * Math.max(0.01, 5.5 - duration);
  source.start(start, offset % 5.5);
  source.stop(start + duration + 0.03);
  return {source, amp, panner};
}

// ------------------------------------------------------------------ impulses
/**
 * Procedural convolution impulse. No files, no network: filtered noise times an
 * exponential tail, plus a handful of early reflections. `gate` > 0 gives the
 * gated-reverb 80s drum sound (flat then hard drop).
 */
export function impulseResponse(ctx, {
  seconds = 2.6, decay = 3.2, brightness = 0.45, seed = 7, preDelay = 0.012,
  early = true, gate = 0, stereo = true,
} = {}) {
  const cache = ctxCache(ctx);
  const key = ['ir', seconds, decay, brightness, seed, preDelay, early, gate, stereo].join(':');
  if (cache.ir.has(key)) return cache.ir.get(key);
  const rate = ctx.sampleRate;
  const length = Math.max(64, Math.round(seconds * rate));
  const channels = stereo ? 2 : 1;
  const buffer = ctx.createBuffer(channels, length, rate);
  const preSamples = Math.round(preDelay * rate);
  const gateSamples = gate > 0 ? Math.round(gate * rate) : 0;
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    const rand = mulberry32((seed + c * 977) >>> 0);
    let lp = 0;
    const cutoff = 0.06 + brightness * 0.6;
    for (let i = preSamples; i < length; i++) {
      const n = i - preSamples;
      const u = n / (length - preSamples);
      const tail = Math.pow(1 - u, decay);
      if (gateSamples && n > gateSamples) break;
      const white = rand() * 2 - 1;
      lp += (white - lp) * cutoff;
      data[i] = lp * tail;
    }
    if (early) {
      const taps = [0.007, 0.014, 0.023, 0.037, 0.052, 0.071];
      taps.forEach((tap, index) => {
        const at = Math.round((preDelay + tap) * rate) + c * 3;
        if (at < length) data[at] += (index % 2 === 0 ? 0.5 : -0.35) * (0.9 - index * 0.11);
      });
    }
    // Normalise each channel softly so the convolver stays predictable.
    let peak = 0;
    for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) {
      const k = 0.72 / peak;
      for (let i = 0; i < length; i++) data[i] *= k;
    }
  }
  cache.ir.set(key, buffer);
  return buffer;
}

// ------------------------------------------------------------------ waves
/** Additive PeriodicWave from a harmonic amplitude list (index 0 = DC). */
export function periodicWave(ctx, amplitudes, opts = {}) {
  const cache = ctxCache(ctx);
  const key = 'w' + amplitudes.join(',') + ':' + (opts.imag ? 'i' : 'r') + ':' + (opts.disableNormalize ? 1 : 0);
  if (cache.wave.has(key)) return cache.wave.get(key);
  const real = new Float32Array(amplitudes.length);
  const imag = new Float32Array(amplitudes.length);
  if (opts.imag) {
    for (let i = 0; i < amplitudes.length; i++) imag[i] = amplitudes[i];
  } else {
    for (let i = 0; i < amplitudes.length; i++) real[i] = amplitudes[i];
  }
  const wave = ctx.createPeriodicWave(real, imag, {disableNormalization: !!opts.disableNormalize});
  cache.wave.set(key, wave);
  return wave;
}

/** Classic pulse wave via its Fourier series; duty 0.5 = square. */
export function pulseWave(ctx, duty = 0.5, harmonics = 40) {
  const amps = [0];
  for (let k = 1; k <= harmonics; k++) {
    amps.push((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
  }
  return periodicWave(ctx, amps, {imag: true});
}

/** Organ drawbar stack: 1, 2, 3, 4, 6, 8 partials. */
export function organWave(ctx) {
  return periodicWave(ctx, [0, 1, 0.72, 0.5, 0.38, 0.16, 0.26, 0.08, 0.18], {imag: true});
}

/** Bright plucked-string spectrum. */
export function pluckWave(ctx, tilt = 1.1, odd = 1) {
  const amps = [0];
  for (let k = 1; k <= 26; k++) {
    const oddBoost = k % 2 === 1 ? 1 : odd;
    amps.push((oddBoost / Math.pow(k, tilt)) * (k === 1 ? 1 : 0.92));
  }
  return periodicWave(ctx, amps, {imag: true});
}

/** Bowed-string spectrum with a gentle formant bump around the 4th harmonic. */
export function bowedWave(ctx) {
  const amps = [0];
  for (let k = 1; k <= 30; k++) {
    const bump = 1 + 0.55 * Math.exp(-Math.pow((k - 4) / 3.2, 2));
    amps.push((1 / Math.pow(k, 1.18)) * bump);
  }
  return periodicWave(ctx, amps, {imag: true});
}

// ------------------------------------------------------------------ curves
export function softClipCurve(amount = 1.4, length = 2048) {
  const curve = new Float32Array(length);
  const k = Math.max(0.5, amount);
  for (let i = 0; i < length; i++) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

export function tubeCurve(amount = 2.2, length = 2048) {
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) * 0.92 + x * 0.08;
  }
  return curve;
}

// ------------------------------------------------------------------ nodes
export function gainNode(ctx, value = 1) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

export function panner(ctx, value = 0) {
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(value, -1, 1);
  return p;
}

export function biquad(ctx, type = 'lowpass', freq = 1000, q = 0.7, gainDb = 0) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  if (gainDb) filter.gain.value = gainDb;
  return filter;
}

/** Chain nodes left to right and return the last one. */
export function chain(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes[nodes.length - 1];
}

/**
 * Percussive ADSR with an exponential body. Returns the gain node, which is
 * guaranteed to reach exactly zero at when + attack + decay + release.
 */
export function percEnv(ctx, when, {attack = 0.004, decay = 0.2, peak = 0.5, release = 0.04} = {}) {
  const g = ctx.createGain();
  const at = Math.max(0, when);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  const end = at + attack + decay;
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.0015), end);
  g.gain.linearRampToValueAtTime(0, end + release);
  return g;
}

/** Sustained ADSR; the note is fully silent at when + hold + release. */
export function sustainEnv(ctx, when, {attack = 0.06, hold = 1, release = 0.4, peak = 0.4, decay = 0.1, sustain = 0.85} = {}) {
  const g = ctx.createGain();
  const at = Math.max(0, when);
  const a = Math.max(0.002, attack);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + a);
  const decayEnd = at + a + Math.max(0.001, decay);
  g.gain.linearRampToValueAtTime(peak * sustain, decayEnd);
  const holdEnd = Math.max(decayEnd + 0.01, at + hold);
  g.gain.setValueAtTime(peak * sustain, holdEnd);
  g.gain.linearRampToValueAtTime(0, holdEnd + Math.max(0.01, release));
  return g;
}

/** Slow vibrato LFO into a frequency AudioParam. */
export function vibrato(ctx, target, when, duration, {rate = 5.2, depth = 4, delay = 0.12} = {}) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const amp = ctx.createGain();
  const at = Math.max(0, when);
  amp.gain.setValueAtTime(0, at);
  amp.gain.linearRampToValueAtTime(depth, at + delay + 0.08);
  amp.gain.setValueAtTime(depth, at + Math.max(delay + 0.1, duration - 0.08));
  amp.gain.linearRampToValueAtTime(0, at + duration);
  lfo.connect(amp).connect(target);
  lfo.start(at);
  lfo.stop(at + duration + 0.02);
  return {lfo, amp};
}

/** Smooth pitch glide on a frequency param (midi note numbers in, Hz out). */
export function glideParam(ctx, param, when, duration, fromMidi, toMidi, curve = 'linear', points = 128) {
  const at = Math.max(0, when);
  const f0 = 440 * Math.pow(2, (fromMidi - 69) / 12);
  const f1 = 440 * Math.pow(2, (toMidi - 69) / 12);
  if (curve === 'linear') {
    param.setValueAtTime(f0, at);
    param.linearRampToValueAtTime(f1, at + duration);
    return;
  }
  const values = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const u = i / (points - 1);
    const m = fromMidi + (toMidi - fromMidi) * u;
    values[i] = 440 * Math.pow(2, (m - 69) / 12);
  }
  param.setValueCurveAtTime(values, at, duration);
}

/** Apply a value curve array to a param safely. */
export function setCurve(param, values, when, duration) {
  param.setValueCurveAtTime(Float32Array.from(values), Math.max(0, when), Math.max(0.01, duration));
}

/** Stereo width: pan two copies of a mono voice hard-ish. */
export function spreadPair(ctx, destination, amount = 0.6) {
  const left = ctx.createStereoPanner();
  left.pan.value = -amount;
  const right = ctx.createStereoPanner();
  right.pan.value = amount;
  left.connect(destination);
  right.connect(destination);
  return {left, right};
}
