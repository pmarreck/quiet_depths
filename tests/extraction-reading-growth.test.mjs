import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReadingProbe} from './extraction-reading-probe.mjs';

const sizes = [32, 64, 128, 256];
const linear = counts => {
  for (let i = 1; i < counts.length; i++)
    assert.ok(counts[i] / counts[i - 1] <= 2.1, 'doubling input stays within linear work');
};

test('extraction lookup and photograph traversal work scale linearly on separate axes', () => {
  const measure = createReadingProbe();
  for (const axis of ['ships', 'photos']) {
    const counts = sizes.map(n => measure(n, 31, axis));
    linear(counts);
    assert.ok(counts.at(-1) > counts[0], 'the growing input was traversed');
  }
});

test('a quadratic lookup is rejected even when every reading is still correct', () => {
  const measure = createReadingProbe({quadraticControl: true});
  // Each measurement also validates the returned credit and summary.
  const counts = [32, 64].map(n => measure(n, 31, 'ships'));
  assert.throws(() => linear(counts), /linear work/);
});

test('weapon readings visit each contact once and reject repeated unchanged calculations', () => {
  const measure = createReadingProbe();
  const counts = sizes.map(n => measure(n, 31, 'contacts'));
  assert.deepEqual(counts, sizes);
  linear(counts);
  const repeated = createReadingProbe({quadraticControl: true});
  assert.throws(() => linear([32, 64].map(n => repeated(n, 31, 'contacts'))), /linear work/);
});
