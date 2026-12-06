import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {WEATHER, TIMES, DAY_SECONDS} from '../src/environment.js';
import {SUB_DESIGN, carrierDeck, carrierSize, surfaceKnots as SURFACE_KNOTS, electricKnots as ELECTRIC_KNOTS} from '../src/page-catalog.js';
const old = JSON.parse(readFileSync(new URL('./environment-presets.json', import.meta.url), 'utf8'));
const exporter = fileURLToPath(new URL('../scripts/export-page-catalog.mjs', import.meta.url));
const fixture = name => fileURLToPath(new URL('./fixtures/environment-catalog/' + name + '-exporter.js', import.meta.url));

test('the catalog appends dense fog and preserves the archived conditions and their order', () => {
  assert.equal(DAY_SECONDS, old.DAY_SECONDS);
  assert.equal(SURFACE_KNOTS, old.SURFACE_KNOTS);
  assert.equal(ELECTRIC_KNOTS, old.ELECTRIC_KNOTS);
  assert.deepEqual(WEATHER, {
    ...old.WEATHER,
    fog: {name:'Dense fog',cloud:.91,rain:0,storm:0,waveScale:.45,waveSpeed:.76,wind:7,visibility:.15},
  });
  assert.deepEqual(TIMES, old.TIMES);
  assert.deepEqual(Object.keys(WEATHER), [...Object.keys(old.WEATHER), 'fog']);
  assert.deepEqual(Object.keys(TIMES), Object.keys(old.TIMES));
});

test('generated model data preserves the compiled TypeScript hull and flight deck', () => {
  const text = JSON.stringify([SUB_DESIGN, carrierSize, carrierDeck], (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : Number(a > b)))
      : value);
  assert.equal(createHash('sha256').update(text).digest('hex'), '36bde38bf0192ffd72ced1515b055fecb4feb79dd21e21da362172243011b349');
});

test('the page catalog runs as JavaScript and preserves arbitrary own keys', async () => {
  const source = execFileSync(process.execPath, [exporter, fixture('valid')], {encoding: 'utf8'});
  const {weatherPresets, timePresets, daySeconds, surfaceKnots, electricKnots, SUB_DESIGN, carrierSize, carrierDeck,
    SYSTEM_KEYS, SYSTEM_NAMES, DRONE_PARTS, ORDER_FIELDS, tetherOffset, dieselModes, messClips, messPools,
    instruments, transmitterProfiles} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.deepEqual(Object.keys(weatherPresets), ['__proto__', 'constructor', 'clear']);
  assert.equal(Object.getPrototypeOf(weatherPresets), Object.prototype);
  assert.equal(Object.hasOwn(weatherPresets, '__proto__'), true);
  assert.equal(weatherPresets.__proto__.name, 'Probe');
  assert.equal(weatherPresets.constructor.wind, 9);
  assert.equal(timePresets.day.hour, 12);
  assert.equal(daySeconds, 4321);
  assert.equal(surfaceKnots, 27); assert.equal(electricKnots, 11);
  assert.equal(SUB_DESIGN.hullColor, 123);
  assert.equal(carrierSize.deckHeight, 3);
  assert.deepEqual(carrierDeck, [[0, 0], [1, 0], [0, 1]]);
  assert.deepEqual(SYSTEM_KEYS, ['sonar']);
  assert.deepEqual(SYSTEM_NAMES, {sonar: 'SONAR'});
  assert.deepEqual(DRONE_PARTS, ['hull', 'camera']);
  assert.deepEqual(ORDER_FIELDS, {boat: ['engine'], gun: ['angle'], drone: ['nosePitch']});
  assert.deepEqual(tetherOffset, {side:2,forward:0,down:1});
  assert.deepEqual(dieselModes, {drive:'Drive'});
  assert.deepEqual(messClips, ['eggs','coffee']);
  assert.deepEqual(messPools.breakfast.eggs, []);
  assert.deepEqual(instruments, ['scribbler','painter']);
  assert.deepEqual(transmitterProfiles.survey, {range:123,exposure:.2});
  assert.equal(Object.isFrozen(weatherPresets), true);
  assert.equal(Object.isFrozen(timePresets), true);
});

test('a missing canonical time definition fails before publishing any generated source', () => {
  const result = spawnSync(process.execPath, [exporter, fixture('invalid')], {encoding: 'utf8'});
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Invalid canonical time preset: missing/);
});

test('a nonpositive canonical clock period fails before publishing any generated source', () => {
  const result = spawnSync(process.execPath, [exporter, fixture('invalid-clock')], {encoding: 'utf8'});
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Invalid canonical patrol clock period/);
});

test('an invalid canonical plant rating fails before publishing any generated source', () => {
  const result = spawnSync(process.execPath, [exporter, fixture('invalid-plant')], {encoding: 'utf8'});
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Invalid canonical plant rating: surfaceKnots/);
});

test('a malformed flight deck coordinate fails before the catalog is published', () => {
  const result = spawnSync(process.execPath, [exporter, fixture('invalid-geometry')], {encoding: 'utf8'});
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Invalid canonical carrier model/);
});
