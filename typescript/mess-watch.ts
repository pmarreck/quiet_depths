// Crew alert and audio rules are computed in Elm and arrive with every worker world.
// Clip selection drives browser audio.
import {readingsOf} from './worker-readings.ts';
import type {Volley} from './fleet-action.ts';
import type {missions} from './mission-catalog.js';

type MissionId=(typeof missions)[number]['id'];
type Point={x:number;y:number};
type Vessel=Point & {military:boolean;side?:'friendly'|'hostile';hull:number;tracking?:string};
type LaunchWatch=Point & {time:number;crewQuietUntil:number};
interface CrewWatch extends LaunchWatch {
  hull:number;systems:Record<string,number>;repairLimits:Record<string,number>;
  fuelLeak:number;fuelFire:number;water:number;projectiles:Point[];
  traffic?:{volleys:Volley[]};convoy?:{shot:Volley|null};battle?:{volleys:Volley[]};
  mission:MissionId;ships:Vessel[];aircraft:(Point & {hull:number;phase?:string})[];
  silent:boolean;alert:number;shock:number;flood:number;pressureAlarm:number;gunLoudUntil:number;
}
export function crewOnAlert(s:CrewWatch,actionStations=true){
  const crew=readingsOf(s).crew;
  return actionStations?crew.onAlert:crew.offDutyAlert;
}

const breakfast=['eggs','morning','coffee','mess-a','mess-b'];
const dinner=['steak','chicken','ice-cream','mmm','horse','elephant'];
const coffee=['coffee','mess-a'];
export const crewPeriod = (s: object) => readingsOf(s).audio.period;
export const crewHushed = (s: object) => readingsOf(s).audio.hushed;
export const crewRestClear = (s: object) => readingsOf(s).audio.restClear;

export function messLine(period:ReturnType<typeof crewPeriod>,choice:number,last?:string){
  const lines=period==='breakfast'?breakfast:period==='coffee'?coffee:period==='meal'?dinner:[];
  const pool=lines.filter(line=>line!==last);
  return pool[Math.floor(choice*pool.length)];
}
export const messClips=[...new Set([...breakfast,...dinner,...coffee,'goodnight','what-noise','hear-that'])];
