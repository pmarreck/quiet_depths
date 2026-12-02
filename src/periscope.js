import {renderMath} from './render-math-elm.js';

/** @typedef {{scope: boolean, scopeTravel?: number}} Scope */
/** @typedef {{visible: boolean, position: {y: number}}} Mast */

/** @param {Scope} reading @returns {number} */
export const scopeExtension = reading => renderMath({operation: 'scopeGeometry', kind: 'extension', reading});

/** @param {Scope} reading @returns {number} */
export const scopeEyeHeight = reading => renderMath({operation: 'scopeGeometry', kind: 'eye', reading});

/** @param {Mast} mast @param {Scope & {systems: {periscope: number}}} reading */
export function applyScopePose(mast, reading) {
  const {height, visible} = renderMath({operation: 'scopeGeometry', kind: 'mast', reading});
  mast.position.y = height;
  mast.visible = visible;
}
