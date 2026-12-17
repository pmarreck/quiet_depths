import {renderMath} from './render-math-elm.js';

/** @type {{positions:number[],colors:number[],indices:number[]}} */
const shape=renderMath({operation:'schoolFish'});

// Each geometry gets its own buffer data.
export function schoolFishShape(){
  return {positions:shape.positions.slice(),colors:shape.colors.slice(),indices:shape.indices.slice()};
}
