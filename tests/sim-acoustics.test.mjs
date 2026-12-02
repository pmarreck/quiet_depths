import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as browser from '../src/acoustics.js';
import {exactJson} from '../src/play-recording.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// Digests preserve the separate TypeScript speaker and geometry oracle.
const digest=output=>createHash('sha256').update(exactJson(output)).digest('hex');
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

test('the browser and patrol air-to-water paths match the prior bisection', async () => {
  const random = seeded(31), cases = [];
  for (const r of [-500, 0, 1, 2000]) for (const h of [-5, 0, 3, 900]) for (const d of [-1, 0, 1, 250]) cases.push([r, h, d]);
  for (let i = 0; i < 2000; i++) cases.push([(random() - .5) * 8000, random() * 2000, random() * 300]);
  const output=cases.map(c => browser.airWaterPath(...c));
  assert.equal(digest(output),'672fc086bce53d39d83c11208ebd75ef9b27a683e0388a6627bd09a239c3c6d5');
  sameResults(await elm('acoustics.airWaterPath', cases), output);
});

test('browser and patrol propagation, pan and loudness preserve the prior output for each sound', async () => {
  const random = seeded(32), cases = Array.from({length: 4000}, (_, i) => [source(random, i), listener(random)]);
  const prop=cases.map(pair=>browser.propagationTime(...pair));
  const pan=cases.map(pair=>browser.spatialPan(...pair));
  const heard=cases.map(pair=>browser.perceivedSound(...pair));
  assert.equal(digest(prop),'d00858e6598bec31158921a21a5216aedfc8b3dff7d64eeb341d69c80920b106');
  assert.equal(digest(pan),'5db7ea1c4d5778a9ecf3390615efef2221ef4d8830252e3215213a2f99f6addc');
  assert.equal(digest(heard),'1b68e641a7c0ec78f616a4320be20b94090ae0041b704411413980b2ebfaca63');
  sameResults(await elm('acoustics.propagationTime', cases), prop);
  sameResults(await elm('acoustics.spatialPan', cases), pan);
  sameResults(await elm('acoustics.perceivedSound', cases), heard);
});

test('engine and aircraft voices keep the previous speaker readings',()=>{
  const sample=seeded(2234),vehicles=Array.from({length:1536},(_,i)=>[
    {x:(sample()-.5)*15000,y:(sample()-.5)*16000,depth:[0,2,-0,45,NaN,undefined][i%6],
      altitude:sample()*700,speed:[0,-4,NaN,undefined,2,sample()*28][i%6],
      hull:[100,0,-1,100,50,NaN,100][i%7],kind:['merchant','escort','fishing','sub','other'][i%5]},
    listener(sample),
  ]);
  assert.equal(digest(vehicles.map(pair=>browser.engineSound(...pair))),
    '4d9cfbcfda4e759906309af60cf337fc8b3ecf010daae78290c6cba254c05dfe');
  assert.equal(digest(vehicles.map(pair=>browser.aircraftSound(...pair))),
    '5b895715cfa3dd3d025cf97a0d58c3898fd341b806d87bf8150bcf281afda224');
});
