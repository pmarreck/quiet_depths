// Mirrored in elm/Sim/FleetAction.elm until the simulation moves to Elm: change both; tests/sim-*.test.mjs hold them equal.
// Volley geometry is paired with FleetVolleys.elm; labels and counts with FleetTheater.elm.

type Side = 'friendly' | 'hostile';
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
export const isOpponent = (v:{military?:boolean;side?:Side}) => v.military && v.side !== 'friendly';
export function sidesAfloat(ships:readonly {side?:Side;hull:number;incidental?:boolean}[]){
  let friendly=0,hostile=0;
  for(const v of ships)if(!v.incidental&&v.hull>0){if(v.side==='friendly')friendly++;else if(v.side==='hostile')hostile++;}
  return {friendly,hostile};
}
export function fleetShotPose(v:Volley,time:number){
  const seconds=v.arrives-v.launched,age=Math.max(0,time-v.launched),f=Math.min(1,age/seconds);
  const dx=v.to.x-v.from.x,dy=v.to.y-v.from.y,dz=v.to.altitude-v.from.altitude;
  return {id:v.id,x:v.from.x+dx*f,y:v.from.y+dy*f,depth:-(v.from.altitude+dz*f),time,age,
    heading:(Math.atan2(dx,dy)*180/Math.PI+360)%360,pitch:Math.atan2(dz,Math.hypot(dx,dy)),speed:Math.hypot(dx,dy,dz)/seconds};
}
export function affiliation(c:{side?:Side;probableSide?:Side;military?:boolean;identified?:boolean}){
  if(c.side)return c.side==='friendly'?'FRIENDLY':'HOSTILE';
  if(c.probableSide)return c.probableSide==='friendly'?'PROBABLE FRIENDLY':'PROBABLE HOSTILE';
  return c.identified?(c.military?'MILITARY':'NEUTRAL'):'';
}
