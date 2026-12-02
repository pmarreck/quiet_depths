// The page's panel updates, with Elm-derived messages and live page inputs.
import type {PagePatrol} from './page-patrol.ts';
import type {World} from './patrol-world.ts';
import type {ElmRegistry,HelmAxis_Reading,HelmReadout_Helm,StatusLines_Reading} from './elm-ports.ts';
import type {shortcutSettings} from './page-keys.ts';
import type {OceanScene} from './scene.ts';
import type {Environment} from './environment-readings.ts';
import type {ImagerPaper} from './sonar-imager.ts';
import type {Profile} from './sonar-transmitters.ts';
import type {SoundSystem} from './audio.ts';
import {transmissionNotice} from './sonar-transmitters.ts';
import {propulsion,throttlePercent} from './power-plant.ts';
import {seriousRepairs} from './red-alert.ts';
import {threats} from './torpedo-watch.ts';
import {DRONE_PARTS,SYSTEM_KEYS,SYSTEM_NAMES,equipmentOutput} from './equipment.ts';
import {lensFilter} from './instrument-damage.ts';
import {depthLimit,pressureLevel} from './pressure.ts';
import {bearing,distance,separation} from './mechanics.ts';
import {MISSIONS} from './missions.ts';
import {getSoundings} from './soundings-reading.ts';
import {objectiveState} from './mission-panel.ts';
import {environmentAt,scopeWashed} from './environment.ts';
import {stationLamp} from './convoy-watch.ts';
import {copyPercent} from './signal-lamp.ts';
import {wrapHeading,scopeBearing,canIssue,feedActive,helmFor} from './controls.ts';
import {droneStatus} from './vehicle-status.ts';
import {reconStatus} from './recon.ts';
import {firingBearing} from './combat.ts';
import {patrolNotices,SONAR_RANGES} from './ui.ts';
import {photoArchive,photoInput} from './photos.ts';
import {contactPanelInput} from './contact-readings.ts';
import {lossPresentation} from './loss.ts';
import {electricalStatus,readingsOf} from './worker-readings.ts';
type PanelWorld=PagePatrol;
type View<N extends keyof ElmRegistry>=ReturnType<ElmRegistry[N]['init']>;
type Command={enabled():boolean};
type AxisPort={send(reading:Omit<HelmAxis_Reading,'handled'>):void};
type Instrument='bearings'|'scribbler'|'painter';
export interface PanelPage {
 readonly state:PanelWorld;readonly patrolStarted:boolean;readonly replay:object|null;readonly view:string;readonly paused:boolean;
 status:StatusLines_Reading;readonly shortcuts:ReturnType<typeof shortcutSettings>;context():Parameters<typeof canIssue>[1];
 readonly operationOrders:Record<'start-rescue'|'approach'|'hold',Command>;readonly propulsionOrders:Record<'engine'|'silent'|'dieselMode',Command>;
 engineHint:string;readonly dieselModeOptions:{value:string;label:string}[];pilotEnabled():boolean;readonly follow:{follow:number|null};
 readonly scene:Pick<OceanScene,'clear'|'boltVisible'>|null;readonly zoom:number;readonly periscopeOrders:Record<'center'|'mast'|'photo'|'zoomIn'|'zoomOut',Command>;
 readonly gunToolOrders:Record<'aim',Command>;readonly keys:Set<string>;readonly sound:Pick<SoundSystem,'on'>;readonly rate:number;
 readonly chartOrders:Record<'clear'|'home'|'recon',Command>;readonly chart:{x:number;y:number;zoom:number;follow:boolean;reconArea:{x:number;y:number;size:number}|null};
 readonly instrument:Instrument;readonly pingCommand:Command;readonly selected:string|null;readonly contactsHandled:number;
 readonly torpedoOrders:Record<'fire'|'run',Command>;readonly torpedoHandled:number;gunTarget:string;visualAircraft():World['aircraft'];
 readonly gunOrders:Record<'open'|'decoy',Command>;readonly gunHandled:number;readonly boatOrders:Record<'engine'|'silent'|'stop'|'decoy'|'repair'|'dieselMode',Command>;
 sendFooter():void;sendStatus():void;readonly commandControls:{el:HTMLButtonElement|HTMLInputElement|HTMLSelectElement;enabled():boolean}[];sendTime():void;
 readonly compactLayout:{matches:boolean};readonly selectedProfiles:Partial<Record<Instrument,Profile>>;readonly sonarCommands:{transmit:{enabled():unknown};ping:Command};readonly sonarRange:number;
 currentPaper():Pick<ImagerPaper,'browsing'>;readonly rovOrders:Record<'deploy'|'recall'|'photo',Command>;
 readonly orderAxis:'heading'|'depth'|'speed'|null;readonly orderSheetHandled:number;readonly reconPlacement:boolean;readonly reconRequest:Command;galleryKey:string;readonly lossStartedAt:number;
 readonly headingAxis:AxisPort;readonly depthAxis:AxisPort;readonly speedAxis:AxisPort;
 readonly orbitViews:View<'OrbitTools'>[];readonly periscopeTools:View<'PeriscopeTools'>[];readonly rovTools:View<'RovTools'>[];
 readonly statusTicker:View<'StatusTicker'>;
 readonly captainsLog:View<'CaptainsLog'>;
 readonly missionBlock:View<'MissionBlock'>;
 readonly operationCard:View<'OperationCard'>;
 readonly pressureWarning:View<'PressureWarning'>;
 readonly boatCondition:View<'BoatCondition'>;
 readonly droneBay:View<'DroneBay'>;
 readonly compass:View<'HelmCompass'>;
 readonly helmCaption:View<'HelmCaption'>;
 readonly propulsionPanel:View<'HelmPropulsion'>;
 readonly gunTools:View<'GunTools'>;
 readonly redBeacon:View<'RedBeacon'>;
 readonly chartTools:View<'ChartTools'>;
 readonly watchStrip:View<'WatchStrip'>;
 readonly stationNav:View<'StationNav'>;
 readonly stationStrip:View<'StationStrip'>;
 readonly soundingsStrip:View<'Soundings'>;
 readonly pingView:View<'PingButton'>;
 readonly contactsPanel:View<'ContactsPanel'>;
 readonly torpedoControl:View<'TorpedoControl'>;
 readonly gunControl:View<'GunControl'>;
 readonly mobileBoat:View<'MobileBoatActions'>;
 readonly resourcePanel:View<'ResourcePanel'>;
 readonly footerStatus:View<'FooterStatus'>;
 readonly viewHeader:View<'ViewHeader'>;
 readonly viewHints:View<'ViewHints'>;
 readonly sonarTools:View<'SonarTools'>;
 readonly mobileVitals:View<'MobileVitals'>;
 readonly mobileHelm:View<'MobileHelm'>;
 readonly orderSheet:View<'OrderSheet'>;
 readonly reconView:View<'ReconPanel'>;
 readonly galleryView:View<'PhotoGallery'>;
}
export function pagePanels(page:PanelPage){
 const $=(id:string)=>{const el=document.getElementById(id);if(!el)throw new Error('Missing page element: '+id);return el;};
 const query=(selector:string)=>{const el=document.querySelector<HTMLElement>(selector);if(!el)throw new Error('Missing page element: '+selector);return el;};
function updateTicker(notices:ReturnType<typeof patrolNotices>){page.statusTicker.ports.tickerReading.send(notices.map(n=>({id:n.id,text:n.text,critical:!!n.critical})));}
let lastLogHead:World['events'][number]|undefined|null=null,lastLogCount=-1,logSequence=0;
const logKeys=new WeakMap<object,number>();
const logKey=(event:object)=>{const prior=logKeys.get(event);if(prior!==undefined)return prior;const key=++logSequence;logKeys.set(event,key);return key;};
function updatePatrolLog(events:World['events']){
 if(events[0]===lastLogHead&&events.length===lastLogCount)return;
 lastLogHead=events[0];lastLogCount=events.length;
 // A reader at the top stays there as entries arrive. Elm draws on the next
 // animation frame; this callback is queued after that draw, before paint.
 const atTop=$('log').scrollTop===0;
 page.captainsLog.ports.logReading.send(events.map(e=>({key:String(logKey(e)),kind:String(e.kind),seconds:e.t,text:String(e.text??'')})));
 if(atTop)requestAnimationFrame(()=>{$('log').scrollTop=0;});
}
function updateUI(){
 if(!page.patrolStarted||page.replay)return;
 const s=page.state,env=environmentAt(s),m=MISSIONS.find(m=>m.id===s.mission),extract=s.phase==='extract',objective=objectiveState(s);
 const {plantDisplay,viewMessages,watch,equipment,drone:droneFacts,tubes,combat}=readingsOf(s);
 const power=electricalStatus(s),blackout=power.blackout;
 document.body.classList.toggle('blackout',blackout);
 $('emergency-controls').hidden=!blackout||s.status!=='patrol';
 $('repair-electrical').hidden=!power.repairable;
 for(const id of ['blow-ballast','start-emergency-diesel','repair-electrical'])$(id).toggleAttribute('disabled',!canIssue(s,page.context()));
 if(!m)throw new Error('The patrol has no mission in the catalog');
 page.status.pause={paused:page.paused,key:page.shortcuts.label('Escape')};
 page.missionBlock.ports.missionReading.send({mission:s.mission,missionType:m.type,missionName:m.name,short:m.short,extracting:extract,
  convoy:!!s.convoy,objectiveLabel:objective.label,objectiveText:objective.text,objectiveProgress:objective.progress,
  distance:distance(s,s.home),bearing:bearing(s,s.home)});
 {const able=(enabled:()=>boolean)=>canIssue(s,page.context())&&enabled();
  page.operationCard.ports.operationReading.send({mission:s.mission,operation:s.operation?{completed:!!s.operation.completed,active:!!s.operation.active}:null,
   site:s.site?{distance:distance(s,s.site),hull:s.site.hull}:null,located:s.search?.located??null,advice:objective.advice,
   startEnabled:able(page.operationOrders['start-rescue'].enabled),
   approachEnabled:able(page.operationOrders.approach.enabled),holdEnabled:able(page.operationOrders.hold.enabled)});}
 const limit=depthLimit(s),pressure=pressureLevel(s);
 page.pressureWarning.ports.pressureReading.send({shown:page.view==='orbit'&&!!pressure&&s.status==='patrol',critical:pressure===2,text:(pressure===2?'CRITICAL · IMPLOSION RISK':'PRESSURE ALARM')+' · Rise above '+limit+' m'});
 query('.top-coords b').textContent=String(s.patrol.seed);
 page.boatCondition.ports.boatReading.send({hull:Number(s.hull),hullLabel:equipment.hullLabel,limit,outerHull:Number(s.outerHull),
  flood:Number(s.flood),water:Number(s.water),fuelFire:!!s.fuelFire,fuelLeak:!!s.fuelLeak,repair:Number(s.repair),
  systemConditions:Object.values(s.systems).map(Number),
  subsystems:SYSTEM_KEYS.map(key=>({name:SYSTEM_NAMES[key],condition:Number(s.systems[key]),label:equipment.systemLabels[key]})),
  ballast:Number(s.ballast),vertical:s.verticalSpeed,rpm:Number(s.propRpm),cavitation:Number(s.cavitation),repairEnabled:canIssue(s,page.context())});
 updatePatrolLog(s.events);
 const droneDistance=separation(s,s.drone);
 page.droneBay.ports.droneBayReading.send({mode:s.drone.mode,charge:s.drone.battery,
  parts:DRONE_PARTS.map(name=>({name,label:equipment.droneLabels[name]})),lostReason:s.drone.lostReason??'',
  deployReason:droneFacts.deployReason,link:droneDistance,buoyancy:s.drone.buoyancy});
 const plant=propulsion(s);
 const powerStatus=plantDisplay.status;page.status.engine=powerStatus;
 page.status.resources={fuel:s.fuel,fuelTank:s.systems.fuelTank,battery:s.battery,batteryBank:s.systems.batteryBank,oxygen:s.oxygen,ahead:plantDisplay.availableSpeed};

 const drone=page.view==='drone',v=helmFor(s,page.view);
 page.status.helm={heading:s.heading,targetHeading:s.targetHeading,depth:s.depth,targetDepth:s.targetDepth,speed:s.speed,throttle:throttlePercent(s.targetSpeed)};
 {const reading={orbitAllowed:s.difficulty.orbitCamera,torpedoCamAllowed:s.difficulty.torpedoCam,sceneAvailable:!!page.scene,
    inOrbit:page.view==='orbit',paused:page.paused,follow:page.follow.follow,shots:s.projectiles,
    toggleKey:page.shortcuts.label('KeyV'),transmission:transmissionNotice(s)};
  for(const tools of page.orbitViews)tools.ports.orbitReading.send(reading);}
 page.compass.ports.compassReading.send({heading:v.heading,requested:v.targetHeading});
 page.helmCaption.ports.helmCaptionReading.send({drone,mode:drone?String(s.drone.mode):''});
 {const reading={helm:v,drone,noise:s.noise,enabled:canIssue(s,page.context())&&page.pilotEnabled()};
  page.headingAxis.send(reading);page.depthAxis.send(reading);page.speedAxis.send(reading);}
 page.engineHint=drone?'Sub holds its own helm orders.':powerStatus+' · '+(s.silent?Math.min(3,plant.ahead):plant.ahead).toFixed(1)+' kn available'+(s.depth>14&&s.engine==='diesel'?' · Rise to 14 m or select electric.':'');
 {const able=(enabled:()=>boolean)=>canIssue(s,page.context())&&enabled();
  page.propulsionPanel.ports.propulsionReading.send({engine:s.engine,silent:s.silent,dieselMode:s.dieselMode,modes:page.dieselModeOptions,routing:s.engine==='diesel'&&!drone,hint:page.engineHint,
   electricEnabled:able(page.propulsionOrders.engine.enabled),dieselEnabled:able(page.propulsionOrders.engine.enabled),silentEnabled:able(page.propulsionOrders.silent.enabled),routingEnabled:able(page.propulsionOrders.dieselMode.enabled)});}
 const active=feedActive(s,page.view),tower=page.view==='tower',gun=page.view==='gun',absLook=drone?s.drone.heading:gun?wrapHeading(s.heading+s.gun.angle):tower?wrapHeading(s.heading+s.towerAngle):scopeBearing(s),optical=page.view==='scope'||drone||tower||gun;
 page.stationNav.ports.stationNavReading.send({scopeAvailable:s.systems.periscope!==0,rovAvailable:s.difficulty.drone,rovLost:s.drone.mode==='lost'});
 const world=$('world');if(!active&&world.dataset.online!=='false')page.scene?.clear();world.dataset.online=String(active);world.style.display=active?'block':'none';world.setAttribute('aria-hidden',String(!active));world.style.opacity='1';
 const lensHealth=page.view==='scope'?s.systems.periscope:drone?s.drone.camera:100;
 world.style.filter=active?lensFilter(lensHealth):'';
 $('lens-water').style.opacity=active&&page.view==='scope'?String(1-lensHealth/100):'0';
 $('tactical').style.display=page.view==='sonar'||page.view==='chart'?'block':'none';$('scope-overlay').style.display=(page.view==='scope'||gun)&&active?'block':'none';$('scope-overlay').style.opacity='1';
 page.status.message={view:page.view,shown:optical&&!active,mastKey:page.shortcuts.label('KeyP'),messages:viewMessages};
 {const able=(command:Command)=>canIssue(s,page.context())&&command.enabled();
  const reading={view:page.view,active,alignEnabled:able(page.periscopeOrders.center),
   mast:{raised:!!s.scope,key:page.shortcuts.label('KeyP'),enabled:able(page.periscopeOrders.mast),photoKey:page.shortcuts.label('KeyF'),photoEnabled:able(page.periscopeOrders.photo)},
   zoom:{factor:page.zoom,inEnabled:able(page.periscopeOrders.zoomIn),outEnabled:able(page.periscopeOrders.zoomOut)}};
  for(const tools of page.periscopeTools)tools.ports.periscopeReading.send(reading);}
 {const issue=canIssue(s,page.context());
  page.gunTools.ports.gunToolsReading.send({gun,active,fireKey:page.shortcuts.label('KeyJ'),canIssue:issue,held:page.keys.has('KeyJ'),
   aimEnabled:issue&&page.gunToolOrders.aim.enabled(),ammo:s.gun.ammo,elevation:s.gun.elevation,output:equipmentOutput(s,'deckgun')});}
 const batteryAlert=power.critical,alertOn=!blackout&&(batteryAlert||s.pressureAlarm>0||seriousRepairs(s)||threats(s).length>0);
 page.redBeacon.ports.beaconReading.send({lit:alertOn,label:batteryAlert?'Red alert · Critical battery':alertOn?'Red alert':'Red alert off'});
 updateTicker(blackout?[]:patrolNotices(s,optical&&active,page.sound.on,page.view,page.rate,page.paused));
 $('hydrophones').hidden=blackout||page.view!=='sonar'||page.instrument!=='bearings'||!equipmentOutput(s,'sonar');
 {const able=(command:Command)=>canIssue(s,page.context())&&command.enabled();
  page.chartTools.ports.chartToolsReading.send({view:page.view,mission:s.mission,extracting:extract,convoy:!!s.convoy,
   clearEnabled:able(page.chartOrders.clear),homeEnabled:able(page.chartOrders.home),recon:!!s.difficulty.satellite,reconEnabled:able(page.chartOrders.recon)});}
 page.watchStrip.ports.watchReading.send({date:env.date,hour:env.hour,patrolSeconds:s.time,depthLimit:limit});
 page.stationStrip.ports.stationReading.send({bottomed:!!s.bottomed,depth:Number(s.depth),silent:!!s.silent,
  phase:env.phase,weather:env.weather,seaState:env.seaState,date:env.date,hour:env.hour});
 $('viewport').dataset.weather=env.weatherId;$('viewport').dataset.dayPhase=env.phase;$('viewport').dataset.lightningActive=String(env.flash>.1);$('viewport').dataset.simSeconds=s.time.toFixed(2);
 $('viewport').dataset.lastLightning=String(s.lightning.at(-1)?.id||'');$('viewport').dataset.heardThunder=String(s.acoustics.filter(a=>a.type==='thunder'&&a.heard).length);
 $('viewport').dataset.visibleBolt=String(!!page.scene?.boltVisible);
 const droneSounding=page.view==='drone'&&['remote','return'].includes(s.drone.mode),seabed=getSoundings(s,droneSounding);
 page.soundingsStrip.ports.soundingsReading.send({drone:droneSounding,belowKeel:seabed.belowKeel,waterDepth:seabed.waterDepth,wind:env.wind});
 page.pingView.ports.pingReading.send({cooldown:s.pingCooldown,key:page.shortcuts.label('KeyG'),enabled:canIssue(s,page.context())&&page.pingCommand.enabled()});
 page.contactsPanel.ports.contactsReading.send(contactPanelInput(s,page.selected,page.contactsHandled));

 {const able=(enabled:()=>boolean)=>canIssue(s,page.context())&&enabled(),target=s.contacts.find(c=>c.id===page.selected);
  page.torpedoControl.ports.torpedoReading.send({torps:s.torps,portRemaining:tubes.port,starboardRemaining:tubes.starboard,
   tubesOffline:!equipmentOutput(s,'tubes'),runSetting:Number(s.runSetting),
   target:target?{side:String(target.side??''),probableSide:String(target.probableSide??''),identified:!!target.identified,military:!!target.military,bearing:firingBearing(s,target)}:null,
   shots:s.projectiles.map(p=>({owner:p.owner??'',age:p.age,locked:!!p.lock,heading:p.heading})),armingTime:combat.armingTime,
   fireEnabled:able(page.torpedoOrders.fire.enabled),runEnabled:able(page.torpedoOrders.run.enabled),handled:page.torpedoHandled});}
 {const able=(enabled:()=>boolean)=>canIssue(s,page.context())&&enabled(),options=[{id:'',label:'MANUAL AIM'},...s.contacts.filter(c=>c.identified&&c.side!=='friendly'&&c.age<10&&c.range&&c.kind!=='sub').map(c=>({id:c.id,label:`${c.name} · ${(c.range/1000).toFixed(1)} KM`})),...page.visualAircraft().map(p=>({id:p.id,label:`${p.name} · ${Math.round(p.altitude)} M ALT`}))];  // The chosen target, else the selected contact, while it is in sight; manual aim otherwise.
  const wanted=page.gunTarget||page.selected||'';page.gunTarget=options.some(o=>o.id===wanted)?wanted:'';
  page.gunControl.ports.gunReading.send({ammo:String(s.gun.ammo),decoys:s.decoys+' LEFT',targets:options,target:page.gunTarget,openEnabled:able(page.gunOrders.open.enabled),decoyEnabled:able(page.gunOrders.decoy.enabled),handled:page.gunHandled});}
 {const able=(command:Command)=>canIssue(s,page.context())&&command.enabled();
  page.mobileBoat.ports.subActionsReading.send({engine:s.engine,silent:s.silent,dieselMode:s.dieselMode,dieselModes:page.dieselModeOptions,
   enabled:{engine:able(page.boatOrders.engine),silent:able(page.boatOrders.silent),stop:able(page.boatOrders.stop),decoy:able(page.boatOrders.decoy),repair:able(page.boatOrders.repair),diesel:able(page.boatOrders.dieselMode)}});}
 page.sendFooter();
 page.resourcePanel.ports.resourceReading.send({battery:Number(s.battery),oxygen:Number(s.oxygen),fuel:Number(s.fuel),
  batteryBank:Number(s.systems.batteryBank),fuelTank:Number(s.systems.fuelTank)});
 page.footerStatus.ports.footerReading.send({show:!!s.difficulty.showSuspicion,alert:Number(s.alert),suspicion:watch.suspicion,noise:Number(s.noise),
  belowKeel:getSoundings(s).belowKeel});
 $('damage-flash').style.opacity=s.shock?String(s.shock*.2):'0';$('cracks').classList.toggle('hidden',!(drone?active&&s.drone.camera<65:page.view==='scope'&&active&&s.systems.periscope<=45));
 const viewContext={view:page.view,active,chartZoom:page.chart.zoom,archived:photoArchive(s).length};
 const message=active&&(page.view==='scope'||tower)?stationLamp(s):null;
 let telegram=null;
 if(message){
  const sender=s.ships.find(ship=>ship.id===message.estimate.sender);
  if(!sender)throw new Error('The selected lamp sender is absent');
  telegram={sender:sender.name,number:message.estimate.number,copied:copyPercent(s)};
 }
 page.viewHeader.ports.headerReading.send({...viewContext,paused:page.paused,zoom:page.zoom,look:absLook,chartFollow:page.chart.follow,
  gunAmmo:s.gun.ammo,gunElevation:s.gun.elevation,droneMode:s.drone.mode,droneBattery:s.drone.battery,lensAwash:scopeWashed(s),
  scopeAngle:s.scopeAngle,scopeBearing:scopeBearing(s),scopeTurning:s.scopeSteerBearing!==null,heading:s.heading,telegram});
 page.viewHints.ports.hintsReading.send({...viewContext,instrument:page.instrument,opticalRange:env.opticalRange,
  droneHeading:s.drone.heading,droneSpeed:s.drone.speed,droneDepth:s.drone.depth});
 updateExtras(s,env,v,droneDistance);page.sendStatus();
 $('viewport').dataset.paused=String(page.paused);$('viewport').dataset.station=page.view;
 for(const {el,enabled} of page.commandControls)el.disabled=!canIssue(s,page.context())||!enabled();
 page.sendTime();
}

function updateExtras(s:PanelWorld,env:Environment,v:HelmReadout_Helm,droneDistance:number){
 document.body.dataset.station=page.view;
 const compact=page.compactLayout.matches,ds=droneStatus(s),rov=page.view==='drone',below=getSoundings(s,rov&&ds.deployed).belowKeel;
 const rovTouch=rov&&compact&&!!page.scene;
 document.body.classList.toggle('rov-touch-helm',rovTouch);
 const presets=$('speed-presets');if(!(presets instanceof HTMLFieldSetElement))throw new Error('Speed presets require a fieldset');presets.disabled=!page.pilotEnabled()||!canIssue(s,page.context());
 const imaging=page.view==='sonar'&&page.instrument!=='bearings';
 if(imaging&&page.instrument==='scribbler')$('tactical').setAttribute('aria-describedby','scribbler-key');
 else $('tactical').removeAttribute('aria-describedby');
 $('viewport').dataset.imaging=String(imaging);
 page.sonarTools.ports.sonarToolsReading.send({view:page.view,instrument:page.instrument,profile:page.selectedProfiles[page.instrument]??'survey',
  scans:{scribbler:!!s.imagers.scribbler,painter:!!s.imagers.painter},transmitEnabled:canIssue(s,page.context())&&!!page.sonarCommands.transmit.enabled(),
  pingEnabled:canIssue(s,page.context())&&page.sonarCommands.ping.enabled(),browsing:page.instrument==='scribbler'&&imaging&&page.currentPaper().browsing,
  cooldown:s.pingCooldown,ranges:SONAR_RANGES,range:page.sonarRange});
 page.mobileVitals.ports.vitalsReading.send({rov,below,hull:s.hull,battery:s.battery,oxygen:s.oxygen,droneHull:s.drone.hull,droneBattery:s.drone.battery,
  link:ds.distance,suspicion:s.difficulty.showSuspicion?{label:readingsOf(s).watch.suspicion,score:s.alert}:null});
 {const able=(command:Command)=>canIssue(s,page.context())&&command.enabled();
  const reading={mission:s.mission,rov,compact,rovTouch,active:rov&&feedActive(s,'drone'),deployed:ds.deployed,outrunning:ds.outrunning,
   warning:ds.warning,distance:ds.distance,instrumentDistance:droneDistance,drone:s.drone,
   controls:{deployEnabled:able(page.rovOrders.deploy),recallEnabled:able(page.rovOrders.recall),photoEnabled:able(page.rovOrders.photo),
    photoKey:page.shortcuts.label('KeyF'),keyHint:rov?page.shortcuts.rovKeyHint():'',inverted:page.shortcuts.inverted()}};
  for(const tools of page.rovTools)tools.ports.rovReading.send(reading);}
 page.mobileHelm.ports.helmReading.send({vehicle:v,rov,rovTouch,engineHint:page.engineHint,enabled:canIssue(s,page.context())&&page.pilotEnabled(),held:[...page.keys]});
 page.orderSheet.ports.orderSheetReading.send({axis:page.orderAxis,helm:v,drone:rov,enabled:canIssue(s,page.context())&&page.pilotEnabled(),handled:page.orderSheetHandled});
 page.reconView.ports.reconReading.send({satellite:!!s.difficulty.satellite,placing:page.reconPlacement,areaChosen:!!page.chart.reconArea,
  requestEnabled:canIssue(s,page.context())&&page.reconRequest.enabled(),status:reconStatus(s)});
 {const archive=photoArchive(s),key=archive.map(p=>p.id).join(',')+'|'+(page.view==='photos');if(key!==page.galleryKey){page.galleryKey=key;page.galleryView.ports.galleryReading.send({shown:page.view==='photos',photos:archive.map(photoInput)});}}
 if(page.view==='photos')$('scope-overlay').style.display='none';
 if(s.status==='lost'){const e=lossPresentation(s,(performance.now()-page.lossStartedAt)/1000,page.view);$('loss-layer').classList.toggle('hidden',!e.active);}
}
 return {update:updateUI};
}
