import {renderMath} from './render-math-elm.js';

/** @typedef {{clientX:number,clientY:number}} TouchPoint */
/** @typedef {{x:number,y:number,span:number}} Pair */
/** @typedef {{x:number,y:number,factor:number,scroll:number,kind:'pinch'|'scroll'}} ZoomGesture */

/** @param {string} mode @param {TouchPoint} first @param {TouchPoint} second @param {object} state */
const gesture = (mode,first,second,state) => renderMath({operation:'stationGestures',mode,first,second,...state});

export class TwoFingerMotion {
  /** @type {Pair} */
  #previous;
  /** @type {ZoomGesture['kind'] | null} */
  #kind=null;

  /** @param {TouchPoint} first @param {TouchPoint} second */
  constructor(first,second){
    this.#previous=gesture('begin',first,second,{});
  }

  /** @param {TouchPoint} first @param {TouchPoint} second @returns {ZoomGesture | null} */
  move(first,second){
    /** @type {{pair:Pair,kind:ZoomGesture['kind'],factor:number,scroll:number} | null} */
    const next=gesture('move',first,second,{prior:this.#previous,kind:this.#kind});
    if(!next)return null;
    const {pair,kind,factor,scroll}=next;
    this.#previous=pair;
    this.#kind=kind;
    return {x:pair.x,y:pair.y,kind,factor,scroll};
  }
}

// Keep the remaining finger claimed until both are lifted. A two-finger chart
// gesture must never finish as a tap-to-plot or turn a camera as it ends.
/** @param {HTMLElement} surface @param {() => boolean} enabled @param {() => void} begin @param {(g: ZoomGesture) => void} apply */
export function bindTwoFinger(surface,enabled,begin,apply){
  let claimed=false;
  /** @type {TwoFingerMotion | null} */
  let motion=null;
  surface.addEventListener('touchstart',e=>{
    if(!enabled()||e.touches.length!==2||Array.from(e.touches).some(t=>!(t.target instanceof Element)||!surface.contains(t.target)||t.target.closest('button,input,select')))return;
    claimed=true;motion=new TwoFingerMotion(e.touches[0],e.touches[1]);begin();e.preventDefault();
  },{passive:false});
  surface.addEventListener('touchmove',e=>{
    if(!claimed)return;
    e.preventDefault();
    if(e.touches.length!==2||!motion||!enabled())return;
    const gesture=motion.move(e.touches[0],e.touches[1]);if(gesture)apply(gesture);
  },{passive:false});
  /** @param {TouchEvent} e */
  const end=e=>{
    if(!claimed)return;
    if(e.touches.length<2)motion=null;
    if(!e.touches.length)claimed=false;
  };
  surface.addEventListener('touchend',end);surface.addEventListener('touchcancel',end);
  return ()=>claimed;
}
