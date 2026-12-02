// Weather is computed once in the worker. Pictures carry a separate channel
// because a replay picture is deliberately not a complete patrol snapshot.
import {bool, nullable, num, oneOf, optional, record, str} from './page-shape.ts';
const direction = record({x: num, y: num, z: num});
export const environmentShape = record({
  cloud: num, rain: num, storm: num, waveScale: num, waveSpeed: num, wind: num, visibility: num,
  sampledAt: optional(num), wavePhase: optional(num), weather: str, weatherId: str,
  hour: num, sunAltitude: num, daylight: num, twilight: num, phase: str, fog: num,
  date: str, holiday: nullable(oneOf('christmas', 'new-year')), day: num, cycle: num, illumination: num,
  moonDirection: direction, clearLight: num, moonLight: num, sunDirection: direction,
  opticalRange: num, subVisualRange: num, lightRange: num, navigationLights: bool, seaState: num, flash: num,
});
/** @typedef {import('./page-shape.ts').TypeOf<typeof environmentShape>} Environment */
/** @type {WeakMap<object, Environment>} */
const environments = new WeakMap();
/** @param {Environment} e @returns {Environment} */
const copy = e => ({...e, moonDirection: {...e.moonDirection}, sunDirection: {...e.sunDirection}});

// Called only after the complete worker reply has passed its boundary schema.
/** @param {object} world @param {Environment} value */
export function rememberEnvironment(world, value) {
  environments.set(world, copy(value));
}
/** @param {object} world @returns {Environment} */
export function environmentReading(world) {
  const value = environments.get(world);
  if (!value) throw new Error('This picture has no worker environment reading');
  return copy(value);
}
/** @param {object} world */
export const hasEnvironment = world => environments.has(world);

// The picture's wave phase belongs to its own clock, including after playback
// reaches the last recorded frame. No simulation rules run during this copy.
/** @param {object} from @param {{time: number, wavePhase?: number}} to */
export function carryEnvironment(from, to) {
  const value = environmentReading(from);
  if (to.wavePhase === undefined) {delete value.wavePhase; delete value.sampledAt;}
  else {value.wavePhase = to.wavePhase; value.sampledAt = to.time;}
  rememberEnvironment(to, value);
}
