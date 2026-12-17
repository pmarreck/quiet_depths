import {advanceFloodParticles,emptyFloodParticles,renderMath} from './render-math-elm.js';

/** @typedef {{x:number,y:number,z:number,id:string,rate:number}} Leak */

const capacity=renderMath({operation:'floodParticles',kind:'capacity'});

// The renderer keeps its existing buffers while Elm advances the trail.
export class FloodBubbles {
  positions=new Float32Array(capacity*3);
  sizes=new Float32Array(capacity);
  #state=emptyFloodParticles;

  /** @param {number} now @param {ReadonlyArray<Leak>} leaks @param {(x:number,z:number)=>number} surface */
  update(now,leaks,surface){
    const result=advanceFloodParticles(surface,now,leaks,this.#state,this);
    if(result.b<0)throw new Error('Invalid visual leak readings');
    this.#state=result.a;
    return result.b;
  }
}
