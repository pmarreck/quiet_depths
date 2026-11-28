// Saved patrols standing at a moment worth testing (tests/saves, written by
// scripts/make-scenario-saves.mjs by playing to each): each restores alike
// in both simulations, is the moment it claims, and the order that moment
// is for (a rescue begun, a patrol ended early) gives the same result and
// world in the TypeScript and the Elm worker, both ways.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {restore} from '../src/sim.js';
import {operationConditions, startRescue} from '../src/operation.js';
import {earlyEndOffered, endPatrolEarly} from '../src/early-end.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport, SOURCES, strict, pageless} from './elm-simulation-harness.mjs';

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
  const moment = momentOf(name), typed = restore(text);
  assert.ok(typed && moment.holds(typed), 'the TypeScript restores it at its moment');
  const result = moment.typed(typed);
  if ('result' in moment) assert.equal(result, moment.result);
  else assert.ok(result === 'partial' || result === 'withdrawn', String(result));
  for (const [how, via] of SOURCES) {
    const sim = await elmSimulation(transport(via), strict), m = await sim.restore(text);
    assert.deepEqual(pageless(m), pageless(restore(text)), 'restored alike, ' + how);
    assert.deepEqual(await sim.act(m, moment.act), result, 'the same result, ' + how);
    assert.deepEqual(pageless(m), pageless(typed), 'the same world after it, ' + how);
  }
});
