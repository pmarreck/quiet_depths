import {readingsOf} from './worker-readings.ts';
import type {DRONE_PARTS} from './equipment-data.ts';

type DronePart=typeof DRONE_PARTS[number];
type DockedDrone=Record<DronePart,number> & {mode:string;repairLimits:Record<DronePart,number>};
interface Boat {fuelFire?:number;pressureAlarm:number; repair:number; hull:number; water:number; flood:number;
  systems:Record<string,number>;repairLimits:Record<string,number>;drone:DockedDrone;
  engine:string;depth:number;fuel:number;battery:number}
// Repair eligibility arrives with the worker snapshot.
export const seriousRepairs=(s:Boat):boolean=>readingsOf(s).alert.seriousRepairs;

// One rising horn sweep. The softer layer supplies the slightly beating
// upper partial of a mechanical klaxon without a repeating chirp.
export function redAlertSound(c:AudioContext,output:AudioNode,quiet:boolean){
  const t=c.currentTime,filter=c.createBiquadFilter(),gain=c.createGain();
  filter.type='lowpass';filter.frequency.value=1700;filter.Q.value=.7;
  filter.connect(gain).connect(output);
  const peak=quiet?.080:.34;
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(peak,t+.085);
  gain.gain.setValueAtTime(peak,t+1.15);gain.gain.exponentialRampToValueAtTime(.0001,t+1.37);
  for(const [start,end,type] of [[315,640,'sawtooth'],[473,958,'triangle']] as const){
    const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(start,t);
    o.frequency.linearRampToValueAtTime(end,t+1.2);o.connect(filter);o.start(t);o.stop(t+1.38);
  }
}
