import {orbitLimits,stationOrbit} from './orbit-settings.js';
import {bindPageLayout,pageElement as $,maybeElement} from './page-dom.js';
import {pageControls,seedParser,transferLabeler,transferValidator} from './page-controls.js';
import {pageActions} from './page-actions.js';
setInvalidNumberReporter(warnOnInvalidNumber);

/** @param {string} selector */
function requiredQuery(selector){const el=document.querySelector(selector);if(!el)throw new Error('Missing page element: '+selector);return el;}
import {pagePanels} from './page-panels.js';
import {pageLoop} from './page-loop.js';
import {setInvalidNumberReporter,warnOnInvalidNumber} from './invalid-numbers.js';
// In play, a number the simulation refuses is logged rather than thrown. Imports
// are hoisted, so this runs before any other statement here.
import {bindPageReplay} from './page-replay.js';
import {ImagerPaper,ImagerDisplay} from './sonar-imager.js';

import {wreckPlates} from './wreck-plates.js';
import {dieselModes,instruments} from './page-catalog.js';
import {bindBriefingNavigation} from './briefing-navigation.js';
import {ReplayRecorder} from './instant-replay.js';

import {distance,clamp} from './mechanics.js';

import {createGame,restore,ping,useElmSimulation,recordPlay} from './simulation.js';
import {playRecorder} from './play-recording.js';
import {startPatrolWorker} from './patrol-worker-boot.js';
import {OceanScene} from './scene.js';
import {HeldInput} from './input.js';
import {mountSoundToggle} from './page-sound.js';
import {canIssue,setHelmOrder,applyHelmKeys,initialOrbit} from './controls.js';
import {SONAR_RANGES} from './ui.js';
import {photoArchive,photoArchiveWriter,restorePhotoLibrary} from './photos.js';
import {captureSlotPortrait} from './photo-capture.js';
import {pageSaves} from './page-saves.js';
import {pagePointer} from './page-pointer.js';
import {pageKeys,shortcutSettings} from './page-keys.js';

