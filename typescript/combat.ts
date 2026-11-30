// Mirrored geometry in elm/Sim/Combat.elm: change both; tests/charge-altitude-parity.test.mjs holds them equal.
// Only charge-altitude geometry stays paired. Weapon rules arrive from Elm.
import {clamp} from './mechanics.ts';
import {readingsOf} from './worker-readings.ts';
import type {Blast} from './combat-types.ts';

export function chargeAltitude(charge: Blast): number {
  if (charge.exploded) return -charge.depth;
  const elapsed = clamp(charge.totalDelay - charge.delay, 0, charge.totalDelay), air = charge.airTime || 0;
  if (air && elapsed < air) return (charge.airHeight || 0) * (1 - (elapsed / air) ** 2);
  return -charge.depth * clamp((elapsed - air) / Math.max(.001, charge.totalDelay - air), 0, 1) || 0;
}

export const maxRun = (s: object): number => readingsOf(s).combat.maxRun;
export const armingTime = (s: object): number => readingsOf(s).combat.armingTime;
export function firingBearing(s: object, contact: {id: string}): number {
  const reading = readingsOf(s).combat.firingBearings.find(v => v.id === contact.id);
  if (!reading) throw new Error('The worker has no firing bearing for contact ' + contact.id);
  return reading.bearing;
}
