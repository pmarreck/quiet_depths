import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContactDisplayProbe} from './contact-display-probe.mjs';
const sizes=[32,64,128,256];
const bounded=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.8,'doubling input stays within the practical N log N bound');};
for(const axis of ['contacts','ships','joint']){
 test('contact display '+axis+' stays within the declared key-comparison bound',()=>{const measure=createContactDisplayProbe(),counts=sizes.map(n=>measure(n,31,axis));bounded(counts);});
 test('quadratic contact display '+axis+' controls preserve answers and violate the bound',()=>{const measure=createContactDisplayProbe({quadraticControl:true});assert.throws(()=>bounded([32,64].map(n=>measure(n,31,axis))),/N log N bound/);});
}
