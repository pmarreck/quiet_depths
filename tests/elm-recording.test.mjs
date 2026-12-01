import {pageSourceSync} from './page-source.mjs';
// Play recorded under the Elm simulation: the page's simulation module keeps
// each call by name and arguments, the adapter reports the orders it sends
// for it and the world the worker holds once the reply lands, and the
// recording replays alike in a fresh Elm worker simulation, so real play can
// join the replay corpus once the TypeScript is gone.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {playRecorder, replayCalls, checkReplay, exactJson, fromExactJson} from '../src/play-recording.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

const read = name => fromExactJson(gunzipSync(readFileSync(new URL('./recordings/' + name, import.meta.url))).toString());

for (const [how, via] of SOURCES) test('real play recorded again under the Elm simulation keeps its calls and replays alike in a fresh Elm worker, ' + how, async () => {
  const original = read('wolf-in-the-henhouse.json.gz'), recorder = playRecorder('node');
  page.useElmSimulation(await elmSimulation(transport(via), {...strict, reports: recorder}));
  page.recordPlay(recorder);
  try { await replayCalls(original, page); } finally { page.recordPlay(null); page.useElmSimulation(null); }
  const recording = recorder.recording();
  assert.equal(exactJson(recording.calls), exactJson(original.calls), 'the same calls, arguments and orders');
  assert.ok(Object.keys(Object.values(recording.oracles)[0].digests).length > 20, 'it digested the worlds');
  page.useElmSimulation(await elmSimulation(transport(), strict));
  try { assert.equal(await checkReplay(recording, page), null, 'the fresh worker reaches every recorded world and result'); } finally { page.useElmSimulation(null); }
});

for (const [how, via] of SOURCES) test('orders written while a call is in flight are recorded with the next call, not in the world the reply left, ' + how, async () => {
  const recorder = playRecorder('node'), tr = transport({...via, hold: true}), starting = elmSimulation(tr, {...strict, reports: recorder});
  await tr.release();
  page.useElmSimulation(await starting);
  page.recordPlay(recorder);
  let route;
  try {
    const made = page.createGame('recon', 5);
    await tr.release();
    const m = await made;
    route = {x: m.x + 900, y: m.y - 400};
    Object.assign(m, {targetSpeed: 8, photoCooldown: 3});
    for (let k = 1; k < 30; k++) { const stepping = page.step(m, .5, {timeRate: 1}); await tr.release(); await stepping; }
    // The 30th step, whose world is digested, takes no time: its reply carries
    // no world, so when it lands the page's object still holds what was
    // written after the call, and the recording must digest the world as the
    // worker holds it instead. An order written while it is in flight, a
    // ping, and orders written after the ping was called: all unsent when the
    // step's reply lands, as the ping's last two are when its reply does.
    const stepped = page.step(m, 0, {timeRate: 1});
    await Promise.resolve();
    m.targetDepth = 30;
    const pinged = page.ping(m);
    m.photoCooldown = 4;
    m.route = structuredClone(route);
    await tr.release();
    await stepped;
    await tr.release();
    await pinged;
    const again = page.step(m, .5, {timeRate: 1});
    await tr.release();
    await again;
  } finally { page.recordPlay(null); page.useElmSimulation(null); }
  const recording = recorder.recording();
  assert.equal(recording.calls.length, 33);
  assert.deepEqual(recording.calls.flatMap((c, i) => c.orders || c.unset ? [[i, c.call, c.orders, c.unset]] : []), [
    [1, 'step', {targetSpeed: 8, photoCooldown: 3}, undefined], [31, 'ping', {targetDepth: 30}, undefined], [32, 'step', {photoCooldown: 4, route}, undefined]]);
  const {digests} = Object.values(recording.oracles)[0];
  assert.ok(digests[30] && digests[31], 'the 30th step\'s world and the ping\'s are digested');
  page.useElmSimulation(await elmSimulation(transport(), strict));
  try { assert.equal(await checkReplay(recording, page), null, 'each digest excludes later orders'); } finally { page.useElmSimulation(null); }
});

test('a recorder under the Elm simulation needs the adapter\'s reports', async () => {
  const recorder = playRecorder('node');
  page.useElmSimulation(await elmSimulation(transport(), strict));
  page.recordPlay(recorder);
  try {
    const m = await page.createGame('recon', 5);
    await assert.rejects(page.ping(m), /did not report the orders of ping/);
  } finally { page.recordPlay(null); page.useElmSimulation(null); }
});

test('the page records under the Elm simulation, the recorder hearing the adapter', async () => {
  const app = pageSourceSync();
  assert.ok(!app.includes("get('sim')"), 'there is one simulation');
  assert.ok(app.includes('elmSimulation(workerTransport(worker),{reports:playRecording??undefined,'), 'the recorder hears each call\'s orders and world');
});
