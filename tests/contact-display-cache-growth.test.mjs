import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactLookupWork} from './contact-display-cache-probe.mjs';
const sizes=[32,64,128,256];
const linear=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=2.1,'doubling metadata and lookups stays within linear reads');};
test('contact metadata validates, indexes and serves every label with linear record reads',()=>{const counts=sizes.map(n=>contactLookupWork(n,31));assert.deepEqual(counts,sizes.map(n=>4*n));linear(counts);});
test('answer-preserving quadratic contact lookup controls are rejected',()=>{assert.throws(()=>linear([32,64].map(n=>contactLookupWork(n,31,{quadraticControl:true}))),/linear reads/);});
