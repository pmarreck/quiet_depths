// Mount the browser's Elm station views and bind their outgoing orders once.
import {pageElement as $} from "./page-dom.js";
import {attachCompassSteering} from "./compass-steering.js";
import {emergency,endPatrolEarly} from "./simulation.ts";
import {maxRun} from "./combat.js";
import {relativeBearing,canIssue,feedActive,helmFor,nudgeHelm,applyHelmKeys,zoomChart} from "./controls.js";
import {electricalStatus,equipmentOutput} from './worker-readings.ts';
import {stationControl} from './station-actions.js';
import {photoArchive,photoInput} from "./photos.ts";
/** @typedef {import('./elm-ports.ts').ElmRegistry} ElmRegistry */
/** @typedef {import('./elm-ports.ts').HelmAxis_Flags} HelmAxisFlags */
/** @typedef {import('./elm-ports.ts').HelmAxis_Reading} HelmAxisReading */
/** @typedef {import('./elm-ports.ts').OrbitTools_FollowDecision} OrbitFollowDecision */
/** @typedef {import('./elm-ports.ts').OrbitTools_FocusRequest} OrbitFocusRequest */
/** @typedef {import('./elm-ports.ts').OrbitTools_Shot} OrbitShot */
/** @typedef {import('./elm-ports.ts').TorpedoCamera_Focus} OrbitFocus */
/** @typedef {import('./elm-ports.ts').SeedEntry_Parsed} ParsedSeed */
/** @typedef {import('./elm-ports.ts').TransferSave_LabelFacts} TransferLabelFacts */
/** @typedef {import('./elm-ports.ts').TransferSave_Labels} TransferLabels */
/** @typedef {import('./patrol-transfer.js').TransferValidationStage} TransferValidationStage */
/** @typedef {import('./sonar-imager.js').Instrument} Instrument */
/** @typedef {import('./sonar-imager.js').Profile} Profile */
/** @typedef {'heading'|'depth'|'speed'} OrderAxis */
/** @typedef {ReturnType<typeof import('./page-actions.js').pageActions>} Actions */
/**
 * @typedef {Pick<Actions,'reconState'|'doPing'|'assignDamageControl'|'beginReconArea'|'periscopeOrders'|'sonarCommands'|
 *   'rovOrders'|'chartOrders'|'boatOrders'|'propulsionOrders'|'gunToolOrders'|'gunOrders'|
 *   'torpedoOrders'|'operationOrders'|'reconRequest'> & Readonly<{
 *   chart: import('./page-pointer.js').PointerChart,
 *   state: import('./page-patrol.js').PagePatrol,
 *   view: string,
 *   selectedProfiles: Record<Instrument, Profile>,
 *   pointer: ReturnType<typeof import('./page-pointer.js').pagePointer>,
 *   rate: number,
 *   shortcuts: {label(key: string): string},
 *   sound: {update(): void},
 *   orbit: import('./scene.ts').Orbit | null,
 * }> & {
 *   instrument: 'bearings'|Instrument,
 *   sonarRange: number,
 *   orderAxis: OrderAxis | null,
 *   timeHandled: number,
 *   orderSheetHandled: number,
 *   gunTarget: string,
 *   gunHandled: number,
 *   contactsHandled: number,
 *   torpedoHandled: number,
 *   selected: string | null,
 *   openBriefing(): void,
 *   openOrder(axis: string): void,
 *   sendTime(): void,
 *   context(): Parameters<typeof canIssue>[1],
 *   currentPaper(): import('./sonar-imager.js').ImagerPaper,
 *   setView(view: string): Promise<void>,
 *   hasScene(): boolean,
 *   canOrbit(): boolean,
 *   stationChanged(change: import('./elm-ports.ts').StationNav_Change): void,
 *   updateUI(): void,
 *   pilotEnabled(): boolean,
 *   order(axis: OrderAxis, value: number): boolean,
 *   closeDrawer(): void,
 *   setRate(rate: number): void,
 *   start(request: import('./elm-ports.ts').MissionPicker_PatrolRequest): void,
 *   changeOrbit(): void,
 *   togglePause(): void,
 *   zoomOrbit(factor: number): void,
 *   followDigit(digit: number): void,
 * }} ControlsPage
 * @typedef {{action:'select',view:string} | {action:'begin',surfaced:boolean} |
 *   {action:'restore',view:string,previous:string} | {action:'pause',paused:boolean} |
 *   {action:'orbit'|'scope-lost'|'toggle-pause'}} StationIntent
 */

