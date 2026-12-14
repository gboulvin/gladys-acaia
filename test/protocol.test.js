import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  commands,
  createParser,
  decodeBattery,
  decodeTimer,
  decodeWeight,
  encode,
} from '../src/acaia/protocol.js';

// Build an inbound frame: header, type, payload (length first), checksums.
const frame = (type, body) => {
  const payload = [body.length + 1, ...body];
  const sums = [0, 0];
  payload.forEach((b, i) => (sums[i % 2] += b));
  return Buffer.from([0xef, 0xdd, type, ...payload, sums[0] & 0xff, sums[1] & 0xff]);
};
const weightFrame = (tenths, { negative = false } = {}) =>
  frame(12, [5, tenths & 0xff, tenths >> 8, 0, 0, 1, negative ? 2 : 0]);

test('encode adds the header and the two checksums', () => {
  const out = encode(4, [1, 2, 3]);
  assert.deepEqual([...out], [0xef, 0xdd, 4, 1, 2, 3, 4, 2]);
});

test('every command is a framed buffer', () => {
  for (const build of Object.values(commands)) {
    const out = build();
    assert.equal(out[0], 0xef);
    assert.equal(out[1], 0xdd);
  }
});

test('decodeWeight applies the decimals and the sign', () => {
  assert.equal(decodeWeight([0xd2, 0x04, 0, 0, 1, 0]), 123.4);
  assert.equal(decodeWeight([0xd2, 0x04, 0, 0, 1, 2]), -123.4);
  assert.equal(decodeWeight([1]), undefined);
});

test('decodeTimer and decodeBattery', () => {
  assert.equal(decodeTimer([1, 5, 3]), 65.3);
  assert.equal(decodeBattery([0, 0xd7]), 87);
  assert.equal(decodeBattery([0]), undefined);
});

test('the parser decodes weight, timer and battery frames', () => {
  const feed = createParser();
  const out = [
    ...feed(weightFrame(1234)),
    ...feed(frame(12, [7, 1, 5, 3])),
    ...feed(frame(8, [87 | 0x80, 87])),
  ];
  assert.equal(out[0].weight, 123.4);
  assert.equal(out[1].timer, 65.3);
  assert.equal(out[2].battery, 87);
});

test('the parser reassembles a split frame and skips noise', () => {
  const feed = createParser();
  const whole = Buffer.concat([Buffer.from([1, 2, 3]), weightFrame(500)]);
  assert.deepEqual(feed(whole.subarray(0, 6)), []);
  assert.deepEqual(feed(whole.subarray(6)), [{ weight: 50 }]);
});

test('the parser handles two glued frames and ignores unknown events', () => {
  const feed = createParser();
  const out = feed(Buffer.concat([weightFrame(10), frame(12, [9, 0, 0, 0]), weightFrame(20)]));
  assert.deepEqual(out, [{ weight: 1 }, { weight: 2 }]);
});
