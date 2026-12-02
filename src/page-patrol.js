/** @typedef {object} World */
/** @typedef {World & object & {
 * photoArchive: import('./photos.js').Photo[],
 * photoSequence: number,
 * difficulty: object,
 * watchWarnings: NonNullable<World['watchWarnings']>
 * }} PagePatrol */

// The browser owns these fields separately from the simulated world.
export const PAGE_FIELDS = /** @type {const} */ (['photoArchive', 'photoSequence', 'captain']);
