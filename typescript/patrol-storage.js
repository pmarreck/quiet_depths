import {renderMath} from './render-math-elm.js';

/** @param {string} mode @param {object} facts */
export const patrolStorage = (mode, facts) => renderMath({operation:'patrolStorage',mode,...facts});

/** @type {{autosave:string,photos:string,service:string}} */
export const storageKeys = patrolStorage('keys', {});
