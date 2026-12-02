import {renderMath, weatherEffects} from './render-math-elm.js';
import {readingsOf} from './worker-readings.ts';

/** @typedef {import('./combat-types.ts').Blast} Blast */

/** @param {Blast} charge @returns {number} */
export const chargeAltitude = charge => weatherEffects({kind: 'altitude', charge});
/** @param {object} patrol */
export const maxRun = patrol => readingsOf(patrol).combat.maxRun;
/** @param {object} patrol */
export const armingTime = patrol => readingsOf(patrol).combat.armingTime;

/** @param {object} patrol @param {{id: string}} contact @returns {number} */
export function firingBearing(patrol, contact) {
  const bearing = renderMath({operation: 'firingBearingReading', id: contact.id, readings: readingsOf(patrol).combat.firingBearings});
  if (bearing === null) throw new Error('The worker has no firing bearing for contact ' + contact.id);
  return bearing;
}
