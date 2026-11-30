// Modern / digital-era voices: chiptune channels, 2000s chat bells, 2020s pop
// production and the clean code-aesthetic piano-synth stack. Same contract as
// instruments.js: (scene, event) => void, every source enveloped to silence.

import {
  hashUnit, noiseBuffer, pulseWave, percEnv, sustainEnv, vibrato, biquad,
} from './dsp.js';
import {freq} from './theory.js';
import {route} from './instruments.js';

const ctxOf = (scene) => scene.ctx;
const at = (ev) => Math.max(0, ev.t);

function noiseHit(scene, ev, o = {}) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = o.dur ?? 0.05;
  const peak = (o.gain ?? 0.1) * ev.vel;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, {seconds: 2, seed: o.seed ?? 601, channels: 1});
  let node = n;
  if (o.hp) {
    const hp = biquad(ctx, 'highpass', o.hp, o.q ?? 0.7);
    node.connect(hp);
    node = hp;
  }
  if (o.bp) {
    const bp = biquad(ctx, 'bandpass', o.bp, o.bpQ ?? 1);
    node.connect(bp);
    node = bp;
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + (o.attack ?? 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
  node.connect(g);
  route(scene, g, {pan: ev.pan ?? o.pan ?? 0, bus: o.bus ?? 'perc'});
  n.start(t);
  n.stop(t + dur + 0.03);
  return g;
}

// ------------------------------------------------------------------ chiptune
export function noiseDrum(scene, ev) {
  if (ev.params?.hat) {
    noiseHit(scene, ev, {hp: 7200, dur: 0.035, gain: 0.06, seed: 611, pan: ev.pan ?? 0.18});
    return;
  }
  const ctx = ctxOf(scene);
  const t = at(ev);
  noiseHit(scene, ev, {hp: 900, dur: 0.09, gain: 0.11, seed: 613});
  // Snare body.
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
  const g = percEnv(ctx, t, {attack: 0.002, decay: 0.09, peak: 0.06 * ev.vel, release: 0.02});
  osc.connect(g);
  route(scene, g, {pan: 0, bus: 'perc'});
  osc.start(t);
  osc.stop(t + 0.14);
}

export function pulseLead(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.06, ev.dur);
  const peak = (ev.params?.gain ?? 0.085) * ev.vel;
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(pulseWave(ctx, ev.params?.duty ?? 0.25));
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  if (ev.params?.slide) {
    osc.frequency.setValueAtTime(freq(ev.midi - ev.params.slide), t);
    osc.frequency.linearRampToValueAtTime(freq(ev.midi), t + 0.04);
  }
  const lp = biquad(ctx, 'lowpass', ev.params?.cutoff ?? 5200, 0.8);
  const g = ctx.createGain();
  const hold = Math.max(0.05, dur * 0.82);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak * 0.82, t + Math.min(hold, dur * 0.4));
  g.gain.setValueAtTime(peak * 0.7, t + hold);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(lp).connect(g);
  if (dur > 0.6) vibrato(ctx, osc.detune, t + 0.2, dur - 0.2, {rate: 5.6, depth: 8, delay: 0.1});
  route(scene, g, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function triangleBass(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.08, ev.dur);
  const peak = (ev.params?.gain ?? 0.11) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak * 0.8, t + Math.min(0.16, dur * 0.6));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g);
  route(scene, g, {pan: 0, bus: 'bass'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function chipStab(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.045 * ev.vel, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (ev.dur ?? 0.2));
  const lp = biquad(ctx, 'lowpass', 4200, 0.7);
  for (const duty of [0.5, 0.125]) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(pulseWave(ctx, duty));
    osc.frequency.setValueAtTime(freq(ev.midi), t);
    osc.detune.value = duty === 0.5 ? -5 : 5;
    osc.connect(lp);
    osc.start(t);
    osc.stop(t + (ev.dur ?? 0.2) + 0.03);
  }
  lp.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'pad'});
}

// ------------------------------------------------------------------ chat era
export function fmBell(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.1, ev.dur);
  const peak = (ev.params?.gain ?? 0.1) * ev.vel;
  const base = freq(ev.midi);
  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(base, t);
  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(base * (ev.params?.ratio ?? 3.01), t);
  const index = ctx.createGain();
  index.gain.setValueAtTime((ev.params?.index ?? 2.2) * base, t);
  index.gain.exponentialRampToValueAtTime(base * 0.05, t + (ev.params?.indexDecay ?? 0.5));
  mod.connect(index).connect(carrier.frequency);
  const g = ctx.createGain();
  const hold = Math.max(0.05, dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(peak * 0.22, t + Math.min(hold, 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + 0.03);
  carrier.connect(g);
  route(scene, g, {pan: ev.pan ?? 0.1, bus: 'lead'});
  carrier.start(t);
  carrier.stop(t + hold + 0.06);
  mod.start(t);
  mod.stop(t + hold + 0.06);
}

export function softPad(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.3, ev.dur);
  const peak = (ev.params?.gain ?? 0.03) * ev.vel;
  const g = sustainEnv(ctx, t, {attack: ev.params?.attack ?? 0.35, hold: dur, release: 0.6, peak, decay: 0.2, sustain: 0.9});
  const lp = biquad(ctx, 'lowpass', ev.params?.cutoff ?? 1800, 0.6);
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq(ev.midi), t);
    osc.detune.value = (i - 1) * 7;
    const og = ctx.createGain();
    og.gain.value = 1 / 3;
    osc.connect(og).connect(lp);
    osc.start(t);
    osc.stop(t + dur + 0.7);
  }
  lp.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'pad'});
}

