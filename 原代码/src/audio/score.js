// The score: 22 sections, one 8-bar theme, 120 BPM, 177.000 s.
//
// Phrase architecture
// -------------------
// The film is 88 bars. Each 8 s panel is four bars. Panels come in pairs and the
// same 8-bar period spans each pair:
//   odd panel  = antecedent (bars 1–4, half cadence on the 5th, open ending)
//   even panel = consequent  (bars 5–8, closes on the tonic)
// The last note of the antecedent is the 5th, held to the seam; the first note of
// the consequent is the same 5th played by the next era's instrument. The melody
// therefore changes timbre exactly on the frame crossing without ever restarting.
//
// Everything here is pure: no Math.random, no clock, no cross-frame state.

import {
  TOTAL_DURATION, SECTION_SPANS, tBar, BAR_SECONDS, BEAT_SECONDS,
} from './constants.js';
import {degreeMidi, chordRootMidi, voiceChord, parseChord, midiToName} from './theory.js';
import {hashUnit, hashInt, clamp} from './dsp.js';
import {GROOVES} from './grooves.js';
import {CUES} from './cues.js';

export const TONIC = 62; // D4
export const THEME = {
  antecedent: [
    [[0, 1, 5], [1, 0.5, 6], [1.5, 0.5, 5], [2, 1, 3], [3, 0.5, 2], [3.5, 0.5, 1]],
    [[0, 0.5, 1], [0.5, 0.5, 2], [1, 1, 3], [2, 1, 5], [3, 0.5, 6], [3.5, 0.5, 5]],
    [[0, 1, 6], [1, 0.5, 5], [1.5, 0.5, 3], [2, 1, 2], [3, 1, 1]],
    [[0, 0.5, 2], [0.5, 0.5, 3], [1, 0.5, 4], [1.5, 0.5, 5], [2, 2, 5]],
  ],
  consequent: [
    [[0, 1, 5], [1, 0.5, 6], [1.5, 0.5, 5], [2, 1, 8], [3, 0.5, 7], [3.5, 0.5, 6]],
    [[0, 1, 5], [1, 0.5, 6], [1.5, 0.5, 7], [2, 1, 8], [3, 1, 7]],
    [[0, 1.5, 6], [1.5, 0.5, 5], [2, 1, 4], [3, 1, 5]],
    [[0, 0.5, 3], [0.5, 0.5, 2], [1, 0.5, 1], [1.5, 0.5, 2], [2, 1.5, 1]],
  ],
};

const MIX = {
  ancient: {lp: 9000, sends: {lead: 0.42, pad: 0.5, bass: 0.2, perc: 0.28, bell: 0.55, fx: 0.35}},
  ancientDry: {lp: 12000, sends: {lead: 0.28, pad: 0.3, bass: 0.12, perc: 0.2, bell: 0.4, fx: 0.28}},
  chamber: {lp: 14000, sends: {lead: 0.3, pad: 0.38, bass: 0.18, perc: 0.16, bell: 0.42, fx: 0.3}},
  romantic: {lp: 16000, sends: {lead: 0.38, pad: 0.5, bass: 0.25, perc: 0.26, bell: 0.4, fx: 0.32}},
  silent: {lp: 11000, sends: {lead: 0.4, pad: 0.55, bass: 0.3, perc: 0.35, bell: 0.45, fx: 0.4}},
  scope: {lp: 18000, sends: {lead: 0.1, pad: 0.08, bass: 0.05, perc: 0.05, bell: 0.12, fx: 0.08}},
  chip: {lp: 15000, sends: {lead: 0.08, pad: 0.1, bass: 0.05, perc: 0.06, bell: 0.1, fx: 0.1}},
  chat: {lp: 13000, sends: {lead: 0.18, pad: 0.25, bass: 0.1, perc: 0.1, bell: 0.2, fx: 0.15}},
  pop: {lp: 16000, sends: {lead: 0.16, pad: 0.22, bass: 0.08, perc: 0.1, bell: 0.18, fx: 0.14}},
  code: {lp: 15000, sends: {lead: 0.22, pad: 0.3, bass: 0.1, perc: 0.08, bell: 0.26, fx: 0.18}},
};

/**
 * Section definitions. Fields:
 *  mode      scale used to map scale degrees (5- or 7-note)
 *  chords    one symbol per bar (4 bars, outro 6)
 *  lead      melody instrument, leadOct octave displacement
 *  layers    which arrangement layers are active
 *  mix       reverb/filter character
 *  melodicGain / density  dynamic shaping
 */
