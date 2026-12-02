// Keyboard input and shortcut remapping (typescript/page-keys.js), driven in Node with fake
// storage, window, document and settings view: every rule here is checked against its expected
// result, with no browser. The move from app.js was proven equal to the old code separately
// (stage 3b in docs/plan_context/simulation-to-elm.md); these keep the behavior from drifting.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HeldInput} from '../src/input.js';
import {call} from './elm-sim.mjs';
import {pageKeys, shortcutSettings} from '../src/page-keys.js';

const shortcutBindings = (raw = null) => call('shortcuts.settings', raw).active.bindings;

function storageWith(entries = {}) {
  const store = new Map(Object.entries(entries)), writes = [];
  return {store, writes, getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => { store.set(k, String(v)); writes.push(k); }};
}
function target(name) { const on = {}; return {name, on, addEventListener: (type, fn) => { (on[type] ??= []).push(fn); }}; }

// A page on the given station; `log` gathers every call the keys make of it.
async function keyboard(options = {}) {
  const log = [], storage = storageWith(options.storage), shortcuts = await shortcutSettings(storage, {
    shortcutSettings: async raw => call('shortcuts.settings', raw),
    shortcutAssignment: options.assignment ?? (async request => call('shortcuts.assignment', request)),
  });
  const win = target('window'), doc = {...target('document'), hidden: false, querySelector: sel => ({focus: () => log.push(['focus', sel])})};
  const dialog = {...target('dialog'), showModal: () => log.push(['showModal']), close: () => log.push(['close'])};
  globalThis.window = win; globalThis.document = doc;
  let order = null, reading = null;
  const held = new HeldInput(), page = {paused: false, view: options.view ?? 'scope', ...options.page};
  const record = name => (...args) => log.push([name, ...args]);
  const {openSettings} = pageKeys({
    shortcuts, held, settingsDialog: dialog,
    ports: {settingsReading: {send: r => { reading = r; }}, settingsOrder: {subscribe: fn => { order = fn; }}, showPauseKey: {send: record('showPauseKey')}},
    replaying: () => !!page.replaying, exitReplay: record('exitReplay'), focusReplayExit: record('focusReplayExit'),
    patrolStarted: () => page.started ?? true, modal: () => !!page.modal, underWay: () => page.underWay ?? true, view: () => page.view,
    canIssue: () => page.canIssue ?? true, pilotEnabled: () => page.pilot ?? true,
    setPaused: p => { page.paused = p; log.push(['setPaused', p]); }, togglePause: record('togglePause'),
    changeOrbit: record('changeOrbit'), torpedoCam: () => !!page.torpedoCam,
    followDigit: record('followDigit'), setView: record('setView'), applyHelmKeys: keys => log.push(['helm', [...keys].sort()]),
    commands: {KeyP: record('KeyP'), KeyF: record('KeyF'), KeyG: record('KeyG'), KeyR: record('KeyR')}, updateUI: () => {}, persist: record('persist'),
  });
  const fire = (node, type, e) => {
    const event = {target: {matches: () => false}, ...e, preventDefault: () => log.push(['preventDefault']), stopPropagation: () => {}};
    return Promise.all((node.on[type] ?? []).map(fn => fn(event)));
  };
  return {log, page, held, shortcuts, storage, openSettings, doc,
    order: o => order({action: '', on: false, ...o}), reading: () => reading,
    key: (code, e = {}) => fire(win, 'keydown', {code, ...e}), up: code => fire(win, 'keyup', {code}),
    remap: (code, e = {}) => fire(dialog, 'keydown', {code, ...e}), blur: () => fire(win, 'blur', {}),
    hide: hidden => { doc.hidden = hidden; fire(doc, 'visibilitychange', {}); }, pagehide: () => fire(win, 'pagehide', {}),
    calls: name => log.filter(entry => entry[0] === name).map(entry => entry.slice(1))};
}

test('stored bindings and the pitch inversion load at start; a broken store keeps the defaults', async () => {
  const k = await keyboard({storage: {'quiet-depths-shortcuts-v1': JSON.stringify({...shortcutBindings(), KeyP: 'KeyO'}), 'quiet-depths-invert-rov-pitch': 'true'}});
  assert.equal(k.shortcuts.label('KeyP'), 'O'); assert.equal(k.shortcuts.inverted(), true);
  const broken = await keyboard({storage: {'quiet-depths-shortcuts-v1': '{not json', 'quiet-depths-invert-rov-pitch': 'yes'}});
  assert.deepEqual(broken.shortcuts.bindings(), shortcutBindings()); assert.equal(broken.shortcuts.inverted(), false);
});

