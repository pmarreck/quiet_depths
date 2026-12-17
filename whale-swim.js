import {renderMath} from './render-math-elm.js';

/** @param {string} kind @param {object} fields */
const animation=(kind,fields)=>renderMath({operation:'whaleSwim',kind,...fields});

/** @type {ReadonlyArray<{z:number,swing:number,delay:number}>} */
export const whaleSpine=animation('spine',{});

/** @param {number} z @returns {{lower:number,blend:number}} */
export function spineBlend(z){
  return animation('blend',{z});
}

/** @param {{rotation:{x:number,y:number}}[]} joints @param {number} time @param {number} turn */
export function swimWhale(joints,time,turn){
  const rotations=animation('swim',{time,turn,count:joints.length});
  for(const [index,pose] of rotations.entries()){
    const rotation=joints[index].rotation;
    rotation.x=pose.x;
    rotation.y=pose.y;
  }
}
