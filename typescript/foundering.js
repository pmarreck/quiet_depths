// The scene draws with Elm's foundering geometry within the current frame.
import {renderMath} from './render-math-elm.js';

/** @typedef {{kind: string, hull: number, sinkDepth?: number, sunkAt?: number,
 * settled?: boolean, collapsed?: boolean, wreckMark?: {observed?: boolean}}} Vessel */

/** @param {string} kind @returns {boolean} */
export const isSurfaceShip = kind => renderMath({operation: 'surfaceKind', kind});

/** @param {string} kind @param {number} drop @returns {{roll: number, pitch: number, wave: number}} */
export const founderingPose = (kind, drop) => renderMath({operation: 'foundering', kind, drop});

/** @param {string} kind @returns {number} */
export const submergedDepth = kind => renderMath({operation: 'submergedDepth', kind});

/** @param {Vessel} vessel @param {number} time @returns {boolean} */
export const wreckVisible = (vessel, time) => renderMath({operation: 'wreck', vessel, time});
