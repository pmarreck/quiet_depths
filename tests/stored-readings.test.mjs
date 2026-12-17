import assert from 'node:assert/strict';
import {test} from 'node:test';
import {call, createGame, restore, save, step} from './elm-sim.mjs';
import {elm} from './sim-harness.mjs';

const minimumNormal = 2 ** -1022;
const invalid = [
  NaN, Infinity, -Infinity, Number.MAX_VALUE, -Number.MAX_VALUE,
  Number.MIN_VALUE, -Number.MIN_VALUE, minimumNormal, -minimumNormal,
];

const instants = [
  'gunLoudUntil', 'crewQuietUntil', 'unpoweredSince', 'nextLightningAt',
  'tubeReadyAt.port', 'tubeReadyAt.starboard', 'collisionHits.ground',
];
const onBoat = new Set(['gunLoudUntil', 'unpoweredSince', 'collisionHits.ground', 'propAngle', 'propRpm', 'cavitation']);

for (const key of [...instants, 'gun.cooldown', 'propAngle', 'propRpm', 'cavitation']) {
  test(key + ' checks the numeric domain on load and restore', async () => {
    const [field, nested] = key.split('.');
    const game = createGame('recon', 31);
    game.time = 5;
    const sample = value => ({
      ...game, [field]: nested ? {...game[field], [nested]: value} : value,
    });
    const read = s => nested ? s[field][nested] : s[field];
    const rejected = [...invalid];
    const accepted = [-0, 0, 0.25, 1];
    if (key === 'propRpm' || key === 'propAngle') accepted.push(-1);
    else rejected.unshift(-1);
    if (key === 'unpoweredSince' || key === 'collisionHits.ground') rejected.push(5.01);
    if (key === 'cavitation') rejected.push(1.01);
    for (const value of rejected) {
      assert.throws(() => call('world.roundTrip', sample(value)), /invalid|outside/i, String(value));
      assert.equal(restore(save(sample(value))), null, String(value));
    }
    const expected = accepted.map(v => v === 0 ? 0 : v);
    assert.deepEqual(accepted.map(v => read(call('world.roundTrip', sample(v)))), expected);
    assert.deepEqual(accepted.map(v => read(restore(save(sample(v))))), expected);
    if (onBoat.has(key)) {
      const samples = [...rejected, ...accepted].map(value => [sample(value), game.time]);
      const boats = await elm('boat.roundTrip', samples);
      assert.deepEqual(boats.map(s => s && read(s)), [...rejected.map(() => null), ...expected]);
    }
  });
}

test('dive controls and vertical motion settle before underflow in either direction', () => {
  for (const sign of [-1, 1]) {
    const s = createGame('recon', 31);
    Object.assign(s, {
      speed: 0, targetSpeed: 0, depth: 12, targetDepth: 12, water: 0,
      verticalSpeed: sign * 1.1 * minimumNormal, planes: 0, pitch: 0, ballast: 0,
    });
    step(s, 0.25);
    assert.deepEqual([s.ballast, s.planes, s.pitch, s.verticalSpeed], [0, 0, 0, 0]);
    assert.ok(restore(save(s)));
  }
});

test('turning through the wind settles heel and sheet on both tacks', () => {
  for (const sign of [-1, 1]) {
    const s = createGame('survey', 1972, {weather: 'clear', changing: false, timeOfDay: 'day'});
    const yacht = () => s.ships.find(v => v.id === 'regatta-1');
    const previous = sign * 1.1 * minimumNormal;
    // At six degrees per second the boat comes head to wind after one tick.
    Object.assign(yacht(), {
      heading: 90 + sign * 1.5, speed: 0, roll: previous,
      sailing: {course: 90 - sign * 48, tack: sign, sheet: previous},
    });
    step(s, 0.25);
    assert.deepEqual([yacht().heading, yacht().roll, yacht().sailing.sheet], [90, 0, 0]);
    assert.ok(restore(save(s)));
  }
});
