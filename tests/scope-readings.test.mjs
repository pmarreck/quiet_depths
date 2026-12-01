// Periscope-wash answers captured from the unchanged TypeScript at 80f43cf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {scopeWashed} from '../src/environment.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
const fixtures = JSON.parse(readFileSync(new URL('./scope-readings.json', import.meta.url), 'utf8')).cases;
const patrol = f => {
  const s = Object.assign(createGame(f.mission, f.seed, f.options), f.patch);
  for (const field of f.remove) delete s[field];
  return s;
};

test('the page reads scope wash from the worker without reconstructing its geometry', () => {
  const page = {};
  for (const expected of [true, false]) {
    rememberReadings(page, fixtureReadings({optics: {scopeWashed: expected}}));
    assert.equal(scopeWashed(page), expected);
  }
});

for (const [how, via] of SOURCES) test('worker scope-wash readings preserve 672 TypeScript lens and travel boundaries, ' + how, async () => {
  assert.equal(fixtures.length, 672);
  assert.equal(fixtures.filter(f => f.expected).length, 300);
  assert.equal(fixtures.filter(f => !f.expected).length, 372);
  assert.ok(fixtures.some(f => f.remove.includes('scopeTravel')));
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world: patrol(f)});});
    assert.ok(!reply.error, reply.error);
    assert.equal(reply.readings.optics.scopeWashed, f.expected, JSON.stringify(f.patch));
  }
});

for (const [how, via] of SOURCES) test('scope-wash readings follow restore, a held mast order and each travel tick, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting, base = createGame('recon', 31, {weather: 'clear', timeOfDay: 'day', changing: false});
  Object.assign(base, {depth: 14, targetDepth: 14, speed: 0, targetSpeed: 0, scope: false, scopeTravel: 0});
  const restoring = sim.restore(JSON.stringify(base));
  await tr.release();
  const world = await restoring;
  assert.ok(world);
  assert.equal(scopeWashed(world), true);
  const raising = sim.act(world, {kind: 'orderScope', raised: true});
  assert.equal(world.scope, false);
  await tr.release();
  await raising;
  assert.equal(world.scope, true);
  assert.equal(scopeWashed(world), true, 'the lens remains down until the mast travels');
  const readings = new Set([scopeWashed(world)]);
  const stepping = sim.step(world, 4, {timeRate: 1, afterTick: s => {
    readings.add(scopeWashed(s));
    assert.equal(scopeWashed(s), call('environment.scopeWashed', s));
  }});
  await tr.release();
  await stepping;
  assert.deepEqual([...readings].sort(), [false, true]);
  assert.equal(scopeWashed(world), false);
});
