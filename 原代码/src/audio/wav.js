// Minimal, dependency-free WAV reader/writer (float32 + 16/24/32-bit PCM).
import fs from 'node:fs';

function findChunk(buffer, id, start = 12) {
  let offset = start;
  while (offset + 8 <= buffer.length) {
    const tag = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (tag === id) return {offset: offset + 8, size};
    offset += 8 + size + (size % 2);
  }
  return null;
}

/** Read a WAV file into de-interleaved Float32Arrays. */
export function readWav(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('not a RIFF/WAVE file: ' + file);
  }
  const fmt = findChunk(buffer, 'fmt ');
  const data = findChunk(buffer, 'data');
  if (!fmt || !data) throw new Error('missing fmt/data chunk: ' + file);
  const format = buffer.readUInt16LE(fmt.offset);
  const channels = buffer.readUInt16LE(fmt.offset + 2);
  const sampleRate = buffer.readUInt32LE(fmt.offset + 4);
  const bits = buffer.readUInt16LE(fmt.offset + 14);
  const bytes = bits / 8;
  const frames = Math.floor(data.size / (bytes * channels));
  const out = Array.from({length: channels}, () => new Float32Array(frames));
  const base = data.offset;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const offset = base + (i * channels + c) * bytes;
      let value = 0;
      if (format === 3 && bits === 32) value = buffer.readFloatLE(offset);
      else if (format === 1 && bits === 16) value = buffer.readInt16LE(offset) / 32768;
      else if (format === 1 && bits === 24) {
        const raw = buffer[offset] | (buffer[offset + 1] << 8) | (buffer[offset + 2] << 16);
        value = (raw & 0x800000 ? raw | 0xff000000 : raw) / 8388608;
      } else if (format === 1 && bits === 32) value = buffer.readInt32LE(offset) / 2147483648;
      else throw new Error('unsupported WAV format ' + format + ' / ' + bits + ' bit');
      out[c][i] = value;
    }
  }
  return {channels: out, sampleRate, frames, bits, format};
}

/** Write 24-bit PCM stereo/multichannel WAV. */
export function writeWav24(file, channels, sampleRate) {
  const count = channels.length;
  const frames = channels[0].length;
  const bytesPerSample = 3;
  const dataBytes = frames * count * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(count, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * count * bytesPerSample, 28);
  buffer.writeUInt16LE(count * bytesPerSample, 32);
  buffer.writeUInt16LE(24, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataBytes, 40);
  let offset = 44;
  const limit = 8388607;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < count; c++) {
      const v = Math.max(-1, Math.min(1, channels[c][i]));
      const q = Math.round(v * 8388607);
      const value = Math.max(-8388608, Math.min(limit, q));
      buffer[offset] = value & 0xff;
      buffer[offset + 1] = (value >> 8) & 0xff;
      buffer[offset + 2] = (value >> 16) & 0xff;
      offset += 3;
    }
  }
  fs.writeFileSync(file, buffer);
  return {file, bytes: buffer.length, frames, sampleRate, channels: count};
}

/** Write 32-bit float WAV (used for debug / stems). */
export function writeWavFloat(file, channels, sampleRate) {
  const count = channels.length;
  const frames = channels[0].length;
  const dataBytes = frames * count * 4;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(3, 20);
  buffer.writeUInt16LE(count, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * count * 4, 28);
  buffer.writeUInt16LE(count * 4, 32);
  buffer.writeUInt16LE(32, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataBytes, 40);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < count; c++) {
      buffer.writeFloatLE(channels[c][i], offset);
      offset += 4;
    }
  }
  fs.writeFileSync(file, buffer);
  return {file, bytes: buffer.length};
}
