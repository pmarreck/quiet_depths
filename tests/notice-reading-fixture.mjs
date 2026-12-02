// Existing behavior tests edit patrol fields directly. Refresh just the notice
// group through canonical Elm before reading it. Partial render aircraft and
// lightning are completed only in the decoding copy, never in the test world.
import {call} from './elm-sim.mjs';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {noticeInput} from '../src/ui.js';
export function refreshNotices(s){
 const world={...s,aircraft:s.aircraft.map(p=>({id:'render-plane',name:'Render aircraft',x:0,y:0,altitude:50,heading:0,speed:70,hull:100,phase:'approach',takeoffUntil:0,attack:0,bank:0,bombDropped:false,...p})),
  lightning:s.lightning.map(p=>({id:1,height:100,seed:1,...p}))};
 rememberReadings(s,{...readingsOf(s),notices:call('sim.readings',world).notices});return s;
}
export function readPatrolNotices(s,...context){return call('statusTicker.describe',noticeInput(s,...context));}
export function patrolNotices(s,...context){return readPatrolNotices(s.status==='patrol'?refreshNotices(s):s,...context);}
