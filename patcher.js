const hex = (value) => Uint8Array.from(value.trim().split(/\s+/), (byte) => parseInt(byte, 16));

export const PATCHES = Object.freeze({
  'mlpit-eur-autoclean': {
    gameTitle: 'MARIO&LUIGI2',
    gameCode: 'ARMP',
    overlayId: 0,
    blocks: [
      {
        relative: 0x354,
        prefix: hex('80 e2 05 90 80 e0'),
        suffix: hex('39 4a ff eb 09 00'),
        original: hex('07 80 d3 e5'),
        patched: hex('01 8c a0 e3'),
      },
      {
        relative: 0x60c,
        original: hex(`
          01 1e a0 e1 a1 1f b0 e1 1c 01 00 1a 68 12 9b e5
          01 1e a0 e1 a1 1e a0 e1 02 00 51 e3 13 00 00 1a
          68 12 9b e5 81 19 a0 e1 c1 1b a0 e1 04 10 c0 e5
          68 12 9b e5 98 03 9b e5 01 15 a0 e1 c1 1b a0 e1
          05 10 c0 e5 68 12 9b e5 98 03 9b e5 81 19 a0 e1
          c1 1b a0 e1 02 10 c0 e5 68 12 9b e5 98 03 9b e5
          01 15 a0 e1 c1 1b a0 e1 03 10 c0 e5 10 00 00 ea
          03 00 51 e3 0e 00 00 1a
        `),
        patched: hex(`
          08 00 11 e3 1d 01 00 1a 09 20 d0 e5 c0 00 52 e3
          13 00 00 0a bc 20 90 e5 10 20 82 e2 02 38 80 e2
          ec 30 83 e2 03 49 a0 e3 00 50 a0 e3 00 60 d2 e5
          1f 60 06 e2 01 60 c2 e4 01 50 c3 e4 01 40 54 e2
          f9 ff ff 1a 06 50 c0 e5 07 50 c0 e5 08 50 c0 e5
          c0 20 a0 e3 09 20 c0 e5 08 10 81 e3 b0 10 c0 e1
          06 01 00 ea 02 08 a0 e3 ec 00 80 e2 68 50 a0 e3
          00 60 a0 e3 ec 00 00 ea
        `),
      },
    ],
  },
});

export const DEFAULT_PATCH = 'mlpit-eur-autoclean';

function readHeader(rom) {
  if (rom.length < 0x200) return null;
  const title = String.fromCharCode(...rom.subarray(0, 12)).replace(/\0+$/, '').trimEnd();
  const gameCode = String.fromCharCode(...rom.subarray(12, 16));
  return /^[\x20-\x7e]+$/.test(title) && /^[A-Z0-9]{4}$/.test(gameCode)
    ? { title, gameCode }
    : null;
}

function findOverlay(rom, overlayId) {
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const fat = view.getUint32(0x48, true);
  const fatSize = view.getUint32(0x4c, true);
  const table = view.getUint32(0x50, true);
  const tableSize = view.getUint32(0x54, true);
  if (fat < 0x200 || fat + fatSize > rom.length || fatSize % 8 ||
      table < 0x200 || table + tableSize > rom.length || tableSize % 32) return null;

  for (let offset = table; offset < table + tableSize; offset += 32) {
    if (view.getUint32(offset, true) !== overlayId) continue;
    const fileId = view.getUint32(offset + 24, true);
    if (fileId * 8 + 8 > fatSize) return null;
    const start = view.getUint32(fat + fileId * 8, true);
    const end = view.getUint32(fat + fileId * 8 + 4, true);
    return start >= 0x200 && end > start && end <= rom.length ? { start, end } : null;
  }
  return null;
}

function matches(rom, signature, offset) {
  if (offset < 0 || offset + signature.length > rom.length) return false;
  return signature.every((byte, index) => rom[offset + index] === byte);
}

function locate(rom, signature, expected) {
  const found = matches(rom, signature, expected) ? [expected] : [];
  // The preferred location still needs a whole-file uniqueness check.
  for (let offset = rom.indexOf(signature[0]); offset !== -1; offset = rom.indexOf(signature[0], offset + 1)) {
    if (offset === expected || !matches(rom, signature, offset)) continue;
    found.push(offset);
    if (found.length === 2) break;
  }
  return found;
}