export const DEFS = [
  {
    id: 'intro', slot: 0, title: '序章·同一辆自行车', f: 1, mode: 'minor',
    chords: ['Dm', 'Bb', 'Gm', 'A'], lead: 'cello', leadOct: 0, leadGain: 0.5,
    bass: 'doubleBass', bassPattern: 'long', comp: 'strings', compPattern: 'sustain', compGain: 0.5,
    lyrics: '', mix: MIX.ancient, layers: {melody: 0, bass: 1, comp: 1, groove: 0, sparkle: 0},
  },
  {
    id: 'S01', slot: 1, title: '撒哈拉岩画', f: 0.92, mode: 'yu',
    chords: ['Dm', 'Dm', 'F', 'Dm'], lead: 'chant', leadOct: 0, leadGain: 0.62, leadDouble: 'ney', leadDoubleGain: 0.3,
    bass: 'doubleBass', bassPattern: 'drone', comp: 'strings', compPattern: 'sustain', compGain: 0.35,
    mix: MIX.ancient, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0, chain: 1},
  },
  {
    id: 'S02', slot: 2, title: '埃及壁画', f: 0.88, mode: 'harmonicMinor',
    chords: ['Dm', 'Gm', 'Bb', 'A'], lead: 'harp', leadOct: 0, leadGain: 0.72, leadDouble: 'ney', leadDoubleGain: 0.26,
    bass: 'cello', bassPattern: 'long', comp: 'choir', compPattern: 'sustain', compGain: 0.42,
    mix: MIX.ancient, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.3, chain: 1},
  },
  {
    id: 'S03', slot: 3, title: '汉画像石拓片', f: 0.9, mode: 'gong',
    chords: ['D', 'A5', 'Bm', 'D'], lead: 'bianzhong', leadOct: 0, leadGain: 0.72, leadDouble: 'cello', leadDoubleGain: 0.24,
    bass: 'doubleBass', bassPattern: 'long', comp: 'strings', compPattern: 'fifths', compGain: 0.4,
    mix: MIX.ancient, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.4, chain: 1},
  },
  {
    id: 'S04', slot: 4, title: '唐代白描', f: 1.08, mode: 'gong',
    chords: ['D', 'A5', 'Bm', 'A5'], lead: 'pipa', leadOct: 0, leadGain: 0.7, leadDouble: 'ruan', leadDoubleGain: 0.28,
    bass: 'doubleBass', bassPattern: 'long', comp: 'ruan', compPattern: 'arp8', compGain: 0.35,
    mix: MIX.chamber, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.3, chain: 1},
  },
  {
    id: 'S05', slot: 5, title: '宋代山水', f: 0.9, mode: 'gong',
    chords: ['D', 'A5', 'G', 'D'], lead: 'guqin', leadOct: -1, leadGain: 0.6, leadDouble: null, leadDoubleGain: 0,
    bass: 'guqin', bassPattern: 'drone', comp: 'strings', compPattern: 'sustain', compGain: 0.22,
    mix: MIX.chamber, layers: {melody: 1, bass: 0.7, comp: 0.5, groove: 0.6, sparkle: 0, chain: 1},
  },
  {
    id: 'S06', slot: 6, title: '清明上河图', f: 0.9, mode: 'gong',
    chords: ['D', 'G', 'A5', 'D'], lead: 'dizi', leadOct: 0, leadGain: 0.66, leadDouble: 'pipa', leadDoubleGain: 0.22,
    bass: 'doubleBass', bassPattern: 'long', comp: 'ruan', compPattern: 'arp8', compGain: 0.34,
    mix: MIX.chamber, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.2, chain: 1},
  },
  {
    id: 'S07', slot: 7, title: '玛雅抄本', f: 0.9, mode: 'mayan',
    chords: ['D5', 'G5', 'A5', 'D5'], lead: 'ocarina', leadOct: 0, leadGain: 0.66, leadDouble: null, leadDoubleGain: 0,
    bass: 'doubleBass', bassPattern: 'drone', comp: 'strings', compPattern: 'fifths', compGain: 0.3,
    mix: MIX.ancientDry, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0, chain: 1},
  },
  {
    id: 'S08', slot: 8, title: '莫卧儿细密画', f: 0.9, mode: 'bhairavi',
    chords: ['Dm', 'Bb', 'Cm', 'Adim'], lead: 'sitar', leadOct: 0, leadGain: 0.68, leadDouble: null, leadDoubleGain: 0,
    bass: 'tanpura', bassPattern: 'drone', comp: 'tanpura', compPattern: 'drone', compGain: 0.35,
    mix: MIX.chamber, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.3, chain: 1},
  },
  {
    id: 'S09', slot: 9, title: '八大山人写意', f: 0.88, mode: 'yu',
    chords: ['D5', 'D5', 'F', 'D5'], lead: 'xiao', leadOct: -1, leadGain: 0.55, leadDouble: null, leadDoubleGain: 0,
    bass: 'guqin', bassPattern: 'droneSparse', comp: 'strings', compPattern: 'sustain', compGain: 0.16,
    mix: MIX.chamber, layers: {melody: 0.7, bass: 0.5, comp: 0.35, groove: 0.15, sparkle: 0, chain: 0.4},
  },
  {
    id: 'S10', slot: 10, title: '爪哇皮影戏', f: 0.9, mode: 'slendro',
    chords: ['D5', 'G5', 'A5', 'D5'], lead: 'gamelan', leadOct: 1, leadGain: 0.68, leadDouble: 'suling', leadDoubleGain: 0.22,
    bass: 'doubleBass', bassPattern: 'drone', comp: 'gamelan', compPattern: 'colotomic', compGain: 0.5,
    mix: MIX.ancient, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.4, chain: 0.8},
  },
  {
    id: 'S11', slot: 11, title: '浮世绘', f: 0.9, mode: 'hirajoshi',
    chords: ['D5', 'D5', 'Bb5', 'D5'], lead: 'shamisen', leadOct: 0, leadGain: 0.66, leadDouble: 'koto', leadDoubleGain: 0.26,
    bass: 'shamisen', bassPattern: 'long', comp: 'koto', compPattern: 'arp8', compGain: 0.32,
    mix: MIX.chamber, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.2, chain: 1},
  },
  {
    id: 'S12', slot: 12, title: '星月夜', f: 0.92, mode: 'dorian',
    chords: ['Dm', 'Bb', 'Gm', 'Am'], lead: 'strings', leadOct: 1, leadGain: 0.62, leadDouble: 'celesta', leadDoubleGain: 0.3,
    bass: 'cello', bassPattern: 'long', comp: 'harp', compPattern: 'arp16', compGain: 0.34,
    mix: MIX.romantic, layers: {melody: 1, bass: 1, comp: 1, groove: 0.6, sparkle: 0.5, chain: 0.8},
  },
  {
    id: 'S13', slot: 13, title: '呐喊', f: 0.9, mode: 'minor',
    chords: ['Dm', 'Bb', 'C', 'A'], lead: 'strings', leadOct: 0, leadGain: 0.66, leadDouble: 'cello', leadDoubleGain: 0.28,
    bass: 'cello', bassPattern: 'long', comp: 'strings', compPattern: 'sustain', compGain: 0.4,
    mix: MIX.romantic, layers: {melody: 1, bass: 1, comp: 1, groove: 0.7, sparkle: 0, chain: 0.8},
  },
  {
    id: 'S14', slot: 14, title: '诺斯费拉图', f: 0.92, mode: 'harmonicMinor',
    chords: ['Dm', 'Bb', 'Gm', 'A7'], lead: 'piano', leadOct: 0, leadGain: 0.62, leadDouble: 'organ', leadDoubleGain: 0.22,
    bass: 'organ', bassPattern: 'pedal', comp: 'strings', compPattern: 'sustain', compGain: 0.32,
    mix: MIX.silent, layers: {melody: 1, bass: 1, comp: 1, groove: 0.5, sparkle: 0.2, chain: 0.7},
  },
  {
    id: 'S15', slot: 15, title: '示波器矢量图', f: 0.92, mode: 'major',
    chords: ['D5', 'A5', 'D5', 'A5'], lead: 'pureSine', leadOct: 0, leadGain: 0.5, leadDouble: null, leadDoubleGain: 0,
    bass: 'subBass', bassPattern: 'drone', comp: 'strings', compPattern: 'fifths', compGain: 0.12,
    mix: MIX.scope, layers: {melody: 0.8, bass: 0.4, comp: 0.25, groove: 0, sparkle: 0, chain: 0.5},
  },
  {
    id: 'S16', slot: 16, title: '8-bit像素游戏', f: 0.92, mode: 'major',
    chords: ['D', 'G', 'A', 'D'], lead: 'pulseLead', leadOct: 0, leadGain: 0.62, leadDouble: 'chipStab', leadDoubleGain: 0.3,
    bass: 'triangleBass', bassPattern: 'eighths', comp: 'chipStab', compPattern: 'stab', compGain: 0.45,
    mix: MIX.chip, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.2, chain: 0.5},
  },
  {
    id: 'S17', slot: 17, title: '早期聊天窗口', f: 0.94, mode: 'major',
    chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'A7'], lead: 'fmBell', leadOct: 1, leadGain: 0.58, leadDouble: 'softPad', leadDoubleGain: 0.22,
    bass: 'subBass', bassPattern: 'long', comp: 'softPad', compPattern: 'sustain', compGain: 0.4,
    mix: MIX.chat, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.3, chain: 0.6},
  },
  {
    id: 'S18', slot: 18, title: '蒸汽波', f: 0.9, mode: 'major',
    chords: ['Dmaj9', 'Bm9', 'Gmaj9', 'A13'], lead: 'tape', leadOct: 0, leadGain: 1,
    bass: null, bassPattern: 'none', comp: null, compPattern: 'none', compGain: 0,
    mix: MIX.pop, layers: {melody: 0, bass: 0, comp: 0, groove: 0, sparkle: 0},
  },
  {
    id: 'S19', slot: 19, title: '竖屏短视频', f: 0.9, mode: 'major',
    chords: ['D', 'Bm', 'G', 'A'], lead: 'popPluck', leadOct: 0, leadGain: 0.66, leadDouble: 'synthArp', leadDoubleGain: 0.3,
    bass: 'subBass', bassPattern: 'eighths', comp: 'softPad', compPattern: 'stab', compGain: 0.38,
    mix: MIX.pop, layers: {melody: 1, bass: 1, comp: 1, groove: 1, sparkle: 0.4, chain: 0.6},
  },
  {
    id: 'S20', slot: 20, title: '代码美学', f: 0.92, mode: 'major',
    chords: ['Dmaj7', 'A6', 'Bm7', 'Gmaj7'], lead: 'piano', leadOct: 0, leadGain: 0.64, leadDouble: 'synthArp', leadDoubleGain: 0.28,
    bass: 'piano', bassPattern: 'long', comp: 'softPad', compPattern: 'arp8', compGain: 0.36,
    mix: MIX.code, layers: {melody: 1, bass: 1, comp: 1, groove: 0.7, sparkle: 0.3, chain: 0.6},
  },
  {
    id: 'outro', slot: 21, title: '尾声·二十份答卷', f: 1, mode: 'major',
    chords: ['D', 'G', 'A', 'D', 'Bb', 'D'], lead: 'tutti', leadOct: 0, leadGain: 0.7,
    bass: 'doubleBass', bassPattern: 'long', comp: 'strings', compPattern: 'sustain', compGain: 0.5,
    mix: MIX.romantic, layers: {melody: 1, bass: 1, comp: 1, groove: 0.8, sparkle: 0.5},
  },
];

