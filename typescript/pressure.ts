// Pressure rules are computed in Elm and arrive with every worker world.
import {readingsOf} from './worker-readings.ts';
export const depthLimit = (s: {outerHull: number; hull: number}): number => readingsOf(s).pressure.depthLimit;
export const pressureLevel = (s: {depth: number; outerHull: number; hull: number}): number => readingsOf(s).pressure.level;
