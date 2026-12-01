// Mirrored in elm/Sim/TrackEstimates.elm until the simulation moves to Elm: change both; tests/sim-*.test.mjs hold them equal.
import {estimateAt} from './contact-readings.ts';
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
  const identified = s.search ? new Set(s.contacts.filter(c => c.identified || c.kind === 'sub' && c.fix).map(c => c.id)) : null;
  const hostile = new Set(s.ships.filter(ship => ship.military && ship.side !== 'friendly' && (!identified || identified.has(ship.id))).map(ship => ship.id));
  const observed = s.contacts.filter(contact => !hostile.has(contact.id));
  const exact = s.ships.filter(ship => hostile.has(ship.id) && ship.hull > 0).map((ship): ExactContact<V> => ({
    id: ship.id, label: 'LIVE', name: ship.name, identified: true, kind: ship.kind, military: ship.military, side: ship.side, age: 0, range: 1, exact: true,
    x: ship.x, y: ship.y, depthEstimate: ship.kind === 'sub' ? ship.depth : undefined,
    fix: {time: s.time, x: ship.x, y: ship.y, vx: Math.sin(ship.heading * Math.PI / 180) * ship.speed * .514444,
      vy: Math.cos(ship.heading * Math.PI / 180) * ship.speed * .514444, positionSigma: 0, velocitySigma: 0, maneuverSigma: 0},
  }));
  return [...observed, ...exact];
}

// Saved slice formerly inferred from applyReconPacket.
export interface ReconPacketPatrol {time: number; x: number; y: number; contacts?: Contact[]; nextId?: number}
