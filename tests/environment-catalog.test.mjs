import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import {fileURLToPath} from 'node:url';
import {WEATHER, TIMES, DAY_SECONDS} from '../src/environment.js';
import {SURFACE_KNOTS, ELECTRIC_KNOTS} from '../src/power-plant.js';
const old = JSON.parse(readFileSync(new URL('./environment-presets.json', import.meta.url), 'utf8'));
const exporter = fileURLToPath(new URL('../scripts/export-environment.mjs', import.meta.url));
const fixture = name => fileURLToPath(new URL('./fixtures/environment-catalog/' + name + '-exporter.js', import.meta.url));

test('generated condition presets preserve the independent TypeScript values and order', () => {
  assert.equal(DAY_SECONDS, old.DAY_SECONDS);
  assert.equal(SURFACE_KNOTS, old.SURFACE_KNOTS);
  assert.equal(ELECTRIC_KNOTS, old.ELECTRIC_KNOTS);
  assert.deepEqual(WEATHER, old.WEATHER);
  assert.deepEqual(TIMES, old.TIMES);
  assert.deepEqual(Object.keys(WEATHER), Object.keys(old.WEATHER));
  assert.deepEqual(Object.keys(TIMES), Object.keys(old.TIMES));
});

test('the catalog exporter emits executable typed data with arbitrary own keys', async () => {
  const source = execFileSync(process.execPath, [exporter, fixture('valid')], {encoding: 'utf8'});
  const javascript = stripTypeScriptTypes(source);
  const {weatherPresets, timePresets, daySeconds, surfaceKnots, electricKnots} = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));
  assert.deepEqual(Object.keys(weatherPresets), ['__proto__', 'constructor', 'clear']);
  assert.equal(Object.getPrototypeOf(weatherPresets), Object.prototype);
  assert.equal(Object.hasOwn(weatherPresets, '__proto__'), true);
  assert.equal(weatherPresets.__proto__.name, 'Probe');
  assert.equal(weatherPresets.constructor.wind, 9);
  assert.equal(timePresets.day.hour, 12);
  assert.equal(daySeconds, 4321);
  assert.equal(surfaceKnots, 27); assert.equal(electricKnots, 11);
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
