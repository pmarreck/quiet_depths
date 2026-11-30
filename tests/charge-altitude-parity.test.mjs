// This per-frame renderer geometry intentionally stays paired with Elm.
import {test} from 'node:test';
import {chargeAltitude} from '../src/combat.js';
import {elm, sameResults} from './sim-harness.mjs';

test('charge-altitude geometry matches Elm over every palette and near-zero sinking interval', async () => {
  const charges = [], add = fields => charges.push({id: 1, x: 0, y: 0, age: 0, ...fields});
  for (const depth of [15, 60]) for (const delay of [0, 1, 4, 8])
    for (const totalDelay of [4, 8]) for (const exploded of [false, true])
      for (const kind of ['bomb', 'charge']) for (const airTime of [undefined, 0, 2, 3.5])
        for (const airHeight of [undefined, 0, 70, 180])
          add({depth, delay, totalDelay, exploded, kind,
            ...(airTime === undefined ? {} : {airTime}), ...(airHeight === undefined ? {} : {airHeight})});
  for (const totalDelay of [4, 8]) for (const margin of [0, .0005, .005])
    for (const delay of [0, .002, .004]) for (const depth of [15, 60])
      for (const exploded of [false, true]) for (const kind of ['bomb', 'charge'])
        add({depth, delay, totalDelay, exploded, kind, airTime: totalDelay - margin, airHeight: 120});
  sameResults(await elm('combat.chargeAltitude', charges.map(c => [c])), charges.map(chargeAltitude));
});
