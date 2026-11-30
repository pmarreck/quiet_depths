// Per-frame keel geometry stays in the renderer and paired with Elm.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getSoundings} from '../src/soundings-reading.js';
import {createGame, call} from './elm-sim.mjs';
import {seeded, sameResults} from './sim-harness.mjs';

test('renderer soundings equal Elm across chart seeds, hull pitch and ROV positions', () => {
  assert.equal(readFileSync(new URL('../typescript/soundings-reading.ts', import.meta.url), 'utf8').split('\n')[0],
    '// Mirrored geometry in elm/Sim/PatrolCreate.elm: change both; tests/soundings-reading-parity.test.mjs holds them equal.');
  const s = createGame('recon', 7), random = seeded(181), seeds = [undefined, 0, 12, 4294967295];
  for (let i = 0; i < 512; i++) {
    Object.assign(s, {x: (random() - .5) * 32000, y: (random() - .5) * 32000, depth: random() * 280,
      pitch: i % 4 ? (random() - .5) * .64 : [-.32, 0, .32][i % 3]});
    Object.assign(s.drone, {x: s.x + (random() - .5) * 100, y: s.y + (random() - .5) * 100, depth: random() * 280});
    if (seeds[i % seeds.length] === undefined) delete s.environment.chartSeed;
    else s.environment.chartSeed = seeds[i % seeds.length];
    sameResults([getSoundings(s), getSoundings(s, true)],
      [call('patrolCreate.getSoundings', s, false), call('patrolCreate.getSoundings', s, true)]);
  }
});
