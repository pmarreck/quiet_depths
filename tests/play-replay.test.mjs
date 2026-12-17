// Recorded browser play reaches the pinned results and current patrol-rule
// digests through each Elm worker transport.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {checkReplay, fromExactJson, playRecorder, ORDER_FIELDS, RECORDING_FORMAT} from '../src/play-recording.js';
import {program, transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {checkRecordings, recordings, read} from './recorded-patrols.mjs';

test('the page records in the format the replay reads, with the worker\'s orders', async () => {
  assert.ok(recordings.length > 0, 'there are recordings');
  const reply = await new Promise(resolve => {
    const app = program.init();
    app.ports.replies.subscribe(resolve);
    app.ports.commands.send({kind: 'orderFields'});
  });
  assert.deepEqual({boat: reply.boat, gun: reply.gun, drone: reply.drone}, ORDER_FIELDS);
  for (const name of recordings) {
    const r = read(name);
    assert.equal(r.format, RECORDING_FORMAT, name);
    assert.deepEqual(r.orderFields, ORDER_FIELDS, name + ' was recorded with these orders');
    assert.ok(r.calls.every(c => c.call !== 'step' || c.args[0] >= 0), name + ': no step goes back in time');
  }
  // Every call the page can make to the simulation is in some recording.
  const made = new Set(recordings.flatMap(name => read(name).calls.map(c => c.call)));
  const recorder = playRecorder('Node');
  page.useElmSimulation(await elmSimulation(transport(), {reports:recorder, ...strict}));
  page.recordPlay(recorder);
  try {
    const base = await page.createGame('recon', 41);
    const dark = await page.restore(JSON.stringify({...base,battery:0,fuel:40,depth:0,targetDepth:0}));
    assert.ok(dark);
    assert.equal(await page.emergency(dark,'startEmergencyDiesel'),true);
    await page.step(dark,.25);
    assert.equal(dark.engine,'diesel');
  } finally { page.recordPlay(null); page.useElmSimulation(null); }
  const emergency = fromExactJson(recorder.text());
  for (const call of emergency.calls) made.add(call.call);
  for (const [, via] of SOURCES) {
    page.useElmSimulation(await elmSimulation(transport(via), strict));
    try { assert.equal(await checkReplay(emergency,page),null); }
    finally { page.useElmSimulation(null); }
  }
  const calls = Object.keys(page).filter(k => !['useElmSimulation', 'elmSimulationActive', 'recordPlay'].includes(k));
  assert.deepEqual(calls.filter(k => !made.has(k)), [], 'calls no recording makes');
});

checkRecordings(false);
