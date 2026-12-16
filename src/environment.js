import {weatherPresets, timePresets} from './page-catalog.js';
import {environmentReading} from './environment-readings.js';
import {readingsOf} from './worker-readings.js';
import {renderMath} from './render-math-elm.js';
import {surfaceMotion} from './surface-motion.js';

export {daySeconds as DAY_SECONDS} from './page-catalog.js';
export {wavePhaseAt, surfaceHeight, WAVE_COMPONENTS, hash01} from './surface-motion.js';
export const WEATHER = Object.freeze(weatherPresets);
export const TIMES = Object.freeze(timePresets);

/** @typedef {import('./environment-readings.js').Environment} Environment */
/** @typedef {{startDay?: number | null, chartSeed?: number, startHour: number, startWeather: string, changing: boolean, seed: number}} EnvironmentConfig */
/** @typedef {{environment?: EnvironmentConfig, time?: number, wavePhase?: number, lightning?: {time: number, x: number, y: number}[], x?: number, y?: number}} Sky */
/** @typedef {Parameters<typeof surfaceMotion>[0]} Pose */
/** @typedef {Pose & Sky & {time: number, wake?: object[]}} Boat */
/** @typedef {{scope: boolean, scopeTravel?: number}} Scope */

/** @param {unknown} name */
export const isWeather = name => typeof name === 'string' && Object.hasOwn(WEATHER, name);

/** @param {object} world @returns {Environment} */
export const environmentAt = world => environmentReading(world);

/** @param {Boat} boat @param {Environment} [sea] @param {number} [time] */
export function boatSurfacePose(boat, sea = environmentAt(boat), time = boat.time) {
  return surfaceMotion(boat, boat.wake?.length ? {...sea,wake:boat.wake} : sea, time);
}

/** @param {Pose} pose @param {Scope} reading @returns {{x: number, y: number, depth: number}} */
export function scopePosition(pose, reading = {scope: true}) {
  return renderMath({operation: 'scopeGeometry', kind: 'position', pose, reading});
}

/** @param {Boat & Scope} patrol @returns {boolean} */
export const scopeWashed = patrol => readingsOf(patrol).optics.scopeWashed;

/** @param {number} waterDepth @param {number} referenceDepth @param {number} [keelOffset] */
export function soundings(waterDepth, referenceDepth, keelOffset = 5) {
  return renderMath({operation: 'soundingsGeometry', waterDepth, referenceDepth, keelOffset});
}
