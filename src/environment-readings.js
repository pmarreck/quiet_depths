// Weather is computed once in the worker. Pictures carry a separate channel
// because a replay picture is deliberately not a complete patrol snapshot.
const environments = new WeakMap();
const copy = e => ({...e, moonDirection: {...e.moonDirection}, sunDirection: {...e.sunDirection}});

// Called only after the complete worker reply has passed its boundary schema.
export function rememberEnvironment(world, value) {
  environments.set(world, copy(value));
}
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
