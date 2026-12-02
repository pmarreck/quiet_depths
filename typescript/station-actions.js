import {renderMath} from './render-math-elm.js';
export {reconEligible} from './render-math-elm.js';

/** @param {string} kind @param {object} input */
export function stationAction(kind, input) {
  return renderMath({operation:'stationAction', kind, ...input});
}

/** @param {string} kind @param {object} input */
export function reconEvidence(kind, input) {
  return renderMath({operation:'reconEvidence', kind, ...input});
}

/** @param {string} kind @param {object} input */
export function stationControl(kind, input) {
  return renderMath({operation:'stationControl', kind, ...input});
}
