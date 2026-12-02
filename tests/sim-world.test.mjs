import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DAY_SECONDS} from '../src/environment.js';
import {chartDepth, shelfOutcrops} from '../src/coast.js';
import * as reference from './coast-reference.mjs';
import {elm, sameResults, seeded} from './sim-harness.mjs';

test('the page shares the canonical patrol clock period', async () => {
  assert.deepEqual((await elm('patrolCalendar.constants'))[0], {DAY_SECONDS});
});

test('the worker and renderer preserve the chart depths on the shelf, by islands and at the shore', async () => {
  const random = seeded(72), points = [];
  for (const seed of [null, 7, 12345, 2 ** 31 + 9]) {
    // The surveyed shelf's edges, where the seeded coast begins to blend in.
    for (const x of [-4500.0001, -4500, -4499.999, 0, 4499.999, 4500, 7300, 7300.001]) for (const y of [-4500.001, -4500, -4499.999, 0, 5599.999, 5600, 8200.001])
      points.push([x, y, seed]);
  }
  // Seed 55 is one whose mainland shore reaches the shelf's northern edge.
  for (const y of [5599.999, 5600, 5600.001]) points.push([4000, y, 55]);
  for (let i = 0; i < 12000; i++) points.push([(random() - .5) * 50000, (random() - .5) * 50000, i % 10 === 0 ? null : Math.floor(random() * 2 ** 32)]);
  // Dense samples where the island chains lie, for a few seeds.
  for (const seed of [3, 99, 4242]) for (let i = 0; i < 3000; i++) points.push([(random() < .5 ? -1 : 1) * (9000 + random() * 14000), (random() - .5) * 30000, seed]);
  const expected = points.map(([x, y, seed]) => reference.chartDepth(x, y, seed ?? undefined));
  assert.ok(expected.some(d => d < 0) && expected.some(d => d === -360), 'the corpus reaches islands above water and the depth floor');
  sameResults(await elm('coast.chartDepth', points), expected);
  sameResults(points.map(([x,y,seed])=>chartDepth(x,y,seed??undefined)),expected);
  const sites = Array.from({length: 300}, () => [{x: (random() - .5) * 8000, y: (random() - .5) * 8000}, Math.floor(random() * 2 ** 32)]);
  const rocks=sites.map(([site,seed])=>reference.shelfOutcrops(site,seed));
  sameResults(await elm('coast.shelfOutcrops', sites),rocks);
  sameResults(sites.map(([site,seed])=>shelfOutcrops(site,seed)),rocks);
});
