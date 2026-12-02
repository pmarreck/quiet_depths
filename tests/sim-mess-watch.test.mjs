import {test} from 'node:test';
import assert from 'node:assert/strict';
import {call, createGame, restore, save, step} from './elm-sim.mjs';
import {missions} from '../src/mission-catalog.js';
import {messLine} from '../src/crew-ambience.js';
import {messClips} from '../src/page-catalog.js';
import {elm, sameResults} from './sim-harness.mjs';

test('new games start with no shock rather than an undefined one', () => {
  for (const {id} of missions) assert.equal(createGame(id, 3, {weather: 'clear', timeOfDay: 'day', changing: false}).shock, 0, id);
});

test('shock keeps its save format and stops exactly at zero', () => {
  const patrol = createGame('recon', 31);
  for (const shock of [-1, Number.MAX_VALUE, 2.2250738585072014e-308]) {
    assert.equal(restore(save({...patrol, shock})), null);
  }
  for (const shock of [-1, NaN, Infinity]) {
    assert.throws(() => call('world.roundTrip', {...patrol, shock}), /invalid shock duration/);
  }
  assert.ok(Object.is(call('world.roundTrip', {...patrol, shock: -0}).shock, 0));
  const resumed = restore(save({...patrol, shock: 0.5}));
  assert.equal(resumed?.shock, 0.5);
  step(resumed, 0.25);
  assert.equal(resumed.shock, 0.25);
  step(resumed, 0.25);
  assert.ok(Object.is(resumed.shock, 0));
  assert.equal(JSON.parse(save(resumed)).shock, 0);
});

test('sonar and photo cooldowns keep their save format and stop exactly at zero', () => {
  const patrol = createGame('recon', 33);
  for(const field of ['pingCooldown','photoCooldown']) {
    for(const invalid of [-1, NaN, Infinity, Number.MAX_VALUE, 2**-1022]) {
      assert.throws(() => call('world.roundTrip', {...patrol, [field]: invalid}), /invalid cooldown duration/);
      assert.equal(restore(save({...patrol, [field]: invalid})), null);
    }
    assert.ok(Object.is(call('world.roundTrip', {...patrol, [field]: -0})[field], 0));
  }
  const resumed = restore(save({...patrol, pingCooldown: 0.25, photoCooldown: 0.5}));
  step(resumed, 0.25);
  assert.deepEqual([resumed.pingCooldown, resumed.photoCooldown], [0, 0.25]);
  step(resumed, 0.25);
  const {pingCooldown, photoCooldown} = JSON.parse(save(resumed));
  assert.deepEqual([pingCooldown, photoCooldown], [0, 0]);
});

test('the mess deck\'s routine, lines and clips match', async () => {
  const lines = [];
  for (const period of ['breakfast', 'coffee', 'meal', 'sleep', 'music', 'lights-out', null])
    for (const choice of [-.5, -0, 0, .2, .4999, .5, .99, 1, 1.5, NaN, Infinity])
      for (const last of [null, 'coffee', 'eggs', 'mess-a', 'steak', 'nope']) lines.push([period, choice, last]);
  const expectedLines = lines.map(([p, c, l]) => messLine(p, c, l ?? undefined) ?? null);
  assert.ok(expectedLines.some(l => l === null) && new Set(expectedLines).size > 8, 'lines and silences');
  sameResults(await elm('messWatch.messLine', lines), expectedLines);
  sameResults(await elm('messWatch.messClips'), [messClips]);
});
