// Behavior tests edit ship poses or settings directly. Refresh only contact
// display facts through canonical Elm before reading the resulting chart.
import {call,contact as observeContact} from './elm-sim.mjs';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {chartContacts as pageChart} from '../src/track-estimates.js';
export function refreshContactDisplay(s){rememberReadings(s,{...readingsOf(s),contactDisplay:call('sim.readings',s).contactDisplay});return s;}
export function chartContacts(s){return pageChart(refreshContactDisplay(s));}
export function contact(s,...args){const result=observeContact(s,...args);refreshContactDisplay(s);return result;}
