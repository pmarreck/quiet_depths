// The owner's playtest saves resume and play on exactly as the TypeScript
// simulation played them (see tests/owner-saves.mjs).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restore, step} from './elm-sim.mjs';
import {SAVES, digest, trajectory} from './owner-saves.mjs';

const expected = JSON.parse(readFileSync(new URL('./playtest-saves/digests.json', import.meta.url), 'utf8'));

for (const name of SAVES) test(`the playtest save ${name} retains the recorded trajectory apart from migrated repair limits`, async () => {
  const {patrol:{drone:saved}} = JSON.parse(readFileSync(new URL(`./playtest-saves/${name}.qdsave.json`, import.meta.url), 'utf8'));
  const legacyLimits = saved.repairLimits;
  const migrated = Object.fromEntries(Object.entries(legacyLimits).map(([part,limit])=>[part,saved[part]===0?0:Math.max(saved[part],limit)]));
  const recordedDigest = world => {
    assert.deepEqual(world.drone.repairLimits,migrated);
    return digest({...world,drone:{...world.drone,repairLimits:legacyLimits}});
  };
  assert.deepEqual(await trajectory(name, {restore, step}, recordedDigest), expected[name]);
});
