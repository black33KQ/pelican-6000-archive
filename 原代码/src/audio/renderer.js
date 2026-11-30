// Master engine: buses, procedural reverb, section scenes, scheduling.
//
// The same scheduleEvent() is used by the offline master render and by the
// real-time controller, so preview and export are literally one code path.

import {TOTAL_DURATION, SAMPLE_RATE} from './constants.js';
import {buildScore} from './score.js';
import {playInstrument, INSTRUMENTS} from './instruments.js';
import {SYNTHS} from './synths.js';
import {SFX} from './sfx.js';
import {buildTapeBuffer, tapeTimeline, TAPE} from './tape.js';
import {impulseResponse, biquad, softClipCurve, noiseBuffer} from './dsp.js';
import {trimFor} from './balance.js';

const INST_ALIAS = {cleanPiano: 'piano', tuttipiano: 'piano'};

function resolveVoice(inst) {
  const name = INST_ALIAS[inst] ?? inst;
  if (INSTRUMENTS[name]) return {type: 'instrument', name};
  if (SYNTHS[name]) return {type: 'synth', name};
  if (SFX[name]) return {type: 'sfx', name};
  return null;
}

/** Build the shared reverb returns. */
function makeReverbs(ctx, master) {
  const specs = {
    hall: {seconds: 3.4, decay: 3.0, brightness: 0.42, preDelay: 0.022, seed: 1201},
    room: {seconds: 0.95, decay: 3.6, brightness: 0.6, preDelay: 0.006, seed: 1202},
    plate: {seconds: 1.9, decay: 2.4, brightness: 0.72, preDelay: 0.008, seed: 1203},
    gated: {seconds: 0.55, decay: 1.0, brightness: 0.8, preDelay: 0.002, seed: 1204, gate: 0.28},
  };
  const returns = {};
  for (const [name, spec] of Object.entries(specs)) {
    const conv = ctx.createConvolver();
    conv.buffer = impulseResponse(ctx, spec);
    const gain = ctx.createGain();
    gain.gain.value = name === 'hall' ? 0.9 : name === 'room' ? 0.7 : name === 'plate' ? 0.75 : 0.6;
    conv.connect(gain).connect(master);
    returns[name] = {input: conv, gain};
  }
  return returns;
}

/**
 * Create an engine on any BaseAudioContext (AudioContext or OfflineAudioContext).
 * options.masterFade adds a 5 ms fade-in and a 40 ms tail fade for the master.
 */
export async function createEngine(ctx, options = {}) {
  const {masterFade = false, prepareAssets = true, bypassMaster = false} = options;
  const masterIn = ctx.createGain();
  masterIn.gain.value = bypassMaster ? 1 : 0.52;
  if (bypassMaster) {
    // Stem mode: buses + reverbs only; the shared master chain is applied once
    // after the 22 stems are summed, so the compressor sees the whole film.
    masterIn.connect(ctx.destination);
    const engine = {
      ctx, master: masterIn, masterOut: masterIn, logEvents: options.logEvents ? [] : null,
      reverbs: makeReverbs(ctx, masterIn), scenes: new Map(), assets: {}, options,
    };
    engine.prepare = async () => engine;
    engine.dispose = () => { try { masterIn.disconnect(); } catch {} };
    return engine;
  }
  const hp = biquad(ctx, 'highpass', 28, 0.7);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 14;
  comp.ratio.value = 2.1;
  comp.attack.value = 0.008;
  comp.release.value = 0.26;
  const sat = ctx.createWaveShaper();
  sat.curve = softClipCurve(0.9);
  sat.oversample = '2x';
  const masterOut = ctx.createGain();
  masterOut.gain.value = 0.95;
  masterIn.connect(hp).connect(comp).connect(sat).connect(masterOut).connect(ctx.destination);

  if (masterFade) {
    const at = 0;
    masterOut.gain.setValueAtTime(0, at);
    masterOut.gain.linearRampToValueAtTime(0.95, at + 0.006);
    masterOut.gain.setValueAtTime(0.95, TOTAL_DURATION - 0.045);
    masterOut.gain.linearRampToValueAtTime(0, TOTAL_DURATION);
  }

  const engine = {
    ctx,
    master: masterIn,
    masterOut,
    logEvents: options.logEvents ? [] : null,
    reverbs: makeReverbs(ctx, masterIn),
    scenes: new Map(),
    assets: {},
    options,
  };

  engine.prepare = async () => {
    if (!prepareAssets) return engine;
    if (engine.assets.tape) return engine;
    const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!OfflineCtor) throw new Error('OfflineAudioContext is required to render the S18 tape');
    engine.assets.tape = await buildTapeBuffer(OfflineCtor, ctx.sampleRate);
    return engine;
  };

  engine.dispose = () => {
    try {
      masterOut.disconnect();
    } catch {
      /* already disconnected */
    }
  };

  return engine;
}

