// Real-time browser controller.
//
// The controller never re-implements synthesis: it asks renderer.scheduleRange()
// for every upcoming event, using the exact same scheduleEvent() as the offline
// master. Only the clock differs (AudioContext.currentTime instead of a fixed
// offline origin). That is what keeps preview and export inside one frame.

import {TOTAL_DURATION} from './constants.js';
import {buildScore} from './score.js';
import {createEngine, scheduleRange, scheduleTapeFrom, sceneFor} from './renderer.js';

const LOOKAHEAD = 1.35;
const TICK_MS = 110;
const START_LATENCY = 0.07;
const TAPE_FROM = 140.4;

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

/** The one and only score-time -> context-time mapping of the live transport. */
export function transportTime(anchorScore, anchorCtx, rate, scoreTime) {
  return anchorCtx + (scoreTime - anchorScore) / rate;
}

/**
 * createAudioController({context, volume, rate, autoplay})
 * All methods are synchronous except start() (which resumes the context).
 */
export async function createAudioController(options = {}) {
  const OwnCtx = typeof AudioContext !== 'undefined' ? AudioContext : globalThis.webkitAudioContext;
  let ctx = options.context;
  if (!ctx) {
    try {
      ctx = new OwnCtx({latencyHint: 'interactive', sampleRate: 48000});
    } catch {
      ctx = new OwnCtx({latencyHint: 'interactive'});
    }
  }
  const ownsContext = !options.context;
  const score = buildScore();
  const state = {
    playing: false,
    position: clamp(options.position ?? 0, 0, TOTAL_DURATION),
    rate: clamp(options.rate ?? 1, 0.25, 3),
    volume: clamp(options.volume ?? 1, 0, 1.5),
    muted: !!options.muted,
    duration: TOTAL_DURATION,
    scheduledUntil: 0,
    startedAt: null,
    anchorCtx: 0,
    anchorScore: 0,
    errors: [],
  };
  let engine = null;
  let timer = null;
  let generation = 0;
  let tapeAsset = null;
  const listeners = new Set();

  const notify = () => {
    const snap = getState();
    for (const fn of listeners) {
      try {
        fn(snap);
      } catch (err) {
        state.errors.push(String(err));
      }
    }
  };

  const applyVolume = () => {
    if (!engine) return;
    const level = state.muted ? 0 : state.volume * 0.95;
    const now = ctx.currentTime;
    engine.masterOut.gain.cancelScheduledValues(now);
    engine.masterOut.gain.setTargetAtTime(level, now, 0.015);
  };

  const disposeEngine = (fade = true) => {
    if (!engine) return;
    const old = engine;
    engine = null;
    if (fade) {
      const now = ctx.currentTime;
      try {
        old.masterOut.gain.cancelScheduledValues(now);
        old.masterOut.gain.setValueAtTime(old.masterOut.gain.value, now);
        old.masterOut.gain.linearRampToValueAtTime(0, now + 0.02);
      } catch {
        /* ignore */
      }
      setTimeout(() => old.dispose(), 90);
    } else {
      old.dispose();
    }
  };

  const buildEngine = async () => {
    const next = await createEngine(ctx, {masterFade: false, prepareAssets: false});
    if (tapeAsset) next.assets.tape = tapeAsset;
    else {
      // The tape is a nested offline render; only pay for it once per controller.
      next.assets.tape = null;
    }
    engine = next;
    applyVolume();
    return next;
  };

  const ensureTape = async () => {
    if (tapeAsset) return tapeAsset;
    const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!OfflineCtor) return null;
    const {buildTapeBuffer} = await import('./tape.js');
    tapeAsset = await buildTapeBuffer(OfflineCtor, ctx.sampleRate);
    if (engine) engine.assets.tape = tapeAsset;
    return tapeAsset;
  };

  const getState = () => {
    let position = state.position;
    if (state.playing && state.startedAt !== null) {
      position = clamp(state.anchorScore + (ctx.currentTime - state.anchorCtx) * state.rate, 0, TOTAL_DURATION);
      state.position = position;
    }
    return {
      playing: state.playing,
      position,
      duration: TOTAL_DURATION,
      rate: state.rate,
      volume: state.volume,
      muted: state.muted,
      scheduledUntil: state.scheduledUntil,
      contextTime: ctx.currentTime,
      sampleRate: ctx.sampleRate,
      contextState: ctx.state,
      errors: state.errors.slice(-5),
    };
  };

  const scheduleAhead = () => {
    if (!state.playing || !engine) return;
    const pos = getState().position;
    const to = Math.min(TOTAL_DURATION, pos + LOOKAHEAD);
    const from = Math.max(state.scheduledUntil, pos - 0.05);
    if (to > from) {
      const g = generation;
      try {
        scheduleRange(engine, score, {
          from,
          to,
          scoreToCtx: (t) => transportTime(state.anchorScore, state.anchorCtx, state.rate, t),
          timeScale: 1 / state.rate,
        });
      } catch (err) {
        state.errors.push(String(err && err.stack ? err.stack : err));
      }
      if (g === generation) state.scheduledUntil = to;
    }
    if (pos >= TOTAL_DURATION - 0.02) {
      pause(true);
      return;
    }
    notify();
  };

  const loop = () => {
    if (!state.playing) return;
    const g = generation;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (g !== generation) return;
      scheduleAhead();
      if (state.playing) loop();
    }, TICK_MS);
  };

  const anchor = (position) => {
    state.anchorScore = position;
    state.anchorCtx = ctx.currentTime + START_LATENCY;
    state.scheduledUntil = position;
    state.startedAt = ctx.currentTime;
    state.position = position;
  };

  const scheduleTapeOnSeek = (position) => {
    if (position >= TAPE_FROM && position < 149.0) {
      const section = score.sections[18];
      const scene = sceneFor(engine, section);
      scheduleTapeFrom(scene, position, state.anchorCtx);
    }
  };

  async function start(at) {
    if (state.playing) return getState();
    if (typeof at === 'number') state.position = clamp(at, 0, TOTAL_DURATION);
    if (ctx.state === 'suspended') await ctx.resume();
    await ensureTape();
    generation++;
    disposeEngine(false);
    await buildEngine();
    anchor(state.position);
    state.playing = true;
    scheduleAhead();
    scheduleTapeOnSeek(state.position);
    loop();
    notify();
    return getState();
  }

  function pause(silent = false) {
    if (!state.playing) return getState();
    state.position = getState().position;
    state.playing = false;
    state.startedAt = null;
    clearTimeout(timer);
    timer = null;
    generation++;
    disposeEngine(true);
    if (!silent) notify();
    return getState();
  }

  async function seek(t) {
    const target = clamp(Number(t) || 0, 0, TOTAL_DURATION);
    state.position = target;
    if (state.playing) {
      const wasPlaying = state.playing;
      state.playing = false;
      clearTimeout(timer);
      timer = null;
      generation++;
      disposeEngine(true);
      await buildEngine();
      anchor(target);
      state.playing = wasPlaying;
      scheduleAhead();
      scheduleTapeOnSeek(target);
      loop();
    }
    notify();
    return getState();
  }

  function setRate(rate) {
    const next = clamp(Number(rate) || 1, 0.25, 3);
    if (next === state.rate) return getState();
    const pos = getState().position;
    state.rate = next;
    if (state.playing) {
      state.playing = false;
      clearTimeout(timer);
      timer = null;
      generation++;
      disposeEngine(true);
      buildEngine().then(() => {
        anchor(pos);
        state.playing = true;
        scheduleAhead();
        scheduleTapeOnSeek(pos);
        loop();
        notify();
      });
    } else {
      notify();
    }
    return getState();
  }

  function setMuted(muted) {
    state.muted = !!muted;
    applyVolume();
    notify();
    return getState();
  }

  function setVolume(v) {
    state.volume = clamp(Number(v) || 0, 0, 1.5);
    applyVolume();
    notify();
    return getState();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  async function dispose() {
    pause(true);
    listeners.clear();
    if (ownsContext) {
      try {
        await ctx.close();
      } catch {
        /* already closed */
      }
    }
  }

  // Debug / test surface (also used by scripts/check-audio.mjs).
  const debug = {
    score,
    get engine() {
      return engine;
    },
    get context() {
      return ctx;
    },
    scheduleAhead,
    scheduleTapeOnSeek,
    ensureTape,
  };

  const controller = {
    start,
    play: start,
    pause,
    toggle: () => (state.playing ? pause() : start()),
    seek,
    setRate,
    setMuted,
    setVolume,
    getPosition: () => getState().position,
    getState,
    subscribe,
    dispose,
    debug,
    get context() {
      return ctx;
    },
    get score() {
      return score;
    },
  };

  if (options.autoplay) await start(options.position ?? 0);
  return controller;
}

export default createAudioController;
