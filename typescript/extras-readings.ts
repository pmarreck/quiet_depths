import type {SonarTools_Reading,MobileVitals_Reading,RovTools_Reading,MobileHelm_Reading} from './elm-ports.ts';
// Pure assembly of the sonar, mobile helm and ROV views, extracted from app.js.
import type {World} from './patrol-world.ts';
import type {Helm} from './panel-readings.ts';
import {deg} from './panel-readings.ts';
import {clamp,separation} from './mechanics.ts';
import {feedActive} from './controls.ts';
import {suspicionLabel} from './suspicion.ts';
import {throttlePercent,SURFACE_KNOTS} from './power-plant.ts';
import {droneStatus} from './vehicle-status.ts';
import {SONAR_RANGES} from './ui.ts';
type DroneStatus=ReturnType<typeof droneStatus>;
type Instrument='bearings'|'scribbler'|'painter';
export function sonarToolsReading(s:World,c:{view:string;instrument:Instrument;profile:string;transmitEnabled:boolean;pingEnabled:boolean;browsing:boolean;sonarRange:number}):SonarTools_Reading{
 const {view,instrument,sonarRange}=c,imaging=view==='sonar'&&instrument!=='bearings',transmitting=instrument!=='bearings'&&!!s.imagers[instrument];
 return {shown:view==='sonar',imaging,
  imager:{profile:c.profile,transmitting,transmitEnabled:c.transmitEnabled,
   scribbler:instrument==='scribbler',browsing:instrument==='scribbler'&&imaging&&c.browsing},
  ping:s.pingCooldown>0?'PING · '+Math.ceil(s.pingCooldown)+' s':'ACTIVE PING',pingEnabled:c.pingEnabled,
  ranges:SONAR_RANGES.map(value=>({value,label:value/1000+' km'})),range:sonarRange};
}
export function mobileVitalsReading(s:World,rov:boolean,below:number,ds:DroneStatus):MobileVitals_Reading{return rov?{figures:[{label:'ROV',value:Math.round(s.drone.battery)+'%',danger:s.drone.battery<15},{label:'Hull',value:String(Math.round(s.drone.hull)),danger:false},{label:'Link',value:Math.round(ds.distance)+'/100m',danger:false}],sounding:{text:'Bottom '+Math.round(below)+'m',danger:below<10},suspicion:null}
  :{figures:[{label:'H',value:String(Math.round(s.hull)),danger:s.hull<45},{label:'Bat',value:String(Math.round(s.battery)),danger:s.battery<20},{label:'O₂',value:String(Math.round(s.oxygen)),danger:s.oxygen<20}],sounding:{text:'Keel '+Math.round(below)+'m',danger:below<10},
   suspicion:s.difficulty.showSuspicion?{text:suspicionLabel(s)+' '+Math.round(s.alert)+'%',danger:s.alert>40}:null};}
export function rovReading(s:World,ds:DroneStatus,c:{rov:boolean;compact:boolean;rovTouch:boolean;deployEnabled:boolean;recallEnabled:boolean;photoEnabled:boolean;photoKey:string;keyHint:string;inverted:boolean}):RovTools_Reading{
 const {rov,compact,rovTouch}=c,d=s.drone;
  return {
   tools:{shown:rov,deployEnabled:c.deployEnabled,recallEnabled:c.recallEnabled,photoLabel:s.mission==='survey'?'SURVEY PHOTO':'PHOTO',photoKey:c.photoKey,photoEnabled:c.photoEnabled,keyHint:rov?c.keyHint:''},
   monitor:{shown:!!ds.deployed&&!(compact&&rov&&d.mode==='remote'&&!ds.warning),danger:!!ds.outrunning,caution:!!ds.warning&&!ds.outrunning,
    text:ds.warning||`ROV ${d.mode==='return'?'RETURNING':'DEPLOYED'} · ${Math.round(ds.distance)} / 100 m · ${Math.round(d.battery)}% CHARGE`,recallEnabled:c.recallEnabled},
   instruments:{shown:rov&&feedActive(s,'drone'),mode:'ROV '+d.mode.toUpperCase(),
    lines:[...(d.nosePitch===null?[]:['NOSE '+Math.abs(Math.round(d.nosePitch))+'° '+(d.nosePitch<0?'DOWN':'UP')]),`CHARGE ${Math.round(d.battery)}% · HULL ${Math.round(d.hull)}%`,`LINK ${Math.round(separation(s,d))} / 100 M`,`MOBILITY ${Math.round(d.mobility)}% · BUOYANCY ${Math.round(d.buoyancy)}%`]},
   steering:{shown:rovTouch&&d.mode==='remote',text:(c.inverted?'Swipe up to pitch down':'Swipe up to pitch up')+' · swipe sideways to turn'}};
}
export function mobileHelmReading(v:Helm,c:{rov:boolean;rovTouch:boolean;engineHint:string;enabled:boolean;held:Iterable<string>}):MobileHelm_Reading{
 const {rov,rovTouch,engineHint}=c;
 const figure=(axis:keyof typeof targets,n:number)=>axis==='heading'?deg(n)+'°':axis==='depth'?Math.round(n)+' m':n.toFixed(1)+' kn';
 const targets={heading:v.targetHeading,depth:v.targetDepth,speed:v.targetSpeed};
 const axisReading=(axis:keyof typeof targets)=>({actual:figure(axis,v[axis]),requested:axis==='speed'&&!rov?'THR '+Math.round(throttlePercent(v.targetSpeed))+'%':'REQ '+figure(axis,targets[axis])});
 const min=rov?-3:-4,max=rov?10:17;
 return {heading:axisReading('heading'),depth:axisReading('depth'),speed:axisReading('speed'),speedOrderLabel:rov?'Set ROV speed':'Set submarine throttle',
   slider:{min,max,value:v.targetSpeed,valueText:rov?`Actual ${v.speed.toFixed(1)}; requested ${v.targetSpeed.toFixed(1)} knots`:Math.round(throttlePercent(v.targetSpeed))+'% throttle, actual '+v.speed.toFixed(1)+' knots',
    label:rov?'Requested ROV speed':'Submarine throttle',vertical:!rovTouch,actual:clamp(((rov||v.speed<=0?v.speed:v.speed*17/SURFACE_KNOTS)-min)/(max-min)*100,0,100),title:rov?'Requested ROV speed':engineHint},
   stepsEnabled:c.enabled,held:[...c.held],rovStop:rovTouch};
}
