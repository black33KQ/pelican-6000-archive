// Era instruments, 100% synthesised. Each entry is (scene, event) => void.
//
// The palette is deliberately wide: bowed strings, formant voices, plucked
// strings (harp / pipa / guqin / shamisen / sitar), bronze bells and gongs,
// membrane drums, breath flutes, piano/organ, FM electric piano and sax,
// 8-bit pulse/triangle/noise channels, and sparse oscilloscope sines.
//
// Every voice is enveloped to exactly zero before its sources stop, and every
// source connects through route() into one of the scene's six buses.

import {
  TAU, clamp, hashUnit, mulberry32, noiseBuffer, periodicWave, pulseWave, organWave,
  pluckWave, bowedWave, percEnv, sustainEnv, vibrato, glideParam, setCurve,
  biquad, panner,
} from './dsp.js';
import {freq} from './theory.js';

// ------------------------------------------------------------------ routing
export function route(scene, node, {pan = 0, bus = 'lead'} = {}) {
  const target = scene.bus[bus] ?? scene.bus.lead;
  const ctx = scene.ctx;
  if (pan === 0) {
    node.connect(target);
    return node;
  }
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  node.connect(p).connect(target);
  return p;
}

const ctxOf = (scene) => scene.ctx;
const at = (ev) => Math.max(0, ev.t);

// ------------------------------------------------------------------ generic helpers
function makeOsc(ctx, {wave = 'sine', frequency = 440, detune = 0, waveTable = null}) {
  const osc = ctx.createOscillator();
  if (waveTable) osc.setPeriodicWave(waveTable);
  else osc.type = wave;
  osc.frequency.value = frequency;
  osc.detune.value = detune;
  return osc;
}

function stopAll(sources, when) {
  for (const source of sources) {
    try {
      source.stop(when);
    } catch {
      /* already stopped */
    }
  }
}

/** Filtered additive/periodic pluck, shared by most string instruments. */
function pluckTone(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (o.gain ?? 0.2) * ev.vel;
  const decay = Math.max(0.08, o.decay ?? Math.min(2.6, Math.max(0.35, ev.dur * 1.25)));
  const release = o.release ?? 0.06;
  const cutoff = o.cutoff ?? 6800;
  const cutoffEnd = o.cutoffEnd ?? 620;
  const detune = o.detune ?? 0;
  const osc = ctx.createOscillator();
  if (o.waveTable) osc.setPeriodicWave(o.waveTable);
  else osc.type = o.wave ?? 'sawtooth';
  const base = freq(ev.midi);
  osc.frequency.setValueAtTime(base, t);
  osc.detune.value = detune;
  if (o.bend) {
    osc.frequency.setValueAtTime(freq(ev.midi + o.bend.from), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq(ev.midi + o.bend.to)), t + (o.bend.time ?? 0.12));
  }
  if (o.slideFrom !== undefined) {
    osc.frequency.setValueAtTime(freq(ev.midi + o.slideFrom), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, base), t + (o.slideTime ?? 0.09));
  }
  const filter = biquad(ctx, o.filterType ?? 'lowpass', cutoff, o.q ?? 0.9);
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoffEnd), t + Math.min(decay, 0.9));
  const amp = percEnv(ctx, t, {attack: o.attack ?? 0.003, decay, peak, release});
  osc.connect(filter).connect(amp);
  if (o.second !== false) {
    const osc2 = ctx.createOscillator();
    if (o.waveTable) osc2.setPeriodicWave(o.waveTable);
    else osc2.type = o.wave ?? 'sawtooth';
    osc2.frequency.setValueAtTime(base, t);
    osc2.detune.value = detune + (o.spread ?? 5);
    const g2 = ctx.createGain();
    g2.gain.value = o.secondGain ?? 0.35;
    osc2.connect(g2).connect(filter);
    osc2.start(t);
    osc2.stop(t + decay + release + 0.05);
  }
  if (o.noise) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.noiseSeed ?? 11, channels: 1});
    const nf = biquad(ctx, 'bandpass', o.noiseFreq ?? 2600, 1.1);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(o.noise * peak * 2.2, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + (o.noiseDecay ?? 0.045));
    n.connect(nf).connect(ng).connect(filter);
    n.start(t);
    n.stop(t + (o.noiseDecay ?? 0.045) + 0.02);
  }
  if (o.vibrato) {
    vibrato(ctx, osc.detune, t + 0.06, Math.max(0.2, Math.min(decay, ev.dur)), o.vibrato);
  }
  route(scene, amp, {pan: ev.pan ?? o.pan ?? 0, bus: o.bus ?? 'lead'});
  osc.start(t);
  osc.stop(t + decay + release + 0.08);
  return amp;
}

