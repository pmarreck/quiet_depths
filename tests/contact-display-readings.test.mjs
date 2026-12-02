import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createGame,heardContact,refreshReadings} from './elm-sim.mjs';
import {fixtureReadings} from './reading-fixture.mjs';
import {elmSimulation} from '../src/elm-simulation.js';
import {transport,SOURCES,strict} from './elm-simulation-harness.mjs';
import {chartContacts,contactEstimate,sonarContact} from '../src/contact-display-cache.js';
import {affiliation} from '../src/fleet-action.js';
import {rememberReadings} from '../src/worker-readings.js';
const fixtures=JSON.parse(gunzipSync(readFileSync(new URL('./contact-display-readings.json.gz',import.meta.url))));
const plain=v=>JSON.parse(JSON.stringify(v));
test('chart selection and affiliation use indexed worker facts while retaining observed identities and live settings',()=>{
 const keep={id:'keep',side:'friendly',notes:{custom:true}},drop={id:'drop'},world={difficulty:{omniscientChart:true},contacts:[keep,drop]};
 Object.defineProperty(world,'ships',{get(){throw new Error('page ship query');}});Object.defineProperty(world,'time',{get(){throw new Error('page time query');}});
 const contact={id:'exact',label:'LIVE',name:'Worker ship',identified:true,kind:'sub',military:true,age:0,range:1,exact:true,x:42,y:84,fix:{time:12,x:42,y:84,vx:1,vy:2,positionSigma:0,velocitySigma:0,maneuverSigma:0}};
 const contactDisplay={affiliations:[{id:'keep',label:'HOSTILE'},{id:'drop',label:'NEUTRAL'}].map(row=>({...row,sonar:{bearing:12,range:null},estimate:null})),chart:{observed:['keep'],exact:[{contact,affiliation:'PROBABLE FRIENDLY',estimate:{x:42,y:84,major:0,minor:0,angle:27,age:0,hasFix:true}}]}};
 rememberReadings(world,fixtureReadings({contactDisplay}));const shown=chartContacts(world);assert.equal(shown.length,2);assert.equal(shown[0],keep);assert.equal(shown[0].notes,keep.notes);
 assert.equal(affiliation(world,keep),'HOSTILE');assert.equal(affiliation(world,shown[1]),'PROBABLE FRIENDLY');
 assert.deepEqual(sonarContact(world,keep),{bearing:12,range:null});
 assert.equal(contactEstimate(world,keep),null);
 assert.equal(contactEstimate(world,shown[1]).angle,27);
 assert.equal(Object.hasOwn(shown[1],'side'),true);assert.equal(shown[1].side,undefined);assert.equal(Object.hasOwn(shown[1],'depthEstimate'),true);
 shown[1].name='mutated';shown[1].fix.vx=999;assert.equal(chartContacts(world)[1].name,'Worker ship');assert.equal(chartContacts(world)[1].fix.vx,1);
 world.difficulty.omniscientChart=false;assert.equal(chartContacts(world),world.contacts);world.difficulty.omniscientChart=true;assert.equal(chartContacts(world).length,2);
 for(const bad of [{...contactDisplay,chart:{observed:[]}},{...contactDisplay,affiliations:[{id:'keep',label:42}]},{...contactDisplay,affiliations:[{id:'keep',label:'UNCLASSIFIED'}]}])assert.throws(()=>rememberReadings(world,fixtureReadings({contactDisplay:bad})),/contactDisplay/);
 assert.equal(affiliation(world,keep),'HOSTILE');assert.throws(()=>affiliation(world,{id:'missing'}),/no affiliation/);
});
test('legacy contacts with the same id keep their own sonar marks and estimates',()=>{
 const world=createGame('recon',31);
 const north=heardContact({id:'same',x:0,y:100,range:123,bearing:10});
 const east=heardContact({id:'same',x:300,y:0,range:456,bearing:20});
 Object.assign(world,{x:0,y:0,contacts:[north,east]});
 refreshReadings(world);
 assert.deepEqual(sonarContact(world,north),{bearing:0,range:100});
 assert.deepEqual(sonarContact(world,east),{bearing:90,range:300});
 assert.deepEqual([contactEstimate(world,north).x,contactEstimate(world,east).x],[0,300]);
});
for(const [how,via] of SOURCES)test('worker chart and affiliation facts preserve 189 independent worlds, '+how,async()=>{
 assert.equal(fixtures.worlds.length,189);assert.equal(fixtures.labels.length,81);
 const tr=transport(via);let answer;tr.listen(reply=>answer(reply));
 for(const f of fixtures.worlds){
  const world=structuredClone(f.world),reply=await new Promise(resolve=>{answer=resolve;tr.send({kind:'load',world});});assert.ok(!reply.error,f.name+': '+reply.error);rememberReadings(world,reply.readings);
  assert.deepEqual(reply.readings.contactDisplay.affiliations.map(({id,label})=>({id,label})),f.affiliations,f.name);
  for(const c of world.contacts)assert.equal(affiliation(world,c),f.affiliations.find(r=>r.id===c.id).label,f.name);
  for(const [mode,enabled] of [['ordinary',false],['omniscient',true]]){world.difficulty.omniscientChart=enabled;const contacts=chartContacts(world);assert.deepEqual(plain(contacts),f.charts[mode],f.name+' '+mode);for(const c of contacts.filter(c=>c.exact))assert.equal(affiliation(world,c),f.exactAffiliations.find(r=>r.id===c.id).label,f.name);}
 }
});
for(const [how,via] of SOURCES)test('exact chart fixes retain held replies and follow every patrol tick, '+how,async()=>{
 const tr=transport({...via,hold:true}),starting=elmSimulation(tr,strict);await tr.release();const sim=await starting;
 const base=createGame('recon',31);base.difficulty.omniscientChart=true;const restoring=sim.restore(JSON.stringify(base));await tr.release();const world=await restoring;assert.ok(world);
 const exact=()=>chartContacts(world).filter(c=>c.exact);assert.ok(exact().length);assert.ok(exact().every(c=>c.fix.time===0));
 let ticks=0;const stepping=sim.step(world,1,{timeRate:1,afterTick:s=>{ticks++;assert.ok(chartContacts(s).filter(c=>c.exact).every(c=>c.fix.time===s.time));}});
 assert.ok(exact().every(c=>c.fix.time===0));await tr.release();await stepping;assert.ok(ticks>1);assert.ok(exact().every(c=>c.fix.time===world.time));assert.equal(Object.hasOwn(world,'contactDisplay'),false);
});
