import {
  renderMath, rad as radians, clamp as bound, delta as difference,
  bearing as compass, distance as planarDistance, separation as spatialDistance,
} from './render-math-elm.js';
export {chartDepth as bottom} from './coast.js';

/** @typedef {{x: number, y: number}} ChartPoint */
/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {Point & {heading: number, pitch?: number}} Body */
/** @typedef {{penetration: number, nx: number, ny: number, nd: number}} Contact */
/** @typedef {{t: number, text: string, kind: string}} LogEntry */

/** @type {(degrees: number) => number} */
export const rad = radians;
/** @type {(value: number, low: number, high: number) => number} */
export const clamp = bound;
/** @type {(a: number, b: number) => number} */
export const delta = difference;
/** @type {(a: ChartPoint, b: ChartPoint) => number} */
export const bearing = compass;
/** @type {(a: ChartPoint, b: ChartPoint) => number} */
export const distance = planarDistance;
/** @type {(a: Point, b: Point) => number} */
export const separation = spatialDistance;

/** @param {Point} point @param {Body} body @returns {Contact | null} */
export function capsuleContact(point, body, halfLength = 27.5, radius = 5, pointRadius = .7) {
  return renderMath({operation: 'sceneGeometry', kind: 'capsule', point, body, halfLength, radius, pointRadius});
}
