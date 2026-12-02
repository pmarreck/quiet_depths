import {bindTwoFinger} from './view-gestures.js';
import {ReplayPlayback,replayLabels} from './instant-replay.js';
import {replayWheelScale} from './render-math-elm.js';

/**
 * @typedef {{
 *   overlay: HTMLElement, world: HTMLElement, exit: HTMLElement,
 *   playback(): ReplayPlayback|null, setPlayback(playback: ReplayPlayback|null): void,
 *   view(): string, suspendInput(): void, resetClock(): void,
 *   setStatus(label: string): void, updateUI(): void, updateSound(): void, persist(): void
 * }} ReplayPage
 */

/** @param {ReplayPage} page */
export function bindPageReplay(page) {
  const {overlay,world,exit}=page;
  /** @type {HTMLElement|null} */
  let returnFocus=null;
  const gesture=bindTwoFinger(overlay,()=>!!page.playback(),
    ()=>page.playback()?.resetPointers(),g=>page.playback()?.zoomBy(1/g.factor));

  /** @param {import('./instant-replay.js').Clip} clip */
  function beginReplay(clip) {
    page.setPlayback(new ReplayPlayback(clip));
    returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    page.suspendInput();
    page.updateSound();
    page.persist();
    document.body.classList.add('orbiting','replaying');
    overlay.hidden=false;
    page.setStatus(replayLabels[clip.event.kind]);
    world.setAttribute('aria-hidden','false');
    exit.focus({preventScroll:true});
  }

  function exitReplay() {
    if(!page.playback())return;
    page.setPlayback(null);
    overlay.hidden=true;
    document.body.classList.remove('replaying');
    document.body.classList.toggle('orbiting',page.view()==='orbit');
    page.resetClock();
    page.updateUI();
    page.updateSound();
    if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
    returnFocus=null;
  }

  exit.onclick=exitReplay;
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    overlay.addEventListener(type,event=>{
      event.stopPropagation();
      const playback=page.playback();
      if(!playback||gesture()||event.target instanceof Element&&event.target.closest('button'))return;
      if(type==='pointerdown'){
        event.preventDefault();
        overlay.setPointerCapture(event.pointerId);
        playback.press(event.pointerId,event.clientX,event.clientY);
      }else if(type==='pointermove'){
        playback.move(event.pointerId,event.clientX,event.clientY);
      }else playback.release(event.pointerId);
    });
  }
  overlay.addEventListener('wheel',event=>{
    const playback=page.playback();
    if(!playback)return;
    event.preventDefault();
    event.stopPropagation();
    playback.zoomBy(replayWheelScale(event.deltaY));
  },{passive:false});
  return {beginReplay,exitReplay};
}
