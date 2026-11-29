// Works the orbit camera in a real browser, as a player would: the top bar's
// ORBIT button and its title, entering orbit (focus on Pause), pausing and
// resuming from it, zooming, the transmission readout while an imaging sonar
// transmits, TorpedoCam's follow buttons once a torpedo is in the water
// (following it by button, back to the sub by the 0 key), leaving orbit
// (focus back on ORBIT), and toggling it from the keyboard. Prints each
// reading and exits nonzero on the first that is wrong or if the console was
// not quiet. Each reading after an action waits for the page's answer. The
// patrol has a fixed seed, so it meets the same contacts every run: a random
// one sometimes showed no military contact within 30 s (2026-11-29).
//   node scripts/browser-orbit-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-orbit-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const press = async (code, key, keyCode) => {
  await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code, key, windowsVirtualKeyCode: keyCode});
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key, windowsVirtualKeyCode: keyCode});
};
const orbit = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {open: !$('open-orbit').classList.contains('hidden'), title: $('open-orbit').title, tools: !$('orbit-tools').hidden, orbiting: document.body.classList.contains('orbiting'),
    pause: $('orbit-pause').textContent, paused: document.body.classList.contains('paused'), transmission: $('orbit-transmission').hidden ? null : $('orbit-transmission').textContent,
    followShown: !$('torpedo-cam').hidden, follows: [...$('torpedo-cam').querySelectorAll('[data-follow]')].map(b => [b.dataset.follow, b.textContent, b.getAttribute('aria-pressed')]),
    focused: document.activeElement?.id ?? ''};
})()`);

await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await page.clear(url);
await page.send('Browser.grantPermissions', {origin: new URL(site).origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']});
await page.load(url);
await page.until(`document.getElementById('briefing').open && document.querySelector('[data-mission="recon"]')`);
// The seed typed into the briefing; copying it shows the page has it.
const SEED = 1972;
await page.evaluate(`(() => { const e = document.getElementById('patrol-seed'); e.focus(); e.select(); })()`);
await page.send('Input.insertText', {text: String(SEED)});
await click('#copy-seed');
await page.until(`document.getElementById('seed-status').textContent === 'Copied seed ${SEED}.'`);
await click('[data-mission="recon"]');
await page.until(`document.querySelector('[data-mission="recon"]').getAttribute('aria-pressed') === 'true'`);
await click('#start');
await page.until(`!document.getElementById('briefing').open`, 60000);
show('before orbit', await eventually(orbit, o => assert.deepEqual([o.open, o.title, o.tools, o.orbiting], [true, 'Toggle external camera [V]', false, false])));

// Into orbit, pausing and resuming, and zooming.
await click('#open-orbit');
show('in orbit', await eventually(orbit, o => {
  assert.deepEqual([o.tools, o.orbiting, o.pause, o.transmission, o.followShown], [true, true, 'Pause', null, false]);
  assert.deepEqual(o.follows, [['0', 'SUB 0', 'true']]);
  assert.equal(o.focused, 'orbit-pause');
}));
await click('#orbit-pause');
show('paused', await eventually(orbit, o => assert.deepEqual([o.pause, o.paused], ['Resume', true])));
await click('#orbit-pause');
show('resumed', await eventually(orbit, o => assert.deepEqual([o.pause, o.paused], ['Pause', false])));
await click('#orbit-in');
await click('#orbit-out');
await click('#orbit-exit');
show('out of orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.orbiting, o.focused], [false, false, 'open-orbit'])));

// The transmission readout, while the Scribbler transmits.
await click('[data-view="sonar"]');
await page.evaluate(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === 'Scribbler').click()`);
await page.until(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === 'Scribbler').getAttribute('aria-pressed') === 'true' && !document.getElementById('imager-controls').hidden`);
await click('#imager-transmit');
await page.until(`document.getElementById('imager-transmit').textContent === 'Stop scan'`);
await click('#open-orbit');
show('transmitting', await eventually(orbit, o => assert.deepEqual([o.tools, o.transmission], [true, 'Scribbler transmitting · Increased detection risk'])));
await click('#orbit-exit');
await eventually(orbit, o => assert.equal(o.tools, false));
await click('#imager-transmit');
await page.until(`document.getElementById('imager-transmit').textContent === 'Start scan'`);

// A torpedo in the water: its follow button, then back to the sub by the 0 key. The patrol's
// first military contact is the target; the game holds fire at friendlies and neutrals.
const hostile = `[...document.querySelectorAll('[data-contact]')].find(c => /MILITARY/.test(c.innerText))`;
await page.until(`!!${hostile}`);
const target = await page.evaluate(`${hostile}.dataset.contact`);
await click(`[data-contact="${target}"]`);
await page.until(`!document.getElementById('fire').disabled`);
await click('#fire');
await click('#open-orbit');
show('a torpedo to follow', await eventually(orbit, o => {
  assert.equal(o.followShown, true);
  assert.deepEqual(o.follows, [['0', 'SUB 0', 'true'], ['1', 'T1 1', 'false']]);
}));
await click('[data-follow="1"]');
show('following T1', await eventually(orbit, o => assert.deepEqual(o.follows.map(f => f[2]), ['false', 'true'])));
await press('Digit0', '0', 48);
show('back to the sub', await eventually(orbit, o => assert.deepEqual(o.follows.map(f => f[2]), ['true', 'false'])));

// The keyboard toggles orbit too.
await press('KeyV', 'v', 86);
show('V leaves orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.focused], [false, 'open-orbit'])));
await press('KeyV', 'v', 86);
show('V enters orbit', await eventually(orbit, o => assert.deepEqual([o.tools, o.focused], [true, 'orbit-pause'])));

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
