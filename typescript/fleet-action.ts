// Mirrored geometry in elm/Sim/FleetVolleys.elm: change both; tests/sim-fleet.test.mjs holds them equal.
// Affiliation labels arrive with worker snapshots; the renderer keeps volley geometry.

import {contactAffiliation} from './contact-display-cache.ts';
type Point = {x:number;y:number};
type Position = Point & {altitude:number};
type Area = Point & {label:string;radius:number};
export interface Volley {id:number;underwater:boolean;from:Position;to:Position;source:string;target:string;launched:number;arrives:number;damage:number;warning?:boolean}
interface TrafficShots {battle?:{volleys:Volley[]};convoy?:{shot:Volley|null};traffic?:{volleys:Volley[]}}
export function activeVolleys(s:TrafficShots){
 const mission=s.battle?.volleys??(s.convoy?.shot?[s.convoy.shot]:[]);
 return s.traffic?.volleys.length?mission.concat(s.traffic.volleys):mission;
}
export interface Battle {areas:Area[];volleys:Volley[];round:number;next:number}
export function fleetShotPose(v:Volley,time:number){
  const seconds=v.arrives-v.launched,age=Math.max(0,time-v.launched),f=Math.min(1,age/seconds);
  const dx=v.to.x-v.from.x,dy=v.to.y-v.from.y,dz=v.to.altitude-v.from.altitude;
  return {id:v.id,x:v.from.x+dx*f,y:v.from.y+dy*f,depth:-(v.from.altitude+dz*f),time,age,
    heading:(Math.atan2(dx,dy)*180/Math.PI+360)%360,pitch:Math.atan2(dz,Math.hypot(dx,dy)),speed:Math.hypot(dx,dy,dz)/seconds};
}
export const affiliation = (world:object,contact:{id:string;exact?:boolean}) => contactAffiliation(world,contact);