/** @template {object} O @param {O} object @param {PropertyKey} key @returns {key is keyof O} */
function ownKey(object,key){return Object.hasOwn(object,key);}

/**
 * @template Input, Output
 * @param {(id: number, input: Input) => void} send
 * @param {(read: (id: number, output: Output) => void) => void} subscribe
 * @returns {(input: Input) => Promise<Output>}
 */
function portRead(send,subscribe){
 let nextId=0;
 /** @type {Map<number, (output: Output) => void>} */
 const waiting=new Map();
 subscribe((id,output)=>{
  const resolve=waiting.get(id);
  if(!resolve)return;
  waiting.delete(id);resolve(output);
 });
 return input=>new Promise((resolve,reject)=>{
  const id=++nextId;
  waiting.set(id,resolve);
  try{send(id,input);}catch(error){waiting.delete(id);reject(error);}
 });
}
/**
 * @param {ReturnType<ElmRegistry['SeedEntry']['init']>['ports']} ports
 * @returns {(text: string) => Promise<ParsedSeed>}
 */
export function seedParser(ports){
 return portRead(
  (id,text)=>ports.parseSeed.send({id,text}),
  read=>ports.parsedSeed.subscribe(({id,parsed})=>read(id,parsed)));
}
/**
 * @param {ReturnType<ElmRegistry['TransferPrompt']['init']>['ports']} ports
 * @returns {(stage: TransferValidationStage, value: unknown) => Promise<string|null>}
 */
export function transferValidator(ports){
 /** @type {(input: {stage: TransferValidationStage, value: unknown}) => Promise<string|null>} */
 const check=portRead(
  (id,input)=>ports.checkTransfer.send({id,...input}),
  read=>ports.transferChecked.subscribe(({id,problem})=>read(id,problem)));
 return (stage,value)=>check({stage,value});
}
/**
 * @param {ReturnType<ElmRegistry['TransferPrompt']['init']>['ports']} ports
 * @returns {(facts: TransferLabelFacts) => Promise<TransferLabels|null>}
 */
