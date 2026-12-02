// Saved patrols standing at a moment worth testing (tests/saves, written by
// scripts/make-scenario-saves.mjs by playing to each): each restores alike
// through both worker transports, is the moment it claims, and the order that moment
// is for (a rescue begun, a patrol ended early) gives the same result and
// world in a fresh Elm worker and the Elm worker, both ways.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {restore} from './elm-sim.mjs';
import * as elmModules from './elm-modules.mjs';
const {operationConditions}=elmModules.missions;
import {startRescue, endPatrolEarly} from './elm-sim.mjs';
import {earlyEndOffered} from '../src/worker-readings.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport, SOURCES, strict, pageless} from './elm-simulation-harness.mjs';

import {worldDigest, mathFingerprint} from '../src/play-recording.js';
const oracle = JSON.parse(readFileSync(new URL('./scenario-outcomes.json', import.meta.url), 'utf8'));

const DIR = new URL('./saves/', import.meta.url);
const saves = readdirSync(DIR).filter(f => f.endsWith('.json')).sort().map(f => [f.replace(/\.json$/, ''), readFileSync(new URL(f, DIR), 'utf8')]);
// Each kind of moment: what must hold, and the order it is for.
const MOMENTS = {
  'on-station': {holds: s => operationConditions(s)?.onStation === true, typed: startRescue, act: {kind: 'startRescue'}, result: true},
  'at-pickup': {holds: earlyEndOffered, typed: endPatrolEarly, act: {kind: 'endPatrolEarly'}},
};
const momentOf = name => MOMENTS[Object.keys(MOMENTS).find(k => name.endsWith(k))];

test('every scenario save names a moment the tests know', () => {
  assert.ok(saves.length >= 4);
  for (const [name] of saves) assert.ok(momentOf(name), name);
});

for (const [name, text] of saves) test('the scenario save ' + name + ' restores alike, is its moment, and its order plays alike', async () => {
  assert.equal(mathFingerprint(), oracle.math, 'the recorded oracle uses this engine math');
  const expected = oracle.saves[name];
  const moment = momentOf(name), typed = restore(text);
  assert.equal(worldDigest(typed), expected.before, 'the TypeScript-verified restored world');
  assert.ok(typed && moment.holds(typed), 'the TypeScript restores it at its moment');
  const result = moment.typed(typed);
  assert.equal(result, expected.result);
  assert.equal(worldDigest(typed), expected.after, 'the TypeScript-verified world after the action');
  if ('result' in moment) assert.equal(result, moment.result);
  else assert.ok(result === 'partial' || result === 'withdrawn', String(result));
  for (const [how, via] of SOURCES) {
    const sim = await elmSimulation(transport(via), strict), m = await sim.restore(text);
    assert.deepEqual(pageless(m), pageless(restore(text)), 'restored alike, ' + how);
    assert.deepEqual(await sim.act(m, moment.act), expected.result, 'the recorded result, ' + how);
    assert.equal(worldDigest(m), expected.after, 'the recorded world, ' + how);
    assert.deepEqual(pageless(m), pageless(typed), 'the same world after it, ' + how);
  }
});
