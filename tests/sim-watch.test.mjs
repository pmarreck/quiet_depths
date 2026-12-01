import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as foundering from '../src/foundering.js';
import * as watch from '../src/torpedo-watch.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

const surface = ['merchant', 'escort', 'fishing', 'carrier'];

test('Elm sinking poses, depths and descent match the TypeScript for every surface ship', async () => {
  const random = seeded(41), poses = [];
  for (const kind of surface) {
    for (const drop of [-1, 0, 0.76, 2, 5, 16, 30, 39.86, 42.86, 60, 120, 400]) poses.push([kind, drop]);
    for (let i = 0; i < 300; i++) poses.push([kind, random() * 140]);
  }
  sameResults(await elm('foundering.founderingPose', poses), poses.map(([k, d]) => foundering.founderingPose(k, d)));
  sameResults(await elm('foundering.submergedDepth', surface.map(k => [k])), surface.map(foundering.submergedDepth));
  const ages = [-1, 0, 13, 26, 40, ...Array.from({length: 200}, () => random() * 40)].map(a => [a]);
  sameResults(await elm('foundering.descentSpeed', ages), ages.map(([a]) => foundering.descentSpeed(a)));
});

test('Elm wreck visibility matches the TypeScript for charted, settled, collapsed and sinking vessels', async () => {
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
  sameResults(await elm('foundering.wreckVisible', cases), cases.map(([v, now]) => foundering.wreckVisible(v, now)));
});

test('Elm threat selection matches the page for fresh, stale and expired fixes', async () => {
  const random = seeded(43), cases = [];
  const track = (id, time, arrival) => ({id, time, arrival, x: id * 3, y: 100, depth: 50, speed: 40, inboundRun: true, fixes: 2, activeAt: time, activeX: id * 3, activeY: 100, course: 180});
  for (const now of [0, 10, 100]) for (const age of [-1, 0, 7.999, 8, 8.001, 20]) for (const arrival of [null, now - .001, now, now + 1]) cases.push([now, [track(1, now - age, arrival)]]);
  for (let i = 0; i < 2000; i++) {
    const now = 100 + random() * 200;
    cases.push([now, Array.from({length: i % 13}, (_, j) => track(j + 1, now - random() * 20, j % 4 ? now + (random() - .5) * 40 : null))]);
  }
  const expected = cases.map(([time, torpedoTracks]) => watch.threats({time, torpedoTracks}));
  assert.ok(expected.some(a => a.length > 0) && expected.some(a => a.length === 0));
  sameResults(await elm('torpedoWatch.threats', cases), expected);
});

test('the carrier model dimensions match the canonical simulation dimensions', async () => {
  const {carrierSize} = await import('../src/carrier.js');
  assert.deepEqual((await elm('carrier.constants'))[0].carrierSize, carrierSize);
});

test('Elm contact estimates, sonar readings and observation bias match the TypeScript', async () => {
  const readings = await import('../src/contact-readings.js'), random = seeded(45);
  const ids = ['kestrel', 'freighter-2', 'A', '', 'a-very-long-contact-identifier-that-overflows-thirty-two-bits', 'ship 🚢', '\ud800lone', 'Ünïcode'];
  const biases = [];
  for (const id of ids) for (const method of ['visual', 'passive']) for (const seed of [0, 7, 2 ** 31 + 5]) biases.push([seed, id, method]);
  for (let i = 0; i < 1000; i++) biases.push([Math.floor(random() * 2 ** 32), 'c' + Math.floor(random() * 1e6), random() < .5 ? 'visual' : 'passive']);
  sameResults(await elm('contactReadings.observationBias', biases), biases.map(([s, id, m]) => readings.observationBias(s, id, m)));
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
  const expected = estimates.map(([c, t]) => readings.estimateAt(c, t));
  assert.ok(expected.some(e => e?.hasFix) && expected.some(e => e && !e.hasFix) && expected.includes(null), 'fixed, unfixed and unknown estimates appear');
  sameResults(await elm('contactReadings.estimateAt', estimates), expected);
  const sonar = [[{x: 5, y: 6, time: 10}, {x: 5, y: 6, bearing: 42, range: 9}], [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42, range: 0}],
    [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42}], [{x: 0, y: 0, time: 10}, {x: 5, y: 6, bearing: 42, range: NaN}]];
  for (let i = 0; i < 3000; i++) sonar.push([{x: (random() - .5) * 2000, y: (random() - .5) * 2000, time: random() * 700}, contact()]);
  sameResults(await elm('contactReadings.sonarReading', sonar), sonar.map(([o, c]) => readings.sonarReading(o, c)));
});
