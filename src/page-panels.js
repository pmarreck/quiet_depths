// The page's panel updates, with Elm-derived messages and live page inputs.
import {DRONE_PARTS,SYSTEM_KEYS,SYSTEM_NAMES} from './page-catalog.js';
import {renderMath} from './render-math-elm.js';
import {bearing,distance,separation} from './mechanics.js';
import {environmentAt,scopeWashed} from './environment.js';
import {wrapHeading,scopeBearing,canIssue,feedActive,helmFor} from './controls.js';
import {firingBearing} from './combat.js';
import {noticeInput,SONAR_RANGES} from './ui.js';
import {photoArchive,photoInput} from './photos.js';
import {contactAffiliation,sonarContact} from './contact-display-cache.js';
import {copyPercent,depthLimit,droneStatus,electricalStatus,equipmentOutput,getSoundings,matchingBearing,objectiveState,pressureLevel,propulsion,readingsOf,reconStatus,stationLamp,transmissionNotice} from './worker-readings.js';
/** @typedef {import('./page-patrol.js').PagePatrol} PanelWorld */
/** @typedef {object} ElmRegistry */
/**
 * @template {keyof ElmRegistry} N
 * @typedef {ReturnType<ElmRegistry[N]['init']>} View
 */
/** @typedef {{enabled(): boolean}} Command */
/** @typedef {{send(reading: Omit<object, 'handled'>): void}} AxisPort */
/** @typedef {'bearings'|'scribbler'|'painter'} Instrument */
/** @typedef {object} PatrolEvents */

/**
 * @param {object} s
 * @param {string|null} selected
 * @param {number} handled
 * @returns {object}
 */
export function contactPanelInput(s,selected,handled){
 const plotted=new Set(s.contacts.map(contact=>contact.id));
 const visual=readingsOf(s).gunTargets.filter(target=>!plotted.has(target.id));
 return {
  time:s.time,heading:s.heading,lampContact:matchingBearing(s)??null,selected,handled,
  contacts:[...s.contacts.map(contact=>({
   id:contact.id,label:contact.label,name:contact.name??null,kind:contact.kind??'',identified:!!contact.identified,
   fix:contact.fix?{source:contact.fix.source??'',time:contact.fix.time}:null,
   affiliation:contactAffiliation(s,contact),...sonarContact(s,contact),
  })),...visual.map(target=>({
   id:target.id,label:target.aircraft?'AIR':'VIS',name:target.name,kind:target.aircraft?'aircraft':'surface',identified:true,
   fix:null,affiliation:target.aircraft?'AIRCRAFT':'VISUAL',bearing:target.bearing,range:target.range,
  }))],
  tracks:s.torpedoTracks.map(track=>({
   id:track.id,distance:distance(s,track),depth:track.depth,speed:track.speed,course:track.course,heardAt:track.time,
  })),
 };
}

