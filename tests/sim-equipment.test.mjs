import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as ts from '../src/equipment.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

// Every input is compared with the TypeScript it replaces. The edge values
// sit on each rule's boundaries; the random ones cover the space between.
const edges = [-5, -0, 0, 0.001, 19.999, 20, 20.001, 50, 99.999, 100, 120, NaN];

test('the Elm equipment list and names match the page data, in order', async () => {
  const [systems] = await elm('equipment.systems');
  assert.deepEqual(systems, ts.SYSTEM_KEYS);
  const [names] = await elm('equipment.systemName');
  assert.deepEqual(names, ts.SYSTEM_NAMES);

});

test('the Elm operating fraction matches the TypeScript at and between its 20% threshold', async () => {
  const random = seeded(1), inputs = [...edges, ...Array.from({length: 400}, () => random() * 120 - 10)];
  sameResults(await elm('equipment.operatingFraction', inputs.map(x => [x])), inputs.map(ts.operatingFraction));
});

test('the Elm condition label reads exactly as the TypeScript one', async () => {
  const random = seeded(3), cases = [];
  for (const condition of [0, 0.4, 5, 19.99, 20, 64.5, 100]) for (const limit of [0, 61.4125, 72.25, 85, 99.999, 100]) for (const offline of [true, false])
    cases.push([offline, {condition, limit}]);
  for (let i = 0; i < 300; i++) cases.push([random() < .5, {condition: random() * 100, limit: random() * 100}]);
  sameResults(await elm('equipment.conditionLabel', cases), cases.map(([offline, p]) => ts.conditionLabel(p.condition, p.limit, offline)));
});

test('the harness reports a function it does not know instead of answering', async () => {
  await assert.rejects(elm('equipment.nothing'), /unknown function equipment\.nothing/);
});
