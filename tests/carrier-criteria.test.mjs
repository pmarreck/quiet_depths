import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {call} from './elm-sim.mjs';
const cases=JSON.parse(readFileSync(new URL('./carrier-criteria.json',import.meta.url),'utf8')).cases;

test('carrier rules preserve 216 independent states under two-, three- and four-hit criteria',()=>{
 assert.equal(cases.length,216);
 for(const {fatal,ship,expected} of cases){
  assert.deepEqual({...ship,...call('carrier.registerCarrierHit',ship,fatal)},expected.register,'hit with criterion '+fatal);
  assert.deepEqual({...ship,...call('carrier.advanceCarrierFlood',ship,10,fatal)},expected.advance,'flood with criterion '+fatal);
  assert.equal(call('carrier.carrierDoomed',ship,fatal),expected.doomed);
  assert.equal(call('carrier.carrierDescentFactor',ship,fatal),expected.descent);
  assert.equal(call('carrier.incidentalHull',{...ship,kind:'carrier'},40,fatal),expected.incidental);
  assert.equal(call('carrier.validCarrier',ship,fatal),expected.valid);
 }
});

test('the carrier harness defaults only an absent fatal-hit criterion',()=>{
 const ship={directHits:1,hull:70,flood:2,disabled:false,speed:12};
 assert.equal(call('carrier.registerCarrierHit',ship).disabled,true);
 assert.equal(call('carrier.registerCarrierHit',ship,3).disabled,false);
 for(const fatal of [null,'3',2.5,{}])assert.throws(()=>call('carrier.registerCarrierHit',ship,fatal));
});
