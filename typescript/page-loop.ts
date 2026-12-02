// Animation, drawing and worker-step coordination extracted from app.js.
import type {World} from './patrol-world.ts';
import type {OceanScene,Orbit} from './scene.ts';
import type {ReplayRecorder,ReplayPlayback,Clip} from './instant-replay.ts';
import type {SoundSystem} from './audio.ts';
import type {ImagerPaper} from './sonar-imager.ts';
import type {CanvasScene} from './page-canvas.ts';
import {step,fireDeckGun} from './simulation.ts';
import {equipmentOutput} from './equipment.ts';
import {instruments,type Instrument,type Profile} from './sonar-transmitters.ts';
import {canIssue,applyHelmKeys,feedActive,wrapHeading,scopeBearing} from './controls.ts';
import type {OrbitTools_FocusRequest,TorpedoCamera_Focus,TorpedoCamera_Track} from './elm-ports.ts';
import {drawSonar,drawScope,drawGun,drawChart,drawHydrophones} from './page-canvas.ts';
import {distance} from './mechanics.ts';
import {electricalStatus} from './worker-readings.ts';
export interface FrameNodes {briefing:HTMLDialogElement;viewport:HTMLElement;world:HTMLCanvasElement;'scope-overlay':HTMLCanvasElement;tactical:HTMLCanvasElement;hydrophones:HTMLElement;'hydrophone-trace':HTMLCanvasElement;'mini-sonar':HTMLCanvasElement}
export interface PageFrame {
 readonly state:World;readonly patrolStarted:boolean;readonly scene:OceanScene|null;readonly replay:ReplayPlayback|null;
 readonly paused:boolean;readonly rate:number;readonly view:string;readonly keys:Set<string>;readonly recorder:ReplayRecorder|null;
 follow:TorpedoCamera_Track;readonly orbit:Orbit|null;readonly zoom:number;readonly instrument:string;lossSoundPlayed:boolean;readonly resultShown:boolean;
 requestOrbitFocus(input:Omit<OrbitTools_FocusRequest,'id'>):Promise<TorpedoCamera_Focus>;
 readonly sound:Pick<SoundSystem,'update'|'loss'|'replayTailActive'>;readonly nodes:FrameNodes;
 context():NonNullable<Parameters<SoundSystem['update']>[1]>;setRate(rate:number):void;
 currentPaper(mode:Instrument,profile:Profile):Pick<ImagerPaper,'advance'>;
 stepNotices(prior:StepReadings):void;stepFailed(error:unknown):void;exitReplay():void;beginReplay(clip:Clip):void;showResult():void;updateUI():void;
 canvasScene():CanvasScene;captureEvidence():void;persist():void;orbitMinimum():number;
}
export type StepReadings=ReturnType<typeof stepReadings>;
// Compare against values from just before a reply mutates the patrol in place.
export function stepReadings(s:World){return {watch:{...s.watchWarnings},electrical:electricalStatus(s),pressure:s.pressureAlarm,event:s.events[0],alert:s.alert,outsidePickup:distance(s,s.home)>=400,rescued:s.operation?.rescued||0,holding:s.operation?.holding,route:!!s.route};}
export function pageLoop(page:PageFrame){
 const $=<K extends keyof FrameNodes>(id:K)=>page.nodes[id];
 let last=performance.now(),lastUI=0,lastSave=0,frameRequest:number|null=null,renderClock=0,presentationSeconds=0;
 // One step stays in flight; intervening frame time joins the next step.
 let shaking=false,stepping=false,unsteppedTime=0,gunFiring=false,stepInFlight:Promise<void>|null=null,clockHeld=false;
 let orbitSample:{camera:Orbit;patrol:World;time:number;track:TorpedoCamera_Track}|null=null,orbitReading=false;
 function followOrbit(){
  const camera=page.orbit,patrol=page.state,track=page.follow;
  if(page.view!=='orbit'||!camera){orbitSample=null;return;}
  camera.distance=Math.max(page.orbitMinimum(),camera.distance);
  if(track.follow===null){delete camera.focus;orbitSample=null;return;}
  const time=patrol.time;
  if(orbitReading||orbitSample?.camera===camera&&orbitSample.patrol===patrol&&orbitSample.track===track&&orbitSample.time===time)return;
  const reading={camera,patrol,time,track};orbitSample=reading;orbitReading=true;
  void page.requestOrbitFocus({track,shots:patrol.projectiles,time}).then(result=>{
   orbitReading=false;
   if(orbitSample!==reading||page.view!=='orbit'||camera!==page.orbit||patrol!==page.state||track!==page.follow)return;
   page.follow=result.state;reading.track=result.state;
   if(result.focus)camera.focus=result.focus;else delete camera.focus;
  },error=>{orbitReading=false;console.warn('Orbit camera focus unavailable',error);});
 }
 function scheduleFrame(){if(page.patrolStarted&&frameRequest===null&&!$('briefing').open)frameRequest=requestAnimationFrame(frame);}
 $('briefing').addEventListener('close',()=>{last=performance.now();scheduleFrame();});
function frame(now:number){
 frameRequest=null;
 if(!page.patrolStarted||$('briefing').open)return;
 // A frame stamped before the page last set its clock (the first after the
 // briefing closes) has taken no time, not negative time.
 const realDt=Math.max(0,Math.min((now-last)/1000,.5));last=now;const ctx=page.context();
 if(page.replay){
  if(!page.scene)throw new Error('A replay requires a scene');
  const r=page.nodes.viewport.getBoundingClientRect();
  if(page.replay.advance(realDt)){page.scene.resize(r.width,r.height);page.scene.render(page.replay.world,'replay',1,page.replay.cursor,page.replay.camera(),page.replay.cursor);}
  else page.exitReplay();
  scheduleFrame();return;
 }
 if(canIssue(page.state,ctx)){
  applyHelmKeys(page.state,ctx,page.keys,realDt);if(page.view==='gun'&&page.keys.has('KeyJ')&&feedActive(page.state,'gun')&&!gunFiring){gunFiring=true;fireDeckGun(page.state,{bearing:wrapHeading(page.state.heading+page.state.gun.angle),elevation:page.state.gun.elevation}).then(fired=>{if(fired)page.setRate(1);}).finally(()=>{gunFiring=false;});}const observation=['scope','gun','tower','drone'].includes(page.view)&&feedActive(page.state,page.view)?page.view:null;
  if(!clockHeld)unsteppedTime+=realDt*page.rate;
  if(!stepping&&!clockHeld){
   const patrol=page.state,dt=unsteppedTime;let sampleTime=page.state.time,prior:StepReadings|null=null;unsteppedTime=0;stepping=true;
   stepInFlight=step(patrol,dt,{timeRate:page.rate,lampInView:page.scene?.lampView===page.view?page.scene.lampSource:null,beforeTicks:s=>{prior=stepReadings(s);},afterTick:s=>{
    const quality=equipmentOutput(s,'sonar');
    if(quality>0&&!electricalStatus(s).blackout)for(const mode of instruments){
     const profile=s.imagers[mode];if(profile)page.currentPaper(mode,profile).advance(s,s.time-sampleTime,quality);
    }
    sampleTime=s.time;
    page.recorder?.capture(s);
    if(s===page.state)renderClock=s.time;
   },observation,look:page.view==='drone'?page.state.drone.heading:page.view==='gun'?page.state.heading+page.state.gun.angle:page.view==='tower'?page.state.heading+page.state.towerAngle:scopeBearing(page.state)}).then(
    ()=>{if(patrol===page.state){if(!prior)throw new Error('A completed step omitted its prior readings');page.stepNotices(prior);}},
    error=>{if(patrol===page.state&&page.patrolStarted)page.stepFailed(error);}
   ).finally(()=>{stepping=false;});
  }
  presentationSeconds+=realDt;
  page.sound.update(page.state,ctx);
 }
 if(page.patrolStarted&&!ctx.modal&&!page.paused){
  const ended=page.state.status!=='patrol';
  if(ended&&page.state.status==='lost'&&!page.lossSoundPlayed){page.sound.loss(page.state);page.lossSoundPlayed=true;}
  const clip=page.recorder?.take(page.state.time,ended,event=>page.sound.replayTailActive(event));
  if(clip){page.beginReplay(clip);scheduleFrame();return;}
  if(ended&&page.state.cookoff&&!page.resultShown)renderClock=Math.min(page.state.time+2,renderClock+realDt);
  if(ended&&!page.recorder?.pending.length&&(!page.state.cookoff||renderClock>=page.state.time+1.5))page.showResult();
 }
 if(String(feedActive(page.state,page.view))!==$('world').dataset.online)page.updateUI();
 if(page.state.shock||shaking){
  shaking=page.state.shock>0;
  page.nodes.viewport.style.setProperty('--shock-x',Math.sin(renderClock*27)*page.state.shock*2.3+'px');
  page.nodes.viewport.style.setProperty('--shock-y',Math.cos(renderClock*19)*page.state.shock*1.7+'px');
 }
 const r=page.nodes.viewport.getBoundingClientRect();
 followOrbit();
 if(page.scene&&feedActive(page.state,page.view)){page.scene.resize(r.width,r.height);page.scene.render(page.state,page.view,page.zoom,renderClock,page.orbit,presentationSeconds);}
 const canvasView=page.canvasScene();if(page.view==='scope'&&feedActive(page.state,'scope'))drawScope($('scope-overlay'),canvasView);if(page.view==='gun'&&feedActive(page.state,'gun'))drawGun($('scope-overlay'));if(page.view==='sonar'){drawSonar($('tactical'),false,renderClock,canvasView);if(page.instrument==='bearings'&&!$('hydrophones').hidden)drawHydrophones($('hydrophone-trace'),renderClock,canvasView);}if(page.view==='chart')drawChart($('tactical'),canvasView);drawSonar($('mini-sonar'),true,renderClock,canvasView);page.captureEvidence();
 if(now-lastUI>100){page.updateUI();page.sound.update();lastUI=now;}if(now-lastSave>8000&&!ctx.modal&&!page.paused){page.persist();lastSave=now;}scheduleFrame();
}
 return {
  suspend(){if(frameRequest!==null){cancelAnimationFrame(frameRequest);frameRequest=null;}},
  resetClock(){last=performance.now();},
  resetPatrolClock(time:number){renderClock=time;unsteppedTime=0;},
  get presentationSeconds(){return presentationSeconds;},
  // Holding starts no step and accrues no time. Answer after the pending step's
  // notices land, so a check can verify the patrol's clock stayed still.
  testClock:{hold(){clockHeld=true;return Promise.resolve(stepInFlight).then(()=>page.state.time,()=>page.state.time);},release(){clockHeld=false;return page.state.time;}},
 };
}
