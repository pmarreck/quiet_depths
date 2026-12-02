import type {ImagerPaper} from './sonar-imager.ts';
// Commands and effects used by the browser's Elm views. Rules are read from worker snapshots.
import {pageElement as $} from "./page-dom.ts";
import {dieselModes,isDieselMode,batteryOutput,generatorOutput} from "./power-plant.ts";
import {torpedoTubes} from "./torpedo-tubes.ts";
import {equipmentOutput,opticCondition} from "./equipment.ts";
import {distance,rad,clamp} from "./mechanics.ts";
import {MISSIONS} from "./missions.ts";
import {ping,photograph,fire,decoy,deployDrone,recallDrone,log,aimGunAt,orderScope,requestRecon,startRescue,dronePhotograph} from "./simulation.ts";
import {droneDeployReason,SYSTEM_NAMES} from "./systems.ts";
import {operationApproach,operationConditions} from "./missions.ts";
import {maxRun} from "./combat.ts";
import {environmentAt,scopeWashed} from "./environment.ts";
import {scopeBearing,alignScope,canIssue,feedActive,setHelmOrder,opticalZoomLimit} from "./controls.ts";
import {isSurfaced} from "./vehicle-status.ts";
import {photoArchive,type photoArchiveWriter} from "./photos.ts";
import {captureOptics,captureSatellite} from "./photo-capture.ts";
import {reconStatus} from "./recon.ts";
import {estimateAt} from "./track-estimates.ts";
import {extractionPrompt,partialCredit} from "./early-end.ts";
import {electricalStatus} from "./worker-readings.ts";
import type {PagePatrol} from './page-patrol.ts';
import type {PointerChart} from './page-pointer.ts';
import type {SoundSystem} from './audio.ts';
import type {OceanScene} from './scene.ts';
import type {Instrument,Profile} from './sonar-transmitters.ts';
import type {StepReadings} from './page-loop.ts';
import type {ElmRegistry} from './elm-ports.ts';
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
 clear:{enabled:()=>true,run:()=>{page.state.route=null;page.toast('Waypoint cleared. Holding ordered heading.');}},
 home:{enabled:()=>!page.state.convoy&&(page.state.mission!=='tiebreaker'||page.state.phase==='extract'),run:()=>{page.state.route={...page.state.home};page.state.targetSpeed=6;page.state.silent=false;page.toast(page.state.mission==='sneaky-seamen'?'Gate B plotted. Cross at any depth.':'Extraction plotted. Surface inside the pickup circle to finish.');}},
 recon:{enabled:()=>!!page.state.difficulty.satellite,run:beginReconArea},
};
// The sub drawer's actions, each checked as the command it is when it arrives.
const boatOrders={
 engine:{enabled:()=>true,run:()=>{if(page.state.engine==='diesel'){page.state.engine='electric';return;}if(page.state.depth>14||page.state.fuel<=0){page.toast('Diesel needs air above 14 m and fuel.');return;}page.state.engine='diesel';page.state.silent=false;}},
 silent:{enabled:()=>true,run:()=>silent(true)},
 stop:{enabled:()=>true,run:()=>setHelmOrder(page.state,{...page.context(),view:'chart'},'speed',0)},
 decoy:{enabled:()=>page.state.decoys>0,run:()=>decoy(page.state).then(away=>{if(away){page.sound.tone('fire');page.toast('Noisemaker away. Turn and go quiet.');}})},
 repair:{enabled:()=>true,run:()=>assignDamageControl()},
 dieselMode:{enabled:()=>page.state.engine==='diesel',run:(mode:string)=>routeDieselPower(mode)},
};
function scopeToggle(){if(!canIssue(page.state,page.context())||!equipmentOutput(page.state,'periscope'))return;if(page.state.depth>15){page.toast('Rise to 15 meters or less to raise the scope.');return;}orderScope(page.state,!page.state.scope).then(()=>{if(!page.state.scope)page.scene?.clear();page.updateUI();});}
function takePhoto(){
 if(!canIssue(page.state,page.context())||page.state.photoCooldown>0)return;
 if(page.view==='drone'&&feedActive(page.state,'drone')){if(page.state.mission==='survey')dronePhotograph(page.state).then(result=>page.toast(result.text));page.state.photoCooldown=4;expose({source:'drone',takenAt:page.state.time,bearing:page.state.drone.heading,depth:page.state.drone.depth,caption:page.state.mission==='survey'?'ROV survey exposure':'ROV camera exposure',seed:page.state.patrol.seed,mission:page.state.mission});page.sound.tone('photo');page.updateUI();return;}
 if(page.view!=='scope'||!feedActive(page.state,'scope'))return;
 if(scopeWashed(page.state)){page.toast('A wave washed over the lens. Wait for the trough.');return;}
 const patrol=page.state,look=scopeBearing(page.state);
 const pending=photograph(patrol,look).then(async evidence=>{
  if(patrol!==page.state)return;
  const exposure=expose({source:'scope',takenAt:page.state.time,bearing:look,depth:page.state.depth,caption:evidence?'Merchant silhouette · '+page.state.photos.length+'/'+page.state.patrol.photoGoal:'Periscope exposure',seed:page.state.patrol.seed,mission:page.state.mission});page.sound.tone('photo');page.updateUI();
  await exposure;
 });
 scopeExposures.add(pending);
 void pending.then(()=>scopeExposures.delete(pending),error=>{scopeExposures.delete(pending);console.warn('Camera capture unavailable',error);});
 page.state.photoCooldown=4;
}
function doPing(){if(!canIssue(page.state,page.context()))return;ping(page.state).then(pinged=>{if(pinged){page.sound.tone('ping');page.setRate(1);}else page.toast(equipmentOutput(page.state,'sonar')?'Sonar capacitors recharging.':'Sonar array offline.');page.updateUI();});}
function silent(forceBoat=false){if(!canIssue(page.state,page.context())||page.view==='drone'&&!forceBoat)return;page.state.silent=!page.state.silent;if(page.state.silent){page.state.targetSpeed=clamp(page.state.targetSpeed,-3,3);log(page.state,'Rig for silent running. Maximum three knots.');}page.updateUI();}
function routeDieselPower(mode:string){
 if(!isDieselMode(mode))return;
 page.state.dieselMode=mode;
 log(page.state,'Diesel power set to '+dieselModes[page.state.dieselMode]+'.');
}
// The Elm propulsion view sends orders; each is checked against the moment it arrives.
const propulsionOrders={
 engine:{enabled:()=>page.view!=='drone',run:(engine:string)=>{
  if(engine==='electric'){page.state.engine='electric';log(page.state,'Electric motors engaged.');}
  else if(engine==='diesel'){if(page.state.depth>14){page.toast('Diesel needs air. Rise to 14 meters or less first.');return;}if(page.state.fuel<=0){page.toast('Diesel fuel exhausted.');return;}page.state.engine='diesel';page.state.silent=false;log(page.state,generatorOutput(page.state)?'Diesel generator online.':'Diesel selected. Generator or fuel feed offline.','warning');}
 }},
 silent:{enabled:()=>page.view!=='drone',run:()=>silent()},
 dieselMode:{enabled:()=>page.state.engine==='diesel'&&page.view!=='drone',run:routeDieselPower},
};
function assignDamageControl(){
 if(page.state.systems.crew<=0){page.toast('No repair crew available.');return;}
 if(!batteryOutput(page.state)&&!generatorOutput(page.state)){page.toast('Damage control needs electrical power.');return;}
 const canRepair=(value:number,limit:number)=>value>0&&value<limit;
 if(!page.state.fuelFire&&!page.state.fuelLeak&&!page.state.flood&&!page.state.water&&!canRepair(page.state.hull,page.state.repairLimits.hull)&&!Object.keys(SYSTEM_NAMES).some(k=>canRepair(page.state.systems[k],page.state.repairLimits[k]))){
  page.toast('No leaks or damage within onboard repair limits.');return;
 }
 page.state.repair=120;log(page.state,'Damage control assigned. Sealing leaks, restoring equipment and pumping the bilge.');
 page.toast('Damage control working for 2 minutes. Uses battery.');
}
// The deck gun's tools over its sight. The aim is a command, checked when it arrives;
// the trigger is a held control the page's own listeners work.
const gunToolOrders={
 aim:{enabled:()=>page.view==='gun'&&feedActive(page.state,'gun')&&!!page.gunTarget,run:()=>{const id=page.gunTarget,c=page.state.contacts.find(c=>c.id===id),air=page.state.aircraft.find(p=>p.id===id);if(air&&visualAircraft().some(v=>v.id===id)){aimGunAt(page.state,{...air,vx:Math.sin(rad(air.heading))*air.speed,vy:Math.cos(rad(air.heading))*air.speed});return;}if(c?.range){const e=estimateAt(c,page.state.time);if(!e)return;aimGunAt(page.state,{x:e.x,y:e.y,vx:c.fix?.vx||0,vy:c.fix?.vy||0,altitude:2});}}},
};
const gunOrders={
 open:{enabled:()=>true,run:()=>page.setView('gun')},
 decoy:{enabled:()=>page.state.decoys>0,run:()=>decoy(page.state).then(away=>{if(away){page.sound.tone('fire');page.toast('Noisemaker deployed. Turn away and go quiet.');}})},
};
// Torpedo orders from the Elm panel, checked as the button and slider were. Every
// order counts as handled, refused or not, so the panel stops holding the run.
function askEndMission(){
 page.setRate(1);
 page.endMission.ports.endMissionReading.send({objective:MISSIONS.find(m=>m.id===page.state.mission)?.short??'Mission',partial:partialCredit(page.state)});
 $('end-mission-dialog').showModal();
}
const torpedoOrders={
 fire:{enabled:()=>!!page.state.contacts.find(c=>c.id===page.selected)&&equipmentOutput(page.state,'tubes')>0&&torpedoTubes(page.state).next!==null&&page.state.depth<=100,run:()=>launchSelected()},
 run:{enabled:()=>true,run:(value:number)=>{page.state.runSetting=clamp(value,100,maxRun(page.state));}},
};
function visualAircraft(){const e=environmentAt(page.state);return isSurfaced(page.state)?page.state.aircraft.filter(p=>p.hull>0&&distance(page.state,p)<e.opticalRange):[];}
// The Elm operation card sends orders; each is checked against the moment it arrives.
const operationOrders={
 'start-rescue':{enabled:()=>!!page.state.operation&&!page.state.operation.completed&&page.state.mission!=='survey'&&!!operationConditions(page.state)?.onStation,run:()=>{
  startRescue(page.state).then(started=>{if(started){page.setRate(1);const event=page.state.events[0];if(event)page.toast(event.text);}});
 }},
 approach:{enabled:()=>!!operationApproach(page.state),run:()=>{const p=operationApproach(page.state);if(!p)return;page.state.route={x:p.x,y:p.y,radius:p.radius};page.state.targetDepth=p.depth;page.state.targetSpeed=3;page.state.silent=false;page.toast('Approach plotted. Sub will stop beside the site. Watch clearance.');}},
 hold:{enabled:()=>true,run:()=>{page.state.route=null;page.state.targetSpeed=0;page.state.targetDepth=operationApproach(page.state)?.depth??page.state.depth;page.toast('All stop. Ballast and planes holding ordered depth.');}},
};
// The sounds, notices and time compression changes a step's outcome calls for.
function stepNotices(prior:StepReadings){
 const power=electricalStatus(page.state);
 if(power.blackout||power.critical&&!prior.electrical?.critical)page.setRate(1);
 if(power.blackout){
  const extraction=extractionPrompt(page.extractionArmed,page.state);page.extractionArmed=extraction.armed;if(extraction.ask)askEndMission();
  return;
 }
 if((prior.watch.battery!==undefined&&page.state.watchWarnings.battery>prior.watch.battery)||page.state.watchWarnings.bottom&&!prior.watch.bottom)page.sound.tone('caution');
 if(page.state.pressureAlarm>prior.pressure)page.setRate(1);
 if((page.state.operation?.rescued||0)>prior.rescued)page.sound.tone('photo');
 if(page.state.mission!=='survey'&&page.state.operation?.holding&&!prior.holding){page.setRate(1);page.toast('Rescue holding conditions met. Crew transfer underway.');}
 if(prior.route&&!page.state.route){page.setRate(1);page.toast('Waypoint reached. All stop. Time compression disengaged.');}
 if(prior.outsidePickup&&!['intercept','seek-and-destroy','big-kahuna'].includes(page.state.mission)&&page.state.phase==='extract'&&distance(page.state,page.state.home)<400){page.setRate(1);page.toast('Pickup area reached. Surface to complete the patrol.');}
 const extraction=extractionPrompt(page.extractionArmed,page.state);page.extractionArmed=extraction.armed;if(extraction.ask)askEndMission();
 if(page.state.difficulty.showSuspicion&&page.state.alert>40&&prior.alert<=40){page.setRate(1);page.toast('Possible detection. Time compression disengaged.');page.sound.tone('contact');}
 if(prior.event!==page.state.events[0]){const e=page.state.events[0];if(e.kind==='contact'||e.kind==='damage'||e.text.startsWith('Drone link')||(page.state.difficulty.showSuspicion&&page.state.alert>40&&page.rate>1))page.setRate(1);if(e.text.startsWith('Drone link')){page.toast(e.text);page.sound.tone('contact');}if(e.kind==='damage'&&!e.text.includes('Depth charge shock'))page.sound.tone(e.text.includes('in the water')?'contact':'damage');if(e.kind==='contact')page.sound.tone('contact');if(e.kind==='success'&&page.lastToast!==e.text){page.toast(e.text);page.lastToast=e.text;}}
}
function launchSelected(){
 const target=page.state.contacts.find(c=>c.id===page.selected);if(!target)return;
 if(page.state.depth>100){page.toast('Rise to 100 m or less to fire.');return;}if(target.side==='friendly'){page.toast('Friendly vessel identified. Hold fire.');return;}if(target.identified&&!target.military){page.toast('Identified neutral. Firing is withheld.');return;}
 fire(page.state,target.id).then(fired=>{if(fired){page.sound.tone('fire');page.setRate(1);page.toast('Torpedo running. Its own sonar will arm and acquire a return.');}});
}
function changeZoom(factor:number){if(!canIssue(page.state,page.context())||!feedActive(page.state,page.view))return;page.zoom=clamp(page.zoom*factor,1,opticalZoomLimit(page.view));page.zooms[page.view]=page.zoom;page.updateUI();}
function openOrder(axis:string|undefined){
 if(axis!=='heading'&&axis!=='depth'&&axis!=='speed')return;page.closeDrawer();page.orderAxis=axis;page.updateUI();
}
async function beginReconArea(){
 if(!page.state.difficulty.satellite)return;
 const patrol=page.state;
 if(!canIssue(patrol,page.context()))return;
 page.closeDrawer();await page.setView('chart');
 if(page.state!==patrol||page.view!=='chart'||!canIssue(patrol,page.context()))return;
 if(!['idle','complete','failed'].includes(reconState().phase)){page.reconPlacement=false;page.openDrawer('recon');page.updateUI();return;}
 page.reconPlacement=true;page.chart.zoom=Math.min(page.chart.zoom,1);page.toast('Tap the chart to center a 10 km reconnaissance square. Drag still pans.');page.updateUI();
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
 return {scopeToggle,takePhoto,doPing,silent,routeDieselPower,assignDamageControl,visualAircraft,askEndMission,launchSelected,changeZoom,beginReconArea,settlePhotos,captureEvidence,stepNotices,reconState,openOrder,periscopeOrders,sonarCommands,rovOrders,chartOrders,boatOrders,propulsionOrders,gunToolOrders,gunOrders,torpedoOrders,operationOrders,reconRequest};
}