const DEF_BY_ID = new Map(DEFS.map((d) => [d.id, d]));

function spanOf(id) {
  return SECTION_SPANS.find((s) => s.id === id);
}

function humanize(t, section, index, amount = 0.007) {
  if (!section || !index) return t;
  return t + (hashUnit('hum', section.id, index) - 0.5) * amount;
}

class Builder {
  constructor() {
    this.events = [];
  }

  push(ev) {
    this.events.push(ev);
  }

  note(section, ev) {
    this.push({
      kind: 'note',
      section: section.index,
      sectionId: section.id,
      pan: 0,
      ...ev,
    });
  }

  sfx(section, ev) {
    this.push({
      kind: 'sfx',
      section: section.index,
      sectionId: section.id,
      pan: 0,
      vel: 1,
      ...ev,
    });
  }
}

function sectionDescriptor(index, extra = {}) {
  return {index, ...extra};
}

// ------------------------------------------------------------------ melody
function addMelody(b, def, section, span) {
  if (!def.layers.melody || !def.lead) return;
  const role = def.id === 'intro' || def.id === 'outro' ? 'consequent' : (def.slot % 2 === 1 ? 'antecedent' : 'consequent');
  const bars = THEME[role];
  const tonic = TONIC;
  const leadOct = def.leadOct ?? 0;
  const gain = def.leadGain ?? 0.7;
  let n = 0;
  bars.forEach((barNotes, barIndex) => {
    for (const [beat, duration, deg] of barNotes) {
      if (def.muteMelodyBars?.includes(barIndex)) continue;
      // S09 is deliberately sparse: keep only the structural notes.
      if (def.id === 'S09' && duration < 1) continue;
      const t = span.start + (barIndex * 4 + beat) * BEAT_SECONDS;
      const midi = degreeMidi(tonic, def.mode, deg, leadOct);
      const vel = gain * (beat === 0 ? 1 : beat % 2 === 0 ? 0.9 : 0.78) * (def.layers.melody ?? 1);
      const params = {};
      if (def.id === 'S04' && duration >= 1) params.tremolo = true;
      if (def.id === 'S08' && beat === 0) params.meend = 2;
      if (def.id === 'S11' && beat === 0) params.slide = 2;
      if (def.id === 'S02' && beat === 0) params.harmonic = false;
      b.note(section, {
        inst: def.lead,
        t: humanize(t, section, n++),
        dur: duration * BEAT_SECONDS * 0.94,
        midi,
        vel,
        pan: 0,
        params,
        deg,
        role,
        barIndex,
        beat,
        phrase: 'theme',
      });
      if (def.leadDouble) {
        b.note(section, {
          inst: def.leadDouble,
          t: humanize(t + 0.012, section, n++),
          dur: duration * BEAT_SECONDS * 0.9,
          midi: midi + (def.leadDoubleOct ?? 0),
          vel: vel * (def.leadDoubleGain ?? 0.25),
          pan: def.leadDoublePan ?? -0.16,
          params: {},
        });
      }
      // Grace-note ornaments for plucked world strings (never on the seam).
      if (beat > 0 && duration >= 1 && ['pipa', 'guqin', 'shamisen', 'sitar', 'harp', 'koto'].includes(def.lead)) {
        if (hashUnit('orn', def.id, barIndex, beat) < 0.38) {
          const grace = degreeMidi(tonic, def.mode, deg - 1, leadOct);
          b.note(section, {
            inst: def.lead,
            t: humanize(t - 0.075, section, n++),
            dur: 0.09,
            midi: grace,
            vel: vel * 0.35,
            pan: 0.05,
            params: {},
          });
        }
      }
    }
  });
}