/** Lazily create the per-section buses for one scene. */
export function sceneFor(engine, section) {
  const existing = engine.scenes.get(section.index);
  if (existing) return existing;
  const ctx = engine.ctx;
  const mix = section.mix ?? {lp: 18000, sends: {}};
  const input = ctx.createGain();
  input.gain.value = 0.98;
  const filter = biquad(ctx, 'lowpass', Math.min(20000, mix.lp ?? 18000), 0.6);
  input.connect(filter);
  filter.connect(engine.master);

  const baseSend = (mix.sends && (mix.sends.pad ?? mix.sends.lead ?? 0.2)) || 0.2;
  const hallSend = ctx.createGain();
  hallSend.gain.value = baseSend * 0.9;
  const plateSend = ctx.createGain();
  plateSend.gain.value = baseSend * 0.5;
  const roomSend = ctx.createGain();
  roomSend.gain.value = baseSend * 0.42;
  filter.connect(hallSend).connect(engine.reverbs.hall.input);
  filter.connect(plateSend).connect(engine.reverbs.plate.input);
  filter.connect(roomSend).connect(engine.reverbs.room.input);

  const bus = {};
  for (const name of ['lead', 'pad', 'bass', 'perc', 'bell', 'fx']) {
    const g = ctx.createGain();
    g.gain.value = name === 'perc' ? 0.95 : name === 'bass' ? 0.9 : 1;
    g.connect(input);
    bus[name] = g;
  }
  // Bells sit a little further back in the hall than the band.
  const bellSend = ctx.createGain();
  bellSend.gain.value = 0.28;
  bus.bell.connect(bellSend).connect(engine.reverbs.hall.input);

  const scene = {ctx, engine, index: section.index, section, bus, input, filter, mix, sends: {hall: hallSend, plate: plateSend, room: roomSend}};
  engine.scenes.set(section.index, scene);
  return scene;
}

// ------------------------------------------------------------------ tape
/**
 * Schedule the S18 tape from a score position.
 * scorePos may be before the section (entry slowdown) or inside it (seek).
 * Returns the source nodes it created.
 */