/** Inharmonic bell/gong stack. Ratios and decays define the metal. */
function metalStack(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = (o.gain ?? 0.11) * ev.vel;
  const partials = o.partials ?? [1, 2.76, 5.4, 8.93, 13.34];
  const decays = o.decays ?? [1.2, 0.85, 0.55, 0.35, 0.22];
  const amps = o.amps ?? partials.map((_, i) => 1 / (i + 1));
  const total = Math.max(...decays.map((d, i) => d * (o.stretch ?? 1))) + 0.1;
  const sum = ctx.createGain();
  sum.gain.value = 1 / Math.max(1, Math.sqrt(partials.length));
  for (let i = 0; i < partials.length; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f = base * partials[i] * (1 + (o.detuneCents ?? 0) / 1200);
    osc.frequency.setValueAtTime(f * (o.pitchDrop ?? 1), t);
    if (o.pitchDrop && o.pitchDrop !== 1) {
      osc.frequency.exponentialRampToValueAtTime(f, t + (o.dropTime ?? 0.08));
    }
    const g = ctx.createGain();
    const d = decays[i] * (o.stretch ?? 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak * amps[i], t + (o.attack ?? 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.05);
    osc.connect(g).connect(sum);
    osc.start(t);
    osc.stop(t + d + 0.08);
    if (o.vibrato) vibrato(ctx, osc.frequency, t, d, o.vibrato);
  }
  if (o.strike) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 1, seed: o.seed ?? 23, channels: 1});
    const nf = biquad(ctx, 'bandpass', o.strikeFreq ?? 3200, 1.4);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(o.strike * peak * 2, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(nf).connect(ng).connect(sum);
    n.start(t);
    n.stop(t + 0.07);
  }
  route(scene, sum, {pan: ev.pan ?? 0, bus: o.bus ?? 'bell'});
  return total;
}

/** Membrane drum: pitched body with a fast pitch drop plus a skin transient. */
function membrane(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = o.freq ?? 120;
  const end = o.endFreq ?? base * 0.55;
  const peak = (o.gain ?? 0.32) * ev.vel;
  const decay = o.decay ?? 0.28;
  const osc = ctx.createOscillator();
  osc.type = o.wave ?? 'sine';
  osc.frequency.setValueAtTime(base, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + (o.drop ?? 0.06));
  const amp = percEnv(ctx, t, {attack: o.attack ?? 0.003, decay, peak, release: o.release ?? 0.05});
  osc.connect(amp);
  if (o.body) {
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(base * 1.5, t);
    const bg = ctx.createGain();
    bg.gain.value = o.body;
    body.connect(bg).connect(amp);
    body.start(t);
    body.stop(t + decay + 0.1);
  }
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.seed ?? 31, channels: 1});
  const nf = biquad(ctx, o.noiseType ?? 'bandpass', o.noiseFreq ?? base * 8, o.noiseQ ?? 0.9);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime((o.noise ?? 0.35) * peak * 1.8, t + 0.0015);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + (o.noiseDecay ?? 0.045));
  n.connect(nf).connect(ng).connect(amp);
  n.start(t);
  n.stop(t + (o.noiseDecay ?? 0.05) + 0.02);
  route(scene, amp, {pan: ev.pan ?? o.pan ?? 0, bus: o.bus ?? 'perc'});
  osc.start(t);
  osc.stop(t + decay + 0.12);
}

function shaker(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const decay = o.decay ?? 0.07;
  const peak = (o.gain ?? 0.14) * ev.vel;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.seed ?? 41, channels: 1});
  const hp = biquad(ctx, 'highpass', o.hp ?? 5200, 0.8);
  const bp = biquad(ctx, 'bandpass', o.bp ?? 8200, 0.9);
  const amp = percEnv(ctx, t, {attack: 0.002, decay, peak, release: 0.03});
  n.connect(hp).connect(bp).connect(amp);
  n.start(t);
  n.stop(t + decay + 0.06);
  route(scene, amp, {pan: ev.pan ?? o.pan ?? 0.15, bus: 'perc'});
}

// ------------------------------------------------------------------ bowed
const STRING_WAVE = (ctx) => bowedWave(ctx);

function strings(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.15, ev.dur);
  const voices = o.voices ?? 3;
  const peak = (o.gain ?? 0.075) * ev.vel;
  const filter = biquad(ctx, 'lowpass', o.cutoff ?? 2600, o.q ?? 0.6);
  filter.frequency.setValueAtTime(o.cutoff ?? 2600, t);
  if (o.cutoffTo) filter.frequency.linearRampToValueAtTime(o.cutoffTo, t + dur);
  const amp = sustainEnv(ctx, t, {
    attack: o.attack ?? 0.09, hold: dur, release: o.release ?? 0.28, peak, decay: o.decay ?? 0.12, sustain: 0.92,
  });
  const centre = freq(ev.midi);
  const detunes = voices === 1 ? [0] : voices === 2 ? [-6, 6] : [-7, 0, 7];
  for (let i = 0; i < voices; i++) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(STRING_WAVE(ctx));
    osc.frequency.setValueAtTime(centre, t);
    osc.detune.value = detunes[i];
    if (o.glide) {
      const from = freq(ev.midi + o.glide.from);
      const to = freq(ev.midi + o.glide.to);
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + o.glide.time);
    }
    const spread = ctx.createGain();
    spread.gain.value = 1 / voices;
    osc.connect(spread).connect(filter);
    vibrato(ctx, osc.detune, t + 0.15, Math.max(0.3, dur + 0.1), {rate: o.vibRate ?? 5.1, depth: o.vib ?? 5, delay: 0.2});
    osc.start(t);
    osc.stop(t + dur + (o.release ?? 0.28) + 0.1);
  }
  filter.connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0, bus: o.bus ?? 'pad'});
}

