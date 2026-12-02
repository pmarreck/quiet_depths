import {interiorStation,renderMath,stationWeather} from './render-math-elm.js';

export {interiorStation};

/** @typedef {{openAir: boolean, rain: number, cutoff: number, thunder: number, sea: number, seaCutoff: number}} WeatherMix */

/**
 * @param {{depth: number, drone?: {depth: number}}} boat
 * @param {string} view
 * @param {number|null} [cameraDepth]
 * @returns {WeatherMix}
 */
export function weatherMix(boat,view,cameraDepth) {
  return stationWeather(boat.depth,view,cameraDepth,boat.drone?.depth);
}

/**
 * @template {{gain: number, cutoff: number, distance: number}} P
 * @param {P} sound
 * @param {string|undefined} type
 * @param {WeatherMix} mix
 * @returns {P}
 */
export function stationMix(sound,type,mix) {
  const changes=renderMath({operation:'stationSound',kind:'source',type:type??'',sound,mix});
  return changes?{...sound,...changes}:sound;
}
