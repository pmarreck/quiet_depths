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
// Two tests prove the toast in the page, so no step waits out its 4.5 s: that it shows up, at its
// real display time, the check moving on the moment it is drawn; and that it goes away, on the
// survey patrol's page, whose toasts show for QUICK_TOAST_MS (set by ?toast-ms=).
// tests/toast-timing.test.mjs proves its timing to the millisecond under a fake clock, an older
// toast's timer leaving a newer one up among it: a window shorter than a busy browser's frames,
// which a page can catch only when a frame happens to fall in it.
const QUICK_TOAST_MS = 100;
// Every page here offers the test clock (?test-clock), held for the presses that need no time
// to pass, so the game cannot drop time compression underneath one (tests/test-clock.test.mjs).
const url = (() => { const u = new URL(site + query); u.searchParams.set('test-clock', ''); return u.href; })(), quickToasts = (() => { const u = new URL(url); u.searchParams.set('toast-ms', String(QUICK_TOAST_MS)); return u.href; })(), page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
// Holds the patrol's clock still around presses that need no time to pass, and checks it held.
async function withClockHeld(work) {
  const heldAt = await page.evaluate('window.quietDepthsTestClock.hold()');
  const result = await work();
  assert.equal(await page.evaluate('window.quietDepthsTestClock.release()'), heldAt, 'the patrol\'s clock held still');
  return result;
}
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});

// The deck gun and noisemaker, surfaced in the convoy defense.
await beginPatrol(page, url, 'wolf-in-the-henhouse');
const gun = () => page.evaluate(`({ammo: document.getElementById('gun-ammo').textContent, decoys: document.getElementById('decoy-count').textContent,
  targets: [...document.querySelectorAll('#gun-target option')].map(o => o.textContent), station: document.body.dataset.station,
  toast: document.getElementById('toast').textContent, toastShown: document.getElementById('toast').classList.contains('show')})`);
show('deck gun panel', await eventually(gun, g => assert.deepEqual([g.ammo, g.decoys, g.targets[0]], ['240', '3 LEFT', 'MANUAL AIM'])));
await page.until("!document.getElementById('decoy').disabled && !document.querySelector('dialog[open]')");
const countermeasures = await page.evaluate(`(() => {
  const button = document.getElementById('decoy'), section = button.closest('.countermeasures');
  return {label: section?.getAttribute('aria-label'), height: button.getBoundingClientRect().height,
    belowTorpedoes: !!(document.querySelector('.torpedo-control').compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)};
})()`);
assert.equal(countermeasures.label, 'Countermeasures');
assert.ok(countermeasures.height >= 44 && countermeasures.belowTorpedoes);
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
  const decoy = document.getElementById('decoy');
  if (decoy.disabled || document.querySelector('dialog[open]')) { done({shown: false, blocked: true}); return; }
  decoy.click();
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
  assert.equal(await page.evaluate("getComputedStyle(document.getElementById('chart-relief')).display !== 'none'"), station === 'chart');
  if (station === 'chart') await withClockHeld(async () => {
    const copy = await page.evaluate(`new Promise(done => {
      const terrain = document.getElementById('chart-relief'), tactical = document.getElementById('tactical');
      const before = Array.from(terrain.children), ctx = tactical.getContext('2d'), drawImage = ctx.drawImage;
      let copies = 0;
      ctx.drawImage = function(...args) { copies++; return drawImage.apply(this,args); };
      requestAnimationFrame(() => requestAnimationFrame(() => {
        delete ctx.drawImage;
        done({tiles: before.length, same: before.length === terrain.children.length && before.every((tile,i) => tile === terrain.children[i]), copies});
      }));
    })`);
    assert.ok(copy.tiles > 0 && copy.same, 'the stationary chart keeps its terrain tiles attached');
    assert.equal(copy.copies, 0, 'the tactical overlay does not copy the terrain');
    assert.equal(await page.evaluate(`(async () => {
      const {rasterTile,tileSize}=await import('./chart-tile-pixels.js');
      const tile={column:-4,row:-3,scale:.0625,seed:1972};
      const expected=new Uint8ClampedArray(tileSize*tileSize*4);
      rasterTile(tile,expected);
      const worker=new Worker('./chart-tile-worker.js',{type:'module'});
      try {
        return await new Promise((done,fail)=>{
          worker.onerror=event=>fail(new Error(event.message));
          worker.onmessage=({data})=>{
            if(data===null)worker.postMessage(tile);
            else done(data instanceof Uint8ClampedArray && data.length===expected.length && data.every((byte,i)=>byte===expected[i]));
          };
        });
      } finally {worker.terminate();}
    })()`), true, 'the live chart worker returns the same tile bytes');
  });
}
assert.equal(seen.scope.label, 'OPTICAL OBSERVATION');
assert.ok(seen.scope.bow && seen.scope.compass, 'the scope shows its bow readout and compass');
assert.ok(!seen.sonar.bow && !seen.sonar.compass && !seen.chart.compass, 'only optical views show the compass');
assert.match(seen.tower.subtitle, /^BINOCULARS · /);
assert.equal(seen.chart.range, 'ZOOM 1.0×');

