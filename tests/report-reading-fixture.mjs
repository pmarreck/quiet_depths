// Legacy behavior fixtures edit or copy worlds directly. Refresh their canonical
// worker projection before reading the report or saving its lifetime credits.
import {call} from './elm-sim.mjs';
import {rememberReadings} from '../src/worker-readings.js';
import {patrolKills as pageKills,saveServiceRecord as pageSave} from '../src/service-record.js';
import {patrolReport as pageReport} from '../src/worker-readings.js';
export function refreshReport(s){rememberReadings(s,call('sim.readings',s));return s;}
export function patrolKills(s){return pageKills(refreshReport(s));}
export function saveServiceRecord(storage,s){return pageSave(storage,s.patrolId?refreshReport(s):s);}
export function patrolReport(s,captain){return pageReport(refreshReport(s),captain);}