export function transferLabeler(ports){
 return portRead(
  (id,facts)=>ports.labelTransfer.send({id,facts}),
  read=>ports.transferLabeled.subscribe(({id,labels})=>read(id,labels)));
}
/** @param {ControlsPage} page */
export function pageControls(page){
const telegraph=globalThis.Elm.EngineTelegraph.init({node:$('telegraph-root')});
const compass=globalThis.Elm.HelmCompass.init({node:$('helm-compass-root')});
const soundingsStrip=globalThis.Elm.Soundings.init({node:$('soundings-root')});
const boatCondition=globalThis.Elm.BoatCondition.init({node:$('boat-condition-root')});
const droneBay=globalThis.Elm.DroneBay.init({node:$('drone-bay-root')});
const stationNav=globalThis.Elm.StationNav.init({node:$('station-nav-root'),flags:page.hasScene()});
stationNav.ports.stationChosen.subscribe(view=>page.setView(view));
/** @type {(snapshot: unknown) => Promise<string|null>} */
const validateStationSettings=portRead(
 (id,snapshot)=>stationNav.ports.validateStation.send({id,snapshot}),
 read=>stationNav.ports.stationValidated.subscribe(({id,problem})=>read(id,problem)));
let stationRequestId=0;
/** @type {Map<number, {resolve(): void, reject(error: unknown): void}>} */
const stationRequests=new Map();
/** @param {StationIntent} intent @returns {Promise<void>} */
function requestStation(intent){
 const id=++stationRequestId;
 const s=page.state,available={scope:s.systems.periscope!==0,rov:s.difficulty.drone,scene:page.hasScene(),canOrbit:page.canOrbit()};
 return new Promise((resolve,reject)=>{
  stationRequests.set(id,{resolve,reject});
  try{stationNav.ports.stationRequested.send({id,view:'',previous:'',surfaced:false,paused:false,...intent,available});}
  catch(error){stationRequests.delete(id);reject(error);}
 });
}
stationNav.ports.stationChanged.subscribe(change=>{
 const request=stationRequests.get(change.id);
 if(!request)throw new Error('Unexpected station reply '+change.id);
 stationRequests.delete(change.id);
 try{page.stationChanged(change);request.resolve();}catch(error){request.reject(error);}
});
const stationStrip=globalThis.Elm.StationStrip.init({node:$('station-strip-root')});
for(const [button,order] of Object.entries(/** @type {const} */ ({
 'blow-ballast':'blowBallast','start-emergency-diesel':'startEmergencyDiesel','repair-electrical':'repairElectrical',
}))){
 $(button).onclick=()=>{
  const s=page.state;
  if(!canIssue(s,page.context())||!electricalStatus(s).blackout)return;
  void emergency(s,order).then(accepted=>{if(accepted){page.setRate(1);page.updateUI();}});
 };
}
const helmCaption=globalThis.Elm.HelmCaption.init({node:$('helm-caption-root')});
const captainsLog=globalThis.Elm.CaptainsLog.init({node:$('captains-log-root')});
const missionBlock=globalThis.Elm.MissionBlock.init({node:$('mission-block-root')});
const operationCard=globalThis.Elm.OperationCard.init({node:$('operation-card-root')});
const footerStatus=globalThis.Elm.FooterStatus.init({node:$('footer-status-root')});
const resourcePanel=globalThis.Elm.ResourcePanel.init({node:$('resources-root')});
const torpedoControl=globalThis.Elm.TorpedoControl.init({node:$('torpedo-control-root'),flags:{maxRun:maxRun(page.state)}});
const gunControl=globalThis.Elm.GunControl.init({node:$('gun-control-root')});
const contactsPanel=globalThis.Elm.ContactsPanel.init({node:$('contacts-panel-root')});
// The alerts: the red beacon, the patrol notices and the orbit camera's pressure alarm.
const mobileVitals=globalThis.Elm.MobileVitals.init({node:$('mobile-vitals-root')}),mobileHelm=globalThis.Elm.MobileHelm.init({node:$('mobile-fixed-helm-root')});
const mobileFooter=globalThis.Elm.MobileFooter.init({node:$('mobile-footer-root')}),mobileBoat=globalThis.Elm.MobileBoatActions.init({node:$('mobile-boat-actions-root')}),patrolReportView=globalThis.Elm.PatrolReport.init({node:$('patrol-report-root')}),watchStrip=globalThis.Elm.WatchStrip.init({node:$('watch-strip-root')});
// One view draws the three groups the page places separately.
const periscopeTools=[['alignment','scope-alignment-root'],['mast','scope-tools-root'],['zoom','zoom-tools-root']].map(([group,node])=>globalThis.Elm.PeriscopeTools.init({node:$(node),flags:group}));
const sonarTools=globalThis.Elm.SonarTools.init({node:$('sonar-tools-root')});
sonarTools.ports.sonarToolsOrder.subscribe(({kind,value})=>{
 const command=ownKey(page.sonarCommands,kind)?page.sonarCommands[kind]:undefined;
 if(command){if(page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}
 else applySonarTool(kind,value);
 page.updateUI();
});
/** @param {string} tool @param {string} value */
function applySonarTool(tool,value){
 const instrument=page.instrument;
 const action=stationControl('sonar',{tool,instrument,value,range:tool==='range'?Number(value):0});
 switch(action?.kind){
  case 'profile':
   if(instrument==='bearings')return;
   page.selectedProfiles[instrument]=action.profile;
   if(page.state.imagers[instrument])page.state.imagers[instrument]=action.profile;
   break;
  case 'clear':page.currentPaper().clear();break;
  case 'live':page.currentPaper().showLive();break;
  case 'range':page.sonarRange=action.range;page.pointer.resetSonarZoom();break;
 }
}
// One view draws the four groups the page places apart.
const rovTools=[['tools','drone-tools-root'],['monitor','drone-monitor-root'],['instruments','drone-instruments-root'],['steering','rov-steering-hint-root']].map(([group,node])=>globalThis.Elm.RovTools.init({node:$(node),flags:group}));
for(const tools of rovTools)tools.ports.rovOrder.subscribe(kind=>{
 if(kind==='helm')page.setView('chart');
 else{const command=ownKey(page.rovOrders,kind)?page.rovOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}
 page.updateUI();
});
const chartTools=globalThis.Elm.ChartTools.init({node:$('chart-tools-root')});
chartTools.ports.chartToolsOrder.subscribe(kind=>{
 const command=ownKey(page.chartOrders,kind)?page.chartOrders[kind]:undefined;
 if(command){if(page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();}
 else{
  const action=stationControl('chart',{tool:kind});
  if(action?.kind==='zoom'){
   const r=$('viewport').getBoundingClientRect();
   zoomChart(page.chart,action.factor,r.width/2,r.height/2,r.width,r.height,page.state);
  }else if(action?.kind==='center')page.chart.follow=true;
 }
 page.updateUI();
});
// The exact helm order sheet. Its values are orders, checked as the commands they were: the
// sub's speed is set as throttle percent, and a dragged slider snaps it to its detents.
const orderSheet=globalThis.Elm.OrderSheet.init({node:$('order-sheet-root')});
orderSheet.ports.orderSheetOrder.subscribe(({kind,axis,drone,value,seq})=>{
 page.orderSheetHandled=Math.max(page.orderSheetHandled,seq);
 const activeAxis=page.orderAxis;
 const action=stationControl('orderSheet',{order:kind,axis,active:activeAxis,drone,view:page.view});
 if(action==='close')page.orderAxis=null;
 else if(action==='set'&&activeAxis&&canIssue(page.state,page.context())&&page.pilotEnabled()){
  page.order(activeAxis,value);
 }
 page.updateUI();
});
for(const tools of periscopeTools)tools.ports.periscopeOrder.subscribe(kind=>{const command=ownKey(page.periscopeOrders,kind)?page.periscopeOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();page.updateUI();});
patrolReportView.ports.reportOrder.subscribe(()=>{$('result-dialog').close();page.openBriefing();});
mobileFooter.ports.mobileDrawerChanged.subscribe(panel=>{
 if(panel===null)delete document.body.dataset.drawer;
 else document.body.dataset.drawer=panel;
 $('drawer-backdrop').classList.toggle('hidden',panel===null);
});
mobileFooter.ports.mobileTimeStep.subscribe(()=>{
 if(page.view!=='orbit'&&canIssue(page.state,page.context()))page.setRate(stationControl('cycleTime',{rate:page.rate}));
 page.updateUI();
});
mobileBoat.ports.subActionsOrder.subscribe(({kind,value})=>{const command=ownKey(page.boatOrders,kind)?page.boatOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run(value);page.updateUI();});
mobileHelm.ports.helmOrder.subscribe(o=>{
 if(o.kind==='order')page.openOrder(o.axis);
 else if(page.view!=='orbit'&&canIssue(page.state,page.context())){
  if(o.kind==='speed'&&page.pilotEnabled())page.order('speed',o.value);
  else if(o.kind==='rovStop'&&page.view==='drone'&&page.pilotEnabled())applyHelmKeys(page.state,page.context(),new Set(['rovStop']),0);
 }
 page.updateUI();
});
const redBeacon=globalThis.Elm.RedBeacon.init({node:$('red-beacon-root')}),statusTicker=globalThis.Elm.StatusTicker.init({node:$('status-ticker-root')}),pressureWarning=globalThis.Elm.PressureWarning.init({node:$('pressure-warning-root')});
const viewHeader=globalThis.Elm.ViewHeader.init({node:$('view-header-root')}),viewHints=globalThis.Elm.ViewHints.init({node:$('view-hints-root')});
const timeControls=globalThis.Elm.TimeControls.init({node:$('time-controls-root')});
timeControls.ports.timeOrder.subscribe(({rate:chosen,seq})=>{page.timeHandled=Math.max(page.timeHandled,seq);if(page.view!=='orbit'&&canIssue(page.state,page.context()))page.setRate(chosen);page.sendTime();page.updateUI();});
const endMission=globalThis.Elm.EndMission.init({node:$('end-mission-root')});
boatCondition.ports.boatOrder.subscribe(kind=>{
 if(kind!=='repair'||page.view==='orbit'||!canIssue(page.state,page.context()))return;
 page.assignDamageControl();page.updateUI();
});
const propulsionPanel=globalThis.Elm.HelmPropulsion.init({node:$('propulsion-root')});
/** @param {OrderAxis} axis @param {Omit<HelmAxisFlags,'axis'>} flags */
function mountAxis(axis,flags){
 const app=globalThis.Elm.HelmAxis.init({node:$(axis+'-axis-root'),flags:{axis,...flags}});
 let handled=0;
 app.ports.axisOrder.subscribe(({kind,value,seq})=>{
  handled=Math.max(handled,seq);
  if(page.view!=='orbit'&&canIssue(page.state,page.context())&&page.pilotEnabled())kind==='nudge'?nudgeHelm(page.state,page.context(),value):page.order(axis,value);
  page.updateUI();
 });
 return {
  /** @param {Omit<HelmAxisReading,'handled'>} reading */
  send:reading=>app.ports.axisReading.send({...reading,handled}),
 };
}
const headingAxis=mountAxis('heading',{title:'HEADING',unit:'° TRUE',presetsClass:'',sublabelId:'',nudges:[
 {id:'port',label:'−',aria:'Turn 15 degrees to port',by:-15,before:true},{id:'starboard',label:'+',aria:'Turn 15 degrees to starboard',by:15,before:false}]});
const depthAxis=mountAxis('depth',{title:'DEPTH',unit:'METERS',presetsClass:'depth-presets',sublabelId:'depth-label',nudges:[]});
const speedAxis=mountAxis('speed',{title:'SPEED',unit:'KNOTS',presetsClass:'speed-presets',sublabelId:'noise-label',nudges:[]});
attachCompassSteering($('helm-compass'),()=>helmFor(page.state,page.view).heading,heading=>{if(page.view==='orbit'||!canIssue(page.state,page.context())||!page.pilotEnabled())return;page.order('heading',heading);page.updateUI();});
telegraph.ports.ringTelegraph.subscribe(({lever,quiet})=>{
 if(!page.pilotEnabled()||!canIssue(page.state,page.context()))return;
 if(stationControl('telegraph',{view:page.view,lever}))applyHelmKeys(page.state,page.context(),new Set(['rovStop']),0);
 else if(page.order('speed',lever))Object.assign(page.state,stationControl('quiet',{view:page.view,quiet}));
 page.updateUI();
});
const sonarPanel=globalThis.Elm.SonarTabs.init({node:$('sonar-tab-root')});
sonarPanel.ports.chooseSonar.subscribe(value=>{
 if(value!=='bearings'&&value!=='scribbler'&&value!=='painter')return;page.instrument=value;
 page.updateUI();
});
const difficultyKey='quiet-depths-difficulty-v1';
/** @type {unknown} */
let difficulty=null;
try{difficulty=JSON.parse(localStorage.getItem(difficultyKey)??'null');}catch{}
const missionPicker=globalThis.Elm.MissionPicker.init({
 node:$('patrol-briefing-controls'),
 flags:{selected:page.state.mission,pauseKey:page.shortcuts.label('Escape'),difficulty}
});
missionPicker.ports.difficultyChanged.subscribe(settings=>{
 try{localStorage.setItem(difficultyKey,JSON.stringify(settings));}catch{}
});
missionPicker.ports.patrolRequested.subscribe(page.start);
// The orbit camera's controls are an Elm view, started for the top bar's toggle and for the tools
// in orbit; the page words them and acts on each order. Elm keeps each follow button's element
// while the torpedoes in the water change, so a press is never lost.
const orbitViews=[['open','orbit-open-root'],['tools','orbit-tools-root']].map(([group,root])=>globalThis.Elm.OrbitTools.init({node:$(root),flags:group}));
const orbitPorts=orbitViews[1].ports;
/** @type {(input: {digit: number, shots: OrbitShot[]}) => Promise<OrbitFollowDecision>} */
const requestOrbitFollow=portRead(
 (id,input)=>orbitPorts.chooseOrbitFollow.send({id,...input}),
 read=>orbitPorts.orbitFollowChosen.subscribe(decision=>read(decision.id,decision)));
/** @type {(input: Omit<OrbitFocusRequest,'id'>) => Promise<OrbitFocus>} */
const requestOrbitFocus=portRead(
 (id,input)=>orbitPorts.trackOrbitFocus.send({id,...input}),
 read=>orbitPorts.orbitFocusTracked.subscribe(({id,result})=>read(id,result)));
for(const tools of orbitViews)tools.ports.orbitOrder.subscribe(({kind,digit})=>{
 if(kind==='toggle')page.changeOrbit();
 else if(kind==='pause')page.togglePause();
 else if(kind==='zoomIn'&&page.orbit)page.zoomOrbit(1/1.2);
 else if(kind==='zoomOut'&&page.orbit)page.zoomOrbit(1.2);
 else if(kind==='follow')page.followDigit(digit);
 page.updateUI();
});
// The sonar's ping button is an Elm view; a ping is checked as the command it is when it arrives.
const pingView=globalThis.Elm.PingButton.init({node:$('ping-root')}),pingCommand={enabled:()=>page.state.pingCooldown===0&&equipmentOutput(page.state,'sonar')>0};
pingView.ports.pingOrder.subscribe(()=>{if(page.view!=='orbit'&&canIssue(page.state,page.context())&&pingCommand.enabled())page.doPing();page.updateUI();});
propulsionPanel.ports.propulsionOrder.subscribe(({kind,value})=>{
 const command=ownKey(page.propulsionOrders,kind)?page.propulsionOrders[kind]:undefined;
 if(!command||page.view==='orbit'||!canIssue(page.state,page.context())||!command.enabled())return;
 command.run(value);page.updateUI();
});
const gunTools=globalThis.Elm.GunTools.init({node:$('gun-tools-root')});
gunTools.ports.gunToolsOrder.subscribe(kind=>{const command=ownKey(page.gunToolOrders,kind)?page.gunToolOrders[kind]:undefined;if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();page.updateUI();});
gunControl.ports.gunOrder.subscribe(({kind,target,seq})=>{
 page.gunHandled=Math.max(page.gunHandled,seq);
 if(kind==='target')page.gunTarget=target;
 const command=ownKey(page.gunOrders,kind)?page.gunOrders[kind]:undefined;
 if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run();
 page.updateUI();
});
endMission.ports.endMissionOrder.subscribe(answer=>{
 $('end-mission-dialog').close();
 if(answer==='end'&&canIssue(page.state,page.context()))endPatrolEarly(page.state).then(ended=>{if(ended)page.updateUI();});
});
torpedoControl.ports.torpedoOrder.subscribe(({kind,value,seq})=>{
 page.torpedoHandled=Math.max(page.torpedoHandled,seq);
 const command=ownKey(page.torpedoOrders,kind)?page.torpedoOrders[kind]:undefined;
 if(command&&page.view!=='orbit'&&canIssue(page.state,page.context())&&command.enabled())command.run(value);
 page.updateUI();
});
contactsPanel.ports.contactOrder.subscribe(({id,seq})=>{page.contactsHandled=Math.max(page.contactsHandled,seq);page.selected=id;page.gunTarget=page.selected;const c=page.state.contacts.find(c=>c.id===page.selected);if(c&&page.view==='scope'&&feedActive(page.state,'scope')&&canIssue(page.state,page.context())){page.state.scopeSteerBearing=null;page.state.scopeAngle=relativeBearing(c.bearing,page.state.heading);}page.updateUI();});
operationCard.ports.operationOrder.subscribe(kind=>{
 const command=ownKey(page.operationOrders,kind)?page.operationOrders[kind]:undefined;
 if(!command||page.view==='orbit'||!canIssue(page.state,page.context())||!command.enabled())return;
 command.run();page.updateUI();
});
// The recon panel, the photographs and the photo dialog are Elm views; the page words them, checks
// a recon request as the command it is, and opens and closes the photo dialog.
const reconView=globalThis.Elm.ReconPanel.init({node:$('recon-root')});
reconView.ports.reconOrder.subscribe(async kind=>{
 if(kind==='request'&&page.view!=='orbit'&&canIssue(page.state,page.context())&&page.reconRequest.enabled())page.reconRequest.run();
 else if(kind==='chart'){page.closeDrawer();await page.setView('chart');if(!page.chart.reconArea&&!page.reconState().area)await page.beginReconArea();}
 page.updateUI();
});
const galleryView=globalThis.Elm.PhotoGallery.init({node:$('gallery-root')}),photoView=globalThis.Elm.PhotoDialog.init({node:$('photo-dialog-root')});
galleryView.ports.galleryOpen.subscribe(id=>{
 const photo=photoArchive(page.state).find(p=>String(p.id)===id);if(!photo)return;
 const {image,caption,meta}=photoInput(photo);
 photoView.ports.photoReading.send({image,title:caption,meta});
 // The dialog opens once the view has drawn the photograph, at the next frame.
 requestAnimationFrame(()=>{$('photo-dialog').showModal();page.updateUI();page.sound.update();});
});
photoView.ports.photoClose.subscribe(()=>$('photo-dialog').close());
return {telegraph,compass,soundingsStrip,boatCondition,droneBay,stationNav,requestStation,validateStationSettings,stationStrip,helmCaption,captainsLog,missionBlock,operationCard,footerStatus,resourcePanel,torpedoControl,gunControl,contactsPanel,mobileVitals,mobileHelm,mobileFooter,mobileBoat,patrolReportView,watchStrip,periscopeTools,sonarTools,rovTools,chartTools,orderSheet,redBeacon,statusTicker,pressureWarning,viewHeader,viewHints,timeControls,endMission,propulsionPanel,sonarPanel,missionPicker,orbitViews,requestOrbitFollow,requestOrbitFocus,pingView,pingCommand,gunTools,reconView,galleryView,photoView,headingAxis,depthAxis,speedAxis};
}
