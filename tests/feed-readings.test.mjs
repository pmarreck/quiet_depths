import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,call} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {feedActive} from '../src/controls.js';
import {rememberReadings,readingsOf} from '../src/worker-readings.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
const fixtures=JSON.parse(readFileSync(new URL('./feed-readings.json',import.meta.url),'utf8'));
const views=['orbit','scope','tower','gun','drone'];
function patrol({input:i}){
 const s=createGame('recon',31);s.depth=i.depth;s.scope=i.scope;s.systems.periscope=i.periscope;
 Object.assign(s.drone,{mode:i.mode,camera:i.camera});
 if(i.orbit===null)delete s.difficulty.orbitCamera;else s.difficulty.orbitCamera=i.orbit;
 return s;
}

test('the page reads each feed answer and unknown views need no patrol reading',()=>{
 const page={},feeds={orbit:false,scope:true,tower:false,gun:true,drone:true};
 for(const view of [undefined,'chart','photos','replay','',null])assert.equal(feedActive(page,view),false);
 rememberReadings(page,fixtureReadings({feeds}));
 for(const view of views)assert.equal(feedActive(page,view),feeds[view]);
 for(const wrong of [undefined,'yes',null]){
  const bad={...feeds};if(wrong===undefined)delete bad.tower;else bad.tower=wrong;
  assert.throws(()=>rememberReadings(page,fixtureReadings({feeds:bad})),/feeds.tower/);
  assert.equal(feedActive(page,'scope'),true);
 }
});

test('the canonical feed rule preserves optional health and non-finite depth boundaries',()=>{
 assert.equal(fixtures.legacy.length,6);
 for(const f of fixtures.legacy){
  const input=structuredClone(f.input);
  if(typeof input.depth==='string')input.depth={nan:NaN,infinity:Infinity,'negative-infinity':-Infinity}[input.depth];
  assert.deepEqual(call('sim.feeds',input),f.expected);
 }
});

for(const [how,via] of SOURCES)test('worker camera feeds preserve 93 TypeScript boundary answers, '+how,async()=>{
 assert.equal(fixtures.cases.length,93);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.cases){
  const reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world:patrol(f)});});
  assert.ok(!reply.error,reply.error);assert.deepEqual(reply.readings.feeds,f.expected,JSON.stringify(f.input));
 }
});

for(const [how,via] of SOURCES)test('camera feeds wait for a held mast order and follow each tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);Object.assign(base,{depth:12,targetDepth:12,scope:false,scopeTravel:0});
 const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 assert.equal(feedActive(world,'scope'),false);
 const raising=sim.act(world,{kind:'orderScope',raised:true});
 assert.equal(feedActive(world,'scope'),false);await tr.release();assert.equal(await raising,null);
 assert.equal(world.scope,true);
 assert.equal(feedActive(world,'scope'),true);
 let ticks=0;
 const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.deepEqual(readingsOf(s).feeds,call('sim.feeds',s));}});
 await tr.release();await stepping;assert.ok(ticks>1);
 assert.equal(Object.hasOwn(world,'feeds'),false);
});