import {persistPatrol,resumablePatrol} from './persistence.js';
import {captainName,humorousName,patrolCaptain,legacyPatrolId,readCaptainOutcomes,captainPreference} from './captain.js';
import {checkStation} from './patrol-transfer.js';
import {serviceEntries} from './service-record.js';
import {patrolReport,reconChart,reconFootprint,readingsOf} from './worker-readings.ts';
import {patrolLaunch} from './patrol-launch.js';
/** @typedef {import('./sonar-imager.js').Instrument} Instrument */
/** @typedef {import('./sonar-imager.js').Profile} Profile */
/** @typedef {Instrument|'bearings'} ViewInstrument */
/** @typedef {import('./page-patrol.js').PagePatrol} PagePatrol */
/** @typedef {import('./elm-ports.ts').MissionPicker_PatrolRequest} PatrolRequest */
/** @typedef {{data: import('./patrol-transfer.js').Station,papers: ImagerPaper[]}} LoadedStation */
/** @typedef {'heading'|'depth'|'speed'} OrderAxis */
/** @param {string} selector */
const all=selector=>[...document.querySelectorAll(selector)];
const launchQuery=new URLSearchParams(location.search);
// The brief message at the foot of the screen, an Elm view that hides it after 4.5 seconds
// (a check shortens that with ?toast-ms=); started first, since the page may need it at once.
const toastView=globalThis.Elm.Toast.init({node:$('toast-root'),flags:launchQuery.get('toast-ms')});let toastSeq=0;
const lossLayer=globalThis.Elm.LossLayer.init({node:$('loss-layer-root')});
let lastLossStatus='patrol';
/** @param {string} status */
function readLossStatus(status){
 if(status===lastLossStatus)return;
 lastLossStatus=status;lossLayer.ports.lossStatus.send(status);
}
// `?record` records every simulation call for the replay tests, under
// whichever simulation runs the patrol (see play-recording.js); in the
// console, quietDepthsRecording.save() downloads the recording.
const playRecording=launchQuery.has('record')?playRecorder(navigator.userAgent.match(/(Firefox|Chrome|Safari)\/\d+/)?.[0]??'a browser'):null;
if(playRecording){recordPlay(playRecording);window.quietDepthsRecording=playRecording;console.info('Recording play for the replay tests: quietDepthsRecording.save() downloads it.');}
// The Elm worker owns every patrol. Recordings hear its orders and replies.
const patrolWorker=await startPatrolWorker(playRecording,toast);
useElmSimulation(patrolWorker);
// Every simulation call resolves once its effect is on the patrol object; see simulation.ts.
let state=await createGame(),view='scope',zoom=1,rate=1,paused=false,lastToast='',resultShown=false;
/** @type {string|null} */
let selected=null;
const photoWrites=photoArchiveWriter(patrolWorker.photoInsertion);
/** @type {import('./page-pointer.js').PointerChart} */
let chart={x:0,y:0,zoom:1,follow:true,reconArea:null};
/** @type {PagePatrol|null} */
let saved=null;
let patrolStarted=false;
// The save slots and transfers (typescript/page-saves.js), made where the briefing's views exist.
/** @type {ReturnType<typeof pageSaves>|null} */
let saves=null;
/** @type {OrderAxis|null} */
let orderAxis=null;
let reconPlacement=false,galleryKey='';
/** @type {Partial<Record<string,number>>} */
const zooms={scope:1,tower:1,gun:1};
/** @type {import('./photos.js').Photo[]} */
let library=[];
let previousView='scope';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
/** @type {ViewInstrument} */
let instrument='bearings';
/** @type {import('./patrol-world.ts').World|null} */
let paperPatrol=null;
/** @type {Record<Instrument,Profile>} */
const selectedProfiles={scribbler:'survey',painter:'survey'};
/** @type {Map<string,ImagerPaper>} */
const imagerPapers=new Map();
const imagerDisplay=new ImagerDisplay();
/** @param {ViewInstrument} mode @param {Profile} [profile] */
function currentPaper(mode=instrument,profile){
 if(mode==='bearings')throw new Error('The bearing display has no imager paper.');
 profile??=selectedProfiles[mode];
 if(paperPatrol!==state){imagerPapers.clear();paperPatrol=state;}
 const key=mode+'-'+profile;
 let paper=imagerPapers.get(key);if(!paper){paper=new ImagerPaper(mode,profile,wreckPlates);imagerPapers.set(key,paper);}
 return paper;
}
const maximumSonarRange=SONAR_RANGES.at(-1);if(maximumSonarRange===undefined)throw new Error('Missing sonar ranges.');
let sonarRange=maximumSonarRange;
/** @type {import('./scene.js').Orbit|null} */
let orbit=null;
/** @type {ReplayRecorder|null} */
let recorder=null;
/** @type {import('./instant-replay.js').ReplayPlayback|null} */
let replay=null;
let lossSoundPlayed=false,extractionArmed=true;
/** @type {import('./elm-ports.ts').TorpedoCamera_Track} */
const NO_FOLLOW={follow:null,last:null,lostAt:null};
let follow=NO_FOLLOW;
// The player's shortcut bindings and the drone's pitch inversion (typescript/page-keys.js).
const shortcuts=await shortcutSettings(localStorage,patrolWorker);
try{library=await restorePhotoLibrary(JSON.parse(localStorage.getItem('quiet-depths-photos-v1')||'[]'),patrolWorker.photoLibrary);}catch{}
state.photoArchive=library;
try{saved=resumablePatrol(await restore(localStorage.getItem('quiet-depths-v1')),undefined);}catch{}
/** @type {OceanScene|null} */
let scene=null;
try{scene=new OceanScene($('world'));}catch(e){console.warn('WebGL unavailable',e);toast('WebGL unavailable. Sonar and chart are available.');view='sonar';}
const held=new HeldInput(),keys=held.keys;
/** @type {import('./page-panels.js').PanelPage['commandControls']} */
const commandControls=[];
const context=()=>({view,cameraDepth:scene?.listener?.view===view?scene.listener.depth:undefined,invertRovPitch:shortcuts.inverted(),paused:!patrolStarted||paused||!!replay,modal:!!document.querySelector('dialog[open]')});
const pilotEnabled=()=>view!=='orbit'&&(view!=='drone'||state.drone.mode==='remote');
const compactLayout=matchMedia('(max-width:1100px)');
const {sound,renderSound}=mountSoundToggle($('sound-root'),()=>state,context);
/** @param {string} text */
function toast(text){toastView.ports.toastReading.send({text,seq:++toastSeq,show:true});}
// The status lines are an Elm view started per group; the page keeps their latest words here and
// sends them once a frame, or at once when the service record or the replay's event changes.
const statusViews=new Map([['pause','status-pause-root'],['engine','status-engine-root'],['helm','status-helm-root'],['resources','status-resources-root'],
 ['service','status-service-root'],['replay','status-replay-root'],['message','status-message-root']].map(([group,node])=>[group,globalThis.Elm.StatusLines.init({node:$(node),flags:group})]));
