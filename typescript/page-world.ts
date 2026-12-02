// The patrol as the page reads it: the save's shape, which the Elm simulation's worker sends
// after every command and the page keeps as its mirror (typescript/elm-simulation.js). Each
// field is written as elm/Sim/WorldEncoder.elm and the encoders it calls write it, and only
// the fields the page reads are named; the mirror carries the rest too. The types the page is
// checked against are inferred from these shapes, and tests/page-world.test.mjs validates real
// worlds from the worker against them, requiring every optional field, word and nullable
// alternative to appear, so a declaration cannot drift from what the worker sends. The page's
// strict TypeScript grows this a stage at a time (docs/plan_context/simulation-to-elm.md, "app.js
// to strict TypeScript, in stages").
import {bool, list, namedContract, nullable, num, oneOf, optional, record, str} from './page-shape.ts';
import type {TypeOf} from './page-shape.ts';

export const SIDES = ['friendly', 'hostile'] as const;
export const VESSEL_KINDS = ['merchant', 'escort', 'fishing', 'carrier', 'sub'] as const;
export const SIGHTINGS = ['visual', 'passive', 'active', 'lights', 'lamp', 'satellite'] as const;
export const DRONE_MODES = ['stowed', 'remote', 'return', 'lost'] as const;
export const STATUSES = ['patrol', 'won', 'lost', 'partial', 'withdrawn', 'compromised', 'expired', 'convoy-lost'] as const;

const point = record({x: num, y: num});

// elm/Sim/Contact.elm `encode`, `encodeFix`.
export const contactShape = record({
  id: str, label: str, x: num, y: num, range: num, bearing: num, confidence: num, age: num,
  identified: optional(bool), name: optional(str), side: optional(oneOf(...SIDES)), probableSide: optional(oneOf(...SIDES)),
  kind: optional(oneOf(...VESSEL_KINDS)), military: optional(bool), method: optional(oneOf(...SIGHTINGS)),
  fix: optional(record({
    x: num, y: num, time: num, vx: optional(num), vy: optional(num), positionSigma: optional(num), velocitySigma: optional(num),
    maneuverSigma: optional(num), source: optional(str),
  })),
  sweepArea: optional(record({x: num, y: num, size: num, time: num})),
  // The last passive bearing and where it was taken, which a convoy lamp report is matched against.
  passiveAt: optional(num), passiveBearing: optional(num), passiveX: optional(num), passiveY: optional(num),
  depthEstimate: optional(num), courseEstimated: optional(bool),
});

// elm/Sim/Ship.elm `encode`, the fields the page reads.
export const shipShape = record({
  id: str, name: str, kind: oneOf(...VESSEL_KINDS), military: bool, side: optional(oneOf(...SIDES)),
  hull: num, x: num, y: num, depth: optional(num), heading: num, speed: num,
  wreckMark: optional(record({x: num, y: num, observed: bool})),
});

// elm/Sim/SaveParts.elm `encodeTrack`.
export const torpedoTrackShape = record({
  id: num, time: num, x: num, y: num, depth: num, speed: num, inboundRun: bool, fixes: num,
  activeAt: num, activeX: num, activeY: num, course: nullable(num),
});

// elm/Sim/SaveParts.elm `encodeEstimate`: a lamp report's estimate of a sender's position.
export const lampEstimateShape = record({text: str, x: num, y: num, radius: num, time: num, sender: str, number: num});

export const pageWorldShape = namedContract('patrol', record({
  status: oneOf(...STATUSES), patrol: record({seed: num}),
  time: num, x: num, y: num, depth: num, heading: num, pitch: num, pingAge: num, scope: bool, scopeAngle: num, scopeTravel: optional(num),
  wavePhase: optional(num), mission: str, phase: str,
  blackoutFix: optional(record({x: num, y: num, time: num})),
  lightning: list(record({time: num, x: num, y: num})),
  systems: record({sonar: num, periscope: num}),
  imagers: record({scribbler: nullable(oneOf('survey', 'detail')), painter: nullable(oneOf('survey', 'detail'))}),
  contacts: list(contactShape),
  ships: list(shipShape),
  torpedoTracks: list(torpedoTrackShape),
  soundBearings: list(record({x: num, y: num, bearing: num, time: num, kind: str})),
  route: nullable(record({x: num, y: num, radius: optional(num)})),
  home: point,
  departure: optional(point),
  site: nullable(record({x: num, y: num, depth: num, name: str})),
  search: optional(record({x: num, y: num, radius: num, located: bool})),
  battle: optional(record({areas: list(record({x: num, y: num, radius: num, label: str}))})),
  convoy: optional(record({pin: nullable(lampEstimateShape)})),
  drone: record({mode: oneOf(...DRONE_MODES), x: num, y: num}),
  // Restore fills in a missing sailing day (elm/Sim/RestoreChecks.elm), so the mirror always has one.
  environment: record({startDay: num, chartSeed: optional(num), startHour: num, startWeather: str, changing: bool, seed: num}),
}));

export type PageContact = TypeOf<typeof contactShape>;
export type PageShip = TypeOf<typeof shipShape>;
export type PageTorpedoTrack = TypeOf<typeof torpedoTrackShape>;
export type PageWorld = TypeOf<typeof pageWorldShape>;
