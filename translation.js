import { sha1 } from './patcher.js';

export const TRANSLATION = {
  source: 'ba4ec2f99b4f2e0047601552bccf00aa73e28701',
  target: 'ef0f5aee5718490eb039cf8d7470049f9fce008b',
};
const ROM_SIZE = 64 * 1024 * 1024;
const SECTION_LIMIT = 1024 * 1024;

function requireValue(condition) {
  if (!condition) throw new Error('Invalid or unsupported SBraz Gamer patch');
}

class Reader {
  constructor(bytes) {
    this.bytes = bytes;
    this.position = 0;
  }

  byte() {
    requireValue(this.position < this.bytes.length);
    return this.bytes[this.position++];
  }

  take(size) {
    requireValue(this.position + size <= this.bytes.length);
    const start = this.position;
    this.position += size;
    return this.bytes.subarray(start, this.position);
  }

  integer() {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = this.byte();
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
    throw new Error('Invalid VCDIFF integer');
  }

  fixed(size) {
    let value = 0;
    while (size-- > 0) value = value * 256 + this.byte();
    return value;
  }

  get done() { return this.position === this.bytes.length; }
}

const probabilities = (length) => new Uint16Array(length).fill(1024);

class RangeDecoder extends Reader {
  constructor(bytes) {
    super(bytes);
    requireValue(this.byte() === 0);
    this.code = this.fixed(4);
    this.range = 0xffffffff;
  }

  normalize() {
    if (this.range < 0x1000000) {
      this.range *= 256;
      this.code = ((this.code << 8) | this.byte()) >>> 0;
    }
  }

  bit(model, index) {
    const probability = model[index];
    const split = (this.range >>> 11) * probability;
    let bit = 0;
    if (this.code < split) {
      this.range = split;
      model[index] += (2048 - probability) >>> 5;
    } else {
      this.range -= split;
      this.code -= split;
      model[index] -= probability >>> 5;
      bit = 1;
    }
    this.normalize();
    return bit;
  }

  tree(model, offset, bits, reverse = false) {
    let node = 1;
    let value = 0;
    for (let i = 0; i < bits; i++) {
      const bit = this.bit(model, offset + node);
      node = node * 2 + bit;
      value += bit << i;
    }
    return reverse ? value : node - (1 << bits);
  }

  direct(bits) {
    let value = 0;
    while (bits-- > 0) {
      this.range >>>= 1;
      const bit = Number(this.code >= this.range);
      this.code -= this.range * bit;
      value = value * 2 + bit;
      this.normalize();
    }
    return value;
  }
}

class LengthModel {
  choice = probabilities(2);
  low = probabilities(16 * 8);
  middle = probabilities(16 * 8);
  high = probabilities(256);

  read(coder, position) {
    if (!coder.bit(this.choice, 0)) return coder.tree(this.low, position * 8, 3);
    if (!coder.bit(this.choice, 1)) return 8 + coder.tree(this.middle, position * 8, 3);
    return 16 + coder.tree(this.high, 0, 8);
  }
}

// xdelta3 keeps one XZ/LZMA2 stream open for each VCDIFF section.
class SectionDecoder {
  history = new Uint8Array(SECTION_LIMIT);
  position = 0;
  started = false;

  reset(properties) {
    const lc = properties % 9;
    const lp = Math.floor(properties / 9) % 5;
    const pb = Math.floor(properties / 45);
    requireValue(lc + lp <= 4 && pb <= 4);
    this.lc = lc;
    this.literalMask = (1 << lp) - 1;
    this.positionMask = (1 << pb) - 1;
    this.state = 0;
    this.reps = [0, 0, 0, 0];
    this.literal = probabilities(0x300 << (lc + lp));
    this.match = probabilities(12 * 16);
    this.rep = probabilities(12);
    this.repGroup = Array.from({length: 3}, () => probabilities(12));
    this.repShort = probabilities(12 * 16);
    this.slots = probabilities(4 * 64);
    this.distances = probabilities(114);
    this.align = probabilities(16);
    this.matchLength = new LengthModel();
    this.repLength = new LengthModel();
  }

