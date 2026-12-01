// Recorded browser play, including the TypeScript-verified historical corpus,
// reaches its pinned results and digests through each Elm worker transport.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {replayCalls, checkReplay, mathFingerprint, fromExactJson, playRecorder, ORDER_FIELDS, RECORDING_FORMAT} from '../src/play-recording.js';
import {program, transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {validate} from '../src/page-shape.js';
import {pageWorldShape} from '../src/page-world.js';

const DIR = new URL('./recordings/', import.meta.url);
const read = name => fromExactJson(gunzipSync(readFileSync(new URL(name, DIR))).toString());
const recordings = readdirSync(DIR).filter(f => f.endsWith('.json.gz')).sort();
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

for (const name of recordings) test('real play reaches its recorded oracle: ' + name, async () => {
  const recording = read(name), shape = {problems: [], seen: new Set()};
  for (const [how, via] of SOURCES) {
    page.useElmSimulation(await elmSimulation(transport(via), strict));
    try {
      const parted = await checkReplay(recording, page);
      assert.notEqual(parted, undefined, `no oracle for this engine's math (${mathFingerprint()})`);
      assert.equal(parted, null, 'the recorded results and digests, ' + how + ': ' + JSON.stringify(parted));
      await replayCalls(recording, page, (i, c, result, threw, world) => {
        if (world) validate(pageWorldShape, world, shape);
      });
    } finally { page.useElmSimulation(null); }
  }
  assert.deepEqual([...new Set(shape.problems)], [], 'every world fits the page world shape');
});
