import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {seriousRepairs} from '../src/red-alert.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(readFileSync(new URL('./repair-alert-readings.json',import.meta.url),'utf8')).cases;
function patrol({patch}){
 const s=createGame('survey',31);
 for(const [key,value] of Object.entries(patch)){
  if(key==='drone')Object.assign(s.drone,value,{repairLimits:{...s.drone.repairLimits,...value.repairLimits}});
  else if(key==='systems'||key==='repairLimits')Object.assign(s[key],value);
  else s[key]=value;
 }
 return s;
}

test('the page reads the repair alert without recomputing repair or power rules',()=>{
 const page={};
 for(const expected of [true,false]){
  rememberReadings(page,fixtureReadings({alert:{seriousRepairs:expected}}));
  assert.equal(seriousRepairs(page),expected);
 }
 for(const bad of [{},{seriousRepairs:1},{seriousRepairs:null}]){
  assert.throws(()=>rememberReadings(page,fixtureReadings({alert:bad})),/alert.seriousRepairs/);
  assert.equal(seriousRepairs(page),false);
 }
});

for(const [how,via] of SOURCES)test('worker repair alerts cover all 988 recorded boundary cases, '+how,async()=>{
 assert.equal(fixtures.length,988);assert.equal(fixtures.filter(f=>f.expected).length,124);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures){
  const s=patrol(f);
  const repairable=(condition,limit)=>condition>0&&condition<limit;
  const expected=f.expected||s.flood>0||s.water>4||repairable(s.hull,s.repairLimits.hull)
    ||Object.keys(s.systems).some(key=>repairable(s.systems[key],s.repairLimits[key]));
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:s});});
  assert.ok(!reply.error,reply.error);
  assert.equal(reply.readings.alert.seriousRepairs,expected,JSON.stringify(f.patch));
 }
});

for(const [how,via] of SOURCES)test('repair alerts follow a held restore and each repair tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);
 await tr.release();const sim=await starting,creating=sim.create('survey',31);
 await tr.release();const world=await creating;
 const ready=fixtures.find(f=>f.patch.systems?.sonar===49.999&&f.patch.repair===1&&f.patch.repairLimits.sonar===100);
 const damaged=patrol(ready);
 damaged.repairLimits.sonar=50.03;
 const restoring=sim.restore(JSON.stringify(damaged));
 assert.equal(seriousRepairs(world),false);await tr.release();const repaired=await restoring;
 assert.ok(repaired);assert.equal(seriousRepairs(repaired),true);
 let ticks=0;
 const stepping=sim.step(repaired,1,{timeRate:1,afterTick:s=>{ticks++;assert.equal(seriousRepairs(s),call('sim.readings',s).alert.seriousRepairs);}});
 await tr.release();await stepping;assert.ok(ticks>1);
 assert.equal(repaired.systems.sonar,50.03);
 assert.equal(seriousRepairs(repaired),false);
 assert.equal(typeof repaired.alert,'number');
 assert.equal(Object.hasOwn(repaired,'readings'),false);
});
