// Works the briefing's own parts in a real browser, as a player would: the
// captain's name, the roster and service records; the patrol seed (a new
// one, copying it, one that is not a number refused at Begin Mission, one
// chosen); and, when the briefing reopens mid-patrol, the current patrol
// (its captain and seed, copying the seed, reusing its setup) and resuming
// it; then the save transfer: the patrol saved to a slot and exported,
// imported into an empty slot (no question asked), then into the saved slot,
// which asks first (canceled, replaced, and dropped when the briefing
// closes); and the whole game's backup, exported and imported back over a
// changed game, which the page reloads into. Importing opens a file chooser, which needs a real click; DevTools
// answers it with the exported file. Prints each reading and exits nonzero on the first that is wrong or if
// the console was not quiet. Each reading after an action waits for the
// page's answer, since an order from an Elm view can reach the page a timer
// later (scripts/elm-order-probe.mjs).
//   node scripts/browser-briefing-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openPage, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-briefing-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
// Types into a field one character at a time, replacing what it held, as a player would.
const typeInto = async (id, text) => {
  await page.evaluate(`(() => { const e = document.getElementById(${JSON.stringify(id)}); e.focus(); e.select(); })()`);
  for (const ch of text) { await page.send('Input.insertText', {text: ch}); await page.frames(2); }
};
const readBriefing = `(() => {
  const $ = id => document.getElementById(id);
  return {open: $('briefing').open, seed: $('patrol-seed').value, seedStatus: $('seed-status').textContent, seedInvalid: $('patrol-seed').validationMessage,
    captain: $('captain-name').value, placeholder: $('captain-name').placeholder, roster: [...$('captain-roster').options].map(o => o.value).sort(),
    record: $('captain-record').textContent, stars: $('captain-stars').textContent, fleet: $('fleet-record').textContent,
    current: !$('current-patrol').hidden, mission: $('current-mission').textContent, currentSeed: $('current-seed').textContent,
    currentSeedLabel: $('current-seed').getAttribute('aria-label'), currentStatus: $('current-seed-status').textContent,
    resume: !$('resume').classList.contains('hidden'), focused: document.activeElement?.id ?? ''};
})()`;
const briefing = () => page.evaluate(readBriefing);
// showModal() opens the dialog immediately. Elm draws the patrol and seed
// on the next animation frame. Read that frame in the same page, even when
// rendering the last patrol frame occupied the browser for a long time.
const reopen = () => page.evaluate(`new Promise(resolve => {
  document.getElementById('choose-mission').click();
  requestAnimationFrame(() => resolve(${readBriefing}));
})`);

