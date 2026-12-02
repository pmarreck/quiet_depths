import {renderMath} from './render-math-elm.js';

/** @type {string} */
export const SEA_SAMPLE_GLSL = renderMath({operation: 'seaShader'});

/**
 * @param {number} depth
 * @param {{daylight: number, cloud: number, sunAltitude: number}} environment
 * @returns {{red: number, green: number, blue: number, direct: number}}
 */
export function waterColumnLight(depth, environment) {
  return renderMath({operation: 'waterColumnLight', depth, environment});
}
