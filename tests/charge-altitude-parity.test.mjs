import {test} from 'node:test';
import {chargeAltitude} from '../src/combat.js';
import {elm, sameResults} from './sim-harness.mjs';

function previousAltitude(charge) {
  if (charge.exploded) return -charge.depth;
  const elapsed = Math.max(0, Math.min(charge.totalDelay, charge.totalDelay - charge.delay));
  const air = charge.airTime || 0;
  if (air && elapsed < air) return (charge.airHeight || 0) * (1 - (elapsed / air) ** 2);
  const progress = (elapsed - air) / Math.max(.001, charge.totalDelay - air);
  return -charge.depth * Math.max(0, Math.min(1, progress)) || 0;
}

test('simulation and renderer charge altitudes preserve the prior geometry', async () => {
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
  const expected = charges.map(previousAltitude);
  sameResults(await elm('combat.chargeAltitude', charges.map(c => [c])), expected);
  sameResults(charges.map(chargeAltitude), expected);
});
