// Sound effects and foley, all synthesised: the bicycle bell, chain and spokes
// that glue the whole film together, plus each era's visible gags (brush strokes,
// stamps, coin pickups, chat bubbles, shutter clicks, tape stop...).
//
// SFX are scheduled exactly like notes: a pure function of (scene, event).

import {
  hashUnit, noiseBuffer, percEnv, sustainEnv, biquad, vibrato, setCurve,
} from './dsp.js';
import {freq} from './theory.js';
import {route} from './instruments.js';

const ctxOf = (scene) => scene.ctx;
const at = (ev) => Math.max(0, ev.t);

function noiseSource(scene, seed, seconds = 3) {
  const ctx = ctxOf(scene);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, {seconds, seed, channels: 2, colour: 'white'});
  return src;
}

function blipGain(ctx, t, attack, decay, peak, release = 0.02) {
  return percEnv(ctx, t, {attack, decay, peak, release});
}

// ------------------------------------------------------------------ bicycle
/**
 * The signature bicycle bell: two inharmonic bronze plates plus a clapper tick.
 * A "ding-ding" is two strikes ~105 ms apart; strike 2 is a little softer and
 * 3 cents lower, which is what makes a real bell sound hand-rung.
 */
export function ringBell(scene, ev) {
  const ctx = ctxOf(scene);
  const strikes = ev.params?.strikes ?? 2;
  const spread = ev.params?.spread ?? 0.105;
  const peak = (ev.params?.gain ?? 0.15) * (ev.vel ?? 1);
  const base = ev.params?.freq ?? 2637;
  for (let s = 0; s < strikes; s++) {
    const t = at(ev) + s * spread;
    const level = peak * (s === 0 ? 1 : 0.78);
    const detune = s === 0 ? 0 : -3;
    const partials = [1, 1.498, 2.001, 2.52];
    const decays = [1.35, 0.95, 0.62, 0.42];
    const amps = [1, 0.55, 0.3, 0.16];
    const sum = ctx.createGain();
    sum.gain.value = 1;
    for (let i = 0; i < partials.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f = base * partials[i] * Math.pow(2, detune / 1200);
      osc.frequency.setValueAtTime(f * 1.004, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      const g = ctx.createGain();
      const d = decays[i] * (ev.params?.tail ?? 1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * amps[i], t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      g.gain.linearRampToValueAtTime(0, t + d + 0.05);
      osc.connect(g).connect(sum);
      osc.start(t);
      osc.stop(t + d + 0.08);
    }
    // Clapper: a very short bright tick before the plate speaks.
    const n = noiseSource(scene, 401 + s);
    const hp = biquad(ctx, 'highpass', 4800, 0.7);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(level * 0.9, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    n.connect(hp).connect(ng).connect(sum);
    n.start(t);
    n.stop(t + 0.02);
    route(scene, sum, {pan: ev.pan ?? 0.12, bus: 'bell'});
  }
}

/** Chain / freewheel tick cluster. */
export function chainTick(scene, ev) {
  const ctx = ctxOf(scene);
  const t0 = at(ev);
  const count = ev.params?.count ?? 3;
  const gap = ev.params?.gap ?? 0.055;
  const peak = (ev.params?.gain ?? 0.085) * (ev.vel ?? 1);
  for (let i = 0; i < count; i++) {
    const t = t0 + i * gap;
    const n = noiseSource(scene, 411 + i);
    const bp = biquad(ctx, 'bandpass', 3200 + hashUnit('chain', i, ev.t) * 2600, 2.4);
    const g = blipGain(ctx, t, 0.001, 0.02, peak * (0.6 + 0.4 * hashUnit('chv', i, ev.t)));
    n.connect(bp).connect(g);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500 + hashUnit('chf', i, ev.t) * 900, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.02);
    const og = ctx.createGain();
    og.gain.value = 0.35;
    osc.connect(og).connect(g);
    route(scene, g, {pan: ev.pan ?? -0.18, bus: 'perc'});
    n.start(t);
    n.stop(t + 0.05);
    osc.start(t);
    osc.stop(t + 0.05);
  }
}

/** Spoke shimmer / freewheel whirr. */
export function spokes(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.1, ev.dur ?? 0.6);
  const peak = (ev.params?.gain ?? 0.05) * (ev.vel ?? 1);
  const n = noiseSource(scene, 421);
  n.loop = true;
  const bp = biquad(ctx, 'bandpass', 5200, 1.2);
  const trem = ctx.createOscillator();
  trem.frequency.value = 22;
  const tg = ctx.createGain();
  tg.gain.value = peak * 0.5;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.05);
  amp.gain.linearRampToValueAtTime(0, t + dur);
  trem.connect(tg).connect(amp.gain);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.25, bus: 'perc'});
  n.start(t);
  n.stop(t + dur + 0.02);
  trem.start(t);
  trem.stop(t + dur + 0.02);
}

