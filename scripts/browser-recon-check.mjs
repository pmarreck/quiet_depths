// Works the orbital recon panel and the photographs in a real browser, as a
// player would: the recon panel at the start, choosing an area on the chart
// (a real click), requesting the task and its first stage; then the photos
// view with none, a periscope photograph, the gallery card it makes, the
// photograph opened (its title, details and image) and closed. Prints each
// reading and checks the photograph again after reloading and continuing the
// patrol. Exits nonzero on the first wrong reading or if the console was
// not quiet. Each reading after an action waits for the page's answer; the
// patrol has a fixed seed, so it is the same every run.
//   node scripts/browser-recon-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, beginSeededPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-recon-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const realClick = async selector => {
  const {x, y} = await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1});
};
const recon = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), panel = $('recon-panel');
  return {shown: !panel.classList.contains('hidden'), chartButton: !$('show-recon-chart').classList.contains('hidden'), title: $('recon-title').textContent, detail: $('recon-detail').textContent,
    link: $('recon-link').textContent, progress: $('recon-progress').style.width, valueNow: $('recon-progress').parentElement.getAttribute('aria-valuenow'),
    phase: panel.dataset.phase, loading: panel.classList.contains('loading'), requestDisabled: $('request-recon').disabled,
    view: document.querySelector('.stations [data-view].active')?.dataset.view ?? ''};
})()`);
const photos = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {gallery: !$('photo-gallery').classList.contains('hidden'), empty: !$('photo-empty').classList.contains('hidden'),
    cards: [...$('photo-gallery').querySelectorAll('[data-photo]')].map(b => ({photo: b.dataset.photo, caption: b.querySelector('strong')?.textContent, meta: b.querySelector('small')?.textContent,
      alt: b.querySelector('img')?.alt, image: (b.querySelector('img')?.getAttribute('src') ?? '').slice(0, 11)})),
    dialog: $('photo-dialog').open, title: $('photo-title').textContent, details: $('photo-meta').textContent, full: ($('photo-full').getAttribute('src') ?? '').slice(0, 11)};
})()`);

await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginSeededPatrol(page, url, 'recon', 1972);

// The recon panel at the start: no area chosen yet.
show('recon at the start', await eventually(recon, r => {
  assert.deepEqual([r.shown, r.chartButton, r.phase, r.loading, r.requestDisabled, r.progress, r.valueNow], [true, true, 'idle', false, true, '0%', '0']);
  assert.equal(r.title, 'ORBITAL RECONNAISSANCE');
  assert.equal(r.detail, 'Place a 10 km square on the chart. Select a search square first.');
}));
// The chart, asking for a square; a click on the chart places it.
await click('#show-recon-chart');
show('placing the square', await eventually(recon, r => { assert.equal(r.view, 'chart'); assert.equal(r.detail, 'Place a 10 km square on the chart. Tap the chart to place the square.'); }));
await realClick('#tactical');
show('square placed', await eventually(recon, r => { assert.equal(r.detail, 'Place a 10 km square on the chart.'); assert.equal(r.requestDisabled, false); }));
await click('#request-recon');
show('requested', await eventually(recon, r => {
  assert.notEqual(r.phase, 'idle');
  assert.equal(r.loading, true);
  assert.notEqual(r.title, 'ORBITAL RECONNAISSANCE');
  assert.match(r.link, / · \d+%$/);
}));

// The photographs: none yet, then a periscope photograph, opened and closed.
await click('[data-view="photos"]');
show('no photographs', await eventually(photos, p => assert.deepEqual([p.gallery, p.empty, p.cards.length], [false, true, 0])));
// The patrol begins at periscope depth with the scope raised; the camera is ready once the
// scope view is up.
await click('[data-view="scope"]');
await page.until(`document.querySelector('.stations [data-view].active')?.dataset.view === 'scope' && document.getElementById('scope-toggle').dataset.short === 'Lower' && !document.getElementById('photo').disabled`);
await click('#photo');
await click('[data-view="photos"]');
const [card] = show('a photograph', await eventually(photos, p => {
  assert.deepEqual([p.gallery, p.empty, p.cards.length], [true, false, 1]);
  assert.match(p.cards[0].meta, /^PERISCOPE · CAPTURE \d+m \d+s · \d+° · \d+ m$/);
  assert.equal(p.cards[0].alt, p.cards[0].caption);
  assert.equal(p.cards[0].image, 'data:image/');
})).cards;
await click(`[data-photo="${card.photo}"]`);
show('photograph opened', await eventually(photos, p => assert.deepEqual([p.dialog, p.title, p.details, p.full], [true, card.caption, card.meta, 'data:image/'])));
await click('#close-photo');
show('photograph closed', await eventually(photos, p => assert.equal(p.dialog, false)));

await page.load(url);
await page.until(`document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')`);
await click('#resume');
await page.until(`!document.getElementById('briefing').open`);
await click('[data-view="photos"]');
show('photograph after reload', await eventually(photos, p => {
  assert.deepEqual([p.gallery, p.empty, p.cards], [true, false, [card]]);
}));

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
