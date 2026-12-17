import {renderMath} from './render-math-elm.js';

/** @typedef {{name:string,point:[number,number],kind:'can'|'nun'|'safe-water',bell:boolean}} Mark */

/** @type {{harbor:[number,number],lighthouse:[number,number],marks:Mark[]}} */
export const navigationLayout = renderMath({operation:'navigationAids',kind:'layout'});
