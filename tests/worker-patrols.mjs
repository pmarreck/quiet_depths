import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as core from './elm-sim.mjs';
import {missions as MISSIONS} from '../src/mission-catalog.js';
import {listenForReplayEvents} from '../src/replay-events.js';
import {setInvalidNumberReporter} from '../src/invalid-numbers.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {sameResults, seeded, exact} from './sim-harness.mjs';
import {SOURCES, transport, strict, pageless} from './elm-simulation-harness.mjs';
import {electricalStatus} from '../src/worker-readings.js';

const {createGame, save, restore, step, ping, photograph, fire, decoy, deployDrone,
  recallDrone, fireDeckGun, aimGunAt, orderScope, requestRecon, startRescue,
  dronePhotograph, endPatrolEarly} = core;
const pick = (random, list) => list[Math.floor(random() * list.length)];

// Each page action as the synchronous Elm core runs it.
export const CORE = {
  ping: w => ping(w), photograph: (w, a) => photograph(w, a.look), fire: (w, a) => fire(w, a.id), decoy: w => decoy(w), deployDrone: w => deployDrone(w),
  recallDrone: w => recallDrone(w), fireDeckGun: (w, a) => fireDeckGun(w, {bearing: a.bearing, elevation: a.elevation}), aimGunAt: (w, a) => aimGunAt(w, {x: a.x, y: a.y}),
  orderScope: (w, a) => orderScope(w, a.raised), requestRecon: (w, a) => requestRecon(w, a.area), startRescue: w => startRescue(w), dronePhotograph: w => dronePhotograph(w),
  endPatrolEarly: w => endPatrolEarly(w), log: (w, a) => core.act(w,{kind:'log',text:a.text}),
};

// The replay marks and invalid numbers a patrol announces while `work` runs.
export async function announced(world, marks, work) {
  const invalid = [], previous = setInvalidNumberReporter(problem => invalid.push(problem));
  const before = marks.length;
  try { return {result: await work(), replay: marks.slice(before), invalid}; } finally { setInvalidNumberReporter(previous); }
}

