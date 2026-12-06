// Objective text captured from the unchanged TypeScript at 80f43cf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {objectiveState} from '../src/worker-readings.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./objective-readings.json', import.meta.url), 'utf8')).cases;
const patrol = f => Object.assign(createGame(f.mission, f.seed, f.options), structuredClone(f.patch));

test('the page objective reader uses its worker answer and keeps the cached record intact', () => {
  const page = {}, expected = {label: 'Worker objective', text: 'Worker text', progress: '3/7', advice: 'Worker advice'};
  rememberReadings(page, fixtureReadings({objective: expected}));
  assert.deepEqual(objectiveState(page), expected);
  objectiveState(page).advice = 'Changed page copy';
  assert.deepEqual(objectiveState(page), expected);
  rememberReadings(page, fixtureReadings({objective: null}));
  assert.throws(() => objectiveState(page), /no mission site/);
});

for (const [how, via] of SOURCES) test('worker objective readings preserve 560 panels with the new surface rescue interval, ' + how, async () => {
  assert.equal(fixtures.length, 560);
  assert.equal(new Set(fixtures.map(f => f.mission)).size, 12);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world: patrol(f)});});
    assert.ok(!reply.error, reply.error);
    const expected=f.mission==='surface-rescue' && f.expected?.advice==='Hold position. Transfers every 9 seconds.'
      ? {...f.expected,advice:'Hold position. Transfers every 18 seconds.'}
      : f.expected;
    assert.deepEqual(reply.readings.objective, expected, f.mission + ': ' + f.name);
  }
});

for (const [how, via] of SOURCES) test('objective readings follow create, restore and each tick as a survey advances, ' + how, async () => {
  const sim = await elmSimulation(transport(via), strict);
  const starting = fixtures.filter(f => f.name === 'starting' && !f.options.difficulty.longPatrol);
  assert.equal(starting.length, 12);
  for (const f of starting) {
    const world = await sim.create(f.mission, f.seed, f.options);
    assert.deepEqual(objectiveState(world), f.expected);
    const restored = await sim.restore(JSON.stringify(world));
    assert.ok(restored);
    assert.deepEqual(objectiveState(restored), f.expected);
  }
  const base = createGame('survey', 7), site = base.site;
  Object.assign(base, {x: site.x + 60, y: site.y, depth: site.depth - 25,
    targetDepth: site.depth - 25, speed: 1, targetSpeed: 1});
  if (base.search) base.search.located = true;
  base.operation.scan = .9;
  base.drone.mode = 'lost';
  const world = await sim.restore(JSON.stringify(base));
  assert.ok(world);
  const before = objectiveState(world).progress;
  let ticks = 0;
  await sim.step(world, 2, {timeRate: 1, afterTick: s => {
    ticks++;
    assert.deepEqual(objectiveState(s), call('sim.readings', s).objective);
  }});
  assert.ok(ticks > 1);
  assert.notEqual(objectiveState(world).progress, before);
  assert.match(objectiveState(world).advice, /Scanning/);
});
