import {call, createGame, heardContact, refreshReadings} from './elm-sim.mjs';
import * as elmModules from './elm-modules.mjs';
const {SURFACE_DEPTH}=elmModules.vehicleStatus;
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {depthLimit, equipmentOutput, rememberReadings, readingsOf} from '../src/worker-readings.js';
import {refreshEquipment} from './equipment-reading-fixture.mjs';
import {DRONE_PARTS, SYSTEM_KEYS, SYSTEM_NAMES} from '../src/page-catalog.js';
import {bearing, distance, separation} from '../src/mechanics.js';

const helm=(o={})=>({heading:49.4,targetHeading:359.7,depth:38.4,targetDepth:90,speed:2.84,targetSpeed:8.5,...o});
const axisReading=(axis,values,drone,noise,enabled)=>call('helmReadout.describe',axis,{helm:values,drone,noise,enabled,handled:0});

test('headings read as three whole degrees, wrapping past north',()=>{
 assert.deepEqual([49.4,359.6,-0.4,720.2,0].map(angle=>call('uiText.compass',angle)),['049','000','000','000','000']);
 const r=axisReading('heading',helm(),false,0,true);
 assert.deepEqual([r.value,r.act,r.req,r.valueText,r.min,r.max,r.step],['049','ACT 049°','REQ 000°','Actual 49.4; requested 359.7',0,359.9,.1]);
 assert.equal(r.actualPercent,49.4/359.9*100);assert.equal(r.enabled,true);assert.equal(axisReading('heading',helm(),false,0,false).enabled,false);
});

test('the depth sublabel names the band the vehicle is in',()=>{
 const label=(depth,drone=false)=>axisReading('depth',helm({depth}),drone,0,true).sublabel;
 assert.equal(label(SURFACE_DEPTH),'SURFACED');assert.equal(label(SURFACE_DEPTH,true),'SURFACED','a surfaced drone reads surfaced');
 assert.equal(label(40,true),'ROV');assert.equal(label(15),'SCOPE');assert.equal(label(15.1),'SUBMERGED');
 assert.equal(label(220),'SUBMERGED');assert.equal(label(220.1),'STRAIN');
 const r=axisReading('depth',helm(),false,0,true);
 const presets=[{label:'SURFACE',value:0},{label:'SCOPE',value:12},{label:'DIVE',value:90}];
 assert.deepEqual([r.value,r.act,r.req,r.actualPercent,r.presets],['38','ACT 38 m','REQ 90 m',38.4/280*100,presets]);
 assert.equal(axisReading('depth',helm({depth:400}),false,0,true).actualPercent,100);
});

test('the boat’s speed axis is a throttle and the drone’s a requested speed',()=>{
 const boat=axisReading('speed',helm(),false,30,true),rov=axisReading('speed',helm({speed:-1.25,targetSpeed:-2}),true,80,true);
 assert.deepEqual([boat.min,boat.max,boat.ariaLabel,boat.req,boat.valueText],[-4,17,'Submarine throttle','THR 50%','50% throttle, actual 2.8 knots']);
 assert.equal(boat.actualPercent,(2.84*17/20.5+4)/21*100,'the boat tick reaches the top at full surface speed');
 assert.deepEqual([rov.min,rov.max,rov.ariaLabel,rov.req,rov.sublabel,rov.sublabelColor],[-3,10,'Requested ROV speed','REQ -2.0 kn','ASTERN','var(--green)']);
 assert.equal(rov.actualPercent,(-1.25+3)/13*100);
 assert.equal(axisReading('speed',helm({speed:4}),true,0,true).actualPercent,(4+3)/13*100,'a drone tick is not scaled to surface speed');
 const noise=n=>{const r=axisReading('speed',helm(),false,n,true);return r.sublabel+' '+r.sublabelColor;};
 assert.deepEqual([noise(27.9),noise(28),noise(55),noise(55.1)],['QUIET var(--green)','AUDIBLE var(--green)','LOUD var(--green)','LOUD var(--red)']);
});

test('soundings keep their established figures, including a negative zero at contact',()=>{
 assert.deepEqual(call('soundings.describe',{drone:false,belowKeel:-0.3,waterDepth:0,wind:9.5}),{drone:false,belowKeel:-0.3,belowKeelText:'-0 m',waterDepthText:'LAND',windText:'10 km/h WIND'});
 assert.deepEqual(call('soundings.describe',{drone:true,belowKeel:213.4,waterDepth:230.6,wind:9.4}),{drone:true,belowKeel:213.4,belowKeelText:'213 m',waterDepthText:'231 m',windText:'9 km/h WIND'});
});

