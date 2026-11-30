// S18 "slow mall tape": the four-step method from scenes/S18-蒸汽波.md.
//
//   1. write and render a 4-bar, 151.2 BPM smooth-jazz cue in F# (four semitones
//      above the film's D), 16 beats = 6.349206 s;
//   2. treat it as tape: play it back at 0.7937 (= 2^(-4/12)), which lands exactly
//      on 120 BPM and D again, and add a ~4 kHz lowpass, long reverb, a 0.5 Hz
//      wobble and a soft hiss;
//   3. slow down into the section and speed up out of it;
//   4. loop a half-beat slice four times in bar 2 for the skip.
//
// Step 1 lives here (an OfflineAudioContext nested inside the master render), so
// the real-time player and the offline master share the exact same tape.

import {noiseBuffer, impulseResponse, biquad} from './dsp.js';
import {degreeMidi, chordRootMidi, voiceChord} from './theory.js';
import {playInstrument, route} from './instruments.js';
import {SYNTHS} from './synths.js';
import {SFX} from './sfx.js';
import {THEME} from './score.js';

export const TAPE = {
  bpm: 151.2,
  beats: 16,
  beatSeconds: 60 / 151.2,
  rate: 0.7937, // 2 ** (-4/12)
  tonic: 66, // F#4 (film tonic D + 4 semitones)
  duration: 16 * (60 / 151.2), // 6.349206...
  leadIn: 0.59411,
  chords: ['F#maj9', 'D#m9', 'Bmaj9', 'C#13'],
};

function makeScene(ctx, out) {
  const bus = {};
  for (const name of ['lead', 'pad', 'bass', 'perc', 'bell', 'fx']) {
    const g = ctx.createGain();
    g.gain.value = name === 'perc' ? 0.9 : 0.8;
    g.connect(out);
    bus[name] = g;
  }
  return {ctx, bus, reverb: {}};
}

