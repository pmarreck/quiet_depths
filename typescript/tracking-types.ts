// Listening-state contract retained after convoy tracking moved to Elm.
type Vessel = {x: number; y: number; kind: string; hull: number; incidental?: boolean};
type Listener = {x: number; y: number; noise: number; depth: number; systems: {sonar: number}; ships: readonly Vessel[]};
export type {Listener as TrackingListener};
