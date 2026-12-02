import {PAGE_FIELDS} from './page-patrol.js';
import {pageWorldShape} from './page-world.js';
import {rememberReadings} from './worker-readings.js';
import {refreshMirror, refreshChanged} from './world-mirror.js';
import {markReplay} from './replay-events.js';
import {reportInvalidNumber} from './invalid-numbers.js';
import {validSavedCaptain} from './captain.js';
import {exactJson as key} from './exact-json.js';
import {renderMath} from './render-math-elm.js';
import {mathProviderId, nativeMathProvider} from './math-provider.js';

// The worker holds one patrol. The page keeps a live mirror and may hold
// several patrol objects for save slots and the active game.
const changesOf = reply => reply.changes ?? (reply.world ? {set: reply.world, unset: [], whole: true} : null);
const snapshotOf = reply => ({changes: changesOf(reply), readings: reply.readings});
const worldOf = reply => reply.world ?? reply.changes?.set ?? null;

export const portTransport = app => ({
  send: command => app.ports.commands.send(command),
  listen: listener => app.ports.replies.subscribe(listener),
});

export const workerTransport = worker => ({
  send: command => worker.postMessage(command),
  listen: listener => worker.addEventListener('message', event => listener(event.data)),
});

const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
const pick = (from, keys) => Object.fromEntries(keys.filter(k => from[k] !== undefined).map(k => [k, from[k]]));
const defined = from => pick(from, Object.keys(from));

// Copy what JSON would carry while preserving NaN, infinities and signed zero.
const plain = value => Array.isArray(value) ? value.map(item => item === undefined ? null : plain(item))
  : isRecord(value) ? Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([name, item]) => [name, plain(item)])) : value;

const plan = (kind, values) => renderMath({operation: 'patrolOrderPlan', kind, ...values});
const orderLists = changes => changes.map(change => [...change]);
const merged = (base, changes) => plan('merge', {base, queued: orderLists(changes)});

// Exactly one exchange can be in flight. A rejected exchange still lets the
// next queued call run.
function queue(transport) {
  let waiting = null;
  transport.listen(reply => {
    const deliver = waiting;
    waiting = null;
    if (!deliver) throw new Error('The Elm simulation replied to no command');
    deliver(reply);
  });
  const exchange = command => new Promise((resolve, reject) => {
    waiting = reply => {
      if (reply.error) reject(new Error('The Elm simulation refused a command: ' + reply.error));
      else resolve(reply);
    };
    try {
      transport.send(command);
    } catch (error) {
      waiting = null;
      reject(error);
    }
  });
  let tail = Promise.resolve();
  return job => {
    const run = tail.then(() => job(exchange));
    tail = run.catch(() => undefined);
    return run;
  };
}

export async function elmSimulation(transport, options = {}) {
  const jobs = queue(transport);
  const reply = await jobs(exchange => exchange({kind: 'orderFields'})).catch(error => ({error: error.message}));
  if (reply.error || !reply.boat || !reply.gun || !reply.drone) throw new Error('The Elm simulation did not start: ' + (reply.error ?? 'no order fields'));
  const mathProvider = Object.hasOwn(reply, 'mathProvider') ? reply.mathProvider : nativeMathProvider;
  if (!mathProviderId(mathProvider)) throw new Error('Invalid worker math provider');
  return {mathProvider, ...ready(jobs, {boat: reply.boat, gun: reply.gun, drone: reply.drone}, options)};
}

