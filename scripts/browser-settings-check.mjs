// Works the settings dialog in a real browser from the briefing, as a player
// would: choosing a shortcut, a key already taken, a key not allowed, a key
// rebound (focus returning to its shortcut, the binding kept across a
// reload), the ROV pitch inversion, resetting, and closing; then, on patrol, the sound
// toggle, pressed with real clicks so the browser lets the page start audio. Prints each
// reading and exits nonzero on the first that is wrong or if the console was
// not quiet. Each reading after an action waits for its expected answer: the page's,
// not the control's own state, since an order from an Elm view can reach the page a
// timer later (scripts/elm-order-probe.mjs).
//   node scripts/browser-settings-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, beginPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-settings-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const press = async (code, key, keyCode) => {
  await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code, key, windowsVirtualKeyCode: keyCode});
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key, windowsVirtualKeyCode: keyCode});
};
const settings = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), keys = {};
  for (const b of document.querySelectorAll('#shortcut-list [data-shortcut]')) keys[b.dataset.shortcut] = b.querySelector('kbd')?.textContent;
  return {open: $('settings-dialog').open, status: $('shortcut-status').textContent, count: Object.keys(keys).length, photo: keys.KeyF, scope: keys.KeyP,
    invert: $('invert-rov-pitch').checked, invertStored: localStorage.getItem('quiet-depths-invert-rov-pitch'), focused: document.activeElement?.dataset?.shortcut ?? document.activeElement?.id ?? '', briefing: $('briefing').open};
})()`);
const openSettings = async () => {
  await page.until(`document.getElementById('briefing').open`);
  await click('#briefing-settings');
  return eventually(settings, s => assert.equal(s.open, true));
};
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await page.load(url);
show('settings opened', await openSettings().then(() => eventually(settings, s => {
  assert.equal(s.status, 'Select a shortcut, then press the replacement key.');
  assert.ok(s.count >= 20, 'every shortcut is listed');
  assert.deepEqual([s.photo, s.scope, s.invert], ['F', 'P', false]);
})));
await click('[data-shortcut="KeyF"]');
show('choosing Photograph', await eventually(settings, s => assert.equal(s.status, 'Press a key for Photograph.')));
await press('KeyP', 'p', 80);
show('a key already taken', await eventually(settings, s => { assert.equal(s.status, 'P is already assigned to Raise or lower periscope.'); assert.equal(s.photo, 'F'); }));
await press('F2', 'F2', 113);
show('a key not allowed', await eventually(settings, s => assert.equal(s.status, 'Choose a letter, number, arrow, Space, Esc, bracket, minus or equals.')));
await press('KeyY', 'y', 89);
show('rebound', await eventually(settings, s => { assert.equal(s.status, 'Photograph set to Y.'); assert.equal(s.photo, 'Y'); assert.equal(s.focused, 'KeyF', 'focus returns to the shortcut just set'); }));
await click('#invert-rov-pitch');
// The checkbox shows its new state at once; the page has it once it has stored it.
show('pitch inverted', await eventually(settings, s => assert.deepEqual([s.invert, s.invertStored], [true, 'true'])));
// Both settings survive a reload.
await page.load(url);
show('after a reload', await openSettings().then(() => eventually(settings, s => assert.deepEqual([s.photo, s.invert], ['Y', true]))));
await click('#reset-shortcuts');
show('reset', await eventually(settings, s => { assert.equal(s.status, 'Default shortcuts restored.'); assert.deepEqual([s.photo, s.invert], ['F', false]); }));
await click('#close-settings');
show('closed', await eventually(settings, s => assert.deepEqual([s.open, s.briefing], [false, true])));

// The sound toggle: its label, pressed state, word and icon, and the audio status it
// carries for inspection (the audio context's state and the engines it is playing).
await page.send('Emulation.setDeviceMetricsOverride', {width:1440,height:900,deviceScaleFactor:1,mobile:false});
await beginPatrol(page, url, 'recon');
const soundButton = () => page.evaluate(`(() => {
  const b = document.getElementById('sound'), r = b.getBoundingClientRect();
  return {label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), word: b.querySelector('span')?.textContent, waves: !!b.querySelector('svg path[d^="M15 8"]'),
    context: b.dataset.audioContext ?? null, engines: b.dataset.engineSources ?? null, effects: b.dataset.effects ?? null, x: r.x + r.width / 2, y: r.y + r.height / 2};
})()`);
const realClick = async ({x, y}) => { for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1}); };
show('desktop sound default', await eventually(soundButton, b => assert.deepEqual([b.label,b.pressed,b.word,b.waves], ['Disable sound','true','ON',true])));
await realClick(await page.evaluate(`(() => {
  const r=document.querySelector('.top-coords').getBoundingClientRect();
  return {x:r.x+r.width/2,y:r.y+r.height/2};
})()`));
show('desktop audio after first gesture', await eventually(soundButton, b => assert.equal(b.context,'running')));
await realClick(await soundButton());
show('sound off', await eventually(soundButton, b => assert.deepEqual([b.label, b.pressed, b.word, b.waves], ['Enable sound', 'false', 'OFF', false])));
await realClick(await soundButton());
show('sound on', await eventually(soundButton, b => {
  assert.deepEqual([b.label, b.pressed, b.word, b.waves], ['Disable sound', 'true', 'ON', true]);
  assert.equal(b.context, 'running', 'the click started the audio');
  assert.match(b.engines ?? '', /^\d+$/); assert.match(b.effects ?? '', /^\d+$/);
}));
await realClick(await soundButton());
show('sound off again', await eventually(soundButton, b => assert.deepEqual([b.label, b.pressed, b.word, b.waves], ['Enable sound', 'false', 'OFF', false])));
await page.load(url);
await page.until(`!!document.getElementById('sound')`);
show('remembered desktop sound preference', await eventually(soundButton, b => assert.equal(b.pressed,'false')));
// Let the install script's same-scope registration finish before navigating.
await page.evaluate(`navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).then(()=>{
  localStorage.removeItem('quiet-depths-sound-preference-v1');
})`);
await page.send('Emulation.setDeviceMetricsOverride', {width:393,height:852,deviceScaleFactor:2,mobile:true});
await page.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
await page.load(url);
await page.until(`!!document.getElementById('sound')`);
show('mobile sound default', await eventually(soundButton, b => assert.equal(b.pressed,'false')));
await page.evaluate(`navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).then(()=>true)`);

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