// Two captains have served: Nemo with five successes (a service star), Ahab with one loss. Each
// record is keyed by its patrol's id, 32 hex digits as the game makes them (src/app.js), which a
// game backup's import requires.
const outcome = (n, captain, won) => ['quiet-depths-patrol-outcome-v1:' + String(n).padStart(32, '0'), JSON.stringify({captain, won})];
const difficultyKey = 'quiet-depths-difficulty-v1';
const difficultyField = id => `[data-difficulty="${id}"]`;
const difficulty = () => page.evaluate(`(() => {
  const field = id => document.querySelector('[data-difficulty="' + id + '"]');
  return {
    damage: Number(field('damage').value), pursuit: Number(field('pursuit').value),
    replay: field('instantReplay').checked, enemy: [field('enemyReplay').checked, field('enemyReplay').disabled],
    orbit: field('orbitCamera').checked, camera: [field('torpedoCam').checked, field('torpedoCam').disabled],
    saved: JSON.parse(localStorage.getItem('${difficultyKey}'))
  };
})()`);
const conditions = () => page.evaluate(`(() => {
  const time = document.getElementById('patrol-time'), weather = document.getElementById('patrol-weather');
  const choices = select => [...select.options].map(option => [option.value, option.label]);
  return {time: time.value, weather: weather.value, changing: document.getElementById('changing-weather').checked,
    times: choices(time), skies: choices(weather)};
})()`);
const chooseCondition = (id, value) => page.evaluate(`(() => {
  const select = document.getElementById(${JSON.stringify(id)});
  select.value = ${JSON.stringify(value)};
  select.dispatchEvent(new Event('input', {bubbles: true}));
})()`);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await page.clear(url);
const preferences = {damage: 2, pursuit: '2', instantReplay: false, enemyReplay: true, orbitCamera: false};
await page.setStorage(site, Object.fromEntries([
  ...[1, 2, 3, 4, 5].map(n => outcome(n, 'Nemo', true)), outcome(6, 'Ahab', false),
  [difficultyKey, JSON.stringify(preferences)],
]));
await page.send('Browser.grantPermissions', {origin: new URL(site).origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']});
await page.load(url);
await page.until(`document.getElementById('briefing').open && document.querySelector('[data-mission="recon"]')`);
await page.until(`document.getElementById('install-game')?.hidden === true`);
const fresh = show('fresh briefing', await eventually(briefing, b => {
  assert.deepEqual([b.open, b.current, b.resume, b.captain, b.seedStatus], [true, false, false, '', '']);
  assert.match(b.seed, /^\d+$/);
  assert.ok(b.placeholder.length > 0, 'a suggested captain\'s name');
  assert.deepEqual(b.roster, ['Ahab', 'Nemo']);
  assert.equal(b.record, `Captain ${b.placeholder} · 0 completed · 0 succeeded · 0 failed`);
  assert.equal(b.stars, 'First service star at 5 successes.');
  assert.equal(b.fleet, 'All captains · 6 completed · 5 succeeded · 1 failed');
}));
show('starting conditions', await eventually(conditions, current => {
  assert.deepEqual(current, {
    time: 'random', weather: 'random', changing: true,
    times: [['random', 'Random'], ['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']],
    skies: [['random', 'Random'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storm'], ['fog', 'Dense fog']],
  });
}));
await click('.patrol-difficulty summary');
const expectedDifficulty = {damage: 1, pursuit: 1, replay: false, enemy: [true, true], orbit: false, camera: [true, true]};
show('saved difficulty and dependent switches', await eventually(difficulty, current => {
  assert.deepEqual(current, {...expectedDifficulty, saved: preferences});
}));
await click(difficultyField('enemyReplay'));
await click(difficultyField('torpedoCam'));
await click(difficultyField('instantReplay'));
show('parent replay switch enables enemy replay and saves the settings', await eventually(difficulty, current => {
  assert.deepEqual(current.enemy, [true, false]);
  assert.equal(current.saved.instantReplay, true);
  assert.equal(current.saved.damage, 1);
  assert.equal(current.saved.pursuit, 1);
}));
await click(difficultyField('instantReplay'));
await eventually(difficulty, current => {
  assert.deepEqual(current.enemy, [true, true]);
  assert.equal(current.saved.instantReplay, false);
});

// The captain's name, typed: the records follow it.
await typeInto('captain-name', 'nemo');
show('captain typed', await eventually(briefing, b => {
  assert.equal(b.captain, 'nemo', 'the typing is kept as readings arrive');
  assert.deepEqual([b.record, b.stars], ['Captain nemo · 5 completed · 5 succeeded · 0 failed', '★ 1 service star']);
}));
await typeInto('captain-name', 'Ahab');
show('another captain', await eventually(briefing, b => assert.deepEqual([b.captain, b.record, b.stars], ['Ahab', 'Captain Ahab · 1 completed · 0 succeeded · 1 failed', 'First service star at 5 successes.'])));

// The seed: a new one, then copied.
await click('#new-seed');
const renewed = show('new seed', await eventually(briefing, b => { assert.match(b.seed, /^\d+$/); assert.notEqual(b.seed, fresh.seed); }));
await click('#copy-seed');
show('seed copied', await eventually(briefing, b => assert.equal(b.seedStatus, `Copied seed ${renewed.seed}.`)));
assert.equal(await page.evaluate('navigator.clipboard.readText()'), renewed.seed, 'the clipboard holds the seed');
// A seed that is not a number: typing clears the status, and Begin Mission refuses it.
await typeInto('patrol-seed', '12x');
show('seed mistyped', await eventually(briefing, b => assert.deepEqual([b.seed, b.seedStatus], ['12x', ''])));
await click('[data-mission="recon"]');
await page.until(`document.querySelector('[data-mission="recon"]').getAttribute('aria-pressed') === 'true'`);
await click('#start');
show('begin refused', await eventually(briefing, b => assert.deepEqual([b.open, b.seedInvalid], [true, 'Enter a whole number from 0 to 4294967295.'])));
// A seed chosen: typing clears the refusal, and the patrol begins with it.
await typeInto('patrol-seed', '424242');
show('seed chosen', await eventually(briefing, b => assert.deepEqual([b.seed, b.seedInvalid], ['424242', ''])));
await chooseCondition('patrol-time', 'dusk');
await chooseCondition('patrol-weather', 'rain');
await click('#changing-weather');
await click('#start');
await page.until(`!document.getElementById('briefing').open`, 60000);
const {difficulty: patrolDifficulty, environment: patrolEnvironment} = await page.evaluate("JSON.parse(localStorage.getItem('quiet-depths-v1'))");
assert.deepEqual([patrolEnvironment.startHour, patrolEnvironment.startWeather, patrolEnvironment.changing], [18, 'rain', false]);
assert.deepEqual(
  [patrolDifficulty.damage, patrolDifficulty.pursuit, patrolDifficulty.instantReplay, patrolDifficulty.enemyReplay, patrolDifficulty.orbitCamera, patrolDifficulty.torpedoCam],
  [1, 1, false, true, false, true],
);

// The briefing reopened mid-patrol shows the current patrol, keeps the captain's name and
// offers a fresh seed for the next.
const reopened = show('briefing reopened', await reopen());
assert.deepEqual([reopened.open, reopened.current, reopened.resume], [true, true, true]);
assert.match(reopened.mission, /^Captain Ahab · ./);
assert.deepEqual([reopened.currentSeed, reopened.currentSeedLabel, reopened.currentStatus], ['Seed 424242', 'Copy patrol seed 424242', '']);
assert.equal(reopened.captain, 'Ahab');
assert.match(reopened.seed, /^\d+$/);
assert.notEqual(reopened.seed, '424242');
await click('#current-seed');
show('current seed copied', await eventually(briefing, b => assert.equal(b.currentStatus, 'Copied seed 424242.')));
await click(difficultyField('instantReplay'));
await click(difficultyField('orbitCamera'));
await eventually(difficulty, current => assert.deepEqual([current.replay, current.orbit, current.camera], [true, true, [true, false]]));
await chooseCondition('patrol-time', 'day');
await chooseCondition('patrol-weather', 'storm');
await click('#changing-weather');
await click('#reuse-patrol');
show('setup reused', await eventually(briefing, b => assert.deepEqual([b.seed, b.currentStatus], ['424242', 'Original setup selected. Choose Begin Mission to replay.'])));
show('reused starting conditions', await eventually(conditions, current => {
  assert.deepEqual([current.time, current.weather, current.changing], ['dusk', 'rain', false]);
}));
show('reused difficulty, including disabled choices', await eventually(difficulty, ({saved, ...current}) => {
  assert.deepEqual(current, expectedDifficulty);
  assert.deepEqual([saved.instantReplay, saved.orbitCamera], [true, true], 'reusing a setup leaves saved preferences alone');
}));
await click('#resume');
show('resumed', await eventually(briefing, b => assert.equal(b.open, false)));
const same = show('the same patrol', await reopen());
assert.deepEqual([same.open, same.currentSeed, same.mission, same.currentStatus], [true, 'Seed 424242', reopened.mission, '']);

// The save transfer.
const downloads = mkdtempSync(join(tmpdir(), 'quiet-depths-briefing-'));
const transfer = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), exporter = document.querySelector('button[aria-label="Export slot 1"]');
  return {notice: $('transfer-notice').hidden ? null : $('transfer-notice').textContent, confirm: !$('transfer-confirm').hidden, question: $('transfer-question').textContent,
    focused: document.activeElement?.id ?? '', exportable: !!exporter && !exporter.disabled};
})()`);
const realClick = async selector => {
  const {x, y} = await page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1});
};
let chooser = null;
page.listen(m => { if (m.method === 'Page.fileChooserOpened') chooser = m.params; });
await page.send('Page.setInterceptFileChooserDialog', {enabled: true});
await page.send('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads});
const importInto = async (slot, file) => {
  chooser = null;
  await realClick(`button[aria-label="Import slot ${slot}"]`);
  const opened = await eventually(() => Promise.resolve(chooser), c => assert.ok(c, 'the file chooser opened'));
  await page.send('DOM.setFileInputFiles', {files: [file], backendNodeId: opened.backendNodeId});
};
// The slots are folded away until the player opens them.
await realClick('#patrol-slots summary');
await page.until(`document.getElementById('patrol-slots').open && !!document.querySelector('button[aria-label="Save slot 1"]')`);
await click('button[aria-label="Save slot 1"]');
await eventually(transfer, x => assert.equal(x.exportable, true, 'slot 1 holds the patrol'));
await realClick('button[aria-label="Export slot 1"]');
show('exported', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], ['JSON file ready to save.', false])));
const [exported] = await eventually(() => Promise.resolve(readdirSync(downloads).filter(name => name.endsWith('.json'))), names => assert.equal(names.length, 1, 'one file downloaded'));
const file = join(downloads, exported);
const savedSlot = JSON.parse(readFileSync(file, 'utf8'));
const {time} = savedSlot.patrol;
const savedClock = Math.floor(time / 60) + ':' + String(Math.floor(time) % 60).padStart(2, '0');
assert.equal(savedSlot.label, reopened.mission + ' · ' + savedClock + ' · Seed 424242');
await importInto(2, file);
show('imported into an empty slot', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], [`${reopened.mission} imported into slot 2.`, false])));
await importInto(1, file);
show('asked before replacing', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm, x.question, x.focused], [null, true, `Replace slot 1 with ${reopened.mission}?`, 'cancel-transfer'])));
await click('#cancel-transfer');
show('canceled', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], ['Import canceled.', false])));
await importInto(1, file);
await eventually(transfer, x => assert.equal(x.confirm, true));
await click('#apply-transfer');
show('replaced', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], ['Imported into slot 1.', false])));
await importInto(1, file);
await eventually(transfer, x => assert.equal(x.confirm, true));
await click('#close-briefing');
// The dialog's close event, which drops the question, comes a task after it closes.
show('dropped when the briefing closed', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], [null, false])));
assert.equal((await reopen()).open, true);
const dropped = show('still dropped when it reopens', await transfer());
assert.deepEqual([dropped.notice, dropped.confirm], [null, false]);
// The whole game's backup: exported, then the game changed (the patrol saved into empty slot 3),
// then the backup imported after its question; the page reloads into the backup, says so, and
// holds the patrol and the slots as they were exported.
const clickText = async text => {
  const {x, y} = await page.evaluate(`(() => { const e = [...document.querySelectorAll('button')].find(b => b.textContent === ${JSON.stringify(text)}); e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1});
};
const slotHolds = n => page.evaluate(`(() => { const e = document.querySelector('button[aria-label="Export slot ${n}"]'); return !!e && !e.disabled; })()`);
const before = new Set(readdirSync(downloads)), atExport = await briefing();
await clickText('Export entire game');
show('game exported', await eventually(transfer, x => assert.deepEqual([x.notice, x.confirm], ['JSON file ready to save.', false])));
const [backup] = await eventually(() => Promise.resolve(readdirSync(downloads).filter(name => name.endsWith('.json') && !before.has(name))), names => assert.equal(names.length, 1, 'one backup downloaded'));
assert.equal(await slotHolds(3), false, 'slot 3 was empty when exported');
await click('button[aria-label="Save slot 3"]');
await eventually(() => slotHolds(3), held => assert.equal(held, true, 'slot 3 holds the patrol now'));
chooser = null;
await clickText('Import entire game');
const opened = await eventually(() => Promise.resolve(chooser), c => assert.ok(c, 'the file chooser opened'));
await page.send('DOM.setFileInputFiles', {files: [join(downloads, backup)], backendNodeId: opened.backendNodeId});
show('asked before restoring', await eventually(transfer, x => assert.deepEqual([x.confirm, x.question, x.notice],
  [true, 'Replace this game’s current patrol, six slots, settings, photos and service records with this backup?', null])));
