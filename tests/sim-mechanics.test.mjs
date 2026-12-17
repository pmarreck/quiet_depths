import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as mech from '../src/mechanics.js';
import * as mechanicsReference from './mechanics-reference.mjs';
import {floorSurface, FLOOR_WIDTH, FLOOR_SEGMENTS} from '../src/seafloor.js';
import {floorSurface as originalFloor, FLOOR_WIDTH as originallyWide, FLOOR_SEGMENTS as originalSegments} from './coast-reference.mjs';
import {tetherAttachment} from '../src/tether.js';
import {tetherOffset} from '../src/page-catalog.js';
import {elm, sameResults, seeded} from './sim-harness.mjs';

const nums = random => [0, -0, 1, -1, 359.999, 360, 540, -540, 1e6, NaN, ...Array.from({length: 600}, () => (random() - .5) * 2000)];

test('Elm mechanics geometry matches the renderer', async () => {
  const random = seeded(81), n = nums(random), pt = () => ({x: (random() - .5) * 9000, y: (random() - .5) * 9000, depth: random() * 300});
  const agree = async (name, cases) => {
    const expected = cases.map(args => mechanicsReference[name](...args));
    sameResults(await elm('mechanics.' + name, cases), expected);
    sameResults(cases.map(args => mech[name](...args)), expected);
  };
  const triples = n.map(v => [v, (random() - .5) * 100, 50 + random() * 100]).concat([[NaN, 0, 1], [5, 10, 0], [-0, 0, 1]]);
  await agree('clamp', triples);
  const oldRadians = n.map(mechanicsReference.rad);
  assert.equal(oldRadians[1], -0);
  assert.ok(Number.isNaN(oldRadians[9]));
  const radians = oldRadians.map((angle, i) => i === 1 || i === 9 ? 0 : angle);
  sameResults(await elm('mechanics.rad', n.map(v => [v])), radians);
  sameResults(n.map(mech.rad), radians);
  const pairs = n.map(v => [v, n[Math.floor(random() * n.length)]]);
  await agree('delta', pairs);
  const points = Array.from({length: 800}, () => [pt(), pt()]).concat([[{x: 1, y: 2, depth: 3}, {x: 1, y: 2, depth: 3}]]);
  for (const name of ['bearing','distance','separation']) await agree(name,points);

});

test('Elm capsule contact matches the renderer geometry', async () => {
  const random = seeded(82), contacts = [];
  for (let i = 0; i < 4000; i++) {
    const body = {x: (random() - .5) * 200, y: (random() - .5) * 200, depth: 40 + random() * 40, heading: random() * 360};
    if (random() < .8) body.pitch = random() < .05 ? NaN : (random() - .5) * .6;
    const point = {x: body.x + (random() - .5) * 80, y: body.y + (random() - .5) * 80, depth: body.depth + (random() - .5) * 20};
    contacts.push([point, body, [27.5, 45, 108][i % 3], [5, 9, 16][i % 3], random() < .5 ? .7 : 3]);
  }
  // On the centerline, half a micrometer off it, and exactly touching (5 + 0.7 = 5.7).
  contacts.push([{x: 3, y: 4, depth: 50}, {x: 3, y: 4, depth: 50, heading: 30, pitch: .1}, 27.5, 5, .7],
    [{x: -5e-7, y: 0, depth: 50}, {x: 0, y: 0, depth: 50, heading: 0, pitch: 0}, 27.5, 5, .7], [{x: 5.7, y: 0, depth: 50}, {x: 0, y: 0, depth: 50, heading: 0, pitch: 0}, 27.5, 5, .7]);
  const expected = contacts.map(c => mechanicsReference.capsuleContact(...c));
  assert.ok(expected.filter(Boolean).length > 400, 'the corpus includes contacts');
  sameResults(await elm('mechanics.capsuleContact', contacts), expected);
  sameResults(contacts.map(c => mech.capsuleContact(...c)), expected);

});

