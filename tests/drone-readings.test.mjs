// Launch refusal boundaries and priority recorded from the old TypeScript engine.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {droneDeployReason} from '../src/systems.js';
import {rememberReadings, readingsOf} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./drone-readings.json', import.meta.url), 'utf8')).cases;
const patrol = ({input}) => {
  const s = createGame('recon', 7), {enabled, speed, depth, ...drone} = input;
  Object.assign(s, {speed, depth});
  Object.assign(s.drone, drone);
  if (enabled === undefined) delete s.difficulty.drone; else s.difficulty.drone = enabled;
  return s;
};

test('the page reads the worker launch reason without inspecting a boat', () => {
  const s = {}, base = createGame('recon', 7);
  rememberReadings(s, {...readingsOf(base), drone: {...readingsOf(base).drone, deployReason: 'The worker decided this.'}});
  assert.equal(droneDeployReason(s), 'The worker decided this.');
});

for (const [how, via] of SOURCES) test('worker ROV launch readings match all old boundaries and priorities, ' + how, async () => {
  assert.equal(fixtures.length, 180);
  assert.equal(new Set(fixtures.map(f => f.expected)).size, 9);
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  for (const f of fixtures) {
    const reply = await new Promise(resolve => { answer = resolve; tr.send({kind: 'load', world: patrol(f)}); });
    assert.ok(!reply.error, reply.error);
    assert.equal(reply.readings.drone.deployReason, f.expected, JSON.stringify(f.input));
  }
});

for (const [how, via] of SOURCES) test('launch readings change only with their action reply and follow each tick, ' + how, async () => {
  const tr = transport({...via, hold: true}), starting = elmSimulation(tr, strict);
  await tr.release();
  const sim = await starting, ready = fixtures.find(f => f.expected === '');
  const restoring = sim.restore(JSON.stringify(patrol(ready)));
  await tr.release();
  const world = await restoring;
  assert.ok(world);
  assert.equal(droneDeployReason(world), '');
  const deploying = sim.act(world, {kind: 'deployDrone'});
  assert.equal(droneDeployReason(world), '', 'the action has not landed');
  await tr.release();
  assert.equal(await deploying, true);
  assert.equal(droneDeployReason(world), 'Drone is already outside.');
  let ticks = 0;
  const stepping = sim.step(world, 1, {timeRate: 1, afterTick: s => {
    ticks++;
    assert.equal(droneDeployReason(s), call('systems.droneDeployReason', s));
  }});
  await tr.release();
  await stepping;
  assert.ok(ticks > 1);
});
