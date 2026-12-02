import {orbitLimits,stationOrbit} from './orbit-settings.ts';
import {pageElement as $} from './page-dom.ts';
import {pageControls,seedParser,transferValidator} from './page-controls.ts';
import {pageActions} from './page-actions.ts';
setInvalidNumberReporter(warnOnInvalidNumber);

function requiredQuery(selector:string){const el=document.querySelector<HTMLElement>(selector);if(!el)throw new Error('Missing page element: '+selector);return el;}
import type {Station} from './patrol-transfer.ts';
import type {AudioStatus} from './audio.ts';
import type {PointerChart} from './page-pointer.ts';
import type {PanelPage} from './page-panels.ts';
import type {MissionPicker_Setup,StatusLines_Reading} from './elm-ports.ts';
import type {Clip} from './instant-replay.ts';
import {maybeElement} from './page-dom.ts';
import type {World} from './patrol-world.ts';
import type {PagePatrol} from './page-patrol.ts';
import type {Orbit} from './scene.ts';
import type {FollowState} from './torpedo-cam.ts';
import type {Instrument,Profile} from './sonar-transmitters.ts';
import type {Photo} from './photos.ts';
type ViewInstrument=Instrument|'bearings';
declare global {interface Window {quietDepthsRecording?:ReturnType<typeof playRecorder>;quietDepthsTestClock?:ReturnType<typeof pageLoop>['testClock'];}}
import {pagePanels} from './page-panels.ts';
import {pageLoop} from './page-loop.ts';
import {setInvalidNumberReporter,warnOnInvalidNumber} from './invalid-numbers.ts';
// In play, a number the simulation refuses is logged rather than thrown. Imports
// are hoisted, so this runs before any other statement here.
import {bindTwoFinger} from './view-gestures.ts';
import {ImagerPaper,ImagerDisplay} from './sonar-imager.ts';
import {instruments} from './sonar-transmitters.ts';

import {wreckPlates} from './wreck-plates.js';
import {dieselModes} from './power-plant.ts';
import {bindBriefingNavigation} from './briefing-navigation.ts';
import {ReplayRecorder,ReplayPlayback,replayLabels} from './instant-replay.ts';

import {torpedoCamActive} from './torpedo-cam.ts';

import {distance,clamp} from './mechanics.ts';
import {MISSIONS} from './missions.ts';

import {createGame,restore,ping,useElmSimulation,recordPlay} from './simulation.ts';
import {playRecorder} from './play-recording.ts';
import {elmSimulation,workerTransport,type ElmSimulation} from './elm-simulation.ts';
import {patrolSetup} from './mission-panel.ts';
import {OceanScene} from './scene.ts';
import {HeldInput} from './input.ts';
import {SoundSystem} from './audio.ts';
import {canIssue,setHelmOrder,applyHelmKeys,initialOrbit} from './controls.ts';
import {isSurfaced} from './vehicle-status.ts';
import {SONAR_RANGES} from './ui.ts';
import {photoArchive,photoArchiveWriter,restorePhotoLibrary} from './photos.ts';
import {captureSlotPortrait} from './photo-capture.ts';
import {reconStatus,reconAreaForDisplay,reconFootprint} from './recon.ts';
import {pageSaves} from './page-saves.ts';
import {pagePointer} from './page-pointer.ts';
import {pageKeys,shortcutSettings} from './page-keys.ts';