/**
 * @typedef {Readonly<{
 *   state: PanelWorld, patrolStarted: boolean, replay: object|null, view: string, paused: boolean,
 *   shortcuts: import('./page-keys.js').ShortcutSettings,
 *   operationOrders: Record<'start-rescue'|'approach'|'hold', Command>,
 *   propulsionOrders: Record<'engine'|'silent'|'dieselMode', Command>,
 *   dieselModeOptions: {value:string,label:string}[],
 *   follow: {follow:number|null},
 *   scene: Pick<import('./scene.js').OceanScene,'clear'|'boltVisible'>|null,
 *   zoom: number,
 *   periscopeOrders: Record<'center'|'mast'|'photo'|'zoomIn'|'zoomOut',Command>,
 *   gunToolOrders: Record<'aim',Command>,
 *   keys: Set<string>,
 *   sound: Pick<import('./audio.js').SoundSystem,'on'>,
 *   rate: number,
 *   chartOrders: Record<'clear'|'home'|'recon',Command>,
 *   chart: {x:number,y:number,zoom:number,follow:boolean,reconArea:{x:number,y:number,size:number}|null},
 *   instrument: Instrument,
 *   pingCommand: Command,
 *   selected: string|null,
 *   contactsHandled: number,
 *   torpedoOrders: Record<'fire'|'run',Command>,
 *   torpedoHandled: number,
 *   gunOrders: Record<'open'|'decoy',Command>,
 *   gunHandled: number,
 *   boatOrders: Record<'engine'|'silent'|'stop'|'decoy'|'repair'|'dieselMode',Command>,
 *   commandControls: {el:HTMLButtonElement|HTMLInputElement|HTMLSelectElement,enabled():boolean}[],
 *   compactLayout: {matches:boolean},
 *   selectedProfiles: Partial<Record<Instrument,import('./sonar-imager.js').Profile>>,
 *   sonarCommands: {transmit:{enabled():unknown},ping:Command},
 *   sonarRange: number,
 *   rovOrders: Record<'deploy'|'recall'|'photo',Command>,
 *   orderAxis: 'heading'|'depth'|'speed'|null,
 *   orderSheetHandled: number,
 *   reconPlacement: boolean,
 *   reconRequest: Command,
 *   headingAxis: AxisPort, depthAxis: AxisPort, speedAxis: AxisPort,
 *   orbitViews: View<'OrbitTools'>[], periscopeTools: View<'PeriscopeTools'>[], rovTools: View<'RovTools'>[],
 *   statusTicker: View<'StatusTicker'>,
 *   captainsLog: View<'CaptainsLog'>,
 *   missionBlock: View<'MissionBlock'>,
 *   operationCard: View<'OperationCard'>,
 *   pressureWarning: View<'PressureWarning'>,
 *   boatCondition: View<'BoatCondition'>,
 *   droneBay: View<'DroneBay'>,
 *   compass: View<'HelmCompass'>,
 *   helmCaption: View<'HelmCaption'>,
 *   propulsionPanel: View<'HelmPropulsion'>,
 *   gunTools: View<'GunTools'>,
 *   redBeacon: View<'RedBeacon'>,
 *   chartTools: View<'ChartTools'>,
 *   watchStrip: View<'WatchStrip'>,
 *   stationNav: View<'StationNav'>,
 *   stationStrip: View<'StationStrip'>,
 *   soundingsStrip: View<'Soundings'>,
 *   pingView: View<'PingButton'>,
 *   contactsPanel: View<'ContactsPanel'>,
 *   torpedoControl: View<'TorpedoControl'>,
 *   gunControl: View<'GunControl'>,
 *   mobileBoat: View<'MobileBoatActions'>,
 *   resourcePanel: View<'ResourcePanel'>,
 *   footerStatus: View<'FooterStatus'>,
 *   viewHeader: View<'ViewHeader'>,
 *   viewHints: View<'ViewHints'>,
 *   sonarTools: View<'SonarTools'>,
 *   mobileVitals: View<'MobileVitals'>,
 *   mobileHelm: View<'MobileHelm'>,
 *   orderSheet: View<'OrderSheet'>,
 *   reconView: View<'ReconPanel'>,
 *   galleryView: View<'PhotoGallery'>,
 * }> & {
 *   status: object,
 *   engineHint: string,
 *   gunTarget: string,
 *   galleryKey: string,
 *   context(): Parameters<typeof canIssue>[1],
 *   pilotEnabled(): boolean,
 *   sendFooter(): void,
 *   sendStatus(): void,
 *   sendTime(): void,
 *   currentPaper(): Pick<import('./sonar-imager.js').ImagerPaper,'browsing'>,
 *   readLossStatus(status: string): void,
 * }} PanelPage
 */

