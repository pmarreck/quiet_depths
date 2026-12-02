// IndexedDB clones data across a reload. A restored object must pass through
// the worker again before the page uses its identity-bound rules and orders.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pageSaves} from '../src/page-saves.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {droneDeployReason} from '../src/systems.js';
import {readingsOf} from '../src/worker-readings.js';
import {createGame} from './elm-sim.mjs';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';

function storedSession(t, backup) {
  const token = 'import:regression', entries = new Map([[token, backup]]), session = new Map([['quiet-depths-import-tab-v1', token]]);
  const db = {close() {}, transaction() {
    const tx = {objectStore: () => ({get: id => request(() => structuredClone(entries.get(id))),
      delete: id => request(() => { entries.delete(id); })})};
    function request(value) {
      const req = {};
      queueMicrotask(() => { req.result = value(); req.onsuccess(); queueMicrotask(() => tx.oncomplete()); });
      return req;
    }
    return tx;
  }};
  const replacements = {indexedDB: {open() {
    const req = {};
    queueMicrotask(() => { req.result = db; req.onsuccess(); });
    return req;
  }}, sessionStorage: {getItem: k => session.get(k) ?? null, removeItem: k => session.delete(k)}};
  for (const [key, value] of Object.entries(replacements)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  return {entries, session, token};
}
function page(restore) {
  const called = [], notices = [], subscribe = {subscribe() {}};
  const view = {restore, settlePhotos: async () => {}, ports: {saveSlot: subscribe, readSlot: subscribe, transferFile: subscribe, transferOrder: subscribe,
    transferReading: {send: v => notices.push(v.notice)}},
  start: (world, station) => { assert.ok(readingsOf(world)); called.push(['start', world, station]); },
  keepSaved: world => { assert.ok(readingsOf(world)); called.push(['saved', world]); },
  openBriefing: () => called.push(['briefing']), restoreSetup: setup => called.push(['setup', setup])};
  return {view, called, notices};
}
const backup = started => ({setup: {seed: '7'}, started,
  current: {patrol: createGame('recon', 7), station: {view: 'sonar'}}});

for (const [how, via] of SOURCES) for (const started of [false, true])
  test('an imported ' + (started ? 'live' : 'saved') + ' session regains worker readings, ' + how, async t => {
    const data = backup(started), stored = storedSession(t, data), sim = await elmSimulation(transport(via), strict);
    const p = page(raw => sim.restore(raw));
    await pageSaves(p.view).resumeImportedBackup();
    const [kind, world, station] = p.called[0] ?? [];
    assert.equal(kind, started ? 'start' : 'saved');
    assert.notEqual(world, data.current.patrol);
    assert.equal(droneDeployReason(world), 'Slow to 3 knots or less before launching.');
    if (started) assert.deepEqual(station, data.current.station);
    await sim.step(world, .25, {});
    assert.equal(world.time, .25, 'the adapter adopted the reopened object');
    assert.deepEqual(p.called.map(v => v[0]), [started ? 'start' : 'saved', 'briefing', 'setup']);
    assert.ok(p.notices.includes('Game backup restored.'));
    assert.equal(stored.entries.has(stored.token), false);
    assert.equal(stored.session.size, 0);
  });

test('a refused imported patrol is retained for recovery and never handed to the page', async t => {
  const stored = storedSession(t, backup(true)), p = page(async () => null);
  await pageSaves(p.view).resumeImportedBackup();
  assert.deepEqual(p.called, []);
  assert.match(p.notices.at(-1), /Could not reopen the imported session/);
  assert.equal(stored.entries.has(stored.token), true);
  assert.equal(stored.session.size, 1);
});

test('an old import error cannot overwrite the next briefing', async () => {
  const p = page(async () => assert.fail('A malformed JSON file should not be restored'));
  const input = {files: [], click() {}};
  let chooseFile;
  Object.assign(p.view, {transferInput: () => input, briefingOpen: () => true});
  p.view.ports.transferFile.subscribe = handler => { chooseFile = handler; };
  const saves = pageSaves(p.view);
  const command = {action: 'import-state'};
  await chooseFile(command);
  let read;
  input.files = [{text: () => new Promise(resolve => { read = resolve; })}];
  const oldImport = input.onchange();
  saves.briefingClosed();
  saves.showTransferNotice('Current briefing message.');
  read('malformed JSON');
  await oldImport;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.notices.at(-1), 'Current briefing message.');
  await chooseFile(command);
  input.files = [{text: async () => 'malformed JSON'}];
  await input.onchange();
  assert.match(p.notices.at(-1), /JSON/);
});
