import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {elm,sameResults} from './sim-harness.mjs';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {noticeInput} from '../src/ui.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./watch-readings.json.gz',import.meta.url))));
function equivalent(a,b,path='$'){
 if(typeof b==='number')assert.ok(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),path);
 else if(b&&typeof b==='object'){
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
  for(const key of Object.keys(b))equivalent(a[key],b[key],path+'.'+key);
 }else assert.equal(a,b,path);
}
test('watch readers use worker facts without inspecting ships or tracks and isolate returned fixes',()=>{
 const page={status:'patrol',environment:{startHour:0},imagers:{scribbler:null,painter:null},lightning:[],time:0};
 const watch={suspicion:'Under pursuit',threats:[fixtures.threatCases.find(f=>f.expected.length).expected[0]]};
 rememberReadings(page,fixtureReadings({watch}));assert.equal(readingsOf(page).watch.suspicion,watch.suspicion);
 const threats=()=>noticeInput(page,false,false,'chart').facts.threats;
 const original=threats(),copy=threats();copy[0].arrival=999;copy.pop();
 assert.deepEqual(threats(),original);
 for(const broken of [{suspicion:12,threats:[]},{suspicion:'Unknown',threats:[]},{suspicion:'Searching',threats:[{id:1}]},{suspicion:'Searching'}]){
  assert.throws(()=>rememberReadings(page,fixtureReadings({watch:broken})),/watch/);assert.equal(readingsOf(page).watch.suspicion,watch.suspicion);
 }
});
test('canonical watch rules preserve the frozen label thresholds and 2,072 fresh, stale and expired fix answers',async()=>{
 assert.equal(fixtures.labelCases.length,32);assert.equal(fixtures.threatCases.length,2072);
 sameResults(await elm('suspicion.suspicionLabel',fixtures.labelCases.map(f=>[f.level,f.ships])),fixtures.labelCases.map(f=>f.expected));
 sameResults(await elm('torpedoWatch.threats',fixtures.threatCases.map(f=>[f.time,f.tracks])),fixtures.threatCases.map(f=>f.expected));
 sameResults(await elm('suspicion.suspicionLabel',[[],[{tracking:'tracking'}],[{tracking:null},{}],[{tracking:'lost'}]].map(ships=>[NaN,ships])),Array(4).fill('No suspicion'));
});
for(const [how,via] of SOURCES)test('watch snapshots preserve 200 independent mixed-world answers, '+how,async()=>{
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.worlds){
  const world=Object.assign(createGame('recon',31),structuredClone(f.patch));
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,reply.error);equivalent(reply.readings.watch,f.expected);
 }
});
for(const [how,via] of SOURCES)test('watch facts wait for replies and expire with every patrol tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31),fix=structuredClone(fixtures.threatCases.find(f=>f.time===10&&f.expected.length&&f.tracks[0].time===2).tracks[0]);
 base.time=10;base.torpedoTracks=[fix];base.alert=60;base.ships.at(-1).tracking='tracking';
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 assert.equal(readingsOf(world).watch.threats.length,1);assert.equal(readingsOf(world).watch.suspicion,'Under pursuit');
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;equivalent(readingsOf(s).watch,call('sim.readings',s).watch);}});
 assert.equal(readingsOf(world).watch.threats.length,1);await tr.release();await stepping;
 assert.ok(ticks>1);assert.equal(readingsOf(world).watch.threats.length,0);assert.equal(Object.hasOwn(world,'watch'),false);
});
