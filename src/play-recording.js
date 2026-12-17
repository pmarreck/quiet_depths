// Real play, recorded for the replay tests (tests/play-replay.test.mjs):
// every call the page makes to the simulation, with its arguments and the
// orders the page changed on the patrol object since its last call. Orders
// are the only fields of a patrol the page writes, so the calls and the
// orders are everything the page puts into the simulation, and replaying
// them must reach the same worlds.
//
// What the calls gave back is kept apart: each call's result and a digest
// of the world after it (after every action and every 30th step). The page
// keys new oracles by the patrol's math provider. Historical native
// recordings key their oracles by the tool's host math fingerprint.
//
// The page records Elm under `?record`. Historical TypeScript-verified
// oracles stay unchanged; new recordings and additional oracles use Elm.
import { PAGE_FIELDS } from './page-patrol.js';
import { ORDER_FIELDS } from './page-catalog.js';
import { exactJson } from './exact-json.js';
import { gameMath as Math } from './game-math.js';
import { renderMath, replayDigest, replaySampled } from './render-math-elm.js';
import { mathProviderId, nativeMathProvider } from './math-provider.js';

export { exactJson, fromExactJson } from './exact-json.js';

/** @typedef {object} World */
/** @typedef {{call:string,args:unknown[],patrol?:number,orders?:Record<string,unknown>,unset?:string[],made?:number,mathProvider?:string}} RecordedCall */
/** @typedef {{engine:string,results:Record<number,unknown>,threw:Record<number,string>,digests:Record<number,string>}} Oracle */
/** @typedef {{format:string,orderFields:typeof ORDER_FIELDS,calls:RecordedCall[],oracles:Record<string,Oracle>}} Recording */
/** @typedef {Record<string,(...args:never[])=>Promise<unknown>>} Simulation */
/** @typedef {{sent:(changes:ReadonlyMap<number,unknown>)=>void,landed:(s:World,held:World)=>void}} CallReports */
/** @typedef {CallReports & {setReporting:(enabled:boolean)=>void,
 *   callAsync:<T>(name:string,s:World|null,args:unknown[],job:()=>Promise<T>)=>Promise<T>,
 *   recording:()=>Recording,text:()=>string,save:()=>Promise<void>}} PlayRecorder */
export const RECORDING_FORMAT = 'quiet-depths-play/1';
export { ORDER_FIELDS };
const codec = input => renderMath({operation: 'replayCodec', ...input});
const {places: PLACES, makers} = codec({kind: 'metadata'});
const MAKERS = new Set(makers);
let probes;
const hash = /** @param {string} text */ text => replayDigest(text).toString(36);

// A digest of a world as both simulations hold it: without the page's own
// fields, keys whose value is undefined or a ship's null tracking (the Elm
// leaves out what is absent), keys in order and every number exact.
/** @param {World} world */
export function worldDigest(world) {
  const top = { ...world };
  for (const k of PAGE_FIELDS)
    delete top[k];
  delete top.mathProvider;
  if (Array.isArray(top.ships))
    top.ships = top.ships.map((ship) => {
      if (ship?.tracking !== null)
        return ship;
      const { tracking: _, ...rest } = ship;
      return rest;
    });
  return hash(exactJson(sorted(top)));
}
const sorted = (v) => {
  if (Array.isArray(v))
    return v.map(sorted);
  if (!v || typeof v !== 'object')
    return v;
  const o = v;
  // exactJson leaves out keys whose value is undefined, as JSON does.
  return Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])]));
};
// Names this engine's transcendental functions by their results on fixed
// arguments: two engines with one fingerprint compute the simulation alike.
export function mathFingerprint() {
  const out = [];
  probes ??= codec({kind: 'fingerprint'});
  for (const [x, y] of probes) {
    out.push(Math.sin(x), Math.cos(x), Math.tan(x), Math.exp(y / 40), Math.log(Math.abs(x) + 1e-3), Math.atan(x), Math.atan2(x, y), Math.asin(Math.sin(x)), Math.acos(Math.cos(x)), Math.cbrt(x), Math.log10(Math.abs(y) + 1), Math.expm1(y / 300), Math.hypot(x, y), Math.pow(Math.abs(x) + 1, y / 100));
  }
  return hash(exactJson(out));
}