// ------------------------------------------------------------------ voices
function formantVoice(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.18, ev.dur);
  const peak = (o.gain ?? 0.13) * ev.vel;
  const base = freq(ev.midi);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(base, t);
  if (o.pitchFrom) {
    osc.frequency.setValueAtTime(freq(ev.midi + o.pitchFrom), t);
    osc.frequency.exponentialRampToValueAtTime(base, t + 0.14);
  }
  const f1 = biquad(ctx, 'bandpass', o.f1 ?? 620, 5);
  const f2 = biquad(ctx, 'bandpass', o.f2 ?? 1180, 7);
  const f3 = biquad(ctx, 'bandpass', o.f3 ?? 2600, 9);
  const g1 = ctx.createGain();
  g1.gain.value = 0.9;
  const g2 = ctx.createGain();
  g2.gain.value = 0.55;
  const g3 = ctx.createGain();
  g3.gain.value = 0.18;
  osc.connect(f1).connect(g1);
  osc.connect(f2).connect(g2);
  osc.connect(f3).connect(g3);
  const amp = sustainEnv(ctx, t, {
    attack: o.attack ?? 0.08, hold: dur, release: o.release ?? 0.18, peak, decay: 0.1, sustain: 0.9,
  });
  g1.connect(amp);
  g2.connect(amp);
  g3.connect(amp);
  if (o.breath) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.seed ?? 53, channels: 1});
    const bp = biquad(ctx, 'bandpass', o.breathFreq ?? 1800, 1.2);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0, t);
    bg.gain.linearRampToValueAtTime(o.breath * peak * 1.5, t + 0.03);
    bg.gain.linearRampToValueAtTime(o.breath * peak * 0.4, t + dur * 0.7);
    bg.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp).connect(bg).connect(amp);
    n.start(t);
    n.stop(t + dur + 0.05);
  }
  vibrato(ctx, osc.detune, t + 0.1, dur, {rate: o.vibRate ?? 5.4, depth: o.vib ?? 9, delay: 0.18});
  route(scene, amp, {pan: ev.pan ?? 0, bus: o.bus ?? 'lead'});
  osc.start(t);
  osc.stop(t + dur + (o.release ?? 0.18) + 0.08);
}

/** Short sung syllable ("hey", "hmm") for the Sahara section. */
function chant(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.18, ev.dur);
  const peak = (o.gain ?? 0.16) * ev.vel;
  const base = freq(ev.midi);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(base * 0.94, t);
  osc.frequency.exponentialRampToValueAtTime(base, t + 0.06);
  const f1 = biquad(ctx, 'bandpass', o.vowel === 'oo' ? 330 : 720, 4.5);
  const f2 = biquad(ctx, 'bandpass', o.vowel === 'oo' ? 800 : 1240, 6);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.045);
  amp.gain.setValueAtTime(peak * 0.85, t + Math.max(0.06, dur - 0.12));
  amp.gain.linearRampToValueAtTime(0, t + dur);
  const g1 = ctx.createGain();
  g1.gain.value = 1;
  const g2 = ctx.createGain();
  g2.gain.value = 0.45;
  osc.connect(f1).connect(g1).connect(amp);
  osc.connect(f2).connect(g2).connect(amp);
  if (o.breath) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 2, seed: 61, channels: 1});
    const bp = biquad(ctx, 'bandpass', 1500, 0.9);
    const ng = ctx.createGain();
    ng.gain.value = o.breath * peak;
    n.connect(bp).connect(ng).connect(amp);
    n.start(t);
    n.stop(t + dur);
  }
  route(scene, amp, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.06);
}

