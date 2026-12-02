// Refresh only equipment for render fixtures that intentionally hold partial
// or non-finite fields. The narrow canonical rules accept those inputs.
import {call} from './elm-sim.mjs';
import {SYSTEM_KEYS,DRONE_PARTS} from '../typescript/equipment-data.ts';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
export function refreshEquipment(s){
 const output=condition=>call('equipment.operatingFraction',Number(condition));
 const label=(current,limit,offline)=>call('equipment.conditionLabel',offline,{condition:Number(current),limit:Number(limit)});
 const optic=condition=>({condition:Number(condition),online:output(condition)>0});
 const equipment={outputs:Object.fromEntries(['sonar','tubes','periscope','deckgun'].map(key=>[key,output(s.systems[key])])),
  hullLabel:label(s.hull,s.repairLimits.hull,false),
  systemLabels:Object.fromEntries(SYSTEM_KEYS.map(key=>[key,label(s.systems[key],s.repairLimits[key],key!=='crew')])),
  droneLabels:Object.fromEntries(DRONE_PARTS.map(key=>[key,label(s.drone[key],s.drone.repairLimits[key],key!=='hull')])),
  optics:{scope:optic(s.systems.periscope),drone:optic(s.drone.camera)}};
 rememberReadings(s,{...readingsOf(s),equipment,transmission:call('sonarTransmitters.noticeVariants',Number(s.systems.sonar))});return s;
}