// The time controls, then pausing.
const time = () => page.evaluate(`({active: [...document.querySelectorAll('.time-controls [data-time].active')].map(b => b.textContent),
  disabled: [...document.querySelectorAll('.time-controls [data-time]')].map(b => b.disabled), save: document.getElementById('save-status').textContent})`);
await withClockHeld(async () => {
  await click('.time-controls [data-time="5"]');
  show('after 5x', await eventually(time, t => assert.equal(t.active.join(), '5×')));
});
await click('#pause');
show('paused', await eventually(time, t => assert.deepEqual(t.disabled, [true, true, true])));
await click('#pause');

// Exercise storage error paths after the independent gun, toast and time controls.
const saveStatus = () => page.evaluate("document.getElementById('save-status').textContent");
const chooseWithStorageFailure = key => page.evaluate(`(() => {
  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function (name, value) {
    if (name === ${JSON.stringify(key)}) throw new DOMException('Simulated quota error', 'QuotaExceededError');
    original.call(this, name, value);
  };
  try { document.getElementById('choose-mission').click(); }
  finally { Storage.prototype.setItem = original; }
})()`);
const closeBriefing = () => page.evaluate(`new Promise(resolve => {
  const briefing = document.getElementById('briefing');
  briefing.addEventListener('close', () => resolve(true), {once:true});
  document.getElementById('close-briefing').click();
})`);
await chooseWithStorageFailure('quiet-depths-photos-v1');
show('photo quota feedback', await eventually(saveStatus, status => assert.equal(status, 'Photos could not be saved.')));
await closeBriefing();
await chooseWithStorageFailure('quiet-depths-v1');
show('patrol quota feedback', await eventually(saveStatus, status => assert.equal(status, 'Patrol progress could not be saved.')));
assert.equal(await eventually(() => page.evaluate("document.getElementById('toast').textContent"), text => assert.equal(text, 'Patrol progress could not be saved.')), 'Patrol progress could not be saved.');
await closeBriefing();
await click('#choose-mission');
show('autosave recovered', await eventually(saveStatus, status => assert.equal(status, 'LOCAL AUTOSAVE')));
await closeBriefing();

// The survey patrol's page shows its toasts for QUICK_TOAST_MS.
await beginPatrol(page, quickToasts, 'survey');