// ------------------------------------------------------------------ flutes
function flute(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.12, ev.dur);
  const peak = (o.gain ?? 0.11) * ev.vel;
  const base = freq(ev.midi);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(base, t);
  if (o.slideFrom) {
    osc.frequency.setValueAtTime(freq(ev.midi + o.slideFrom), t);
    osc.frequency.exponentialRampToValueAtTime(base, t + (o.slideTime ?? 0.16));
  }
  if (o.bend) {
    osc.frequency.setValueAtTime(base, t + Math.max(0.01, dur * 0.55));
    osc.frequency.linearRampToValueAtTime(freq(ev.midi + o.bend), t + dur);
  }
  const h2 = ctx.createOscillator();
  h2.type = 'sine';
  h2.frequency.setValueAtTime(base * 2, t);
  const h2g = ctx.createGain();
  h2g.gain.value = o.h2 ?? 0.18;
  const h3 = ctx.createOscillator();
  h3.type = 'sine';
  h3.frequency.setValueAtTime(base * 3, t);
  const h3g = ctx.createGain();
  h3g.gain.value = o.h3 ?? 0.05;
  const filter = biquad(ctx, 'lowpass', o.cutoff ?? 4200, 0.7);
  const amp = sustainEnv(ctx, t, {
    attack: o.attack ?? 0.055, hold: dur, release: o.release ?? 0.09, peak, decay: 0.06, sustain: 0.9,
  });
  osc.connect(filter);
  h2.connect(h2g).connect(filter);
  h3.connect(h3g).connect(filter);
  if (o.breath !== false) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.seed ?? 71, channels: 1});
    const bp = biquad(ctx, 'bandpass', o.breathFreq ?? 2600, 0.8);
    const ng = ctx.createGain();
    const level = (o.breath ?? 0.09) * peak;
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(level, t + 0.03);
    ng.gain.setValueAtTime(level, t + Math.max(0.04, dur - 0.08));
    ng.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp).connect(ng).connect(amp);
    n.start(t);
    n.stop(t + dur + 0.03);
    // Chiff: a very short noise transient at the attack.
    const chiff = ctx.createBufferSource();
    chiff.buffer = noiseBuffer(ctx, {seconds: 1, seed: (o.seed ?? 71) + 3, channels: 1});
    const cf = biquad(ctx, 'bandpass', o.chiffFreq ?? 3400, 1.2);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0, t);
    cg.gain.linearRampToValueAtTime((o.chiff ?? 0.22) * peak, t + 0.004);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    chiff.connect(cf).connect(cg).connect(amp);
    chiff.start(t);
    chiff.stop(t + 0.07);
  }
  filter.connect(amp);
  vibrato(ctx, osc.detune, t + 0.08, dur, {rate: o.vibRate ?? 4.8, depth: o.vib ?? 7, delay: 0.14});
  if (o.vibratoStarts) {
    vibrato(ctx, h2.detune, t + 0.08, dur, {rate: o.vibRate ?? 4.8, depth: o.vib ?? 7, delay: 0.14});
  }
  route(scene, amp, {pan: ev.pan ?? 0, bus: o.bus ?? 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.12);
  h2.start(t);
  h2.stop(t + dur + 0.12);
  h3.start(t);
  h3.stop(t + dur + 0.12);
}

// ------------------------------------------------------------------ keys
function piano(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = (o.gain ?? 0.2) * ev.vel;
  const body = Math.max(0.5, Math.min(4.5, (o.decay ?? 2.2) * (440 / base) ** 0.35));
  const partials = [1, 2.003, 3.01, 4.02, 5.04];
  const amps = [1, 0.42, 0.24, 0.13, 0.07];
  const sum = ctx.createGain();
  sum.gain.value = 0.7;
  for (let i = 0; i < partials.length; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * partials[i] * (1 + (o.stretch ?? 0.0004) * i * i), t);
    const g = ctx.createGain();
    const d = body / (1 + i * 0.55);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak * amps[i], t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.08);
    osc.connect(g).connect(sum);
    osc.start(t);
    osc.stop(t + d + 0.1);
  }
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 1, seed: 83, channels: 1});
  const nf = biquad(ctx, 'bandpass', o.hammerFreq ?? 2400, 1);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime((o.hammer ?? 0.1) * peak * 2, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  n.connect(nf).connect(ng).connect(sum);
  n.start(t);
  n.stop(t + 0.05);
  route(scene, sum, {pan: ev.pan ?? 0, bus: o.bus ?? 'lead'});
}

function organ(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.2, ev.dur);
  const peak = (o.gain ?? 0.09) * ev.vel;
  const base = freq(ev.midi);
  const amp = sustainEnv(ctx, t, {attack: 0.06, hold: dur, release: 0.22, peak, decay: 0.1, sustain: 0.95});
  const filter = biquad(ctx, 'lowpass', o.cutoff ?? 2600, 0.7);
  const wave = organWave(ctx);
  const ranks = o.ranks ?? [{mult: 1, level: 1}, {mult: 2, level: 0.5}, {mult: 0.5, level: 0.7}, {mult: 3, level: 0.2}];
  for (const rank of ranks) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(base * rank.mult, t);
    const g = ctx.createGain();
    g.gain.value = rank.level;
    osc.connect(g).connect(filter);
    osc.start(t);
    osc.stop(t + dur + 0.3);
  }
  filter.connect(amp);
  // Tremulant.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = o.tremRate ?? 5.6;
  const lg = ctx.createGain();
  lg.gain.value = o.trem ?? 0.08;
  lfo.connect(lg).connect(amp.gain);
  lfo.start(t);
  lfo.stop(t + dur + 0.3);
  route(scene, amp, {pan: ev.pan ?? 0, bus: o.bus ?? 'pad'});
}

