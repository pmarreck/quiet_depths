import {test} from 'node:test';
import * as ts from '../src/acoustics.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// The Elm acoustics must hear the same sounds at the same moments, from the
// same directions and as loud, as the TypeScript does.
const kinds = ['launch', 'detonation', 'seeker', 'sweep', 'splashdown', 'gunfire', 'creak', 'collapse', 'settling', 'thunder', 'blast'];
const optional = (random, scale) => {
  const r = random();
  return r < .15 ? undefined : r < .22 ? 0 : r < .25 ? NaN : random() * scale;
};
function source(random, id = 0) {
  const s = {id, time: random() * 200, type: kinds[Math.floor(random() * kinds.length)], x: (random() - .5) * 12000, y: (random() - .5) * 12000, heard: false};
  for (const [key, scale] of [['depth', 300], ['altitude', 2000], ['power', 2]]) {const v = optional(random, scale); if (v !== undefined) s[key] = v;}
  if (random() < .08) s.power = [Infinity, -Infinity, -1, -0][Math.floor(random() * 4)];
  if (random() < .3) s.vessel = 'ship-' + id;
  if (random() < .2) s.echo = {id, x: 1, y: 2};
  return s;
}
function listener(random) {
  const l = {x: (random() - .5) * 2000, y: (random() - .5) * 2000};
  const depth = [undefined, 0, .5, 1, 1.0001, 30, 250][Math.floor(random() * 7)];
  if (depth !== undefined) l.depth = depth;
  if (random() < .8) l.heading = random() * 360;
  return l;
}

test('the Elm air-to-water path matches the TypeScript bisection', async () => {
  const random = seeded(31), cases = [];
  for (const r of [-500, 0, 1, 2000]) for (const h of [-5, 0, 3, 900]) for (const d of [-1, 0, 1, 250]) cases.push([r, h, d]);
  for (let i = 0; i < 2000; i++) cases.push([(random() - .5) * 8000, random() * 2000, random() * 300]);
  sameResults(await elm('acoustics.airWaterPath', cases), cases.map(c => ts.airWaterPath(...c)));
});

test('Elm propagation, pan and perceived loudness match the TypeScript for every kind of sound', async () => {
  const random = seeded(32), cases = Array.from({length: 4000}, (_, i) => [source(random, i), listener(random)]);
  sameResults(await elm('acoustics.propagationTime', cases), cases.map(([s, l]) => ts.propagationTime(s, l)));
  sameResults(await elm('acoustics.spatialPan', cases), cases.map(([s, l]) => ts.spatialPan(s, l)));
  sameResults(await elm('acoustics.perceivedSound', cases), cases.map(([s, l]) => ts.perceivedSound(s, l)));
});
