// Expected extraction readings were captured from the unchanged TypeScript
// engine before its rules moved. The worker transports must send those answers;
// the page's readers must need only those answers and presentation state.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {earlyEndOffered, extractionPrompt, partialCredit, partialSummary} from '../src/early-end.js';
import {rememberReadings, readingsOf} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./extraction-readings.json', import.meta.url), 'utf8')).cases;
const combat = {maxRun: 4320, armingTime: 4, firingBearings: []};
const patrol = fixture => Object.assign(createGame(fixture.mission, fixture.seed), structuredClone(fixture.patch));

test('page extraction readers use only worker answers and their dialog latch', () => {
  assert.equal(fixtures.length, 108);
  for (const f of fixtures) {
    const page = {mission: f.mission};
    rememberReadings(page, {extraction: f.expected, combat, drone: {deployReason: 'unused'}});
    assert.deepEqual(extractionPrompt(true, page), f.expected.whenArmed);
    assert.deepEqual(extractionPrompt(false, page), f.expected.whenDisarmed);
    assert.equal(earlyEndOffered(page), f.expected.offered);
    assert.equal(partialCredit(page), f.expected.partialCredit);
    if (f.expected.partialSummary === null) assert.throws(() => partialSummary(page), /no partial credit/);
    else assert.equal(partialSummary(page), f.expected.partialSummary);
  }
  assert.throws(() => readingsOf({}), /no worker readings/);
  assert.throws(() => rememberReadings({}, {extraction: {offered: true}}), /Invalid worker readings/);
});

for (const [how, via] of SOURCES) test('the worker sends TypeScript-verified extraction readings, ' + how, async () => {
  // Some cases intentionally pair an unfinished objective with extraction.
  // Restore rejects those saves; load exercises the typed world and readings
  // without changing or weakening the save validator.
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  const exchange = command => new Promise(resolve => { answer = resolve; tr.send(command); });
  for (const f of fixtures) {
    const reply = await exchange({kind: 'load', world: patrol(f)});
    assert.ok(!reply.error, reply.error);
    assert.deepEqual(reply.readings.extraction, f.expected, f.mission + ': ' + f.name);
    const world = reply.world ?? reply.changes.set;
    assert.ok(!('readings' in world), 'derived readings stay outside saves and world digests');
  }
});

for (const [how, via] of SOURCES) test('every mission starts and restores with worker readings, ' + how, async () => {
  const sim = await elmSimulation(transport(via), strict);
  const initial = fixtures.filter(f => f.name === 'starting');
  assert.equal(initial.length, 12);
  for (const f of initial) {
    const world = await sim.create(f.mission, f.seed);
    assert.deepEqual(readingsOf(world).extraction, f.expected);
    const restored = await sim.restore(JSON.stringify(world));
    assert.ok(restored);
    assert.deepEqual(readingsOf(restored).extraction, f.expected);
  }
});

for (const [how, via] of SOURCES) test('each tick hook reads the rules for its own world, ' + how, async () => {
  const f = fixtures.find(f => f.mission === 'recon' && f.name === 'just inside');
  const base = patrol(f);
  Object.assign(base, {heading: 90, targetHeading: 90, targetSpeed: 4, speed: 4});
  const sim = await elmSimulation(transport(via), strict), world = await sim.restore(JSON.stringify(base));
  assert.ok(world);
  let ticks = 0;
  await sim.step(world, 2, {timeRate: 1,
    beforeTicks: s => assert.equal(readingsOf(s).extraction.whenArmed.ask, true),
    afterTick: s => {
      ticks++;
      assert.deepEqual(readingsOf(s).extraction, call('earlyEnd.readings', s));
      assert.equal(readingsOf(s).extraction.whenArmed.ask, false, 'the boat left the pickup circle');
    },
  });
  assert.ok(ticks > 1);
});

for (const [how, via] of SOURCES) test('action readings change when their held reply lands, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting, f = fixtures.find(f => f.mission === 'recon' && f.name === 'inside');
  const restoring = sim.restore(JSON.stringify(patrol(f)));
  await tr.release();
  const world = await restoring;
  assert.equal(earlyEndOffered(world), true);
  const ending = sim.act(world, {kind: 'endPatrolEarly'});
  assert.equal(earlyEndOffered(world), true, 'the reply has not arrived');
  await tr.release();
  assert.equal(await ending, 'withdrawn');
  assert.equal(earlyEndOffered(world), false);
  assert.equal(world.status, 'withdrawn');
});

test('a worker world without complete readings is refused', async () => {
  const tr = transport();
  const broken = {send: c => tr.send(c), listen: listener => tr.listen(reply => {
    const damaged = {...reply};
    if (reply.world) delete damaged.readings;
    listener(damaged);
  })};
  const sim = await elmSimulation(broken, strict);
  await assert.rejects(sim.create('recon', 1), /Invalid worker readings/);
});