/** @type {import('./elm-ports.ts').StatusLines_Reading} */
const status={pause:{paused:false,key:'Esc'},engine:'RUNNING ON BATTERIES',helm:null,resources:null,replay:'',message:null};
function sendStatus(){for(const line of statusViews.values())line.ports.statusReading.send(status);}
for(const line of statusViews.values())line.ports.statusPause.subscribe(togglePause);
let timeHandled=0;
function persist(){
 if(!patrolStarted||saves?.installing())return;
 library=photoArchive(state);
 try{
  const result=persistPatrol(localStorage,state,patrolStarted);if(!result)return;
  timeControls.ports.autosaveReading.send({patrol:true,photos:result.photosSaved,record:result.recordSaved});
 }catch{timeControls.ports.autosaveReading.send({patrol:false,photos:false,record:false});}
}
/** @param {OrderAxis} axis @param {number} value */
function order(axis,value){return setHelmOrder(state,context(),axis,value);}
function closeDrawer(){mobileFooter.ports.mobileDrawerRequest.send(null);}
/** @param {number} r */
function setRate(r){rate=r;sendTime();}
// The phone's footer shows which drawer is open and the time rate.
function sendFooter(){mobileFooter.ports.mobileFooterReading.send({rate,timeEnabled:canIssue(state,context())});}
// The Elm time controls show the rate, whether it may change now, and the autosave.
function sendTime(){timeControls.ports.timeReading.send({rate,enabled:canIssue(state,context()),handled:timeHandled});sendFooter();}
/** @param {boolean} p */
const setPaused=p=>requestStation({action:'pause',paused:p});
/** @param {string} v */
const setView=v=>requestStation({action:'select',view:v});
function togglePause(){void requestStation({action:'toggle-pause'});}
function changeOrbit(){void requestStation({action:'orbit'});}
/** @param {number} digit */
async function followDigit(digit){
 const camera=orbit,patrol=state;
 if(!camera||view!=='orbit')return;
 const decision=await requestOrbitFollow({digit,shots:patrol.projectiles});
 if(!decision.change||camera!==orbit||patrol!==state||view!=='orbit')return;
 if(decision.target!==null&&follow.follow===null)camera.distance=Math.min(camera.distance,18);
 follow={follow:decision.target,last:null,lostAt:null};updateUI();
}
// A torpedo is small, so following one allows a much closer camera than the sub.
const orbitMinimum=()=>follow.follow===null?orbitLimits.minimum:orbitLimits.followingMinimum;
/** @param {number} factor */
function zoomOrbit(factor){if(!orbit)return;orbit.distance=clamp(orbit.distance*factor,orbitMinimum(),orbitLimits.maximum);}
function renderServiceRecord(){
 try{statusViews.get('service')?.ports.serviceHistory.send(serviceEntries(localStorage));}catch{}
 renderCaptainRecords();
}
// The briefing asks Elm to read the captain's service record from stored outcomes.
const captainEntry=globalThis.Elm.CaptainEntry.init({node:$('captain-root')});
/** @type {import('./elm-ports.ts').CaptainService_Outcome[]} */
let captainOutcomes=[];
let captainText='',captainPlaceholder='',captainHandled=0;
function showCaptainRecord(){
 const name=captainName(captainText)||captainPlaceholder;
 captainEntry.ports.captainReading.send({text:captainText,placeholder:captainPlaceholder,name,handled:captainHandled});
}
captainEntry.ports.captainTyped.subscribe(({text,seq})=>{captainHandled=Math.max(captainHandled,seq);captainText=text;showCaptainRecord();});
function renderCaptainRecords(){
 try{captainOutcomes=readCaptainOutcomes(localStorage);captainEntry.ports.captainOutcomes.send(captainOutcomes);}catch{}
 showCaptainRecord();
}
const briefingPatrol=()=>patrolStarted?state:saved;
// The briefing displays facts from the saved or live patrol in Elm.
const currentPatrolView=globalThis.Elm.CurrentPatrol.init({node:$('current-patrol-root')});
let currentStatus='';
function showCurrentPatrol(){
 const current=briefingPatrol();
 const patrol=current?{captain:patrolCaptain(current),status:current.status,facts:{mission:current.mission,seed:current.patrol.seed,
  startHour:current.environment.startHour,startWeather:current.environment.startWeather,changing:current.environment.changing}}:null;
 currentPatrolView.ports.currentPatrolReading.send({patrol,status:currentStatus});
}
/** @param {string} text */
const reportCurrent=text=>{currentStatus=text;showCurrentPatrol();};
currentPatrolView.ports.currentPatrolOrder.subscribe(kind=>{
 const current=briefingPatrol();
 if(kind==='copy'&&current)copySeed(current.patrol.seed,reportCurrent);
 else if(kind==='resume')start();
});
currentPatrolView.ports.currentPatrolReuse.subscribe(reusePatrol);
let briefingVisit=0;
function openBriefing(){
 held.clear();persist();renderServiceRecord();briefingVisit++;
 seedStatus='';showSeed();currentStatus='';showCurrentPatrol();
 $('briefing').showModal();
 loop.suspend();
 refreshSlots();sound.update();
}
let starting=false;
/**
 * @param {PatrolRequest|null} request
 * @param {PagePatrol|null} snapshot
 * @param {unknown} station
 */