// ------------------------------------------------------------------ bass
const BASS_PATTERNS = {
  long: [[0, 1.9, 0], [2, 1.9, 7]],
  drone: [[0, 3.9, 0]],
  droneSparse: [[0, 3.9, 0]],
  eighths: [[0, 0.42, 0], [0.5, 0.42, 0], [1, 0.42, 7], [1.5, 0.42, 0], [2, 0.42, 0], [2.5, 0.42, 0], [3, 0.42, 7], [3.5, 0.42, 12]],
  pedal: [[0, 3.9, 0]],
};

function barCountFor(def, layer = 'default') {
  if (def.id === 'intro') return 2;
  if (def.id === 'outro') return layer === 'bass' ? 6 : 4;
  return 4;
}

function addBass(b, def, section, span) {
  if (!def.bass || !def.layers.bass) return;
  const pattern = BASS_PATTERNS[def.bassPattern] ?? BASS_PATTERNS.long;
  def.chords.slice(0, barCountFor(def, 'bass')).forEach((symbol, barIndex) => {
    const root = chordRootMidi(symbol, def.id === 'outro' ? 2 : 2);
    const barStart = span.start + barIndex * BAR_SECONDS;
    // Outro coda bars 5–6 stay low and sparse.
    if (def.id === 'outro' && barIndex >= 4) {
      b.note(section, {
        inst: 'doubleBass', t: barStart, dur: 1.8, midi: root - 12, vel: 0.28, pan: 0,
      });
      return;
    }
    for (const [beat, dur, interval] of pattern) {
      const t = barStart + beat * BEAT_SECONDS;
      b.note(section, {
        inst: def.bass,
        t: humanize(t, section, barIndex * 8 + beat),
        dur: dur,
        midi: root + interval,
        vel: (def.id === 'S09' ? 0.3 : 0.46) * (beat === 0 ? 1 : 0.85) * (def.layers.bass ?? 1),
        pan: 0,
        params: {},
      });
    }
  });
}

