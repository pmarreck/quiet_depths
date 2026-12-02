import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SYSTEM_KEYS,SYSTEM_NAMES} from '../typescript/equipment-data.ts';
import {elm} from './sim-harness.mjs';

test('the Elm equipment list and names match the page data, in order', async () => {
  const [systems] = await elm('equipment.systems');
  assert.deepEqual(systems, SYSTEM_KEYS);
  const [names] = await elm('equipment.systemName');
  assert.deepEqual(names, SYSTEM_NAMES);

});

test('the harness reports a function it does not know instead of answering', async () => {
  await assert.rejects(elm('equipment.nothing'), /unknown function equipment\.nothing/);
});
