import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {generatorOutput,batteryOutput,propulsion,dieselRoutingStatus} from '../src/worker-readings.js';
import {rememberReadings} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(readFileSync(new URL('./plant-readings.json',import.meta.url),'utf8')).cases;
const readings=s=>({generator:generatorOutput(s),battery:batteryOutput(s),propulsion:propulsion(s),routing:dieselRoutingStatus(s)});
const canonical=s=>{const p=call('powerPlant.propulsion',s);return {generator:call('powerPlant.generatorOutput',s),battery:call('powerPlant.batteryOutput',s),propulsion:p,routing:call('powerPlant.dieselRoutingStatus',s,p)};};
function equivalent(actual,expected,path='$'){
 if(typeof expected==='number')assert.ok(Math.abs(actual-expected)<=1e-10*Math.max(1,Math.abs(expected)),path+': '+actual+' vs '+expected);
 else if(expected&&typeof expected==='object'){
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
  for(const key of Object.keys(expected))equivalent(actual[key],expected[key],path+'.'+key);
 }else assert.equal(actual,expected,path);
}

test('the page reads plant values without reconstructing a plant and isolates returned output',()=>{
 const page={},expected=fixtures.find(f=>f.expected.propulsion.assistDrain>0).expected;
 rememberReadings(page,fixtureReadings({plant:expected}));equivalent(readings(page),expected);
 propulsion(page).ahead=999;equivalent(readings(page),expected);
 const bad=structuredClone(expected);delete bad.propulsion.chargeRate;
 assert.throws(()=>rememberReadings(page,fixtureReadings({plant:bad})),/plant.propulsion.chargeRate/);
 equivalent(readings(page),expected);
});

for(const [how,via] of SOURCES)test('worker power readings preserve 570 TypeScript conditions and all routing statuses, '+how,async()=>{
 assert.equal(fixtures.length,570);assert.equal(new Set(fixtures.map(f=>f.expected.routing)).size,8);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures){
  const world=Object.assign(createGame('recon',31,{weather:'clear',timeOfDay:'day',changing:false}),structuredClone(f.patch));
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,reply.error);equivalent(reply.readings.plant,f.expected,JSON.stringify(f.patch));
 }
});

for(const [how,via] of SOURCES)test('plant readings follow restore, a held routing order and every tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31,{weather:'clear',changing:false});
 Object.assign(base,{engine:'diesel',dieselMode:'charge',depth:0,targetDepth:0,battery:50,targetSpeed:17,speed:0,silent:false});
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 equivalent(readings(world),canonical(world));assert.equal(dieselRoutingStatus(world),'CHARGING');
 const before=readings(world);world.dieselMode='assist';
 const stepping=sim.step(world,.5,{timeRate:1,afterTick:s=>equivalent(readings(s),canonical(s))});
 equivalent(readings(world),before,'pending order');await tr.release();await stepping;
 assert.equal(dieselRoutingStatus(world),'BATTERY ASSIST ACTIVE');assert.ok(propulsion(world).assistDrain>0);
 assert.equal(Object.hasOwn(world,'plant'),false);assert.equal(Object.hasOwn(world,'readings'),false);
});
