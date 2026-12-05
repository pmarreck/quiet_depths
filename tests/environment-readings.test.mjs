// Answers captured from the unchanged TypeScript, not from the new projection.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {environmentAt} from '../src/environment.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {hash01} from './surface-reference.mjs';
const fixtures = JSON.parse(readFileSync(new URL('./environment-readings.json', import.meta.url), 'utf8')).cases;
function equivalent(actual, expected, path = '$') {
  if (typeof expected === 'number') {
    assert.equal(typeof actual, 'number', path);
    assert.ok(Math.abs(actual - expected) <= 1e-10 * Math.max(1, Math.abs(expected)), path + ': ' + actual + ' vs ' + expected);
  } else if (expected && typeof expected === 'object') {
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), path);
    for (const key of Object.keys(expected)) equivalent(actual[key], expected[key], path + '.' + key);
  } else assert.equal(actual, expected, path);
}

function withWind(captured, world) {
  const {seed, changing} = world.environment ?? {seed:19830604,changing:true};
  const windClock = changing ? world.time : 0;
  const gust = 6 * Math.sin(windClock*.004 + hash01(seed,8613)*2*Math.PI);
  const wind = Math.min(105,Math.max(4,captured.wind + 60*hash01(seed,8612)**3 - 11 + gust));
  const waveScale = Math.max(.38 + (captured.waveScale-.38)*captured.storm,
    captured.waveScale + (wind-captured.wind)*.044);
  const seaState = waveScale<.7 ? 2 : waveScale<1.2 ? 3 : waveScale<1.8 ? 4 : 6;
  return {...captured,wind,waveScale,seaState};
}

test('the page reads worker weather and returns isolated direction records', () => {
  const page = {}, expected = fixtures[0].expected;
  rememberReadings(page, fixtureReadings({environment: expected}));
  equivalent(environmentAt(page), expected);
  const first = environmentAt(page);
  first.cloud = 999; first.sunDirection.x = 999; first.moonDirection.y = 999;
  equivalent(environmentAt(page), expected);
  assert.throws(() => environmentAt({}), /no worker environment/);
  const invalid = structuredClone(expected); delete invalid.sunDirection.z;
  assert.throws(() => rememberReadings(page, fixtureReadings({environment: invalid})), /sunDirection.z/);
  equivalent(environmentAt(page), expected, 'a rejected reply preserves the last complete reading');
});

for (const [how, via] of SOURCES) test('worker weather preserves 289 captured fronts, calendar and flash answers, ' + how, async () => {
  assert.equal(fixtures.length, 289);
  assert.deepEqual(new Set(fixtures.map(f => f.expected.phase)), new Set(['Dawn', 'Day', 'Dusk', 'Night']));
  assert.deepEqual(new Set(fixtures.map(f => f.expected.holiday)), new Set([null, 'christmas', 'new-year']));
  const tr = transport(via); let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const world = Object.assign(createGame('recon', 31, f.options), structuredClone(f.patch));
    for (const key of f.remove) delete world[key];
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world});});
    assert.ok(!reply.error, reply.error);
    equivalent(reply.readings.environment, withWind(f.expected, world), JSON.stringify(f.patch));
  }
});

for (const [how, via] of SOURCES) test('weather follows restore and every worker tick without entering saves, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release(); const sim = await starting;
  const base = createGame('recon', 31, {weather: 'clear', timeOfDay: 'dusk', changing: true});
  Object.assign(base, {time: 337, wavePhase: 81});
  const restoring = sim.restore(JSON.stringify(base)); await tr.release(); const world = await restoring;
  assert.ok(world); equivalent(environmentAt(world), call('environment.environmentAt', world));
  assert.equal(Object.hasOwn(world, 'readings'), false);
  const before = environmentAt(world), stepping = sim.step(world, 1, {timeRate: 1, afterTick: s => {
    equivalent(environmentAt(s), call('environment.environmentAt', s));
    assert.equal(environmentAt(s).sampledAt, s.time);
  }});
  equivalent(environmentAt(world), before, 'in-flight world');
  await tr.release(); await stepping;
  assert.notEqual(environmentAt(world).hour, before.hour);
});