// ------------------------------------------------------------------ comp
function chordNotes(symbol, centre, count = 4) {
  const voicing = voiceChord(symbol, centre, {maxNotes: count});
  return voicing.length ? voicing : [centre];
}

function addComp(b, def, section, span) {
  if (!def.comp || !def.layers.comp) return;
  const bars = barCountFor(def, 'comp');
  def.chords.slice(0, bars).forEach((symbol, barIndex) => {
    const barStart = span.start + barIndex * BAR_SECONDS;
    const centre = def.comp === 'gamelan' ? 74 : def.comp === 'softPad' ? 64 : def.comp === 'harp' ? 72 : def.comp === 'ruan' ? 67 : 60;
    const notes = chordNotes(symbol, centre, def.comp === 'gamelan' ? 3 : 4);
    const gain = (def.compGain ?? 0.35) * (def.layers.comp ?? 1);
    if (def.compPattern === 'sustain' || def.compPattern === 'drone') {
      const dur = def.compPattern === 'drone' ? 3.9 : 3.4;
      for (const midi of notes) {
        b.note(section, {
          inst: def.comp,
          t: barStart + (def.compPattern === 'sustain' ? 0.02 : 0),
          dur,
          midi,
          vel: gain * (def.comp === 'strings' ? 0.6 : 0.5),
          pan: (midi % 3 - 1) * 0.22,
          params: {gain: def.comp === 'softPad' ? 0.028 : 0.05},
        });
      }
      if (def.comp === 'strings' && barIndex > 0 && barIndex < bars - 1) {
        for (const midi of notes) {
          b.note(section, {inst: def.comp, t: barStart + 2, dur: 1.7, midi, vel: gain * 0.22, pan: -0.1});
        }
      }
    } else if (def.compPattern === 'fifths' || def.compPattern === 'stab') {
      const hits = def.compPattern === 'fifths' ? [[0, 1.8], [2, 1.8]] : [[0, 0.4], [1.5, 0.35], [2, 0.4], [3.5, 0.35]];
      for (const [beat, dur] of hits) {
        for (const midi of notes.slice(0, 3)) {
          b.note(section, {
            inst: def.comp, t: barStart + beat * BEAT_SECONDS, dur,
            midi, vel: gain * (beat === 0 ? 0.55 : 0.4), pan: (midi % 5 - 2) * 0.1,
            params: {},
          });
        }
      }
    } else if (def.compPattern === 'arp8' || def.compPattern === 'arp16' || def.compPattern === 'colotomic') {
      const subdivisions = def.compPattern === 'arp16' ? 16 : 8;
      const spanSeconds = BAR_SECONDS / subdivisions;
      const order = def.compPattern === 'colotomic' ? [0, 1, 2, 1] : [0, 1, 2, 3, 2, 1];
      for (let i = 0; i < subdivisions; i++) {
        const midi = notes[order[i % order.length] % notes.length];
        b.note(section, {
          inst: def.comp,
          t: barStart + i * spanSeconds,
          dur: spanSeconds * (def.compPattern === 'colotomic' ? 2.2 : 1.6),
          midi,
          vel: gain * (i === 0 ? 0.55 : i % 2 === 0 ? 0.36 : 0.26),
          pan: -0.3 + (i % 3) * 0.3,
          params: {},
        });
      }
    }
  });
}

