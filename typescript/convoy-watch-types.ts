// Patrol records retained after moving the lamp and convoy rules to Elm.
import type {EnvironmentConfig} from './environment.ts';
import type {LogEntry} from './mechanics.js';
import type {DebriefEntry} from './debrief-types.ts';
import type {Sound} from './acoustics.js';
import type {Estimate, LampFix, Transmission} from './signal-lamp-types.ts';
type Point = {x: number; y: number};
interface Vessel {
  id: string; name: string; kind: string; x: number; y: number; heading: number; speed: number; hull: number; depth: number;
  side?: string; military?: boolean; alert?: number; attack?: number; disabled?: boolean; flood?: number; sinkDepth?: number;
  settled?: boolean; sunkAt?: number; wreckMark?: {x: number; y: number; observed: boolean}; incidental?: boolean; lampFix?: LampFix;
}
type Altitude = Point & {altitude: number};
interface ConvoyShot {id: number; underwater: boolean; source: string; target: string; launched: number; arrives: number; damage: number; from: Altitude; to: Altitude}
export interface Convoy {message: Transmission | null; pin: Estimate | null; number: number; round: number; next: number; shot: ConvoyShot | null}
export interface AlliedLamp {message: Transmission | null; sequence: number; lastIssue: number}
interface Patrol {
  x: number; y: number; depth: number; targetDepth: number; heading: number; targetHeading: number; pitch: number; roll?: number; time: number;
  patrol: {seed: number}; environment: EnvironmentConfig; wavePhase?: number; ships: Vessel[]; convoy?: Convoy; alliedLamp?: AlliedLamp; battle?: unknown;
  scope: boolean; scopeTravel?: number; systems: Record<string, number>; difficulty: {pingDetection: number};
  impacts: {id: number; x: number; y: number; altitude: number; kind: string; time: number}[]; weaponSequence: number;
  events: LogEntry[]; debrief?: DebriefEntry[]; reports: {id: string; text: string; time: number}[];
  soundSequence: number; acoustics: Sound[]; crewQuietUntil: number;
}

export type ConvoyWorld = Patrol & {convoy: Convoy};
