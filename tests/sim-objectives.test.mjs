import {test} from 'node:test';
import assert from 'node:assert/strict';
import {surveyCriteria, scanRate, addScan, surveyComplete} from '../src/wreck-survey.js';
import * as periscope from '../src/periscope.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// Each Elm objective reads the mission definition's own criteria, so these
// also confirm the Elm records are the ones the TypeScript reads.
const rolls = random => [0, .25, .4999999, .5, .75, .9999999, ...Array.from({length: 300}, random)].map(r => [r]);

test('Elm wreck survey scanning and completion match the TypeScript', async () => {
  const random = seeded(53), passes = [];
  for (const range of [99.999, 100]) for (const vertical of [31.999, 32]) for (const speed of [-3.0001, -3, -0.5, 0.4999, 0.5, 3, 3.0001])
    for (const sonar of [0, 19.999, 20, 64, 100]) passes.push([{range, vertical, speed, sonar}]);
  for (let i = 0; i < 1500; i++) passes.push([{range: random() * 150, vertical: random() * 50, speed: (random() - .5) * 8, sonar: random() * 100}]);
  sameResults(await elm('wreckSurvey.scanRate', passes), passes.map(([p]) => scanRate(p, surveyCriteria)));
  const scans = [[44, 1, 1], [44.9, .5, .2], [45, 1, 1], [0, 0, 0], [10, NaN, 1], ...Array.from({length: 500}, () => [random() * 50, random(), random() * 3])];
  sameResults(await elm('wreckSurvey.addScan', scans), scans.map(([scan, rate, dt]) => addScan(scan, rate, dt, surveyCriteria)));
  const ops = [];
  for (const scan of [0, 44.999, 45, 60, NaN]) for (const n of [0, 2, 3, 4]) ops.push([{scan, photoAngles: Array.from({length: n}, (_, i) => i * 60)}]);
  sameResults(await elm('wreckSurvey.surveyComplete', ops), ops.map(([op]) => surveyComplete(op, surveyCriteria)));
});

test('the Elm periscope raises, lowers and reaches the eye height the TypeScript does', async () => {
  const random = seeded(54), scopes = [];
  for (const scope of [false, true]) for (const travel of [undefined, 0, .1, .5, .9999, 1, 1.2, -.1]) scopes.push(travel === undefined ? {scope} : {scope, scopeTravel: travel});
  for (let i = 0; i < 400; i++) scopes.push(random() < .3 ? {scope: random() < .5} : {scope: random() < .5, scopeTravel: random() * 1.1 - .05});
  const one = scopes.map(s => [s]);
  sameResults(await elm('periscope.scopeExtension', one), one.map(([s]) => periscope.scopeExtension(s)));
  sameResults(await elm('periscope.scopeEyeHeight', one), one.map(([s]) => periscope.scopeEyeHeight(s)));
  const orders = scopes.flatMap(s => [[s, true], [s, false]]);
  sameResults(await elm('periscope.orderScope', orders), orders.map(([s, raised]) => {const c = {...s}; periscope.orderScope(c, raised); return c;}));
  // Steps that land exactly on, just short of and past the ordered end.
  const advances = scopes.flatMap(s => [0, .1, .3, 1.5, 2.9999, 3, 4, ...(s.scopeTravel === undefined ? [] : [3 * Math.abs(Number(s.scope) - s.scopeTravel)])].map(t => [s, t]));
  sameResults(await elm('periscope.advanceScope', advances), advances.map(([s, t]) => {const c = {...s}; periscope.advanceScope(c, t); return c;}));
});
