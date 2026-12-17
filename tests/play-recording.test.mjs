// The play recorder (src/play-recording.js) through the page's own
// simulation module: a session recorded in Node replays to the recorded
// worlds through the Elm worker, both ways,
// orders removed and set included; a restore's save is kept without the
// page's own fields; a call that fails is recorded failing.
import {beforeEach, afterEach, test} from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../src/simulation.js';
const save = JSON.stringify;
let reports = null;
const reporting = {sent: orders => reports?.sent(orders), landed: (s, held) => reports?.landed(s, held)};
beforeEach(async () => page.useElmSimulation(await elmSimulation(transport(), {...strict, reports: reporting})));
afterEach(() => { page.useElmSimulation(null); reports = null; });
import {elmSimulation} from '../src/elm-simulation.js';
import {playRecorder, checkReplay, exactJson, fromExactJson, mathFingerprint} from '../src/play-recording.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {nativeMathProvider,providerSimulation} from '../src/math-provider.js';
import {persistPatrol} from '../src/persistence.js';

// Plays a short session through the page's module while `recorder` records it.
async function session(recorder) {
  reports = recorder;
  page.recordPlay(recorder);
  try {
    const s = await page.createGame('wolf-in-the-henhouse', 31);
    Object.assign(s, {targetSpeed: 6, targetHeading: 80, newYearWatch: 2});
    s.gun.angle = 40;
    // The page's hooks run but are not recorded.
    let ticks = 0;
    for (let i = 0; i < 40; i++) await page.step(s, .3, {timeRate: 4, observation: 'scope', look: s.heading, afterTick: () => { ticks++; }, beforeTicks: () => {}});
    assert.ok(ticks > 0);
    await page.ping(s);
    delete s.newYearWatch;
    s.targetDepth = 30;
    await page.step(s, 2, {timeRate: 4, observation: null});
    await page.decoy(s);
    await page.log(s, 'Logged by the captain.');
    await page.fire(s, 'no-such-contact');
    const resumed = await page.restore(JSON.stringify({...JSON.parse(save(s)), captain: 'Mabel Haddock', photoArchive: [], photoSequence: 3}));
    resumed.targetSpeed = 2;
    for (let i = 0; i < 31; i++) await page.step(resumed, .5, {timeRate: 1});
    assert.equal(await page.restore('not a save'), null);
    return {s, resumed};
  } finally { page.recordPlay(null); reports = null; }
}

test('a session recorded through the page\'s module replays to its worlds through both worker transports', async () => {
  const recorder = playRecorder('Node');
  await session(recorder);
  const recording = fromExactJson(recorder.text());
  assert.deepEqual(Object.keys(recording.oracles), [mathFingerprint()]);
  const calls = recording.calls, oracle = recording.oracles[mathFingerprint()];
  assert.deepEqual(calls.find(c => c.call === 'step' && c.orders?.targetSpeed === 6).orders, {targetSpeed: 6, targetHeading: 80, newYearWatch: 2, 'gun.angle': 40});
  const removing = calls.find(c => c.unset);
  assert.deepEqual([removing.unset, removing.orders], [['newYearWatch'], {targetDepth: 30}]);
  assert.deepEqual(calls.filter(c => c.made !== undefined).map(c => c.made), [0, 1]);
  assert.ok(calls.filter(c => c.call === 'step').every(c => c.patrol !== undefined && c.args.length === 2 && !('afterTick' in c.args[1])));
  assert.equal(oracle.results[calls.findIndex(c => c.call === 'fire')], false);
  assert.equal(oracle.results[calls.length - 1], null, 'the refused restore');
  // A digest after every action and every 30th step.
  const stepsDigested = calls.map((c, i) => [c, i]).filter(([c, i]) => c.call === 'step' && i in oracle.digests).length;
  assert.equal(stepsDigested, 2);
  assert.ok(calls.every((c, i) => c.call === 'step' || i in oracle.digests || oracle.results[i] === null));
  assert.equal(await checkReplay(recording, page), null, 'the worker');
  for (const [how, via] of SOURCES) {
    page.useElmSimulation(await elmSimulation(transport(via), strict));
    try { assert.equal(await checkReplay(recording, page), null, 'the Elm, ' + how); } finally { page.useElmSimulation(null); }
  }
});