// ------------------------------------------------------------------ FM
function fmTone(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.1, ev.dur);
  const base = freq(ev.midi);
  const peak = (o.gain ?? 0.16) * ev.vel;
  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(base, t);
  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(base * (o.ratio ?? 1), t);
  const index = ctx.createGain();
  index.gain.setValueAtTime((o.index ?? 2.5) * base, t);
  if (o.indexDecay) {
    index.gain.exponentialRampToValueAtTime(Math.max(0.01, base * (o.indexEnd ?? 0.3)), t + o.indexDecay);
  }
  mod.connect(index).connect(carrier.frequency);
  const amp = o.sustain
    ? sustainEnv(ctx, t, {attack: o.attack ?? 0.01, hold: dur, release: o.release ?? 0.08, peak, decay: 0.08, sustain: 0.85})
    : percEnv(ctx, t, {attack: o.attack ?? 0.004, decay: Math.max(0.1, o.decay ?? dur), peak, release: 0.06});
  const filter = biquad(ctx, 'lowpass', o.cutoff ?? 5200, 0.6);
  carrier.connect(filter).connect(amp);
  if (o.vibrato) vibrato(ctx, carrier.detune, t + 0.1, dur, o.vibrato);
  route(scene, amp, {pan: ev.pan ?? 0, bus: o.bus ?? 'lead'});
  carrier.start(t);
  carrier.stop(t + (o.sustain ? dur + (o.release ?? 0.08) : (o.decay ?? dur)) + 0.1);
  mod.start(t);
  mod.stop(t + (o.sustain ? dur + (o.release ?? 0.08) : (o.decay ?? dur)) + 0.1);
}

// ------------------------------------------------------------------ drums & FX
function woodblock(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (o.gain ?? 0.12) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(o.freq ?? 1150, t);
  osc.frequency.exponentialRampToValueAtTime((o.freq ?? 1150) * 0.92, t + 0.03);
  const amp = percEnv(ctx, t, {attack: 0.001, decay: o.decay ?? 0.05, peak, release: 0.02});
  osc.connect(amp);
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 1, seed: 97, channels: 1});
  const bp = biquad(ctx, 'bandpass', 2200, 1.3);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * 0.7, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
  n.connect(bp).connect(ng).connect(amp);
  n.start(t);
  n.stop(t + 0.04);
  route(scene, amp, {pan: ev.pan ?? 0.1, bus: 'perc'});
  osc.start(t);
  osc.stop(t + 0.12);
}

function sistrum(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (o.gain ?? 0.07) * ev.vel;
  const ratios = [3.2, 4.4, 5.1, 6.6];
  for (const r of ratios) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880 * r * (1 + hashUnit('sis', ev.t) * 0.01), t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak / ratios.length, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    g.gain.linearRampToValueAtTime(0, t + 0.26);
    osc.connect(g);
    route(scene, g, {pan: ev.pan ?? -0.2, bus: 'bell'});
    osc.start(t);
    osc.stop(t + 0.28);
  }
  shaker(scene, {...ev, vel: ev.vel * 0.6}, {gain: 0.05, decay: 0.05, bp: 9000, pan: -0.2});
}

function rainstick(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.3, ev.dur);
  const peak = (o.gain ?? 0.06) * ev.vel;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 3, seed: 101, channels: 1});
  n.loop = true;
  const bp = biquad(ctx, 'bandpass', 4200, 0.6);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.15);
  amp.gain.linearRampToValueAtTime(0, t + dur);
  const trem = ctx.createOscillator();
  trem.type = 'square';
  trem.frequency.value = o.grain ?? 18;
  const tg = ctx.createGain();
  tg.gain.value = 0.6;
  trem.connect(tg).connect(amp.gain);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.3, bus: 'perc'});
  n.start(t);
  n.stop(t + dur + 0.05);
  trem.start(t);
  trem.stop(t + dur + 0.05);
}

function windNoise(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.3, ev.dur);
  const peak = (o.gain ?? 0.14) * ev.vel;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 5, seed: o.seed ?? 107, channels: 2, colour: 'pink'});
  n.loop = true;
  const bp = biquad(ctx, 'bandpass', o.from ?? 420, o.q ?? 0.5);
  bp.frequency.setValueAtTime(o.from ?? 420, t);
  bp.frequency.exponentialRampToValueAtTime(o.to ?? 1300, t + dur * 0.7);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + Math.min(0.3, dur * 0.2));
  amp.gain.setValueAtTime(peak, t + dur * 0.7);
  amp.gain.linearRampToValueAtTime(peak * 0.3, t + dur);
  amp.gain.linearRampToValueAtTime(0, t + dur + 0.1);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.1, bus: 'fx'});
  n.start(t, hashUnit('wind', ev.t) * 2);
  n.stop(t + dur + 0.12);
}

function waterDrop(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (o.gain ?? 0.14) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const f0 = o.freq ?? 900;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f0 * 2.6, t + 0.025);
  osc.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.12);
  const amp = percEnv(ctx, t, {attack: 0.002, decay: 0.16, peak, release: 0.05});
  osc.connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.2, bus: 'fx'});
  osc.start(t);
  osc.stop(t + 0.25);
}

