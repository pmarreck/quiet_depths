import {renderMath} from './render-math-elm.js';

/** @typedef {{x:number,y:number,depth?:number,heading?:number}} Listener */
/** @typedef {{x:number,y:number,depth?:number,type?:string,altitude?:number,power?:number}} Source */
/** @typedef {{distance:number,delay:number,pan:number,gain:number,cutoff:number}} Perceived */
/** @typedef {{distance:number,gain:number,pan:number,cutoff:number,frequency:number,bladeRate:number}} Voice */
/** @typedef {Source & {id:number,time:number,power:number,heard:boolean,heardAt?:number,perceived?:Perceived,own?:boolean,[key:string]:unknown}} Sound */
/** @typedef {Listener & {time:number,soundSequence:number,acoustics:Sound[]}} AcousticsPatrol */

/** @param {string} kind @param {object} fields */
const listen=(kind,fields)=>renderMath({operation:'listenerAudio',kind,...fields});

/** @type {[number,number]} */
export const [AIR_SOUND_SPEED,WATER_SOUND_SPEED]=listen('constants',{});

/** @param {number} horizontal @param {number} height @param {number} depth @returns {number} */
export function airWaterPath(horizontal,height,depth){
  return listen('airWaterPath',{horizontal,height,depth});
}

/** @param {Source} source @param {Listener} listener @returns {number} */
export function propagationTime(source,listener){
  return listen('propagation',{source,listener});
}

/** @param {{x:number,y:number}} source @param {Listener} listener @returns {number} */
export function spatialPan(source,listener){
  return listen('pan',{source,listener});
}

/** @param {Source} source @param {Listener} listener @returns {Perceived} */
export function perceivedSound(source,listener){
  return listen('perceived',{source,listener});
}

/** @param {{x:number,y:number,depth?:number,speed?:number,kind:string,hull:number}} source @param {Listener} listener @returns {Voice} */
export function engineSound(source,listener){
  return listen('engine',{source,listener});
}

/** @param {{x:number,y:number,altitude?:number,speed?:number,hull:number}} source @param {Listener} listener @returns {Voice} */
export function aircraftSound(source,listener){
  return listen('aircraft',{source,listener});
}