test('new saves and recordings retain their worker math provider through restore and replay',async()=>{
  const tagged='core-math-wasm/sha256:'+'1'.repeat(64), unavailable='core-math-wasm/sha256:'+'2'.repeat(64);
  const recorder=playRecorder('Node');
  const opened=[];
  const make=shipped=>providerSimulation(tagged,async id=>{
    opened.push(id);
    if(id!==nativeMathProvider&&id!==tagged)return null;
    // Use real Elm transports, with a test identity on the second transport to
    // isolate dispatch from numerical correctness of any particular Wasm build.
    const sim=await elmSimulation(transport({shipped}),{...strict,reports:reporting});
    return id===tagged?{...sim,mathProvider:tagged}:sim;
  });
  page.useElmSimulation(make(false));
  reports=recorder;
  page.recordPlay(recorder);
  let raw;
  try{
    const state=await page.createGame('recon',31);
    assert.equal(state.mathProvider,tagged);
    await page.step(state,.25);
    const storage=new Map();
    assert.ok(persistPatrol({setItem:(key,value)=>storage.set(key,value),getItem:key=>storage.get(key)??null},state,true));
    raw=storage.get('quiet-depths-v1');
    assert.equal(JSON.parse(raw).mathProvider,tagged);
    assert.equal((await page.restore(raw)).mathProvider,tagged);
    const {mathProvider:_,...old}=JSON.parse(raw);
    const legacy=await page.restore(JSON.stringify(old));
    assert.equal(legacy.mathProvider,nativeMathProvider);
    assert.equal(await page.restore(JSON.stringify({...old,mathProvider:null})),null);
    assert.equal((await page.restore(JSON.stringify({...old,mathProvider:unavailable}))).mathProvider,tagged);
    await page.step(legacy,.25);
    await page.step(state,.25);
    assert.deepEqual(opened,[tagged,nativeMathProvider,unavailable]);
  }finally{page.recordPlay(null);reports=null;}
  const recorded=fromExactJson(recorder.text());
  assert.deepEqual(recorded.calls.filter(c=>c.made!==undefined).map(c=>c.mathProvider),[tagged,tagged,nativeMathProvider,tagged]);
  assert.equal(JSON.parse(recorded.calls.find(c=>c.call==='restore').args[0]).mathProvider,tagged);
  page.useElmSimulation(make(true));
  assert.equal(await checkReplay(recorded,page),null);

  const onlyWasm=playRecorder('Node');
  reports=onlyWasm;page.recordPlay(onlyWasm);
  try{await page.createGame('recon',32);}
  finally{page.recordPlay(null);reports=null;}
  assert.deepEqual(Object.keys(onlyWasm.recording().oracles),[tagged]);
  page.useElmSimulation(providerSimulation(unavailable,async id=>id===unavailable
    ?{...await elmSimulation(transport({shipped:true})),mathProvider:unavailable}:null));
  assert.equal(await checkReplay(onlyWasm.recording(),page),null,'the recorded oracle decides agreement across Wasm digests');
  page.useElmSimulation(providerSimulation(nativeMathProvider,async id=>id===nativeMathProvider
    ?elmSimulation(transport()):null));
  await assert.rejects(checkReplay(onlyWasm.recording(),page),/Recorded patrol requires math provider/);
});

test('a replay that parts from the oracle says where', async () => {
  const recorder = playRecorder('Node');
  await session(recorder);
  const recording = fromExactJson(recorder.text()), i = recording.calls.findIndex(c => c.unset);
  delete recording.calls[i].unset;
  // The step that lost its removal keeps no digest; the next call that does shows it.
  const shown = recording.calls.findIndex((c, k) => k > i && k in recording.oracles[mathFingerprint()].digests);
  const observed = [];
  const parted = await checkReplay(recording, page, (index, world) => observed.push([index, !!world]));
  assert.deepEqual(observed, recording.calls.map((c, index) => [index, index < recording.calls.length - 1]),
    'inspection covers unsampled steps, calls after the first mismatch and a refused restore');
  assert.deepEqual([parted.i, parted.call], [shown, recording.calls[shown].call + ' digests']);
  // A result that differs is caught as well as a world that does.
  const fired = fromExactJson(recorder.text()), at = fired.calls.findIndex(c => c.call === 'fire');
  fired.oracles[mathFingerprint()].results[at] = true;
  assert.deepEqual(await checkReplay(fired, page), {i: at, call: 'fire results', expected: true, got: false});
  recording.oracles = {};
  assert.equal(await checkReplay(recording, page), undefined, 'no oracle for this engine');
});

