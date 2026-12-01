import {test} from 'node:test';
import assert from 'node:assert/strict';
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