function oracleKey(calls, fingerprint = mathFingerprint) {
  const providers = [...new Set(calls.filter(c => c.made !== undefined).map(c => c.mathProvider ?? nativeMathProvider))].sort();
  if (!providers.length || (providers.length === 1 && providers[0] === nativeMathProvider))
    return fingerprint();
  return providers.map(id => id === nativeMathProvider ? id + ':' + fingerprint() : id).join('+');
}
// Sets a recorded call's orders on the patrol before the call, as the page did.
/** @param {World} s @param {Record<string, unknown>} orders @param {string[]} unset */
export function applyOrders(s, orders = {}, unset = []) {
  for (const [name, part, f] of PLACES) {
    const target = (part ? s[part] : s);
    if (name in orders)
      target[f] = structuredClone(orders[name]);
    else if (unset.includes(name))
      delete target[f];
  }
}
// Replays a recording's first `until` calls through `sim`, setting each
// call's orders on its patrol first, as the page did. `seen` gets each
// call's index, the call, its result (or undefined if it threw), the
// message it threw, and the world it acted on or made.
/** @param {Recording} recording @param {Simulation} sim
 * @param {(i:number,call:RecordedCall,result:unknown,threw:string|undefined,world:World|null)=>void} seen */
export async function replayCalls(recording, sim, seen = () => { }, until = recording.calls.length) {
  const patrols = [];
  for (const [i, c] of recording.calls.slice(0, until).entries()) {
    const s = c.patrol === undefined ? null : patrols[c.patrol];
    if (s)
      applyOrders(s, c.orders, c.unset);
    let result, threw;
    if (c.mathProvider !== undefined && (!MAKERS.has(c.call) || !mathProviderId(c.mathProvider)))
      throw new Error('Invalid math provider in recorded call ' + i);
    const legacyMath = c.mathProvider === undefined || c.mathProvider === nativeMathProvider;
    const args = c.call === 'createGame'
      ? [c.args[0], c.args[1], c.args[2], legacyMath ? nativeMathProvider : undefined]
      : c.args;
    try {
      result = await sim[c.call](...(s ? [s] : []), ...args);
    }
    catch (e) {
      threw = e instanceof Error ? e.message : String(e);
    }
    // Keep native oracles separate. Across CoreMath builds the recorded
    // results and world digests determine whether the replay agrees.
    const actualProvider = result?.mathProvider;
    if (c.mathProvider !== undefined && (!mathProviderId(actualProvider) ||
        legacyMath !== (actualProvider === nativeMathProvider)))
      throw new Error('Recorded patrol requires math provider ' + c.mathProvider + ' at call ' + i);
    if (c.made !== undefined)
      patrols[c.made] = result;
    seen(i, c, result, threw, c.made !== undefined ? result : s);
  }
  return patrols;
}
// Fills an oracle with a call's outcome, as a recording keeps it; `digest`,
// when given, is the world's digest taken earlier.
function observe(oracle, i, c, result, threw, world, steps, digest) {
  if (threw !== undefined)
    oracle.threw[i] = threw;
  else if (!MAKERS.has(c.call) && result !== undefined)
    oracle.results[i] = structuredClone(result);
  else if (MAKERS.has(c.call) && !world)
    oracle.results[i] = null;
  if (world && replaySampled(c.call, steps))
    oracle.digests[i] = digest ?? worldDigest(world);
}
/** @param {Recording} recording @param {Simulation} sim @param {string} engine @returns {Promise<Oracle>} */
export async function addOracle(recording, sim, engine) {
  const oracle = { engine, results: {}, threw: {}, digests: {} };
  let steps = 0;
  await replayCalls(recording, sim, (i, c, result, threw, world) => observe(oracle, i, c, result, threw, world, c.call === 'step' ? ++steps : steps));
  recording.oracles[oracleKey(recording.calls)] = oracle;
  return oracle;
}
// Where a replay through `sim` first parts from the oracle of this engine's
// math, or null if it never does; undefined if there is no such oracle.
// An optional observer sees each live world before the next call can
// change it, including steps between digests and calls after a mismatch.
/** @param {Recording} recording @param {Simulation} sim
 * @param {(index:number,world:World|null)=>void} [inspect] */