// The toast goes away. A waypoint is plotted on the chart from inside the page, away from the boat
// so it is not reached; the page's pointer handler raises its toast at once. Rather than look at a
// fixed time (a busy machine may not have drawn a frame by then), the look is at the first frame
// drawn after the toast's time is up: a probe set once the toast's number (data-seq) is drawn,
// after its timer, waits QUICK_TOAST_MS, then a frame, in which Elm draws before the probe reads
// it. So, whatever the load, the toast is gone at that frame, or a newer one replaced it. The
// probe starts on the number, not on the toast drawn shown: under load a frame may not fall in
// its 100 ms, and Elm then draws the new number with the toast already hidden (the shows-up test
// above proves a toast is drawn shown). At the patrol's start (1×, no drone, no route) the game
// raises no toast of its own, and every toast drawn is probed by the same rule. The trial gives
// up after 15 s, reached only when no toast reaches the page.
const stationBefore = await page.evaluate(`document.getElementById('viewport').dataset.station`);
await click('[data-view="chart"]');
await page.until(`document.getElementById('viewport').dataset.station === 'chart'`);
const trial = show('toast goes away', await page.evaluate(`new Promise(done => {
  const D = ${QUICK_TOAST_MS}, toast = document.getElementById('toast'), vp = document.getElementById('viewport'), box = vp.getBoundingClientRect();
  const drawn = () => ({seq: Number(toast.dataset.seq), shown: toast.classList.contains('show'), text: toast.textContent});
  const before = drawn().seq, probes = [], waiting = new Set();
  new MutationObserver(() => {
    const now = drawn();
    if (now.seq <= before || waiting.has(now.seq) || probes.some(p => p.seq === now.seq)) return;
    waiting.add(now.seq);
    setTimeout(() => requestAnimationFrame(() => {
      const then = drawn(); waiting.delete(now.seq); probes.push({seq: now.seq, text: now.text, drawnShown: now.shown, shownAfter: then.shown, seqAfter: then.seq});
      if (!waiting.size) done({timedOut: false, probes});
    }), D);
  }).observe(toast, {attributes: true, attributeFilter: ['class', 'data-seq']});
  setTimeout(() => done({timedOut: true, probes}), 15000);
  for (const type of ['pointerdown', 'pointerup']) vp.dispatchEvent(new PointerEvent(type, {pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0,
    buttons: type === 'pointerdown' ? 1 : 0, clientX: box.x + box.width * .8, clientY: box.y + box.height * .3, bubbles: true, cancelable: true}));
})`));
assert.equal(trial.timedOut, false, 'the plot\'s toast reached the page, and every toast drawn was probed');
assert.ok(trial.probes.length >= 1);
for (const p of trial.probes) assert.ok(!p.shownAfter || p.seqAfter > p.seq, `toast ${p.seq} (${p.text}) was gone at the first frame after its ${QUICK_TOAST_MS} ms, or a newer one replaced it`);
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

