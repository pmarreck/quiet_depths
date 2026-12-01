// Reconnaissance rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import type {Recon, ReconWorld, Area} from './recon-types.ts';
export type {Recon} from './recon-types.ts';
// Which square to draw is page selection state, independent of task eligibility.
export function reconAreaForDisplay(recon: Recon, selected?: Area | null) {
  return ['idle', 'complete', 'failed'].includes(recon.phase) ? selected || recon.area : recon.area;
}
export const reconStatus = (s: ReconWorld) => ({...readingsOf(s).recon.panel});
export const reconFootprint = (s: object): number => readingsOf(s).recon.footprint;
