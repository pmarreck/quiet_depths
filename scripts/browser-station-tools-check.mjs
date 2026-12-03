// Works each station's tools in a real browser, as a player would, and
// checks what they show: the periscope's mast, photograph, magnification
// and alignment, including a photograph key rebound in settings; the
// sonar's ping, plot ranges and imaging controls; the ROV's launch,
// instruments, monitor, photograph and recall; the chart's zoom, plotting
// home, clearing the route and the recon area; the phone's order sheet
// (an exact depth typed, a decimal kept while typing, the slider, the speed
// sheet's presets); the deck gun's trigger,
// held, its aim and its sight, and its fire key rebound. Prints
// each reading and exits nonzero on the first that is wrong or if the
// console was not quiet. Each reading after an action waits for its
// expected answer (eventually), never for a fixed time, so a slow or busy
// machine cannot fail it.
//   node scripts/browser-station-tools-check.mjs CDP_URL SITE_URL [QUERY]
// scripts/browser-checks.mjs runs it with a browser and server of its own.
import assert from 'node:assert/strict';
import {openPage, beginPatrol, eventually, heardSince} from './cdp.mjs';

const [cdp, site, query = ''] = process.argv.slice(2);
if (!cdp || !site) { console.error('usage: node scripts/browser-station-tools-check.mjs CDP_URL SITE_URL [QUERY]'); process.exit(2); }
const url = site + query, page = await openPage(cdp), show = (what, value) => { console.log(what + ':', JSON.stringify(value)); return value; };
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
// Rebinds a shortcut in settings to Y and closes them. The settings view draws its list
// on the next frame, so the shortcut is chosen once it is there.
const rebindToY = async (action, said) => {
  await click('#open-settings');
  await page.until(`!!document.querySelector('#shortcut-list [data-shortcut="${action}"]')`);
  await click(`[data-shortcut="${action}"]`);
  // The page listens for the key once it has the choice, which can come a timer after the click.
  await eventually(() => page.evaluate(`document.getElementById('shortcut-status').textContent`), status => assert.match(status, /^Press a key for /));
  await page.send('Input.dispatchKeyEvent', {type: 'keyDown', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
  await page.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyY', key: 'y', windowsVirtualKeyCode: 89});
  show('rebound', await eventually(() => page.evaluate(`document.getElementById('shortcut-status').textContent`), status => assert.equal(status, said)));
  await click('#close-settings');
};
await page.clear(url);
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginPatrol(page, url, 'recon');
await click('[data-view="scope"]');

// The periscope's tools: what each shows and whether it may be used.
const periscope = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), hidden = id => $(id).classList.contains('hidden');
  return {mast: $('scope-toggle').innerText.replace(/\\s+/g, ' ').trim(), short: $('scope-toggle').dataset.short, mastDisabled: $('scope-toggle').disabled,
    photo: $('photo').innerText.replace(/\\s+/g, ' ').trim(), photoDisabled: $('photo').disabled,
    zoom: $('zoom-readout').textContent, zoomIn: !$('zoom-in').disabled, zoomOut: !$('zoom-out').disabled,
    shown: {tools: !hidden('scope-tools'), zoom: !hidden('zoom-tools'), alignment: !hidden('scope-alignment')},
    alignment: {open: $('scope-alignment').classList.contains('open'), expanded: $('scope-align-toggle').getAttribute('aria-expanded')}};
})()`);
let p = show('periscope', await eventually(periscope, q => assert.deepEqual(q.shown, {tools: true, zoom: true, alignment: true}, 'the periscope shows its tools')));
if (p.short === 'Raise') await click('#scope-toggle');
p = show('scope raised', await eventually(periscope, q => {
  assert.deepEqual([q.mast, q.short, q.mastDisabled], ['LOWER SCOPE P', 'Lower', false]);
  assert.deepEqual([q.photo, q.photoDisabled], ['TAKE PHOTOGRAPH F', false], 'a raised scope may photograph');
  assert.deepEqual([q.zoom, q.zoomIn, q.zoomOut], ['6.0×', true, false]);
}));
// Magnification: in until the limit, and the readout resets it.
await click('#zoom-in');
show('zoomed in', await eventually(periscope, q => assert.equal(q.zoom, '7.8×')));
for (let k = 0; k < 20 && (p = await periscope()).zoomIn; k++) {
  await click('#zoom-in');
  await eventually(periscope, q => assert.notEqual(q.zoom, p.zoom));
}
p = show('zoomed to the limit', await eventually(periscope, q => assert.ok(!q.zoomIn && q.zoomOut, 'in stops at the limit')));
await click('#zoom-readout');
show('readout pressed', await eventually(periscope, q => assert.equal(q.zoom, '6.0×')));
// Alignment opens its options, and an option closes them.
await click('#scope-align-toggle');
show('alignment opened', await eventually(periscope, q => assert.deepEqual(q.alignment, {open: true, expanded: 'true'})));
await click('#center-scope');
show('centered on the bow', await eventually(periscope, q => assert.deepEqual(q.alignment, {open: false, expanded: 'false'})));
// A photograph, then the camera recharges.
await click('#photo');
show('photographed', await eventually(periscope, q => assert.equal(q.photoDisabled, true, 'the camera recharges after a photograph')));
// The photograph key rebound in settings shows on the button.
await rebindToY('KeyF', 'Photograph set to Y.');
show('photo key after the rebind', await eventually(periscope, q => assert.equal(q.photo, 'TAKE PHOTOGRAPH Y')));
await click('#reset-shortcuts');
await eventually(periscope, q => assert.equal(q.photo, 'TAKE PHOTOGRAPH F'));
// Lowered, the scope cannot photograph.
await click('#scope-toggle');
show('scope lowered', await eventually(periscope, q => assert.deepEqual([q.mast.split(' ').slice(0, 2).join(' '), q.short, q.photoDisabled], ['RAISE SCOPE', 'Raise', true])));
// Away from the periscope its tools hide; the tower keeps magnification.
await click('[data-view="sonar"]');
show('at sonar', await eventually(periscope, q => assert.deepEqual(q.shown, {tools: false, zoom: false, alignment: false})));
await click('[data-view="tower"]');
show('at the tower', await eventually(periscope, q => assert.deepEqual(q.shown, {tools: false, zoom: true, alignment: false})));

// The sonar's tools: the ping and the plot's ranges, or an imaging sonar's controls.
const sonar = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), tools = $('sonar-tools');
  return {shown: !tools.classList.contains('hidden'), imaging: !$('imager-controls').hidden, ping: $('mobile-ping').textContent, pingHidden: $('mobile-ping').hidden,
    pingDisabled: $('mobile-ping').disabled, rangesHidden: tools.querySelector('.sonar-ranges').hidden,
    ranges: [...tools.querySelectorAll('[data-sonar-range]')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
    profile: $('imager-profile').value, transmit: $('imager-transmit').textContent, pressed: $('imager-transmit').getAttribute('aria-pressed'),
    clear: !$('imager-clear').hidden, live: !$('imager-live').hidden};
})()`);
const tab = name => page.evaluate(`[...document.querySelectorAll('.sonar-tabs button')].find(b => b.textContent === ${JSON.stringify(name)}).click()`);
await click('[data-view="sonar"]');
show('sonar', await eventually(sonar, s => {
  assert.deepEqual([s.shown, s.imaging, s.pingHidden, s.rangesHidden, s.ping, s.pingDisabled], [true, false, false, false, 'ACTIVE PING', false]);
  assert.deepEqual(s.ranges, ['1.5 km', '3 km', '6 km*']);
}));
await click('[data-sonar-range="1500"]');
show('range 1.5 km', await eventually(sonar, s => assert.deepEqual(s.ranges, ['1.5 km*', '3 km', '6 km'])));
await click('#mobile-ping');
show('pinged', await eventually(sonar, s => assert.ok(/^PING · \d+ s$/.test(s.ping) && s.pingDisabled, 'the sonar recharges after a ping')));
await tab('Scribbler');
show('scribbler', await eventually(sonar, s => assert.deepEqual([s.imaging, s.pingHidden, s.rangesHidden, s.transmit, s.pressed, s.clear, s.live], [true, true, true, 'Start scan', 'false', true, false])));
await page.evaluate(`(() => { const p = document.getElementById('imager-profile'); p.value = 'detail'; p.dispatchEvent(new Event('change', {bubbles: true})); })()`);
show('detail profile', await eventually(sonar, s => assert.equal(s.profile, 'detail')));
await click('#imager-transmit');
show('scanning', await eventually(sonar, s => assert.deepEqual([s.transmit, s.pressed, s.profile], ['Stop scan', 'true', 'detail'])));
await click('#imager-transmit');
show('scan stopped', await eventually(sonar, s => assert.deepEqual([s.transmit, s.pressed], ['Start scan', 'false'])));
await tab('Painter');
show('painter', await eventually(sonar, s => assert.deepEqual([s.imaging, s.clear, s.profile], [true, false, 'survey'], 'each imaging sonar keeps its own profile')));
await tab('Bearings');
show('bearings', await eventually(sonar, s => assert.deepEqual([s.imaging, s.pingHidden, s.rangesHidden, s.ranges[0]], [false, false, false, '1.5 km*'], 'the chosen range stays')));
await click('[data-view="chart"]');
show('sonar tools at the chart', await eventually(sonar, s => assert.equal(s.shown, false)));

