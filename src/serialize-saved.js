import {savable} from './render-math-elm.js';

// Run the Elm number check in the native replacer, after JSON has called
// toJSON and before it unwraps Number objects, including those in other realms.
/** @param {unknown} value @param {number} [space] */
export function serializeSaved(value, space) {
  const text = JSON.stringify(value, (_key, input) => {
    const number = typeof input === 'number' ? input
      : input !== null && typeof input === 'object' && Object.prototype.toString.call(input) === '[object Number]'
        ? Number.prototype.valueOf.call(input) : null;
    if (number !== null && !savable(number))
      throw new Error('Cannot save a saturated or nonfinite number.');
    return input;
  }, space);
  if (text === undefined) throw new Error('Cannot save a value without a JSON representation.');
  return text;
}
