import {renderMath} from './render-math-elm.js';

/** @typedef {{kind:'order', fields:object} | {kind:'home'} | {kind:'log',text:string,category:string|null} | {kind:'toast',text:string} | {kind:'refresh'}} BoatEffect */

/** @param {string} kind @param {object} patrol @param {object} input @returns {BoatEffect[]} */
export function planBoatAction(kind, patrol, input) {
  return renderMath({operation:'boatAction', kind, patrol, ...input});
}
