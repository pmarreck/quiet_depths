import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {seeded} from './sim-harness.mjs';
import {exactJson} from '../src/play-recording.js';
import {environmentReading,rememberEnvironment} from '../src/environment-readings.js';
import {createGame, save, refreshReadings} from './elm-sim.mjs';
import {ReplayRecorder, ReplayPlayback, replayPicture} from '../src/instant-replay.js';
import {environmentAt} from '../src/environment.js';
import {rememberReadings} from '../src/worker-readings.js';
import {fixtureReadings} from './reading-fixture.mjs';
import {interpolateEnvironment} from '../src/replay-environment.js';

function clipFixture(withWaveClock = true) {
  const world = createGame('recon', 31, {difficulty: {instantReplay: true}, timeOfDay: 'night', changing: false});
  if (withWaveClock) world.wavePhase = 10;
  else delete world.wavePhase;
  refreshReadings(world);
  const left = {...environmentAt(world), hour: 23, cycle: .99, flash: 0, holiday: null, seaState: 2};
  rememberReadings(world, fixtureReadings({environment: left}));
  const rec = new ReplayRecorder(world, () => 0);
  world.time = 4;
  if (withWaveClock) world.wavePhase = 14;
  const right = {...left, hour: 1, cycle: .01, flash: 1, holiday: 'new-year', seaState: 6};
  rememberReadings(world, fixtureReadings({environment: right}));
  rec.capture(world);
  return {world, left, right, clip: {event: {kind: 'ground', time: 4, point: {x: world.x, y: world.y, depth: world.depth}}, frames: rec.history, wall: 0}};
}

test('replay pictures keep captured readings when the live worker reading changes', () => {
  const {world, left, right, clip} = clipFixture();
  const first = environmentAt(clip.frames[0]);
  assert.equal(first.hour, left.hour);
  assert.equal(environmentAt(clip.frames[1]).hour, right.hour);
  refreshReadings(world);
  assert.deepEqual(environmentAt(clip.frames[0]), first);
  first.sunDirection.x = 999;
  assert.notEqual(environmentAt(clip.frames[0]).sunDirection.x, 999);
});

test('replay wraps clock and moon cycles, holds categorical readings and never anticipates a flash', () => {
  const {clip} = clipFixture(), frame = replayPicture(clip, 2), e = environmentAt(frame);
  assert.equal(e.hour, 0); assert.ok(Math.abs(e.cycle) < 1e-12);
  assert.equal(e.flash, 0); assert.equal(e.holiday, null); assert.equal(e.seaState, 2);
  assert.equal(e.wavePhase, frame.wavePhase); assert.equal(e.sampledAt, frame.time);
  assert.equal(environmentAt(replayPicture(clip, 4)).flash, 1);
});

test('playback carries readings across copied and updated frames without writing the live patrol', () => {
  const {world, clip} = clipFixture(), before = save(world), playback = new ReplayPlayback(clip);
  assert.equal(environmentAt(playback.world).hour, 23);
  playback.advance(2);
  assert.equal(environmentAt(playback.world).hour, 0);
  assert.equal(environmentAt(playback.world).sampledAt, playback.cursor);
  playback.advance(10);
  assert.equal(environmentAt(playback.world).flash, 1);
  assert.equal(environmentAt(playback.world).sampledAt, playback.cursor);
  assert.equal(save(world), before);
  assert.equal(Object.hasOwn(playback.world, 'readings'), false);
});

test('replay blends captured light and wind continuously and refuses a missing endpoint channel', () => {
  const {clip} = clipFixture(), [a, b] = clip.frames;
  const left = environmentAt(a), right = {...environmentAt(b), wind: left.wind + 8,
    sunDirection: {x: left.sunDirection.x + .4, y: left.sunDirection.y - .2, z: left.sunDirection.z}};
  rememberReadings(b, fixtureReadings({environment: right}));
  const frame = replayPicture(clip, 1), e = environmentAt(frame);
  assert.equal(e.wind, left.wind + 2);
  assert.ok(Math.abs(e.sunDirection.x - left.sunDirection.x - .1) < 1e-12);
  assert.ok(Math.abs(e.sunDirection.y - left.sunDirection.y + .05) < 1e-12);
  assert.throws(() => interpolateEnvironment(a, {}, {time: 1}, .25), /no worker environment/);
  assert.doesNotThrow(() => interpolateEnvironment({}, {}, {time: 1}, .25));
});

test('legacy replay pictures omit both wave clock fields instead of fabricating a phase', () => {
  const {clip} = clipFixture(false), frame = replayPicture(clip, 2);
  for (const value of [environmentAt(frame), environmentAt(new ReplayPlayback(clip).world)]) {
    assert.equal(Object.hasOwn(value, 'wavePhase'), false);
    assert.equal(Object.hasOwn(value, 'sampledAt'), false);
  }
});

function replayEnvironmentCases(random) {
  const scalarKeys = ['cloud','rain','storm','waveScale','waveSpeed','wind','visibility','sunAltitude',
    'daylight','twilight','fog','illumination','clearLight','moonLight','opticalRange','subVisualRange','lightRange'];
  const weather = ['clear','cloudy','rain','storm'], phases = ['Night','Day','Dawn','Dusk'];
  const holidays = [null,'christmas','new-year'];
  const direction = () => ({x:random()-.5,y:random()-.5,z:random()-.5});
  const endpoint = i => ({
    ...Object.fromEntries(scalarKeys.map(key=>[key,random()*7])),
    ...(i%3 ? {sampledAt:i*15,wavePhase:i*.811} : {}),
    weather:weather[i%4],weatherId:weather[i%4],phase:phases[i%4],
    hour:[0,2,23,7,19][i%5],date:'1972-12-'+(i%31+1),holiday:holidays[i%3],day:i%366,
    cycle:[.97,.08,0,.5,1,.03][i%6],moonDirection:direction(),sunDirection:direction(),
    navigationLights:i%2===0,seaState:i%8,flash:i%3/2
  });
  return Array.from({length:1500},(_,i)=>[
    endpoint(i),endpoint(i+1),i%5===0?{time:i/3}:{time:i/3,wavePhase:i%19/3},
    [0,.001,.25,.5,.999,1][i%6]
  ]);
}
const orderedEnvironment = value => Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0));

test('Elm replay weather preserves 1,500 recorded readings and their legacy clocks',()=>{
  const inputs=replayEnvironmentCases(seeded(328));
  assert.equal(inputs.length,1500);
  const answers=inputs.map(([left,right,clock,fraction])=>{
    const a={},b={},out={...clock};
    rememberEnvironment(a,left);
    rememberEnvironment(b,right);
    interpolateEnvironment(a,b,out,fraction);
    return orderedEnvironment(environmentReading(out));
  });
  assert.equal(createHash('sha256').update(exactJson(answers)).digest('hex'),'a2696834c1ed5b1ebc80f72db03b421c8944a87709557800ca62e51dd073ec16');
});
