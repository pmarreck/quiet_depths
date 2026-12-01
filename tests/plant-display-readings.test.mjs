import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {powerStatus,boatResources} from '../src/status-readings.js';
import {propulsion} from '../src/power-plant.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(readFileSync(new URL('./plant-display-readings.json',import.meta.url),'utf8')).cases;
const patrol=f=>Object.assign(createGame('recon',31,{weather:'clear',timeOfDay:'day',changing:false}),structuredClone(f.patch));
function equivalent(actual,expected){
 assert.equal(actual.status,expected.status);
 assert.ok(Math.abs(actual.availableSpeed-expected.availableSpeed)<=1e-10*Math.max(1,Math.abs(expected.availableSpeed)));
}

test('power status and the available speed read worker answers without inspecting a plant',()=>{
 const page={fuel:1,battery:2,oxygen:3,systems:{fuelTank:80,batteryBank:90}};
 const expected={status:'Worker source',availableSpeed:12.34};
 rememberReadings(page,fixtureReadings({plantDisplay:expected}));
 assert.equal(powerStatus(page,{}),'Worker source');
 assert.equal(boatResources(page,'X'),'FUEL 1/80% · BATTERY 2/90% · OXYGEN 3% · X · 12.3 kn available');
 for(const bad of [{status:'x'},{status:1,availableSpeed:3},{status:'x',availableSpeed:null}]){
  assert.throws(()=>rememberReadings(page,fixtureReadings({plantDisplay:bad})),/plantDisplay/);
  equivalent(readingsOf(page).plantDisplay,expected);
 }
});

for(const [how,via] of SOURCES)test('worker plant display preserves 570 TypeScript answers, '+how,async()=>{
 assert.equal(fixtures.length,570);assert.equal(new Set(fixtures.map(f=>f.expected.status)).size,19);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:patrol(f)});});
  assert.ok(!reply.error,reply.error);equivalent(reply.readings.plantDisplay,f.expected);
  const page=patrol(f);rememberReadings(page,reply.readings);
  assert.equal(powerStatus(page,propulsion(page)),f.expected.status);
  assert.equal(boatResources(page,'X').split(' · ').at(-1),f.speedText);
 }
});

for(const [how,via] of SOURCES)test('plant display waits for a held routing/silent order and follows each tick, '+how,async()=>{
 const chosen=(dieselMode,silent)=>fixtures.find(f=>f.patch.engine==='diesel'&&f.patch.dieselMode===dieselMode&&f.patch.depth===0&&f.patch.fuel===100&&f.patch.battery===50&&f.patch.systems.batteryBank===100&&f.patch.silent===silent);
 const before=chosen('charge',false),after=chosen('assist',true);
 assert.ok(before&&after);
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const restoring=sim.restore(JSON.stringify(patrol(before)));await tr.release();const world=await restoring;assert.ok(world);
 equivalent(readingsOf(world).plantDisplay,before.expected);
 world.dieselMode='assist';world.silent=true;
 let ticks=0;
 const stepping=sim.step(world,.5,{timeRate:1,afterTick:s=>{ticks++;equivalent(readingsOf(s).plantDisplay,after.expected);assert.equal(powerStatus(s,propulsion(s)),after.expected.status);}});
 equivalent(readingsOf(world).plantDisplay,before.expected);
 await tr.release();await stepping;assert.ok(ticks>1);
 assert.equal(boatResources(world,'X').split(' · ').at(-1),'3.0 kn available');
 assert.equal(Object.hasOwn(world,'plantDisplay'),false);
});
