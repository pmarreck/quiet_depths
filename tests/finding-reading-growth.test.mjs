import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFindingReadingProbe} from './finding-reading-probe.mjs';
const sizes=[32,64,128,256];
const linear=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.1,'doubling input stays within linear work');};
test('disciplinary findings traverse the ship input twice',()=>{
 const measure=createFindingReadingProbe(),counts=sizes.map(n=>measure(n,31));
 assert.deepEqual(counts,sizes.map(n=>2*n));linear(counts);
});
test('quadratic finding filters are rejected while preserving the captured answer',()=>{
 const measure=createFindingReadingProbe({quadraticControl:true});
 assert.throws(()=>linear([32,64].map(n=>measure(n,31))),/linear work/);
});
