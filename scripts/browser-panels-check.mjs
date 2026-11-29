// Works the interface panels that moved to Elm in a real browser and checks
// what a player would see: the deck gun and noisemaker, the contacts list,
// the header over the view and the line under it at every station, the time
// controls, and the phone layout's gun station. Prints each reading and
// exits nonzero on the first that is wrong or if the console was not quiet.
// Each reading after an action waits for its expected answer (eventually),
// never for a fixed time, so a slow or busy machine cannot fail it.
//   node scripts/browser-panels-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openPage, beginPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-panels-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
// The game drops time compression to 1× itself when it logs an event or raises a toast
// (a new contact, damage), which can overtake a press of a rate. Each press is judged
// against what the page showed just before it; one the game overtook is pressed again.
const gameSaid = () => page.evaluate(`(document.querySelector('#log li')?.textContent ?? '') + '|' + document.getElementById('log-count').textContent + '|' + document.getElementById('toast').textContent`);
async function pressFor(what, press, read, expected) {
  for (let k = 0; k < 10; k++) {
    const before = await read(), said = await gameSaid(), want = expected(before);
    await press();
    const after = await eventually(async () => ({shown: await read(), said: await gameSaid()}), a => assert.ok(a.shown === want || a.said !== said, `${what}: ${want} after a press from ${before}`));
    if (after.shown === want) return {before, after: want};
    console.log(`${what}: the game intervened (${after.said}), pressing again`);
  }
  assert.fail(`${what}: ten presses were each overtaken by the game`);
}
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});

// The deck gun and noisemaker, surfaced in the convoy defense.
await beginPatrol(page, url, 'wolf-in-the-henhouse');
const gun = () => page.evaluate(`({ammo: document.getElementById('gun-ammo').textContent, decoys: document.getElementById('decoy-count').textContent,
  targets: [...document.querySelectorAll('#gun-target option')].map(o => o.textContent), station: document.body.dataset.station,
  toast: document.getElementById('toast').textContent, toastShown: document.getElementById('toast').classList.contains('show')})`);
show('deck gun panel', await eventually(gun, g => assert.deepEqual([g.ammo, g.decoys, g.targets[0]], ['240', '3 LEFT', 'MANUAL AIM'])));
// The toast hides 4.5 s after it shows, but a newer one outlasts the older one's timer. The
// page's own clock times it: the second noisemaker is ordered 1 s into the first toast, from
// the page, and the toast must stay up well past the first one's 4.5 s; a busy machine only
// delays the hiding, which cannot fail this.
await page.evaluate(`window.toastSeen = []; new MutationObserver(() => window.toastSeen.push({t: performance.now(), shown: document.getElementById('toast').classList.contains('show'), text: document.getElementById('toast').textContent}))
  .observe(document.getElementById('toast'), {attributes: true, childList: true, characterData: true, subtree: true});`);
await click('#decoy');
show('after a noisemaker', await eventually(gun, g => assert.equal(g.decoys, '2 LEFT')));
// Its toast showed (read from the page's record, as another toast may follow it at once).
await eventually(() => page.evaluate(`window.toastSeen.filter(e => e.shown).map(e => e.text)`), texts => assert.ok(texts.includes('Noisemaker deployed. Turn away and go quiet.'), 'the noisemaker\'s toast shows'));
await page.evaluate(`(() => { const shown = window.toastSeen.find(e => e.shown).t; setTimeout(() => document.getElementById('decoy').click(), Math.max(0, shown + 1000 - performance.now())); })()`);
await eventually(gun, g => assert.equal(g.decoys, '1 LEFT'));
await page.until(`!document.getElementById('toast').classList.contains('show')`, 30000);
const toastTimes = show('toast shown, then hidden (ms after it first showed)', await page.evaluate(`(() => { const first = window.toastSeen.find(e => e.shown).t, hidden = window.toastSeen.find(e => !e.shown && e.t > first).t; return {hidden: Math.round(hidden - first)}; })()`));
assert.ok(toastTimes.hidden >= 5200, 'the newer toast outlasted the first one\'s 4.5 s timer');
// The red beacon, the patrol notices and the orbit camera's pressure alarm.
const alerts = show('alerts', await page.evaluate(`(() => { const b = document.getElementById('red-beacon'), t = document.getElementById('status-ticker'), p = document.getElementById('pressure-warning');
  return {beacon: b.getAttribute('aria-label'), lit: b.classList.contains('lit'), role: b.getAttribute('role'), lens: !!b.querySelector('.beacon-lens'),
    tickerHidden: t.hidden, notices: t.querySelectorAll('#ticker-items span').length, pressureHidden: p.hidden, pressureInViewport: p.parentElement.id === 'viewport'}; })()`));
