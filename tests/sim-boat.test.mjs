import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {dieselModes,surfaceKnots,electricKnots} from '../src/page-catalog.js';
import {isDieselMode} from '../src/page-actions.js';
import {exactJson} from '../src/play-recording.js';
import * as surfaceReference from './surface-reference.mjs';
import {elm, sameResults, seeded} from './sim-harness.mjs';

test('the page plant constants and diesel-mode guard match the canonical definitions', async () => {
  assert.deepEqual((await elm('powerPlant.constants'))[0], {SURFACE_KNOTS: surfaceKnots, ELECTRIC_KNOTS: electricKnots});
  assert.deepEqual(dieselModes, {charge:'Charge',drive:'Drive',assist:'Battery assist'});
  const modes = ['charge', 'drive', 'assist', 'Charge', 'toString', 'constructor', '', 7, null].map(v => [v]);
  sameResults(await elm('powerPlant.isDieselMode', modes), modes.map(([v]) => isDieselMode(v)));
});

test('the Elm throttle lever preserves the original page conversion and canonicalizes idle', async () => {
  const random = seeded(62), levers = [-5, -4, -3.9999, -0, 0, 1, 16.9999, 17, 18, ...Array.from({length: 500}, () => random() * 30 - 8)].map(v => [v]);
  const canonical = n => Object.is(n, -0) ? 0 : n;
  const converted = levers.map(([v]) => Math.min(100, Math.max(-100, v * 100 / (v < 0 ? 4 : 17))));
  assert.equal(converted[3], -0);
  sameResults(await elm('powerPlant.throttlePercent', levers), converted.map(canonical));
  const percents = [-101, -100, -50, -0, 0, 50, 100, 101, ...Array.from({length: 500}, () => random() * 220 - 110)].map(v => [v]);
  const orders = percents.map(([v]) => v * (v < 0 ? 4 : 17) / 100);
  assert.equal(orders[3], -0);
  sameResults(await elm('powerPlant.throttleOrder', percents), orders.map(canonical));
});

test('the worker and renderer agree with the independent sea, hull and seed calculations', async () => {
  const motion = await import('../src/surface-motion.js'), random = seeded(63);
  const [constants] = await elm('surfaceMotion.constants');
  assert.deepEqual(constants, {periscopeDepth: motion.periscopeDepth, WAVE_COMPONENTS: motion.WAVE_COMPONENTS.map(w => ({...w}))});
  assert.deepEqual(constants, {periscopeDepth: surfaceReference.periscopeDepth, WAVE_COMPONENTS: surfaceReference.WAVE_COMPONENTS});
  const preserve = async (name, cases, rough) => {
    const expected = cases.map(args => surfaceReference[name](...args, rough));
    sameResults(await elm('surfaceMotion.' + name, cases), expected);
    sameResults(cases.map(args => motion[name](...args)), expected);
  };
  const sea = () => {
    const s = {waveScale: random() * 2.5, waveSpeed: .4 + random() * 1.2};
    if (random() < .5) s.wavePhase = random() * 900;
    if (random() < .4) s.sampledAt = random() * 600;
    return s;
  };
  const phases = Array.from({length: 600}, () => [random() * 900, sea()]);
  await preserve('wavePhaseAt', phases);
  const heights = Array.from({length: 3000}, () => [(random() - .5) * 20000, (random() - .5) * 20000, random() * 900, sea()]);
  assert.ok(heights.some(args => surfaceReference.surfaceHeight(...args, true) !== surfaceReference.surfaceHeight(...args)));
  await preserve('surfaceHeight', heights, true);
  // Depths across the periscope depth where the sea stops moving the hull.
  const hulls = [];
  for (const depth of [-2, 0, 3, 14.999, 15, 15.001, 40]) for (let i = 0; i < 40; i++)
    hulls.push([{x: (random() - .5) * 8000, y: (random() - .5) * 8000, heading: random() * 360, depth, pitch: (random() - .5) * .2}, sea(), random() * 900]);
  for (let i = 0; i < 2000; i++) hulls.push([{x: (random() - .5) * 8000, y: (random() - .5) * 8000, heading: random() * 360, depth: random() * 18 - 1, pitch: (random() - .5) * .3}, sea(), random() * 900]);
  assert.ok(hulls.some(args => exactJson(surfaceReference.surfaceMotion(...args, true)) !== exactJson(surfaceReference.surfaceMotion(...args))));
  await preserve('surfaceMotion', hulls, true);
  const boat = () => {
    const b = {x: (random() - .5) * 4000, y: (random() - .5) * 4000, heading: random() * 360, depth: random() * 200, pitch: random() < .05 ? NaN : (random() - .5) * .6};
    if (random() < .8) b.roll = random() < .05 ? NaN : (random() - .5) * .8;
    return b;
  };
  const offsets = Array.from({length: 3000}, () => {
    const o = {};
    for (const key of ['side', 'forward', 'down']) if (random() < .8) o[key] = (random() - .5) * 60;
    return [boat(), o];
  });
  await preserve('boatPoint', offsets);
  const locals = Array.from({length: 3000}, () => [boat(), {x: (random() - .5) * 4000, y: (random() - .5) * 4000, depth: random() * 300}]);
  await preserve('boatLocal', locals);
  const draws = [[0, 0], [1, 0], [-1, 0], [2 ** 31, 7], [2 ** 32 + 3, 7], [-(2 ** 40), 3], [1.5, 2.5], [NaN, 1], [42, -1], [42, 2 ** 31], [42, 1e12]];
  for (let i = 0; i < 20000; i++) draws.push([Math.floor(random() * 2 ** 32), Math.floor(random() * 5000)]);
  const hashes = draws.map(args => surfaceReference.hash01(...args));
  same(await elm('surfaceMotion.hash01', draws), hashes);
  same(draws.map(args => motion.hash01(...args)), hashes);
});

