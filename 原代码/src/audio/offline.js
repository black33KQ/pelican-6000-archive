// Offline render harness. The page is served by scripts/lib/staticServer.mjs and
// driven over CDP; no user interaction is required.
import {renderFilm, renderFilmStems, renderWindow, createEngine} from './renderer.js';
import {buildTapeBuffer} from './tape.js';
import {transportTime} from './player.js';
import {buildScore} from './score.js';

const logNode = document.getElementById('log');
const log = (message) => {
  logNode.textContent = message;
  window.__RENDER_STAGE__ = message;
  console.log('[render]', message);
};

function writeString(view, offset, text) {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

/** 32-bit IEEE float WAV, interleaved stereo. */
export function encodeWavFloat32(buffer) {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const bytes = 44 + frames * channels * 4;
  const array = new ArrayBuffer(bytes);
  const view = new DataView(array);
  writeString(view, 0, 'RIFF');
  view.setUint32(4, bytes - 8, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 3, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 4, true);
  view.setUint16(32, channels * 4, true);
  view.setUint16(34, 32, true);
  writeString(view, 36, 'data');
  view.setUint32(40, frames * channels * 4, true);
  const data = [];
  for (let c = 0; c < channels; c++) data.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      view.setFloat32(offset, data[c][i], true);
      offset += 4;
    }
  }
  return new Blob([array], {type: 'audio/wav'});
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 120000);
}

function stats(buffer) {
  const frames = buffer.length;
  const channels = buffer.numberOfChannels;
  let peak = 0;
  let sum = 0;
  let dc = 0;
  let nan = 0;
  const perSection = [];
  const sectionBounds = [];
  for (const section of buildScore().sections) {
    sectionBounds.push({id: section.id, from: Math.round(section.start * buffer.sampleRate), to: Math.round(section.end * buffer.sampleRate)});
  }
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < frames; i++) {
      const v = data[i];
      if (!Number.isFinite(v)) {
        nan++;
        continue;
      }
      const a = Math.abs(v);
      if (a > peak) peak = a;
      sum += v * v;
      dc += v;
    }
  }
  for (const bound of sectionBounds) {
    let localPeak = 0;
    let localSum = 0;
    let count = 0;
    for (let c = 0; c < channels; c++) {
      const data = buffer.getChannelData(c);
      const to = Math.min(frames, bound.to);
      for (let i = Math.max(0, bound.from); i < to; i++) {
        const v = data[i];
        if (!Number.isFinite(v)) continue;
        localPeak = Math.max(localPeak, Math.abs(v));
        localSum += v * v;
        count++;
      }
    }
    perSection.push({id: bound.id, peak: localPeak, rms: count ? Math.sqrt(localSum / count) : 0});
  }
  return {
    frames,
    sampleRate: buffer.sampleRate,
    channels,
    peak,
    peakDb: 20 * Math.log10(Math.max(1e-9, peak)),
    rms: Math.sqrt(sum / (frames * channels)),
    dc: dc / (frames * channels),
    nan,
    perSection,
  };
}

window.__RENDER_AUDIO__ = async ({sampleRate = 48000, duration = 177, name = 'pelican-6000-soundtrack-raw.wav', mode = 'stems'} = {}) => {
  const t0 = performance.now();
  log('rendering 177.000 s ...');
  window.__RENDER_BUSY__ = true;
  let result;
  if (mode === 'single') {
    result = await renderFilm({sampleRate, duration, masterFade: true});
  } else {
    result = await renderFilmStems({
      sampleRate, duration, tail: 4.5,
      onProgress: (p) => {
        const msg = p.phase === 'stem'
          ? 'stem ' + p.index + '/' + p.total + ' · ' + p.id + ' · ' + p.seconds.toFixed(1) + ' s'
          : 'mixing 22 stems through the master chain ...';
        log(msg);
      },
    });
  }
  const {buffer, score} = result;
  log('encoding WAV ...');
  const blob = encodeWavFloat32(buffer);
  const summary = stats(buffer);
  log('downloading ' + blob.size + ' bytes ...');
  download(blob, name);
  window.__RENDER_BUSY__ = false;
  const out = {
    ms: performance.now() - t0,
    bytes: blob.size,
    name,
    events: score.meta.events,
    notes: score.meta.notes,
    sfx: score.meta.sfx,
    ...summary,
  };
  window.__RENDER_RESULT__ = out;
  log('done ' + (out.ms / 1000).toFixed(1) + ' s · peak ' + out.peakDb.toFixed(2) + ' dBFS');
  return out;
};

window.__RENDER_WINDOW_WAV__ = async ({from, to, name = 'window.wav', sampleRate = 48000} = {}) => {
  const t0 = performance.now();
  const {buffer} = await renderWindow({from, to, sampleRate});
  const blob = encodeWavFloat32(buffer);
  download(blob, name);
  const result = {ms: performance.now() - t0, bytes: blob.size, ...stats(buffer)};
  window.__RENDER_WINDOW_RESULT__ = result;
  return result;
};

/**
 * Parity probe: the export path (renderWindow) against a render whose clock is
 * the live transport mapping (transportTime) and whose events are scheduled by
 * the same scheduleRange(). Buffers must be bit-identical.
 */
