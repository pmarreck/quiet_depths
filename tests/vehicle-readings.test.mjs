// Independent answers captured from the retired TypeScript ROV rules.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {droneStatus} from '../src/worker-readings.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';

const fixtures=JSON.parse(readFileSync(new URL('./vehicle-readings.json',import.meta.url),'utf8')).cases;
function equivalent(actual,expected,path='$'){
 assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
 for(const [key,value] of Object.entries(expected)){
  if(typeof value==='number')assert.ok(Math.abs(actual[key]-value)<=1e-10*Math.max(1,Math.abs(value)),path+'.'+key+': '+actual[key]+' vs '+value);
  else assert.equal(actual[key],value,path+'.'+key);
 }
}
const patrol=f=>Object.assign(createGame('survey',31),structuredClone(f.patch));
const withStatus=status=>{const base=fixtureReadings({});return {...base,drone:{...base.drone,status}};};

test('the page reads ROV status without reconstructing actors and isolates returned values',()=>{
 const page={},expected=fixtures.find(f=>f.expected.outrunning).expected;
 const input=withStatus(structuredClone(expected));rememberReadings(page,input);
 equivalent(droneStatus(page),expected);
 droneStatus(page).warning='mutated returned object';
 equivalent(droneStatus(page),expected);
 for(const [key,value] of [['returnSpeed',undefined],['canRecover','yes'],['warning',null]]){
  const malformed=structuredClone(expected);
  if(value===undefined)delete malformed[key];else malformed[key]=value;
  assert.throws(()=>rememberReadings(page,withStatus(malformed)),new RegExp('drone.status.'+key));
  equivalent(droneStatus(page),expected);
 }
});

test('the qualified ROV rule preserves optional mobility and inactive-mode semantics',()=>{
 assert.equal(call('vehicleStatus.droneReturnSpeed',{}),10);
 for(const mode of ['remote','return','stowed','lost']){
  const status=call('vehicleStatus.droneStatus',{x:0,y:0,depth:40,speed:0,drone:{x:10,y:0,depth:40,mode}});
  const deployed=mode==='remote'||mode==='return';
  equivalent(status,{deployed,distance:10,returnSpeed:10,outrunning:false,canRecover:deployed,warning:''});
 }
});

for(const [how,via] of SOURCES)test('worker ROV status preserves 600 TypeScript answers, '+how,async()=>{
 assert.equal(fixtures.length,600);
 assert.equal(fixtures.filter(f=>f.patch.drone.depth!==f.patch.depth).length,120);
 assert.equal(new Set(fixtures.map(f=>f.expected.warning.split(' ·')[0])).size,6);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:patrol(f)});});
  assert.ok(!reply.error,reply.error);
  equivalent(reply.readings.drone.status,f.expected,JSON.stringify(f.patch));
 }
});

for(const [how,via] of SOURCES)test('ROV status follows restore, held launch and recall replies and each tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);
 await tr.release();const sim=await starting;
 const ready=fixtures.find(f=>f.patch.drone.mode==='stowed'&&f.patch.drone.mobility===100&&f.patch.speed===0);
 const restoring=sim.restore(JSON.stringify(patrol(ready)));
 await tr.release();const world=await restoring;assert.ok(world);
 const check=s=>equivalent(droneStatus(s),call('vehicleStatus.droneStatus',s));
 check(world);assert.equal(droneStatus(world).deployed,false);
 const before=droneStatus(world),deploying=sim.act(world,{kind:'deployDrone'});
 equivalent(droneStatus(world),before);await tr.release();assert.equal(await deploying,true);
 check(world);assert.equal(droneStatus(world).deployed,true);
 const beforeRecall=droneStatus(world),recalling=sim.act(world,{kind:'recallDrone'});
 equivalent(droneStatus(world),beforeRecall);assert.equal(world.drone.mode,'remote');
 await tr.release();await recalling;check(world);assert.equal(world.drone.mode,'return');
 let ticks=0;
 const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;check(s);}});
 await tr.release();await stepping;assert.ok(ticks>1);
 assert.equal(Object.hasOwn(world,'readings'),false);
 assert.equal(Object.hasOwn(world.drone,'status'),false);
});
