// The patrol as the page reads it (elm/PatrolViewSchema.elm) against what the Elm worker sends.
// Saves are restored through the worker, each a real patrol with fields set to one of the
// values the worker can write; the worker's restore rejects what a real save could not hold
// (each value below met its checks), so every world here is one the page can be sent. Each
// must fit the shape, and together they must show every optional field, every word and both
// sides of every nullable field, so no declaration passes untested. The words come from the
// Elm functions that write them, not from the shape, so a shape that leaves one out fails.
// tests/play-replay.test.mjs also holds every world of the recorded play to the shape.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {validate} from '../src/page-shape.js';
import {pageWorldShape, SIDES, VESSEL_KINDS, SIGHTINGS, DRONE_MODES, STATUSES} from '../src/page-world.js';
import {transport, strict} from './elm-simulation-harness.mjs';

// The words a top-level Elm function writes: the string literals of its definition, whose case
// is exhaustive, so a new constructor brings its word here.
function elmWords(file, fn) {
  const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const start = source.search(new RegExp(`^${fn} [a-z]+ =$`, 'm'));
  assert.ok(start >= 0, `${fn} in ${file}`);
  const body = source.slice(start), end = body.search(/\n\S/);
  return [...body.slice(0, end < 0 ? undefined : end).matchAll(/"([^"]*)"/g)].map(m => m[1]);
}
const WORDS = {
  sides: elmWords('elm/Sim/Vessel.elm', 'sideName'),
  kinds: elmWords('elm/Sim/Vessel.elm', 'kindName'),
  sightings: elmWords('elm/Sim/Contact.elm', 'sightingName'),
  droneModes: elmWords('elm/Sim/Drone.elm', 'modeName'),
  imagerProfiles: elmWords('elm/Sim/WorldEncoder.elm', 'profile'),
  statuses: elmWords('elm/Sim/Status.elm', 'statusName'),
};

const MISSIONS = ['recon', 'intercept', 'seek-and-destroy', 'big-kahuna', 'seek-and-destroy-sub', 'sneaky-seamen', 'shadow',
  'undersea-rescue', 'surface-rescue', 'survey', 'tiebreaker', 'wolf-in-the-henhouse'];
const saved = world => JSON.parse(JSON.stringify(world));
const contact = (id, extra) => ({id, label: 'A' + id, x: 1000, y: 2000, range: 900, bearing: 30, confidence: .5, age: 4, ...extra});
const track = (id, extra) => ({id, time: 1, x: 10, y: 10, depth: 5, speed: 40, inboundRun: false, arrival: null, fixes: 1, activeAt: 0, activeX: 0, activeY: 0, course: null, ...extra});

// The saves: every mission as created, and patrols with each value the worker can write.
// Contacts may carry a side only where the mission allows, as in the fleet action.
async function saves() {
  const out = [];
  const created = {};
  for (const mission of MISSIONS) out.push([mission, created[mission] = saved(await page.createGame(mission, 11))]);
  const present = new Set(out.flatMap(([, world]) => world.ships.map(v => v.kind)));
  for (let seed = 1; seed <= 30 && WORDS.kinds.some(kind => !present.has(kind)); seed++) {
    const world = saved(await page.createGame('survey', seed, {weather:'clear'}));
    if (world.ships.some(v => !present.has(v.kind))) {
      out.push(['civilian traffic on survey seed ' + seed, world]);
      for (const ship of world.ships) present.add(ship.kind);
    }
  }
  out.push(['a long patrol, with its search area', saved(await page.createGame('recon', 9, {difficulty: {longPatrol: true}}))]);
  const fleet = await page.createGame('tiebreaker', 7);
  for (let k = 0; k < 3; k++) await page.step(fleet, 1, {timeRate: 1});
  const t = saved(fleet);
  out.push(['contacts of every side, kind and sighting, and a complete fix', {...t, contacts: [
    ...WORDS.sides.map((side, i) => contact('s' + i, {side, probableSide: side, identified: true, name: 'X' + i, military: true, kind: 'escort'})),
    ...WORDS.kinds.map((kind, i) => contact('k' + i, {kind})),
    ...WORDS.sightings.map((method, i) => contact('m' + i, {method})),
    contact('f', {fix: {x: 1, y: 2, time: 1, vx: .5, vy: .5, positionSigma: 10, velocitySigma: .25, maneuverSigma: .008, source: 'observation'},
      sweepArea: {x: 0, y: 0, size: 900, time: 1}, depthEstimate: 40, courseEstimated: true}),
    contact('p', {passiveAt: 1, passiveBearing: 45, passiveX: 10, passiveY: 20}),
  ]}]);
  for (const mode of WORDS.droneModes) out.push(['the drone ' + mode, {...t, drone: {...t.drone, mode}}]);
  const [first, second] = WORDS.imagerProfiles;
  for (const [scribbler, painter] of [[null, first], [second, null], [first, second]]) out.push([`imagers ${scribbler}, ${painter}`, {...t, imagers: {scribbler, painter}}]);
  // Every status on a recon patrol, whose mission may end early, but the convoy's loss, which
  // only the convoy mission has.
  for (const status of WORDS.statuses) out.push(['a patrol ' + status, {...created[status === 'convoy-lost' ? 'wolf-in-the-henhouse' : 'recon'], status}]);
  out.push(['a route with a radius', {...t, route: {x: 100, y: 200, radius: 400}}]);
  out.push(['the mast traveling', {...t, scopeTravel: .4}]);
  out.push(['a frozen plot during a blackout', {...t, electricalFault:24, blackoutFix:{x:t.x,y:t.y,time:t.time-1}}]);
  out.push(['a torpedo track without a course and one with', {...t, torpedoTracks: [track(1), track(2, {inboundRun: true, fixes: 2, course: 90, arrival: 30})]}]);
  const convoy = saved(await page.createGame('wolf-in-the-henhouse', 3));
  out.push(['a convoy\'s pinned lamp report', {...convoy, convoy: {...convoy.convoy, number: 1,
    pin: {text: 'SUB NE 4 KM', x: 100, y: 200, radius: 2000, time: 0, sender: 'wren', number: 1}}}]);
  return out;
}