async function start(request=null,snapshot=null,station=null){
 if(!$('briefing').open||starting)return;
 starting=true;
 try{
  const checked=station===null?null:await validateStation(station);
  await settlePhotos();
  if($('briefing').open)await beginPatrol(request,snapshot,checked);
 }finally{starting=false;}
}
/**
 * @param {PatrolRequest|null} request
 * @param {PagePatrol|null} snapshot
 * @param {LoadedStation|null} station
 */
async function beginPatrol(request,snapshot,station){
 const previousPatrol=state;
 if(request===null){
  const resumed=snapshot||resumablePatrol(saved,patrolStarted?state:null);
  if(!resumed)return;
  if(resumed!==state)selected=null;
  state=resumed;
 }else{
  const text=seedText.trim();seedText=text;showSeed();
  const {valid,value:seed}=await readSeed(text),seedInput=seedField();
  if(!valid){
   if(seedText===text){seedInput?.setCustomValidity('Enter a whole number from 0 to 4294967295.');seedInput?.reportValidity();}
   return;
  }
  seedInput?.setCustomValidity('');
  const {setup,difficulty}=request;
  state=await createGame(setup.mission,seed??randomSeed(),{...setup.conditions,difficulty});
  const chosen=captainName(captainText);
  state.captain=chosen||captainPlaceholder;
  try{localStorage.setItem(captainPreference,JSON.stringify(chosen));}catch{}
  captainText=chosen;captainPlaceholder=humorousName(randomSeed());showCaptainRecord();
  selected=null;
  newSeed((await readSeed(seedText)).value);
 }
 if(state!==previousPatrol||!patrolStarted){
  for(const mode of instruments)selectedProfiles[mode]=state.imagers[mode]??'survey';
  orbit=null;follow=NO_FOLLOW;lossSoundPlayed=false;extractionArmed=true;
  recorder=scene&&state.difficulty.instantReplay?new ReplayRecorder(state):null;
 }
 loop.resetPatrolClock(state.time);patrolStarted=true;document.body.classList.remove('standby');
 state.captain=patrolCaptain(state);
 state.patrolId??=request===null?legacyPatrolId(state):crypto.randomUUID().replaceAll('-','');
 if(snapshot&&library.length){
  const images=new Set(library.map(p=>p.image)),addition=photoArchive(state).filter(p=>!images.has(p.image));
  if(addition.length){const combined={photoArchive:library};for(const p of addition)await photoWrites.record(combined,p);}
 }
 state.photoArchive=library.length?library:photoArchive(state);galleryKey='';reconPlacement=false;document.body.classList.remove('loss');readLossStatus('patrol');
 chart=patrolLaunch('chart',{x:state.x,y:state.y,search:state.search??null,area:reconState().area});
 saved=null;resultShown=false;lastToast='';toastView.ports.toastReading.send({text:'',seq:++toastSeq,show:false});setRate(1);
 await requestStation({action:'begin',surfaced:readingsOf(state).feeds.tower});await setPaused(false);persist();
 if(station)await applyStation(station);
 $('briefing').close();updateUI();sound.update();
}
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
captainPlaceholder=humorousName(randomSeed());
try{captainText=captainName(JSON.parse(localStorage.getItem(captainPreference)??'null'));}catch{}
const seedEntry=globalThis.Elm.SeedEntry.init({node:$('seed-root')}),seedField=()=>maybeElement('patrol-seed');
const readSeed=seedParser(seedEntry.ports);
let seedText='',seedStatus='',seedHandled=0;
function showSeed(){seedEntry.ports.seedReading.send({text:seedText,status:seedStatus,handled:seedHandled});}
/** @param {string} text */
const reportSeed=text=>{seedStatus=text;showSeed();};
/** @param {number|null} previous */
function newSeed(previous){
 const next=patrolLaunch('seed',{fresh:randomSeed(),previous});
 seedText=String(next);seedField()?.setCustomValidity('');reportSeed('');
}
/** @param {number|null|undefined} value */
async function copySeed(value,report=reportSeed){
 if(!Number.isInteger(value)){report('Enter a valid seed to copy.');return;}
 try{await navigator.clipboard.writeText(String(value));report('Copied seed '+value+'.');}
 catch{report('Select the number to copy it. '+value);}
}
seedEntry.ports.seedOrder.subscribe(({kind,text,seq,seed})=>{
 if(kind==='typed'){seedHandled=Math.max(seedHandled,seq);seedText=text;seedField()?.setCustomValidity('');reportSeed('');}
 else if(kind==='copy')copySeed(seed);
 else if(kind==='copyField'){seedField()?.select();copySeed(seed);}
 else if(kind==='renew')newSeed(seed);
});
newSeed(null);
const {scopeToggle,takePhoto,doPing,silent,routeDieselPower,assignDamageControl,askEndMission,launchSelected,changeZoom,beginReconArea,settlePhotos,captureEvidence,stepNotices,reconState,openOrder,periscopeOrders,sonarCommands,rovOrders,chartOrders,boatOrders,propulsionOrders,gunToolOrders,gunOrders,torpedoOrders,operationOrders,reconRequest}=pageActions({
 zooms,
 get state(){return state;},
 get view(){return view;},
 context,
 get scene(){return scene;},
 get zoom(){return zoom;},set zoom(value){zoom=value;},
 get loop(){return loop;},
 get vp(){return vp;},
 shortcuts,
 compactLayout,
 get chart(){return chart;},
 get selected(){return selected;},
 get instrument(){return instrument;},
 selectedProfiles,
 sound,
 updateUI,
 setView,
 setRate,
 persist,
 toast,
 photoWrites,
 order,
 currentPaper,
 closeDrawer,
 openDrawer,
 get gunTarget(){return gunTarget;},
 get extractionArmed(){return extractionArmed;},set extractionArmed(value){extractionArmed=value;},
 get rate(){return rate;},
 get lastToast(){return lastToast;},set lastToast(value){lastToast=value;},
 get reconPlacement(){return reconPlacement;},set reconPlacement(value){reconPlacement=value;},
 get galleryKey(){return galleryKey;},set galleryKey(value){galleryKey=value;},
 get endMission(){return endMission;},
 get orderAxis(){return orderAxis;},set orderAxis(value){orderAxis=value;}
});