/** @param {PanelPage} page */
export function pagePanels(page){
 /** @param {string} id */
 const $=id=>{const el=document.getElementById(id);if(!el)throw new Error('Missing page element: '+id);return el;};
 /** @param {string} selector */
 const query=selector=>{const el=document.querySelector(selector);if(!el)throw new Error('Missing page element: '+selector);return el;};
/** @type {PatrolEvents[number] | undefined | null} */
let lastLogHead=null;
let lastLogCount=-1,logSequence=0;
/** @type {WeakMap<object,number>} */
const logKeys=new WeakMap();
/** @param {object} event */
const logKey=event=>{const prior=logKeys.get(event);if(prior!==undefined)return prior;const key=++logSequence;logKeys.set(event,key);return key;};
/** @param {PatrolEvents} events */
function updatePatrolLog(events){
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
 const s=page.state,env=environmentAt(s),extract=s.phase==='extract',objective=objectiveState(s);
 const {plantDisplay,viewMessages,watch,equipment,drone:droneFacts,tubes,combat,alert,soundings,gunTargets}=readingsOf(s);
 const power=electricalStatus(s),blackout=power.blackout;
 const active=feedActive(s,page.view);
 const display=renderMath({operation:'panel',kind:'display',view:page.view,instrument:page.instrument,status:s.status,blackout,
  active,scopeHealth:s.systems.periscope,cameraHealth:s.drone.camera,shock:s.shock,sonar:equipmentOutput(s,'sonar')});
 document.body.classList.toggle('blackout',blackout);
 $('emergency-controls').hidden=display.hideEmergency;
 $('repair-electrical').hidden=!power.repairable;
 for(const id of ['blow-ballast','start-emergency-diesel','repair-electrical'])$(id).toggleAttribute('disabled',!canIssue(s,page.context()));
 page.status.pause={paused:page.paused,key:page.shortcuts.label('Escape')};
 page.missionBlock.ports.missionReading.send({mission:s.mission,extracting:extract,
  convoy:!!s.convoy,objectiveLabel:objective.label,objectiveText:objective.text,objectiveProgress:objective.progress,
  distance:distance(s,s.home),bearing:bearing(s,s.home)});
 {const able=enabled=>canIssue(s,page.context())&&enabled();
  page.operationCard.ports.operationReading.send({mission:s.mission,operation:s.operation?{completed:!!s.operation.completed,active:!!s.operation.active}:null,
   site:s.site?{distance:distance(s,s.site),hull:s.site.hull}:null,located:s.search?.located??null,advice:objective.advice,
   startEnabled:able(page.operationOrders['start-rescue'].enabled),
   approachEnabled:able(page.operationOrders.approach.enabled),holdEnabled:able(page.operationOrders.hold.enabled)});}
 const limit=depthLimit(s),pressure=pressureLevel(s);
 page.pressureWarning.ports.pressureReading.send({station:page.view,status:s.status,level:pressure,limit});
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
 page.status.helm={heading:s.heading,targetHeading:s.targetHeading,depth:s.depth,targetDepth:s.targetDepth,speed:s.speed,targetSpeed:s.targetSpeed};
 {const reading={orbitAllowed:s.difficulty.orbitCamera,torpedoCamAllowed:s.difficulty.torpedoCam,sceneAvailable:!!page.scene,
    inOrbit:page.view==='orbit',paused:page.paused,follow:page.follow.follow,shots:s.projectiles,
    toggleKey:page.shortcuts.label('KeyV'),transmission:transmissionNotice(s)};
  for(const tools of page.orbitViews)tools.ports.orbitReading.send(reading);}
 page.compass.ports.compassReading.send({heading:v.heading,requested:v.targetHeading});
 page.helmCaption.ports.helmCaptionReading.send({drone,mode:drone?String(s.drone.mode):''});
 {const reading={helm:v,drone,noise:s.noise,enabled:canIssue(s,page.context())&&page.pilotEnabled()};
  page.headingAxis.send(reading);page.depthAxis.send(reading);page.speedAxis.send(reading);}
 page.engineHint=renderMath({operation:'panel',kind:'engineHint',drone,status:powerStatus,silent:!!s.silent,ahead:plant.ahead,engine:s.engine,depth:s.depth});
 {const able=enabled=>canIssue(s,page.context())&&enabled();
  page.propulsionPanel.ports.propulsionReading.send({engine:s.engine,silent:s.silent,dieselMode:s.dieselMode,modes:page.dieselModeOptions,routing:s.engine==='diesel'&&!drone,hint:page.engineHint,
   electricEnabled:able(page.propulsionOrders.engine.enabled),dieselEnabled:able(page.propulsionOrders.engine.enabled),silentEnabled:able(page.propulsionOrders.silent.enabled),routingEnabled:able(page.propulsionOrders.dieselMode.enabled)});}
 const tower=page.view==='tower',gun=page.view==='gun',absLook=drone?s.drone.heading:gun?wrapHeading(s.heading+s.gun.angle):tower?wrapHeading(s.heading+s.towerAngle):scopeBearing(s),optical=display.optical;
 page.stationNav.ports.stationNavReading.send({scopeAvailable:s.systems.periscope!==0,rovAvailable:s.difficulty.drone,rovLost:s.drone.mode==='lost'});
 const world=$('world');if(!active&&world.dataset.online!=='false')page.scene?.clear();world.dataset.online=String(active);world.style.display=display.world;world.setAttribute('aria-hidden',String(!active));world.style.opacity='1';
 world.style.filter=display.filter;
 $('lens-water').style.opacity=String(display.lensWater);
 $('tactical').style.display=display.tactical;$('scope-overlay').style.display=display.scope;$('scope-overlay').style.opacity='1';
 page.status.message={view:page.view,shown:optical&&!active,mastKey:page.shortcuts.label('KeyP'),messages:viewMessages};
 {const able=command=>canIssue(s,page.context())&&command.enabled();
  const reading={view:page.view,active,alignEnabled:able(page.periscopeOrders.center),
   mast:{raised:!!s.scope,key:page.shortcuts.label('KeyP'),enabled:able(page.periscopeOrders.mast),photoKey:page.shortcuts.label('KeyF'),photoEnabled:able(page.periscopeOrders.photo)},
   zoom:{factor:page.zoom,inEnabled:able(page.periscopeOrders.zoomIn),outEnabled:able(page.periscopeOrders.zoomOut)}};
  for(const tools of page.periscopeTools)tools.ports.periscopeReading.send(reading);}
 {const issue=canIssue(s,page.context());
  page.gunTools.ports.gunToolsReading.send({gun,active,fireKey:page.shortcuts.label('KeyJ'),canIssue:issue,held:page.keys.has('KeyJ'),
   aimEnabled:issue&&page.gunToolOrders.aim.enabled(),ammo:s.gun.ammo,elevation:s.gun.elevation,output:equipmentOutput(s,'deckgun')});}
 page.redBeacon.ports.beaconReading.send({blackout,criticalBattery:power.critical,pressureAlarm:s.pressureAlarm,
  seriousRepairs:alert.seriousRepairs,threats:watch.threats.length});
 page.statusTicker.ports.tickerReading.send(noticeInput(s,optical&&active,page.sound.on,page.view,page.rate,page.paused,blackout));
 $('hydrophones').hidden=display.hideHydrophones;
 {const able=command=>canIssue(s,page.context())&&command.enabled();
  page.chartTools.ports.chartToolsReading.send({view:page.view,mission:s.mission,extracting:extract,convoy:!!s.convoy,
   clearEnabled:able(page.chartOrders.clear),homeEnabled:able(page.chartOrders.home),recon:!!s.difficulty.satellite,reconEnabled:able(page.chartOrders.recon)});}
 page.watchStrip.ports.watchReading.send({date:env.date,hour:env.hour,patrolSeconds:s.time,depthLimit:limit,
  reliefSeconds:s.honeypot?.arrival==null?null:s.honeypot.arrival-s.time});
 page.stationStrip.ports.stationReading.send({bottomed:!!s.bottomed,depth:Number(s.depth),silent:!!s.silent,
  phase:env.phase,weather:env.weather,seaState:env.seaState,date:env.date,hour:env.hour});
 $('viewport').dataset.weather=env.weatherId;$('viewport').dataset.dayPhase=env.phase;$('viewport').dataset.lightningActive=String(env.flash>.1);$('viewport').dataset.simSeconds=s.time.toFixed(2);
 $('viewport').dataset.lastLightning=String(s.lightning.at(-1)?.id||'');$('viewport').dataset.heardThunder=String(s.acoustics.filter(a=>a.type==='thunder'&&a.heard).length);
 $('viewport').dataset.visibleBolt=String(!!page.scene?.boltVisible);
 const droneSounding=page.view==='drone'&&['remote','return'].includes(s.drone.mode),seabed=droneSounding?soundings.drone:soundings.boat;
 page.soundingsStrip.ports.soundingsReading.send({drone:droneSounding,belowKeel:seabed.belowKeel,waterDepth:seabed.waterDepth,wind:env.wind});
 page.pingView.ports.pingReading.send({cooldown:s.pingCooldown,key:page.shortcuts.label('KeyG'),enabled:canIssue(s,page.context())&&page.pingCommand.enabled()});
 page.contactsPanel.ports.contactsReading.send(contactPanelInput(s,page.selected,page.contactsHandled));

 {const able=enabled=>canIssue(s,page.context())&&enabled(),target=s.contacts.find(c=>c.id===page.selected);
  page.torpedoControl.ports.torpedoReading.send({torps:s.torps,portRemaining:tubes.port,starboardRemaining:tubes.starboard,
   tubesOffline:!equipmentOutput(s,'tubes'),runSetting:Number(s.runSetting),
   target:target?{side:String(target.side??''),probableSide:String(target.probableSide??''),identified:!!target.identified,military:!!target.military,bearing:firingBearing(s,target)}:null,
   shots:s.projectiles.map(p=>({owner:p.owner??'',age:p.age,locked:!!p.lock,heading:p.heading})),armingTime:combat.armingTime,
   fireEnabled:able(page.torpedoOrders.fire.enabled),runEnabled:able(page.torpedoOrders.run.enabled),handled:page.torpedoHandled});}
 {const able=enabled=>canIssue(s,page.context())&&enabled();
  page.gunControl.ports.gunReading.send({ammo:s.gun.ammo,decoys:s.decoys,targets:gunTargets,target:page.gunTarget,openEnabled:able(page.gunOrders.open.enabled),decoyEnabled:able(page.gunOrders.decoy.enabled),handled:page.gunHandled});}
 {const able=command=>canIssue(s,page.context())&&command.enabled();
  page.mobileBoat.ports.subActionsReading.send({engine:s.engine,silent:s.silent,dieselMode:s.dieselMode,dieselModes:page.dieselModeOptions,
   enabled:{engine:able(page.boatOrders.engine),silent:able(page.boatOrders.silent),stop:able(page.boatOrders.stop),decoy:able(page.boatOrders.decoy),repair:able(page.boatOrders.repair),diesel:able(page.boatOrders.dieselMode)}});}
 page.sendFooter();
 page.resourcePanel.ports.resourceReading.send({battery:Number(s.battery),oxygen:Number(s.oxygen),fuel:Number(s.fuel),
  batteryBank:Number(s.systems.batteryBank),fuelTank:Number(s.systems.fuelTank)});
 page.footerStatus.ports.footerReading.send({show:!!s.difficulty.showSuspicion||s.mission==='honeypot',alert:Number(s.alert),suspicion:watch.suspicion,noise:Number(s.noise),
  belowKeel:soundings.boat.belowKeel});
 $('damage-flash').style.opacity=String(display.damageFlash);$('cracks').classList.toggle('hidden',display.hideCracks);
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

/**
 * @param {PanelWorld} s
 * @param {import('./environment-readings.js').Environment} env
 * @param {object} v
 * @param {number} droneDistance
 */
function updateExtras(s,env,v,droneDistance){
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
  link:ds.distance,suspicion:s.difficulty.showSuspicion||s.mission==='honeypot'?{label:readingsOf(s).watch.suspicion,score:s.alert}:null});
 {const able=command=>canIssue(s,page.context())&&command.enabled();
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
 page.readLossStatus(s.status);
}
 return {update:updateUI};
}