assert.ok(['Red alert off', 'Red alert', 'Red alert · Critical battery'].includes(alerts.beacon) && alerts.lit === (alerts.beacon !== 'Red alert off') && alerts.role === 'img' && alerts.lens);
assert.equal(alerts.tickerHidden, alerts.notices === 0, 'the notices hide when there are none');
assert.ok(alerts.pressureHidden && alerts.pressureInViewport, 'the pressure alarm stays hidden off the orbit camera, a child of the view');
await click('#open-gun');
show('after opening the sight', await eventually(gun, g => assert.equal(g.station, 'gun')));

// The header and the line under the view at every station, read once the page has drawn it.
const header = () => page.evaluate(`(() => { const t = id => document.getElementById(id), shown = e => !!e && !e.hidden && !e.classList.contains('hidden');
  return {label: t('view-label').textContent, subtitle: t('view-subtitle').textContent, tag: t('view-tag').textContent, lamp: shown(t('lamp-copy')),
    bow: shown(t('bow-readout')), compass: shown(t('compass')) && shown(t('look-heading')), hint: t('view-hint').textContent, range: t('view-range').textContent}; })()`);
const seen = {};
for (const station of ['scope', 'sonar', 'chart', 'drone', 'tower', 'gun', 'photos']) {
  await click(`[data-view="${station}"]`);
  await page.until(`document.getElementById('viewport').dataset.station === ${JSON.stringify(station)}`);
  await page.frames(2);
  seen[station] = show('header at ' + station, await header());
}
assert.equal(seen.scope.label, 'OPTICAL OBSERVATION');
assert.ok(seen.scope.bow && seen.scope.compass, 'the scope shows its bow readout and compass');
assert.ok(!seen.sonar.bow && !seen.sonar.compass && !seen.chart.compass, 'only optical views show the compass');
assert.match(seen.tower.subtitle, /^BINOCULARS · /);
assert.equal(seen.chart.range, 'ZOOM 1.0×');

// The time controls, then pausing.
const time = () => page.evaluate(`({active: [...document.querySelectorAll('.time-controls [data-time].active')].map(b => b.textContent),
  disabled: [...document.querySelectorAll('.time-controls [data-time]')].map(b => b.disabled), save: document.getElementById('save-status').textContent})`);
show('after 5x', await pressFor('5x', () => click('.time-controls [data-time="5"]'), () => time().then(t => t.active.join()), () => '5×'));
await click('#pause');
show('paused', await eventually(time, t => assert.deepEqual(t.disabled, [true, true, true])));
await click('#pause');

// The contacts list: empty while nothing is heard, then rows to select.
await beginPatrol(page, url, 'survey');
const contacts = () => page.evaluate(`({count: document.getElementById('contacts-count').textContent, rows: document.querySelectorAll('#contacts .contact-row').length,
  empty: !!document.querySelector('#contacts .empty-contacts'), active: document.querySelectorAll('#contacts .contact-row.active').length, hint: document.getElementById('weapon-hint').textContent})`);
show('contacts at the start', await eventually(contacts, c => assert.deepEqual([c.count, c.rows, c.empty], ['00', 0, true])));
await click('.time-controls [data-time="20"]');
await page.until(`document.querySelectorAll('#contacts .contact-row').length > 0`, 180000);
await click('#contacts .contact-row');
show('after selecting a contact', await eventually(contacts, c => assert.ok(!c.empty && c.active === 1 && c.hint !== 'Select a contact to set firing bearing.')));

