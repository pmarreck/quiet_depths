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

for (const [field, drone] of [['collisionCooldown', false], ['collisionCooldown', true], ['criticalExposure', false], ['pingAge', false]]) {
  test((drone ? 'ROV ' : 'boat ') + field + ' accepts only nonnegative representable time', async () => {
    const patrol = createGame('recon', 37);
    const withTime = value => drone
      ? {...patrol, drone: {...patrol.drone, [field]: value}}
      : {...patrol, [field]: value};
    const time = state => (drone ? state.drone : state)[field];
    const invalid = [-1, NaN, Infinity, -Infinity, Number.MAX_VALUE, 2 ** -1022, Number.MIN_VALUE];
    const reason = field === 'collisionCooldown' ? /invalid cooldown duration/ : /invalid elapsed time/;
    for (const value of invalid) {
      assert.throws(() => call('world.roundTrip', withTime(value)), reason);
      assert.equal(restore(save(withTime(value))), null);
    }
    for (const value of [-0, 0, 0.25, 20, 999]) {
      assert.equal(time(call('world.roundTrip', withTime(value))), value === 0 ? 0 : value);
    }
    if (field !== 'pingAge') {
      const boats = await elm('boat.roundTrip', [...invalid, -0, 0.25].map(value => [withTime(value), patrol.time]));
      assert.deepEqual(boats.slice(0, invalid.length), invalid.map(() => null));
      assert.deepEqual(boats.slice(-2).map(time), [0, 0.25]);
    }
  });
}

test('a restored sub and ROV finish collision cooldowns independently while sonar age advances', () => {
  const s = createGame('recon', 39);
  s.collisionCooldown = 0.5;
  s.drone.collisionCooldown = 0.25;
  s.pingAge = 1;
  const game = restore(save(s));
  const timers = w => [w.collisionCooldown, w.drone.collisionCooldown, w.pingAge];
  assert.deepEqual(timers(game), [0.5, 0.25, 1]);
  step(game, 0.25);
  assert.deepEqual(timers(game), [0.25, 0, 1.25]);
  step(game, 0.25);
  assert.deepEqual(timers(JSON.parse(save(game))), [0, 0, 1.5]);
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
