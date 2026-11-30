// Per-era rhythm section patterns. One bar = 16 sixteenth steps = 2.0 s.
//
// Each builder receives (section, barIndex, barStart, push) and emits note events.
// Patterns are data-driven so the same 4-bar loop can be varied deterministically
// by bar index (fills in bar 4, softer bar 1).

import {hashUnit} from './dsp.js';

const step = 0.125; // seconds per 16th at 120 BPM

function v(base, section, bar, index, jitter = 0.12) {
  const u = hashUnit('vel', section.id, bar, index);
  return Math.max(0.05, Math.min(1, base * (1 - jitter + u * jitter * 2)));
}

const GROOVE_MIDI = {gamelan: 74, taiko: 38, frameDrum: 50, kendang: 50, logDrum: 60, tabla: 60, shaker: 60, woodblock: 84, noiseDrum: 60, uiTick: 60, kick: 36, clap: 60};

function hit(push, section, bar, barStart, stepIndex, inst, vel, params, pan) {
  const p = typeof params === 'function' ? params(stepIndex, bar) : params;
  push({
    kind: 'note',
    inst,
    t: barStart + stepIndex * step,
    dur: 0.2,
    midi: (p && Number.isFinite(p.midi)) ? p.midi : (GROOVE_MIDI[inst] ?? 60),
    vel: v(vel, section, bar, stepIndex),
    pan: pan ?? 0,
    params: p,
    section: section.index,
  });
}

function pattern(push, section, bar, barStart, rows) {
  for (const row of rows) {
    const [inst, steps, vel = 0.6, params = null, pan = 0] = row;
    for (let i = 0; i < steps.length; i++) {
      const value = steps[i];
      if (!value) continue;
      hit(push, section, bar, barStart, i, inst, typeof value === 'number' ? value * vel : vel, params ? params(i, bar) : undefined, pan);
    }
  }
}

const Z = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function withFill(steps, fill) {
  // Replace the last four steps with a fill on bar 4.
  return [...steps.slice(0, 12), ...fill];
}

