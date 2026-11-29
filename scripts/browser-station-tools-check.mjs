// Works each station's tools in a real browser, as a player would, and
// checks what they show: the periscope's mast, photograph, magnification
// and alignment, including a photograph key rebound in settings; the
// sonar's ping, plot ranges and imaging controls; the ROV's launch,
// instruments, monitor, photograph and recall; the deck gun's trigger,
// held, its aim and its sight, and its fire key rebound. Prints
// each reading and exits nonzero on the first that is wrong or if the
// console was not quiet.
//   node scripts/browser-station-tools-check.mjs CDP_URL SITE_URL [QUERY]
// See scripts/cdp.mjs for starting the browser and serving the site.
import assert from 'node:assert/strict';
import {openPage, beginPatrol, pause, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-station-tools-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = async (selector, settle = 300) => { await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); await pause(settle); };
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginPatrol(page, url, 'recon');
await click('[data-view="scope"]', 800);

// The periscope's tools: what each shows and whether it may be used.
const periscope = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), hidden = id => $(id).classList.contains('hidden');
  return {mast: $('scope-toggle').innerText.replace(/\\s+/g, ' ').trim(), short: $('scope-toggle').dataset.short, mastDisabled: $('scope-toggle').disabled,
    photo: $('photo').innerText.replace(/\\s+/g, ' ').trim(), photoDisabled: $('photo').disabled,
    zoom: $('zoom-readout').textContent, zoomIn: !$('zoom-in').disabled, zoomOut: !$('zoom-out').disabled,
    shown: {tools: !hidden('scope-tools'), zoom: !hidden('zoom-tools'), alignment: !hidden('scope-alignment')},
    alignment: {open: $('scope-alignment').classList.contains('open'), expanded: $('scope-align-toggle').getAttribute('aria-expanded')}};
})()`);
let p = show('periscope', await periscope());
assert.deepEqual(p.shown, {tools: true, zoom: true, alignment: true}, 'the periscope shows its tools');
if (p.short === 'Raise') { await click('#scope-toggle', 2500); p = show('scope raised', await periscope()); }
assert.deepEqual([p.mast, p.short, p.mastDisabled], ['LOWER SCOPE P', 'Lower', false]);
assert.deepEqual([p.photo, p.photoDisabled], ['TAKE PHOTOGRAPH F', false], 'a raised scope may photograph');
// Magnification: in until the limit, and the readout resets it.
assert.deepEqual([p.zoom, p.zoomIn, p.zoomOut], ['6.0×', true, false]);
await click('#zoom-in');
assert.equal(show('zoomed in', await periscope()).zoom, '7.8×');
for (let k = 0; k < 20 && (await periscope()).zoomIn; k++) await click('#zoom-in', 150);
p = show('zoomed to the limit', await periscope());
assert.ok(!p.zoomIn && p.zoomOut, 'in stops at the limit');
await click('#zoom-readout');
assert.equal(show('readout pressed', await periscope()).zoom, '6.0×');
// Alignment opens its options, and an option closes them.
await click('#scope-align-toggle');
assert.deepEqual(show('alignment opened', await periscope()).alignment, {open: true, expanded: 'true'});
await click('#center-scope');
assert.deepEqual(show('centered on the bow', await periscope()).alignment, {open: false, expanded: 'false'});
// A photograph, then the camera recharges.
await click('#photo');
assert.equal(show('photographed', await periscope()).photoDisabled, true, 'the camera recharges after a photograph');
// The photograph key rebound in settings shows on the button.
await click('#open-settings');
await click('[data-shortcut="KeyF"]');
await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await pause(200);
assert.equal(show('rebound', await page.evaluate(`document.getElementById('shortcut-status').textContent`)), 'Photograph set to Y.');
await click('#close-settings', 600);
assert.equal(show('photo key after the rebind', (await periscope()).photo), 'TAKE PHOTOGRAPH Y');
await click('#reset-shortcuts', 100).catch(() => {});
// Lowered, the scope cannot photograph.
await click('#scope-toggle', 2500);
p = show('scope lowered', await periscope());
assert.deepEqual([p.mast.split(' ').slice(0, 2).join(' '), p.short, p.photoDisabled], ['RAISE SCOPE', 'Raise', true]);
// Away from the periscope its tools hide; the tower keeps magnification.
await click('[data-view="sonar"]', 500);
assert.deepEqual(show('at sonar', (await periscope()).shown), {tools: false, zoom: false, alignment: false});
await click('[data-view="tower"]', 500);
assert.deepEqual(show('at the tower', (await periscope()).shown), {tools: false, zoom: true, alignment: false});
// The sonar's tools: the ping and the plot's ranges, or an imaging sonar's controls.
const sonar = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), tools = $('sonar-tools');
  return {shown: !tools.classList.contains('hidden'), imaging: !$('imager-controls').hidden, ping: $('mobile-ping').textContent, pingHidden: $('mobile-ping').hidden,
    pingDisabled: $('mobile-ping').disabled, rangesHidden: tools.querySelector('.sonar-ranges').hidden,
    ranges: [...tools.querySelectorAll('[data-sonar-range]')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
    profile: $('imager-profile').value, transmit: $('imager-transmit').textContent, pressed: $('imager-transmit').getAttribute('aria-pressed'),
    clear: !$('imager-clear').hidden, live: !$('imager-live').hidden};
})()`);
const tab = name => page.evaluate(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === ${JSON.stringify(name)}).click()`).then(() => pause(400));
await click('[data-view="sonar"]', 600);
let so = show('sonar', await sonar());
assert.deepEqual([so.shown, so.imaging, so.pingHidden, so.rangesHidden, so.ping, so.pingDisabled], [true, false, false, false, 'ACTIVE PING', false]);
assert.deepEqual(so.ranges, ['1.5 km', '3 km', '6 km*']);
await click('[data-sonar-range="1500"]');
assert.deepEqual(show('range 1.5 km', (await sonar()).ranges), ['1.5 km*', '3 km', '6 km']);
await click('#mobile-ping');
so = show('pinged', await sonar());
assert.ok(/^PING · \d+ s$/.test(so.ping) && so.pingDisabled, 'the sonar recharges after a ping');
await tab('Scribbler');
so = show('scribbler', await sonar());
assert.deepEqual([so.imaging, so.pingHidden, so.rangesHidden, so.transmit, so.pressed, so.clear, so.live], [true, true, true, 'Start scan', 'false', true, false]);
await page.evaluate(`(() => { const p = document.getElementById('imager-profile'); p.value = 'detail'; p.dispatchEvent(new Event('change', {bubbles: true})); })()`);
await pause(300);
assert.equal(show('detail profile', (await sonar()).profile), 'detail');
await click('#imager-transmit');
so = show('scanning', await sonar());
assert.deepEqual([so.transmit, so.pressed, so.profile], ['Stop scan', 'true', 'detail']);
await click('#imager-transmit');
assert.deepEqual(show('scan stopped', [(await sonar()).transmit, (await sonar()).pressed]), ['Start scan', 'false']);
await tab('Painter');
so = show('painter', await sonar());
assert.deepEqual([so.imaging, so.clear, so.profile], [true, false, 'survey'], 'each imaging sonar keeps its own profile');
await tab('Bearings');
so = show('bearings', await sonar());
assert.deepEqual([so.imaging, so.pingHidden, so.rangesHidden, so.ranges[0]], [false, false, false, '1.5 km*'], 'the chosen range stays');
await click('[data-view="chart"]', 500);
assert.equal(show('sonar tools at the chart', (await sonar()).shown), false);
// The ROV: launched once the sub is slow enough, its instruments and monitor, a
// photograph, the monitor's way back to the chart, and its recall.
const rov = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), shown = id => !$(id).classList.contains('hidden');
  return {tools: shown('drone-tools'), deploy: !$('deploy-drone').disabled, recall: !$('recall-drone').disabled, photo: $('drone-photo').innerText.replace(/\\s+/g, ' ').trim(),
    photoEnabled: !$('drone-photo').disabled, keyHint: $('rov-key-hint').textContent, instruments: shown('drone-instruments') ? [...$('drone-instruments').children].map(e => e.textContent) : null,
    monitor: shown('drone-monitor') ? $('drone-monitor-text').textContent : null, monitorRecall: !$('monitor-recall').disabled, steering: !$('rov-steering-hint').hidden,
    station: $('viewport').dataset.station};
})()`);
await click('[data-view="drone"]', 600);
let r = show('ROV stowed', await rov());
assert.deepEqual([r.tools, r.recall, r.photoEnabled, r.instruments, r.monitor, r.steering], [true, false, false, null, null, false]);
await click('#mobile-stop');
await page.until(`!document.getElementById('deploy-drone').disabled`, 40000);
await click('#deploy-drone', 1500);
await page.until(`!document.getElementById('drone-instruments').classList.contains('hidden')`, 20000);
r = show('ROV deployed', await rov());
assert.deepEqual([r.deploy, r.recall, r.photoEnabled, r.monitorRecall, r.station], [false, true, true, true, 'drone']);
assert.ok(r.keyHint.length > 0, 'the key hint shows at the ROV');
assert.equal(r.instruments[0], 'ROV REMOTE');
assert.ok(r.instruments.some(l => /^CHARGE \d+% · HULL \d+%$/.test(l)) && r.instruments.some(l => /^LINK \d+ \/ 100 M$/.test(l)), 'the instruments read charge, hull and link');
assert.match(r.monitor, /^ROV DEPLOYED · \d+ \/ 100 m · \d+% CHARGE$/);
await click('#drone-photo');
assert.equal(show('ROV photographed', (await rov()).photoEnabled), false, 'the camera recharges after a photograph');
await click('#monitor-boat', 500);
assert.equal(show('monitor to the sub helm', (await rov()).station), 'chart');
await click('#monitor-recall', 500);
assert.match(show('recalled', (await rov()).monitor), /^ROV RETURNING · /);
await click('[data-view="drone"]', 500);
await click('#open-settings');
await click('[data-shortcut="KeyF"]');
await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await pause(200);
await click('#close-settings', 600);
assert.equal(show('ROV photo key after the rebind', (await rov()).photo), 'PHOTO Y', 'the button keeps its key, rebound');
await click('#reset-shortcuts', 100);
// On a phone the page moves the three groups into the station actions, where they still work.
await page.send('Emulation.setDeviceMetricsOverride', {width: 393, height: 852, deviceScaleFactor: 3, mobile: true});
await pause(600);
await click('[data-view="scope"]', 600);
const hosts = show('phone hosts', await page.evaluate(`['scope-alignment', 'scope-tools', 'zoom-tools'].map(id => document.getElementById(id).parentElement.id)`));
assert.deepEqual(hosts, ['station-actions', 'station-actions', 'station-actions']);
await click('#scope-toggle', 2500);
assert.equal(show('phone scope raised', (await periscope()).short), 'Lower');
await click('#zoom-in');
assert.equal(show('phone zoomed in', (await periscope()).zoom), '7.8×');
await click('#scope-align-toggle');
assert.deepEqual(show('phone alignment', (await periscope()).alignment), {open: true, expanded: 'true'});
await click('#scope-align-toggle');