import {persistPatrol,resumablePatrol} from './persistence.ts';
import {captainName,humorousName,patrolCaptain,legacyPatrolId,captainRecords,captainPreference,serviceCredit,starLabel} from './captain.ts';
import {checkStation} from './patrol-transfer.ts';
import {difficultyPanel,patrolDifficulty} from './difficulty.ts';
import {serviceRecord} from './service-record.ts';
import {patrolReport} from './patrol-report.ts';
import {toastMilliseconds,testClockAllowed} from './timing-settings.ts';
const all=(q:string)=>[...document.querySelectorAll<HTMLElement>(q)];
// The brief message at the foot of the screen, an Elm view that hides it after 4.5 seconds
// (a check shortens that with ?toast-ms=); started first, since the page may need it at once.
const toastView=globalThis.Elm.Toast.init({node:$('toast-root'),flags:toastMilliseconds(location.search)});let toastSeq=0;
// `?record` records every simulation call for the replay tests, under
// whichever simulation runs the patrol (see play-recording.ts); in the
// console, quietDepthsRecording.save() downloads the recording.
const playRecording=new URLSearchParams(location.search).has('record')?playRecorder(navigator.userAgent.match(/(Firefox|Chrome|Safari)\/\d+/)?.[0]??'a browser'):null;
if(playRecording){recordPlay(playRecording);window.quietDepthsRecording=playRecording;console.info('Recording play for the replay tests: quietDepthsRecording.save() downloads it.');}
// The Elm worker owns every patrol. Recordings hear its orders and replies.
let patrolWorker:ElmSimulation;
{
 const worker=new Worker('sim-worker.js');
 const failed=new Promise<never>((_,reject)=>worker.addEventListener('error',e=>reject(new Error(e.message||'the worker did not load')),{once:true}));
 // A field the page writes outside the orders would be lost; say which.
 try{patrolWorker=await Promise.race([elmSimulation(workerTransport(worker),{reports:playRecording??undefined,onStray:fields=>console.warn('Elm simulation: the page wrote '+fields.join(', ')+', which only the simulation changes; the write is lost.')}),failed]);}
 catch(e){worker.terminate();toast('The patrol could not start. Reload to try again.');throw e;}
}
useElmSimulation(patrolWorker);
// Every simulation call resolves once its effect is on the patrol object; see simulation.ts.
let state=await createGame(),view='scope',zoom=1,rate=1,paused=false,selected:string|null=null,lastToast='',resultShown=false;
const photoWrites=photoArchiveWriter(patrolWorker.photoInsertion);
let chart:PointerChart={x:0,y:0,zoom:1,follow:true,reconArea:null},saved:PagePatrol|null=null,patrolStarted=false;
// The save slots and transfers (typescript/page-saves.ts), made where the briefing's views exist.
let saves:ReturnType<typeof pageSaves>|null=null;
let orderAxis:'heading'|'depth'|'speed'|null=null,reconPlacement=false,galleryKey='',lossStartedAt=0;const zooms:Partial<Record<string,number>>={scope:1,tower:1,gun:1};let library:Photo[]=[];
let difficulty=patrolDifficulty();
try{difficulty=patrolDifficulty(JSON.parse(localStorage.getItem('quiet-depths-difficulty-v1')??'null'));}catch{}
let previousView='scope';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let instrument:ViewInstrument='bearings',paperPatrol:World|null=null;
const selectedProfiles:Record<Instrument,Profile>={scribbler:'survey',painter:'survey'};
const imagerPapers=new Map<string,ImagerPaper>(),imagerDisplay=new ImagerDisplay();
function currentPaper(mode:ViewInstrument=instrument,profile?:Profile){
 if(mode==='bearings')throw new Error('The bearing display has no imager paper.');
 profile??=selectedProfiles[mode];
 if(paperPatrol!==state){imagerPapers.clear();paperPatrol=state;}
 const key=mode+'-'+profile;
 let paper=imagerPapers.get(key);if(!paper){paper=new ImagerPaper(mode,profile,wreckPlates);imagerPapers.set(key,paper);}
 return paper;
}
const maximumSonarRange=SONAR_RANGES.at(-1);if(maximumSonarRange===undefined)throw new Error('Missing sonar ranges.');
let sonarRange:number=maximumSonarRange;
let orbit:Orbit|null=null,recorder:ReplayRecorder|null=null,replay:ReplayPlayback|null=null,returnFocus:HTMLElement|null=null,lossSoundPlayed=false,extractionArmed=true;
const NO_FOLLOW:FollowState={follow:null,last:null,lostAt:null};
let follow=NO_FOLLOW;
// The player's shortcut bindings and the drone's pitch inversion (typescript/page-keys.ts).
const shortcuts=shortcutSettings(localStorage);
try{library=await restorePhotoLibrary(JSON.parse(localStorage.getItem('quiet-depths-photos-v1')||'[]'),patrolWorker.photoLibrary);}catch{}
state.photoArchive=library;
try{saved=resumablePatrol(await restore(localStorage.getItem('quiet-depths-v1')),undefined);}catch{}
let scene:OceanScene|null=null;
try{scene=new OceanScene($('world'));}catch(e){console.warn('WebGL unavailable',e);toast('WebGL unavailable. Sonar and chart are available.');view='sonar';}
const held=new HeldInput(),keys=held.keys,commandControls:PanelPage['commandControls']=[];
const context=()=>({view,cameraDepth:scene?.listener?.view===view?scene.listener.depth:undefined,invertRovPitch:shortcuts.inverted(),paused:!patrolStarted||paused||!!replay,modal:!!document.querySelector('dialog[open]')});
const pilotEnabled=()=>view!=='orbit'&&(view!=='drone'||state.drone.mode==='remote');
const compactLayout=matchMedia('(max-width:1100px)');
// The sound toggle is an Elm view; the page keeps the latest audio status for it.
const soundToggle=globalThis.Elm.SoundToggle.init({node:$('sound-root')});let audioStatus:AudioStatus|null=null;
soundToggle.ports.soundOrder.subscribe(kind=>{if(kind==='toggle'){sound.toggle();renderSound();}});
const sound=new SoundSystem(()=>state,context,status=>{audioStatus=status;renderSound();});
function toast(text:string){toastView.ports.toastReading.send({text,seq:++toastSeq,show:true});}
// The status lines are an Elm view started per group; the page keeps their latest words here and
// sends them once a frame, or at once when the service record or the replay's event changes.
const statusViews=[['pause','status-pause-root'],['engine','status-engine-root'],['helm','status-helm-root'],['resources','status-resources-root'],
 ['service','status-service-root'],['replay','status-replay-root'],['message','status-message-root']].map(([group,node])=>globalThis.Elm.StatusLines.init({node:$(node),flags:group}));
