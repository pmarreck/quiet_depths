// Record arguments must preserve the old rules and fail when supplied fields
// are missing. The legacy harness arities remain available to frozen oracles.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {call} from './elm-sim.mjs';
import {reconPhotos, convoyTracking, rescueOperation} from './elm-modules.mjs';
const fields = ({kind: _, ...value}) => value;

test('legacy criterion arities still use the mission defaults', () => {
  assert.equal(call('reconPhotos.photoGoal', .5), 3);
  assert.equal(call('reconPhotos.framed', 5), false);
  assert.equal(call('convoyTracking.trackingGoal', .5), 210);
  assert.equal(call('rescueOperation.casualtyDepth', 500, .5, 80), 3);
});

test('every supplied criterion field is required, including fields unused by that particular rule', () => {
  const groups = [
    [reconPhotos.photoCriteria, c => reconPhotos.framed(7, c)],
    [convoyTracking.trackingCriteria, c => convoyTracking.trackingGoal(.5, c)],
    [rescueOperation.underseaRescue, c => rescueOperation.initialSurvivors(.5, .5, c)],
  ];
  for (const [base, run] of groups) for (const key of Object.keys(fields(base))) {
    const incomplete = {...base}; delete incomplete[key];
    assert.throws(() => run(incomplete), new RegExp(key), 'missing ' + key);
  }
  for (const key of Object.keys(rescueOperation.surfaceRescue.sinking)) {
    const incomplete = {...rescueOperation.surfaceRescue.sinking}; delete incomplete[key];
    assert.throws(() => rescueOperation.casualtyDepth(100, .5, incomplete, 80), new RegExp(key), 'missing sinking.' + key);
  }
});

test('custom rescue records round-trip every field through the independently checked catalog encoder', () => {
  const integers = new Set(['fewestSurvivors', 'survivorSpread']);
  const distinct = Object.fromEntries(Object.entries(fields(rescueOperation.surfaceRescue)).map(([key, value], i) =>
    [key, typeof value === 'number' ? 100 + i + (integers.has(key) ? 0 : .25)
      : Object.fromEntries(Object.keys(value).map((k, j) => [k, 1000.75 + j]))]));
  for (const given of [distinct, {...distinct, sinking: null}])
    assert.deepEqual(call('rescueOperation.readCriteria', given), given);
});
