// Periscope-wash answers captured from the unchanged TypeScript at 80f43cf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame, call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {scopeWashed, WEATHER} from '../src/environment.js';
import {SUB_DESIGN} from '../src/page-catalog.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {boatPoint,surfaceHeight,surfaceMotion} from './surface-reference.mjs';
const fixtures = JSON.parse(readFileSync(new URL('./scope-readings.json', import.meta.url), 'utf8')).cases;
const patrol = f => {
  const s = Object.assign(createGame(f.mission, f.seed, f.options), f.patch);
  for (const field of f.remove) delete s[field];
  return s;
};

function lensIsWet(world, sea, rough) {
  const {bridgeRoof,scopeEye,scopeZ}=SUB_DESIGN, stowed=bridgeRoof-.2;
  const travel=world.scopeTravel??Number(world.scope);
  const hull=surfaceMotion(world,sea,world.time,rough);
  const eye=boatPoint(hull,{side:0,forward:-scopeZ,down:-(stowed+travel*(scopeEye-stowed))});
  return -eye.depth<=surfaceHeight(eye.x,eye.y,world.time,sea,rough)+.15;
}

test('the page reads scope wash from the worker without reconstructing its geometry', () => {
  const page = {};
  for (const expected of [true, false]) {
    rememberReadings(page, fixtureReadings({optics: {scopeWashed: expected}}));
    assert.equal(scopeWashed(page), expected);
  }
});

for (const [how, via] of SOURCES) test('worker scope-wash readings check 672 captured lens and travel boundaries with the current sea, ' + how, async () => {
  assert.equal(fixtures.length, 672);
  assert.equal(fixtures.filter(f => f.expected).length, 300);
  assert.equal(fixtures.filter(f => !f.expected).length, 372);
  assert.ok(fixtures.some(f => f.remove.includes('scopeTravel')));
  const tr = transport(via);
  let answer;
  tr.listen(reply => answer(reply));
  const current = [];
  for (const f of fixtures) {
    const world=patrol(f);
    const oldSea={...WEATHER[f.options.weather],wavePhase:world.wavePhase,sampledAt:world.time};
    assert.equal(lensIsWet(world,oldSea,false),f.expected,JSON.stringify(f.patch));
    const reply = await new Promise(resolve => {answer = resolve; tr.send({kind: 'load', world});});
    assert.ok(!reply.error, reply.error);
    const expected=lensIsWet(world,reply.readings.environment,true);
    assert.equal(reply.readings.optics.scopeWashed, expected, JSON.stringify(f.patch));
    current.push(expected);
  }
  assert.ok(current.includes(true)&&current.includes(false));
  assert.ok(current.some((wet,i)=>wet!==fixtures[i].expected));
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