  decodeChunk(coder, end) {
    while (this.position < end) {
      const state = this.state;
      const posState = this.position & this.positionMask;
      const matchIndex = state * 16 + posState;
      if (!coder.bit(this.match, matchIndex)) {
        const previous = this.history[this.position - 1] ?? 0;
        const context = ((this.position & this.literalMask) << this.lc) + (previous >>> (8 - this.lc));
        const offset = context * 0x300;
        let node = 1;
        if (state >= 7) {
          requireValue(this.reps[0] < this.position);
          let match = this.history[this.position - this.reps[0] - 1];
          while (node < 256) {
            const expected = (match >>> 7) & 1;
            match <<= 1;
            const bit = coder.bit(this.literal, offset + ((1 + expected) << 8) + node);
            node = node * 2 + bit;
            if (bit !== expected) break;
          }
        }
        while (node < 256) node = node * 2 + coder.bit(this.literal, offset + node);
        this.history[this.position++] = node - 256;
        this.state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6;
        continue;
      }

      let length;
      if (coder.bit(this.rep, state)) {
        let repeat = 0;
        if (coder.bit(this.repGroup[0], state)) {
          repeat = coder.bit(this.repGroup[1], state) ? 2 + coder.bit(this.repGroup[2], state) : 1;
          this.reps.unshift(this.reps.splice(repeat, 1)[0]);
        }
        if (!repeat && !coder.bit(this.repShort, matchIndex)) {
          length = 1;
          this.state = state < 7 ? 9 : 11;
        } else {
          length = this.repLength.read(coder, posState) + 2;
          this.state = state < 7 ? 8 : 11;
        }
      } else {
        length = this.matchLength.read(coder, posState) + 2;
        this.state = state < 7 ? 7 : 10;
        const slot = coder.tree(this.slots, Math.min(length - 2, 3) * 64, 6);
        let distance = slot;
        if (slot >= 4) {
          const bits = (slot >>> 1) - 1;
          distance = (2 + (slot & 1)) * 2 ** bits;
          distance += slot < 14
            ? coder.tree(this.distances, distance - slot - 1, bits, true)
            : coder.direct(bits - 4) * 16 + coder.tree(this.align, 0, 4, true);
        }
        this.reps.pop();
        this.reps.unshift(distance);
      }

      const distance = this.reps[0] + 1;
      requireValue(distance <= this.position && distance <= this.dictionary && this.position + length <= end);
      for (let i = 0; i < length; i++, this.position++) {
        this.history[this.position] = this.history[this.position - distance];
      }
    }
  }

  read(bytes) {
    const stream = new Reader(bytes);
    const expectedSize = stream.integer();
    const start = this.position;
    requireValue(start + expectedSize <= this.history.length);
    if (!this.started) {
      const header = stream.take(12);
      requireValue(header.slice(0, 8).join(',') === '253,55,122,88,90,0,0,0');
      const block = new Reader(stream.take((stream.bytes[stream.position] + 1) * 4));
      block.byte();
      requireValue(block.byte() === 0 && block.byte() === 0x21 && block.byte() === 1);
      const property = block.byte();
      requireValue(property <= 22);
      this.dictionary = (2 + (property & 1)) * 2 ** ((property >>> 1) + 11);
    }

    while (!stream.done) {
      const control = stream.byte();
      requireValue(control >= 0x80 && (this.started ? control < 0xe0 : control >= 0xe0));
      const size = ((control & 31) << 16) + stream.fixed(2) + 1;
      const payloadSize = stream.fixed(2) + 1;
      if (control >= 0xc0) {
        this.properties = stream.byte();
        this.reset(this.properties);
      } else if (control >= 0xa0) {
        this.reset(this.properties);
      }
      requireValue(this.position + size <= start + expectedSize);
      this.decodeChunk(new RangeDecoder(stream.take(payloadSize)), this.position + size);
      this.started = true;
    }
    requireValue(this.position === start + expectedSize);
    return this.history.subarray(start, this.position);
  }
}