/** Build the 151.2 BPM jazz recording. Resolves to an AudioBuffer. */
export async function buildTapeBuffer(OfflineCtx, sampleRate = 48000) {
  const total = TAPE.leadIn + TAPE.duration + 0.9;
  const ctx = new OfflineCtx(2, Math.ceil(total * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.95;
  const tapeHp = biquad(ctx, 'highpass', 36, 0.7);
  const tapePresence = biquad(ctx, 'peaking', 2600, 0.9, 2.2);
  master.connect(tapeHp).connect(tapePresence).connect(ctx.destination);

  // A short plate for the sax/EP and a gated tail for the snare.
  const plate = ctx.createConvolver();
  plate.buffer = impulseResponse(ctx, {seconds: 1.6, decay: 2.6, brightness: 0.5, seed: 81, gate: 0});
  const plateGain = ctx.createGain();
  plateGain.gain.value = 0.22;
  plate.connect(plateGain).connect(master);
  const gate = ctx.createConvolver();
  gate.buffer = impulseResponse(ctx, {seconds: 0.5, decay: 0.8, brightness: 0.7, seed: 83, gate: 0.26});
  const gateGain = ctx.createGain();
  gateGain.gain.value = 0.35;
  gate.connect(gateGain).connect(master);

  const scene = makeScene(ctx, master);
  scene.reverb.plate = plate;
  scene.reverb.gated = gate;

  const swing = (beat) => {
    // Push the off-beat eighths late, jazz-ballad style.
    const inBeat = beat - Math.floor(beat);
    return Math.floor(beat) + (inBeat === 0.5 ? 0.5 + 0.045 : inBeat);
  };
  const timeOf = (bar, beat) => TAPE.leadIn + (bar * 4 + swing(beat)) * TAPE.beatSeconds;

  const emit = (ev) => {
    if (ev.kind === 'sfx') SFX[ev.inst]?.(scene, ev);
    else if (ev.inst === 'epiano' || ev.inst === 'sax' || ev.inst === 'piano') playInstrument(scene, ev);
    else if (SYNTHS[ev.inst]) SYNTHS[ev.inst](scene, ev);
    else playInstrument(scene, ev);
  };

  // --- electric piano comping -------------------------------------------------
  TAPE.chords.forEach((symbol, bar) => {
    const voicing = voiceChord(symbol, 68, {maxNotes: 4});
    const hits = [[0, 1.3], [1.5, 0.55], [2.5, 0.55], [3.5, 0.4]];
    for (const [beat, dur] of hits) {
      for (const midi of voicing) {
        emit({
          kind: 'note', inst: 'epiano', t: timeOf(bar, beat), dur: dur * TAPE.beatSeconds * 1.4,
          midi, vel: 0.3 + (beat === 0 ? 0.1 : 0), pan: -0.25 + (midi % 3) * 0.1,
          params: {gain: 0.14, index: 2.2, tremRate: 4.2},
        });
      }
    }
    // A single high tine sparkle on the bar line.
    emit({
      kind: 'note', inst: 'epiano', t: timeOf(bar, 0.02), dur: 0.9,
      midi: voicing[voicing.length - 1] + 12, vel: 0.14, pan: 0.3, params: {gain: 0.06, index: 1.2},
    });
  });

  // --- fretless bass ----------------------------------------------------------
  TAPE.chords.forEach((symbol, bar) => {
    const root = chordRootMidi(symbol, 2);
    emit({kind: 'note', inst: 'subBass', t: timeOf(bar, 0), dur: 1.1 * TAPE.beatSeconds, midi: root, vel: 0.42, params: {}});
    emit({kind: 'note', inst: 'subBass', t: timeOf(bar, 2), dur: 0.9 * TAPE.beatSeconds, midi: root + 7, vel: 0.3, params: {}});
    if (bar === 3) {
      emit({kind: 'note', inst: 'subBass', t: timeOf(bar, 3.5), dur: 0.4 * TAPE.beatSeconds, midi: root + 5, vel: 0.26, params: {}});
    }
  });

  // --- FM sax theme ----------------------------------------------------------
  THEME.consequent.forEach((barNotes, barIndex) => {
    for (const [beat, duration, deg] of barNotes) {
      const midi = degreeMidi(TAPE.tonic, 'major', deg, 0);
      emit({
        kind: 'note', inst: 'sax', t: timeOf(barIndex, beat),
        dur: duration * TAPE.beatSeconds * 1.05, midi,
        vel: 0.5 + (beat === 0 ? 0.08 : 0),
        pan: 0.12,
        params: {gain: 0.2, index: 2.0, vibrato: {rate: 5.1, depth: 7}},
      });
    }
  });

  // --- gated-reverb drums -----------------------------------------------------
  for (let bar = 0; bar < 4; bar++) {
    emit({kind: 'note', inst: 'kick', t: timeOf(bar, 0), dur: 0.3, midi: 36, vel: 0.5, pan: 0, params: {}});
    emit({kind: 'note', inst: 'kick', t: timeOf(bar, 2.5), dur: 0.25, midi: 36, vel: 0.32, pan: 0, params: {}});
    for (const beat of [1, 3]) {
      emit({kind: 'sfx', inst: 'clap', t: timeOf(bar, beat), vel: 0.34, dur: 0.2, pan: 0.05, params: {}});
      // Send the snare into the gated reverb.
      const t = timeOf(bar, beat);
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer(ctx, {seconds: 1, seed: 900 + bar * 4 + beat, channels: 1});
      const bp = biquad(ctx, 'bandpass', 1800, 1.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      n.connect(bp).connect(g);
      g.connect(gate);
      n.start(t);
      n.stop(t + 0.12);
    }
    for (let i = 0; i < 8; i++) {
      const t = timeOf(bar, i * 0.5 + (i % 2 ? 0.045 : 0));
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer(ctx, {seconds: 1, seed: 950 + i, channels: 1});
      const hp = biquad(ctx, 'highpass', 7000, 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.035 : 0.022, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      n.connect(hp).connect(g).connect(master);
      n.start(t);
      n.stop(t + 0.07);
    }
  }

  // --- warm pad --------------------------------------------------------------
  TAPE.chords.forEach((symbol, bar) => {
    for (const midi of voiceChord(symbol, 60, {maxNotes: 3})) {
      emit({kind: 'note', inst: 'softPad', t: timeOf(bar, 0), dur: 1.6 * TAPE.beatSeconds * 4, midi, vel: 0.16, pan: -0.3, params: {gain: 0.02, attack: 0.3}});
    }
  });

  const buffer = await ctx.startRendering();
  return {buffer, total, leadIn: TAPE.leadIn, rate: TAPE.rate, sourceDuration: TAPE.duration};
}

/** Build the source-position map for the live/offline tape playback. */
export function tapeTimeline() {
  const rate = TAPE.rate;
  const leadIn = TAPE.leadIn;
  const entryRate = 1.12;
  const entryStart = 140.4;
  const entryEnd = 141.0;
  const entryDistance = (entryEnd - entryStart) * (entryRate + rate) / 2;
  const startOffset = Math.max(0, leadIn - entryDistance);
  return {
    rate, leadIn, entryRate, entryStart, entryEnd, entryDistance, startOffset,
    barOne: leadIn,
    // Source position at final time t (only valid while rate is constant at 0.7937).
    sourceAt: (t) => leadIn + (t - 141.0) * rate,
    stutterStartOffset: leadIn + 2 * rate,
    resumeOffset: leadIn + 3 * rate,
  };
}
