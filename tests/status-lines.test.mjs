import {pageSource} from './page-source.mjs';
import {call, createGame, refreshReadings} from './elm-sim.mjs';
// Elm words the status readings from the live page and draws each group.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readingsOf} from '../src/worker-readings.js';
import {resourcesText, stationMessage} from './status-view.mjs';
import {propulsion} from '../src/worker-readings.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/StatusLines.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the pause button names its key, and what pressing it will do', () => {
  assert.deepEqual(call('statusLines.pauseText', {paused:false,key:'Esc'}), {text: 'PAUSE · ESC', title: 'Pause or resume [Esc]', label: 'Pause patrol', short: 'Pause'});
  assert.deepEqual(call('statusLines.pauseText', {paused:true,key:'Q'}), {text: 'RESUME · Q', title: 'Pause or resume [Q]', label: 'Resume patrol', short: 'Resume'});
});

test('the power status, the phone\'s resources and the service record read as before', () => {
  const s = createGame('recon', 1972);
  assert.equal(readingsOf(s).plantDisplay.status, 'BATTERY POWER');
  assert.equal(readingsOf(refreshReadings({...s, engine: 'diesel', depth: 30})).plantDisplay.status, 'INTAKE SUBMERGED');
  assert.equal(readingsOf(refreshReadings({...s, engine: 'diesel', depth: 0, fuel: 0})).plantDisplay.status, 'NO FUEL');
  assert.match(resourcesText(s, 'BATTERY POWER'), /^FUEL \d+\/\d+% · BATTERY \d+\/\d+% · OXYGEN \d+% · BATTERY POWER · \d+\.\d kn available$/);
  assert.equal(resourcesText(refreshReadings({...s, silent: true}), 'X').split(' · ').at(-1), Math.min(3, propulsion(s).ahead).toFixed(1) + ' kn available', 'running silent caps the speed at 3 knots');
  assert.equal(call('statusLines.serviceText', {ships: 4, submarines: 1, doubleHunts: 0, civiliansRescued: 1}), '4 ships sunk · 1 submarines sunk · 0 two-submarine patrols · 1 civilian rescued');
});

test('Elm counts each saved result once and skips malformed and unsafe counts', () => {
  const entries = [
    '{"ships":4,"submarines":1}',
    '{"ships":5,"submarines":2}',
    '{"ships":4294967295,"submarines":3}',
    '{"ships":0,"submarines":0,"civiliansRescued":3}',
    '{"ships":2,"submarines":0,"civiliansRescued":-1}',
    '{"ships":2,"submarines":-1}',
    '{"ships":0,"submarines":"4"}',
    '{"ships":1.5,"submarines":2}',
    '{"ships":1,"submarines":9007199254740992}',
    '{"ships":1}',
    'null',
    'invalid',
  ];
  assert.deepEqual(call('serviceRecords.totals', entries), {ships:4294967304, submarines:6, doubleHunts:2, civiliansRescued:3});
});

test('an offline view says why, and a lowered periscope names the key that raises it, even rebound', () => {
  const s = createGame('recon', 1972);
  assert.deepEqual(stationMessage(refreshReadings({...s, depth: 12, systems: {...s.systems, periscope: 100}}), 'scope', true, 'Y'),
    {shown: true, headline: 'PERISCOPE OFFLINE', detail: 'The mast is lowered. ', keyHint: 'Press Y to raise it.', touchHint: 'Choose Raise Scope to raise it.'});
  assert.equal(stationMessage(refreshReadings({...s, depth: 40}), 'scope', true, 'P').detail, 'Rise to 15 meters or less to look.');
  assert.equal(stationMessage(refreshReadings({...s, systems: {...s.systems, periscope: 10}}), 'scope', true, 'P').detail, 'Flooded optics. The scope needs 20% condition to operate.');
  assert.deepEqual([stationMessage(s, 'gun', false, 'P').headline, stationMessage(s, 'tower', false, 'P').headline], ['DECK GUN OFFLINE', 'CONNING TOWER OFFLINE']);
  assert.deepEqual(stationMessage(refreshReadings({...s, drone: {...s.drone, mode: 'lost', lostReason: 'Tether <cut> & lost'}}), 'drone', true, 'P').detail, 'Tether <cut> & lost', 'the reason is text, which Elm escapes');
  assert.equal(stationMessage(refreshReadings({...s, drone: {...s.drone, mode: 'remote'}}), 'drone', true, 'P').headline, 'ROV CAMERA OFFLINE');
  assert.equal(stationMessage(s, 'drone', true, 'P').headline, 'DRONE STOWED');
});