export async function checkReplay(recording, sim, inspect) {
  const oracle = recording.oracles[oracleKey(recording.calls)];
  if (!oracle)
    return undefined;
  const replayed = { engine: '', results: {}, threw: {}, digests: {} };
  let steps = 0, first = null;
  await replayCalls(recording, sim, (i, c, result, threw, world) => {
    inspect?.(i, world);
    if (first)
      return;
    observe(replayed, i, c, result, threw, world, c.call === 'step' ? ++steps : steps);
    for (const part of ['results', 'threw', 'digests']) {
      const expected = oracle[part][i], got = replayed[part][i];
      if (exactJson(expected) !== exactJson(got)) {
        first = { i, call: c.call + ' ' + part, expected, got };
        return;
      }
    }
  });
  return first;
}
// A save as a recording keeps it: without the page's own fields (the photo
// archive's images, the photo number and the captain's name), which the
// simulation never reads and restore fills in, as for an older save.
function withoutPageFields(raw) {
  if (typeof raw !== 'string')
    return raw;
  let save;
  try {
    save = JSON.parse(raw);
  }
  catch {
    return raw;
  }
  if (!save || typeof save !== 'object' || Array.isArray(save))
    return raw;
  const kept = { ...save };
  for (const k of PAGE_FIELDS)
    delete kept[k];
  return JSON.stringify(kept);
}
// `engine` names the browser and its major version, nothing more.
/** @param {string} engine @returns {PlayRecorder} */
export function playRecorder(engine) {
  const calls = [], oracle = { engine, results: {}, threw: {}, digests: {} };
  const patrols = new WeakMap();
  let fingerprint;
  let made = 0, steps = 0, reporting = true;
  const recording = () => ({ format: RECORDING_FORMAT, orderFields: ORDER_FIELDS, calls, oracles: { [oracleKey(calls, () => (fingerprint ??= mathFingerprint()))]: oracle } });
  const text = () => exactJson(recording());
  // A call as the recording keeps it: its arguments, and the patrol it acts on.
  const begin = (name, s, args) => {
    const entry = { call: name, args: name === 'restore' ? [withoutPageFields(args[0])] : structuredClone(args) };
    while (entry.args.length && entry.args.at(-1) === undefined)
      entry.args.pop();
    if (s) {
      const patrol = patrols.get(s);
      if (patrol === undefined)
        throw new Error('The play recorder was handed a patrol it did not see made');
      entry.patrol = patrol;
    }
    return entry;
  };
  // The Elm simulation's calls not yet ended, in the order made; the one the
  // adapter is sending now, while its job starts.
  const open = [];
  let sending = null;
  return {
    setReporting(enabled) { reporting = enabled; },
    async callAsync(name, s, args, job) {
      const entry = begin(name, s, args), i = calls.length;
      calls.push(entry);
      if (name === 'step')
        steps++;
      const call = { entry, s, steps, sent: false, landed: false };
      open.push(call);
      const close = () => { const k = open.indexOf(call); if (k >= 0)
        open.splice(k, 1); };
      const fail = error => {
        close();
        observe(oracle, i, entry, undefined, error instanceof Error ? error.message : String(error), s, call.steps);
        throw error;
      };
      let pending;
      const prior = sending;
      sending = call;
      try {
        pending = job();
      } catch (error) {
        return fail(error);
      } finally {
        sending = prior;
      }
      if (s && !call.sent) {
        close();
        throw new Error('The Elm simulation did not report the orders of ' + name + ' to the play recorder');
      }
      let result;
      try {
        result = await pending;
      }
      catch (error) {
        return fail(error);
      }
      close();
      const world = MAKERS.has(name) ? result : s;
      if (MAKERS.has(name) && world) {
        entry.made = made;
        if (world.mathProvider) entry.mathProvider = world.mathProvider;
        patrols.set(world, made++);
      }
      if (!MAKERS.has(name) && world && replaySampled(name, call.steps) && call.digest === undefined)
        throw new Error('The Elm simulation did not report the world after ' + name + ' to the play recorder');
      observe(oracle, i, entry, result, undefined, world, call.steps, call.digest);
      return result;
    },
    sent(changes) {
      if (!sending && !reporting)
        return;
      if (!sending)
        throw new Error('The Elm simulation reported orders outside a recorded call');
      sending.sent = true;
      const entry = sending.entry;
      for (const [n, value] of changes) {
        const [placeName] = PLACES[n];
        if (value === undefined)
          (entry.unset ??= []).push(placeName);
        else
          (entry.orders ??= {})[placeName] = structuredClone(value);
      }
    },
    landed(s, held) {
      const call = open.find(c => c.s === s && !c.landed);
      if (!call)
        return;
      call.landed = true;
      if (replaySampled(call.entry.call, call.steps))
        call.digest = worldDigest(held);
    },
    recording,
    text,
    async save() {
      const gzipped = new Blob([text()]).stream().pipeThrough(new CompressionStream('gzip'));
      const url = URL.createObjectURL(await new Response(gzipped).blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `quiet-depths-play-${new Date().toISOString().replace(/[:.]/g, '-')}.json.gz`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
  };
}
