// Works the interface panels that moved to Elm in a real browser and checks
// what a player would see: the deck gun and noisemaker, the toast's timing,
// the contacts list, the header over the view and the line under it at every station, the time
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
// Two tests prove the toast, so no step waits out its 4.5 s: that it shows up, at its real
// display time, the check moving on the moment it is drawn; and that it goes away, on the survey
// patrol's page, whose toasts show for QUICK_TOAST_MS (set by ?toast-ms=). tests/alerts.test.mjs
// pins the real time.
const QUICK_TOAST_MS = 100, QUICK_TOAST_GAP = 90;
const url = site + query, quickToasts = (() => { const u = new URL(url); u.searchParams.set('toast-ms', String(QUICK_TOAST_MS)); return u.href; })(), page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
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
// The toast shows up. At its real display time (4.5 s) a frame always falls while it is up, even
// on a busy machine, where the checks' browser draws a frame only every 130 to 470 ms (measured
// with scripts/frame-gap-probe.mjs, 2026-11-29); a toast shorter than a frame could come and go
// unseen. The page clicks the noisemaker and answers the moment its toast is drawn shown; at
// this point (1×, no drone, no route) the game raises no toast of its own. The 15 s bound is
// reached only by a toast that never shows.
const noisemakerToast = show('noisemaker toast', await page.evaluate(`new Promise(done => {
  const toast = document.getElementById('toast'), words = 'Noisemaker deployed. Turn away and go quiet.', since = performance.now();
  new MutationObserver((_, watch) => {
    if (toast.classList.contains('show') && toast.textContent === words) { watch.disconnect(); done({shown: true, afterMs: Math.round(performance.now() - since)}); }
  }).observe(toast, {attributes: true, childList: true, characterData: true, subtree: true});
  setTimeout(() => done({shown: false}), 15000);
  document.getElementById('decoy').click();
})`));
assert.equal(noisemakerToast.shown, true, 'the noisemaker\'s toast showed');
show('after a noisemaker', await eventually(gun, g => assert.equal(g.decoys, '2 LEFT')));
await click('#decoy');
await eventually(gun, g => assert.equal(g.decoys, '1 LEFT'));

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

// The survey patrol's page shows its toasts for QUICK_TOAST_MS.
await beginPatrol(page, quickToasts, 'survey');

// The toast goes away. Two waypoints are plotted on the chart QUICK_TOAST_GAP apart, from inside
// the page, away from the boat so neither is reached; the page's pointer handler raises each
// one's toast at once. The second plot's timer is set before the first plot, so the newer toast
// always arrives while the older one is up. Rather than look at a fixed time (a busy machine may
// not have drawn a frame by then), each look is at the first frame drawn after a toast's time is
// up: a probe set after that toast's timer waits QUICK_TOAST_MS, then a frame, in which Elm draws
// before the probe reads it. So, whatever the load:
// - every toast drawn is gone, or replaced by a newer one, at the first frame after its time;
// - the newer toast is still up at the first frame after the older one's time, when that frame
//   comes before the newer one's time can be up (the log says whether it did);
// - nothing hides the toast from the first plot until the newer toast's time is up (the 1 ms
//   allows for the page clock's resolution).
// Each toast carries its number (data-seq), so two of the same words are told apart. At the
// patrol's start (1×, no drone, no route) the game raises no toast of its own, and one it
// raised would be judged by the same rules. The trial gives up after 15 s, which only a broken
// toast reaches.
const stationBefore = await page.evaluate(`document.getElementById('viewport').dataset.station`);
await click('[data-view="chart"]');
await page.until(`document.getElementById('viewport').dataset.station === 'chart'`);
const trial = show('toast goes away (ms from the first plot)', await page.evaluate(`new Promise(done => {
  const D = ${QUICK_TOAST_MS}, toast = document.getElementById('toast'), vp = document.getElementById('viewport'), box = vp.getBoundingClientRect();
  const drawn = () => ({t: performance.now(), seq: Number(toast.dataset.seq), shown: toast.classList.contains('show')});
  const seen = [], probes = [], probed = new Set(), times = {};
  const plot = () => { for (const type of ['pointerdown', 'pointerup']) vp.dispatchEvent(new PointerEvent(type, {pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0,
    buttons: type === 'pointerdown' ? 1 : 0, clientX: box.x + box.width * .8, clientY: box.y + box.height * .3, bubbles: true, cancelable: true})); };
  const report = timedOut => ({timedOut, first: 0, second: times.second - times.first, seen: seen.map(e => ({...e, t: Math.round((e.t - times.first) * 10) / 10})), probes,
    afterOlder: times.afterOlder && {...times.afterOlder, t: Math.round((times.afterOlder.t - times.first) * 10) / 10}});
  const finish = () => {
    const sinceSecond = seen.some(e => e.t >= times.second && probed.has(e.seq));
    if (times.second !== undefined && times.afterOlder && sinceSecond && seen.every(e => probed.has(e.seq))) done(report(false));
  };
  new MutationObserver(() => {
    const now = drawn(), last = seen.at(-1);
    if (last && last.seq === now.seq && last.shown === now.shown) return;
    seen.push(now);
    if (!seen.slice(0, -1).some(e => e.seq === now.seq)) setTimeout(() => requestAnimationFrame(() => {
      const then = drawn(); probes.push({seq: now.seq, shown: then.shown, seqNow: then.seq}); probed.add(now.seq); finish();
    }), D);
  }).observe(toast, {attributes: true, attributeFilter: ['class', 'data-seq']});
  setTimeout(() => done(report(true)), 15000);
  setTimeout(() => { times.second = performance.now(); plot(); }, ${QUICK_TOAST_GAP});
  times.first = performance.now(); plot();
  setTimeout(() => requestAnimationFrame(() => { times.afterOlder = drawn(); finish(); }), D);
})`));
assert.equal(trial.timedOut, false, 'the trial finished: every toast drawn was probed');
for (const p of trial.probes) assert.ok(!p.shown || p.seqNow > p.seq, `toast ${p.seq} was gone at the first frame after its ${QUICK_TOAST_MS} ms, or a newer one replaced it`);
const olderTimeSeen = trial.afterOlder.t < trial.second + QUICK_TOAST_MS;
if (olderTimeSeen) assert.equal(trial.afterOlder.shown, true, 'the newer toast was still up after the older one\'s time was up');
show('a frame fell after the older toast\'s time and before the newer one\'s, and showed the toast', olderTimeSeen);
const early = trial.seen.find(e => !e.shown && e.t > 0 && e.t < trial.second + QUICK_TOAST_MS - 1);
assert.equal(early, undefined, `nothing hid the toast from the first plot until the newer toast's ${QUICK_TOAST_MS} ms were up`);
// The route cleared again, so the patrol below runs as before: the clear's words are drawn.
const cleared = await page.evaluate(`new Promise(done => {
  const toast = document.getElementById('toast');
  new MutationObserver((_, watch) => { if (toast.textContent === 'Waypoint cleared. Holding ordered heading.') { watch.disconnect(); done(true); } })
    .observe(toast, {attributes: true, childList: true, characterData: true, subtree: true});
  setTimeout(() => done(false), 15000);
  document.getElementById('clear-route').click();
})`);
assert.equal(cleared, true, 'the route was cleared');
await click(`[data-view="${stationBefore}"]`);
await page.until(`document.getElementById('viewport').dataset.station === ${JSON.stringify(stationBefore)}`);

// The contacts list: empty while nothing is heard, then rows to select.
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
