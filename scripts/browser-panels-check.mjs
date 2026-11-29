// Works the interface panels that moved to Elm in a real browser and checks
// what a player would see: the deck gun and noisemaker, the contacts list,
// the header over the view and the line under it at every station, the time
// controls, and the phone layout's gun station. Prints each reading and
// exits nonzero on the first that is wrong or if the console was not quiet.
//   node scripts/browser-panels-check.mjs CDP_URL SITE_URL [QUERY]
// See scripts/cdp.mjs for starting the browser and serving the site.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openPage, beginPatrol, pause, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-panels-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});

// The deck gun and noisemaker, surfaced in the convoy defense.
await beginPatrol(page, url, 'wolf-in-the-henhouse');
await pause(1500);
const gun = () => page.evaluate(`({ammo: document.getElementById('gun-ammo').textContent, decoys: document.getElementById('decoy-count').textContent,
  targets: [...document.querySelectorAll('#gun-target option')].map(o => o.textContent), station: document.body.dataset.station})`);
const armed = show('deck gun panel', await gun());
assert.deepEqual([armed.ammo, armed.decoys, armed.targets[0]], ['240', '3 LEFT', 'MANUAL AIM']);
await page.evaluate(`document.getElementById('decoy').click()`);
await pause(600);
assert.equal(show('after a noisemaker', await gun()).decoys, '2 LEFT');
assert.equal(await page.evaluate(`document.getElementById('toast').textContent`), 'Noisemaker deployed. Turn away and go quiet.');
// The toast hides 4.5 s after it shows, but a newer one outlasts the older one's timer.
const toastShown = () => page.evaluate(`document.getElementById('toast').classList.contains('show')`);
assert.equal(await toastShown(), true, 'the noisemaker\'s toast shows');
await pause(2500);
await page.evaluate(`document.getElementById('decoy').click()`);
const second = await page.evaluate(`document.getElementById('toast').textContent`);
await pause(2500);
assert.equal(show('a newer toast past the first one\'s 4.5 s', await toastShown()), true, second);
await pause(2500);
assert.equal(show('the newer toast after its own 4.5 s', await toastShown()), false);
// The red beacon, the patrol notices and the orbit camera's pressure alarm.
const alerts = show('alerts', await page.evaluate(`(() => { const b = document.getElementById('red-beacon'), t = document.getElementById('status-ticker'), p = document.getElementById('pressure-warning');
  return {beacon: b.getAttribute('aria-label'), lit: b.classList.contains('lit'), role: b.getAttribute('role'), lens: !!b.querySelector('.beacon-lens'),
    tickerHidden: t.hidden, notices: t.querySelectorAll('#ticker-items span').length, pressureHidden: p.hidden, pressureInViewport: p.parentElement.id === 'viewport'}; })()`));
assert.ok(['Red alert off', 'Red alert', 'Red alert · Critical battery'].includes(alerts.beacon) && alerts.lit === (alerts.beacon !== 'Red alert off') && alerts.role === 'img' && alerts.lens);
assert.equal(alerts.tickerHidden, alerts.notices === 0, 'the notices hide when there are none');
assert.ok(alerts.pressureHidden && alerts.pressureInViewport, 'the pressure alarm stays hidden off the orbit camera, a child of the view');
await page.evaluate(`document.getElementById('open-gun').click()`);
await pause(600);
assert.equal(show('after opening the sight', await gun()).station, 'gun');

// The header and the line under the view at every station.
const header = () => page.evaluate(`(() => { const t = id => document.getElementById(id), shown = e => !!e && !e.hidden && !e.classList.contains('hidden');
  return {label: t('view-label').textContent, subtitle: t('view-subtitle').textContent, tag: t('view-tag').textContent, lamp: shown(t('lamp-copy')),
    bow: shown(t('bow-readout')), compass: shown(t('compass')) && shown(t('look-heading')), hint: t('view-hint').textContent, range: t('view-range').textContent}; })()`);
