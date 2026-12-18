import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

import { distanceForLux, luxAtDistance } from '../src/photometry.js';
import { minimumAreaForDrop, voltageDrop } from '../src/voltage_drop.js';

test('throw-distance example', () => {
  assert.ok(Math.abs(distanceForLux(12000, 5) - 49) < 0.05);
});

test('cosine correction on an angled surface', () => {
  assert.ok(Math.abs(luxAtDistance(1000, 10, 60) - 5) < 1e-9);
});

test('12 V and 24 V examples', () => {
  const low = voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 });
  const high = voltageDrop({ voltage: 24, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 });
  assert.ok(Math.abs(low.voltageDropV - 0.264342) < 1e-5);
  assert.ok(Math.abs(low.voltageDropPercent - 2.20285) < 0.0001);
  assert.ok(Math.abs(high.voltageDropPercent - 0.55071) < 0.0001);
});

test('minimum conductor area inverts the selected drop', () => {
  const limit = 2.5;
  const area = minimumAreaForDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: limit });
  const result = voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: area });
  assert.ok(Math.abs(result.voltageDropPercent - limit) < 1e-9);
});

test('invalid inputs and invalid materials are rejected', () => {
  assert.throws(() => distanceForLux(12000, 0), /positive/);
  assert.throws(() => voltageDrop({ voltage: 12, currentA: 3, oneWayLengthM: 5, areaMm2: 2.5, material: 'copper-alloy' }), /Unsupported material/);
});

test('packaged browser script parses without running and has no input submission', () => {
  const path = new URL('../examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/assets/engineering-tools.js', import.meta.url);
  const source = readFileSync(path, 'utf8');
  assert.doesNotThrow(() => new Script(source, { filename: 'engineering-tools.js' }));
  assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|navigator\.sendBeacon/);
});
