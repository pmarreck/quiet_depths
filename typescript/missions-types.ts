// Mission-state contract retained after its simulation moved to Elm.
import type {missions as MISSIONS} from './mission-catalog.js';
import type {Site, Operation} from './operation-types.ts';
import type {EnvironmentConfig} from './environment.ts';
import type {Sound} from './acoustics.ts';
import type {LogEntry} from './mechanics.js';

type MissionId = (typeof MISSIONS)[number]['id'];
type Point = {x: number; y: number};
interface Ship extends Point {
  id: string; name: string; kind: string; military?: boolean; side?: string; hull: number; heading: number; speed: number; depth?: number;
  alert?: number; attack?: number; flood?: number; disabled?: boolean; sinkDepth?: number; wreckMark?: unknown; nextSweep?: number; incidental?: boolean;
}
export interface Patrol extends Point {
  mission: MissionId; time: number; depth: number; targetDepth: number; heading: number; targetHeading: number; speed: number; targetSpeed: number;
  scope: boolean; route?: unknown; status: string; phase?: string; torps: number;
  patrol: {seed: number; startingTorpedoes: number; photoGoal: number; trackGoal: number; variant: number};
  home: Point; departure?: Point; ships: Ship[]; site: Site | null; operation: Operation | null; search?: {located: boolean; protectedTime: number};
  environment: EnvironmentConfig; difficulty: {longPatrol?: boolean; drone?: boolean; [key: string]: unknown};
  drone: {mode: string; x: number; y: number; depth: number; heading: number; camera: number}; systems: {sonar: number};
  photoCooldown: number; photos: string[]; trackTime: number; convoy?: unknown; battle?: unknown; airSupport: {base?: Point};
  events: LogEntry[]; impacts: {id: number; x: number; y: number; altitude: number; time: number; kind: string}[]; weaponSequence: number;
  acoustics: Sound[]; soundSequence: number; crewQuietUntil: number;
}
