import {renderMath, surfaceHash, surfaceHeight as height} from './render-math-elm.js';

/** @typedef {{waveScale: number, waveSpeed: number, wavePhase?: number, sampledAt?: number, wake?: object[]}} Sea */
/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {Point & {heading: number, pitch: number, roll?: number}} Hull */
/** @typedef {{side?: number, forward?: number, down?: number}} Offset */
/** @typedef {{kx: number, ky: number, omega: number, amplitude: number}} Wave */

/** @type {{periscopeDepth: number, waves: readonly Wave[]}} */
const data = renderMath({operation: 'surfaceGeometry', kind: 'metadata'});
export const periscopeDepth = data.periscopeDepth;
export const WAVE_COMPONENTS = data.waves;

/** @param {number} time @param {Sea} sea @returns {number} */
export function wavePhaseAt(time, sea) {
  return renderMath({operation: 'surfaceGeometry', kind: 'phase', time, sea});
}

/** @param {number} x @param {number} y @param {number} time @param {Sea} sea @returns {number} */
export function surfaceHeight(x, y, time, sea) {
  if (sea.wake?.length) return renderMath({operation:'surfaceGeometry',kind:'height',x,y,time,sea});
  return height(x, y, time, sea.waveScale, sea.waveSpeed, sea.wavePhase !== undefined, sea.wavePhase ?? 0, sea.sampledAt ?? time);
}

/** @param {number[][]} points @param {number} time @param {Sea} sea @returns {number[]} */
export function surfaceHeights(points, time, sea) {
  // Without a trail the direct Worth call already skips all decoding.
  if (!sea.wake?.length) return points.map(([x,y]) => surfaceHeight(x,y,time,sea));
  return renderMath({operation:'surfaceGeometry',kind:'heights',points,time,sea});
}

/** @param {Hull} boat @param {Sea} sea @param {number} time @returns {Hull & {roll: number}} */
export function surfaceMotion(boat, sea, time) {
  return renderMath({operation: 'surfaceGeometry', kind: 'motion', boat, sea, time});
}

/** @param {Hull} boat @param {Offset} offset @returns {Point} */
export function boatPoint(boat, offset) {
  return renderMath({operation: 'surfaceGeometry', kind: 'point', boat, offset});
}

/** @param {Hull} boat @param {Point} point @returns {Required<Offset>} */
export function boatLocal(boat, point) {
  return renderMath({operation: 'surfaceGeometry', kind: 'local', boat, point});
}

/** @param {number} seed @param {number} draw @returns {number} */
export function hash01(seed, draw = 0) {
  return surfaceHash(seed, draw);
}
