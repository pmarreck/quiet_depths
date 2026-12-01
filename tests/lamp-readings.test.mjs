// Lamp facts captured from the unchanged TypeScript at 80f43cf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {stationLamp, signalHail} from '../src/convoy-watch.js';
import {copyPercent, lampLit, lampRange, reportRadius, matchingBearing} from '../src/signal-lamp.js';
import {readingsOf, rememberReadings} from '../src/worker-readings.js';
import {bearing} from '../src/mechanics.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./lamp-readings.json', import.meta.url), 'utf8')).cases;
const patrol = f => Object.assign(createGame(f.mission, f.seed, f.options), structuredClone(f.patch));

test('page lamp readers use worker choices and facts without recomputing their rules', () => {
  const a = {estimate: {sender: 'ally'}}, c = {estimate: {sender: 'convoy'}};
  const page = {alliedLamp: {message: a}, convoy: {message: c}};
  rememberReadings(page, fixtureReadings({lamp: {selected: 'convoy', lit: true, copyPercent: 73,
    range: 1234, hail: 'Worker hail', pin: {radius: 987, contact: 'constructor'}}}));
  assert.equal(stationLamp(page), c, 'the worker selects a record; the page retains its identity');
  assert.equal(copyPercent(page), 73);
  assert.equal(lampLit(page), true);
  assert.equal(lampRange(page), 1234);
  assert.equal(signalHail(page), 'Worker hail');
  assert.equal(reportRadius(page), 987);
  assert.equal(matchingBearing(page), 'constructor');
  rememberReadings(page, fixtureReadings({lamp: {selected: null, lit: false, copyPercent: 0, range: 0, hail: null, pin: null}}));
  assert.equal(stationLamp(page), undefined);
  assert.equal(matchingBearing(page), undefined);
  assert.throws(() => reportRadius(page), /no lamp pin/);
  assert.throws(() => signalHail(page), /no hail/);
  assert.throws(() => rememberReadings(page, fixtureReadings({lamp: {selected: 'unknown'}})), /Invalid worker readings/);
});

for (const [how, via] of SOURCES) test('worker lamp readings preserve 472 TypeScript selection, flash, copy and pin cases, ' + how, async () => {
  assert.equal(fixtures.length, 472);
  assert.deepEqual([...new Set(fixtures.map(f => f.expected.selected))].sort(), ['allied', 'convoy', null].sort());
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world: patrol(f)});});
    assert.ok(!reply.error, f.name + ': ' + reply.error);
    assert.deepEqual(reply.readings.lamp, f.expected, f.name);
  }
});

for (const [how, via] of SOURCES) test('lamp readings follow restore and held ticks as the selected message flashes and is copied, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting;
  const f = fixtures.find(f => f.name === 'flash convoy:0:0'), base = patrol(f);
  base.convoy.number = 1;
  base.convoy.next = base.time + 1000;
  base.alliedLamp.lastIssue = base.time;
  const restoring = sim.restore(JSON.stringify(base));
  await tr.release();
  const world = await restoring;
  assert.ok(world);
  assert.equal(stationLamp(world), world.convoy.message);
  assert.equal(copyPercent(world), 0);
  const sender = world.ships.find(v => v.id === stationLamp(world).estimate.sender);
  world.towerAngle = bearing(world, sender) - world.heading;
  const lit = new Set();
  let ticks = 0;
  const stepping = sim.step(world, 6, {observation: 'tower', lampInView: sender.id, timeRate: 1, afterTick: s => {
    ticks++;
    lit.add(lampLit(s));
    assert.deepEqual(readingsOf(s).lamp, call('sim.readings', s).lamp);
  }});
  assert.equal(copyPercent(world), 0, 'the held reply has not changed the page');
  await tr.release();
  await stepping;
  assert.ok(ticks > 1);
  assert.ok(copyPercent(world) > 0);
  assert.equal(lit.size, 2, 'the ticks include light and dark Morse intervals');
});
