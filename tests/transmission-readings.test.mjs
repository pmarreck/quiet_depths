import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {elm,sameResults} from './sim-harness.mjs';
import {call,createGame} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {transmissionNotice} from '../src/sonar-transmitters.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./transmission-readings.json.gz',import.meta.url))));
const names=['off','scribbler','painter','both'];
const variants=f=>Object.fromEntries(names.map((name,i)=>[name,f.variants[i]]));
test('transmission captions retain all independent scalar answers',async()=>{
 assert.equal(fixtures.notices.length,18);assert.equal(fixtures.cases.length,54);
 sameResults(await elm('sonarTransmitters.transmissionNotice',fixtures.notices.map(f=>[f.t,f.online])),fixtures.notices.map(f=>f.expected));
 assert.deepEqual(await elm('sonarTransmitters.noticeVariants',fixtures.cases.map(f=>[f.sonar])),fixtures.cases.map(variants));
});
test('live page toggles select worker captions without reading equipment or recomputing text',()=>{
 const page={imagers:{scribbler:null,painter:null}},transmission={off:'OFF',scribbler:'S',painter:'P',both:'B'};
 rememberReadings(page,fixtureReadings({transmission}));
 assert.equal(transmissionNotice(page),'OFF');page.imagers.scribbler='detail';assert.equal(transmissionNotice(page),'S');
 page.imagers.painter='survey';assert.equal(transmissionNotice(page),'B');page.imagers.scribbler=null;assert.equal(transmissionNotice(page),'P');
 for(const bad of [{...transmission,both:42},{off:'',scribbler:'S',painter:'P'}]){
  assert.throws(()=>rememberReadings(page,fixtureReadings({transmission:bad})),/transmission/);assert.equal(transmissionNotice(page),'P');
 }
});
for(const [how,via] of SOURCES)test('worker transmission captions preserve 54 independent hardware/profile worlds, '+how,async()=>{
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.cases){
  const world=createGame('recon',31);world.systems.sonar=f.sonar;world.imagers=structuredClone(f.imagers);
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,reply.error);assert.deepEqual(reply.readings.transmission,variants(f));
  rememberReadings(world,reply.readings);assert.equal(transmissionNotice(world),f.expected);
 }
});
for(const [how,via] of SOURCES)test('transmission hardware waits for held repairs while live toggles respond immediately, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);base.systems.sonar=19.999;base.repair=1;
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 assert.equal(transmissionNotice(world),'');world.imagers.scribbler='detail';assert.equal(transmissionNotice(world),'Scribbler armed · Sonar offline');
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.deepEqual(readingsOf(s).transmission,call('sonarTransmitters.noticeVariants',s.systems.sonar));}});
 assert.equal(transmissionNotice(world),'Scribbler armed · Sonar offline');await tr.release();await stepping;assert.ok(ticks>1);
 // Stepping sends the page's live instrument choices to the worker.
 assert.equal(transmissionNotice(world),'Scribbler transmitting · Increased detection risk');world.imagers.painter='survey';assert.equal(transmissionNotice(world),'Scribbler + Painter transmitting · Increased detection risk');world.imagers.scribbler=null;assert.equal(transmissionNotice(world),'Painter transmitting · Increased detection risk');
 assert.equal(Object.hasOwn(world,'transmission'),false);
});
