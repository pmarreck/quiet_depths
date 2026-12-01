// Signal rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
export type {Estimate, Transmission, LampFix} from './signal-lamp-types.ts';
export const lampLit = (s: object): boolean => readingsOf(s).lamp.lit;
export const copyPercent = (s: object): number => readingsOf(s).lamp.copyPercent;
export const lampRange = (s: object): number => readingsOf(s).lamp.range;
export const matchingBearing = (s: object): string | undefined => readingsOf(s).lamp.pin?.contact ?? undefined;
export function reportRadius(s: object): number {
  const pin = readingsOf(s).lamp.pin;
  if (!pin) throw new Error('This worker world has no lamp pin');
  return pin.radius;
}
