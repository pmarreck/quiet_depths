import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {activeVolleys, fleetShotPose} from '../src/fleet-action.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {call} from './elm-sim.mjs';
import {exactJson} from '../src/play-recording.js';
import {hash01} from './surface-reference.mjs';
import {elm, sameResults, seeded, exact} from './sim-harness.mjs';


// Selected unchanged-TypeScript module answers. Numeric values are compared
// with tolerance, so these do not freeze the math implementation's float bits.
const captured = JSON.parse(gunzipSync(readFileSync(new URL('./fleet-rule-answers.json.gz', import.meta.url))));
const afloatAnswers=JSON.parse(gunzipSync(readFileSync(new URL('./afloat-original-answers.json.gz',import.meta.url))));
const contactAnswers=JSON.parse(gunzipSync(readFileSync(new URL('./contact-display-readings.json.gz',import.meta.url))));
const summary = out => ({sequence:out.weaponSequence,round:out.battle.round,next:out.battle.next,
  ships:out.ships.map(v=>[v.id,v.hull,v.heading]),volleys:out.battle.volleys,
  log:out.log.map(({ship,volley,fired})=>({ship:ship.id,volley,fired}))});
function equivalent(actual, expected, path='$') {
  if(typeof expected==='number')assert.ok(Math.abs(actual-expected)<=1e-10*Math.max(1,Math.abs(expected)),path+': '+actual+' vs '+expected);
  else if(expected&&typeof expected==='object') {
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
    for(const key of Object.keys(expected))equivalent(actual[key],expected[key],path+'.'+key);
  } else assert.equal(actual,expected,path);
}

// Theaters laid out from many origins and seeds, then varied so every
// branch of the battle runs: disabled, damaged and sunk units, a side
// outnumbered from the start, units far from their patrol areas, and an
// incidental merchant that neither side counts, and units just either side
// of the 1800 m at which a unit turns back for its patrol area.
function theaters() {
  const random = seeded(71), out = [];
  for (let k = 0; k < 42; k++) {
    const origin = {x: (random() - .5) * 8000, y: (random() - .5) * 8000}, seed = Math.floor(random() * 1e6);
    const s = {time: 0, weaponSequence: 1 + Math.floor(random() * 40), patrol: {seed}, ...call('fleetAction.fleetTheater', origin, seed)};
    const variant = k < 36 ? k % 6 : 6;
    if (variant === 1) for (const v of s.ships.slice(0, 3)) v.hull = 20 + random() * 18;
    if (variant === 2) { s.ships[1].hull = 0; s.ships[2].hull = 0; s.ships[6].disabled = true; }
    if (variant === 3) for (const v of s.ships.filter((_, i) => i % 2 === 0)) { v.x += 2500; v.y -= 900; }
    if (variant === 4) s.ships.push({id: 'traffic-1', name: 'Halcyon', kind: 'merchant', side: 'hostile', incidental: true, x: origin.x, y: origin.y + 1300, heading: 90, speed: 8, hull: 100, alert: 0, attack: 0});
    if (variant === 5) { s.ships[4].hull = 0; s.ships[5].hull = 0; s.ships[6].hull = 0; }
    if (variant === 6) for (const [i, v] of s.ships.entries()) {
      const a = s.battle.areas[v.kind === 'sub' ? 1 : 0], d = [1760, 1795, 1805, 1840][i % 4], bearing = random() * 2 * Math.PI;
      v.x = a.x + Math.sin(bearing) * d; v.y = a.y + Math.cos(bearing) * d;
    }
    out.push(s);
  }
  return out;
}

// Every step of every theater's battle, one second apart: the canonical
// state going in, and what one call leaves. The handler logs each event and,
// as the mission's does, takes an impact id for each arrival.
let corpus = null;
function battles() {
  if (corpus) return corpus;
  corpus = [];
  for (const s of theaters()) for (let t = 0; t <= 300; t++) {
    s.time = t + (s.patrol.seed % 7) / 10;
    const input = exact(s), output = call('fleetAction.advanceFleetAction', input);
    Object.assign(s, {weaponSequence:output.weaponSequence,ships:output.ships,battle:output.battle});
    corpus.push({input, output});
  }
  return corpus;
}

test('Elm fleet layouts preserve captured task groups and both layouts', async () => {
  const random = seeded(70), cases = [];
  for (let i = 0; i < 600; i++) cases.push([{x: (random() - .5) * 20000, y: (random() - .5) * 20000}, i < 500 ? Math.floor(random() * 1e9) : random() * 1e4 - 5e3]);
  const expected = await elm('fleetAction.fleetTheater', cases);
  const eastward = expected.filter((t, i) => t.battle.areas[0].x < cases[i][0].x).length;
  assert.ok(eastward > 100 && eastward < 500, 'both layouts occur');
  assert.equal(captured.layouts.length,100);
  for(const f of captured.layouts)equivalent(expected[f.index],f.expected,'layout '+f.index);
});