// ------------------------------------------------------------------ groove
function addGroove(b, def, section, span) {
  const level = def.layers.groove;
  if (!level || !GROOVES[def.id === 'outro' ? 'tutti' : def.id]) return;
  const groove = GROOVES[def.id === 'outro' ? 'tutti' : def.id];
  const bars = barCountFor(def, 'groove');
  for (let bar = 0; bar < bars; bar++) {
    const barStart = span.start + bar * BAR_SECONDS;
    const push = (ev) => b.note(section, {...ev, vel: ev.vel * level});
    groove(push, section, bar, barStart);
  }
}

// ------------------------------------------------------------------ bicycle glue
function addBicycle(b, def, section, span) {
  const chainLevel = def.layers.chain ?? 0;
  if (chainLevel > 0) {
    for (let beat = 0; beat < 4; beat++) {
      for (const half of [0, 0.5]) {
        const t = span.start + beat * BEAT_SECONDS + half * BEAT_SECONDS;
        if (t >= span.end - 0.02) continue;
        b.sfx(section, {
          inst: 'chain', t,
          vel: chainLevel * (half === 0 ? 0.34 : 0.22) * (beat === 0 ? 1.15 : 0.9),
          pan: -0.18,
          params: {count: 1, gap: 0.05, gain: 0.05},
        });
      }
    }
  }
  if (def.slot >= 1 && def.slot <= 20) {
    // Crossing bell, exactly on the downbeat, plus a chain roll into the seam.
    b.sfx(section, {inst: 'bell', t: span.start, vel: def.slot === 1 ? 1 : 0.8, pan: 0.12, params: {strikes: 2, spread: 0.105, gain: 0.14}});
    b.sfx(section, {inst: 'chain', t: span.start + 7.42, vel: 0.5, pan: -0.2, params: {count: 5, gap: 0.055, gain: 0.05}});
    b.sfx(section, {inst: 'spokes', t: span.start + 7.55, dur: 0.42, vel: 0.35, pan: 0.3});
  }
}

// ------------------------------------------------------------------ sparkle
function addSparkle(b, def, section, span) {
  const level = def.layers.sparkle;
  if (!level) return;
  const bars = barCountFor(def, 'sparkle');
  const inst = def.id === 'S10' ? 'gamelan' : def.id === 'S03' ? 'bianzhong' : def.id === 'S14' ? 'piano' : 'celesta';
  for (let bar = 0; bar < bars; bar++) {
    def.chords.slice(0, 4).forEach((symbol, barIndex) => {
      if (barIndex !== bar) return;
      const notes = chordNotes(symbol, 84, 3);
      for (let i = 0; i < 2; i++) {
        b.note(section, {
          inst,
          t: span.start + bar * BAR_SECONDS + (1.5 + i * 2) * BEAT_SECONDS,
          dur: 0.6,
          midi: notes[(i + 1) % notes.length] + 12,
          vel: 0.18 * level,
          pan: i === 0 ? -0.35 : 0.35,
          params: {},
        });
      }
    });
  }
}