test('a chosen shortcut takes a free, allowed key, which is saved and focused; anything else only rewords the status', async () => {
  const k = await keyboard();
  k.openSettings();
  assert.deepEqual(k.calls('showModal'), [[]]); assert.equal(k.reading().status, 'Select a shortcut, then press the replacement key.');
  await k.remap('KeyO');
  assert.equal(k.shortcuts.label('KeyP'), 'P', 'no key is taken before a shortcut is chosen');
  k.order({kind: 'choose', action: 'KeyP'});
  assert.equal(k.reading().status, 'Press a key for ' + k.reading().shortcuts.find(s => s.action === 'KeyP').label + '.');
  for (const [code, e] of [['Tab', {}], ['KeyO', {repeat: true}], ['KeyO', {ctrlKey: true}], ['KeyO', {altKey: true}], ['KeyO', {metaKey: true}]]) await k.remap(code, e);
  assert.equal(k.shortcuts.label('KeyP'), 'P', 'Tab, repeats and modified keys are ignored');
  await k.remap('F5');
  assert.equal(k.reading().status, 'Choose a letter, number, arrow, Space, Esc, bracket, minus or equals.');
  await k.remap('KeyF');
  assert.match(k.reading().status, /^F is already assigned to .+\.$/);
  await k.remap('KeyO');
  assert.equal(k.shortcuts.label('KeyP'), 'O');
  assert.match(k.reading().status, /^.+ set to O\.$/);
  assert.deepEqual(k.calls('focus'), [['#shortcut-list [data-shortcut="KeyP"]']]);
  assert.equal(JSON.parse(k.storage.store.get('quiet-depths-shortcuts-v1')).KeyP, 'KeyO');
  assert.deepEqual(k.calls('showPauseKey'), [['Esc']], 'the pause key is re-sent with every save');
});

test('reset restores the default keys and the inversion, and saves them', async () => {
  const k = await keyboard({storage: {'quiet-depths-shortcuts-v1': JSON.stringify({...shortcutBindings(), KeyP: 'KeyO'}), 'quiet-depths-invert-rov-pitch': 'true'}});
  k.order({kind: 'reset'});
  assert.equal(k.shortcuts.label('KeyP'), 'P'); assert.equal(k.shortcuts.inverted(), false);
  assert.equal(k.storage.store.get('quiet-depths-invert-rov-pitch'), 'false');
  assert.deepEqual(JSON.parse(k.storage.store.get('quiet-depths-shortcuts-v1')), shortcutBindings());
  assert.equal(k.reading().status, 'Default shortcuts restored.');
  k.order({kind: 'close'}); assert.deepEqual(k.calls('close'), [[]]);
});

test('the first allowed key wins and a reset discards a pending assignment', async () => {
  const k = await keyboard();
  k.openSettings(); k.order({kind: 'choose', action: 'KeyP'});
  await Promise.all([k.remap('KeyO'), k.remap('KeyQ')]);
  assert.equal(k.shortcuts.label('KeyP'), 'O');
  assert.deepEqual(k.calls('showPauseKey'), [['Esc']]);

  let finish;
  const queued = Promise.withResolvers();
  const reset = await keyboard({assignment: request => new Promise(resolve => {
    finish = () => resolve(call('shortcuts.assignment', request));
    queued.resolve();
  })});
  reset.openSettings(); reset.order({kind: 'choose', action: 'KeyP'});
  const late = reset.remap('KeyO'); await queued.promise;
  reset.order({kind: 'reset'}); finish(); await late;
  assert.equal(reset.shortcuts.label('KeyP'), 'P');
  assert.equal(reset.reading().status, 'Default shortcuts restored.');
  assert.deepEqual(reset.calls('focus'), []);
});

test('the inversion is stored and shown, and swaps the drone hint\'s pitch keys', async () => {
  const k = await keyboard();
  const hint = k.shortcuts.rovKeyHint();
  k.order({kind: 'invert', on: true});
  assert.equal(k.storage.store.get('quiet-depths-invert-rov-pitch'), 'true'); assert.equal(k.reading().invert, true);
  const [pitch, ...rest] = hint.split(' nose up/down');
  assert.equal(k.shortcuts.rovKeyHint(), pitch.split('/').reverse().join('/') + ' nose up/down' + rest.join(' nose up/down'));
});