test('Elm fleet action preserves captured volleys, arrivals, turns, yielding and handler order', async () => {
  const runs = battles();
  const events = runs.flatMap(r => r.output.log);
  const fired = events.filter(e => e.fired), arrived = events.filter(e => !e.fired);
  assert.ok(fired.length > 500 && arrived.length > 500, 'shots fire and arrive');
  assert.ok(fired.some(e => e.volley.underwater) && fired.some(e => !e.volley.underwater), 'torpedoes and gunfire');
  assert.ok(fired.some(e => e.volley.damage === 0) && fired.some(e => e.volley.damage > 0), 'hits and misses');
  assert.ok(runs.some(r => r.output.log.some(e => !e.fired && e.volley.damage === 0 && r.input.battle.volleys.some(v => v.id === e.volley.id && v.damage > 0))), 'a volley at a sunk ship loses its damage');
  assert.ok(runs.some(r => r.output.log.filter(e => e.fired).length === 2 && r.output.log.some(e => !e.fired)), 'arrivals and fire in one call');
  // Rounds where both sides could fire but one held, because it was outnumbered.
  const able = (s, side) => s.ships.filter(v => !v.incidental && v.side === side && v.hull > 0 && !v.disabled).length;
  const afloat = (s, side) => s.ships.filter(v => !v.incidental && v.side === side && v.hull > 0).length;
  assert.ok(runs.some(r => r.output.battle.round > r.input.battle.round && able(r.input, 'friendly') && able(r.input, 'hostile') &&
    able(r.input, 'friendly') < afloat(r.input, 'hostile') && r.output.log.filter(e => e.fired).length < 2), 'an outnumbered side holds its fire');
  // Rounds where the unit whose turn it was had under 40 hull and a healthier one fired instead.
  const yielded = runs.filter(r => r.output.battle.round > r.input.battle.round).some(r => {
    const round = r.input.battle.round, roll = n => hash01(r.input.patrol.seed, 3000 + round * 64 + n);
    const team = r.input.ships.filter(v => !v.incidental && v.side === 'friendly' && v.hull > 0 && !v.disabled);
    const due = team.length && team[(round + Math.floor(roll(1) * team.length)) % team.length];
    return due && due.hull < 40 && r.output.log.some(e => e.fired && e.ship.side === 'friendly' && e.ship.id !== due.id);
  });
  assert.ok(yielded, 'a damaged unit yields its turn');
  assert.ok(runs.some(r => r.output.log.some(e => e.fired && Math.hypot(e.ship.x - r.input.battle.areas[e.ship.kind === 'sub' ? 1 : 0].x, e.ship.y - r.input.battle.areas[e.ship.kind === 'sub' ? 1 : 0].y) > 1800)), 'a unit far from its area turns for it');
  const reach = r => r.output.log.filter(e => e.fired).map(e => Math.hypot(e.ship.x - r.input.battle.areas[e.ship.kind === 'sub' ? 1 : 0].x, e.ship.y - r.input.battle.areas[e.ship.kind === 'sub' ? 1 : 0].y));
  assert.ok(runs.some(r => reach(r).some(d => d > 1750 && d <= 1800)) && runs.some(r => reach(r).some(d => d > 1800 && d < 1850)), 'units fire just inside and just outside the turn-back distance');
  assert.ok(runs.some(r => r.output.ships.some(v => v.hull === 0) && r.input.ships.every(v => v.incidental || v.hull > 0)), 'ships sink');
  assert.equal(captured.transitions.length,2117);
  for(const f of captured.transitions)equivalent(summary(runs[f.index].output),f.expected,'transition '+f.index);
});

test('instantaneous or reversed flights have a stationary finite pose at either end', async () => {
  const shot = {id: 3, underwater: true, source: 'a', target: 'b', damage: 20, launched: 5,
    from: {x: 12, y: 30, altitude: -20}, to: {x: 18, y: 38, altitude: -20}};
  for (const arrives of [5, 4, 7]) {
    const poses = await elm('fleetAction.fleetShotPose', [4, 5, 6, 7].map(t => [{...shot, arrives}, t]));
    const expected = arrives === 7 ? [12, 12, 15, 18] : [12, 18, 18, 18];
    assert.deepEqual(poses.map(p => p.x), expected);
    assert.deepEqual(poses.map(p => p.y), expected.map(x => 30 + (x - 12) * 4 / 3));
    for (const pose of poses) assert.equal(pose.speed, arrives === 7 ? 5 : 0);
  }
});

