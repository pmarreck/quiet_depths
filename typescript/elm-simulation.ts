import {PAGE_FIELDS, type PagePatrol} from './page-patrol.ts';
// Runs the patrol simulation in the Elm worker (elm/SimWorker.elm) while the
// page keeps reading and writing its patrol object as it did with the
// TypeScript simulation. The worker holds the world. Each command sends the
// page's orders, the fields it writes itself, read from its patrol object;
// each reply refreshes that object in place from the world the worker sends
// back, and passes on the replay events and invalid numbers announced. A
// frame comes back tick by tick, so the per-tick hook still sees each tick.
//
// Every call is asynchronous, and one command is in flight at a time: each
// waits for the reply to the one before it. The orders a call carries are
// those the page changed since its previous call, read when it is called and
// sent on top of the orders the worker last reported, so a write the page
// makes after the call applies after it, and a reply never overwrites an
// order the page wrote: each reply is applied, hooks and all, and the
// page's orders not yet applied by the worker are laid back over it. Every
// outcome is therefore the synchronous page's, in the page's own order.
//
// The worker holds one patrol; when the page steps or acts on a different
// patrol object than the one it last created or restored (a save slot
// checked, then the autosave resumed), the adapter first loads that patrol
// into the worker. The worker takes only the orders from the page's patrol
// object; anything else the page writes there would be lost at the next
// reply. `onStray`, when given, hears the names of such fields before each
// command.
import {rememberReadings, type WorkerReadings} from './worker-readings.ts';
import {refreshMirror, refreshChanged} from './world-mirror.ts';
import {markReplay, type ReplayEvent} from './replay-events.ts';
import {reportInvalidNumber, type InvalidNumber} from './invalid-numbers.ts';
import {validSavedCaptain} from './captain.ts';
import type {Instrument, Profile} from './sonar-transmitters.ts';
import type {World} from './patrol-world.ts';
import type {CallReports} from './play-recording.ts';
import type {InsertionPlan, LibraryPlan, PhotoInsertion} from './photos.ts';
import type {ShortcutAssignment, ShortcutChoice, ShortcutSetup} from './page-keys.ts';

type Fields = Record<string, unknown>;
type Announced = {replay: {time: number; event: ReplayEvent}[]; invalid: InvalidNumber[]};
// A world as the Web Worker sends it: only the fields that changed since its
// last, or whole (see scripts/sim-worker-script.mjs).
export interface Changes {set: Fields; unset: string[]; whole: boolean}
type Sent = {world?: Fields | null; changes?: Changes; readings?: WorkerReadings};
type Snapshot = {changes: Changes; readings: WorkerReadings | undefined};
const snapshotOf = (r: Sent): Snapshot => ({changes: changesOf(r)!, readings: r.readings});
export type Reply = Partial<Announced> & Sent & {error?: string; ticks?: (Announced & Sent)[]; result?: unknown; boat?: string[]; gun?: string[]; drone?: string[]; archive?: Pick<PagePatrol, 'photoArchive' | 'photoSequence'>};
const changesOf = (r: Sent): Changes | null => r.changes ?? (r.world ? {set: r.world, unset: [], whole: true} : null);
const worldOf = (r: Sent): Fields | null => r.world ?? r.changes?.set ?? null;

// How commands reach the worker and replies come back.
export interface Transport {send(command: unknown): void; listen(listener: (reply: Reply) => void): void}

// The worker's program running on the page itself.
export const portTransport = (app: {ports: {commands: {send(command: unknown): void}; replies: {subscribe(listener: (reply: Reply) => void): void}}}): Transport =>
  ({send: command => app.ports.commands.send(command), listen: listener => app.ports.replies.subscribe(listener)});

// The worker's program in a Web Worker.
export const workerTransport = (worker: {postMessage(message: unknown): void; addEventListener(type: 'message', listener: (event: {data: Reply}) => void): void}): Transport =>
  ({send: command => worker.postMessage(command), listen: listener => worker.addEventListener('message', event => listener(event.data))});

