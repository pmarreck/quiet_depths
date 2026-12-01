// Torpedo threat readings are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
// Observations of simulated game pieces. Keep them out of the vessel contact
// list so a sonar return never becomes a selectable ship or weapon target.
type Position = {x:number; y:number; depth:number};
interface Echo extends Position {id:number; time:number; speed:number; inboundRun:boolean}
interface Track extends Echo {arrival:number|null; fixes:number; activeAt:number; activeX:number; activeY:number; course:number|null}
export interface Watch extends Position {time:number; torpedoTracks:Track[]}
export const threats = (s: Watch): Track[] => readingsOf(s).watch.threats.map(t => ({...t}));
export function etaText(arrival:number, now:number, rate:number, paused:boolean){
  const seconds=Math.max(0,Math.ceil(arrival-now));
  return seconds+' patrol s ('+(paused?'paused':Math.ceil(seconds/rate)+' real s')+')';
}
