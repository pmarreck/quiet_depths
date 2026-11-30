// Stopping a recording ends future capture while the attached worker and
// recorded calls already in flight continue normally.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {playRecorder, checkReplay} from '../src/play-recording.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

for (const [how, via] of SOURCES) test('stopping a recording keeps play running, ' + how, async () => {
  const recorder = playRecorder('Node');
  page.useElmSimulation(await elmSimulation(transport(via), {...strict, reports: recorder}));
  page.recordPlay(recorder);
  try {
    const s = await page.createGame('recon', 7);
    page.recordPlay(null);
    await page.step(s, .25, {timeRate: 1});
    assert.ok(s.time > 0);
    assert.equal(recorder.recording().calls.length, 1, 'the unrecorded frame is absent');
  } finally { page.recordPlay(null); page.useElmSimulation(null); }
});

for (const [how, via] of SOURCES) test('a recorded call finishes after recording stops, ' + how, async () => {
  const recorder = playRecorder('Node'), tr = transport({...via, hold: true});
  const starting = elmSimulation(tr, {...strict, reports: recorder});
  await tr.release();
  page.useElmSimulation(await starting);
  page.recordPlay(recorder);
  try {
    const made = page.createGame('recon', 9);
    await tr.release();
    const s = await made;
    const pinged = page.ping(s);
    page.recordPlay(null);
    s.targetDepth = 30;
    await tr.release();
    assert.equal(await pinged, true);
    const unrecorded = page.step(s, .25, {timeRate: 1});
    await Promise.race([tr.release(), unrecorded]);
    await unrecorded;
    assert.equal(recorder.recording().calls.length, 2);
    page.useElmSimulation(await elmSimulation(transport(via), strict));
    assert.equal(await checkReplay(recorder.recording(), page), null, 'the last recorded digest excludes later orders');
  } finally { page.recordPlay(null); page.useElmSimulation(null); }
});

test('an active recorder still refuses unsolicited order reports', () => {
  const recorder = playRecorder('Node');
  assert.throws(() => recorder.sent(new Map()), /outside a recorded call/);
});
