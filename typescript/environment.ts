// Mirrored geometry in elm/Sim/BoatSensors.elm: change both; tests/sim-weather.test.mjs holds them equal.
// Weather and periscope-wash rules arrive with every worker snapshot.
import {weatherPresets, timePresets} from './environment-catalog.ts';
import {environmentReading} from './environment-readings.ts';
import type {Environment} from './environment-readings.ts';
export type {Environment} from './environment-readings.ts';
import {readingsOf} from './worker-readings.ts';
import {scopeEyeHeight} from './periscope.ts';
import {surfaceMotion, wavePhaseAt, surfaceHeight, WAVE_COMPONENTS, hash01, boatPoint} from './surface-motion.ts';
import {SUB_DESIGN as D} from './hull-design.ts';
export {daySeconds as DAY_SECONDS} from './environment-catalog.ts';
export {wavePhaseAt, surfaceHeight, WAVE_COMPONENTS, hash01};
export const WEATHER = Object.freeze(weatherPresets);
export const TIMES = Object.freeze(timePresets);
export const isWeather = (name: unknown): boolean => typeof name === 'string' && Object.hasOwn(WEATHER, name);

// Legacy saves may omit the sailing day or chart seed.
export interface EnvironmentConfig {startDay?: number | null; chartSeed?: number; startHour: number; startWeather: string; changing: boolean; seed: number}
type Strike = {time: number; x: number; y: number};
type Sky = {environment?: EnvironmentConfig; time?: number; wavePhase?: number; lightning?: Strike[]; x?: number; y?: number};

export function environmentAt(s: object): Environment { return environmentReading(s); }

type Boat = {x: number; y: number; depth: number; heading: number; pitch: number; roll?: number; time: number};
type Pose = {x: number; y: number; depth: number; heading: number; pitch: number; roll?: number};
type Scope = {scope: boolean; scopeTravel?: number};

export function boatSurfacePose(s: Boat & Sky, e = environmentAt(s), time = s.time) { return surfaceMotion(s, e, time); }
export function scopePosition(pose: Pose, s: Scope = {scope: true}) {
  return boatPoint(pose, {forward: -D.scopeZ, down: -scopeEyeHeight(s)});
}
export function scopeWashed(s: Boat & Sky & Scope): boolean {
  return readingsOf(s).optics.scopeWashed;
}
export function soundings(waterDepth: number, referenceDepth: number, keelOffset = 5) {
  return {waterDepth, referenceDepth, belowKeel: waterDepth - referenceDepth - keelOffset, keelOffset};
}
