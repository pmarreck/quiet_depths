// Mirrored protocol in elm/Sim/ReplayEvents.elm: event records and worker delivery stay paired.
// The worker announces replay moments, and a recorder listening to its mirror
// captures the frames around them.
type Point={x:number;y:number;depth:number};
export type ReplayEvent={kind:'ground'|'collision'|'blast'|'torpedo'|'near-miss'|'collapse'|'sinking';
  point:Point; heading?:number; target?:string; shot?:number; enemy?:boolean};
export interface ReplayListener {mark(time:number,event:ReplayEvent):void}
const listeners=new WeakMap<object,ReplayListener>();
export function listenForReplayEvents(world:object,listener:ReplayListener){listeners.set(world,listener);}
// The Elm simulation announces its events with each tick it returns; the page
// passes them on to the listener on its mirror of that patrol.
export function markReplay(world:object,time:number,event:ReplayEvent){listeners.get(world)?.mark(time,event);}
