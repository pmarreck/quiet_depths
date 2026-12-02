// Patrol and vessel contracts retained after their hunters moved to Elm.
import type {LogEntry} from './mechanics.js';
import type {DebriefEntry} from './debrief-types.ts';
import type {Sound} from './acoustics.js';

type Difficulty = {pursuit?: number; depthStealth?: number; detection?: number};
export interface Report {x: number; y: number; depth?: number; heading?: number; speed?: number; time: number; reason?: string; [key: string]: unknown}
export type Track = Report & {age: number};
type Noisemaker = {x: number; y: number; depth?: number; time: number};
type Shell = {id: number; x: number; y: number; depth: number; delay: number; fromX: number; fromY: number; total: number; hit?: boolean};
interface Patrol {
  x: number; y: number; depth: number; heading: number; speed: number; targetSpeed?: number; time: number; rng: number;
  difficulty?: Difficulty; systems: {periscope: number}; scope: boolean; scopeTravel?: number; noise: number; bottomed: boolean;
  noisemaker?: Noisemaker; engine?: string; events: LogEntry[]; debrief?: DebriefEntry[];
  shells: Shell[]; soundSequence: number; acoustics: Sound[];
}
interface Hunter {
  x: number; y: number; depth: number; kind: string; name: string; heading: number; speed: number; alert: number; attack: number;
  report?: Report; tracking?: string | null; patrolSpeed?: number; lastAttackAt?: number;
}
export type {Patrol as HunterPatrol, Hunter};