test('a restore\'s save is recorded without the page\'s own fields', async () => {
  const recorder = playRecorder('Node');
  await session(recorder);
  const restored = recorder.recording().calls.filter(c => c.call === 'restore');
  const kept = JSON.parse(restored[0].args[0]);
  assert.ok(!('captain' in kept) && !('photoArchive' in kept) && !('photoSequence' in kept) && 'ships' in kept);
  assert.equal(restored[1].args[0], 'not a save', 'what is not a save is kept as it was');
});

// Play is recorded under either simulation (2026-11-29; until then only the
// TypeScript's): tests/elm-recording.test.mjs records under the Elm.
test('a call that fails is recorded failing, in either simulation', async () => {
  const recorder = playRecorder('Node');
  page.recordPlay(recorder);
  try {
    const s = await page.createGame('recon', 32);
    await assert.rejects(recorder.callAsync('ping', s, [], () => { recorder.sent(new Map()); return Promise.reject(new Error('the sonar caught fire')); }), /caught fire/);
    assert.equal(recorder.recording().oracles[mathFingerprint()].threw[1], 'the sonar caught fire');
    await assert.rejects(recorder.callAsync('ping', {...s}, [], () => Promise.resolve(true)), /did not see made/);
    // The Elm adapter's call fails as a rejection, after reporting its orders.
    await assert.rejects(recorder.callAsync('ping', s, [], () => { recorder.sent(new Map()); return Promise.reject(new Error('the array flooded')); }), /array flooded/);
    assert.equal(recorder.recording().oracles[mathFingerprint()].threw[2], 'the array flooded');
    await assert.rejects(recorder.callAsync('ping', {...s}, [], () => Promise.resolve(true)), /did not see made/);
  } finally { page.recordPlay(null); reports = null; }
});

test('a recording keeps every number exactly', () => {
  const values = [-0, 0, NaN, Infinity, -Infinity, 1.5, -(2 ** -1074), 'text', null, [-0, {deep: -Infinity}]];
  const back = fromExactJson(exactJson(values));
  assert.equal(back.length, values.length);
  values.forEach((v, i) => assert.ok(Object.is(back[i], v) || JSON.stringify(back[i]) === JSON.stringify(v), String(v)));
  assert.ok(Object.is(back[9][0], -0) && back[9][1].deep === -Infinity);
});

test('recordings preserve literal number tags and still read legacy numeric tags', () => {
  const numeric = [-0, NaN, Infinity, -Infinity];
  const tags = ['\u0000-0', '\u0000NaN', '\u0000Infinity', '\u0000-Infinity'];
  assert.deepEqual(fromExactJson(JSON.stringify(tags)), numeric);
  const values = [...tags, '\u0000ordinary text', '\u0000\u0000text', '', ...numeric];
  assert.deepEqual(fromExactJson(exactJson(values)), values);
  assert.equal(fromExactJson(JSON.stringify('\u0000an old log line')), '\u0000an old log line');
});

test('a synchronously failed call is recorded and releases the next reply for its patrol', async () => {
  const recorder = playRecorder('synchronous failure');
  const patrol = await recorder.callAsync('createGame', null, [], async () => ({time: 0}));
  await assert.rejects(recorder.callAsync('scope', patrol, [], () => {
    recorder.sent(new Map());
    throw new Error('adapter failed before returning');
  }), {message: 'adapter failed before returning'});
  await recorder.callAsync('scope', patrol, [], () => {
    recorder.sent(new Map());
    recorder.landed(patrol, {...patrol, time: 1});
    return Promise.resolve('delivered');
  });
  const oracle = Object.values(recorder.recording().oracles)[0];
  assert.equal(oracle.threw[1], 'adapter failed before returning');
  assert.equal(oracle.results[2], 'delivered');
  assert.equal(typeof oracle.digests[2], 'string');
});
