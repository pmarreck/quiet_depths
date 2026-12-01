import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWatchReadingProbe} from './watch-reading-probe.mjs';
const sizes=[32,64,128,256];
const linear=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.1,'doubling input stays within linear work');};
for(const axis of ['ships','tracks']){
 test('watch '+axis+' traverse their independent input once',()=>{
  const measure=createWatchReadingProbe(),counts=sizes.map(n=>measure(n,31,axis));assert.deepEqual(counts,sizes);linear(counts);
 });
 test('quadratic watch '+axis+' controls are rejected while preserving every answer',()=>{
  const measure=createWatchReadingProbe({quadraticControl:true});assert.throws(()=>linear([32,64].map(n=>measure(n,31,axis))),/linear work/);
 });
}