// ------------------------------------------------------------------ cues
// Cue-sheet names that are pitched instruments rather than SFX. The bike 'bell'
// stays an SFX; 'gong'/'tabla'/'woodblock' etc. are played as notes.
const CUE_INSTRUMENTS = new Set([
  'woodblock', 'djembe', 'bird', 'water', 'gong', 'tabla', 'taiko', 'kendang',
  'logDrum', 'frameDrum', 'piano', 'organ', 'timpani', 'gamelan', 'shamisen',
  'sitar', 'harp', 'guqin', 'shakuhachi', 'sistrum', 'koto', 'pipa', 'ruan',
  'dizi', 'xiao', 'ocarina', 'ney', 'suling', 'bowl', 'bianzhong', 'rainstick',
  'cello', 'choir', 'strings', 'doubleBass', 'epiano', 'sax', 'fmBell',
  'pulseLead', 'triangleBass', 'popPluck', 'shaker', 'wind', 'tanpura',
]);
const CUE_DEFAULT_MIDI = {
  woodblock: 84, djembe: 45, bird: 84, water: 84, gong: 26, tabla: 60, taiko: 38,
  kendang: 50, logDrum: 60, frameDrum: 50, piano: 60, organ: 38, timpani: 38,
  gamelan: 74, shamisen: 62, sitar: 62, harp: 72, guqin: 50, shakuhachi: 62,
  sistrum: 84, koto: 67, pipa: 67, ruan: 60, dizi: 74, xiao: 62, ocarina: 74,
  ney: 62, suling: 74, bowl: 62, bianzhong: 62, rainstick: 60, cello: 48,
  choir: 60, strings: 60, doubleBass: 38, epiano: 64, sax: 69, fmBell: 74,
  pulseLead: 74, triangleBass: 38, popPluck: 62, shaker: 60, wind: 60, tanpura: 38,
};

function addCues(b, def, section, span) {
  const cues = CUES[def.id] ?? [];
  let n = 0;
  for (const c of cues) {
    const t = span.start + c.t;
    if (t >= span.end + 0.5) continue;
    const isNote = c.kind === 'note' || CUE_INSTRUMENTS.has(c.inst);
    if (isNote) {
      const midi = c.midi !== undefined
        ? c.midi
        : c.deg !== undefined
          ? degreeMidi(TONIC, def.mode, c.deg, c.oct ?? 0)
          : (CUE_DEFAULT_MIDI[c.inst] ?? 60);
      b.note(section, {
        inst: c.inst, t, dur: c.dur ?? 0.5, midi, vel: c.vel ?? 0.6,
        pan: c.pan ?? 0, params: c.params ?? {},
      });
    } else {
      b.sfx(section, {
        inst: c.inst, t, vel: c.vel ?? 1, dur: c.dur, pan: c.pan ?? 0,
        params: c.params ?? {},
      });
    }
    n++;
  }
}

// ------------------------------------------------------------------ intro / outro
function addIntro(b, def, section, span) {
  // Documentary low strings: a slow two-bar statement, breathing with the titles.
  const events = [
    {t: 0.0, dur: 1.9, midi: 38, vel: 0.4, inst: 'strings'},
    {t: 0.0, dur: 1.9, midi: 45, vel: 0.3, inst: 'strings'},
    {t: 1.0, dur: 1.85, midi: 50, vel: 0.28, inst: 'strings'},
    {t: 3.0, dur: 1.9, midi: 46, vel: 0.36, inst: 'strings'}, // Bb2
    {t: 3.0, dur: 1.9, midi: 53, vel: 0.26, inst: 'strings'},
    {t: 3.0, dur: 1.9, midi: 62, vel: 0.2, inst: 'strings'},
    {t: 4.0, dur: 0.95, midi: 57, vel: 0.24, inst: 'cello'},
    {t: 4.0, dur: 0.95, midi: 64, vel: 0.16, inst: 'choir'},
  ];
  for (const ev of events) {
    b.note(section, {inst: ev.inst, t: span.start + ev.t, dur: ev.dur, midi: ev.midi, vel: ev.vel, pan: 0, params: {cutoff: 1600}});
  }
  // Sub heartbeat under the title cards.
  for (const t of [1.0, 3.0]) {
    b.sfx(section, {inst: 'impact', t: span.start + t, vel: 0.35, params: {f0: 70, gain: 0.09}});
  }
}

