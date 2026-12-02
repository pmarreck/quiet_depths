// Answers captured from the unchanged TypeScript at 80f43cf. Boundary loads
// exercise typed worlds directly; ordinary restore still validates real saves.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call, refreshReadings} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {depthLimit, pressureLevel, rememberReadings, readingsOf, reconStatus, reconFootprint, reconChart} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixture = name => JSON.parse(readFileSync(new URL('./' + name + '-readings.json', import.meta.url), 'utf8'));
const pressure = fixture('pressure'), recon = fixture('recon');
const reconWorld = f => Object.assign(createGame('recon', 7, f.options), {
  time: 900, depth: f.depth, recon: {...structuredClone(recon.states[f.phase]), cooldownUntil: 900 + f.remaining},
});

test('page pressure and recon readers use worker answers without rule inputs', () => {
  const page = {};
  const panel = {phase: 'tasking', title: 'Worker title', detail: 'Worker detail', progress: .37,
    canRequest: true, cooldownRemaining: 12.25, linkLabel: 'Worker link'};
  rememberReadings(page, fixtureReadings({pressure: {depthLimit: 123, level: 2}, recon: {panel, footprint: 8000, settled: false}}));
  assert.equal(depthLimit(page), 123);
  assert.equal(pressureLevel(page), 2);
  assert.equal(reconFootprint(page), 8000);
  assert.deepEqual(reconStatus(page), panel);
  const displayed = reconStatus(page);
  displayed.title = 'Edited page copy';
  assert.deepEqual(reconStatus(page), panel, 'the page cannot mutate a cached panel');
});

test('only settled recon tasks display a prepared next square, including absent selections', () => {
  const area = {x: 1000, y: 2000, size: 10000}, next = {x: -3000, y: 100, size: 10000};
  const world = createGame('recon', 7);
  for (const [phase, state] of Object.entries(recon.states)) {
    world.recon = structuredClone(state);
    refreshReadings(world);
    const settled = ['idle', 'complete', 'failed'].includes(phase);
    for (const held of [area, null]) for (const selected of [next, null]) {
      const chart = reconChart(world, held, selected);
      assert.equal(chart.area, settled ? selected || held : held);
      assert.equal(chart.active, !settled);
    }
  }
});

for (const [how, via] of SOURCES) test('worker pressure readings preserve 90 TypeScript boundary answers, ' + how, async () => {
  assert.equal(pressure.cases.length, 90);
  assert.deepEqual([...new Set(pressure.cases.map(f => f.expected.level))].sort(), [0, 1, 2]);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of pressure.cases) {
    const world = Object.assign(createGame('recon', 7), f.patch);
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world});});
    assert.ok(!reply.error, reply.error);
    assert.deepEqual(reply.readings.pressure, f.expected, JSON.stringify(f.patch));
  }
});

for (const [how, via] of SOURCES) test('worker recon readings preserve all nine TypeScript phases and radio boundaries, ' + how, async () => {
  assert.equal(recon.cases.length, 252);
  assert.equal(Object.keys(recon.states).length, 9);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of recon.cases) {
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world: reconWorld(f)});});
    assert.ok(!reply.error, reply.error);
    const {settled, ...observed} = reply.readings.recon;
    assert.equal(settled, ['idle', 'complete', 'failed'].includes(f.phase));
    assert.deepEqual(observed, f.expected, [f.phase, f.options.weather, f.depth, f.remaining].join(':'));
  }
});

for (const [how, via] of SOURCES) test('pressure and recon readings follow create, restore, action replies and every tick, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting;
  const creating = sim.create('recon', 7, {weather: 'clear', timeOfDay: 'day', changing: false});
  await tr.release();
  const fresh = await creating;
  assert.equal(depthLimit(fresh), 220);
  assert.equal(reconStatus(fresh).phase, 'idle');
  const base = Object.assign(structuredClone(fresh), {depth: 0, targetDepth: 0, speed: 0, targetSpeed: 0, hull: 50, outerHull: 50});
  const restoring = sim.restore(JSON.stringify(base));
  await tr.release();
  const world = await restoring;
  assert.ok(world);
  assert.equal(depthLimit(world), pressure.cases.find(f => f.patch.hull === 50 && f.patch.outerHull === 50).expected.depthLimit);
  assert.equal(pressureLevel(world), 0);
  const requesting = sim.act(world, {kind: 'requestRecon', area: {x: 0, y: 2000, size: reconFootprint(world)}});
  assert.equal(reconStatus(world).phase, 'idle', 'the held reply has not changed page readings');
  await tr.release();
  assert.equal(await requesting, true);
  assert.equal(reconStatus(world).phase, 'queued');
  assert.equal(reconStatus(world).canRequest, false);
  let ticks = 0;
  const stepping = sim.step(world, 2, {timeRate: 1, afterTick: s => {
    ticks++;
    const expected = call('sim.readings', s);
    assert.deepEqual(readingsOf(s).pressure, expected.pressure);
    assert.deepEqual(readingsOf(s).recon, expected.recon);
  }});
  await tr.release();
  await stepping;
  assert.ok(ticks > 1);
  assert.equal(reconStatus(world).phase, 'uplinking');
  assert.ok(reconStatus(world).progress > 0);
  const deep = Object.assign(structuredClone(fresh), {hull: 50, outerHull: 50, depth: 126.01,
    targetDepth: 100, verticalSpeed: -3, speed: 0, targetSpeed: 0});
  const loading = sim.restore(JSON.stringify(deep));
  await tr.release();
  const rising = await loading;
  assert.ok(rising);
  assert.equal(pressureLevel(rising), 1);
  const levels = new Set([pressureLevel(rising)]);
  const ascent = sim.step(rising, 2, {timeRate: 1, afterTick: s => {
    levels.add(pressureLevel(s));
    assert.equal(pressureLevel(s), call('pressure.pressureLevel', s));
  }});
  await tr.release();
  await ascent;
  assert.deepEqual([...levels].sort(), [0, 1], 'each tick reads the boat crossing back inside tolerance');
});