// Use rendered contact rows to exercise a long list without waiting for traffic.
for (const [width, height] of [[1440, 900], [1280, 720]]) {
  await page.send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
  const layout = show(`desktop Contacts at ${width} × ${height}`, await page.evaluate(`(() => {
    const list = document.getElementById('contacts'), priorScroll = list.scrollTop;
    const current = [...list.children];
    const rows = Array.from({length: 8}, (_, index) => {
      const row = current[0].cloneNode(true);
      row.querySelector('strong').textContent = 'A' + (index + 1) + ' · Ironwood';
      row.querySelector('small').textContent = 'UNCLASSIFIED · RANGE ?';
      row.querySelector('.contact-bearing').textContent = '083° R';
      return row;
    });
    list.replaceChildren(...rows);
    try {
      list.scrollTop = 0;
      const bounds = list.getBoundingClientRect(), rail = list.closest('.right-panel').getBoundingClientRect();
      const fullRows = [...list.children].filter(row => {
        const box = row.getBoundingClientRect();
        return box.top >= bounds.top && box.bottom <= Math.min(bounds.bottom,rail.bottom);
      }).length;
      list.scrollTop = list.scrollHeight;
      return {fullRows, height: list.clientHeight, scroll: list.scrollTop,
        lastRowReachable: rows.at(-1).getBoundingClientRect().bottom <= bounds.bottom + 1};
    } finally {
      list.replaceChildren(...current);
      list.scrollTop = priorScroll;
    }
  })()`));
  assert.ok(layout.fullRows >= 3, 'at least three full rows are visible without scrolling');
  assert.ok(layout.scroll > 0 && layout.lastRowReachable, 'the Contacts list scrolls to its last row');
}
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});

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
const startingStation = await page.evaluate(`document.querySelector('.stations [aria-pressed="true"]').dataset.view`);
await click('[data-view="gun"]');
await page.until(`document.body.dataset.station === 'gun' && document.querySelector('[data-view="gun"]').getAttribute('aria-pressed') === 'true'`);
await click('[data-panel="contacts"]');
await page.until(`document.body.dataset.drawer === 'contacts' && document.querySelector('[data-panel="contacts"]').getAttribute('aria-expanded') === 'true'`);
const phone = show('phone gun station', await page.evaluate(`(() => {
  const display = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).display : 'missing'; };
  return {heading: display('.torpedo-control>.section-heading'), tubes: display('.torpedo-control>.tubes'), gun: display('.gun-control')};
})()`));
assert.deepEqual(phone, {heading: 'none', tubes: 'none', gun: 'block'});
await click(`[data-view="${startingStation}"]`);
await page.until(`document.body.dataset.station === ${JSON.stringify(startingStation)} && !document.body.dataset.drawer && document.querySelector('[data-panel="contacts"]').getAttribute('aria-expanded') === 'false'`);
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
await withClockHeld(async () => {
  await click('#mobile-fixed-helm [data-order="speed"]');
  await eventually(() => page.evaluate(`!document.getElementById('order-sheet').classList.contains('hidden') && document.getElementById('order-title').textContent`), title => assert.equal(title, 'SUB THROTTLE (%)'));
  await page.evaluate(`(() => { const field = document.getElementById('order-number'); field.focus(); field.value = '2'; field.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  show('typed throttle within the stop detent', await eventually(helm, h => assert.equal(h.speed, 'THR 2%')));
  await page.evaluate(`(() => { const slider = document.getElementById('order-slider'); slider.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); slider.value = '1'; slider.dispatchEvent(new Event('input', {bubbles: true})); slider.dispatchEvent(new PointerEvent('pointerup', {bubbles: true})); })()`);
  show('dragged throttle engages the stop detent', await eventually(helm, h => assert.equal(h.speed, 'THR 0%')));
  await click('#close-order');
  await page.until(`document.getElementById('order-sheet').classList.contains('hidden')`);
});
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
const NEXT = {'1×': '5×', '5×': '20×', '20×': '1×'}, steps = [];
const phoneRate = () => page.evaluate(`document.getElementById('mobile-time').textContent`);
await withClockHeld(async () => {
  for (let k = 0; k < 3; k++) {
    const before = await phoneRate();
    await click('#mobile-time');
    steps.push(`${before}→${await eventually(phoneRate, after => assert.equal(after, NEXT[before], `one press from ${before}`))}`);
  }
});
assert.deepEqual(show('phone rate steps', [...steps].sort()), ['1×→5×', '20×→1×', '5×→20×']);
// The notices' page-through button shows exactly while they overflow, and pages them. Here they
// overflow by construction, so the paging is always checked: the convoy's lamp hail ("Wren hails
// us. Hold her lamp ...") is too long for the phone's width, and it is up from 18 s of patrol time
// after the hail (the hail's own report holds it back that long) until the lamp is read, which
// this check never does. The wait allows for those 18 s.
show('phone notices', await eventually(() => page.evaluate(`(() => { const t = document.getElementById('status-ticker'), i = document.getElementById('ticker-items'), n = document.getElementById('ticker-next');
  return {hidden: t.hidden, overflows: i.scrollWidth > t.clientWidth, next: !n.hidden, texts: [...i.querySelectorAll("span")].map(e => e.textContent)}; })()`), t => {
  assert.equal(t.next, !t.hidden && t.overflows, 'the button shows only while the notices overflow');
  assert.ok(t.next, 'the convoy\'s lamp hail overflows the phone\'s notices');
}, 60000));
await click('#ticker-next');
await page.until(`document.getElementById('ticker-items').scrollLeft > 0`);

console.log('console:', heardSince(page.heard));
const noisy = page.heard.length > 0;
await page.close();
process.exit(noisy ? 1 : 0);