const {telegraph,compass,soundingsStrip,boatCondition,droneBay,stationNav,requestStation,validateStationSettings,stationStrip,helmCaption,captainsLog,missionBlock,operationCard,footerStatus,resourcePanel,torpedoControl,gunControl,contactsPanel,mobileVitals,mobileHelm,mobileFooter,mobileBoat,patrolReportView,watchStrip,periscopeTools,sonarTools,rovTools,chartTools,orderSheet,redBeacon,statusTicker,pressureWarning,viewHeader,viewHints,timeControls,endMission,propulsionPanel,sonarPanel,missionPicker,orbitViews,requestOrbitFollow,requestOrbitFocus,pingView,pingCommand,gunTools,reconView,galleryView,photoView,headingAxis,depthAxis,speedAxis}=pageControls({
 openBriefing,
 openOrder,
 get timeHandled(){return timeHandled;},set timeHandled(value){timeHandled=value;},
 sendTime,
 get chart(){return chart;},
 reconState,
 get state(){return state;},
 get view(){return view;},
 hasScene:()=>!!scene,
 canOrbit:()=>state.difficulty.orbitCamera&&!context().modal&&patrolStarted,
 stationChanged(change){
  if(change.effect==='pause'){
   paused=change.paused;held.clear();pointer.cancelDrag();document.body.classList.toggle('paused',paused);
   updateUI();sound.update();persist();return;
  }
  if(change.effect==='enter-orbit')orbit??=initialOrbit(state);
  if(change.effect==='leave-orbit'){follow=NO_FOLLOW;if(orbit)delete orbit.focus;}
  if(change.zoom!==null){zooms[view]=zoom;zoom=zooms[change.zoom]||1;orderAxis=null;}
  view=change.view;previousView=change.previous;
  if(change.zoom!==null){document.body.classList.toggle('orbiting',view==='orbit');held.clear();pointer.cancelDrag();closeDrawer();updateUI();sound.update();}
  else if(change.effect==='fallback')updateUI();
  if(change.effect==='enter-orbit')requestAnimationFrame(()=>document.getElementById('orbit-pause')?.focus({preventScroll:true}));
  else if(change.effect==='leave-orbit')document.getElementById('open-orbit')?.focus();
 },
 context,
 get instrument(){return instrument;},set instrument(value){instrument=value;},
 get selectedProfiles(){return selectedProfiles;},
 currentPaper,
 get sonarRange(){return sonarRange;},set sonarRange(value){sonarRange=value;},
 get pointer(){return pointer;},
 setView,
 updateUI,
 get orderAxis(){return orderAxis;},set orderAxis(value){orderAxis=value;},
 get orderSheetHandled(){return orderSheetHandled;},set orderSheetHandled(value){orderSheetHandled=value;},
 pilotEnabled,
 order,
 closeDrawer,
 get rate(){return rate;},
 setRate,
 doPing,
 assignDamageControl,
 beginReconArea,
 start,
 get shortcuts(){return shortcuts;},
 get gunTarget(){return gunTarget;},set gunTarget(value){gunTarget=value;},
 get gunHandled(){return gunHandled;},set gunHandled(value){gunHandled=value;},
 get contactsHandled(){return contactsHandled;},set contactsHandled(value){contactsHandled=value;},
 get torpedoHandled(){return torpedoHandled;},set torpedoHandled(value){torpedoHandled=value;},
 get selected(){return selected;},set selected(value){selected=value;},
 get sound(){return sound;},
 changeOrbit,
 togglePause,
 get orbit(){return orbit;},
 zoomOrbit,
 followDigit,
 periscopeOrders,
 sonarCommands,
 rovOrders,
 chartOrders,
 boatOrders,
 propulsionOrders,
 gunToolOrders,
 gunOrders,
 torpedoOrders,
 operationOrders,
 reconRequest
});

