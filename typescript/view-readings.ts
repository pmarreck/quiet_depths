import type {ViewHeader_Reading,ViewHints_Reading,WatchStrip_Reading} from './elm-ports.ts';
// View wording and display geometry extracted from app.js's updateUI. The
// worker supplies rules; these functions assemble the Elm views' readings.
import {stationLamp} from './convoy-watch.ts';
import {copyPercent} from './signal-lamp.ts';
import {scopeWashed} from './environment.ts';
import {scopeBearing} from './controls.ts';
import {deg,logTime,stationHint} from './panel-readings.ts';
import type {Station} from './panel-readings.ts';
import type {World} from './patrol-world.ts';
import type {Environment} from './environment-readings.ts';
export interface ViewContext {
 view:string;active:boolean;optical:boolean;paused:boolean;zoom:number;look:number;
 chart:{zoom:number;follow:boolean};archived:number;instrument:string;
}
export function viewHeaderReading(s:World,c:ViewContext):ViewHeader_Reading{
 const {view,active,optical,paused,zoom,look,chart,archived}=c,drone=view==='drone';
 const labels:Record<Station,[string,string]>={
  photos:['PHOTOGRAPHIC EVIDENCE',archived+' ARCHIVED EXPOSURES'],
  gun:['DECK GUN',active?`DU EXPLOSIVE · ${s.gun.ammo} ROUNDS · ${s.gun.elevation.toFixed(1)}° ELEVATION`:'SURFACE TO MAN THE GUN'],
  tower:['CONNING TOWER',active?'BINOCULARS · '+zoom.toFixed(1)+'× · DRAG TO LOOK AROUND':'SURFACE TO GO TOPSIDE'],
  scope:['OPTICAL OBSERVATION',active?`PERISCOPE · ${scopeWashed(s)?'LENS AWASH':deg(s.scopeAngle)+'° RELATIVE'} · ${(6*zoom).toFixed(0)}×`:'OPTICS OFFLINE'],
  sonar:['ACOUSTIC OBSERVATION','BOW UP · DASHES: BEARING · DIAMONDS: RANGE'],
  chart:['NAVIGATION CHART',`NORTH UP · ${chart.zoom.toFixed(1)}× · ${chart.follow?'FOLLOWING SUB':'FREE PAN'}`],
  drone:['REMOTE INSPECTION',`ROV ${s.drone.mode.toUpperCase()} · BATTERY ${Math.round(s.drone.battery)}%`],
 };
 const [label,subtitle]=Object.hasOwn(labels,view)?labels[view as Station]:['EXTERNAL ORBIT','DRAG TO ORBIT'];
 const message=stationLamp(s),lampShown=!!message&&['scope','tower'].includes(view)&&active,rel=((s.scopeAngle+540)%360)-180;
 let lamp='';
 if(lampShown){const sender=s.ships.find(ship=>ship.id===message.estimate.sender);if(!sender)throw new Error('The selected lamp sender is absent');lamp=sender.name.toUpperCase()+' · TELEGRAM '+message.estimate.number+' · '+copyPercent(s)+'% COPIED';}
 return {label,subtitle,lamp,lampShown,
  tag:optical?active?(paused?'FROZEN':'LIVE FEED'):'OFFLINE':view==='chart'?'SECTOR 07':'HEADING UP',
  bowShown:view==='scope'&&active,bearings:`BOW ${deg(s.heading)}° · VIEW ${deg(scopeBearing(s))}°`,relative:`${Math.abs(rel).toFixed(0)}° ${rel<0?'PORT':'STARBOARD'}`,turning:s.scopeSteerBearing!==null,
  compassShown:optical&&active,marks:[-2,-1,0,1,2].map(i=>deg(look+i*(drone?15:7.5/zoom))),look:deg(look)+'° TRUE'};
}
export function viewHintsReading(s:World,env:Environment,c:ViewContext):ViewHints_Reading{
 const {view,active,chart,archived,instrument}=c,drone=view==='drone',v=s.drone;
 const hint=stationHint(view,active,archived);
 const range=drone?(active?`HDG ${deg(v.heading)}° · ${v.speed.toFixed(1)} KN · ${v.depth.toFixed(0)} M`:''):view==='chart'?`ZOOM ${chart.zoom.toFixed(1)}×`:'VISIBILITY '+(env.opticalRange/1000).toFixed(1)+' KM';
 return view==='sonar'&&instrument!=='bearings'?{hint:instrument==='scribbler'?'Seafloor strip · newest returns at the top':'Forward sweep · elevation increases upward',range:''}:{hint,range};
}
export const shipClock=(hour:number):string=>new Date(Math.floor(hour*3600)*1000).toISOString().slice(11,16).replace(':','');
export function watchReading(s:Pick<World,'time'>,env:Pick<Environment,'date'>,clock:string,limit:number):WatchStrip_Reading{return {time:env.date+' '+clock+'Z',elapsed:logTime(s.time),limit:limit+' m'};}