function same(actual, expected) {
  const differ = expected.flatMap((e, i) => Object.is(e, actual[i]) ? [] : [i]);
  assert.equal(differ.length, 0, `${differ.length} hash results differ, first at ${differ[0]}: ${actual[differ[0]]} vs ${expected[differ[0]]}`);
}

test('the Elm ROV nose, camera pitch and tether point preserve the recorded TypeScript answers', async () => {
  const rov = await import('../src/rov-flight.js'), random = seeded(64);
  const recorded = (answers, count, hash) => {
    assert.equal(answers.length, count);
    assert.equal(createHash('sha256').update(exactJson(answers)).digest('hex'), hash);
    return answers;
  };
  assert.deepEqual((await elm('rovFlight.constants'))[0], {maxNosePitch: rov.maxNosePitch, cableGland: {...rov.cableGland}});
  const pitches = [];
  for (const vs of [-3, -1, -.5, -0, 0, .5, 1, 3]) for (const nose of [null, 0, -60, 60, 15]) pitches.push([vs, nose]);
  for (let i = 0; i < 300; i++) pitches.push([(random() - .5) * 4, random() < .5 ? null : (random() - .5) * 120]);
  const pitchAnswers = pitches.map(([vs, nose]) => rov.droneCameraPitch(vs, nose));
  const oldPitch = pitches.map(([vs, nose]) => (nose ?? -18 * Math.max(-1, Math.min(1, vs))) * Math.PI / 180);
  recorded(oldPitch, 340, '08d967f1964e1a6736b58075239d860be34f6ace10b3ffc9ff10c22a254e9f87');
  assert.equal(oldPitch.filter(n => Object.is(n, -0)).length, 1);
  const level = oldPitch.map(n => Object.is(n, -0) ? 0 : n);
  sameResults(pitchAnswers, level);
  sameResults(await elm('rovFlight.droneCameraPitch', pitches), level);
  const poses = Array.from({length: 1000}, () => [{x: (random() - .5) * 2000, y: (random() - .5) * 2000, depth: random() * 300, heading: random() * 360,
    verticalSpeed: (random() - .5) * 4, nosePitch: random() < .4 ? null : (random() - .5) * 120}]);
  const attachments = poses.map(([d]) => rov.droneTetherAttachment(d));
  sameResults(await elm('rovFlight.droneTetherAttachment', poses), recorded(attachments, 1000, '4f0c25c375c1307e4563af817cf64427863f9dff108926849f75eb9c2976880a'));
  const changes = [];
  for (const nose of [null, 55, -55, 0]) for (const degrees of [-10, 0, 4, 10]) for (const inverted of [false, true])
    changes.push([{nosePitch: nose, verticalSpeed: .7, targetDepth: 40, depth: 33}, degrees, inverted]);
  for (let i = 0; i < 300; i++) changes.push([{nosePitch: random() < .3 ? null : (random() - .5) * 120, verticalSpeed: (random() - .5) * 3, targetDepth: random() * 100, depth: random() * 100}, (random() - .5) * 40, random() < .5]);
  const orders = changes.map(([d, degrees, inverted]) => {const c = {...d}; rov.changeNosePitch(c, degrees, inverted); return c;});
  sameResults(await elm('rovFlight.changeNosePitch', changes), recorded(orders, 332, 'd4a40552a5edd1b327bee97bf6f7824fb7e5da8d43694e56702b216fa507912a'));
});