export function scheduleTapeFrom(scene, scorePos, ctxTime) {
  const ctx = scene.ctx;
  const engine = scene.engine;
  const tape = engine?.assets?.tape;
  if (!tape) return null;
  const tl = tapeTimeline();
  const rate = tl.rate;
  const start = Math.max(0, ctxTime);
  const abs = (localT) => start + (localT - scorePos);
  const endTime = abs(149.06);

  const out = ctx.createGain();
  out.gain.value = 0;
  const preGain = ctx.createGain();
  preGain.gain.value = 1.55;
  const lp = biquad(ctx, 'lowpass', 4200, 0.55);
  const sat = ctx.createWaveShaper();
  sat.curve = softClipCurve(0.7);
  sat.oversample = '2x';
  // Tape wobble: a 0.5 Hz flutter on a short delay line.
  const delay = ctx.createDelay(0.08);
  delay.delayTime.value = 0.012;
  const wob = ctx.createOscillator();
  wob.frequency.value = 0.5;
  const wobGain = ctx.createGain();
  wobGain.gain.value = 0.0022;
  wob.connect(wobGain).connect(delay.delayTime);
  out.connect(preGain).connect(sat).connect(lp).connect(delay);
  delay.connect(scene.bus.pad);
  const extraHall = ctx.createGain();
  extraHall.gain.value = 0.35;
  delay.connect(extraHall).connect(engine.reverbs.hall.input);
  wob.start(start);
  wob.stop(endTime + 0.2);

  // Soft tape hiss under the whole section.
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer(ctx, {seconds: 6, seed: 1301, channels: 2, colour: 'pink'});
  hiss.loop = true;
  const hissHp = biquad(ctx, 'highpass', 1200, 0.6);
  const hissGain = ctx.createGain();
  hissGain.gain.value = 0.0045;
  hiss.connect(hissHp).connect(hissGain).connect(out);
  hiss.start(start);
  hiss.stop(endTime + 0.1);

  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(0.85, start + 0.05);

  const sources = [];
  const makeSource = (offset, when, rateValue, stopAt) => {
    const source = ctx.createBufferSource();
    source.buffer = tape.buffer;
    source.playbackRate.value = rateValue;
    source.connect(out);
    source.start(Math.max(0, when), Math.max(0, Math.min(offset, tape.buffer.duration - 0.02)));
    if (stopAt !== undefined) source.stop(Math.max(when + 0.01, stopAt));
    sources.push(source);
    return source;
  };

  if (scorePos < 141.0) {
    // Entry: start during the previous section at a faster tape speed and settle.
    const entryWhen = Math.max(start, abs(140.4));
    const entryOffset = tl.startOffset + Math.max(0, scorePos - 140.4) * 1.0;
    const src = ctx.createBufferSource();
    src.buffer = tape.buffer;
    src.connect(out);
    src.playbackRate.setValueAtTime(tl.entryRate, entryWhen);
    src.playbackRate.linearRampToValueAtTime(rate, abs(141.0));
    src.start(entryWhen, Math.min(entryOffset, tape.buffer.duration - 0.02));
    src.stop(Math.max(entryWhen + 0.01, abs(143.0)));
    sources.push(src);
  } else if (scorePos < 143.0) {
    const offset = tl.leadIn + (scorePos - 141.0) * rate;
    makeSource(offset, start, rate, abs(143.0));
  }

  // Stutter: four 0.25 s (final time) slices at 143.0 / .25 / .50 / .75.
  if (scorePos < 144.0) {
    const sliceLen = 0.25 * rate;
    const baseOffset = tl.stutterStartOffset;
    for (let i = 0; i < 4; i++) {
      const slotT = 143.0 + i * 0.25;
      if (slotT < scorePos - 0.02) continue;
      const when = Math.max(start, abs(slotT));
      const phase = Math.max(0, scorePos - slotT);
      const src = ctx.createBufferSource();
      src.buffer = tape.buffer;
      src.playbackRate.value = rate;
      src.connect(out);
      src.start(when, Math.min(baseOffset + phase * rate, tape.buffer.duration - 0.02), sliceLen);
      src.stop(when + 0.25);
      sources.push(src);
    }
  }

  if (scorePos < 149.0) {
    const resumeLocal = Math.max(144.0, scorePos);
    const offset = tl.resumeOffset + (resumeLocal - 144.0) * rate;
    const when = Math.max(start, abs(resumeLocal));
    const src = ctx.createBufferSource();
    src.buffer = tape.buffer;
    src.connect(out);
    src.playbackRate.setValueAtTime(rate, when);
    if (resumeLocal < 148.5) {
      src.playbackRate.setValueAtTime(rate, abs(148.5));
      src.playbackRate.linearRampToValueAtTime(1.0, abs(149.0));
    } else {
      src.playbackRate.linearRampToValueAtTime(1.0, abs(149.0));
    }
    src.start(when, Math.min(offset, tape.buffer.duration - 0.02));
    src.stop(Math.max(when + 0.01, abs(149.05)));
    sources.push(src);
  }

  // Exit fade, and a little tape-stop at the very end.
  if (abs(148.85) > start + 0.01) {
    out.gain.setValueAtTime(0.85, Math.max(start, abs(148.85)));
  }
  out.gain.linearRampToValueAtTime(0, Math.max(start + 0.02, abs(149.06)));
  return {sources, out};
}

// ------------------------------------------------------------------ dispatch
/**
 * Schedule one event at an absolute context time.
 * timeScale compresses/extends note durations for the preview rate control.
 */
export function scheduleEvent(engine, scene, ev, when, timeScale = 1) {
  if (engine.logEvents) {
    engine.logEvents.push({t: ev.t, when: Math.max(0, when), kind: ev.kind, inst: ev.inst, section: ev.section});
  }
  if (ev.kind === 'tape') {
    return scheduleTapeFrom(scene, ev.t, when);
  }
  const local = {
    ...ev,
    t: Math.max(0, when),
    dur: ev.dur === undefined ? undefined : ev.dur * timeScale,
    vel: Math.min(2.5, (ev.vel ?? 1) * trimFor(ev.inst)),
  };
  if (ev.kind === 'sfx') {
    const fn = SFX[ev.inst];
    if (!fn) throw new Error('unknown sfx: ' + ev.inst);
    fn(scene, local);
    return null;
  }
  const voice = resolveVoice(ev.inst);
  if (!voice) throw new Error('unknown voice: ' + ev.inst);
  if (voice.type === 'instrument') playInstrument(scene, {...local, inst: voice.name});
  else if (voice.type === 'synth') SYNTHS[voice.name](scene, local);
  else SFX[voice.name](scene, local);
  return null;
}

/** Schedule every event of a section at origin + ev.t. */
export function scheduleSection(engine, score, section, origin = 0, timeScale = 1) {
  const scene = sceneFor(engine, section);
  let count = 0;
  for (const ev of score.events) {
    if (ev.section !== section.index) continue;
    scheduleEvent(engine, scene, ev, origin + ev.t * timeScale, timeScale);
    count++;
  }
  return count;
}

/**
 * Schedule a score-time window [from, to). scoreToCtx maps score seconds to
 * context seconds; timeScale is 1/rate for the preview transport.
 */