// A track holds the last worker orders, the page changes queued since that
// reply, and keys for detecting writes on the same live patrol object.
function ready(jobs, fields, {onStray, reports}) {
  const places = plan('places', fields);
  const at = (world, [part, field]) => part ? world[part]?.[field] : world[field];
  const shaped = values => plan('shape', {
    values: places.flatMap((place, index) => values[index] === undefined ? [] : [[place, values[index]]]),
  });

  // Whole snapshots remove unreported orders. Deltas leave those fields as
  // the worker last reported them, unless the delta explicitly removes one.
  const reported = (base, {set, unset, whole}) => places.map(([part, field], i) => {
    const top = part ?? field;
    if (top in set) return structuredClone(part ? set[part]?.[field] : set[field]);
    return whole || unset.includes(top) ? undefined : base[i];
  });

  const changed = (s, t) => {
    const values = places.map(place => at(s, place));
    const current = values.map(value => key(value) ?? null);
    const prior = t.logged.map(value => value ?? null);
    return new Map(plan('changed', {current, prior}).map(index => [index, structuredClone(values[index])]));
  };

  const simulated = s => {
    const out = new Map();
    if (!onStray) return out;
    for (const [k, value] of Object.entries(s)) {
      if (fields.boat.includes(k) || PAGE_FIELDS.includes(k) || k === 'mathProvider') continue;
      const own = k === 'gun' ? fields.gun : k === 'drone' ? fields.drone : null;
      const workerFields = own && value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).filter(([name]) => !own.includes(name)))
        : value;
      out.set(k, key(workerFields));
    }
    return out;
  };

  const checked = (s, t) => {
    if (!onStray) return;
    const now = simulated(s);
    const stray = [...new Set([...now.keys(), ...t.replied.keys()])].filter(k => now.get(k) !== t.replied.get(k));
    if (stray.length) onStray(stray);
  };

  const tracks = new WeakMap();
  const track = s => {
    const t = tracks.get(s);
    if (!t) throw new Error('The Elm simulation was handed a patrol it did not create or restore');
    return t;
  };

  // Apply each tick in order so page hooks see the worker's state at that
  // tick. Later queued orders and edits made during the call go back on top.
  const landed = (s, t, worlds, own, before = () => {}, each = () => {}) => {
    if (t.unreplied[0] === own) t.unreplied.shift();
    t.base = merged(t.base, [own]);
    const since = changed(s, t);
    before();
    for (const [i, snapshot] of worlds.entries()) {
      rememberReadings(s, snapshot.readings);
      const world = snapshot.changes;
      if (world.whole) refreshMirror(s, world.set, ['mathProvider', ...PAGE_FIELDS]); else refreshChanged(s, world.set, world.unset);
      t.base = reported(t.base, world);
      t.replied = simulated(s);
      each(i);
    }
    reports?.landed(s, withOrders(s, t.base));
    t.logged = merged(t.base, t.unreplied).map(key);
    const over = new Map(plan('overrides', {queued: orderLists([...t.unreplied, since])}));
    if (!over.size || !worlds.length) return;
    checked(s, t);
    for (const [i, value] of over) {
      const [part, field] = places[i];
      (part ? s[part] : s)[field] = structuredClone(value);
    }
    t.replied = simulated(s);
  };

  // Recording uses the worker orders while leaving the page's world intact.
  const withOrders = (s, values) => {
    const world = {...s};
    for (const part of ['gun', 'drone']) if (world[part]) world[part] = {...world[part]};
    places.forEach(([part, field], i) => {
      const destination = part ? world[part] ??= {} : world;
      if (values[i] === undefined) delete destination[field];
      else destination[field] = values[i];
    });
    return world;
  };

  let held = null;
  const holding = async (s, exchange) => {
    if (s === held) return;
    const world = {...s};
    for (const key of PAGE_FIELDS) delete world[key];
    delete world.mathProvider;
    await exchange({kind: 'load', world: plain(world)});
    held = s;
  };

  // Take the page's edits when the call is made, even if another call still
  // has the worker. A failed job leaves the remaining queued edits intact.
  const call = (s, job) => {
    const t = track(s);
    checked(s, t);
    const own = changed(s, t);
    reports?.sent(own);
    for (const i of own.keys()) t.logged[i] = key(at(s, places[i]));
    t.unreplied.push(own);
    return jobs(async exchange => {
      try { return await job(exchange, t, own); } catch (e) {
        if (t.unreplied[0] === own) t.unreplied.shift();
        t.logged = merged(t.base, t.unreplied).map(key);
        throw e;
      }
    });
  };

  const orders = (t, own) => shaped(merged(t.base, [own]));
  const adopt = world => {
    if (!world) return world;
    const problems = pageWorldShape.problems(world, '$');
    if (problems.length) throw new Error('Invalid patrol snapshot: ' + problems.join('; '));
    const s = world, orders = places.map(place => structuredClone(at(s, place)));
    tracks.set(s, {base: orders, logged: orders.map(key), unreplied: [], replied: simulated(s)});
    held = s;
    return world;
  };

  const announce = (s, {replay = [], invalid = []}) => {
    for (const m of replay) markReplay(s, m.time, m.event);
    for (const p of invalid) reportInvalidNumber(p.where, p.value);
  };

  return {
    create: (mission, seed, options = {}) => jobs(async exchange => {
      const reply = await exchange({kind: 'create', mission, seed, options});
      const world = worldOf(reply);
      rememberReadings(world, reply.readings);
      return adopt(Object.assign(world, {photoArchive: [], photoSequence: 1}));
    }),
    restore: raw => jobs(async exchange => {
      if (raw === null) return null;
      let saved;
      try { saved = JSON.parse(raw); } catch { return null; }
      if (!isRecord(saved) || !validSavedCaptain(saved.captain)) return null;
      const {photoArchive, photoSequence, captain, ...save} = saved;
      const archive = pick({photoArchive, photoSequence}, ['photoArchive', 'photoSequence']);
      const reply = await exchange({kind: 'restore', save, archive}), world = worldOf(reply);
      if (!world || !reply.archive) return null;
      rememberReadings(world, reply.readings);
      return adopt(Object.assign(world, reply.archive, captain === undefined ? {} : {captain}));
    }),
    photoLibrary: photos => jobs(async exchange => (await exchange({kind: 'photoLibrary', photos})).result),
    photoInsertion: exposure => jobs(async exchange => (await exchange({kind: 'photoInsertion', exposure})).result),
    shortcutSettings: preferences => jobs(async exchange => (await exchange({kind: 'shortcutSettings', preferences})).result),
    shortcutAssignment: assignment => jobs(async exchange => (await exchange({kind: 'shortcutAssignment', assignment})).result),
    step: (s, dt, input = {}) => call(s, async (exchange, t, own) => {
      const {afterTick, beforeTicks, ...frame} = input;
      await holding(s, exchange);
      const ticks = (await exchange({kind: 'step', orders: orders(t, own), dt, input: defined(frame)})).ticks ?? [];
      landed(s, t, ticks.map(snapshotOf), own, () => beforeTicks?.(s), i => { announce(s, ticks[i]); afterTick?.(s); });
    }),
    act: (s, action) => call(s, async (exchange, t, own) => {
      await holding(s, exchange);
      const done = await exchange({kind: 'act', orders: orders(t, own), action: defined(action)});
      landed(s, t, [snapshotOf(done)], own);
      announce(s, done);
      return done.result;
    }),
  };
}
