import {test} from 'node:test';
import * as periscope from '../src/periscope.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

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