timeControls.ports.autosaveWarning.subscribe(toast);
let orderSheetHandled=0;

// The report's only order: another patrol, from the briefing.

// The fixed helm's orders, each checked as the command it stands for when it arrives.

// Damage control from the Elm boat panel, checked as the button's clicks were.

const dieselModeOptions=Object.entries(dieselModes).map(([value,label])=>({value,label}));
// Elm helm axes. Slider moves and presets arrive as orders checked as clicks
// were before. Every order counts as handled, refused or not, so a view stops
// holding the player's value once a reading reports it.

let engineHint='';

/** @param {import('./elm-ports.ts').CurrentPatrol_Setup} setup */
function reusePatrol({seed,mission,conditions}){
 const current=briefingPatrol();if(starting||!current||current.mission!==mission||current.patrol.seed!==seed||!$('briefing').open)return;
 missionPicker.ports.selectSetup.send({mission,conditions});
 seedText=String(seed);seedField()?.setCustomValidity('');showSeed();
 missionPicker.ports.showDifficulty.send(current.difficulty??null);
 reportCurrent('Original setup selected. Choose Begin Mission to replay.');
}
function stationSnapshot(){
 return {view,previousView,zooms:{...zooms,[view]:zoom},rate,paused,sound:sound.on,selected,chart:{...chart},orbit:stationOrbit(orbit),
  instrument,sonarRange,profiles:{...selectedProfiles},papers:paperPatrol===state?Array.from(imagerPapers.values(),p=>p.snapshot()):[]};
}
/** @param {unknown} snapshot @returns {Promise<LoadedStation>} */
async function validateStation(snapshot){
 /** @type {ImagerPaper[]} */
 const papers=[];
 const data=await checkStation(snapshot,sheet=>papers.push(ImagerPaper.fromSnapshot(sheet,wreckPlates)),validateStationSettings);
 return {data,papers};
}
/** @param {LoadedStation} station */
async function applyStation({data,papers}){
 paperPatrol=state;imagerPapers.clear();
 for(const paper of papers)imagerPapers.set(paper.mode+'-'+paper.profile,paper);
 Object.assign(selectedProfiles,data.profiles);instrument=data.instrument;sonarPanel.ports.restoreSonarTab.send(instrument);
 sonarRange=data.sonarRange;chart=data.chart;orbit=stationOrbit(data.orbit);selected=data.selected;
 await requestStation({action:'restore',view:data.view,previous:data.previousView});
 Object.assign(zooms,data.zooms);zoom=zooms[view]||1;setRate(data.rate);await setPaused(data.paused);
 if(sound.on!==data.sound){sound.toggle();renderSound();}
}
// Save slots and transfers (typescript/page-saves.js), given what they read and do of the page.
const transferPrompt=globalThis.Elm.TransferPrompt.init({node:$('transfer-root')});
saves=pageSaves({
 ports:{showSlots:missionPicker.ports.showSlots,saveSlot:missionPicker.ports.saveSlot,readSlot:missionPicker.ports.readSlot,transferFile:missionPicker.ports.transferFile,
  transferReading:transferPrompt.ports.transferReading,transferOrder:transferPrompt.ports.transferOrder},
 briefingPatrol,live:()=>state,started:()=>patrolStarted,library:()=>library,settlePhotos,station:stationSnapshot,validateStation,
 validateTransfer:transferValidator(transferPrompt.ports),
 labelTransfer:transferLabeler(transferPrompt.ports),
 portrait:patrol=>{if(!scene)throw new Error('Camera unavailable');return captureSlotPortrait(scene,patrol);},restore,briefingOpen:()=>$('briefing').open,briefingVisit:()=>briefingVisit,
 start:(patrol,station)=>start(null,patrol,station),openBriefing,toast,
 typedSetup:()=>({seed:seedText,captain:captainText,defaultCaptain:captainPlaceholder}),
 restoreSetup:setup=>{missionPicker.ports.selectSetup.send(setup);seedText=String(setup.seed??'');showSeed();captainText=setup.captain;captainPlaceholder=setup.defaultCaptain;showCaptainRecord();renderServiceRecord();},
 keepSaved:patrol=>{saved=patrol;},transferInput:()=>$('transfer-input'),
});
const {refreshSlots,resumeImportedBackup}=saves;
$('briefing').addEventListener('close',()=>{if(!$('briefing').open)saves.briefingClosed();});