function bird(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (o.gain ?? 0.055) * ev.vel;
  const base = o.freq ?? 2600;
  const count = o.count ?? 3;
  for (let i = 0; i < count; i++) {
    const at0 = t + i * (o.gap ?? 0.085);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * (1 + i * 0.08), at0);
    osc.frequency.exponentialRampToValueAtTime(base * (2.1 + i * 0.1), at0 + 0.035);
    osc.frequency.exponentialRampToValueAtTime(base * (1.2 + i * 0.05), at0 + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(peak, at0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at0 + 0.08);
    g.gain.linearRampToValueAtTime(0, at0 + 0.09);
    osc.connect(g);
    route(scene, g, {pan: ev.pan ?? 0.25, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.1);
  }
}

// ------------------------------------------------------------------ world strings
const PLUCK_BRIGHT = new Map();
const PLUCK_SOFT = new Map();
function pluckWaveFor(ctx, kind) {
  const cache = kind === 'soft' ? PLUCK_SOFT : PLUCK_BRIGHT;
  if (!cache.has(ctx)) cache.set(ctx, pluckWave(ctx, kind === 'soft' ? 1.45 : 0.95));
  return cache.get(ctx);
}

function harp(scene, ev) {
  pluckTone(scene, ev, {
    waveTable: pluckWaveFor(ctxOf(scene), 'soft'), gain: 0.2, decay: Math.min(2.8, Math.max(0.9, ev.dur * 1.6)),
    cutoff: 5200, cutoffEnd: 1300, secondGain: 0.18, spread: 3, q: 0.6,
  });
}

function pipa(scene, ev) {
  const ctx = ctxOf(scene);
  pluckTone(scene, ev, {
    waveTable: pluckWaveFor(ctx, 'bright'), gain: 0.17, decay: Math.min(1.6, Math.max(0.18, ev.dur * 0.95)),
    cutoff: 8200, cutoffEnd: 1500, noise: 0.25, noiseFreq: 3600, noiseDecay: 0.03, attack: 0.002,
  });
  if (ev.params?.tremolo) {
    const t = at(ev);
    const repeats = Math.max(2, Math.round(ev.dur / 0.055));
    for (let i = 1; i < repeats; i++) {
      const child = {...ev, t: t + i * 0.055, dur: 0.08, vel: ev.vel * (0.45 + 0.3 * Math.sin(i))};
      pluckTone(scene, child, {
        waveTable: pluckWaveFor(ctx, 'bright'), gain: 0.1, decay: 0.09, cutoff: 6000, cutoffEnd: 2000, second: false,
      });
    }
  }
}

function guqin(scene, ev) {
  const ctx = ctxOf(scene);
  pluckTone(scene, ev, {
    waveTable: pluckWaveFor(ctx, 'soft'), gain: 0.19, decay: Math.min(4.0, Math.max(1.0, ev.dur * 2.2)),
    cutoff: 3600, cutoffEnd: 520, secondGain: 0.22, spread: 2, q: 0.7, noise: 0.1, noiseFreq: 1800,
    slideFrom: ev.params?.slide ?? 0, slideTime: 0.12,
  });
  if (ev.params?.harmonic) {
    metalStack(scene, ev, {gain: 0.06, partials: [2, 3, 4.2], decays: [1.4, 1.0, 0.6], strike: 0.12, seed: 131});
  }
}

function shamisen(scene, ev) {
  const ctx = ctxOf(scene);
  pluckTone(scene, ev, {
    waveTable: pluckWaveFor(ctx, 'bright'), gain: 0.18, decay: Math.min(1.2, Math.max(0.22, ev.dur * 0.9)),
    cutoff: 7200, cutoffEnd: 1400, noise: 0.45, noiseFreq: 4200, noiseDecay: 0.025, attack: 0.001,
    q: 1.6, filterType: 'bandpass', second: false,
  });
}

function sitar(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = 0.15 * ev.vel;
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(pluckWaveFor(ctx, 'bright'));
  osc.frequency.setValueAtTime(base, t);
  if (ev.params?.meend) {
    osc.frequency.setValueAtTime(freq(ev.midi - ev.params.meend), t);
    osc.frequency.exponentialRampToValueAtTime(base, t + (ev.params.meendTime ?? 0.22));
  }
  const waveshaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * 4.5) * 0.8;
  }
  waveshaper.curve = curve;
  waveshaper.oversample = '2x';
  const bp = biquad(ctx, 'bandpass', 2100, 0.7);
  const amp = percEnv(ctx, t, {attack: 0.002, decay: Math.min(2.6, Math.max(0.5, ev.dur * 1.4)), peak, release: 0.06});
  osc.connect(waveshaper).connect(bp).connect(amp);
  // Sympathetic taraf ring, one octave up and quieter.
  const taraf = ctx.createOscillator();
  taraf.setPeriodicWave(pluckWaveFor(ctx, 'soft'));
  taraf.frequency.setValueAtTime(base * 2, t);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0, t);
  tg.gain.linearRampToValueAtTime(peak * 0.18, t + 0.01);
  tg.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  taraf.connect(tg).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + Math.min(2.6, Math.max(0.5, ev.dur * 1.4)) + 0.1);
  taraf.start(t);
  taraf.stop(t + 1.5);
}

