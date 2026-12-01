// Chart selection is computed in Elm; forecast geometry is re-exported from contact-readings.ts.
import {estimateAt} from './contact-readings.ts';
import {observedChartContacts,exactChartContacts} from './contact-display-cache.ts';
export {estimateAt};
// Timestamped observations are independent of live vessel state. All distances
// are meters; velocity is east/north m/s; ellipse angle is a compass bearing.

export interface Fix {
  x: number; y: number; time: number; vx: number; vy: number;
  positionSigma: number; velocitySigma: number; maneuverSigma: number; source?: string;
}
export interface Contact {
  id: string; x: number; y: number; range: number; bearing: number; confidence: number; age: number;
  label?: string; identified?: boolean; name?: string; side?: string; kind?: string; military?: boolean; method?: string;
  fix?: Fix; [key: string]: unknown;
}
// A ship may lack a depth, which elm/Sim/Ship.elm saves only when it has one.
type Ship = {id: string; name: string; kind: string; military: boolean; side?: string; hull: number; x: number; y: number; depth?: number; heading: number; speed: number};

// A contact the omniscient chart makes from a hostile ship it shows exactly: live, with a
// complete fix, and none of an observed contact's estimates (no bearing, sweep, probable side or
// estimated course), which the types say so a reader of either kind can ask for them.
export type ExactContact<V extends Ship> = {
  id: string; label: 'LIVE'; name: string; identified: true; kind: V['kind']; military: boolean; side: V['side']; age: 0; range: 1; exact: true;
  x: number; y: number; depthEstimate: number | undefined; fix: Fix; sweepArea?: undefined; probableSide?: undefined; courseEstimated?: undefined;
};
// The chart's contacts: the observed ones as given (the type each caller holds), and with the
// omniscient chart, an exact contact in place of each hostile it shows.
export function chartContacts<C extends {id: string; identified?: boolean; kind?: string; fix?: unknown; exact?: undefined}, V extends Ship>(
  s: {difficulty?: {omniscientChart?: boolean}; search?: unknown; contacts: C[]; ships: V[]; time: number}): ((C & {exact?: undefined}) | ExactContact<V>)[] {
  if (!s.difficulty?.omniscientChart) return s.contacts;
  const observed=observedChartContacts(s,s.contacts);
  const exact=exactChartContacts(s).map((c):ExactContact<V>=>({...c,label:'LIVE',identified:true,age:0,range:1,exact:true,kind:c.kind as V['kind'],side:c.side as V['side']}));
  return [...observed,...exact];
}

// Saved slice formerly inferred from applyReconPacket.
export interface ReconPacketPatrol {time: number; x: number; y: number; contacts?: Contact[]; nextId?: number}
