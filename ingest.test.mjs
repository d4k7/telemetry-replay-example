import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ingest } from './ingest.mjs';

const fixture = await readFile(new URL('./fixtures/bench-probe.txt', import.meta.url));
const inputs = [fixture, Buffer.from(fixture.toString('ascii').replaceAll('\n', '\r\n'))];
const expected = [
  { type: 'observation', sequence: 1, temperature: { status: 'valid', celsius: 21.5 } },
  { type: 'observation', sequence: 2, temperature: { status: 'unavailable' } },
  { type: 'observation', sequence: 3, temperature: { status: 'invalid' } },
  { type: 'rejected', reason: 'malformed' },
  { type: 'observation', sequence: 4, temperature: { status: 'valid', celsius: 19 } },
  { type: 'rejected', reason: 'incomplete' },
];

test('replay produces the same ordered events at every two-chunk boundary', async () => {
  for (const bytes of inputs) {
    for (let offset = 0; offset <= bytes.length; offset++) {
      assert.deepEqual(await Array.fromAsync(ingest([
        bytes.subarray(0, offset), bytes.subarray(offset),
      ])), expected, `byte boundary ${offset}`);
    }
  }
});

test('recovers after an oversized line with one byte per chunk', async () => {
  const bytes = Buffer.from(`${'x'.repeat(129)}\nENV1,1,21.5\n`);
  const chunks = Array.from(bytes, (byte) => Uint8Array.of(byte));
  assert.deepEqual(await Array.fromAsync(ingest(chunks)), [
    { type: 'rejected', reason: 'oversized' },
    expected[0],
  ]);
});

test('rejects non-ASCII frames and unsafe sequence identifiers', async () => {
  const bytes = Buffer.concat([
    Buffer.from('ENV1,9007199254740992,20\nENV1,1,'),
    Buffer.of(177),
    Buffer.from('\n'),
  ]);
  assert.deepEqual(await Array.fromAsync(ingest([bytes])), [
    { type: 'rejected', reason: 'malformed' },
    { type: 'rejected', reason: 'malformed' },
  ]);
});

test('a streaming byte source produces the same events one byte at a time', async () => {
  async function* stream() {
    for (const byte of fixture) {
      yield Uint8Array.of(byte);
    }
  }

  assert.deepEqual(await Array.fromAsync(ingest(stream())), expected);
});