function tanpura(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = 0.06 * ev.vel;
  const amp = sustainEnv(ctx, t, {attack: 0.5, hold: Math.max(1, ev.dur), release: 1.1, peak, decay: 0.4, sustain: 0.8});
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(pluckWaveFor(ctx, 'soft'));
    osc.frequency.value = base * (i === 0 ? 1 : i === 1 ? 1.5 : 2);
    osc.detune.value = (i - 1) * 4;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 0.6 : 0.25;
    const lp = biquad(ctx, 'lowpass', 1200, 0.6);
    osc.connect(g).connect(lp).connect(amp);
    osc.start(t);
    osc.stop(t + Math.max(1, ev.dur) + 1.2);
  }
  route(scene, amp, {pan: -0.15, bus: 'pad'});
}

function metallophone(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = 0.1 * ev.vel;
  const partials = [1, 2.01, 3.02, 4.04, 5.42, 6.8];
  const decays = [1.6, 1.1, 0.75, 0.5, 0.3, 0.2];
  const sum = ctx.createGain();
  sum.gain.value = 1;
  for (let i = 0; i < partials.length; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * partials[i] * (1 + (i === 1 ? 0.002 : 0)), t);
    const g = ctx.createGain();
    const d = decays[i] * (0.7 + ev.dur * 0.2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak / (i + 1.4), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.05);
    osc.connect(g).connect(sum);
    osc.start(t);
    osc.stop(t + d + 0.08);
    if (i === 0) {
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(base * 1.004, t);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0, t);
      g2.gain.linearRampToValueAtTime(peak * 0.5, t + 0.002);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc2.connect(g2).connect(sum);
      osc2.start(t);
      osc2.stop(t + d + 0.08);
    }
  }
  const mallet = ctx.createBufferSource();
  mallet.buffer = noiseBuffer(ctx, {seconds: 1, seed: 151, channels: 1});
  const mf = biquad(ctx, 'bandpass', 3200, 2);
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(peak * 0.8, t);
  mg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  mallet.connect(mf).connect(mg).connect(sum);
  mallet.start(t);
  mallet.stop(t + 0.05);
  route(scene, sum, {pan: ev.pan ?? 0, bus: 'bell'});
}

function gong(scene, ev) {
  metalStack(scene, ev, {
    gain: 0.13, partials: [1, 1.48, 2.09, 2.74, 3.62, 4.9], decays: [4.5, 3.6, 2.9, 2.2, 1.5, 1.1],
    amps: [1, 0.7, 0.5, 0.36, 0.24, 0.16], strike: 0.4, strikeFreq: 900, pitchDrop: 1.02, dropTime: 0.25,
    detuneCents: 4, bus: 'bell',
  });
}

function bianzhong(scene, ev) {
  metalStack(scene, ev, {
    gain: 0.12, partials: [1, 2.02, 2.76, 4.07, 5.43, 7.1], decays: [2.4, 1.8, 1.3, 0.9, 0.6, 0.4],
    amps: [1, 0.66, 0.44, 0.3, 0.2, 0.12], strike: 0.25, strikeFreq: 2400, detuneCents: 3, bus: 'bell',
  });
}

function singingBowl(scene, ev) {
  metalStack(scene, ev, {
    gain: 0.08, partials: [1, 2.71, 5.15, 8.2], decays: [3.4, 2.6, 1.6, 1.0],
    amps: [1, 0.6, 0.34, 0.2], strike: 0.12, strikeFreq: 1800, bus: 'bell',
  });
}

