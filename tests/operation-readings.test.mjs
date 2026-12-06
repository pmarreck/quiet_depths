// Approach, station keeping and rescue criteria captured before deleting TS.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {operationApproach, operationConditions, rescueCriteria, rememberReadings, readingsOf} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
const fixtures = JSON.parse(readFileSync(new URL('./operation-readings.json', import.meta.url), 'utf8')).cases;
const patrol = f => Object.assign(createGame(f.mission, f.seed, f.options), structuredClone(f.patch));
const displayed = value => ({...value, conditions: value.conditions ? {...value.conditions, range: value.conditions.range.toFixed(3)} : null});

test('page operation readers use worker answers and keep their cached records intact', () => {
  const s = {}, operation = {approach: {x: 1, y: 2, depth: 3, radius: 4},
    conditions: {range: 123, depth: 50, onStation: true, holding: false},
    criteria: {closestRange: 7, farthestRange: 8, depthTolerance: 9, fastestKnots: 10, transferSeconds: 11}};
  rememberReadings(s, fixtureReadings({operation}));
  assert.deepEqual(operationApproach(s), operation.approach);
  assert.deepEqual(operationConditions(s), operation.conditions);
  assert.deepEqual(rescueCriteria(s), operation.criteria);
  operationApproach(s).x = 999;
  operationConditions(s).holding = true;
  rescueCriteria(s).closestRange = 999;
  assert.equal(operationApproach(s).x, 1);
  assert.equal(operationConditions(s).holding, false);
  assert.equal(rescueCriteria(s).closestRange, 7);
  rememberReadings(s, fixtureReadings({operation: {...operation, approach: null, conditions: null}}));
  assert.equal(operationApproach(s), null);
  assert.equal(operationConditions(s), null);
});

for (const [how, via] of SOURCES) test('worker operation readings match the old boundaries and criteria, ' + how, async () => {
  assert.equal(fixtures.length, 306);
  assert.ok(fixtures.some(f => f.expected.approach === null));
  assert.ok(fixtures.some(f => f.expected.conditions?.holding === true));
  assert.ok(fixtures.some(f => f.expected.conditions?.holding === false));
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const reply = await new Promise(resolve => { answer = resolve; tr.send({kind: 'load', world: patrol(f)}); });
    assert.ok(!reply.error, reply.error);
    const expected=f.expected.criteria.sinking
      ? {...f.expected,criteria:{...f.expected.criteria,transferSeconds:18}}
      : f.expected;
    assert.deepEqual(displayed(reply.readings.operation), expected, f.mission + ': ' + f.name);
  }
});

for (const [how, via] of SOURCES) test('operation readings describe each restored world and tick, ' + how, async () => {
  const f = fixtures.find(f => f.mission === 'surface-rescue' && !f.options.difficulty.longPatrol && f.name.startsWith('on station;'));
  const s = patrol(f);
  Object.assign(s, {speed: 4, targetSpeed: 4, heading: 90, targetHeading: 90});
  const sim = await elmSimulation(transport(via), strict), world = await sim.restore(JSON.stringify(s));
  assert.ok(world);
  const before = operationConditions(world).range;
  let ticks = 0;
  await sim.step(world, 2, {timeRate: 1, afterTick: w => {
    ticks++;
    assert.deepEqual(readingsOf(w).operation, call('sim.readings', w).operation);
  }});
  assert.ok(ticks > 1);
  assert.notEqual(operationConditions(world).range, before);
});