test('the shape names exactly the words the Elm simulation writes', () => {
  assert.deepEqual(WORDS.sides, ['friendly', 'hostile'], 'the words were read');
  assert.deepEqual([...SIDES].sort(), [...WORDS.sides].sort());
  assert.deepEqual([...VESSEL_KINDS].sort(), [...WORDS.kinds].sort());
  assert.deepEqual([...SIGHTINGS].sort(), [...WORDS.sightings].sort());
  assert.deepEqual([...DRONE_MODES].sort(), [...WORDS.droneModes].sort());
  assert.deepEqual([...STATUSES].sort(), [...WORDS.statuses].sort());
  assert.deepEqual([...WORDS.imagerProfiles].sort(), ['detail', 'survey']);
});

test('every world the worker sends fits the page\'s world shape, and together they show all of it', async () => {
  page.useElmSimulation(await elmSimulation(transport(), strict));
  const report = {problems: [], seen: new Set()};
  try {
    for (const [what, save] of await saves()) {
      const world = await page.restore(JSON.stringify(save));
      assert.ok(world, 'the worker restores ' + what);
      const before = report.problems.length;
      validate(pageWorldShape, world, report);
      assert.deepEqual(report.problems.slice(before), [], what);
    }
  } finally { page.useElmSimulation(null); }
  assert.deepEqual(pageWorldShape.points('$').filter(p => !report.seen.has(p)), [], 'declared, and shown by no world');
});

test('a shape reports a wrong type, a missing field and an unknown word by path, and what a value showed', async () => {
  const {record, list, num, str, oneOf, optional, nullable} = await import('../src/page-shape.js');
  const shape = record({a: num, b: list(record({c: oneOf('x', 'y'), d: optional(str)})), e: nullable(num)});
  const report = validate(shape, {a: 'one', b: [{c: 'x', d: 'here'}, {c: 'z'}], e: null});
  assert.deepEqual(report.problems, ['$.a: expected a number, got string', '$.b[].c: expected one of x, y, got "z"']);
  assert.deepEqual([...report.seen].sort(), ['$.b[].c=x', '$.b[].d present', '$.e null']);
  assert.deepEqual(shape.points('$'), ['$.b[].c=x', '$.b[].c=y', '$.b[].d present', '$.e null', '$.e value']);
  assert.deepEqual(validate(shape, {b: []}).problems, ['$.a: missing', '$.e: missing']);
});

test('a shape reads own fields on records with missing or shadowed prototypes', async () => {
  const {record, list, num, optional, str} = await import('../src/page-shape.js');
  const shape = record({depth: num, label: optional(str), tracks: list(num)});
  const prototypeFree = Object.assign(Object.create(null), {depth: -0, tracks: []});
  const shadowed = {depth: 2, tracks: [3], hasOwnProperty: false};
  assert.deepEqual(validate(shape, prototypeFree).problems, []);
  assert.deepEqual(validate(shape, shadowed).problems, []);
  const inherited = Object.assign(Object.create({depth: 10}), {label: undefined, tracks: []});
  assert.deepEqual(validate(shape, inherited).problems, [
    '$.depth: missing', '$.label: expected a string, got undefined',
  ]);
});

test('the worker checks the chart and sonar fields before adopting a patrol', async () => {
  const source = transport();
  let corrupt = true;
  const adapter = await elmSimulation({
    send: source.send,
    listen(listener) {
      source.listen(reply => {
        if (corrupt && reply.world) {
          reply.world.contacts[0] = {id: 'incomplete', range: 'unknown'};
          corrupt = false;
        }
        listener(reply);
      });
    },
  });
  await assert.rejects(adapter.create('recon', 21), /Invalid patrol snapshot: .*contacts\[\]\.range: expected a number/);
  const patrol = await adapter.create('recon', 22);
  assert.deepEqual(validate(pageWorldShape, patrol).problems, []);
});
