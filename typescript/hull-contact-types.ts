// Contact-state contract retained after collisions moved to Elm.
import type {LogEntry} from './mechanics.ts';
import type {DebriefEntry} from './debrief-types.ts';

// Traffic may omit depth, pitch or roll; boatPoint treats missing attitude as level.
interface Body {
  x: number; y: number; depth?: number; heading: number; pitch?: number; roll?: number; speed: number; verticalSpeed?: number;
  kind?: string; id?: string; name?: string; hull?: number; military?: boolean; fixedWreck?: boolean;
}
type Ship = Body & {id: string; name: string; hull: number; sunkAt?: number; sinkDepth: number; groundedAt?: number; neutralHitAt?: number};
interface Patrol extends Body {
  depth: number; time: number; site?: Body | null; ships: Ship[]; environment: {chartSeed: number}; collisionHits: Record<string, number>;
  systems: Record<string, number>; repairLimits: Record<string, number>; scope: boolean; scopeTravel?: number; events: LogEntry[]; debrief?: DebriefEntry[];
}
export type {Patrol as HullContactPatrol};
