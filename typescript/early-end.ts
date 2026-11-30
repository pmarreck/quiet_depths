// Extraction rules are computed in Elm and arrive with every worker world.
// The page only selects the reading for its current dialog latch.
import {readingsOf} from './worker-readings.ts';
export const earlyEndOffered = (s: object): boolean => readingsOf(s).extraction.offered;
export const partialCredit = (s: object): boolean => readingsOf(s).extraction.partialCredit;
export const extractionPrompt = (armed: boolean, s: object): {ask: boolean; armed: boolean} =>
  ({...readingsOf(s).extraction[armed ? 'whenArmed' : 'whenDisarmed']});
export function partialSummary(s: {mission: string}): string {
  const summary = readingsOf(s).extraction.partialSummary;
  if (summary === null) throw new Error('Mission ' + s.mission + ' has no partial credit');
  return summary;
}