test('the boat reading covers every subsystem and formats flooding only while flooding',()=>{
 const boatReading=(s,limit,repairEnabled)=>{
  const {equipment}=readingsOf(s);
  return call('boatCondition.describe',{hull:Number(s.hull),hullLabel:equipment.hullLabel,limit,outerHull:Number(s.outerHull),
   flood:Number(s.flood),water:Number(s.water),fuelFire:!!s.fuelFire,fuelLeak:!!s.fuelLeak,repair:Number(s.repair),systemConditions:Object.values(s.systems).map(Number),
   subsystems:SYSTEM_KEYS.map(key=>({name:SYSTEM_NAMES[key],condition:Number(s.systems[key]),label:equipment.systemLabels[key]})),
   ballast:Number(s.ballast),vertical:s.verticalSpeed,rpm:Number(s.propRpm),cavitation:Number(s.cavitation),repairEnabled});
 };
 const s=createGame('recon',7),r=boatReading(s,depthLimit(s),true);
 assert.deepEqual(r.subsystems.map(x=>x.name),Object.values(SYSTEM_NAMES));
 assert.deepEqual(r.systemConditions,Object.values(s.systems));
 assert.equal(r.hullLimits,'Outer hull 100% · Pressure hull 100% · Depth limit 220 m');
 assert.deepEqual([r.hullText,r.floodText,r.waterText,r.fuelFire,r.fuelLeak,r.repairEnabled],['100','','',false,false,true]);
 assert.equal(r.buoyancy,undefined,'the view composes the buoyancy line');
 // Flood figures are not formatted while dry, so a missing water figure cannot break the frame.
 const dry={...s,water:undefined};rememberReadings(dry,readingsOf(s));
 assert.doesNotThrow(()=>boatReading(dry,220,true));
 Object.assign(s,{flood:.84,water:3.25,fuelFire:6,hull:-0.3,ballast:-.255,propRpm:123.45,verticalSpeed:-1.234});
 refreshEquipment(s);
 const wet=boatReading(s,depthLimit(s),false);
 assert.deepEqual([wet.floodText,wet.waterText,wet.fuelFire,wet.hullText,wet.ballastText,wet.rpmText,wet.verticalText,wet.repairEnabled],['0.8','3.3',true,'0','26','123','-1.23',false]);
 // Number() keeps JavaScript's comparisons: a missing condition is NaN, never a decode failure.
 s.systems.sonar=undefined;s.fuelLeak=NaN;
 refreshEquipment(s);
 const odd=boatReading(s,100,true);
 assert.ok(Number.isNaN(odd.subsystems.find(x=>x.name===SYSTEM_NAMES.sonar).condition));assert.equal(odd.fuelLeak,false);
});

test('the drone bay reading works out only the advice its mode needs',async()=>{
 const {deployDrone}=await import('./elm-sim.mjs');
 const droneBayReading=s=>{
  const {drone,equipment}=readingsOf(s),d=s.drone;
  return call('droneBay.describe',{mode:d.mode,charge:d.battery,parts:DRONE_PARTS.map(name=>({name,label:equipment.droneLabels[name]})),
   lostReason:d.lostReason??'',deployReason:drone.deployReason,link:separation(s,d),buoyancy:d.buoyancy});
 };
 const s=createGame('recon',7);
 let r=droneBayReading(s);
 assert.deepEqual([r.mode,r.charge,r.link,r.buoyancy,r.lostReason],['stowed','100','','','']);
 assert.deepEqual(r.parts.map(p=>p.name),DRONE_PARTS.map(k=>k.toUpperCase()));
 assert.equal(r.deployReason,'Slow to 3 knots or less before launching.');
 s.speed=0;refreshReadings(s);assert.equal(droneBayReading(s).deployReason,'','a ready drone has no reason to wait');
 assert.ok(deployDrone(s));s.drone.buoyancy=87.6;refreshEquipment(s);
 r=droneBayReading(s);
 assert.deepEqual([r.mode,r.deployReason,r.link,r.buoyancy],['remote','','18','88']);
 Object.assign(s.drone,{mode:'lost',lostReason:'Tether cut.'});
 assert.deepEqual([droneBayReading(s).lostReason,droneBayReading(s).link],['Tether cut.','']);
 delete s.drone.lostReason;assert.equal(droneBayReading(s).lostReason,'','a missing reason reads blank, as textContent showed it');
});