test('the lines are drawn by their Elm view, started per group where the page drew them', () => {
  for (const group of ['pause', 'engine', 'helm', 'resources', 'service', 'replay', 'message']) {
    assert.match(page, new RegExp(`id="status-${group}-root"`), group);
    assert.ok(app.includes(`['${group}','status-${group}-root']`), group);
  }
  assert.doesNotMatch(page, /id="(pause|engine-status|helm-status|mobile-boat-resources|service-record|replay-event|view-message)"/);
  assert.doesNotMatch(app, /\$\('(pause|engine-status|helm-status|mobile-boat-resources|service-record|replay-event|view-message)'\)/);
  assert.ok(flake.includes('elm/StatusLines.elm'));
  assert.match(elm, /small \[\] \(text message\.detail :: hints message\)/);
  assert.match(elm, /\[ span \[ class "key-only" \] \[ text m\.keyHint \], span \[ class "touch-hint" \] \[ text m\.touchHint \] \]/);
});

test('the page sends the lines once a frame, and at once when the service record or the replay changes', () => {
  assert.ok(app.includes(" updateExtras(s,env,v,droneDistance);page.sendStatus();"));
  assert.ok(app.includes(" page.status.message={view:page.view,shown:optical&&!active,mastKey:page.shortcuts.label('KeyP'),messages:viewMessages};"));
  assert.ok(app.includes(" page.status.resources={fuel:s.fuel,fuelTank:s.systems.fuelTank,battery:s.battery,batteryBank:s.systems.batteryBank,oxygen:s.oxygen,ahead:plantDisplay.availableSpeed};"));
  assert.match(elm, /Maybe.map \(resourcesText reading.engine\) reading.resources/);
  assert.ok(app.includes(" try{statusViews.get('service')?.ports.serviceHistory.send(serviceEntries(localStorage));}catch{}"));
  assert.ok(app.includes('setStatus:label=>{status.replay=label;sendStatus();}'));
  assert.ok(app.includes('page.setStatus(replayLabels[clip.event.kind]);'));
  assert.ok(app.includes('for(const line of statusViews.values())line.ports.statusPause.subscribe(togglePause);'));
});

test('the loss layer owns one set of bubbles and receives the patrol status', async () => {
  const loss = await read('elm/LossLayer.elm');
  assert.match(page, /<div id="loss-layer-root"><\/div>/);
  assert.doesNotMatch(page, /id="loss-bubbles"/);
  assert.ok(app.includes("globalThis.Elm.LossLayer.init({node:$('loss-layer-root')})"));
  assert.ok(app.includes('lastLossStatus=status;lossLayer.ports.lossStatus.send(status);'));
  assert.match(loss, /List\.map bubbleView \(List\.range 0 \(bubbleCount - 1\)\)/);
  assert.match(loss, /bubbleCount =\n\s+36/);
});

test('the ping button is ready with its key, or recharging with the seconds left, and a ping is checked when it arrives', async () => {
  assert.deepEqual(call('pingButton.describe', {cooldown:0,key:'G',enabled:true}), {face: 'ACTIVE PING ', key: 'G', enabled: true});
  assert.deepEqual(call('pingButton.describe', {cooldown:14.2,key:'G',enabled:false}), {face: 'RECHARGING 15s', key: '', enabled: false});
  const page = await read('src/index.html'), view = await read('elm/PingButton.elm');
  assert.match(page, /<div class="sonar-actions"><span id="ping-root"><\/span><small>Reveals range\. Reveals you\.<\/small><\/div>/);
  assert.ok(app.includes("pingView.ports.pingOrder.subscribe(()=>{if(page.view!=='orbit'&&canIssue(page.state,page.context())&&pingCommand.enabled())page.doPing();page.updateUI();});"));
  assert.match(view, /button \[ type_ "button", id "ping", attribute "data-command" "true", disabled \(not r\.enabled\), onClick Ping \]/);
  assert.ok(flake.includes('elm/PingButton.elm'));
});
