import {call} from './elm-sim.mjs';
// Exercise the contact panel's production reading adapter and Elm formatter.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactPanelInput} from '../src/page-panels.js';
import {sonarReading} from './contact-display-fixture.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {rememberReadings} from '../src/worker-readings.js';
import {signalLamp} from './elm-modules.mjs';

const contactsPanelReading = (world, selected, handled) =>
  call('contactsPanel.describe', contactPanelInput(world, selected, handled));

// A patrol at the origin heading north at time 100, with the given contacts and torpedo tracks.
const patrol = (contacts, torpedoTracks = [], convoy) => {
  const s = {x: 0, y: 0, heading: 0, time: 100, contacts, torpedoTracks, ...(convoy ? {convoy} : {})};
  // These UI fixtures deliberately hold partial contacts. Project their lamp
  // facts through the narrow Elm API rather than decoding a whole fake world.
  const lamp = fixtureReadings({}).lamp;
  if (convoy?.pin) lamp.pin = {radius: signalLamp.reportRadius(convoy.pin, s.time),
    contact: signalLamp.matchingBearing(convoy.pin, s, s.time, contacts) ?? null};
  const contactDisplay={affiliations:contacts.map(c=>({id:c.id,label:call('fleetAction.affiliation',c),sonar:sonarReading(s,c),estimate:null})),chart:{observed:contacts.map(c=>c.id),exact:[]}};
  rememberReadings(s, fixtureReadings({lamp,contactDisplay}));
  return s;
};
const contact = (id, x, y, extra = {}) => ({id, label: id.toUpperCase(), x, y, range: Math.hypot(x, y), bearing: 0, confidence: .8, age: 1, ...extra});

test('each contact shows its mark, name, what is known of it, range and bearing relative to the bow', () => {
  const r = contactsPanelReading(patrol([
    contact('esc', 0, 1500, {identified: true, name: 'Harrier', kind: 'escort', side: 'hostile'}),
    contact('fish', 1000, 0, {identified: true, name: 'Marta', kind: 'fishing'}),
    contact('merch', 0, -2000, {identified: true, name: 'Kestrel', kind: 'merchant', military: true}),
    contact('sub', -700, 0, {kind: 'sub', probableSide: 'friendly'}),
    contact('heard', 300, 300),
  ]), 'fish', 4);
  assert.deepEqual(r.contacts.map(({icon, title, detail, bearing, selected}) => [icon, title, detail, bearing, selected]), [
    ['⌁', 'ESC · Harrier', 'HOSTILE · 1.5 KM', '000° R', false],
    ['△', 'FISH · Marta', 'NEUTRAL · 1.0 KM', '090° R', true],
    ['◇', 'MERCH · Kestrel', 'MILITARY · 2.0 KM', '180° R', false],
    ['◆', 'SUB', 'PROBABLE FRIENDLY · 0.7 KM', '270° R', false],
    ['◌', 'HEARD', 'UNCLASSIFIED · 0.4 KM', '045° R', false],
  ]);
  assert.equal(r.count, '05'); assert.equal(r.handled, 4);
});

test('a submarine heard is named as one; a contact without range says so', () => {
  const r = contactsPanelReading(patrol([contact('s', 0, 900, {kind: 'sub'}), contact('b', 0, 50, {range: 0, bearing: 30})]), null, 0);
  assert.deepEqual(r.contacts.map(c => c.detail), ['SUBMARINE · 0.9 KM', 'UNCLASSIFIED · RANGE ?']);
  assert.equal(r.contacts[1].bearing, '030° R', 'bearing-only contacts keep the bearing they were heard on');
});

test('an identified legacy contact can omit its name', () => {
  const r = contactsPanelReading(patrol([contact('legacy', 400, 0, {identified:true, kind:'escort'})]), null, 0);
  assert.equal(r.contacts[0].title, 'LEGACY');
  assert.equal(r.contacts[0].icon, '⌁');
});

test('a lamp fix gives its age, and a contact on the convoy\'s lamp bearing is a possible submarine', () => {
  const pin = {text: 'SUB N 2 KM', x: 0, y: 2000, radius: 1500, time: 90, sender: 'wren', number: 1};
  const r = contactsPanelReading(patrol([
    contact('fixed', 0, 3000, {fix: {x: 0, y: 3000, time: 88, source: 'lamp'}}),
    // A bearing heard 5 s ago, from here, toward the report.
    contact('onlamp', 0, 2100, {passiveAt: 95, passiveBearing: 2, passiveX: 0, passiveY: 0}),
  ], [], {pin}), null, 0);
  assert.deepEqual(r.contacts.map(c => c.detail), ['LAMP FIX · 12 s old · 3.0 KM', 'POSSIBLE SUB · LAMP + PASSIVE · 2.1 KM']);
  const stale = contactsPanelReading(patrol([contact('old', 0, 2100, {passiveAt: 80, passiveBearing: 2, passiveX: 0, passiveY: 0})], [], {pin}), null, 0);
  assert.equal(stale.contacts[0].detail, 'UNCLASSIFIED · 2.1 KM', 'a bearing over 18 s old matches nothing');
});

test('a torpedo track gives range, depth, speed and course, and says when it was last heard', () => {
  const track = (id, time, course) => ({id, time, x: 0, y: 800, depth: 6, speed: 40, inboundRun: true, arrival: null, fixes: course === null ? 1 : 2, activeAt: 0, activeX: 0, activeY: 0, course});
  const r = contactsPanelReading(patrol([], [track(1, 95, 185), track(2, 90, null), track(3, 92, 10), track(4, 91.5, 10)]), null, 0);
  assert.deepEqual(r.tracks, [
    {id: '1', text: 'T1 · Torpedo · 800 m range · 6 m depth · 40 kn · 185° true'},
    {id: '2', text: 'T2 · Torpedo · 800 m range · 6 m depth · 40 kn · Ping again for course · Last heard'},
    {id: '3', text: 'T3 · Torpedo · 800 m range · 6 m depth · 40 kn · 010° true'},
    {id: '4', text: 'T4 · Torpedo · 800 m range · 6 m depth · 40 kn · 010° true · Last heard'},
  ], 'last heard once more than 8 s have passed');
  assert.equal(contactsPanelReading(patrol([]), null, 0).count, '00');
});