bindBriefingNavigation($('briefing'),()=>missionPicker.ports.beginPatrol.send(null),()=>{
 switch(patrolLaunch('briefingClosed',{started:patrolStarted,resultShown,status:state.status})){
  case 'focus':$('choose-mission').focus();break;
  case 'reopen':$('result-dialog').showModal();break;
  case 'report':showResult();break;
 }
});
$('choose-mission').onclick=openBriefing;

$('guide').onclick=()=>{held.clear();$('help-dialog').showModal();updateUI();};$('close-help').onclick=()=>{$('help-dialog').close();updateUI();};$('new-patrol').onclick=()=>{$('help-dialog').close();openBriefing();};requiredQuery('.brand').onclick=e=>{e.preventDefault();openBriefing();};
all('dialog').forEach(d=>d.addEventListener('close',()=>{held.clear();updateUI();}));

// The Elm deck gun panel sends orders; the visual target is the page's own
// choice, which the gun sight's aim command reads, and the rest are checked
// against the moment they arrive.
let gunTarget='',gunHandled=0,contactsHandled=0;

let torpedoHandled=0;

 // Selecting a contact in the Elm panel sets the target for torpedoes and the
 // deck gun, and turns a working periscope onto it.

$('drawer-backdrop').onclick=closeDrawer;

const vp=$('viewport');
const {beginReplay,exitReplay}=bindPageReplay({
 overlay:$('replay-overlay'),world:$('world'),exit:$('replay-exit'),
 playback:()=>replay,setPlayback:next=>{replay=next;},view:()=>view,
 suspendInput:()=>{held.clear();pointer.cancelDrag();},resetClock:()=>loop.resetClock(),
 setStatus:label=>{status.replay=label;sendStatus();},updateUI,updateSound:()=>sound.update(),persist,
});

// Pointer input on the station (typescript/page-pointer.js), given what it reads and does of the page.
const pointer=pagePointer({
 viewport:vp,world:()=>state,context,view:()=>view,instrument:()=>instrument,zoom:()=>zoom,chart:()=>chart,orbit:()=>{if(!orbit)throw new Error('Orbit camera unavailable');return orbit;},
 sonarRange:()=>sonarRange,setSonarRange:range=>{sonarRange=range;},replaying:()=>!!replay,pilotEnabled,compact:()=>compactLayout.matches,hasScene:()=>!!scene,
 reconFootprint:()=>reconFootprint(state),placingRecon:()=>reconPlacement,endReconPlacement:()=>{reconPlacement=false;},held,changeZoom,zoomOrbit,paper:()=>currentPaper(),openDrawer,toast,updateUI,
});
// Keyboard input and shortcut remapping (typescript/page-keys.js), given what they read and do of the page.
const settingsPanel=globalThis.Elm.SettingsPanel.init({node:$('settings-root')});
const {openSettings}=pageKeys({
 shortcuts,ports:{settingsReading:settingsPanel.ports.settingsReading,settingsOrder:settingsPanel.ports.settingsOrder,showPauseKey:missionPicker.ports.showPauseKey},
 settingsDialog:$('settings-dialog'),held,replaying:()=>!!replay,exitReplay,focusReplayExit:()=>$('replay-exit').focus(),
 patrolStarted:()=>patrolStarted,modal:()=>context().modal,underWay:()=>state.status==='patrol',view:()=>view,
 canIssue:()=>canIssue(state,context()),pilotEnabled,setPaused,togglePause,changeOrbit,torpedoCam:()=>state.difficulty.orbitCamera&&state.difficulty.torpedoCam,followDigit,setView,
 applyHelmKeys:keySet=>applyHelmKeys(state,context(),keySet,.12),commands:{KeyP:scopeToggle,KeyF:takePhoto,KeyG:doPing,KeyR:silent},updateUI,persist,
});
$('open-settings').onclick=openSettings;$('briefing-settings').onclick=openSettings;

let scopeFallback=false;
function updateUI(){
 if(patrolLaunch('scopeFallback',{started:patrolStarted,replaying:!!replay,view,health:state.systems.periscope})){
  if(!scopeFallback){scopeFallback=true;void requestStation({action:'scope-lost'}).finally(()=>{scopeFallback=false;});}
  return;
 }
 panels.update();
}

// What the canvases read of the page, once a frame (typescript/page-canvas.js); the recon's
// status only when the chart asks, as it does for a recon square.
function canvasScene(){return{state,chart,zoom,selected,instrument,sonarRange,presentationSeconds:loop.presentationSeconds,reducedMotion:reducedMotion.matches,imagerDisplay,paper:currentPaper,reconPlacement,
 get recon(){return reconChart(state,reconState().area,chart.reconArea);}};}
