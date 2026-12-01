import {test} from 'node:test';
import * as periscope from '../src/periscope.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

test('the Elm periscope extension and eye height match the renderer geometry', async () => {
  const random = seeded(54), scopes = [];
  for (const scope of [false, true]) for (const travel of [undefined, 0, .1, .5, .9999, 1, 1.2, -.1]) scopes.push(travel === undefined ? {scope} : {scope, scopeTravel: travel});
  for (let i = 0; i < 400; i++) scopes.push(random() < .3 ? {scope: random() < .5} : {scope: random() < .5, scopeTravel: random() * 1.1 - .05});
  const one = scopes.map(s => [s]);
  sameResults(await elm('periscope.scopeExtension', one), one.map(([s]) => periscope.scopeExtension(s)));
  sameResults(await elm('periscope.scopeEyeHeight', one), one.map(([s]) => periscope.scopeEyeHeight(s)));
});