test('the Elm strip formats the weather and checks whether the boat is surfaced',()=>{
 const env={phase:'DUSK',weather:'RAIN',seaState:4,date:'05 MAR 1972',hour:18.04};
 const station=reading=>call('stationStrip.describe',{bottomed:false,silent:false,...env,...reading});
 assert.deepEqual(station({depth:12.4}),
  {bottomed:false,surfaced:false,depth:12.4,silent:false,weather:'DUSK · RAIN · SEA 4',date:'05 MAR 1972',hour:18.04});
 const r=station({depth:0,silent:true,bottomed:true});
 assert.deepEqual([r.bottomed,r.surfaced,r.silent],[true,true,true]);
 assert.equal(station({depth:NaN}).surfaced,false,'an unknown depth is not surfaced');
});

test('log entries keep their keys and read as the log always showed them',async()=>{
 const {log}=await import('./elm-sim.mjs');
 const keys=new WeakMap();let n=0;const keyOf=e=>{if(!keys.has(e))keys.set(e,++n);return keys.get(e);};
 const readLog=(events,key)=>call('captainsLog.describe',events.map(e=>({key:String(key(e)),kind:String(e.kind),seconds:e.t,text:String(e.text??'')})));
 assert.deepEqual(readLog([0,59.9,61.5,3725].map(t=>({t})),()=>0).entries.map(row=>row.time),['00:00','00:59','01:01','62:05']);
 const s={events:[],time:5};
 log(s,'Dived.');s.time=75;log(s,'Contact.','warning');
 const first=readLog(s.events,keyOf);
 assert.deepEqual(first,{count:'02',entries:[{key:'1',kind:'warning',time:'01:15',text:'Contact.'},{key:'2',kind:'info',time:'00:05',text:'Dived.'}]});
 s.time=80;log(s,'Surfaced.','success');
 const next=readLog(s.events,keyOf);
 assert.deepEqual(next.entries.map(e=>e.key),['3','1','2'],'existing rows keep their keys when an entry arrives');
 assert.deepEqual(readLog([{t:0}],keyOf).entries[0],{key:'4',kind:'undefined',time:'00:00',text:''});
});

test('the mission reading knows which missions return home and when the fleet is awaited',async()=>{
 const {missions:MISSIONS}=await import('../src/mission-catalog.js');
 const objective={label:'L',text:'T',progress:'1/2'},at=(mission,extra={})=>({mission,x:0,y:0,home:{x:1200,y:-1600},...extra});
 const missionReading=(s,extracting)=>call('missionBlock.describe',{mission:s.mission,extracting,
  convoy:!!s.convoy,objectiveLabel:objective.label,objectiveText:objective.text,objectiveProgress:objective.progress,
  distance:distance(s,s.home),bearing:bearing(s,s.home)});
 const returns=MISSIONS.filter(x=>missionReading(at(x.id),true).returning).map(x=>x.id).sort();
 for(const {id,name,type,short}of MISSIONS){
  const display=missionReading(at(id),false);
  assert.deepEqual([display.missionName,display.missionType,display.short],[name,type,short]);
  assert.equal(call('endMission.objectiveLine',{mission:id,partial:false}),`You are surfaced at extraction, but the objective is not complete: ${short}.`);
 }
 assert.equal(call('endMission.objectiveLine',{mission:'unknown',partial:true}),'You are surfaced at extraction, but the objective is not complete: Mission.');
 assert.deepEqual(returns,['recon','shadow','sneaky-seamen','surface-rescue','survey','undersea-rescue','wolf-in-the-henhouse']);
 assert.equal(missionReading(at('recon'),false).returning,false,'only the extraction phase returns home');
 assert.equal(missionReading(at('recon'),false).homeDistance,'2.0 km · '+String(Math.round(bearing({x:0,y:0},{x:1200,y:-1600}))).padStart(3,'0')+'°');
 assert.equal(missionReading(at('tiebreaker'),false).homeDistance,'Awaiting fleet clearance');
 assert.equal(missionReading(at('tiebreaker'),true).homeDistance.endsWith('°'),true,'cleared fleets get a bearing home');
 const ambush=missionReading(at('honeypot',{home:{x:0,y:100}}),true);
 assert.deepEqual([ambush.pickup,ambush.returning,ambush.homeDistance],[false,false,'']);
 const adjacent=at('recon',{home:{x:0,y:399.9},convoy:{}}),recon=missionReading(adjacent,true);
 assert.deepEqual([recon.convoy,recon.pickup],[true,true]);
 assert.equal(missionReading(adjacent,false).pickup,false);
 assert.equal(missionReading({...adjacent,mission:'seek-and-destroy'},false).pickup,true);
 assert.equal(missionReading({...adjacent,home:{x:0,y:400}},true).pickup,false);
});