function addOutro(b, def, section, span) {
  // 1) 165–169: warming tutti of the consequent, two bars.
  const role = THEME.consequent;
  const layers = [
    {inst: 'strings', oct: 0, gain: 0.5, pan: 0},
    {inst: 'strings', oct: 12, gain: 0.18, pan: -0.3},
    {inst: 'bianzhong', oct: 0, gain: 0.28, pan: 0.25},
    {inst: 'harp', oct: 0, gain: 0.24, pan: -0.25},
    {inst: 'pipa', oct: 0, gain: 0.2, pan: 0.2},
    {inst: 'gamelan', oct: 12, gain: 0.2, pan: -0.4},
    {inst: 'sitar', oct: 0, gain: 0.18, pan: 0.35},
    {inst: 'shamisen', oct: 0, gain: 0.18, pan: -0.35},
    {inst: 'piano', oct: 0, gain: 0.2, pan: 0.1},
    {inst: 'dizi', oct: 0, gain: 0.18, pan: 0.15},
    {inst: 'xiao', oct: -12, gain: 0.15, pan: -0.15},
    {inst: 'choir', oct: 0, gain: 0.12, pan: 0},
  ];
  role.forEach((barNotes, barIndex) => {
    if (barIndex > 3) return;
    const fade = barIndex < 2 ? 1 : barIndex === 2 ? 0.62 : 0.4;
    for (const [beat, duration, deg] of barNotes) {
      const t = span.start + (barIndex * 4 + beat) * BEAT_SECONDS;
      const midi = degreeMidi(TONIC, 'major', deg, 0);
      for (const layer of layers) {
        if (barIndex >= 2 && !['strings', 'piano', 'harp', 'dizi', 'xiao'].includes(layer.inst)) continue;
        if (barIndex >= 2) {
          b.note(section, {
            inst: layer.inst, t, dur: duration * BEAT_SECONDS * 0.95,
            midi: midi + layer.oct, vel: layer.gain * fade, pan: layer.pan, params: {},
          });
        } else {
          b.note(section, {
            inst: layer.inst, t, dur: duration * BEAT_SECONDS * 0.95,
            midi: midi + layer.oct, vel: layer.gain, pan: layer.pan, params: {},
          });
        }
      }
    }
  });
  // 2) coda 173–177: low pedal, a single piano echo, then air.
  for (const [t, midi, vel, inst] of [[8.0, 38, 0.35, 'doubleBass'], [8.0, 50, 0.18, 'strings'], [9.0, 62, 0.16, 'piano'], [9.5, 57, 0.12, 'piano']]) {
    b.note(section, {inst, t: span.start + t, dur: t === 8.0 ? 1.9 : 1.3, midi, vel, pan: 0, params: {decay: 2.8}});
  }
  // 3) last flash at 175.0 leaves only the bicycle bell (see CUES.outro), after a
  //    short chain tick that says the rider just passed behind the empty chair.
  b.sfx(section, {inst: 'chain', t: span.start + 9.2, vel: 0.35, pan: -0.2, params: {count: 4, gap: 0.07, gain: 0.04}});
}

// ------------------------------------------------------------------ tape
function addTape(b, def, section, span) {
  b.push({
    kind: 'tape',
    section: section.index,
    sectionId: section.id,
    inst: 'vaporwaveTape',
    t: span.start - 0.6,
    dur: 8.6,
    vel: 1,
    pan: 0,
    params: {},
  });
}

// ------------------------------------------------------------------ build
export function buildScore() {
  const b = new Builder();
  for (const d of DEFS) {
    const span = spanOf(d.id);
    const section = sectionDescriptor(span.index, {
      id: d.id, slot: d.slot, title: d.title, start: span.start, end: span.end,
      f: d.f, mode: d.mode, tonic: TONIC, chords: d.chords,
      mix: {...d.mix, sends: {...d.mix.sends}},
    });
    if (d.id === 'intro') {
      addIntro(b, d, section, span);
      addBass(b, d, section, span);
      addComp(b, d, section, span);
    } else if (d.id === 'outro') {
      addOutro(b, d, section, span);
      addBass(b, d, section, span);
      addGroove(b, d, section, span);
    } else if (d.id === 'S18') {
      addTape(b, d, section, span);
      addBicycle(b, d, section, span);
    } else {
      addMelody(b, d, section, span);
      addBass(b, d, section, span);
      addComp(b, d, section, span);
      addGroove(b, d, section, span);
      addSparkle(b, d, section, span);
      addBicycle(b, d, section, span);
    }
    addCues(b, d, section, span);
  }
  b.events.sort((a, e) => (a.t - e.t) || (a.section - e.section));
  const sections = DEFS.map((d) => {
    const span = spanOf(d.id);
    return {
      index: span.index,
      id: d.id, slot: d.slot, title: d.title, start: span.start, end: span.end,
      f: d.f, mode: d.mode, chords: d.chords, mix: d.mix,
      layers: d.layers, lead: d.lead,
    };
  });
  const counts = {};
  for (const e of b.events) counts[e.inst] = (counts[e.inst] ?? 0) + 1;
  return {
    duration: TOTAL_DURATION,
    bpm: 120,
    tonic: TONIC,
    sections,
    events: b.events,
    meta: {
      events: b.events.length,
      notes: b.events.filter((e) => e.kind === 'note').length,
      sfx: b.events.filter((e) => e.kind === 'sfx').length,
      tape: b.events.filter((e) => e.kind === 'tape').length,
      instruments: counts,
      bars: 88,
      crossings: 21,
    },
  };
}

/** Events of one section (for checks and the tape renderer). */
export function eventsForSection(score, id) {
  return score.events.filter((e) => e.sectionId === id);
}

export {MIX};