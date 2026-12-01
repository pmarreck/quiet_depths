// Disciplinary findings are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
import type {ReportVessel as Ship} from './patrol-report-types.ts';
export function disciplinaryFinding(s: {ships: Ship[]; patrol: {seed: number}}) {
  const value = readingsOf(s).finding;
  return value === null ? null : {...value};
}