test('a missing patrol area grants no friendly recognition bonus', async () => {
  const {battle} = theaters()[0], location = battle.areas[1], ship = {kind: 'sub', side: 'friendly'};
  const missing = {...battle, areas: battle.areas.slice(0, 1)};
  const results = await elm('fleetAction.classifyEcho', [[battle, ship, location, .75],
    [missing, ship, location, .75], [missing, ship, location, .6]]);
  assert.deepEqual(results, ['friendly', null, 'friendly']);
});

test('active volleys, shot poses, echo affiliations and side counts match', async () => {
  const random = seeded(72), runs = battles();
  const volleys = [...new Map(runs.flatMap(r => r.output.battle.volleys).map(v => [v.id + ':' + v.source, v])).values()];
  assert.ok(volleys.length > 300, 'volleys to read');
  const pick = () => volleys[Math.floor(random() * volleys.length)];
  const shotSets = [];
  for (let i = 0; i < 400; i++) {
    const s = {}, k = i % 8;
    if (k & 1) s.battle = {volleys: Array.from({length: i % 3}, pick)};
    if (k & 2) s.convoy = {shot: i % 5 ? pick() : null};
    if (k & 4) s.traffic = {volleys: Array.from({length: i % 4}, pick)};
    shotSets.push(s);
  }
  sameResults(await elm('fleetAction.activeVolleys', shotSets.map(s => [s])), shotSets.map(s => exact(activeVolleys(s))));
  const poses = volleys.flatMap(v => [v.launched - 3, v.launched, (v.launched + v.arrives) / 2, v.arrives, v.arrives + 7].map(t => [v, t]));
  sameResults(await elm('fleetAction.fleetShotPose', poses), poses.map(([v, t]) => exact(fleetShotPose(v, t))));
  const echoes = [];
  for (const r of runs.filter((_, i) => i % 97 === 0)) for (const kind of ['escort', 'sub', 'merchant']) for (const side of ['friendly', 'hostile', undefined]) for (let j = 0; j < 4; j++) {
    const a = r.input.battle.areas[kind === 'sub' ? 1 : 0], spread = [100, 700, 1100, 3000][j];
    echoes.push([r.input.battle, side ? {kind, side} : {kind}, {x: a.x + (random() - .5) * 2 * spread, y: a.y + (random() - .5) * 2 * spread}, random()]);
  }
  const echoed = await elm('fleetAction.classifyEcho', echoes);
  assert.ok(new Set(echoed).size === 3, 'echoes read friendly, hostile and unknown');
  assert.equal(captured.classification.length,360);
  const fixed=await elm('fleetAction.classifyEcho',captured.classification.map(f=>[f.battle,f.ship,f.observation,f.roll]));
  assert.deepEqual(fixed,captured.classification.map(f=>f.expected));
  const contacts = [];
  for (const side of ['friendly', 'hostile', undefined]) for (const probableSide of ['friendly', 'hostile', undefined]) for (const military of [true, false, undefined]) for (const identified of [true, false, undefined])
    contacts.push(exact({side, probableSide, military, identified}));
  assert.deepEqual(contacts,contactAnswers.labels.map(f=>f.input));
  sameResults(await elm('fleetAction.affiliation', contacts.map(c => [c])), contactAnswers.labels.map(f=>f.expected));
  const fleets = runs.filter((_, i) => i % 13 === 0).map(r => r.output.ships.map(v => exact({side: v.side, hull: v.hull, incidental: v.incidental})));
  assert.equal(fleets.length,973);assert.equal(afloatAnswers.expected.length,fleets.length);
  sameResults(await elm('fleetAction.sidesAfloat', fleets.map(f => [f])), afloatAnswers.expected);
});