export function scheduleRange(engine, score, {from, to, scoreToCtx, timeScale = 1}) {
  let count = 0;
  for (const ev of score.events) {
    if (ev.t < from || ev.t >= to) continue;
    const section = score.sections[ev.section];
    const scene = sceneFor(engine, section);
    scheduleEvent(engine, scene, ev, scoreToCtx(ev.t), timeScale);
    count++;
  }
  return count;
}

// ------------------------------------------------------------------ film
/** Render the whole 177.000 s film into an AudioBuffer (offline). */
export async function renderFilm({sampleRate = SAMPLE_RATE, duration = TOTAL_DURATION, masterFade = true, prepareTape = true, onlyWithin = false} = {}) {
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const tEngine = clock();
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error('OfflineAudioContext is not available');
  const frames = Math.round(duration * sampleRate);
  const ctx = new OfflineCtor(2, frames, sampleRate);
  const engine = await createEngine(ctx, {masterFade, prepareAssets: false});
  const tPrepare = clock();
  if (prepareTape) await engine.prepare();
  const tScheduled = clock();
  const score = buildScore();
  if (onlyWithin) {
    scheduleRange(engine, score, {from: 0, to: Math.min(duration, TOTAL_DURATION), scoreToCtx: (t) => t, timeScale: 1});
  } else {
    for (const section of score.sections) scheduleSection(engine, score, section, 0);
  }
  const tSchedule = clock();
  const buffer = await ctx.startRendering();
  const tRendered = clock();
  return {
    buffer, score, engine,
    timings: {
      engine: tPrepare - tEngine,
      prepare: tScheduled - tPrepare,
      schedule: tSchedule - tScheduled,
      render: tRendered - tSchedule,
      total: tRendered - tEngine,
    },
  };
}

/**
 * Render the film in 22 section stems, then sum them through the shared master
 * chain. Convolution and mixing are linear, so this is sample-equivalent to one
 * giant graph while keeping every OfflineAudioContext short (Chromium processes
 * idle nodes for the whole context, so 22 x 12 s is much cheaper than 1 x 177 s).
 */
export async function renderFilmStems({sampleRate = SAMPLE_RATE, duration = TOTAL_DURATION, tail = 4.5, onProgress = null} = {}) {
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error('OfflineAudioContext is not available');
  const score = buildScore();
  const stems = [];
  let tape = null;
  for (let i = 0; i < score.sections.length; i++) {
    const section = score.sections[i];
    const start = section.id === 'S18' ? 140.4 : section.start;
    const length = (section.end - start) + tail;
    const frames = Math.ceil(length * sampleRate);
    const ctx = new OfflineCtor(2, frames, sampleRate);
    const engine = await createEngine(ctx, {masterFade: false, bypassMaster: true, prepareAssets: false});
    if (section.id === 'S18') {
      if (!tape) tape = await buildTapeBuffer(OfflineCtor, sampleRate);
      engine.assets.tape = tape;
    }
    scheduleSection(engine, score, section, -start);
    const buffer = await ctx.startRendering();
    stems.push({id: section.id, index: section.index, start, buffer});
    onProgress?.({phase: 'stem', index: i + 1, total: score.sections.length, id: section.id, seconds: length});
  }
  // Sum the stems through one master chain.
  const totalFrames = Math.round(duration * sampleRate);
  const mixCtx = new OfflineCtor(2, totalFrames, sampleRate);
  const master = await createEngine(mixCtx, {masterFade: true, prepareAssets: false});
  for (const stem of stems) {
    const src = mixCtx.createBufferSource();
    src.buffer = stem.buffer;
    src.connect(master.master);
    src.start(stem.start);
  }
  onProgress?.({phase: 'mix', index: stems.length, total: stems.length, id: 'master'});
  const buffer = await mixCtx.startRendering();
  return {buffer, score, stems: stems.map((s) => ({id: s.id, start: s.start, seconds: s.buffer.duration})), engine: master};
}

/** Render a window [from, to) seconds for QA and parity checks. */
export async function renderWindow({from, to, sampleRate = SAMPLE_RATE, prepareTape = true} = {}) {
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const frames = Math.round((to - from) * sampleRate);
  const ctx = new OfflineCtor(2, frames, sampleRate);
  const engine = await createEngine(ctx, {masterFade: false, prepareAssets: prepareTape, logEvents: true});
  if (prepareTape) await engine.prepare();
  const score = buildScore();
  scheduleRange(engine, score, {from, to, scoreToCtx: (t) => t - from, timeScale: 1});
  // The S18 tape event starts 0.6 s before its section (tape spin-up). A QA window
  // that opens inside S18 must start the tape at the right source offset.
  if (from > 140.4 && from < 149.0 && to > 140.5) {
    const scene = sceneFor(engine, score.sections[18]);
    scheduleTapeFrom(scene, Math.max(from, 141.0), 0);
  }
  const buffer = await ctx.startRendering();
  return {buffer, score, engine};
}

export {buildScore, TAPE};