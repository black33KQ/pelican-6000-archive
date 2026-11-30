// Notes, scales, chords and voice leading. Pure data + pure functions.
//
// Everything is relative to a movable tonic. The film's home key is D. Each era
// maps the same scale-degree melody through its own mode (pentatonic for the
// ancient worlds, diatonic/harmonic for the modern ones), which is how the tune
// stays recognisable while changing accent.

export const NOTE_PC = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

const LETTER_PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};

/** "D4" / "F#5" / "Bb3" -> MIDI number. Octave -1 = MIDI octave -1. */
export function midi(name) {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(String(name).trim());
  if (!match) throw new Error('bad note name: ' + name);
  const letter = match[1].toUpperCase();
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  const octave = Number(match[3]);
  return LETTER_PC[letter] + accidental + (octave + 1) * 12;
}

export function freq(midiNote) {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

export function midiToName(m) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
}

export function rootMidi(root, octave = 4) {
  const pc = typeof root === 'number' ? root : NOTE_PC[root];
  if (pc === undefined) throw new Error('bad root: ' + root);
  // MIDI 60 = C4. root pc 2 -> D4 = 62.
  return 12 * (octave + 1) + pc;
}

/**
 * Scale tables (semitone offsets, ascending, 5 or 7 notes).
 * Five-note tables are intentional: the degree mapper below wraps octaves, so
 * degrees 6/7 become scale degrees 1/2 one octave up (the idiomatic pentatonic
 * reading) while the rhythm and contour of the theme are preserved.
 */
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  pentaMajor: [0, 2, 4, 7, 9],
  pentaMinor: [0, 3, 5, 7, 10],
  mayan: [0, 2, 5, 7, 9],
  slendro: [0, 2, 5, 7, 9],
  hirajoshi: [0, 2, 3, 7, 8],
  yu: [0, 3, 5, 7, 10],
  gong: [0, 2, 4, 7, 9],
  bhairavi: [0, 1, 3, 5, 7, 8, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/**
 * Map a 1-based scale degree (1..14) to MIDI.
 * oct = octave displacement in octaves; deg 8 = degree 1 one octave above for
 * seven-note scales and for five-note scales alike.
 */
export function degreeMidi(tonic, scaleName, deg, oct = 0) {
  const scale = SCALES[scaleName] ?? SCALES.major;
  const n = scale.length;
  const zero = Math.round(deg) - 1;
  const step = ((zero % n) + n) % n;
  const wrap = Math.floor(zero / n);
  return tonic + scale[step] + (wrap + oct) * 12;
}

const CHORD_QUALITIES = {
  '': [0, 4, 7],
  maj: [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  '5': [0, 7, 12],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  '9': [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  '7sus4': [0, 5, 7, 10],
  '13': [0, 4, 10, 14, 21],
  m11: [0, 3, 7, 10, 14, 17],
};

/** Parse "Dm7" / "Bb" / "F#dim" -> {pc, quality, intervals}. */
export function parseChord(symbol) {
  const match = /^([A-G])([#b]?)(.*)$/.exec(String(symbol).trim());
  if (!match) throw new Error('bad chord: ' + symbol);
  const pc = (LETTER_PC[match[1]] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + 12) % 12;
  const quality = match[3] || '';
  const intervals = CHORD_QUALITIES[quality];
  if (!intervals) throw new Error('unknown chord quality: ' + symbol);
  return {symbol, pc, quality, intervals};
}

/** Close-position chord voicing around a centre MIDI note. */
export function voiceChord(symbol, centre = 60, opts = {}) {
  const chord = parseChord(symbol);
  const {maxNotes = 4, dropRoot = false, open = false} = opts;
  const notes = [];
  for (const interval of chord.intervals) {
    if (notes.length >= maxNotes) break;
    let note = 12 * Math.floor(centre / 12) + chord.pc + interval;
    while (note < centre - 5) note += 12;
    while (note > centre + 7) note -= 12;
    notes.push(note);
  }
  const unique = [...new Set(notes)].sort((a, b) => a - b);
  if (dropRoot && unique.length > 2) unique.shift();
  if (open && unique.length >= 3) {
    unique[0] -= 12;
    unique.sort((a, b) => a - b);
  }
  return unique;
}

/** Chord root MIDI near a register. */
export function chordRootMidi(symbol, octave = 2) {
  const chord = parseChord(symbol);
  return 12 * (octave + 1) + chord.pc;
}

/** Nearest scale note to a MIDI value (used by ornaments and tape detune). */
export function snapToScale(note, tonic, scaleName) {
  const scale = SCALES[scaleName] ?? SCALES.major;
  let best = note;
  let bestDelta = 99;
  for (let oct = -2; oct <= 2; oct++) {
    for (const step of scale) {
      const candidate = tonic + step + oct * 12;
      const delta = Math.abs(candidate - note);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = candidate;
      }
    }
  }
  return best;
}

/** Circle-of-fifths-ish helper for approach notes: a semitone below target. */
export function approachNote(target) {
  return target - 1;
}

/** Common chord tones shared by two symbols (for smooth voice leading checks). */
export function sharedTones(a, b) {
  const pa = new Set(parseChord(a).intervals.map((i) => (parseChord(a).pc + i) % 12));
  return parseChord(b).intervals
    .map((i) => (parseChord(b).pc + i) % 12)
    .filter((pc) => pa.has(pc));
}
