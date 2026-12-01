// Tube readiness captured from the unchanged TypeScript at 80f43cf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, heardContact, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {torpedoTubes} from '../src/torpedo-tubes.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixture = JSON.parse(readFileSync(new URL('./tube-readings.json', import.meta.url), 'utf8'));

test('the page tube reader uses its worker answer and preserves the cached record', () => {
  const page = {}, expected = {port: null, starboard: 7, next: 'starboard'};
  rememberReadings(page, fixtureReadings({tubes: expected}));
  assert.deepEqual(torpedoTubes(page), expected);
  torpedoTubes(page).starboard = 0;
  assert.deepEqual(torpedoTubes(page), expected);
  assert.throws(() => rememberReadings(page, fixtureReadings({tubes: {...expected, next: 'stern'}})), /Invalid worker readings/);
});

for (const [how, via] of SOURCES) test('worker tube readings preserve 200 TypeScript readiness and ammunition boundaries, ' + how, async () => {
  assert.equal(fixture.cases.length, 200);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixture.cases) {
    const world = Object.assign(createGame('recon', 7), f.patch);
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world});});
    assert.ok(!reply.error, reply.error);
    assert.deepEqual(reply.readings.tubes, f.expected, JSON.stringify(f.patch));
  }
});

for (const [how, via] of SOURCES) test('tube readings follow create, restore, held launches and each reload tick, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting;
  const creating = sim.create('intercept', 7);
  await tr.release();
  const fresh = await creating;
  assert.deepEqual(torpedoTubes(fresh), {port: 0, starboard: 0, next: 'port'});
  const base = structuredClone(fresh), target = base.ships.find(v => v.id === 'cobalt');
  base.contacts = [heardContact({id: target.id, bearing: 20, x: target.x, y: target.y, range: 1000})];
  const restoring = sim.restore(JSON.stringify(base));
  await tr.release();
  const world = await restoring;
  assert.ok(world);
  const first = sim.act(world, {kind: 'fire', id: target.id});
  assert.equal(torpedoTubes(world).next, 'port', 'the held reply has not consumed the ready tube');
  await tr.release();
  assert.equal(await first, true);
  assert.deepEqual(torpedoTubes(world), {port: fixture.reloadSeconds, starboard: 0, next: 'starboard'});
  const second = sim.act(world, {kind: 'fire', id: target.id});
  await tr.release();
  assert.equal(await second, true);
  assert.deepEqual(torpedoTubes(world), {port: fixture.reloadSeconds, starboard: fixture.reloadSeconds, next: null});
  const countdown = new Set();
  const stepping = sim.step(world, 2, {timeRate: 1, afterTick: s => {
    countdown.add(torpedoTubes(s).port);
    assert.deepEqual(torpedoTubes(s), call('torpedoTubes.tubes', s));
  }});
  await tr.release();
  await stepping;
  assert.ok(countdown.size > 1);
  assert.ok(torpedoTubes(world).port < fixture.reloadSeconds);
});