function showResult(){
 if(resultShown)return;
 resultShown=true;
 if(state.status==='lost'){document.body.classList.add('loss');readLossStatus(state.status);if(!lossSoundPlayed)sound.loss(state);}
 persist();
 renderCaptainRecords();
 patrolReportView.ports.reportReading.send({...patrolReport(state,patrolCaptain(state)),captainOutcomes});
 // Elm draws on the next animation frame; this opens the dialog after that draw, on this report.
 requestAnimationFrame(()=>$('result-dialog').showModal());
}

// The animation loop reads current page values through getters, including while
// a worker step is held. It owns frame timing and the optional test clock.
const loop=pageLoop({
 get state(){return state;},get patrolStarted(){return patrolStarted;},get scene(){return scene;},get replay(){return replay;},get paused(){return paused;},get rate(){return rate;},get view(){return view;},get keys(){return keys;},get recorder(){return recorder;},get orbit(){return orbit;},get zoom(){return zoom;},get instrument(){return instrument;},get resultShown(){return resultShown;},
 get follow(){return follow;},set follow(next){follow=next;},get lossSoundPlayed(){return lossSoundPlayed;},set lossSoundPlayed(next){lossSoundPlayed=next;},
 sound,nodes:{briefing:$('briefing'),viewport:vp,world:$('world'),'scope-overlay':$('scope-overlay'),tactical:$('tactical'),hydrophones:$('hydrophones'),'hydrophone-trace':$('hydrophone-trace'),'mini-sonar':$('mini-sonar')},
 context,setRate,currentPaper,stepNotices,stepFailed,exitReplay,beginReplay,showResult,updateUI,canvasScene,captureEvidence,persist,orbitMinimum,requestOrbitFocus,
});
if(launchQuery.has('test-clock'))window.quietDepthsTestClock=loop.testClock;

/** @param {unknown} error */
function stepFailed(error){
 console.error('Patrol simulation stopped',error);
 patrolStarted=false;
 loop.suspend();
 held.clear();
 pointer.cancelDrag();
 $('patrol-interrupted').showModal();
 sound.update();
}
$('patrol-interrupted').addEventListener('cancel',event=>event.preventDefault());
$('reload-patrol').addEventListener('click',()=>location.reload());

/** @param {string} next */
function openDrawer(next){mobileFooter.ports.mobileDrawerRequest.send(next);}
// Panel updates read the current page; command handlers stay with their views.
const panels=pagePanels({
 get state(){return state;},get patrolStarted(){return patrolStarted;},get replay(){return replay;},
 get view(){return view;},get paused(){return paused;},status,
 shortcuts,context,operationOrders,
 propulsionOrders,get engineHint(){return engineHint;},set engineHint(next){engineHint=next;},dieselModeOptions,
 pilotEnabled,get follow(){return follow;},scene,
 get zoom(){return zoom;},periscopeOrders,gunToolOrders,
 keys,sound,get rate(){return rate;},
 chartOrders,get chart(){return chart;},get instrument(){return instrument;},
 pingCommand,get selected(){return selected;},get contactsHandled(){return contactsHandled;},
 torpedoOrders,get torpedoHandled(){return torpedoHandled;},get gunTarget(){return gunTarget;},set gunTarget(next){gunTarget=next;},
 gunOrders,get gunHandled(){return gunHandled;},
 boatOrders,sendFooter,sendStatus,
 commandControls,sendTime,compactLayout,
 selectedProfiles,sonarCommands,get sonarRange(){return sonarRange;},
 currentPaper,rovOrders,get orderAxis(){return orderAxis;},
 get orderSheetHandled(){return orderSheetHandled;},get reconPlacement(){return reconPlacement;},reconRequest,
 get galleryKey(){return galleryKey;},set galleryKey(next){galleryKey=next;},readLossStatus,headingAxis,
 depthAxis,speedAxis,orbitViews,
 periscopeTools,rovTools,
 statusTicker,captainsLog,missionBlock,
 operationCard,pressureWarning,boatCondition,
 droneBay,compass,helmCaption,
 propulsionPanel,gunTools,redBeacon,
 chartTools,watchStrip,stationNav,stationStrip,
 soundingsStrip,pingView,contactsPanel,
 torpedoControl,gunControl,mobileBoat,
 resourcePanel,footerStatus,viewHeader,
 viewHints,sonarTools,mobileVitals,
 mobileHelm,orderSheet,reconView,
 galleryView,
});

bindPageLayout({compactLayout,renderSound,suspendInput:()=>{held.clear();pointer.cancelDrag();},updateUI,closeDrawer,openOrder});
openBriefing();
resumeImportedBackup();