// The patrol report: a patrol ended early at the pickup, resumed from its
// scenario save. The save is set from a blank page on the site's origin, not the
// game, so the game cannot save its own patrol over it.
const pickup = readFileSync(new URL('../tests/saves/recon-at-pickup.json', import.meta.url), 'utf8').trim();
await page.setStorage(site, {'quiet-depths-v1': pickup});
await page.load(url);
await page.until(`document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')`);
await click('#resume');
await page.until(`document.getElementById('end-mission-dialog').open`, 60000);
await click('#end-mission-confirm');
await page.until(`document.getElementById('result-dialog').open`, 60000);
const report = show('patrol report', await page.evaluate(`({title: document.getElementById('result-title').textContent, body: document.getElementById('result-body').textContent,
  captain: document.getElementById('result-captain').textContent, stats: [...document.querySelectorAll('#result-stats span')].map(s => s.innerText.replace(/\\s+/g, ' ')),
  stamp: document.getElementById('discipline-stamp').hidden, focused: document.activeElement?.className})`));
assert.deepEqual([report.title, report.body], ['Home, empty-handed.', 'You ended the patrol at extraction before any part of the objective was met. The crew is safe.']);
assert.match(report.captain, /^Captain /);
assert.deepEqual(report.stats.map(s => s.split(' ')[0]), ['PATROL', 'HULL', 'PHOTOS', 'SUNK']);
assert.ok(report.stamp && report.focused === 'report-heading', 'no finding, and the report has focus as the dialog opens');
await click('#another-patrol');
await page.until(`!document.getElementById('result-dialog').open && document.getElementById('briefing').open`);

// The phone layout: the gun station's contacts drawer shows the deck gun, not torpedo control's heading and tubes.
await page.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true});
await beginPatrol(page, url, 'wolf-in-the-henhouse');
const phone = show('phone gun station', await page.evaluate(`(() => {
  document.body.dataset.station = 'gun'; document.body.dataset.drawer = 'contacts';
  const display = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).display : 'missing'; };
  return {heading: display('.torpedo-control>.section-heading'), tubes: display('.torpedo-control>.tubes'), gun: display('.gun-control')};
})()`));
assert.deepEqual(phone, {heading: 'none', tubes: 'none', gun: 'block'});
// The phone's vital figures, worded by the page.
show('phone vitals', await eventually(() => page.evaluate(`[...document.querySelectorAll('#mobile-vitals > *')].map(e => e.textContent)`), vitals => {
  assert.deepEqual(vitals.slice(0, 3).map(t => t.split(' ')[0]), ['H', 'Bat', 'O₂']);
  assert.match(vitals[3], /^Keel \d+m$/);
}));
// The watch strip: the ship's date and time, the patrol's elapsed time, which runs, and the depth limit.
const watch = () => page.evaluate(`({shown: getComputedStyle(document.querySelector('.watch-strip')).display, time: document.getElementById('watch-time').textContent,
  elapsed: document.getElementById('watch-elapsed').textContent, limit: document.getElementById('watch-limit').textContent})`);
const watched = show('watch strip', await eventually(watch, w => {
  assert.equal(w.shown, 'flex');
  assert.match(w.time, /^\d{1,2} [A-Z]{3} \d{4} \d{4}Z$/);
  assert.match(w.elapsed, /^\d{2,}:\d{2}$/);
  assert.match(w.limit, /^\d+ m$/);
}));
await page.until(`document.getElementById('watch-elapsed').textContent !== ${JSON.stringify(watched.elapsed)}`);
// The fixed helm: its figures, a step held, the speed lever and the order sheet.
const helm = () => page.evaluate(`({actual: document.getElementById('mobile-heading-actual').textContent, heading: document.getElementById('mobile-heading-requested').textContent,
  speed: document.getElementById('mobile-speed-requested').textContent, held: !!document.querySelector('#mobile-fixed-helm [data-key].held')})`);