window.__PARITY_WINDOW__ = async ({from = 0, to = 12, sampleRate = 48000} = {}) => {
  const score = buildScore();
  const a = await renderWindow({from, to, sampleRate});
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const frames = Math.round((to - from) * sampleRate);
  const ctx = new OfflineCtor(2, frames, sampleRate);
  const engine = await createEngine(ctx, {masterFade: false, logEvents: true});
  await engine.prepare();
  const anchorScore = from;
  const anchorCtx = 0;
  const rate = 1;
  const {scheduleRange} = await import('./renderer.js');
  scheduleRange(engine, score, {
    from, to,
    scoreToCtx: (t) => transportTime(anchorScore, anchorCtx, rate, t),
    timeScale: 1 / rate,
  });
  const b = await ctx.startRendering();
  const loginA = a.engine.logEvents ?? [];
  const loginB = engine.logEvents ?? [];
  let maxWhenDiff = 0;
  for (let i = 0; i < Math.min(loginA.length, loginB.length); i++) {
    maxWhenDiff = Math.max(maxWhenDiff, Math.abs(loginA[i].when - loginB[i].when));
  }
  let maxDiff = 0;
  let diffSamples = 0;
  for (let c = 0; c < Math.min(a.buffer.numberOfChannels, b.numberOfChannels); c++) {
    const da = a.buffer.getChannelData(c);
    const db = b.getChannelData(c);
    for (let i = 0; i < Math.min(da.length, db.length); i++) {
      const d = Math.abs(da[i] - db[i]);
      if (d > maxDiff) maxDiff = d;
      if (d > 1e-7) diffSamples++;
    }
  }
  return {from, to, frames, maxDiff, diffSamples, sampleRate, identical: maxDiff === 0,
    scheduleEventsA: loginA.length, scheduleEventsB: loginB.length, maxWhenDiff};
};

window.__RENDER_TWICE__ = async ({from = 0, to = 2, sampleRate = 48000} = {}) => {
  const a = await renderWindow({from, to, sampleRate});
  const b = await renderWindow({from, to, sampleRate});
  let maxDiff = 0;
  let diffSamples = 0;
  for (let c = 0; c < 2; c++) {
    const da = a.buffer.getChannelData(c);
    const db = b.buffer.getChannelData(c);
    for (let i = 0; i < da.length; i++) {
      const d = Math.abs(da[i] - db[i]);
      if (d > maxDiff) maxDiff = d;
      if (d > 1e-7) diffSamples++;
    }
  }
  return {maxDiff, diffSamples, identical: maxDiff === 0};
};

/** Render one voice in isolation (dry) and report its level. Used to balance gains. */
window.__CALIBRATE__ = async (cases) => {
  const {playInstrument} = await import('./instruments.js');
  const {SYNTHS} = await import('./synths.js');
  const {SFX} = await import('./sfx.js');
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const out = [];
  for (const item of cases) {
    const dur = item.dur ?? 1.2;
    const ctx = new OfflineCtor(2, Math.round(dur * 48000), 48000);
    const engine = await createEngine(ctx, {masterFade: false, prepareAssets: false});
    const section = {index: 0, id: 'CAL', mix: {lp: 20000, sends: {pad: 0}}, start: 0, end: dur};
    const scene = (await import('./renderer.js')).sceneFor(engine, section);
    const ev = {t: 0.02, dur: item.dur ?? 1.0, midi: item.midi ?? 60, vel: item.vel ?? 1, pan: 0, params: item.params ?? {}};
    try {
      if (SYNTHS[item.inst]) SYNTHS[item.inst](scene, ev);
      else if (SFX[item.inst]) SFX[item.inst](scene, ev);
      else playInstrument(scene, {...ev, inst: item.inst});
    } catch (err) {
      out.push({inst: item.inst, error: String(err)});
      continue;
    }
    const buffer = await ctx.startRendering();
    let peak = 0;
    let sum = 0;
    let count = 0;
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        const v = data[i];
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
        count++;
      }
    }
    out.push({inst: item.inst, midi: ev.midi, dur: ev.dur, peak, rms: Math.sqrt(sum / count), peakDb: 20 * Math.log10(peak + 1e-9), rmsDb: 20 * Math.log10(Math.sqrt(sum / count) + 1e-9)});
  }
  return out;
};

window.__DEBUG_RENDER__ = async ({duration = 12, masterFade = true, sampleRate = 48000, prepareTape = true, onlyWithin = false} = {}) => {
  const {renderFilm} = await import('./renderer.js');
  const t0 = performance.now();
  const out = await renderFilm({duration, masterFade, sampleRate, prepareTape, onlyWithin});
  const s = stats(out.buffer);
  return {ms: performance.now() - t0, duration, masterFade, prepareTape, onlyWithin, peak: s.peak, rms: s.rms, nan: s.nan,
    timings: out.timings, contextState: out.engine.ctx.state, sampleRate: out.buffer.sampleRate, frames: out.buffer.length};
};

window.__RENDER_TAPE_WAV__ = async ({name = 'tape.wav', sampleRate = 48000} = {}) => {
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const tape = await buildTapeBuffer(OfflineCtor, sampleRate);
  download(encodeWavFloat32(tape.buffer), name);
  return {...stats(tape.buffer), duration: tape.buffer.duration, name};
};

window.__TAPE_INFO__ = async () => {
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const tape = await buildTapeBuffer(OfflineCtor, 48000);
  let peak = 0;
  for (let c = 0; c < tape.buffer.numberOfChannels; c++) {
    const data = tape.buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  }
  return {duration: tape.buffer.duration, length: tape.buffer.length, peak, ...tape, buffer: undefined};
};
