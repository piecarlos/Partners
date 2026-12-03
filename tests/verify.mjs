import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DEFAULT_PATCH, PATCHES, crc32, hashRom, inspectRom, sha1, transformRom } from '../patcher.js';

import { translateRom } from '../translation.js';

const { blocks } = PATCHES[DEFAULT_PATCH];
const encoder = new TextEncoder();

function fixture({ start = 0x500, listed = start, code = 'ARMP' } = {}) {
  const rom = new Uint8Array(0x4000);
  const view = new DataView(rom.buffer);
  rom.set(encoder.encode('MARIO&LUIGI2' + code));
  for (const [offset, value] of [[0x48, 0x200], [0x4c, 8], [0x50, 0x240], [0x54, 32], [0x200, listed], [0x204, listed + 0x800]]) {
    view.setUint32(offset, value, true);
  }
  for (const block of blocks) {
    const offset = start + block.relative;
    if (block.prefix) rom.set(block.prefix, offset - block.prefix.length);
    rom.set(block.original, offset);
    if (block.suffix) rom.set(block.suffix, offset + block.original.length);
  }
  return rom;
}

function verifyEdits(original, patched, offsets) {
  assert.equal(patched.length, original.length);
  let end = 0;
  for (const [index, offset] of offsets.entries()) {
    assert.ok(original.subarray(end, offset).every((byte, i) => byte === patched[end + i]));
    const block = blocks[index];
    end = offset + block.patched.length;
    assert.deepEqual(patched.subarray(offset, end), block.patched);
  }
  assert.ok(original.subarray(end).every((byte, i) => byte === patched[end + i]));
}

const original = fixture();
const initial = inspectRom(original);
assert.equal(initial.state, 'original');
assert.equal(initial.method, 'overlay');
assert.deepEqual(initial.offsets, [0x854, 0xb0c]);
const patched = transformRom(original, 'apply');
assert.deepEqual(original, fixture());
verifyEdits(original, patched, initial.offsets);
assert.equal(inspectRom(patched).state, 'patched');
assert.deepEqual(transformRom(patched, 'revert'), original);
assert.throws(() => transformRom(patched, 'apply'));
assert.throws(() => transformRom(original, 'revert'));

const moved = fixture({ start: 0x1500, listed: 0x900, code: 'ARME' });
assert.equal(inspectRom(moved).method, 'scan');
assert.equal(inspectRom(moved).warning, true);
verifyEdits(moved, transformRom(moved, 'apply'), [0x1854, 0x1b0c]);

const relocatedFat = fixture({ start: 0x1500 });
relocatedFat.copyWithin(0x2a0, 0x200, 0x208);
new DataView(relocatedFat.buffer).setUint32(0x48, 0x2a0, true);
assert.equal(inspectRom(relocatedFat).method, 'overlay');

const looseWord = fixture();
looseWord.set(blocks[0].original, 0x2700);
assert.equal(inspectRom(looseWord).state, 'original');

for (const [reason, modify] of [
  ['ambiguous', (rom) => rom.set(blocks[1].original, 0x2700)],
  ['ambiguous', (rom) => rom.set(blocks[1].patched, 0x2700)],
  ['mixed', (rom) => rom.set(blocks[0].patched, initial.offsets[0])],
  ['missing', (rom) => rom.fill(0, initial.offsets[0], initial.offsets[0] + blocks[0].original.length)],
  ['layout', (rom) => {
    rom.fill(0, initial.offsets[1], initial.offsets[1] + blocks[1].original.length);
    rom.set(blocks[1].original, 0x2700);
  }],
]) {
  const rom = fixture();
  modify(rom);
  assert.equal(inspectRom(rom).reason, reason);
  assert.throws(() => transformRom(rom, 'apply'));
  assert.throws(() => transformRom(rom, 'revert'));
}
assert.equal(inspectRom(new Uint8Array(40)).reason, 'header');

assert.equal(crc32(encoder.encode('123456789')), 'CBF43926');
for (const length of [0, 3, 55, 56, 63, 64, 65, 128, 300]) {
  const bytes = Uint8Array.from({ length }, (_, i) => (i * 17) & 0xff);
  const expected = createHash('sha1').update(bytes).digest('hex');
  assert.equal(await sha1(bytes), expected);
  assert.equal(await sha1(bytes, null), expected);
}
console.log('Synthetic checks passed: patch, revert, relocation, variants, unsafe inputs and hashes.');

const targets = {
  '--eur': {
    input: { crc32: '3184FBC4', sha1: 'ba4ec2f99b4f2e0047601552bccf00aa73e28701' },
    output: { crc32: '320CBE45', sha1: '7522d68e70f2a0470ecc23526b6c87d1575deaba' },
  },
  '--pt-br': {
    input: { crc32: 'F4478EBD', sha1: 'ef0f5aee5718490eb039cf8d7470049f9fce008b' },
    output: { crc32: 'F7CFCB3C', sha1: 'a1954a5aa67a07ee96d12e984ba1ddd4082c43a1' },
  },
};

const args = process.argv.slice(2);
let eur;
let translationPath;
for (let i = 0; i < args.length; i += 2) {
  const kind = args[i];
  const path = args[i + 1];
  if (kind === '--translation' && path) {
    translationPath = path;
    continue;
  }
  if (!Object.hasOwn(targets, kind) || !path) {
    throw new Error('Usage: node tests/verify.mjs [--eur <rom.nds>] [--pt-br <rom.nds>] [--translation <patch.xdelta>]');
  }
  const input = new Uint8Array(await readFile(path));
  const before = await hashRom(input);
  assert.deepEqual(before, targets[kind].input);
  if (kind === '--eur') eur = input;
  const check = inspectRom(input);
  assert.equal(check.state, 'original');
  const output = transformRom(input, 'apply');
  verifyEdits(input, output, check.offsets);
  const after = await hashRom(output);
  assert.deepEqual(after, targets[kind].output);
  assert.equal(inspectRom(output).state, 'patched');
  const restored = transformRom(output, 'revert');
  assert.ok(restored.every((byte, index) => byte === input[index]), 'Round trip must restore every byte');
  assert.deepEqual(await hashRom(restored), before);
  console.log(kind + ': ' + before.crc32 + ' / ' + before.sha1 + ' -> ' + after.crc32 + ' / ' + after.sha1 + ' -> restored byte for byte');
}

if (translationPath) {
  assert.ok(eur, '--translation requires --eur');
  const patch = await readFile(translationPath);
  const verifiedSource = targets['--eur'].input.sha1;
  const translated = await translateRom(eur, patch, verifiedSource);
  assert.deepEqual(await hashRom(translated), targets['--pt-br'].input);
  assert.deepEqual(await hashRom(transformRom(translated, 'apply')), targets['--pt-br'].output);
  await assert.rejects(translateRom(eur, patch.subarray(0, patch.length - 1), verifiedSource));
  await assert.rejects(translateRom(eur, patch, targets['--pt-br'].input.sha1));
  console.log('SBraz Gamer translation: source verified, combined output matches, truncated patch and wrong source rejected.');
}