// ------------------------------------------------------------------ dispatch
const INSTRUMENTS = {
  // bowed
  strings: (scene, ev) => strings(scene, ev, ev.params),
  cello: (scene, ev) => strings(scene, ev, {voices: 2, gain: 0.1, cutoff: 1400, attack: 0.1, ...ev.params, bus: 'bass'}),
  doubleBass: (scene, ev) => strings(scene, ev, {voices: 2, gain: 0.11, cutoff: 900, attack: 0.06, release: 0.2, ...ev.params, bus: 'bass'}),
  // voices
  choir: (scene, ev) => formantVoice(scene, ev, {gain: 0.09, f1: 620, f2: 1100, f3: 2500, breath: 0.12, vib: 7, ...ev.params}),
  chant: (scene, ev) => chant(scene, ev, ev.params),
  // flutes
  dizi: (scene, ev) => flute(scene, ev, {gain: 0.11, breath: 0.12, chiff: 0.25, h2: 0.24, h3: 0.07, ...ev.params}),
  ney: (scene, ev) => flute(scene, ev, {gain: 0.1, breath: 0.2, chiff: 0.16, h2: 0.12, h3: 0.04, cutoff: 3600, ...ev.params}),
  xiao: (scene, ev) => flute(scene, ev, {gain: 0.095, breath: 0.24, chiff: 0.1, h2: 0.1, h3: 0.03, cutoff: 3000, vib: 4, ...ev.params}),
  ocarina: (scene, ev) => flute(scene, ev, {gain: 0.11, breath: 0.12, chiff: 0.08, h2: 0.18, h3: 0.02, cutoff: 3200, ...ev.params}),
  suling: (scene, ev) => flute(scene, ev, {gain: 0.09, breath: 0.22, chiff: 0.12, h2: 0.1, ...ev.params}),
  // plucked
  harp: (scene, ev) => harp(scene, ev),
  pipa: (scene, ev) => pipa(scene, ev),
  ruan: (scene, ev) => pluckTone(scene, ev, {waveTable: pluckWaveFor(ctxOf(scene), 'soft'), gain: 0.16, decay: Math.min(2.2, ev.dur * 1.3), cutoff: 4200, cutoffEnd: 900, q: 1.2}),
  guqin: (scene, ev) => guqin(scene, ev),
  shamisen: (scene, ev) => shamisen(scene, ev),
  koto: (scene, ev) => pluckTone(scene, ev, {waveTable: pluckWaveFor(ctxOf(scene), 'bright'), gain: 0.16, decay: 1.2, cutoff: 6800, cutoffEnd: 1200, noise: 0.12, noiseFreq: 2800}),
  sitar: (scene, ev) => sitar(scene, ev),
  tanpura: (scene, ev) => tanpura(scene, ev),
  // metal
  bianzhong: (scene, ev) => bianzhong(scene, ev),
  gamelan: (scene, ev) => metallophone(scene, ev),
  gong: (scene, ev) => gong(scene, ev),
  bowl: (scene, ev) => singingBowl(scene, ev),
  bell: (scene, ev) => metalStack(scene, ev, ev.params),
  // keys
  piano: (scene, ev) => piano(scene, ev, ev.params),
  organ: (scene, ev) => organ(scene, ev, ev.params),
  epiano: (scene, ev) => fmTone(scene, ev, {ratio: 1, index: 2.6, indexDecay: 0.9, indexEnd: 0.25, gain: 0.15, sustain: true, release: 0.25, tremRate: 5, ...ev.params}),
  // winds
  sax: (scene, ev) => fmTone(scene, ev, {ratio: 1, index: 2.2, indexDecay: 0.6, indexEnd: 0.6, gain: 0.13, sustain: true, attack: 0.03, release: 0.12, cutoff: 3200, vibrato: {rate: 5.3, depth: 9}, ...ev.params}),
  // drums
  djembe: (scene, ev) => membrane(scene, ev, {freq: ev.params?.slap ? 210 : 168, endFreq: ev.params?.slap ? 150 : 78, gain: ev.params?.slap ? 0.24 : 0.34, decay: ev.params?.slap ? 0.18 : 0.42, noise: 0.5, noiseFreq: 1800, seed: 211}),
  darbuka: (scene, ev) => membrane(scene, ev, {freq: 240, endFreq: 140, gain: 0.26, decay: 0.2, noise: 0.45, noiseFreq: 2600, seed: 213}),
  tabla: (scene, ev) => {
    membrane(scene, ev, {freq: ev.params?.bayan ? 120 : 320, endFreq: ev.params?.bayan ? 90 : 290, gain: 0.24, decay: ev.params?.bayan ? 0.5 : 0.22, noise: 0.3, noiseFreq: 2200, seed: 217});
    if (!ev.params?.bayan) metalStack(scene, ev, {gain: 0.03, partials: [1.5, 2.1], decays: [0.3, 0.2], strike: 0.1, seed: 219, bus: 'perc'});
  },
  frameDrum: (scene, ev) => membrane(scene, ev, {freq: 118, endFreq: 82, gain: 0.3, decay: 0.5, noise: 0.55, noiseFreq: 1200, seed: 223}),
  taiko: (scene, ev) => membrane(scene, ev, {freq: 92, endFreq: 48, gain: 0.46, decay: 0.85, noise: 0.6, noiseFreq: 420, seed: 227}),
  kendang: (scene, ev) => membrane(scene, ev, {freq: 150, endFreq: 100, gain: 0.3, decay: 0.26, noise: 0.35, noiseFreq: 1500, seed: 229}),
  logDrum: (scene, ev) => membrane(scene, ev, {freq: 420, endFreq: 300, gain: 0.26, decay: 0.16, noise: 0.3, noiseFreq: 1200, seed: 233}),
  timpani: (scene, ev) => membrane(scene, ev, {freq: freq(ev.midi), endFreq: freq(ev.midi) * 0.98, gain: 0.34, decay: 1.8, noise: 0.25, noiseFreq: 300, seed: 239, body: 0.4}),
  kick: (scene, ev) => membrane(scene, ev, {freq: 140, endFreq: 42, gain: 0.42, decay: 0.32, noise: 0.15, noiseFreq: 3000, seed: 241}),
  // percussion
  shaker: (scene, ev) => shaker(scene, ev, ev.params),
  woodblock: (scene, ev) => woodblock(scene, ev, ev.params),
  sistrum: (scene, ev) => sistrum(scene, ev),
  rainstick: (scene, ev) => rainstick(scene, ev, ev.params),
  // textures
  wind: (scene, ev) => windNoise(scene, ev, ev.params),
  water: (scene, ev) => waterDrop(scene, ev, ev.params),
  bird: (scene, ev) => bird(scene, ev, ev.params),
};

export function playInstrument(scene, ev) {
  const fn = INSTRUMENTS[ev.inst];
  if (!fn) throw new Error('unknown instrument: ' + ev.inst);
  fn(scene, ev);
}

export {INSTRUMENTS};
