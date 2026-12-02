import {renderMath} from './render-math-elm.js';

// A song is fetched as MP3 data. Decode only the planned excerpt and preroll.
const historyKey='quiet-depths-radio-history-v1';
/** @param {string} kind @param {object} fields */
const program=(kind,fields)=>renderMath({operation:'radioProgram',kind,...fields});
/** @type {{songs:number[],seconds:number,preroll:number}} */
const catalog=program('catalog',{});
export const {songs}=catalog;
const {seconds,preroll}=catalog;

/** @param {number} bytes @param {number} choice @returns {{start:number,end:number}} */
export function radioWindow(bytes,choice){
  const window=program('window',{bytes,choice});
  if(!window)throw new Error('Radio recording is shorter than an excerpt');
  return window;
}

export class EveningRadio {
  /** @type {number[]} */
  recent=[];
  /** @type {AbortController|null} */
  loading=null;
  /** @type {{source:AudioBufferSourceNode,level:GainNode,at:number}|null} */
  playing=null;
  readyAt=0;

  /** @param {BaseAudioContext} context @param {AudioNode} bus */
  constructor(context,bus){
    this.context=context;
    this.bus=bus;
    try{
      const history=JSON.parse(localStorage.getItem(historyKey)??'[]');
      if(Array.isArray(history))this.recent=program('history',{value:history});
    }catch{ /* Storage is optional in private or restricted browsing. */ }
  }

  /** @param {number} songChoice @param {number} clipChoice */
  async play(songChoice,clipChoice){
    const c=this.context;
    if(this.loading||this.playing||c.currentTime<this.readyAt)return;
    const song=program('song',{choice:songChoice,recent:this.recent})??undefined;
    const request=new AbortController();
    this.loading=request;
    try{
      const response=await fetch(new URL(`radio/song${song}.mp3`,import.meta.url),{signal:request.signal});
      if(!response.ok)return;
      const file=await response.blob();
      const {start,end}=radioWindow(file.size,clipChoice);
      const buffer=await c.decodeAudioData(await file.slice(start,end).arrayBuffer());
      if(request.signal.aborted||buffer.duration<seconds+preroll)return;
      const source=c.createBufferSource(),level=c.createGain(),now=c.currentTime;
      source.buffer=buffer;
      const excerpt=program('play',{time:now});
      level.gain.setValueAtTime(0,now);
      level.gain.linearRampToValueAtTime(excerpt.level,excerpt.fadeIn);
      level.gain.setValueAtTime(excerpt.level,excerpt.fadeOut);
      level.gain.linearRampToValueAtTime(0,excerpt.end);
      source.connect(level).connect(this.bus);
      source.onended=()=>{
        source.disconnect();
        level.disconnect();
        if(this.playing?.source===source)this.playing=null;
      };
      source.start(now,preroll,seconds);
      this.playing={source,level,at:now};
      this.readyAt=excerpt.ready;
      this.recent=[...this.recent.slice(-1),song];
      try{localStorage.setItem(historyKey,JSON.stringify(this.recent));}catch{ /* Keep session history. */ }
    }catch{ /* An interrupted fetch or decode can retry at the next eligible slot. */ }
    finally{if(this.loading===request)this.loading=null;}
  }

  stop(){
    this.loading?.abort();
    this.loading=null;
    if(this.playing){
      const {source,level,at}=this.playing,now=this.context.currentTime;
      const fade=program('stop',{time:now,started:at});
      level.gain.cancelScheduledValues(now);
      level.gain.setValueAtTime(fade.level,now);
      level.gain.linearRampToValueAtTime(0,fade.end);
      source.stop(fade.end);
      this.playing=null;
    }
  }
}
