import type {World as PatrolWorld} from './patrol-world.ts';
import {carryEnvironment} from './environment-readings.ts';
import {interpolateEnvironment} from './replay-environment.js';
import {scopeExtension} from './periscope.ts';
// The recorder owns only pictures of the renderable world. Neither playback
// nor its camera can advance a patrol, expend ammunition or write a game save.
import {activeVolleys} from './fleet-action.js';
import {replayCamera,replayCapture,replayMark,replayMetadata,replayPasses,replayReady} from './replay-camera.js';
export {replayCamera};
import {listenForReplayEvents,type ReplayEvent} from './replay-events.ts';
export type {ReplayEvent};
type Point={x:number;y:number;depth:number};
// Copy the actual renderable fields, retaining actor and effect records' full types.
type World=Pick<PatrolWorld,'time'|'wavePhase'|'wake'|'flood'|'imploded'|'x'|'y'|'depth'|'heading'|'speed'|'pitch'|'verticalSpeed'|'planes'|'rudder'|'propRpm'|'propAngle'
  |'scopeAngle'|'towerAngle'|'towerPitch'|'scope'|'scopeTravel'|'cavitation'
  |'mission'|'environment'|'patrol'|'difficulty'|'systems'|'drone'|'gun'|'site'|'operation'|'airSupport'|'ships'|'aircraft'|'projectiles'
  |'traffic'|'battle'|'convoy'|'impacts'|'lightning'|'blasts'|'shells'|'gunRounds'>;
