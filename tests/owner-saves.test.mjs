// The owner's playtest saves resume and play on exactly as the TypeScript
// simulation played them (see tests/owner-saves.mjs).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restore, step} from './elm-sim.mjs';
import {SAVES, trajectory} from './owner-saves.mjs';

const expected = JSON.parse(readFileSync(new URL('./playtest-saves/digests.json', import.meta.url), 'utf8'));

for (const name of SAVES) test(`the playtest save ${name} resumes and plays two minutes as the TypeScript did`, async () => {
  assert.deepEqual(await trajectory(name, {restore, step}), expected[name]);
});