const codeTable = [[['run', 0]], ...Array.from({length: 18}, (_, size) => [['add', size]])];
for (let mode = 0; mode < 9; mode++) {
  codeTable.push([['copy', 0, mode]]);
  for (let size = 4; size <= 18; size++) codeTable.push([['copy', size, mode]]);
}
for (let mode = 0; mode < 9; mode++) {
  for (let add = 1; add <= 4; add++) {
    for (let copy = 4; copy <= (mode < 6 ? 6 : 4); copy++) {
      codeTable.push([['add', add], ['copy', copy, mode]]);
    }
  }
}
for (let mode = 0; mode < 9; mode++) codeTable.push([['copy', 4, mode], ['add', 1]]);

function decodeWindow(source, output, offset, windowSize, sections) {
  const [data, instructions, addresses] = sections.map((bytes) => new Reader(bytes));
  const near = new Uint32Array(4);
  const same = new Uint32Array(768);
  let index = 0;
  let next = 0;
  while (!instructions.done) {
    for (const [type, count, mode] of codeTable[instructions.byte()]) {
      const size = count || instructions.integer();
      requireValue(size > 0 && index + size <= windowSize);
      if (type === 'run') {
        output.fill(data.byte(), offset + index, offset + index + size);
      } else if (type === 'add') {
        output.set(data.take(size), offset + index);
      } else {
        const here = source.length + index;
        let address;
        if (mode === 0) address = addresses.integer();
        else if (mode === 1) address = here - addresses.integer();
        else if (mode < 6) address = near[mode - 2] + addresses.integer();
        else address = same[(mode - 6) * 256 + addresses.byte()];
        requireValue(address >= 0 && address < here);
        near[next] = address;
        next = (next + 1) % near.length;
        same[address % same.length] = address;
        const fromSource = Math.min(size, Math.max(source.length - address, 0));
        if (fromSource) output.set(source.subarray(address, address + fromSource), offset + index);
        for (let i = fromSource; i < size; i++) {
          output[offset + index + i] = output[offset + address + i - source.length];
        }
      }
      index += size;
    }
  }
  requireValue(index === windowSize && data.done && addresses.done);
}

export async function translateRom(rom, patch, inputSha) {
  requireValue(rom.length === ROM_SIZE && inputSha === TRANSLATION.source && patch.length <= SECTION_LIMIT);
  const file = new Reader(patch);
  requireValue(file.fixed(4) === 0xd6c3c400);
  const flags = file.byte();
  requireValue((flags & ~5) === 0);
  const compressed = Boolean(flags & 1);
  if (compressed) requireValue(file.byte() === 2);
  if (flags & 4) file.take(file.integer()); // Ignore the xdelta application header.
  const decoders = Array.from({length: 3}, () => new SectionDecoder());
  const output = new Uint8Array(ROM_SIZE);
  let offset = 0;
  while (!file.done) {
    const type = file.byte();
    requireValue(type === 1 || type === 5);
    const sourceSize = file.integer();
    const sourceOffset = file.integer();
    requireValue(sourceOffset + sourceSize <= rom.length);
    const delta = new Reader(file.take(file.integer()));
    const size = delta.integer();
    requireValue(size > 0 && offset + size <= output.length);
    const sectionFlags = delta.byte();
    requireValue(sectionFlags <= (compressed ? 7 : 0));
    const lengths = [delta.integer(), delta.integer(), delta.integer()];
    if (type & 4) delta.take(4); // The complete output is verified against the reference SHA-1 below.
    const sections = lengths.map((length, i) => {
      const bytes = delta.take(length);
      return sectionFlags & (1 << i) ? decoders[i].read(bytes) : bytes;
    });
    requireValue(delta.done);
    decodeWindow(rom.subarray(sourceOffset, sourceOffset + sourceSize), output, offset, size, sections);
    offset += size;
  }

  requireValue(offset === output.length && await sha1(output) === TRANSLATION.target);
  return output;
}
