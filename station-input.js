import {renderMath} from './render-math-elm.js';

/** @param {string} mode @param {object} facts */
export const stationInput=(mode,facts)=>renderMath({operation:'stationInput',mode,...facts});

/** @type {number[]} */
export const sonarRanges=stationInput('sonarRanges',{});