await click('#apply-transfer');
// The page reloads into the backup.
await page.until(`document.getElementById('transfer-notice') && !document.getElementById('transfer-notice').hidden && document.getElementById('transfer-notice').textContent === 'Game backup restored.'`, 60000);
show('backup restored', await eventually(briefing, b => assert.deepEqual([b.open, b.current, b.currentSeed, b.mission, b.seed, b.captain],
  [true, true, 'Seed 424242', reopened.mission, atExport.seed, atExport.captain], 'the patrol, and the briefing\'s seed and captain as exported')));
if (!await page.evaluate(`document.getElementById('patrol-slots').open`)) await realClick('#patrol-slots summary');
await page.until(`document.getElementById('patrol-slots').open && !!document.querySelector('button[aria-label="Export slot 1"]')`);
show('slots as exported', await eventually(() => Promise.all([1, 2, 3].map(slotHolds)), held => assert.deepEqual(held, [true, true, false])));
rmSync(downloads, {recursive: true, force: true});

await page.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
await page.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
await page.send('Emulation.setUserAgentOverride', {userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) Version/18.2 Mobile Safari/604.1', platform: 'iPhone'});
await page.load(url);
const installReading = () => page.evaluate(`(() => {
  const button = document.getElementById('install-game'), help = document.getElementById('install-help');
  return button && help && {open: document.getElementById('briefing').open,
    offered: !button.hidden, help: !help.hidden, expanded: button.getAttribute('aria-expanded'), touchOnly: document.documentElement.classList.contains('touch-only')};
})()`);
show('iPhone install offer', await eventually(installReading, current => assert.deepEqual(current, {open: true, offered: true, help: false, expanded: 'false', touchOnly: true})));
const clickInstall = async () => {
  const clickable = await page.evaluate(`(() => {
    const button = document.getElementById('install-game');
    button.scrollIntoView({block: 'center'});
    const bounds = button.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 && document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2) === button;
  })()`);
  assert.equal(clickable, true, 'the open briefing exposes the install button to pointer input');
  await realClick('#install-game');
};
const installOffer = expired => page.evaluate(`(() => {
  const offer = new Event('beforeinstallprompt', {cancelable: true});
  offer.prompt = () => {
    window.installInsideGesture = navigator.userActivation.isActive;
    return ${expired} ? Promise.reject(new Error('Expired')) : Promise.resolve();
  };
  offer.userChoice = Promise.resolve({outcome: 'dismissed'});
  return !window.dispatchEvent(offer);
})()`);
assert.equal(await installOffer(false), true);
await clickInstall();
assert.equal(await page.evaluate('window.installInsideGesture'), true);
assert.equal((await installReading()).help, false, 'a handled native prompt leaves the manual instructions closed');
assert.equal(await installOffer(true), true);
await clickInstall();
show('expired prompt falls back to install instructions', await eventually(installReading, current => assert.deepEqual(current, {open: true, offered: true, help: true, expanded: 'true', touchOnly: true})));
await page.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', {key: 'q'}))`);
await page.frames(2);
assert.equal((await installReading()).touchOnly, true, 'a scripted key leaves touch hints active');
await page.evaluate(`document.getElementById('install-game').focus()`);
await page.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'q', code: 'KeyQ'});
await page.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'q', code: 'KeyQ'});
await eventually(installReading, current => assert.equal(current.touchOnly, false));
await page.evaluate(`window.dispatchEvent(new Event('appinstalled'))`);
show('installed app dismisses the offer', await eventually(installReading, current => assert.deepEqual(current, {open: true, offered: false, help: false, expanded: 'false', touchOnly: false})));

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
