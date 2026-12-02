import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createGame} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {readPatrolNotices as patrolNotices} from './notice-reading-fixture.mjs';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./patrol-notice-readings.json.gz',import.meta.url))));
test('notice assembly selects cached facts, preserves order and isolates returned records',()=>{
 const world={status:'patrol',imagers:{scribbler:null,painter:null},difficulty:{showSuspicion:true,airSupport:true},time:0,environment:{startHour:0},lightning:[]};
 const notices={hazards:[{id:'hazard',text:'Worker hazard',critical:false}],damage:[{id:'damage',text:'Worker damage'}],detectionPercent:7,fleet:{id:'fleet',text:'Worker fleet'},hail:true,telegram:{id:'telegram',text:'Worker telegram'},air:{id:'air',text:'Worker aircraft'},reports:[{id:'report',text:'Worker report'}]};
 rememberReadings(world,fixtureReadings({notices,watch:{suspicion:'Searching',threats:[]},lamp:{...fixtureReadings({}).lamp,hail:'Worker hail'}}));
 const read=()=>patrolNotices(world,false,false,'chart');
 assert.deepEqual(read().map(n=>n.id),['hazard','damage','detection','fleet','signal-watch','telegram','air','report']);
 assert.equal(read()[2].text,'Searching · enemy suspicion 7%');
 assert.deepEqual(patrolNotices(world,true,true,'scope',1,false,true),[],'an unpowered ticker shows no notices');
 const original=read();for(const n of read())n.text='mutated';assert.deepEqual(read(),original);
 world.difficulty.showSuspicion=false;world.difficulty.airSupport=false;assert.deepEqual(read().map(n=>n.id),['hazard','damage','fleet','signal-watch','telegram','report']);
 for(const invalid of [{...notices,air:{id:'air',text:'bad',critical:'yes'}},{hazards:[],damage:[],fleet:null,hail:false,telegram:null,air:null,reports:[]}])assert.throws(()=>rememberReadings(world,fixtureReadings({notices:invalid})),/notices/);
 world.status='lost';assert.deepEqual(read(),[]);
});
for(const [how,via] of SOURCES)test('patrol notices retain 2,946 complete independent context answers, '+how,async()=>{
 assert.equal(fixtures.cases.length,491);assert.equal(fixtures.contexts.length,6);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.cases){
  const world=structuredClone(f.world);const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});
  assert.ok(!reply.error,f.name+': '+reply.error);rememberReadings(world,reply.readings);
  for(const [i,context] of fixtures.contexts.entries())assert.deepEqual(patrolNotices(world,...context),f.expected[i],f.name+' context '+i);
 }
});
for(const [how,via] of SOURCES)test('recent notice reports wait for held replies and expire at 18 seconds on every tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);base.time=17.75;base.reports=[{id:'notice-probe',text:'Recent report',time:0}];
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 const reports=()=>patrolNotices(world,false,false,'drone').filter(n=>n.id==='notice-probe');assert.equal(reports().length,1);
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.ok(s.time>=18);assert.ok(!readingsOf(s).notices.reports.some(n=>n.id==='notice-probe'));}});
 assert.equal(reports().length,1);await tr.release();await stepping;assert.ok(ticks>1);assert.deepEqual(reports(),[]);assert.equal(Object.hasOwn(world,'notices'),false);
});
