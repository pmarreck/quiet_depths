// The page's boat and ROV contracts, preserved when their simulation moved to Elm.
import type {SYSTEM_NAMES, DRONE_HIT_FACTORS} from './equipment-data.ts';
import type {propulsion} from './power-plant.ts';
import type {DebriefEntry} from './debrief-types.ts';
import type {LogEntry} from './mechanics.ts';
import type {Sound} from './acoustics.ts';

type SystemKey = keyof typeof SYSTEM_NAMES;
type DronePart = keyof typeof DRONE_HIT_FACTORS;
type DieselMode = Parameters<typeof propulsion>[0]['dieselMode'];
type Point = {x: number; y: number; depth: number};
type Hull = Point & {heading: number; pitch?: number; speed?: number};

export interface Drone extends Record<DronePart, number> {
  mode: string; x: number; y: number; depth: number; heading: number; battery: number; nosePitch: number | null; verticalSpeed: number;
  speed: number; targetSpeed: number; targetDepth: number; targetHeading: number; collisionCooldown: number; lowAlarm: boolean; rangeAlarm: boolean;
  lostReason: string; returnStage: number; returnClearance: number; returnHoldSide: number; returnHoldForward: number; repairLimits: Record<DronePart, number>;
}
type Ship = Hull & {kind: string; hull: number; depth?: number};
export interface Boat {
  x: number; y: number; depth: number; heading: number; pitch: number; roll?: number; speed: number; targetSpeed: number; targetHeading: number; targetDepth: number;
  verticalSpeed: number; status: string; time: number; rng: number; difficulty?: {drone?: boolean; damage?: number}; drone: Drone; environment: {chartSeed: number};
  systems: Record<SystemKey, number>; repairLimits: Record<'hull' | SystemKey, number>; hull: number; outerHull: number; flood: number; shock: number;
  fuel: number; fuelLeak: number; fuelFire: number; battery: number; oxygen: number; water: number; ballast: number; planes: number; rudder: number; propAngle: number;
  cavitation?: number; propRpm?: number; noise: number; silent: boolean; gunLoudUntil?: number; unpoweredSince?: number; repair: number; floodAlarm: boolean;
  collisionCooldown: number; collisionHits: Record<string, number>; bottomed: boolean; torps: number; cookoff: boolean; engine: string; dieselMode: DieselMode;
  pressureAlarm: number; criticalExposure: number; imploded: boolean; scope: boolean; scopeTravel?: number;
  impacts: {id: number; x: number; y: number; altitude: number; time: number; kind: string}[]; weaponSequence: number;
  events: LogEntry[]; debrief?: DebriefEntry[]; acoustics: Sound[]; soundSequence: number; ships: Ship[]; site?: (Hull & {kind: string}) | null;
}
