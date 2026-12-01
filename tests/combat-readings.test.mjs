// Displayed bearings and tuning captured from the unchanged TypeScript engine.
// These fixtures test the UI contract without pinning this engine's atan2 bits.
import {test} from 'node:test';
import {fixtureReadings} from './reading-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {armingTime, maxRun, firingBearing} from '../src/combat.js';
import {deg} from '../src/panel-readings.js';
import {rememberReadings, readingsOf} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixture = JSON.parse(readFileSync(new URL('./combat-readings.json', import.meta.url), 'utf8'));
const patrol = f => Object.assign(createGame(f.mission, f.seed), structuredClone(f.patch));
const check = (readings, expected) => {
  assert.equal(readings.maxRun, fixture.maxRun);
  assert.equal(readings.armingTime, fixture.armingTime);
  assert.deepEqual(readings.firingBearings.map(v => ({id: v.id, displayed: deg(v.bearing)})), expected.bearings);
};

test('page weapon readers use worker answers, including arbitrary contact IDs', () => {
  // Deliberately unlike the rule constants and contact estimates. Recomputing
  // either the bearing or tuning would fail, even if the page had a world.
  const page = {};
  rememberReadings(page, fixtureReadings({extraction: {whenArmed: {ask: false, armed: true}, whenDisarmed: {ask: false, armed: false},
    offered: false, partialCredit: false, partialSummary: null},
  drone: {...fixtureReadings({}).drone, deployReason: 'unused'}, combat: {maxRun: 1234, armingTime: 8, firingBearings: [{id: '__proto__', bearing: 19}, {id: 'constructor', bearing: 217}]}}));
  assert.equal(maxRun(page), 1234);
  assert.equal(armingTime(page), 8);
  assert.equal(firingBearing(page, {id: '__proto__'}), 19);
  assert.equal(firingBearing(page, {id: 'constructor'}), 217);
  assert.throws(() => firingBearing(page, {id: 'missing'}), /no firing bearing/);
});

for (const [how, via] of SOURCES) test('worker weapon readings preserve TypeScript display answers, ' + how, async () => {
  assert.equal(fixture.cases.length, 12);
  assert.equal(fixture.cases.reduce((n, f) => n + f.bearings.length, 0), 96);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixture.cases) {
    const reply = await new Promise(resolve => { answer = resolve; tr.send({kind: 'load', world: patrol(f)}); });
    assert.ok(!reply.error, reply.error);
    check(reply.readings.combat, f);
  }
});

for (const [how, via] of SOURCES) test('weapon readings follow create, restore and every tick, ' + how, async () => {
  const sim = await elmSimulation(transport(via), strict);
  const fresh = await sim.create('intercept', 7);
  assert.equal(maxRun(fresh), fixture.maxRun);
  assert.equal(armingTime(fresh), fixture.armingTime);
  assert.deepEqual(readingsOf(fresh).combat.firingBearings, []);
  const f = fixture.cases.find(f => f.patch.time === 15), world = await sim.restore(JSON.stringify(patrol(f)));
  assert.ok(world);
  check(readingsOf(world).combat, f);
  const before = firingBearing(world, {id: 'target-1'});
  let ticks = 0;
  await sim.step(world, 2, {timeRate: 1, afterTick: s => {
    ticks++;
    assert.deepEqual(readingsOf(s).combat, call('sim.readings', s).combat);
  }});
  assert.ok(ticks > 1);
  assert.notEqual(firingBearing(world, {id: 'target-1'}), before, 'the moving fix advances its firing bearing');
});
