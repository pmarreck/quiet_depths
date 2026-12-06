// Works the status lines in a real browser: the briefing's service record,
// the pause button both ways, the sonar's ping button (ready with its key,
// then recharging), the power and helm status, the periscope's
// offline message when the mast is lowered (naming the key that raises it,
// and the new key once it is rebound), and the phone's boat resources. The
// instant replay's event line needs a hit to replay and is left to
// tests/status-lines.test.mjs. It also counts the loss layer's bubbles, which
// a page patch once made twice (2026-11-29). Prints each reading and exits nonzero on the
// first that is wrong or if the console was not quiet. Each reading after an
// action waits for the page's answer; the patrol has a fixed seed.
//   node scripts/browser-status-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, beginSeededPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-status-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const status = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), message = $('view-message');
  return {pause: $('pause').textContent, pauseTitle: $('pause').title, pauseLabel: $('pause').getAttribute('aria-label'), pauseShort: $('pause').dataset.short,
    paused: document.body.classList.contains('paused'), engine: $('engine-status').textContent, helm: $('helm-status').textContent,
    message: message.classList.contains('hidden') ? null : message.innerText.replace(/\\s+/g, ' ').trim(), resources: $('mobile-boat-resources').textContent,
    service: $('service-record').textContent, bubbles: $('loss-bubbles').children.length};
})()`);

await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
// One clear of storage, in the seeded start: clearing again while the page registers its
// offline worker aborts the registration, and the page says so (2026-11-29).
await beginSeededPatrol(page, url, 'recon', 1972);

// The service record sits in the briefing, drawn while it is closed too.
show('on patrol', await eventually(status, s => {
  assert.equal(s.service, '0 ships sunk · 0 submarines sunk · 0 two-submarine patrols · 0 civilians rescued');
  assert.equal(s.bubbles, 36, 'the loss layer holds its 36 bubbles, made once');
  assert.deepEqual([s.pause, s.pauseTitle, s.pauseShort, s.paused], ['PAUSE · ESC', 'Pause or resume [Esc]', 'Pause', false]);
  assert.equal(s.engine, 'BATTERY POWER');
  assert.ok(s.helm.length > 0, 'the helm status says something');
}));
show('hull loss overlay', await page.evaluate(`(async () => {
  const fixture = document.createElement('div'), root = document.createElement('div');
  fixture.hidden = true;
  document.body.append(fixture);
  fixture.append(root);
  try {
    const overlay = Elm.LossLayer.init({node: root});
    const layer = fixture.querySelector('.loss-layer');
    const bubbles = [...layer.querySelectorAll('.loss-bubbles i')];
    const frames = async () => { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); };
    const initial = layer.classList.contains('hidden');
    overlay.ports.lossStatus.send('lost');
    await frames();
    const visible = !layer.classList.contains('hidden') && !!layer.querySelector('.loss-cracks');
    overlay.ports.lossStatus.send('won');
    await frames();
    return {initial, visible, hidden: layer.classList.contains('hidden'),
      count: bubbles.length, retained: [...layer.querySelectorAll('.loss-bubbles i')].every((bubble, index) => bubble === bubbles[index])};
  } finally { fixture.remove(); }
})()`).then(value => {
  assert.deepEqual(value, {initial:true, visible:true, hidden:true, count:36, retained:true});
  return value;
}));
await page.evaluate(`(() => {
  const prefix = 'quiet-depths-service-record-v1:';
  localStorage.setItem(prefix + 'a'.repeat(32), '{"ships":2,"submarines":1}');
  localStorage.setItem(prefix + 'b'.repeat(32), '{"ships":3,"submarines":2}');
  localStorage.setItem(prefix + 'c'.repeat(32), '{"ships":1,"submarines":"4"}');
  localStorage.setItem(prefix + 'd'.repeat(32), '{"ships":0,"submarines":0,"civiliansRescued":3}');
})()`);
await click('#choose-mission');
show('stored service record', await eventually(status, s => assert.equal(s.service, '5 ships sunk · 3 submarines sunk · 1 two-submarine patrols · 3 civilians rescued')));
await click('#close-briefing');
await page.until("!document.getElementById('briefing').open");
await click('#pause');
show('paused', await eventually(status, s => assert.deepEqual([s.pause, s.pauseLabel, s.pauseShort, s.paused], ['RESUME · ESC', 'Resume patrol', 'Resume', true])));
await click('#pause');
show('resumed', await eventually(status, s => assert.deepEqual([s.pause, s.pauseLabel, s.pauseShort, s.paused], ['PAUSE · ESC', 'Pause patrol', 'Pause', false])));

// The sonar's ping button: ready with its key, then recharging after a ping.
const ping = () => page.evaluate(`(() => { const b = document.getElementById('ping'); return {face: b.innerText.replace(/\\s+/g, ' ').trim(), key: b.querySelector('kbd')?.textContent ?? null, disabled: b.disabled}; })()`);
show('ping ready', await eventually(ping, p => assert.deepEqual(p, {face: 'ACTIVE PING G', key: 'G', disabled: false})));
await click('#ping');
show('pinged', await eventually(ping, p => { assert.match(p.face, /^RECHARGING \d+s$/); assert.deepEqual([p.key, p.disabled], [null, true]); }));

// The periscope lowered: its view says so, and names the key that raises it.
await click('[data-view="scope"]');
await page.until(`document.querySelector('.stations [data-view].active')?.dataset.view === 'scope' && document.getElementById('scope-toggle').dataset.short === 'Lower'`);
await click('#scope-toggle');
show('mast lowered', await eventually(status, s => assert.equal(s.message, 'PERISCOPE OFFLINE The mast is lowered. Press P to raise it.')));
// Rebound to Y, the message names Y.
await click('#open-settings');
await page.until(`!!document.querySelector('#shortcut-list [data-shortcut="KeyP"]')`);
await click('#shortcut-list [data-shortcut="KeyP"]');
await eventually(() => page.evaluate(`document.getElementById('shortcut-status').textContent`), said => assert.match(said, /^Press a key for /));
await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await eventually(() => page.evaluate(`document.getElementById('shortcut-status').textContent`), said => assert.equal(said, 'Raise or lower periscope set to Y.'));
await click('#close-settings');
show('mast key rebound', await eventually(status, s => assert.equal(s.message, 'PERISCOPE OFFLINE The mast is lowered. Press Y to raise it.')));

// The phone's line of the boat's stores.
await page.send('Emulation.setDeviceMetricsOverride', {width: 393, height: 852, deviceScaleFactor: 3, mobile: true});
show('phone resources', await eventually(status, s => assert.match(s.resources, /^FUEL \d+\/\d+% · BATTERY \d+\/\d+% · OXYGEN \d+% · BATTERY POWER · \d+\.\d kn available$/)));

const blackoutSave = await page.evaluate(`(() => {
 const s=JSON.parse(localStorage.getItem('quiet-depths-v1'));
 Object.assign(s,{battery:0,fuel:30,engine:'electric',depth:0,targetDepth:0,speed:0,targetSpeed:0});
 return JSON.stringify(s);
})()`);
await page.setStorage(site, {'quiet-depths-v1':blackoutSave});
await page.load(url);
await page.until("document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')");
await click('#resume');
const electrical = () => page.evaluate(`(() => {
 const $=id=>document.getElementById(id);
 return {dark:document.body.classList.contains('blackout'),alarm:$('red-beacon').classList.contains('lit'),
   manual:!$('emergency-controls').hidden,helm:getComputedStyle($('mobile-fixed-helm')).visibility,
   sky:$('world').dataset.online};
})()`);
show('battery blackout',await eventually(electrical,r=>assert.deepEqual(r,{dark:true,alarm:false,manual:true,helm:'hidden',sky:'true'})));
await click('#start-emergency-diesel');
show('lights restored on diesel',await eventually(electrical,r=>assert.deepEqual(r,{dark:false,alarm:true,manual:false,helm:'visible',sky:'true'})));

const said = heardSince(page.heard);
console.log('console:', said);
if (said !== 'quiet') process.exit(1);

// Refuse one real active frame before its reply reaches the page. It must stop
// frames and keep the save that was already on disk.
await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`
 const WorkerClass = window.Worker;
 window.stepProbe = { armed: false, refused: false, steps: 0 };
 window.Worker = class extends WorkerClass {
   constructor(url, ...options) {
     super(url, ...options);
     if (!String(url).endsWith('sim-worker-core-math.js')) return;
     this.addEventListener('message', event => {
       const probe = window.stepProbe;
       if (!probe.armed || probe.refused || !event.data.ticks?.length) return;
       probe.refused = true;
       event.stopImmediatePropagation();
       this.dispatchEvent(new MessageEvent('message', {data: {error: 'controlled step failure'}}));
     });
   }
   postMessage(message, ...options) {
     if (message.kind === 'step') window.stepProbe.steps++;
     super.postMessage(message, ...options);
   }
 };
`});
await beginSeededPatrol(page,url,'recon',1972);
const savedBeforeFailure = await page.evaluate(`(() => {
  const saved = localStorage.getItem('quiet-depths-v1');
  window.stepProbe.armed = true;
  return saved;
})()`);
assert.ok(savedBeforeFailure);
await page.until("document.getElementById('patrol-interrupted').open");
const halted = await page.evaluate(`(async () => {
  const probe = window.stepProbe, atFailure = probe.steps;
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  return {atFailure, steps: probe.steps, refused: probe.refused, save: localStorage.getItem('quiet-depths-v1')};
})()`);
assert.equal(halted.refused,true);
assert.ok(halted.atFailure>0);
assert.equal(halted.steps,halted.atFailure,'the worker received no further steps');
assert.equal(halted.save,savedBeforeFailure,'the last autosave is intact');
await click('#reload-patrol');
await page.until("document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')");
show('rejected frame recovered from last save', true);
await page.close();