// The ROV: launched once the sub is slow enough, its instruments and monitor, a
// photograph, the monitor's way back to the chart, and its recall.
const rov = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id), shown = id => !$(id).classList.contains('hidden');
  return {tools: shown('drone-tools'), deploy: !$('deploy-drone').disabled, recall: !$('recall-drone').disabled, photo: $('drone-photo').innerText.replace(/\\s+/g, ' ').trim(),
    photoEnabled: !$('drone-photo').disabled, keyHint: $('rov-key-hint').textContent, instruments: shown('drone-instruments') ? [...$('drone-instruments').children].map(e => e.textContent) : null,
    monitor: shown('drone-monitor') ? $('drone-monitor-text').textContent : null, monitorRecall: !$('monitor-recall').disabled, steering: !$('rov-steering-hint').hidden,
    station: $('viewport').dataset.station};
})()`);
await click('[data-view="drone"]');
show('ROV stowed', await eventually(rov, r => assert.deepEqual([r.station, r.tools, r.recall, r.photoEnabled, r.instruments, r.monitor, r.steering], ['drone', true, false, false, null, null, false])));
await click('#mobile-stop');
await page.until(`!document.getElementById('deploy-drone').disabled`, 120000);
await click('#deploy-drone');
const deployed = show('ROV deployed', await eventually(rov, r => {
  assert.deepEqual([r.deploy, r.recall, r.photoEnabled, r.monitorRecall, r.station], [false, true, true, true, 'drone']);
  assert.ok(r.keyHint.length > 0, 'the key hint shows at the ROV');
  assert.equal(r.instruments?.[0], 'ROV REMOTE');
  assert.ok(r.instruments.some(l => /^CHARGE \d+% · HULL \d+%$/.test(l)) && r.instruments.some(l => /^LINK \d+ \/ 100 M$/.test(l)), 'the instruments read charge, hull and link');
  assert.match(r.monitor, /^ROV DEPLOYED · \d+ \/ 100 m · \d+% CHARGE$/);
}, 60000));
assert.equal(deployed.photo, 'PHOTO F');
await click('#drone-photo');
show('ROV photographed', await eventually(rov, r => assert.equal(r.photoEnabled, false, 'the camera recharges after a photograph')));
await click('#monitor-boat');
show('monitor to the sub helm', await eventually(rov, r => assert.equal(r.station, 'chart')));
await click('#monitor-recall');
show('recalled', await eventually(rov, r => assert.match(r.monitor ?? '', /^ROV RETURNING · /)));
await click('[data-view="drone"]');
await rebindToY('KeyF', 'Photograph set to Y.');
show('ROV photo key after the rebind', await eventually(rov, r => assert.equal(r.photo, 'PHOTO Y', 'the button keeps its key, rebound')));
await click('#reset-shortcuts');

// The chart: zoom in and out, plot home, clear the route, and the recon area when
// the patrol has satellite support. Toasts are read from the page's own record,
// since another may follow one at once.
await page.evaluate(`window.toastSeen = []; new MutationObserver(() => window.toastSeen.push(document.getElementById('toast').textContent))
  .observe(document.getElementById('toast'), {childList: true, characterData: true, subtree: true});`);
const toasted = text => eventually(() => page.evaluate(`window.toastSeen`), seen => assert.ok(seen.some(t => t.startsWith(text)), 'toasted: ' + text));
const chartTools = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {shown: !$('chart-tools').classList.contains('hidden'), zoom: $('view-range').textContent, clear: !$('clear-route').disabled,
    home: $('plot-home').hidden ? null : {label: $('plot-home').textContent, enabled: !$('plot-home').disabled}, recon: !$('recon-place').classList.contains('hidden')};
})()`);
await click('[data-view="chart"]');
const atChart = show('chart tools', await eventually(chartTools, c => {
  assert.deepEqual([c.shown, c.clear, c.home], [true, true, {label: 'PLOT EXTRACTION', enabled: true}]);
  assert.match(c.zoom, /^ZOOM \d+\.\d×$/, 'the header reads the chart\'s zoom');
}));
await click('#chart-zoom-in');
show('chart zoomed in', await eventually(chartTools, c => assert.equal(c.zoom, `ZOOM ${(parseFloat(atChart.zoom.slice(5)) * 1.4).toFixed(1)}×`)));
await click('#chart-zoom-out');
show('chart zoomed out', await eventually(chartTools, c => assert.equal(c.zoom, atChart.zoom)));
await click('#center-chart');
await click('#plot-home');
await toasted('Extraction plotted. Surface inside the pickup circle to finish.');
await click('#clear-route');
await toasted('Waypoint cleared. Holding ordered heading.');
if (atChart.recon) {
  await click('#recon-place');
  await toasted('Tap the chart to center a 10 km reconnaissance square.');
}
show('chart toasts', await page.evaluate(`window.toastSeen`));

