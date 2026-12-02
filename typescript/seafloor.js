import {renderMath, floorSample} from './render-math-elm.js';
import {chartFor} from './coast.js';

/** @type {{width: number, segments: number}} */
const mesh = renderMath({operation: 'terrainGeometry', kind: 'floorConstants'});
export const FLOOR_WIDTH = mesh.width, FLOOR_SEGMENTS = mesh.segments;

/**
 * @param {number} x
 * @param {number} north
 * @param {number} [seed]
 * @returns {{height: number, slopeX: number, slopeZ: number}}
 */
export function floorSurface(x, north, seed) {
  return floorSample(chartFor(seed), x, north);
}