export function uiTick(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1800 + hashUnit('ui', ev.t) * 1200, t);
  const g = percEnv(ctx, t, {attack: 0.001, decay: 0.02, peak: 0.03 * ev.vel, release: 0.01});
  osc.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'perc'});
  osc.start(t);
  osc.stop(t + 0.05);
}

// ------------------------------------------------------------------ pop / modern
export function popPluck(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.08, ev.dur);
  const peak = (ev.params?.gain ?? 0.12) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(freq(ev.midi) * 2.005, t);
  const lp = biquad(ctx, 'lowpass', 7000, 2.2);
  lp.frequency.setValueAtTime(7000, t);
  lp.frequency.exponentialRampToValueAtTime(900, t + Math.min(0.3, dur));
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.005);
  g.gain.setValueAtTime(peak * 0.6, t + Math.min(0.12, dur * 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
  const g2 = ctx.createGain();
  g2.gain.value = 0.35;
  osc.connect(lp);
  osc2.connect(g2).connect(lp);
  lp.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.04);
  osc2.start(t);
  osc2.stop(t + dur + 0.04);
}

export function subBass(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.1, ev.dur);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16 * ev.vel, t + 0.008);
  g.gain.setValueAtTime(0.16 * ev.vel, t + Math.max(0.03, dur - 0.08));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g);
  route(scene, g, {pan: 0, bus: 'bass'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function clap(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.09 * ev.vel;
  for (let i = 0; i < 3; i++) {
    const at0 = t + i * 0.011;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx, {seconds: 1, seed: 621 + i, channels: 1});
    const bp = biquad(ctx, 'bandpass', 1400, 1.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(peak * (i === 2 ? 1 : 0.7), at0 + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, at0 + (i === 2 ? 0.14 : 0.03));
    n.connect(bp).connect(g);
    route(scene, g, {pan: ev.pan ?? 0, bus: 'perc'});
    n.start(at0);
    n.stop(at0 + 0.16);
  }
}

export function synthArp(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.05, ev.dur);
  const peak = (ev.params?.gain ?? 0.055) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq(ev.midi) * 2, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
  const lp = biquad(ctx, 'lowpass', 5000, 1);
  const g2 = ctx.createGain();
  g2.gain.value = 0.2;
  osc.connect(lp).connect(g);
  osc2.connect(g2).connect(g);
  route(scene, g, {pan: ev.pan ?? -0.12, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.04);
  osc2.start(t);
  osc2.stop(t + dur + 0.04);
}

export function celesta(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const base = freq(ev.midi);
  const peak = 0.07 * ev.vel;
  const partials = [1, 4.02, 6.9, 9.1];
  const decays = [1.2, 0.5, 0.3, 0.18];
  const sum = ctx.createGain();
  for (let i = 0; i < partials.length; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * partials[i], t);
    const g = ctx.createGain();
    const d = decays[i];
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak / (i + 1.2), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(sum);
    osc.start(t);
    osc.stop(t + d + 0.05);
  }
  route(scene, sum, {pan: ev.pan ?? 0.2, bus: 'bell'});
}

export function theremin(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.4, ev.dur);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq(ev.midi - 3), t);
  osc.frequency.linearRampToValueAtTime(freq(ev.midi), t + 0.4);
  const g = sustainEnv(ctx, t, {attack: 0.3, hold: dur, release: 0.7, peak: 0.055 * ev.vel, decay: 0.2, sustain: 0.9});
  const vib = ctx.createOscillator();
  vib.frequency.value = 6.2;
  const vg = ctx.createGain();
  vg.gain.value = 18;
  vib.connect(vg).connect(osc.detune);
  osc.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.8);
  vib.start(t);
  vib.stop(t + dur + 0.8);
}

export function pureSine(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.1, ev.dur);
  const peak = (ev.params?.gain ?? 0.055) * ev.vel;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq(ev.midi), t);
  if (ev.params?.glide) {
    osc.frequency.setValueAtTime(freq(ev.midi + ev.params.glide), t);
    osc.frequency.exponentialRampToValueAtTime(freq(ev.midi), t + (ev.params.glideTime ?? 0.2));
  }
  const h2 = ctx.createOscillator();
  h2.type = 'sine';
  h2.frequency.setValueAtTime(freq(ev.midi) * 2, t);
  const hg = ctx.createGain();
  hg.gain.value = 0.04;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.012);
  g.gain.setValueAtTime(peak, t + Math.max(0.02, dur - 0.06));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g);
  h2.connect(hg).connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
  h2.start(t);
  h2.stop(t + dur + 0.02);
}

export const SYNTHS = {
  pulseLead,
  triangleBass,
  chipStab,
  fmBell,
  softPad,
  uiTick,
  popPluck,
  subBass,
  clap,
  noiseDrum,
  synthArp,
  celesta,
  theremin,
  pureSine,
};

