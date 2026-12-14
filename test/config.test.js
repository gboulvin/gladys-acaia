import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the address and coerces the threshold', () => {
  const config = normalizeConfig({ address: ' AA:BB ', battery_low_threshold: '20' });
  assert.equal(config.address, 'AA:BB');
  assert.equal(config.battery_low_threshold, 20);
});

test('normalizeConfig falls back to the default for a non-numeric threshold', () => {
  assert.equal(
    normalizeConfig({ battery_low_threshold: 'abc' }).battery_low_threshold,
    DEFAULT_CONFIG.battery_low_threshold,
  );
});
