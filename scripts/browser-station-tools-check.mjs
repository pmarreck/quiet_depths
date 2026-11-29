// Works each station's tools in a real browser, as a player would, and
// checks what they show: the periscope's mast, photograph, magnification
// and alignment, including a photograph key rebound in settings. Prints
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

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
