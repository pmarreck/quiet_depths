// Records shared by the page and worker protocol; rules live in Elm.
import type {EnvironmentConfig} from './environment.ts';
const PHASES = ['idle', 'queued', 'uplinking', 'tasking', 'imaging', 'processing', 'receiving', 'complete', 'failed'] as const;
type Phase = typeof PHASES[number];
export type Area = {x: number; y: number; size: number};
interface FrameWeather {id: string; name: string; waveScale: number; waveSpeed: number; wavePhase: number; cloud: number; rain: number; storm: number; daylight: number; hour: number}
interface FrameShip {id: string; x: number; y: number; heading: number; speed: number; kind: string; hull: number; name: string; military: boolean; side?: string}
interface Frame {time: number; night: boolean; weather: FrameWeather; ships: FrameShip[]}
interface ReconTrack {
  id: string; x: number; y: number; vx: number; vy: number; time: number; identified: boolean;
  positionSigma: number; velocitySigma: number; maneuverSigma: number; name?: string; kind?: string; military?: boolean; side?: string;
}
interface SceneShip {id: string; x: number; y: number; heading: number; speed: number; kind: string; hull: number}
interface Packet {
  id: string; photoId: string; area: Area; capturedAt: number; receivedAt: number | null; night: boolean; weather: FrameWeather;
  coverage: number; quality: number; tracks: ReconTrack[]; sceneShips: SceneShip[];
  image: {width: number; height: number; mode: string; firstFrameAt: number; secondFrameAt: number; footprintMeters: number};
}
export interface Recon {
  phase: Phase; area: Area | null; requestedAt: number | null; startedAt: number | null; readyAt: number | null; cooldownUntil: number;
  progress: number; packet: Packet | null; sequence: number; firstFrame: Frame | null; transferStartedAt: number | null;
}
type Ship = FrameShip & {depth?: number; lights?: boolean; blackout?: boolean};
export type ReconWorld = {
  status: string; time: number; depth: number; recon?: Recon; ships: Ship[]; difficulty?: {satellite?: boolean};
  patrol?: {seed: number}; environment?: EnvironmentConfig; wavePhase?: number; lightning?: {time: number; x: number; y: number}[]; x?: number; y?: number;
};