// The deck gun, surfaced in the convoy defense: the trigger fires while held, the
// aim waits for a target, the sight counts rounds, and the trigger shows its bound key.
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginPatrol(page, url, 'wolf-in-the-henhouse');
await click('[data-view="gun"]', 1500);
const gun = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {shown: !$('gun-tools').classList.contains('hidden'), trigger: $('gun-trigger').innerText.replace(/\\s+/g, ' ').trim(), triggerEnabled: !$('gun-trigger').disabled,
    held: $('gun-trigger').classList.contains('held'), aim: !$('aim-gun').disabled, sight: $('gun-sight-status').textContent};
})()`);
let g = show('deck gun', await gun());
assert.deepEqual([g.shown, g.trigger, g.triggerEnabled, g.held], [true, 'HOLD TO FIRE J', true, false]);
assert.match(g.sight, /^240 ROUNDS · ELEV -?\d+\.\d°$/);
const trigger = await page.evaluate(`(() => { const r = document.getElementById('gun-trigger').getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
await page.send('Input.dispatchMouseEvent', {type: 'mousePressed', ...trigger, button: 'left', clickCount: 1});
await pause(1200);
const firing = show('trigger held', await gun());
await page.send('Input.dispatchMouseEvent', {type: 'mouseReleased', ...trigger, button: 'left', clickCount: 1});
await pause(500);
g = show('trigger released', await gun());
assert.ok(firing.held && !g.held, 'the trigger shows held only while held');
assert.ok(Number(g.sight.split(' ')[0]) < 240, 'rounds were fired');
// Nothing is in the sight's list at the convoy defense's start, so the gun cannot aim yet.
assert.deepEqual(show('gun targets', await page.evaluate(`[...document.querySelectorAll('#gun-target option')].map(o => o.value)`)), ['']);
assert.equal(g.aim, false, 'no target, no aim');
await click('#open-settings');
await click('[data-shortcut="KeyJ"]');
await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
await pause(200);
assert.equal(show('rebound fire', await page.evaluate(`document.getElementById('shortcut-status').textContent`)), 'Fire deck gun set to Y.');
await click('#close-settings', 600);
assert.equal(show('trigger key after the rebind', (await gun()).trigger), 'HOLD TO FIRE Y');
await click('#reset-shortcuts', 100);

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