export function inspectRom(rom, patchId = DEFAULT_PATCH) {
  const patch = Object.hasOwn(PATCHES, patchId) ? PATCHES[patchId] : null;
  if (!patch) throw new RangeError('Unknown patch');
  const header = readHeader(rom);
  if (!header) return { state: 'incompatible', reason: 'header', header: null };

  const overlay = findOverlay(rom, patch.overlayId);
  const warning = header.gameCode !== patch.gameCode || header.title !== patch.gameTitle;
  const common = { header, warning, overlay };
  const signatures = patch.blocks.map((block) => {
    const before = block.prefix ?? [];
    const after = block.suffix ?? [];
    const preferred = overlay && overlay.start + block.relative + block.original.length + after.length <= overlay.end
      ? overlay.start + block.relative - before.length
      : -1;
    const find = (bytes) => locate(rom, Uint8Array.of(...before, ...bytes, ...after), preferred)
      .map((offset) => offset + before.length);
    return { original: find(block.original), patched: find(block.patched) };
  });

  if (signatures.some(({ original, patched }) => original.length + patched.length > 1)) {
    return { ...common, state: 'incompatible', reason: 'ambiguous' };
  }
  const state = ['original', 'patched'].find((kind) => signatures.every((block) => block[kind].length === 1));
  if (!state) {
    const mixed = signatures.every(({ original, patched }) => original.length + patched.length === 1);
    return { ...common, state: 'incompatible', reason: mixed ? 'mixed' : 'missing' };
  }
  const offsets = signatures.map((block) => block[state][0]);
  const origin = offsets[0] - patch.blocks[0].relative;
  if (!offsets.every((offset, index) => offset === origin + patch.blocks[index].relative)) {
    return { ...common, state: 'incompatible', reason: 'layout' };
  }
  return {
    ...common, state, offsets, method: origin === overlay?.start ? 'overlay' : 'scan',
  };
}

export function transformRom(rom, operation, patchId = DEFAULT_PATCH) {
  if (operation !== 'apply' && operation !== 'revert') throw new RangeError('Unknown operation');
  const inspection = inspectRom(rom, patchId);
  const expected = operation === 'apply' ? 'original' : 'patched';
  if (inspection.state !== expected) throw new Error('ROM does not match the requested operation');
  const output = new Uint8Array(rom);
  const target = operation === 'apply' ? 'patched' : 'original';
  PATCHES[patchId].blocks.forEach((block, index) => output.set(block[target], inspection.offsets[index]));
  return output;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value;
});

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 0xff];
  return ((crc ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function sha1Fallback(bytes) {
  const rotate = (word, bits) => (word << bits) | (word >>> (32 - bits));
  const state = Uint32Array.of(0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0);
  const words = new Uint32Array(80);
  const full = bytes.length - bytes.length % 64;
  const tail = new Uint8Array(bytes.length - full < 56 ? 64 : 128);
  tail.set(bytes.subarray(full));
  tail[bytes.length - full] = 0x80;
  new DataView(tail.buffer).setBigUint64(tail.length - 8, BigInt(bytes.length) * 8n);
  const views = [
    new DataView(bytes.buffer, bytes.byteOffset, full),
    new DataView(tail.buffer),
  ];

  for (const view of views) {
    for (let offset = 0; offset < view.byteLength; offset += 64) {
      for (let i = 0; i < 16; i++) words[i] = view.getUint32(offset + i * 4);
      for (let i = 16; i < 80; i++) words[i] = rotate(words[i - 3] ^ words[i - 8] ^ words[i - 14] ^ words[i - 16], 1);
      let [a, b, c, d, e] = state;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const next = (rotate(a, 5) + f + e + k + words[i]) | 0;
        e = d; d = c; c = rotate(b, 30); b = a; a = next;
      }
      state[0] += a; state[1] += b; state[2] += c; state[3] += d; state[4] += e;
    }
  }

  return Array.from(state, (word) => word.toString(16).padStart(8, '0')).join('');
}

export async function sha1(bytes, subtle = globalThis.crypto?.subtle) {
  if (!subtle) return sha1Fallback(bytes);
  const digest = new Uint8Array(await subtle.digest('SHA-1', bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function hashRom(rom) {
  return { crc32: crc32(rom), sha1: await sha1(rom) };
}
