import assert from 'node:assert/strict';
import {createGame, step, save, MISSIONS} from './elm-sim.mjs';
import {elm, sameResults, exact} from './sim-harness.mjs';

// The page keeps the photo archive and the captain's name apart from the
// simulation; everything else a save carries lives in the Elm world record.
const pageless = raw => {
  const w = JSON.parse(raw);
  for (const key of ['photoArchive', 'photoSequence', 'captain']) delete w[key];
  // A ship's lost track saves as null or not at all, alike to the game; the Elm ship writes neither.
  for (const ship of w.ships) if (ship.tracking === null) delete ship.tracking;
  return exact(w);
};

// The two durations use separate test files so Node can run them independently.
export async function verifyWorldSaves(longPatrol) {
  const saves = [];
  for (const [n, {id}] of MISSIONS.entries()) {
    const s = createGame(id, 31 + n, {difficulty: {longPatrol}});
    saves.push(pageless(save(s)));
    for (let t = 1; t <= 2400; t++) {
      step(s, .25, {timeRate: 1, observation: t % 800 < 400 ? 'scope' : 'tower'});
      if (t % 600 === 0) saves.push(pageless(save(s)));
    }
  }
  assert.equal(saves.length, MISSIONS.length * 5, 'launch and four watches for each mission');
  assert.ok(saves.length >= 50, 'at least 100 saves across both patrol lengths');
  sameResults(await elm('world.roundTrip', saves.map(w => [w])), saves);
}