export const GROOVES = {
  djembe(push, s, bar, start) {
    const base = [1, 0, 0.35, 0, 0.7, 0, 0.45, 0, 0.95, 0, 0.3, 0, 0.6, 0.25, 0.8, 0];
    const steps = bar === 3 ? withFill(base, [0.5, 0.7, 0.9, 1]) : base;
    pattern(push, s, bar, start, [
      ['djembe', steps, 0.85, (i) => (i % 4 === 1 ? {slap: true} : undefined), 0],
      ['shaker', [0.5, 0, 0.35, 0, 0.5, 0, 0.3, 0, 0.5, 0, 0.35, 0, 0.5, 0, 0.35, 0], 0.5, null, 0.18],
      ['djembe', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.6], 0.5, null, -0.2],
    ]);
  },

  egypt(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['frameDrum', [0.9, 0, 0.3, 0, 0.55, 0, 0.35, 0, 0.8, 0, 0.3, 0, 0.55, 0, 0.4, 0], 0.7],
      ['sistrum', [0, 0, 0.35, 0, 0, 0, 0, 0.3, 0, 0, 0.35, 0, 0, 0, 0, 0.25], 0.45, null, -0.22],
    ]);
  },

  han(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['frameDrum', [1, 0, 0, 0.4, 0.7, 0, 0, 0.35, 0.95, 0, 0, 0.4, 0.7, 0.3, 0.45, 0.5], 0.8],
      ['woodblock', [0.4, 0, 0, 0, 0.3, 0, 0.25, 0, 0.4, 0, 0, 0, 0.3, 0, 0.2, 0], 0.5, null, 0.2],
    ]);
  },

  tang(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['frameDrum', [0.9, 0, 0.3, 0, 0.6, 0, 0.3, 0, 0.85, 0, 0.3, 0, 0.6, 0, 0.35, 0.4], 0.7],
      ['woodblock', [0, 0, 0.3, 0, 0, 0, 0.25, 0, 0, 0, 0.3, 0, 0, 0, 0.25, 0], 0.45, null, 0.15],
    ]);
  },

  song(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['woodblock', [0.5, 0, 0, 0, 0.3, 0, 0, 0, 0.45, 0, 0, 0, 0.35, 0, 0, 0], 0.5, null, -0.15],
      ['water', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0], 0.4, null, 0.25],
    ]);
  },

  qingming(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['taiko', [0.9, 0, 0, 0, 0.5, 0, 0.35, 0, 0.85, 0, 0, 0.3, 0.55, 0, 0.4, 0.35], 0.6],
      ['woodblock', [0.35, 0, 0.3, 0, 0.35, 0, 0.3, 0, 0.4, 0, 0.3, 0, 0.35, 0.25, 0.3, 0], 0.5, null, 0.2],
    ]);
  },

  maya(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['logDrum', [0.9, 0, 0, 0.4, 0.65, 0, 0.35, 0, 0.85, 0, 0, 0.4, 0.6, 0.3, 0.5, 0.35], 0.7],
      ['shaker', [0.45, 0, 0.3, 0, 0.45, 0, 0.3, 0, 0.45, 0, 0.3, 0, 0.45, 0, 0.3, 0], 0.45, null, -0.2],
    ]);
  },

  mughal(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['tabla', [0.9, 0, 0.35, 0.5, 0.7, 0, 0.45, 0, 0.85, 0.3, 0.35, 0, 0.65, 0.4, 0.55, 0.45], 0.75, (i) => (i % 4 === 2 ? {bayan: true} : undefined), 0],
      ['shaker', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0],
    ]);
  },

  java(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['kendang', [0.85, 0, 0.3, 0.45, 0.6, 0, 0.35, 0, 0.8, 0.3, 0.3, 0, 0.55, 0.4, 0.5, 0.35], 0.65],
      ['gong', [0.9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0.5],
      ['gamelan', [0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0], 0.4, (i) => ({midi: i === 4 ? 74 : 81}), -0.25],
    ]);
  },

  ukiyoe(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['taiko', [0.9, 0, 0, 0, 0.45, 0, 0, 0, 0.75, 0, 0, 0, 0.45, 0, 0.3, 0.3], 0.7],
      ['woodblock', [0.35, 0, 0.25, 0, 0.3, 0, 0.25, 0, 0.35, 0, 0.25, 0, 0.3, 0, 0.25, 0], 0.45, null, 0.2],
    ]);
  },

  strings(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['timpani', [0.55, 0, 0, 0, 0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 0, 0], 0.5],
    ]);
  },

  expressionist(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['timpani', [0.7, 0, 0, 0, 0, 0, 0.3, 0, 0.55, 0, 0, 0, 0, 0, 0.35, 0], 0.6],
    ]);
  },

  silentfilm(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['timpani', [0.4, 0, 0, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0, 0, 0], 0.4],
    ]);
  },

  scope(push) {},

  chip(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['kick', [1, 0, 0, 0, 0, 0, 0.4, 0, 0.9, 0, 0, 0, 0, 0, 0.35, 0], 0.65],
      ['noiseDrum', [0, 0, 0, 0, 0.8, 0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0.3], 0.5],
      ['noiseDrum', [0.3, 0, 0.25, 0, 0.3, 0, 0.25, 0, 0.3, 0, 0.25, 0, 0.3, 0, 0.25, 0.25], 0.35, {hat: true}],
    ]);
  },

  chat(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['uiTick', [0.4, 0, 0, 0, 0, 0, 0.25, 0, 0.35, 0, 0, 0, 0, 0, 0, 0], 0.5, null, -0.2],
    ]);
  },

  pop(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['kick', [1, 0, 0, 0, 0, 0, 0.35, 0, 0.9, 0, 0, 0, 0, 0, 0.3, 0], 0.7],
      ['clap', [0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0], 0.55],
      ['noiseDrum', [0.3, 0, 0.2, 0, 0.28, 0, 0.2, 0, 0.3, 0, 0.2, 0, 0.28, 0, 0.2, 0.25], 0.35, {hat: true}],
    ]);
  },

  code(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['uiTick', [0.3, 0, 0, 0.2, 0, 0, 0.25, 0, 0.3, 0, 0, 0, 0, 0.2, 0, 0], 0.4, null, 0.15],
    ]);
  },

  tutti(push, s, bar, start) {
    pattern(push, s, bar, start, [
      ['taiko', [0.95, 0, 0, 0, 0.35, 0, 0, 0, 0.8, 0, 0, 0, 0.3, 0, 0, 0], 0.7],
      ['shaker', [0.4, 0, 0.3, 0, 0.4, 0, 0.3, 0, 0.4, 0, 0.3, 0, 0.4, 0, 0.3, 0], 0.45],
    ]);
  },
};
