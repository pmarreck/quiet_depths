import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createGame} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {patrolReport,patrolVictory} from '../src/patrol-report.js';
import {patrolKills} from '../src/service-record.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./patrol-report-readings.json.gz',import.meta.url))));
test('report and sinking readers use cached worker facts and isolate their returned data',()=>{
 const page={mission:'recon'},report={victory:'Worker victory',kills:{ships:7,submarines:2},afloat:{friendly:3,hostile:1},details:{title:'Worker title',body:'Worker body',medal:'Worker medal',stamp:{title:'Worker stamp',angle:4},debrief:['Worker debrief'],stats:[{label:'SUNK',value:'Worker stat'}]}};
 rememberReadings(page,fixtureReadings({report}));assert.equal(patrolVictory(page),'Worker victory');assert.deepEqual(patrolKills(page),{ships:7,submarines:2});
 const expected=patrolReport(page,'Captain Ω'),changed=patrolReport(page,'Captain Ω');changed.stamp.title='changed';changed.debrief[0]='changed';changed.stats[0].value='changed';patrolKills(page).ships=99;
 assert.deepEqual(patrolReport(page,'Captain Ω'),expected);assert.deepEqual(patrolKills(page),{ships:7,submarines:2});
 assert.equal(patrolReport(page,'Captain <Second>').captain,'Captain <Second>');
 for(const bad of [{...report,kills:{ships:7}},{...report,details:{...report.details,stamp:{title:'bad',angle:'4'}}}])assert.throws(()=>rememberReadings(page,fixtureReadings({report:bad})),/report/);
 rememberReadings(page,fixtureReadings({report:{...report,details:null}}));assert.throws(()=>patrolReport(page,''),{message:'Mission recon has no partial credit'});
});
for(const [how,via] of SOURCES)test('worker reports preserve 900 independent worlds, 3,540 complete answers and 15 errors, '+how,async()=>{
 assert.equal(fixtures.cases.length,900);assert.equal(fixtures.shipCases.length,540);assert.equal(fixtures.cases.filter(f=>f.error).length,15);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));let reports=0;
 for(const f of fixtures.cases){
  const world=structuredClone(f.world),reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});assert.ok(!reply.error,f.name+': '+reply.error);rememberReadings(world,reply.readings);
  assert.equal(patrolVictory(world),f.victory,f.name);assert.deepEqual(patrolKills(world),f.kills,f.name);assert.deepEqual(readingsOf(world).report.afloat,f.afloat,f.name);
  if(f.error)assert.throws(()=>patrolReport(world,''),{message:f.error},f.name);
  else for(const [i,captain] of fixtures.captains.entries()){assert.deepEqual(patrolReport(world,captain),f.expected[i],f.name+' captain '+i);reports++;}
 }
 assert.equal(reports,3540);
});
for(const [how,via] of SOURCES)test('report clocks retain held replies and follow every patrol tick across a minute, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);base.time=59.75;const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 const clock=()=>patrolReport(world,'Captain Test').stats[0].value;assert.equal(clock(),'0m 59s');let ticks=0;
 const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.equal(patrolReport(s,'').stats[0].value,Math.floor(s.time/60)+'m '+Math.floor(s.time%60)+'s');}});
 assert.equal(clock(),'0m 59s');await tr.release();await stepping;assert.ok(ticks>1);assert.equal(clock(),'1m 0s');assert.equal(Object.hasOwn(world,'report'),false);
});
