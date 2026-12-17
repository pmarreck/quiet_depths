// Event data comes from elm/Sim/ReplayEvents.elm. Keep the listener associated
// with the native patrol object for as long as that object remains live.

/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {{kind: 'ground' | 'collision' | 'blast' | 'torpedo' | 'near-miss' | 'collapse' | 'sinking', point: Point, heading?: number, target?: string, shot?: number, enemy?: boolean}} ReplayEvent */
/** @typedef {{mark(time: number, event: ReplayEvent): void}} ReplayListener */

/** @type {WeakMap<object, ReplayListener>} */
const listeners = new WeakMap();

/** @param {object} world @param {ReplayListener} listener */
export function listenForReplayEvents(world, listener) {
  listeners.set(world, listener);
}

/** @param {object} world @param {number} time @param {ReplayEvent} event */
export function markReplay(world, time, event) {
  listeners.get(world)?.mark(time, event);
}