export interface Action {kind: string; [argument: string]: unknown}

// A frame's input: the simulation's, and a hook the page uses to look at the
// patrol just before a step's reply changes it.
export interface FrameInput {
  paused?: boolean; modal?: boolean; afterTick?: (s: World) => void; beforeTicks?: (s: World) => void;
  timeRate?: number; look?: number; observation?: string | null;
  imaging?: {mode: Instrument; profile: Profile}; lampInView?: string | null;
}

export interface ElmSimulation {
  create(mission: string, seed: number, options?: Fields): Promise<PagePatrol>;
  restore(raw: string | null): Promise<PagePatrol | null>;
  photoLibrary(photos: unknown): Promise<LibraryPlan>;
  photoInsertion(exposure: PhotoInsertion): Promise<InsertionPlan | null>;
  shortcutSettings(preferences: unknown): Promise<ShortcutSetup>;
  shortcutAssignment(assignment: ShortcutAssignment): Promise<ShortcutChoice>;
  step(s: World, dt: number, input?: FrameInput): Promise<void>;
  act(s: World, action: Action): Promise<unknown>;
}

const isRecord = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v);
// A field left undefined is absent, as JSON would leave it; Elm reads a
// present field as malformed when it is undefined.
const pick = (from: Fields, keys: readonly string[]) => Object.fromEntries(keys.filter(k => from[k] !== undefined).map(k => [k, from[k]]));
const defined = (from: object) => pick(from as Fields, Object.keys(from));
// A copy as JSON would carry it, undefined fields left out, but with every
// number exact: -0, NaN and the infinities included.
const plain = (v: unknown): unknown => Array.isArray(v) ? v.map(x => x === undefined ? null : plain(x))
  : isRecord(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, plain(x)])) : v;

// `reports`, when play is recorded, hears each call's orders and world (see CallReports).
export interface Options {onStray?: (fields: string[]) => void; reports?: CallReports}

// Tells apart every value a reply can hold, -0, NaN and the infinities included.
const key = (v: unknown): string => JSON.stringify(v, (_, x) =>
  typeof x === 'number' && (Object.is(x, -0) || !Number.isFinite(x)) ? '\u0000' + (Object.is(x, -0) ? '-0' : String(x)) : x);

type Exchange = (command: Fields) => Promise<Reply>;
type Queue = <T>(job: (exchange: Exchange) => Promise<T>) => Promise<T>;

// Runs each job once every earlier one has finished, failed or not; a job
// exchanges commands for replies, one at a time.
function queue(transport: Transport): Queue {
  let waiting: ((reply: Reply) => void) | null = null;
  transport.listen(reply => {
    const deliver = waiting;
    waiting = null;
    if (!deliver) throw new Error('The Elm simulation replied to no command');
    deliver(reply);
  });
  const exchange: Exchange = command => new Promise((resolve, reject) => {
    waiting = reply => { if (reply.error) reject(new Error('The Elm simulation refused a command: ' + reply.error)); else resolve(reply); };
    transport.send(command);
  });
  let tail: Promise<unknown> = Promise.resolve();
  return job => {
    const run = tail.then(() => job(exchange));
    tail = run.catch(() => undefined);
    return run;
  };
}

export async function elmSimulation(transport: Transport, options: Options = {}): Promise<ElmSimulation> {
  const jobs = queue(transport);
  const reply = await jobs(exchange => exchange({kind: 'orderFields'})).catch((e: Error) => ({error: e.message} as Reply));
  if (reply.error || !reply.boat || !reply.gun || !reply.drone) throw new Error('The Elm simulation did not start: ' + (reply.error ?? 'no order fields'));
  return ready(jobs, {boat: reply.boat, gun: reply.gun, drone: reply.drone}, options);
}

// What the adapter knows of one patrol object: the orders the worker last
// reported for it, the orders it will hold once every call so far is applied
// (as comparable keys, so a change on the page shows), each pending call's
// changes in order, and the fields only the simulation changes as the last
// reply left them.
interface Track {base: unknown[]; logged: string[]; unreplied: Map<number, unknown>[]; replied: Map<string, string>}

