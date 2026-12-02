import {renderMath} from './render-math-elm.js';

/** @param {string} kind @param {object} input */
export function stationAction(kind, input) {
  return renderMath({operation:'stationAction', kind, ...input});
}
