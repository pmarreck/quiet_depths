// Bow tube rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
export type BowTube = 'port' | 'starboard';
type ReadyTimes = Record<BowTube, number>;

interface TubeState {
  time: number;
  torps: number; // Total remaining, including rounds already in the tubes.
  tubeReadyAt: ReadyTimes;
}

export function torpedoTubes(state: TubeState): Record<BowTube, number | null> & {next: BowTube | null} {
  return {...readingsOf(state).tubes};
}
