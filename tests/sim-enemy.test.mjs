import {test} from 'node:test';
import {elm, sameResults} from './sim-harness.mjs';

const ids = ['kestrel', 'gull-2', 'A', '', 'ship 🚢', '\ud800lone', 'lone\udc00', '🚢🚢x'];

test('Elm reads each code point as JavaScript for..of does', async () => {
  const texts = [...ids, '􏿿\ud800', '\udc00𐀀', ...Array.from({length: 2000}, (_, i) => String.fromCharCode(...Array.from({length: i % 9}, (_, j) => (i * 7919 + j * 104729) % 3 ? 0x61 + j : 0xd7f0 + ((i + j) * 37) % 0x830)))];
  sameResults(await elm('text.codePointUnits', texts.map(t => [t])), texts.map(t => Array.from(t, c => c.charCodeAt(0))));
});
