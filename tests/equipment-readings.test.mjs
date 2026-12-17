import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {call,createGame} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {SYSTEM_KEYS,DRONE_PARTS} from '../src/page-catalog.js';
import {equipmentOutput,opticCondition,rememberReadings,readingsOf} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./equipment-readings.json.gz',import.meta.url))));
test('equipment below the cutoff or without a finite condition has no usable output', () => {
 for(const value of [NaN,Infinity,-Infinity,-1,0,19.999])assert.equal(call('equipment.operatingFraction',value),0);
 for(const value of [20,20.1,65,99.999,100])assert.equal(call('equipment.operatingFraction',value),value/100);
});

function equivalent(actual,expected,path='$'){
 if(typeof expected==='number')assert.ok(Math.abs(actual-expected)<=1e-10*Math.max(1,Math.abs(expected)),path);
 else if(expected&&typeof expected==='object'){
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
  for(const key of Object.keys(expected))equivalent(actual[key],expected[key],path+'.'+key);
 }else assert.equal(actual,expected,path);
}
function patrol({patch}){
 const s=createGame('recon',31),{systems,repairLimits,drone,...top}=structuredClone(patch);
 Object.assign(s,top);Object.assign(s.systems,systems);Object.assign(s.repairLimits,repairLimits);
 Object.assign(s.drone,drone,{repairLimits:{...s.drone.repairLimits,...drone?.repairLimits}});return s;
}

test('equipment readers use worker output and isolate lens records without inspecting equipment',()=>{
 const page={},equipment=structuredClone(fixtures.cases[0].expected);equipment.outputs.sonar=.123;
 rememberReadings(page,fixtureReadings({equipment}));assert.equal(equipmentOutput(page,'sonar'),.123);
 const original=opticCondition(page,'scope');opticCondition(page,'scope').condition=999;assert.deepEqual(opticCondition(page,'scope'),original);
 for(const bad of [()=>{const b=structuredClone(equipment);delete b.outputs.sonar;return b;},()=>{const b=structuredClone(equipment);delete b.systemLabels.crew;return b;},()=>{const b=structuredClone(equipment);b.optics.drone.online='yes';return b;}]){
  assert.throws(()=>rememberReadings(page,fixtureReadings({equipment:bad()})),/equipment/);
  assert.equal(equipmentOutput(page,'sonar'),.123);
 }
});

for(const [how,via] of SOURCES)test('worker equipment readings preserve independent captions, ceilings and outputs, '+how,async()=>{
 assert.equal(fixtures.cases.length,68);assert.deepEqual(SYSTEM_KEYS,fixtures.systemKeys);assert.deepEqual(DRONE_PARTS,fixtures.droneParts);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.cases){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:patrol(f)});});
  assert.ok(!reply.error,reply.error);equivalent(reply.readings.equipment,f.expected);
 }
});

for(const [how,via] of SOURCES)test('equipment output and captions wait for held repairs and follow each tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);base.systems.sonar=19.999;base.repair=1;
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 assert.equal(equipmentOutput(world,'sonar'),0);assert.match(readingsOf(world).equipment.systemLabels.sonar,/OFFLINE/);
 let ticks=0;
 const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.equal(equipmentOutput(s,'sonar'),call('equipment.operatingFraction',s.systems.sonar));assert.equal(readingsOf(s).equipment.systemLabels.sonar,call('equipment.conditionLabel',true,{condition:s.systems.sonar,limit:s.repairLimits.sonar}));}});assert.equal(equipmentOutput(world,'sonar'),0);
 await tr.release();await stepping;assert.ok(equipmentOutput(world,'sonar')>=.2);assert.doesNotMatch(readingsOf(world).equipment.systemLabels.sonar,/OFFLINE/);
 assert.ok(ticks>1);assert.equal(Object.hasOwn(world,'equipment'),false);
});