// ------------------------------------------------------------------ gestures
export function brush(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = Math.max(0.08, ev.dur ?? 0.2);
  const peak = (ev.params?.gain ?? 0.07) * (ev.vel ?? 1);
  const n = noiseSource(scene, 431);
  const bp = biquad(ctx, 'bandpass', ev.params?.from ?? 900, 1.4);
  bp.frequency.setValueAtTime(ev.params?.from ?? 900, t);
  bp.frequency.exponentialRampToValueAtTime(ev.params?.to ?? 2600, t + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + dur * 0.25);
  amp.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? -0.2, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.02);
}

export function handprint(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.22 * (ev.vel ?? 1);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
  const amp = percEnv(ctx, t, {attack: 0.002, decay: 0.18, peak, release: 0.04});
  osc.connect(amp);
  const n = noiseSource(scene, 441);
  const lp = biquad(ctx, 'lowpass', 900, 0.8);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * 0.8, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  n.connect(lp).connect(ng).connect(amp);
  n.start(t);
  n.stop(t + 0.12);
  route(scene, amp, {pan: ev.pan ?? 0, bus: 'perc'});
  osc.start(t);
  osc.stop(t + 0.26);
}

export function stamp(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.2 * (ev.vel ?? 1);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  const amp = percEnv(ctx, t, {attack: 0.001, decay: 0.2, peak, release: 0.03});
  osc.connect(amp);
  const n = noiseSource(scene, 451);
  const bp = biquad(ctx, 'bandpass', 1400, 0.8);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * 0.7, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  n.connect(bp).connect(ng).connect(amp);
  n.start(t);
  n.stop(t + 0.08);
  route(scene, amp, {pan: ev.pan ?? 0, bus: 'perc'});
  osc.start(t);
  osc.stop(t + 0.3);
}

export function paper(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.3;
  const peak = 0.06 * (ev.vel ?? 1);
  const n = noiseSource(scene, 461);
  const hp = biquad(ctx, 'highpass', 2500, 0.6);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  for (let i = 0; i < 6; i++) {
    const u = i / 6;
    amp.gain.linearRampToValueAtTime(peak * (0.3 + hashUnit('paper', i, ev.t) * 0.9), t + dur * u + 0.01);
  }
  amp.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(hp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.2, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.02);
}

export function whoosh(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.5;
  const peak = 0.12 * (ev.vel ?? 1);
  const n = noiseSource(scene, 471);
  const bp = biquad(ctx, 'bandpass', 300, 1.1);
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.exponentialRampToValueAtTime(ev.params?.to ?? 3200, t + dur * 0.6);
  bp.frequency.exponentialRampToValueAtTime(600, t + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + dur * 0.45);
  amp.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.3, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.02);
}

export function riser(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 1;
  const peak = 0.1 * (ev.vel ?? 1);
  const n = noiseSource(scene, 481);
  const bp = biquad(ctx, 'bandpass', 400, 2);
  bp.frequency.setValueAtTime(400, t);
  bp.frequency.exponentialRampToValueAtTime(6000, t + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + dur);
  amp.gain.linearRampToValueAtTime(0, t + dur + 0.03);
  n.connect(bp).connect(amp);
  route(scene, amp, {pan: 0, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.05);
  // Subtle pitched rise underneath.
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(110, t);
  osc.frequency.exponentialRampToValueAtTime(880, t + dur);
  const lp = biquad(ctx, 'lowpass', 1200, 0.7);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(peak * 0.35, t + dur);
  og.gain.linearRampToValueAtTime(0, t + dur + 0.03);
  osc.connect(lp).connect(og).connect(amp);
  osc.start(t);
  osc.stop(t + dur + 0.06);
}

export function impact(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (ev.params?.gain ?? 0.3) * (ev.vel ?? 1);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const f0 = ev.params?.f0 ?? 120;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.35, t + 0.25);
  const amp = percEnv(ctx, t, {attack: 0.002, decay: 0.4, peak, release: 0.1});
  osc.connect(amp);
  const n = noiseSource(scene, 491);
  const lp = biquad(ctx, 'lowpass', 1200, 0.8);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * 0.9, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  n.connect(lp).connect(ng).connect(amp);
  n.start(t);
  n.stop(t + 0.25);
  route(scene, amp, {pan: 0, bus: 'fx'});
  osc.start(t);
  osc.stop(t + 0.55);
}