const status:StatusLines_Reading={pause:{paused:false,key:'Esc'},engine:'RUNNING ON BATTERIES',helm:null,resources:null,service:null,replay:'',message:null};
function sendStatus(){for(const line of statusViews)line.ports.statusReading.send(status);}
for(const line of statusViews)line.ports.statusPause.subscribe(togglePause);
let saveStatusTimer:ReturnType<typeof setTimeout>|undefined,saveWarning='',saveStatus='LOCAL AUTOSAVE',timeHandled=0;
function persist(){
 if(!patrolStarted||saves?.installing())return;
 library=photoArchive(state);
 clearTimeout(saveStatusTimer);
 let warning='';
 try{
  const result=persistPatrol(localStorage,state,patrolStarted);if(!result)return;
  const {photosSaved,recordSaved}=result;
  if(!photosSaved&&!recordSaved)warning='Photos and service record could not be saved.';
  else if(!photosSaved)warning='Photos could not be saved.';
  else if(!recordSaved)warning='Service record could not be saved.';
 }catch{warning='Patrol progress could not be saved.';}
 saveStatus=warning||'PATROL SAVED';sendTime();
 if(!warning)saveStatusTimer=setTimeout(()=>{saveStatus='LOCAL AUTOSAVE';sendTime();},1400);
 if(warning&&warning!==saveWarning)toast(warning);
 saveWarning=warning;
}
function order(axis:'heading'|'depth'|'speed',value:number){return setHelmOrder(state,context(),axis,value);}
function closeDrawer(){mobileFooter.ports.mobileDrawerRequest.send(null);}
function setRate(r:number){rate=r;sendTime();}
// The phone's footer shows which drawer is open and the time rate.
function sendFooter(){mobileFooter.ports.mobileFooterReading.send({rate,timeEnabled:canIssue(state,context())});}
// The Elm time controls show the rate, whether it may change now, and the autosave.
function sendTime(){timeControls.ports.timeReading.send({rate,enabled:canIssue(state,context()),save:saveStatus,handled:timeHandled});sendFooter();}
const setPaused=(p:boolean)=>requestStation({action:'pause',paused:p});
const setView=(v:string)=>requestStation({action:'select',view:v});
function togglePause(){void requestStation({action:'toggle-pause'});}
function changeOrbit(){void requestStation({action:'orbit'});}
async function followDigit(digit:number){
 const camera=orbit,patrol=state;
 if(!camera||view!=='orbit')return;
 const decision=await requestOrbitFollow({digit,shots:patrol.projectiles});
 if(!decision.change||camera!==orbit||patrol!==state||view!=='orbit')return;
 if(decision.target!==null&&follow.follow===null)camera.distance=Math.min(camera.distance,18);
 follow={follow:decision.target,last:null,lostAt:null};updateUI();
}
// A torpedo is small, so following one allows a much closer camera than the sub.
const orbitMinimum=()=>follow.follow===null?orbitLimits.minimum:orbitLimits.followingMinimum;
function zoomOrbit(factor:number){if(!orbit)return;orbit.distance=clamp(orbit.distance*factor,orbitMinimum(),orbitLimits.maximum);}
function renderServiceRecord(){
 try{status.service=serviceRecord(localStorage);sendStatus();}catch{}
 renderCaptainRecords();
}
let captainRoster:ReturnType<typeof captainRecords>={captains:new Map(),fleet:{completed:0,succeeded:0,partial:0,failed:0}};
// The commanding officer is an Elm view; the page holds the name typed and a suggested one, and
// words the service records of the captain named and of all captains.
const captainEntry=globalThis.Elm.CaptainEntry.init({node:$('captain-root')});
let captainText='',captainPlaceholder='',captainHandled=0;
function showCaptainRecord(){
 const name=captainName(captainText)||captainPlaceholder;
 const row=captainRoster.captains.get(name.toLowerCase());
 const counts=(r:Partial<ReturnType<typeof captainRecords>['fleet']>|undefined)=>`${r?.completed??0} completed · ${r?.succeeded??0} succeeded${r?.partial?' · '+r.partial+' partial':''} · ${r?.failed??0} failed`;
 captainEntry.ports.captainReading.send({text:captainText,placeholder:captainPlaceholder,roster:Array.from(captainRoster.captains.values(),r=>r.name),
  record:'Captain '+name+' · '+counts(row),stars:starLabel(serviceCredit(row))||'First service star at 5 successes.',fleet:'All captains · '+counts(captainRoster.fleet),handled:captainHandled});
}
captainEntry.ports.captainTyped.subscribe(({text,seq})=>{captainHandled=Math.max(captainHandled,seq);captainText=text;showCaptainRecord();});
function renderCaptainRecords(){
 try{captainRoster=captainRecords(localStorage);}catch{}
 showCaptainRecord();
}
const briefingPatrol=()=>patrolStarted?state:saved;
// The current patrol in the briefing is an Elm view; the page words it and acts on its orders.
const currentPatrolView=globalThis.Elm.CurrentPatrol.init({node:$('current-patrol-root')});
let currentStatus='';
function showCurrentPatrol(){
 const current=briefingPatrol();
 currentPatrolView.ports.currentPatrolReading.send({shown:!!current,mission:current?'Captain '+patrolCaptain(current)+' · '+(MISSIONS.find(m=>m.id===current.mission)?.name??'Unknown mission'):'',
  seed:current?String(current.patrol.seed):'',status:currentStatus,resumable:!!resumablePatrol(current,undefined)});
}
const reportCurrent=(text:string)=>{currentStatus=text;showCurrentPatrol();};
currentPatrolView.ports.currentPatrolOrder.subscribe(kind=>{
 const current=briefingPatrol();
 if(kind==='copy'&&current)copySeed(current.patrol.seed,reportCurrent);
 else if(kind==='reuse'&&current)reusePatrol();
 else if(kind==='resume')start();
});
let briefingVisit=0;
function openBriefing(){
 held.clear();persist();renderServiceRecord();briefingVisit++;
 seedStatus='';showSeed();currentStatus='';showCurrentPatrol();
 $('briefing').showModal();
 loop.suspend();
 refreshSlots();sound.update();
}
let starting=false;
type LoadedStation={data:Station;papers:ImagerPaper[]};
async function start(setup:MissionPicker_Setup|null=null,snapshot:PagePatrol|null=null,station:unknown=null){
 if(!$('briefing').open||starting)return;
 starting=true;
 try{
  const checked=station===null?null:await validateStation(station);
  await settlePhotos();
  if($('briefing').open)await beginPatrol(setup,snapshot,checked);
 }finally{starting=false;}
}
async function beginPatrol(setup:MissionPicker_Setup|null,snapshot:PagePatrol|null,station:LoadedStation|null){
 const previousPatrol=state;
 if(setup===null){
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
 state.patrolId??=setup===null?legacyPatrolId(state):crypto.randomUUID().replaceAll('-','');
 if(snapshot&&library.length){
  const images=new Set(library.map(p=>p.image)),addition=photoArchive(state).filter(p=>!images.has(p.image));
  if(addition.length){const combined={photoArchive:library};for(const p of addition)await photoWrites.record(combined,p);}
 }
 state.photoArchive=library.length?library:photoArchive(state);galleryKey='';reconPlacement=false;document.body.classList.remove('loss');$('loss-layer').classList.add('hidden');
 chart={x:state.x,y:state.y,zoom:state.search&&!state.search.located?.4:1,follow:true,reconArea:reconState().area};saved=null;resultShown=false;lastToast='';toastView.ports.toastReading.send({text:'',seq:++toastSeq,show:false});setRate(1);
 await requestStation({action:'begin',surfaced:isSurfaced(state)});await setPaused(false);persist();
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
const reportSeed=(text:string)=>{seedStatus=text;showSeed();};
function newSeed(previous:number|null){
 let next=randomSeed();if(next===previous)next=(next+1)>>>0;
 seedText=String(next);seedField()?.setCustomValidity('');reportSeed('');
}
async function copySeed(value:number|null|undefined,report=reportSeed){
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
const conditionChoices=(catalog:Record<string,{name:string}>)=>Object.entries(catalog).map(([id,{name}])=>({id,name}));
const {scopeToggle,takePhoto,doPing,silent,routeDieselPower,assignDamageControl,visualAircraft,askEndMission,launchSelected,changeZoom,beginReconArea,settlePhotos,captureEvidence,stepNotices,reconState,openOrder,periscopeOrders,sonarCommands,rovOrders,chartOrders,boatOrders,propulsionOrders,gunToolOrders,gunOrders,torpedoOrders,operationOrders,reconRequest}=pageActions({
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

const {telegraph,compass,soundingsStrip,boatCondition,droneBay,stationNav,requestStation,validateStationSettings,stationStrip,helmCaption,captainsLog,missionBlock,operationCard,footerStatus,resourcePanel,torpedoControl,gunControl,contactsPanel,mobileVitals,mobileHelm,mobileFooter,mobileBoat,patrolReportView,watchStrip,periscopeTools,sonarTools,rovTools,chartTools,orderSheet,redBeacon,statusTicker,pressureWarning,viewHeader,viewHints,timeControls,endMission,propulsionPanel,sonarPanel,missionPicker,orbitViews,requestOrbitFollow,pingView,pingCommand,gunTools,reconView,galleryView,photoView,headingAxis,depthAxis,speedAxis}=pageControls({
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
 get difficulty(){return difficulty;},set difficulty(value){difficulty=value;},
 conditionChoices,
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

let orderSheetHandled=0;

// The report's only order: another patrol, from the briefing.

// The fixed helm's orders, each checked as the command it stands for when it arrives.

// Damage control from the Elm boat panel, checked as the button's clicks were.

const dieselModeOptions=Object.entries(dieselModes).map(([value,label])=>({value,label}));
// Elm helm axes. Slider moves and presets arrive as orders checked as clicks
// were before. Every order counts as handled, refused or not, so a view stops
// holding the player's value once a reading reports it.

let engineHint='';

function reusePatrol(){
 const current=briefingPatrol();if(!current)return;
 const {seed,mission,options}=patrolSetup(current);
 missionPicker.ports.selectSetup.send({mission,conditions:{timeOfDay:options.timeOfDay,weather:options.weather,changing:options.changing}});
 seedText=String(seed);seedField()?.setCustomValidity('');showSeed();
 difficulty=patrolDifficulty(options.difficulty);missionPicker.ports.showDifficulty.send(difficultyPanel(difficulty));
 reportCurrent('Original setup selected. Choose Begin Mission to replay.');
}
function stationSnapshot(){
 return {view,previousView,zooms:{...zooms,[view]:zoom},rate,paused,sound:sound.on,selected,chart:{...chart},orbit:stationOrbit(orbit),
  instrument,sonarRange,profiles:{...selectedProfiles},papers:paperPatrol===state?Array.from(imagerPapers.values(),p=>p.snapshot()):[]};
}
async function validateStation(snapshot:unknown):Promise<LoadedStation>{
 const papers:ImagerPaper[]=[];
 const data=await checkStation(snapshot,sheet=>papers.push(ImagerPaper.fromSnapshot(sheet,wreckPlates)),validateStationSettings);
 return {data,papers};
}
async function applyStation({data,papers}:LoadedStation){
 paperPatrol=state;imagerPapers.clear();
 for(const paper of papers)imagerPapers.set(paper.mode+'-'+paper.profile,paper);
 Object.assign(selectedProfiles,data.profiles);instrument=data.instrument;sonarPanel.ports.restoreSonarTab.send(instrument);
 sonarRange=data.sonarRange;chart=data.chart;orbit=stationOrbit(data.orbit);selected=data.selected;
 await requestStation({action:'restore',view:data.view,previous:data.previousView});
 Object.assign(zooms,data.zooms);zoom=zooms[view]||1;setRate(data.rate);await setPaused(data.paused);
 if(sound.on!==data.sound){sound.toggle();renderSound();}
}
// Save slots and transfers (typescript/page-saves.ts), given what they read and do of the page.
const transferPrompt=globalThis.Elm.TransferPrompt.init({node:$('transfer-root')});
saves=pageSaves({
 ports:{showSlots:missionPicker.ports.showSlots,saveSlot:missionPicker.ports.saveSlot,readSlot:missionPicker.ports.readSlot,transferFile:missionPicker.ports.transferFile,
  transferReading:transferPrompt.ports.transferReading,transferOrder:transferPrompt.ports.transferOrder},
 briefingPatrol,live:()=>state,started:()=>patrolStarted,library:()=>library,settlePhotos,station:stationSnapshot,validateStation,
 validateTransfer:transferValidator(transferPrompt.ports),
 portrait:patrol=>{if(!scene)throw new Error('Camera unavailable');return captureSlotPortrait(scene,patrol);},restore,briefingOpen:()=>$('briefing').open,briefingVisit:()=>briefingVisit,
 start:(patrol,station)=>start(null,patrol,station),openBriefing,toast,
 typedSetup:()=>({seed:seedText,captain:captainText,defaultCaptain:captainPlaceholder}),
 restoreSetup:setup=>{missionPicker.ports.selectSetup.send(setup);seedText=String(setup.seed??'');showSeed();captainText=setup.captain;captainPlaceholder=setup.defaultCaptain;showCaptainRecord();renderServiceRecord();},
 keepSaved:patrol=>{saved=patrol;},transferInput:()=>$('transfer-input'),
});
const {refreshSlots,resumeImportedBackup}=saves;
$('briefing').addEventListener('close',()=>{if(!$('briefing').open)saves.briefingClosed();});

bindBriefingNavigation($('briefing'),()=>missionPicker.ports.beginPatrol.send(null),()=>{
 if(!patrolStarted)$('choose-mission').focus();
 else if(resultShown)$('result-dialog').showModal();
 else if(state.status!=='patrol')showResult();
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
const replayOverlay=$('replay-overlay');
const replayGesture=bindTwoFinger(replayOverlay,()=>!!replay,()=>replay?.resetPointers(),g=>replay?.zoomBy(1/g.factor));
function beginReplay(clip:Clip){
 replay=new ReplayPlayback(clip);returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
 held.clear();pointer.cancelDrag();sound.update();persist();
 document.body.classList.add('orbiting','replaying');
 replayOverlay.hidden=false;status.replay=replayLabels[clip.event.kind];sendStatus();
 $('world').setAttribute('aria-hidden','false');$('replay-exit').focus({preventScroll:true});
}
function exitReplay(){
 if(!replay)return;
 replay=null;replayOverlay.hidden=true;
 document.body.classList.remove('replaying');document.body.classList.toggle('orbiting',view==='orbit');
 loop.resetClock();updateUI();sound.update();
 if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 returnFocus=null;
}
$('replay-exit').onclick=exitReplay;
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'] as const){
 replayOverlay.addEventListener(type,e=>{
  e.stopPropagation();if(!replay||replayGesture()||e.target instanceof Element&&e.target.closest('button'))return;
  if(type==='pointerdown'){e.preventDefault();replayOverlay.setPointerCapture(e.pointerId);replay.press(e.pointerId,e.clientX,e.clientY);}
  else if(type==='pointermove')replay.move(e.pointerId,e.clientX,e.clientY);
  else replay.release(e.pointerId);
 });
}
replayOverlay.addEventListener('wheel',e=>{
 if(!replay)return;e.preventDefault();e.stopPropagation();replay.zoomBy(Math.exp(e.deltaY*.001));
},{passive:false});

// Pointer input on the station (typescript/page-pointer.ts), given what it reads and does of the page.
const pointer=pagePointer({
 viewport:vp,world:()=>state,context,view:()=>view,instrument:()=>instrument,zoom:()=>zoom,chart:()=>chart,orbit:()=>{if(!orbit)throw new Error('Orbit camera unavailable');return orbit;},
 sonarRange:()=>sonarRange,setSonarRange:range=>{sonarRange=range;},replaying:()=>!!replay,pilotEnabled,compact:()=>compactLayout.matches,hasScene:()=>!!scene,
 reconFootprint:()=>reconFootprint(state),placingRecon:()=>reconPlacement,endReconPlacement:()=>{reconPlacement=false;},held,changeZoom,zoomOrbit,paper:()=>currentPaper(),openDrawer,toast,updateUI,
});
// Keyboard input and shortcut remapping (typescript/page-keys.ts), given what they read and do of the page.
const settingsPanel=globalThis.Elm.SettingsPanel.init({node:$('settings-root')});
const {openSettings}=pageKeys({
 shortcuts,ports:{settingsReading:settingsPanel.ports.settingsReading,settingsOrder:settingsPanel.ports.settingsOrder,showPauseKey:missionPicker.ports.showPauseKey},
 settingsDialog:$('settings-dialog'),held,replaying:()=>!!replay,exitReplay,focusReplayExit:()=>$('replay-exit').focus(),
 patrolStarted:()=>patrolStarted,modal:()=>context().modal,underWay:()=>state.status==='patrol',view:()=>view,
 canIssue:()=>canIssue(state,context()),pilotEnabled,setPaused,togglePause,changeOrbit,torpedoCam:()=>torpedoCamActive(state.difficulty),followDigit,setView,
 applyHelmKeys:keySet=>applyHelmKeys(state,context(),keySet,.12),commands:{KeyP:scopeToggle,KeyF:takePhoto,KeyG:doPing,KeyR:silent},updateUI,persist,
});
$('open-settings').onclick=openSettings;$('briefing-settings').onclick=openSettings;

let scopeFallback=false;
function updateUI(){
 if(patrolStarted&&!replay&&view==='scope'&&state.systems.periscope===0){
  if(!scopeFallback){scopeFallback=true;void requestStation({action:'scope-lost'}).finally(()=>{scopeFallback=false;});}
  return;
 }
 panels.update();
}

// What the canvases read of the page, once a frame (typescript/page-canvas.ts); the recon's
// status only when the chart asks, as it does for a recon square.
function canvasScene(){return{state,chart,zoom,selected,instrument,sonarRange,presentationSeconds:loop.presentationSeconds,reducedMotion:reducedMotion.matches,imagerDisplay,paper:currentPaper,reconPlacement,
 get recon(){const rs=reconStatus(state);return{area:reconAreaForDisplay(reconState(),chart.reconArea),phase:rs.phase,progress:rs.progress};}};}
function showResult(){
 if(resultShown)return;
 resultShown=true;
 if(state.status==='lost'){lossStartedAt=performance.now();document.body.classList.add('loss');$('loss-layer').classList.remove('hidden');if(!lossSoundPlayed)sound.loss(state);}
 persist();
 const win=state.status==='won',partial=state.status==='partial';
 renderCaptainRecords();
 const captain=patrolCaptain(state),stars=starLabel(serviceCredit(captainRoster.captains.get(captain.toLowerCase())));
 patrolReportView.ports.reportReading.send(patrolReport(state,['Captain '+captain,stars].filter(Boolean).join(' · ')));
 // Elm draws on the next animation frame; this opens the dialog after that draw, on this report.
 requestAnimationFrame(()=>$('result-dialog').showModal());
}

// The animation loop reads current page values through getters, including while
// a worker step is held. It owns frame timing and the optional test clock.
const loop=pageLoop({
 get state(){return state;},get patrolStarted(){return patrolStarted;},get scene(){return scene;},get replay(){return replay;},get paused(){return paused;},get rate(){return rate;},get view(){return view;},get keys(){return keys;},get recorder(){return recorder;},get orbit(){return orbit;},get zoom(){return zoom;},get instrument(){return instrument;},get resultShown(){return resultShown;},
 get follow(){return follow;},set follow(next){follow=next;},get lossSoundPlayed(){return lossSoundPlayed;},set lossSoundPlayed(next){lossSoundPlayed=next;},
 sound,nodes:{briefing:$('briefing'),viewport:vp,world:$('world'),'scope-overlay':$('scope-overlay'),tactical:$('tactical'),hydrophones:$('hydrophones'),'hydrophone-trace':$('hydrophone-trace'),'mini-sonar':$('mini-sonar')},
 context,setRate,currentPaper,stepNotices,stepFailed,exitReplay,beginReplay,showResult,updateUI,canvasScene,captureEvidence,persist,orbitMinimum,
});
if(testClockAllowed(location.search))window.quietDepthsTestClock=loop.testClock;

function stepFailed(error:unknown){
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

function openDrawer(next:string){mobileFooter.ports.mobileDrawerRequest.send(next);}
function renderSound(){
 const last=audioStatus?.last;
 const status=audioStatus?{context:audioStatus.context,engines:audioStatus.engines,effects:audioStatus.effects,
  last:last?{kind:last.type??null,delay:last.delay,gain:last.gain,cutoff:last.cutoff,
   currentGain:last.currentGain??null,currentCutoff:last.currentCutoff??null}:null}:null;
 soundToggle.ports.soundReading.send({on:sound.on,status});
}

function responsiveTools(){
 const presets=$('speed-presets'),speedHost=$(compactLayout.matches?'speed-sheet-presets':'speed-helm-presets');
 if(presets.parentElement!==speedHost)speedHost.appendChild(presets);
 const host=compactLayout.matches?$('station-actions'):$('viewport');
 for(const id of ['scope-tools','scope-alignment','chart-tools','drone-tools','gun-tools','zoom-tools'])if($(id).parentElement!==host)host.appendChild($(id));
}

function initializeExtras(){
 renderSound();responsiveTools();window.addEventListener('resize',()=>{held.clear();pointer.cancelDrag();responsiveTools();updateUI();});
 all('[data-close-drawer]').forEach(b=>b.onclick=closeDrawer);all('[data-order]').forEach(b=>b.onclick=()=>openOrder(b.dataset.order));
 for(let i=0;i<36;i++){const bubble=document.createElement('i');bubble.style.setProperty('--x',((i*61.803)%100)+'%');bubble.style.setProperty('--size',(7+i%8*4)+'px');bubble.style.setProperty('--duration',(5+i%7*.7)+'s');bubble.style.setProperty('--delay',(-i%13*.47)+'s');$('loss-bubbles').appendChild(bubble);}
}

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
 visualAircraft,gunOrders,get gunHandled(){return gunHandled;},
 boatOrders,sendFooter,sendStatus,
 commandControls,sendTime,compactLayout,
 selectedProfiles,sonarCommands,get sonarRange(){return sonarRange;},
 currentPaper,rovOrders,get orderAxis(){return orderAxis;},
 get orderSheetHandled(){return orderSheetHandled;},get reconPlacement(){return reconPlacement;},reconRequest,
 get galleryKey(){return galleryKey;},set galleryKey(next){galleryKey=next;},get lossStartedAt(){return lossStartedAt;},headingAxis,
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

initializeExtras();
openBriefing();
resumeImportedBackup();
