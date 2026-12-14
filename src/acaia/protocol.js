// -----------------------------------------------------------------------------
// Acaia BLE protocol (Lunar, Pearl, Pyxis...): frame encoding and decoding.
//
// Pure functions, no I/O: the bytes come from, and go to, a link (see
// src/acaia/ble.js). The layout follows the open-source `aioacaia` library
// that Home Assistant uses. It was NOT checked against a physical scale: when
// a firmware behaves differently, this is the only file to adjust.
//
// Frame: 0xEF 0xDD | type | payload | checksum (2 bytes: the sum of the
// payload bytes at even indexes, then at odd indexes, each modulo 256).
// Inbound, payload[0] holds the payload length, which delimits the frame.
// -----------------------------------------------------------------------------

export const HEADER = [0xef, 0xdd];

export const MESSAGE = { SETTINGS: 8, TIMER_COMMAND: 13, EVENT: 12, TARE: 4, IDENT: 11 };
export const EVENT = { WEIGHT: 5, TIMER: 7 };

// Bytes the scale expects first: identification, then the event subscription.
const IDENT_PAYLOAD = [
  0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x30, 0x31, 0x32, 0x33, 0x34,
];
const NOTIFICATION_REQUEST = [9, 0, 1, 1, 2, 2, 5, 3, 4];

export function encode(type, payload) {
  let even = 0;
  let odd = 0;
  payload.forEach((byte, index) => {
    if (index % 2 === 0) even += byte;
    else odd += byte;
  });
  return Buffer.from([...HEADER, type, ...payload, even & 0xff, odd & 0xff]);
}

export const commands = {
  ident: () => encode(MESSAGE.IDENT, IDENT_PAYLOAD),
  subscribe: () => encode(MESSAGE.EVENT, NOTIFICATION_REQUEST),
  heartbeat: () => encode(MESSAGE.SETTINGS, [2, 0]),
  tare: () => encode(MESSAGE.TARE, new Array(20).fill(0)),
  startTimer: () => encode(MESSAGE.TIMER_COMMAND, [0, 0]),
  stopTimer: () => encode(MESSAGE.TIMER_COMMAND, [0, 2]),
  resetTimer: () => encode(MESSAGE.TIMER_COMMAND, [0, 1]),
};

/**
 * Weight in grams, from the data of a weight event. The scale sends an
 * integer and the number of decimals; a flag marks a negative value.
 */
export function decodeWeight(data) {
  if (data.length < 6) return undefined;
  let grams = ((data[1] << 8) | data[0]) / 10 ** data[4];
  if (data[5] & 0x02) grams = -grams;
  return Math.round(grams * 100) / 100;
}

/** Elapsed time in seconds, from the data of a timer event. */
export function decodeTimer(data) {
  if (data.length < 3) return undefined;
  return Math.round((data[0] * 60 + data[1] + data[2] / 10) * 10) / 10;
}

/** Battery percentage, from the data of a settings message. */
export function decodeBattery(data) {
  if (data.length < 2) return undefined;
  return Math.min(100, data[1] & 0x7f);
}

/**
 * Incremental frame parser: feed it the notifications as they arrive (a frame
 * can be split or glued), it returns the decoded readings.
 * Each reading is `{ weight }`, `{ timer }` or `{ battery }`.
 */
export function createParser() {
  let buffer = Buffer.alloc(0);
  return function feed(chunk) {
    buffer = Buffer.concat([buffer, chunk]);
    const readings = [];
    for (;;) {
      const start = buffer.findIndex(
        (byte, i) => byte === HEADER[0] && buffer[i + 1] === HEADER[1],
      );
      if (start < 0) {
        // Keep a trailing 0xEF: its 0xDD may come with the next chunk.
        buffer = buffer.at(-1) === HEADER[0] ? buffer.subarray(-1) : Buffer.alloc(0);
        return readings;
      }
      buffer = buffer.subarray(start);
      if (buffer.length < 4) return readings;
      const length = buffer[3];
      const total = length + 5;
      if (length < 1 || length > 64) {
        // Not a real header: skip it and look for the next one.
        buffer = buffer.subarray(2);
        continue;
      }
      if (buffer.length < total) return readings;
      const type = buffer[2];
      const payload = buffer.subarray(3, 3 + length);
      buffer = buffer.subarray(total);
      const reading = decodeMessage(type, payload);
      if (reading) readings.push(reading);
    }
  };
}

function decodeMessage(type, payload) {
  if (type === MESSAGE.SETTINGS) {
    const battery = decodeBattery(payload.subarray(1));
    return battery === undefined ? undefined : { battery };
  }
  if (type !== MESSAGE.EVENT) return undefined;
  const data = payload.subarray(2);
  if (payload[1] === EVENT.WEIGHT) {
    const weight = decodeWeight(data);
    return weight === undefined ? undefined : { weight };
  }
  if (payload[1] === EVENT.TIMER) {
    const timer = decodeTimer(data);
    return timer === undefined ? undefined : { timer };
  }
  return undefined;
}
