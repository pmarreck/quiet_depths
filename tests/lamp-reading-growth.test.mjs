import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLampReadingProbe} from './lamp-reading-probe.mjs';
const sizes = [32, 64, 128, 256];
const linear = counts => {
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] / counts[i - 1] <= 2.1, 'doubling input stays within linear work');
};

test('lamp ship lookup and bearing association traverse their independent inputs once', () => {
  const measure = createLampReadingProbe();
  for (const axis of ['ships', 'contacts']) {
    const counts = sizes.map(n => measure(n, 31, axis));
    assert.deepEqual(counts, sizes);
    linear(counts);
  }
});

test('quadratic lamp filters are rejected while preserving every projected answer', () => {
  const measure = createLampReadingProbe({quadraticControl: true});
  for (const axis of ['ships', 'contacts']) assert.throws(() => linear([32, 64].map(n => measure(n, 31, axis))), /linear work/);
});
