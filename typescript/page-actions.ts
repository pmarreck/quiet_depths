import type {ImagerPaper,Instrument,Profile} from './sonar-imager.ts';
// Commands and effects used by the browser's Elm views. Rules are read from worker snapshots.
import {pageElement as $} from "./page-dom.js";
import {dieselModes} from "./page-catalog.js";
import {rad} from "./mechanics.js";
import {ping,photograph,fire,decoy,deployDrone,recallDrone,log,aimGunAt,orderScope,requestRecon,startRescue,dronePhotograph} from "./simulation.ts";
import {maxRun} from "./combat.ts";
import {scopeWashed} from "./environment.ts";
import {scopeBearing,alignScope,canIssue,feedActive,setHelmOrder,opticalZoomLimit} from "./controls.js";
import {photoArchive,type photoArchiveWriter} from "./photos.ts";
import {captureOptics,captureSatellite} from "./photo-capture.ts";
import {contactEstimate} from "./contact-display-cache.ts";
import {batteryOutput,droneDeployReason,electricalStatus,equipmentOutput,generatorOutput,operationApproach,operationConditions,opticCondition,partialCredit,readingsOf,reconSettled,reconStatus,torpedoTubes} from "./worker-readings.ts";
import type {PagePatrol} from './page-patrol.js';
import type {PointerChart} from './page-pointer.js';
import type {SoundSystem} from './audio.ts';
import type {OceanScene} from './scene.ts';
import type {StepReadings} from './page-loop.js';
import {stepEffects} from './step-notices.js';
import {planBoatAction} from './boat-actions.js';
import {stationAction} from './station-actions.js';
import type {ElmRegistry} from './elm-ports.ts';

