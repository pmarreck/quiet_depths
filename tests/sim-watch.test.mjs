import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as foundering from '../src/foundering.js';
import {exactJson} from '../src/play-recording.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

const contactAnswers=JSON.parse(gunzipSync(readFileSync(new URL('./contact-display-readings.json.gz',import.meta.url))));
const surface = ['merchant', 'escort', 'fishing', 'carrier'];

test('the renderer preserves the recorded sinking poses and submerged depths for every surface ship', async () => {
  const random = seeded(41), poses = [];
  for (const kind of surface) {
    for (const drop of [-1, 0, 0.76, 2, 5, 16, 30, 39.86, 42.86, 60, 120, 400]) poses.push([kind, drop]);
    for (let i = 0; i < 300; i++) poses.push([kind, random() * 140]);
  }
  const drawn = poses.map(([k, d]) => foundering.founderingPose(k, d));
  const depths = surface.map(foundering.submergedDepth);
  assert.equal(drawn.length, 1248);
  assert.equal(depths.length, 4);
  assert.equal(createHash('sha256').update(exactJson(drawn)).digest('hex'), 'a009632153ce41a16c44e5c90fb27fc767d87eb6eee0084bbd62335c9e03bd5a');
  assert.equal(createHash('sha256').update(exactJson(depths)).digest('hex'), '25eefed0772f54751446e2303e187edd43dd178d65bad8854f4a9172501baf60');
  sameResults(await elm('foundering.founderingPose', poses), drawn);
  sameResults(await elm('foundering.submergedDepth', surface.map(k => [k])), depths);
});

test('the renderer preserves recorded visibility for charted, settled, collapsed and sinking wrecks', async () => {
  const random = seeded(42), cases = [];
  for (const kind of [...surface, 'sub']) for (const hull of [0, 10]) for (const settled of [undefined, false, true]) for (const collapsed of [undefined, true])
    for (const sunkAt of [undefined, 0, 30, NaN]) for (const observed of [undefined, true]) for (const sinkDepth of [undefined, 10, 60, NaN]) for (const now of [40, 110, 200]) {
      const v = {kind, hull};
      if (settled !== undefined) v.settled = settled;
      if (collapsed !== undefined) v.collapsed = collapsed;
      if (sunkAt !== undefined) v.sunkAt = sunkAt;
      if (observed !== undefined) v.wreckMark = {observed};
      if (sinkDepth !== undefined) v.sinkDepth = sinkDepth;
      cases.push([v, now]);
    }
  for (let i = 0; i < 300; i++) cases.push([{kind: [...surface, 'sub'][i % 5], hull: 0, settled: random() < .5, sunkAt: random() * 100, sinkDepth: random() * 80}, random() * 300]);
  const visible = cases.map(([v, now]) => foundering.wreckVisible(v, now));
  assert.equal(visible.length, 6060);
  assert.equal(createHash('sha256').update(exactJson(visible)).digest('hex'), '3a22e71d23cd05a15e21e320f22db1f3023cd4b955bd0f16584a445468feae83');
  sameResults(await elm('foundering.wreckVisible', cases), visible);
});

test('the carrier model dimensions match the canonical simulation dimensions', async () => {
  const {carrierSize} = await import('../src/page-catalog.js');
  assert.deepEqual((await elm('carrier.constants'))[0].carrierSize, carrierSize);
});

test('Elm contact estimates, sonar readings and observation bias preserve the recorded TypeScript answers', async () => {
  const random = seeded(45);
  const ids = ['kestrel', 'freighter-2', 'A', '', 'a-very-long-contact-identifier-that-overflows-thirty-two-bits', 'ship 🚢', '\ud800lone', 'Ünïcode'];
  const biases = [];
  for (const id of ids) for (const method of ['visual', 'passive']) for (const seed of [0, 7, 2 ** 31 + 5]) biases.push([seed, id, method]);
  for (let i = 0; i < 1000; i++) biases.push([Math.floor(random() * 2 ** 32), 'c' + Math.floor(random() * 1e6), random() < .5 ? 'visual' : 'passive']);
  assert.equal(biases.length,1048);assert.equal(contactAnswers.bias.length,biases.length);
  sameResults(await elm('contactReadings.observationBias', biases), contactAnswers.bias);
  const fix = () => ({x: (random() - .5) * 9000, y: (random() - .5) * 9000, time: random() * 500, vx: random() < .2 ? 0 : (random() - .5) * 8,
    vy: random() < .2 ? 0 : (random() - .5) * 8, positionSigma: random() * 200, velocitySigma: random() * 3, maneuverSigma: random() * .05});
  const contact = () => {
    const c = {x: (random() - .5) * 9000, y: (random() - .5) * 9000, bearing: random() * 360};
    for (const [key, make] of [['range', () => random() < .3 ? 0 : random() * 5000], ['confidence', () => random() * 1.4 - .2], ['age', () => random() * 90 - 5]])
      if (random() < .85) c[key] = random() < .05 ? NaN : make();
    if (random() < .6) c.fix = fix();
    return c;
  };
  const estimates = [[null, 10], [contact(), NaN], [contact(), Infinity], [{x: NaN, y: 3, bearing: 4}, 10], [{x: 3, y: Infinity, bearing: 4}, 10]];
  // Fixes too slow for a heading, at each speed threshold, unusable, and from the future.
  for (const [vx, vy] of [[0, 0], [.006, .008], [.0061, .008], [.06, .08], [.0601, .08]]) estimates.push([{x: 0, y: 0, bearing: 77, range: 100, fix: {...fix(), vx, vy}}, 600]);
  estimates.push([{x: 1, y: 2, bearing: 5, range: 300, confidence: .7, fix: {...fix(), vx: NaN}}, 50], [{x: 1, y: 2, bearing: 5, fix: {...fix(), time: 900}}, 50]);
  // A NaN or negative-zero bearing reads as 0, as `bearing || 0` does.
  for (const bearing of [NaN, -0]) estimates.push([{x: 1, y: 2, bearing}, 9], [{x: 1, y: 2, bearing, range: 40}, 9], [{x: 0, y: 0, bearing, fix: {...fix(), vx: 0, vy: 0}}, 9]);
  for (let i = 0; i < 3000; i++) estimates.push([contact(), random() * 700]);
  assert.equal(estimates.length,3018);
  const estimated = await elm('contactReadings.estimateAt', estimates);
  assert.ok(estimated.some(e => e?.hasFix) && estimated.some(e => e && !e.hasFix) && estimated.includes(null), 'fixed, unfixed and unknown estimates appear');
  assert.equal(createHash('sha256').update(exactJson(estimated)).digest('hex'),'a5205144fc257a29689abb7b79539cdfe3b2152f89d635d66359dd596c4eae50');
  const sonar = [[{x: 5, y: 6, time: 10}, {x: 5, y: 6, bearing: 42, range: 9}], [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42, range: 0}],
    [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42}], [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42, range: NaN}]];
  for (let i = 0; i < 3000; i++) sonar.push([{x: (random() - .5) * 2000, y: (random() - .5) * 2000, time: random() * 700}, contact()]);
  assert.equal(sonar.length,3004);
  const bearings = await elm('contactReadings.sonarReading', sonar);
  assert.equal(createHash('sha256').update(exactJson(bearings)).digest('hex'),'65fefcca8b5194a799ea68d64a27a6fe0543aee0d8ae9226a4954b8246c83ea2');
});
