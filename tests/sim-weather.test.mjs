import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as env from '../src/environment.js';
import {environment as weatherRules} from './elm-modules.mjs';
import {elm, sameResults, seeded} from './sim-harness.mjs';
import {surfaceMotion} from './surface-reference.mjs';

const times = ['dawn', 'day', 'dusk', 'night'], weathers = ['clear', 'cloudy', 'rain', 'storm'];

// Saved conditions: setup choices, older saves without a start day, the
// first days of 1972, Christmas and New Year's Day 1973.
function conditions(random, i) {
  const c = weatherRules.makeEnvironment(Math.floor(random() * 2 ** 32), {timeOfDay: i % 5 ? times[i % 4] : 'random', weather: i % 7 ? weathers[i % 4] : 'random', changing: i % 6 !== 0});
  if (i % 11 === 0) delete c.startDay;
  if (i % 13 === 0) c.startDay = null;
  if (i % 17 === 0) c.startDay = [0, 359, 366][i % 3];
  return c;
}
// Times near each front's change and the end of its 75 s blend.
const when = (random, i) => [random() * 20000, 300 * Math.floor(random() * 60) + [0, -1e-9, 37.5, 75, 74.999, 299.999][i % 6], random() * 2880 * 3][i % 3];

test('the Elm weather and time tables match the TypeScript', async () => {
  assert.deepEqual((await elm('environment.constants'))[0], {WEATHER: {...env.WEATHER}, TIMES: {...env.TIMES}});
});

test('Elm hull motion, the periscope eye and soundings agree with the independent sea and hull model', async () => {
  const random = seeded(103), boats = [];
  for (let i = 0; i < 3000; i++) {
    const s = {environment: conditions(random, i), time: when(random, i), x: (random() - .5) * 4000, y: (random() - .5) * 4000, heading: random() * 360,
      depth: [random() * 20, 10 + random() * 6, random() * 2][i % 3], pitch: (random() - .5) * .3, scope: i % 4 !== 0};
    if (i % 3 === 0) s.wavePhase = random() * 900;
    if (i % 5 === 0) s.scopeTravel = random();
    if (i % 2) s.roll = (random() - .5) * .2;
    boats.push([s]);
  }
  const skies = await elm('environment.environmentAt', boats);
  const poses = boats.map(([s], i) => surfaceMotion(s, skies[i], s.time, true));
  sameResults(await elm('environment.boatSurfacePose', boats), poses);
  sameResults(boats.map(([s], i) => env.boatSurfacePose(s, skies[i])), poses);
  const eyes = boats.map(([s], i) => [{x: s.x, y: s.y, heading: s.heading, depth: s.depth, pitch: s.pitch, ...(i % 2 ? {roll: s.roll} : {})}, ...(i % 3 ? [{scope: s.scope, ...(s.scopeTravel === undefined ? {} : {scopeTravel: s.scopeTravel})}] : [])]);
  sameResults(await elm('environment.scopePosition', eyes), eyes.map(args => env.scopePosition(...args)));
  const soundings = [[230, 12], [230, 12, .7], [0, 0, 0], [NaN, 4], [80, 120, 32.5]];
  sameResults(await elm('environment.soundings', soundings), soundings.map(args => env.soundings(...args)));
});