test('the renderer preserves the previous volley selection and trajectory answers', () => {
  const fixed = [...new Map(captured.transitions.flatMap(f => f.expected.volleys).map(v => [v.id + ':' + v.source, v])).values()];
  assert.equal(fixed.length, 657);
  const poses = fixed.flatMap(v => [v.launched - 3, v.launched, (v.launched + v.arrives) / 2, v.arrives, v.arrives + 7].map(t => fleetShotPose(v, t)));
  const sources = Array.from({length: 400}, (_, i) => {
    const next = n => fixed[(i * 17 + n) % fixed.length];
    const selection = {};
    if (i & 1) selection.battle = {volleys: Array.from({length: i % 3}, (_, j) => next(j))};
    if (i & 2) selection.convoy = {shot: i % 5 ? next(3) : null};
    if (i & 4) selection.traffic = {volleys: Array.from({length: i % 4}, (_, j) => next(j + 4))};
    return activeVolleys(selection);
  });
  assert.equal(poses.length, 3285);
  assert.equal(createHash('sha256').update(exactJson(poses)).digest('hex'), '552ce24eb12e217485e8fae283506fc9f86010ae29bc7ad29594b09263f6aa22');
  assert.equal(createHash('sha256').update(exactJson(sources)).digest('hex'), 'cec8940b386f7b2f0368c1e30b2f3aeccdd34aac39d594a4d99f4846308fd08d');
  const shot = {...fixed[0], extraArrivalInfo: {side: 'friendly'}};
  assert.equal(activeVolleys({traffic: {volleys: [shot]}})[0], shot);
});

// Each way a saved fleet action can be unusable, applied to battles in
// progress, plus the same battles unchanged.
test('Elm fleet save validation preserves all captured breaker answers', async () => {
  const runs = battles().filter((r, i) => i % 23 === 0 && r.output.battle.volleys.length > 0);
  assert.ok(runs.length > 40, 'battles with volleys in flight');
  const breakers = [
    s => { s.battle.round = -1; }, s => { s.battle.round = 1.5; }, s => { s.battle.round = NaN; }, s => { s.battle.next = -1; }, s => { s.battle.next = Infinity; },
    s => { s.battle.areas.pop(); }, s => { s.battle.areas.push({...s.battle.areas[0]}); }, s => { s.battle.areas[1].radius = 0; }, s => { s.battle.areas[0].label = 5; },
    s => { s.battle.areas[0].x = NaN; }, s => { s.battle.areas = {}; }, s => { delete s.battle; },
    s => { s.ships.splice(3, 1); }, s => { s.ships.push({...s.ships[0], id: 'friendly-9'}); }, s => { s.ships[0].id = 'friendly-7'; }, s => { s.ships[5].side = 'friendly'; },
    s => { s.ships[2].military = false; }, s => { s.ships[3].kind = 'escort'; }, s => { s.ships[0].kind = 'sub'; }, s => { delete s.ships[7].depth; }, s => { s.ships[7].depth = Infinity; },
    s => { s.ships.push({...s.ships[0], id: 'traffic-2', incidental: true}); },
    s => { while (s.battle.volleys.length <= 12) s.battle.volleys.push({...s.battle.volleys[0], id: s.weaponSequence + s.battle.volleys.length}); s.weaponSequence += 40; },
    s => { s.battle.volleys[0].id = 0; }, s => { s.battle.volleys[0].id = 1.5; }, s => { s.battle.volleys[0].id = s.weaponSequence; }, s => { s.battle.volleys[0].id = 2 ** 53; s.weaponSequence = 2 ** 54; },
    s => { s.battle.volleys.push({...s.battle.volleys[0]}); }, s => { s.battle.volleys[0].underwater = 'yes'; }, s => { delete s.battle.volleys[0].from.altitude; },
    s => { s.battle.volleys[0].to.x = NaN; }, s => { s.battle.volleys[0].launched = -1; }, s => { s.battle.volleys[0].launched = s.time + 1; }, s => { s.battle.volleys[0].arrives = s.time; },
    s => { s.battle.volleys[0].launched = s.battle.volleys[0].arrives; }, s => { s.battle.volleys[0].damage = -1; }, s => { s.battle.volleys[0].damage = NaN; },
    s => { s.battle.volleys[0].source = 'nobody'; }, s => { s.battle.volleys[0].target = s.battle.volleys[0].source; }, s => { s.battle.volleys = 'none'; },
  ];
  const cases = [], valid = [];
  assert.equal(breakers.length,captured.validation.length);
  for (const r of runs) {
    const after = {...r.input, time: r.input.time, weaponSequence: r.output.weaponSequence, ships: r.output.ships, battle: r.output.battle};
    cases.push(exact(after));valid.push(true);
    for (const [i,breaker] of breakers.entries()) { const s = structuredClone(exact(after)); breaker(s); cases.push(s); valid.push(captured.validation[i]); }
  }
  assert.ok(valid.filter(Boolean).length >= runs.length && valid.filter(v => !v).length > runs.length * (breakers.length - 2), 'unchanged battles pass and broken ones fail');
  sameResults(await elm('fleetAction.validTheater', cases.map(s => [s])), valid);
});
