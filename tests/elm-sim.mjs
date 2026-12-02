// The Elm simulation with the TypeScript simulation's names and call shape,
// for the behavior tests that once ran on the TypeScript (the cutover,
// docs/plan_context/simulation-to-elm.md). A test writes fields on the
// world, calls a function and reads the world, as it did: each call sends
// the world as it stands to the Elm harness (elm/SimHarness.elm) and merges
// the reply back into the same object with the page's own merge
// (typescript/world-mirror.ts), so records and lists keep their identity.
// Replay events and invalid numbers are passed on as the page's adapter
// passes them (typescript/elm-simulation.ts), so a test that meets an
// invalid number still fails where it happened.
//
// Calls are synchronous. Elm's outgoing-port manager sleeps one event-loop
// turn after each message it delivers, so a second call in the same turn
// would get no answer until the test yielded. `synchronousPorts` removes
// that sleep from the compiled harness; the computation is unchanged.
import {rememberReadings} from '../src/worker-readings.js';
import {compiledElm} from './sim-harness.mjs';
import {refreshChanged, refreshMirror} from '../src/world-mirror.js';
import {markReplay} from '../src/replay-events.js';
import {reportInvalidNumber} from '../src/invalid-numbers.js';
import {PAGE_FIELDS} from '../src/page-patrol.js';
import {validSavedCaptain} from '../src/captain.js';
import {isDeepStrictEqual} from 'node:util';

const OUTGOING_SLEEP = /(function _Platform_setupOutgoingPort\(name\)\s*\{[\s\S]*?var init = )_Process_sleep\(0\);/;
// The compiled program with its outgoing ports answering within the call.
export function synchronousPorts(js) {
  if (!OUTGOING_SLEEP.test(js)) throw new Error('The compiled Elm no longer sets up outgoing ports as synchronousPorts expects');
  return js.replace(OUTGOING_SLEEP, '$1_Scheduler_succeed(0);');
}

let app = null, answer = null, nextId = 0;
function harness() {
  if (app) return app;
  app = compiledElm('elm/SimHarness.elm', synchronousPorts).SimHarness.init();
  app.ports.results.subscribe(reply => { answer = reply; });
  return app;
}

// Runs one harness function on `args` and returns its result.
export function call(fn, ...args) {
  const id = nextId++;
  answer = null;
  harness().ports.calls.send({id, fn, batch: [args]});
  const reply = answer;
  answer = null;
  if (!reply || reply.id !== id) throw new Error(`The Elm harness did not answer ${fn} within the call`);
  if (reply.error) throw new Error(`${fn}: ${reply.error}`);
  return reply.results[0];
}

// A harness function as a plain function of its arguments.
export const elmFunction = fn => (...args) => call(fn, ...args);
// A harness function for a TypeScript function that changed its first
// argument in place: the fields the reply returns are laid over that
// argument, and what it announced is passed on. Returns nothing, as those
// TypeScript functions did.
export const inPlace = fn => (target, ...args) => {
  const {replay, invalid, ...fields} = call(fn, sent(target), ...args);
  overlay(target, fields);
  announce(target, {replay, invalid});
};
// Most harness functions return only the fields they change, and a record
// in such a reply may hold only some of its fields (a repair limit for the
// hull alone, say). So a reply is laid over the object record by record and
// removes nothing; lists and values merge as the page merges them. Only the
// whole worlds of a step or an action replace the patrol (`adopt`).
const isRecord = v => !!v && typeof v === 'object' && !Array.isArray(v);
export function overlay(target, fields) {
  for (const [k, v] of Object.entries(fields)) {
    if (isRecord(v) && isRecord(target[k])) overlay(target[k], v);
    else refreshChanged(target, {[k]: v}, []);
  }
}

// The world as the simulation receives it: without the fields the page keeps.
const sent = s => {
  const w = {...s};
  for (const k of PAGE_FIELDS) delete w[k];
  return w;
};
// Leaves out undefined values, which the harness's decoders take as absent.
const defined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// Brings `s` up to the world the simulation returned, keeping the page's fields.
export const refreshReadings = s => { rememberReadings(s, call('sim.readings', sent(s))); return s; };
export const adopt = (s, world) => { refreshMirror(s, world, PAGE_FIELDS); refreshReadings(s); };
const announce = (s, {replay = [], invalid = []}) => {
  for (const m of replay) markReplay(s, m.time, m.event);
  for (const p of invalid) reportInvalidNumber(p.where, p.value);
};

export function createGame(mission = 'recon', seed = 19830604, options = {}) {
  return refreshReadings(Object.assign(call('patrolCreate.createGame', mission, seed, defined(options)), {photoArchive: [], photoSequence: 1}));
}

// Steps the patrol in quarter-second ticks, as the page's frame does: the
// hooks run before the first tick and after each one.
export function step(s, dt, input = {}) {
  const {afterTick, beforeTicks, ...frame} = input;
  const ticks = call('sim.step', sent(s), dt, defined(frame));
  beforeTicks?.(s);
  for (const tick of ticks) {
    adopt(s, tick.world);
    announce(s, tick);
    afterTick?.(s);
  }
}

// One of the page's actions on the patrol (elm/Sim/PatrolCommand.elm), returning its result.
export function act(s, action) {
  const done = call('sim.act', sent(s), defined(action));
  adopt(s, done.world);
  announce(s, done);
  return done.result;
}
export const ping = s => act(s, {kind: 'ping'});
export const photograph = (s, look) => act(s, {kind: 'photograph', look});
export const fire = (s, id) => act(s, {kind: 'fire', id});
export const decoy = s => act(s, {kind: 'decoy'});
export const deployDrone = s => act(s, {kind: 'deployDrone'});
export const recallDrone = s => { act(s, {kind: 'recallDrone'}); };
// src/sim.js's log was the plain function on any record with events and a
// time (typescript/mechanics.ts), not the page's log action.
export const log = (s, text, kind = 'info') => { refreshChanged(s, {events: call('mechanics.log', {events: s.events, time: s.time}, text, kind)}, []); };
export const fireDeckGun = (s, {bearing, elevation}) => act(s, {kind: 'fireDeckGun', bearing, elevation});
export const aimGunAt = (s, point) => act(s, {kind: 'aimGunAt', ...point});
export const orderScope = (s, raised) => act(s, {kind: 'orderScope', raised});
export const requestRecon = (s, area) => act(s, {kind: 'requestRecon', area});
export const startRescue = s => act(s, {kind: 'startRescue'});
export const dronePhotograph = s => act(s, {kind: 'dronePhotograph'});
export const endPatrolEarly = s => act(s, {kind: 'endPatrolEarly'});

// The save is the world as JSON, as the page writes it.
export const save = s => JSON.stringify(s);

// Restores a save with the same Elm archive and patrol decoders as the worker.
export function restore(raw) {
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!isRecord(saved) || !validSavedCaptain(saved.captain)) return null;
  const {photoArchive, photoSequence, captain} = saved;
  const archive = call('photoArchive.restore', defined({photoArchive, photoSequence}));
  if (!archive) return null;
  const world = call('patrolRestore.restore', sent(saved));
  return world ? refreshReadings(Object.assign(world, archive, captain === undefined ? {} : {captain})) : null;
}

