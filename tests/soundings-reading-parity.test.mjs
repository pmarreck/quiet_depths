// Recorded renderer answers qualify the Elm worker's keel readings.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {getSoundings} from '../src/worker-readings.js';
import {createGame, call, refreshReadings} from './elm-sim.mjs';
import {seeded, sameResults} from './sim-harness.mjs';

test('worker soundings preserve 1,024 recorded readings across chart seeds, hull pitch and ROV positions', () => {
  const s = createGame('recon', 7), random = seeded(181), seeds = [undefined, 0, 12, 4294967295], answers = [];
  for (let i = 0; i < 512; i++) {
    Object.assign(s, {x: (random() - .5) * 32000, y: (random() - .5) * 32000, depth: random() * 280,
      pitch: i % 4 ? (random() - .5) * .64 : [-.32, 0, .32][i % 3]});
    Object.assign(s.drone, {x: s.x + (random() - .5) * 100, y: s.y + (random() - .5) * 100, depth: random() * 280});
    if (seeds[i % seeds.length] === undefined) delete s.environment.chartSeed;
    else s.environment.chartSeed = seeds[i % seeds.length];
    refreshReadings(s);
    const readings = [getSoundings(s), getSoundings(s, true)];
    sameResults(readings, [call('patrolCreate.getSoundings', s, false), call('patrolCreate.getSoundings', s, true)]);
    for (const {waterDepth, referenceDepth, belowKeel, keelOffset} of readings) {
      answers.push([waterDepth, referenceDepth, belowKeel, keelOffset]);
    }
  }
  const bytes = JSON.stringify(answers, (_key, value) => Object.is(value, -0) ? '-0' : value);
  assert.equal(answers.length, 1024);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '978a8c8448056a2b38909a90d39f40c911bf4728f708d6f9017d28c1fcf52fef');
  const copy = getSoundings(s);
  copy.belowKeel += 17;
  assert.notEqual(getSoundings(s).belowKeel, copy.belowKeel);
});