export function shimmer(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (ev.params?.gain ?? 0.07) * (ev.vel ?? 1);
  const base = ev.params?.freq ?? 1760;
  const sum = ctx.createGain();
  for (let i = 0; i < 7; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * (1 + i * 0.26), t + i * 0.03);
    const g = ctx.createGain();
    const d = 0.5 + i * 0.12;
    g.gain.setValueAtTime(0, t + i * 0.03);
    g.gain.linearRampToValueAtTime(peak / (i + 2), t + i * 0.03 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.03 + d);
    osc.connect(g).connect(sum);
    osc.start(t + i * 0.03);
    osc.stop(t + i * 0.03 + d + 0.05);
  }
  route(scene, sum, {pan: ev.pan ?? 0, bus: 'bell'});
}

export function click(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.1 * (ev.vel ?? 1);
  const n = noiseSource(scene, 501);
  const bp = biquad(ctx, 'bandpass', ev.params?.freq ?? 2400, 2.5);
  const g = percEnv(ctx, t, {attack: 0.001, decay: 0.015, peak, release: 0.01});
  n.connect(bp).connect(g);
  n.start(t);
  n.stop(t + 0.04);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'fx'});
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(ev.params?.tone ?? 1800, t);
  const og = ctx.createGain();
  og.gain.value = 0.3;
  osc.connect(og).connect(g);
  osc.start(t);
  osc.stop(t + 0.04);
}

export function pop(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = (ev.params?.gain ?? 0.12) * (ev.vel ?? 1);
  const f0 = ev.params?.freq ?? 700;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f0 * 2.4, t + 0.03);
  const amp = percEnv(ctx, t, {attack: 0.002, decay: 0.09, peak, release: 0.02});
  osc.connect(amp);
  route(scene, amp, {pan: ev.pan ?? 0.2, bus: 'fx'});
  osc.start(t);
  osc.stop(t + 0.14);
}

export function bubble(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  for (let i = 0; i < 3; i++) {
    const at0 = t + i * 0.045;
    const base = 420 + i * 120;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, at0);
    osc.frequency.exponentialRampToValueAtTime(base * 2.2, at0 + 0.05);
    const g = percEnv(ctx, at0, {attack: 0.002, decay: 0.07, peak: 0.07 * (ev.vel ?? 1), release: 0.02});
    osc.connect(g);
    route(scene, g, {pan: -0.2 + i * 0.2, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.1);
  }
}