export function isDieselMode(value: unknown): value is keyof typeof dieselModes {
 return typeof value==='string'&&Object.hasOwn(dieselModes,value);
}
export interface ActionsPage {
 readonly zooms:Partial<Record<string,number>>;readonly state:PagePatrol;readonly view:string;context():Parameters<typeof canIssue>[1];readonly scene:OceanScene|null;zoom:number;
 readonly loop:{presentationSeconds:number};readonly vp:HTMLElement;readonly shortcuts:{rovKeyHint():string};readonly compactLayout:{matches:boolean};
 readonly chart:PointerChart;readonly selected:string|null;readonly instrument:'bearings'|Instrument;readonly selectedProfiles:Record<Instrument,Profile>;
 readonly sound:Pick<SoundSystem,'tone'>;updateUI():void;setView(view:string):Promise<void>;setRate(rate:number):void;persist():void;toast(text:string):void;
 readonly photoWrites:ReturnType<typeof photoArchiveWriter>;
 order(axis:'heading'|'depth'|'speed',value:number):boolean;currentPaper():ImagerPaper;closeDrawer():void;openDrawer(name:string):void;
 readonly gunTarget:string;extractionArmed:boolean;readonly rate:number;lastToast:string;reconPlacement:boolean;galleryKey:string;
 readonly endMission:ReturnType<ElmRegistry['EndMission']['init']>;orderAxis:'heading'|'depth'|'speed'|null;
}
export function pageActions(page:ActionsPage){
 let reconCaptureAttempt=0,writingRecon=false;
 const scopeExposures=new Set<Promise<void>>();
 const settlePhotos=async()=>{
  await Promise.allSettled(scopeExposures);
  await page.photoWrites.settled();
 };
 function applyBoatAction(kind:string,input:object={}){
  const patrol=page.state;
  for(const effect of planBoatAction(kind,patrol,input)){
   switch(effect.kind){
    case 'order':Object.assign(patrol,effect.fields);break;
    case 'home':patrol.route={...patrol.home};break;
    case 'log':void log(patrol,effect.text,effect.category??undefined);break;
    case 'toast':page.toast(effect.text);break;
    case 'refresh':page.updateUI();break;
   }
  }
 }
function reconState(){const r=page.state.recon;if(!r)throw new Error('Reconnaissance state unavailable');return r;}
// The periscope's tools, each order checked as the command it is when it arrives. The
// readout returns the optics to their lowest magnification.
const periscopeOrders={
 mast:{enabled:()=>equipmentOutput(page.state,'periscope')>0,run:scopeToggle},
 photo:{enabled:()=>feedActive(page.state,'scope')&&page.state.photoCooldown===0&&!scopeWashed(page.state),run:takePhoto},
 center:{enabled:()=>feedActive(page.state,'scope'),run:()=>alignScope(page.state,page.context(),'center')},
 steer:{enabled:()=>feedActive(page.state,'scope'),run:()=>alignScope(page.state,page.context(),'helm-to-scope')},
 zoomIn:{enabled:()=>feedActive(page.state,page.view)&&page.zoom<opticalZoomLimit(page.view),run:()=>changeZoom(1.3)},
 zoomOut:{enabled:()=>feedActive(page.state,page.view)&&page.zoom>1,run:()=>changeZoom(1/1.3)},
 zoomReset:{enabled:()=>feedActive(page.state,page.view),run:()=>changeZoom(1/page.zoom)},
};
// The sonar's tools. The ping and the scan are commands, checked when they arrive; the
// profile, the strip and the plot's range are the operator's choices.
const sonarCommands={
 ping:{enabled:()=>page.state.pingCooldown===0&&equipmentOutput(page.state,'sonar')>0,run:doPing},
 transmit:{enabled:()=>page.instrument!=='bearings'&&(page.state.imagers[page.instrument]||equipmentOutput(page.state,'sonar')>0),run:()=>{if(page.instrument==='bearings')return;page.state.imagers[page.instrument]=page.state.imagers[page.instrument]?null:page.selectedProfiles[page.instrument];page.persist();}},
};
// The ROV's tools, each command checked when it arrives; the monitor's SUB HELM returns to the chart.
const rovOrders={
 deploy:{enabled:()=>!droneDeployReason(page.state),run:()=>deployDrone(page.state).then(launched=>{if(launched){page.setView('drone');if(!page.compactLayout.matches)page.toast(page.shortcuts.rovKeyHint());}else page.toast(droneDeployReason(page.state));})},
 recall:{enabled:()=>page.state.drone.mode==='remote',run:()=>recallDrone(page.state)},
 photo:{enabled:()=>page.view==='drone'&&feedActive(page.state,'drone')&&page.state.photoCooldown===0,run:takePhoto},
};
// The chart's tools. Clearing the route, plotting home and placing the recon area are
// commands, checked when they arrive; zoom and centering move only the chart's view.
const chartOrders={
 clear:{enabled:()=>true,run:()=>applyBoatAction('clearRoute')},
 home:{enabled:()=>!page.state.convoy&&(page.state.mission!=='tiebreaker'||page.state.phase==='extract'),run:()=>applyBoatAction('returnHome')},
 recon:{enabled:()=>!!page.state.difficulty.satellite,run:beginReconArea},
};
// The sub drawer's actions, each checked as the command it is when it arrives.
const boatOrders={
 engine:{enabled:()=>true,run:()=>applyBoatAction('toggleEngine')},
 silent:{enabled:()=>true,run:()=>silent(true)},
 stop:{enabled:()=>true,run:()=>setHelmOrder(page.state,{...page.context(),view:'chart'},'speed',0)},
 decoy:{enabled:()=>page.state.decoys>0,run:()=>decoy(page.state).then(away=>{if(away){page.sound.tone('fire');page.toast('Noisemaker away. Turn and go quiet.');}})},
 repair:{enabled:()=>true,run:()=>assignDamageControl()},
 dieselMode:{enabled:()=>page.state.engine==='diesel',run:(mode:string)=>routeDieselPower(mode)},
};
function scopeToggle(){
 const patrol=page.state;
 if(!canIssue(patrol,page.context())||!equipmentOutput(patrol,'periscope'))return;
 const action=stationAction('mast',{depth:patrol.depth,raised:patrol.scope});
 if(action.kind==='notice'){page.toast(action.text);return;}
 orderScope(patrol,action.raised).then(()=>{if(!page.state.scope)page.scene?.clear();page.updateUI();});
}
function takePhoto(){
 const patrol=page.state,view=page.view;
 if(!canIssue(patrol,page.context()))return;
 const action=stationAction('photo',{view,feed:!!feedActive(patrol,view),washed:view==='scope'&&scopeWashed(patrol),cooldown:patrol.photoCooldown,mission:patrol.mission});
 if(action.kind==='ignore')return;
 if(action.kind==='notice'){page.toast(action.text);return;}
 if(action.kind==='drone'){
  if(action.survey)dronePhotograph(patrol).then(result=>page.toast(result.text));
  patrol.photoCooldown=action.cooldown;
  expose({source:'drone',takenAt:patrol.time,bearing:patrol.drone.heading,depth:patrol.drone.depth,caption:action.caption,seed:patrol.patrol.seed,mission:patrol.mission});
  page.sound.tone('photo');page.updateUI();return;
 }
 const look=scopeBearing(patrol);
 const pending=photograph(patrol,look).then(async evidence=>{
  if(patrol!==page.state)return;
  const caption=stationAction('photoCaption',{evidence:!!evidence,captured:patrol.photos.length,goal:patrol.patrol.photoGoal});
  const exposure=expose({source:'scope',takenAt:patrol.time,bearing:look,depth:patrol.depth,caption,seed:patrol.patrol.seed,mission:patrol.mission});page.sound.tone('photo');page.updateUI();
  await exposure;
 });
 scopeExposures.add(pending);
 void pending.then(()=>scopeExposures.delete(pending),error=>{scopeExposures.delete(pending);console.warn('Camera capture unavailable',error);});
 patrol.photoCooldown=action.cooldown;
}
function doPing(){
 if(!canIssue(page.state,page.context()))return;
 ping(page.state).then(accepted=>{
  const action=stationAction('ping',{accepted:!!accepted,sonar:equipmentOutput(page.state,'sonar')});
  if(action.kind==='sound'){page.sound.tone(action.tone);page.setRate(action.rate);}
  else page.toast(action.text);
  page.updateUI();
 });
}
function silent(forceBoat=false){if(canIssue(page.state,page.context()))applyBoatAction('silent',{forceBoat,view:page.view});}
function routeDieselPower(mode:string){
 if(!isDieselMode(mode))return;
 applyBoatAction('dieselRouting',{mode,label:dieselModes[mode]});
}
// The Elm propulsion view sends orders; each is checked against the moment it arrives.
const propulsionOrders={
 engine:{enabled:()=>page.view!=='drone',run:(engine:string)=>applyBoatAction('chooseEngine',{engine,generator:generatorOutput(page.state)})},
 silent:{enabled:()=>page.view!=='drone',run:()=>silent()},
 dieselMode:{enabled:()=>page.state.engine==='diesel'&&page.view!=='drone',run:routeDieselPower},
};
function assignDamageControl(){
 applyBoatAction('repairs',{battery:batteryOutput(page.state),generator:generatorOutput(page.state)});
}
// The deck gun's tools over its sight. The aim is a command, checked when it arrives;
// the trigger is a held control the page's own listeners work.
const gunToolOrders={
 aim:{enabled:()=>page.view==='gun'&&feedActive(page.state,'gun')&&!!page.gunTarget,run:()=>{const id=page.gunTarget,c=page.state.contacts.find(c=>c.id===id),air=page.state.aircraft.find(p=>p.id===id);if(air&&readingsOf(page.state).gunTargets.some(target=>target.aircraft&&target.id===id)){aimGunAt(page.state,{...air,vx:Math.sin(rad(air.heading))*air.speed,vy:Math.cos(rad(air.heading))*air.speed});return;}if(c?.range){const e=contactEstimate(page.state,c);if(!e)return;aimGunAt(page.state,{x:e.x,y:e.y,vx:c.fix?.vx||0,vy:c.fix?.vy||0,altitude:2});}}},
};
const gunOrders={
 open:{enabled:()=>true,run:()=>page.setView('gun')},
 decoy:{enabled:()=>page.state.decoys>0,run:()=>decoy(page.state).then(away=>{if(away){page.sound.tone('fire');page.toast('Noisemaker deployed. Turn away and go quiet.');}})},
};
// Torpedo orders from the Elm panel, checked as the button and slider were. Every
// order counts as handled, refused or not, so the panel stops holding the run.
function askEndMission(){
 page.setRate(1);
 page.endMission.ports.endMissionReading.send({mission:page.state.mission,partial:partialCredit(page.state)});
 $('end-mission-dialog').showModal();
}
const torpedoOrders={
 fire:{enabled:()=>!!page.state.contacts.find(c=>c.id===page.selected)&&equipmentOutput(page.state,'tubes')>0&&torpedoTubes(page.state).next!==null&&page.state.depth<=100,run:()=>launchSelected()},
 run:{enabled:()=>true,run:(value:number)=>{page.state.runSetting=stationAction('run',{value,limit:maxRun(page.state)});}},
};
// The Elm operation card sends orders; each is checked against the moment it arrives.
const operationOrders={
 'start-rescue':{enabled:()=>!!page.state.operation&&!page.state.operation.completed&&page.state.mission!=='survey'&&!!operationConditions(page.state)?.onStation,run:()=>{
  startRescue(page.state).then(started=>{if(started){page.setRate(1);const event=page.state.events[0];if(event)page.toast(event.text);}});
 }},
 approach:{enabled:()=>!!operationApproach(page.state),run:()=>applyBoatAction('approach',{approach:operationApproach(page.state)??null})},
 hold:{enabled:()=>true,run:()=>applyBoatAction('hold',{approach:operationApproach(page.state)??null})},
};
function stepNotices(prior:StepReadings){
 const effects=stepEffects(prior,page.state,{armed:page.extractionArmed,rate:page.rate,lastToast:page.lastToast});
 for(const effect of effects){
  switch(effect.kind){
   case 'slow':page.setRate(1);break;
   case 'sound':page.sound.tone(effect.tone);break;
   case 'toast':page.toast(effect.text);break;
   case 'arm':page.extractionArmed=effect.armed;break;
   case 'ask':askEndMission();break;
   case 'remember':page.lastToast=effect.text;break;
  }
 }
}
function launchSelected(){
 const target=page.state.contacts.find(c=>c.id===page.selected);if(!target)return;
 const notice=stationAction('launchNotice',{depth:page.state.depth,side:target.side,identified:!!target.identified,military:!!target.military});
 if(notice){page.toast(notice);return;}
 fire(page.state,target.id).then(fired=>{if(fired){page.sound.tone('fire');page.setRate(1);page.toast('Torpedo running. Its own sonar will arm and acquire a return.');}});
}
function changeZoom(factor:number){if(!canIssue(page.state,page.context())||!feedActive(page.state,page.view))return;page.zoom=stationAction('zoom',{value:page.zoom,factor,limit:opticalZoomLimit(page.view)});page.zooms[page.view]=page.zoom;page.updateUI();}
function openOrder(axis:string|undefined){
 if(axis!=='heading'&&axis!=='depth'&&axis!=='speed')return;page.closeDrawer();page.orderAxis=axis;page.updateUI();
}
async function beginReconArea(){
 if(!page.state.difficulty.satellite)return;
 const patrol=page.state;
 if(!canIssue(patrol,page.context()))return;
 page.closeDrawer();await page.setView('chart');
 if(page.state!==patrol||page.view!=='chart'||!canIssue(patrol,page.context()))return;
 const plan=stationAction('reconPlacement',{settled:reconSettled(page.state),zoom:page.chart.zoom});
 page.reconPlacement=plan.place;
 if(plan.place){page.chart.zoom=plan.zoom;page.toast(plan.text);}
 else page.openDrawer('recon');
 page.updateUI();
}
const reconRequest={enabled:()=>!!page.chart.reconArea&&reconStatus(page.state).canRequest,run:()=>{const area=page.chart.reconArea;if(!area)return;return requestRecon(page.state,area).then(queued=>{if(queued){page.setRate(1);page.toast('Recon task queued. Radio uplink needs 15 m or less; reception holds below 30 m.');page.persist();}});}};
async function expose(p:Record<string,unknown>&{source:'scope'|'drone'}){
 const patrol=page.state,scene=page.scene;
 try{
  if(!scene)throw new Error('Camera unavailable');
  const r=page.vp.getBoundingClientRect();scene.resize(r.width,r.height);scene.render(patrol,p.source,page.zoom,patrol.time,undefined,page.loop.presentationSeconds);
  const photo=await page.photoWrites.expose(patrol,p,()=>captureOptics(scene,opticCondition(patrol,p.source==='scope'?'scope':'drone')));
  if(patrol!==page.state)return;
  if(photo){page.persist();page.galleryKey='';page.toast('Photograph archived in Photos.');}
  else page.toast('Camera image unavailable. Exposure was not archived.');
 }catch(error){
  console.warn('Camera capture unavailable',error);
  if(patrol===page.state)page.toast('Camera capture failed. Try another exposure.');
 }
}
function captureEvidence(){
 const patrol=page.state,r=patrol.recon,scene=page.scene;
 if(writingRecon||electricalStatus(patrol).blackout||!r||!scene||r.phase!=='complete'||!r.packet||patrol.reconArchivedSequence>=r.sequence||performance.now()<reconCaptureAttempt)return;
 const {packet,sequence}=r;
 const existing=photoArchive(patrol).some(p=>p.reconId===packet.id&&p.seed===patrol.patrol.seed&&p.takenAt===packet.capturedAt);
 if(existing){patrol.reconArchivedSequence=sequence;return;}
 reconCaptureAttempt=performance.now()+5000;
 const unavailable=(error:unknown)=>{
  console.warn('Reconnaissance camera unavailable',error);
  if(patrol===page.state)page.toast('Image rendering unavailable. The timestamped contact report is still on the chart.');
 };
 try{
  const image=captureSatellite(scene,patrol,packet);if(!image)return;
  const write=page.photoWrites.record(patrol,{source:'satellite',image,takenAt:packet.capturedAt,receivedAt:packet.receivedAt,caption:'CLASSIFIED · '+(packet.night?'Night lights':'Surface reconnaissance'),night:packet.night,coverage:packet.coverage,area:packet.area,reconId:packet.id,seed:patrol.patrol.seed,mission:patrol.mission});
  writingRecon=true;
  void write.then(photo=>{
   if(patrol!==page.state)return;
   if(!photo){page.toast('Image rendering unavailable. The timestamped contact report is still on the chart.');return;}
   patrol.reconArchivedSequence=sequence;page.persist();page.galleryKey='';page.toast('Reconnaissance image archived in Photos.');
  }).catch(unavailable).finally(()=>{writingRecon=false;});
 }catch(error){unavailable(error);}
}
 return {scopeToggle,takePhoto,doPing,silent,routeDieselPower,assignDamageControl,askEndMission,launchSelected,changeZoom,beginReconArea,settlePhotos,captureEvidence,stepNotices,reconState,openOrder,periscopeOrders,sonarCommands,rovOrders,chartOrders,boatOrders,propulsionOrders,gunToolOrders,gunOrders,torpedoOrders,operationOrders,reconRequest};
}
