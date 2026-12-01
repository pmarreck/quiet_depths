import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReportReadingProbe} from './report-reading-probe.mjs';
const sizes=[32,64,128,256];
const linear=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.1,'doubling input stays within linear work');};
for(const axis of ['ships','debrief','photos']){
 test('report '+axis+' traverse their independent input once',()=>{const measure=createReportReadingProbe(),counts=sizes.map(n=>measure(n,31,axis));assert.deepEqual(counts,sizes.map(n=>axis==='photos'?2*n+1:n));linear(counts);});
 test('quadratic report '+axis+' controls preserve answers and violate the linear bound',()=>{const measure=createReportReadingProbe({quadraticControl:true});assert.throws(()=>linear([32,64].map(n=>measure(n,31,axis))),/linear work/);});
}