export function coin(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.1 * (ev.vel ?? 1);
  const notes = ev.params?.notes ?? [83, 88];
  notes.forEach((m, i) => {
    const at0 = t + i * 0.075;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq(m), at0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(peak, at0 + 0.004);
    g.gain.setValueAtTime(peak * 0.7, at0 + 0.05);
    g.gain.linearRampToValueAtTime(0, at0 + 0.09);
    const lp = biquad(ctx, 'lowpass', 7000, 0.7);
    osc.connect(lp).connect(g);
    route(scene, g, {pan: ev.pan ?? 0.15, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.11);
  });
}

export function oneUp(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const sequence = ev.params?.notes ?? [72, 76, 79, 84, 88, 91, 96];
  sequence.forEach((m, i) => {
    const at0 = t + i * 0.055;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq(m), at0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(0.075 * (ev.vel ?? 1), at0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at0 + 0.09);
    const lp = biquad(ctx, 'lowpass', 6200, 1);
    osc.connect(lp).connect(g);
    route(scene, g, {pan: 0.1, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.11);
  });
}

export function jump(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.exponentialRampToValueAtTime(760, t + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.08, t + 0.005);
  g.gain.linearRampToValueAtTime(0, t + 0.2);
  const lp = biquad(ctx, 'lowpass', 5000, 1);
  osc.connect(lp).connect(g);
  route(scene, g, {pan: 0, bus: 'fx'});
  osc.start(t);
  osc.stop(t + 0.22);
}

export function likePop(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.12 * (ev.vel ?? 1);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(1760, t + 0.06);
  const g = percEnv(ctx, t, {attack: 0.002, decay: 0.18, peak, release: 0.03});
  osc.connect(g);
  route(scene, g, {pan: 0.15, bus: 'fx'});
  osc.start(t);
  osc.stop(t + 0.24);
  shimmer(scene, {...ev, t: t + 0.01, dur: 0.3, vel: 0.5, params: {gain: 0.04, freq: 2637}});
}

export function messagePop(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.1 * (ev.vel ?? 1);
  const patterns = [
    [1318, 1760],
    [1568, 2093],
    [1175, 1568],
  ];
  const notes = ev.params?.notes ?? patterns[Math.floor(hashUnit('msg', ev.t) * patterns.length) % patterns.length];
  notes.forEach((f, i) => {
    const at0 = t + i * 0.06;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, at0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(peak, at0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at0 + 0.14);
    osc.connect(g);
    route(scene, g, {pan: 0.25, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.16);
  });
}

export function windowShake(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.8;
  // UI wobble: a lowpassed noise + a wobbly square, both gated by a fast decay.
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(110, t + dur * 0.5);
  const wob = ctx.createOscillator();
  wob.frequency.value = 18;
  const wg = ctx.createGain();
  wg.gain.value = 22;
  wob.connect(wg).connect(osc.frequency);
  const lp = biquad(ctx, 'lowpass', 900, 1.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.075, t + 0.01);
  g.gain.setValueAtTime(0.075, t + 0.18);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(lp).connect(g);
  route(scene, g, {pan: 0, bus: 'fx'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
  wob.start(t);
  wob.stop(t + dur + 0.02);
}

export function shutter(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const peak = 0.13 * (ev.vel ?? 1);
  for (let i = 0; i < 2; i++) {
    const at0 = t + i * (ev.params?.gap ?? 0.085);
    const n = noiseSource(scene, 511 + i);
    const bp = biquad(ctx, 'bandpass', i === 0 ? 2600 : 3600, 1.6);
    const g = percEnv(ctx, at0, {attack: 0.001, decay: i === 0 ? 0.02 : 0.035, peak: peak * (i === 0 ? 1 : 0.8), release: 0.015});
    n.connect(bp).connect(g);
    n.start(at0);
    n.stop(at0 + 0.06);
    route(scene, g, {pan: ev.pan ?? 0.1, bus: 'fx'});
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(i === 0 ? 620 : 900, at0);
    osc.frequency.exponentialRampToValueAtTime(i === 0 ? 240 : 320, at0 + 0.03);
    const og = ctx.createGain();
    og.gain.value = 0.5;
    osc.connect(og).connect(g);
    osc.start(at0);
    osc.stop(at0 + 0.05);
  }
}

export function glitch(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.18;
  const peak = 0.07 * (ev.vel ?? 1);
  const steps = Math.max(3, Math.round(dur / 0.018));
  for (let i = 0; i < steps; i++) {
    const at0 = t + i * (dur / steps);
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(200 + hashUnit('gl', i, ev.t) * 2400, at0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at0);
    g.gain.linearRampToValueAtTime(peak * (0.4 + hashUnit('glv', i, ev.t) * 0.8), at0 + 0.001);
    g.gain.linearRampToValueAtTime(0, at0 + dur / steps);
    osc.connect(g);
    route(scene, g, {pan: (hashUnit('glp', i, ev.t) * 2 - 1) * 0.5, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + dur / steps + 0.005);
  }
}

export function tapeStop(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.4;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(ev.params?.freq ?? 220, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + dur);
  const lp = biquad(ctx, 'lowpass', 1600, 0.9);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.06 * (ev.vel ?? 1), t + 0.01);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(lp).connect(g);
  route(scene, g, {pan: 0, bus: 'fx'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
  whoosh(scene, {...ev, t, dur: dur * 1.2, vel: 0.5, params: {to: 1200}});
}

export function hum(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 8;
  const peak = (ev.params?.gain ?? 0.012) * (ev.vel ?? 1);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.02);
  g.gain.setValueAtTime(peak, t + dur - 0.1);
  g.gain.linearRampToValueAtTime(0, t + dur);
  for (const [mult, level] of [[1, 1], [2, 0.35], [3, 0.16], [5, 0.05]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 50 * mult;
    const og = ctx.createGain();
    og.gain.value = level;
    osc.connect(og).connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  const n = noiseSource(scene, 521);
  n.loop = true;
  const lp = biquad(ctx, 'lowpass', 2200, 0.5);
  const ng = ctx.createGain();
  ng.gain.value = 0.18;
  n.connect(lp).connect(ng).connect(g);
  n.start(t);
  n.stop(t + dur + 0.02);
  route(scene, g, {pan: 0, bus: 'fx'});
}

export function sineBeep(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.2;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(ev.params?.freq ?? freq(ev.midi ?? 81), t);
  if (ev.params?.glideTo) {
    osc.frequency.exponentialRampToValueAtTime(ev.params.glideTo, t + dur);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.06 * (ev.vel ?? 1), t + 0.005);
  g.gain.setValueAtTime(0.06 * (ev.vel ?? 1), t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g);
  route(scene, g, {pan: ev.pan ?? 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function scream(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 1.7;
  const peak = 0.16 * (ev.vel ?? 1);
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i++) {
    const x = (i / 2047) * 2 - 1;
    curve[i] = Math.tanh(x * 6) * 0.85;
  }
  shaper.curve = curve;
  shaper.oversample = '2x';
  const formant = biquad(ctx, 'bandpass', 1800, 2.2);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.06);
  amp.gain.setValueAtTime(peak, t + dur * 0.55);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const start = 480 + i * 30;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(1800 + i * 70, t + 0.32);
    osc.frequency.setValueAtTime(1750 + i * 60, t + dur * 0.55);
    osc.frequency.exponentialRampToValueAtTime(420 + i * 25, t + dur);
    osc.detune.value = (i - 1) * 28;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    osc.connect(g).connect(shaper);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
  const n = noiseSource(scene, 531);
  n.loop = true;
  const ng = ctx.createGain();
  ng.gain.value = 0.25;
  n.connect(ng).connect(shaper);
  n.start(t);
  n.stop(t + dur + 0.05);
  shaper.connect(formant).connect(amp);
  route(scene, amp, {pan: 0, bus: 'fx'});
}

/** 119.1–121.0 s Lissajous curl: one beam whose pitch follows the figure. */
export function lissajous(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 1.9;
  const peak = 0.075 * (ev.vel ?? 1);
  const points = 320;
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const u = i / (points - 1);
    const theta = u * Math.PI * 2 * 3;
    const x = Math.sin(2 * theta);
    const y = Math.sin(3 * theta + Math.PI / 5);
    const m = 69 + x * 10 + y * 7 + u * 9;
    curve[i] = 440 * Math.pow(2, (m - 69) / 12);
  }
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueCurveAtTime(curve, t, dur);
  const oct = ctx.createOscillator();
  oct.type = 'sine';
  const curve2 = new Float32Array(points);
  for (let i = 0; i < points; i++) curve2[i] = curve[i] * 1.5;
  oct.frequency.setValueCurveAtTime(curve2, t, dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.02);
  g.gain.setValueAtTime(peak, t + dur - 0.02);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const og = ctx.createGain();
  og.gain.value = 0.3;
  osc.connect(g);
  oct.connect(og).connect(g);
  route(scene, g, {pan: 0, bus: 'lead'});
  osc.start(t);
  osc.stop(t + dur + 0.02);
  oct.start(t);
  oct.stop(t + dur + 0.02);
  // Snap-back chirp exactly on the downbeat.
  sineBeep(scene, {t: t + dur, dur: 0.16, vel: 1, params: {freq: 1760, glideTo: 1174.7}});
}

export function heartbeat(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  for (let i = 0; i < 2; i++) {
    const at0 = t + i * 0.28;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(70, at0);
    osc.frequency.exponentialRampToValueAtTime(42, at0 + 0.18);
    const g = percEnv(ctx, at0, {attack: 0.008, decay: 0.22, peak: 0.16 * (i === 0 ? 1 : 0.7), release: 0.04});
    osc.connect(g);
    route(scene, g, {pan: 0, bus: 'perc'});
    osc.start(at0);
    osc.stop(at0 + 0.3);
  }
}

export function crowd(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 4;
  const peak = (ev.params?.gain ?? 0.03) * (ev.vel ?? 1);
  const n = noiseSource(scene, 541);
  n.loop = true;
  const f1 = biquad(ctx, 'bandpass', 500, 3);
  const f2 = biquad(ctx, 'bandpass', 1200, 4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.4);
  g.gain.setValueAtTime(peak, t + dur - 0.5);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const trem = ctx.createOscillator();
  trem.frequency.value = 4.2;
  const tg = ctx.createGain();
  tg.gain.value = peak * 0.35;
  trem.connect(tg).connect(g.gain);
  n.connect(f1).connect(g);
  n.connect(f2).connect(g);
  route(scene, g, {pan: 0, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.05);
  trem.start(t);
  trem.stop(t + dur + 0.05);
}

export function horseHoof(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  for (let i = 0; i < (ev.params?.count ?? 3); i++) {
    const at0 = t + i * 0.085;
    const n = noiseSource(scene, 551 + i);
    const bp = biquad(ctx, 'bandpass', 900, 2);
    const g = percEnv(ctx, at0, {attack: 0.001, decay: 0.03, peak: 0.08 * (ev.vel ?? 1), release: 0.02});
    n.connect(bp).connect(g);
    n.start(at0);
    n.stop(at0 + 0.05);
    route(scene, g, {pan: -0.2, bus: 'perc'});
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, at0);
    osc.frequency.exponentialRampToValueAtTime(120, at0 + 0.03);
    const og = ctx.createGain();
    og.gain.value = 0.4;
    osc.connect(og).connect(g);
    osc.start(at0);
    osc.stop(at0 + 0.04);
  }
}

export function dogBark(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  for (let i = 0; i < 2; i++) {
    const at0 = t + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, at0);
    osc.frequency.exponentialRampToValueAtTime(180, at0 + 0.09);
    const bp = biquad(ctx, 'bandpass', 900, 2);
    const g = percEnv(ctx, at0, {attack: 0.004, decay: 0.09, peak: 0.055, release: 0.02});
    osc.connect(bp).connect(g);
    route(scene, g, {pan: 0.25, bus: 'fx'});
    osc.start(at0);
    osc.stop(at0 + 0.12);
  }
}

export function boatHorn(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.06, t + 0.12);
  g.gain.setValueAtTime(0.06, t + dur - 0.2);
  g.gain.linearRampToValueAtTime(0, t + dur);
  for (const f of [110, 165, 220]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    const lp = biquad(ctx, 'lowpass', 700, 1.2);
    osc.connect(lp).connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  route(scene, g, {pan: -0.3, bus: 'fx'});
}

export function freezeBreath(scene, ev) {
  const ctx = ctxOf(scene);
  const t = at(ev);
  const dur = ev.dur ?? 0.8;
  const peak = 0.05 * (ev.vel ?? 1);
  const n = noiseSource(scene, 561);
  n.loop = true;
  const bp = biquad(ctx, 'bandpass', 900, 1.2);
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1500, t + dur * 0.5);
  bp.frequency.linearRampToValueAtTime(700, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.08);
  g.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp).connect(g);
  route(scene, g, {pan: 0, bus: 'fx'});
  n.start(t);
  n.stop(t + dur + 0.02);
}

export const SFX = {
  bell: ringBell,
  chain: chainTick,
  spokes,
  brush,
  handprint,
  stamp,
  paper,
  whoosh,
  riser,
  impact,
  shimmer,
  click,
  pop,
  bubble,
  coin,
  oneUp,
  jump,
  likePop,
  messagePop,
  windowShake,
  shutter,
  glitch,
  tapeStop,
  hum,
  sineBeep,
  scream,
  lissajous,
  heartbeat,
  crowd,
  horseHoof,
  dogBark,
  boatHorn,
  freezeBreath,
};
