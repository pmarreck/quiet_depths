import {renderMath} from './render-math-elm.js';

/** @param {string} kind @param {object} fields */
export function patrolLaunch(kind, fields) {
  return renderMath({operation:'patrolLaunch', kind, ...fields});
}