function ready(jobs: Queue, fields: {boat: string[]; gun: string[]; drone: string[]}, {onStray, reports}: Options): ElmSimulation {
  // Every order's place on the patrol object: on the boat, its gun or its drone.
  const places = [...fields.boat.map(f => [null, f] as const), ...fields.gun.map(f => ['gun', f] as const), ...fields.drone.map(f => ['drone', f] as const)];
  const at = (s: object, [part, f]: readonly [string | null, string]) => {
    const w = s as Fields;
    return part ? (w[part] as Fields | undefined)?.[f] : w[f];
  };
  // The orders, as a command carries them; an undefined order is left out.
  const shaped = (values: unknown[]) => {
    const out: Fields = {gun: {}, drone: {}};
    places.forEach(([part, f], i) => { if (values[i] !== undefined) (part ? out[part] as Fields : out)[f] = values[i]; });
    return out;
  };
  const merged = (base: unknown[], changes: Map<number, unknown>[]) => base.map((v, i) => {
    let value = v;
    for (const c of changes) if (c.has(i)) value = c.get(i);
    return value;
  });
  // The orders a world reports, the rest as the worker last reported them.
  const reported = (base: unknown[], {set, unset, whole}: Changes) => places.map(([part, f], i) => {
    const top = part ?? f;
    if (top in set) return structuredClone(part ? (set[part] as Fields | undefined)?.[f] : set[f]);
    return whole || unset.includes(top) ? undefined : base[i];
  });
  // The orders on the page's object that differ from what the adapter has logged.
  const changed = (s: World, t: Track) => {
    const out = new Map<number, unknown>();
    places.forEach((p, i) => { const v = at(s, p); if (key(v) !== t.logged[i]) out.set(i, structuredClone(v)); });
    return out;
  };
  // Each field the simulation alone changes, as the last reply left it.
  const simulated = (s: World) => {
    const w = s as unknown as Fields, out = new Map<string, string>();
    if (!onStray) return out;
    for (const [k, v] of Object.entries(w)) {
      if (fields.boat.includes(k) || (PAGE_FIELDS as readonly string[]).includes(k)) continue;
      const own = k === 'gun' ? fields.gun : k === 'drone' ? fields.drone : null;
      out.set(k, key(own && v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([f]) => !own.includes(f))) : v));
    }
    return out;
  };
  const checked = (s: World, t: Track) => {
    if (!onStray) return;
    const now = simulated(s), stray = [...new Set([...now.keys(), ...t.replied.keys()])].filter(k => now.get(k) !== t.replied.get(k));
    if (stray.length) onStray(stray);
  };
  // Every patrol object comes from `create` or `restore`, which track it.
  const tracks = new WeakMap<object, Track>();
  const track = (s: World): Track => {
    const t = tracks.get(s);
    if (!t) throw new Error('The Elm simulation was handed a patrol it did not create or restore');
    return t;
  };
  // Applies a reply's worlds to the page's object in turn, then lays back
  // over the last the page's orders the worker has not yet applied: those of
  // later calls, and those written since the page's last call. `own` is the
  // call's changes, which the reply has applied.
  const landed = (s: World, t: Track, worlds: Snapshot[], own: Map<number, unknown>, before = () => {}, each: (index: number) => void = () => {}) => {
    if (t.unreplied[0] === own) t.unreplied.shift();
    // The call carried every order, so the worker holds all it was sent, as
    // the reply's worlds report them changed; a step with no tick reports no
    // world, yet its orders stand (2026-11-29: they were sent again).
    t.base = merged(t.base, [own]);
    const since = changed(s, t);
    before();
    for (const [i, snapshot] of worlds.entries()) {
      rememberReadings(s, snapshot.readings);
      const world = snapshot.changes;
      if (world.whole) refreshMirror(s, world.set, PAGE_FIELDS); else refreshChanged(s, world.set, world.unset);
      t.base = reported(t.base, world);
      t.replied = simulated(s);
      each(i);
    }
    reports?.landed(s, withOrders(s, t.base));
    t.logged = merged(t.base, t.unreplied).map(key);
    const over = new Map([...t.unreplied.flatMap(c => [...c]), ...since]);
    if (!over.size || !worlds.length) return;
    checked(s, t);
    for (const [i, value] of over) {
      const [part, f] = places[i], w = s as unknown as Fields;
      (part ? w[part] as Fields : w)[f] = structuredClone(value);
    }
    t.replied = simulated(s);
  };
  // A copy of the patrol with these orders in place of the page's.
  const withOrders = (s: World, values: unknown[]): World => {
    const w = {...s} as unknown as Fields;
    for (const part of ['gun', 'drone']) if (w[part]) w[part] = {...w[part] as Fields};
    places.forEach(([part, f], i) => {
      const target = (part ? w[part] ??= {} : w) as Fields;
      if (values[i] === undefined) delete target[f]; else target[f] = values[i];
    });
    return w as unknown as World;
  };
  let held: object | null = null;
  // Loads a patrol the worker does not hold. Its orders do not matter: the
  // call's command, sent next, sets every one. The world the worker sends
  // back is the one sent, so the page's object stands as it is.
  const holding = async (s: World, exchange: Exchange) => {
    if (s === held) return;
    const world = {...s} as Fields;
    for (const k of PAGE_FIELDS) delete world[k];
    await exchange({kind: 'load', world: plain(world)});
    held = s;
  };
  // Logs the page's order changes as this call's, then runs `job` in its turn.
  const call = <T>(s: World, job: (exchange: Exchange, t: Track, own: Map<number, unknown>) => Promise<T>): Promise<T> => {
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
  const orders = (t: Track, own: Map<number, unknown>) => shaped(merged(t.base, [own]));
  const adopt = <T>(world: T): T => {
    if (!world) return world;
    const s = world as unknown as World, orders = places.map(p => structuredClone(at(s, p)));
    tracks.set(s, {base: orders, logged: orders.map(key), unreplied: [], replied: simulated(s)});
    held = s;
    return world;
  };
  const announce = (s: World, {replay = [], invalid = []}: Partial<Announced>) => {
    for (const m of replay) markReplay(s, m.time, m.event);
    for (const p of invalid) reportInvalidNumber(p.where, p.value);
  };
  return {
    create: (mission, seed, options = {}) => jobs(async exchange => {
      const reply = await exchange({kind: 'create', mission, seed, options});
      const world = worldOf(reply)!;
      rememberReadings(world, reply.readings);
      return adopt(Object.assign(world, {photoArchive: [], photoSequence: 1}) as unknown as PagePatrol);
    }),
    restore: raw => jobs(async exchange => {
      if (raw === null) return null;
      let saved: unknown;
      try { saved = JSON.parse(raw); } catch { return null; }
      if (!isRecord(saved) || !validSavedCaptain(saved.captain)) return null;
      const {photoArchive, photoSequence, captain, ...save} = saved;
      const archive = pick({photoArchive, photoSequence}, ['photoArchive', 'photoSequence']);
      const reply = await exchange({kind: 'restore', save, archive}), world = worldOf(reply);
      if (!world || !reply.archive) return null;
      rememberReadings(world, reply.readings);
      return adopt(Object.assign(world, reply.archive, captain === undefined ? {} : {captain}) as unknown as PagePatrol);
    }),
    photoLibrary: photos => jobs(async exchange => (await exchange({kind: 'photoLibrary', photos})).result as LibraryPlan),
    photoInsertion: exposure => jobs(async exchange => (await exchange({kind: 'photoInsertion', exposure})).result as InsertionPlan | null),
    shortcutSettings: preferences => jobs(async exchange => (await exchange({kind: 'shortcutSettings', preferences})).result as ShortcutSetup),
    shortcutAssignment: assignment => jobs(async exchange => (await exchange({kind: 'shortcutAssignment', assignment})).result as ShortcutChoice),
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
