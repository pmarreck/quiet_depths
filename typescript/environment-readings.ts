// Weather is computed once in the worker. Pictures carry a separate channel
// because a replay picture is deliberately not a complete patrol snapshot.
import {bool, nullable, num, oneOf, optional, record, str} from './page-shape.ts';
import type {TypeOf} from './page-shape.ts';
const direction = record({x: num, y: num, z: num});
export const environmentShape = record({
  cloud: num, rain: num, storm: num, waveScale: num, waveSpeed: num, wind: num, visibility: num,
  sampledAt: optional(num), wavePhase: optional(num), weather: str, weatherId: str,
  hour: num, sunAltitude: num, daylight: num, twilight: num, phase: str, fog: num,
  date: str, holiday: nullable(oneOf('christmas', 'new-year')), day: num, cycle: num, illumination: num,
  moonDirection: direction, clearLight: num, moonLight: num, sunDirection: direction,
  opticalRange: num, subVisualRange: num, lightRange: num, navigationLights: bool, seaState: num, flash: num,
});
export type Environment = TypeOf<typeof environmentShape>;
const environments = new WeakMap<object, Environment>();
const copy = (e: Environment): Environment => ({...e, moonDirection: {...e.moonDirection}, sunDirection: {...e.sunDirection}});

// Called only after the complete worker reply has passed its boundary schema.
export function rememberEnvironment(world: object, value: Environment): void {
  environments.set(world, copy(value));
}
export function environmentReading(world: object): Environment {
  const value = environments.get(world);
  if (!value) throw new Error('This picture has no worker environment reading');
  return copy(value);
}
export const hasEnvironment = (world: object): boolean => environments.has(world);

// The picture's wave phase belongs to its own clock, including after playback
// reaches the last recorded frame. No simulation rules run during this copy.
export function carryEnvironment(from: object, to: {time: number; wavePhase?: number}): void {
  const value = environmentReading(from);
  if (to.wavePhase === undefined) {delete value.wavePhase; delete value.sampledAt;}
  else {value.wavePhase = to.wavePhase; value.sampledAt = to.time;}
  rememberEnvironment(to, value);
}
