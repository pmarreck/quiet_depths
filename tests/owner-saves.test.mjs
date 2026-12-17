// Keep every original world digest. The recovery fixture also pins the
// corrected route, including the energy cost and event on reaching the dock.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restore, step} from './elm-sim.mjs';
import {SAVES, digest, trajectory} from './owner-saves.mjs';

const expected = JSON.parse(readFileSync(new URL('./playtest-saves/digests.json', import.meta.url), 'utf8'));
const route = JSON.parse(readFileSync(new URL('./playtest-saves/return-route.json', import.meta.url), 'utf8'));

for (const name of SAVES) test(`the playtest save ${name} preserves the patrol through repair migration and ROV recovery`, async () => {
  const {patrol:{drone:saved}} = JSON.parse(readFileSync(new URL(`./playtest-saves/${name}.qdsave.json`, import.meta.url), 'utf8'));
  const legacyLimits = saved.repairLimits;
  const migrated = Object.fromEntries(Object.entries(legacyLimits).map(([part,limit])=>[part,saved[part]===0?0:Math.max(saved[part],limit)]));
  let index = 0;
  const recordedDigest = world => {
    assert.deepEqual(world.drone.repairLimits,migrated);
    const normalized = {...world,drone:{...world.drone,repairLimits:legacyLimits}};
    if (name !== 'survey-drone-returning') return digest(normalized);

    const seconds = index * 10;
    const {digest: corrected,priorDrone,priorBattery} = route[index++];
    assert.equal(digest(normalized),corrected,`full corrected patrol at ${seconds}s`);
    assert.equal(world.drone.hull,saved.hull,'no further impacts during recovery');
    assert.equal(world.drone.mode,seconds<60?'return':'stowed');
    // Reconstruct the old run only where the stuck ROV differed. The
    // original hash still checks every other field at every checkpoint.
    const prior = {...normalized,drone:{...normalized.drone,...priorDrone}};
    if (seconds>=60) {
      assert.ok(world.battery<priorBattery,'the submarine is charging the recovered ROV');
      prior.battery=priorBattery;
      prior.events=world.events.filter(e=>e.text!=='Drone recovered. Charging and repairs underway.');
      assert.equal(world.events.length-prior.events.length,1);
    }
    return digest(prior);
  };
  assert.deepEqual(await trajectory(name, {restore, step}, recordedDigest), expected[name]);
  if (name === 'survey-drone-returning') assert.equal(index,route.length);
});
