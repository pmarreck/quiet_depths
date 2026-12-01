import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNoticeReadingProbe} from './notice-reading-probe.mjs';
const sizes=[32,64,128,256];
const linear=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.1,'doubling input stays within linear work');};
for(const axis of ['reports','ships','aircraft']){
 test('notice '+axis+' traverse their independent input once',()=>{const measure=createNoticeReadingProbe(),counts=sizes.map(n=>measure(n,31,axis));assert.deepEqual(counts,sizes);linear(counts);});
 test('quadratic notice '+axis+' controls preserve answers and violate the linear bound',()=>{const measure=createNoticeReadingProbe({quadraticControl:true});assert.throws(()=>linear([32,64].map(n=>measure(n,31,axis))),/linear work/);});
}
