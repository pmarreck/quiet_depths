// The test clock: under ?test-clock a check may hold the patrol's clock still while it works
// controls that need no time to pass, so nothing the game does on its own can overtake a press.
// scripts/browser-panels-check.mjs holds it for the time-rate presses.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {testClockAllowed} from '../src/timing-settings.js';

const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');

test('only ?test-clock offers the hold', () => {
  assert.deepEqual(['', '?sim=elm', '?toast-ms=100', '?record', '?testclock'].map(testClockAllowed), [false, false, false, false, false]);
  assert.deepEqual(['?test-clock', '?sim=elm&test-clock=1', '?toast-ms=100&test-clock'].map(testClockAllowed), [true, true, true]);
  assert.ok(app.includes('if(testClockAllowed(location.search))window.quietDepthsTestClock={'), 'the page offers it only when asked');
});

test('a held clock starts no step and saves up no frame time, and the hold waits for a step in flight', () => {
  assert.ok(app.includes('  if(!clockHeld)unsteppedTime+=realDt*rate;\n  if(!stepping&&!clockHeld){'));
  assert.ok(app.includes('   stepInFlight=step(patrol,dt,{timeRate:rate,'), 'the step in flight is kept, its notices included');
  assert.ok(app.includes(' hold(){clockHeld=true;return Promise.resolve(stepInFlight).then(()=>state.time,()=>state.time);},'));
  assert.ok(app.includes(' release(){clockHeld=false;return state.time;},'));
});
