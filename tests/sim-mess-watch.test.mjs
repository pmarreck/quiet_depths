import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from './elm-sim.mjs';
import {missions} from '../typescript/mission-catalog.ts';
import {crewPeriod, messLine, messClips} from '../src/mess-watch.js';
import {elm, sameResults} from './sim-harness.mjs';

test('new games start with no shock rather than an undefined one', () => {
  for (const {id} of missions) assert.equal(createGame(id, 3, {weather: 'clear', timeOfDay: 'day', changing: false}).shock, 0, id);
});

test('the mess deck\'s routine, lines and clips match', async () => {
  const hours = [-1, -0, NaN, Infinity, 5.999, 6, 6.999, 7, 7.999, 8, 12, 12.549, 12.55, 13.999, 14, 14.999, 15, 18, 18.549, 18.55, 18.999, 19, 22.999, 23, 23.249, 23.25, 24];
  for (let h = 0; h < 24.5; h += .05) hours.push(h);
  sameResults(await elm('messWatch.crewPeriod', hours.map(h => [h])), hours.map(h => crewPeriod(h)));
  const lines = [];
  for (const period of ['breakfast', 'coffee', 'meal', 'sleep', 'music', 'lights-out', null])
    for (const choice of [-.5, -0, 0, .2, .4999, .5, .99, 1, 1.5, NaN, Infinity])
      for (const last of [null, 'coffee', 'eggs', 'mess-a', 'steak', 'nope']) lines.push([period, choice, last]);
  const expectedLines = lines.map(([p, c, l]) => messLine(p, c, l ?? undefined) ?? null);
  assert.ok(expectedLines.some(l => l === null) && new Set(expectedLines).size > 8, 'lines and silences');
  sameResults(await elm('messWatch.messLine', lines), expectedLines);
  sameResults(await elm('messWatch.messClips'), [messClips]);
});