// Play every mission at both lengths. Compare every tick, replay mark
// and invalid number between the synchronous core and the worker mirror.
async function comparePatrols(via) {
  const sim = await elmSimulation(transport(via), strict), random = seeded(911), kinds = Object.keys(CORE), written = new Set();
  let turn = 0, frames = 0, ticks = 0;
  for (const [n, {id}] of MISSIONS.entries()) for (const longPatrol of [false, true]) {
    const seed = 900 + 2 * n + Number(longPatrol), options = exact({difficulty: {longPatrol}, weather: pick(random, [undefined, 'storm', 'fog'])});
    const t = createGame(id, seed, options), m = await sim.create(id, seed, options);
    assert.deepEqual(pageless(m), pageless(t), id + ': created alike');
    const tMarks = [], mMarks = [];
    listenForReplayEvents(t, {mark: (time, event) => tMarks.push({time, event})});
    listenForReplayEvents(m, {mark: (time, event) => mMarks.push({time, event})});
    for (let k = 0; k < 12 && t.status === 'patrol'; k++) {
      const where = id + (longPatrol ? ' long' : '') + ' frame ' + k;
      const orders = {};
      if (random() < .3) orders.targetSpeed = pick(random, [0, 4, 9, 14]);
      if (random() < .3) orders.targetDepth = pick(random, [0, 0, 18, 60]);
      if (random() < .3) orders.targetHeading = Math.floor(random() * 360);
      if (random() < .15) orders.silent = random() < .5;
      if (random() < .1) orders.route = {x: t.x + 800, y: t.y + 800};
      if (random() < .1) orders.scopeSteerBearing = Math.floor(random() * 360);
      if (random() < .1) orders.runSetting = pick(random, [1500, 4320]);
      const powered = !electricalStatus(t).blackout;
      if (powered) {
        Object.assign(t, structuredClone(orders));
        Object.assign(m, structuredClone(orders));
      }
      // Now and then, every other field the page writes, on both patrols.
      if (random() < .15 && powered) for (const s of [t, m]) {
        Object.assign(s, {engine: k % 2 ? 'diesel' : 'electric', dieselMode: ['charge', 'drive', 'assist'][k % 3], scopeAngle: 20, towerAngle: 15, towerPitch: -3,
          repair: 120, photoCooldown: 2, reconArchivedSequence: s.recon.sequence, newYearWatch: 2});
        s.patrolId ??= 'abcdef0123456789abcdef0123456789';
        Object.assign(s.gun, {angle: 30, elevation: 8});
        Object.assign(s.drone, {targetSpeed: 2, targetDepth: 40, targetHeading: 90, nosePitch: k % 3 ? 12 : null});
        s.imagers.scribbler = 'survey';
        s.imagers.painter = k % 2 ? 'detail' : null;
        written.add('all');
      }
      const kind = kinds[turn++ % kinds.length], target = t.ships[0] ?? t;
      const action = {kind, look: Math.floor(random() * 360), id: t.contacts[0]?.id ?? 'nobody', bearing: 90, elevation: 5, x: target.x, y: target.y, raised: random() < .5,
        area: {x: t.x + 1500, y: t.y + 2500, size: 10000}, text: 'Captain to the bridge.'};
      const a = await announced(t, tMarks, () => CORE[kind](t, action)), b = await announced(m, mMarks, () => sim.act(m, action));
      sameResults([exact({result: b.result ?? null, replay: b.replay, invalid: b.invalid, world: pageless(m)})], [exact({result: a.result ?? null, replay: a.replay, invalid: a.invalid, world: pageless(t)})]);
      const before = t;
      const dt = pick(random, [1 / 60, .25, 1, 5, 30, 90]), input = exact({timeRate: pick(random, [undefined, 1, 4, 16]), observation: pick(random, [undefined, null, 'scope', 'tower']),
        paused: pick(random, [undefined, null, undefined, undefined, true]), modal: pick(random, [undefined, null, undefined, undefined, true]),
        imaging: pick(random, [undefined, null, {mode: 'scribbler', profile: 'survey'}, {mode: 'painter', profile: 'detail'}]), lampInView: pick(random, [undefined, null, before.ships[0]?.id, before.ships[1]?.id]),
        look: pick(random, [undefined, random() * 360])});
      const shipsBefore = new Map(m.ships.map(v => [v.id, v])), eventsBefore = new Set(m.events);
      const tTicks = [], mTicks = [];
      const c = await announced(t, tMarks, () => step(t, dt, {...input, afterTick: s => tTicks.push(pageless(s))}));
      const d = await announced(m, mMarks, () => sim.step(m, dt, {...input, afterTick: s => mTicks.push(pageless(s))}));
      assert.equal(mTicks.length, tTicks.length, where + ': as many ticks');
      sameResults(mTicks, tTicks);
      sameResults([exact({replay: d.replay, invalid: d.invalid})], [exact({replay: c.replay, invalid: c.invalid})]);
      for (const v of m.ships) if (shipsBefore.has(v.id)) assert.equal(v, shipsBefore.get(v.id), where + ': ship ' + v.id + ' keeps its identity');
      assert.ok(m.events.filter(e => eventsBefore.has(e)).length >= Math.min(eventsBefore.size, m.events.length) - 2, where + ': log lines keep their identity');
      frames++; ticks += tTicks.length;
    }
    const resumed = await sim.restore(JSON.stringify(m)), expected = restore(save(t));
    sameResults([resumed && pageless(resumed)], [expected && pageless(expected)]);
  }
  assert.ok(frames > 150 && ticks > 1000, 'many frames and ticks: ' + frames + ', ' + ticks);
  assert.ok(written.has('all'), 'every order field written');
}

export function checkPatrols(shipped) {
  const sources = SOURCES.filter(([, via]) => Boolean(via.shipped) === shipped);
  assert.ok(sources.length);
  for (const [how, via] of sources) {
    test('the page played through the Elm worker matches the synchronous Elm core, ' + how, () => comparePatrols(via));
  }
}
