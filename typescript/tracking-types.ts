// Listening-state contract retained after convoy tracking moved to Elm.
type Vessel = {x: number; y: number; kind: string; hull: number; incidental?: boolean};
type Listener = {x: number; y: number; noise: number; depth: number; systems: {sonar: number}; ships: readonly Vessel[]};
export type {Listener as TrackingListener};

export interface Fix {
  x: number; y: number; time: number; vx: number; vy: number;
  positionSigma: number; velocitySigma: number; maneuverSigma: number; source?: string;
}
export interface Contact {
  id: string; x: number; y: number; range: number; bearing: number; confidence: number; age: number;
  label?: string; identified?: boolean; name?: string; side?: string; kind?: string; military?: boolean; method?: string;
  fix?: Fix; [key: string]: unknown;
}
export interface ReconPacketPatrol {time: number; x: number; y: number; contacts?: Contact[]; nextId?: number}