test('an indeterminate capsule cannot produce a contact normal', async () => {
  const point = {x: 0, y: 0, depth: 45};
  const body = {x: 0, y: 0, depth: 45, heading: 0, pitch: 0};
  const invalid = [
    [point, {...body, heading: Infinity}, 27.5, 5, .7],
    [point, {...body, heading: NaN}, 27.5, 5, .7],
    [point, {...body, heading: Number.MAX_VALUE}, 27.5, 5, .7],
    [{...point, x: NaN}, body, 27.5, 5, .7],
    [point, body, 27.5, Infinity, .7],
  ];
  assert.ok(invalid.every(args => mechanicsReference.capsuleContact(...args) !== null));
  const expected = invalid.map(() => null);
  assert.deepEqual(await elm('mechanics.capsuleContact', invalid), expected);
  assert.deepEqual(invalid.map(args => mech.capsuleContact(...args)), expected);
});

test('the Elm seafloor and ROV attachment geometry match independent renderer calculations', async () => {
  const random = seeded(83);
  assert.deepEqual((await elm('seafloor.constants'))[0], {FLOOR_WIDTH, FLOOR_SEGMENTS});
  assert.equal(FLOOR_WIDTH,originallyWide);
  assert.equal(FLOOR_SEGMENTS,originalSegments);
  const cell = FLOOR_WIDTH / FLOOR_SEGMENTS, floors = [];
  // Points on and beside each triangle's shared diagonal, and random ones.
  for (let i = 0; i < 300; i++) {
    const col = Math.floor(random() * 140), row = Math.floor(random() * 140), f = random();
    const west = col * cell - 8000, top = 8000 - row * cell;
    floors.push([west + f * cell, top - (1 - f) * cell, i % 3 ? 4242 : null], [west + f * cell, top - (1 - f) * cell - 1e-9, 4242]);
  }
  for (let i = 0; i < 2000; i++) floors.push([(random() - .5) * 20000, (random() - .5) * 20000, i % 4 ? Math.floor(random() * 2 ** 32) : null]);
  const surfaces=floors.map(([x,north,seed])=>originalFloor(x,north,seed??undefined));
  sameResults(await elm('seafloor.floorSurface', floors),surfaces);
  sameResults(floors.map(([x,north,seed])=>floorSurface(x,north,seed??undefined)),surfaces);
  assert.deepEqual((await elm('vehicleStatus.constants'))[0], {SURFACE_DEPTH: 1});
  const depths = [-5, 0, 1, 1.0001, 30, NaN, Infinity].map(d => [{depth: d}]);
  sameResults(await elm('vehicleStatus.isSurfaced', depths), depths.map(([s]) => Number.isFinite(s.depth) && s.depth <= 1));
  const hulls = Array.from({length: 600}, () => {const h = {x: random() * 100, y: random() * 100, heading: random() * 360, depth: random() * 300 - 5, pitch: (random() - .5) * .3}; if (random() < .5) h.roll = (random() - .5) * .3; return [h];});
  const anchors=hulls.map(([h])=>{
    const {side,forward,down}=tetherOffset;
    const angle=h.heading*Math.PI/180, sn=Math.sin(angle), cs=Math.cos(angle);
    const cp=Math.cos(h.pitch||0), sp=Math.sin(h.pitch||0);
    const cr=Math.cos(h.roll||0), sr=Math.sin(h.roll||0);
    const right=side*cr+down*sr, below=down*cr-side*sr, ahead=forward*cp+below*sp;
    return {x:h.x+right*cs+ahead*sn,y:h.y-right*sn+ahead*cs,depth:h.depth-forward*sp+below*cp};
  });
  sameResults(await elm('vehicleStatus.tetherAttachment', hulls),anchors);
  sameResults(hulls.map(([h])=>tetherAttachment(h)),anchors);
});
