// A normalized worker snapshot as the page consumes it. Legacy inputs keep
// the broader World type; page-only settings and known wire alternatives are
// required here, together with the watch state the worker always supplies.
import type {World} from './patrol-world.ts';
import type {PageWorld} from './page-world.ts';
import type {Sim_Difficulty_Difficulty} from './elm-ports.ts';
import type {Photo} from './photos.ts';

// The page keeps these fields separately from the simulated world.
export const PAGE_FIELDS = ['photoArchive', 'photoSequence', 'captain'] as const;
export type PagePatrol=World&PageWorld&{photoArchive:Photo[];photoSequence:number;difficulty:Sim_Difficulty_Difficulty;watchWarnings:NonNullable<World['watchWarnings']>};