// Functions the page's actions do not cover, which tests call directly.
export function dropDepthCharge(s, order) {
  const [charge, {replay, invalid, ...fields}] = call('patrolContacts.dropDepthCharge', sent(s), defined(order));
  overlay(s, fields);
  announce(s, {replay, invalid});
  return charge;
}
export function contact(s, ship, method) {
  const [reported, {replay, invalid, ...fields}] = call('patrolContacts.contact', sent(s), ship, method);
  overlay(s, fields);
  announce(s, {replay, invalid});
  // The TypeScript returned the contact the patrol holds, so later reports
  // update it and a change to it changes the patrol.
  return s.contacts.find(c => c.id === reported.id) ?? reported;
}
// Elm reads the environment from the patrol. A test may pass the patrol's
// environment with its optical range changed; any other change is refused
// rather than ignored.
export function isVisible(s, ship, look = null, env) {
  if (env === undefined) return call('patrolContacts.isVisible', sent(s), ship, look);
  const base = call('environment.environmentAt', s), changed = Object.keys(env).filter(k => !isDeepStrictEqual(env[k], base[k]));
  if (changed.some(k => k !== 'opticalRange')) throw new Error('isVisible can change only the optical range, not ' + changed.join(', '));
  return call('patrolContacts.isVisible', sent(s), ship, look, {opticalRange: env.opticalRange});
}
export const getSoundings = (s, drone = false) => call('patrolCreate.getSoundings', sent(s), drone);

// Completing records a test builds by hand. The TypeScript read a field a
// test left out as undefined; Elm's decoders require it. Each helper fills
// what the test left out with the values the game gives a new record of
// that kind: a ship as a patrol starts one, and a contact as a first
// passive bearing makes one (no position, range 0).
export const freshShip = fields => ({name: fields.id, heading: 0, speed: 0, hull: 100, alert: 0, attack: 0, ...fields});
export const heardContact = fields => ({label: 'A1', x: 0, y: 0, range: 0, confidence: .24, age: 0, identified: false, method: 'passive', ...fields});

export {missions as MISSIONS} from '../typescript/mission-catalog.ts';