test('the renderer uses the recorded wake crossings and the worker keeps a growing, aging trail', async () => {
  const wake = await import('../src/surface-wake.js'), {createGame, step} = await import('./elm-sim.mjs'), {environmentAt} = await import('../src/environment.js'), random = seeded(65);
  assert.equal((await elm('surfaceWake.wakeLifetime'))[0], wake.wakeLifetime);
  const sea = () => {
    const s = {waveScale: random() * 2.5, waveSpeed: .4 + random() * 1.2};
    if (random() < .5) s.wavePhase = random() * 900;
    return s;
  };
  const boat = () => {
    const b = {x: (random() - .5) * 6000, y: (random() - .5) * 6000, heading: random() * 360, depth: random() * 27 - 2, pitch: (random() - .5) * .4,
      speed: (random() < .5 ? -1 : 1) * random() * 14, scope: random() < .4, systems: {periscope: [0, -0, NaN, 60, 100][Math.floor(random() * 5)]}, time: random() * 900};
    if (random() < .3) b.scopeTravel = random();
    return b;
  };
  const crossings = Array.from({length: 4000}, () => [boat(), sea()]);
  // The depth and speed limits, ahead and astern.
  for (const depth of [22.999, 23, 23.001]) for (const speed of [.0999, .1, -.1, 6]) crossings.push([{...boat(), depth, speed}, {waveScale: 0, waveSpeed: 1}]);
  for (const depth of [0, 2, 5, 9, 12]) for (const pitch of [-.3, 0, .3]) crossings.push([{...boat(), depth, pitch, speed: 8, scope: true, systems: {periscope: 100}}, {waveScale: 0, waveSpeed: 1}]);
  // Exact edges: a steeply pitched hull at exactly 23 m still breaks the
  // surface; exactly 0.1 knot at the surface still leaves a wake; and at 15 m,
  // where the sea's response is exactly zero, a flat sea puts the snorkel top
  // at -0 clearance, which leads the crossing when backing down with the scope up.
  const flat = {waveScale: 0, waveSpeed: 1}, still = {x: 0, y: 0, heading: 0, scope: false, systems: {periscope: 100}, time: 0};
  for (const depth of [22.999, 23, 23.001]) crossings.push([{...still, depth, pitch: .78, speed: 6}, flat]);
  for (const speed of [.0999, .1, -.1]) crossings.push([{...still, depth: 0, pitch: 0, speed}, flat]);
  crossings.push([{...still, depth: 15, pitch: 0, speed: -5, scope: true}, flat], [{...still, depth: 15, pitch: 0, speed: 5, scope: true}, flat]);
  const expected = crossings.map(([b, s]) => wake.surfaceCrossing(b, s) ?? null);
  assert.ok(expected.filter(Boolean).length > 500 && expected.filter(e => !e).length > 500, 'the corpus finds and misses crossings');
  assert.equal(expected.length, 4035);
  assert.equal(expected.filter(Boolean).length, 2558);
  const oldFieldOrder = expected.map(w => w && ({x:w.x,y:w.y,time:w.time,heading:w.heading,width:w.width,strength:w.strength}));
  assert.equal(createHash('sha256').update(exactJson(oldFieldOrder)).digest('hex'), '86324bcec5c5b654ed274e2e1f95d9428a64c1cffb5f5f5279d7ebcb84873109');
  sameResults(await elm('surfaceWake.surfaceCrossing', crossings), expected);
  const surfaced = {...still, depth: 0, pitch: 0, speed: 6};
  assert.ok((await elm('surfaceWake.surfaceCrossing', [[surfaced, flat]]))[0]);
  assert.deepEqual(await elm('surfaceWake.surfaceCrossing', [Infinity, -Infinity, NaN].map(speed => [{...surfaced, speed}, flat])), [null, null, null]);
  // A surfaced patrol recorded tick by tick, compared at every step.
  const s = createGame('recon', 9);
  Object.assign(s, {depth: 0, targetDepth: 0, speed: 9, targetSpeed: 17, engine: 'diesel', dieselMode: 'drive', ships: []});
  const steps = [];
  for (let i = 0; i < 400; i++) {
    step(s, .25);
    if (i % 7 === 0) s.targetHeading = (s.targetHeading + 40) % 360;
    if (i === 200) {s.targetDepth = 30;}
    const before = {...structuredClone({x: s.x, y: s.y, heading: s.heading, depth: s.depth, pitch: s.pitch, speed: s.speed, scope: s.scope, systems: {periscope: s.systems.periscope}, time: s.time + [0, .5, 1, 1.5, 27][i % 5], wake: s.wake}), ...(s.scopeTravel === undefined ? {} : {scopeTravel: s.scopeTravel})};
    const {waveScale, waveSpeed, wavePhase, sampledAt} = environmentAt(s), sea = {waveScale, waveSpeed};
    if (wavePhase !== undefined) sea.wavePhase = wavePhase;
    if (sampledAt !== undefined) sea.sampledAt = sampledAt;
    steps.push([before, sea]);
  }
  const trails = await elm('surfaceWake.recordWake', steps);
  assert.ok(trails.some(t => t.length > 20) && trails.some((t, i) => i > 0 && t.length < trails[i - 1].length), 'the trail grows and ages');
});
