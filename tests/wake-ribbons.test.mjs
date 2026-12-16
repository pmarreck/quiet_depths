import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WakeRibbons} from '../src/wake-ribbons.js';

const water = {waveScale: 0, waveSpeed: 1};
const current = {x: 0, y: 0, depth: 40, heading: 0, pitch: 0, speed: 0, scope: false, time: 30};
const crossing = (time, heading = 0) => ({x: 0, y: time, time, heading, width: 1, strength: 0.64});

test('a recent wake joins four rows with the original winding on both sides', () => {
  const ribbons = new WakeRibbons();
  assert.equal(ribbons.update({...current, wake: [crossing(29), crossing(30)]}, water), 96);
  assert.deepEqual([...ribbons.indices.slice(0, 24)], [
    0, 6, 1, 1, 6, 7, 1, 7, 2, 2, 7, 8,
    3, 9, 4, 4, 9, 10, 4, 10, 5, 5, 10, 11,
  ]);
  assert.deepEqual([...ribbons.foam.slice(24, 30)], [0, Math.fround(0.752), 0, 0, Math.fround(0.752), 0]);
  assert.ok(ribbons.positions[3] < 0 && ribbons.positions[12] > 0);
  assert.equal(ribbons.positions[73], Math.fround(0.105));
});

test('wake rows break at sharp turns and old crossings are filtered before joining', () => {
  const ribbons = new WakeRibbons();
  assert.equal(ribbons.update({...current, wake: [crossing(29), crossing(30, 90)]}, water), 0);
  assert.equal(ribbons.update({...current, wake: [crossing(2), crossing(4), crossing(5)]}, water), 24);
  assert.equal(ribbons.foam[1], 0);
  assert.ok(ribbons.foam[7] > 0);
  assert.equal(ribbons.update({...current, wake: [crossing(27), crossing(29)]}, water), 0);
});

test('the projected mask preserves the full 3D footprint and uploads only the active strip', async () => {
  const {WakeFoam} = await import('../src/wake-foam.js');
  const T = await import('../vendor/three.module.js');
  const full = new WakeRibbons(), mask = new WakeFoam(T);
  const sea = {waveScale: 2.4, waveSpeed: 1.3};
  const geometry = mask.geometry;
  for (const times of [[8, 9, 19, 20, 21, 22, 29, 30], [24, 25, 30], [29, 30]]) {
    const boat = {...current, wake: times.map(t => crossing(t))};
    const count = full.update(boat, sea);
    mask.update(boat, sea, false, 1);
    assert.equal(geometry.drawRange.count, count);
    const indices = full.indices.slice(0, count);
    assert.deepEqual(geometry.index.array.slice(0, count), indices);
    const vertices = Math.max(...indices) + 1;
    assert.deepEqual(geometry.index.updateRanges, [{start: 0, count}]);
    for (const attribute of Object.values(geometry.attributes)) {
      assert.deepEqual(attribute.updateRanges, [{start: 0, count: vertices * attribute.itemSize}]);
    }
    const {position, foam} = geometry.attributes;
    for (const i of indices) {
      assert.equal(position.getX(i), full.positions[3 * i]);
      assert.equal(position.getZ(i), full.positions[3 * i + 2]);
      assert.equal(foam.getX(i), full.foam[i]);
      assert.equal(position.getY(i), Math.fround(.105));
    }
    assert.ok(indices.some(i => position.getY(i) !== full.positions[3 * i + 1]));
  }
  mask.update({...current, wake: [crossing(29), crossing(30)]}, sea, true, 1);
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(mask.mesh.visible, false);
});
