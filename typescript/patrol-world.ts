// Ship, with restore's checks on a saved ship, is mirrored in elm/Sim/Ship.elm until the simulation moves to Elm: change both.
// The whole patrol, derived from the slice each typed module declares for the
// functions the simulation hands it. A slice that drifts out of agreement with
// another stops compiling here instead of failing during play.
import type {Patrol} from './missions-types.ts';
import type {Boat} from './systems-types.ts';
import type {surfaceCrossing} from './surface-wake.ts';
import type {HunterPatrol, Hunter} from './hunter-types.ts';
import type {CarrierVessel} from './carrier-types.ts';
import type {TrafficPatrol, TrafficVessel} from './traffic-types.ts';
import type {ConvoyWorld} from './convoy-watch-types.ts';
import type {HullContactPatrol} from './hull-contact-types.ts';
import type {ReconWorld} from './recon-types.ts';
import type {ReconPacketPatrol} from './track-estimates.ts';
import type {CombatWorld} from './combat-types.ts';
import type {AcousticsPatrol} from './acoustics.ts';
import type {TrackingListener} from './tracking-types.ts';
import type {PageTorpedoTrack} from './page-world.ts';
import type {activeVolleys} from './fleet-action.ts';
import type {photoArchive} from './photos.ts';
import type {scopeWashed} from './environment.ts';
import type {WreckListener} from './patrol-report-types.ts';
import type {Transmitters} from './sonar-transmitters.ts';
import type {Battle} from './fleet-action.ts';

interface SearchArea {x: number; y: number; radius: number; targets: string[]; recognized: string[]; located: boolean; activeSeconds: number; protectedTime: number}
type Point = {x: number; y: number};
type SuspicionWatch = Point & {alert: number; heading: number; id: string; kind: string; depth?: number; clue?: Point & {time: number}; nextInquiry?: number};
type SuspicionPatrol = Point & {time: number; heading: number; depth: number; patrol: {seed: number};
  difficulty: {pingDetection: number; detection: number; pursuit: number}};
interface PatrolLayout {
  x: number; y: number; mission: string; patrol: {seed: number}; time: number;
  ships: {x: number; y: number; id: string; kind: string; military: boolean; incidental?: boolean; side?: string}[];
  site: {x: number; y: number} | null; search?: SearchArea;
}

type Slice<F extends (...args: never[]) => unknown> = NonNullable<Parameters<F>[0]>;
type Strike = {id: number; time: number; x: number; y: number; height: number; seed: number; altitude?: number};
// Fields the simulation keeps for itself rather than handing to a module.
interface SimFields {
  version: number; phase: string; pingAge: number; pingCooldown: number; photoCooldown: number; decoys: number; alert: number;
  scopeAngle: number; scopeSteerBearing: number | null; towerAngle: number; towerPitch: number; lightning: Strike[]; nextLightningAt: number; nextId: number;
  torpedoTracks: (PageTorpedoTrack & {arrival: number | null})[];
  imagers: Transmitters; soundBearings: {x: number; y: number; bearing: number; time: number; kind: string}[];
  watchWarnings?: {bottom: boolean; battery: 0 | 1 | 2};
  imagingTime?: number; shock: number; reconArchivedSequence: number; photoSequence: number; battle?: Battle;
  newYearWatch?: number; captain?: string; patrolId?: string; route: ({x: number; y: number; radius?: number}) | null;
  electricalFault?: number; blackoutFix?: {x: number; y: number; time: number};
  noisemaker?: {x: number; y: number; depth: number; heading: number; speed: number; time: number};
}
type Slices = [
  Patrol,
  PatrolLayout, Boat, Slice<typeof surfaceCrossing>, HunterPatrol, TrafficPatrol, SuspicionPatrol, ConvoyWorld, HullContactPatrol,
  ReconWorld, ReconPacketPatrol, CombatWorld,
  AcousticsPatrol, TrackingListener,
  Slice<typeof activeVolleys>, Slice<typeof photoArchive>, Slice<typeof scopeWashed>,
  WreckListener,
];
// Functions the simulation hands a single vessel, by the vessel parameter they declare.
type VesselSlices = [
  Hunter, TrafficVessel, SuspicionWatch,
  {military?:boolean;side?:'friendly'|'hostile'}, CarrierVessel,
];
type Intersect<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never;
type ShipOf<T> = T extends {ships: readonly (infer E)[]} ? E : never;
// One vessel carries every field any module reads or writes on it.
export type Ship = Intersect<ShipOf<Slices[number]> | VesselSlices[number]>;
export type World = SimFields & Omit<Intersect<Slices[number]>, 'ships'> & {ships: Ship[]};

// Compile-time check: two slices may not claim one field with incompatible types.
type NeverKeys<T> = {[K in keyof T]-?: [T[K]] extends [never] ? K : never}[keyof T];
type Assert<T extends true> = T;
export type WorldAgrees = Assert<[NeverKeys<World>] extends [never] ? true : false>;
export type ShipsAgree = Assert<[NeverKeys<Ship>] extends [never] ? true : false>;
