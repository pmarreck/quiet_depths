import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {stationMessage} from './status-view.mjs';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./view-message-readings.json.gz',import.meta.url))));
function patrol({patch,omitDroneSwitch}){
 const s=createGame('recon',31),{systems,drone,difficulty,...top}=structuredClone(patch);
 Object.assign(s,top);Object.assign(s.systems,systems);Object.assign(s.drone,drone);Object.assign(s.difficulty,difficulty);
 if(omitDroneSwitch)delete s.difficulty.drone;
 return s;
}

test('offline messages use worker facts, retain page keys and isolate returned objects',()=>{
 const page={},messages=Object.fromEntries(['scope','gun','tower','drone'].map(station=>[station,{headline:'Worker '+station,detail:'Detail',mastHint:station==='scope',touchHint:'Touch'}]));
 rememberReadings(page,fixtureReadings({viewMessages:messages}));
 assert.deepEqual(stationMessage(page,'scope',false,'Y'),{shown:false,headline:'Worker scope',detail:'Detail',keyHint:'Press Y to raise it.',touchHint:'Touch'});
 assert.equal(stationMessage(page,'photos',true,'Y').headline,'Worker drone');
 stationMessage(page,'scope',true,'Y').detail='changed';assert.equal(stationMessage(page,'scope',true,'Y').detail,'Detail');
 const bad=structuredClone(messages);delete bad.scope.mastHint;
 assert.throws(()=>rememberReadings(page,fixtureReadings({viewMessages:bad})),/viewMessages.scope.mastHint/);
 assert.equal(stationMessage(page,'scope',true,'Y').detail,'Detail');
});

for(const [how,via] of SOURCES)test('worker offline explanations preserve 6648 TypeScript answers, '+how,async()=>{
 assert.equal(fixtures.cases.length,277);assert.deepEqual(fixtures.views,['scope','gun','tower','drone','photos','']);assert.equal(fixtures.contexts.length,4);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.cases){
  const world=patrol(f),reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,reply.error);rememberReadings(world,reply.readings);
  for(const [v,view] of fixtures.views.entries())for(const [c,[shown,key]] of fixtures.contexts.entries())assert.deepEqual(stationMessage(world,view,shown,key),f.expected[v][c]);
 }
});

for(const [how,via] of SOURCES)test('offline explanations follow held repairs and each tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);Object.assign(base,{depth:12,targetDepth:12,scope:false,scopeTravel:0,repair:1});base.systems.periscope=19.999;
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 const before=stationMessage(world,'scope',true,'Y');assert.match(before.detail,/Flooded optics/);
 let ticks=0;
 const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.deepEqual(readingsOf(s).viewMessages,call('sim.readings',s).viewMessages);}});
 assert.deepEqual(stationMessage(world,'scope',true,'Y'),before);await tr.release();await stepping;assert.ok(ticks>1);
 assert.ok(world.systems.periscope>=20);assert.equal(stationMessage(world,'scope',true,'Y').keyHint,'Press Y to raise it.');
 assert.equal(Object.hasOwn(world,'viewMessages'),false);
});
