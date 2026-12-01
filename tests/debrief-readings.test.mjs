import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elm, sameResults} from './sim-harness.mjs';
const cases=JSON.parse(readFileSync(new URL('./debrief-readings.json',import.meta.url),'utf8')).cases;
test('Elm debrief entries preserve 24 independent duplicate, append and trim boundaries',async()=>{
 assert.equal(cases.length,24);
 assert.ok(cases.some(c=>c.args[2].length===48&&c.expected.length===48));
 assert.ok(cases.some(c=>c.args[2].length===1&&c.expected.length===1));
 assert.ok(cases.some(c=>c.args[2].length===1&&c.expected.length===2));
 sameResults(await elm('debrief.add',cases.map(c=>c.args)),cases.map(c=>c.expected));
});
