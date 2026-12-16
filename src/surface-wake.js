import {renderMath} from './render-math-elm.js';

/** @typedef {{x: number, y: number, heading: number, time: number, width: number, strength: number}} WakeSample */
/** @typedef {{x: number, y: number, heading: number, depth: number, pitch: number, speed: number, scope: boolean,
 * scopeTravel?: number, systems?: {periscope: number}, time: number, wake: WakeSample[]}} Boat */
/** @typedef {{waveScale: number, waveSpeed: number, wavePhase?: number, sampledAt?: number}} Sea */

/** @type {number} */
export const wakeLifetime = renderMath({operation: 'wakeLifetime'});

/** @param {Boat} boat @param {Sea} sea @returns {WakeSample | undefined} */
export const surfaceCrossing = (boat, sea) => renderMath({operation: 'wakeCrossing', boat, sea: {...sea,wake:boat.wake??[]}}) ?? undefined;