test('the operation range reads unconfirmed until the site is located, then adds its hull',()=>{
 const operationReading=(s,advice)=>call('operationCard.describe',{mission:s.mission,
  operation:s.operation?{completed:!!s.operation.completed,active:!!s.operation.active}:null,
  site:s.site?{distance:distance(s,s.site),hull:s.site.hull}:null,located:s.search?.located??null,
  advice,startEnabled:false,approachEnabled:true,holdEnabled:true});
 const base={mission:'undersea-rescue',x:0,y:0,operation:{active:false,completed:false},site:{x:300,y:400,hull:72.2}};
 assert.equal(operationReading({...base,search:{located:false}},'Search.').range,'POSITION UNCONFIRMED');
 assert.equal(operationReading({...base,search:{located:true}},'x').range,'500 M · Hull 73%');
 assert.equal(operationReading(base,'x').range,'500 M · Hull 73%','a site with no search is known');
 assert.deepEqual(operationReading({mission:'recon',x:0,y:0,operation:null,site:null},'').range,'');
 const r=operationReading({...base,mission:'survey',operation:{active:1,completed:1}},'Advice.');
 assert.deepEqual([r.operation,r.survey,r.completed,r.underway,r.advice],[true,true,true,true,'Advice.']);
});

test('the footer reading words suspicion, noise and clearance as the bar showed them',()=>{
 const s={show:true,alert:30.4,suspicion:'Searching',noise:68.5,belowKeel:213.6};
 assert.deepEqual(call('footerStatus.describe',s),{show:true,alert:30.4,alertText:'SEARCHING 30%',noiseText:'SELF NOISE 69 dB',clearanceText:'KEEL CLEARANCE 214 m'});
 assert.equal(call('footerStatus.describe',{...s,show:false}).show,false);
});

test('resource gauges show a damaged store’s remaining capacity',()=>{
 const s={battery:91.6,oxygen:19.5,fuel:0,batteryBank:100,fuelTank:100};
 assert.deepEqual(call('resourcePanel.gauges',s),[{key:'battery',level:91.6,text:'92%'},{key:'oxygen',level:19.5,text:'20%'},{key:'fuel',level:0,text:'0%'}]);
 assert.deepEqual(call('resourcePanel.gauges',{...s,batteryBank:79.8,fuelTank:99.99}).map(g=>g.text),['92 / 79%','20%','0 / 99%']);
});

test('the torpedo reading describes tubes, run, target and running torpedoes',async()=>{
 const {torpedoTubes}=await import('../src/worker-readings.js');
 const {armingTime,firingBearing}=await import('../src/combat.js');
 const torpedoReading=(s,target)=>{
  const tubes=torpedoTubes(s);
  return call('torpedoControl.describe',{torps:s.torps,portRemaining:tubes.port,starboardRemaining:tubes.starboard,
   tubesOffline:!equipmentOutput(s,'tubes'),runSetting:s.runSetting,
   target:target?{side:target.side??'',probableSide:target.probableSide??'',identified:!!target.identified,military:!!target.military,bearing:firingBearing(s,target)}:null,
   shots:s.projectiles.map(p=>({owner:p.owner??'',age:p.age,locked:!!p.lock,heading:p.heading})),armingTime:armingTime(s),
   fireEnabled:true,runEnabled:true,handled:0});
 };
 const s=createGame('recon',7);
 let r=torpedoReading(s,undefined);
 const tubes=torpedoTubes(s);
 assert.deepEqual(r.tubes,[{key:'port',name:'Port',offline:false,remaining:tubes.port},{key:'starboard',name:'Starboard',offline:false,remaining:tubes.starboard}]);
 assert.deepEqual([r.torps,r.runText,r.target,r.running],[s.torps+' ABOARD',(s.runSetting/1000).toFixed(2)+' km',null,'']);
 s.systems.tubes=0;refreshEquipment(s);assert.equal(torpedoReading(s,undefined).tubes[0].offline,true);
 const target={id:'A1',bearing:47.6,side:'hostile',identified:1,military:0};
 s.contacts=[heardContact({...target,identified:true,military:false})];refreshReadings(s);
 r=torpedoReading(s,target);
 assert.deepEqual(r.target,{side:'hostile',probableSide:'',identified:true,military:false,bearing:'048'});
 s.projectiles=[{owner:'player',age:2,heading:10},{owner:'enemy',age:9,heading:0},{owner:'player',age:6,lock:'A1',heading:359.6},{owner:'player',age:6,heading:90},{owner:'player',age:4,heading:180}];
 assert.equal(torpedoReading(s,undefined).running,'TORP 1 · ARMING · 010° / TORP 2 · SONAR TRACK · 000° / TORP 3 · SEARCHING · 090° / TORP 4 · SEARCHING · 180°','a torpedo is armed from four seconds');
});
