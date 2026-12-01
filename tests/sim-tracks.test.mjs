import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {elm,sameResults} from './sim-harness.mjs';
const captured=JSON.parse(gunzipSync(readFileSync(new URL('./contact-display-readings.json.gz',import.meta.url))));

test('the Elm omniscient chart preserves all original TypeScript answers and falsy-search cases',async()=>{
 assert.equal(captured.narrow.length,117);
 const expected=captured.narrow.map(f=>f.expected);
 assert.ok(expected.some(list=>list.some(c=>c.exact))&&expected.some(list=>list.some(c=>c.exact&&c.depthEstimate!==undefined)),'exact marks include submarine depths');
 sameResults(await elm('trackEstimates.chartContacts',captured.narrow.map(f=>[f.world])),expected);
});
