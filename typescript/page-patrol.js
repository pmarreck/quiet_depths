/** @typedef {import('./patrol-world.ts').World} World */
/** @typedef {World & import('./page-world.ts').PageWorld & {
 * photoArchive: import('./photos.ts').Photo[],
 * photoSequence: number,
 * difficulty: import('./elm-ports.ts').Sim_Difficulty_Difficulty,
 * watchWarnings: NonNullable<World['watchWarnings']>
 * }} PagePatrol */

// The browser owns these fields separately from the simulated world.
export const PAGE_FIELDS = /** @type {const} */ (['photoArchive', 'photoSequence', 'captain']);
