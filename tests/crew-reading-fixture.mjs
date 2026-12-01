// Directly edited render/audio fixtures refresh only the crew group.
import {call} from './elm-sim.mjs';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
export function refreshCrew(s,hour){
 const ships=s.ships.map(v=>{const ship={...v};if(!['friendly','hostile'].includes(ship.side))delete ship.side;return ship;});
 const aircraft=s.aircraft.map(p=>({...p,phase:p.phase??'approach'}));
 const world={...s,ships,aircraft,projectiles:s.projectiles.map(p=>({...p,x:Number(p.x),y:Number(p.y)}))};
 rememberReadings(s,{...readingsOf(s),crew:call('messWatch.readings',world),audio:call('messWatch.audioReadings',s,Number(hour))});return s;
}
export function updateCrew(crew,s,environment,active){refreshCrew(s,environment.hour);return crew.update(s,environment,active);}