// On a phone the page moves the three groups into the station actions, where they still work.
await page.send('Emulation.setDeviceMetricsOverride', {width: 393, height: 852, deviceScaleFactor: 3, mobile: true});
await click('[data-view="scope"]');
show('phone hosts', await eventually(() => page.evaluate(`['scope-alignment', 'scope-tools', 'zoom-tools'].map(id => document.getElementById(id).parentElement.id)`),
  hosts => assert.deepEqual(hosts, ['station-actions', 'station-actions', 'station-actions'])));
await click('#scope-toggle');
show('phone scope raised', await eventually(periscope, q => assert.ok(q.short === 'Lower' && q.zoomIn, 'raised, the scope may magnify')));
await click('#zoom-in');
show('phone zoomed in', await eventually(periscope, q => assert.equal(q.zoom, '7.8×')));
await click('#scope-align-toggle');
show('phone alignment', await eventually(periscope, q => assert.deepEqual(q.alignment, {open: true, expanded: 'true'})));
await click('#scope-align-toggle');
// The phone's order sheet: an exact depth typed key by key, a decimal kept while it is
// typed (readings keep arriving), the reading shown again once the field loses focus,
// the slider, and the speed sheet with its presets.
const sheet = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {open: !$('order-sheet').classList.contains('hidden'), title: $('order-title').textContent, number: $('order-number').value, slider: $('order-slider').value,
    actual: $('order-actual').textContent, presets: !$('speed-sheet-presets').hidden, presetsHeld: !!$('speed-sheet-presets').querySelector('#speed-presets'),
    requested: $('mobile-depth-requested').textContent, focused: document.activeElement?.id ?? ''};
})()`);
const typeInto = async (id, text) => {
  await page.evaluate(`(() => { const e = document.getElementById(${JSON.stringify(id)}); e.focus(); e.select(); })()`);
  for (const ch of text) { await page.send('Input.insertText', {text: ch}); await page.frames(3); }
};
await click('#mobile-fixed-helm [data-order="depth"]');
show('depth sheet', await eventually(sheet, s => {
  assert.deepEqual([s.open, s.title, s.presets], [true, 'SUB DEPTH ORDER', false]);
  assert.match(s.actual, /^ACTUAL \d+\.\d · REQUESTED \d+(\.\d)?$/);
  assert.equal(s.number, s.slider, 'the field and the slider show the requested depth');
}));
await typeInto('order-number', '12.5');
show('typed 12.5', await eventually(sheet, s => { assert.equal(s.number, '12.5', 'the decimal survives readings arriving mid-typing'); assert.match(s.requested, /12\.5|13/); assert.equal(s.focused, 'order-number'); }));
await typeInto('order-number', '40');
show('typed 40', await eventually(sheet, s => { assert.equal(s.number, '40'); assert.match(s.actual, /REQUESTED 40\.0$/); }));
await page.evaluate(`document.getElementById('order-number').blur()`);
show('field left', await eventually(sheet, s => assert.equal(s.number, '40', 'the reading shows once the field loses focus')));
await page.evaluate(`(() => { const s = document.getElementById('order-slider'); s.value = '60'; s.dispatchEvent(new Event('input', {bubbles: true})); })()`);
show('slider to 60', await eventually(sheet, s => assert.match(s.actual, /REQUESTED 60\.0$/)));
await click('#close-order');
show('sheet closed', await eventually(sheet, s => assert.equal(s.open, false)));
await click('#mobile-fixed-helm [data-order="speed"]');
show('speed sheet', await eventually(sheet, s => assert.deepEqual([s.open, s.title, s.presets, s.presetsHeld], [true, 'SUB THROTTLE (%)', true, true])));
await click('#close-order');
await eventually(sheet, s => assert.equal(s.open, false));

// The deck gun, surfaced in the convoy defense: the trigger fires while held, the
// aim waits for a target, the sight counts rounds, and the trigger shows its bound key.
await page.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
await beginPatrol(page, url, 'wolf-in-the-henhouse');
await click('[data-view="gun"]');
const gun = () => page.evaluate(`(() => {
  const $ = id => document.getElementById(id);
  return {shown: !$('gun-tools').classList.contains('hidden'), trigger: $('gun-trigger').innerText.replace(/\\s+/g, ' ').trim(), triggerEnabled: !$('gun-trigger').disabled,
    held: $('gun-trigger').classList.contains('held'), aim: !$('aim-gun').disabled, sight: $('gun-sight-status').textContent};
})()`);
show('deck gun', await eventually(gun, g => {
  assert.deepEqual([g.shown, g.trigger, g.triggerEnabled, g.held], [true, 'HOLD TO FIRE J', true, false]);
  assert.match(g.sight, /^240 ROUNDS · ELEV -?\d+\.\d°$/);
}));
const trigger = await page.evaluate(`(() => { const r = document.getElementById('gun-trigger').getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
await page.send('Input.dispatchMouseEvent', {type: 'mousePressed', ...trigger, button: 'left', clickCount: 1});
show('trigger held', await eventually(gun, g => { assert.ok(g.held, 'the trigger shows held while held'); assert.ok(Number(g.sight.split(' ')[0]) < 240, 'rounds are fired'); }));
await page.send('Input.dispatchMouseEvent', {type: 'mouseReleased', ...trigger, button: 'left', clickCount: 1});
const released = show('trigger released', await eventually(gun, g => assert.ok(!g.held, 'the trigger shows held only while held')));
const targetChoices = () => page.evaluate(`[...document.querySelectorAll('#gun-target option')].map(o => o.value)`);
assert.equal(show('gun targets', await targetChoices())[0], '');
assert.equal(released.aim, false, 'manual aim does not train on a listed target');
await rebindToY('KeyJ', 'Fire deck gun set to Y.');
show('trigger key after the rebind', await eventually(gun, g => assert.equal(g.trigger, 'HOLD TO FIRE Y')));
await click('#reset-shortcuts');

// Resume a surfaced patrol with exactly one visible, crossing aircraft.
const crossing = await page.evaluate(`(async () => {
  const {elmSimulation,workerTransport}=await import('./elm-simulation.js');
  const worker=new Worker('sim-worker-core-math.js');
  try {
    const sim=await elmSimulation(workerTransport(worker));
    const s=await sim.create('recon',31,{weather:'clear',timeOfDay:'day',changing:false});
    Object.assign(s,{depth:0,targetDepth:0,speed:0,targetSpeed:0,heading:0,targetHeading:0,ships:[],contacts:[]});
    Object.assign(s.airSupport,{status:'airborne',requestedAt:0,launchAt:0});
    s.aircraft=[{id:'crossing',name:'Crossing aircraft',hull:100,x:s.x,y:s.y+310,altitude:65,heading:90,speed:55,
      phase:'approach',takeoffUntil:0,attack:500,bank:0,bombDropped:false}];
    const serialized=JSON.stringify(s);
    if(!await sim.restore(serialized))throw new Error('The game refused the crossing aircraft fixture');
    return serialized;
  } finally {
    worker.terminate();
  }
})()`);
await page.setStorage(site, {'quiet-depths-v1':crossing});
await page.load(url);
await page.until(`document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')`);
await click('#resume');
await page.until(`!document.getElementById('briefing').open`);
await click('[data-view="gun"]');
await eventually(targetChoices, choices => assert.deepEqual(choices, ['', 'crossing']));
await click('#contacts [data-contact="crossing"]');
const selection = () => page.evaluate(`({
  target:document.getElementById('gun-target').value,
  active:document.querySelector('#contacts [data-contact="crossing"]').classList.contains('active'),
  aim:!document.getElementById('aim-gun').disabled
})`);
show('aircraft selected in Contacts', await eventually(selection, s => assert.deepEqual(s,{target:'crossing',active:true,aim:true})));
await click('#aim-gun');
show('automatic elevation', await eventually(gun, g => assert.ok(Number(g.sight.match(/ELEV (-?\d+\.\d)/)?.[1])>5)));
await page.evaluate(`(() => {
  const e=document.getElementById('gun-target'); e.value=''; e.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
show('manual aim stays selected', await eventually(selection, s => assert.deepEqual(s,{target:'',active:true,aim:false})));

const said = heardSince(page.heard);
console.log('console:', said);
await page.close();
if (said !== 'quiet') process.exit(1);
