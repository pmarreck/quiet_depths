import {test} from 'node:test';
import * as suspicion from '../src/suspicion.js';
import {elm, sameResults} from './sim-harness.mjs';

const ids = ['kestrel', 'gull-2', 'A', '', 'ship 🚢', '\ud800lone', 'lone\udc00', '🚢🚢x'];

test('Elm reads each code point as JavaScript for..of does', async () => {
  const texts = [...ids, '􏿿\ud800', '\udc00𐀀', ...Array.from({length: 2000}, (_, i) => String.fromCharCode(...Array.from({length: i % 9}, (_, j) => (i * 7919 + j * 104729) % 3 ? 0x61 + j : 0xd7f0 + ((i + j) * 37) % 0x830)))];
  sameResults(await elm('text.codePointUnits', texts.map(t => [t])), texts.map(t => Array.from(t, c => c.charCodeAt(0))));
});

test('Elm suspicion labels match the page at every threshold', async () => {
  const labels = [];
  for (const level of [0, 11.999, 12, 29.99, 30, 59.99, 60, 100, NaN]) for (const ships of [[], [{tracking: 'tracking'}], [{tracking: null}, {}], [{tracking: 'lost'}]]) labels.push([level, ships]);
  sameResults(await elm('suspicion.suspicionLabel', labels), labels.map(([l, ships]) => suspicion.suspicionLabel(l, ships)));
});