test('station keys switch views, Esc pauses and V opens the orbit camera, each once per press', async () => {
  const k = await keyboard();
  k.key('Digit3'); k.key('Digit3', {repeat: true}); k.key('Digit7');
  assert.deepEqual(k.calls('setView'), [['chart'], ['photos']]);
  k.key('Escape'); k.key('Escape', {repeat: true});
  assert.deepEqual(k.calls('togglePause'), [[]]);
  k.key('KeyV'); assert.deepEqual(k.calls('changeOrbit'), [[]]);
});

test('a helm key is held while down and steers once per press; all-stop keeps every held key', async () => {
  const k = await keyboard();
  k.key('KeyW'); k.key('KeyW', {repeat: true});
  assert.deepEqual([...k.held.keys], ['KeyW']); assert.deepEqual(k.calls('helm'), [[['KeyW']]]);
  k.up('KeyW'); assert.deepEqual([...k.held.keys], []);
  const drone = await keyboard({view: 'drone'});
  drone.key('Space'); drone.key('KeyA');
  assert.deepEqual(drone.calls('helm'), [[['rovStop']], [['rovLeft', 'rovStop']]], 'with all-stop held, the held keys steer together');
  const blocked = await keyboard({page: {canIssue: false}});
  blocked.key('KeyW');
  assert.deepEqual(blocked.calls('helm'), []); assert.deepEqual(blocked.calls('preventDefault'), [[]], 'still kept from the page');
});

test('commands run once per press, and only while orders are allowed', async () => {
  const k = await keyboard();
  for (const code of ['KeyP', 'KeyF', 'KeyG', 'KeyR']) { k.key(code); k.key(code, {repeat: true}); }
  assert.deepEqual(['KeyP', 'KeyF', 'KeyG', 'KeyR'].map(c => k.calls(c).length), [1, 1, 1, 1]);
  const blocked = await keyboard({page: {canIssue: false}});
  blocked.key('KeyP'); assert.deepEqual(blocked.calls('KeyP'), []);
});

test('in orbit, Esc and V leave it, the pause key pauses, and digits follow torpedoes only with the torpedo camera', async () => {
  const k = await keyboard({view: 'orbit'});
  k.key('Escape'); k.key('KeyV');
  assert.equal(k.calls('changeOrbit').length, 2); assert.deepEqual(k.calls('togglePause'), []);
  k.key('Digit2'); assert.deepEqual(k.calls('followDigit'), []);
  const cam = await keyboard({view: 'orbit', page: {torpedoCam: true}});
  cam.key('Digit2'); cam.key('Digit0');
  assert.deepEqual(cam.calls('followDigit'), [[2], [0]]); assert.deepEqual(cam.calls('setView'), []);
  const remapped = await keyboard({view: 'orbit', storage: {'quiet-depths-shortcuts-v1': JSON.stringify({...shortcutBindings(), Escape: 'KeyQ'})}});
  remapped.key('KeyQ'); assert.deepEqual(remapped.calls('togglePause'), [[]]);
});

test('during a replay, Esc leaves it, Tab reaches its exit and every other key is ignored', async () => {
  const k = await keyboard({page: {replaying: true}});
  k.key('Escape'); k.key('Tab'); k.key('KeyW'); k.key('Digit3');
  assert.deepEqual([k.calls('exitReplay').length, k.calls('focusReplayExit').length, k.calls('setView').length, k.held.keys.size], [1, 1, 0, 0]);
});

test('keys typed into fields or with modifiers are the page\'s own, and none act before a patrol or under a dialog', async () => {
  const k = await keyboard();
  k.key('Digit3', {target: {matches: sel => sel.startsWith('select')}}); k.key('Digit3', {ctrlKey: true}); k.key('Digit3', {metaKey: true}); k.key('Digit3', {altKey: true});
  assert.deepEqual(k.calls('setView'), []); assert.deepEqual(k.calls('preventDefault'), []);
  for (const page of [{started: false}, {modal: true}]) { const other = await keyboard({page}); other.key('Digit3'); assert.deepEqual(other.calls('setView'), []); }
});

test('losing focus releases every key and pauses a patrol under way; hiding the page pauses it; leaving saves', async () => {
  const k = await keyboard();
  k.key('KeyW'); k.blur();
  assert.deepEqual([...k.held.keys], []); assert.deepEqual(k.calls('setPaused'), [[true]]);
  for (const page of [{underWay: false}, {modal: true}, {started: false}]) { const other = await keyboard({page}); other.blur(); assert.deepEqual(other.calls('setPaused'), []); }
  const hidden = await keyboard();
  hidden.hide(false); assert.deepEqual(hidden.calls('setPaused'), []);
  hidden.hide(true); assert.deepEqual(hidden.calls('setPaused'), [[true]]);
  hidden.pagehide(); assert.equal(hidden.calls('persist').length, 1);
});