type TimedEvent=ReplayEvent & {time:number};
export type ReplayPicture=ReturnType<typeof picture>;
type Frame=ReplayPicture;
export type Clip={event:TimedEvent;frames:Frame[];wall:number};
const copies=<T extends object>(items:T[])=>items.map(item=>({...item}));
function picture(s:World){
  const frame = {time:s.time,wavePhase:s.wavePhase,wake:s.wake?.slice()??[],flood:s.flood,imploded:s.imploded,x:s.x,y:s.y,depth:s.depth,heading:s.heading,speed:s.speed,pitch:s.pitch,
    verticalSpeed:s.verticalSpeed,planes:s.planes,rudder:s.rudder,propRpm:s.propRpm,propAngle:s.propAngle,
    scopeAngle:s.scopeAngle,towerAngle:s.towerAngle,towerPitch:s.towerPitch,scope:s.scope,scopeTravel:scopeExtension(s),cavitation:s.cavitation,
    mission:s.mission,environment:s.environment,patrol:s.patrol,difficulty:s.difficulty,systems:{...s.systems},
    drone:{...s.drone},gun:{...s.gun},site:s.site?{...s.site}:null,operation:s.operation?{...s.operation}:null,airSupport:{...s.airSupport},
    ships:copies(s.ships),aircraft:copies(s.aircraft),projectiles:s.projectiles.map(p=>({...p,path:p.path.slice(-32)})),
    battle:{volleys:copies(activeVolleys(s))},
    impacts:copies(s.impacts),lightning:copies<World['lightning'][number]>(s.lightning),blasts:copies(s.blasts),shells:copies(s.shells),gunRounds:copies(s.gunRounds)};
  carryEnvironment(s, frame);
  return frame;
}
const {lead,aftermath}=replayMetadata;
export const replayLabels=replayMetadata.labels;
export class ReplayRecorder {
  history:Frame[]=[];pending:Clip[]=[];
  passes=new Map<number,{gap:number;point:Point}>();
  private readonly clock:()=>number;
  constructor(world:World,clock=()=>performance.now()/1000){
    this.clock=clock;
    if(world.difficulty.instantReplay){listenForReplayEvents(world,this);this.capture(world);}
  }
  mark(time:number,event:ReplayEvent){
    const difficulty=this.history.at(-1)?.difficulty;
    const latest=difficulty?{instantReplay:!!difficulty.instantReplay,enemyReplay:!!difficulty.enemyReplay}:null;
    const pending=this.pending.map(clip=>({time:clip.event.time,event:clip.event}));
    const plan=replayMark(latest,this.history.map(frame=>frame.time),pending,{time,event});
    if(plan.clearPass!==null)this.passes.delete(plan.clearPass);
    if(plan.pendingOrder!==null)this.pending=plan.pendingOrder.map(index=>this.pending[index]);
    if(plan.evict!==null)this.pending.splice(plan.evict,1);
    if(plan.frames!==null){
      this.pending.push({event:{...event,time},wall:this.clock(),frames:plan.frames.map(index=>this.history[index])});
    }
  }
  capture(s:World){
    this.nearMisses(s);
    const pending=this.pending.map(clip=>({time:clip.event.time,last:clip.frames.at(-1)?.time??-1}));
    const plan=replayCapture(s.time,this.history.map(frame=>frame.time),pending);
    if(!plan)return;
    const frame=picture(s);this.history.push(frame);
    this.history.splice(0,plan.dropHistory);
    for(const index of plan.append)this.pending[index].frames.push(frame);
  }
  private nearMisses(s:World){
    if(!s.projectiles.length&&!this.passes.size)return;
    for(const edit of replayPasses(s,this.passes)){
      if(edit.kind==='keep'){this.passes.set(edit.id,{gap:edit.gap,point:edit.point});continue;}
      if(edit.kind==='confirm')this.mark(s.time,{kind:'near-miss',shot:edit.id,point:edit.point});
      this.passes.delete(edit.id);
    }
  }
  take(time:number,ended:boolean,tail:(event:TimedEvent)=>boolean){
    const c=this.pending[0];if(!c)return null;
    if(!replayReady(this.clock()-c.wall,time,ended,c.event.time,c.event.kind)||tail(c.event))return null;
    this.pending.shift();return c;
  }
}
const blend=(a:number,b:number,f:number)=>a+(b-a)*f;
function tween<T extends {x:number;y:number}>(a:T,b:T|undefined,f:number):T{
  if(!b)return a;
  const out={...a,x:blend(a.x,b.x,f),y:blend(a.y,b.y,f)};
  for(const key of ['wavePhase','scopeTravel','depth','pitch','altitude','age','sinkDepth','propAngle','pingAge','bank'] as const){
    const left=Reflect.get(a,key),right=Reflect.get(b,key);
    if(typeof left==='number'&&typeof right==='number')Reflect.set(out,key,blend(left,right,f));
  }
  if('heading' in a&&'heading' in b&&typeof a.heading==='number'&&typeof b.heading==='number')
    Reflect.set(out,'heading',a.heading+(((b.heading-a.heading+540)%360)-180)*f);
  return out;
}
function actors<T extends {id:string|number;x:number;y:number}>(a:T[],b:T[],f:number){
  return a.map(v=>tween(v,b.find(next=>next.id===v.id),f));
}
export function replayPicture(clip:Clip,time:number){
  const i=clip.frames.findIndex(f=>f.time>time);
  if(i<=0)return i<0?clip.frames[clip.frames.length-1]:clip.frames[0];
  const a=clip.frames[i-1],b=clip.frames[i],f=(time-a.time)/(b.time-a.time);
  const frame = {...tween(a,b,f),time,ships:actors(a.ships,b.ships,f),projectiles:actors(a.projectiles,b.projectiles,f),
    aircraft:actors(a.aircraft,b.aircraft,f),drone:tween(a.drone,b.drone,f)};
  interpolateEnvironment(a, b, frame, f);
  return frame;
}
export class ReplayPlayback {
  readonly clip:Clip;
  readonly world:Frame;
  readonly rotation={yaw:0,pitch:0,zoom:1};
  cursor:number;
  private points=new Map<number,{x:number;y:number}>();
  constructor(clip:Clip){
    this.clip=clip;
    this.cursor=Math.max(clip.frames[0].time,clip.event.time-lead);
    const frame = replayPicture(clip,this.cursor);
    this.world={...frame};
    carryEnvironment(frame, this.world);
  }
  advance(seconds:number){
    this.cursor+=seconds;
    const frame = replayPicture(this.clip,this.cursor);
    Object.assign(this.world,frame,{time:this.cursor});
    carryEnvironment(frame, this.world);
    return this.cursor<=this.clip.event.time+aftermath;
  }
  camera(){return replayCamera(this.world,this.clip.event,this.rotation);}
  resetPointers(){this.points.clear();}
  press(id:number,x:number,y:number){this.points.set(id,{x,y});}
  release(id:number){this.points.delete(id);}
  zoomBy(factor:number){this.rotation.zoom=Math.max(.45,Math.min(2.4,this.rotation.zoom*factor));}
  move(id:number,x:number,y:number){
    const original=this.points.get(id);
    if(!original)return;
    const other=Array.from(this.points).find(([key])=>key!==id)?.[1];
    if(other){
      const old=Math.hypot(original.x-other.x,original.y-other.y);
      const next=Math.hypot(x-other.x,y-other.y);
      if(old>2&&next>2)this.zoomBy(old/next);
    }else{
      this.rotation.yaw=(this.rotation.yaw+(x-original.x)*.008)%(Math.PI*2);
      this.rotation.pitch=Math.max(-1.28,Math.min(1.28,this.rotation.pitch+(y-original.y)*.008));
    }
    this.points.set(id,{x,y});
  }
}
