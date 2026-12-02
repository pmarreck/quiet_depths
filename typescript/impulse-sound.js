import {renderMath} from './render-math-elm.js';

/**
 * @typedef {{kind:'wave', wave: OscillatorType} |
 * {kind:'set'|'linear'|'exponential', target:'noise'|'pitch'|'bass', value:number, time:number}} AudioEvent
 */

/**
 * Apply the source envelope before its distance filter, pan and limiter.
 * @param {string|undefined} type
 * @param {number} time
 * @param {number} duration
 * @param {AudioParam} noise
 * @param {OscillatorNode} rumble
 * @param {AudioParam} bass
 */
export function shapeImpulse(type,time,duration,noise,rumble,bass) {
  const channels={noise,pitch:rumble.frequency,bass};
  /** @type {AudioEvent[]} */
  const events=renderMath({operation:'shapeImpulse',type:type??'',time,duration});
  for(const event of events){
    if(event.kind==='wave'){
      rumble.type=event.wave;
      continue;
    }
    const target=channels[event.target];
    if(event.kind==='set')target.setValueAtTime(event.value,event.time);
    else if(event.kind==='linear')target.linearRampToValueAtTime(event.value,event.time);
    else target.exponentialRampToValueAtTime(event.value,event.time);
  }
}
