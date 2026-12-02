import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {elm,sameResults} from './sim-harness.mjs';
import {call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {crewPeriod,crewHushed,crewRestClear} from '../src/worker-readings.js';
import {quietForSleep} from '../src/crew-ambience.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./audio-eligibility.json.gz',import.meta.url))));
const arrays=['projectiles','shells','gunRounds','blasts','impacts'];
function situation({silent,alert,group}){
 const s={silent,alert,airSupport:{status:'idle'}};for(const key of arrays)s[key]=[];
 if(['arming','airborne'].includes(group))s.airSupport.status=group;else if(group)s[group]=[{}];return s;
}
test('audio readers use worker flags and preserve explicit alert overrides without inspecting patrol fields',()=>{
 const s={},audio={hushed:true,restClear:true,period:'coffee'};
 rememberReadings(s,fixtureReadings({audio,crew:{onAlert:true,offDutyAlert:true}}));
 assert.equal(crewHushed(s),true);assert.equal(crewRestClear(s),true);assert.equal(crewPeriod(s),'coffee');
 assert.equal(quietForSleep(s),false);assert.equal(quietForSleep(s,false),true);assert.equal(quietForSleep({},true),false);
 for(const invalid of [{...audio,period:'brunch'},{...audio,hushed:1},{hushed:false,period:null}]){
  assert.throws(()=>rememberReadings(s,fixtureReadings({audio:invalid})),/audio/);assert.equal(crewPeriod(s),'coffee');
 }
});
test('audio predicates and clock bands retain their independent TypeScript answer corpus',async()=>{
 assert.equal(fixtures.cases.length,64);assert.equal(fixtures.periods.length,515);
 const answers=await elm('messWatch.audioReadings',fixtures.cases.map(f=>[situation(f.input),10]));
 assert.deepEqual(answers,fixtures.cases.map(f=>({hushed:f.hushed,restClear:f.whenCalm,period:null})));
 sameResults(await elm('messWatch.crewPeriod',fixtures.periods.map(f=>[f.hour])),fixtures.periods.map(f=>f.expected));
 const specials={'NaN':NaN,'Infinity':Infinity,'-Infinity':-Infinity,'-0':-0};
 sameResults(await elm('messWatch.crewPeriod',fixtures.specialPeriods.map(f=>[specials[f.kind]])),fixtures.specialPeriods.map(f=>f.expected));
 for(const [i,f] of fixtures.cases.entries()){
  const world=situation(f.input);rememberReadings(world,fixtureReadings({audio:answers[i],crew:{onAlert:f.onAlert,offDutyAlert:false}}));
  assert.equal(quietForSleep(world),f.default);assert.equal(quietForSleep(world,false),f.whenCalm);assert.equal(quietForSleep(world,true),f.whenAlert);
 }
});
for(const [how,via] of SOURCES)test('audio snapshots retain 719 independent patrol and clock worlds, '+how,async()=>{
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));assert.equal(fixtures.worlds.length,719);
 for(const f of fixtures.worlds){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:structuredClone(f.world)});});
  assert.ok(!reply.error,reply.error);assert.deepEqual(reply.readings.audio,f.expected);
 }
});
for(const [how,via] of SOURCES)test('audio clock bands wait for held replies and follow every patrol tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=structuredClone(fixtures.worlds.find(f=>f.world.time===0&&f.world.environment.startHour===6.999).world);
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);assert.equal(crewPeriod(world),null);
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.deepEqual(readingsOf(s).audio,call('messWatch.audioReadings',s,readingsOf(s).environment.hour));}});
 assert.equal(crewPeriod(world),null);await tr.release();await stepping;
 assert.ok(ticks>1);assert.equal(crewPeriod(world),'breakfast');assert.equal(Object.hasOwn(world,'audio'),false);
});
