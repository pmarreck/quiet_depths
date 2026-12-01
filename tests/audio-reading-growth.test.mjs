import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAudioReadingProbe} from './audio-reading-probe.mjs';
const sizes=[32,64,128,256];
const constant=counts=>{for(let i=1;i<counts.length;i++)assert.ok(counts[i]/counts[i-1]<=1.1,'growing lists retain constant work');};
test('audio rest eligibility reads five list nodes regardless of event count',()=>{
 const measure=createAudioReadingProbe(),counts=sizes.map(n=>measure(n,31));assert.deepEqual(counts,[5,5,5,5]);constant(counts);
});
test('a linear traversal control is rejected while preserving the audio answer',()=>{
 const measure=createAudioReadingProbe({linearControl:true});assert.throws(()=>constant([32,64].map(n=>measure(n,31))),/constant work/);
});