const seen = {};
for (const station of ['scope', 'sonar', 'chart', 'drone', 'tower', 'gun', 'photos']) {
  await page.evaluate(`document.querySelector('[data-view="${station}"]').click()`);
  await pause(400);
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
await page.evaluate(`document.querySelector('.time-controls [data-time="5"]').click()`);
await pause(300);
assert.deepEqual(show('after 5x', await time()).active, ['5×']);
await page.evaluate(`document.getElementById('pause').click()`);
await pause(300);
assert.deepEqual(show('paused', await time()).disabled, [true, true, true]);
await page.evaluate(`document.getElementById('pause').click()`);

// The contacts list: empty while nothing is heard, then rows to select.
await beginPatrol(page, url, 'survey');
const contacts = () => page.evaluate(`({count: document.getElementById('contacts-count').textContent, rows: document.querySelectorAll('#contacts .contact-row').length,
  empty: !!document.querySelector('#contacts .empty-contacts'), active: document.querySelectorAll('#contacts .contact-row.active').length, hint: document.getElementById('weapon-hint').textContent})`);
const quiet = show('contacts at the start', await contacts());
assert.deepEqual([quiet.count, quiet.rows, quiet.empty], ['00', 0, true]);
await page.evaluate(`document.querySelector('.time-controls [data-time="20"]').click()`);
await page.until(`document.querySelectorAll('#contacts .contact-row').length > 0`, 90000);
await page.evaluate(`document.querySelector('#contacts .contact-row').click()`);
await pause(400);
const chosen = show('after selecting a contact', await contacts());
assert.ok(!chosen.empty && chosen.active === 1 && chosen.hint !== 'Select a contact to set firing bearing.');

// The patrol report: a patrol ended early at the pickup, resumed from its
// scenario save. The save is set from a page of the site that is not the
// game, so the game cannot save its own patrol over it.
const pickup = readFileSync(new URL('../tests/saves/recon-at-pickup.json', import.meta.url), 'utf8').trim();
await page.load(site + 'build-provenance.json');
await page.evaluate(`localStorage.clear(); localStorage.setItem('quiet-depths-v1', ${JSON.stringify(pickup)})`);
await page.load(url);
await page.until(`document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')`);
await page.evaluate(`document.getElementById('resume').click()`);
await page.until(`document.getElementById('end-mission-dialog').open`, 20000);
await page.evaluate(`document.getElementById('end-mission-confirm').click()`);
await page.until(`document.getElementById('result-dialog').open`, 10000);
const report = show('patrol report', await page.evaluate(`({title: document.getElementById('result-title').textContent, body: document.getElementById('result-body').textContent,
  captain: document.getElementById('result-captain').textContent, stats: [...document.querySelectorAll('#result-stats span')].map(s => s.innerText.replace(/\\s+/g, ' ')),
  stamp: document.getElementById('discipline-stamp').hidden, focused: document.activeElement?.className})`));
assert.deepEqual([report.title, report.body], ['Home, empty-handed.', 'You ended the patrol at extraction before any part of the objective was met. The crew is safe.']);
assert.match(report.captain, /^Captain /);
assert.deepEqual(report.stats.map(s => s.split(' ')[0]), ['PATROL', 'HULL', 'PHOTOS', 'SUNK']);
assert.ok(report.stamp && report.focused === 'report-heading', 'no finding, and the report has focus as the dialog opens');
await page.evaluate(`document.getElementById('another-patrol').click()`);
await page.until(`!document.getElementById('result-dialog').open && document.getElementById('briefing').open`, 5000);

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
const vitals = show('phone vitals', await page.evaluate(`[...document.querySelectorAll('#mobile-vitals > *')].map(e => e.textContent)`));
assert.deepEqual(vitals.slice(0, 3).map(t => t.split(' ')[0]), ['H', 'Bat', 'O₂']);
assert.match(vitals[3], /^Keel \d+m$/);
// The watch strip: the ship's date and time, the patrol's elapsed time, which runs, and the depth limit.
const watch = () => page.evaluate(`({shown: getComputedStyle(document.querySelector('.watch-strip')).display, time: document.getElementById('watch-time').textContent,
  elapsed: document.getElementById('watch-elapsed').textContent, limit: document.getElementById('watch-limit').textContent})`);
const watched = show('watch strip', await watch());
assert.equal(watched.shown, 'flex');
assert.match(watched.time, /^\d{1,2} [A-Z]{3} \d{4} \d{4}Z$/);
assert.match(watched.elapsed, /^\d{2,}:\d{2}$/);
assert.match(watched.limit, /^\d+ m$/);
await page.until(`document.getElementById('watch-elapsed').textContent !== ${JSON.stringify(watched.elapsed)}`, 5000);
// The fixed helm: its figures, a step held, the speed lever and the order sheet.
const helm = () => page.evaluate(`({actual: document.getElementById('mobile-heading-actual').textContent, heading: document.getElementById('mobile-heading-requested').textContent,
  speed: document.getElementById('mobile-speed-requested').textContent, held: !!document.querySelector('#mobile-fixed-helm [data-key].held')})`);
const steady = show('phone helm', await helm());
assert.match(steady.actual, /^\d{3}°$/);
assert.match(steady.speed, /^THR -?\d+%$/);
const portStep = await page.evaluate(`(() => { const r = document.querySelector('#mobile-fixed-helm [data-key="KeyA"]').getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
await page.send('Input.dispatchMouseEvent', {type: 'mousePressed', ...portStep, button: 'left', clickCount: 1});
await pause(500);
const holding = show('holding PORT', await helm());
await pause(400);
await page.send('Input.dispatchMouseEvent', {type: 'mouseReleased', ...portStep, button: 'left', clickCount: 1});
await pause(400);
const turned = show('after PORT', await helm());
assert.ok(holding.held && !turned.held, 'the step shows held only while pressed');
assert.notEqual(turned.heading, steady.heading, 'holding PORT turns the requested heading');
await page.evaluate(`(() => { const s = document.getElementById('mobile-speed'); s.value = '10'; s.dispatchEvent(new Event('input', {bubbles: true})); })()`);
await pause(400);
assert.notEqual(show('after the lever', await helm()).speed, turned.speed, 'the lever sets the throttle');
await page.evaluate(`document.querySelector('#mobile-fixed-helm [data-order="depth"]').click()`);
await pause(400);
assert.equal(await page.evaluate(`!document.getElementById('order-sheet').classList.contains('hidden') && document.getElementById('order-title').textContent`), 'SUB DEPTH ORDER');
await page.evaluate(`document.getElementById('close-order').click()`);
// The drawers' tabs and the sub drawer's actions, and the phone's time rate.
const drawerState = () => page.evaluate(`({drawer: document.body.dataset.drawer ?? null, expanded: [...document.querySelectorAll('[data-panel]')].filter(b => b.getAttribute('aria-expanded') === 'true').map(b => b.dataset.panel),
  backdrop: !document.getElementById('drawer-backdrop').classList.contains('hidden')})`);
await page.evaluate(`document.querySelector('[data-panel="mission"]').click()`);
await pause(300);
assert.deepEqual(show('mission tab', await drawerState()), {drawer: 'mission', expanded: ['mission'], backdrop: true});
await page.evaluate(`document.querySelector('[data-panel="mission"]').click()`);
await pause(300);
assert.deepEqual(show('mission tab again', await drawerState()), {drawer: null, expanded: [], backdrop: false});
await page.evaluate(`document.querySelector('[data-panel="boat"]').click()`);
await pause(300);
const boat = () => page.evaluate(`({engine: document.getElementById('mobile-engine').textContent, silent: document.getElementById('mobile-silent').classList.contains('active'),
  shown: getComputedStyle(document.querySelector('.mobile-boat-actions')).display, diesel: document.querySelector('.mobile-boat-actions .diesel-routing').hidden,
  modes: document.querySelectorAll('#mobile-diesel-mode option').length})`);
const atStart = show('sub drawer', await boat());
assert.ok(atStart.shown === 'grid' && atStart.modes >= 2, 'the sub drawer shows its actions');
await page.evaluate(`document.getElementById('mobile-silent').click()`);
await pause(300);
assert.equal(show('after SILENT', await boat()).silent, !atStart.silent, 'rigging for silent running toggles');
await page.evaluate(`document.getElementById('mobile-stop').click()`);
await pause(300);
assert.equal(show('after SUB STOP', await helm()).speed, 'THR 0%');
await page.evaluate(`document.getElementById('mobile-engine').click()`);
await pause(300);
const engine = show('after the engine', await boat());
assert.ok(engine.engine === 'DIESEL' ? !engine.diesel : engine.diesel, 'the diesel routing shows only on diesel');
await page.evaluate(`document.querySelector('[data-panel="boat"]').click()`);
const rates = [];
for (let k = 0; k < 3; k++) { await page.evaluate(`document.getElementById('mobile-time').click()`); await pause(250); rates.push(await page.evaluate(`document.getElementById('mobile-time').textContent`)); }
assert.deepEqual(show('phone rates', rates), ['5×', '20×', '1×']);
// The notices' page-through button shows exactly while they overflow, and pages them.
await pause(1500);
const ticker = show('phone notices', await page.evaluate(`(() => { const t = document.getElementById('status-ticker'), i = document.getElementById('ticker-items'), n = document.getElementById('ticker-next');
  return {hidden: t.hidden, overflows: i.scrollWidth > t.clientWidth, next: !n.hidden}; })()`));
assert.equal(ticker.next, !ticker.hidden && ticker.overflows, 'the button shows only while the notices overflow');
if (ticker.next) {
  await page.evaluate(`document.getElementById('ticker-next').click()`);
  await pause(400);
  assert.ok(await page.evaluate(`document.getElementById('ticker-items').scrollLeft > 0`), 'the button pages the notices');
}

console.log('console:', heardSince(page.heard));
const noisy = page.heard.length > 0;
await page.close();
process.exit(noisy ? 1 : 0);