const steady = show('phone helm', await eventually(helm, h => { assert.match(h.actual, /^\d{3}°$/); assert.match(h.speed, /^THR -?\d+%$/); }));
const portStep = await page.evaluate(`(() => { const r = document.querySelector('#mobile-fixed-helm [data-key="KeyA"]').getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
await page.send('Input.dispatchMouseEvent', {type: 'mousePressed', ...portStep, button: 'left', clickCount: 1});
show('holding PORT', await eventually(helm, h => { assert.ok(h.held, 'the step shows held while pressed'); assert.notEqual(h.heading, steady.heading, 'holding PORT turns the requested heading'); }));
await page.send('Input.dispatchMouseEvent', {type: 'mouseReleased', ...portStep, button: 'left', clickCount: 1});
const turned = show('after PORT', await eventually(helm, h => assert.ok(!h.held, 'the step shows held only while pressed')));
await page.evaluate(`(() => { const s = document.getElementById('mobile-speed'); s.value = '10'; s.dispatchEvent(new Event('input', {bubbles: true})); })()`);
show('after the lever', await eventually(helm, h => assert.notEqual(h.speed, turned.speed, 'the lever sets the throttle')));
await click('#mobile-fixed-helm [data-order="depth"]');
await eventually(() => page.evaluate(`!document.getElementById('order-sheet').classList.contains('hidden') && document.getElementById('order-title').textContent`), title => assert.equal(title, 'SUB DEPTH ORDER'));
await click('#close-order');
await eventually(() => page.evaluate(`document.getElementById('order-sheet').classList.contains('hidden')`), hidden => assert.equal(hidden, true));
// The drawers' tabs and the sub drawer's actions, and the phone's time rate.
const drawerState = () => page.evaluate(`({drawer: document.body.dataset.drawer ?? null, expanded: [...document.querySelectorAll('[data-panel]')].filter(b => b.getAttribute('aria-expanded') === 'true').map(b => b.dataset.panel),
  backdrop: !document.getElementById('drawer-backdrop').classList.contains('hidden')})`);
await click('[data-panel="mission"]');
show('mission tab', await eventually(drawerState, d => assert.deepEqual(d, {drawer: 'mission', expanded: ['mission'], backdrop: true})));
await click('[data-panel="mission"]');
show('mission tab again', await eventually(drawerState, d => assert.deepEqual(d, {drawer: null, expanded: [], backdrop: false})));
await click('[data-panel="boat"]');
const boat = () => page.evaluate(`({engine: document.getElementById('mobile-engine').textContent, silent: document.getElementById('mobile-silent').classList.contains('active'),
  shown: getComputedStyle(document.querySelector('.mobile-boat-actions')).display, diesel: document.querySelector('.mobile-boat-actions .diesel-routing').hidden,
  modes: document.querySelectorAll('#mobile-diesel-mode option').length})`);
const atStart = show('sub drawer', await eventually(boat, b => assert.ok(b.shown === 'grid' && b.modes >= 2, 'the sub drawer shows its actions')));
await click('#mobile-silent');
show('after SILENT', await eventually(boat, b => assert.equal(b.silent, !atStart.silent, 'rigging for silent running toggles')));
await click('#mobile-stop');
show('after SUB STOP', await eventually(helm, h => assert.equal(h.speed, 'THR 0%')));
await click('#mobile-engine');
show('after the engine', await eventually(boat, b => {
  assert.notEqual(b.engine, atStart.engine, 'the engine changes');
  assert.ok(b.engine === 'DIESEL' ? !b.diesel : b.diesel, 'the diesel routing shows only on diesel');
}));
await click('[data-panel="boat"]');
// The phone's rate steps 1×, 5×, 20× and back to 1×: each step must be seen.
const NEXT = {'1×': '5×', '5×': '20×', '20×': '1×'}, steps = new Set();
for (let k = 0; k < 12 && steps.size < 3; k++) {
  const {before, after} = await pressFor('phone rate', () => click('#mobile-time'), () => page.evaluate(`document.getElementById('mobile-time').textContent`), rate => NEXT[rate]);
  steps.add(`${before}→${after}`);
}
assert.deepEqual(show('phone rate steps', [...steps].sort()), ['1×→5×', '20×→1×', '5×→20×']);
// The notices' page-through button shows exactly while they overflow, and pages them.
const ticker = show('phone notices', await eventually(() => page.evaluate(`(() => { const t = document.getElementById('status-ticker'), i = document.getElementById('ticker-items'), n = document.getElementById('ticker-next');
  return {hidden: t.hidden, overflows: i.scrollWidth > t.clientWidth, next: !n.hidden}; })()`), t => assert.equal(t.next, !t.hidden && t.overflows, 'the button shows only while the notices overflow')));
if (ticker.next) {
  await click('#ticker-next');
  await page.until(`document.getElementById('ticker-items').scrollLeft > 0`);
}

console.log('console:', heardSince(page.heard));
const noisy = page.heard.length > 0;
await page.close();
process.exit(noisy ? 1 : 0);
