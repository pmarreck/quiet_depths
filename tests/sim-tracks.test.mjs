import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame, step, save} from './elm-sim.mjs';
import {chartContacts} from '../src/track-estimates.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

const plain = v => JSON.parse(JSON.stringify(v));
function patrols() {
  const states = [];
  for (const [mission, seed] of [['recon', 11], ['seek-and-destroy', 12], ['big-kahuna', 13], ['tiebreaker', 14], ['seek-and-destroy-sub', 15], ['wolf-in-the-henhouse', 16]]) {
    const s = createGame(mission, seed * 7919, {longPatrol: seed % 2 === 0});
    s.scope = true; s.targetDepth = 12;
    for (let t = 1; t <= 900; t++) { step(s, .25, {timeRate: 1, observation: 'scope'}); if (t % 150 === 0) states.push(JSON.parse(save(s))); }
  }
  return states;
}
const states = patrols();

test('the Elm omniscient chart matches the TypeScript', async () => {
  const calls = [];
  for (const s of states) for (const [omniscientChart, search] of [[false, false], [true, false], [true, true]]) {
    const c = structuredClone(s); c.difficulty = {...c.difficulty, omniscientChart};
    if (search) c.search ??= {}; else delete c.search;
    calls.push([c]);
  }
  const expected = calls.map(([s]) => plain(chartContacts(structuredClone(s))));
  assert.ok(expected.some(list => list.some(c => c.exact)) && expected.some(list => list.some(c => c.exact && c.depthEstimate !== undefined)), 'exact marks, for submarines too');
  sameResults(await elm('trackEstimates.chartContacts', calls), expected);
});
