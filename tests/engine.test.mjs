// Tests for the dependency-free UMD calculator engine (src/engine.js).
// Run with: node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import * as legacyPhotometry from '../src/photometry.js';
import * as legacyVoltage from '../src/voltage_drop.js';

const require = createRequire(import.meta.url);
const ENGINE_PATH = fileURLToPath(new URL('../src/engine.js', import.meta.url));
const SOURCE = readFileSync(ENGINE_PATH, 'utf8');
const DXZCalc = require('../src/engine.js');

const { photometry, beam, electrical, lightBar, excavator } = DXZCalc;

function assertClose(actual, expected, tolerance = 1e-9, message) {
  const scale = Math.max(1, Math.abs(expected));
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance * scale,
    message ?? `expected ${actual} to be within ${tolerance * scale} of ${expected}`,
  );
}

function assertFiniteDeep(value, path = 'result') {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${path} must be finite, got ${value}`);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => assertFiniteDeep(item, `${path}[${index}]`));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) assertFiniteDeep(item, `${path}.${key}`);
  }
}

const NON_NUMBERS = [undefined, null, '12', true, 12n, [], {}, () => 12];
const BAD_POSITIVE = [0, -0, -1, -0.0001, NaN, Infinity, -Infinity, ...NON_NUMBERS];

// ---------------------------------------------------------------------------
// Module shape, packaging and loading
// ---------------------------------------------------------------------------

test('module exposes version 1.1.0 and the agreed namespaces', () => {
  assert.equal(DXZCalc.version, '1.1.0');
  assert.deepEqual(Object.keys(DXZCalc), [
    'version', 'photometry', 'beam', 'electrical', 'lightBar', 'excavator',
    'luxAtDistance', 'distanceForLux', 'luxToIntensity', 'averageCandelaFromLumens',
    'beamAngleFromWidth', 'widthFromBeamAngle', 'beamSpread', 'beamGeometry',
    'voltageDrop', 'minimumAreaForDrop', 'resistivityAtTemperature', 'ampDraw',
    'currentFromResistance', 'resistanceCurrent', 'wattsFromAmps',
    'lightBarPower', 'excavatorLighting',
  ]);
  assert.deepEqual(Object.keys(photometry), ['luxAtDistance', 'distanceForLux', 'luxToIntensity', 'averageCandelaFromLumens']);
  assert.deepEqual(Object.keys(beam), ['beamAngleFromWidth', 'widthFromBeamAngle', 'beamSpread', 'beamGeometry', 'averageCandelaFromLumens']);
  assert.deepEqual(Object.keys(electrical), ['ampDraw', 'currentFromResistance', 'resistanceCurrent', 'wattsFromAmps', 'voltageDrop', 'minimumAreaForDrop', 'resistivityAtTemperature']);
  assert.deepEqual(Object.keys(lightBar), ['lightBarPower']);
  assert.deepEqual(Object.keys(excavator), ['excavatorLighting']);
  for (const key of ['photometry', 'beam', 'electrical', 'lightBar', 'excavator']) {
    assert.equal(typeof DXZCalc[key], 'object');
    for (const fn of Object.values(DXZCalc[key])) assert.equal(typeof fn, 'function', `${key} members are functions`);
  }
  for (const key of Object.keys(DXZCalc)) {
    if (key === 'version' || key in { photometry: 1, beam: 1, electrical: 1, lightBar: 1, excavator: 1 }) continue;
    assert.equal(typeof DXZCalc[key], 'function', `${key} is a flat function alias`);
  }
});

test('every public function is also a flat alias with the same reference', () => {
  assert.equal(DXZCalc.luxAtDistance, photometry.luxAtDistance);
  assert.equal(DXZCalc.distanceForLux, photometry.distanceForLux);
  assert.equal(DXZCalc.luxToIntensity, photometry.luxToIntensity);
  assert.equal(DXZCalc.averageCandelaFromLumens, photometry.averageCandelaFromLumens);
  assert.equal(DXZCalc.beamAngleFromWidth, beam.beamAngleFromWidth);
  assert.equal(DXZCalc.widthFromBeamAngle, beam.widthFromBeamAngle);
  assert.equal(DXZCalc.beamSpread, beam.beamSpread);
  assert.equal(DXZCalc.beamGeometry, beam.beamSpread);
  assert.equal(beam.beamGeometry, beam.beamSpread);
  assert.equal(DXZCalc.voltageDrop, electrical.voltageDrop);
  assert.equal(DXZCalc.minimumAreaForDrop, electrical.minimumAreaForDrop);
  assert.equal(DXZCalc.resistivityAtTemperature, electrical.resistivityAtTemperature);
  assert.equal(DXZCalc.ampDraw, electrical.ampDraw);
  assert.equal(DXZCalc.currentFromResistance, electrical.currentFromResistance);
  assert.equal(DXZCalc.resistanceCurrent, electrical.currentFromResistance);
  assert.equal(electrical.resistanceCurrent, electrical.currentFromResistance);
  assert.equal(DXZCalc.wattsFromAmps, electrical.wattsFromAmps);
  assert.equal(DXZCalc.lightBarPower, lightBar.lightBarPower);
  assert.equal(DXZCalc.excavatorLighting, excavator.excavatorLighting);
  assert.equal(beam.averageCandelaFromLumens, photometry.averageCandelaFromLumens);
});

test('exported namespaces are frozen', () => {
  assert.ok(Object.isFrozen(DXZCalc));
  for (const namespace of [photometry, beam, electrical, lightBar, excavator]) {
    assert.ok(Object.isFrozen(namespace));
  }
});

test('plain browser script exposes window.DXZCalc and the bare global', () => {
  const sandbox = { window: {} };
  vm.runInNewContext(SOURCE, sandbox, { filename: 'engine.js' });
  assert.ok(sandbox.window.DXZCalc, 'window.DXZCalc is defined');
  assert.equal(sandbox.window.DXZCalc, sandbox.DXZCalc, 'window and globalThis share one API object');
  assert.equal(sandbox.window.DXZCalc.version, '1.1.0');
  assert.equal(typeof sandbox.window.DXZCalc.excavatorLighting, 'function');
  assert.equal(sandbox.window.DXZCalc.lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20 }).totalPowerW, 100);
  assertClose(sandbox.window.DXZCalc.electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 }).voltageDropV, 0.2643466666666667, 1e-12);
  assert.equal(typeof sandbox.window.DXZCalc.excavator.excavatorLighting, 'function');
});

test('browser global is also set on an existing window in a context with no module system', () => {
  // A browser-like sandbox where window IS the global object.
  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox, { filename: 'engine.js' });
  assert.ok(sandbox.DXZCalc);
  assert.equal(sandbox.window.DXZCalc, sandbox.DXZCalc);
  const result = sandbox.DXZCalc.excavator.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24 });
  assert.equal(result.lampsRequired, 3);
});

test('AMD loaders receive the API through define([], factory)', () => {
  let amdApi = null;
  function define(dependencies, factory) {
    assert.deepEqual(Array.from(dependencies), []);
    amdApi = factory();
  }
  define.amd = {};
  vm.runInNewContext(SOURCE, { define });
  assert.ok(amdApi);
  assert.equal(amdApi.version, '1.1.0');
  assert.equal(amdApi.electrical.wattsFromAmps(10, 24), 240);
});

test('source stays offline, dependency-free and free of dynamic code execution', () => {
  // Scan executable code, excluding doc comments that mention usage examples.
  const code = SOURCE.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/);
  assert.doesNotMatch(code, /\beval\s*\(|new\s+Function\b|(?<![\w.])Function\s*\(/);
  assert.doesNotMatch(code, /\brequire\s*\(\s*['"]|\bfrom\s+['"]|\bimport\s*\(/);
  assert.doesNotMatch(code, /\bdocument\.|localStorage|sessionStorage|navigator\./);
  assert.doesNotMatch(code, /process\.env|child_process|\bimportScripts\s*\(|\bWorker\s*\(/);
  // No remote resources are referenced anywhere, not even in comments.
  assert.equal((SOURCE.match(/https?:\/\//g) ?? []).length, 0);
  // The only require is the CommonJS export guard? None: the UMD wrapper only reads `module`.
  assert.doesNotMatch(code, /\brequire\s*\(/);
});

test('results are plain JSON-serialisable data', () => {
  const results = [
    electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 }),
    electrical.ampDraw(46, 12),
    electrical.ampDraw({ voltage: 12, resistanceOhm: 6 }),
    beam.beamSpread(10, 60),
    lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20 }),
    excavator.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, beamAngleDeg: 60, mountingHeightM: 6 }),
  ];
  for (const result of results) {
    const roundTrip = JSON.parse(JSON.stringify(result));
    assert.deepEqual(roundTrip, result);
  }
});

// ---------------------------------------------------------------------------
// Photometry
// ---------------------------------------------------------------------------

test('luxAtDistance applies inverse-square and cosine correction', () => {
  assertClose(photometry.luxAtDistance(632275.44, 10), 6322.7544, 1e-12);
  assert.equal(photometry.luxAtDistance(1000, 10), 10);
  assertClose(photometry.luxAtDistance(1000, 10, 0), 10, 1e-15);
  assertClose(photometry.luxAtDistance(1000, 10, 60), 5, 1e-12);
  assertClose(photometry.luxAtDistance(1000, 10, 89.999), 0.0001745329, 1e-6);
  // Moving twice as far quarters the illuminance.
  assertClose(photometry.luxAtDistance(500, 20), photometry.luxAtDistance(500, 10) / 4, 1e-12);
  // Inverse of distanceForLux for a valid throw.
  assertClose(photometry.luxAtDistance(12000, photometry.distanceForLux(12000, 5)), 5, 1e-12);
});

test('distanceForLux returns the throw distance in metres', () => {
  assertClose(photometry.distanceForLux(12000, 5), 48.98979485566356, 1e-12);
  assertClose(photometry.distanceForLux(12000, 1), Math.sqrt(12000), 1e-12);
  assertClose(photometry.distanceForLux(10000, 25, 60), 14.142135623730951, 1e-12);
  assert.equal(photometry.distanceForLux(100, 1, 0), 10);
});

test('luxToIntensity inverts the illuminance formula', () => {
  assertClose(photometry.luxToIntensity(50, 4), 800, 1e-12);
  assertClose(photometry.luxToIntensity(5, 10, 60), 999.9999999999998, 1e-12);
  assertClose(photometry.luxToIntensity(6322.7544, 10), 632275.44, 1e-12);
  assertClose(photometry.luxToIntensity(photometry.luxAtDistance(1234, 7, 35), 7, 35), 1234, 1e-9);
});

test('averageCandelaFromLumens is the documented uniform-cone estimate', () => {
  assertClose(photometry.averageCandelaFromLumens(10000, 60), 11879.48667789374, 1e-12);
  assertClose(photometry.averageCandelaFromLumens(314.1592653589793, 180 - 1e-9), 314.1592653589793 / (2 * Math.PI), 1e-6);
  // Wide cones spread the same flux over more solid angle.
  assert.ok(photometry.averageCandelaFromLumens(1000, 120) < photometry.averageCandelaFromLumens(1000, 60));
  assert.equal(photometry.averageCandelaFromLumens(1000, 60), beam.averageCandelaFromLumens(1000, 60));
});

test('photometry rejects invalid numbers with RangeError named by field', () => {
  for (const bad of BAD_POSITIVE) {
    assert.throws(() => photometry.luxAtDistance(bad, 10), RangeError);
    assert.throws(() => photometry.luxAtDistance(1000, bad), RangeError);
    assert.throws(() => photometry.distanceForLux(bad, 5), RangeError);
    assert.throws(() => photometry.distanceForLux(12000, bad), RangeError);
    assert.throws(() => photometry.luxToIntensity(bad, 10), RangeError);
    assert.throws(() => photometry.luxToIntensity(5, bad), RangeError);
    assert.throws(() => photometry.averageCandelaFromLumens(bad, 60), RangeError);
    assert.throws(() => photometry.averageCandelaFromLumens(10000, bad), RangeError);
  }
  assert.throws(() => photometry.luxAtDistance(1000, 10, -1), /incidenceDeg/);
  assert.throws(() => photometry.luxAtDistance(1000, 10, 90), RangeError);
  assert.throws(() => photometry.luxAtDistance(1000, 10, 90.0001), RangeError);
  assert.throws(() => photometry.luxAtDistance(1000, 10, Infinity), RangeError);
  assert.throws(() => photometry.luxAtDistance(1000, 10, NaN), RangeError);
  assert.throws(() => photometry.distanceForLux(12000, 5, 90), RangeError);
  assert.throws(() => photometry.luxToIntensity(5, 10, 90), RangeError);
  assert.throws(() => photometry.averageCandelaFromLumens(10000, 180), RangeError);
  assert.throws(() => photometry.averageCandelaFromLumens(10000, 200), RangeError);
  assert.throws(() => photometry.luxAtDistance(1000, 10, '60'), RangeError);
});

test('engine is stricter than the legacy photometry helper at grazing incidence', () => {
  // src/photometry.js is left untouched for backward compatibility: >= 90 returns 0 there.
  assert.equal(legacyPhotometry.luxAtDistance(1000, 10, 90), 0);
  assert.throws(() => photometry.luxAtDistance(1000, 10, 90), RangeError);
  assert.throws(() => legacyPhotometry.distanceForLux(12000, 5, 90), RangeError);
  assert.throws(() => photometry.distanceForLux(12000, 5, 90), RangeError);
  // Valid-domain results agree with the legacy helpers.
  assert.equal(photometry.luxAtDistance(1234.5, 7.2, 37.5), legacyPhotometry.luxAtDistance(1234.5, 7.2, 37.5));
  assert.equal(photometry.distanceForLux(12000, 5, 20), legacyPhotometry.distanceForLux(12000, 5, 20));
  assert.equal(photometry.luxToIntensity(50, 4), 800);
  assert.equal(photometry.beamAngleFromWidth, undefined);
  assert.equal(legacyPhotometry.widthFromBeamAngle(10, 60), beam.widthFromBeamAngle(10, 60));
  assert.equal(legacyPhotometry.averageCandelaFromLumens(10000, 60), photometry.averageCandelaFromLumens(10000, 60));
});

// ---------------------------------------------------------------------------
// Beam geometry
// ---------------------------------------------------------------------------

test('beamAngleFromWidth returns the full included angle in degrees', () => {
  assertClose(beam.beamAngleFromWidth(10, 2), 11.421186274999286, 1e-12);
  assertClose(beam.beamAngleFromWidth(10, 10), 53.13010235415598, 1e-12);
  assertClose(beam.beamAngleFromWidth(10, 11.547005383792515), 60, 1e-9);
  assertClose(beam.beamAngleFromWidth(1, 2), 90, 1e-12);
  for (const bad of BAD_POSITIVE) {
    assert.throws(() => beam.beamAngleFromWidth(bad, 2), RangeError);
    assert.throws(() => beam.beamAngleFromWidth(10, bad), RangeError);
  }
});

test('widthFromBeamAngle returns full width in metres', () => {
  assertClose(beam.widthFromBeamAngle(10, 60), 11.547005383792515, 1e-12);
  assert.ok(beam.widthFromBeamAngle(0.0001, 179.9999999999) > 0);
  for (const bad of BAD_POSITIVE.filter((value) => typeof value === 'number')) {
    assert.throws(() => beam.widthFromBeamAngle(bad, 60), RangeError);
  }
  for (const bad of [0, -1, NaN, Infinity, -Infinity, 180, 200, ...NON_NUMBERS]) {
    assert.throws(() => beam.widthFromBeamAngle(10, bad), RangeError, `angle ${String(bad)} must be rejected`);
  }
  for (const bad of NON_NUMBERS) assert.throws(() => beam.widthFromBeamAngle(10, bad), RangeError);
});

test('beamSpread returns the circular-cone cross-section and solid angle', () => {
  const spread = beam.beamSpread(10, 60);
  assert.deepEqual(Object.keys(spread), ['distanceM', 'beamAngleDeg', 'widthM', 'radiusM', 'areaM2', 'solidAngleSr']);
  assert.equal(spread.distanceM, 10);
  assert.equal(spread.beamAngleDeg, 60);
  assertClose(spread.widthM, 11.547005383792515, 1e-12);
  assertClose(spread.widthM, beam.widthFromBeamAngle(10, 60), 1e-14);
  assert.equal(spread.radiusM, spread.widthM / 2);
  assertClose(spread.radiusM, 5.773502691896257, 1e-12);
  assertClose(spread.areaM2, 104.71975511965977, 1e-12);
  assertClose(spread.areaM2, Math.PI * spread.radiusM * spread.radiusM, 1e-14);
  assertClose(spread.solidAngleSr, 0.8417872144769325, 1e-12);
  // Tiny cone: solid angle approaches the small-angle value pi*(theta/2)^2.
  // Wide (almost hemispherical) cone: solid angle approaches 2*pi.
  assertClose(beam.beamSpread(5, 179.999).solidAngleSr, 2 * Math.PI, 1e-4);
  // Invalid inputs give RangeError and never NaN.
  for (const bad of [0, -1, NaN, Infinity, -Infinity, ...NON_NUMBERS]) {
    assert.throws(() => beam.beamSpread(bad, 60), RangeError);
    assert.throws(() => beam.beamSpread(10, bad), RangeError);
  }
  for (const angle of [0, -5, 180, 181, NaN, Infinity]) assert.throws(() => beam.beamSpread(10, angle), RangeError);
  assert.equal(beam.beamGeometry, beam.beamSpread);
  assert.equal(beam.beamGeometry(10, 60).areaM2, 104.71975511965977);
});

// ---------------------------------------------------------------------------
// Electrical: resistivity, voltage drop, minimum area
// ---------------------------------------------------------------------------

test('resistivityAtTemperature uses the copper/aluminium linear coefficients', () => {
  assert.equal(electrical.resistivityAtTemperature(), 0.01724);
  assert.equal(electrical.resistivityAtTemperature('copper'), 0.01724);
  assert.equal(electrical.resistivityAtTemperature('copper', 20), 0.01724);
  assert.equal(electrical.resistivityAtTemperature('Copper', 60), 0.019950127999999998);
  assert.equal(electrical.resistivityAtTemperature('ALUMINIUM', 60), 0.032815512);
  assert.equal(electrical.resistivityAtTemperature('aluminium'), 0.02826);
  assert.ok(electrical.resistivityAtTemperature('copper', -20) < electrical.resistivityAtTemperature('copper', 20));
  for (const bad of [NaN, Infinity, -Infinity, '60', null, true, [], {}]) {
    assert.throws(() => electrical.resistivityAtTemperature('copper', bad), RangeError);
  }
  // Omitting the temperature or passing undefined uses the documented default of 20 C.
  assert.equal(electrical.resistivityAtTemperature('copper', undefined), 0.01724);
  for (const bad of ['gold', 'copper-alloy', '', null, 42, {}]) {
    assert.throws(() => electrical.resistivityAtTemperature(bad, 20), RangeError);
  }
});

test('voltageDrop default 12 V / 46 W example returns the eight documented keys', () => {
  const result = electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 });
  assert.deepEqual(Object.keys(result), [
    'currentA', 'resistivityOhmMm2PerM', 'totalConductorLengthM', 'resistanceOhm',
    'voltageDropV', 'voltageDropPercent', 'wirePowerLossW', 'receivingVoltageV',
  ]);
  assert.equal(result.currentA, 3.8333333333333335);
  assert.equal(result.resistivityOhmMm2PerM, 0.01724);
  assert.equal(result.totalConductorLengthM, 10);
  assert.equal(result.resistanceOhm, 0.06896);
  assert.equal(result.voltageDropV, 0.2643466666666667);
  assert.equal(result.voltageDropPercent, 2.202888888888889);
  assert.equal(result.wirePowerLossW, 1.013328888888889);
  assert.equal(result.receivingVoltageV, 11.735653333333333);
  assert.equal(result.receivingVoltageV, 12 - result.voltageDropV);
  assert.equal(result.wirePowerLossW, result.currentA * result.voltageDropV);
  assertFiniteDeep(result);
});

test('voltageDrop at 24 V halves the current and the drop', () => {
  const twelve = electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 });
  const twentyFour = electrical.voltageDrop({ voltage: 24, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 });
  assert.equal(twentyFour.currentA, 1.9166666666666667);
  assert.equal(twentyFour.voltageDropV, 0.13217333333333334);
  assertClose(twentyFour.voltageDropPercent, 0.5507222222222223, 1e-12);
  assertClose(twentyFour.receivingVoltageV, 23.867826666666667, 1e-12);
  assertClose(twentyFour.voltageDropV, twelve.voltageDropV / 2, 1e-15);
  assertClose(twentyFour.wirePowerLossW, twelve.wirePowerLossW / 4, 1e-15);
});

test('voltageDrop honours currentA precedence, materials, temperature and pairs', () => {
  // currentA takes precedence over powerW when both are supplied.
  const explicit = electrical.voltageDrop({ voltage: 12, powerW: 46, currentA: 5, oneWayLengthM: 5, areaMm2: 2.5 });
  assert.equal(explicit.currentA, 5);
  assert.equal(explicit.resistivityOhmMm2PerM, 0.01724);
  const fromCurrentOnly = electrical.voltageDrop({ voltage: 12, currentA: 5, oneWayLengthM: 5, areaMm2: 2.5 });
  assert.deepEqual(explicit, fromCurrentOnly);

  const aluminium = electrical.voltageDrop({ voltage: 24, currentA: 10, oneWayLengthM: 12.5, areaMm2: 6, material: 'aluminium', temperatureC: 60, conductorPairs: 2 });
  assert.equal(aluminium.resistivityOhmMm2PerM, 0.032815512);
  assert.equal(aluminium.totalConductorLengthM, 50);
  assertClose(aluminium.resistanceOhm, (0.032815512 * 50) / 6, 1e-14);
  assertClose(aluminium.voltageDropV, 10 * aluminium.resistanceOhm, 1e-14);
  assertClose(aluminium.voltageDropPercent, 100 * aluminium.voltageDropV / 24, 1e-12);

  // Hot copper has more resistance than cold copper for the same geometry.
  const cold = electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5, temperatureC: 20 });
  const hot = electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5, temperatureC: 60 });
  assert.ok(hot.resistanceOhm > cold.resistanceOhm);
  assert.equal(hot.resistivityOhmMm2PerM, 0.019950127999999998);

  // Twice the pairs is twice the copper length and twice the resistance.
  const paired = electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5, conductorPairs: 2 });
  assert.equal(paired.totalConductorLengthM, 20);
  assertClose(paired.resistanceOhm, cold.resistanceOhm * 2, 1e-15);
});

test('engine voltageDrop numerically matches the untouched legacy voltageDrop', () => {
  const cases = [
    { voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 },
    { voltage: 24, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 },
    { voltage: 12, currentA: 4.5, powerW: 999, oneWayLengthM: 3.3, areaMm2: 1.5 },
    { voltage: 48, currentA: 12, oneWayLengthM: 20, areaMm2: 10, material: 'aluminium', temperatureC: 60, conductorPairs: 2 },
    { voltage: 24, powerW: 120, oneWayLengthM: 15, areaMm2: 4, material: 'Copper', temperatureC: -10, conductorPairs: 3 },
  ];
  for (const options of cases) {
    const engine = electrical.voltageDrop(options);
    const legacy = legacyVoltage.voltageDrop(options);
    assert.deepEqual(Object.keys(engine), Object.keys(legacy));
    for (const key of Object.keys(engine)) assert.equal(engine[key], legacy[key], `${key} for ${JSON.stringify(options)}`);
  }
  assert.equal(electrical.minimumAreaForDrop({ voltage: 24, currentA: 10, oneWayLengthM: 8, maxDropPercent: 3, material: 'aluminium', temperatureC: 50 }), legacyVoltage.minimumAreaForDrop({ voltage: 24, currentA: 10, oneWayLengthM: 8, maxDropPercent: 3, material: 'aluminium', temperatureC: 50 }));
});

test('voltageDrop rejects bad options with TypeError and bad numbers with RangeError', () => {
  for (const bad of [undefined, null, 'options', 12, true, []]) {
    assert.throws(() => electrical.voltageDrop(bad), TypeError, `options ${String(bad)}`);
  }
  assert.throws(() => electrical.voltageDrop({ voltage: 12, oneWayLengthM: 5, areaMm2: 2.5 }), TypeError);
  // A null alternative is a supplied non-number and fails numeric validation.
  assert.throws(() => electrical.voltageDrop({ voltage: 12, powerW: null, currentA: null, oneWayLengthM: 5, areaMm2: 2.5 }), RangeError);
  const base = { voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 };
  for (const field of ['voltage', 'oneWayLengthM', 'areaMm2']) {
    for (const bad of BAD_POSITIVE) {
      assert.throws(() => electrical.voltageDrop({ ...base, [field]: bad }), RangeError, `${field}=${String(bad)}`);
    }
  }
  for (const bad of BAD_POSITIVE.filter((value) => value !== undefined)) {
    assert.throws(() => electrical.voltageDrop({ ...base, powerW: bad }), RangeError, `powerW=${String(bad)}`);
    assert.throws(() => electrical.voltageDrop({ ...base, currentA: bad }), RangeError, `currentA=${String(bad)}`);
  }
  // conductorPairs and temperatureC stay optional: undefined (or an omitted key) uses the documented default.
  assert.equal(electrical.voltageDrop({ ...base, conductorPairs: undefined }).totalConductorLengthM, 10);
  assert.equal(electrical.voltageDrop({ ...base, temperatureC: undefined }).voltageDropV, electrical.voltageDrop(base).voltageDropV);
  for (const bad of NON_NUMBERS.concat([NaN, Infinity, -Infinity])) {
    if (bad === undefined) continue;
    assert.throws(() => electrical.voltageDrop({ ...base, conductorPairs: bad }), RangeError, `conductorPairs=${String(bad)}`);
    assert.throws(() => electrical.voltageDrop({ ...base, temperatureC: bad }), RangeError, `temperatureC=${String(bad)}`);
  }
  for (const bad of BAD_POSITIVE.filter((value) => value !== undefined)) {
    assert.throws(() => electrical.voltageDrop({ ...base, conductorPairs: bad }), RangeError, `conductorPairs=${String(bad)}`);
  }
  // temperatureC is any finite temperature: 0 C and negative Celsius values are valid (not restricted to positive).
  assert.ok(electrical.voltageDrop({ ...base, temperatureC: 0 }).voltageDropV > 0);
  assert.ok(electrical.voltageDrop({ ...base, temperatureC: -10 }).voltageDropV > 0);
  // Omitted alternative powerW/currentA is a missing choice (TypeError), while undefined falls back to the other supplied alternative.
  assert.throws(() => electrical.voltageDrop({ ...base, powerW: undefined }), TypeError);
  assert.throws(() => electrical.voltageDrop({ ...base, powerW: null }), RangeError);
  assert.throws(() => electrical.voltageDrop({ ...base, currentA: null }), RangeError);
  // An omitted currentA falls back to powerW.
  assert.equal(electrical.voltageDrop({ ...base, currentA: undefined }).currentA, 46 / 12);
  assert.throws(() => electrical.voltageDrop({ ...base, material: 'gold' }), RangeError);
});

test('minimumAreaForDrop inverts voltageDrop at the selected limit', () => {
  assert.equal(electrical.minimumAreaForDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: 2.5 }), 2.202888888888889);
  for (const options of [
    { voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: 2.5 },
    { voltage: 24, powerW: 80, oneWayLengthM: 12, maxDropPercent: 3 },
    { voltage: 12, currentA: 8, powerW: 999, oneWayLengthM: 4, maxDropPercent: 2 },
    { voltage: 24, currentA: 6, oneWayLengthM: 10, maxDropPercent: 5, material: 'aluminium', temperatureC: 70, conductorPairs: 2 },
  ]) {
    const area = electrical.minimumAreaForDrop(options);
    assert.ok(area > 0 && Number.isFinite(area));
    const check = electrical.voltageDrop({ ...options, areaMm2: area });
    assertClose(check.voltageDropPercent, options.maxDropPercent, 1e-9);
    assertClose(check.currentA, options.currentA !== undefined ? options.currentA : options.powerW / options.voltage, 1e-12);
  }
});

test('minimumAreaForDrop validates its inputs', () => {
  const base = { voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: 2.5 };
  for (const bad of [undefined, null, 'x', 5]) assert.throws(() => electrical.minimumAreaForDrop(bad), TypeError);
  assert.throws(() => electrical.minimumAreaForDrop({ voltage: 12, oneWayLengthM: 5, maxDropPercent: 2.5 }), TypeError);
  for (const field of ['voltage', 'oneWayLengthM', 'maxDropPercent']) {
    for (const bad of BAD_POSITIVE) {
      assert.throws(() => electrical.minimumAreaForDrop({ ...base, [field]: bad }), RangeError, `${field}=${String(bad)}`);
    }
  }
  for (const bad of BAD_POSITIVE.filter((value) => value !== undefined)) {
    assert.throws(() => electrical.minimumAreaForDrop({ ...base, powerW: bad }), RangeError, `powerW=${String(bad)}`);
    assert.throws(() => electrical.minimumAreaForDrop({ ...base, currentA: bad }), RangeError, `currentA=${String(bad)}`);
    assert.throws(() => electrical.minimumAreaForDrop({ ...base, conductorPairs: bad }), RangeError, `conductorPairs=${String(bad)}`);
  }
  for (const bad of [NaN, Infinity, -Infinity, '20', null, true, [], {}]) {
    assert.throws(() => electrical.minimumAreaForDrop({ ...base, temperatureC: bad }), RangeError, `temperatureC=${String(bad)}`);
  }
  // temperatureC is a finite real number, not restricted to positive: 0 C is valid and less resistive than hot copper.
  assert.ok(electrical.minimumAreaForDrop({ ...base, temperatureC: 0 }) < electrical.minimumAreaForDrop({ ...base, temperatureC: 60 }));
  assert.throws(() => electrical.minimumAreaForDrop({ ...base, powerW: undefined }), TypeError);
  assert.throws(() => electrical.minimumAreaForDrop({ ...base, material: 'silver' }), RangeError);
});

// ---------------------------------------------------------------------------
// Electrical: current, power, resistance helpers
// ---------------------------------------------------------------------------

test('ampDraw computes nominal current at 12 V, 24 V and 48 V', () => {
  assert.deepEqual(electrical.ampDraw(46, 12), { voltage: 12, powerW: 46, currentA: 3.8333333333333335 });
  assert.equal(electrical.ampDraw(46, 24).currentA, 1.9166666666666667);
  assert.equal(electrical.ampDraw(46, 48).currentA, 0.9583333333333334);
  // Options object form is equivalent to the positional form.
  assert.deepEqual(electrical.ampDraw({ voltage: 24, powerW: 46 }), electrical.ampDraw(46, 24));
  assert.deepEqual(electrical.ampDraw({ voltage: 12, powerW: 24 }), { voltage: 12, powerW: 24, currentA: 2 });
  // P = I * V consistent with wattsFromAmps.
  const draw = electrical.ampDraw(77, 13.8);
  assertClose(electrical.wattsFromAmps(draw.currentA, draw.voltage), 77, 1e-12);
});

test('ampDraw and currentFromResistance handle a linear resistance', () => {
  assert.deepEqual(electrical.ampDraw({ voltage: 12, resistanceOhm: 6 }), { voltage: 12, powerW: 24, currentA: 2 });
  assert.equal(electrical.ampDraw({ voltage: 24, resistanceOhm: 6 }).currentA, 4);
  assert.equal(electrical.ampDraw({ voltage: 24, resistanceOhm: 6 }).powerW, 96);
  assert.equal(electrical.currentFromResistance(12, 6), 2);
  assert.equal(electrical.currentFromResistance(12, 4), 3);
  assert.equal(electrical.resistanceCurrent, electrical.currentFromResistance);
  assert.equal(electrical.resistanceCurrent(24, 8), 3);
  const result = electrical.ampDraw({ voltage: 12, resistanceOhm: 6 });
  assert.equal(result.currentA, electrical.currentFromResistance(12, 6));
  assert.equal(result.powerW, 12 * result.currentA);
});

test('ampDraw, currentFromResistance and wattsFromAmps reject invalid inputs', () => {
  for (const bad of BAD_POSITIVE) {
    assert.throws(() => electrical.ampDraw(bad, 12), RangeError, `powerW=${String(bad)}`);
    assert.throws(() => electrical.ampDraw(46, bad), RangeError, `voltage=${String(bad)}`);
    assert.throws(() => electrical.ampDraw({ voltage: bad, powerW: 46 }), RangeError);
    assert.throws(() => electrical.ampDraw({ voltage: 12, powerW: bad }), RangeError);
    assert.throws(() => electrical.ampDraw({ voltage: 12, resistanceOhm: bad }), RangeError);
    assert.throws(() => electrical.ampDraw({ voltage: bad, resistanceOhm: 6 }), RangeError);
    assert.throws(() => electrical.currentFromResistance(bad, 6), RangeError);
    assert.throws(() => electrical.currentFromResistance(12, bad), RangeError);
    assert.throws(() => electrical.wattsFromAmps(bad, 24), RangeError);
    assert.throws(() => electrical.wattsFromAmps(10, bad), RangeError);
  }
  // Options form requires exactly one load description; the engine raises RangeError for both/neither.
  assert.throws(() => electrical.ampDraw({ voltage: 12 }), RangeError);
  assert.throws(() => electrical.ampDraw({ voltage: 12, powerW: 46, resistanceOhm: 6 }), RangeError);
  assert.throws(() => electrical.ampDraw({ voltage: 12, powerW: null }), RangeError);
  assert.throws(() => electrical.ampDraw({ voltage: 12, powerW: undefined }), RangeError);
});

test('wattsFromAmps returns real power in watts', () => {
  assert.equal(electrical.wattsFromAmps(10, 24), 240);
  assertClose(electrical.wattsFromAmps(3.8333333333333335, 12), 46, 1e-12);
  assert.equal(electrical.wattsFromAmps(2, 12), 24);
});

// ---------------------------------------------------------------------------
// Light bar power
// ---------------------------------------------------------------------------

test('lightBar.power computes per-metre input power and scales with quantity', () => {
  const one = lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20 });
  assert.deepEqual(Object.keys(one), ['lengthM', 'quantity', 'voltage', 'powerPerBarW', 'powerPerMetreW', 'totalPowerW', 'currentA', 'assumptions', 'warnings']);
  assert.equal(one.lengthM, 5);
  assert.equal(one.quantity, 1);
  assert.equal(one.voltage, 12);
  assert.equal(one.powerPerBarW, 100);
  assert.equal(one.powerPerMetreW, 20);
  assert.equal(one.totalPowerW, 100);
  assert.equal(one.currentA, 8.333333333333334);

  const two = lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, quantity: 2 });
  assert.equal(two.quantity, 2);
  assert.equal(two.powerPerBarW, 100);
  assert.equal(two.powerPerMetreW, 20, 'per-metre density is per bar and does not change with quantity');
  assert.equal(two.totalPowerW, 200, 'totalPowerW is the aggregate of all bars');
  assert.equal(two.currentA, 16.666666666666668);
});

test('lightBar.power treats totalPowerW as the rated power of ONE bar', () => {
  const one = lightBar.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100 });
  assert.equal(one.quantity, 1);
  assert.equal(one.powerPerBarW, 100);
  assert.equal(one.powerPerMetreW, 20);
  assert.equal(one.totalPowerW, 100);
  assert.equal(one.currentA, 4.166666666666667);

  const three = lightBar.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100, quantity: 3 });
  assert.equal(three.powerPerBarW, 100);
  assert.equal(three.powerPerMetreW, 20);
  assert.equal(three.totalPowerW, 300);
  assert.equal(three.currentA, 12.5);

  // Both input modes describe the same bar when the per-metre figure equals power per bar / length.
  const viaMetre = lightBar.lightBarPower({ lengthM: 5, voltage: 24, powerPerMeterW: 20, quantity: 3 });
  assert.deepEqual(viaMetre, three);
  // quantity is applied once: doubling it doubles aggregate power and current, not the per-bar rating.
  const six = lightBar.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100, quantity: 6 });
  assert.equal(six.powerPerBarW, 100);
  assert.equal(six.totalPowerW, 600);
  assert.equal(six.currentA, 25);
});

test('lightBar.power returns non-empty scoping assumptions and warnings as independent copies', () => {
  const result = lightBar.lightBarPower({ lengthM: 1.2, voltage: 12, powerPerMeterW: 10 });
  assert.equal(result.assumptions.length, 3);
  assert.equal(result.warnings.length, 3);
  for (const text of [...result.assumptions, ...result.warnings]) {
    assert.equal(typeof text, 'string');
    assert.ok(text.length > 30);
  }
  assert.match(result.warnings.join(' '), /nominal/);
  assert.match(result.warnings.join(' '), /not modelled/);
  // Mutating a returned array must not affect later calls.
  result.assumptions.push('tampered');
  result.warnings.length = 0;
  const again = lightBar.lightBarPower({ lengthM: 1.2, voltage: 12, powerPerMeterW: 10 });
  assert.equal(again.assumptions.length, 3);
  assert.equal(again.warnings.length, 3);
  assert.ok(!again.assumptions.includes('tampered'));
  assertFiniteDeep(again);
});

test('lightBar.power rejects missing, conflicting and invalid inputs', () => {
  for (const bad of [undefined, null, 'lights', 5, true, []]) {
    assert.throws(() => lightBar.lightBarPower(bad), TypeError);
  }
  const base = { lengthM: 5, voltage: 12, powerPerMeterW: 20 };
  // Exactly one power input is required.
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12 }), TypeError);
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, totalPowerW: 100 }), TypeError);
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, powerPerMetreW: 20 }), TypeError);
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: undefined }), TypeError);
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, totalPowerW: null }), TypeError);
  // A null power input is a supplied non-number and fails numeric validation.
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: null }), TypeError);
  assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMetreW: null }), TypeError);
  // The British spelling is accepted as an alias for the same quantity.
  assert.deepEqual(
    lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMetreW: 20, quantity: 2 }),
    lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, quantity: 2 }),
  );
  assert.equal(lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, powerPerMetreW: undefined }).totalPowerW, 100);
  // null quantity is not an omitted optional (only undefined is): it is a bad number.
  assert.throws(() => lightBar.lightBarPower({ ...base, quantity: null }), RangeError);
  for (const field of ['powerPerMeterW', 'powerPerMetreW']) {
    for (const bad of NON_NUMBERS.concat([0, -1, NaN, Infinity, -Infinity])) {
      if (bad === undefined) continue; // undefined means "not supplied": with no other mode that is a missing-choice TypeError, covered above
      assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, [field]: bad }), bad === null ? TypeError : RangeError, `${field}=${String(bad)}`);
    }
  }
  for (const bad of BAD_POSITIVE.filter((value) => value !== undefined)) {
    if (bad === null) {
      // null totalPowerW is treated as "not supplied": with no other mode that is a missing-choice TypeError.
      assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, totalPowerW: null }), TypeError, 'totalPowerW=null');
      continue;
    }
    assert.throws(() => lightBar.lightBarPower({ lengthM: 5, voltage: 12, totalPowerW: bad }), RangeError, `totalPowerW=${String(bad)}`);
  }
  // Required geometry fields treat undefined/null as invalid numbers (RangeError), since they have no alternative.
  for (const field of ['lengthM', 'voltage']) {
    for (const bad of BAD_POSITIVE) {
      assert.throws(() => lightBar.lightBarPower({ ...base, [field]: bad }), RangeError, `${field}=${String(bad)}`);
    }
  }
  for (const bad of [0, -1, 1.5, 2.0000001, NaN, Infinity, -Infinity, '2', null, true, [], {}]) {
    assert.throws(() => lightBar.lightBarPower({ ...base, quantity: bad }), RangeError, `quantity=${String(bad)}`);
  }
  // Large valid quantity is still an integer count.
  assert.equal(lightBar.lightBarPower({ ...base, quantity: 40 }).totalPowerW, 4000);
});

// ---------------------------------------------------------------------------
// Excavator lighting
// ---------------------------------------------------------------------------

const EX_DEFAULT = Object.freeze({
  targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50,
  voltage: 24, utilizationFactor: 0.7, beamAngleDeg: 60, mountingHeightM: 6,
});

test('excavator.lighting worked example: 100 lx over 20 x 10 m with 10000 lm / 50 W lamps', () => {
  const result = excavator.excavatorLighting(EX_DEFAULT);
  assert.deepEqual(Object.keys(result), [
    'targetLux', 'areaM2', 'utilizationFactor', 'lampLumens', 'requiredLumens', 'lampsRequired',
    'installedLumens', 'lampDrawW', 'totalPowerW', 'voltage', 'currentA', 'beamAngleDeg',
    'mountingHeightM', 'coverageDiameterM', 'coverageRadiusM', 'coverageAreaM2', 'averageCandelaCd',
    'estimatedAxisLuxLx', 'assumptions', 'warnings',
  ]);
  assert.equal(result.targetLux, 100);
  assert.equal(result.areaM2, 200);
  assert.equal(result.utilizationFactor, 0.7);
  assert.equal(result.lampLumens, 10000);
  assert.equal(result.requiredLumens, 200 * 100 / 0.7);
  assertClose(result.requiredLumens, 28571.428571428572, 1e-12);
  assert.equal(result.lampsRequired, 3);
  assert.equal(result.installedLumens, 30000);
  assert.equal(result.lampDrawW, 50);
  assert.equal(result.totalPowerW, 150);
  assert.equal(result.voltage, 24);
  assert.equal(result.currentA, 6.25);
  assert.equal(result.beamAngleDeg, 60);
  assert.equal(result.mountingHeightM, 6);
  assertClose(result.coverageDiameterM, 6.928203230275509, 1e-12);
  assert.equal(result.coverageDiameterM, 2 * result.coverageRadiusM);
  assertClose(result.coverageRadiusM, 3.4641016151377544, 1e-12);
  assertClose(result.coverageRadiusM, 6 * Math.tan(Math.PI / 6), 1e-12);
  assertClose(result.coverageAreaM2, 37.69911184307751, 1e-12);
  assertClose(result.coverageAreaM2, Math.PI * result.coverageRadiusM ** 2, 1e-14);
  assertClose(result.averageCandelaCd, 11879.48667789374, 1e-12);
  assertClose(result.estimatedAxisLuxLx, 329.9857410526039, 1e-12);
  assertClose(result.estimatedAxisLuxLx, result.averageCandelaCd / 36, 1e-12);
  assertFiniteDeep(result);

  // Derived consistency: installed flux, aggregate power and current.
  assert.equal(result.installedLumens, result.lampsRequired * result.lampLumens);
  assert.equal(result.totalPowerW, result.lampsRequired * result.lampDrawW);
  assert.equal(result.currentA, result.totalPowerW / result.voltage);
  assert.ok(result.installedLumens >= result.requiredLumens);
  assert.ok((result.lampsRequired - 1) * result.lampLumens < result.requiredLumens);
});

test('excavator.lighting returns six assumptions and six warnings as independent copies', () => {
  const result = excavator.excavatorLighting(EX_DEFAULT);
  assert.equal(result.assumptions.length, 6);
  assert.equal(result.warnings.length, 6);
  for (const text of [...result.assumptions, ...result.warnings]) {
    assert.equal(typeof text, 'string');
    assert.ok(text.length > 30);
  }
  assert.match(result.warnings[0], /Scoping estimate only/);
  assert.match(result.warnings.join(' '), /not a lighting design/i);
  assert.match(result.warnings.join(' '), /utilization factor/i);
  result.assumptions.push('tampered');
  result.warnings.length = 0;
  const again = excavator.excavatorLighting(EX_DEFAULT);
  assert.equal(again.assumptions.length, 6);
  assert.equal(again.warnings.length, 6);
  assert.ok(!again.assumptions.includes('tampered'));
});

test('excavator.lighting without beam data sets all seven diagnostics to null and never NaN', () => {
  const minimal = { targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24 };
  const result = excavator.excavatorLighting(minimal);
  for (const key of ['beamAngleDeg', 'mountingHeightM', 'coverageDiameterM', 'coverageRadiusM', 'coverageAreaM2', 'averageCandelaCd', 'estimatedAxisLuxLx']) {
    assert.equal(result[key], null, `${key} must be null when beam diagnostics are omitted`);
  }
  // Default utilization factor is 0.7.
  assert.equal(result.utilizationFactor, 0.7);
  assert.equal(result.lampsRequired, 3);
  assert.equal(result.totalPowerW, 150);
  assert.equal(result.currentA, 6.25);
  assertFiniteDeep(result);
  // Diagnostics are optional and never change the lamp count or load.
  const withBeam = excavator.excavatorLighting(EX_DEFAULT);
  for (const key of ['targetLux', 'areaM2', 'utilizationFactor', 'requiredLumens', 'lampsRequired', 'installedLumens', 'totalPowerW', 'currentA']) {
    assert.equal(result[key], withBeam[key], `${key} must be independent of beam diagnostics`);
  }
  // An explicit utilizationFactor equal to the default is the same as omitting it.
  assert.deepEqual(excavator.excavatorLighting({ ...minimal, utilizationFactor: 0.7 }), result);
});

test('excavator.lighting follows the utilization-factor lumen method', () => {
  // UF = 1 credits every lumen to the plane: 200 m2 * 100 lx = 20000 lm -> 2 lamps.
  const full = excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: 1 });
  assert.equal(full.utilizationFactor, 1);
  assert.equal(full.requiredLumens, 20000);
  assert.equal(full.lampsRequired, 2);
  assert.equal(full.installedLumens, 20000);
  assert.equal(full.totalPowerW, 100);
  assert.equal(full.currentA, 4.166666666666667);
  // Higher UF means fewer lamps; lower UF means more.
  const low = excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: 0.3 });
  assert.equal(low.requiredLumens, 200 * 100 / 0.3);
  assert.equal(low.lampsRequired, 7);
  assert.ok(low.lampsRequired > full.lampsRequired);
  // Changing target lux or area scales the required lumens (same UF as the default example).
  const base = excavator.excavatorLighting(EX_DEFAULT);
  const bright = excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 200 });
  assertClose(bright.requiredLumens, base.requiredLumens * 2, 1e-12);
  assert.equal(bright.lampsRequired, 6);
  const doubled = excavator.excavatorLighting({ ...EX_DEFAULT, areaLengthM: 40 });
  assertClose(doubled.requiredLumens, base.requiredLumens * 2, 1e-12);
  assert.equal(doubled.lampsRequired, 6);
  assert.equal(doubled.totalPowerW, 300);
  // At least one lamp is always reported, even for a tiny area.
  const tiny = excavator.excavatorLighting({ targetLux: 50, areaLengthM: 1, areaWidthM: 1, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 1 });
  assert.equal(tiny.lampsRequired, 1);
  assert.equal(tiny.totalPowerW, 50);
  assert.equal(tiny.currentA, 2.0833333333333335);
  // Lamp count is an integer no smaller than requiredLumens / lampLumens.
  for (const uf of [0.1, 0.33, 0.5, 0.7, 0.85, 1]) {
    const r = excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: uf });
    assert.ok(Number.isInteger(r.lampsRequired) && r.lampsRequired >= 1);
    assert.ok(r.lampsRequired >= r.requiredLumens / r.lampLumens - 1e-12);
    assert.ok(r.lampsRequired - 1 < r.requiredLumens / r.lampLumens + 1e-9);
  }
});

test('excavator.lighting snaps exact lamp-count boundaries to avoid float-rounding overcount', () => {
  // 200 m2 * 210 lx / 0.7 = 60000 lm -> exactly 6 lamps of 10000 lm. Naive ceil of
  // binary floating point could return 7; the engine snaps near-integers.
  assert.equal(excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 210 }).lampsRequired, 6);
  assert.equal(excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 190 }).lampsRequired, 6);
  assert.equal(excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 200 }).lampsRequired, 6);
  // Fixture for the floating-point dust: 200 m2 * 210 lx / 0.7 = 60000.00000000001 lm.
  assert.ok(200 * 210 / 0.7 / 10000 > 6, 'naive quotient exceeds 6 because of binary rounding');
  assert.ok(excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 210 }).requiredLumens > 60000);
  assert.equal(excavator.excavatorLighting({ ...EX_DEFAULT, targetLux: 210 }).lampsRequired, 6);
  // Exact boundary without dust: 10 m2 * 6000 lx = 60000 lm -> 6 lamps.
  assert.equal(excavator.excavatorLighting({ targetLux: 6000, areaLengthM: 10, areaWidthM: 1, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 1 }).lampsRequired, 6);
  // Just above the boundary by more than the snap tolerance still rounds up to 7.
  const justOver = excavator.excavatorLighting({ targetLux: 6000.00001, areaLengthM: 10, areaWidthM: 1, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 1 });
  assertClose(justOver.requiredLumens, 60000.0001, 1e-12);
  assert.equal(justOver.lampsRequired, 7);
  // Just below the boundary is 6.
  assert.equal(excavator.excavatorLighting({ targetLux: 5999.99999, areaLengthM: 10, areaWidthM: 1, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 1 }).lampsRequired, 6);
});

test('excavator.lighting beam data only feeds the optional cone diagnostics', () => {
  const narrow = excavator.excavatorLighting({ ...EX_DEFAULT, beamAngleDeg: 30, mountingHeightM: 3 });
  assertClose(narrow.coverageRadiusM, 3 * Math.tan(Math.PI / 12), 1e-12);
  assertClose(narrow.coverageDiameterM, 6 * Math.tan(Math.PI / 12), 1e-12);
  assertClose(narrow.coverageAreaM2, Math.PI * (3 * Math.tan(Math.PI / 12)) ** 2, 1e-12);
  assertClose(narrow.averageCandelaCd, photometry.averageCandelaFromLumens(10000, 30), 1e-12);
  assertClose(narrow.estimatedAxisLuxLx, narrow.averageCandelaCd / 9, 1e-12);
  // A narrow high-mounted beam does not increase the lumen-method lamp count.
  assert.equal(narrow.lampsRequired, 3);
  // Diagnostics are user inputs echoed as computed geometry, not a coverage check.
  assert.equal(narrow.beamAngleDeg, 30);
  assert.equal(narrow.mountingHeightM, 3);
  assert.ok(narrow.coverageAreaM2 < narrow.areaM2, 'coverage diagnostics are not compared with area');
});

test('excavator.lighting rejects invalid options, numbers and utilization factors', () => {
  for (const bad of [undefined, null, 'lighting', 5, true, []]) {
    assert.throws(() => excavator.excavatorLighting(bad), TypeError);
  }
  for (const field of ['targetLux', 'areaLengthM', 'areaWidthM', 'lampLumens', 'lampDrawW', 'voltage']) {
    for (const bad of BAD_POSITIVE) {
      assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, [field]: bad }), RangeError, `${field}=${String(bad)}`);
    }
    assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, [field]: undefined }), RangeError, `${field}=undefined`);
  }
  for (const bad of [0, -0.1, 1.0000001, 2, NaN, Infinity, -Infinity, '0.7', null, true, [], {}]) {
    assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: bad }), RangeError, `utilizationFactor=${String(bad)}`);
  }
  // undefined is the omitted optional and uses the 0.7 default.
  assert.equal(excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: undefined }).utilizationFactor, 0.7);
  // Beam angle and mounting height must be supplied together or both omitted.
  const { beamAngleDeg, mountingHeightM, ...noBeam } = EX_DEFAULT;
  assert.doesNotThrow(() => excavator.excavatorLighting(noBeam));
  assert.throws(() => excavator.excavatorLighting({ ...noBeam, beamAngleDeg }), RangeError);
  assert.throws(() => excavator.excavatorLighting({ ...noBeam, mountingHeightM }), RangeError);
  assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, beamAngleDeg: null }), RangeError);
  assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, mountingHeightM: null }), RangeError);
  for (const bad of [0, -10, 180, 200, NaN, Infinity, -Infinity, '60', undefined, null]) {
    assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, beamAngleDeg: bad }), RangeError, `beamAngleDeg=${String(bad)}`);
  }
  for (const bad of [0, -3, NaN, Infinity, -Infinity, '6', undefined, null]) {
    assert.throws(() => excavator.excavatorLighting({ ...EX_DEFAULT, mountingHeightM: bad }), RangeError, `mountingHeightM=${String(bad)}`);
  }
  // Valid boundary values: UF = 1 and an almost-180 degree beam are accepted.
  assert.doesNotThrow(() => excavator.excavatorLighting({ ...EX_DEFAULT, utilizationFactor: 1, beamAngleDeg: 179.9, mountingHeightM: 1 }));
});

test('excavator.lighting ignores unrelated input keys and does not mutate its options', () => {
  const options = { ...EX_DEFAULT };
  const snapshot = JSON.stringify(options);
  const result = excavator.excavatorLighting(options);
  assert.equal(JSON.stringify(options), snapshot);
  const withExtra = excavator.excavatorLighting({ ...EX_DEFAULT, aimAngleDeg: 30, notes: 'ignored' });
  assert.deepEqual(withExtra, result);
});
