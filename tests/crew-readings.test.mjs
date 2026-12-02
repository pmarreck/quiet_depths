import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {call} from './elm-sim.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {elm,sameResults} from './sim-harness.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {crewOnAlert} from '../src/worker-readings.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./crew-readings.json.gz',import.meta.url))));
test('crew alert readers select worker facts without looking at a patrol',()=>{
 const s={};rememberReadings(s,fixtureReadings({crew:{onAlert:true,offDutyAlert:false}}));
 assert.equal(crewOnAlert(s),true);assert.equal(crewOnAlert(s,false),false);
 rememberReadings(s,fixtureReadings({crew:{onAlert:false,offDutyAlert:true}}));
 assert.equal(crewOnAlert(s),false);assert.equal(crewOnAlert(s,false),true);
 assert.throws(()=>rememberReadings(s,fixtureReadings({crew:{onAlert:false}})),/crew.offDutyAlert/);assert.equal(crewOnAlert(s,false),true);
});
test('both alert modes retain all 1,660 independent trigger and near-miss answers',async()=>{
 assert.equal(fixtures.cases.length,1660);assert.equal(fixtures.cases.filter(f=>f.expected).length,1274);
 sameResults(await elm('messWatch.readings',fixtures.cases.map(f=>[f.world])),fixtures.cases.map(f=>f.both));
 sameResults(await elm('messWatch.crewOnAlert',fixtures.cases.map(f=>[f.world,f.stations])),fixtures.cases.map(f=>f.expected));
});
test('retired local-launch mutations retain their 400 independent radius and duration answers',async()=>{
 assert.equal(fixtures.launches.length,400);
 sameResults(await elm('messWatch.recordLocalLaunch',fixtures.launches.map(f=>[f.world,f.launcher])),fixtures.launches.map(f=>f.expected));
 sameResults(await elm('messWatch.launchWatchSeconds'),[fixtures.launchWatchSeconds]);
});

test('retired opponent classification retains all 81 independent label combinations',async()=>{
 assert.equal(fixtures.opponents.length,81);
 sameResults(await elm('fleetAction.isOpponent',fixtures.opponents.map(f=>[f.contact])),fixtures.opponents.map(f=>f.expected));
});

for(const [how,via] of SOURCES)test('crew watch snapshots retain 216 independent worlds across every mission, '+how,async()=>{
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));assert.equal(fixtures.worlds.length,216);
 for(const f of fixtures.worlds){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:structuredClone(f.world)});});
  assert.ok(!reply.error,reply.error);assert.deepEqual(reply.readings.crew,f.expected);
 }
});
for(const [how,via] of SOURCES)test('crew eligibility waits for repair replies and follows every tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=structuredClone(fixtures.worlds[0].world);base.systems.sonar=99.999;base.repair=1;
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 assert.equal(crewOnAlert(world),true);assert.equal(crewOnAlert(world,false),true);
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.deepEqual(readingsOf(s).crew,call('messWatch.readings',s));}});
 assert.equal(crewOnAlert(world),true);await tr.release();await stepping;
 assert.ok(ticks>1);assert.equal(crewOnAlert(world),false);assert.equal(crewOnAlert(world,false),false);assert.equal(Object.hasOwn(world,'crew'),false);
});
